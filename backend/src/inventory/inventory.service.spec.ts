import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { SupabaseService } from '../supabase/supabase.service';

describe('InventoryService.adjust', () => {
  let service: InventoryService;
  let rpc: jest.Mock;
  let scopedFilters: jest.Mock;

  beforeEach(async () => {
    scopedFilters = jest.fn();
    const query = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockImplementation((...args: unknown[]) => {
        scopedFilters(...args);
        return query;
      }),
      maybeSingle: jest.fn().mockImplementation(async () => ({
        data: { quantity_on_hand: 10, quantity_reserved: 0, cost_price: 2 },
        error: null,
      })),
    };
    rpc = jest.fn().mockResolvedValue({ data: [{ id: 'movement-1' }], error: null });
    const supabase = {
      getClient: () => ({ from: jest.fn().mockReturnValue(query) }),
      getAdminClient: () => ({ rpc }),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = moduleRef.get(InventoryService);
  });

  it('rejects negative and non-finite quantities before persistence', async () => {
    await expect(service.adjust('org-a', {
      warehouse_id: 'warehouse-a',
      product_id: 'product-a',
      new_quantity: -1,
    }, 'user-a')).rejects.toBeInstanceOf(BadRequestException);
    expect(rpc).not.toHaveBeenCalled();

    await expect(service.adjust('org-a', {
      warehouse_id: 'warehouse-a',
      product_id: 'product-a',
      new_quantity: Number.NaN,
    }, 'user-a')).rejects.toBeInstanceOf(BadRequestException);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('passes the authenticated organization and expected quantity to the transaction', async () => {
    const result = await service.adjust('org-a', {
      warehouse_id: 'warehouse-a',
      product_id: 'product-a',
      new_quantity: 12,
    }, 'user-a');

    expect(scopedFilters).toHaveBeenCalledWith('organization_id', 'org-a');
    expect(rpc).toHaveBeenCalledWith('adjust_inventory_stock', {
      p_organization_id: 'org-a',
      p_warehouse_id: 'warehouse-a',
      p_product_id: 'product-a',
      p_user_id: 'user-a',
      p_expected_quantity: 10,
      p_new_quantity: 12,
      p_reason: 'Stock adjustment',
    });
    expect(result).toEqual({ id: 'movement-1' });
  });

  it('surfaces optimistic concurrency conflicts instead of overwriting newer stock', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: '40001' } });

    await expect(service.adjust('org-a', {
      warehouse_id: 'warehouse-a',
      product_id: 'product-a',
      new_quantity: 12,
    }, 'user-a')).rejects.toBeInstanceOf(ConflictException);
  });
});

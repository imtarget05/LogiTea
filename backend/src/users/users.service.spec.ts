import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service';
import { SupabaseService } from '../supabase/supabase.service';

describe('UsersService organization role administration', () => {
  let service: UsersService;
  let target: Record<string, unknown>;
  let query: Record<string, jest.Mock>;
  let insert: jest.Mock;

  beforeEach(async () => {
    target = {
      id: 'target-user',
      organization_id: 'org-a',
      role: 'STAFF',
      email: 'person@example.test',
    };
    query = {
      select: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockImplementation(async () => ({ data: target, error: null })),
    };
    insert = jest.fn().mockResolvedValue([{ id: 'new-user' }]);
    const supabase = {
      getClient: () => ({ from: jest.fn().mockReturnValue(query) }),
      insert,
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('prevents an admin from creating or promoting an owner', async () => {
    await expect(service.create('org-a', {
      email: 'new@example.test',
      role: 'OWNER',
    }, 'ADMIN')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.update('target-user', 'org-a', {
      role: 'OWNER',
    }, 'ADMIN')).rejects.toBeInstanceOf(ForbiddenException);
    expect(insert).not.toHaveBeenCalled();
    expect(query.update).not.toHaveBeenCalled();
  });

  it('prevents an admin from changing or removing an existing owner', async () => {
    target = { ...target, role: 'OWNER' };

    await expect(service.update('target-user', 'org-a', {
      full_name: 'Changed',
    }, 'ADMIN')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.remove('target-user', 'org-a', 'ADMIN'))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(query.update).not.toHaveBeenCalled();
    expect(query.delete).not.toHaveBeenCalled();
  });

  it('scopes owner updates by organization and observed target role', async () => {
    await service.update('target-user', 'org-a', { full_name: 'Updated' }, 'ADMIN');
    expect(query.eq).toHaveBeenNthCalledWith(1, 'id', 'target-user');
    expect(query.eq).toHaveBeenNthCalledWith(2, 'organization_id', 'org-a');
    expect(query.eq).toHaveBeenNthCalledWith(3, 'id', 'target-user');
    expect(query.eq).toHaveBeenNthCalledWith(4, 'organization_id', 'org-a');
    expect(query.eq).toHaveBeenNthCalledWith(5, 'role', 'STAFF');
  });
});

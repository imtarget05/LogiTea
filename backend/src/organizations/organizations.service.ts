import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface CreateOrganizationDto {
  name: string;
  slug: string;
  industry_type?: string;
  logo_url?: string;
  settings?: Record<string, any>;
}

export interface UpdateOrganizationDto {
  name?: string;
  logo_url?: string;
  settings?: Record<string, any>;
  google_sheet_id?: string;
  google_sheet_sync_enabled?: boolean;
}

@Injectable()
export class OrganizationsService {
  constructor(private supabase: SupabaseService) {}

  async create(dto: CreateOrganizationDto, userId: string): Promise<any> {
    // Check if slug already exists
    const existing = await this.findBySlug(dto.slug);
    if (existing) {
      throw new ConflictException(`Slug '${dto.slug}' already exists`);
    }

    const org = await this.supabase.insert('organizations', {
      name: dto.name,
      slug: dto.slug,
      industry_type: dto.industry_type || 'RETAIL',
      logo_url: dto.logo_url,
      settings: dto.settings || {},
    });

    if (!org || org.length === 0) {
      throw new Error('Failed to create organization');
    }

    // Update user's organization_id
    await this.supabase.update('users', userId, {
      organization_id: org[0].id,
      role: 'OWNER',
    });

    // Create default warehouse
    await this.supabase.insert('warehouses', {
      organization_id: org[0].id,
      name: 'Kho Chính',
      code: 'MAIN',
      is_default: true,
    });

    return org[0];
  }

  async findAll(): Promise<any[]> {
    const { data, error } = await this.supabase.getClient()
      .from('organizations')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async findById(id: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('organizations')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Organization not found');
    return data;
  }

  async findBySlug(slug: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('organizations')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async update(id: string, dto: UpdateOrganizationDto): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('organizations')
      .update(dto)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Organization not found');
    return data;
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.supabase.getClient()
      .from('organizations')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  async getStats(orgId: string): Promise<any> {
    const org = await this.findById(orgId);
    
    // Count products
    const { count: productCount } = await this.supabase.getClient()
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId);

    // Count low stock products
    const { data: lowStockProducts } = await this.supabase.getClient()
      .from('products')
      .select('id')
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .lt('quantity_available', this.supabase.getClient()
        .from('products')
        .select('min_stock_level')
        .eq('id', orgId)
      );

    // Count warehouses
    const { count: warehouseCount } = await this.supabase.getClient()
      .from('warehouses')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId);

    // Count users
    const { count: userCount } = await this.supabase.getClient()
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId);

    return {
      product_count: productCount || 0,
      warehouse_count: warehouseCount || 0,
      user_count: userCount || 0,
      max_products: org.max_products,
      max_users: org.max_users,
      subscription_plan: org.subscription_plan,
    };
  }

  async applyTemplate(orgId: string, templateSlug: string): Promise<any> {
    const { data: template, error } = await this.supabase.getClient()
      .from('inventory_templates')
      .select('*')
      .eq('slug', templateSlug)
      .maybeSingle();

    if (error) throw error;
    if (!template) throw new NotFoundException('Template not found');

    // Update organization industry type
    await this.update(orgId, {
      settings: { 
        applied_template: templateSlug,
        applied_at: new Date().toISOString(),
      },
    });

    // Create default categories from template
    if (template.default_categories) {
      const categories = template.default_categories as string[];
      for (let i = 0; i < categories.length; i++) {
        await this.supabase.insert('categories', {
          organization_id: orgId,
          name: categories[i],
          sort_order: i,
        });
      }
    }

    // Increment template usage count
    await this.supabase.getClient()
      .from('inventory_templates')
      .update({ usage_count: template.usage_count + 1 })
      .eq('id', template.id);

    return { success: true, template: template.name };
  }
}
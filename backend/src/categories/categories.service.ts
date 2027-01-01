import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface CreateCategoryDto {
  organization_id: string;
  parent_id?: string;
  name: string;
  code?: string;
  description?: string;
  image_url?: string;
  sort_order?: number;
}

export interface UpdateCategoryDto {
  name?: string;
  code?: string;
  description?: string;
  image_url?: string;
  sort_order?: number;
  is_active?: boolean;
}

@Injectable()
export class CategoriesService {
  constructor(private supabase: SupabaseService) {}

  async create(orgId: string, dto: CreateCategoryDto): Promise<any> {
    const category = await this.supabase.insert('categories', {
      ...dto,
      organization_id: orgId,
    });
    if (!category || category.length === 0) {
      throw new Error('Failed to create category');
    }
    return category[0];
  }

  async findByOrganization(orgId: string): Promise<any[]> {
    const { data, error } = await this.supabase.getClient()
      .from('categories')
      .select(`
        *,
        parent:parent_id(name),
        _count:products(count)
      `)
      .eq('organization_id', orgId)
      .order('sort_order')
      .order('name');

    if (error) throw error;
    return data || [];
  }

  async findById(id: string, orgId: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('categories')
      .select(`
        *,
        parent:parent_id(name),
        children:categories!parent_id(id, name)
      `)
      .eq('id', id)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Category not found');
    return data;
  }

  async update(id: string, orgId: string, dto: UpdateCategoryDto): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('categories')
      .update(dto)
      .eq('id', id)
      .eq('organization_id', orgId)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Category not found');
    return data;
  }

  async delete(id: string, orgId: string): Promise<void> {
    const { error } = await this.supabase.getClient()
      .from('categories')
      .delete()
      .eq('id', id)
      .eq('organization_id', orgId);

    if (error) throw error;
  }

  async getTree(orgId: string): Promise<any[]> {
    const { data: allCategories, error } = await this.supabase.getClient()
      .from('categories')
      .select('*')
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .order('sort_order');

    if (error) throw error;
    if (!allCategories) return [];

    // Build tree structure
    const tree: any[] = [];
    const map = new Map<string, any>();

    // First pass: create map
    for (const cat of allCategories) {
      map.set(cat.id, { ...cat, children: [] });
    }

    // Second pass: build tree
    for (const cat of allCategories) {
      const node = map.get(cat.id);
      if (cat.parent_id && map.has(cat.parent_id)) {
        map.get(cat.parent_id).children.push(node);
      } else {
        tree.push(node);
      }
    }

    return tree;
  }
}
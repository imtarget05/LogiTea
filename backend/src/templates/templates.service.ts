import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface CreateTemplateDto {
  name: string;
  slug: string;
  industry_type: string;
  description?: string;
  thumbnail_url?: string;
  default_categories?: string[];
  default_units?: string[];
  default_attributes?: Record<string, any>;
  sample_products?: any[];
  sheet_template_url?: string;
  sheet_column_mapping?: Record<string, string>;
  is_public?: boolean;
}

@Injectable()
export class TemplatesService {
  constructor(private supabase: SupabaseService) {}

  async create(orgId: string, dto: CreateTemplateDto): Promise<any> {
    const template = await this.supabase.insert('inventory_templates', {
      ...dto,
      organization_id: orgId,
      is_public: false,
    });
    if (!template || template.length === 0) {
      throw new Error('Failed to create template');
    }
    return template[0];
  }

  async findAll(orgId: string, industryType?: string): Promise<any[]> {
    let query = this.supabase.getClient()
      .from('inventory_templates')
      .select('*')
      .or(`is_public.eq.true,organization_id.eq.${orgId}`)
      .order('usage_count', { ascending: false });

    if (industryType) {
      query = query.eq('industry_type', industryType);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async findById(orgId: string, id: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('inventory_templates')
      .select('*')
      .eq('id', id)
      .or(`is_public.eq.true,organization_id.eq.${orgId}`)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Template not found');
    return data;
  }

  async findBySlug(orgId: string, slug: string): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('inventory_templates')
      .select('*')
      .eq('slug', slug)
      .or(`is_public.eq.true,organization_id.eq.${orgId}`)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Template not found');
    return data;
  }

  async update(orgId: string, id: string, dto: Partial<CreateTemplateDto>): Promise<any> {
    const { data, error } = await this.supabase.getClient()
      .from('inventory_templates')
      .update({ ...dto, organization_id: orgId, is_public: false })
      .eq('id', id)
      .eq('organization_id', orgId)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Template not found');
    return data;
  }

  async delete(orgId: string, id: string): Promise<void> {
    const { error } = await this.supabase.getClient()
      .from('inventory_templates')
      .delete()
      .eq('id', id)
      .eq('organization_id', orgId);

    if (error) throw error;
  }

  async getTemplateWithSheetMapping(orgId: string, slug: string): Promise<any> {
    const template = await this.findBySlug(orgId, slug);
    return {
      ...template,
      sheet_columns: this.parseSheetColumns(template.sheet_column_mapping),
    };
  }

  private parseSheetColumns(mapping: any): any[] {
    if (!mapping) return [];
    
    const columns = [];
    for (const [field, column] of Object.entries(mapping)) {
      columns.push({
        field,
        column: typeof column === 'string' ? column : String(column),
        label: this.getFieldLabel(field),
      });
    }
    return columns;
  }

  private getFieldLabel(field: string): string {
    const labels: Record<string, string> = {
      sku: 'Mã sản phẩm (SKU)',
      name: 'Tên sản phẩm',
      category: 'Danh mục',
      unit: 'Đơn vị tính',
      cost_price: 'Giá vốn',
      selling_price: 'Giá bán',
      quantity: 'Số lượng tồn',
      min_stock: 'Tồn kho tối thiểu',
      barcode: 'Mã vạch',
      brand: 'Thương hiệu',
      size: 'Kích thước',
      color: 'Màu sắc',
      location: 'Vị trí kho',
    };
    return labels[field] || field;
  }

  async generateSheetTemplate(orgId: string, slug: string): Promise<any> {
    const template = await this.findBySlug(orgId, slug);
    
    // Generate header row based on column mapping
    const headers = [];
    if (template.sheet_column_mapping) {
      const sortedColumns = Object.entries(template.sheet_column_mapping)
        .sort(([, a], [, b]) => {
          const colA = typeof a === 'string' ? a : String(a);
          const colB = typeof b === 'string' ? b : String(b);
          return colA.localeCompare(colB);
        });
      
      for (const [field] of sortedColumns) {
        headers.push(this.getFieldLabel(field));
      }
    }

    // Generate sample data
    const sampleData = template.sample_products || [];

    return {
      headers,
      sample_data: sampleData,
      column_mapping: template.sheet_column_mapping,
    };
  }
}
import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class AuditLogsService {
  constructor(private supabase: SupabaseService) {}

  async findAll() {
    const { data, error } = await this.supabase.getClient()
      .from('audit_logs')
      .select('*, users(full_name, email)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async findByUser(userId: string) {
    const { data, error } = await this.supabase.getClient()
      .from('audit_logs')
      .select('*, users(full_name, email)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async findByTable(tableName: string) {
    const { data, error } = await this.supabase.getClient()
      .from('audit_logs')
      .select('*, users(full_name, email)')
      .eq('table_name', tableName)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async create(dto: {
    user_id?: string;
    action: string;
    table_name?: string;
    record_id?: string;
    old_values?: Record<string, any>;
    new_values?: Record<string, any>;
    ip_address?: string;
  }) {
    return this.supabase.insert('audit_logs', dto);
  }
}
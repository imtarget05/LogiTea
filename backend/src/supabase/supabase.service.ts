import { Injectable } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SupabaseService {
  private supabase: SupabaseClient;
  private readonly supabaseUrl: string;
  private readonly anonKey: string;

  constructor(private configService: ConfigService) {
    this.supabaseUrl = this.configService.get<string>('SUPABASE_URL') || '';
    this.anonKey = this.configService.get<string>('SUPABASE_ANON_KEY') || '';
    if (!this.supabaseUrl || !this.anonKey) {
      throw new Error('Missing Supabase configuration');
    }
    this.supabase = createClient(this.supabaseUrl, this.anonKey);
  }

  getClient(): SupabaseClient {
    return this.supabase;
  }

  createAuthClient(): SupabaseClient {
    return createClient(this.supabaseUrl, this.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  getAdminClient(): SupabaseClient {
    const serviceRoleKey = this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceRoleKey) {
      throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for server-only inventory transactions');
    }
    return createClient(this.supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  async query<T = any>(table: string, options?: any) {
    let query = this.supabase.from(table).select(options?.select || '*');
    if (options?.eq) {
      Object.entries(options.eq).forEach(([key, value]) => {
        query = query.eq(key, value);
      });
    }
    if (options?.order) query = query.order(options.order);
    if (options?.limit) query = query.limit(options.limit);
    if (options?.range) query = query.range(options.range[0], options.range[1]);
    const { data, error } = await query;
    if (error) throw error;
    return data as T;
  }

  async insert<T = any>(table: string, payload: any) {
    const { data, error } = await this.supabase
      .from(table)
      .insert(payload)
      .select();
    if (error) throw error;
    return data as T;
  }

  async update<T = any>(table: string, id: string, payload: any) {
    const { data, error } = await this.supabase
      .from(table)
      .update(payload)
      .eq('id', id)
      .select();
    if (error) throw error;
    return data as T;
  }

  async delete(table: string, id: string) {
    const { error } = await this.supabase
      .from(table)
      .delete()
      .eq('id', id);
    if (error) throw error;
    return true;
  }
}
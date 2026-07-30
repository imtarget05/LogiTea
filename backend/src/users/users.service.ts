import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class UsersService {
  constructor(private supabase: SupabaseService) {}

  async findAll() {
    return this.supabase.query('users', { select: 'id, email, full_name, role, created_at' });
  }

  async findById(id: string) {
    const { data, error } = await this.supabase.getClient()
      .from('users').select('*').eq('id', id).single();
    if (error) throw error;
    return data;
  }

  async create(dto: any) {
    return this.supabase.insert('users', dto);
  }

  async update(id: string, dto: any) {
    return this.supabase.update('users', id, dto);
  }

  async remove(id: string) {
    return this.supabase.delete('users', id);
  }
}
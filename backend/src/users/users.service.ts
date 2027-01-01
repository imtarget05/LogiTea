import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class UsersService {
  constructor(private supabase: SupabaseService) {}

  async findAll(orgId: string) {
    return this.supabase.query('users', {
      select: 'id, organization_id, email, full_name, role, created_at',
      eq: { organization_id: orgId },
    });
  }

  async findById(id: string, orgId: string) {
    const { data, error } = await this.supabase.getClient()
      .from('users')
      .select('id, organization_id, email, full_name, role, avatar_url, phone, is_active, created_at')
      .eq('id', id)
      .eq('organization_id', orgId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException('User not found');
    return data;
  }

  async create(orgId: string, dto: any, actorRole: string) {
    const role = dto.role || 'STAFF';
    if (!['OWNER', 'ADMIN', 'MANAGER', 'STAFF'].includes(role)) {
      throw new BadRequestException('Invalid user role');
    }
    if (role === 'OWNER' && actorRole !== 'OWNER') {
      throw new ForbiddenException('Only an organization owner can create another owner');
    }
    return this.supabase.insert('users', {
      organization_id: orgId,
      email: dto.email,
      full_name: dto.full_name,
      role,
      avatar_url: dto.avatar_url,
      phone: dto.phone,
    });
  }

  async update(id: string, orgId: string, dto: any, actorRole: string) {
    if (dto.role !== undefined && !['OWNER', 'ADMIN', 'MANAGER', 'STAFF'].includes(dto.role)) {
      throw new BadRequestException('Invalid user role');
    }
    const target = await this.findById(id, orgId);
    if (actorRole !== 'OWNER' && target.role === 'OWNER') {
      throw new ForbiddenException('Only an organization owner can manage another owner');
    }
    if (actorRole !== 'OWNER' && dto.role === 'OWNER') {
      throw new ForbiddenException('Only an organization owner can assign the owner role');
    }
    const { data, error } = await this.supabase.getClient()
      .from('users')
      .update({
        ...(dto.full_name !== undefined && { full_name: dto.full_name }),
        ...(dto.avatar_url !== undefined && { avatar_url: dto.avatar_url }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.role !== undefined && { role: dto.role }),
        ...(dto.is_active !== undefined && { is_active: dto.is_active }),
      })
      .eq('id', id)
      .eq('organization_id', orgId)
      .eq('role', target.role)
      .select('id, organization_id, email, full_name, role, avatar_url, phone, is_active, created_at')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ConflictException('User role changed during update; reload before retrying');
    return data;
  }

  async remove(id: string, orgId: string, actorRole: string) {
    const target = await this.findById(id, orgId);
    if (actorRole !== 'OWNER' && target.role === 'OWNER') {
      throw new ForbiddenException('Only an organization owner can remove another owner');
    }
    const { data, error } = await this.supabase.getClient()
      .from('users')
      .delete()
      .eq('id', id)
      .eq('organization_id', orgId)
      .eq('role', target.role)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ConflictException('User role changed during deletion; reload before retrying');
    return true;
  }
}
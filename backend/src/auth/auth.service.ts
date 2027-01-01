import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class AuthService {
  constructor(
    private supabase: SupabaseService,
    private jwtService: JwtService,
  ) {}

  async login(email: string, password: string) {
    const authClient = this.supabase.createAuthClient();
    const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
      email,
      password,
    });
    if (authError || !authData.user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { data: user, error } = await authClient
      .from('users')
      .select('id, email, full_name, role, organization_id, is_active')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (error) {
      throw new ServiceUnavailableException('Unable to load account profile');
    }
    if (!user || user.is_active !== true || !user.organization_id) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      organization_id: user.organization_id,
    };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        organization_id: user.organization_id,
      },
    };
  }

  async validateToken(token: string) {
    try {
      return this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  async getProfile(userId: string) {
    const { data, error } = await this.supabase
      .getClient()
      .from('users')
      .select('id, email, full_name, role, organization_id, is_active')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw new ServiceUnavailableException('Unable to load account profile');
    if (!data || data.is_active !== true) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return data;
  }
}
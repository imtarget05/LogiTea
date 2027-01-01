import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { getJwtSecret, JWT_AUDIENCE, JWT_ISSUER } from './jwt-secret';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private supabase: SupabaseService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(configService),
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
  }

  async validate(payload: unknown) {
    if (
      typeof payload !== 'object' ||
      payload === null ||
      !('sub' in payload) ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      !('email' in payload) ||
      typeof payload.email !== 'string' ||
      !('role' in payload) ||
      typeof payload.role !== 'string' ||
      !('organization_id' in payload) ||
      typeof payload.organization_id !== 'string' ||
      !payload.organization_id
    ) {
      throw new UnauthorizedException('Invalid token');
    }

    const { data: user, error } = await this.supabase
      .getAdminClient()
      .from('users')
      .select('id, email, role, organization_id, is_active')
      .eq('id', payload.sub)
      .maybeSingle();
    if (error) {
      throw new ServiceUnavailableException('Unable to verify account status');
    }
    if (
      !user ||
      user.is_active !== true ||
      user.role !== payload.role ||
      user.organization_id !== payload.organization_id
    ) {
      throw new UnauthorizedException('Invalid token');
    }

    return {
      id: user.id,
      sub: user.id,
      email: user.email,
      role: user.role,
      organization_id: user.organization_id,
    };
  }
}
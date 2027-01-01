import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { SupabaseService } from '../supabase/supabase.service';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let profile: Record<string, unknown> | null;
  let profileError: Error | null;
  let profileQuery: {
    select: jest.Mock;
    eq: jest.Mock;
    maybeSingle: jest.Mock;
  };

  beforeEach(async () => {
    profile = {
      id: 'user-1',
      email: 'person@example.test',
      role: 'STAFF',
      organization_id: 'org-1',
      is_active: true,
    };
    profileError = null;
    profileQuery = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockImplementation(async () => ({
        data: profile,
        error: profileError,
      })),
    };
    const supabase = {
      getAdminClient: () => ({
        from: jest.fn().mockReturnValue(profileQuery),
      }),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: ConfigService,
          useValue: new ConfigService({ JWT_SECRET: 's'.repeat(32) }),
        },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    strategy = moduleRef.get(JwtStrategy);
  });

  it('uses the current active organization profile for authorization', async () => {
    const user = await strategy.validate({
      sub: 'user-1',
      email: 'stale@example.test',
      role: 'STAFF',
      organization_id: 'org-1',
    });

    expect(profileQuery.eq).toHaveBeenCalledWith('id', 'user-1');
    expect(user).toEqual({
      id: 'user-1',
      sub: 'user-1',
      email: 'person@example.test',
      role: 'STAFF',
      organization_id: 'org-1',
    });
  });

  it.each([
    ['inactive account', { is_active: false }],
    ['account without an active flag', { is_active: null }],
    ['changed role', { role: 'ADMIN' }],
    ['changed organization', { organization_id: 'org-2' }],
  ])('rejects a token after %s changes', async (_label, change) => {
    profile = { ...profile!, ...change };
    await expect(strategy.validate({
      sub: 'user-1',
      email: 'person@example.test',
      role: 'STAFF',
      organization_id: 'org-1',
    })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('reports account lookup failures as service errors', async () => {
    profileError = new Error('database unavailable');
    await expect(strategy.validate({
      sub: 'user-1',
      email: 'person@example.test',
      role: 'STAFF',
      organization_id: 'org-1',
    })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects malformed claims before querying the account', async () => {
    await expect(strategy.validate({ sub: 'user-1' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(profileQuery.maybeSingle).not.toHaveBeenCalled();
  });
});

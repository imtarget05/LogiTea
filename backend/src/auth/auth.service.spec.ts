import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SupabaseService } from '../supabase/supabase.service';

describe('AuthService', () => {
  let service: AuthService;
  let authClient: any;
  let sign: jest.Mock;
  let profile: any;

  beforeEach(async () => {
    profile = {
      id: 'user-1',
      email: 'person@example.test',
      full_name: 'Person',
      role: 'STAFF',
      organization_id: 'org-1',
      is_active: true,
    };
    const profileQuery = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockImplementation(async () => ({ data: profile, error: null })),
    };
    authClient = {
      auth: {
        signInWithPassword: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-1' } },
          error: null,
        }),
      },
      from: jest.fn().mockReturnValue(profileQuery),
    };
    sign = jest.fn().mockReturnValue('signed-token');
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: SupabaseService, useValue: { createAuthClient: () => authClient } },
        { provide: JwtService, useValue: { sign } },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  it('authenticates with Supabase and issues an organization-scoped API token', async () => {
    const result = await service.login('person@example.test', 'correct-password');

    expect(authClient.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'person@example.test',
      password: 'correct-password',
    });
    expect(sign).toHaveBeenCalledWith({
      sub: 'user-1',
      email: 'person@example.test',
      role: 'STAFF',
      organization_id: 'org-1',
    });
    expect(result.user.organization_id).toBe('org-1');
    expect(result.access_token).toBe('signed-token');
  });

  it('rejects invalid credentials without looking up a profile', async () => {
    authClient.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: new Error('invalid credentials'),
    });

    await expect(service.login('person@example.test', 'wrong-password'))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(authClient.from).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it.each([false, null])('rejects accounts with is_active=%s', async active => {
    profile.is_active = active;

    await expect(service.login('person@example.test', 'correct-password'))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(sign).not.toHaveBeenCalled();
  });

  it('rejects unassigned accounts', async () => {
    profile.organization_id = '';

    await expect(service.login('person@example.test', 'correct-password'))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(sign).not.toHaveBeenCalled();
  });
});

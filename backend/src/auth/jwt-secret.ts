import { ConfigService } from '@nestjs/config';

export const JWT_ISSUER = 'logitea-backend';
export const JWT_AUDIENCE = 'logitea-api';

export function getJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 bytes');
  }
  return secret;
}

import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env';
import { AuthUserPayload } from '../../src/middlewares/auth';

export const TEST_CUSTOMER: AuthUserPayload = {
  userId: 'usr_cust_0000000000000001',
  email: 'customer.test@bookwise.in',
  role: 'CUSTOMER',
};

export const TEST_CUSTOMER_2: AuthUserPayload = {
  userId: 'usr_cust_0000000000000002',
  email: 'customer2.test@bookwise.in',
  role: 'CUSTOMER',
};

export const TEST_PROVIDER: AuthUserPayload = {
  userId: 'usr_prov_0000000000000001',
  email: 'provider.test@bookwise.in',
  role: 'PROVIDER',
};

export const TEST_ADMIN: AuthUserPayload = {
  userId: 'usr_admin_000000000000001',
  email: 'admin.test@bookwise.in',
  role: 'ADMIN',
};

export function generateTestAccessToken(
  overrides?: Partial<AuthUserPayload>,
  options?: jwt.SignOptions
): string {
  const payload: AuthUserPayload = {
    ...TEST_CUSTOMER,
    ...(overrides || {}),
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
    ...(options || {}),
  });
}

export function generateExpiredAccessToken(overrides?: Partial<AuthUserPayload>): string {
  const payload: AuthUserPayload = {
    ...TEST_CUSTOMER,
    ...(overrides || {}),
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: '-10s',
  });
}

export function generateTamperedToken(overrides?: Partial<AuthUserPayload>): string {
  const payload: AuthUserPayload = {
    ...TEST_CUSTOMER,
    ...(overrides || {}),
  };
  // Signed with a different secret
  return jwt.sign(payload, 'wrong-secret-key-attacker', {
    expiresIn: '15m',
  });
}

export function generateTestRefreshToken(userId: string = TEST_CUSTOMER.userId, options?: jwt.SignOptions): string {
  return jwt.sign({ userId }, env.JWT_REFRESH_SECRET, {
    expiresIn: '7d',
    ...(options || {}),
  });
}

export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

export function customerAuthHeader(userId?: string): { Authorization: string } {
  return authHeader(generateTestAccessToken(userId ? { userId } : TEST_CUSTOMER));
}

export function customer2AuthHeader(): { Authorization: string } {
  return authHeader(generateTestAccessToken(TEST_CUSTOMER_2));
}

export function providerAuthHeader(userId?: string): { Authorization: string } {
  return authHeader(generateTestAccessToken(userId ? { ...TEST_PROVIDER, userId } : TEST_PROVIDER));
}

export function adminAuthHeader(userId?: string): { Authorization: string } {
  return authHeader(generateTestAccessToken(userId ? { ...TEST_ADMIN, userId } : TEST_ADMIN));
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { provisionAdmin, validateAdminInput } from '../../prisma/provision-admin';

describe('Secure Admin Provisioning Script Unit Tests', () => {
  it('should reject invalid email or weak password', () => {
    assert.throws(() => validateAdminInput({ email: 'not-an-email', password: 'StrongPassword1' }));
    assert.throws(() => validateAdminInput({ email: 'admin@bookwise.in', password: 'short' }));
    assert.throws(() => validateAdminInput({ email: 'admin@bookwise.in', password: 'alllowercase123' }));
  });

  it('should create an ADMIN user with bcrypt-hashed password and never store plaintext', async () => {
    let createdPayload: any = null;
    const mockPrisma: any = {
      user: {
        findUnique: async () => null,
        create: async ({ data, select }: any) => {
          createdPayload = data;
          return {
            id: 'adm_created_001',
            email: data.email,
            name: data.name,
            role: data.role,
          };
        },
      },
    };

    const result = await provisionAdmin(mockPrisma, {
      email: 'Admin@BookWise.in',
      password: 'SecureAdminPassword123',
      name: 'Chief Admin',
    });

    assert.equal(result.status, 'created');
    assert.equal(result.user.email, 'admin@bookwise.in');
    assert.equal(result.user.role, 'ADMIN');
    assert.notEqual(createdPayload.passwordHash, 'SecureAdminPassword123');
    assert.equal(await bcrypt.compare('SecureAdminPassword123', createdPayload.passwordHash), true);
  });

  it('should be idempotent when ADMIN account already exists', async () => {
    let createCalled = false;
    const mockPrisma: any = {
      user: {
        findUnique: async () => ({
          id: 'adm_existing_001',
          email: 'admin@bookwise.in',
          name: 'Existing Admin',
          role: 'ADMIN',
        }),
        create: async () => {
          createCalled = true;
          return {};
        },
      },
    };

    const result = await provisionAdmin(mockPrisma, {
      email: 'admin@bookwise.in',
      password: 'SecureAdminPassword123',
    });

    assert.equal(result.status, 'already_exists');
    assert.equal(createCalled, false);
  });

  it('should refuse to silently promote an existing CUSTOMER or PROVIDER account', async () => {
    const mockPrisma: any = {
      user: {
        findUnique: async () => ({
          id: 'usr_cust_001',
          email: 'adi12@gmail.com',
          name: 'aditya',
          role: 'CUSTOMER',
        }),
        create: async () => ({}),
      },
    };

    await assert.rejects(
      async () => {
        await provisionAdmin(mockPrisma, {
          email: 'adi12@gmail.com',
          password: 'SecureAdminPassword123',
        });
      },
      (err: any) => {
        assert.ok(err.message.includes('CONFLICT'));
        assert.ok(err.message.includes('CUSTOMER'));
        return true;
      }
    );
  });
});

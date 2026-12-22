
import { prisma } from '../../config/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../../config/env';
import { AppError } from '../../middlewares/errorHandler';
import { LoginInput, SignupInput, UserRole } from '@bookwise/shared';
import { Prisma } from '@prisma/client';

export class AuthService {
  private static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  static async register(input: SignupInput) {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existing) {
      throw new AppError(
        'An account with this email already exists',
        409,
        'EMAIL_EXISTS'
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const user = await prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        phone: input.phone,
        role: UserRole.CUSTOMER,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    const tokens = await this.generateTokens(
      user.id,
      user.email,
      user.role
    );

    return { user, ...tokens };
  }

  static async login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: {
        provider: {
          select: {
            id: true,
            businessName: true,
            isVerified: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError(
        'Invalid email or password',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    const isMatch = await bcrypt.compare(
      input.password,
      user.passwordHash
    );

    if (!isMatch) {
      throw new AppError(
        'Invalid email or password',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    if (user.deletedAt) {
      throw new AppError(
        'This account has been disabled. Please contact support.',
        403,
        'ACCOUNT_DISABLED'
      );
    }

    const tokens = await this.generateTokens(
      user.id,
      user.email,
      user.role
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        provider: user.provider,
      },
      ...tokens,
    };
  }

  static async rotateRefreshToken(token: string) {
    // Verify the refresh JWT before starting a database transaction.
    let userId: string;

    try {
      const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);

      if (
        typeof decoded === 'string' ||
        typeof decoded.userId !== 'string'
      ) {
        throw new Error('Invalid refresh token payload');
      }

      userId = decoded.userId;
    } catch {
      throw new AppError(
        'Invalid or expired refresh token',
        401,
        'INVALID_REFRESH_TOKEN'
      );
    }

    const tokenHash = this.hashToken(token);
    const now = new Date();

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const user = await tx.user.findUnique({
            where: { id: userId },
            select: {
              id: true,
              email: true,
              role: true,
              deletedAt: true,
            },
          });

          if (!user) {
            throw new AppError(
              'User not found',
              401,
              'INVALID_TOKEN'
            );
          }

          if (user.deletedAt) {
            throw new AppError(
              'This account has been disabled. Please contact support.',
              403,
              'ACCOUNT_DISABLED'
            );
          }

          const existingToken = await tx.refreshToken.findUnique({
            where: { tokenHash },
          });

          if (
            !existingToken ||
            existingToken.userId !== user.id
          ) {
            throw new AppError(
              'Invalid refresh token',
              401,
              'INVALID_REFRESH_TOKEN'
            );
          }

          // A revoked token being presented again indicates reuse.
          // Revoke all sessions and commit before returning the error.
          if (existingToken.isRevoked) {
            await tx.refreshToken.updateMany({
              where: { userId: user.id },
              data: { isRevoked: true },
            });

            return { reuseDetected: true as const };
          }

          if (existingToken.expiresAt <= now) {
            throw new AppError(
              'Refresh token has expired',
              401,
              'EXPIRED_REFRESH_TOKEN'
            );
          }

          // Atomically claim the refresh token.
          // Only one request can change this active token to revoked.
          const claimedToken = await tx.refreshToken.updateMany({
            where: {
              id: existingToken.id,
              userId: user.id,
              isRevoked: false,
              expiresAt: { gt: now },
            },
            data: {
              isRevoked: true,
            },
          });

          if (claimedToken.count !== 1) {
            // Another request already claimed this token.
            // Revoke all sessions and commit this security action.
            await tx.refreshToken.updateMany({
              where: { userId: user.id },
              data: { isRevoked: true },
            });

            return { reuseDetected: true as const };
          }

          // Create the replacement refresh token in the same transaction.
          const tokens = await this.generateTokens(
            user.id,
            user.email,
            user.role,
            tx
          );

          return {
            reuseDetected: false as const,
            tokens,
          };
        },
        {
          // Use the database default isolation level (READ COMMITTED).
          // Allow enough time for Neon to start and complete the transaction.
          maxWait: 10000,
          timeout: 10000,
        }
      );

      // Throw after the transaction commits so session revocation persists.
      if (result.reuseDetected) {
        throw new AppError(
          'Refresh token reuse detected. All sessions revoked.',
          401,
          'REVOKED_TOKEN'
        );
      }

      return result.tokens;
    } catch (err: unknown) {
      if (err instanceof AppError) {
        throw err;
      }

      const prismaError = err as {
        code?: string;
      };

      if (
        prismaError?.code === 'P2028' ||
        prismaError?.code === 'P2034'
      ) {
        throw new AppError(
          'Authentication service is temporarily busy. Please try again.',
          503,
          'AUTH_TEMPORARILY_UNAVAILABLE'
        );
      }

      // Unexpected database errors should reach the central error handler.
      throw err;
    }
  }

  static async revokeRefreshToken(token: string) {
    const tokenHash = this.hashToken(token);

    await prisma.refreshToken.updateMany({
      where: { tokenHash },
      data: { isRevoked: true },
    });
  }

  static async logoutEverywhere(userId: string) {
    await prisma.refreshToken.updateMany({
      where: { userId },
      data: { isRevoked: true },
    });
  }

  static async generateTokens(
    userId: string,
    email: string,
    role: string,
    tx?: Prisma.TransactionClient
  ) {
    const accessToken = jwt.sign(
      { userId, email, role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );

    const refreshToken = jwt.sign(
      { userId },
      env.JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    const tokenHash = this.hashToken(refreshToken);

    const tokenData = {
      userId,
      tokenHash,
      expiresAt: new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      ),
    };

    if (tx) {
      await tx.refreshToken.create({
        data: tokenData,
      });
    } else {
      await prisma.refreshToken.create({
        data: tokenData,
      });
    }

    return { accessToken, refreshToken };
  }
}


import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { prisma } from '../../config/prisma';
import { sendSuccess, sendError } from '../../utils/response';
import { SignupSchema, LoginSchema, UpdateProfileSchema } from '@bookwise/shared';

export class AuthController {
  static cookieOptions(nodeEnv: string | undefined = process.env.NODE_ENV) {
    const isProduction = nodeEnv === 'production';
    return {
      httpOnly: true,
      secure: isProduction,
      sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',
      path: '/',
    };
  }

  static setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string
  ) {
    const options = AuthController.cookieOptions();

    res.cookie('accessToken', accessToken, {
      ...options,
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', refreshToken, {
      ...options,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  static clearAuthCookies(res: Response) {
    const options = AuthController.cookieOptions();

    res.clearCookie('accessToken', options);
    res.clearCookie('refreshToken', options);
  }

  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = SignupSchema.parse(req.body);
      const result = await AuthService.register(validated);

      AuthController.setAuthCookies(
        res,
        result.accessToken,
        result.refreshToken
      );

      return sendSuccess(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
        },
        201
      );
    } catch (error) {
      return next(error);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = LoginSchema.parse(req.body);
      const result = await AuthService.login(validated);

      AuthController.setAuthCookies(
        res,
        result.accessToken,
        result.refreshToken
      );

      return sendSuccess(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
        },
        200
      );
    } catch (error) {
      return next(error);
    }
  }

  static async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken =
        req.cookies?.refreshToken || req.body?.refreshToken;

      if (!refreshToken) {
        AuthController.clearAuthCookies(res);

        return sendError(
          res,
          'Refresh token missing',
          401,
          'MISSING_TOKEN'
        );
      }

      const tokens = await AuthService.rotateRefreshToken(refreshToken);

      AuthController.setAuthCookies(
        res,
        tokens.accessToken,
        tokens.refreshToken
      );

      return sendSuccess(
        res,
        { accessToken: tokens.accessToken },
        200
      );
    } catch (error: any) {
      // Only clear auth cookies if it is an actual authentication/authorization error (401 or 403).
      // Transient database wake-up errors or 503 outages must NOT clear valid user cookies.
      if (error?.statusCode === 401 || error?.statusCode === 403) {
        AuthController.clearAuthCookies(res);
      }
      return next(error);
    }
  }

  static async me(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return sendError(res, 'Authentication required', 401, 'UNAUTHORIZED');
      }

      return sendSuccess(
        res,
        {
          user: {
            ...req.user,
            id: req.user.userId,
          },
        },
        200
      );
    } catch (error) {
      return next(error);
    }
  }

  static async getProfile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return sendError(res, 'Authentication required', 401, 'UNAUTHORIZED');
      }

      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          avatarUrl: true,
          isVerified: true,
          createdAt: true,
        },
      });

      if (!user) {
        return sendError(res, 'User not found', 404, 'NOT_FOUND');
      }

      return sendSuccess(res, { user }, 200);
    } catch (error) {
      return next(error);
    }
  }

  static async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return sendError(res, 'Authentication required', 401, 'UNAUTHORIZED');
      }

      const validated = UpdateProfileSchema.parse(req.body);
      const updatedUser = await prisma.user.update({
        where: { id: req.user.userId },
        data: {
          name: validated.name,
          phone: validated.phone && validated.phone.trim() ? validated.phone.trim() : null,
        },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          avatarUrl: true,
          isVerified: true,
          createdAt: true,
        },
      });

      return sendSuccess(res, { user: updatedUser }, 200);
    } catch (error) {
      return next(error);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken =
        req.cookies?.refreshToken || req.body?.refreshToken;

      if (refreshToken) {
        await AuthService.revokeRefreshToken(refreshToken);
      }

      AuthController.clearAuthCookies(res);

      return sendSuccess(
        res,
        { message: 'Logged out successfully' },
        200
      );
    } catch (error) {
      return next(error);
    }
  }

  static async logoutEverywhere(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      if (req.user?.userId) {
        await AuthService.logoutEverywhere(req.user.userId);
      }

      AuthController.clearAuthCookies(res);

      return sendSuccess(
        res,
        { message: 'Logged out from all devices successfully' },
        200
      );
    } catch (error) {
      return next(error);
    }
  }
}

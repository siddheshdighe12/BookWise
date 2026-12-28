import http from 'http';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { apiRateLimiter } from './middlewares/rateLimit';
import routes from './routes';
import { sendSuccess } from './utils/response';
import { registerChatSocket, socketAuthMiddleware } from './modules/chat/chat.socket';

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

const isAllowedOrigin = (rawOrigin: string): boolean => {
  const normalized = rawOrigin.trim().replace(/\/+$/, '');
  if (!normalized || normalized === '*') {
    return false;
  }
  return env.CLIENT_URLS.includes(normalized);
};

const corsOriginValidator = (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void
) => {
  // Allow same-origin / server-to-server / curl requests without an Origin header
  if (!origin) {
    return callback(null, true);
  }
  if (isAllowedOrigin(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
};

const csrfOriginGuard = (req: Request, res: Response, next: NextFunction) => {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  // Server-to-server Razorpay webhooks carry HMAC signatures rather than browser Origin headers.
  // Match only the exact webhook path (ignoring query string / trailing slash), never a broad prefix.
  const requestPath = (req.originalUrl || req.url || '').split('?')[0].replace(/\/+$/, '');
  if (requestPath === '/api/v1/payments/webhook') {
    return next();
  }

  const origin = req.headers.origin;
  if (typeof origin === 'string') {
    if (!isAllowedOrigin(origin)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'CSRF_ORIGIN_REJECTED',
          message: 'Cross-site request origin is not permitted.',
        },
      });
    }
    return next();
  }

  const referer = req.headers.referer;
  if (typeof referer === 'string') {
    try {
      const refOrigin = new URL(referer).origin;
      if (!isAllowedOrigin(refOrigin)) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'CSRF_ORIGIN_REJECTED',
            message: 'Cross-site request referer is not permitted.',
          },
        });
      }
    } catch {
      return res.status(403).json({
        success: false,
        error: {
          code: 'CSRF_ORIGIN_REJECTED',
          message: 'Invalid request referer header.',
        },
      });
    }
  }

  // Require an explicit trusted Origin or Referer on cookie-only state-changing requests in production
  const hasCookieAuth = Boolean(req.cookies?.refreshToken || req.cookies?.accessToken);
  const hasBearerAuth = Boolean(req.headers.authorization?.startsWith('Bearer '));
  if (process.env.NODE_ENV === 'production' && hasCookieAuth && !hasBearerAuth && !referer) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'CSRF_ORIGIN_REQUIRED',
        message: 'Trusted browser origin is required for cookie-authenticated requests.',
      },
    });
  }

  return next();
};

// Initialize Socket.io
export const io = new SocketIOServer(server, {
  cors: {
    origin: corsOriginValidator,
    credentials: true,
  },
});

// Namespaces for chat and live booking updates
export const chatNamespace = io.of('/chat');
export const bookingsNamespace = io.of('/bookings');

// Register chat socket handlers with authentication & room management
registerChatSocket(chatNamespace);

// Require JWT authentication on /bookings namespace as well
bookingsNamespace.use(socketAuthMiddleware);
bookingsNamespace.on('connection', (socket: Socket) => {
  const user = (socket as any).user;
  if (user?.userId) {
    socket.join(`user:${user.userId}`);
  }
  console.log(`[Socket.io /bookings] Client connected: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`[Socket.io /bookings] Client disconnected: ${socket.id}`);
  });
});

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: corsOriginValidator,
    credentials: true,
  })
);
app.use(cookieParser());
app.use('/api/v1', csrfOriginGuard);
app.use(
  express.json({
    limit: '10mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));
app.use('/api/v1', (req: Request, res: Response, next: NextFunction) => {
  const requestPath = (req.originalUrl || req.url || '').split('?')[0].replace(/\/+$/, '');
  if (requestPath === '/api/v1/payments/webhook') {
    return next();
  }
  return apiRateLimiter(req, res, next);
});

// Request logging
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${req.method}] ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  return sendSuccess(res, {
    status: 'ok',
    service: 'bookwise-api',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: env.NODE_ENV,
  });
});

// API Documentation summary endpoint
app.get('/api/docs', (req: Request, res: Response) => {
  return sendSuccess(res, {
    title: 'Bookwise REST API Specification',
    version: '1.0.0',
    description: 'Local services booking platform for India (INR, PostGIS, exclusion constraints, Razorpay)',
    endpoints: {
      health: 'GET /api/health',
      auth: {
        signup: 'POST /api/v1/auth/signup',
        login: 'POST /api/v1/auth/login',
        refresh: 'POST /api/v1/auth/refresh',
        logout: 'POST /api/v1/auth/logout',
        logoutEverywhere: 'POST /api/v1/auth/logout-everywhere',
        me: 'GET /api/v1/auth/me',
      },
      categories: {
        list: 'GET /api/v1/categories',
      },
      providers: {
        search: 'GET /api/v1/providers?categorySlug=&minRating=&sortBy=&page=',
        detail: 'GET /api/v1/providers/:id',
      },
      bookings: {
        my: 'GET /api/v1/bookings/my',
      },
    },
  });
});

// Mount V1 API routes
app.use('/api/v1', routes);

// Central error handler
app.use(errorHandler);

// Start server
if (process.env.NODE_ENV !== 'test') {
  server.listen(env.PORT, () => {
    console.log(`🚀 Bookwise API server listening on http://localhost:${env.PORT}`);
    console.log(`📋 Health check available at http://localhost:${env.PORT}/api/health`);
    console.log(`📚 API documentation info at http://localhost:${env.PORT}/api/docs`);
  });
}

export default app;

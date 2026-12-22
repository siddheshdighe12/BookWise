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

const corsOriginValidator = (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void
) => {
  // Allow same-origin / server-to-server / curl requests without an Origin header
  if (!origin) {
    return callback(null, true);
  }
  const normalized = origin.trim().replace(/\/+$/, '');
  if (env.CLIENT_URLS.includes(normalized)) {
    return callback(null, true);
  }
  return callback(null, false);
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
app.use(
  express.json({
    limit: '10mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));
app.use('/api/v1', apiRateLimiter);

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

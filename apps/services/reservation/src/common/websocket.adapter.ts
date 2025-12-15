import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import { IncomingMessage } from 'http';
import { ConfigService } from '@nestjs/config';

/**
 * Custom Socket.IO adapter with JWT authentication for WebSocket connections
 * Story 7.12: Real-time WebSocket Updates
 */
export class AuthenticatedIoAdapter extends IoAdapter {
  private readonly logger = new Logger(AuthenticatedIoAdapter.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  createIOServer(port: number, options?: ServerOptions): any {
    // Fix CORS origins parsing - environment variables are strings, not arrays
    const corsOriginsRaw = this.configService.get<string>('cors.origins', 'http://localhost:3000');
    const corsOrigins = corsOriginsRaw.split(',').map(origin => origin.trim());

    const serverOptions: ServerOptions = {
      ...options,
      cors: {
        origin: corsOrigins,
        methods: ['GET', 'POST'],
        credentials: true,
      },
      // Add heartbeat configuration for connection health
      pingInterval: 25000, // 25 seconds
      pingTimeout: 60000, // 60 seconds
    };

    const server = super.createIOServer(port, serverOptions);

    // Add authentication middleware
    server.use(async (socket, next) => {
      try {
        const token = this.extractTokenFromSocket(socket);
        if (!token) {
          this.logger.warn(`WebSocket connection rejected: No token provided`);
          return next(new Error('Authentication token required'));
        }

        // Verify JWT token
        const payload = await this.jwtService.verifyAsync(token);
        if (!payload) {
          this.logger.warn(`WebSocket connection rejected: Invalid token`);
          return next(new Error('Invalid authentication token'));
        }

        // Attach user info to socket
        socket.data.user = payload;
        socket.data.token = token;

        this.logger.log(`WebSocket authenticated for user: ${payload.sub} (${payload.role || 'unknown'})`);
        next();
      } catch (error) {
        this.logger.error(`WebSocket authentication failed:`, error.message);
        next(new Error('Authentication failed'));
      }
    });

    // Add connection logging
    server.on('connection', (socket) => {
      const userId = socket.data.user?.sub;
      const role = socket.data.user?.role;
      this.logger.log(`WebSocket connected: ${socket.id} (User: ${userId}, Role: ${role})`);

      socket.on('disconnect', (reason) => {
        this.logger.log(`WebSocket disconnected: ${socket.id} (Reason: ${reason})`);
      });

      socket.on('error', (error) => {
        this.logger.error(`WebSocket error for ${socket.id}:`, error);
      });
    });

    return server;
  }

  /**
   * Extract JWT token from socket handshake
   */
  private extractTokenFromSocket(socket: any): string | null {
    const handshake = socket.handshake as IncomingMessage & {
      auth?: { token?: string };
      query?: { token?: string };
      headers?: { authorization?: string };
    };

    // Try auth object first (Socket.IO client auth)
    if (handshake.auth?.token) {
      return handshake.auth.token;
    }

    // Try query parameters
    if (handshake.query?.token) {
      return handshake.query.token;
    }

    // Try Authorization header
    if (handshake.headers?.authorization) {
      const authHeader = handshake.headers.authorization;
      if (authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7);
      }
    }

    return null;
  }
}

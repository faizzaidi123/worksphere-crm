import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { OrganizationMembership } from '../models/index.js';
import { logger } from '../utils/logger.js';

interface SocketTokenPayload {
  sub: string;
  orgId: string;
  role: string;
  email: string;
}

let ioInstance: Server | null = null;

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOriginsList,
      credentials: true,
    },
  });

  io.use(async (socket: Socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!rawToken) {
        return next(new Error('Authentication token required for real-time connection'));
      }

      const decoded = jwt.verify(rawToken, env.JWT_ACCESS_SECRET) as SocketTokenPayload;
      const membership = await OrganizationMembership.findOne({
        userId: decoded.sub,
        organizationId: decoded.orgId,
        status: 'ACTIVE',
      }).lean();

      if (!membership) {
        return next(new Error('Unauthorized organization membership'));
      }

      socket.data.user = {
        userId: decoded.sub,
        organizationId: decoded.orgId,
        role: membership.role,
        email: decoded.email,
      };

      return next();
    } catch {
      return next(new Error('Invalid or expired socket token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const { userId, organizationId } = socket.data.user;

    // Strictly bind socket to authorized tenant and personal rooms
    const orgRoom = `org:${organizationId}`;
    const userRoom = `user:${userId}`;

    socket.join(orgRoom);
    socket.join(userRoom);

    logger.debug('Socket connected and authorized', { userId, organizationId, socketId: socket.id });

    // Prevent clients from joining unauthorized organization rooms
    socket.on('join:project', (projectId: string) => {
      if (typeof projectId === 'string' && projectId.length === 24) {
        socket.join(`org:${organizationId}:project:${projectId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug('Socket disconnected', { userId, socketId: socket.id });
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): Server | null {
  return ioInstance;
}

export function emitToOrganization(organizationId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`org:${organizationId}`).emit(event, payload);
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

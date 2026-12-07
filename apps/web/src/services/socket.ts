import { io, Socket } from 'socket.io-client';
import { QueryClient } from '@tanstack/react-query';
import { addToast, setUnreadNotificationsCount, store } from '../store/index.js';

let socket: Socket | null = null;

export function connectRealtimeSocket(accessToken: string, queryClient: QueryClient) {
  if (socket) {
    socket.disconnect();
    socket = null;
  }

  const envVars =
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string> }).env) ||
    {};
  const socketTarget = envVars.VITE_SOCKET_URL || '/';

  // On Vercel serverless deployments without a dedicated VITE_SOCKET_URL, disable infinite WebSocket retries
  const isVercelServerless =
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.vercel.app') &&
    !envVars.VITE_SOCKET_URL;

  if (isVercelServerless) {
    return null;
  }

  socket = io(socketTarget, {
    auth: { token: accessToken },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 3,
  });

  socket.on('notification:new', (payload: {
    notification?: { title?: string; message?: string };
    unreadCount?: number;
  }) => {
    if (typeof payload.unreadCount === 'number') {
      store.dispatch(setUnreadNotificationsCount(payload.unreadCount));
    }
    if (payload.notification?.title) {
      store.dispatch(
        addToast({
          type: 'info',
          title: payload.notification.title,
          message: payload.notification.message,
        })
      );
    }
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });

  const invalidateDashboard = () => {
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
  };

  socket.on('task:created', () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    invalidateDashboard();
  });

  socket.on('task:updated', () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    invalidateDashboard();
  });

  socket.on('task:status_changed', () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    invalidateDashboard();
  });

  socket.on('task:comment_added', () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  });

  socket.on('deal:created', () => {
    queryClient.invalidateQueries({ queryKey: ['deals'] });
    invalidateDashboard();
  });

  socket.on('deal:updated', () => {
    queryClient.invalidateQueries({ queryKey: ['deals'] });
    invalidateDashboard();
  });

  socket.on('deal:stage_changed', () => {
    queryClient.invalidateQueries({ queryKey: ['deals'] });
    invalidateDashboard();
  });

  socket.on('lead:created', () => {
    queryClient.invalidateQueries({ queryKey: ['leads'] });
    invalidateDashboard();
  });

  socket.on('lead:updated', () => {
    queryClient.invalidateQueries({ queryKey: ['leads'] });
  });

  socket.on('lead:converted', () => {
    queryClient.invalidateQueries({ queryKey: ['leads'] });
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    queryClient.invalidateQueries({ queryKey: ['deals'] });
    invalidateDashboard();
  });

  socket.on('project:created', () => {
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    invalidateDashboard();
  });

  socket.on('project:updated', () => {
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    invalidateDashboard();
  });

  socket.on('invitation:created', () => {
    queryClient.invalidateQueries({ queryKey: ['invitations'] });
  });

  return socket;
}

export function disconnectRealtimeSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

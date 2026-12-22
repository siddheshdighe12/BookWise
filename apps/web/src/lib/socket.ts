import { io, Socket } from 'socket.io-client';

let chatSocket: Socket | null = null;

const SOCKET_SERVER_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  (process.env.NEXT_PUBLIC_API_URL
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, '')
    : 'http://localhost:5000');

export function getChatSocket(): Socket {
  if (chatSocket && chatSocket.connected) {
    return chatSocket;
  }

  const token = typeof window !== 'undefined' ? localStorage.getItem('bw_token') : null;

  if (!chatSocket) {
    chatSocket = io(`${SOCKET_SERVER_URL}/chat`, {
      auth: {
        token: token || '',
      },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    chatSocket.on('connect', () => {
      console.log('[Socket.io /chat] Connected successfully:', chatSocket?.id);
    });

    chatSocket.on('connect_error', (err) => {
      console.warn('[Socket.io /chat] Connection warning:', err.message);
      const freshToken = typeof window !== 'undefined' ? localStorage.getItem('bw_token') : null;
      if (chatSocket && freshToken) {
        chatSocket.auth = { token: freshToken };
      }
    });

    chatSocket.on('disconnect', (reason) => {
      console.log('[Socket.io /chat] Disconnected:', reason);
    });
  } else if (token) {
    chatSocket.auth = { token };
    if (!chatSocket.connected) {
      chatSocket.connect();
    }
  }

  return chatSocket;
}

export function disconnectChatSocket() {
  if (chatSocket) {
    chatSocket.disconnect();
    chatSocket = null;
  }
}


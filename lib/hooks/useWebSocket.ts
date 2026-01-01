/**
 * React Hook for WebSocket Connection
 * 
 * Connects to the backend WebSocket server and listens for real-time
 * lecture processing status updates.
 */

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000';

interface StatusUpdate {
  lectureId: string;
  status: string;
  progress: string | null;
  timestamp: string;
  [key: string]: any;
}

export function useWebSocket(lectureId?: string) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [statusUpdate, setStatusUpdate] = useState<StatusUpdate | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Initialize Socket.io client
    const newSocket = io(WS_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    socketRef.current = newSocket;
    setSocket(newSocket);

    // Connection event handlers
    newSocket.on('connect', () => {
      console.log('✅ WebSocket connected:', newSocket.id);
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('❌ WebSocket disconnected');
      setIsConnected(false);
    });

    newSocket.on('connect_error', (error) => {
      console.error('❌ WebSocket connection error:', error);
      setIsConnected(false);
    });

    // Listen for lecture status updates
    newSocket.on('lecture-status-update', (data: StatusUpdate) => {
      console.log('📡 Received status update:', data);
      
      // If lectureId is specified, only update for that lecture
      if (!lectureId || data.lectureId === lectureId) {
        setStatusUpdate(data);
      }
    });

    // Join lecture room if lectureId is provided
    if (lectureId) {
      newSocket.emit('join-lecture', lectureId);
      console.log(`📡 Joined lecture room: ${lectureId}`);
    }

    // Cleanup on unmount
    return () => {
      if (lectureId) {
        newSocket.emit('leave-lecture', lectureId);
      }
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, [lectureId]);

  return {
    socket,
    isConnected,
    statusUpdate,
  };
}

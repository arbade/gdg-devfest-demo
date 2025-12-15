/**
 * WebSocket service for real-time dashboard updates
 * Story 7.12: Real-time WebSocket Updates
 */

import { io, Socket } from 'socket.io-client';

export interface WebSocketConnectionStatus {
  isConnected: boolean;
  isConnecting: boolean;
  lastConnected?: Date;
  lastDisconnected?: Date;
  connectionAttempts: number;
}

export interface WebSocketEventData {
  reservationId?: string;
  restaurantId?: string;
  reservation?: any;
  tableId?: string;
  oldStatus?: string;
  newStatus?: string;
  changes?: any;
  id?: string;
  guestName?: string;
  partySize?: number;
  position?: number;
  estimatedWaitMinutes?: number;
  status?: string;
  seatedAt?: string;
  timestamp?: string;
}

export type WebSocketEventHandler = (data: WebSocketEventData) => void;

export class WebSocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second
  private eventHandlers = new Map<string, WebSocketEventHandler[]>();
  private connectionStatus: WebSocketConnectionStatus = {
    isConnected: false,
    isConnecting: false,
    connectionAttempts: 0,
  };
  private logger = {
    log: (message: string, ...args: any[]) => console.log(`[WebSocket] ${message}`, ...args),
    warn: (message: string, ...args: any[]) => console.warn(`[WebSocket] ${message}`, ...args),
    error: (message: string, ...args: any[]) => console.error(`[WebSocket] ${message}`, ...args),
  };

  constructor(private baseUrl?: string) {
    this.baseUrl = baseUrl || this.getDefaultUrl();
  }

  private getDefaultUrl(): string {
    const protocol = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = typeof window !== 'undefined' ? window.location.host : 'localhost:3005';
    return `${protocol}//${host}`;
  }

  /**
   * Connect to WebSocket server with JWT authentication
   */
  connect(accessToken: string, restaurantIds: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.socket?.connected) {
        resolve();
        return;
      }

      this.connectionStatus.isConnecting = true;
      this.connectionStatus.connectionAttempts++;

      this.socket = io(`${this.baseUrl}/restaurant`, {
        auth: {
          token: accessToken,
        },
        transports: ['websocket', 'polling'], // Fallback to polling
        timeout: 10000,
        forceNew: true,
      });

      // Connection event handlers
      this.socket.on('connect', () => {
        this.connectionStatus.isConnected = true;
        this.connectionStatus.isConnecting = false;
        this.connectionStatus.lastConnected = new Date();
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;

        // Note: Room joining is handled automatically by the server
        // based on JWT payload restaurant IDs

        resolve();
      });

      this.socket.on('disconnect', (reason) => {
        this.connectionStatus.isConnected = false;
        this.connectionStatus.lastDisconnected = new Date();

        if (reason === 'io server disconnect' || reason === 'io client disconnect') {
          // Server/client initiated disconnect - don't auto-reconnect
          return;
        }

        // Attempt reconnection for network issues
        this.attemptReconnect(accessToken, restaurantIds);
      });

      this.socket.on('connect_error', (error) => {
        this.connectionStatus.isConnecting = false;

        // Check if error is due to authentication (token expired)
        if (error.message?.includes('Authentication') || error.message?.includes('token')) {
          this.logger.warn('WebSocket authentication failed - token may be expired');
          // Don't attempt reconnection for auth failures
          reject(new Error('Authentication failed - please refresh and try again'));
          return;
        }

        this.attemptReconnect(accessToken, restaurantIds);
        reject(error);
      });

      // Set up event listeners for dashboard events
      this.setupEventListeners();
    });
  }

  private setupEventListeners(): void {
    if (!this.socket) return;

    const events = [
      'reservation_created',
      'reservation_updated',
      'reservation_confirmed',
      'reservation_seated',
      'reservation_cancelled',
      'table_status_changed',
      'waitlist_entry_added',
      'waitlist_entry_updated',
      'waitlist_entry_removed',
      'waitlist_entry_seated',
    ];

    events.forEach(event => {
      this.socket.on(event, (data: WebSocketEventData) => {
        this.emitEvent(event, data);
      });
    });
  }

  private attemptReconnect(accessToken: string, restaurantIds: string[]): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.connectionStatus.isConnecting = false;
      return;
    }

    this.reconnectAttempts++;
    this.connectionStatus.isConnecting = true;

    setTimeout(() => {
      this.connect(accessToken, restaurantIds).catch(() => {
        this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000); // Exponential backoff, max 30 seconds
        this.attemptReconnect(accessToken, restaurantIds);
      });
    }, this.reconnectDelay);
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.connectionStatus.isConnected = false;
    this.connectionStatus.isConnecting = false;
  }

  /**
   * Register event handler
   */
  on(event: string, handler: WebSocketEventHandler): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event)!.push(handler);
  }

  /**
   * Unregister event handler
   */
  off(event: string, handler: WebSocketEventHandler): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  /**
   * Emit event to registered handlers
   */
  private emitEvent(event: string, data: WebSocketEventData): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Error in WebSocket event handler for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Get current connection status
   */
  getConnectionStatus(): WebSocketConnectionStatus {
    return { ...this.connectionStatus };
  }

  /**
   * Check if WebSocket is available
   */
  isWebSocketAvailable(): boolean {
    return typeof window !== 'undefined' && !!window.WebSocket;
  }

  /**
   * Send a test ping to check connection
   */
  ping(): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve(false);
        return;
      }

      const timeout = setTimeout(() => resolve(false), 5000);

      this.socket.emit('ping', (response: any) => {
        clearTimeout(timeout);
        resolve(response === 'pong');
      });
    });
  }
}

// Singleton instance
let websocketService: WebSocketService;

export function getWebSocketService(baseUrl?: string): WebSocketService {
  if (!websocketService) {
    websocketService = new WebSocketService(baseUrl);
  }
  return websocketService;
}

import { io, type Socket } from 'socket.io-client';

/**
 * Tenant-scoped realtime channel. The organizer console joins as soon as a
 * valid session exists and receives check-in events for the active tenant.
 */
export default defineNuxtPlugin(() => {
  const { state } = useAuth();
  const tick = useState<number>('realtime-tick', () => 0);
  const connected = useState<boolean>('realtime-connected', () => false);
  let socket: Socket | null = null;

  function connect() {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    connected.value = false;
    if (!state.token) return;
    const origin = new URL(apiBase()).origin;
    socket = io(`${origin}/realtime`, {
      auth: { token: state.token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socket.on('connect', () => (connected.value = true));
    socket.on('disconnect', () => (connected.value = false));
    socket.on('connect_error', () => (connected.value = false));
    socket.on('ticket.checked_in', () => {
      tick.value += 1;
    });
  }

  watch(() => state.token, connect, { immediate: true });

  return {
    provide: {
      realtime: { tick, connected },
    },
  };
});

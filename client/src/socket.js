import { io } from 'socket.io-client';

export const socket = import.meta.env.DEV
  ? io({ autoConnect: true })
  : {
      connected: false,
      on() { return this; },
      off() { return this; },
      emit() { return this; }
    };

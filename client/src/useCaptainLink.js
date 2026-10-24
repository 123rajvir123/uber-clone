import { useEffect, useState } from 'react';
import { api, tokenFor, withRole } from './api';
import { useAuth } from './auth';
import { socket } from './socket';

const AJMER_JUNCTION = { lat: 26.4563, lng: 74.6386 };

export function useCaptainLink() {
  const { setCaptain } = useAuth();
  const [gps, setGps] = useState(false);

  useEffect(() => {
    let latest = AJMER_JUNCTION;
    let lastHttp = 0;
    const markActive = () => {
      api.patch('/captains/status', { status: 'active' }, withRole('captain'))
        .then(({ data }) => setCaptain(data.captain))
        .catch(() => {});
    };
    const pushHttp = (next, force) => {
      const now = Date.now();
      if (!force && now - lastHttp < 4000) return;
      lastHttp = now;
      api.patch('/captains/location', next, withRole('captain')).catch(() => {});
    };
    const send = (next) => {
      latest = next;
      if (import.meta.env.DEV) socket.emit('update-location-captain', next);
      pushHttp(next, false);
    };
    markActive();
    pushHttp(latest, true);

    let join;
    if (import.meta.env.DEV) {
      join = () => {
        socket.emit('join', { token: tokenFor('captain') }, () => markActive());
      };
      join();
      socket.on('connect', join);
    }
    send(latest);

    const watchId = navigator.geolocation?.watchPosition?.(
      (position) => {
        setGps(true);
        send({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => setGps(false),
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 8000 }
    );
    const pulse = setInterval(() => send(latest), 5000);

    return () => {
      if (join) socket.off('connect', join);
      clearInterval(pulse);
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
    };
  }, [setCaptain]);

  return gps;
}

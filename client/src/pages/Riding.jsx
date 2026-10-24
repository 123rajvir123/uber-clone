import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, tokenFor, withRole } from '../api';
import MapView from '../components/MapView';
import { rupee, Sheet, Stops, VehicleArt, vehicleName } from '../components/ui';
import { socket } from '../socket';

function storedRide() {
  try {
    return JSON.parse(sessionStorage.getItem('uber_ride') || 'null');
  } catch {
    return null;
  }
}

export default function Riding() {
  const location = useLocation();
  const navigate = useNavigate();
  const [ride, setRide] = useState(location.state?.ride || storedRide());
  const [captainPos, setCaptainPos] = useState(null);
  const [paid, setPaid] = useState(!!(location.state?.ride || storedRide())?.paid);
  const [error, setError] = useState('');

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const { data } = await api.get('/rides/active', withRole('user'));
        if (stop) return;
        if (!data.ride || data.ride.status === 'completed') {
          sessionStorage.removeItem('uber_ride');
          navigate('/home', { replace: true, state: data.ride?.status === 'completed' ? { done: true } : undefined });
          return;
        }
        if (data.ride.status !== 'ongoing') {
          navigate('/home', { replace: true });
          return;
        }
        setRide(data.ride);
        setPaid(!!data.ride.paid);
        if (data.ride.captain?.lat != null) {
          setCaptainPos({ lat: data.ride.captain.lat, lng: data.ride.captain.lng });
        }
      } catch { /* keep the current screen */ }
    }
    pull();
    const timer = setInterval(pull, 2000);
    return () => { stop = true; clearInterval(timer); };
  }, [navigate]);

  useEffect(() => {
    const join = () => socket.emit('join', { token: tokenFor('user') });
    join();
    socket.on('connect', join);
    function onEnd() {
      sessionStorage.removeItem('uber_ride');
      navigate('/home', { state: { done: true } });
    }
    function onLocation(pos) {
      if (ride && pos.rideId && pos.rideId !== ride.id) return;
      setCaptainPos({ lat: pos.lat, lng: pos.lng });
    }
    socket.on('ride-ended', onEnd);
    socket.on('captain-location', onLocation);
    return () => {
      socket.off('connect', join);
      socket.off('ride-ended', onEnd);
      socket.off('captain-location', onLocation);
    };
  }, [navigate, ride?.id]);

  async function pay() {
    setError('');
    try {
      const { data } = await api.post(`/rides/${ride.id}/pay`, {}, withRole('user'));
      setRide(data.ride);
      setPaid(true);
    } catch (err) {
      setError(err?.response?.data?.message || 'Payment failed');
    }
  }

  if (!ride) {
    return <div className="h-full bg-black" />;
  }

  const captainPoint = captainPos || (ride.captain?.lat != null ? { lat: ride.captain.lat, lng: ride.captain.lng } : null);

  return (
    <div className="relative h-full">
      <MapView
        pickup={{ lat: ride.pickupLat, lng: ride.pickupLng }}
        destination={{ lat: ride.destLat, lng: ride.destLng }}
        captain={captainPoint}
        route={ride.route}
      />
      <Sheet>
        <div className="flex items-center justify-between">
          <VehicleArt type={ride.vehicleType} />
          <div className="rounded border-2 border-black px-2 py-1 font-mono text-sm font-semibold tracking-wide">
            {ride.captain?.vehicle?.plate}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-200 text-lg font-semibold">
            {ride.captain?.firstname?.[0]}
          </div>
          <div>
            <p className="font-medium capitalize">{ride.captain?.firstname} {ride.captain?.lastname}</p>
            <p className="text-sm capitalize text-gray-500">{ride.captain?.vehicle?.color} {vehicleName(ride.vehicleType)}</p>
          </div>
        </div>
        <Stops pickup={ride.pickup} destination={ride.destination} />
        <div className="mt-2 flex items-center justify-between font-medium">
          <span>{ride.distanceKm} km · {ride.durationMin} min</span>
          <span>{rupee(ride.fare)}</span>
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <button
          data-testid="pay"
          type="button"
          disabled={paid}
          onClick={pay}
          className="mt-4 w-full rounded-lg bg-green-600 py-3 font-semibold text-white disabled:bg-green-800"
        >
          {paid ? 'Cash payment sent' : `Make a payment ${rupee(ride.fare)}`}
        </button>
      </Sheet>
    </div>
  );
}

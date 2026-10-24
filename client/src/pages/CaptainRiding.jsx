import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, withRole } from '../api';
import MapView from '../components/MapView';
import { rupee, Sheet, Stops, VehicleArt, vehicleName } from '../components/ui';
import { socket } from '../socket';
import { useCaptainLink } from '../useCaptainLink';

function storedRide() {
  try {
    return JSON.parse(sessionStorage.getItem('uber_captain_ride') || 'null');
  } catch {
    return null;
  }
}

export default function CaptainRiding() {
  const location = useLocation();
  const navigate = useNavigate();
  useCaptainLink();
  const [ride, setRide] = useState(location.state?.ride || storedRide());
  const [open, setOpen] = useState(false);
  const [paid, setPaid] = useState(!!(location.state?.ride || storedRide())?.paid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const { data } = await api.get('/rides/active', withRole('captain'));
        if (stop) return;
        if (!data.ride || data.ride.status !== 'ongoing') {
          navigate('/captain-home', { replace: true });
          return;
        }
        setRide(data.ride);
        if (data.ride.paid) {
          setPaid(true);
          setOpen(true);
        }
      } catch { /* keep the current screen */ }
    }
    pull();
    const timer = setInterval(pull, 2000);
    return () => { stop = true; clearInterval(timer); };
  }, [navigate]);

  useEffect(() => {
    function onPay(next) {
      if (!ride || next.id === ride.id) {
        setPaid(true);
        setOpen(true);
      }
    }
    socket.on('payment-made', onPay);
    return () => socket.off('payment-made', onPay);
  }, [ride?.id]);

  async function finish() {
    if (!ride) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/rides/${ride.id}/end`, {}, withRole('captain'));
      sessionStorage.removeItem('uber_captain_ride');
      navigate('/captain-home', { state: { done: true, fare: data.ride.fare } });
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not finish the ride');
      setBusy(false);
    }
  }

  if (!ride) return <div className="h-full bg-black" />;

  return (
    <div className="relative h-full">
      <MapView
        pickup={{ lat: ride.pickupLat, lng: ride.pickupLng }}
        destination={{ lat: ride.destLat, lng: ride.destLng }}
        captain={ride.captain?.lat != null ? { lat: ride.captain.lat, lng: ride.captain.lng } : null}
        route={ride.route}
      />
      {paid && (
        <div className="absolute inset-x-4 top-4 z-20 rounded-xl bg-green-600 px-4 py-3 text-sm font-medium text-white shadow">
          Rider is paying {rupee(ride.fare)} in cash
        </div>
      )}
      {!open && (
        <div className="absolute inset-x-0 bottom-0 z-20 bg-white px-4 py-4 shadow-[0_-8px_24px_rgba(0,0,0,0.12)]">
          <div className="flex items-center justify-between">
            <p className="font-medium">{ride.distanceKm} km away</p>
            <button type="button" className="rounded-lg bg-green-600 px-4 py-2 font-medium text-white" onClick={() => setOpen(true)}>
              Complete Ride
            </button>
          </div>
        </div>
      )}
      {open && (
        <Sheet testId="finish">
          <h3 className="text-2xl font-semibold">Finish this ride</h3>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <VehicleArt type={ride.vehicleType} />
              <div>
                <p className="font-medium capitalize">{ride.user?.firstname} {ride.user?.lastname}</p>
                <p className="text-sm text-gray-500">{vehicleName(ride.vehicleType)}</p>
              </div>
            </div>
            <p className="text-lg font-semibold">{rupee(ride.fare)}</p>
          </div>
          <Stops pickup={ride.pickup} destination={ride.destination} />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button
            data-testid="finish-ride"
            type="button"
            disabled={busy}
            onClick={finish}
            className="mt-4 w-full rounded-lg bg-green-600 py-3 font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Finishing' : 'Finish Ride'}
          </button>
        </Sheet>
      )}
    </div>
  );
}

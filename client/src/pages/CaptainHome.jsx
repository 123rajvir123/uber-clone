import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage, withRole } from '../api';
import { useAuth } from '../auth';
import MapView from '../components/MapView';
import { Logo, rupee, Sheet, Stops } from '../components/ui';
import { socket } from '../socket';
import { useCaptainLink } from '../useCaptainLink';

function onlineText(hours) {
  if (!hours || hours < 0.1) return '1m';
  return hours.toFixed(1);
}

export default function CaptainHome() {
  const { captain, logoutCaptain } = useAuth();
  const gps = useCaptainLink();
  const navigate = useNavigate();
  const location = useLocation();
  const [queue, setQueue] = useState([]);
  const [confirming, setConfirming] = useState(null);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneFare, setDoneFare] = useState(location.state?.done ? location.state.fare : null);
  const ignored = useRef(new Set());
  const offer = queue[0];

  useEffect(() => {
    if (doneFare == null) return;
    const timer = setTimeout(() => setDoneFare(null), 3500);
    return () => clearTimeout(timer);
  }, [doneFare]);

  useEffect(() => {
    api.get('/rides/active', withRole('captain')).then(({ data }) => {
      if (!data.ride) return;
      if (data.ride.status === 'ongoing') {
        navigate('/captain-riding', { state: { ride: data.ride } });
      } else if (data.ride.status === 'accepted') {
        setConfirming(data.ride);
      }
    }).catch(() => {});
  }, [navigate]);

  useEffect(() => {
    function onRide(ride) {
      setQueue((current) => current.some((item) => item.id === ride.id) ? current : [...current, ride]);
    }
    function onTaken(payload) {
      setQueue((current) => current.filter((item) => item.id !== payload.id));
    }
    function onCancel(payload) {
      setQueue((current) => current.filter((item) => item.id !== payload.id));
      setConfirming((current) => (current?.id === payload.id ? null : current));
    }
    socket.on('new-ride', onRide);
    socket.on('ride-taken', onTaken);
    socket.on('ride-cancelled', onCancel);
    return () => {
      socket.off('new-ride', onRide);
      socket.off('ride-taken', onTaken);
      socket.off('ride-cancelled', onCancel);
    };
  }, []);

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const [nearby, active] = await Promise.all([
          api.get('/rides/nearby', withRole('captain')),
          api.get('/rides/active', withRole('captain'))
        ]);
        if (stop) return;
        setQueue(nearby.data.rides.filter((ride) => !ignored.current.has(ride.id)));
        const ride = active.data.ride;
        if (ride?.status === 'ongoing') {
          navigate('/captain-riding', { state: { ride } });
        } else if (ride?.status === 'accepted') {
          setConfirming(ride);
        }
      } catch { /* captain can still receive the socket event */ }
    }
    pull();
    const timer = setInterval(pull, 2000);
    return () => { stop = true; clearInterval(timer); };
  }, [navigate]);

  async function accept(ride) {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/rides/${ride.id}/accept`, {}, withRole('captain'));
      setQueue((current) => current.filter((item) => item.id !== ride.id));
      setConfirming(data.ride);
      setOtp('');
    } catch (err) {
      setError(errorMessage(err, 'Could not accept'));
      setQueue((current) => current.filter((item) => item.id !== ride.id));
    } finally {
      setBusy(false);
    }
  }

  async function start(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/rides/${confirming.id}/start`, { otp }, withRole('captain'));
      sessionStorage.setItem('uber_captain_ride', JSON.stringify(data.ride));
      navigate('/captain-riding', { state: { ride: data.ride } });
    } catch (err) {
      setError(errorMessage(err, 'Invalid OTP'));
    } finally {
      setBusy(false);
    }
  }

  const center = captain?.lat != null ? { lat: captain.lat, lng: captain.lng } : { lat: 26.4563, lng: 74.6386 };

  return (
    <div className="relative h-full">
      <MapView center={center} captain={center} />
      <div className="absolute left-4 top-4 z-10 rounded-md bg-white px-3 py-2 shadow">
        <Logo />
      </div>
      {doneFare != null && (
        <div className="absolute inset-x-4 top-16 z-20 rounded-xl bg-black px-4 py-3 text-sm text-white">
          Ride finished. {rupee(doneFare)} added to today.
        </div>
      )}


      <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-3xl bg-white px-4 pb-6 pt-4 shadow-[0_-12px_40px_rgba(0,0,0,0.16)]">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-200 text-lg font-semibold">
              {captain.firstname?.[0]}
            </div>
            <div>
              <p className="text-lg font-medium capitalize">{captain.firstname} {captain.lastname}</p>
              <p data-testid="online" className="text-sm text-green-700">
                {captain.status === 'active' ? 'Online' : 'Going online'} · {captain.vehicle.plate}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-semibold">{rupee(captain.earnedToday)}</p>
            <p className="text-sm text-gray-500">Earned</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 rounded-xl bg-gray-100 py-4 text-center">
          <div>
            <p className="text-lg font-medium">{onlineText(captain.hoursOnline)}</p>
            <p className="text-xs text-gray-500">Hours online</p>
          </div>
          <div>
            <p className="text-lg font-medium">{captain.tripsToday}</p>
            <p className="text-xs text-gray-500">Trips today</p>
          </div>
          <div>
            <p className="text-lg font-medium capitalize">{captain.vehicle.type}</p>
            <p className="text-xs text-gray-500">Vehicle</p>
          </div>
        </div>
        {!gps && <p className="mt-3 text-xs text-gray-500">Using Ajmer Junction until the browser shares your GPS.</p>}
        <button
          type="button"
          className="mt-4 w-full rounded-lg bg-gray-200 py-3 font-medium"
          onClick={() => { logoutCaptain(); navigate('/'); }}
        >
          Log out
        </button>
      </div>

      {offer && !confirming && (
        <Sheet testId="ride-popup">
          <h3 className="text-2xl font-semibold">New Ride Available</h3>
          <p className="mt-1 text-sm text-gray-500">{offer.kmAway} KM away · {rupee(offer.fare)}</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-200 font-semibold">
              {offer.user?.firstname?.[0]}
            </div>
            <p className="font-medium capitalize">{offer.user?.firstname} {offer.user?.lastname}</p>
          </div>
          <Stops pickup={offer.pickup} destination={offer.destination} />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button
              type="button"
              className="rounded-lg bg-gray-200 py-3 font-medium"
              onClick={() => {
                ignored.current.add(offer.id);
                setQueue((current) => current.slice(1));
              }}
            >
              Ignore
            </button>
            <button
              data-testid="accept-ride"
              type="button"
              disabled={busy}
              className="rounded-lg bg-green-600 py-3 font-medium text-white disabled:opacity-60"
              onClick={() => accept(offer)}
            >
              Accept
            </button>
          </div>
        </Sheet>
      )}

      {confirming && (
        <Sheet testId="otp-sheet">
          <h3 className="text-2xl font-semibold">Confirm this ride to start</h3>
          <p className="mt-1 text-sm text-gray-500">Ask the rider for the 6-digit OTP</p>
          <Stops pickup={confirming.pickup} destination={confirming.destination} />
          <form onSubmit={start}>
            <input
              data-testid="otp-input"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="OTP"
              className="mt-3 w-full rounded-lg bg-[#eee] py-3 text-center text-2xl tracking-[0.4em] outline-none"
            />
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <button
              data-testid="start-ride"
              type="submit"
              disabled={busy || otp.length !== 6}
              className="mt-4 w-full rounded-lg bg-green-600 py-3 font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Starting' : 'Start ride'}
            </button>
          </form>
        </Sheet>
      )}
    </div>
  );
}

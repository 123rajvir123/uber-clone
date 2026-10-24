import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage, tokenFor, withRole } from '../api';
import { useAuth } from '../auth';
import MapView from '../components/MapView';
import { Logo, rupee, Sheet, Stops, VEHICLES, VehicleArt } from '../components/ui';
import { socket } from '../socket';

const AJMER = { lat: 26.4499, lng: 74.6399 };

export default function Home() {
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [center, setCenter] = useState(AJMER);
  const [open, setOpen] = useState(false);
  const [activeField, setActiveField] = useState('pickup');
  const [pickupText, setPickupText] = useState('');
  const [destText, setDestText] = useState('');
  const [pickupPlace, setPickupPlace] = useState(null);
  const [destPlace, setDestPlace] = useState(null);
  const [pickupSuggestions, setPickupSuggestions] = useState([]);
  const [destSuggestions, setDestSuggestions] = useState([]);
  const [sheet, setSheet] = useState('search');
  const [quote, setQuote] = useState(null);
  const [vehicleType, setVehicleType] = useState('car');
  const [ride, setRide] = useState(null);
  const [captainPos, setCaptainPos] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(!!location.state?.done);
  const left = useRef(false);

  function goRiding(next) {
    if (left.current) return;
    left.current = true;
    sessionStorage.setItem('uber_ride', JSON.stringify(next));
    navigate('/riding', { state: { ride: next } });
  }

  function applyRide(next) {
    if (!next) return;
    setRide(next);
    setPickupText(next.pickup);
    setDestText(next.destination);
    setPickupPlace({ label: next.pickup, lat: next.pickupLat, lng: next.pickupLng });
    setDestPlace({ label: next.destination, lat: next.destLat, lng: next.destLng });
    setVehicleType(next.vehicleType);
    if (next.captain?.lat != null) setCaptainPos({ lat: next.captain.lat, lng: next.captain.lng });
    if (next.status === 'pending') setSheet('looking');
    if (next.status === 'accepted') setSheet('waiting');
    if (next.status === 'ongoing') goRiding(next);
  }

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => setCenter({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, timeout: 5000 }
    );
  }, []);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 3500);
    return () => clearTimeout(timer);
  }, [done]);

  useEffect(() => {
    const join = () => socket.emit('join', { token: tokenFor('user') });
    join();
    socket.on('connect', join);
    function onConfirmed(next) {
      setRide(next);
      setSheet('waiting');
      if (next.captain?.lat != null) setCaptainPos({ lat: next.captain.lat, lng: next.captain.lng });
    }
    function onStarted(next) { goRiding(next); }
    function onLocation(pos) {
      setCaptainPos({ lat: pos.lat, lng: pos.lng });
    }
    socket.on('ride-confirmed', onConfirmed);
    socket.on('ride-started', onStarted);
    socket.on('captain-location', onLocation);
    return () => {
      socket.off('connect', join);
      socket.off('ride-confirmed', onConfirmed);
      socket.off('ride-started', onStarted);
      socket.off('captain-location', onLocation);
    };
  }, [user.id]);

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const { data } = await api.get('/rides/active', withRole('user'));
        if (stop || !data.ride) return;
        if (data.ride.status === 'ongoing') goRiding(data.ride);
        else applyRide(data.ride);
      } catch { /* keep the current screen */ }
    }
    pull();
    const timer = setInterval(pull, 3000);
    return () => { stop = true; clearInterval(timer); };
  }, [user.id]);

  useEffect(() => {
    const query = activeField === 'pickup' ? pickupText : destText;
    const selected = activeField === 'pickup' ? pickupPlace : destPlace;
    if (query.trim().length < 2 || selected?.label === query) {
      if (activeField === 'pickup') setPickupSuggestions([]);
      else setDestSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/maps/suggestions', { params: { input: query }, ...withRole('user') });
        if (activeField === 'pickup') setPickupSuggestions(data);
        else setDestSuggestions(data);
      } catch {
        if (activeField === 'pickup') setPickupSuggestions([]);
        else setDestSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [pickupText, destText, activeField, pickupPlace, destPlace]);

  function choose(place) {
    if (activeField === 'pickup') {
      setPickupText(place.description);
      setPickupPlace({ label: place.description, lat: place.lat, lng: place.lng });
      setPickupSuggestions([]);
    } else {
      setDestText(place.description);
      setDestPlace({ label: place.description, lat: place.lat, lng: place.lng });
      setDestSuggestions([]);
    }
    setError('');
  }

  async function findTrip() {
    if (!pickupPlace || !destPlace) {
      setError('Choose both places from the list');
      setOpen(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/rides/quote', {
        pickup: pickupPlace,
        destination: destPlace
      }, withRole('user'));
      setQuote(data);
      setSheet('vehicles');
      setOpen(false);
    } catch (err) {
      setError(errorMessage(err, 'Could not find a trip'));
    } finally {
      setBusy(false);
    }
  }

  async function createRide() {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/rides/create', {
        pickup: pickupPlace,
        destination: destPlace,
        vehicleType
      }, withRole('user'));
      setRide(data.ride);
      setSheet('looking');
    } catch (err) {
      if (err.response?.status === 409) {
        const { data } = await api.get('/rides/active', withRole('user'));
        if (data.ride) applyRide(data.ride);
        else setError(errorMessage(err, 'Could not book'));
      } else {
        setError(errorMessage(err, 'Could not book'));
      }
    } finally {
      setBusy(false);
    }
  }

  async function cancelRide() {
    if (!ride) {
      setSheet('search');
      return;
    }
    try {
      await api.post(`/rides/${ride.id}/cancel`, {}, withRole('user'));
    } catch { /* already gone */ }
    setRide(null);
    setSheet('search');
  }

  const suggestions = activeField === 'pickup' ? pickupSuggestions : destSuggestions;
  const route = ride?.route?.length ? ride.route : quote?.route;
  const pickupPoint = pickupPlace ? { lat: pickupPlace.lat, lng: pickupPlace.lng } : null;
  const destPoint = destPlace ? { lat: destPlace.lat, lng: destPlace.lng } : null;
  const captainPoint = captainPos
    || (ride?.captain?.lat != null ? { lat: ride.captain.lat, lng: ride.captain.lng } : null);

  return (
    <div className="relative h-full bg-gray-200">
      <MapView center={center} pickup={pickupPoint} destination={destPoint} captain={captainPoint} route={route} />
      <div className="absolute left-4 top-4 z-10 rounded-md bg-white px-3 py-2 shadow">
        <Logo />
      </div>
      {done && (
        <div className="absolute inset-x-4 top-16 z-20 rounded-xl bg-black px-4 py-3 text-sm text-white">
          Ride completed. Hope it was a good one.
        </div>
      )}

      {sheet === 'search' && (
        <div className={`absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-3xl bg-white shadow-[0_-12px_40px_rgba(0,0,0,0.16)] ${open ? 'h-[78%]' : ''}`}>
          <div className="px-5 pb-4 pt-4">
            <div className="flex items-center justify-between">
              <h4 className="text-2xl font-semibold">Find a trip</h4>
              <div className="flex items-center gap-3">
                {open && (
                  <button type="button" aria-label="Close search" className="text-2xl leading-none" onClick={() => setOpen(false)}>⌄</button>
                )}
                <button
                  type="button"
                  className="text-sm font-medium"
                  onClick={() => { logoutUser(); navigate('/'); }}
                >
                  Log out
                </button>
              </div>
            </div>
            <div className="relative mt-4">
              <div className="absolute bottom-4 left-4 top-4 w-0.5 rounded-full bg-gray-700" />
              <span className="absolute left-[13px] top-[18px] h-2.5 w-2.5 rounded-full bg-green-600" />
              <span className="absolute bottom-[18px] left-[13px] h-2.5 w-2.5 bg-black" />
              <input
                value={pickupText}
                placeholder="Add a pick-up location"
                className="w-full rounded-lg bg-[#eee] py-3 pl-10 pr-3 text-base outline-none"
                onFocus={() => { setOpen(true); setActiveField('pickup'); }}
                onChange={(event) => { setPickupText(event.target.value); setPickupPlace(null); setActiveField('pickup'); }}
              />
              <input
                value={destText}
                placeholder="Enter your destination"
                className="mt-3 w-full rounded-lg bg-[#eee] py-3 pl-10 pr-3 text-base outline-none"
                onFocus={() => { setOpen(true); setActiveField('destination'); }}
                onChange={(event) => { setDestText(event.target.value); setDestPlace(null); setActiveField('destination'); }}
              />
            </div>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <button
              data-testid="find-trip"
              type="button"
              disabled={busy}
              onClick={findTrip}
              className="mt-4 w-full rounded-lg bg-black py-3 font-medium text-white disabled:opacity-60"
            >
              {busy ? 'Finding trip' : 'Find Trip'}
            </button>
          </div>
          {open && (
            <div className="flex-1 overflow-y-auto px-3 pb-4">
              {suggestions.map((place) => (
                <button
                  type="button"
                  key={`${place.lat}-${place.lng}-${place.description}`}
                  onClick={() => choose(place)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-gray-100"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm">📍</span>
                  <span className="text-sm leading-5">{place.description}</span>
                </button>
              ))}
              {suggestions.length === 0 && (
                <p className="px-2 py-4 text-sm text-gray-500">Type a place, like Ana Sagar or Hawa Mahal.</p>
              )}
            </div>
          )}
        </div>
      )}

      {sheet === 'vehicles' && quote && (
        <Sheet testId="vehicles">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-2xl font-semibold">Choose a Vehicle</h3>
            <button type="button" aria-label="Back" className="text-2xl" onClick={() => setSheet('search')}>⌄</button>
          </div>
          <p className="text-sm text-gray-500">{quote.distanceKm} km · {quote.durationMin} min · demo captain drives a car</p>
          <div className="mt-3 space-y-2">
            {VEHICLES.map((vehicle) => (
              <button
                type="button"
                data-testid={`vehicle-${vehicle.id}`}
                key={vehicle.id}
                onClick={() => { setVehicleType(vehicle.id); setSheet('confirm'); }}
                className="flex w-full items-center gap-3 rounded-xl border border-gray-200 p-3 text-left active:border-black"
              >
                <VehicleArt type={vehicle.id} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium">
                    {vehicle.name}
                    <span className="text-sm font-normal text-gray-600">{vehicle.people}</span>
                  </span>
                  <span className="block text-sm text-gray-500">{quote.durationMin} min</span>
                  <span className="block text-xs text-gray-500">{vehicle.blurb}</span>
                </span>
                <span className="font-semibold">{rupee(quote.fare[vehicle.id])}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {sheet === 'confirm' && quote && (
        <Sheet testId="confirm">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-2xl font-semibold">Confirm your Ride</h3>
            <button type="button" aria-label="Back" className="text-2xl" onClick={() => setSheet('vehicles')}>⌄</button>
          </div>
          <div className="flex justify-center py-2">
            <VehicleArt type={vehicleType} className="h-20 w-36" />
          </div>
          <Stops pickup={pickupPlace?.label} destination={destPlace?.label} />
          <div className="mt-3 flex items-center justify-between rounded-lg bg-gray-100 px-3 py-3">
            <span className="font-medium">Cash</span>
            <span className="font-semibold">{rupee(quote.fare[vehicleType])}</span>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <button
            data-testid="confirm-ride"
            type="button"
            disabled={busy}
            onClick={createRide}
            className="mt-4 w-full rounded-lg bg-black py-3 font-medium text-white disabled:opacity-60"
          >
            {busy ? 'Booking' : 'Confirm'}
          </button>
        </Sheet>
      )}

      {sheet === 'looking' && ride && (
        <Sheet testId="looking">
          <h3 className="text-2xl font-semibold">Looking for a driver</h3>
          <div className="relative mx-auto mt-4 flex h-24 w-24 items-center justify-center">
            <span className="radar absolute inset-0 rounded-full border-2 border-black" />
            <span className="radar absolute inset-0 rounded-full border-2 border-black [animation-delay:.6s]" />
            <VehicleArt type={ride.vehicleType} />
          </div>
          <Stops pickup={ride.pickup} destination={ride.destination} />
          <div className="mt-3 flex items-center justify-between">
            <span className="text-gray-600">Cash · {ride.distanceKm} km</span>
            <span className="font-semibold">{rupee(ride.fare)}</span>
          </div>
          <button type="button" onClick={cancelRide} className="mt-4 w-full rounded-lg bg-gray-200 py-3 font-medium">
            Cancel
          </button>
        </Sheet>
      )}

      {sheet === 'waiting' && ride && (
        <Sheet testId="waiting">
          <h3 className="text-center text-xl font-semibold">Captain is on the way</h3>
          <p className="mt-1 text-center text-sm text-gray-500">Share this OTP so the ride can start</p>
          <p data-testid="otp" className="mt-2 text-center text-3xl font-semibold tracking-[0.35em]">{ride.otp}</p>
          <div className="mt-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-200 text-lg font-semibold">
                {ride.captain?.firstname?.[0] || 'C'}
              </div>
              <div>
                <p className="font-medium capitalize">{ride.captain?.firstname} {ride.captain?.lastname}</p>
                <p className="text-sm capitalize text-gray-500">{ride.captain?.vehicle?.color} {vehicleName(ride.vehicleType)}</p>
              </div>
            </div>
            <div className="rounded border-2 border-black px-2 py-1 font-mono text-sm font-semibold tracking-wide">
              {ride.captain?.vehicle?.plate}
            </div>
          </div>
          <Stops pickup={ride.pickup} destination={ride.destination} />
          <div className="mt-2 flex items-center justify-between">
            <span>Cash</span>
            <span className="font-semibold">{rupee(ride.fare)}</span>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function vehicleName(type) {
  return VEHICLES.find((item) => item.id === type)?.name || 'ride';
}

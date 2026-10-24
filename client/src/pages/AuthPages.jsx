import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api';
import { useAuth } from '../auth';
import { Field, Logo, PrimaryButton } from '../components/ui';

function useRedirect(ready, person, path) {
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && person) navigate(path, { replace: true });
  }, [ready, person, path, navigate]);
}

export function UserLogin() {
  const { loginUser, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useRedirect(ready, user, '/home');

  async function submit(event, nextEmail = email, nextPassword = password) {
    event?.preventDefault();
    setBusy(true);
    setError('');
    try {
      await loginUser(nextEmail, nextPassword);
      navigate('/home');
    } catch (err) {
      setError(errorMessage(err, 'Could not log in'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-6 py-7">
      <div>
        <Logo />
        <form className="mt-8" onSubmit={submit}>
          <Field label="What's your email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@example.com" />
          <Field label="Enter Password" type="password" required minLength={6} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="password" />
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <PrimaryButton data-testid="login-user" className="mt-5" disabled={busy}>{busy ? 'Please wait' : 'Login'}</PrimaryButton>
        </form>
        <p className="mt-4 text-center">
          New here? <Link className="text-blue-600" to="/signup">Create new Account</Link>
        </p>
        <button
          type="button"
          className="mt-4 text-sm text-gray-500"
          onClick={() => { setEmail('rider@uber.com'); setPassword('123456'); }}
        >
          Demo rider · rider@uber.com · 123456
        </button>
      </div>
      <Link to="/captain-login" className="mt-8 flex w-full items-center justify-center rounded-lg bg-[#10b461] py-3 font-medium text-white">
        Sign in as Captain
      </Link>
    </div>
  );
}

export function UserSignup() {
  const { registerUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ firstname: '', lastname: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await registerUser(form);
      navigate('/home');
    } catch (err) {
      setError(errorMessage(err, 'Could not create the account'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto px-6 py-7">
      <Logo />
      <form className="mt-6" onSubmit={submit}>
        <h3 className="text-lg font-medium">What's your name</h3>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <input required minLength={2} placeholder="First name" value={form.firstname} onChange={set('firstname')} className="rounded-lg bg-[#eeeeee] px-3 py-3 outline-none" />
          <input required minLength={2} placeholder="Last name" value={form.lastname} onChange={set('lastname')} className="rounded-lg bg-[#eeeeee] px-3 py-3 outline-none" />
        </div>
        <Field label="What's your email" type="email" required value={form.email} onChange={set('email')} placeholder="email@example.com" />
        <Field label="Enter Password" type="password" required minLength={6} value={form.password} onChange={set('password')} placeholder="password" />
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <PrimaryButton className="mt-5" disabled={busy}>{busy ? 'Please wait' : 'Create account'}</PrimaryButton>
      </form>
      <p className="mt-4 text-center">
        Already have an account? <Link className="text-blue-600" to="/login">Login here</Link>
      </p>
      <Link to="/captain-signup" className="mt-6 flex w-full items-center justify-center rounded-lg bg-[#10b461] py-3 font-medium text-white">
        Register as a Captain
      </Link>
    </div>
  );
}

export function CaptainLogin() {
  const { loginCaptain, captain, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useRedirect(ready, captain, '/captain-home');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await loginCaptain(email, password);
      navigate('/captain-home');
    } catch (err) {
      setError(errorMessage(err, 'Could not log in'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-6 py-7">
      <div>
        <Logo />
        <form className="mt-8" onSubmit={submit}>
          <Field label="What's your email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@example.com" />
          <Field label="Enter Password" type="password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="password" />
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <PrimaryButton data-testid="login-captain" className="mt-5" disabled={busy}>{busy ? 'Please wait' : 'Login'}</PrimaryButton>
        </form>
        <p className="mt-4 text-center">
          Join a fleet? <Link className="text-blue-600" to="/captain-signup">Register as a Captain</Link>
        </p>
        <button
          type="button"
          className="mt-4 text-sm text-gray-500"
          onClick={() => { setEmail('captain@uber.com'); setPassword('123456'); }}
        >
          Demo captain · captain@uber.com · 123456 · car
        </button>
      </div>
      <Link to="/login" className="mt-8 flex w-full items-center justify-center rounded-lg bg-[#c2410c] py-3 font-medium text-white">
        Sign in as User
      </Link>
    </div>
  );
}

export function CaptainSignup() {
  const { registerCaptain } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstname: '',
    lastname: '',
    email: '',
    password: '',
    vehicleColor: '',
    vehiclePlate: '',
    vehicleCapacity: '4',
    vehicleType: 'car'
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await registerCaptain({ ...form, vehicleCapacity: Number(form.vehicleCapacity) });
      navigate('/captain-home');
    } catch (err) {
      setError(errorMessage(err, 'Could not create the captain'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto px-6 py-7">
      <Logo />
      <form className="mt-6" onSubmit={submit}>
        <h3 className="text-lg font-medium">What's our captain's name</h3>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <input required minLength={2} placeholder="First name" value={form.firstname} onChange={set('firstname')} className="rounded-lg bg-[#eeeeee] px-3 py-3 outline-none" />
          <input required minLength={2} placeholder="Last name" value={form.lastname} onChange={set('lastname')} className="rounded-lg bg-[#eeeeee] px-3 py-3 outline-none" />
        </div>
        <Field label="What's your email" type="email" required value={form.email} onChange={set('email')} placeholder="email@example.com" />
        <Field label="Enter Password" type="password" required minLength={6} value={form.password} onChange={set('password')} placeholder="password" />
        <h3 className="mt-6 text-lg font-medium">Vehicle information</h3>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <input required minLength={2} placeholder="Vehicle color" value={form.vehicleColor} onChange={set('vehicleColor')} className="rounded-lg bg-[#eeeeee] px-3 py-3 outline-none" />
          <input required minLength={4} placeholder="Plate" value={form.vehiclePlate} onChange={set('vehiclePlate')} className="rounded-lg bg-[#eeeeee] px-3 py-3 uppercase outline-none" />
          <input required type="number" min="1" max="8" placeholder="Capacity" value={form.vehicleCapacity} onChange={set('vehicleCapacity')} className="rounded-lg bg-[#eeeeee] px-3 py-3 outline-none" />
          <select value={form.vehicleType} onChange={set('vehicleType')} className="rounded-lg bg-[#eeeeee] px-3 py-3 outline-none">
            <option value="car">car</option>
            <option value="moto">moto</option>
            <option value="auto">auto</option>
          </select>
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <PrimaryButton className="mt-5" disabled={busy}>{busy ? 'Please wait' : 'Create captain account'}</PrimaryButton>
      </form>
      <p className="mt-4 pb-6 text-center">
        Already a captain? <Link className="text-blue-600" to="/captain-login">Login here</Link>
      </p>
    </div>
  );
}

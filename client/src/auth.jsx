import axios from 'axios';
import { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, CAPTAIN_KEY, tokenFor, USER_KEY, withRole } from './api';

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [captain, setCaptain] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const userToken = localStorage.getItem(USER_KEY);
      const captainToken = localStorage.getItem(CAPTAIN_KEY);
      if (userToken) {
        try {
          const { data } = await api.get('/users/profile', withRole('user'));
          if (!cancel) setUser(data.user);
        } catch {
          localStorage.removeItem(USER_KEY);
        }
      }
      if (captainToken) {
        try {
          const { data } = await api.get('/captains/profile', withRole('captain'));
          if (!cancel) setCaptain(data.captain);
        } catch {
          localStorage.removeItem(CAPTAIN_KEY);
        }
      }
      if (!cancel) setReady(true);
    })();
    return () => { cancel = true; };
  }, []);

  async function loginUser(email, password) {
    const { data } = await axios.post('/api/users/login', { email, password });
    localStorage.setItem(USER_KEY, data.token);
    setUser(data.user);
    return data.user;
  }

  async function registerUser(body) {
    const { data } = await axios.post('/api/users/register', body);
    localStorage.setItem(USER_KEY, data.token);
    setUser(data.user);
    return data.user;
  }

  function logoutUser() {
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }

  async function loginCaptain(email, password) {
    const { data } = await axios.post('/api/captains/login', { email, password });
    localStorage.setItem(CAPTAIN_KEY, data.token);
    setCaptain(data.captain);
    return data.captain;
  }

  async function registerCaptain(body) {
    const { data } = await axios.post('/api/captains/register', body);
    localStorage.setItem(CAPTAIN_KEY, data.token);
    setCaptain(data.captain);
    return data.captain;
  }

  function logoutCaptain() {
    const token = tokenFor('captain');
    if (token) {
      fetch('/api/captains/status', {
        method: 'PATCH',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'inactive' })
      }).catch(() => {});
    }
    localStorage.removeItem(CAPTAIN_KEY);
    setCaptain(null);
  }

  return (
    <AuthContext.Provider value={{
      user,
      captain,
      ready,
      setCaptain,
      loginUser,
      registerUser,
      logoutUser,
      loginCaptain,
      registerCaptain,
      logoutCaptain
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function Boot() {
  return (
    <div className="flex h-full items-end bg-black p-7 text-white">
      <div>
        <div className="text-4xl font-black tracking-tight">Uber</div>
        <p className="mt-2 text-white/70">Getting your trip ready</p>
      </div>
    </div>
  );
}

export function UserOnly({ children }) {
  const { ready, user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && !user) navigate('/login', { replace: true });
  }, [ready, user, navigate]);
  if (!ready || !user) return <Boot />;
  return children;
}

export function CaptainOnly({ children }) {
  const { ready, captain } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && !captain) navigate('/captain-login', { replace: true });
  }, [ready, captain, navigate]);
  if (!ready || !captain) return <Boot />;
  return children;
}

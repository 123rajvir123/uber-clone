import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, CaptainOnly, UserOnly } from './auth';
import CaptainHome from './pages/CaptainHome';
import CaptainRiding from './pages/CaptainRiding';
import { CaptainLogin, CaptainSignup, UserLogin, UserSignup } from './pages/AuthPages';
import Home from './pages/Home';
import Riding from './pages/Riding';
import Start from './pages/Start';

export default function App() {
  return (
    <div className="shell">
      <div className="phone">
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Start />} />
              <Route path="/login" element={<UserLogin />} />
              <Route path="/signup" element={<UserSignup />} />
              <Route path="/captain-login" element={<CaptainLogin />} />
              <Route path="/captain-signup" element={<CaptainSignup />} />
              <Route path="/home" element={<UserOnly><Home /></UserOnly>} />
              <Route path="/riding" element={<UserOnly><Riding /></UserOnly>} />
              <Route path="/captain-home" element={<CaptainOnly><CaptainHome /></CaptainOnly>} />
              <Route path="/captain-riding" element={<CaptainOnly><CaptainRiding /></CaptainOnly>} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { Logo } from '../components/ui';

const PHOTO = '/cover.jpg';

export default function Start() {
  return (
    <div className="relative flex h-full flex-col justify-between bg-neutral-900">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${PHOTO})` }} />
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-black/20" />
      <Logo light className="relative z-10 px-7 pt-8" />
      <div className="relative z-10 bg-white px-5 pb-8 pt-5">
        <h2 className="text-[30px] font-semibold leading-tight">Get Started with Uber</h2>
        <Link data-testid="continue" to="/login" className="mt-5 flex w-full items-center justify-center rounded-lg bg-black py-3 font-medium text-white">
          Continue
        </Link>
      </div>
    </div>
  );
}

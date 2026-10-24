export const VEHICLES = [
  { id: 'car', name: 'UberGo', people: 4, blurb: 'Affordable, compact rides' },
  { id: 'moto', name: 'Moto', people: 1, blurb: 'Affordable motorcycle rides' },
  { id: 'auto', name: 'UberAuto', people: 3, blurb: 'Affordable auto rides' }
];

export function rupee(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

export function vehicleName(type) {
  return VEHICLES.find((item) => item.id === type)?.name || 'UberGo';
}

export function Logo({ light = false, className = '' }) {
  return (
    <div className={`select-none text-[28px] font-black leading-none tracking-tighter ${light ? 'text-white' : 'text-black'} ${className}`}>
      Uber
    </div>
  );
}

export function VehicleArt({ type, className = 'h-14 w-24' }) {
  if (type === 'moto') {
    return (
      <svg viewBox="0 0 120 64" className={className} aria-hidden="true">
        <circle cx="28" cy="44" r="12" fill="none" stroke="#111" strokeWidth="5" />
        <circle cx="92" cy="44" r="12" fill="none" stroke="#111" strokeWidth="5" />
        <path d="M28 44h26l14-20h22l8 12" fill="none" stroke="#111" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M62 24h16" stroke="#111" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'auto') {
    return (
      <svg viewBox="0 0 120 64" className={className} aria-hidden="true">
        <rect x="26" y="14" width="58" height="30" rx="6" fill="#f5c518" stroke="#111" strokeWidth="3" />
        <path d="M26 30h58" stroke="#111" strokeWidth="3" />
        <rect x="78" y="20" width="18" height="14" rx="2" fill="#111" />
        <circle cx="40" cy="50" r="7" fill="#111" />
        <circle cx="70" cy="50" r="7" fill="#111" />
        <circle cx="96" cy="46" r="7" fill="#111" />
        <circle cx="40" cy="50" r="2.5" fill="#eee" />
        <circle cx="70" cy="50" r="2.5" fill="#eee" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 64" className={className} aria-hidden="true">
      <path d="M16 40c1-10 8-14 16-16l12-12h34l14 12c10 2 16 8 16 16v6H16v-6z" fill="#111" />
      <path d="M42 14h30l8 12H36l6-12z" fill="#d7e2ee" />
      <circle cx="36" cy="48" r="8" fill="#111" />
      <circle cx="84" cy="48" r="8" fill="#111" />
      <circle cx="36" cy="48" r="3" fill="#e5e7eb" />
      <circle cx="84" cy="48" r="3" fill="#e5e7eb" />
    </svg>
  );
}

export function Stops({ pickup, destination }) {
  return (
    <div className="relative mt-3 pl-1">
      <div className="absolute bottom-3 left-[7px] top-3 w-0.5 bg-gray-300" />
      <div className="flex items-start gap-3 py-1.5">
        <span className="relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full bg-green-600 ring-4 ring-white" />
        <p className="text-sm leading-5">{pickup}</p>
      </div>
      <div className="flex items-start gap-3 py-1.5">
        <span className="relative z-10 mt-1 h-3.5 w-3.5 shrink-0 bg-black ring-4 ring-white" />
        <p className="text-sm leading-5">{destination}</p>
      </div>
    </div>
  );
}

export function Sheet({ children, testId }) {
  return (
    <div data-testid={testId} className="sheet-up absolute inset-x-0 bottom-0 z-30 max-h-[88%] overflow-y-auto rounded-t-3xl bg-white px-4 pb-6 pt-3 shadow-[0_-12px_40px_rgba(0,0,0,0.18)]">
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-gray-300" />
      {children}
    </div>
  );
}

export function Field({ label, ...props }) {
  return (
    <label className="mt-4 block">
      <span className="mb-2 block text-base font-medium">{label}</span>
      <input
        className="w-full rounded-lg border border-transparent bg-[#eeeeee] px-4 py-3 text-base outline-none focus:border-black"
        {...props}
      />
    </label>
  );
}

export function PrimaryButton({ children, className = '', ...props }) {
  return (
    <button
      className={`w-full rounded-lg bg-black py-3 text-center font-medium text-white disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

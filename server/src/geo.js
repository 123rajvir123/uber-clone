const UA = 'uber-clone-local/1.0 (personal demo)';

export const PLACES = [
  { description: 'Ana Sagar Lake, Ajmer', lat: 26.4746, lng: 74.62 },
  { description: 'Ajmer Sharif Dargah, Ajmer', lat: 26.4561, lng: 74.6278 },
  { description: 'Ajmer Junction Railway Station, Ajmer', lat: 26.4563, lng: 74.6386 },
  { description: 'Mayo College, Ajmer', lat: 26.4768, lng: 74.6485 },
  { description: 'Pushkar Lake, Pushkar', lat: 26.4872, lng: 74.5549 },
  { description: 'Brahma Temple, Pushkar', lat: 26.4876, lng: 74.551 },
  { description: 'Kishangarh Market, Kishangarh', lat: 26.5906, lng: 74.856 },
  { description: 'Jaipur International Airport, Jaipur', lat: 26.8242, lng: 75.8122 },
  { description: 'Hawa Mahal, Jaipur', lat: 26.9239, lng: 75.8267 },
  { description: 'City Palace, Jaipur', lat: 26.9258, lng: 75.8237 },
  { description: 'Albert Hall Museum, Jaipur', lat: 26.9116, lng: 75.8195 },
  { description: 'Amber Fort, Jaipur', lat: 26.9855, lng: 75.8513 },
  { description: 'India Gate, New Delhi', lat: 28.6129, lng: 77.2295 },
  { description: 'Connaught Place, New Delhi', lat: 28.6315, lng: 77.2167 },
  { description: 'Gateway of India, Mumbai', lat: 18.922, lng: 72.8347 },
  { description: 'Marine Drive, Mumbai', lat: 18.9432, lng: 72.8231 }
];

const RATES = {
  auto: { base: 30, km: 10, min: 2 },
  car: { base: 50, km: 15, min: 3 },
  moto: { base: 20, km: 8, min: 1.5 }
};

export function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function fares(distanceM, durationS) {
  const km = distanceM / 1000;
  const minutes = durationS / 60;
  const out = {};
  for (const [type, rate] of Object.entries(RATES)) {
    out[type] = Math.round(rate.base + km * rate.km + minutes * rate.min);
  }
  return out;
}

function localMatches(input) {
  const query = input.trim().toLowerCase();
  if (query.length < 2) return [];
  return PLACES.filter((place) => place.description.toLowerCase().includes(query));
}

async function nominatim(input) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(input)}`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(1200),
    headers: { 'User-Agent': UA, Accept: 'application/json' }
  });
  if (!response.ok) return [];
  const rows = await response.json();
  return rows.map((row) => ({
    description: String(row.display_name || '').split(',').slice(0, 4).join(',').trim(),
    lat: Number(row.lat),
    lng: Number(row.lon)
  })).filter((place) => place.description && Number.isFinite(place.lat) && Number.isFinite(place.lng));
}

function dedupe(places) {
  const seen = new Set();
  const out = [];
  for (const place of places) {
    const key = place.description.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(place);
  }
  return out;
}

export async function suggestions(input) {
  const query = String(input || '').trim();
  if (query.length < 2 || query.length > 80) return [];
  const local = localMatches(query);
  if (local.length >= 3) return local.slice(0, 6);
  let remote = [];
  try {
    remote = await nominatim(query);
  } catch {
    remote = [];
  }
  return dedupe([...local, ...remote]).slice(0, 6);
}

export async function quoteTrip(pickup, destination) {
  const straightKm = haversine(pickup.lat, pickup.lng, destination.lat, destination.lng);
  let distanceM = straightKm * 1000 * 1.35;
  let durationS = (distanceM / 1000 / 28) * 3600;
  let route = [[pickup.lat, pickup.lng], [destination.lat, destination.lng]];

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${pickup.lng},${pickup.lat};${destination.lng},${destination.lat}?overview=simplified&geometries=geojson`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': UA }
    });
    if (response.ok) {
      const data = await response.json();
      const road = data.routes?.[0];
      if (road) {
        distanceM = road.distance;
        durationS = road.duration;
        route = (road.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
      }
    }
  } catch {
    /* straight-line fallback already set */
  }

  return {
    distanceM,
    durationS,
    distanceKm: Math.round((distanceM / 1000) * 10) / 10,
    durationMin: Math.max(1, Math.round(durationS / 60)),
    fare: fares(distanceM, durationS),
    route
  };
}

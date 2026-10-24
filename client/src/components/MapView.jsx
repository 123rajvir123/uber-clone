import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const AJMER = { lat: 26.4499, lng: 74.6399 };

function addDot(group, point, html, size) {
  const icon = L.divIcon({
    className: 'uber-dot',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
  L.marker([point.lat, point.lng], { icon, keyboard: false }).addTo(group);
}

export default function MapView({ center, pickup, destination, captain, route }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const tripRef = useRef(null);
  const capRef = useRef(null);
  const routeKey = route?.length ? `${route.length}:${route[0]?.[0]}:${route[route.length - 1]?.[1]}` : '';

  useEffect(() => {
    const map = L.map(el.current, { zoomControl: false }).setView([AJMER.lat, AJMER.lng], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19
    }).addTo(map);
    tripRef.current = L.layerGroup().addTo(map);
    capRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const kick = () => map.invalidateSize();
    const timers = [150, 500, 1200].map((ms) => setTimeout(kick, ms));
    const observer = new ResizeObserver(kick);
    observer.observe(el.current);
    window.addEventListener('resize', kick);
    return () => {
      timers.forEach(clearTimeout);
      observer.disconnect();
      window.removeEventListener('resize', kick);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = tripRef.current;
    if (!map || !group) return;
    group.clearLayers();
    const bounds = [];
    if (pickup) {
      addDot(group, pickup, '<div style="width:14px;height:14px;border-radius:99px;background:#16a34a;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>', 14);
      bounds.push([pickup.lat, pickup.lng]);
    }
    if (destination) {
      addDot(group, destination, '<div style="width:12px;height:12px;background:#111;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>', 12);
      bounds.push([destination.lat, destination.lng]);
    }
    if (route?.length > 1) {
      L.polyline(route, { color: '#111', weight: 5, opacity: 0.88 }).addTo(group);
    }
    if (bounds.length > 1) {
      map.fitBounds(bounds, { paddingTopLeft: [28, 72], paddingBottomRight: [28, 230], maxZoom: 15 });
    } else if (center) {
      map.setView([center.lat, center.lng], 14);
    }
  }, [pickup?.lat, pickup?.lng, destination?.lat, destination?.lng, routeKey, center?.lat, center?.lng, route]);

  useEffect(() => {
    const group = capRef.current;
    if (!group) return;
    group.clearLayers();
    if (captain?.lat == null) return;
    addDot(
      group,
      captain,
      '<div style="width:18px;height:18px;border-radius:6px;background:#111;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.45)"></div>',
      18
    );
  }, [captain?.lat, captain?.lng]);

  return <div ref={el} className="h-full w-full" />;
}

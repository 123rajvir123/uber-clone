import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  firstname TEXT NOT NULL,
  lastname TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  socket_id TEXT,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS captains (
  id TEXT PRIMARY KEY,
  firstname TEXT NOT NULL,
  lastname TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  socket_id TEXT,
  status TEXT NOT NULL DEFAULT 'inactive',
  vehicle_color TEXT NOT NULL,
  vehicle_plate TEXT NOT NULL,
  vehicle_capacity INTEGER NOT NULL,
  vehicle_type TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  active_since BIGINT,
  online_ms BIGINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS rides (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  captain_id TEXT,
  pickup TEXT NOT NULL,
  destination TEXT NOT NULL,
  pickup_lat DOUBLE PRECISION NOT NULL,
  pickup_lng DOUBLE PRECISION NOT NULL,
  dest_lat DOUBLE PRECISION NOT NULL,
  dest_lng DOUBLE PRECISION NOT NULL,
  vehicle_type TEXT NOT NULL,
  fare INTEGER NOT NULL,
  otp TEXT NOT NULL,
  status TEXT NOT NULL,
  distance_m DOUBLE PRECISION NOT NULL,
  duration_s DOUBLE PRECISION NOT NULL,
  route_json TEXT,
  paid INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);
`;

const NUMERIC = new Set([
  'created_at', 'active_since', 'online_ms', 'vehicle_capacity', 'fare', 'paid',
  'lat', 'lng', 'pickup_lat', 'pickup_lng', 'dest_lat', 'dest_lng',
  'distance_m', 'duration_s', 'earned', 'trips'
]);

function shape(row) {
  if (!row) return undefined;
  const next = { ...row };
  for (const key of Object.keys(next)) {
    if (next[key] != null && NUMERIC.has(key)) next[key] = Number(next[key]);
  }
  return next;
}

function toPg(sql) {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

let opening;

function open() {
  if (!opening) opening = createSession();
  return opening;
}

async function createSession() {
  if (process.env.DATABASE_URL) return createPg();
  return createSqlite();
}

function postgresUrl() {
  return process.env.DATABASE_URL_UNPOOLED
    || process.env.POSTGRES_URL_NON_POOLING
    || process.env.DATABASE_URL;
}

async function createPg() {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(postgresUrl());
  const statements = SCHEMA.split(';').map((part) => part.trim()).filter(Boolean);
  for (const statement of statements) await sql.query(statement);
  return {
    async many(text, params = []) {
      const result = await sql.query(toPg(text), params);
      const list = Array.isArray(result) ? result : (result?.rows || []);
      return list.map(shape);
    }
  };
}

async function createSqlite() {
  const { DatabaseSync } = await import('node:sqlite');
  const dir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'app.db'));
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA busy_timeout = 3000');
  db.exec(SCHEMA);
  return {
    async many(text, params = []) {
      const statement = db.prepare(text);
      const returns = /^\s*(select|with)\b/i.test(text) || /\breturning\b/i.test(text);
      if (!returns) {
        statement.run(...params);
        return [];
      }
      return statement.all(...params).map(shape);
    }
  };
}

async function many(text, params) {
  const db = await open();
  return db.many(text, params);
}

async function one(text, params) {
  const rows = await many(text, params);
  return rows[0];
}

const newId = () => crypto.randomUUID();

export function createUser({ firstname, lastname, email, password }) {
  const id = newId();
  return many(
    `INSERT INTO users (id, firstname, lastname, email, password, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, firstname, lastname, email, password, Date.now()]
  ).then(() => findUserById(id));
}

export function findUserByEmail(email) {
  return one('SELECT * FROM users WHERE email = ?', [email]);
}

export function findUserById(id) {
  return one('SELECT * FROM users WHERE id = ?', [id]);
}

export function setUserSocket(id, socketId) {
  return many('UPDATE users SET socket_id = ? WHERE id = ?', [socketId, id]);
}

export function clearSocket(table, socketId) {
  if (table !== 'users' && table !== 'captains') throw new Error('Bad table');
  return many(`UPDATE ${table} SET socket_id = NULL WHERE socket_id = ?`, [socketId]);
}

export function createCaptain(fields) {
  const id = newId();
  return many(
    `INSERT INTO captains (
      id, firstname, lastname, email, password, vehicle_color, vehicle_plate,
      vehicle_capacity, vehicle_type, lat, lng, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      fields.firstname,
      fields.lastname,
      fields.email,
      fields.password,
      fields.vehicleColor,
      fields.vehiclePlate,
      fields.vehicleCapacity,
      fields.vehicleType,
      fields.lat ?? null,
      fields.lng ?? null,
      Date.now()
    ]
  ).then(() => findCaptainById(id));
}

export function findCaptainByEmail(email) {
  return one('SELECT * FROM captains WHERE email = ?', [email]);
}

export function findCaptainById(id) {
  return one('SELECT * FROM captains WHERE id = ?', [id]);
}

export function setCaptainSocket(id, socketId) {
  return many('UPDATE captains SET socket_id = ? WHERE id = ?', [socketId, id]);
}

export function updateCaptainLocation(id, lat, lng) {
  return many('UPDATE captains SET lat = ?, lng = ? WHERE id = ?', [lat, lng, id]);
}

export async function setCaptainStatus(id, status) {
  const now = Date.now();
  const captain = await findCaptainById(id);
  if (!captain) return null;
  if (status === 'active') {
    await many(
      `UPDATE captains SET status = 'active', active_since = COALESCE(active_since, ?) WHERE id = ?`,
      [now, id]
    );
  } else {
    const extra = captain.active_since ? Math.max(0, now - captain.active_since) : 0;
    await many(
      `UPDATE captains SET status = 'inactive', online_ms = online_ms + ?, active_since = NULL WHERE id = ?`,
      [extra, id]
    );
  }
  return findCaptainById(id);
}

export function hoursOnline(captain) {
  const live = captain.active_since ? Date.now() - captain.active_since : 0;
  return Math.round(((captain.online_ms + live) / 3600000) * 10) / 10;
}

export async function statsFor(captainId) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const today = await one(
    `SELECT COUNT(*) AS trips, COALESCE(SUM(fare), 0) AS earned
     FROM rides WHERE captain_id = ? AND status = 'completed' AND created_at >= ?`,
    [captainId, start.getTime()]
  );
  const total = await one(
    `SELECT COUNT(*) AS trips, COALESCE(SUM(fare), 0) AS earned
     FROM rides WHERE captain_id = ? AND status = 'completed'`,
    [captainId]
  );
  return {
    earnedToday: today?.earned || 0,
    tripsToday: today?.trips || 0,
    tripsTotal: total?.trips || 0
  };
}

export function insertRide(fields) {
  const id = newId();
  return many(
    `INSERT INTO rides (
      id, user_id, pickup, destination, pickup_lat, pickup_lng, dest_lat, dest_lng,
      vehicle_type, fare, otp, status, distance_m, duration_s, route_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
    [
      id,
      fields.userId,
      fields.pickup,
      fields.destination,
      fields.pickupLat,
      fields.pickupLng,
      fields.destLat,
      fields.destLng,
      fields.vehicleType,
      fields.fare,
      fields.otp,
      fields.distanceM,
      fields.durationS,
      JSON.stringify(fields.route || []),
      Date.now()
    ]
  ).then(() => getRide(id));
}

export function getRide(id) {
  return one('SELECT * FROM rides WHERE id = ?', [id]);
}

export function activeForUser(userId) {
  return one(
    `SELECT * FROM rides
     WHERE user_id = ? AND status IN ('pending', 'accepted', 'ongoing')
     ORDER BY created_at DESC LIMIT 1`,
    [userId]
  );
}

export function activeForCaptain(captainId) {
  return one(
    `SELECT * FROM rides
     WHERE captain_id = ? AND status IN ('accepted', 'ongoing')
     ORDER BY created_at DESC LIMIT 1`,
    [captainId]
  );
}

export function listPending(vehicleType) {
  return many(
    `SELECT * FROM rides WHERE status = 'pending' AND vehicle_type = ? ORDER BY created_at ASC`,
    [vehicleType]
  );
}

export function listOnlineCaptains(vehicleType) {
  return many(
    `SELECT * FROM captains WHERE vehicle_type = ? AND status = 'active'`,
    [vehicleType]
  );
}

export async function captainHasJob(id) {
  const row = await one(
    `SELECT id FROM rides WHERE captain_id = ? AND status IN ('accepted', 'ongoing') LIMIT 1`,
    [id]
  );
  return !!row;
}

async function changed(text, params) {
  const rows = await many(text, params);
  return rows.length === 1;
}

export async function acceptRide(rideId, captainId) {
  const ok = await changed(
    `UPDATE rides SET status = 'accepted', captain_id = ?
     WHERE id = ? AND status = 'pending'
     RETURNING id`,
    [captainId, rideId]
  );
  return ok ? getRide(rideId) : null;
}

export async function startRide(rideId, captainId) {
  const ok = await changed(
    `UPDATE rides SET status = 'ongoing'
     WHERE id = ? AND captain_id = ? AND status = 'accepted'
     RETURNING id`,
    [rideId, captainId]
  );
  return ok ? getRide(rideId) : null;
}

export async function endRide(rideId, captainId) {
  const ok = await changed(
    `UPDATE rides SET status = 'completed'
     WHERE id = ? AND captain_id = ? AND status = 'ongoing' AND paid = 1
     RETURNING id`,
    [rideId, captainId]
  );
  return ok ? getRide(rideId) : null;
}

export function cancelRide(rideId, userId) {
  return changed(
    `UPDATE rides SET status = 'cancelled'
     WHERE id = ? AND user_id = ? AND status = 'pending'
     RETURNING id`,
    [rideId, userId]
  );
}

export async function markPaid(rideId, userId) {
  const ok = await changed(
    `UPDATE rides SET paid = 1
     WHERE id = ? AND user_id = ? AND status = 'ongoing'
     RETURNING id`,
    [rideId, userId]
  );
  return ok ? getRide(rideId) : null;
}

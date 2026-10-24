import axios from 'axios';

export const USER_KEY = 'uber_user_token';
export const CAPTAIN_KEY = 'uber_captain_token';

export const api = axios.create({ baseURL: '/api' });

export function tokenFor(role) {
  return localStorage.getItem(role === 'captain' ? CAPTAIN_KEY : USER_KEY) || '';
}

export function withRole(role) {
  return { headers: { Authorization: `Bearer ${tokenFor(role)}` } };
}

export function errorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

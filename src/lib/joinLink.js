// Join links + QR payloads for SplitCart rooms.
// The QR encodes a normal web link: <app address>?join=CODE&r=RESTAURANT&host=NAME
// Opening it (by scanning with a phone camera or the in-app scanner) pre-fills the Join screen.
// Without a backend, a device that didn't create the room builds a local copy from the link.

import { normalizeCode, ROOM_CODE_LENGTH } from './room.js';

export function buildJoinUrl(base, { code, restaurantId, hostName }) {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('join', code);
  if (restaurantId) url.searchParams.set('r', restaurantId);
  if (hostName) url.searchParams.set('host', hostName);
  return url.toString();
}

/** Accepts a full join link or a bare room code. Returns { code, restaurantId, hostName } or null. */
export function parseJoinPayload(text) {
  const raw = (text || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const code = normalizeCode(url.searchParams.get('join'));
    if (code.length !== ROOM_CODE_LENGTH) return null;
    return {
      code,
      restaurantId: url.searchParams.get('r') || null,
      hostName: (url.searchParams.get('host') || '').trim().slice(0, 24) || null,
    };
  } catch {
    const code = normalizeCode(raw);
    return code.length === ROOM_CODE_LENGTH && /^[A-Z0-9]+$/.test(raw.toUpperCase().replace(/[\s-]/g, '')) ? { code, restaurantId: null, hostName: null } : null;
  }
}

/** A link a phone can open: http(s) and not localhost / loopback. */
export function isPhoneReachable(base) {
  try {
    const u = new URL(base);
    if (!/^https?:$/.test(u.protocol)) return false;
    return !['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(u.hostname);
  } catch {
    return false;
  }
}

/** Current page address without query/hash, used as the default link base. */
export function currentPageBase(loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc) return '';
  return `${loc.origin === 'null' ? 'file://' : loc.origin}${loc.pathname}`;
}

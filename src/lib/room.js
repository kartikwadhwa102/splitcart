// Mock room utilities. In production these would be server-issued.

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L to avoid confusion
export const ROOM_CODE_LENGTH = 6;

export function generateRoomCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return code;
}

export const normalizeCode = (raw) => (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export function validateRoomCode(raw, activeRoomCode) {
  const code = normalizeCode(raw);
  if (!code) return 'Enter a room code.';
  if (code.length !== ROOM_CODE_LENGTH) return `Room codes are ${ROOM_CODE_LENGTH} characters.`;
  if (!activeRoomCode || code !== activeRoomCode) return 'No room found with that code. Check it with the room creator.';
  return null;
}

export function validateName(raw, existingNames = [], max = 20) {
  const name = (raw || '').trim().replace(/\s+/g, ' ');
  if (!name) return 'Please enter your name.';
  if (name.length > max) return `Keep it under ${max} characters.`;
  if (existingNames.some((n) => n.toLowerCase() === name.toLowerCase()))
    return `“${name}” is already in this room. Try a nickname or add an initial.`;
  return null;
}

export const makeId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Deterministic hash used to draw the QR-style pattern (NOT a real, scannable QR code). */
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

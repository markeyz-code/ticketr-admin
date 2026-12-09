const WINDOW_MS = 60_000;
const SEEDED_VERSION = 'tq2';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signWindow(ticketId: string, windowIdx: number, qrSeed: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('WebCrypto unavailable');
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(qrSeed),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${ticketId}.${windowIdx}`));
  return toBase64Url(new Uint8Array(sig)).slice(0, 32);
}

/**
 * Generates a rotating `tq2.` QR token locally in the browser using the ticket's `qrSeed`.
 * Matches `backend/src/ticket/dynamic-qr.util.ts` byte-for-byte.
 */
export async function computeLocalDynamicQrToken(
  ticketId: string,
  qrSeed: string,
  now = Date.now(),
): Promise<string> {
  const windowIdx = Math.floor(now / WINDOW_MS);
  const sig = await signWindow(ticketId, windowIdx, qrSeed);
  return `${SEEDED_VERSION}.${ticketId}.${windowIdx}.${sig}`;
}

export function parseSeededQrToken(token: string): {
  version: string;
  ticketId: string;
  window: number;
  provided: string;
} | null {
  const parts = String(token || '').trim().split('.');
  if (parts.length !== 4) return null;
  const [version, ticketId, rawWindow, provided] = parts;
  const window = Number(rawWindow);
  if (!ticketId || !Number.isFinite(window) || !provided) return null;
  return { version, ticketId, window, provided };
}

/**
 * Verifies a `tq2.` rotating QR token completely offline against a ticket's `qrSeed`.
 */
export async function verifyLocalDynamicQrToken(
  token: string,
  expectedTicketId: string,
  qrSeed: string,
  now = Date.now(),
  windowTolerance = 2,
): Promise<boolean> {
  const parsed = parseSeededQrToken(token);
  if (!parsed || parsed.version !== SEEDED_VERSION || !qrSeed) return false;
  if (parsed.ticketId !== expectedTicketId) return false;

  const current = Math.floor(now / WINDOW_MS);
  if (
    parsed.window < current - windowTolerance ||
    parsed.window > current + windowTolerance
  ) {
    return false;
  }

  const expected = await signWindow(parsed.ticketId, parsed.window, qrSeed);
  if (expected.length !== parsed.provided.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ parsed.provided.charCodeAt(i);
  }
  return diff === 0;
}

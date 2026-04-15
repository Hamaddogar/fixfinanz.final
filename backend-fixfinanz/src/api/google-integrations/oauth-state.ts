import { createHmac, timingSafeEqual } from 'crypto';

function b64urlEncode(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function b64urlDecodeToString(s: string): string {
  const padded = s.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export type GoogleOauthStatePayload = {
  v: 1;
  uid: string;
  rp?: string;
  iat: number;
  exp: number;
};

export function signGoogleOauthState(
  payload: Omit<GoogleOauthStatePayload, 'v'>,
  secret: string,
): string {
  const full: GoogleOauthStatePayload = { v: 1, ...payload };
  const json = JSON.stringify(full);
  const body = b64urlEncode(Buffer.from(json, 'utf8'));
  const sig = b64urlEncode(createHmac('sha256', secret).update(body).digest());
  return `gi.${body}.${sig}`;
}

export function verifyGoogleOauthState(
  state: string | undefined,
  secret: string,
): GoogleOauthStatePayload | null {
  if (!state) return null;
  const s = String(state);
  if (!s.startsWith('gi.')) return null;
  const parts = s.split('.');
  if (parts.length !== 3) return null;

  const body = parts[1];
  const sig = parts[2];

  const expected = b64urlEncode(createHmac('sha256', secret).update(body).digest());

  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return null;
    if (!timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }

  try {
    const json = b64urlDecodeToString(body);
    const payload = JSON.parse(json) as GoogleOauthStatePayload;
    if (payload?.v !== 1) return null;

    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === 'number' && now > payload.exp) return null;

    return payload;
  } catch {
    return null;
  }
}

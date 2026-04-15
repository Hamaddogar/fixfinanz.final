import { Request } from 'express';

/**
 * Extract the best-effort client IP address from an incoming request.
 *
 * Preference order:
 * - X-Forwarded-For (first entry)
 * - req.ip (set by Express / Nest)
 * - low-level remoteAddress fallback
 */
export const extractClientIp = (req: Request | undefined | null): string | null => {
  if (!req) {
    return null;
  }

  const forwardedFor = req.headers['x-forwarded-for'];

  if (Array.isArray(forwardedFor)) {
    const candidate = forwardedFor[0]?.split(',')[0]?.trim();
    if (candidate) return candidate;
  } else if (typeof forwardedFor === 'string') {
    const candidate = forwardedFor.split(',')[0]?.trim();
    if (candidate) return candidate;
  }

  if (req.ip) {
    return req.ip;
  }

  const anyReq = req as any;
  const remote =
    anyReq.connection?.remoteAddress ||
    anyReq.socket?.remoteAddress ||
    anyReq.connection?.socket?.remoteAddress;

  return typeof remote === 'string' ? remote : null;
};
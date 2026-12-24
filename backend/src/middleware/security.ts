import type { NextFunction, Request, Response } from 'express';

/**
 * Adds baseline production HTTP security headers.
 */
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight sliding-window rate limiter with automatic stale cleanup.
 * When `onlyCountFailures` is true (recommended for auth gates), only HTTP >= 400
 * responses increment the counter, and a successful response (< 400) clears it.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message: string;
  onlyCountFailures?: boolean;
}) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size > 500) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }

    const forwarded = req.headers['x-forwarded-for'];
    const clientIp =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.socket.remoteAddress || 'unknown';

    const existing = buckets.get(clientIp);
    if (existing && existing.resetAt > now && existing.count >= options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: options.message });
      return;
    }

    if (options.onlyCountFailures) {
      res.on('finish', () => {
        if (res.statusCode >= 400 && res.statusCode !== 429) {
          const cur = buckets.get(clientIp);
          const ts = Date.now();
          if (!cur || cur.resetAt <= ts) {
            buckets.set(clientIp, { count: 1, resetAt: ts + options.windowMs });
          } else {
            cur.count += 1;
          }
        } else if (res.statusCode < 400) {
          buckets.delete(clientIp);
        }
      });
      next();
      return;
    }

    if (!existing || existing.resetAt <= now) {
      buckets.set(clientIp, { count: 1, resetAt: now + options.windowMs });
    } else {
      existing.count += 1;
    }
    next();
  };
}

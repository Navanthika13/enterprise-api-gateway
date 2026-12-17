import { NextFunction, Request, Response } from 'express';
import xss from 'xss';

function clean(value: unknown): unknown {
  if (typeof value === 'string') {
    return xss(value, {
      whiteList: {},
      stripIgnoreTag: true,
      stripIgnoreTagBody: ['script', 'style'],
    }).trim();
  }
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== '__proto__' && key !== 'constructor' && key !== 'prototype')
        .map(([key, child]) => [
          key,
          ['password', 'currentPassword', 'newPassword', 'accessToken'].includes(key) ? child : clean(child),
        ]),
    );
  }
  return value;
}

export function sanitizeRequest(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') req.body = clean(req.body);
  if (req.query && typeof req.query === 'object') {
    Object.defineProperty(req, 'query', { value: clean(req.query), configurable: true });
  }
  if (req.params && typeof req.params === 'object') req.params = clean(req.params) as Request['params'];
  next();
}

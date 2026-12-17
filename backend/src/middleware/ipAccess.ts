import { NextFunction, Request, Response } from 'express';
import ipaddr from 'ipaddr.js';
import { AppError } from '../utils/AppError';

function matches(ip: string, rule: string): boolean {
  try {
    if (rule.includes('/')) return ipaddr.parse(ip).match(ipaddr.parseCIDR(rule));
    return ipaddr.parse(ip).toNormalizedString() === ipaddr.parse(rule).toNormalizedString();
  } catch {
    return false;
  }
}

export function ipAccessControl(allowlist: string[], denylist: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || '';
    if (denylist.some((rule) => matches(ip, rule))) {
      next(new AppError('Access denied', 403));
      return;
    }
    if (allowlist.length && !allowlist.some((rule) => matches(ip, rule))) {
      next(new AppError('Access denied', 403));
      return;
    }
    next();
  };
}

import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(new AppError('Authentication required', 401));
    if (!req.user.roles?.some((role) => roles.includes(role.name))) {
      return next(new AppError('Insufficient role privileges', 403));
    }
    next();
  };
}

export function requirePermission(...permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(new AppError('Authentication required', 401));
    const granted = new Set((req.user.roles || []).flatMap((role) =>
      (role.permissions || []).map((permission) => permission.name),
    ));
    if (!permissions.every((permission) => granted.has(permission))) {
      return next(new AppError('Insufficient permissions', 403));
    }
    next();
  };
}

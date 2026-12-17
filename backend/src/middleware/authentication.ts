import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { DataSource } from 'typeorm';
import { User } from '../entities/User';
import { AppError } from '../utils/AppError';
import { AuthService } from '../services/AuthService';

interface TokenClaims extends JwtPayload {
  sub: string;
}

export function createAuthenticator(dataSource: DataSource) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = req.header('authorization');
      if (!authorization?.startsWith('Bearer ')) throw new AppError('Authentication required', 401);
      const token = authorization.slice(7).trim();
      if (!token || token.split('.').length !== 3) throw new AppError('Invalid access token', 401);
      const claims = jwt.verify(token, AuthService.secret, { algorithms: ['HS256'] }) as TokenClaims;
      if (typeof claims.exp !== 'number' || typeof claims.sub !== 'string' || !claims.sub) {
        throw new AppError('Invalid access token', 401);
      }
      const user = await dataSource.getRepository(User).findOne({
        where: { id: claims.sub },
        relations: { roles: { permissions: true } },
      });
      if (!user) throw new AppError('Invalid access token', 401);
      req.user = user;
      next();
    } catch (error) {
      if (error instanceof AppError) next(error);
      else if (error instanceof jwt.TokenExpiredError) next(new AppError('Access token has expired', 401));
      else if (error instanceof jwt.JsonWebTokenError) next(new AppError('Invalid access token', 401));
      else next(error);
    }
  };
}

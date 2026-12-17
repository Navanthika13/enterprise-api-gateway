import { User } from '../entities/User';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      user?: User;
    }
  }
}

export {};

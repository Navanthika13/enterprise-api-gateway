import { RequestHandler } from 'express';
import { AuthService } from '../services/AuthService';
import { sendSuccess } from '../utils/response';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register: RequestHandler = async (req, res, next) => {
    try {
      const { email, password } = req.body as { email: string; password: string };
      sendSuccess(res, await this.authService.register(email, password), 'Account created', 201);
    } catch (error) {
      next(error);
    }
  };

  login: RequestHandler = async (req, res, next) => {
    try {
      const { email, password } = req.body as { email: string; password: string };
      sendSuccess(res, await this.authService.login(email, password));
    } catch (error) {
      next(error);
    }
  };

  profile: RequestHandler = (req, res) => {
    sendSuccess(res, {
      id: req.user!.id,
      email: req.user!.email,
      roles: req.user!.roles.map((role) => ({
        name: role.name,
        permissions: role.permissions.map((permission) => permission.name),
      })),
      createdAt: req.user!.createdAt,
    });
  };
}

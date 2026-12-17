import { NextFunction, Request, Response } from 'express';
import { z, ZodTypeAny } from 'zod';
import { AppError } from '../utils/AppError';

export function validate(schema: z.ZodObject<{ body?: ZodTypeAny; query?: ZodTypeAny; params?: ZodTypeAny }>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const input: Record<string, unknown> = {};
    if ('body' in schema.shape) input.body = req.body;
    if ('query' in schema.shape) input.query = req.query;
    if ('params' in schema.shape) input.params = req.params;
    const result = schema.safeParse(input);
    if (!result.success) {
      next(new AppError('Request validation failed', 400, result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
        code: issue.code,
      }))));
      return;
    }
    const parsed = result.data;
    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.query !== undefined) Object.defineProperty(req, 'query', { value: parsed.query, configurable: true });
    if (parsed.params !== undefined) req.params = parsed.params as Request['params'];
    next();
  };
}

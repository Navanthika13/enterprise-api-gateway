import { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

const validId = /^[A-Za-z0-9._:-]{1,128}$/;

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-request-id');
  const correlation = req.header('x-correlation-id');
  const requestId = incoming && validId.test(incoming) ? incoming : randomUUID();
  const correlationId = correlation && validId.test(correlation) ? correlation : requestId;
  req.requestId = requestId;
  res.locals.requestId = requestId;
  res.locals.correlationId = correlationId;
  res.setHeader('X-Request-ID', requestId);
  res.setHeader('X-Correlation-ID', correlationId);
  next();
}

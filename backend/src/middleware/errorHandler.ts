import { ErrorRequestHandler, RequestHandler } from 'express';
import { QueryFailedError } from 'typeorm';
import { logger } from '../config/logger';
import { AppError } from '../utils/AppError';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(`Route ${req.method} ${req.path} was not found`, 404));
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  let statusCode = error instanceof AppError ? error.statusCode : 500;
  let message = error instanceof AppError ? error.message : 'Request failed';
  let errors: unknown[] = error instanceof AppError ? error.errors : [];

  if (error instanceof QueryFailedError) {
    const code = (error as QueryFailedError & { driverError?: { code?: string } }).driverError?.code;
    if (code === '23505') {
      statusCode = 409;
      message = 'A record with the supplied unique value already exists';
    } else {
      statusCode = 500;
      message = 'Database operation failed';
    }
  }
  if (error?.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON request body';
  } else if (error?.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large';
  }
  if (error?.name === 'MulterError') {
    statusCode = 400;
    message = 'File upload was rejected';
    errors = [{ message: error.message }];
  }

  if (statusCode >= 500) {
    logger.error('request_error', {
      requestId: req.requestId,
      errorName: error?.name || 'Error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
  else logger.warn('request_rejected', { requestId: req.requestId, statusCode, message });
  res.status(statusCode).json({
    success: false,
    message,
    errors,
    requestId: req.requestId || res.locals.requestId,
    ...(process.env.NODE_ENV !== 'production' && statusCode >= 500 ? { detail: error.message } : {}),
  });
};

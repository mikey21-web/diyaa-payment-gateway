import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ApiError } from '../utils/errors.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    status: 'error',
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.path} does not exist`,
  });
};

/**
 * Single exit point for every error: known errors keep their status and
 * code, malformed JSON becomes a 400, and anything unexpected is logged
 * server-side but never leaked to the client.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      status: 'error',
      code: error.code,
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
    });
    return;
  }

  // body-parser raises a SyntaxError with a `body` property on invalid JSON.
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({
      status: 'error',
      code: 'INVALID_JSON',
      message: 'Request body must be valid JSON',
    });
    return;
  }

  console.error('[paylane-api] unexpected error', error);
  res.status(500).json({
    status: 'error',
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong on our side. Please try again.',
  });
};

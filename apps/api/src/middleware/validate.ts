import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodEffects, ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

export function validateBody(schema: AnyZodObject | ZodEffects<AnyZodObject>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formatted = error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return next(AppError.validation(formatted[0]?.message || 'Invalid request payload', formatted));
      }
      next(error);
    }
  };
}

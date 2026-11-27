import type { NextFunction, Request, Response } from 'express';
import { z, type ZodType } from 'zod';
import { BadRequestError } from '../utils/errors.js';

export interface ValidatedData<
  TBody = unknown,
  TParams = Record<string, unknown>,
  TQuery = Record<string, unknown>,
> {
  body: TBody;
  params: TParams;
  query: TQuery;
}

interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const validated: ValidatedData = {
      body: req.body,
      params: req.params as Record<string, unknown>,
      query: req.query as Record<string, unknown>,
    };

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        const flat = z.flattenError(result.error);
        next(
          new BadRequestError(
            'Parameter URL tidak valid.',
            { section: 'params', fieldErrors: flat.fieldErrors, formErrors: flat.formErrors },
            'VALIDATION_ERROR',
          ),
        );
        return;
      }
      validated.params = result.data as Record<string, string>;
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        const flat = z.flattenError(result.error);
        next(
          new BadRequestError(
            'Parameter query tidak valid.',
            { section: 'query', fieldErrors: flat.fieldErrors, formErrors: flat.formErrors },
            'VALIDATION_ERROR',
          ),
        );
        return;
      }
      validated.query = result.data as Record<string, unknown>;
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        const flat = z.flattenError(result.error);
        next(
          new BadRequestError(
            'Ada data yang belum pas nih. Coba cek lagi ya.',
            { section: 'body', fieldErrors: flat.fieldErrors, formErrors: flat.formErrors },
            'VALIDATION_ERROR',
          ),
        );
        return;
      }
      validated.body = result.data;
    }

    res.locals.validated = validated;
    next();
  };
}

export function getValidated<
  TBody = unknown,
  TParams = Record<string, unknown>,
  TQuery = Record<string, unknown>,
>(res: Response): ValidatedData<TBody, TParams, TQuery> {
  return res.locals.validated as ValidatedData<TBody, TParams, TQuery>;
}

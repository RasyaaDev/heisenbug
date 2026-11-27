import { Router } from 'express';
import { Scalar } from '@scalar/express-api-reference';
import { env } from '../config/env.js';
import { openApiDocument } from './openapi.js';

const SCALAR_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.scalar.com",
  "font-src 'self' data: https://cdn.jsdelivr.net https://fonts.scalar.com",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

export const docsRouter = Router();

docsRouter.get('/openapi.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(openApiDocument);
});

docsRouter.get(
  '/',
  (_req, res, next) => {
    res.setHeader('Content-Security-Policy', SCALAR_CSP);
    next();
  },
  Scalar({
    url: '/docs/openapi.json',
    pageTitle: `${env.APP_NAME} API Docs`,
  }),
);

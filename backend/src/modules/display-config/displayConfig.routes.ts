import { Router } from 'express';
import { requireAccountRole, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { displayConfigController } from './displayConfig.controller.js';
import { updateDisplayConfigBodySchema } from './displayConfig.schema.js';

export const displayConfigRouter = Router();

displayConfigRouter.get('/', (req, res) => displayConfigController.getConfig(req, res));

displayConfigRouter.put(
  '/',
  requireAuth,
  requireAccountRole('superadmin'),
  validate({ body: updateDisplayConfigBodySchema }),
  (req, res) => displayConfigController.updateConfig(req, res),
);

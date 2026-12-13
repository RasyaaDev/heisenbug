import { Router } from 'express';
import { requireAccountRole, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { careController } from './care.controller.js';
import {
  bookingIdParamSchema,
  clientUpdateCareBookingBodySchema,
  createCareBookingBodySchema,
  psychologistUpdateCareBookingBodySchema,
  updatePsychologistProfileBodySchema,
} from './care.schema.js';

export const careRouter = Router();

careRouter.get('/psychologists', requireAuth, (req, res) =>
  careController.listPsychologists(req, res),
);

careRouter.get('/bookings', requireAuth, requireAccountRole('user', 'superadmin'), (req, res) =>
  careController.listClientBookings(req, res),
);

careRouter.post(
  '/bookings',
  requireAuth,
  requireAccountRole('user', 'superadmin'),
  validate({ body: createCareBookingBodySchema }),
  (req, res) => careController.createClientBooking(req, res),
);

careRouter.patch(
  '/bookings/:id',
  requireAuth,
  requireAccountRole('user', 'superadmin'),
  validate({ params: bookingIdParamSchema, body: clientUpdateCareBookingBodySchema }),
  (req, res) => careController.updateClientBooking(req, res),
);

careRouter.get('/psychologist/dashboard', requireAuth, requireAccountRole('psychologist'), (req, res) =>
  careController.getPsychologistDashboard(req, res),
);

careRouter.patch(
  '/psychologist/bookings/:id',
  requireAuth,
  requireAccountRole('psychologist'),
  validate({ params: bookingIdParamSchema, body: psychologistUpdateCareBookingBodySchema }),
  (req, res) => careController.updatePsychologistBooking(req, res),
);

careRouter.patch(
  '/psychologist/profile',
  requireAuth,
  requireAccountRole('psychologist'),
  validate({ body: updatePsychologistProfileBodySchema }),
  (req, res) => careController.updatePsychologistProfile(req, res),
);

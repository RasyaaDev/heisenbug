import type { Request, Response } from 'express';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import type {
  ClientUpdateCareBookingInput,
  CreateCareBookingInput,
  PsychologistUpdateCareBookingInput,
  UpdatePsychologistProfileInput,
} from './care.schema.js';
import { careService } from './care.service.js';

export class CareController {
  async listPsychologists(_req: Request, res: Response): Promise<void> {
    const result = await careService.listPublicPsychologists();
    res.status(200).json(result);
  }

  async listClientBookings(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const result = await careService.listClientBookings(userId);
    res.status(200).json(result);
  }

  async createClientBooking(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<CreateCareBookingInput>(res);
    const result = await careService.createClientBooking(userId, body);
    res.status(201).json({
      ...result,
      message: result.email_notified
        ? 'Permintaan sesi konseling berhasil dikirim ke portal dan email psikolog mitra.'
        : 'Permintaan sesi konseling berhasil dikirim ke psikolog mitra.',
    });
  }

  async updateClientBooking(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { params, body } = getValidated<ClientUpdateCareBookingInput, { id: string }>(res);
    const result = await careService.updateClientBooking(userId, params.id, body);
    res.status(200).json({
      ...result,
      message:
        body.action === 'reschedule' && result.email_notified
          ? 'Jadwal sesi berhasil diperbarui dan pemberitahuan dikirim ke email psikolog mitra.'
          : 'Status sesi konseling berhasil diperbarui.',
    });
  }

  async getPsychologistDashboard(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const result = await careService.getPsychologistDashboard(userId);
    res.status(200).json(result);
  }

  async updatePsychologistBooking(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { params, body } = getValidated<PsychologistUpdateCareBookingInput, { id: string }>(res);
    const result = await careService.updatePsychologistBooking(userId, params.id, body);
    res.status(200).json({
      ...result,
      message: 'Perubahan sesi konseling berhasil disimpan.',
    });
  }

  async updatePsychologistProfile(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<UpdatePsychologistProfileInput>(res);
    const result = await careService.updatePsychologistProfile(userId, body);
    res.status(200).json({
      ...result,
      message: 'Profil dan jadwal praktik psikolog berhasil diperbarui.',
    });
  }
}

export const careController = new CareController();

import type { Request, Response } from 'express';
import { getAuth } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import type { UpdateDisplayConfigInput } from './displayConfig.schema.js';
import { displayConfigService } from './displayConfig.service.js';

export class DisplayConfigController {
  async getConfig(_req: Request, res: Response): Promise<void> {
    const config = await displayConfigService.getGlobalConfig();
    res.status(200).json(config);
  }

  async updateConfig(_req: Request, res: Response): Promise<void> {
    const { userId } = getAuth(res);
    const { body } = getValidated<UpdateDisplayConfigInput>(res);
    const result = await displayConfigService.updateGlobalConfig(body.display_preset, userId);
    res.status(200).json(result);
  }
}

export const displayConfigController = new DisplayConfigController();

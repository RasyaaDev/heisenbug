import { z } from 'zod';

export const DISPLAY_PRESETS = ['1440x900', '1440x1024'] as const;

export type DisplayPresetId = (typeof DISPLAY_PRESETS)[number];

export const updateDisplayConfigBodySchema = z
  .object({
    display_preset: z.enum(DISPLAY_PRESETS, {
      error: 'Preset tampilan harus berupa "1440x900" atau "1440x1024".',
    }),
  })
  .strict();

export type UpdateDisplayConfigInput = z.infer<typeof updateDisplayConfigBodySchema>;

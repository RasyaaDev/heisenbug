import { fromMysqlDateTime } from '../../utils/dates.js';
import {
  displayConfigRepository,
  type DisplaySettingRow,
} from './displayConfig.repository.js';
import type { DisplayPresetId } from './displayConfig.schema.js';

export interface GlobalDisplayConfigDto {
  display_preset: DisplayPresetId;
  viewport: {
    width: 1440;
    height: 900 | 1024;
  };
  updated_at: string | null;
  updated_by_name: string | null;
}

export function serializeDisplayConfig(row: DisplaySettingRow | null): GlobalDisplayConfigDto {
  const preset: DisplayPresetId =
    row?.display_preset === '1440x1024' ? '1440x1024' : '1440x900';
  return {
    display_preset: preset,
    viewport: {
      width: 1440,
      height: preset === '1440x1024' ? 1024 : 900,
    },
    updated_at: row ? fromMysqlDateTime(row.updated_at) : null,
    updated_by_name: row?.updated_by_name ?? null,
  };
}

export class DisplayConfigService {
  async getGlobalConfig(): Promise<GlobalDisplayConfigDto> {
    const row = await displayConfigRepository.getGlobalConfig();
    return serializeDisplayConfig(row);
  }

  async updateGlobalConfig(
    displayPreset: DisplayPresetId,
    updatedByUserId: string,
  ): Promise<{ message: string; config: GlobalDisplayConfigDto }> {
    const row = await displayConfigRepository.upsertGlobalConfig(displayPreset, updatedByUserId);
    const config = serializeDisplayConfig(row);
    const label = displayPreset === '1440x1024' ? '1440 x 1024 px' : '1440 x 900 px';
    return {
      message: `Konfigurasi tampilan global (${label}) berhasil disimpan dan diterapkan ke semua pengguna.`,
      config,
    };
  }
}

export const displayConfigService = new DisplayConfigService();

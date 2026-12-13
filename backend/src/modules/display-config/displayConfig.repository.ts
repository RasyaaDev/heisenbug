import { pool, type Queryable } from '../../db/pool.js';
import type { DisplayPresetId } from './displayConfig.schema.js';

export interface DisplaySettingRow {
  id: string;
  display_preset: DisplayPresetId;
  updated_by: string | null;
  updated_by_name: string | null;
  updated_at: Date | string;
}

export class DisplayConfigRepository {
  async getGlobalConfig(conn: Queryable = pool): Promise<DisplaySettingRow | null> {
    const { rows } = await conn.query<DisplaySettingRow>(
      `SELECT
         d.id,
         d.display_preset,
         d.updated_by,
         u.nama AS updated_by_name,
         d.updated_at
       FROM app_display_settings d
       LEFT JOIN users u ON u.id = d.updated_by
       WHERE d.id = 'global'
       LIMIT 1`,
    );
    return rows[0] ?? null;
  }

  async upsertGlobalConfig(
    displayPreset: DisplayPresetId,
    updatedByUserId: string,
    conn: Queryable = pool,
  ): Promise<DisplaySettingRow> {
    await conn.query(
      `INSERT INTO app_display_settings (id, display_preset, updated_by, updated_at)
       VALUES ('global', $1, $2, NOW())
       ON CONFLICT (id)
       DO UPDATE SET
         display_preset = EXCLUDED.display_preset,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()`,
      [displayPreset, updatedByUserId],
    );

    const fresh = await this.getGlobalConfig(conn);
    if (!fresh) {
      return {
        id: 'global',
        display_preset: displayPreset,
        updated_by: updatedByUserId,
        updated_by_name: null,
        updated_at: new Date().toISOString(),
      };
    }
    return fresh;
  }
}

export const displayConfigRepository = new DisplayConfigRepository();

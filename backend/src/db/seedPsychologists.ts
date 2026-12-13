import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../utils/crypto.js';
import { pool, withTransaction } from './pool.js';

interface SeedPsychologistSpec {
  nama: string;
  usn: string;
  email: string;
  password: string;
  fullTitle: string;
  category: 'stres_kerja' | 'burnout' | 'akademik' | 'cemas_tidur';
  sippNumber: string;
  education: string;
  languages: string;
  formats: Array<'video' | 'chat'>;
  summary: string;
  approach: string;
  suitableFor: string[];
  avatarUrl: string;
  availability: { days: number[]; slots: string[] };
}

const DEFAULT_PSYCHOLOGISTS: SeedPsychologistSpec[] = [
  {
    nama: 'Dr. Nadia Larasati, M.Psi.',
    usn: 'dr_nadia',
    email: 'nadia.psikolog@uwind.id',
    password: process.env.SEED_PSYCHOLOGIST_PASSWORD || 'Psikolog123!',
    fullTitle: 'Dr. Nadia Larasati, M.Psi., Psikolog Klinis',
    category: 'stres_kerja',
    sippNumber: 'SIPP 0482-19-2-1',
    education: 'Magister Psikologi Profesi Klinis · Universitas Indonesia',
    languages: 'Indonesia & Inggris',
    formats: ['video', 'chat'],
    summary: 'Bantu urai tekanan deadline kerja, kelelahan emosional, dan susun batas istirahat sehat.',
    approach:
      'Pendekatan CBT & Acceptance Therapy untuk mengurai stres kerja dan kelelahan emosional dengan langkah realistis sesuai kapasitas energi harianmu.',
    suitableFor: [
      'Merasa lelah terus meski sudah libur akhir pekan.',
      'Susah berhenti memikirkan kerjaan setelah jam pulang.',
      'Butuh ruang aman untuk menyusun batas diri tanpa rasa bersalah.',
    ],
    avatarUrl: '/care/mascots/psikolog-1.png',
    availability: {
      days: [1, 2, 3, 4, 5, 6],
      slots: ['13:00', '14:00', '16:00', '19:00'],
    },
  },
  {
    nama: 'Budi Santoso, M.Psi.',
    usn: 'budi_psikolog',
    email: 'budi.psikolog@uwind.id',
    password: process.env.SEED_PSYCHOLOGIST_PASSWORD || 'Psikolog123!',
    fullTitle: 'Budi Santoso, M.Psi., Psikolog Klinis & Akademik',
    category: 'burnout',
    sippNumber: 'SIPP 0614-20-3-2',
    education: 'Magister Psikologi Profesi · Universitas Gadjah Mada',
    languages: 'Indonesia',
    formats: ['video', 'chat'],
    summary: 'Fokus pemulihan burnout, tekanan akademik/skripsi, dan regulasi emosi harian.',
    approach:
      'Pendekatan Compassion-Focused Therapy & Solution-Focused Brief Therapy untuk membantu memulihkan tenaga mental dan menyusun ritme yang berkelanjutan.',
    suitableFor: [
      'Bangun pagi sudah terasa berat dan kehilangan semangat beraktivitas.',
      'Kewalahan membagi fokus antara tugas kuliah, skripsi, dan kerja.',
      'Ingin melatih teknik grounding praktis saat cemas atau perfeksionisme muncul.',
    ],
    avatarUrl: '/care/mascots/psikolog-2.png',
    availability: {
      days: [1, 2, 3, 4, 5],
      slots: ['10:00', '14:00', '16:00', '19:00'],
    },
  },
];

export async function seedPsychologists(): Promise<Array<{ email: string; usn: string; created: boolean }>> {
  const results: Array<{ email: string; usn: string; created: boolean }> = [];

  for (const spec of DEFAULT_PSYCHOLOGISTS) {
    const existing = await pool.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1 OR usn = $2 LIMIT 1',
      [spec.email, spec.usn],
    );

    if (existing.rows[0]) {
      const userId = existing.rows[0].id;
      await pool.query(
        `UPDATE users
         SET account_role = 'psychologist',
             email_verified_at = COALESCE(email_verified_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [userId],
      );
      await pool.query(
        `INSERT INTO psychologist_profiles (
           id, user_id, display_name, full_title, category, sipp_number, education,
           languages, formats_json, summary, approach, suitable_for_json, avatar_url, availability_json
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12::jsonb, $13, $14::jsonb)
         ON CONFLICT (user_id) DO NOTHING`,
        [
          randomUUID(),
          userId,
          spec.nama,
          spec.fullTitle,
          spec.category,
          spec.sippNumber,
          spec.education,
          spec.languages,
          JSON.stringify(spec.formats),
          spec.summary,
          spec.approach,
          JSON.stringify(spec.suitableFor),
          spec.avatarUrl,
          JSON.stringify(spec.availability),
        ],
      );
      results.push({ email: spec.email, usn: spec.usn, created: false });
      continue;
    }

    const passwordHash = await hashPassword(spec.password);
    const userId = randomUUID();
    const profileId = randomUUID();

    await withTransaction(async (conn) => {
      await conn.query(
        `INSERT INTO users (id, nama, usn, email, password_hash, timezone, account_role, email_verified_at)
         VALUES ($1, $2, $3, $4, $5, 'Asia/Jakarta', 'psychologist', NOW())`,
        [userId, spec.nama, spec.usn, spec.email, passwordHash],
      );
      await conn.query(
        `INSERT INTO psychologist_profiles (
           id, user_id, display_name, full_title, category, sipp_number, education,
           languages, formats_json, summary, approach, suitable_for_json, avatar_url, availability_json
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12::jsonb, $13, $14::jsonb)`,
        [
          profileId,
          userId,
          spec.nama,
          spec.fullTitle,
          spec.category,
          spec.sippNumber,
          spec.education,
          spec.languages,
          JSON.stringify(spec.formats),
          spec.summary,
          spec.approach,
          JSON.stringify(spec.suitableFor),
          spec.avatarUrl,
          JSON.stringify(spec.availability),
        ],
      );
    });

    results.push({ email: spec.email, usn: spec.usn, created: true });
  }

  return results;
}

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedPsychologists()
    .then(async (res) => {
      console.log('Seed psychologists complete:', res);
      await pool.end();
    })
    .catch(async (err: unknown) => {
      console.error('Seed psychologists failed:', err);
      await pool.end();
      process.exit(1);
    });
}

import {
  argon2,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const ARGON2_MEMORY_KIB = 65536;
const ARGON2_PASSES = 3;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;

let dummyHashPromise: Promise<string> | null = null;

function deriveArgon2id(
  password: string,
  salt: Buffer,
  memory: number,
  passes: number,
  parallelism: number,
  tagLength: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2(
      'argon2id',
      {
        message: password,
        nonce: salt,
        memory,
        passes,
        parallelism,
        tagLength,
      },
      (err, derivedKey) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(derivedKey);
      },
    );
  });
}

function stripBase64Padding(buf: Buffer): string {
  return buf.toString('base64').replace(/=+$/, '');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await deriveArgon2id(
    password,
    salt,
    ARGON2_MEMORY_KIB,
    ARGON2_PASSES,
    ARGON2_PARALLELISM,
    ARGON2_TAG_LENGTH,
  );
  return `$argon2id$v=19$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${stripBase64Padding(salt)}$${stripBase64Padding(derived)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[1] !== 'argon2id' || parts[2] !== 'v=19') {
    return false;
  }

  const paramEntries = new Map<string, number>();
  for (const segment of (parts[3] ?? '').split(',')) {
    const [k, v] = segment.split('=');
    const num = Number(v);
    if (k && Number.isInteger(num)) {
      paramEntries.set(k, num);
    }
  }

  const memory = paramEntries.get('m');
  const passes = paramEntries.get('t');
  const parallelism = paramEntries.get('p');
  if (
    !memory ||
    !passes ||
    !parallelism ||
    memory < 8192 ||
    memory > 262144 ||
    passes < 1 ||
    passes > 16 ||
    parallelism < 1 ||
    parallelism > 8
  ) {
    return false;
  }

  const saltB64 = parts[4];
  const expectedB64 = parts[5];
  if (!saltB64 || !expectedB64) {
    return false;
  }

  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(expectedB64, 'base64');
  if (salt.length < 8 || expected.length < 16) {
    return false;
  }

  try {
    const derived = await deriveArgon2id(
      password,
      salt,
      memory,
      passes,
      parallelism,
      expected.length,
    );
    if (derived.length !== expected.length) {
      return false;
    }
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('heisenbug-timing-padding-secret');
  }
  return dummyHashPromise;
}

export function generateOpaqueToken(): string {
  return randomBytes(48).toString('base64url');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

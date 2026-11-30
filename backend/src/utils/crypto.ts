import * as nodeCrypto from 'node:crypto';
import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
  type Argon2Parameters,
} from 'node:crypto';

const ARGON2_MEMORY_KIB = 65536;
const ARGON2_PASSES = 3;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 32;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

type NativeArgon2Fn = (
  algorithm: 'argon2d' | 'argon2i' | 'argon2id',
  parameters: Argon2Parameters,
  callback: (err: Error | null, derivedKey: Buffer) => void,
) => void;

let dummyHashPromise: Promise<string> | null = null;

function getNativeArgon2(): NativeArgon2Fn | null {
  const candidate = (nodeCrypto as unknown as { argon2?: unknown }).argon2;
  return typeof candidate === 'function' ? (candidate as NativeArgon2Fn) : null;
}

function deriveArgon2id(
  argon2Fn: NativeArgon2Fn,
  password: string,
  salt: Buffer,
  memory: number,
  passes: number,
  parallelism: number,
  tagLength: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2Fn(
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

function deriveScrypt(
  password: string,
  salt: Buffer,
  cost: number,
  blockSize: number,
  parallelization: number,
  keyLength: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      keyLength,
      {
        N: cost,
        r: blockSize,
        p: parallelization,
        maxmem: SCRYPT_MAXMEM,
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

function parseKeyValueParams(raw: string): Map<string, number> {
  const entries = new Map<string, number>();
  for (const segment of raw.split(',')) {
    const [k, v] = segment.split('=');
    const num = Number(v);
    if (k && Number.isInteger(num)) {
      entries.set(k, num);
    }
  }
  return entries;
}

function stripBase64Padding(buf: Buffer): string {
  return buf.toString('base64').replace(/=+$/, '');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const argon2Fn = getNativeArgon2();
  if (argon2Fn) {
    const derived = await deriveArgon2id(
      argon2Fn,
      password,
      salt,
      ARGON2_MEMORY_KIB,
      ARGON2_PASSES,
      ARGON2_PARALLELISM,
      ARGON2_TAG_LENGTH,
    );
    return `$argon2id$v=19$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${stripBase64Padding(salt)}$${stripBase64Padding(derived)}`;
  }

  const derived = await deriveScrypt(
    password,
    salt,
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    SCRYPT_KEYLEN,
  );
  return `$scrypt$n=${SCRYPT_N},r=${SCRYPT_R},p=${SCRYPT_P}$${stripBase64Padding(salt)}$${stripBase64Padding(derived)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');

  if (parts.length === 6 && parts[1] === 'argon2id' && parts[2] === 'v=19') {
    const paramEntries = parseKeyValueParams(parts[3] ?? '');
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

    const argon2Fn = getNativeArgon2();
    if (!argon2Fn) {
      throw new Error('Argon2id password verification requires Node.js >= 24.7.0');
    }

    try {
      const derived = await deriveArgon2id(
        argon2Fn,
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

  if (parts.length === 5 && parts[1] === 'scrypt') {
    const paramEntries = parseKeyValueParams(parts[2] ?? '');
    const cost = paramEntries.get('n');
    const blockSize = paramEntries.get('r');
    const parallelization = paramEntries.get('p');
    if (
      !cost ||
      !blockSize ||
      !parallelization ||
      cost < 1024 ||
      cost > 65536 ||
      (cost & (cost - 1)) !== 0 ||
      blockSize < 1 ||
      blockSize > 16 ||
      parallelization < 1 ||
      parallelization > 4
    ) {
      return false;
    }

    const saltB64 = parts[3];
    const expectedB64 = parts[4];
    if (!saltB64 || !expectedB64) {
      return false;
    }

    const salt = Buffer.from(saltB64, 'base64');
    const expected = Buffer.from(expectedB64, 'base64');
    if (salt.length < 8 || expected.length < 16) {
      return false;
    }

    try {
      const derived = await deriveScrypt(
        password,
        salt,
        cost,
        blockSize,
        parallelization,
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

  return false;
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

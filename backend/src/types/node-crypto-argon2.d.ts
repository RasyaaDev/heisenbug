import type { BinaryLike } from 'node:crypto';

declare module 'crypto' {
  export interface Argon2Parameters {
    message: BinaryLike;
    nonce: BinaryLike;
    parallelism: number;
    tagLength: number;
    memory: number;
    passes: number;
    secret?: BinaryLike;
    associatedData?: BinaryLike;
  }

  export function argon2(
    algorithm: 'argon2d' | 'argon2i' | 'argon2id',
    parameters: Argon2Parameters,
    callback: (err: Error | null, derivedKey: Buffer) => void,
  ): void;
}

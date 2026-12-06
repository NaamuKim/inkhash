import { createHash } from 'node:crypto'

export const hash = (v: unknown) =>
  createHash('sha256')
    .update(typeof v === 'string' || v instanceof Uint8Array ? v : JSON.stringify(v))
    .digest('hex')

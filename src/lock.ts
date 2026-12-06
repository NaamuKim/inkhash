import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export interface Page {
  markup: string
  css: string
  assets: string
}

export interface Key {
  renderer: string
  context: string
  page: string | null
  parts: Page | null
  value: string | null
}

export interface Verdict {
  view: string
  renderer: string
  status: 'skip' | 'capture'
  reason?: 'new' | 'renderer' | 'context' | 'page' | 'unkeyable'
  changed?: (keyof Page)[]
  key: Key
}

export interface Lock {
  view: string
  renderer: string
  key: Key
  acceptedAt: string
  cause: string
}

const read = async <T>(file: string, fallback: T): Promise<T> => (existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : fallback)

const write = async (file: string, value: unknown) => {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(value, null, 2) + '\n')
}

export function open(config: { dir: string; lock: string }) {
  const last = join(config.dir, 'last.json')
  return {
    read: () => read<Record<string, Lock>>(config.lock, {}),
    write: (locks: Record<string, Lock>) => write(config.lock, locks),
    last: () => read<Verdict[]>(last, []),
    save: (verdicts: Verdict[]) => write(last, verdicts),
  }
}

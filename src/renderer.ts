import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Config } from './config.ts'

export interface Renderer {
  id: string
  digest: string
  engine: 'chromium' | 'webkit'
  arch: 'x86_64' | 'arm64'
  raster: 'software'
  fonts: string[]
  webview?: { textZoom: number; algorithmicDarkening: boolean }
}

export async function renderer(config: Config, id: string): Promise<Renderer> {
  const file = join(config.dir, 'renderers', `${id}.json`)
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'))
  if (!config.registry) throw new Error(`renderer ${id}: not in ${file} and no registry configured`)
  const response = await fetch(config.registry.replace('{id}', encodeURIComponent(id)))
  if (!response.ok) throw new Error(`renderer ${id}: ${response.status}`)
  const bundle = (await response.json()) as Renderer
  if (bundle.id !== id) throw new Error(`renderer ${id}: registry returned ${bundle.id}`)
  await mkdir(join(config.dir, 'renderers'), { recursive: true })
  await writeFile(file, JSON.stringify(bundle, null, 2) + '\n')
  return bundle
}

import { existsSync } from 'node:fs'
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const template = `import { defineConfig } from 'inkhash'

export default defineConfig({
  renderers: [],
  css: [],
  views: [],
})
`

export async function init(cwd = process.cwd()) {
  const changed: string[] = []
  const config = join(cwd, 'inkhash.config.ts')
  if (!existsSync(config)) {
    await writeFile(config, template)
    changed.push('inkhash.config.ts')
  }
  const ignore = join(cwd, '.gitignore')
  const text = existsSync(ignore) ? await readFile(ignore, 'utf8') : ''
  if (!text.split('\n').includes('.inkhash')) {
    await appendFile(ignore, `${text && !text.endsWith('\n') ? '\n' : ''}.inkhash\n`)
    changed.push('.gitignore')
  }
  return changed
}

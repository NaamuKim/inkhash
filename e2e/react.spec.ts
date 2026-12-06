import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { createFixture, type FsFixture } from 'fs-fixture'

const template = join(import.meta.dirname, '../fixtures/react')
const renderer = { id: 'local', digest: 'a', engine: 'chromium', arch: 'arm64', raster: 'software', fonts: [] }
let fixture: FsFixture

const inkhash = (...args: string[]) =>
  JSON.parse(execFileSync(process.execPath, ['node_modules/inkhash/dist/cli.mjs', ...args], { cwd: fixture.path, encoding: 'utf8' }))
const captured = (): string[] => inkhash('run').flatMap((v: { view: string; status: string }) => (v.status === 'capture' ? [v.view] : []))
const edit = async (file: string, from: string, to: string) => fixture.writeFile(file, (await fixture.readFile(file, 'utf8')).replace(from, to))

beforeEach(async () => {
  fixture = await createFixture(template, { templateFilter: source => !/node_modules|\.inkhash|inkhash\.lock/.test(source) })
  await symlink(join(template, 'node_modules'), join(fixture.path, 'node_modules'))
  await mkdir(join(fixture.path, '.inkhash/renderers'), { recursive: true })
  await fixture.writeJson('.inkhash/renderers/local.json', renderer)
  inkhash('run')
  inkhash('accept', '--cause', 'baseline')
})

afterEach(() => fixture.rm())

test('nothing changed', async () => {
  assert.deepEqual(captured(), [])
})

test('token used through a var chain', async () => {
  await edit('styles/tokens.css', '--brand: #0a7cff', '--brand: #7c3aed')
  assert.deepEqual(captured(), ['button-primary', 'card-action', 'status'])
})

test('token nobody uses', async () => {
  await edit('styles/tokens.css', '--unused: #ff00ff', '--unused: #00ff00')
  assert.deepEqual(captured(), [])
})

test('global rule', async () => {
  await edit('styles/global.css', 'margin: 16px', 'margin: 24px')
  assert.deepEqual(captured(), ['button', 'button-primary', 'card', 'card-action', 'heading', 'status', 'profile', 'stamp'])
})

test(':hover rule', async () => {
  await edit('components/Button.module.css', 'background: #f0f0f3', 'background: #ffe0e0')
  assert.deepEqual(captured(), ['button', 'button-primary', 'card-action'])
})

test('media rule for another viewport', async () => {
  await edit('components/Card.module.css', 'width: 400px', 'width: 420px')
  assert.deepEqual(captured(), ['card', 'card-action'])
})

test('imported image', async () => {
  await edit('assets/icon.svg', '#0a7cff', '#e5484d')
  assert.deepEqual(captured(), ['card', 'card-action'])
})

test('used web font file', async () => {
  await fixture.writeFile('assets/brand.woff2', 'brand-v2')
  assert.deepEqual(captured(), ['heading'])
})

test('component markup', async () => {
  await edit('components/Heading.tsx', '<h1>{text}</h1>', '<h1 title={text}>{text}</h1>')
  assert.deepEqual(captured(), ['heading'])
})

test('view props', async () => {
  await edit('inkhash.config.ts', "label: 'Save'", "label: 'Send'")
  assert.deepEqual(captured(), ['button'])
})

test('style shown after an effect', async () => {
  await edit('components/Status.module.css', 'font-weight: 600', 'font-weight: 400')
  assert.deepEqual(captured(), ['status'])
})

test('style shown only before an effect', async () => {
  await edit('components/Status.module.css', 'color: var(--muted)', 'color: red')
  assert.deepEqual(captured(), [])
})

test('requested endpoint', async () => {
  await edit('components/Profile.tsx', 'api.example.com', 'api.example.org')
  assert.deepEqual(captured(), [])
})

test('reading layout', async () => {
  await edit('components/Heading.tsx', '<h1>{text}</h1>', '<h1>{(document.body.getBoundingClientRect(), text)}</h1>')
  assert.deepEqual(captured(), ['heading'])
})

test('runtime stylesheet', async () => {
  await fixture.writeFile(
    'components/Heading.tsx',
    `import { useInsertionEffect } from 'react'

export const Heading = ({ text }: { text: string }) => {
  useInsertionEffect(() => {
    const style = document.createElement('style')
    document.head.append(style)
    style.sheet!.insertRule('h1 { color: red }')
  }, [])
  return <h1>{text}</h1>
}
`,
  )
  inkhash('run')
  inkhash('accept', '--cause', 'css-in-js')
  await edit('components/Heading.tsx', 'color: red', 'color: blue')
  assert.deepEqual(captured(), ['heading'])
})

test('renderer profile', async () => {
  await fixture.writeJson('.inkhash/renderers/local.json', { ...renderer, digest: 'b' })
  assert.deepEqual(captured(), ['button', 'button-primary', 'card', 'card-action', 'heading', 'status', 'profile', 'stamp'])
})

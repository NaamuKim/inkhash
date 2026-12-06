import assert from 'node:assert/strict'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { createFixture, type FsFixture } from 'fs-fixture'
import { defaults, type Config } from '../src/config.ts'
import { accept, run } from '../src/run.ts'

const css = {
  tokens: ':root{--accent:#06f;--unused:red;--radius:4px}body{margin:0}',
  button:
    '.btn{border-radius:var(--radius)}.btn.primary{background:var(--accent)}.btn:hover{color:red}.ghost:hover{color:blue}@media (min-width:600px){.btn{padding:8px}}',
}
const profile = (digest: string) => JSON.stringify({ id: 'chromium-131', digest, engine: 'chromium', arch: 'arm64', raster: 'software', fonts: [] })

let fixture: FsFixture
let dir = ''
before(async () => {
  fixture = await createFixture({
    'tokens.css': css.tokens,
    'Button.css': css.button,
    'Card.css':
      '.card{box-shadow:0 1px 2px #0003}@font-face{font-family:Brand;src:url(./brand.woff2)}@font-face{font-family:Other;src:url(./other.woff2)}.card h2{font-family:Brand}',
    'brand.woff2': 'brand-v1',
    'other.woff2': 'other-v1',
    'logo.png': 'png-v1',
    'Button.tsx': `import './Button.css'\nexport const Button = ({ label, primary }: { label: string, primary?: boolean }) => <button className={primary ? 'btn primary' : 'btn'}>{label}</button>`,
    'Card.tsx': `import './Card.css'\nimport logo from './logo.png'\nexport default ({ title }: { title: string }) => <div className="card"><img src={logo} /><h2>{title}</h2></div>`,
    'Window.tsx': 'export default () => <p>{window.innerWidth}</p>',
    '.inkhash/renderers/chromium-131.json': profile('a'),
    node_modules: ({ symlink }) => symlink(join(import.meta.dirname, '../fixtures/react/node_modules')),
  })
  dir = fixture.path
})
after(() => fixture.rm())

const file = (name: string, content: string) => fixture.writeFile(name, content)
const bundle = (digest: string) => file('.inkhash/renderers/chromium-131.json', profile(digest))
const config = (views: Config['views']): Config => ({
  ...defaults,
  dir: join(dir, '.inkhash'),
  lock: join(dir, 'inkhash.lock'),
  renderers: ['chromium-131'],
  css: [join(dir, 'tokens.css')],
  views,
})
const views = (): Config['views'] => [
  { id: 'button', import: join(dir, 'Button.tsx'), export: 'Button', props: { label: 'Go' } },
  { id: 'button-primary', import: join(dir, 'Button.tsx'), export: 'Button', props: { label: 'Go', primary: true } },
  { id: 'card', import: join(dir, 'Card.tsx'), props: { title: 'Hi' } },
  { id: 'window', import: join(dir, 'Window.tsx') },
]
const verdicts = async (list = views()) => Object.fromEntries((await run(config(list))).map(v => [v.view, v]))
const status = async () =>
  Object.fromEntries(
    Object.entries(await verdicts()).map(([k, v]) => [k, v.status === 'skip' ? 'skip' : `${v.reason}${v.changed ? ':' + v.changed.join('+') : ''}`]),
  )

test('baseline', async () => {
  assert.deepEqual(await status(), { button: 'new', 'button-primary': 'new', card: 'new', window: 'unkeyable' })
  await accept(config(views()), 'baseline')
  assert.deepEqual(await status(), { button: 'skip', 'button-primary': 'skip', card: 'skip', window: 'unkeyable' })
})

test('token change recaptures only views that resolve it', async () => {
  await file('tokens.css', ':root{--accent:#f06;--unused:red;--radius:4px}body{margin:0}')
  assert.deepEqual(await status(), { button: 'skip', 'button-primary': 'page:css', card: 'skip', window: 'unkeyable' })
  await file('tokens.css', ':root{--accent:#06f;--unused:blue;--radius:4px}body{margin:0}')
  assert.deepEqual(await status(), { button: 'skip', 'button-primary': 'skip', card: 'skip', window: 'unkeyable' })
  await file('tokens.css', ':root{--accent:#06f;--unused:red;--radius:6px}body{margin:0}')
  assert.deepEqual(await status(), { button: 'page:css', 'button-primary': 'page:css', card: 'skip', window: 'unkeyable' })
  await file('tokens.css', ':root{--accent:#06f;--unused:red;--radius:4px}body{margin:0}')
})

test('state and media rules are kept conservatively', async () => {
  await file(
    'Button.css',
    '.btn{border-radius:var(--radius)}.btn.primary{background:var(--accent)}.btn:hover{color:green}.ghost:hover{color:blue}@media (min-width:600px){.btn{padding:8px}}',
  )
  assert.equal((await verdicts()).button.reason, 'page')
  await file(
    'Button.css',
    '.btn{border-radius:var(--radius)}.btn.primary{background:var(--accent)}.btn:hover{color:red}.ghost:hover{color:blue}@media (min-width:600px){.btn{padding:9px}}',
  )
  assert.equal((await verdicts()).button.reason, 'page')
  await file(
    'Button.css',
    '.btn{border-radius:var(--radius)}.btn.primary{background:var(--accent)}.btn:hover{color:red}.ghost:hover{color:pink}@media (min-width:600px){.btn{padding:8px}}',
  )
  assert.equal((await verdicts()).button.status, 'skip')
})

test('fonts and images are hashed by bytes', async () => {
  await file('other.woff2', 'other-v2')
  assert.equal((await verdicts()).card.status, 'skip')
  await file('brand.woff2', 'brand-v2')
  assert.deepEqual((await verdicts()).card.changed, ['assets'])
  await file('brand.woff2', 'brand-v1')
  await file('logo.png', 'png-v2')
  assert.deepEqual((await verdicts()).card.changed, ['assets'])
  await file('logo.png', 'png-v1')
})

test('props change the markup', async () => {
  const v = await verdicts([{ ...views()[0], props: { label: 'Stop' } }])
  assert.deepEqual(v.button.changed, ['markup'])
})

test('renderer profile is part of the key', async () => {
  await bundle('b')
  assert.equal((await verdicts()).button.reason, 'renderer')
  await bundle('a')
})

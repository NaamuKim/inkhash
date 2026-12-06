import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdir, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { createFixture, type FsFixture } from 'fs-fixture'
import { compare } from 'odiff-bin'

const root = join(import.meta.dirname, '..')
const template = join(root, 'fixtures/react')
let fixture: FsFixture
let work = ''
const fonts = [
  '/System/Library/Fonts/Supplemental/Arial.ttf',
  '/System/Library/Fonts/Supplemental/Verdana.ttf',
  '/System/Library/Fonts/Supplemental/Georgia.ttf',
]

const node = (script: string, ...args: string[]) => execFileSync(process.execPath, ['--no-warnings', script, ...args], { cwd: work, encoding: 'utf8' })
const inkhash = (...args: string[]) => JSON.parse(node(join(work, 'node_modules/inkhash/dist/cli.mjs'), ...args))
const capture = (name: string): string[] => JSON.parse(node(join(root, 'test/capture.ts'), join(work, '.shots', name)))
const shot = (name: string, view: string) => join(work, '.shots', name, `${view}.png`)

async function changed(name: string, views: string[]) {
  const result = await Promise.all(
    views.map(async v => [v, (await compare(shot('base', v), shot(name, v), shot(name, `${v}.diff`), { threshold: 0 })).match] as const),
  )
  return new Set(result.filter(([, match]) => !match).map(([v]) => v))
}

type Edit = [file: string, from: string | null, to: string]
interface Mutation {
  name: string
  edits: Edit[]
  conservative?: boolean
}

const mutations: Mutation[] = [
  { name: 'token used through a var chain', edits: [['styles/tokens.css', '--brand: #0a7cff', '--brand: #7c3aed']] },
  { name: 'unused token', edits: [['styles/tokens.css', '--unused: #ff00ff', '--unused: #00ff00']] },
  { name: 'danger token', edits: [['styles/tokens.css', '--danger: #e5484d', '--danger: #ff8800']] },
  { name: 'muted token', edits: [['styles/tokens.css', '--muted: #60646c', '--muted: #999999']] },
  { name: 'space token in calc', edits: [['styles/tokens.css', '--space: 8px', '--space: 6px']] },
  { name: 'radius token', edits: [['styles/tokens.css', '--radius: 8px', '--radius: 2px']] },
  { name: 'token only used on :hover', edits: [['styles/tokens.css', '--hover: #f0f0f3', '--hover: #ffe0e0']], conservative: true },
  { name: 'body margin inside @layer', edits: [['styles/global.css', 'margin: 16px', 'margin: 24px']] },
  { name: 'dark mode rule', edits: [['styles/global.css', 'background: #111', 'background: #222']], conservative: true },
  { name: 'class never rendered', edits: [['components/Button.module.css', 'background: transparent', 'background: red']] },
  {
    name: 'rule order swap',
    edits: [
      [
        'components/Button.module.css',
        '.button {\n  padding: var(--space) calc(var(--space) * 2);\n  border: 1px solid #d0d0d5;\n  border-radius: var(--radius);\n  background: #fff;\n  color: var(--fg);\n}\n\n',
        '',
      ],
      [
        'components/Button.module.css',
        '.primary {\n  background: var(--accent);\n  border-color: transparent;\n  color: #fff;\n}\n\n',
        '.primary {\n  background: var(--accent);\n  border-color: transparent;\n  color: #fff;\n}\n\n.button {\n  padding: var(--space) calc(var(--space) * 2);\n  border: 1px solid #d0d0d5;\n  border-radius: var(--radius);\n  background: #fff;\n  color: var(--fg);\n}\n\n',
      ],
    ],
    conservative: true,
  },
  { name: 'nested rule with &', edits: [['components/Card.module.css', 'font-size: 18px', 'font-size: 22px']] },
  { name: ':has() rule', edits: [['components/Card.module.css', 'outline: 2px solid var(--brand)', 'outline: 4px solid var(--brand)']] },
  { name: 'matching @media', edits: [['components/Card.module.css', 'width: 240px', 'width: 200px']] },
  { name: 'non-matching @media', edits: [['components/Card.module.css', 'width: 400px', 'width: 420px']], conservative: true },
  { name: '::before on attribute selector', edits: [['components/Badge.module.css', 'width: 6px;\n  height: 6px', 'width: 10px;\n  height: 10px']] },
  { name: 'attribute selector', edits: [['components/Tabs.module.css', 'font-weight: 600', 'font-weight: 400']] },
  { name: ':nth-child rule', edits: [['components/Tabs.module.css', 'color: var(--muted);\n}\n\n.tab:focus', 'color: red;\n}\n\n.tab:focus']] },
  {
    name: ':focus-visible rule',
    edits: [['components/Tabs.module.css', 'outline: 2px solid var(--brand)', 'outline: 3px solid var(--brand)']],
    conservative: true,
  },
  { name: 'imported image bytes', edits: [['assets/icon.svg', '#0a7cff', '#e5484d']] },
  { name: 'used web font file', edits: [['assets/brand.ttf', null, fonts[1]]] },
  { name: 'unused web font file', edits: [['assets/spare.ttf', null, fonts[0]]] },
  { name: 'component markup', edits: [['components/Heading.tsx', '<h1 className', '<h2 className']] },
  { name: 'view props', edits: [['inkhash.config.ts', 'gap: 12,', 'gap: 24,']] },
  { name: 'nested component css', edits: [['components/Button.module.css', 'color: #fff;\n}\n\n.danger', 'color: #ffd;\n}\n\n.danger']] },
]

before(async () => {
  fixture = await createFixture(template, { templateFilter: source => !/node_modules|\.inkhash|inkhash\.lock/.test(source) })
  work = fixture.path
  await symlink(join(template, 'node_modules'), join(work, 'node_modules'))
  if (fonts.every(existsSync)) {
    copyFileSync(fonts[0], join(work, 'assets/brand.ttf'))
    copyFileSync(fonts[2], join(work, 'assets/spare.ttf'))
  }
  await mkdir(join(work, '.inkhash/renderers'), { recursive: true })
  await fixture.writeJson('.inkhash/renderers/local.json', {
    id: 'local',
    digest: 'sha256:local',
    engine: 'chromium',
    arch: process.arch,
    raster: 'software',
    fonts: [],
  })
})
after(() => fixture.rm())

let views: string[] = []

test('baseline is deterministic and unkeyable views are captured', { skip: !fonts.every(existsSync) }, async () => {
  const first = inkhash('run')
  assert.deepEqual(
    first.filter((v: any) => v.reason === 'unkeyable').map((v: any) => v.view),
    ['clock'],
  )
  inkhash('accept', '--cause', 'baseline')
  assert.ok(inkhash('run').every((v: any) => v.status === 'skip' || v.reason === 'unkeyable'))
  views = capture('base')
  capture('again')
  assert.deepEqual([...(await changed('again', views))], [])
})

for (const [i, m] of mutations.entries())
  test(m.name, { skip: !fonts.every(existsSync) }, async () => {
    const originals = m.edits.map(([file]) => [file, readFileSync(join(work, file))] as const)
    for (const [file, from, to] of m.edits) {
      const path = join(work, file)
      if (from === null) copyFileSync(to, path)
      else {
        const text = readFileSync(path, 'utf8')
        assert.ok(text.includes(from), `${file} has ${from}`)
        writeFileSync(path, text.replace(from, to))
      }
    }
    try {
      const captured = new Set<string>(
        inkhash('run')
          .filter((v: any) => v.status === 'capture' && v.reason !== 'unkeyable')
          .map((v: any) => v.view),
      )
      capture(`m${i}`)
      const actual = await changed(`m${i}`, views)
      const report = { captured: [...captured].sort(), actual: [...actual].sort() }
      assert.deepEqual(
        [...actual].filter(v => !captured.has(v)),
        [],
        `false hit ${JSON.stringify(report)}`,
      )
      if (!m.conservative) assert.deepEqual(report.captured, report.actual, `extra captures ${JSON.stringify(report)}`)
      console.log(JSON.stringify({ mutation: m.name, ...report }))
    } finally {
      for (const [file, bytes] of originals) writeFileSync(join(work, file), bytes)
    }
  })

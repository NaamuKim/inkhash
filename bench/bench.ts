import '../src/hooks.ts'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { compare } from 'odiff-bin'
import { chromium } from 'playwright-core'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defaults, type Config } from '../src/config.ts'
import { accept, run } from '../src/run.ts'
import { css, dir, setup } from './fixture.ts'

const count = Number(process.env.VIEWS ?? 200)
const workers = Number(process.env.WORKERS ?? 4)
const out = join(import.meta.dirname, 'results')
const views = await setup(count)
const config: Config = {
  ...defaults,
  dir: join(dir, '.inkhash'),
  lock: join(dir, 'inkhash.lock'),
  renderers: ['chromium-159'],
  css: [join(dir, 'tokens.css')],
  views,
}

await rm(config.dir, { recursive: true, force: true })
await rm(out, { recursive: true, force: true })
await mkdir(join(config.dir, 'renderers'), { recursive: true })
await writeFile(
  join(config.dir, 'renderers', 'chromium-159.json'),
  JSON.stringify({ id: 'chromium-159', digest: 'sha256:local', engine: 'chromium', arch: 'arm64', raster: 'software', fonts: [] }),
)

const time = async <T>(fn: () => Promise<T>) => {
  const start = performance.now()
  const value = await fn()
  return { ms: Math.round(performance.now() - start), value }
}

for (const v of views) {
  const { [v.export]: component } = await import(pathToFileURL(v.import).href)
  const links = ['tokens', v.kind].map(n => `<link rel="stylesheet" href="${n}.css">`).join('')
  await writeFile(
    join(dir, `${v.id}.html`),
    `<!doctype html><html><head>${links}</head><body><div id="root">${renderToStaticMarkup(createElement(component, v.props))}</div></body></html>`,
  )
}

async function capture(name: string, viewport: { width: number; height: number }, dpr: number, base?: string) {
  await mkdir(join(out, name), { recursive: true })
  const browser = await chromium.launch({ args: ['--disable-gpu', '--force-color-profile=srgb', '--hide-scrollbars'] })
  const context = await browser.newContext({ viewport, deviceScaleFactor: dpr })
  const queue = [...views]
  const changed = new Set<string>()
  await Promise.all(
    Array.from({ length: workers }, async () => {
      const page = await context.newPage()
      for (let v; (v = queue.shift());) {
        await page.goto(pathToFileURL(join(dir, `${v.id}.html`)).href)
        const file = join(out, name, `${v.id}.png`)
        await page.screenshot({ path: file })
        if (base && !(await compare(join(out, base, `${v.id}.png`), file, join(out, name, `${v.id}.diff.png`), { threshold: 0 })).match) changed.add(v.id)
      }
    }),
  )
  await browser.close()
  return changed
}

const results: Record<string, unknown> = {}
const cold = await time(() => run(config))
await accept(config, 'baseline')
const warm = await time(() => run(config))
const small = { width: 800, height: 600 },
  mobile = { width: 390, height: 844 }
await capture('base-1x', small, 1)
await capture('base-3x', mobile, 3)
results.speed = {
  'inkhash run (cold, no ledger)': cold.ms,
  'inkhash run (no changes)': warm.ms,
  'screenshot + odiff, 800x600 @1x': (await time(() => capture('cmp-1x', small, 1, 'base-1x'))).ms,
  'screenshot + odiff, 390x844 @3x': (await time(() => capture('cmp-3x', mobile, 3, 'base-3x'))).ms,
}

const mutations: Record<string, [string, string]> = {
  'token --accent': ['tokens', css.tokens.replace('#0a7cff', '#e5484d')],
  'token --unused': ['tokens', css.tokens.replace('--unused:#f00', '--unused:#0f0')],
  'token --radius': ['tokens', css.tokens.replace('--radius:8px', '--radius:6px')],
  'Card.css shadow': ['Card', css.Card.replace('box-shadow:var(--shadow)', 'box-shadow:0 2px 4px #0004')],
  'Button.css :hover': ['Button', css.Button.replace('background:#eee', 'background:#ddd')],
  'Banner.css @keyframes': ['Banner', css.Banner.replace('opacity:.5', 'opacity:.3')],
}
const audit: Record<string, unknown> = {}
for (const [name, [file, text]] of Object.entries(mutations)) {
  await writeFile(join(dir, `${file}.css`), text)
  const verdicts = await run(config)
  const captured = new Set(verdicts.filter(v => v.status === 'capture').map(v => v.view))
  const actual = await capture('mutation', small, 1, 'base-1x')
  audit[name] = {
    captured: captured.size,
    pixelsChanged: actual.size,
    falseHits: [...actual].filter(v => !captured.has(v)).length,
    extraCaptures: [...captured].filter(v => !actual.has(v)).length,
  }
  await writeFile(join(dir, `${file}.css`), css[file as keyof typeof css])
}
results.audit = audit
results.env = { views: count, workers, node: process.version, platform: `${process.platform}-${process.arch}` }
await writeFile(join(out, 'results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results, null, 2))

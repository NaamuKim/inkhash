import '../src/hooks.ts'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { load } from '../src/config.ts'
import { render } from '../src/view.ts'

const out = process.argv[2]
const config = await load()
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ args: ['--disable-gpu', '--force-color-profile=srgb', '--hide-scrollbars', '--font-render-hinting=none'] })
const page = await browser.newPage({
  viewport: config.device.viewport,
  deviceScaleFactor: config.device.dpr,
  colorScheme: config.media.colorScheme,
  reducedMotion: config.media.reducedMotion ? 'reduce' : 'no-preference',
  locale: config.media.locale,
})
const captured: string[] = []
for (const view of config.views) {
  const rendered = await render(view, config).catch(() => null)
  if (!rendered) continue
  const links = rendered.css.map(f => `<link rel="stylesheet" href="${pathToFileURL(f).href}">`).join('')
  const html = join(out, `${view.id}.html`)
  await writeFile(html, rendered.markup.replace('</head>', `${links}</head>`))
  await page.goto(pathToFileURL(html).href)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: join(out, `${view.id}.png`) })
  captured.push(view.id)
}
await browser.close()
console.log(JSON.stringify(captured))

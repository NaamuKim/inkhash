import './hooks.ts'
import type { Root } from 'postcss'
import type { Config } from './config.ts'
import { sheet } from './css.ts'
import { hash } from './hash.ts'
import { open, type Lock, type Key, type Page, type Verdict } from './lock.ts'
import { renderer } from './renderer.ts'
import { page } from './view.ts'

export async function run(config: Config) {
  const db = open(config)
  const locks = await db.read()
  const renderers = await Promise.all(config.renderers.map(id => renderer(config, id)))
  const context = hash([config.device, config.media])
  const sheets = new Map<string, Promise<Root>>()
  const load = (file: string) => sheets.get(file) ?? sheets.set(file, sheet(file)).get(file)!
  const verdicts: Verdict[] = []
  for (const view of config.views) {
    const parts = await page(view, config, load)
    const content = parts && hash(parts)
    for (const bundle of renderers) {
      const e = hash(bundle)
      const key: Key = { renderer: e, context, page: content, parts, value: content && hash([e, context, content]) }
      const base = locks[`${bundle.id}:${view.id}`]?.key
      const verdict: Verdict = { view: view.id, renderer: bundle.id, status: 'capture', key }
      if (!key.value) verdict.reason = 'unkeyable'
      else if (!base) verdict.reason = 'new'
      else if (base.value === key.value) verdict.status = 'skip'
      else if (base.renderer !== key.renderer) verdict.reason = 'renderer'
      else if (base.context !== key.context) verdict.reason = 'context'
      else {
        verdict.reason = 'page'
        verdict.changed = (Object.keys(parts!) as (keyof Page)[]).filter(k => base.parts?.[k] !== parts![k])
      }
      verdicts.push(verdict)
    }
  }
  await db.save(verdicts)
  return verdicts
}

export async function accept(config: Config, cause: string, view?: string) {
  const db = open(config)
  const locks = await db.read()
  const accepted: Lock[] = []
  for (const v of await db.last()) {
    if (v.status === 'skip' || (view && v.view !== view)) continue
    accepted.push((locks[`${v.renderer}:${v.view}`] = { view: v.view, renderer: v.renderer, key: v.key, acceptedAt: new Date().toISOString(), cause }))
  }
  await db.write(locks)
  return accepted
}

export async function explain(config: Config, view: string) {
  const db = open(config)
  const [locks, last] = [await db.read(), await db.last()]
  return last.filter(v => v.view === view).map(v => ({ verdict: v, lock: locks[`${v.renderer}:${v.view}`] }))
}

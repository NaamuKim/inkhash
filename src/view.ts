import { closure } from './hooks.ts'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { selectAll } from 'css-select'
import type { Element } from 'domhandler'
import { parseDocument } from 'htmlparser2'
import type { Root } from 'postcss'
import { createElement } from 'react'
import type { Config, View } from './config.ts'
import { hash } from './hash.ts'
import type { Page } from './lock.ts'
import { select } from './css.ts'
import { mount, register } from './dom.ts'

const attributes = ['src', 'srcset', 'poster', 'href', 'xlink:href']

async function bytes(url: string, config: Config) {
  if (url.startsWith('data:')) return url
  const file = url.startsWith('file:')
    ? fileURLToPath(url)
    : url.startsWith('/') && !existsSync(url)
      ? join(config.public, url)
      : /^[a-z]+:/i.test(url)
        ? null
        : resolve(url)
  return file && existsSync(file) ? hash(await readFile(file)) : null
}

let ready = false

export async function render(view: View, config: Config) {
  if (!ready) register(config)
  ready = true
  const url = pathToFileURL(resolve(view.import)).href
  const mod = await import(url)
  const { markup, touched } = await mount(createElement(mod[view.export ?? 'default'], view.props), config.template)
  const css = [...config.css.map(f => resolve(f)), ...[...closure(url)].filter(u => u.endsWith('.css')).map(u => fileURLToPath(u))]
  return { markup, css, touched }
}

export async function page(view: View, config: Config, sheet: (file: string) => Promise<Root>): Promise<Page | null> {
  const rendered = await render(view, config).catch(() => null)
  if (!rendered || rendered.touched.length) return null
  const { markup, css: files } = rendered
  const doc = parseDocument(markup)
  const elements = selectAll<any, Element>('[src],[srcset],[poster],image[href],use[href],[style]', doc)
  const inline = elements.flatMap(e => e.attribs.style ?? [])
  const { css, urls } = select(doc, await Promise.all(files.map(sheet)), inline)
  const refs = [
    ...urls,
    ...inline.flatMap(s => [...s.matchAll(/url\(\s*['"]?([^'")]+)/g)].map(m => m[1])),
    ...elements.flatMap(e => attributes.flatMap(a => (e.name === 'a' ? [] : (e.attribs[a]?.split(',').map(s => s.trim().split(/\s+/)[0]) ?? [])))),
  ]
  const assets = await Promise.all([...new Set(refs)].sort().map(async ref => [ref, await bytes(ref, config)]))
  if (assets.some(([, b]) => b === null)) return null
  return { markup: hash(markup), css: hash(css), assets: hash(assets) }
}

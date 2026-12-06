import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { selectOne } from 'css-select'
import type { Document } from 'domhandler'
import postcss, { type AtRule, type ChildNode, type Declaration, type Root, type Rule } from 'postcss'

const dynamic =
  /::?(before|after|first-line|first-letter|marker|placeholder|selection|backdrop|file-selector-button|hover|focus|focus-visible|focus-within|active|visited|target|-webkit-[\w-]+|-moz-[\w-]+)(?![\w-])/g
const nested = new Set(['media', 'supports', 'layer', 'container', 'scope'])
const vars = (value: string) => [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(m => m[1])

export async function sheet(file: string): Promise<Root> {
  const root = postcss.parse(await readFile(file, 'utf8'), { from: file })
  for (const rule of root.nodes.filter((n): n is AtRule => n.type === 'atrule' && n.name === 'import')) {
    const path = rule.params.match(/^(?:url\()?\s*['"]?([^'")\s]+)/)?.[1]
    if (path && !/^[a-z]+:/i.test(path)) rule.replaceWith((await sheet(resolve(dirname(file), path))).nodes)
  }
  return root
}

const matches = (doc: Document, selector: string) => {
  const stripped = selector.replace(dynamic, '').trim() || '*'
  if (stripped !== selector.trim() && /:(not|is|where|has)\(/.test(selector)) return true
  try {
    return !!selectOne(stripped, doc)
  } catch {
    return true
  }
}

const scope = (node: ChildNode): string =>
  node.parent?.type === 'atrule' ? `${scope(node.parent as AtRule)}@${(node.parent as AtRule).name} ${(node.parent as AtRule).params}` : ''

export function select(doc: Document, sheets: Root[], inline: string[]) {
  const rules: Rule[] = []
  const atRules: AtRule[] = []
  const visit = (nodes: ChildNode[] = []): void =>
    nodes.forEach(node => {
      if (node.type === 'atrule' && nested.has(node.name)) visit(node.nodes)
      else if (node.type === 'atrule') atRules.push(node)
      else if (node.type === 'rule' && node.selectors.some(s => matches(doc, s))) {
        rules.push(node)
        visit(node.nodes)
      }
    })
  sheets.forEach(root => visit(root.nodes))

  const plain = rules.flatMap(r => r.nodes.filter((d): d is Declaration => d.type === 'decl' && !d.prop.startsWith('--')))
  const custom = rules.flatMap(r => r.nodes.filter((d): d is Declaration => d.type === 'decl' && d.prop.startsWith('--')))
  const used = new Set<string>()
  const queue = [...plain.map(d => d.value), ...inline].flatMap(vars)
  for (let name; (name = queue.shift());) {
    if (used.has(name)) continue
    used.add(name)
    for (const d of custom) if (d.prop === name) queue.push(...vars(d.value))
  }

  const kept = new Set<Declaration>([...plain, ...custom.filter(d => used.has(d.prop))])
  const text = [...kept].map(d => d.value).join('\n') + '\n' + inline.join('\n')
  const named = (rule: AtRule) => {
    if (rule.name === 'font-face')
      return [...(rule.nodes ?? [])].some(d => d.type === 'decl' && d.prop === 'font-family' && text.includes(d.value.replace(/['"]/g, '')))
    if (/keyframes$/.test(rule.name)) return text.includes(rule.params)
    if (rule.name === 'property') return used.has(rule.params)
    return true
  }
  const extra = atRules.filter(named)

  const css = [
    ...rules.map(
      r =>
        `${scope(r)}{${r.selector}{${r.nodes
          .filter(d => kept.has(d as Declaration))
          .map(String)
          .join(';')}}}`,
    ),
    ...extra.map(r => `${scope(r)}{${r}}`),
  ]
  const urls = [...[...kept].map(d => [d.value, d.source?.input.file] as const), ...extra.map(r => [String(r), r.source?.input.file] as const)].flatMap(
    ([value, file]) => [...value.matchAll(/url\(\s*['"]?([^'")]+)/g)].map(m => (/^[a-z]+:/i.test(m[1]) ? m[1] : resolve(dirname(file ?? '.'), m[1]))),
  )
  return { css, urls }
}

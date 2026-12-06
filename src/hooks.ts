import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { transformSync } from 'oxc-transform'

export const graph = new Map<string, Set<string>>()

const source = /\.[mc]?[jt]sx?$/
const asset = /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|woff2?|ttf|otf)$/
const extensions = ['.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts', '/index.jsx', '/index.js']

registerHooks({
  resolve(specifier, context, next) {
    let result
    try {
      result = next(specifier, context)
    } catch (error) {
      if (!specifier.startsWith('.')) throw error
      const found = extensions
        .map(ext => {
          try {
            return next(specifier + ext, context)
          } catch {}
        })
        .find(Boolean)
      if (!found) throw error
      result = found
    }
    if (context.parentURL) {
      if (!graph.has(context.parentURL)) graph.set(context.parentURL, new Set())
      graph.get(context.parentURL)!.add(result.url)
    }
    return result
  },
  load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: 'export default new Proxy({}, { get: (_, k) => k })', shortCircuit: true }
    if (asset.test(url)) return { format: 'module', source: `export default ${JSON.stringify(url)}`, shortCircuit: true }
    if (url.startsWith('file:') && source.test(url) && !url.includes('/node_modules/')) {
      const file = fileURLToPath(url)
      const { code } = transformSync(file, readFileSync(file, 'utf8'), { jsx: { runtime: 'automatic' } })
      return { format: 'module', source: code, shortCircuit: true }
    }
    return next(url, context)
  },
})

export function closure(url: string, seen = new Set<string>()) {
  if (seen.has(url)) return seen
  seen.add(url)
  for (const child of graph.get(url) ?? []) closure(child, seen)
  return seen
}

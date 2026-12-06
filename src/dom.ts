import { GlobalRegistrator } from '@happy-dom/global-registrator'
import type { Window } from 'happy-dom'
import type { ReactElement } from 'react'
import type { Config } from './config.ts'

const methods = ['getBoundingClientRect', 'getClientRects', 'scrollIntoView', 'checkVisibility']
const sheets = ['insertRule', 'deleteRule', 'replace', 'replaceSync']
const metrics = [
  'offsetWidth',
  'offsetHeight',
  'offsetTop',
  'offsetLeft',
  'clientWidth',
  'clientHeight',
  'clientTop',
  'clientLeft',
  'scrollWidth',
  'scrollHeight',
  'scrollTop',
  'scrollLeft',
]
const timers = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask'] as const
const globals = [
  'setTimeout',
  'ResizeObserver',
  'IntersectionObserver',
  'MutationObserver',
  'matchMedia',
  'getComputedStyle',
  'setInterval',
  'requestAnimationFrame',
  'requestIdleCallback',
]
const environment = ['location', 'navigator', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'screen']

class Silent extends EventTarget {
  readyState = 0
  open() {}
  send() {}
  close() {}
  abort() {}
  setRequestHeader() {}
}

const network = { fetch: () => new Promise(() => {}), XMLHttpRequest: Silent, WebSocket: Silent, EventSource: Silent }

const touched = new Set<string>()
const epoch = 946684800000

function freeze() {
  const [RealDate, random, uuid] = [Date, Math.random, crypto.randomUUID]
  let seed = 0x9e3779b9
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  class FixedDate extends RealDate {
    constructor(...args: []) {
      super(...((args.length ? args : [epoch]) as []))
    }
    static now() {
      return epoch
    }
  }
  globalThis.Date = FixedDate as DateConstructor
  Math.random = next
  crypto.randomUUID = () =>
    '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c =>
      (+c ^ ((next() * 16) >> (+c / 4))).toString(16),
    ) as `${string}-${string}-${string}-${string}-${string}`
  return () => {
    globalThis.Date = RealDate
    Math.random = random
    crypto.randomUUID = uuid
  }
}

const trap = <T extends object>(name: string, target: T) =>
  new Proxy(target, {
    apply: (t, self, args) => (touched.add(name), Reflect.apply(t as Function, self, args)),
    construct: (t, args, next) => (touched.add(name), Reflect.construct(t as Function, args, next)),
  })

const getter = (owner: object, name: string) => {
  const descriptor = Object.getOwnPropertyDescriptor(owner, name)
  if (!descriptor) return
  const read = descriptor.get ?? (() => descriptor.value)
  Object.defineProperty(owner, name, {
    configurable: true,
    get() {
      touched.add(name)
      return read.call(this)
    },
  })
}

export function register(config: Config) {
  const { width, height } = config.device.viewport
  const node = Object.fromEntries(timers.map(name => [name, globalThis[name]]))
  GlobalRegistrator.register({ url: 'http://localhost/', width, height })
  Object.assign(globalThis, node, network)
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  for (const name of methods) Object.assign(Element.prototype, { [name]: trap(name, (Element.prototype as any)[name] ?? (() => {})) })
  for (const name of sheets) Object.assign(CSSStyleSheet.prototype, { [name]: trap(name, (CSSStyleSheet.prototype as any)[name] ?? (() => {})) })
  for (const name of metrics) for (const proto of [Element.prototype, HTMLElement.prototype]) getter(proto, name)
  for (const name of globals) if (name in globalThis) Object.assign(globalThis, { [name]: trap(name, (globalThis as any)[name]) })
  for (const name of environment) getter(globalThis, name)
}

export async function mount(element: ReactElement, template: string) {
  const [{ createRoot }, { act }] = await Promise.all([import('react-dom/client'), import('react')])
  const [doctype] = template.match(/^[\s\S]*?(?=<html)/i) ?? ['']
  document.documentElement.innerHTML = template.replace('{view}', '<!--inkhash-->').replace(/^[\s\S]*?<html[^>]*>|<\/html>[\s\S]*$/gi, '')
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT)
  let marker = walker.nextNode()
  while (marker && marker.nodeValue !== 'inkhash') marker = walker.nextNode()
  const parent = marker!.parentNode as Element
  parent.removeChild(marker!)
  let error: unknown
  const root = createRoot(parent, { onUncaughtError: e => (error = e), onCaughtError: e => (error = e), onRecoverableError: e => (error = e) })
  touched.clear()
  const restore = freeze()
  try {
    await act(async () => root.render(element))
    await (window as unknown as Window).happyDOM.waitUntilComplete()
    const result = { markup: doctype + document.documentElement.outerHTML, touched: [...touched] }
    await act(async () => root.unmount())
    if (error) throw error
    return result
  } finally {
    restore()
  }
}

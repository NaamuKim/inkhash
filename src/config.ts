import { loadConfig } from 'c12'

export interface View {
  id: string
  import: string
  export?: string
  props?: Record<string, unknown>
}

export interface Config {
  renderers: string[]
  registry: string
  views: View[]
  css: string[]
  template: string
  public: string
  device: { viewport: { width: number, height: number }, dpr: number, safeArea?: { top: number, bottom: number } }
  media: { colorScheme: 'light' | 'dark', reducedMotion: boolean, locale: string }
  dir: string
  lock: string
}

export type UserConfig = Partial<Omit<Config, 'device' | 'media'>> & {
  device?: Partial<Config['device']>
  media?: Partial<Config['media']>
}

export const defineConfig = (config: UserConfig) => config

export const defaults: Config = {
  renderers: [],
  registry: '',
  views: [],
  css: [],
  template: '<!doctype html><html><head></head><body><div id="root">{view}</div></body></html>',
  public: 'public',
  device: { viewport: { width: 1280, height: 720 }, dpr: 1 },
  media: { colorScheme: 'light', reducedMotion: true, locale: 'en-US' },
  dir: '.inkhash',
  lock: 'inkhash.lock',
}

export async function load(overrides: UserConfig = {}, cwd = process.cwd()) {
  const { config } = await loadConfig<Config>({ name: 'inkhash', cwd, defaults, overrides: overrides as Config })
  return config
}

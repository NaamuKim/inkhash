import { join } from 'node:path'
import { defineConfig } from '@rspress/core'

export default defineConfig({
  root: join(import.meta.dirname, 'docs'),
  base: '/inkhash/',
  lang: 'en',
  title: 'inkhash',
  themeConfig: {
    socialLinks: [{ icon: 'github', mode: 'link', content: 'https://github.com/NaamuKim/inkhash' }],
  },
})

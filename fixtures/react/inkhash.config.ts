import { defineConfig } from 'inkhash'

export default defineConfig({
  renderers: ['local'],
  css: ['styles/global.css'],
  device: { viewport: { width: 390, height: 600 }, dpr: 2 },
  media: { colorScheme: 'light', reducedMotion: true, locale: 'en-US' },
  views: [
    { id: 'button', import: 'components/Button.tsx', export: 'Button', props: { label: 'Save' } },
    { id: 'button-primary', import: 'components/Button.tsx', export: 'Button', props: { label: 'Buy', variant: 'primary' } },
    { id: 'button-danger', import: 'components/Button.tsx', export: 'Button', props: { label: 'Delete', variant: 'danger' } },
    { id: 'card', import: 'components/Card.tsx', export: 'Card', props: { title: 'Plan', body: 'Monthly billing' } },
    { id: 'card-action', import: 'components/Card.tsx', export: 'Card', props: { title: 'Pro', body: 'Everything', action: 'Upgrade' } },
    { id: 'badge', import: 'components/Badge.tsx', export: 'Badge', props: { label: 'New' } },
    { id: 'badge-dot', import: 'components/Badge.tsx', export: 'Badge', props: { label: 'Live', dot: true } },
    { id: 'tabs', import: 'components/Tabs.tsx', export: 'Tabs', props: { items: ['One', 'Two', 'Three'], active: 1 } },
    { id: 'tabs-empty', import: 'components/Tabs.tsx', export: 'Tabs', props: { items: [], active: 0 } },
    { id: 'stack', import: 'components/Stack.tsx', export: 'Stack', props: { gap: 12, items: ['A', 'B', 'C'] } },
    { id: 'heading', import: 'components/Heading.tsx', export: 'Heading', props: { text: 'Brand title' } },
    { id: 'heading-plain', import: 'components/Heading.tsx', export: 'Heading', props: { text: 'Plain title', plain: true } },
    { id: 'clock', import: 'components/Clock.tsx', export: 'Clock' },
  ],
})

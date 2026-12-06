import { defineConfig } from 'inkhash'

export default defineConfig({
  renderers: ['local'],
  css: ['styles/global.css'],
  device: { viewport: { width: 390, height: 600 }, dpr: 2 },
  views: [
    { id: 'button', import: 'components/Button.tsx', export: 'Button', props: { label: 'Save' } },
    { id: 'button-primary', import: 'components/Button.tsx', export: 'Button', props: { label: 'Buy', primary: true } },
    { id: 'card', import: 'components/Card.tsx', export: 'Card', props: { title: 'Plan' } },
    { id: 'card-action', import: 'components/Card.tsx', export: 'Card', props: { title: 'Pro', action: 'Upgrade' } },
    { id: 'heading', import: 'components/Heading.tsx', export: 'Heading', props: { text: 'Title' } },
    { id: 'status', import: 'components/Status.tsx', export: 'Status', props: { label: 'Ready' } },
    { id: 'profile', import: 'components/Profile.tsx', export: 'Profile', props: { id: '42' } },
    { id: 'stamp', import: 'components/Stamp.tsx', export: 'Stamp' },
  ],
})

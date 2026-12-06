import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const dir = join(import.meta.dirname, '.fixture')

export const css = {
  tokens:
    ':root{--accent:#0a7cff;--fg:#222;--radius:8px;--shadow:0 4px 12px #0002;--unused:#f00}\nbody{font:14px/1.4 system-ui,sans-serif;color:var(--fg);margin:16px}',
  Button:
    '.btn{padding:8px 16px;border:1px solid #ccc;border-radius:var(--radius);background:#fff}\n.btn.primary{background:var(--accent);color:#fff}\n.btn:hover{background:#eee}',
  Card: '.card{width:320px;padding:16px;border-radius:var(--radius);box-shadow:var(--shadow)}\n.card img{width:48px;height:48px}',
  Badge: '.badge{display:inline-block;padding:2px 8px;border-radius:999px;background:#eee}\n.badge.accent{background:var(--accent);color:#fff}',
  List: '.list li{padding:4px 0;border-bottom:1px solid #eee}',
  Table: '.table td{border:1px solid #ddd;padding:4px 8px}',
  Banner: '.banner{height:80px;border-radius:var(--radius);background:linear-gradient(90deg,#f06,#48f)}\n@keyframes pulse{from{opacity:.5}to{opacity:1}}',
}

const components: Record<string, string> = {
  Button: `export const Button = ({ label, primary }: { label: string, primary?: boolean }) => <button className={primary ? 'btn primary' : 'btn'}>{label}</button>`,
  Card: `import icon from './icon.svg'\nexport const Card = ({ title, body }: { title: string, body: string }) => <div className="card"><img src={icon} /><h2>{title}</h2><p>{body}</p></div>`,
  Badge: `export const Badge = ({ label, accent }: { label: string, accent?: boolean }) => <span className={accent ? 'badge accent' : 'badge'}>{label}</span>`,
  List: `export const List = ({ items }: { items: string[] }) => <ul className="list">{items.map(i => <li key={i}>{i}</li>)}</ul>`,
  Table: `export const Table = ({ rows }: { rows: number[][] }) => <table className="table"><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>`,
  Banner: `export const Banner = ({ title }: { title: string }) => <div className="banner"><h1>{title}</h1></div>`,
}

const props = (kind: string, i: number) =>
  ({
    Button: { label: `Button ${i}`, primary: i % 4 === 0 },
    Card: { title: `Card ${i}`, body: 'Lorem ipsum dolor sit amet. '.repeat((i % 5) + 1) },
    Badge: { label: `Badge ${i}`, accent: i % 3 === 0 },
    List: { items: Array.from({ length: (i % 6) + 2 }, (_, n) => `Item ${n}`) },
    Table: { rows: Array.from({ length: 4 }, (_, r) => Array.from({ length: 3 }, (_, c) => r * c + i)) },
    Banner: { title: `Banner ${i}` },
  })[kind]

export async function setup(count: number) {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="10" fill="#48f"/></svg>')
  for (const [name, text] of Object.entries(css)) await writeFile(join(dir, `${name}.css`), text)
  for (const [name, code] of Object.entries(components)) await writeFile(join(dir, `${name}.tsx`), `import './${name}.css'\n${code}`)
  const kinds = Object.keys(components)
  return Array.from({ length: count }, (_, i) => {
    const kind = kinds[i % kinds.length]
    return { id: `${kind}-${i}`, kind, import: join(dir, `${kind}.tsx`), export: kind, props: props(kind, i) }
  })
}

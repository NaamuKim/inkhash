import type { CSSProperties } from 'react'
import styles from './Stack.module.css'

export const Stack = ({ gap, items }: { gap: number; items: string[] }) => (
  <div className={styles.stack} style={{ '--gap': `${gap}px` } as CSSProperties}>
    {items.map(item => (
      <div key={item} className={styles.item}>
        {item}
      </div>
    ))}
  </div>
)

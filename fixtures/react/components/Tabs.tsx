import styles from './Tabs.module.css'

export const Tabs = ({ items, active }: { items: string[]; active: number }) => (
  <div className={styles.tabs} role="tablist">
    {items.map((item, i) => (
      <button key={item} className={styles.tab} data-state={i === active ? 'active' : 'idle'}>
        {item}
      </button>
    ))}
    {items.length === 0 && <p className={styles.empty}>No tabs</p>}
  </div>
)

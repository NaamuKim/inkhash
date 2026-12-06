import styles from './Badge.module.css'

export const Badge = ({ label, dot }: { label: string; dot?: boolean }) => (
  <span className={styles.badge} data-dot={dot ? '' : undefined}>
    {label}
  </span>
)

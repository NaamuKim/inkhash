import styles from './Button.module.css'

export const Button = ({ label, primary }: { label: string; primary?: boolean }) => (
  <button className={primary ? `${styles.button} ${styles.primary}` : styles.button}>{label}</button>
)

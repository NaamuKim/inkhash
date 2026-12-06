import styles from './Button.module.css'

export const Button = ({ label, variant }: { label: string, variant?: 'primary' | 'danger' }) => (
  <button className={[styles.button, variant && styles[variant]].filter(Boolean).join(' ')}>{label}</button>
)

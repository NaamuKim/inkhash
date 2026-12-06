import { Button } from './Button.tsx'
import icon from '../assets/icon.svg'
import styles from './Card.module.css'

export const Card = ({ title, body, action }: { title: string; body: string; action?: string }) => (
  <section className={styles.card}>
    <img className={styles.icon} src={icon} alt="" />
    <h2 className={styles.title}>{title}</h2>
    <p className={styles.body}>{body}</p>
    {action && <Button label={action} variant="primary" />}
  </section>
)

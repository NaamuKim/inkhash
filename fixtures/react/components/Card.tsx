import icon from '../assets/icon.svg'
import { Button } from './Button.tsx'
import styles from './Card.module.css'

export const Card = ({ title, action }: { title: string; action?: string }) => (
  <section className={styles.card}>
    <img className={styles.icon} src={icon} alt="" />
    <h2>{title}</h2>
    {action && <Button label={action} primary />}
  </section>
)

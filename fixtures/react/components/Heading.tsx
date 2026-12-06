import styles from './Heading.module.css'

export const Heading = ({ text, plain }: { text: string, plain?: boolean }) => (
  <h1 className={plain ? styles.plain : styles.heading}>{text}</h1>
)

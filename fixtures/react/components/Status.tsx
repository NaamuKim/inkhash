import { useEffect, useState } from 'react'
import styles from './Status.module.css'

export const Status = ({ label }: { label: string }) => {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return <p className={ready ? styles.ready : styles.pending}>{ready ? label : 'Loading'}</p>
}

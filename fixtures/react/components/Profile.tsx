import { useEffect, useState } from 'react'

export const Profile = ({ id }: { id: string }) => {
  const [name, setName] = useState<string | null>(null)
  useEffect(() => {
    fetch(`https://api.example.com/users/${id}`)
      .then(r => r.json())
      .then(user => setName(user.name))
  }, [id])
  return <p>{name ?? 'Loading profile'}</p>
}

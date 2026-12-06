export const Stamp = () => (
  <p>
    {new Date().toISOString()} {Date.now()} {Math.random().toFixed(6)} {crypto.randomUUID()}
  </p>
)

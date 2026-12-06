# inkhash

## Why did I start this project?

I don't agree that regression tests should always use devices, browsers, or simulators.
They're too expensive and inefficient, so my idea is to skip them and just use a lock file that hashes your service's UI.

## How to use it

1. Scaffold it with `npx inkhash init`.
2. Add your config (supported browser versions, etc.).
3. That's it.

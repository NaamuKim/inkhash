import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFixture } from 'fs-fixture'
import { init } from '../src/init.ts'

test('init scaffolds config and ignores .inkhash once', async () => {
  await using fixture = await createFixture({ '.gitignore': 'node_modules' })
  assert.deepEqual(await init(fixture.path), ['inkhash.config.ts', '.gitignore'])
  assert.equal(await fixture.readFile('.gitignore', 'utf8'), 'node_modules\n.inkhash\n')
  assert.match(await fixture.readFile('inkhash.config.ts', 'utf8'), /defineConfig/)
  assert.deepEqual(await init(fixture.path), [])
})

test('init keeps an existing config', async () => {
  await using fixture = await createFixture({ 'inkhash.config.ts': 'export default {}' })
  assert.deepEqual(await init(fixture.path), ['.gitignore'])
  assert.equal(await fixture.readFile('inkhash.config.ts', 'utf8'), 'export default {}')
  assert.equal(await fixture.readFile('.gitignore', 'utf8'), '.inkhash\n')
})

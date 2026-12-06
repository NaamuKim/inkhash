#!/usr/bin/env node
import { defineCommand, runMain } from 'citty'
import pkg from '../package.json' with { type: 'json' }
import { load } from './config.ts'
import { init } from './init.ts'
import { accept, explain, run } from './run.ts'

const print = (v: unknown) => console.log(JSON.stringify(v, null, 2))

runMain(
  defineCommand({
    meta: { name: pkg.name, version: pkg.version, description: pkg.description },
    subCommands: {
      init: defineCommand({
        meta: { description: 'Scaffold inkhash.config.ts and ignore .inkhash' },
        async run() {
          print(await init())
        },
      }),
      run: defineCommand({
        meta: { description: 'Hash every view and list the ones that need a capture' },
        async run() {
          print(await run(await load()))
        },
      }),
      accept: defineCommand({
        meta: { description: 'Record the last run in the lock file' },
        args: {
          view: { type: 'positional', required: false },
          cause: { type: 'string', required: true },
        },
        async run({ args }) {
          print(await accept(await load(), args.cause, args.view))
        },
      }),
      explain: defineCommand({
        meta: { description: 'Show which key layer and page part changed' },
        args: { view: { type: 'positional', required: true } },
        async run({ args }) {
          print(await explain(await load(), args.view))
        },
      }),
    },
  }),
)

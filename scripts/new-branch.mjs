#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import process from 'node:process'

const [type, ...slugParts] = process.argv.slice(2)
const allowed = new Set(['feat', 'fix', 'chore', 'docs', 'refactor', 'test', 'ci', 'perf'])

if (!type || !slugParts.length) {
  console.error('Usage: pnpm branch:new <type> <short description>')
  console.error(`Types: ${[...allowed].join(', ')}`)
  process.exit(1)
}

if (!allowed.has(type)) {
  console.error(`Unknown type "${type}". Types: ${[...allowed].join(', ')}`)
  process.exit(1)
}

const slug = slugParts
  .join('-')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')

if (!slug) {
  console.error('Description must contain letters or numbers.')
  process.exit(1)
}

const branch = `${type}/${slug}`
execFileSync('git', ['switch', '-c', branch], { stdio: 'inherit' })

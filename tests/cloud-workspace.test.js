import test from 'node:test'
import assert from 'node:assert/strict'
import { workspaceStorage } from '../lib/cloud-workspace.js'
import { workspaceFields } from '../lib/backup.js'

const empty = Object.fromEntries(workspaceFields.map(key => [key, []]))
function clientFor(initial) {
  let row = initial
  let writes = 0
  return {
    reads: () => row,
    writes: () => writes,
    from() {
      let operation = 'read', payload, expected
      return {
        insert(input) { operation = 'insert'; payload = input.workspace; return this },
        update(input) { operation = 'update'; payload = input.workspace; return this },
        eq(column, value) { if (column === 'revision') expected = value; return this },
        select() { return this },
        async maybeSingle() {
          if (operation === 'read') return { data: row }
          if (operation === 'update' && row.revision !== expected) return { data: null }
          if (operation === 'insert' && row) return { error: true }
          writes += 1
          row = { revision: (row?.revision ?? 0) + 1, workspace: payload }
          return { data: { revision: row.revision } }
        }
      }
    }
  }
}

test('cloud writes serialize data and skip changes to navigation', async () => {
  const client = clientFor(null)
  const storage = workspaceStorage(client, 'owner', null, () => {})
  await Promise.all([
    storage.setItem('local', JSON.stringify({ ...empty, companies: ['A', 'B', 'C'], page: 'review' })),
    storage.setItem('local', JSON.stringify({ ...empty, companies: ['X', 'B', 'C'], page: 'profile' }))
  ])
  await storage.setItem('local', JSON.stringify({ ...empty, companies: ['X', 'B', 'C'], page: 'dashboard' }))
  assert.equal(client.writes(), 2)
  assert.deepEqual(client.reads().workspace.companies, ['X', 'B', 'C'])
  assert.equal(client.reads().workspace.page, undefined)
})

test('a second device cannot overwrite a more recent cloud revision', async () => {
  const start = { revision: 1, workspace: empty }
  const client = clientFor(start)
  const first = workspaceStorage(client, 'owner', start, () => {})
  const second = workspaceStorage(client, 'owner', start, () => {})
  await first.setItem('local', JSON.stringify({ ...empty, companies: ['A'] }))
  await assert.rejects(second.setItem('local', JSON.stringify({ ...empty, companies: ['B'] })), /belum tersimpan/)
  assert.deepEqual(client.reads().workspace.companies, ['A'])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const script = await readFile(new URL('../pwa/service-worker.js', import.meta.url), 'utf8')
const scope = 'https://example.test/review/'
const prefix = 'monthly-employee-review:' + scope + ':'
const release = { revision: 'current', assets: ['index.html', 'assets/app.js'] }

function worker({ fail = false } = {}) {
  const events = new Map()
  const cache = new Map()
  const deleted = []
  const network = []
  const fetched = []
  runInNewContext(script, {
    URL, Request, release,
    caches: {
      open: async () => ({
        addAll: async requests => {
          for (const request of requests) {
            fetched.push(request.url)
            if (fail) throw Error('network unavailable')
            cache.set(request.url, 'cached')
          }
        },
        match: async key => cache.get(key)
      }),
      keys: async () => [prefix + 'old', prefix + 'current', 'unrelated'],
      delete: async key => { deleted.push(key) }
    },
    fetch: async request => { network.push(request.url); return 'network' },
    self: {
      registration: { scope }, clients: { claim: async () => {} },
      addEventListener: (kind, handle) => events.set(kind, handle)
    }
  })
  function dispatch(event, request) {
    let result
    events.get(event)({ request, waitUntil: promise => { result = promise }, respondWith: promise => { result = promise } })
    return result
  }
  return { dispatch, fetched, deleted, network }
}

test('offline worker precaches only release files and serves navigation within its app', async () => {
  const instance = worker()
  await instance.dispatch('install')
  assert.deepEqual(instance.fetched, release.assets.map(path => scope + path))
  assert.equal(await instance.dispatch('fetch', { url: scope, method: 'GET', mode: 'navigate' }), 'cached')
  assert.equal(await instance.dispatch('fetch', { url: scope + 'assets/app.js', method: 'GET' }), 'cached')
  assert.equal(instance.dispatch('fetch', { url: scope + 'private.json', method: 'GET' }), undefined)
  assert.equal(instance.dispatch('fetch', { url: 'https://other.test/file', method: 'GET' }), undefined)
  assert.equal(instance.dispatch('fetch', { url: scope, method: 'POST' }), undefined)
  assert.deepEqual(instance.network, [])
  await instance.dispatch('activate')
  assert.deepEqual(instance.deleted, [prefix + 'old'])
})

test('an incomplete update removes only its own temporary cache', async () => {
  const instance = worker({ fail: true })
  await assert.rejects(instance.dispatch('install'), /network unavailable/)
  assert.deepEqual(instance.deleted, [prefix + 'current'])
})

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const html = await readFile('dist/index.html', 'utf8')
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1])
assert(refs.some(ref => ref.endsWith('.js')), 'Missing application entry')
assert(refs.some(ref => ref.endsWith('.css')), 'Missing stylesheet')
assert(refs.some(ref => ref.endsWith('.webmanifest')), 'Missing manifest')
for (const ref of refs) {
  assert.match(ref, /^\.\/(?!\/)/, 'Asset must work in a deployment subdirectory')
  const contents = await readFile(new URL('../dist/' + ref, import.meta.url), 'utf8')
  assert(contents.length, 'Empty deployment asset: ' + ref)
  if (ref.endsWith('.css')) assert.doesNotMatch(contents, /url\(["']?https?:\/\//)
  if (ref.endsWith('.js')) assert.doesNotMatch(contents, /(?:sb_secret_|supabase\.co)/)
}
assert.match(html, /Content-Security-Policy/)
assert.match(html, /connect-src &#39;self&#39;/)
const manifest = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'))
assert.equal(manifest.start_url, './')
assert.equal(manifest.scope, './')
console.log('Static release checks passed.')

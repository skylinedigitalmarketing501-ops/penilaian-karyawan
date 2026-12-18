import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'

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
const worker = await readFile('dist/sw.js', 'utf8')
const release = JSON.parse(worker.split('\n')[0].replace('const release = ', ''))
assert.match(release.revision, /^[a-f0-9]{20}$/)
const cached = new Set(release.assets)
for (const path of ['index.html', 'manifest.webmanifest', ...refs.map(ref => ref.slice(2)),
  ...manifest.icons.map(icon => icon.src.slice(2)), ...(await readdir('dist/assets')).map(file => 'assets/' + file)]) {
  assert(cached.has(path), 'File missing from offline cache: ' + path)
}
assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512'])
console.log('Static release and offline asset checks passed.')

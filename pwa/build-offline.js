import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

async function filesIn(root, folder = '') {
  const entries = await readdir(join(root, folder), { withFileTypes: true })
  const paths = await Promise.all(entries.map(entry => {
    const path = folder + entry.name
    return entry.isDirectory() ? filesIn(root, path + '/') : entry.isFile() ? [path] : []
  }))
  return paths.flat()
}

export function buildOffline() {
  return {
    name: 'offline-app-shell',
    apply: 'build',
    async writeBundle({ dir }) {
      const assets = (await filesIn(dir)).filter(path => path === 'index.html' ||
        path === 'manifest.webmanifest' || path.startsWith('assets/') || path.startsWith('icons/')).sort()
      const worker = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(worker)
      for (const path of assets) {
        const contents = await readFile(join(dir, path))
        hash.update(path).update('\0').update(createHash('sha256').update(contents).digest())
      }
      const release = { revision: hash.digest('hex').slice(0, 20), assets }
      await writeFile(join(dir, 'sw.js'), 'const release = ' + JSON.stringify(release) + '\n\n' + worker)
    }
  }
}

import { createClient } from '@supabase/supabase-js'
import { brand, showSkeleton } from './interface.js'
import { workspaceFields } from './backup.js'

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
  }
  return JSON.stringify(value)
}

export function workspaceStorage(client, ownerId, initial, onStatus) {
  let revision = initial?.revision
  let persisted = canonical(initial?.workspace)
  let view = initial ? JSON.stringify(initial.workspace) : null
  let queue = Promise.resolve()

  return {
    getItem: () => view,
    setItem(_key, raw) {
      const state = JSON.parse(raw)
      const workspace = Object.fromEntries(workspaceFields.map(key => [key, state[key]]))
      const expected = canonical(workspace)
      const task = queue.then(async () => {
        if (persisted !== expected) {
          onStatus('Menyimpan ke Supabase…')
          const table = () => client.from('mer_personal_workspaces')
          try {
            const query = revision === undefined ? table().insert({ workspace })
              : table().update({ workspace }).eq('owner_id', ownerId).eq('revision', revision)
            let { data, error } = await query.select('revision').maybeSingle()
            if (error || !data) {
              const latest = await table().select('revision,workspace').eq('owner_id', ownerId).maybeSingle()
              if (latest.error || !latest.data || canonical(latest.data.workspace) !== expected) {
                throw new Error('Perubahan belum tersimpan. Periksa koneksi atau muat ulang jika data sudah diubah di perangkat lain.')
              }
              data = latest.data
            }
            revision = data.revision
            persisted = expected
            onStatus('Tersimpan di Supabase')
          } catch (error) {
            onStatus('Perubahan belum tersimpan')
            throw error
          }
        }
        view = raw
      })
      queue = task.catch(() => {})
      return task
    }
  }
}

export async function startCloud(root, { url, key }, mount) {
  const client = createClient(url, key)
  let activeId
  let request = 0
  const logout = () => client.auth.signOut().then(({ error }) => {
    if (error) alert('Gagal keluar. Coba lagi.')
  })

  function signIn() {
    root.innerHTML = '<main class="sign-in"><div class="sign-in-art"><div class="brand">' + brand() +
      '</div><img src="./assets/sign-in-work.webp" alt="Ilustrasi rekan kerja meninjau hasil pekerjaan" width="960" height="640"></div>' +
      '<form class="sign-in-sheet"><span class="sheet-handle" aria-hidden="true"></span>' +
      '<h1>Masuk ke ruang kerja</h1><p>Tautan masuk akan dikirim ke email pemilik ruang kerja.</p>' +
      '<label class="local-field">Email<input class="field" type="email" name="email" autocomplete="email" required></label>' +
      '<button class="btn lime" type="submit">Kirim tautan masuk</button><p role="status"></p><a class="muted" href="?mode=arsip-lokal">Buka arsip browser untuk ekspor cadangan</a></form></main>'
    const form = root.querySelector('form')
    form.onsubmit = async event => {
      event.preventDefault()
      const email = form.elements.email.value.trim().toLowerCase()
      const status = form.querySelector('[role=status]')
      const button = form.querySelector('button')
      button.disabled = true
      status.textContent = 'Mengirim tautan…'
      try {
        const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } })
        status.textContent = error ? 'Tautan gagal dikirim. Coba lagi dalam beberapa saat.'
          : 'Tautan dikirim. Buka tautannya di perangkat yang ingin kamu gunakan.'
      } catch {
        status.textContent = 'Koneksi gagal. Coba lagi.'
      } finally { button.disabled = false }
    }
  }

  client.auth.onAuthStateChange((event, session) => {
    const user = session?.user
    if (event !== 'INITIAL_SESSION' && activeId === user?.id) return
    activeId = user?.id
    const version = ++request
    setTimeout(async () => {
      if (version !== request) return
      if (!user) { signIn(); return }
      showSkeleton(root, 'Memuat ruang kerja dari Supabase…')
      try {
        const access = await client.rpc('mer_has_workspace_access')
        if (access.error || !access.data) throw Error('Akun ini tidak memiliki akses.')
        const { data, error } = await client.from('mer_personal_workspaces')
          .select('revision,workspace').eq('owner_id', user.id).maybeSingle()
        if (version !== request) return
        if (error) throw Error('Ruang kerja gagal dimuat.')
        // A new authorized owner starts with an empty workspace. Older local data remains available for export.
        mount(workspaceStorage(client, user.id, data, status => {
          const node = root.querySelector('#connection-text')
          if (node) node.textContent = status
        }), { cloud: true, logout })
      } catch {
        if (version !== request) return
        root.innerHTML = '<main class="entry"><section class="glass"><h1>Ruang kerja gagal dimuat</h1>' +
          '<p>Periksa koneksi dan pastikan email memiliki akses.</p><button class="btn" id="reload">Coba lagi</button> ' +
          '<button class="btn light" id="exit-cloud">Keluar</button></section></main>'
        root.querySelector('#reload').onclick = () => location.reload()
        root.querySelector('#exit-cloud').onclick = logout
      }
    }, 0)
  })
}

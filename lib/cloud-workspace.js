import { createClient } from '@supabase/supabase-js'
import { brand, icon, showSkeleton } from './interface.js'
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
  const logout = () => client.auth.signOut({ scope: 'local' })

  let signInEmail = ''
  let signedOut = false
  let authScreen = 0

  function page(title, body, { art = false, back } = {}) {
    const version = ++authScreen
    root.innerHTML = '<main class="auth-shell' + (art ? ' auth-welcome' : '') + '">' +
      '<header class="auth-top"><div class="brand">' + brand() + '</div>' +
      (back ? '<button class="icon-button" type="button" data-auth-back aria-label="Kembali">' + icon('back') + '</button>' : '') + '</header>' +
      (art ? '<div class="auth-illustration"><img src="./assets/sign-in-work.webp" alt="Ilustrasi rekan kerja meninjau hasil pekerjaan" width="960" height="640"></div>' : '') +
      '<section class="auth-panel"><h1 tabindex="-1">' + title + '</h1>' + body + '</section></main>'
    if (back) root.querySelector('[data-auth-back]').onclick = back
    root.querySelector('h1').focus({ preventScroll: true })
    window.scrollTo(0, 0)
    return version
  }

  function welcome() {
    page('Kelola kinerja bulanan', (signedOut ? '<p class="auth-notice" role="status">Kamu sudah keluar dari akun.</p>' : '') +
      '<p>Nilai karyawan, lihat perkembangan, dan catat tindak lanjut untuk tiga perusahaan.</p>' +
      '<button type="button" class="btn auth-primary" id="start-sign-in">Masuk dengan email</button>' +
      '<a class="auth-secondary" href="?mode=arsip-lokal">Buka arsip browser</a>', { art: true })
    root.querySelector('#start-sign-in').onclick = signIn
  }

  function inbox() {
    page('Cek kotak masuk', '<span class="auth-symbol">' + icon('mail') + '</span>' +
      '<p>Tautan masuk dikirim ke <strong id="sent-email"></strong>. Buka tautan di perangkat ini.</p>' +
      '<button type="button" id="change-email" class="btn auth-primary">Kembali ke email</button>',
      { back: signIn })
    root.querySelector('#sent-email').textContent = signInEmail
    root.querySelector('#change-email').onclick = signIn
  }

  function signIn() {
    const version = page('Masuk ke Ruang Kinerja', '<p>Gunakan email yang terdaftar untuk menerima tautan masuk.</p>' +
      '<form class="auth-form"><label class="local-field">Alamat email' +
      '<input class="field" type="email" name="email" autocomplete="email" inputmode="email" placeholder="nama@perusahaan.com" required></label>' +
      '<p class="auth-status" role="status"></p><button class="btn auth-primary" type="submit">Kirim tautan masuk</button></form>',
      { back: welcome })
    const form = root.querySelector('form')
    form.elements.email.value = signInEmail
    form.onsubmit = async event => {
      event.preventDefault()
      signInEmail = form.elements.email.value.trim().toLowerCase()
      const status = form.querySelector('[role=status]')
      const button = form.querySelector('button')
      button.disabled = true
      status.textContent = 'Mengirim tautan…'
      try {
        const { error } = await client.auth.signInWithOtp({ email: signInEmail, options: { emailRedirectTo: location.origin + location.pathname } })
        if (version !== authScreen) return
        if (error) status.textContent = 'Tautan gagal dikirim. Coba lagi dalam beberapa saat.'
        else inbox()
      } catch {
        if (version === authScreen) status.textContent = 'Koneksi gagal. Coba lagi.'
      } finally { button.disabled = false }
    }
  }

  client.auth.onAuthStateChange((event, session) => {
    const user = session?.user
    if (event !== 'INITIAL_SESSION' && activeId === user?.id) return
    if (event === 'SIGNED_OUT' && activeId) {
      signedOut = true
      signInEmail = ''
    }
    activeId = user?.id
    authScreen += 1
    const version = ++request
    setTimeout(async () => {
      if (version !== request) return
      if (!user) { welcome(); return }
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
        root.querySelector('#exit-cloud').onclick = async () => {
          const { error } = await logout()
          if (error) root.querySelector('.entry p').textContent = 'Gagal keluar. Periksa koneksi dan coba lagi.'
        }
      }
    }, 0)
  })
}

const root = document.querySelector('#root')
const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

async function start() {
  if (!url && !key) {
    await import('./app.js')
  } else if (!url || !key?.startsWith('sb_publishable_')) {
    root.textContent = 'Konfigurasi Supabase belum lengkap. Isi URL proyek dan publishable key.'
  } else {
    const { mountWorkspace } = await import('./lib/workspace.js')
    await mountWorkspace(root, url, key)
  }
}

start().catch(() => {
  root.textContent = 'Ruang kerja tidak dapat dimuat. Periksa konfigurasi aplikasi.'
})

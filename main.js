import '@fontsource-variable/plus-jakarta-sans'
import { mountApp } from './app.js'
import { initializeOffline } from './lib/offline.js'
import { showSkeleton } from './lib/interface.js'

const root = document.querySelector('#root')
const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function mountLocal() {
  mountApp()
}

if (!url && !key) {
  mountLocal()
} else if (!url || !key?.startsWith('sb_publishable_')) {
  root.textContent = 'Konfigurasi ruang kerja Supabase belum lengkap.'
} else if (new URL(location.href).searchParams.get('mode') === 'arsip-lokal') {
  mountLocal()
} else {
  showSkeleton(root, 'Menghubungkan ke Supabase…')
  import('./lib/cloud-workspace.js')
    .then(({ startCloud }) => startCloud(root, { url, key }, mountApp))
    .catch(() => { root.textContent = 'Gagal membuka ruang kerja. Periksa koneksi dan muat ulang.' })
}
initializeOffline()

const status = document.querySelector('#status')

async function repair() {
  if (!('serviceWorker' in navigator)) return
  const worker = new URL('./sw.js', location.href)
  const registration = await navigator.serviceWorker.getRegistration(worker.href)
  if (!registration || registration.scope !== new URL('./', location.href).href) return

  // Unregister only this application. Storage and Supabase sessions are untouched.
  await registration.unregister()
}

repair().then(() => {
  status.textContent = 'Perbaikan selesai. Buka kembali aplikasi lewat tombol di bawah.'
}).catch(() => {
  status.textContent = 'Perbaikan belum selesai. Tutup semua tab Ruang Kinerja, lalu buka halaman ini kembali.'
})

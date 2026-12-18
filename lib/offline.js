let status = 'Menyiapkan akses offline…'
let installPrompt
let panel

function standalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
}

function paint() {
  if (!panel?.isConnected) return
  panel.querySelector('[data-offline-status]').textContent = status
  panel.querySelector('[data-install-app]').hidden = !installPrompt || standalone()
  panel.querySelector('[data-install-help]').hidden = Boolean(installPrompt) || standalone()
}

export function bindOfflinePanel(element) {
  panel = element
  panel.querySelector('[data-install-app]').onclick = async () => {
    const prompt = installPrompt
    if (!prompt) return
    installPrompt = undefined
    paint()
    try { await prompt.prompt() } catch { paint() }
  }
  paint()
}

export function initializeOffline() {
  if (!import.meta.env.PROD || !isSecureContext || !('serviceWorker' in navigator)) {
    status = 'Akses offline tersedia pada build produksi melalui HTTPS atau localhost.'
    paint()
    return
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    installPrompt = event
    paint()
  })
  window.addEventListener('appinstalled', () => {
    installPrompt = undefined
    paint()
  })
  const message = value => { status = value; paint() }
  navigator.serviceWorker.addEventListener('controllerchange', () => message('Siap dibuka offline di perangkat ini.'))
  navigator.serviceWorker.register('./sw.js').then(registration => {
    const check = () => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        message('Pembaruan siap. Tutup semua tab aplikasi, lalu buka kembali.')
      } else if (navigator.serviceWorker.controller) {
        message('Siap dibuka offline di perangkat ini.')
      }
    }
    const watch = worker => worker?.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !navigator.serviceWorker.controller) {
        message('Akses offline belum siap. Muat ulang saat internet tersedia.')
      } else check()
    })
    watch(registration.installing)
    registration.addEventListener('updatefound', () => watch(registration.installing))
    check()
  }).catch(() => message('Akses offline belum siap. Muat ulang saat internet tersedia.'))
}

export const appName = 'Ruang Kinerja'

const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M5 15v5h14v-5"/>',
  building: '<path d="M4 21V7l8-4 8 4v14H4Zm5-10h.01m6 0h.01m-6 4h.01m6 0h.01m-3 6v-3"/>',
  device: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  back: '<path d="m14 6-6 6 6 6"/>',
  exit: '<path d="M10 17l5-5-5-5m5 5H3m13-8h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4"/>',
  dashboard: '<path d="m3 10 9-7 9 7v10H3zM9 20v-6h6v6"/>',
  review: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 13l2 2 4-4"/>',
  employees: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4"/><circle cx="9" cy="7" r="4"/><path d="M16 3a4 4 0 0 1 0 8"/>',
  reports: '<path d="M4 3v17h17M8 15v-3m5 3V8m5 7V5"/>',
  profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  cloud: '<path d="M7 19h11a4 4 0 0 0 .8-7.9A7 7 0 0 0 5.4 9.3 5 5 0 0 0 7 19Z"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>'
}

export function icon(name) {
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>'
}

export function brand() {
  return '<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M7 22V12h5v10zm7 0V16h5v6zm7 0V7h5v15z" fill="currentColor"/></svg></span><span class="brand-name">' + appName + '</span>'
}

export function emptyState(label, name = 'review') {
  return '<div class="empty empty-state"><span class="empty-symbol">' + icon(name) + '</span><p>' + label + '</p></div>'
}

export function showSkeleton(root, label) {
  root.innerHTML = '<main class="entry"><div class="skeleton-card" aria-busy="true"><div class="brand">' + brand() +
    '</div><p role="status">' + label + '</p><div class="skeleton-line"></div><div class="skeleton-line short"></div><div class="skeleton-block"></div></div></main>'
}

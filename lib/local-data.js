export const storageKey = 'mer-demo-v1'

const companyNames = ['Perusahaan 1', 'Perusahaan 2', 'Perusahaan 3']

// Keep previous demo reviews linked to their original sample employee.
const legacyEmployees = [
  ['EMP001', 'Ahmad Fauzi', 'Operator Produksi', 'Produksi', 0],
  ['EMP002', 'Budi Santoso', 'Operator Produksi', 'Produksi', 0],
  ['EMP003', 'Rizky Pratama', 'Staff QC', 'Quality Control', 0],
  ['EMP004', 'Siti Rahma', 'Staff HRD', 'HRD', 1],
  ['EMP005', 'Dimas Saputra', 'Staff Warehouse', 'Warehouse', 2],
  ['EMP006', 'Nadia Putri', 'Staff Finance', 'Finance', 1]
]

export function monthKey(date) {
  return String(date.getFullYear()).padStart(4, '0') + '-' + String(date.getMonth() + 1).padStart(2, '0')
}

export function dateKey(date) {
  return monthKey(date) + '-' + String(date.getDate()).padStart(2, '0')
}

export function recentMonths(period, length = 6) {
  const [year, month] = period.split('-').map(Number)
  const date = new Date(0)
  return Array.from({ length }, (_, i) => {
    date.setFullYear(year, month - length + i, 1)
    return monthKey(date)
  })
}

export function loadLocalState(storage) {
  const defaults = {
    companies: [...companyNames], employees: [], companyFilter: '',
    records: [], drafts: {}, notes: {}, workflows: {}, followUps: [], reportEmployee: '', reportRange: 6, selected: '',
    period: monthKey(new Date()), page: 'dashboard', aspect: 0
  }
  try {
    const persisted = JSON.parse(storage.getItem(storageKey) || '{}') ?? {}
    const state = { ...defaults, ...persisted }
    if (!Array.isArray(persisted.employees)) {
      const usedIds = new Set([
        ...state.records.map(record => record.employee),
        ...Object.keys(state.drafts).map(key => key.split('|')[0]),
        ...Object.keys(state.notes).map(key => key.split('|')[0])
      ])
      state.employees = legacyEmployees.filter(([id]) => usedIds.has(id))
        .map(([id, name, role, department, company]) => ({ id, name, role, department, company, sample: true }))
      if (!state.employees.length) return defaults
    }
    if (!state.employees.some(employee => employee.id === state.selected)) state.selected = ''
    return state
  } catch {
    return defaults
  }
}

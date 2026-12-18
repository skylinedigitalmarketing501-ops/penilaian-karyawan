import { isCalendarDate } from './reports.js'

const format = 'monthly-employee-review'
export const workspaceFields = ['companies', 'employees', 'drafts', 'notes', 'workflows', 'records', 'followUps']
const month = value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && !value.startsWith('0000-')
const timestamp = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value))
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string'
const indicator = key => /^[A-H]0[1-5]$/.test(key)
const percent = value => Number.isFinite(value) && value >= 0 && value <= 100
const scoreMap = data => object(data) && Object.entries(data).every(([key, value]) =>
  indicator(key) && (value === 'NA' || value === null || (Number.isInteger(value) && value >= 1 && value <= 5)))
const noteMap = data => data === undefined || (object(data) && Object.entries(data)
  .every(([key, value]) => indicator(key) && text(value)))

function snapshot(value) {
  return object(value) && scoreMap(value.scores) && percent(value.total) && text(value.evaluation) &&
    text(value.version) && noteMap(value.proof) && noteMap(value.naReasons) &&
    (value.breakdown === undefined || (Array.isArray(value.breakdown) && value.breakdown.every(aspect =>
      object(aspect) && /^[A-H]$/.test(aspect.code) && text(aspect.name) &&
      percent(aspect.weight) && (aspect.percent === null || percent(aspect.percent)))))
}

export function createBackup(state, date = new Date()) {
  return JSON.stringify({
    format, version: 1, createdAt: date.toISOString(),
    data: Object.fromEntries(workspaceFields.map(key => [key, state[key]]))
  }, null, 2)
}

export function readBackup(json) {
  let backup
  try { backup = JSON.parse(json.replace(/^\uFEFF/, '')) } catch { throw new Error('File bukan JSON yang valid.') }
  if (backup?.format !== format || backup.version !== 1 || !timestamp(backup.createdAt)) {
    throw new Error('Format atau versi cadangan tidak didukung.')
  }
  const data = backup.data
  if (!object(data) || !Array.isArray(data.companies) || data.companies.length !== 3 ||
    !data.companies.every(name => text(name) && name.trim()) ||
    !Array.isArray(data.employees) || !Array.isArray(data.records) || !Array.isArray(data.followUps)) {
    throw new Error('Struktur data cadangan tidak lengkap.')
  }
  const users = new Set()
  const finals = new Set()
  const followUps = new Set()
  const recordKey = (id, period) => id + '|' + period
  const validPair = key => {
    const [id, period, extra] = key.split('|')
    return extra === undefined && users.has(id) && month(period)
  }
  const unique = (set, key) => {
    if (set.has(key)) return false
    set.add(key)
    return true
  }
  const validId = id => text(id) && /^[a-z0-9-]{1,80}$/i.test(id) &&
    !['constructor', 'prototype'].includes(id.toLowerCase())

  if (!data.employees.every(employee => object(employee) && validId(employee.id) &&
    Number.isInteger(employee.company) && employee.company >= 0 && employee.company < data.companies.length &&
    [employee.name, employee.department, employee.role].every(text) && unique(users, employee.id))) {
    throw new Error('Data karyawan atau perusahaan tidak valid.')
  }
  if (!data.records.every(record => snapshot(record) && users.has(record.employee) && month(record.period) &&
    timestamp(record.createdAt) && unique(finals, recordKey(record.employee, record.period)))) {
    throw new Error('Penilaian final tidak valid atau terduplikasi.')
  }
  if (!object(data.drafts) || !Object.entries(data.drafts).every(([key, scores]) => validPair(key) && scoreMap(scores)) ||
    !object(data.notes) || !Object.entries(data.notes).every(([key, notes]) => validPair(key) && object(notes) &&
      (notes.evaluation === undefined || text(notes.evaluation)) && noteMap(notes.proof) && noteMap(notes.naReasons))) {
    throw new Error('Draf atau catatan penilaian tidak valid.')
  }
  const statuses = ['submitted', 'returned', 'approved', 'published']
  if (!object(data.workflows) || !Object.entries(data.workflows).every(([key, workflow]) =>
    validPair(key) && object(workflow) && statuses.includes(workflow.status) && snapshot(workflow.snapshot) &&
    (workflow.status === 'published') === finals.has(key) && Array.isArray(workflow.events) &&
    workflow.events.every(event => object(event) && timestamp(event.at) && statuses.includes(event.status) &&
      (event.message === undefined || text(event.message))) && workflow.events.at(-1)?.status === workflow.status)) {
    throw new Error('Riwayat pemeriksaan tidak valid.')
  }
  if (!data.followUps.every(item => object(item) && validId(item.id) && unique(followUps, item.id) &&
    finals.has(recordKey(item.employee, item.period)) && text(item.action) && isCalendarDate(item.dueDate) &&
    timestamp(item.createdAt) && (item.completedAt === undefined || (timestamp(item.completedAt) && text(item.outcome))))) {
    throw new Error('Data tindak lanjut tidak valid.')
  }
  return { createdAt: backup.createdAt, data: Object.fromEntries(workspaceFields.map(key => [key, data[key]])) }
}

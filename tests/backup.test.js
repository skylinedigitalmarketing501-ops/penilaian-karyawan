import test from 'node:test'
import assert from 'node:assert/strict'
import { createBackup, readBackup } from '../lib/backup.js'

const now = '2026-12-18T02:00:00.000Z'
function workspace() {
  const snapshot = { scores: { A01: 3, B01: 'NA' }, total: 60, evaluation: '', version: 'v1' }
  return {
    companies: ['A', 'B', 'C'],
    employees: [{ id: 'e-1', name: 'Karyawan Uji', department: 'QC', role: 'Staf', company: 0 }],
    drafts: { 'e-1|2027-01': { A01: 4 } },
    notes: { 'e-1|2027-01': { evaluation: 'Uji draf' } },
    workflows: { 'e-1|2026-12': {
      status: 'published', snapshot, events: [{ status: 'published', at: now }]
    } },
    records: [{ ...snapshot, employee: 'e-1', period: '2026-12', createdAt: now }],
    followUps: [{ id: 'c-1', employee: 'e-1', period: '2026-12', action: 'Perbaiki pencatatan',
      dueDate: '2027-01-01', createdAt: now, completedAt: now, outcome: 'Selesai' }]
  }
}

test('backup round-trip keeps all workspace records and excludes screen preferences', () => {
  const data = workspace()
  const restored = readBackup(createBackup({ ...data, page: 'review' }, new Date(now)))
  assert.deepEqual(restored.data, data)
  assert.equal(restored.createdAt, now)
})

test('restore rejects broken references, invalid versions and duplicate finals', () => {
  const data = workspace()
  const payload = JSON.parse(createBackup(data))
  assert.throws(() => readBackup(JSON.stringify({ ...payload, version: 2 })), /versi/)
  assert.throws(() => readBackup(createBackup({ ...data, records: [...data.records, ...data.records] })), /terduplikasi/)
  assert.throws(() => readBackup(createBackup({ ...data, followUps: [{ ...data.followUps[0], employee: 'e-2' }] })), /tindak lanjut/)
  assert.throws(() => readBackup(createBackup({ ...data, drafts: JSON.parse('{"__proto__": {"A01": 3}}') })), /Draf/)
})

test('restore accepts a legacy final result without P2 audit data', () => {
  const data = { ...workspace(), workflows: {} }
  assert.deepEqual(readBackup(createBackup(data)).data, data)
})

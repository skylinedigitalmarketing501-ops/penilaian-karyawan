import test from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, classifyFollowUp, isCalendarDate } from '../lib/reports.js'

const employees = [{ id: 'a', name: 'Ani' }, { id: 'b', name: 'Budi' }]
const records = [
  { employee: 'a', period: '2026-12', total: 60 },
  { employee: 'a', period: '2027-02', total: 80 },
  { employee: 'b', period: '2027-02', total: 90 },
  { employee: 'c', period: '2027-02', total: 100 },
  { employee: 'a', period: '2026-11', total: 20 }
]

test('reports retain missing months as missing and apply range and company scope', () => {
  const report = buildReport(records, [employees[0]], '2027-02', 3)
  assert.deepEqual(report.months.map(month => [month.period, month.average]),
    [['2026-12', 60], ['2027-01', null], ['2027-02', 80]])
  assert.equal(report.change, null)
  assert.equal(report.rows.length, 2)
})

test('reports support 3, 6 and 12 months and compare adjacent available periods', () => {
  const data = [...records, { employee: 'a', period: '2027-01', total: 65 }]
  for (const length of [3, 6, 12]) {
    const report = buildReport(data, employees, '2027-02', length)
    assert.equal(report.months.length, length)
    assert.equal(report.current.average, 85)
    assert.equal(report.change, 20)
    assert.equal(buildReport(data, employees, '2027-02', length, 'b').current.average, 90)
  }
})

test('follow-up criteria use local calendar days and completed items take priority', () => {
  const now = new Date(2026, 11, 28, 23, 58)
  assert.equal(classifyFollowUp({ dueDate: '2026-12-27' }, now), 'overdue')
  assert.equal(classifyFollowUp({ dueDate: '2026-12-28' }, now), 'dueSoon')
  assert.equal(classifyFollowUp({ dueDate: '2027-01-04' }, now), 'dueSoon')
  assert.equal(classifyFollowUp({ dueDate: '2027-01-05' }, now), 'open')
  assert.equal(classifyFollowUp({ dueDate: '2026-12-27', completedAt: '2026-12-29' }, now), 'completed')
  assert.equal(isCalendarDate('2024-02-29'), true)
  assert.equal(isCalendarDate('2026-02-29'), false)
})

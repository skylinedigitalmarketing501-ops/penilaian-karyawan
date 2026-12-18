import { dateKey, recentMonths } from './local-data.js'

export function buildReport(records, employees, period, length, employeeId = '') {
  const periods = recentMonths(period, length)
  const people = new Map(employees.map(employee => [employee.id, employee]))
  const byMonth = new Map(periods.map(month => [month, { period: month, count: 0, total: 0 }]))
  const rows = []
  for (const record of records) {
    const employee = people.get(record.employee)
    const month = byMonth.get(record.period)
    if (!employee || !month || (employeeId && employeeId !== employee.id) || !Number.isFinite(record.total)) continue
    month.count += 1
    month.total += record.total
    rows.push({ employee, record })
  }
  rows.sort((a, b) => b.record.period.localeCompare(a.record.period) || a.employee.name.localeCompare(b.employee.name))
  const months = [...byMonth.values()].map(month => ({
    period: month.period, count: month.count, average: month.count ? month.total / month.count : null
  }))
  const current = months.at(-1)
  const previous = months.at(-2)
  const change = current.average == null || previous.average == null ? null : current.average - previous.average
  return { rows, months, current, change }
}

export function isCalendarDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value.slice(0, 4) !== '0000'
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}

export function classifyFollowUp(item, now = new Date()) {
  if (item.completedAt) return 'completed'
  const today = dateKey(now)
  if (item.dueDate < today) return 'overdue'
  const nextWeek = new Date(now)
  nextWeek.setDate(nextWeek.getDate() + 7)
  return item.dueDate <= dateKey(nextWeek) ? 'dueSoon' : 'open'
}

export const followUpLabels = {
  overdue: 'Lewat tenggat', dueSoon: 'Jatuh tempo 7 hari', open: 'Terbuka', completed: 'Selesai'
}

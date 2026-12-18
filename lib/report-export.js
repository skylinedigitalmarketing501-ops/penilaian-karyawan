import writeExcelFile from 'write-excel-file/browser'
import { classify } from './scoring.js'

export function exportReport(report, companies, followUps, date) {
  const header = labels => labels.map(value => ({ value, fontWeight: 'bold' }))
  const sheets = [
    {
      sheet: 'Tren bulanan',
      data: [header(['Periode', 'Penilaian final', 'Rata-rata']),
        ...report.months.map(month => [month.period, month.count, month.average])]
    },
    {
      sheet: 'Penilaian final',
      columns: [{ width: 12 }, { width: 28 }, { width: 26 }, { width: 20 }, { width: 12 }, { width: 18 }, { width: 36 }],
      data: [header(['Periode', 'Karyawan', 'Perusahaan', 'Departemen', 'Nilai', 'Kategori', 'Evaluasi']),
        ...report.rows.map(({ employee, record }) => [
          record.period, employee.name, companies[employee.company], employee.department,
          record.total, classify(record.total)[1], record.evaluation ?? ''
        ])]
    },
    {
      sheet: 'Tindak lanjut',
      columns: [{ width: 28 }, { width: 26 }, { width: 12 }, { width: 36 }, { width: 14 }, { width: 24 }, { width: 36 }],
      data: [header(['Karyawan', 'Perusahaan', 'Periode asal', 'Target', 'Tenggat', 'Status', 'Hasil tindak lanjut']),
        ...followUps.map(({ employee, item, status }) => [
          employee.name, companies[employee.company], item.period, item.action,
          item.dueDate, status, item.outcome ?? ''
        ])]
    }
  ]
  return writeExcelFile(sheets).toFile('laporan-penilaian-' + date + '.xlsx')
}

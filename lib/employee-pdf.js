import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { classify } from './scoring.js'

export function downloadEmployeePdf({ employee, company, periodLabel, report, breakdown, indicators, notes, followUps }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const green = [28, 79, 48]
  const ink = [23, 33, 27]
  const muted = [70, 84, 75]
  const n = value => value == null ? '—' : new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(value)
  const selected = report.rows[0]?.record

  function text(value, x, y, width) {
    const lines = doc.splitTextToSize(String(value ?? '—'), width)
    doc.text(lines, x, y)
    return y + lines.length * 5
  }

  function table(title, head, body, widths) {
    if (y > 243) { doc.addPage(); y = 30 }
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...ink).text(title, 16, y)
    autoTable(doc, {
      startY: y + 4, margin: { top: 29, left: 16, right: 16, bottom: 19 },
      head: [head], body, rowPageBreak: 'avoid',
      styles: { fontSize: 9, cellPadding: 3, overflow: 'linebreak', textColor: ink, valign: 'top' },
      headStyles: { fillColor: green, textColor: 255 },
      alternateRowStyles: { fillColor: [244, 248, 244] },
      columnStyles: Object.fromEntries(widths.map((width, index) => [index, { cellWidth: width }]))
    })
    y = doc.lastAutoTable.finalY + 12
  }

  doc.setTextColor(...ink).setFont('helvetica', 'bold').setFontSize(23).text('Laporan kinerja karyawan', 16, 37)
  doc.setFontSize(13)
  let y = text(employee.name, 16, 48, 178)
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...muted)
  y = text([company, employee.department, employee.role].filter(Boolean).join(' / '), 16, y + 1, 178)
  y = text(periodLabel(report.months[0].period) + ' - ' + periodLabel(report.months.at(-1).period), 16, y + 1, 178) + 7

  doc.setFont('helvetica', 'bold').setTextColor(...ink).setFontSize(12).text('Tren penilaian final', 16, y)
  const chartY = y + 8
  const plotHeight = 31
  const cell = 159 / report.months.length
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...muted)
  for (const scale of [0, 50, 100]) {
    const tick = chartY + plotHeight * (1 - scale / 100)
    doc.setDrawColor(218, 229, 220).line(34, tick, 194, tick)
    doc.text(String(scale), 29, tick + 1, { align: 'right' })
  }
  report.months.forEach((month, index) => {
    const x = 34 + cell * index
    if (month.average != null) {
      const height = month.average / 100 * plotHeight
      doc.setFillColor(...green).rect(x + 2, chartY + plotHeight - height, cell - 4, height, 'F')
    }
    doc.text(month.period.slice(5) + '/' + month.period.slice(2, 4), x + cell / 2, chartY + plotHeight + 5, { align: 'center' })
  })
  y = chartY + plotHeight + 15
  table('Riwayat bulanan', ['Periode', 'Nilai / 100', 'Kategori'], report.rows.map(({ record }) =>
    [periodLabel(record.period), n(record.total), classify(record.total)[1]]), [78, 42, 58])
  if (selected) {
    table('Aspek penilaian - ' + periodLabel(selected.period), ['Aspek', 'Bobot', 'Nilai / 100'],
      breakdown.map(aspect => [aspect.name, aspect.weight + '%', n(aspect.percent)]), [110, 34, 34])
    table('Rincian indikator', ['Kode', 'Indikator', 'Skor', 'Catatan'], indicators.map(item => {
      const score = selected.scores[item.code]
      const comment = score === 'NA' ? notes.naReasons?.[item.code] : notes.proof?.[item.code]
      return [item.code, item.title, score === 'NA' ? 'N/A' : n(score), comment || '—']
    }), [17, 76, 18, 67])
    table('Evaluasi dan target berikutnya', ['Catatan evaluasi'], [[selected.evaluation || '—']], [178])
  }
  if (followUps.length) {
    table('Tindak lanjut', ['Periode', 'Tenggat', 'Target dan hasil', 'Status'], followUps.map(item =>
      [periodLabel(item.period), item.dueDate, [item.action, item.outcome && 'Hasil: ' + item.outcome].filter(Boolean).join('\n'),
        item.completedAt ? 'Selesai' : 'Terbuka']), [32, 29, 88, 29])
  }

  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page)
    doc.setFillColor(...green).rect(0, 0, 210, 19, 'F')
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(255).text('RUANG KINERJA', 16, 12)
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...muted)
    doc.setDrawColor(218, 229, 220).line(16, 280, 194, 280)
    doc.text('Dokumen internal', 16, 287)
    doc.text(String(page) + ' / ' + doc.getNumberOfPages(), 194, 287, { align: 'right' })
  }
  const filename = employee.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  doc.save('laporan-kinerja-' + (filename || 'karyawan') + '-' + report.months.at(-1).period + '.pdf')
}

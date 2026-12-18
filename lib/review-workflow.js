import { calculate } from './scoring.js'

export const rubricVersion = 'v1'

export const statusLabels = {
  empty: 'Belum dimulai',
  draft: 'Draf',
  submitted: 'Menunggu pemeriksaan',
  returned: 'Perlu revisi',
  approved: 'Disetujui',
  published: 'Final'
}

export function reviewStatus(record, workflow, scores, notes) {
  if (record) return 'published'
  if (workflow) return workflow.status
  return Object.keys(scores).length || notes?.evaluation?.trim() ? 'draft' : 'empty'
}

export function validateReview(scores, notes, aspects, indicators) {
  const invalid = indicators.find(({ code }) =>
    scores[code] !== 'NA' && !(Number.isInteger(scores[code]) && scores[code] >= 1 && scores[code] <= 5))
  if (invalid) return { error: 'Isi nilai atau pilih N/A untuk ' + invalid.title + '.', code: invalid.code }

  for (const { code, title } of indicators) {
    if (scores[code] === 'NA' && !notes.naReasons?.[code]?.trim()) {
      return { error: 'Isi alasan N/A untuk ' + title + '.', code }
    }
    if ([1, 2, 5].includes(scores[code]) && !notes.proof?.[code]?.trim()) {
      return { error: 'Isi catatan pendukung untuk ' + title + '.', code }
    }
  }

  const { total, breakdown } = calculate(scores, aspects, indicators)
  if (total == null) return { error: 'Isi setidaknya satu indikator dengan nilai 1–5.' }
  return { total, breakdown }
}

export function transitionReview(workflow, action, { scores, notes, aspects, indicators, reason, now }) {
  const status = workflow?.status ?? 'draft'
  let next
  let snapshot = workflow?.snapshot
  let message
  switch (action) {
    case 'submit': {
      if (!['draft', 'returned'].includes(status)) break
      const validation = validateReview(scores, notes, aspects, indicators)
      if (validation.error) return validation
      snapshot = {
        version: rubricVersion,
        total: validation.total,
        breakdown: validation.breakdown,
        scores: { ...scores },
        evaluation: notes.evaluation?.trim() ?? '',
        proof: { ...notes.proof },
        naReasons: { ...notes.naReasons }
      }
      next = 'submitted'
      break
    }
    case 'return':
      if (status !== 'submitted') break
      message = reason?.trim()
      if (!message) return { error: 'Isi alasan pengembalian draf.' }
      next = 'returned'
      break
    case 'approve':
      if (status === 'submitted' && snapshot) next = 'approved'
      break
    case 'publish':
      if (status === 'approved' && snapshot) next = 'published'
      break
  }

  if (!next) return { error: 'Tindakan ini tidak tersedia untuk status penilaian saat ini.' }
  const event = { status: next, at: now, ...(message ? { message } : {}) }
  const events = [...(workflow?.events ?? []), event]
  return { workflow: { status: next, snapshot, events } }
}

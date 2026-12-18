import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewStatus, transitionReview, validateReview } from '../lib/review-workflow.js'

const aspects = [{ code: 'A', weight: 70 }, { code: 'B', weight: 30 }]
const indicators = [
  { code: 'A01', title: 'Ketepatan waktu', aspectCode: 'A' },
  { code: 'B01', title: 'APD', aspectCode: 'B' }
]
const now = '2026-12-18T01:00:00.000Z'
const context = { aspects, indicators, scores: { A01: 3, B01: 'NA' }, notes: { naReasons: { B01: 'Area administrasi' } }, now }

test('submission requires all answers, N/A reasons, and notes for scores 1 and 2', () => {
  assert.equal(validateReview({ A01: 3 }, {}, aspects, indicators).code, 'B01')
  assert.equal(validateReview(context.scores, {}, aspects, indicators).code, 'B01')
  assert.equal(validateReview({ A01: 2, B01: 3 }, {}, aspects, indicators).code, 'A01')
  assert.equal(validateReview({ A01: 5, B01: 3 }, {}, aspects, indicators).total, 88)
  assert.equal(validateReview({ A01: null, B01: 3 }, {}, aspects, indicators).code, 'A01')
  assert.match(validateReview(
    { A01: 'NA', B01: 'NA' }, { naReasons: { A01: 'A', B01: 'B' } }, aspects, indicators
  ).error, /setidaknya satu/)
  assert.equal(validateReview(context.scores, context.notes, aspects, indicators).total, 60)
})

test('revision requires a reason and updates the submitted snapshot on resubmission', () => {
  const submitted = transitionReview(null, 'submit', context).workflow
  assert.equal(submitted.status, 'submitted')
  assert.ok(transitionReview(submitted, 'return', { now, reason: '  ' }).error)
  const returned = transitionReview(submitted, 'return', { now, reason: '  Periksa kembali  ' }).workflow
  assert.equal(returned.status, 'returned')
  assert.equal(returned.events.at(-1).message, 'Periksa kembali')
  const revised = transitionReview(returned, 'submit', { ...context, scores: { A01: 4, B01: 3 } }).workflow
  assert.equal(revised.snapshot.total, 74)
  assert.equal(submitted.snapshot.total, 60)
  assert.deepEqual(revised.events.map(event => event.status), ['submitted', 'returned', 'submitted'])
})

test('approval is required to publish and the final result comes from the submitted snapshot', () => {
  const scores = { A01: 3, B01: 3 }
  const submitted = transitionReview(null, 'submit', { ...context, scores }).workflow
  scores.A01 = 5
  assert.ok(transitionReview(submitted, 'publish', { now }).error)
  const approved = transitionReview(submitted, 'approve', { now }).workflow
  const published = transitionReview(approved, 'publish', { now }).workflow
  assert.equal(published.snapshot.total, 60)
  assert.equal(published.snapshot.scores.A01, 3)
  assert.ok(transitionReview(published, 'return', { now, reason: 'Revisi' }).error)
  assert.equal(reviewStatus({ total: 80 }, null, {}), 'published')
})

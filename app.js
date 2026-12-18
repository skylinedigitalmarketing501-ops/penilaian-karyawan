import { bindOfflinePanel } from './lib/offline.js';
import { createBackup, readBackup } from './lib/backup.js';
import { buildReport, classifyFollowUp, followUpLabels, isCalendarDate } from './lib/reports.js';
import aspects from './data/aspects.json';import indicators from './data/rubric.json';import{calculate,classify}from './lib/scoring.js';
const $=s=>document.querySelector(s);
import { reviewStatus, statusLabels, transitionReview } from './lib/review-workflow.js';
import { dateKey, loadLocalState, monthKey, recentMonths, storageKey } from './lib/local-data.js';
let storedState = localStorage.getItem(storageKey);
const state = loadLocalState(localStorage);
const employees = state.employees;
const visibleEmployees = () => employees.filter(employee =>
  state.companyFilter === '' || employee.company === Number(state.companyFilter));
const companyName = employee => state.companies[employee.company];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function save(value = state) {
  try {
    if (localStorage.getItem(storageKey) !== storedState) {
      alert('Data berubah di tab lain. Halaman akan dimuat ulang agar perubahan terbaru tidak tertimpa.');
      location.reload();
      return false;
    }
    const next = JSON.stringify(value);
    localStorage.setItem(storageKey, next);
    storedState = next;
    return true;
  } catch {
    alert('Perubahan gagal disimpan di browser.');
    return false;
  }
}
const recordKey=(id,p)=>id+'|'+p;
const selected=()=>employees.find(e=>e.id===state.selected);
const record=(id=state.selected,p=state.period)=>state.records.find(r=>r.employee===id&&r.period===p);
const draft=()=>state.drafts[recordKey(state.selected,state.period)]||{};
const currentKey = () => recordKey(state.selected, state.period);
const currentWorkflow = () => state.workflows[currentKey()];
function employeeStatus(id) {
  const key = recordKey(id, state.period);
  return reviewStatus(record(id), state.workflows[key], state.drafts[key] ?? {}, state.notes[key]);
}
const result=(scores)=>calculate(scores,aspects,indicators);
const format=n=>n==null?'—':n.toFixed(1);
function nav(){return [['dashboard','⌂','Home'],['review','☷','Review'],['employees','♙','Karyawan'],['reports','▥','Laporan'],['profile','◎','Profil']].map(([page,ico,label])=>'<button class="navlink '+(page===state.page?'active':'')+'" data-page="'+page+'"><span class="icon">'+ico+'</span>'+label+'</button>').join('')}
function shell(body){$('#root').innerHTML='<div class="app"><aside class="sidebar"><div class="logo">Monthly<strong>Review.</strong></div>'+nav()+'<div class="muted" style="margin-top:auto;color:#b7c7b6">Data di perangkat ini</div></aside><main class="main"><div class="top"><div class="muted">MONTHLY EMPLOYEE REVIEW</div><span class="tag">MODE LOKAL</span></div><div class="notice">Data tersimpan di profil browser ini.</div>'+body+'</main><div class="bottom">'+nav()+'</div></div>';bindNav()}
function bindNav(){document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{state.page=b.dataset.page;save();render()})}
function head(title,desc){return '<div class="muted">'+desc+'</div><h1 class="title">'+title+'</h1>'}
function dashboard(){const team=visibleEmployees();const summaries=team.map(e=>({e,r:record(e.id)}));const completed=summaries.filter(x=>x.r).length;const average=summaries.filter(x=>x.r).reduce((s,x)=>s+x.r.total,0)/(completed||1);const teamIds=new Set(team.map(e=>e.id));const attention=coachingRows(team).filter(row=>['dueSoon','overdue'].includes(row.kind));const trend=recentMonths(state.period).map(p=>{const rs=state.records.filter(r=>r.period===p&&teamIds.has(r.employee));return {label:p.slice(5),value:rs.length?rs.reduce((s,r)=>s+r.total,0)/rs.length:0,has:!!rs.length}});shell(head('Dashboard','Penilaian kinerja bulanan')+scopeFields()+(attention.length?'<div class="glass row between local-filters"><div role="status">'+attention.length+' tindak lanjut jatuh tempo dalam 7 hari atau sudah terlambat.</div><button class="btn light" id="dashboard-coaching">Lihat tindak lanjut</button></div>':'')+'<div class="grid"><div class="glass hero span2"><div><div class="muted">Penilaian '+periodLabel(state.period)+'</div><div class="big">'+completed+' / '+team.length+'</div><div class="muted">Penilaian final</div><div class="bar"><div class="fill" style="width:'+(completed/(team.length||1)*100)+'%"></div></div></div><div style="font-size:42px">✦</div></div><div class="glass"><div class="muted">Rata-rata</div><div class="stat">'+(completed?format(average):'—')+'</div><div class="muted">Dari nilai final</div></div><div class="glass"><div class="muted">Belum final</div><div class="stat">'+(team.length-completed)+'</div><div class="muted">Periode aktif</div></div><div class="glass dark span2"><div class="muted" style="color:#aeef92">PERFORMANCE INSIGHT</div><h2 style="font-size:18px;line-height:1.45">Nilai karyawan untuk periode ini.</h2><button class="btn lime" data-goto="review">Buka penilaian →</button></div><div class="glass span2"><div class="row between"><b>Tren rata-rata</b><span class="muted">6 bulan</span></div><div class="track">'+trend.map(t=>'<div class="column"><i style="height:'+(t.has?t.value:3)+'%;background:'+(t.has?'#5ed21c':'#d6ded4')+'"></i>'+t.label+'</div>').join('')+'</div></div><div class="glass span4"><div class="row between"><b>Daftar karyawan</b><button class="btn light" data-goto="employees">Lihat semua</button></div>'+summaries.slice(0,5).map(({e,r})=>'<div class="item"><div class="employee"><div class="avatar">'+esc(e.name[0])+'</div><div><div class="name">'+esc(e.name)+'</div><div class="muted">'+esc(e.role)+'</div></div></div><div class="row"><div class="score">'+(r?format(r.total):statusLabels[employeeStatus(e.id)])+'</div><button class="btn light" data-employee="'+esc(e.id)+'">'+(r?'Lihat hasil':reviewActionLabel(e.id))+'</button></div></div>').join('')+(team.length?'':'<p class="empty">Belum ada karyawan dalam pilihan ini.</p>')+'</div></div>');wireCommon();bindScope();
  if (attention.length) $('#dashboard-coaching').onclick = () => {
    state.reportEmployee = '';
    state.page = 'reports';
    save();
    render();
    $('#coaching-section').scrollIntoView({ block: 'start' });
  };
}
function companyOptions(selectedCompany) {
  return state.companies.map((name, index) =>
    '<option value="' + index + '"' + (String(index) === String(selectedCompany) ? ' selected' : '') + '>' + esc(name) + '</option>').join('');
}

function scopeFields() {
  return '<div class="glass row local-filters"><label>Perusahaan <select class="field" id="company-filter">' +
    '<option value="">Semua perusahaan</option>' + companyOptions(state.companyFilter) + '</select></label>' +
    '<label>Periode <input class="field" id="scope-period" type="month" value="' + esc(state.period) + '"></label></div>';
}

function changePeriod(value) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return;
  state.period = value;
  state.aspect = 0;
  save();
  render();
}

function bindScope() {
  $('#company-filter').onchange = event => { state.companyFilter = event.target.value; save(); render(); };
  $('#scope-period').onchange = event => changePeriod(event.target.value);
}

function employeesPage() {
  shell(head('Karyawan', 'Daftar karyawan per perusahaan') + scopeFields() +
    '<form class="glass local-form" id="employee-form"><h2 class="section">Tambah karyawan</h2>' +
    '<label>Nama <input class="field" name="name" required maxlength="160"></label>' +
    '<label>Perusahaan <select class="field" name="company">' + companyOptions(state.companyFilter) + '</select></label>' +
    '<label>Departemen <input class="field" name="department" required maxlength="160"></label>' +
    '<label>Jabatan <input class="field" name="role" required maxlength="160"></label>' +
    '<button class="btn lime" type="submit">Tambah</button></form>' +
    '<div class="glass"><input class="field" id="search" placeholder="Cari nama, perusahaan atau departemen" aria-label="Cari karyawan"><div id="employee-list"></div></div>');
  bindScope();
  function list() {
    const query = $('#search').value.trim().toLowerCase();
    $('#employee-list').innerHTML = visibleEmployees()
      .filter(employee => [employee.name, companyName(employee), employee.department, employee.role].join(' ').toLowerCase().includes(query))
      .map(employee => {
        const status = employeeStatus(employee.id);
        return '<div class="item"><div class="employee"><div class="avatar">' + esc(employee.name[0]) +
          '</div><div><div class="name">' + esc(employee.name) + (employee.sample ? ' (contoh lama)' : '') +
          '</div><div class="muted">' + esc(employee.role) + ' · ' + esc(companyName(employee)) +
          '</div><div class="muted">' + statusLabels[status] + '</div></div></div><button class="btn" data-employee="' + esc(employee.id) + '">' +
          reviewActionLabel(employee.id) + '</button></div>';
      }).join('') || '<p class="empty">Tidak ada karyawan yang cocok.</p>';
    wireCommon();
  }

  $('#search').oninput = list;
  $('#employee-form').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = Object.fromEntries(['name', 'department', 'role'].map(key => [key, form.get(key).trim()]));
    if (Object.values(fields).some(value => !value)) {
      alert('Isi nama, departemen, dan jabatan.');
      return;
    }
    const company = Number(form.get('company'));
    employees.push({ id: crypto.randomUUID(), ...fields, company });
    const previousFilter = state.companyFilter;
    if (previousFilter !== '') state.companyFilter = String(company);
    if (save()) render();
    else { state.companyFilter = previousFilter; employees.pop(); }
  };
  list();
}
function reviewActionLabel(id) {
  const status = employeeStatus(id);
  if (status === 'published') return 'Lihat hasil';
  if (status === 'submitted' || status === 'approved') return 'Periksa';
  if (status === 'returned') return 'Revisi';
  return status === 'draft' ? 'Lanjutkan draf' : 'Nilai';
}

function reviewQueue() {
  shell(head('Penilaian bulanan', 'Draf, pemeriksaan, dan hasil final') + scopeFields() +
    '<section class="glass"><label>Filter status <select class="field" id="review-filter"><option value="">Semua status</option>' +
    Object.entries(statusLabels).map(([id, label]) => '<option value="' + id + '">' + label + '</option>').join('') +
    '</select></label><div id="review-list"></div></section>');
  bindScope();
  function showList() {
    const filter = $('#review-filter').value;
    $('#review-list').innerHTML = visibleEmployees()
      .filter(employee => !filter || employeeStatus(employee.id) === filter)
      .map(employee => '<div class="item"><div><div class="name">' + esc(employee.name) +
        '</div><div class="muted">' + esc(companyName(employee)) + '</div><div class="muted">' +
        statusLabels[employeeStatus(employee.id)] + '</div></div><button class="btn" data-employee="' +
        esc(employee.id) + '">' + reviewActionLabel(employee.id) + '</button></div>')
      .join('') || '<p class="empty">Tidak ada penilaian dalam pilihan ini.</p>';
    wireCommon();
  }
  $('#review-filter').onchange = showList;
  showList();
}

function reviewForm() {
  const employee = selected();
  if (!employee) { reviewQueue(); return; }
  const status = employeeStatus(employee.id);
  if (['submitted', 'approved', 'published'].includes(status)) { summary(); return; }
  const scores = draft();
  const notes = state.notes[currentKey()] ?? {};
  const aspect = aspects[state.aspect] ?? aspects[0];
  const items = indicators.filter(item => item.aspectCode === aspect.code);
  const done = indicators.filter(item => scores[item.code] !== undefined).length;
  const { total } = result(scores);
  const reason = currentWorkflow()?.events.at(-1)?.message;
  shell(head('Isi penilaian', esc(employee.name) + ' · ' + esc(companyName(employee))) +
    '<div class="glass"><div class="row between"><span class="pill">' + statusLabels[status] +
    '</span><button class="btn light" data-goto="review">Daftar penilaian</button></div>' +
    '<label class="local-field">Periode <input class="field" id="period" type="month" value="' +
    esc(state.period) + '"></label>' + (status === 'returned' ? '<p class="notice">Alasan revisi: ' + esc(reason) + '</p>' : '') +
    '</div><h2 class="section">' + esc(aspect.name) + ' · ' + (state.aspect + 1) + '/' + aspects.length + '</h2>' +
    '<div class="glass"><div class="row between"><span class="muted">' + done + '/' + indicators.length +
    ' indikator terisi</span><span class="muted">' + aspect.weight + '% bobot</span></div>' +
    '<div class="bar"><div class="fill" style="width:' + (done / indicators.length * 100) + '%"></div></div>' +
    items.map(item => indicatorForm(item, scores[item.code], notes)).join('') +
    '<div class="row between"><button class="btn light" id="prev"' + (state.aspect === 0 ? ' disabled' : '') + '>Sebelumnya</button>' +
    '<button class="btn" id="next"' + (state.aspect === aspects.length - 1 ? ' disabled' : '') + '>Berikutnya</button></div></div>' +
    '<div class="glass workflow-panel"><label class="local-field">Evaluasi & target bulan depan' +
    '<textarea class="field" id="evaluation" rows="3">' + esc(notes.evaluation) + '</textarea></label>' +
    '<div class="row between"><span>Nilai sementara: <b>' + format(total) + '</b></span>' +
    '<button class="btn lime" id="submit-review">Ajukan pemeriksaan</button></div>' +
    '<p class="muted">Draf tersimpan otomatis selama pengisian.</p><p id="workflow-error" role="alert"></p></div>');
  $('#period').onchange = event => changePeriod(event.target.value);
  $('#prev').onclick = () => moveAspect(-1);
  $('#next').onclick = () => moveAspect(1);
  document.querySelectorAll('[data-score]').forEach(button => {
    button.onclick = () => updateAnswer(button.dataset.score, Number(button.dataset.value));
  });
  document.querySelectorAll('[data-na]').forEach(input => {
    input.onchange = () => updateAnswer(input.dataset.na, input.checked ? 'NA' : undefined);
  });
  document.querySelectorAll('[data-na-reason]').forEach(input => {
    input.oninput = () => setNote('naReasons', input.dataset.naReason, input.value);
  });
  document.querySelectorAll('[data-proof]').forEach(input => {
    input.oninput = () => setNote('proof', input.dataset.proof, input.value);
  });
  $('#evaluation').oninput = event => setNote('evaluation', null, event.target.value);
  $('#submit-review').onclick = () => applyAction('submit');
  wireCommon();
}

function indicatorForm(item, score, notes) {
  let detail = '';
  if (score === 'NA') {
    detail = '<label class="local-field">Alasan N/A <input class="field" data-na-reason="' +
      item.code + '" value="' + esc(notes.naReasons?.[item.code]) + '"></label>';
  } else if ([1, 2, 5].includes(score)) {
    detail = '<label class="local-field">Catatan pendukung <textarea class="field" data-proof="' +
      item.code + '">' + esc(notes.proof?.[item.code]) + '</textarea></label>';
  }
  return '<div class="question" id="indicator-' + item.code + '" tabindex="-1"><div class="muted">' +
    item.code + '</div><p>' + esc(item.title) + '</p><div class="row score-options">' +
    [1, 2, 3, 4, 5].map(value => '<button class="scorebtn ' + (score === value ? 'selected' : '') +
      '" data-score="' + item.code + '" data-value="' + value + '" aria-label="' + esc(item.title) +
      ': nilai ' + value + '" aria-pressed="' + (score === value) + '">' + value + '</button>').join('') +
    '</div><small>' + esc(item.anchors[score] ?? (score === 'NA' ? 'Tidak relevan' : '1 sangat kurang · 3 memenuhi standar · 5 istimewa')) +
    '</small><label class="muted"><input type="checkbox" data-na="' + item.code +
    '"' + (score === 'NA' ? ' checked' : '') + '> Tidak relevan (N/A)</label>' + detail + '</div>';
}

function moveAspect(direction) {
  state.aspect = Math.max(0, Math.min(aspects.length - 1, state.aspect + direction));
  save();
  render();
}

function updateAnswer(code, value) {
  const answers = state.drafts[currentKey()] ??= {};
  if (value === undefined) delete answers[code];
  else answers[code] = value;
  save();
  render();
  const target = value === 'NA' || value === undefined ? '[data-na="' + code + '"]'
    : '[data-score="' + code + '"][data-value="' + value + '"]';
  $(target)?.focus();
}

function setNote(field, code, value) {
  const notes = state.notes[currentKey()] ??= {};
  if (code) (notes[field] ??= {})[code] = value;
  else notes[field] = value;
  save();
}

function applyAction(action, reason) {
  if (record()) return;
  const key = currentKey();
  const previous = state.workflows[key];
  const now = new Date().toISOString();
  const outcome = transitionReview(previous, action, {
    scores: draft(), notes: state.notes[key] ?? {}, aspects, indicators, reason, now
  });
  if (outcome.error) {
    if (outcome.code) {
      const item = indicators.find(indicator => indicator.code === outcome.code);
      state.aspect = aspects.findIndex(aspect => aspect.code === item.aspectCode);
      reviewForm();
      const question = $('#indicator-' + outcome.code);
      const error = document.createElement('p');
      error.className = 'notice';
      error.setAttribute('role', 'alert');
      error.textContent = outcome.error;
      question.prepend(error);
      question.focus();
    } else $('#workflow-error').textContent = outcome.error;
    return;
  }
  const oldPage = state.page;
  state.workflows[key] = outcome.workflow;
  if (action === 'publish') {
    state.records.push({
      employee: state.selected, period: state.period, ...outcome.workflow.snapshot, createdAt: now
    });
  }
  state.page = action === 'return' ? 'assessment' : 'summary';
  if (save()) render();
  else {
    state.page = oldPage;
    if (previous) state.workflows[key] = previous;
    else delete state.workflows[key];
    if (action === 'publish') state.records.pop();
  }
}
function periodLabel(p){const [y,m]=p.split('-');return new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(y+'-'+m+'-01T12:00:00'))}
function summary() {
  const employee = selected();
  if (!employee) { reviewQueue(); return; }
  const finalized = record();
  const workflow = currentWorkflow();
  const status = employeeStatus(employee.id);
  if (!finalized && !['submitted', 'approved'].includes(status)) { reviewForm(); return; }

  const snapshot = finalized ?? workflow.snapshot;
  const breakdown = snapshot.breakdown ?? result(snapshot.scores).breakdown;
  const history = recentMonths(state.period).map(period => ({ period, record: record(employee.id, period) }));
  const previous = history.at(-2)?.record;
  const delta = finalized && previous ? finalized.total - previous.total : null;
  const title = finalized ? 'Ringkasan bulanan' : 'Pemeriksaan penilaian';
  shell(head(title, esc(employee.name) + ' · ' + esc(companyName(employee)) + ' · ' + periodLabel(state.period)) +
    '<div class="grid"><div class="glass dark span2 local-score"><div class="circle" style="--percent:' +
    snapshot.total + '%"><div class="inner">' + format(snapshot.total) + '</div></div>' +
    '<span class="pill">' + statusLabels[status] + ' · ' + classify(snapshot.total)[1] + '</span></div>' +
    (finalized ? '<div class="glass"><div class="muted">Bulan lalu</div><div class="stat">' + format(previous?.total) +
    '</div></div><div class="glass"><div class="muted">Perkembangan</div><div class="stat">' +
    (delta > 0 ? '+' : '') + format(delta) + '</div></div><div class="glass span4"><b>Riwayat bulanan</b><div class="track">' +
    history.map(entry => '<div class="column"><i style="height:' + (entry.record?.total ?? 3) + '%;background:' +
      (entry.record ? '#5ed21c' : '#d6ded4') + '"></i>' + entry.period.slice(5) + '</div>').join('') + '</div></div>' : '') +
    '<div class="glass span4"><b>Detail per aspek</b>' + breakdown.map(aspect =>
      '<details class="workflow-detail"><summary>' + esc(aspect.name) + ' · ' + format(aspect.percent) + '</summary>' +
      indicators.filter(item => item.aspectCode === aspect.code).map(item => summaryAnswer(item, snapshot)).join('') +
      '</details>').join('') + '</div>' +
    '<div class="glass span4"><b>Evaluasi & target bulan depan</b><p class="summary">' +
    esc(snapshot.evaluation || '—') + '</p></div>' + workflowHistory(workflow) + (finalized ? reviewCoaching(finalized) : '') +
    '<div class="glass span4">' + summaryActions(status) + '<p id="workflow-error" role="alert"></p></div></div>');
  if (finalized) {
    $('#print').onclick = () => window.print();
    $('#csv').onclick = () => exportCsv([finalized]);
    $('#employee-trend').onclick = () => {
      state.companyFilter = String(employee.company);
      state.reportEmployee = employee.id;
      state.page = 'reports';
      save();
      render();
    };
    bindCoaching(finalized);
  } else if (status === 'submitted') {
    $('#approve-review').onclick = () => applyAction('approve');
    $('#return-review').onsubmit = event => {
      event.preventDefault();
      applyAction('return', $('#revision-reason').value);
    };
  } else $('#publish-review').onclick = () => applyAction('publish');
  wireCommon();
}

function summaryAnswer(item, snapshot) {
  const score = snapshot.scores[item.code];
  const oldNotes = state.notes[currentKey()];
  const comment = score === 'NA' ? (snapshot.naReasons ?? oldNotes?.naReasons)?.[item.code]
    : [1, 2, 5].includes(score) ? (snapshot.proof ?? oldNotes?.proof)?.[item.code] : '';
  return '<div class="item"><div><div class="name">' + esc(item.title) + '</div>' +
    (comment ? '<div class="muted">' + esc(comment) + '</div>' : '') + '</div><b>' + esc(score ?? '—') + '</b></div>';
}

function workflowHistory(workflow) {
  if (!workflow?.events.length) return '';
  const timestamp = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  return '<div class="glass span4"><b>Riwayat pemeriksaan</b><ol class="workflow-events">' +
    workflow.events.map(event => '<li>' + statusLabels[event.status] + ' <span class="muted">' +
      timestamp.format(new Date(event.at)) + '</span>' +
      (event.message ? '<p class="summary">' + esc(event.message) + '</p>' : '') + '</li>').join('') + '</ol></div>';
}

function summaryActions(status) {
  const back = '<button class="btn light" data-goto="review">Daftar penilaian</button>';
  if (status === 'published') {
    return '<div class="actions"><button class="btn" id="print">Cetak / PDF</button><button class="btn light" id="csv">Ekspor CSV</button><button class="btn light" id="employee-trend">Laporan karyawan</button>' + back + '</div>';
  }
  if (status === 'approved') {
    return '<p>Finalisasi akan mengunci nilai dan memasukkannya ke dashboard.</p><div class="actions">' +
      '<button class="btn lime" id="publish-review">Finalisasi penilaian</button>' + back + '</div>';
  }
  return '<div class="actions"><button class="btn lime" id="approve-review">Setujui</button>' + back + '</div>' +
    '<form class="local-form workflow-panel" id="return-review"><label>Alasan revisi' +
    '<textarea class="field" id="revision-reason" required maxlength="2000"></textarea></label>' +
    '<button class="btn light" type="submit">Kembalikan untuk revisi</button></form>';
}
function exportCsv(records = state.records){const header=['ID','Nama','Perusahaan','Periode','Nilai','Grade','Evaluasi',...indicators.map(i=>i.code)];const rows=records.map(r=>{const e=employees.find(e=>e.id===r.employee);return[r.employee,e?.name||'',e?companyName(e):'',r.period,r.total.toFixed(2),classify(r.total)[0],r.evaluation,...indicators.map(i=>r.scores[i.code]??'')]});const cell=v=>{const value=String(v??'');const safe=/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value;return '"'+safe.replaceAll('"','""')+'"';};const csv='\uFEFF'+[header,...rows].map(r=>r.map(cell).join(',')).join('\r\n');downloadFile(csv,'text/csv;charset=utf-8','penilaian-karyawan.csv')}
function downloadFile(content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function reportPage() {
  const team = visibleEmployees();
  if (!team.some(employee => employee.id === state.reportEmployee)) state.reportEmployee = '';
  const person = team.find(employee => employee.id === state.reportEmployee);
  const range = [3, 6, 12].includes(state.reportRange) ? state.reportRange : 6;
  const report = buildReport(state.records, team, state.period, range, state.reportEmployee);
  const followUps = coachingRows(person ? [person] : team);
  const scope = [person?.name, state.companyFilter !== '' ? state.companies[Number(state.companyFilter)] : 'Semua perusahaan',
    periodLabel(report.months[0].period) + ' – ' + periodLabel(state.period)].filter(Boolean).join(' · ');
  shell(head('Laporan perkembangan', esc(scope)) + scopeFields() +
    '<section class="glass row local-filters report-filters"><label>Karyawan <select class="field" id="report-employee">' +
    '<option value="">Semua karyawan</option>' + team.map(employee => '<option value="' + esc(employee.id) +
      '"' + (employee === person ? ' selected' : '') + '>' + esc(employee.name) + ' · ' + esc(companyName(employee)) + '</option>').join('') +
    '</select></label><label>Rentang tren <select class="field" id="report-range">' +
    [3, 6, 12].map(length => '<option value="' + length + '"' + (length === range ? ' selected' : '') +
      '>' + length + ' bulan</option>').join('') + '</select></label></section>' +
    '<div class="grid report-grid"><div class="glass"><div class="muted">Rata-rata bulan akhir</div><div class="stat">' +
    format(report.current.average) + '</div></div><div class="glass"><div class="muted">Perubahan dari bulan sebelumnya</div><div class="stat">' +
    (report.change > 0 ? '+' : '') + format(report.change) + '</div></div>' +
    '<div class="glass"><div class="muted">Penilaian final bulan akhir</div><div class="stat">' + report.current.count + '</div></div>' +
    '<div class="glass"><div class="muted">Tindak lanjut perlu perhatian</div><div class="stat">' +
    followUps.filter(row => ['overdue', 'dueSoon'].includes(row.kind)).length + '</div></div>' +
    trendPanel(report, range) + reportRecords(report) + coachingPanel(followUps) + '</div>');
  bindScope();
  $('#report-employee').onchange = event => { state.reportEmployee = event.target.value; save(); reportPage(); };
  $('#report-range').onchange = event => { state.reportRange = Number(event.target.value); save(); reportPage(); };
  $('#print-report').onclick = () => window.print();
  $('#export-report').onclick = async event => {
    const button = event.currentTarget;
    const status = $('#report-export-status');
    button.disabled = true;
    status.textContent = 'Menyiapkan Excel…';
    try {
      const { exportReport } = await import('./lib/report-export.js');
      await exportReport(report, state.companies, followUps, state.period);
      status.textContent = 'Berkas Excel siap diunduh.';
    } catch {
      status.textContent = 'Ekspor Excel gagal. Coba lagi.';
    } finally { button.disabled = false; }
  };
  $('#coaching-filter').onchange = event => {
    const filter = event.target.value;
    const entries = [...document.querySelectorAll('[data-coaching-kind]')];
    for (const entry of entries) entry.hidden = filter !== '' && entry.dataset.coachingKind !== filter;
    $('#coaching-empty').hidden = entries.some(entry => !entry.hidden);
  };
  document.querySelectorAll('[data-open-period]').forEach(button => {
    button.onclick = () => {
      state.period = button.dataset.openPeriod;
      state.selected = button.dataset.openEmployee;
      state.page = 'summary';
      save();
      render();
    };
  });
  bindCoaching();
  wireCommon();
}

function trendPanel(report, range) {
  return '<section class="glass span4"><div class="row between"><h2 class="section">Tren ' + range +
    ' bulan</h2><div class="actions"><button class="btn light" id="print-report">Cetak / PDF</button>' +
    '<button class="btn lime" id="export-report">Ekspor Excel</button></div></div><p id="report-export-status" role="status"></p>' +
    '<div class="track report-trend" aria-hidden="true">' + report.months.map(month => '<div class="column"><span>' +
      (month.average == null ? '—' : Math.round(month.average)) + '</span><div class="report-bar"><i style="height:' +
      (month.average ?? 0) + '%"></i></div>' + month.period.slice(5) + '</div>').join('') +
    '</div><p class="muted">Rata-rata dihitung dari hasil final yang tersedia pada bulan masing-masing.</p>' +
    '<details class="workflow-detail" open><summary>Angka per bulan</summary><table><thead><tr><th scope="col">Periode</th>' +
    '<th scope="col">Final</th><th scope="col">Rata-rata</th></tr></thead><tbody>' + report.months.map(month =>
      '<tr><th scope="row">' + periodLabel(month.period) + '</th><td>' + month.count + '</td><td>' +
      format(month.average) + '</td></tr>').join('') + '</tbody></table></details></section>';
}

function reportRecords(report) {
  const rows = report.rows.map(({ employee, record: result }) => '<tr><th scope="row">' + esc(employee.name) +
    '<div class="muted">' + esc(companyName(employee)) + '</div></th><td>' + periodLabel(result.period) +
    '</td><td>' + format(result.total) + '</td><td class="print-hide"><button class="btn light" data-open-employee="' +
    esc(employee.id) + '" data-open-period="' + esc(result.period) + '" aria-label="Lihat hasil ' + esc(employee.name) + ' ' +
    periodLabel(result.period) + '">Lihat</button></td></tr>').join('');
  return '<section class="glass span4"><h2 class="section">Hasil penilaian final</h2>' +
    (rows ? '<div class="report-table"><table><thead><tr><th scope="col">Karyawan</th><th scope="col">Periode</th>' +
      '<th scope="col">Nilai</th><th scope="col" class="print-hide">Detail</th></tr></thead><tbody>' + rows +
      '</tbody></table></div>' : '<p class="empty">Belum ada hasil final dalam rentang ini.</p>') + '</section>';
}

function coachingRows(team) {
  const owner = new Map(team.map(employee => [employee.id, employee]));
  const now = new Date();
  return state.followUps.filter(item => owner.has(item.employee))
    .map(item => {
      const kind = classifyFollowUp(item, now);
      return { employee: owner.get(item.employee), item, kind, status: followUpLabels[kind] };
    })
    .sort((a, b) => Number(a.kind === 'completed') - Number(b.kind === 'completed') ||
      a.item.dueDate.localeCompare(b.item.dueDate));
}

function coachingPanel(followUps) {
  return '<section class="glass span4" id="coaching-section"><div class="row between"><div><h2 class="section">Coaching & tindak lanjut</h2>' +
    '<p class="muted">Tenggat dan hasil tindak lanjut dari semua periode.</p></div><label class="print-hide">Status <select class="field" id="coaching-filter">' +
    '<option value="">Semua status</option>' + Object.entries(followUpLabels).map(([kind, status]) =>
      '<option value="' + kind + '">' + status + '</option>').join('') + '</select></label></div>' +
    followUps.map(row => '<div class="workflow-detail" data-coaching-kind="' + row.kind + '"><div class="muted">' +
      esc(row.employee.name) + ' · ' + periodLabel(row.item.period) + '</div>' + coachingItem(row.item, row.kind) + '</div>').join('') +
    '<p id="coaching-empty" class="empty"' + (followUps.length ? ' hidden' : '') + '>Belum ada tindak lanjut dalam pilihan ini.</p></section>';
}

function coachingItem(item, providedKind) {
  const kind = providedKind ?? classifyFollowUp(item);
  return '<p class="summary coaching-text">' + esc(item.action) + '</p><div class="row"><span class="pill coaching-' +
    kind + '">' + followUpLabels[kind] + '</span><span class="muted">Tenggat ' + esc(item.dueDate) + '</span></div>' +
    (kind === 'completed' ? '<p class="summary coaching-text"><b>Hasil</b> ' + esc(item.outcome) + '</p><p class="muted">Selesai ' +
      new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(item.completedAt)) + '</p>' :
      '<details class="workflow-detail print-hide"><summary>Catat penyelesaian</summary><form class="local-form" data-finish-coaching="' +
      esc(item.id) + '"><label>Hasil tindak lanjut <textarea class="field" name="outcome" required maxlength="2000"></textarea></label>' +
      '<button class="btn light" type="submit">Tandai selesai</button><p role="status"></p></form></details>');
}

function reviewCoaching(finalized) {
  const items = state.followUps.filter(item => item.employee === finalized.employee && item.period === finalized.period);
  return '<section class="glass span4"><h2 class="section">Coaching & tindak lanjut</h2>' +
    items.map(item => '<div class="workflow-detail">' + coachingItem(item) + '</div>').join('') +
    '<form class="local-form workflow-panel print-hide" id="new-coaching"><label>Target perbaikan <textarea class="field" name="action" required maxlength="2000"></textarea></label>' +
    '<label>Tenggat <input class="field" name="dueDate" type="date" required></label>' +
    '<button class="btn lime" type="submit">Tambah tindak lanjut</button><p role="status"></p></form></section>';
}

function bindCoaching(finalized) {
  const create = $('#new-coaching');
  if (create && finalized) create.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(create);
    const action = data.get('action').trim();
    const dueDate = data.get('dueDate');
    if (!action || !isCalendarDate(dueDate)) {
      create.querySelector('[role=status]').textContent = 'Isi target dan tanggal tenggat yang valid.';
      return;
    }
    state.followUps.push({
      id: crypto.randomUUID(), employee: finalized.employee, period: finalized.period,
      action, dueDate, createdAt: new Date().toISOString()
    });
    if (save()) render();
    else state.followUps.pop();
  };
  document.querySelectorAll('[data-finish-coaching]').forEach(form => {
    form.onsubmit = event => {
      event.preventDefault();
      const outcome = new FormData(form).get('outcome').trim();
      if (!outcome) {
        form.querySelector('[role=status]').textContent = 'Isi hasil tindak lanjut.';
        return;
      }
      const index = state.followUps.findIndex(item => item.id === form.dataset.finishCoaching && !item.completedAt);
      if (index === -1) return;
      const previous = state.followUps[index];
      state.followUps[index] = { ...previous, outcome, completedAt: new Date().toISOString() };
      if (save()) render();
      else state.followUps[index] = previous;
    };
  });
}

function bindBackup() {
  const status = $('#backup-status');
  const upload = $('#backup-file');
  const restore = $('#restore-backup');
  let pending;
  let read = 0;
  $('#save-backup').onclick = () => {
    if (!save()) return;
    const date = new Date();
    downloadFile(createBackup(state, date), 'application/json', 'cadangan-penilaian-' + dateKey(date) + '.json');
    status.textContent = 'Unduhan cadangan dimulai. Simpan file tersebut di tempat yang kamu kelola.';
  };
  upload.onchange = async () => {
    const request = ++read;
    pending = undefined;
    restore.disabled = true;
    status.textContent = '';
    const file = upload.files[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      status.textContent = 'File cadangan melebihi 12 MB.';
      return;
    }
    try {
      const backup = readBackup(await file.text());
      if (request !== read) return;
      pending = backup.data;
      const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
        .format(new Date(backup.createdAt));
      status.textContent = 'Cadangan ' + date + ' berisi ' + pending.employees.length + ' karyawan, ' +
        pending.records.length + ' hasil final, dan ' + pending.followUps.length + ' tindak lanjut.';
      restore.disabled = false;
    } catch (error) {
      if (request === read) status.textContent = error.message;
    }
  };
  restore.onclick = () => {
    if (!pending || !confirm('Pulihkan cadangan dan ganti seluruh data penilaian di browser ini?')) return;
    const next = {
      ...state, ...pending, selected: '', companyFilter: '', reportEmployee: '',
      page: 'profile', aspect: 0, period: monthKey(new Date())
    };
    if (!save(next)) return;
    // Update the live list in place because other screens hold this reference.
    employees.length = 0;
    for (const employee of next.employees) employees.push(employee);
    Object.assign(state, next, { employees });
    render();
    $('#backup-status').textContent = 'Data berhasil dipulihkan.';
  };
}

function profile() {
  const companyFields = state.companies.map((name, index) =>
    '<label>Perusahaan ' + (index + 1) + '<input class="field" name="company" value="' + esc(name) + '" required maxlength="160"></label>').join('');
  shell(head('Pengaturan', 'Ruang kerja pribadi') +
    '<form class="glass local-form" id="companies-form"><h2 class="section">Nama perusahaan</h2>' +
    companyFields + '<button class="btn lime" type="submit">Simpan nama</button><p id="company-status" role="status"></p></form>' +
    '<div class="glass"><h2 class="section">Data penilaian</h2><p class="summary">Draf dan hasil tersimpan di profil browser ini. Data tidak ikut pindah ke perangkat lain dan terhapus jika penyimpanan situs dibersihkan.</p>' +
    '<div class="row between"><span>' + state.records.length + ' penilaian final</span><button class="btn light" id="download">Ekspor semua hasil CSV</button></div></div>' +
    '<section class="glass workflow-panel"><h2 class="section">Cadangan dan pemulihan</h2>' +
    '<p class="summary">Cadangan JSON berisi data karyawan dan penilaian. Simpan di perangkat atau folder pribadi.</p>' +
    '<button class="btn lime" id="save-backup">Unduh cadangan JSON</button>' +
    '<label class="local-field">Pilih cadangan <input class="field" type="file" id="backup-file" accept=".json,application/json"></label>' +
    '<p class="muted">Pemulihan mengganti seluruh data lokal. Unduh cadangan data saat ini jika ingin menyimpannya.</p>' +
    '<button class="btn light" id="restore-backup" disabled>Pulihkan data</button><p id="backup-status" role="status"></p></section>' +
    '<section class="glass workflow-panel" id="offline-panel"><h2 class="section">Pasang aplikasi</h2>' +
    '<p class="summary" role="status" data-offline-status></p>' +
    '<button class="btn lime" data-install-app hidden>Pasang aplikasi</button>' +
    '<p class="muted" data-install-help hidden>Gunakan menu browser untuk memasang aplikasi. Di iPhone, buka menu Bagikan lalu pilih Tambah ke Layar Utama.</p></section>');
  $('#download').onclick = () => exportCsv();
  bindBackup();
  bindOfflinePanel($('#offline-panel'));
  $('#companies-form').onsubmit = event => {
    event.preventDefault();
    const names = new FormData(event.currentTarget).getAll('company').map(value => value.trim());
    if (names.some(name => !name) || new Set(names.map(name => name.toLowerCase())).size !== names.length) {
      $('#company-status').textContent = 'Isi tiga nama perusahaan yang berbeda.';
      return;
    }
    const original = state.companies;
    state.companies = names;
    if (save()) $('#company-status').textContent = 'Nama perusahaan tersimpan.';
    else state.companies = original;
  };
}
function wireCommon() {
  document.querySelectorAll('[data-goto]').forEach(button => {
    button.onclick = () => { state.page = button.dataset.goto; save(); render(); };
  });
  document.querySelectorAll('[data-employee]').forEach(button => {
    button.onclick = () => {
      state.selected = button.dataset.employee;
      const status = employeeStatus(state.selected);
      state.page = ['submitted', 'approved', 'published'].includes(status) ? 'summary' : 'assessment';
      state.aspect = 0;
      save();
      render();
    };
  });
}

function render() {
  if (state.page === 'dashboard') dashboard();
  else if (state.page === 'employees') employeesPage();
  else if (state.page === 'review') reviewQueue();
  else if (state.page === 'assessment') reviewForm();
  else if (state.page === 'summary') summary();
  else if (state.page === 'reports') reportPage();
  else profile();
}

render();

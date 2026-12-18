import aspects from './data/aspects.json';import indicators from './data/rubric.json';import{calculate,classify}from './lib/scoring.js';
const $=s=>document.querySelector(s);
import { loadLocalState, recentMonths, storageKey } from './lib/local-data.js';
const state = loadLocalState(localStorage);
const employees = state.employees;
const visibleEmployees = () => employees.filter(employee =>
  state.companyFilter === '' || employee.company === Number(state.companyFilter));
const companyName = employee => state.companies[employee.company];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state));return true}catch{alert('Perubahan gagal disimpan di browser.');return false}};
const recordKey=(id,p)=>id+'|'+p;
const selected=()=>employees.find(e=>e.id===state.selected);
const record=(id=state.selected,p=state.period)=>state.records.find(r=>r.employee===id&&r.period===p);
const draft=()=>state.drafts[recordKey(state.selected,state.period)]||{};
const result=(scores)=>calculate(scores,aspects,indicators);
const format=n=>n==null?'—':n.toFixed(1);
function nav(){return [['dashboard','⌂','Home'],['review','☷','Review'],['employees','♙','Karyawan'],['profile','◎','Profil']].map(([page,ico,label])=>'<button class="navlink '+(page===state.page?'active':'')+'" data-page="'+page+'"><span class="icon">'+ico+'</span>'+label+'</button>').join('')}
function shell(body){$('#root').innerHTML='<div class="app"><aside class="sidebar"><div class="logo">Monthly<strong>Review.</strong></div>'+nav()+'<div class="muted" style="margin-top:auto;color:#b7c7b6">Data di perangkat ini</div></aside><main class="main"><div class="top"><div class="muted">MONTHLY EMPLOYEE REVIEW</div><span class="tag">MODE LOKAL</span></div><div class="notice">Data tersimpan di profil browser ini.</div>'+body+'</main><div class="bottom">'+nav()+'</div></div>';bindNav()}
function bindNav(){document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{state.page=b.dataset.page;save();render()})}
function head(title,desc){return '<div class="muted">'+desc+'</div><h1 class="title">'+title+'</h1>'}
function dashboard(){const team=visibleEmployees();const summaries=team.map(e=>({e,r:record(e.id)}));const completed=summaries.filter(x=>x.r).length;const average=summaries.filter(x=>x.r).reduce((s,x)=>s+x.r.total,0)/(completed||1);const teamIds=new Set(team.map(e=>e.id));const trend=recentMonths(state.period).map(p=>{const rs=state.records.filter(r=>r.period===p&&teamIds.has(r.employee));return {label:p.slice(5),value:rs.length?rs.reduce((s,r)=>s+r.total,0)/rs.length:0,has:!!rs.length}});shell(head('Dashboard','Penilaian kinerja bulanan')+scopeFields()+'<div class="grid"><div class="glass hero span2"><div><div class="muted">Penilaian '+periodLabel(state.period)+'</div><div class="big">'+completed+' / '+team.length+'</div><div class="muted">Karyawan telah dinilai</div><div class="bar"><div class="fill" style="width:'+(completed/(team.length||1)*100)+'%"></div></div></div><div style="font-size:42px">✦</div></div><div class="glass"><div class="muted">Rata-rata</div><div class="stat">'+(completed?format(average):'—')+'</div><div class="muted">Dari nilai final</div></div><div class="glass"><div class="muted">Belum dinilai</div><div class="stat">'+(team.length-completed)+'</div><div class="muted">Periode aktif</div></div><div class="glass dark span2"><div class="muted" style="color:#aeef92">PERFORMANCE INSIGHT</div><h2 style="font-size:18px;line-height:1.45">Nilai karyawan untuk periode ini.</h2><button class="btn lime" data-goto="employees">Pilih karyawan →</button></div><div class="glass span2"><div class="row between"><b>Tren rata-rata</b><span class="muted">6 bulan</span></div><div class="track">'+trend.map(t=>'<div class="column"><i style="height:'+(t.has?t.value:3)+'%;background:'+(t.has?'#5ed21c':'#d6ded4')+'"></i>'+t.label+'</div>').join('')+'</div></div><div class="glass span4"><div class="row between"><b>Daftar karyawan</b><button class="btn light" data-goto="employees">Lihat semua</button></div>'+summaries.slice(0,5).map(({e,r})=>'<div class="item"><div class="employee"><div class="avatar">'+esc(e.name[0])+'</div><div><div class="name">'+esc(e.name)+'</div><div class="muted">'+esc(e.role)+'</div></div></div><div class="row"><div class="score">'+(r?format(r.total):'Belum')+'</div><button class="btn light" data-employee="'+esc(e.id)+'">'+(r?'Lihat hasil':'Nilai')+'</button></div></div>').join('')+(team.length?'':'<p class="empty">Belum ada karyawan dalam pilihan ini.</p>')+'</div></div>');wireCommon();bindScope()}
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
        const existing = record(employee.id);
        return '<div class="item"><div class="employee"><div class="avatar">' + esc(employee.name[0]) +
          '</div><div><div class="name">' + esc(employee.name) + (employee.sample ? ' (contoh lama)' : '') +
          '</div><div class="muted">' + esc(employee.role) + ' · ' + esc(companyName(employee)) +
          '</div></div></div><button class="btn" data-employee="' + esc(employee.id) + '">' +
          (existing ? 'Lihat hasil' : 'Nilai') + '</button></div>';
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
function review(){const e=selected();if(!e){state.page='employees';employeesPage();return;}const existing=record(),scores=existing?.scores??draft();const cat=aspects[state.aspect]||aspects[0];const items=indicators.filter(i=>i.aspectCode===cat.code);const done=indicators.filter(i=>scores[i.code]!==undefined).length;const r=result(scores);shell(head('Penilaian bulanan','Form penilaian karyawan')+'<div class="glass"><div class="row between"><div><b>'+esc(e.name)+'</b><div class="muted">'+esc(e.role)+' • '+esc(companyName(e))+'</div></div><button class="btn light" id="next-employee">Ganti</button></div><div class="row" style="margin-top:13px"><label class="muted" for="period">Periode</label><input class="field" id="period" type="month" value="'+esc(state.period)+'" style="width:auto"></div>'+(existing?'<div class="notice" style="margin-top:15px">Nilai periode ini sudah difinalisasi.</div>':'')+'</div><div class="section row between"><b>'+esc(cat.name)+'</b><span class="pill">'+(state.aspect+1)+' / 8</span></div><div class="glass"><div class="row between"><span class="muted">'+done+'/40 indikator terisi</span><span class="muted">'+cat.weight+'% bobot</span></div><div class="bar"><div class="fill" style="width:'+(done/40*100)+'%"></div></div>'+items.map(i=>{const val=scores[i.code];return '<div class="question"><div class="muted">'+i.code+'</div><p>'+esc(i.title)+'</p><div class="row" style="gap:7px">'+[1,2,3,4,5].map(n=>'<button '+(existing?'disabled':'')+' data-score="'+i.code+'" data-value="'+n+'" class="scorebtn '+(val===n?'selected':'')+'" aria-label="'+esc(i.title)+': nilai '+n+'" aria-pressed="'+(val===n)+'">'+n+'</button>').join('')+'</div><small>'+(val==null?'1 sangat kurang · 3 memenuhi standar · 5 istimewa':esc(i.anchors[val]||'Tidak berlaku'))+'</small><div class="row"><label class="muted"><input type="checkbox" data-na="'+i.code+'" '+(val==='NA'?'checked':'')+' '+(existing?'disabled':'')+'> Tidak relevan (N/A)</label></div>'+(val==='NA'?'<input class="field" data-na-reason="'+i.code+'" placeholder="Alasan tidak relevan (wajib)" value="'+esc((state.notes[recordKey(state.selected,state.period)]||{}).naReasons?.[i.code]||'')+'" '+(existing?'disabled':'')+'>':'')+((val===1||val===2||val===5)?'<textarea class="field" data-proof="'+i.code+'" placeholder="Catatan/bukti untuk skor ekstrem (wajib)" '+(existing?'disabled':'')+'>'+esc((state.notes[recordKey(state.selected,state.period)]||{}).proof?.[i.code]||'')+'</textarea>':'')+'</div>'}).join('')+'<div class="row between"><button class="btn light" id="prev">← Sebelumnya</button><span class="pill">'+(r.total===null?'—':format(r.total))+'/100</span><button class="btn" id="next">Berikutnya →</button></div></div><div class="glass" style="margin-top:12px"><b>Evaluasi & target bulan depan</b><p class="muted">Catatan singkat agar perkembangan dapat ditindaklanjuti.</p><textarea class="field" id="evaluation" rows="3" placeholder="Kelebihan, kekurangan, dan target perbaikan..." '+(existing?'disabled':'')+'>'+esc((state.notes[recordKey(state.selected,state.period)]||{}).evaluation||'')+'</textarea><div class="row between" style="margin-top:14px"><div class="muted">Nilai sementara: <b>'+format(r.total)+'</b></div><button class="btn lime" id="finalize" '+(existing?'disabled':'')+'>Simpan penilaian</button></div></div>');$('#period').onchange=e=>changePeriod(e.target.value);$('#next-employee').onclick=()=>{state.page='employees';save();render()};$('#prev').onclick=()=>{state.aspect=Math.max(0,state.aspect-1);save();render()};$('#next').onclick=()=>{state.aspect=Math.min(7,state.aspect+1);save();render()};document.querySelectorAll('[data-score]').forEach(b=>b.onclick=()=>{const key=recordKey(state.selected,state.period);state.drafts[key]??={};state.drafts[key][b.dataset.score]=Number(b.dataset.value);save();render()});document.querySelectorAll('[data-na]').forEach(b=>b.onchange=()=>{const key=recordKey(state.selected,state.period);state.drafts[key]??={};if(b.checked)state.drafts[key][b.dataset.na]='NA';else delete state.drafts[key][b.dataset.na];save();render()});document.querySelectorAll('[data-na-reason]').forEach(b=>b.oninput=()=>setNote('naReasons',b.dataset.naReason,b.value));document.querySelectorAll('[data-proof]').forEach(b=>b.oninput=()=>setNote('proof',b.dataset.proof,b.value));$('#evaluation').oninput=e=>setNote('evaluation',null,e.target.value);$('#finalize').onclick=finalize}
function setNote(field,key,val){const id=recordKey(state.selected,state.period);state.notes[id]??={};if(key){state.notes[id][field]??={};state.notes[id][field][key]=val}else state.notes[id][field]=val;save()}
function finalize(){if(record())return;const scores=draft(),r=result(scores),note=state.notes[recordKey(state.selected,state.period)]||{};if(!r.complete){alert('Semua 40 indikator wajib diisi atau diberi N/A.');return}for(const i of indicators){const v=scores[i.code];if(v==='NA'&&!note.naReasons?.[i.code]?.trim()){alert('Alasan N/A wajib diisi: '+i.code);return}if([1,2,5].includes(v)&&!note.proof?.[i.code]?.trim()){alert('Catatan bukti wajib untuk skor 1, 2, atau 5: '+i.code);return}}if(!confirm('Simpan nilai final untuk '+selected().name+'?'))return;state.records.push({employee:state.selected,period:state.period,scores:{...scores},total:r.total,evaluation:note.evaluation||'',createdAt:new Date().toISOString(),version:'v1'});state.page='summary';if(save())render();else{state.page='review';state.records.pop()}}
function periodLabel(p){const [y,m]=p.split('-');return new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(y+'-'+m+'-01T12:00:00'))}
function summary(){const e=selected();if(!e){state.page='employees';employeesPage();return;}const r=record();const history=recentMonths(state.period).map(p=>({p,r:record(e.id,p)}));const previous=history.at(-2)?.r;const score=r?.total??null;const {breakdown}=result(r?.scores||draft());shell(head('Ringkasan bulanan',esc(e.name)+' • '+periodLabel(state.period))+'<div class="grid"><div class="glass dark span2" style="text-align:center"><div class="muted" style="color:#c7eab6">Nilai bulanan</div><div class="circle" style="--percent:'+(score??0)+'%"><div class="inner">'+format(score)+'</div></div><span class="pill">'+(score===null?'Belum final':classify(score)[1])+'</span></div><div class="glass"><div class="muted">Bulan lalu</div><div class="stat">'+format(previous?.total)+'</div><div class="muted">Nilai tersimpan</div></div><div class="glass"><div class="muted">Perkembangan</div><div class="stat">'+(score==null||!previous?'—':(score-previous.total>=0?'+':'')+format(score-previous.total))+'</div><div class="muted">Dibanding bulan sebelumnya</div></div><div class="glass span4"><div class="row between"><b>Riwayat bulanan</b><span class="muted">Skala 0–100</span></div><div class="track">'+history.map(x=>'<div class="column"><i style="height:'+(x.r?x.r.total:3)+'%;background:'+(x.r?'#5ed21c':'#d6ded4')+'"></i>'+x.p.slice(5)+'</div>').join('')+'</div></div><div class="glass span4"><b>Nilai per aspek</b>'+breakdown.map(a=>'<div class="item"><div><div class="name">'+esc(a.name)+'</div><div class="muted">Bobot '+a.weight+'%</div></div><div class="score">'+format(a.percent)+'</div></div>').join('')+'</div><div class="glass span4"><b>Catatan evaluasi</b><p class="summary">'+esc(r?.evaluation||'Belum ada catatan tersimpan.')+'</p><div class="actions"><button class="btn" id="print">Cetak / PDF</button><button class="btn light" id="csv">Ekspor CSV</button><button class="btn light" data-goto="review">Kembali ke Review</button></div></div></div>');$('#print').onclick=()=>window.print();$('#csv').onclick=exportCsv;wireCommon()}
function exportCsv(){const header=['ID','Nama','Perusahaan','Periode','Nilai','Grade','Evaluasi',...indicators.map(i=>i.code)];const rows=state.records.map(r=>{const e=employees.find(e=>e.id===r.employee);return[r.employee,e?.name||'',e?companyName(e):'',r.period,r.total.toFixed(2),classify(r.total)[0],r.evaluation,...indicators.map(i=>r.scores[i.code]??'')]});const cell=v=>{const value=String(v??'');const safe=/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value;return '"'+safe.replaceAll('"','""')+'"';};const csv='\uFEFF'+[header,...rows].map(r=>r.map(cell).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='penilaian-karyawan.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function profile() {
  const companyFields = state.companies.map((name, index) =>
    '<label>Perusahaan ' + (index + 1) + '<input class="field" name="company" value="' + esc(name) + '" required maxlength="160"></label>').join('');
  shell(head('Pengaturan', 'Ruang kerja pribadi') +
    '<form class="glass local-form" id="companies-form"><h2 class="section">Nama perusahaan</h2>' +
    companyFields + '<button class="btn lime" type="submit">Simpan nama</button><p id="company-status" role="status"></p></form>' +
    '<div class="glass"><h2 class="section">Data penilaian</h2><p class="summary">Draf dan hasil tersimpan di profil browser ini. Data tidak ikut pindah ke perangkat lain dan terhapus jika penyimpanan situs dibersihkan.</p>' +
    '<div class="row between"><span>' + state.records.length + ' penilaian final</span><button class="btn light" id="download">Ekspor semua hasil CSV</button></div></div>');
  $('#download').onclick = exportCsv;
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
function wireCommon(){document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>{state.page=b.dataset.goto;save();render()});document.querySelectorAll('[data-employee]').forEach(b=>b.onclick=()=>{state.selected=b.dataset.employee;state.page=record(state.selected)?'summary':'review';state.aspect=0;save();render()})}
function render(){if(state.page==='dashboard')dashboard();else if(state.page==='employees')employeesPage();else if(state.page==='review')review();else if(state.page==='summary')summary();else profile()}
render();

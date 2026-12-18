import { createClient } from '@supabase/supabase-js'
import { calculate } from './scoring.js'

function element(tag, text, attrs = {}) {
  const node = document.createElement(tag)
  Object.assign(node, attrs)
  if (text != null) node.textContent = text
  return node
}

function button(text, action) {
  return element('button', text, { type: 'button', className: 'btn', onclick: action })
}

function field(title, control) {
  const label = element('label', title)
  label.className = 'workspace-field'
  control.classList.add('field')
  label.append(control)
  return label
}

function selectFrom(items, label) {
  const select = element('select')
  for (const item of items) select.add(new Option(label(item), item.id))
  return select
}

function check(response) {
  if (response.error) throw response.error
  return response.data
}

function monthLabel(value) {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(value + 'T00:00:00Z'))
}

const roles = {
  admin: 'Admin', hr: 'HRD', manager: 'Manajer',
  supervisor: 'Supervisor', employee: 'Karyawan', director: 'Direksi'
}
const formatNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

export async function mountWorkspace(root, url, key) {
  const client = createClient(url, key)
  let activeUser
  let screen = 0

  function show(title) {
    const page = element('main', null, { className: 'workspace' })
    const header = element('header', null, { className: 'row between' })
    header.append(element('h1', title, { className: 'title' }))
    if (activeUser) header.append(button('Keluar', async () => {
      const { error } = await client.auth.signOut()
      if (error) page.append(element('p', 'Gagal keluar. Coba lagi.', { role: 'alert' }))
    }))
    page.append(header)
    root.replaceChildren(page)
    return page
  }

  function login(message = '') {
    const page = show('Penilaian karyawan')
    const form = element('form', null, { className: 'glass workspace-form' })
    const email = element('input', null, { type: 'email', required: true, autocomplete: 'username' })
    const password = element('input', null, { type: 'password', required: true, autocomplete: 'current-password' })
    const submit = element('button', 'Masuk', { type: 'submit', className: 'btn lime' })
    const status = element('p', message, { role: 'status' })
    form.append(field('Email', email), field('Kata sandi', password), submit, status)
    form.onsubmit = async event => {
      event.preventDefault()
      submit.disabled = true
      status.textContent = 'Memeriksa akun…'
      try {
        const { error } = await client.auth.signInWithPassword({ email: email.value.trim(), password: password.value })
        if (error) status.textContent = 'Gagal masuk. Periksa akun dan kata sandi.'
      } catch {
        status.textContent = 'Koneksi ke Supabase gagal. Coba lagi.'
      } finally {
        password.value = ''
        submit.disabled = false
      }
    }
    page.append(form)
  }

  async function overview() {
    const request = ++screen
    const page = show('Penilaian bulanan')
    const status = element('p', 'Memuat perusahaan…', { role: 'status' })
    page.append(status)
    try {
      const companies = check(await client.from('mer_memberships')
        .select('role, company:mer_companies!inner(id,name)').eq('user_id', activeUser))
      if (request !== screen) return
      if (!companies.length) {
        status.textContent = 'Akun ini belum terdaftar di perusahaan. Hubungi HRD.'
        return
      }
      const scope = selectFrom(companies.map(m => ({ id: m.company.id, label: m.company.name + ' · ' + roles[m.role] })), item => item.label)
      const content = element('section')
      page.append(field('Perusahaan', scope), content)
      status.textContent = ''
      let search = 0
      async function companyView() {
        const iteration = ++search
        const company = scope.value
        const membership = companies.find(m => m.company.id === company)
        content.replaceChildren(element('p', 'Memuat data…', { role: 'status' }))
        try {
          const [employees, periods] = (await Promise.all([
            client.from('mer_employees').select('id,full_name,job_title,active, department:mer_departments(name)')
              .eq('company_id', company).order('full_name').order('id'),
            client.from('mer_periods').select('id,month_start,is_open').eq('company_id', company).order('month_start', { ascending: false })
          ])).map(check)
          if (request !== screen || iteration !== search) return
          if (!employees.length) {
            content.replaceChildren(element('p', 'Tidak ada karyawan dalam cakupan akses akun ini.'))
            return
          }
          const isReviewer = ['manager', 'supervisor'].includes(membership.role)
          const isHr = ['hr', 'admin'].includes(membership.role)
          const visiblePeriods = isReviewer ? periods.filter(period => period.is_open) : periods
          const list = element('div', null, { className: 'glass' })
          const chooser = selectFrom(visiblePeriods, period => monthLabel(period.month_start))
          if ((isReviewer || isHr) && visiblePeriods.length) content.replaceChildren(field('Periode', chooser), list)
          else content.replaceChildren(list)
          if (isReviewer && !visiblePeriods.length) list.append(element('p', 'Belum ada periode yang dibuka untuk pengisian.'))
          list.append(element('h2', 'Karyawan', { className: 'section' }))
          for (const employee of employees) {
            const row = element('div', null, { className: 'item' })
            const identity = element('div')
            identity.append(element('strong', employee.full_name), element('div',
              [employee.job_title, employee.department?.name, employee.active ? '' : 'Nonaktif'].filter(Boolean).join(' · '),
              { className: 'muted' }))
            row.append(identity)
            if (visiblePeriods.length && ((isReviewer && employee.active) || isHr)) {
              row.append(button(isHr ? 'Lihat draf' : 'Isi penilaian', () => {
                openDraft(company, employee, visiblePeriods.find(period => period.id === chooser.value), isHr)
              }))
            }
            list.append(row)
          }
        } catch {
          if (request === screen && iteration === search) {
            content.replaceChildren(element('p', 'Data perusahaan gagal dimuat. Periksa koneksi dan akses.', { role: 'alert' }))
          }
        }
      }
      scope.onchange = companyView
      await companyView()
    } catch {
      if (request === screen) status.textContent = 'Perusahaan gagal dimuat. Pastikan migrasi dan akses akun sudah dikonfigurasi.'
    }
  }

  async function openDraft(company, employee, period, readOnly) {
    const request = ++screen
    const page = show('Draf penilaian')
    page.append(button('Kembali ke daftar', overview), element('h2', employee.full_name, { className: 'section' }),
      element('p', monthLabel(period.month_start), { className: 'muted' }))
    const status = element('p', 'Memuat rubrik…', { role: 'status' })
    page.append(status)
    const scope = query => query.eq('company_id', company).eq('employee_id', employee.id).eq('period_id', period.id)
    try {
      const prior = check(await scope(client.from('mer_drafts').select('answers,evaluation,revision,rubric_version')).maybeSingle())
      if (request !== screen) return
      if (readOnly && !prior) {
        status.textContent = 'Belum ada draf yang tersimpan.'
        return
      }
      const rubric = check(await client.from('mer_rubrics').select('aspects,indicators')
        .eq('version', prior?.rubric_version ?? 'v1').single())
      if (request !== screen) return
      const { aspects, indicators } = rubric
      let revision = prior?.revision
      const form = element('form', null, { className: 'workspace-form' })
      const scoreSummary = element('p', '', { role: 'status' })
      const evaluation = element('textarea', null, {
        value: prior?.evaluation ?? '', rows: 3, maxLength: 4000, readOnly
      })
      const controls = new Map()
      const choices = ['', '1', '2', '3', '4', '5', 'NA']
      for (const aspect of aspects) {
        const group = element('details', null, { className: 'glass', open: aspect === aspects[0] })
        group.append(element('summary', aspect.name + ' · ' + aspect.weight + '%'))
        for (const item of indicators.filter(item => item.aspectCode === aspect.code)) {
          const answer = prior?.answers[item.code]
          const score = element('select', null, { disabled: readOnly })
          for (const choice of choices) score.add(new Option(choice === '' ? 'Belum dinilai' : choice === 'NA' ? 'Tidak relevan' : choice, choice))
          score.value = String(answer?.score ?? '')
          const guidance = element('p', '', { className: 'muted' })
          const note = element('textarea', null, { value: answer?.note ?? '', maxLength: 1000, rows: 2, readOnly })
          const noteLabel = field('Catatan indikator', note)
          const question = element('div', null, { className: 'question' })
          question.append(field(item.code + ' · ' + item.title, score), guidance, noteLabel)
          group.append(question)
          function updateGuidance() {
            guidance.textContent = score.value === 'NA' ? 'Jelaskan alasan indikator tidak relevan.' : item.anchors[score.value] ?? ''
            noteLabel.hidden = !['1', '2', '5', 'NA'].includes(score.value) && !note.value
          }
          score.onchange = () => { updateGuidance(); updateScore() }
          controls.set(item.code, { score, note })
          updateGuidance()
        }
        form.append(group)
      }

      function answers() {
        return Object.fromEntries([...controls].filter(([, control]) => control.score.value).map(([code, control]) => [
          code, { score: control.score.value === 'NA' ? 'NA' : Number(control.score.value), note: control.note.value.trim() }
        ]))
      }

      function updateScore() {
        const entries = Object.entries(answers())
        const scores = Object.fromEntries(entries.map(([code, answer]) => [code, answer.score]))
        const { total } = calculate(scores, aspects, indicators)
        scoreSummary.textContent = entries.length + '/' + indicators.length + ' indikator terisi · Nilai sementara ' +
          (total == null ? '—' : formatNumber.format(total) + '/100')
      }

      const submit = element('button', 'Simpan draf', { type: 'submit', className: 'btn lime' })
      const saveStatus = element('p', '', { role: 'status' })
      form.append(field('Evaluasi dan target bulan depan', evaluation))
      if (!readOnly) form.append(submit, saveStatus)
      form.onsubmit = async event => {
        event.preventDefault()
        if (readOnly) return
        submit.disabled = true
        saveStatus.textContent = 'Menyimpan…'
        try {
          const payload = { answers: answers(), evaluation: evaluation.value.trim() }
          const saved = revision == null
            ? check(await client.from('mer_drafts').insert({ company_id: company, employee_id: employee.id, period_id: period.id, ...payload })
              .select('revision').single())
            : check(await scope(client.from('mer_drafts').update(payload)).eq('revision', revision).select('revision').maybeSingle())
          if (saved) {
            revision = saved.revision
            saveStatus.textContent = 'Draf tersimpan.'
          } else {
            saveStatus.textContent = 'Draf berubah atau periode ditutup. Muat ulang sebelum mencoba lagi.'
          }
        } catch (error) {
          saveStatus.textContent = error?.code === '23505'
            ? 'Draf periode ini sudah dibuat. Muat ulang atau hubungi HRD jika draf dibuat penilai lain.'
            : 'Draf gagal disimpan. Periksa koneksi, jadwal periode, dan penugasan.'
        } finally {
          submit.disabled = false
        }
      }
      status.remove()
      page.append(scoreSummary, form)
      updateScore()
    } catch {
      if (request === screen) status.textContent = 'Draf atau rubrik gagal dimuat.'
    }
  }

  client.auth.onAuthStateChange((event, session) => {
    const next = session?.user.id
    if (event !== 'INITIAL_SESSION' && activeUser === next) return
    activeUser = next
    screen += 1
    setTimeout(() => {
      if (activeUser !== next) return
      if (next) void overview()
      else login()
    }, 0)
  })
}

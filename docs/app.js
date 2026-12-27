'use strict'
const { lessons, theory, reviewScore, ready, unlocked, handIn, restore, getReview } = Lab
const $ = (sel) => document.querySelector(sel)
const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const paths = {
  help: 'M9 9a3 3 0 1 1 4 2.83Q12 12.3 12 14m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  data: 'M4 7v10q0 3 8 3t8-3V7M4 7a8 3 0 1 0 16 0A8 3 0 1 0 4 7M4 12q0 3 8 3t8-3',
  down: 'm6 9 6 6 6-6',
  clock: 'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  lock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2m1 0V7a5 5 0 1 1 10 0v3m-5 5v2',
  check: 'M8 12l3 3 5-6M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14',
  quiz: 'M9 5H6q-2 0-2 2v13q0 1 2 1h12q2 0 2-2V7q0-2-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6',
  code: 'm6 7-5 5 5 5m12-10 5 5-5 5M14 4l-4 16',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  play: 'M9 7v10l8-5zM22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  lab: 'M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
  close: 'M6 6l12 12M6 18 18 6',
  copy: 'M8 8h13v13H8zM15 5V3H3v12h2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  out: 'M6 18 18 6M7 6h11v11',
  menu: 'M4 6h16M4 12h16M4 18h16',
}
const icon = (name, cls = '') =>
  `<svg class="${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
$('.tools [data-act=help]').innerHTML = icon('help') + '<span>Как учиться</span>'
$('.tools [data-act=data]').innerHTML = icon('data') + '<span>Мои данные</span>'
$('.tools a').innerHTML =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.8-.24.8-.56v-2.21c-3.24.7-3.91-1.37-3.91-1.37-.53-1.34-1.3-1.69-1.3-1.69-1.05-.72.09-.71.09-.71 1.16.08 1.78 1.2 1.78 1.2 1.04 1.79 2.73 1.28 3.39.98.1-.75.41-1.27.74-1.56-2.58-.29-5.29-1.29-5.29-5.74 0-1.26.46-2.31 1.2-3.12-.12-.3-.52-1.48.12-3.08 0 0 .98-.31 3.19 1.2a11.2 11.2 0 0 1 5.81 0c2.22-1.51 3.19-1.2 3.19-1.2.64 1.6.24 2.78.12 3.08.75.81 1.2 1.86 1.2 3.12 0 4.46-2.72 5.44-5.3 5.73.42.36.79 1.07.79 2.16v3.21c0 .32.21.67.8.56A11.6 11.6 0 0 0 12 .7"/></svg>'
const key = 'agent-lab-ru-v1',
  dlg = $('dialog'),
  expanded = new Set()
let data = {},
  storageError = false,
  timer,
  tab = 'read'
try {
  const raw = localStorage.getItem(key)
  if (raw) data = restore(JSON.parse(raw))
} catch (error) {
  console.warn(error)
  storageError = true
}
dlg.addEventListener('close', () => {
  if (!dlg.open) $('#modal').replaceChildren()
})
let index = Math.min(unlocked(data), lessons.length - 1)
const current = () => lessons[index]
const progress = () => data[current().id] || {}
const writable = () => (data[current().id] ||= {})
function save() {
  if (storageError) return
  try {
    localStorage.setItem(key, JSON.stringify({ version: 1, data }))
  } catch (error) {
    console.warn(error)
    storageError = true
    notify('Сохранение недоступно. Выгрузи копию через «Мои данные».')
  }
}
function notify(msg) {
  clearTimeout(timer)
  $('#toast').textContent = msg
  $('#toast').hidden = false
  timer = setTimeout(() => ($('#toast').hidden = true), 3800)
}
function modal(title, html) {
  $('#modal').innerHTML =
    `<div class="row"><h2 id="modal-title">${title}</h2><button data-act="close" aria-label="Закрыть">${icon('close')}</button></div>${html}`
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
}
function download(name, body) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([body], { type: name.endsWith('.json') ? 'application/json' : 'text/markdown;charset=UTF-8' }),
  )
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
async function copyText(body) {
  try {
    await navigator.clipboard.writeText(body)
    notify('Скопировано')
  } catch (error) {
    console.info('Буфер обмена недоступен', error)
    modal(
      'Скопируй текст вручную',
      `<textarea readonly rows="10" aria-label="Текст для копирования">${esc(body)}</textarea>`,
    )
    $('#modal textarea').select()
  }
}
function sidebar() {
  const n = unlocked(data),
    pct = Math.round((100 * n) / lessons.length)
  $('.mobile-bar').innerHTML =
    `<span>${icon('menu')}  Программа курса</span><span>${n} из ${lessons.length} ${icon('down')}</span>`
  expanded.add(current().w)
  $('#rail').innerHTML = `<div class="rail-inner"><div class="progress"><h2>Программа курса</h2>
 <div class="row"><span>${n} из ${lessons.length} уроков</span><b>${pct}%</b></div><div class="bar"><i style="width:${pct}%"></i></div></div>
 ${course
   .map(
     (week, w) => `<details ${expanded.has(w) ? 'open' : ''}>
 <summary><span><span class="week-label">Неделя ${w + 1} ${lessons.findIndex((l) => l.w === w) > n ? icon('lock') : ''}</span><strong>${week.name}</strong></span>${icon('down')}</summary>
 ${week.lessons
   .map((l, i) => {
     const j = lessons.findIndex((x) => x.w === w && x.i === i)
     return `<button class="lesson ${j === index ? 'current' : ''} ${j < n ? 'done' : ''}" data-act="lesson" data-id="${j}" ${j === index ? 'aria-current="step"' : ''}>
 ${icon(j < n ? 'check' : j === n ? 'play' : 'lock')}<span>${l.short}</span></button>`
   })
   .join('')}</details>`,
   )
   .join('')}
 <div class="rail-note muted hint">${icon('check')}<span>Для зачёта нужно 80% за тест и 80% за практику.</span></div></div>`
  document.querySelectorAll('aside details').forEach(
    (el, w) =>
      (el.ontoggle = () => {
        if (el.isConnected) el.open ? expanded.add(w) : expanded.delete(w)
      }),
  )
}
function render(top = true) {
  const l = current(),
    s = progress(),
    a = theory(l, s),
    b = reviewScore(l, s)
  if (tab === 'work' && a < 80) tab = 'quiz'
  sidebar()
  document.title = l.title + ' · Agent Lab'
  $('#page').innerHTML =
    `${storageError ? '<p class="error">Сохранение в браузере недоступно. Сделай резервную копию перед выходом.</p>' : ''}
 <div class="hero"><div class="meta">Урок ${l.id} <i></i> <span class="tag">${icon('clock')}${l.minutes} мин</span></div>
 <h1>${l.title}</h1><p>${l.goal}</p><img src="illustration.svg" alt=""></div>
 <nav class="tabs" aria-label="Разделы урока">${[
   ['read', 'book', 'Материал', ''],
   ['quiz', 'quiz', 'Тест', a === null ? '5' : a + '%'],
   ['work', 'code', 'Практика', b === null ? '' : b + '%'],
 ]
   .map(
     ([id, p, label, value]) =>
       `<button data-act="tab" data-id="${id}" class="${id === tab ? 'active' : ''}" ${id === tab ? 'aria-current="page"' : ''}>${icon(p)}${label} ${value ? `<span class="count">${value}</span>` : ''}${id === 'work' && a < 80 ? icon('lock', 'tiny') : ''}</button>`,
   )
   .join('')}</nav>
 <article>${tab === 'read' ? reading(l) : tab === 'quiz' ? quiz(l, s) : work(l, s)}</article>`
  if ($('.demo')) simulation()
  document.querySelectorAll('.clip video').forEach((video) => {
    video.onerror = () => {
      video.nextElementSibling.hidden = false
    }
    video.onplay = () => {
      document.querySelectorAll('.clip video').forEach((other) => {
        if (other !== video) other.pause()
      })
    }
  })
  if ($('#test')) $('#test').onsubmit = submitTest
  if (top) {
    window.scrollTo(0, 0)
    $('#page').focus({ preventScroll: true })
  }
}
function videos(l) {
  return globalThis.lessonVideos[l.id]
    .map(({ title, scenes }, i) => {
      const path = `videos/${l.id}-${i + 1}`
      const transcript = scenes
        .map(([name, ...steps]) => `<h4>${esc(name)}</h4><p>${steps.map((step) => esc(step[2])).join(' ')}</p>`)
        .join('')
      return `<div class="clip">
        <h3>${esc(title)}</h3>
        <video controls playsinline preload="none" src="${path}.mp4" poster="${path}.jpg" aria-label="${esc(title)}"></video>
        <p class="error" hidden>Не удалось открыть видео. Ниже доступна расшифровка.</p>
        <details><summary>Читать расшифровку ${icon('down')}</summary>${transcript}</details>
      </div>`
    })
    .join('')
}
function block(t) {
  if (t === '@keys') return keyExample()
  if (t.startsWith('$')) return `<pre tabindex="0"><code>${esc(t.slice(1))}</code></pre>`
  if (t.startsWith('>')) return `<div class="note">${esc(t.slice(1))}</div>`
  return `<p>${esc(t)}</p>`
}
function keyExample() {
  return `<div class="key-example" data-requests="1" data-operations="1">
    <h3>Попробуй на примере с ключами</h3>
    <p>Заявка «Течёт труба» уже сохранена. Предскажи, какие номера изменятся. Повтори последнюю отправку или создай ещё одну заявку с тем же текстом.</p>
    <output aria-live="polite">Запрос R1 · Ключ K7 · Заявка № 41<br>Первая отправка. Всего заявок — 1.</output>
    <div class="flex">
      <button class="btn alt" data-act="key-repeat">Повторить</button>
      <button class="btn" data-act="key-new">Создать ещё</button>
      <button class="link" data-act="key-reset">Сначала</button>
    </div>
    <p class="muted">Это отдельный учебный пример. В отчёт о двух прогонах симулятора его включать не нужно.</p>
  </div>`
}
function updateKeyExample(el, action) {
  const reset = action === 'key-reset'
  const requests = reset ? 1 : Number(el.dataset.requests) + 1
  const operations = reset ? 1 : Number(el.dataset.operations) + (action === 'key-new' ? 1 : 0)
  el.dataset.requests = requests
  el.dataset.operations = operations
  const change = reset ? 'Первая отправка.' : action === 'key-new' ? 'Новая запись.' : 'Повтор последней заявки.'
  el.querySelector('output').textContent =
    `Запрос R${requests} · Ключ K${operations + 6} · Заявка № ${operations + 40}\n${change} Всего заявок — ${operations}.`
}
function reading(l, reference = false) {
  const sections = l.sections
    .map(([heading, ...blocks], i) =>
      heading === '@demo'
        ? `<div data-part="${i}" tabindex="-1" class="demo"></div>`
        : `<section data-part="${i}" tabindex="-1"><h2>${esc(heading)}</h2>${blocks.map(block).join('')}</section>`,
    )
    .join('')
  const topics = l.sections
    .map(([heading], i) =>
      `<li><button class="link" data-act="part" data-id="${i}">${heading === '@demo' ? 'Симулятор отправки' : esc(heading)}</button></li>`,
    )
    .join('')
  const contents = `<div class="contents">
    <details><summary>Содержание урока ${icon('down')}</summary><ol>${topics}</ol></details>
    ${reference ? '' : `<button class="link" data-act="part" data-id="videos">${icon('play')} Видео · ${globalThis.lessonVideos[l.id].length}</button>`}
  </div>`
  const material = contents + sections +
    `<a href="${l.ref[1]}" class="link" rel="noopener noreferrer" target="_blank">${esc(l.ref[0])} ${icon('out')}</a>`
  if (reference) return material
  return material + `<details class="preview"><summary>Что предстоит сделать на практике ${icon('down')}</summary>
    <div class="brief">${esc(l.mission)}</div></details>
    <section class="recap" data-part="videos" tabindex="-1"><h2>Видео к уроку</h2>${videos(l)}</section>
    <div class="actions"><span class="muted">5 вопросов · Зачёт от 4 верных ответов</span><button data-act="tab" data-id="quiz" class="btn">Перейти к тесту ${icon('arrow')}</button></div>`
}
function exerciseData(l) {
  if (l.sections.some(([heading]) => heading === '@demo')) return '<div class="demo"></div>'
  const examples = l.sections
    .filter(([, ...blocks]) => blocks.some((t) => t.startsWith('$')))
    .map(([heading, ...blocks]) => `<h3>${esc(heading)}</h3>${blocks.map(block).join('')}`)
    .join('')
  return examples ? `<details class="examples"><summary>Данные и примеры из урока ${icon('down')}</summary>${examples}</details>` : ''
}
let lost = false,
  phase = 0
function simulation() {
  const events = phase
    ? [
        'Клиент отправил заявку',
        'Сервер создал запись № 101',
        lost ? 'Ответ потерян. Клиент ждёт' : 'Клиент получил подтверждение № 101',
      ]
    : []
  if (phase && lost) events.push('На экране — «Время ожидания истекло»')
  if (phase === 2)
    events.push(
      'Клиент повторил отправку',
      'Сервер создал запись № 102',
      'Клиент получил подтверждение № 102',
    )
  const times = [0, 40, 60, 2000, 2300, 2340, 2360]
  const html = `<div class="demo-title">${icon('lab')} Эксперимент с отправкой заявки</div>
 <div class="demo-box"><div class="switcher"><button data-act="normal" aria-pressed="${!lost}">Обычная отправка</button><button data-act="loss" aria-pressed="${lost}">Потеря ответа</button></div>
 <p>${lost ? 'Связь прервётся после сохранения заявки. Когда время ожидания истечёт, отправь её повторно.' : 'Отправь заявку и сравни журнал с тем, что увидит пользователь. Затем выбери «Потеря ответа».'}</p>
 ${phase ? `<div class="log" role="log">${events.map((e, i) => `<div><time>${times[i]} мс</time><span>${e}</span></div>`).join('')}</div>` : ''}
 <div class="row flex"><button class="btn" data-act="${!phase ? 'send' : phase === 1 && lost ? 'repeat' : 'reset'}">${!phase ? 'Отправить заявку' : phase === 1 && lost ? 'Повторить отправку' : 'Сбросить'}</button>
 <span class="muted" aria-live="polite">Записей на сервере · <b>${phase}</b></span></div></div>`
  document.querySelectorAll('.demo').forEach((el) => {
    el.innerHTML = html
  })
}

function shuffled() {
  const ids = [0, 1, 2]
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids
}
function quiz(l, s) {
  const score = theory(l, s)
  if (score === null)
    return `<h2>Проверь себя</h2><p>Выбери один ответ в каждом вопросе. Для перехода к практике нужно ответить верно хотя бы на четыре. Повторить тест можно после разбора ошибок.</p>
 <form id="test">${l.quiz
   .map(
     (q, i) =>
       `<fieldset><legend>${i + 1}. ${esc(q[0])}</legend>${shuffled()
         .map(
           (x) =>
             `<label class="answer"><input type="radio" required name="q${i}" value="${x}"><span>${esc(q[x + 1])}</span></label>`,
         )
         .join('')}</fieldset>`,
   )
   .join('')}
 <button class="btn" type="submit">Проверить ответы ${icon('check')}</button></form>`
  const action =
    score >= 80
      ? '<button class="btn" data-act="tab" data-id="work">Перейти к практике</button>'
      : '<button class="btn" data-act="retry">Повторить тест</button>'
  return `<div class="result ${score >= 80 ? 'good' : 'bad'}"><h2>${score}% · ${score >= 80 ? 'Тест сдан' : 'Закрепи материал'}</h2>
 <p>Верных ответов — ${s.answers.filter((x) => x === 0).length} из 5. ${score >= 80 ? 'Практика открыта.' : 'До практики нужно набрать хотя бы 80%.'}</p></div>
 ${l.quiz.map((q, i) => `<section><h3>${i + 1}. ${esc(q[0])}</h3><p class="${s.answers[i] === 0 ? 'good' : 'bad'}">${s.answers[i] === 0 ? 'Верно' : 'Ошибка'} · ${esc(q[1 + s.answers[i]])}</p><p>${esc(q[4])}</p></section>`).join('')}
 <div class="actions"><button data-act="tab" data-id="read" class="link">Вернуться к материалу</button>${action}</div>`
}
function submitTest(event) {
  event.preventDefault()
  const form = new FormData(event.target)
  writable().answers = current().quiz.map((q, i) => Number(form.get('q' + i)))
  save()
  render()
  $('.tabs').scrollIntoView()
}
function work(l, s) {
  const score = reviewScore(l, s),
    frozen = Boolean(s.attempt)
  const review =
    score !== null
      ? `<div class="result ${score >= 80 ? 'good' : 'bad'}">
 <h2>${score}% · ${score >= 80 ? 'Работа зачтена' : 'Нужна доработка'}</h2>
 <p class="feedback">${esc(s.review.feedback)}</p></div>
 ${
   score < 80
     ? '<button class="btn" data-act="edit">Доработать ответ</button>'
     : index === lessons.length - 1
       ? '<h2>Курс пройден!</h2><p>Все 16 работ зачтены. Сохрани свой прогресс и выбери примеры для собеседования.</p><button class="btn" data-act="data">Сохранить прогресс</button>'
       : `<button class="btn" data-act="lesson" data-id="${index + 1}">Следующий урок ${icon('arrow')}</button>`
 }`
      : ''
  return `${review}<h2 style="margin-top:24px">Практическая работа</h2>
 <div class="brief">${esc(l.mission)}</div>${exerciseData(l)}<button class="link" data-act="case">Открыть материал урока ${icon('book')}</button>
 ${s.previous ? `<div class="note">Предыдущий разбор\n${esc(s.previous)}</div>` : ''}
 ${!frozen ? '<p class="muted" style="margin-top:16px">Заполни пять полей. Каждый критерий даёт до 2 баллов. Для зачёта нужно 8 из 10. Используй учебные данные без секретов. Черновик сохраняется в этом браузере.</p>' : ''}
 ${l.rubric
   .map(
     (
       r,
       i,
     ) => `<label class="field-label">${i + 1}. ${esc(r)} ${s.review ? `<b class="tag">${s.review.scores[i]} из 2</b>` : ''}
 <span class="guide">${esc(l.hints[i])}</span>
 <textarea data-field="${i}" ${frozen ? 'readonly' : ''} maxlength="16000" placeholder="Твой ответ…">${esc(s.work?.[i] || '')}</textarea></label>`,
   )
   .join('')}
 ${
   !frozen
     ? `<button class="btn" data-act="submit">Подготовить к проверке ${icon('arrow')}</button>`
     : `<section id="submission"><h2>Проверка наставником</h2><p class="muted">Код сдачи · ${esc(s.attempt)}</p>
 <p>Скопируй работу или скачай файл .md. Отправь его наставнику или в чат с Codex. Инструкция для проверки уже внутри. Сайт сам ничего не отправляет.</p>
 <div class="flex"><button class="btn" data-act="copy">${icon('copy')}Скопировать работу</button><button class="btn alt" data-act="download">${icon('download')}Скачать .md</button>
 ${!s.review ? '<button class="link" data-act="edit">Изменить ответ</button>' : ''}</div></section>
 ${
   !s.review
     ? `<h3>Получил оценку?</h3><p>Вставь JSON из конца отзыва или загрузи файл оценки для этой сдачи.</p>
 <button data-act="grade-file" class="link">Загрузить .json</button><input type="file" id="grade-file" accept=".json,application/json" hidden>
 <textarea id="grade" aria-label="Отзыв наставника" placeholder="Вставь сюда JSON с оценкой"></textarea>
 <button class="btn" data-act="apply">Принять оценку</button>`
     : ''
 }`
 }
 <p role="alert" class="error" id="work-error"></p>`
}
function help() {
  modal(
    'Как учиться',
    `<p>За четыре недели ты проведёшь изменение от постановки до защиты на собеседовании. Запланируй около четырёх часов в неделю плюс время на разбор.</p>
 <ol><li>Начни с материала. Содержание поможет вернуться к нужному разделу. В конце есть видео с субтитрами и текстом. В первом уроке сравни оба сценария эксперимента.</li>
 <li>Ответь на пять вопросов самостоятельно. При результате ниже 80% перечитай разбор и попробуй снова.</li>
 <li>Выполни практику. Нажми «Подготовить к проверке» и отправь работу наставнику или в чат с Codex.</li>
 <li>Вставь полученный JSON в «Практику». За каждый ответ можно получить 0, 1 или 2 балла. Нужны как минимум 8 из 10.</li></ol>
 <p>Обе оценки важны. При недоборе доработай слабые места. Код сдачи изменится, предыдущий отзыв останется рядом с черновиком.</p>
 <button class="btn" data-act="close">Вернуться к уроку</button>`,
  )
}
let pending
function manage() {
  modal(
    'Мои данные',
    `<p>Зачтено уроков — ${unlocked(data)} из ${lessons.length}. Черновики и оценки хранятся в этом браузере. При очистке данных сайта они могут исчезнуть.</p>
 <p>Резервная копия содержит твои ответы. Храни её отдельно от публичного репозитория. Для проверки отправляй только работу из вкладки «Практика».</p>
 <div class="flex"><button class="btn" data-act="backup">${icon('download')}Скачать копию</button>
 <button class="btn alt" data-act="import">Восстановить из файла</button></div>
 <input hidden type="file" id="import" accept=".json,application/json"><p id="load-msg" role="alert" class="error"></p>`,
  )
}
function navigate(j) {
  const n = unlocked(data)
  if (j > n) {
    modal(
      'Урок пока закрыт',
      `<p>${lessons[j].goal}</p><p>Сначала сдай урок ${lessons[n].id} «${lessons[n].short}». По отдельности нужны 80% за тест и за практику.</p><button class="btn" data-act="lesson" data-id="${n}">Перейти к текущему уроку</button>`,
    )
    return
  }
  if (dlg.open) dlg.close()
  $('.mobile-bar').setAttribute('aria-expanded', 'false')
  index = j
  tab = 'read'
  render()
}
document.addEventListener('input', (event) => {
  const el = event.target
  if (el.matches('[data-field]') && !progress().attempt) {
    const s = writable()
    s.work ||= Array(5).fill('')
    s.work[Number(el.dataset.field)] = el.value
    save()
  }
})
document.addEventListener('change', async (event) => {
  const f = event.target
  if (f.type !== 'file' || !f.files?.[0]) return
  const backup = f.id === 'import'
  try {
    if (f.files[0].size > (backup ? 12000000 : 100000)) throw Error('Размер файла превышает ожидаемый.')
    const raw = await f.files[0].text()
    if (backup) {
      pending = restore(JSON.parse(raw))
      modal(
        'Восстановить копию?',
        `<p>В копии зачтено уроков — ${unlocked(pending)}. Текущие ответы и оценки будут заменены.</p><div class="flex"><button class="btn" data-act="restore">Восстановить</button><button class="btn alt" data-act="close">Отмена</button></div>`,
      )
    } else $('#grade').value = raw
  } catch (error) {
    $(backup ? '#load-msg' : '#work-error').textContent =
      'Не удалось прочитать файл. ' + (error instanceof SyntaxError ? 'Нужен JSON.' : error.message)
  } finally {
    f.value = ''
  }
})
document.addEventListener('click', (event) => {
  const b = event.target.closest('[data-act]')
  if (!b) return
  const { act, id } = b.dataset,
    l = current(),
    s = progress()
  switch (act) {
    case 'key-repeat':
    case 'key-new':
    case 'key-reset':
      updateKeyExample(b.closest('.key-example'), act)
      break
    case 'menu':
      b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'))
      break
    case 'help':
      help()
      break
    case 'data':
      manage()
      break
    case 'part': {
      const part = (dlg.open ? dlg : $('#page')).querySelector(`[data-part="${id}"]`)
      part.focus({ preventScroll: true })
      part.scrollIntoView()
      break
    }
    case 'case':
      modal(l.title, reading(l, true))
      if ($('.demo')) simulation()
      break
    case 'close':
      dlg.close()
      break
    case 'lesson':
      navigate(Number(id))
      break
    case 'tab':
      if (id === 'work' && theory(l, s) < 80) {
        modal(
          'Сначала пройди тест',
          '<p>Для практики нужно 4 верных ответа из 5.</p><button class="btn" data-act="tab" data-id="quiz">Открыть тест</button>',
        )
        break
      }
      if (dlg.open) dlg.close()
      if (tab === id) {
        $('.tabs').scrollIntoView()
        break
      }
      tab = id
      render()
      break
    case 'normal':
    case 'loss':
    case 'reset':
    case 'repeat':
    case 'send':
      if (['loss', 'normal'].includes(act)) lost = act === 'loss'
      phase = act === 'send' ? 1 : act === 'repeat' ? 2 : 0
      simulation()
      break
    case 'retry':
      if (theory(l, s) < 80) {
        delete s.answers
        save()
        render()
      }
      break
    case 'submit':
      if (!ready(l, s)) {
        $('#work-error').textContent = 'Добавь ответ по каждому из пяти критериев.'
        break
      }
      s.attempt = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
      save()
      render(false)
      $('#submission').scrollIntoView()
      break
    case 'edit':
      if (reviewScore(l, s) >= 80) break
      if (s.review) s.previous = s.review.feedback
      delete s.review
      delete s.attempt
      save()
      render()
      break
    case 'copy':
      copyText(handIn(l, s))
      break
    case 'download':
      download('agent-lab-' + l.id + '-' + s.attempt + '.md', handIn(l, s))
      break
    case 'apply':
      try {
        s.review = getReview(l, s, $('#grade').value)
      } catch (error) {
        $('#work-error').textContent = error.message
        break
      }
      save()
      render()
      $('.tabs').scrollIntoView()
      break
    case 'grade-file':
    case 'import':
      $('#' + act).click()
      break
    case 'backup':
      download('agent-lab-backup.json', JSON.stringify({ version: 1, data }, null, 2))
      break
    case 'restore':
      if (pending) {
        data = pending
        pending = null
        storageError = false
        save()
        navigate(Math.min(unlocked(data), lessons.length - 1))
        notify('Копия загружена')
      }
      break
  }
})
render(false)

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
for (let w = 1; w <= 4; w++) require('../docs/content/week-' + w + '.js')
require('../docs/content/videos.js')
require('../docs/core.js')
const { lessons, theory, reviewScore, ready, unlocked, handIn, restore, getReview } = Lab
const first = lessons[0]
const sample = (id = '1.1') => ({
  answers: [0, 0, 0, 0, 1],
  work: Array.from({ length: 5 }, (_, i) => 'Ответ ' + (i + 1)),
  attempt: 'sample-12',
  review: { lesson: id, attempt: 'sample-12', scores: [2, 2, 1, 2, 1], feedback: 'Проверь повтор.' },
})
test('Программа из 16 уникальных уроков', () => {
  assert.equal(course.length, 4)
  assert.equal(new Set(lessons.map((l) => l.id)).size, 16)
  for (const l of lessons) {
    assert.equal(l.quiz.length, 5)
    assert.equal(l.rubric.length, 5)
    assert.ok(l.sections.length >= 2 && l.mission.length > 50)
    for (const q of l.quiz) {
      assert.equal(q.length, 5)
      assert.equal(new Set(q.slice(1, 4)).size, 3)
      assert.ok(q.every((v) => typeof v === 'string' && v.trim() !== ''))
    }
    assert.ok(l.ref[1].startsWith('https://'))
  }
})
test('Независимые пороги на всех сочетаниях оценок', () => {
  for (let right = 0; right <= 5; right++)
    for (let pts = 0; pts <= 10; pts++) {
      const s = sample()
      s.answers = s.answers.map((_, i) => (i < right ? 0 : 1))
      s.review.scores = s.review.scores.map((_, i) => Math.min(2, Math.max(0, pts - i * 2)))
      assert.equal(theory(first, s), right * 20)
      assert.equal(unlocked({ 1.1: s }), right >= 4 && pts >= 8 ? 1 : 0)
    }
})
test('Нет оценки за незаполненную работу или за объём текста', () => {
  const s = sample()
  delete s.review
  s.work[1] = ' '.repeat(12)
  assert.equal(ready(first, s), false)
  assert.throws(() => handIn(first, s))
  s.work[1] = 'текст'.repeat(100)
  assert.equal(reviewScore(first, s), null)
  assert.equal(unlocked({ 1.1: s }), 0)
})
test('Неподходящие оценки отклоняются, повторная сдача получает другой код', () => {
  const s = sample(),
    r = s.review
  delete s.review
  for (const override of [
    { lesson: '1.2' },
    { attempt: 'another' },
    { scores: [2, 2, 2, 2, 2.5] },
    { scores: ['2', 2, 2, 2, 2] },
    { scores: [2] },
    { feedback: '' },
  ]) {
    assert.throws(() => getReview(first, s, JSON.stringify({ ...r, ...override })))
  }
  assert.throws(() => getReview(first, s, 'ошибка'))
  const valid = JSON.stringify(r)
  assert.deepEqual(getReview(first, s, '```json\n' + valid + '\n```'), r)
  s.attempt = 'new-123'
  assert.throws(() => getReview(first, s, valid))
})
test('Экспорт содержит контекст работы и задание для проверяющего', () => {
  for (const l of lessons) {
    const s = sample(l.id)
    delete s.review
    const text = handIn(l, s)
    assert.equal(l.hints.length, l.rubric.length)
    assert.ok(l.hints.every((t) => typeof t === 'string' && t.trim()))
    for (const v of [...s.work, ...l.rubric, ...l.hints, l.mission, s.attempt, l.id, l.quiz[4][0]])
      assert.ok(text.includes(v))
    assert.doesNotMatch(text, /@demo|@keys/)
  }
})
test('В первом уроке отделены данные эксперимента и учебный пример ключей', () => {
  const text = handIn(first, sample())
  assert.match(text, /Эталон симулятора.*№ 101.*40 мс.*60 мс.*2000 мс.*2300 мс.*№ 102.*2340 мс.*2360 мс/)
  assert.match(text, /Ключи операций не показаны/)
  assert.match(text, /Idempotency-Key/)
  assert.match(text, /R1\s+K7\s+№ 41\nПовторить\s+R2\s+K7\s+№ 41\nСоздать ещё\s+R3\s+K8\s+№ 42/)
})
test('У каждого урока есть видео, обложки и непустые расшифровки', () => {
  assert.deepEqual(Object.keys(lessonVideos), lessons.map((l) => l.id))
  for (const { id } of lessons) {
    const clips = lessonVideos[id]
    assert.ok(clips.length === 1 || clips.length === 2)
    for (const [i, clip] of clips.entries()) {
      assert.ok(clip.title.trim() && clip.scenes.length)
      for (const [heading, ...steps] of clip.scenes) {
        assert.ok(heading.trim())
        assert.equal(steps.length, 3)
        for (const [icon, label, sentence] of steps) assert.ok(icon.trim() && label.trim() && sentence.trim())
      }
      const base = path.join(__dirname, '../docs/videos', id + '-' + (i + 1))
      assert.equal(fs.readFileSync(base + '.jpg').readUInt16BE(), 0xffd8)
      const mp4 = fs.readFileSync(base + '.mp4')
      assert.equal(mp4.toString('ascii', 4, 8), 'ftyp')
      assert.ok(mp4.includes('avc1') && mp4.includes('mp4a') && mp4.includes('mdat'))
    }
  }
})
test('Резервные копии и последовательное прохождение всех недель', () => {
  const data = {}
  for (const [i, l] of lessons.entries()) {
    assert.equal(unlocked(data), i)
    data[l.id] = sample(l.id)
    assert.equal(unlocked(restore({ version: 1, data })), i + 1)
  }
  delete data['2.1']
  assert.equal(unlocked(data), 4)
  assert.throws(() => restore({ version: 1, data }))
  assert.throws(() => restore({ version: 1, data: { 1.1: { answers: [0] } } }))
  assert.throws(() => restore({ version: 2, data: {} }))
})

const assert = require('node:assert/strict')
const { generateQuiz } = require('../ai')
const good = {
  title: 'Addition',
  questions: [{ text: 'What is 2 + 2?', options: ['4', '3', '5', '6'], correct: 0,
    topic: 'Addition', explanation: 'Adding two pairs gives four.', evidence: '' }]
}
const wrap = quiz => ({ ok: true, json: async () => ({
  status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify(quiz) }] }]
}) })
async function main() {
  let requests = 0
  const settings = { count: 1, prompt: 'Addition' }
  const result = await generateQuiz(settings, { apiKey: 'test-placeholder', request: async (url, options) => {
    requests++
    const body = JSON.parse(options.body)
    assert.equal(body.text.format.strict, true)
    assert.equal(body.store, false)
    assert.equal(body.model, 'gpt-6.2-sol')
    return wrap(good)
  } })
  assert.equal(result.questions[0].correct, 0)
  assert.equal(requests, 1)
  let attempts = 0
  await generateQuiz(settings, { apiKey: 'test-placeholder', request: async () => {
    attempts++
    return wrap(attempts === 1 ? { ...good, questions: [] } : good)
  } })
  assert.equal(attempts, 2)
  await assert.rejects(generateQuiz(settings, { apiKey: 'test-placeholder', request: async () => wrap({ ...good, questions: [] }) }), /twice/)
  await assert.rejects(generateQuiz({ ...settings, notes: 'Unrelated notes' }, { apiKey: 'test-placeholder', request: async () => wrap(good) }), /twice/)
  await assert.rejects(generateQuiz({ ...settings, exclude: [good.questions[0].text] }, { apiKey: 'test-placeholder', request: async () => wrap(good) }), /twice/)
  await assert.rejects(generateQuiz(settings, { apiKey: 'test-placeholder', request: async () => ({ ok: false, status: 429 }) }), /usage limit/)
  await assert.rejects(generateQuiz(settings, { apiKey: 'test-placeholder', request: async () => ({ ok: true, json: async () => ({ status: 'incomplete' }) }) }), /incomplete/)
  console.log('PASS structured output, model selection, validation repair, source validation, duplicate replacement, quota and incomplete-response handling. Zero external API calls.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })


import assert from 'node:assert/strict'
import { initVoiceSensor, parseCommand } from '../js/voiceSensor.js'

for (const [phrase, event] of Object.entries({
  '¡SIGUIENTE!': 'NEXT', 'Avanza': 'NEXT', 'anterior': 'PREV',
  'Volver, por favor': 'PREV', 'Ayuda': 'SHOW_HELP', 'instrucciones': 'SHOW_HELP'
})) {
  assert.equal(parseCommand(phrase, 0.70), event)
  assert.equal(parseCommand(phrase, 0.69), null)
}
for (const text of ['No siguiente', 'Nunca avanza', 'Tampoco quiero ayuda', 'ninguna', 'siguiente anterior']) {
  assert.equal(parseCommand(text, 1), null)
}
assert.equal(parseCommand('ayuda', NaN), null)
const sessions = []
const events = []
let state
const init = () => initVoiceSensor((...args) => events.push(args), (_, value) => { state = value })
await init().start()
assert.equal(state, 'error')
globalThis.webkitSpeechRecognition = class {
  start() { sessions.push(this); this.onstart() }
  abort() { this.onend() }
}
const voice = init()
assert.equal(sessions.length, 0)
await voice.start()
await voice.start()
assert.equal(sessions.length, 1)
const first = sessions[0]
assert.equal(first.lang, 'es-ES')
assert.equal(first.continuous, true)
assert.equal(state, 'active')
const result = { resultIndex: 0, results: [Object.assign([{ transcript: 'siguiente', confidence: 0.9 }], { isFinal: false })] }
first.onresult(result)
assert.equal(events.length, 0)
result.results[0].isFinal = true
first.onresult(result)
first.onresult(result)
assert.deepEqual(events, [['NEXT', 'voice']])
const wait = () => new Promise(resolve => setTimeout(resolve, 450))
first.onerror({ error: 'no-speech' })
first.onend()
await wait()
assert.equal(sessions.length, 2)
sessions[1].onend()
await voice.pause()
await wait()
assert.equal(sessions.length, 2)
assert.equal(state, 'paused')
await voice.start()
await voice.pause()
sessions[2].onresult(result)
assert.equal(events.length, 1)
await voice.start()
sessions[3].onerror({ error: 'not-allowed' })
sessions[3].onend()
await wait()
assert.equal(state, 'denied')
assert.equal(sessions.length, 4)
console.log('OK · órdenes, confianza, negaciones, duplicados, reinicio, pausa y permisos simulados')

import { initVoiceSensor, parseCommand } from './voiceSensor.js'
import { logEvent, exportCSV, downloadCSV } from './qa.js'

const el = id => document.getElementById(id)
let count = 0
const voice = initVoiceSensor((event, source) => {
  logEvent(event, source)
  el('last').textContent = ++count + ' · ' + event + ' · ' + source
}, (_, state, message) => {
  el('status').dataset.state = state
  el('status').textContent = message
})
el('start').onclick = () => voice.start()
el('pause').onclick = () => voice.pause()
el('events').onclick = exportCSV
window.addEventListener('pagehide', () => voice.pause())
el('sim').onsubmit = e => {
  e.preventDefault()
  el('result').textContent = parseCommand(el('phrase').value, el('confidence').valueAsNumber / 100) ?? 'Orden descartada'
}

const none = 'Sin evento'
const cases = {
  'Voz · Siguiente': 'NEXT', 'Voz · Avanza': 'NEXT',
  'Voz · Anterior': 'PREV', 'Voz · Volver': 'PREV',
  'Voz · Ayuda': 'SHOW_HELP', 'Voz · Instrucciones': 'SHOW_HELP',
  'Voz · No siguiente': none, 'Voz · Ruido': none,
  'Mano · Palma': 'CONFIRM_AR', 'Mano · Puño': 'PAUSE_SENSORS',
  'Mano · Gesto breve': none, 'Pose · Brazo arriba': 'SHOW_HELP',
  'Pose · Brazo breve': none, 'Pose · Repetición antes de 3 s': none,
  'Permisos · Micro denegado': 'GUI operativa', 'Permisos · Cámara denegada': 'GUI operativa'
}
for (const name of Object.keys(cases)) el('test').add(new Option(name))
for (const name of new Set([...Object.values(cases), 'GUI bloqueada', 'Otro'])) {
  el('actual').add(new Option(name))
}

let start = null
function resetAttempt() {
  start = null
  el('clock').textContent = 'Iniciar cronómetro'
  el('ms').value = ''
  el('actual').value = ''
  el('expected').value = cases[el('test').value]
}
el('test').onchange = el('user').onchange = resetAttempt
resetAttempt()
el('clock').onclick = () => {
  if (start === null) {
    start = performance.now()
    el('ms').value = ''
    el('clock').textContent = 'Detener cronómetro'
  } else {
    el('ms').value = Math.round(performance.now() - start)
    start = null
    el('clock').textContent = 'Iniciar cronómetro'
  }
}

const trials = []
function render() {
  const body = el('rows')
  body.replaceChildren()
  for (const trial of trials) {
    const row = body.insertRow(0)
    for (const value of trial) row.insertCell().textContent = value
  }
  const negative = trials.filter(t => t[2] === none)
  const fp = negative.filter(t => t[3] !== none).length
  const rate = negative.length ? (100 * fp / negative.length).toFixed(1) + ' %' : 'sin datos'
  const users = new Set(trials.map(t => t[0])).size
  el('summary').textContent = users + '/3 usuarios · ' + trials.length + ' intentos · Falsos positivos: ' +
    fp + '/' + negative.length + ' (' + rate + ')'
}
el('trial').onsubmit = e => {
  e.preventDefault()
  if (start !== null) return el('clock').focus()
  const expected = el('expected').value
  const actual = el('actual').value
  const result = expected === actual ? 'Correcto' : expected === none ? 'Falso positivo' : 'Fallo'
  trials.push([el('user').value, el('test').value, expected, actual,
    actual === none ? '' : el('ms').value, result])
  render()
  resetAttempt()
}
el('undo').onclick = () => { trials.pop(); render() }
el('matrix').onclick = () => downloadCSV('matriz-museo', [
  ['usuario', 'entrada', 'esperado', 'observado', 'latencia_ms', 'resultado'], ...trials
])

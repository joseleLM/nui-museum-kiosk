const commands = new Map([
  ['siguiente', 'NEXT'], ['avanza', 'NEXT'],
  ['anterior', 'PREV'], ['volver', 'PREV'],
  ['ayuda', 'SHOW_HELP'], ['instrucciones', 'SHOW_HELP']
])

// Solo órdenes completas. Así tampoco se ejecutan frases negadas o ambiguas.
export function parseCommand(text, confidence) {
  if (!Number.isFinite(confidence) || confidence < 0.70 || confidence > 1) return null
  const phrase = String(text).toLowerCase().replace(/[^a-záéíóúüñ0-9]+/gu, ' ').trim()
  if (/\b(no|nunca|tampoco|jamas|jamás|ni)\b/u.test(phrase)) return null
  return commands.get(phrase.replace(/^por favor | por favor$/g, '')) ?? null
}

export function initVoiceSensor(dispatchEvent, updateSensorStatus) {
  const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition
  const status = (state, message) => updateSensorStatus('voice', state, message)
  let current = null
  let enabled = false
  let timer
  let retries = 0

  function stopWithError(code) {
    enabled = false
    clearTimeout(timer)
    current = null
    if (['not-allowed', 'service-not-allowed', 'NotAllowedError', 'SecurityError'].includes(code)) {
      status('denied', 'Acceso denegado. Revisa los permisos del micrófono.')
    } else {
      status('error', ({
        'audio-capture': 'No se ha podido abrir el micrófono.',
        'network': 'El servicio de voz no responde. Comprueba la conexión.',
        'language-not-supported': 'El reconocedor no admite español de España.'
      })[code] || 'La escucha se ha interrumpido. Pulsa Activar para reintentar.')
    }
  }

  function listen() {
    if (!enabled || current) return
    try {
      const session = new Recognition()
      current = session
      session.lang = 'es-ES'
      session.continuous = true
      session.interimResults = false
      session.maxAlternatives = 1
      const valid = () => enabled && current === session
      const seen = new Set()
      let startedAt
      session.onstart = () => {
        if (!valid()) return
        startedAt = performance.now()
        status('active', 'Escuchando en español')
      }
      session.onresult = ({ resultIndex, results }) => {
        for (let i = resultIndex; valid() && i < results.length; i++) {
          const result = results[i]
          if (!result.isFinal || seen.has(i) || !result[0]) continue
          seen.add(i)
          retries = 0
          const event = parseCommand(result[0].transcript, result[0].confidence)
          if (event) dispatchEvent(event, 'voice')
        }
      }
      session.onerror = ({ error }) => {
        if (!valid()) return
        // El navegador también emite end. Solo ese controlador programa el reinicio.
        if (error === 'no-speech') status('off', 'Silencio. Recuperando escucha…')
        else stopWithError(error)
      }
      session.onend = () => {
        if (!valid()) return
        current = null
        if (performance.now() - startedAt > 5000) retries = 0
        if (++retries > 4) return stopWithError('cuts')
        status('off', 'Recuperando escucha…')
        timer = setTimeout(listen, 350 * 2 ** (retries - 1))
      }
      session.start()
    } catch (error) {
      stopWithError(error.name)
    }
  }

  return {
    async start() {
      if (enabled) return
      if (!Recognition) {
        status('error', 'Voz no disponible en este navegador. Usa los controles manuales.')
        return
      }
      enabled = true
      retries = 0
      status('off', 'Iniciando micrófono…')
      listen()
    },
    async pause() {
      enabled = false
      clearTimeout(timer)
      const session = current
      current = null // Ignora resultados y cierres tardíos de la sesión anterior.
      try {
        session?.abort()
      } catch {
        status('error', 'No se pudo confirmar el cierre del micrófono.')
        return
      }
      status('paused', 'Micrófono en pausa')
    }
  }
}

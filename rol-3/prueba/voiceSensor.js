export function initVoiceSensor(dispatchEvent, updateSensorStatus) {
  let recognition = null;
  let running = false;
  let paused = false;
  let starting = false;

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    updateSensorStatus('voice', 'error', 'Navegador sin reconocimiento de voz');
  }

  function createRecognition() {
    const instance = new SpeechRecognition();
    instance.lang = 'es-ES';
    instance.continuous = true;
    instance.interimResults = false;
    instance.maxAlternatives = 1;

    instance.onresult = (event) => {
      if (!running || paused) return;

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result.isFinal) continue;

        const confidence = result[0].confidence || 0;
        const transcript = result[0].transcript.trim().toLowerCase();
        if (confidence < 0.70) continue;

        if (/^(no|nunca|tampoco)\b/.test(transcript)) continue;
        if (transcript.includes('no siguiente')) continue;
        if (transcript.includes('nunca avances')) continue;
        if (transcript.includes('tampoco quiero ayuda')) continue;

        if (/^(siguiente|avanza\b|avanza|pasar)/.test(transcript)) {
          dispatchEvent('NEXT', 'voice');
        } else if (/^(anterior|volver|atrás|atras)/.test(transcript)) {
          dispatchEvent('PREV', 'voice');
        } else if (/^(ayuda|instrucciones|mostrar ayuda)/.test(transcript)) {
          dispatchEvent('SHOW_HELP', 'voice');
        }
      }
    };

    instance.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        running = false;
        paused = true;
        updateSensorStatus('voice', 'denied', 'Micrófono bloqueado');
      } else if (event.error === 'no-speech') {
        updateSensorStatus('voice', 'active', 'Escuchando');
      } else if (event.error !== 'aborted') {
        updateSensorStatus('voice', 'error', `Error de voz: ${event.error}`);
      }
    };

    instance.onend = () => {
      if (!running || paused) return;
      try {
        instance.start();
      } catch {
        // El reinicio controlado ocurre en el siguiente evento onend.
      }
    };

    return instance;
  }

  async function start() {
    if (!SpeechRecognition) return;
    if (running) return;
    if (starting) return;

    starting = true;
    paused = false;

    try {
      if (!recognition) recognition = createRecognition();
      recognition.start();
      running = true;
      updateSensorStatus('voice', 'active', 'Escuchando');
    } catch (error) {
      if (!running) {
        updateSensorStatus(
          'voice',
          'error',
          error?.message ? `Voz: ${error.message}` : 'No se pudo iniciar la voz',
        );
      }
    } finally {
      starting = false;
    }
  }

  async function pause() {
    paused = true;
    running = false;
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        // Ya estaba detenido.
      }
    }
    updateSensorStatus('voice', 'paused', 'Voz pausada');
  }

  updateSensorStatus('voice', 'off', '');

  return { start, pause };
}

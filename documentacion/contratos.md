# Contrato de integración · NUI Museum Kiosk

[Volver al README](../README.md) · Historia natural y dinosaurios

Usamos HTML, CSS, Bootstrap 5 y JavaScript con módulos ES, como en las prácticas de DI. Sin compilación. Guille carga `js/app.js` con `type="module"` desde `rol-1/index.html`. Cada persona trabaja en su carpeta y propone sus cambios a `main` mediante pull request.

## 1. Conexión entre módulos

Guille controla el estado, el HTML, los botones y el panel de estado (HUD). Josele y Charlie reciben dos funciones y las llaman sin modificar el DOM. Ejemplo de conexión desde `rol-1/js/app.js` cuando estén disponibles los módulos:

```js
import { initVoiceSensor } from '../../rol-2/js/voiceSensor.js'
import { initVisionSensor } from '../../rol-3/js/visionSensor.js'
import { logEvent, exportCSV } from '../../rol-2/js/qa.js'

const voz = initVoiceSensor(dispatchEvent, updateSensorStatus)
const vision = initVisionSensor(dispatchEvent, updateSensorStatus)
```

- Cada inicializador devuelve de inmediato un objeto con `start()` y `pause()`, ambos asíncronos. Inicializar no pide permisos. Llamar dos veces a `start()` no duplica la captura. Tras una pausa, `start()` reactiva el sensor.
- `dispatchEvent(eventName, source)` es una función local de Guille. Recibe dos cadenas, aplica la acción, muestra el último evento y llama una vez a `logEvent(eventName, source)` por acción aceptada. No se reemplaza `window.dispatchEvent`.
- `updateSensorStatus(sensor, status, message = '')` informa al HUD. Sensor admite `voice` o `vision`. Estados comunes: `off`, `active`, `paused`, `denied`, `error`. Ejemplo: `updateSensorStatus('voice', 'denied', 'Micrófono bloqueado')`.
- Cada sensor informa de sus propios errores. Si uno falla, el otro y los controles manuales siguen operativos. Guille puede probar con botones simulados mientras falten los módulos.

## 2. Eventos y acciones

Respetad las mayúsculas de los eventos y las minúsculas de los orígenes. Para las acciones manuales se usa `gui` o `keyboard`.

| Evento | Origen automático | Entrada | Acción de Guille |
| --- | --- | --- | --- |
| `NEXT` | `voice` | Siguiente / avanza | Avanzar una ficha |
| `PREV` | `voice` | Anterior / volver | Retroceder una ficha |
| `SHOW_HELP` | `voice` o `pose` | Ayuda / instrucciones o brazo levantado | Abrir la ayuda una sola vez |
| `CONFIRM_AR` | `hand` | Palma abierta | Abrir el visor de la pieza activa |
| `PAUSE_SENSORS` | `hand` | Puño cerrado | Entrar en reposo |
| `AR_ANCHOR` | `ar` | Se detecta el marcador Hiro | Superponer el modelo y los datos de la pieza |

**Josele** configura Web Speech API en `es-ES`, escucha continua y reinicio controlado. Acepta resultados finales con confianza ≥ 0,70. Descarta negaciones como «no siguiente», «nunca avances» o «tampoco quiero ayuda». Evita reinicios tras pausa o denegación.

**Charlie** comparte un único vídeo entre HandLandmarker y PoseLandmarker de MediaPipe. Palma y puño requieren 8 fotogramas consecutivos. Brazo levantado requiere 10 y una espera mínima de 3 segundos entre avisos. Reinicia el contador si se pierde el gesto y exige soltarlo antes de repetir.

## 3. Inicio, pausa y visor

| Situación | Comportamiento acordado |
| --- | --- |
| Iniciar experiencia | Guille llama a ambos `start()` de forma independiente. Muestra permisos denegados en el HUD. |
| Continuar sin sensores | Sin solicitudes de permisos. Catálogo, ayuda y visor 3D disponibles con ratón y teclado. |
| Reposo | Bloquear eventos de voz, mano y pose. Pausar ambos sensores. Solo se reactivan mediante el botón Reanudar, también accesible con Tab y Enter. |
| Abrir visor | Recordar qué sensores estaban activos. Esperar a que se pausen los dos. Charlie libera las pistas de cámara antes de que AR.js la use. Sin cámara o si falla AR, usar el visor 3D interactivo. |
| Salir del visor | Botón visible o Escape. Liberar la cámara de AR antes de reiniciar solo los sensores que estaban activos. Respetar el reposo y el modo sin sensores. |

Guille incluye al menos cuatro piezas con título, época, descripción y modelo 3D. Flechas izquierda/derecha para navegar, H para ayuda y Escape para cerrar ayuda o visor. Toda acción del visitante debe tener una alternativa accesible.

## 4. Pruebas y entrega

Josele exporta desde `rol-2/js/qa.js` las funciones `logEvent(eventName, source)` y `exportCSV()`. La primera guarda en memoria hora, evento y origen. La segunda descarga el CSV desde un botón que conecta Guille. No se guardan audio, vídeo ni transcripciones.

Con al menos tres usuarios reales, anotamos por intento el identificador anónimo, entrada, resultado esperado, resultado real, latencia en ms y falsos positivos. Incluimos negaciones, gestos incompletos y permisos denegados. La hora del evento por sí sola no mide latencia. Cronometramos desde la orden o gesto hasta la respuesta visible y contrastamos con el CSV.

| Responsable | Memoria | Demo |
| --- | --- | --- |
| Guille | Págs. 1–2. Cuatro historias de usuario, arquitectura, accesibilidad y AR | 0:00–1:15. Navegación y visor |
| Josele | Págs. 5–6. Voz, matriz de pruebas y limitaciones | 1:15–2:30. Comandos y «no siguiente» |
| Charlie | Págs. 3–4. MediaPipe, cámara, calibración y privacidad | 2:30–3:45. Manos y pose |
| Todos | Acordar las historias y el diagrama por capas | 3:45–5:00. Denegar permisos y continuar sin sensores |

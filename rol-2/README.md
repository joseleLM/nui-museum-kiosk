# Rol 2 · Josele

Rama `josele`. Implementa `js/voiceSensor.js` y `js/qa.js`. Guille conecta los controles y pinta los estados.

Prueba «siguiente», «no siguiente» y una confianza inferior a 0,70. Comprueba que la pausa no reinicia la escucha. Coordina las pruebas de voz, manos y pose con tres usuarios reales.

[Contrato común](../documentacion/contratos.md)

## Prueba independiente

Abre `rol-2/index.html` con Live Server en VS Code o ejecuta desde la raíz en Windows:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

En Chrome entra en http://127.0.0.1:8000/rol-2/ y pulsa Activar. El simulador funciona incluso sin permisos. Evita abrir dos reconocedores a la vez. El laboratorio muestra eventos, el catálogo corresponde al rol 1.

Para comprobar el filtro y el ciclo de escucha sin micrófono, con Node 22.7+ ejecuta `node rol-2/tests/voz.mjs` desde la raíz. No requiere instalar paquetes.

## Integración con Guille

Desde `rol-1/js/app.js` usa las importaciones del contrato. No importes `lab.js`. Llama a `voz.start()` tras la elección del visitante y a `await voz.pause()` para reposo y visor. El estado real llega por `updateSensorStatus`, incluido el mensaje para el HUD. Solo reinicia si antes estaba activo.

En el despachador, después de aceptar cada acción de cualquier origen, llama una sola vez a `logEvent(eventName, source)`. Conecta un botón a `exportCSV`. Los registros son locales a cada pestaña. Exporta los eventos desde la aplicación que los recibió.

## Pruebas reales y memoria (páginas 5 y 6)

La Web Speech API permite reconocer órdenes en español sin instalar un motor propio. La disponibilidad, la conexión y la calidad de la estimación de confianza dependen del navegador. Se aceptan órdenes completas y se tolera «por favor» al principio o al final. Para evitar activaciones accidentales se descartan frases libres, negaciones y confianzas inferiores a 0,70. El navegador puede procesar audio en un servicio externo. El proyecto no persiste el audio ni las transcripciones. Si el usuario no acepta, la interfaz manual permanece disponible.

1. Prueba la aplicación integrada con tres personas, U1, U2 y U3. Deja el micro del laboratorio apagado y usa su matriz en otra ventana. Exporta los datos antes de recargar o cambiar permisos.
2. Para cada persona prueba los seis comandos, negaciones y ruido. Añade palma, puño, brazo y gestos breves. Cierra el visor tras la palma y reactiva con el botón tras el puño. Comprueba el bloqueo del brazo antes de 3 s. Deniega cada permiso por separado y verifica el teclado.
3. Mide desde la orden o gesto hasta la respuesta visible. Registra el resultado incluso cuando no hay evento. El cronometraje manual añade tiempo de reacción. Las marcas UTC del CSV automático por sí solas no miden latencia.
4. Exporta la matriz. Por canal, calcula la media de latencias válidas de aciertos y divide las activaciones indebidas entre los intentos que esperaban «Sin evento». Si no hay ensayos negativos indica «sin datos». Resume resultados reales, fallos observados y mejoras en la memoria. No subas CSV personales al repositorio.

**Demo (1:15–2:30).** Activa la voz, señala el indicador, di «siguiente», «anterior» y «ayuda». Cierra con Escape. Di «no siguiente» y comprueba que la ficha no cambia. Explica la confianza mínima y enseña el botón de exportación.


import { catalog } from "./catalog.js";

// Acceso a los elementos de la interfaz.
const $ = (id) => document.getElementById(id);

// Estado central de la aplicación.
const state = {
    started: false,
    currentIndex: 0,
    helpOpen: false,
    viewerOpen: false,
    paused: false,
    withoutSensors: false,
    transitioning: false,
    previousSensors: [],
    sensors: {
        voice: "off",
        vision: "off"
    }
};

// Referencias a los módulos externos.
const sensors = {
    voice: null,
    vision: null
};

let viewer = null;
let logEvent = () => {};
let exportCSV = null;

// Eventos procedentes de sensores.
const automaticSources = ["voice", "hand", "pose"];

const sourceNames = {
    gui: "Botón",
    keyboard: "Teclado",
    voice: "Voz",
    hand: "Mano",
    pose: "Pose",
    ar: "Realidad aumentada"
};

// Carga independiente de los módulos de los compañeros.
async function loadModules() {
    await Promise.allSettled([
        loadVoice(),
        loadVision(),
        loadQA(),
        loadViewer()
    ]);
}

async function loadVoice() {
    try {
        const module = await import("../../rol-2/js/voiceSensor.js");

        sensors.voice = module.initVoiceSensor(
            dispatchEvent,
            updateSensorStatus
        );
    } catch (error) {
        console.warn("Módulo de voz no disponible:", error);
    }
}

async function loadVision() {
    try {
        const module = await import("../../rol-3/js/visionSensor.js");

        sensors.vision = module.initVisionSensor(
            dispatchEvent,
            updateSensorStatus,
            { previewElement: $("camera-preview") }
        );
    } catch (error) {
        console.warn("Módulo de visión no disponible:", error);
    }
}

async function loadQA() {
    try {
        const module = await import("../../rol-2/js/qa.js");

        logEvent = module.logEvent;
        exportCSV = module.exportCSV;

        $("btn-export").disabled = false;
    } catch (error) {
        $("btn-export").disabled = true;
        console.warn("Módulo de registro no disponible:", error);
    }
}

async function loadViewer() {
    try {
        const module = await import("./viewer.js");
        viewer = module.initViewer(dispatchEvent);
    } catch (error) {
        console.warn("Visor no disponible:", error);
    }
}

// Actualización de la ficha activa.
function renderCatalog() {
    const piece = catalog[state.currentIndex];

    $("dinosaur-name").textContent = piece.name;
    $("dinosaur-period").textContent = piece.period;
    $("dinosaur-diet").textContent = piece.diet;
    $("dinosaur-description").textContent = piece.description;
    $("dinosaur-question").textContent = piece.question;

    $("dinosaur-image").src = piece.image;
    $("dinosaur-image").alt = `Imagen de ${piece.name}`;

    $("piece-counter").textContent =
        `${state.currentIndex + 1} de ${catalog.length}`;

    $("btn-prev").disabled = state.currentIndex === 0;
    $("btn-next").disabled =
        state.currentIndex === catalog.length - 1;

    renderIndicators();
}

// Indicadores del recorrido.
function renderIndicators() {
    const container = $("catalog-indicators");
    container.replaceChildren();

    catalog.forEach((piece, index) => {
        const indicator = document.createElement("span");

        indicator.className = "indicator";

        if (index === state.currentIndex) {
            indicator.classList.add("active");
            indicator.setAttribute("aria-current", "step");
        }

        indicator.setAttribute(
            "aria-label",
            `Pieza ${index + 1}: ${piece.name}`
        );

        container.appendChild(indicator);
    });
}

// Actualización del HUD de sensores.
// Firma acordada en contratos.md.
export function updateSensorStatus(sensor, status, message = "") {
    if (!(sensor in state.sensors)) {
        return;
    }

    const labels = {
        off: "Desactivado",
        active: "Activo",
        paused: "En pausa",
        denied: "Permiso denegado",
        error: "No disponible"
    };

    if (!(status in labels)) {
        return;
    }

    state.sensors[sensor] = status;

    const element = $(`${sensor}-status`);

    element.textContent = labels[status];
    element.className = `status-${status}`;

    $(`${sensor}-message`).textContent = message;

    if (sensor === "vision") {
        const previewBox = document.querySelector(".camera-preview-box");
        const previewPlaceholder =
            $("camera-preview-placeholder");

        previewBox.classList.toggle("is-active", status === "active");

        if (status === "active") {
            previewPlaceholder.textContent = "Cámara activa";
        } else if (status === "paused") {
            previewPlaceholder.textContent = "Cámara en pausa";
        } else if (status === "denied") {
            previewPlaceholder.textContent = "Cámara bloqueada";
        } else if (status === "error") {
            previewPlaceholder.textContent = "Cámara no disponible";
        } else {
            previewPlaceholder.textContent = "Cámara detenida";
        }
    }
}

// Registro de una acción aceptada.
function registerEvent(eventName, source) {
    const origin = sourceNames[source] || source;

    $("last-event").textContent = `${eventName} · ${origin}`;

    try {
        logEvent(eventName, source);
    } catch (error) {
        console.warn("Error registrando evento:", error);
    }
}

// Bus central de eventos.
// No sustituye a window.dispatchEvent.
export async function dispatchEvent(eventName, source) {
    if (!state.started || state.transitioning) {
        return false;
    }

    if (
        automaticSources.includes(source) &&
        (state.paused || state.withoutSensors || state.viewerOpen)
    ) {
        return false;
    }

    if (state.viewerOpen && eventName !== "AR_ANCHOR") {
        return false;
    }

    if (state.helpOpen && eventName !== "PAUSE_SENSORS") {
        return false;
    }

    switch (eventName) {
        case "NEXT":
            if (state.currentIndex >= catalog.length - 1) {
                return false;
            }

            state.currentIndex++;
            renderCatalog();
            break;

        case "PREV":
            if (state.currentIndex <= 0) {
                return false;
            }

            state.currentIndex--;
            renderCatalog();
            break;

        case "SHOW_HELP":
            if (state.helpOpen) {
                return false;
            }

            openHelp();
            break;

        case "CONFIRM_AR":
            if (state.viewerOpen) {
                return false;
            }

            await openViewer();
            break;

        case "PAUSE_SENSORS":
            if (state.paused || state.withoutSensors) {
                return false;
            }

            await pauseSensors();
            break;

        case "AR_ANCHOR":
            if (!state.viewerOpen || source !== "ar") {
                return false;
            }

            $("viewer-message").textContent =
                "Marcador Hiro detectado.";
            break;

        default:
            console.warn("Evento desconocido:", eventName);
            return false;
    }

    registerEvent(eventName, source);
    return true;
}

// Inicio de la experiencia.
async function startExperience(withoutSensors) {
    if (state.started) {
        return;
    }

    state.started = true;
    state.withoutSensors = withoutSensors;
    state.currentIndex = 0;

    $("welcome-screen").hidden = true;
    $("catalog-screen").hidden = false;

    renderCatalog();

    if (withoutSensors) {
        $("btn-pause").disabled = true;

        showNotice(
            "Modo sin sensores. Utiliza el ratón o el teclado."
        );

        $("btn-next").focus();
        return;
    }

    state.transitioning = true;

    try {
        await Promise.allSettled([
            startSensor("voice"),
            startSensor("vision")
        ]);
    } finally {
        state.transitioning = false;
        $("btn-next").focus();
    }
}

// Inicio individual de un sensor.
async function startSensor(name) {
    if (!sensors[name]) {
        updateSensorStatus(
            name,
            "error",
            "Módulo no disponible"
        );
        return;
    }

    try {
        await sensors[name].start();
    } catch (error) {
        updateSensorStatus(
            name,
            error.name === "NotAllowedError" ? "denied" : "error",
            "No se pudo iniciar el sensor"
        );
    }
}

// Pausa individual de un sensor.
async function pauseSensor(name) {
    if (!sensors[name]) {
        return;
    }

    try {
        await sensors[name].pause();
    } catch (error) {
        updateSensorStatus(
            name,
            "error",
            "Error al pausar el sensor"
        );

        throw error;
    }
}

// Obtener sensores activos.
function getActiveSensors() {
    return Object.keys(state.sensors).filter(
        (name) => state.sensors[name] === "active"
    );
}

// Modo reposo.
async function pauseSensors() {
    state.paused = true;
    state.transitioning = true;
    state.previousSensors = getActiveSensors();

    try {
        await Promise.allSettled([
            pauseSensor("voice"),
            pauseSensor("vision")
        ]);

        $("btn-pause").innerHTML =
            '<i class="bi bi-play-fill"></i> Reanudar';

        showNotice(
            "Voz y gestos en pausa. Pulsa Reanudar para volver a usarlos."
        );
    } finally {
        state.transitioning = false;
    }
}

// Reactivación manual.
async function resumeSensors() {
    if (!state.paused || state.transitioning) {
        return;
    }

    state.transitioning = true;

    try {
        await Promise.allSettled(
            state.previousSensors.map(startSensor)
        );

        state.paused = false;
        state.previousSensors = [];

        $("btn-pause").innerHTML =
            '<i class="bi bi-pause-fill"></i> Pausar sensores';

        hideNotice();
    } finally {
        state.transitioning = false;
    }
}

// Mensajes informativos.
function showNotice(message) {
    $("sensor-notice").textContent = message;
    $("sensor-notice").hidden = false;
}

function hideNotice() {
    $("sensor-notice").hidden = true;
}

// Ventana de ayuda.
function openHelp() {
    state.helpOpen = true;
    $("help-dialog").showModal();
    $("btn-close-help").focus();
}

function closeHelp() {
    if (!state.helpOpen) {
        return;
    }

    $("help-dialog").close();
    state.helpOpen = false;
    $("btn-help").focus();
}

// Sensores que deben recuperarse al cerrar el visor.
let viewerPreviousSensors = [];
let viewerAllowsAR = false;

// Apertura del visor.
async function openViewer() {
    state.viewerOpen = true;
    state.transitioning = true;

    viewerPreviousSensors = getActiveSensors();

    viewerAllowsAR =
        !state.withoutSensors &&
        !state.paused &&
        viewerPreviousSensors.includes("vision");

    try {
        const results = await Promise.allSettled([
            pauseSensor("voice"),
            pauseSensor("vision")
        ]);

        if (results.some(result => result.status === "rejected")) {
            viewerAllowsAR = false;
        }

        const piece = catalog[state.currentIndex];

        $("viewer-title").textContent = piece.name;
        $("viewer-period").textContent = piece.period;
        $("btn-mode-ar").disabled = !viewerAllowsAR;

        $("viewer-dialog").showModal();
        $("btn-close-viewer").focus();

        if (!viewer) {
            $("viewer-message").textContent =
                "El módulo del visor todavía no está disponible.";
            return;
        }

        // Permitir AR_ANCHOR durante la carga del visor.
        state.transitioning = false;

        if (viewerAllowsAR) {
            try {
                await viewer.openAR(piece);
            } catch (error) {
                await viewer.close();
                await viewer.open3D(piece);
            }
        } else {
            await viewer.open3D(piece);
        }

    } catch (error) {
        $("viewer-message").textContent =
            "No se ha podido cargar el modelo.";
        console.error(error);
    } finally {
        state.transitioning = false;
    }
}

// Cierre del visor y recuperación de sensores.
async function closeViewer() {
    if (!state.viewerOpen || state.transitioning) {
        return;
    }

    state.transitioning = true;

    try {
        if (viewer) {
            await viewer.close();
        }

        $("viewer-dialog").close();
        state.viewerOpen = false;

        if (!state.paused && !state.withoutSensors) {
            await Promise.allSettled(
                viewerPreviousSensors.map(startSensor)
            );
        }

        viewerPreviousSensors = [];
        viewerAllowsAR = false;

        $("btn-view-model").focus();

    } catch (error) {
        $("viewer-message").textContent =
            "Error al cerrar el visor. Inténtalo de nuevo.";
        console.error(error);
    } finally {
        state.transitioning = false;
    }
}

// Cambio manual entre AR y 3D.
async function changeViewerMode(mode) {
    if (!viewer || !state.viewerOpen || state.transitioning) {
        return;
    }

    if (mode === "ar" && !viewerAllowsAR) {
        return;
    }

    state.transitioning = true;

    try {
        await viewer.close();

        const piece = catalog[state.currentIndex];

        state.transitioning = false;

        if (mode === "ar") {
            try {
                await viewer.openAR(piece);
            } catch (error) {
                await viewer.close();
                await viewer.open3D(piece);
            }
        } else {
            await viewer.open3D(piece);
        }
    } catch (error) {
        $("viewer-message").textContent =
            "No se ha podido cambiar el modo del visor.";
        console.error(error);
    } finally {
        state.transitioning = false;
    }
}

// Conexión de botones.
function bindControls() {
    $("btn-start").addEventListener("click", () => {
        startExperience(false);
    });

    $("btn-no-sensors").addEventListener("click", () => {
        startExperience(true);
    });

    $("btn-next").addEventListener("click", () => {
        dispatchEvent("NEXT", "gui");
    });

    $("btn-prev").addEventListener("click", () => {
        dispatchEvent("PREV", "gui");
    });

    $("btn-help").addEventListener("click", () => {
        dispatchEvent("SHOW_HELP", "gui");
    });

    $("btn-view-model").addEventListener("click", () => {
        dispatchEvent("CONFIRM_AR", "gui");
    });

    $("btn-pause").addEventListener("click", () => {
        if (state.paused) {
            resumeSensors();
        } else {
            dispatchEvent("PAUSE_SENSORS", "gui");
        }
    });

    $("btn-close-help").addEventListener("click", closeHelp);

    $("btn-close-viewer").addEventListener("click", closeViewer);

    $("btn-mode-3d").addEventListener("click", () => {
        changeViewerMode("3d");
    });

    $("btn-mode-ar").addEventListener("click", () => {
        changeViewerMode("ar");
    });

    $("btn-export").addEventListener("click", () => {
        if (exportCSV) {
            exportCSV();
        }
    });

    // Evitar que Escape cierre los diálogos sin actualizar el estado.
    $("help-dialog").addEventListener("cancel", (event) => {
        event.preventDefault();
        closeHelp();
    });

    $("viewer-dialog").addEventListener("cancel", (event) => {
        event.preventDefault();
        closeViewer();
    });

    document.addEventListener("keydown", handleKeyboard);
}

// Atajos de teclado.
function handleKeyboard(event) {
    if (!state.started || event.repeat) {
        return;
    }

    if (event.key === "Escape") {
        if (state.helpOpen) {
            event.preventDefault();
            closeHelp();
        } else if (state.viewerOpen) {
            event.preventDefault();
            closeViewer();
        }

        return;
    }

    if (state.helpOpen || state.viewerOpen) {
        return;
    }

    switch (event.key.toLowerCase()) {
        case "arrowright":
            event.preventDefault();
            dispatchEvent("NEXT", "keyboard");
            break;

        case "arrowleft":
            event.preventDefault();
            dispatchEvent("PREV", "keyboard");
            break;

        case "h":
            event.preventDefault();
            dispatchEvent("SHOW_HELP", "keyboard");
            break;
    }
}

// Inicialización de la aplicación.
async function init() {
    $("btn-start").disabled = true;
    $("btn-no-sensors").disabled = true;
    $("btn-export").disabled = true;

    bindControls();

    await loadModules();

    $("btn-start").disabled = false;
    $("btn-no-sensors").disabled = false;
}

init();

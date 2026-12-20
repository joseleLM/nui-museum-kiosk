
// Módulo de visualización 3D y realidad aumentada.

export function initViewer(dispatchEvent) {

    const container = document.getElementById("viewer-container");
    const message = document.getElementById("viewer-message");

    let scene = null;
    let modelViewer = null;
    let cameraVideo = null;
    let cleanupAR = null;

    // Visor interactivo sin cámara.
    async function open3D(piece) {

        await close();

        message.textContent =
            "Arrastra para girar el dinosaurio y utiliza la rueda para acercarte.";

        modelViewer = document.createElement("model-viewer");

        modelViewer.setAttribute("src", piece.model);
        modelViewer.setAttribute("alt", `Modelo 3D de ${piece.name}`);
        modelViewer.setAttribute("camera-controls", "");
        modelViewer.setAttribute("auto-rotate", "");
        modelViewer.setAttribute("shadow-intensity", "1");
        modelViewer.setAttribute("interaction-prompt", "auto");
        modelViewer.setAttribute("camera-orbit", "45deg 75deg auto");
        modelViewer.setAttribute("touch-action", "pan-y");
        modelViewer.setAttribute("tabindex", "0");

        modelViewer.style.background =
            "radial-gradient(circle, #35483c, #0a110d)";

        modelViewer.addEventListener("load", () => {
            message.textContent =
                "Modelo cargado. Puedes girarlo y ampliar sus detalles.";
        });

        modelViewer.addEventListener("error", () => {
            message.textContent =
                "No se ha podido cargar el modelo 3D. Comprueba el archivo GLB.";
        });

        container.appendChild(modelViewer);

        document.getElementById("btn-mode-3d")
            .setAttribute("aria-pressed", "true");

        document.getElementById("btn-mode-ar")
            .setAttribute("aria-pressed", "false");
    }

    // Realidad aumentada con marcador Hiro.
    async function openAR(piece) {

        await close();

        if (!window.AFRAME || !navigator.mediaDevices?.getUserMedia) {
            throw new Error("Realidad aumentada no disponible");
        }

        message.textContent = "Iniciando cámara de realidad aumentada...";

        scene = document.createElement("a-scene");

        scene.setAttribute("embedded", "");
        scene.setAttribute("vr-mode-ui", "enabled: false");
        scene.setAttribute("loading-screen", "enabled: false");
        scene.setAttribute("renderer", "alpha: true; antialias: true");
        scene.setAttribute(
            "arjs",
            "sourceType: webcam; debugUIEnabled: false;"
        );

        scene.style.width = "100%";
        scene.style.height = "100%";

        // Marcador Hiro.
        const marker = document.createElement("a-marker");

        marker.setAttribute("preset", "hiro");

        // Modelo del dinosaurio.
        const model = document.createElement("a-entity");

        model.setAttribute(
            "gltf-model",
            `url(${new URL(piece.model, document.baseURI).href})`
        );

        model.setAttribute("position", "0 0 0");
        model.setAttribute("rotation", "0 0 0");

        // Ajustar automáticamente el tamaño del modelo.
        model.addEventListener("model-loaded", () => {

            const mesh = model.getObject3D("mesh");

            if (!mesh) {
                return;
            }

            const box = new AFRAME.THREE.Box3().setFromObject(mesh);

            const size = new AFRAME.THREE.Vector3();

            box.getSize(size);

            const largest = Math.max(size.x, size.y, size.z);

            if (largest > 0) {
                const scale = 1.5 / largest;

                model.setAttribute(
                    "scale",
                    `${scale} ${scale} ${scale}`
                );
            }
        });

        model.addEventListener("model-error", () => {
            message.textContent =
                "Error cargando el dinosaurio. Prueba el modo 3D.";
        });

        // Información superpuesta al marcador.
        const label = document.createElement("a-text");

        label.setAttribute("value", `${piece.name}\n${piece.period}`);
        label.setAttribute("align", "center");
        label.setAttribute("color", "#ffffff");
        label.setAttribute("width", "3");
        label.setAttribute("position", "0 1.7 0");

        marker.appendChild(model);
        marker.appendChild(label);

        // Evento acordado en el contrato.
        marker.addEventListener("markerFound", () => {
            dispatchEvent("AR_ANCHOR", "ar");
        });

        marker.addEventListener("markerLost", () => {
            message.textContent = "Apunta la cámara al marcador Hiro.";
        });

        // Cámara y luces.
        const camera = document.createElement("a-entity");
        camera.setAttribute("camera", "");

        const ambientLight = document.createElement("a-light");
        ambientLight.setAttribute("type", "ambient");
        ambientLight.setAttribute("intensity", "1.5");

        const directionalLight = document.createElement("a-light");
        directionalLight.setAttribute("type", "directional");
        directionalLight.setAttribute("position", "1 3 2");
        directionalLight.setAttribute("intensity", "2");

        scene.appendChild(marker);
        scene.appendChild(camera);
        scene.appendChild(ambientLight);
        scene.appendChild(directionalLight);

        const currentScene = scene;

        // Esperar a que AR.js inicialice la cámara.
        await new Promise((resolve, reject) => {

            let finished = false;

            function finish(error) {
                if (finished) {
                    return;
                }

                finished = true;

                clearInterval(interval);
                clearTimeout(timeout);

                window.removeEventListener("camera-error", onError);
                window.removeEventListener("camera-init", onReady);

                cleanupAR = null;

                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }

            function onError() {
                finish(new Error("No se pudo acceder a la cámara"));
            }

            function onReady() {
                const video = document.getElementById("arjs-video");

                if (!video || !video.srcObject) {
                    return;
                }

                cameraVideo = video;

                // Colocar el vídeo dentro del visor.
                container.prepend(cameraVideo);

                Object.assign(cameraVideo.style, {
                    position: "absolute",
                    top: "0",
                    left: "0",
                    width: "100%",
                    height: "100%",
                    margin: "0",
                    objectFit: "fill",
                    zIndex: "0"
                });

                currentScene.style.position = "absolute";
                currentScene.style.inset = "0";
                currentScene.style.zIndex = "1";

                message.textContent =
                    "Apunta la cámara al marcador Hiro.";

                finish();
            }

            const interval = setInterval(onReady, 200);

            const timeout = setTimeout(() => {
                finish(new Error("Tiempo de espera de cámara agotado"));
            }, 20000);

            cleanupAR = () => {
                finish(new Error("Visor cancelado"));
            };

            window.addEventListener("camera-error", onError);
            window.addEventListener("camera-init", onReady);

            container.appendChild(currentScene);
        });

        document.getElementById("btn-mode-ar")
            .setAttribute("aria-pressed", "true");

        document.getElementById("btn-mode-3d")
            .setAttribute("aria-pressed", "false");
    }

    // Liberación de recursos y cámara.
    async function close() {

        if (cleanupAR) {
            cleanupAR();
            cleanupAR = null;
        }

        if (scene) {
            scene.pause();

            // Detener el stream administrado por AR.js.
            const arSystem = scene.systems?.arjs;
            const source = arSystem?._arSession?.arSource;

            const stream = source?.domElement?.srcObject;

            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        }

        const video = cameraVideo ||
            document.getElementById("arjs-video");

        if (video) {
            if (video.srcObject) {
                video.srcObject.getTracks().forEach(track => {
                    track.stop();
                });

                video.srcObject = null;
            }

            video.pause();
            video.remove();
        }

        if (scene) {
            scene.remove();
            scene = null;
        }

        if (modelViewer) {
            modelViewer.remove();
            modelViewer = null;
        }

        cameraVideo = null;

        container.replaceChildren();
    }

    return {
        open3D,
        openAR,
        close
    };
}

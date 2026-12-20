const TASKS_VISION_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/+esm';
const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm';
const HAND_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

const PALM_FRAMES = 8;
const FIST_FRAMES = 8;
const ARM_FRAMES = 10;
const ARM_COOLDOWN_MS = 3000;

function distance(a, b) {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y,
    (a.z || 0) - (b.z || 0),
  );
}

function countExtendedFingers(landmarks) {
  if (!landmarks || landmarks.length < 21) return 0;

  const pairs = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ];

  return pairs.reduce((count, [tipIndex, pipIndex]) => {
    const tip = landmarks[tipIndex];
    const pip = landmarks[pipIndex];
    const wrist = landmarks[0];
    return distance(tip, wrist) > distance(pip, wrist) * 0.97
      ? count + 1
      : count;
  }, 0);
}

function classifyHand(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;

  const wrist = landmarks[0];
  const extendedFingerCount = countExtendedFingers(landmarks);

  if (extendedFingerCount >= 4) return 'palm';

  const fingertipsClose =
    [8, 12, 16, 20].every((index) => distance(landmarks[index], wrist) < 0.34);

  if (fingersClosedLandmarkState(landmarks) && fingertipsClose) return 'fist';

  return null;
}

function fingersClosedLandmarkState(landmarks) {
  return [8, 12, 16, 20].every((tipIndex) => {
    const pipIndex = tipIndex - 2;
    const tip = landmarks[tipIndex];
    const pip = landmarks[pipIndex];
    const wrist = landmarks[0];
    return distance(tip, wrist) <= distance(pip, wrist) * 1.03;
  });
}

function isArmRaised(landmarks) {
  if (!landmarks || landmarks.length < 17) return false;

  const arms = [
    [11, 13, 15],
    [12, 14, 16],
  ];

  return arms.some(([shoulderIndex, elbowIndex, wristIndex]) => {
    const shoulder = landmarks[shoulderIndex];
    const elbow = landmarks[elbowIndex];
    const wrist = landmarks[wristIndex];

    if (
      shoulder.visibility < 0.5 ||
      elbow.visibility < 0.5 ||
      wrist.visibility < 0.5
    ) {
      return false;
    }

    return wrist.y < shoulder.y - 0.08 &&
      wrist.y < elbow.y - 0.03;
  });
}

export function initVisionSensor(dispatchEvent, updateSensorStatus, options = {}) {
  let mediaStream = null;
  let video = null;
  let handLandmarker = null;
  let poseLandmarker = null;
  let animationFrame = null;
  let running = false;
  let starting = false;
  let pausedRequested = false;

  let palmFrames = 0;
  let fistFrames = 0;
  let armFrames = 0;
  let palmLatched = false;
  let fistLatched = false;
  let armLatched = false;
  let lastArmEventAt = 0;

  function resetGestures() {
    palmFrames = 0;
    fistFrames = 0;
    armFrames = 0;
    palmLatched = false;
    fistLatched = false;
    armLatched = false;
    lastArmEventAt = 0;
  }

  function stopCapture() {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }

    if (mediaStream) {
      for (const track of mediaStream.getTracks()) track.stop();
      mediaStream = null;
    }

    if (video) {
      video.pause();
      video.srcObject = null;
      video.style.opacity = '0';
    }
  }

  async function loadLandmarkers() {
    if (handLandmarker && poseLandmarker) return;

    const { FilesetResolver, HandLandmarker, PoseLandmarker } =
      await import(TASKS_VISION_CDN);
    const vision = await FilesetResolver.forVisionTasks(WASM_CDN);

    const [hands, pose] = await Promise.all([
      HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_MODEL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }),
      PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: POSE_MODEL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }),
    ]);

    handLandmarker = hands;
    poseLandmarker = pose;
  }

  function createVideo() {
    if (!video) {
      video = options.previewElement instanceof HTMLVideoElement
        ? options.previewElement
        : document.createElement('video');
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      if (!options.previewElement) {
        video.setAttribute('aria-hidden', 'true');
        video.style.display = 'none';
        document.body.appendChild(video);
      }
    }
    return video;
  }

  function processHands(handResult) {
    let palmInFrame = false;
    let fistInFrame = false;

    for (const landmarks of handResult.landmarks || []) {
      const gesture = classifyHand(landmarks);
      if (gesture === 'palm') palmInFrame = true;
      if (gesture === 'fist') fistInFrame = true;
    }

    if (palmInFrame) {
      palmFrames += 1;
    } else {
      palmFrames = 0;
      palmLatched = false;
    }

    if (palmFrames >= PALM_FRAMES && !palmLatched) {
      palmLatched = true;
      palmFrames = 0;
      dispatchEvent('CONFIRM_AR', 'hand');
    }

    if (fistInFrame) {
      fistFrames += 1;
    } else {
      fistFrames = 0;
      fistLatched = false;
    }

    if (fistFrames >= FIST_FRAMES && !fistLatched) {
      fistLatched = true;
      fistFrames = 0;
      dispatchEvent('PAUSE_SENSORS', 'hand');
    }
  }

  function processPose(poseResult) {
    const armRaised = Boolean(
      poseResult.landmarks &&
      poseResult.landmarks.some((landmarks) => isArmRaised(landmarks)),
    );

    if (armRaised) {
      armFrames += 1;
    } else {
      armFrames = 0;
      armLatched = false;
    }

    if (armFrames >= ARM_FRAMES && !armLatched) {
      const now = performance.now();
      if (now - lastArmEventAt >= ARM_COOLDOWN_MS) {
        armLatched = true;
        armFrames = 0;
        lastArmEventAt = now;
        dispatchEvent('SHOW_HELP', 'pose');
      }
    }
  }

  function startDetectionLoop() {
    const detectFrame = () => {
      if (!running || !video || video.readyState < 2) {
        animationFrame = requestAnimationFrame(detectFrame);
        return;
      }

      try {
        const timestamp = performance.now();
        const handResult = handLandmarker.detectForVideo(video, timestamp);
        const poseResult = poseLandmarker.detectForVideo(video, timestamp);
        processHands(handResult);
        processPose(poseResult);
      } catch (error) {
        updateSensorStatus('vision', 'error', 'Error al analizar la cámara');
        stopCapture();
        running = false;
        return;
      }

      animationFrame = requestAnimationFrame(detectFrame);
    };

    animationFrame = requestAnimationFrame(detectFrame);
  }

  async function start() {
    if (running) return;
    if (starting) return;

    starting = true;
    pausedRequested = false;
    resetGestures();

    try {
      await loadLandmarkers();
      if (pausedRequested) return;

      const captureVideo = createVideo();
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      if (pausedRequested) {
        stopCapture();
        return;
      }

      captureVideo.srcObject = mediaStream;
      captureVideo.style.opacity = '0';
      await captureVideo.play();

      if (captureVideo.readyState < 2) {
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error('La cámara no produjo imagen')),
            8000,
          );

          captureVideo.onloadeddata = () => {
            clearTimeout(timeout);
            captureVideo.onloadeddata = null;
            resolve();
          };

          captureVideo.onerror = () => {
            clearTimeout(timeout);
            captureVideo.onerror = null;
            reject(new Error('No se pudo reproducir la cámara'));
          };
        });
      }

      if (pausedRequested) {
        stopCapture();
        return;
      }

      await new Promise((resolve, reject) => {
        if (typeof captureVideo.requestVideoFrameCallback === 'function') {
          const timeout = setTimeout(
            () => reject(new Error('La cámara no produjo un fotograma visible')),
            8000,
          );

          captureVideo.requestVideoFrameCallback(() => {
            clearTimeout(timeout);
            resolve();
          });
        } else {
          resolve();
        }
      });

      if (pausedRequested) {
        stopCapture();
        return;
      }

      captureVideo.style.opacity = '1';
      running = true;
      updateSensorStatus('vision', 'active', 'Cámara activa');
      startDetectionLoop();
    } catch (error) {
      stopCapture();
      running = false;

      if (
        error &&
        (error.name === 'NotAllowedError' ||
          error.name === 'PermissionDeniedError')
      ) {
        updateSensorStatus('vision', 'denied', 'Cámara bloqueada');
      } else if (error && error.name === 'NotFoundError') {
        updateSensorStatus('vision', 'error', 'No se encontró una cámara');
      } else {
        updateSensorStatus(
          'vision',
          'error',
          error?.message ? `Cámara: ${error.message}` : 'No se pudo iniciar la cámara',
        );
      }
    } finally {
      starting = false;
    }
  }

  async function pause() {
    pausedRequested = true;
    running = false;
    stopCapture();
    resetGestures();
    updateSensorStatus('vision', 'paused', 'Cámara pausada');
  }

  updateSensorStatus('vision', 'off', '');

  return {
    start,
    pause,
  };
}

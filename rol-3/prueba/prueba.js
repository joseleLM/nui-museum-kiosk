import { initVoiceSensor } from './voiceSensor.js';
import { initVisionSensor } from '../js/visionSensor.js';
import { logEvent, exportCSV } from './qa.js';

const pieces = [
  {
    title: 'Stegosaurus',
    era: 'Jurásico tardío · Herbívoro',
    description: 'Dos filas de placas recorrían su espalda. Al final de la cola tenía largas púas que podía utilizar para defenderse. Aunque las placas son lo primero que llama la atención, la cola era su arma más evidente.',
    guide: 'Fíjate en la cola.',
    question: '¿En qué dirección apuntan las púas?',
    color: '#9a8051',
  },
  {
    title: 'Brachiosaurus',
    era: 'Jurásico tardío · Herbívoro',
    description: 'Sus patas delanteras eran más largas que las traseras. Esa diferencia elevaba los hombros y, junto con su largo cuello, le permitía alcanzar hojas a gran altura.',
    guide: 'Fíjate en los hombros.',
    question: 'Si lo miras de lado, ¿hacia dónde se inclina el lomo?',
    color: '#6f866f',
  },
  {
    title: 'Triceratops',
    era: 'Cretácico tardío · Herbívoro',
    description: 'Tenía dos cuernos largos sobre los ojos y uno más corto sobre la nariz. Detrás del cráneo se extendía una gran estructura ósea que cubría parte del cuello. Su boca terminaba en un pico con el que cortaba plantas.',
    guide: 'Fíjate en la cabeza.',
    question: '¿Puedes localizar los tres cuernos y el borde de la gola ósea?',
    color: '#7b8a58',
  },
  {
    title: 'Tyrannosaurus rex',
    era: 'Cretácico tardío · Carnívoro',
    description: 'Caminaba sobre dos patas y utilizaba la larga cola para equilibrar el cuerpo. Sus mandíbulas alojaban dientes gruesos y curvados. A diferencia del Triceratops, tenía los dientes en la parte delantera de la boca en lugar de un pico.',
    guide: 'Fíjate en la silueta.',
    question: '¿Qué parte del cuerpo se prolonga por detrás de las patas para compensar el peso de la cabeza?',
    color: '#9d7042',
  },
];

const elements = {
  pieceIndex: document.querySelector('#piece-index'),
  pieceTitle: document.querySelector('#piece-title'),
  pieceEra: document.querySelector('#piece-era'),
  pieceDescription: document.querySelector('#piece-description'),
  pieceGuide: document.querySelector('#piece-guide'),
  pieceVisual: document.querySelector('#piece-visual'),
  model: document.querySelector('#model'),
  viewerModel: document.querySelector('#viewer-model'),
  viewerTitle: document.querySelector('#viewer-title'),
  viewerEra: document.querySelector('#viewer-era'),
  viewerDescription: document.querySelector('#viewer-description'),
  voiceStatus: document.querySelector('#voice-status'),
  visionStatus: document.querySelector('#vision-status'),
  eventToast: document.querySelector('#event-toast'),
  cameraPreview: document.querySelector('#camera-preview'),
  cameraPlaceholder: document.querySelector('#camera-placeholder'),
  helpDialog: document.querySelector('#help-dialog'),
  viewerDialog: document.querySelector('#viewer-dialog'),
  resumeButton: document.querySelector('#resume-sensors'),
};

let currentIndex = 0;
let resting = false;
let viewerOpen = false;
let voiceWasActive = false;
let visionWasActive = false;
let modelRotation = 0;
let toastTimer = null;

function showToast(message) {
  elements.eventToast.textContent = message;
  elements.eventToast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.eventToast.classList.remove('visible'), 2200);
}

function updateSensorStatus(sensor, status, message = '') {
  const target = sensor === 'voice'
    ? elements.voiceStatus
    : elements.visionStatus;
  target.textContent = status;
  target.title = message;

  if (sensor === 'vision') {
    const cameraRunning = status === 'active';
    elements.cameraPlaceholder.classList.toggle('hidden', cameraRunning);
  }

  if (message) showToast(`${sensor}: ${message}`);
}

function getAcceptedEventLabel(eventName) {
  return {
    NEXT: 'Siguiente ficha',
    PREV: 'Ficha anterior',
    SHOW_HELP: 'Ayuda abierta',
    CONFIRM_AR: 'Visor abierto',
    PAUSE_SENSORS: 'Sensores pausados',
    AR_ANCHOR: 'Marcador Hiro detectado',
  }[eventName] || eventName;
}

function dispatchEvent(eventName, source) {
  if (resting && eventName !== 'PAUSE_SENSORS') return;

  let accepted = true;

  switch (eventName) {
    case 'NEXT':
      if (viewerOpen) accepted = false;
      else movePiece(1);
      break;
    case 'PREV':
      if (viewerOpen) accepted = false;
      else movePiece(-1);
      break;
    case 'SHOW_HELP':
      if (!viewerOpen && !elements.helpDialog.open) elements.helpDialog.showModal();
      else accepted = false;
      break;
    case 'CONFIRM_AR':
      openViewer();
      break;
    case 'PAUSE_SENSORS':
      pauseSensors();
      break;
    case 'AR_ANCHOR':
      if (!viewerOpen) accepted = false;
      else showToast('Marcador Hiro · modelo y datos alineados');
      break;
    default:
      accepted = false;
  }

  if (accepted) {
    logEvent(eventName, source);
    showToast(`${getAcceptedEventLabel(eventName)} · ${source}`);
  }
}

function movePiece(direction) {
  currentIndex = (currentIndex + direction + pieces.length) % pieces.length;
  renderPiece();
}

function renderPiece() {
  const piece = pieces[currentIndex];
  elements.pieceIndex.textContent = `PIEZA ${currentIndex + 1} / ${pieces.length}`;
  elements.pieceTitle.textContent = piece.title;
  elements.pieceEra.textContent = piece.era;
  elements.pieceDescription.textContent = piece.description;
  elements.pieceGuide.textContent = `${piece.guide} ${piece.question}`;
  elements.model.style.setProperty('--model-color', piece.color);
  elements.viewerModel.style.setProperty('--model-color', piece.color);
  elements.viewerTitle.textContent = piece.title;
  elements.viewerEra.textContent = piece.era;
  elements.viewerDescription.textContent = piece.description;
  modelRotation = 0;
  elements.model.style.transform = 'rotateY(0deg)';
  elements.viewerModel.style.transform = 'rotateY(0deg)';
}

async function openViewer() {
  if (viewerOpen) return;

  voiceWasActive = elements.voiceStatus.textContent === 'active';
  visionWasActive = elements.visionStatus.textContent === 'active';

  if (voiceWasActive) await voice.pause();
  if (visionWasActive) await vision.pause();

  viewerOpen = true;
  elements.viewerTitle.textContent = pieces[currentIndex].title;
  elements.viewerEra.textContent = pieces[currentIndex].era;
  elements.viewerDescription.textContent = pieces[currentIndex].description;
  elements.viewerModel.style.setProperty('--model-color', pieces[currentIndex].color);
  elements.viewerDialog.showModal();
}

async function closeViewer() {
  if (!viewerOpen) return;
  elements.viewerDialog.close();
  viewerOpen = false;

  if (resting) return;
  if (visionWasActive) await vision.start();
  if (voiceWasActive) await voice.start();
}

async function pauseSensors() {
  resting = true;
  voiceWasActive = elements.voiceStatus.textContent === 'active';
  visionWasActive = elements.visionStatus.textContent === 'active';
  await Promise.all([voice.pause(), vision.pause()]);
  elements.resumeButton.hidden = false;
  showToast('Modo reposo activado');
}

async function resumeSensors() {
  resting = false;
  elements.resumeButton.hidden = true;
  await Promise.all([voice.start(), vision.start()]);
  showToast('Sensores reanudados');
}

async function startExperience() {
  resting = false;
  elements.resumeButton.hidden = true;
  await Promise.all([voice.start(), vision.start()]);
  showToast('Experiencia iniciada');
}

function rotateModel(delta) {
  modelRotation += delta;
  elements.viewerModel.style.transform = `rotateY(${modelRotation}deg)`;
  elements.model.style.transform = `rotateY(${modelRotation}deg)`;
}

const voice = initVoiceSensor(dispatchEvent, updateSensorStatus);
const vision = initVisionSensor(dispatchEvent, updateSensorStatus, {
  previewElement: elements.cameraPreview,
});

document.querySelector('#start-sensors').addEventListener('click', startExperience);
document.querySelector('#pause-sensors').addEventListener('click', pauseSensors);
elements.resumeButton.addEventListener('click', resumeSensors);
document.querySelector('#prev-button').addEventListener('click', () => dispatchEvent('PREV', 'gui'));
document.querySelector('#next-button').addEventListener('click', () => dispatchEvent('NEXT', 'gui'));
document.querySelector('#open-viewer').addEventListener('click', () => dispatchEvent('CONFIRM_AR', 'gui'));
document.querySelector('#menu-button').addEventListener('click', () => dispatchEvent('SHOW_HELP', 'gui'));
document.querySelector('#close-help').addEventListener('click', () => elements.helpDialog.close());
document.querySelector('#close-viewer').addEventListener('click', closeViewer);
document.querySelector('#export-button').addEventListener('click', exportCSV);
document.querySelector('#rotate-left').addEventListener('click', () => rotateModel(-30));
document.querySelector('#rotate-right').addEventListener('click', () => rotateModel(30));
document.querySelector('#simulate-ar').addEventListener('click', () => dispatchEvent('AR_ANCHOR', 'ar'));

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => dispatchEvent(button.dataset.action, 'gui'));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') dispatchEvent('NEXT', 'keyboard');
  if (event.key === 'ArrowLeft') dispatchEvent('PREV', 'keyboard');
  if (event.key.toLowerCase() === 'h') dispatchEvent('SHOW_HELP', 'keyboard');
  if (event.key === 'Escape') {
    if (elements.viewerDialog.open) closeViewer();
    else if (elements.helpDialog.open) elements.helpDialog.close();
  }
});

renderPiece();

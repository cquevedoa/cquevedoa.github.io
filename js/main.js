import * as THREE from 'three';
import { createRoom } from './scene/room.js';
import { createCharacter } from './scene/character.js';
import { createRubiksCube } from './scene/rubiks.js';
import { createAmbientAudio } from './audio.js';

// ============================================================================
// INICIALIZACIÓN DEL RENDERER WEBGL A PANTALLA COMPLETA
// ============================================================================
const canvasWrap = document.getElementById('scene-wrap');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
canvasWrap.appendChild(renderer.domElement);

const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c1b30');
scene.fog = new THREE.Fog('#0b192d', 6.5, 13.5);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 30);

// ============================================================================
// CONSTRUCCIÓN DE LA HABITACIÓN, SUJETO Y LOS 5 ELEMENTOS INTERACTIVOS
// ============================================================================
const room = createRoom(scene, maxAnisotropy);
const character = createCharacter(scene, maxAnisotropy);
const rubiks = createRubiksCube(scene, room.plinthTopCenter);
const audio = createAmbientAudio();

const INTERACTIVE_IDS = ['notebook', 'headphones', 'backpack', 'rubiks', 'smartphone'];
const ITEM_LABELS = {
  notebook: 'Notebook CQ',
  headphones: 'Auriculares',
  backpack: 'Mochila táctica',
  rubiks: 'Cubo de Rubik',
  smartphone: 'Smartphone',
};

// ============================================================================
// CÁMARA FIJA DENTRO DE LA HABITACIÓN (SIN ORBITCONTROLS) + ENFOQUE SUAVE
// ============================================================================
function getCameraTargetFor(focusId, aspect) {
  const isCompact = aspect < 0.92;
  const isVeryNarrow = aspect < 0.62;

  if (!focusId) {
    if (isVeryNarrow) {
      return {
        pos: new THREE.Vector3(0.14, 1.18, 4.10),
        look: new THREE.Vector3(0.16, 0.94, 0.0),
        fov: 55,
      };
    }
    if (isCompact) {
      return {
        pos: new THREE.Vector3(0.08, 1.20, 3.65),
        look: new THREE.Vector3(0.10, 0.96, 0.0),
        fov: 49,
      };
    }
    return {
      pos: new THREE.Vector3(0.0, 1.18, 3.32),
      look: new THREE.Vector3(0.06, 0.94, 0.0),
      fov: 45,
    };
  }

  switch (focusId) {
    case 'headphones':
      return isCompact
        ? { pos: new THREE.Vector3(0.03, 1.62, 1.48), look: new THREE.Vector3(0.0, 1.43, 0.14), fov: 43 }
        : { pos: new THREE.Vector3(0.24, 1.64, 1.12), look: new THREE.Vector3(0.12, 1.56, 0.14), fov: 38 };

    case 'backpack':
      return isCompact
        ? { pos: new THREE.Vector3(0.18, 1.26, 1.82), look: new THREE.Vector3(0.0, 1.02, 0.08), fov: 44 }
        : { pos: new THREE.Vector3(0.48, 1.28, 1.44), look: new THREE.Vector3(0.20, 1.16, 0.06), fov: 40 };

    case 'notebook':
      return isCompact
        ? { pos: new THREE.Vector3(-0.26, 0.98, 1.52), look: new THREE.Vector3(-0.24, 0.78, 0.34), fov: 43 }
        : { pos: new THREE.Vector3(-0.08, 1.02, 1.24), look: new THREE.Vector3(-0.08, 0.94, 0.34), fov: 39 };

    case 'smartphone':
      return isCompact
        ? { pos: new THREE.Vector3(0.22, 1.06, 1.32), look: new THREE.Vector3(0.22, 0.88, 0.38), fov: 43 }
        : { pos: new THREE.Vector3(0.36, 1.09, 1.04), look: new THREE.Vector3(0.34, 1.03, 0.38), fov: 38 };

    case 'rubiks':
      return isCompact
        ? { pos: new THREE.Vector3(0.70, 1.16, 0.74), look: new THREE.Vector3(0.80, 0.76, -0.20), fov: 44 }
        : { pos: new THREE.Vector3(0.68, 1.12, 0.56), look: new THREE.Vector3(0.95, 0.88, -0.20), fov: 40 };

    default:
      return getCameraTargetFor(null, aspect);
  }
}

const initialCam = getCameraTargetFor(null, window.innerWidth / window.innerHeight);
camera.fov = initialCam.fov;
camera.position.copy(initialCam.pos);
camera.lookAt(initialCam.look);
camera.updateProjectionMatrix();

const camState = {
  currentPos: initialCam.pos.clone(),
  currentLook: initialCam.look.clone(),
  currentFov: initialCam.fov,
};

let activeFocus = null;
let hoveredId = null;
const pointer = { x: 0, y: 0, ndc: new THREE.Vector2(-99, -99), inside: false };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// ============================================================================
// RAYCASTING DIRECTO SOBRE LOS 5 ELEMENTOS 3D
// ============================================================================
const raycaster = new THREE.Raycaster();
const interactiveRoots = [
  character.groups.headphones,
  character.groups.backpack,
  character.groups.notebook,
  character.groups.smartphone,
  rubiks.root,
];

function pickInteractiveId(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer.ndc, camera);

  const hits = raycaster.intersectObjects(interactiveRoots, true);
  for (const hit of hits) {
    if (hit.object.userData.interactiveId) {
      return hit.object.userData.interactiveId;
    }
  }
  return null;
}

function updateHover(nextId) {
  if (hoveredId === nextId) return;
  hoveredId = nextId;
  renderer.domElement.style.cursor = hoveredId ? 'pointer' : 'default';
  character.setHoverItem(hoveredId);
  rubiks.setHover(hoveredId === 'rubiks');

  // Resaltar pin correspondiente
  hotspotButtons.forEach((btn, id) => {
    btn.classList.toggle('is-hovered', id === hoveredId);
  });
}

renderer.domElement.addEventListener('pointermove', (e) => {
  pointer.inside = true;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (e.clientY / window.innerHeight) * 2 - 1;

  if (e.pointerType === 'mouse') {
    const hitId = pickInteractiveId(e.clientX, e.clientY);
    updateHover(hitId);
  }
});

renderer.domElement.addEventListener('pointerleave', () => {
  pointer.inside = false;
  updateHover(null);
});

let downPos = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  downPos = null;
  if (dist > 10) return;

  const hitId = pickInteractiveId(e.clientX, e.clientY);
  if (hitId) {
    if (hitId === 'rubiks' && activeFocus === 'rubiks') {
      // Si ya estamos enfocados en el cubo de Rubik, cada clic gira una cara en vivo
      rubiks.twistRandom(0.28);
      audio.playClick(660);
      return;
    }
    focusItem(hitId);
  } else if (activeFocus) {
    // Clic fuera en el fondo de la habitación regresa a la vista general
    focusItem(null);
  }
});

// ============================================================================
// MARCADORES 3D PROYECTADOS (HOTSPOTS) Y PANELES DE INTERFAZ
// ============================================================================
const hotspotsLayer = document.getElementById('hotspots-layer');
const hotspotButtons = new Map();

for (const id of INTERACTIVE_IDS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hotspot';
  btn.dataset.item = id;
  btn.setAttribute('aria-label', `Explorar ${ITEM_LABELS[id]}`);
  btn.innerHTML = `<span class="hotspot-dot" aria-hidden="true"></span><span class="hotspot-tag">${ITEM_LABELS[id]}</span>`;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    focusItem(id);
  });
  btn.addEventListener('mouseenter', () => updateHover(id));
  btn.addEventListener('mouseleave', () => updateHover(null));
  hotspotsLayer.appendChild(btn);
  hotspotButtons.set(id, btn);
}

const dockBtns = [...document.querySelectorAll('.dock-btn[data-focus]')];
const panelOverlay = document.getElementById('detail-panel');
const panelCards = [...document.querySelectorAll('.detail-card[data-card]')];
const closePanelBtn = document.getElementById('close-panel-btn');
const returnRoomBtn = document.getElementById('return-room-btn');
const roomHint = document.getElementById('room-hint');
const soundQuickBtn = document.getElementById('sound-quick-btn');
const contactQuickBtn = document.getElementById('contact-quick-btn');

function focusItem(id, immediate = false) {
  if (!immediate && activeFocus === id) {
    // Si hace clic en el mismo botón del dock, vuelve a la habitación
    activeFocus = null;
  } else {
    activeFocus = id;
  }

  audio.playClick(activeFocus ? 600 : 420);
  character.setFocusMode(activeFocus, immediate);
  rubiks.setFocused(activeFocus === 'rubiks');
  if (immediate) {
    const snap = getCameraTargetFor(activeFocus, window.innerWidth / window.innerHeight);
    camState.currentPos.copy(snap.pos);
    camState.currentLook.copy(snap.look);
    camState.currentFov = snap.fov;
    camera.fov = snap.fov;
    camera.position.copy(snap.pos);
    camera.lookAt(snap.look);
    camera.updateProjectionMatrix();
  }

  // Mostrar u ocultar tarjetas de detalle
  const hasFocus = Boolean(activeFocus);
  panelOverlay.hidden = !hasFocus;
  panelOverlay.classList.toggle('is-open', hasFocus);
  hotspotsLayer.classList.toggle('is-dimmed', hasFocus);
  if (roomHint) roomHint.classList.toggle('is-hidden', hasFocus);
  if (returnRoomBtn) returnRoomBtn.hidden = !hasFocus;

  panelCards.forEach((card) => {
    const match = card.dataset.card === activeFocus;
    card.hidden = !match;
  });

  dockBtns.forEach((btn) => {
    const match = btn.dataset.focus === activeFocus;
    btn.classList.toggle('is-active', match);
    btn.setAttribute('aria-pressed', String(match));
  });

  if (activeFocus === 'smartphone') {
    const nameInput = document.getElementById('f-name');
    if (nameInput && window.innerWidth > 768) {
      setTimeout(() => nameInput.focus({ preventScroll: true }), 260);
    }
  }
}

dockBtns.forEach((btn) => {
  btn.addEventListener('click', () => focusItem(btn.dataset.focus));
});

closePanelBtn?.addEventListener('click', () => focusItem(null));
returnRoomBtn?.addEventListener('click', () => focusItem(null));

contactQuickBtn?.addEventListener('click', () => {
  if (activeFocus !== 'smartphone') focusItem('smartphone');
});

// Atajos de teclado (1-5 y Escape)
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') {
      document.activeElement.blur();
      focusItem(null);
    }
    return;
  }
  if (e.key === 'Escape' && activeFocus) {
    focusItem(null);
  } else if (e.key >= '1' && e.key <= '5') {
    focusItem(INTERACTIVE_IDS[Number(e.key) - 1]);
  }
});

// ============================================================================
// CONTROLES ESPECÍFICOS DE AURICULARES (AUDIO AMBIENTAL + LED RGB)
// ============================================================================
const audioModeBtns = [...document.querySelectorAll('[data-audio-mode]')];
const ledBtns = [...document.querySelectorAll('[data-led-color]')];

function syncAudioUI() {
  const mode = audio.getMode();
  const isOn = mode !== 'off';
  audioModeBtns.forEach((b) => {
    const active = b.dataset.audioMode === mode;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  if (soundQuickBtn) {
    soundQuickBtn.classList.toggle('is-active', isOn);
    soundQuickBtn.setAttribute('aria-pressed', String(isOn));
    soundQuickBtn.setAttribute('aria-label', isOn ? 'Silenciar ambiente' : 'Activar audio ambiente');
  }
}

audioModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.setMode(btn.dataset.audioMode);
    syncAudioUI();
  });
});

soundQuickBtn?.addEventListener('click', () => {
  audio.toggle();
  syncAudioUI();
});

ledBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const hex = btn.dataset.ledColor;
    character.setRgbColor(hex);
    ledBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    audio.playClick(720);
  });
});
syncAudioUI();

// ============================================================================
// CONTROLES ESPECÍFICOS DEL CUBO DE RUBIK 3D
// ============================================================================
const rubikTwistBtn = document.getElementById('rubik-twist-btn');
const rubikScrambleBtn = document.getElementById('rubik-scramble-btn');
const rubikSolveBtn = document.getElementById('rubik-solve-btn');
const rubikStatusEl = document.getElementById('rubik-status');

rubiks.setOnStateChange(({ scrambledMoves, isBusy }) => {
  if (rubikStatusEl) {
    if (isBusy) {
      rubikStatusEl.textContent = 'Rotando capa…';
    } else if (scrambledMoves === 0) {
      rubikStatusEl.textContent = 'Estado: Resuelto';
    } else {
      rubikStatusEl.textContent = `Estado: ${scrambledMoves} ${scrambledMoves === 1 ? 'movimiento' : 'movimientos'} aplicados`;
    }
  }
  if (rubikSolveBtn) {
    rubikSolveBtn.disabled = scrambledMoves === 0 && !isBusy;
  }
});

rubikTwistBtn?.addEventListener('click', () => {
  rubiks.twistRandom(0.26);
  audio.playClick(640);
});
rubikScrambleBtn?.addEventListener('click', () => {
  rubiks.scramble(7);
  audio.playClick(520);
});
rubikSolveBtn?.addEventListener('click', () => {
  rubiks.solve();
  audio.playClick(780);
});

// ============================================================================
// FORMULARIO DE CONTACTO REAL (INTEGRADO EN EL SMARTPHONE)
// ============================================================================
const form = document.getElementById('contact-form');
if (form) {
  const status = document.getElementById('form-status');
  const submitBtn = form.querySelector('[type=submit]');
  const label = submitBtn.querySelector('.btn-label');
  const fields = [...form.querySelectorAll('input[required], textarea[required]')];

  const errText = (f) => {
    const v = f.validity;
    if (v.valueMissing) return 'Completá este campo.';
    if (v.typeMismatch || v.patternMismatch) return 'Ingresá un email válido.';
    if (v.tooShort) return `Escribí al menos ${f.minLength} caracteres.`;
    return 'Revisá este campo.';
  };
  const showErr = (f) => {
    const bad = !f.validity.valid;
    f.setAttribute('aria-invalid', String(bad));
    const el = document.getElementById('err-' + f.id.slice(2));
    if (el) el.textContent = bad ? errText(f) : '';
  };
  const clearErrs = () =>
    fields.forEach((f) => {
      f.removeAttribute('aria-invalid');
      const el = document.getElementById('err-' + f.id.slice(2));
      if (el) el.textContent = '';
    });
  const setStatus = (msg, kind) => {
    status.textContent = msg;
    status.className = 'status' + (kind ? ' ' + kind : '');
  };
  const setBusy = (busy) => {
    submitBtn.disabled = busy;
    label.textContent = busy ? 'Enviando…' : 'Enviar mensaje';
  };

  fields.forEach((f) => {
    f.addEventListener('blur', () => {
      if (f.value) showErr(f);
    });
    f.addEventListener('input', () => {
      if (f.getAttribute('aria-invalid') === 'true') showErr(f);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('', '');
    fields.forEach(showErr);
    const firstBad = fields.find((f) => !f.validity.valid);
    if (firstBad) {
      firstBad.focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    if (data.website) {
      form.reset();
      setStatus('¡Gracias! Tu mensaje fue enviado.', 'ok');
      return;
    }

    const endpoint = form.dataset.endpoint;
    if (!endpoint) {
      setStatus('El formulario todavía no está configurado. Podés escribirme por LinkedIn.', 'fail');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ name: data.name, email: data.email, message: data.message }),
      });
      if (!res.ok) throw new Error(res.status);
      const result = await res.json().catch(() => null);
      if (result && result.ok === false) throw new Error(result.error || 'error');
      form.reset();
      clearErrs();
      setStatus('¡Gracias! Recibí tu mensaje y te respondo a la brevedad.', 'ok');
    } catch (_) {
      setStatus('No se pudo enviar el mensaje. Probá de nuevo o escribime por LinkedIn.', 'fail');
    } finally {
      setBusy(false);
    }
  });
}

// ============================================================================
// PROYECCIÓN 3D -> 2D DE LOS HOTSPOTS Y BUCLE DE ANIMACIÓN
// ============================================================================
const projVec = new THREE.Vector3();
const targetPosVec = new THREE.Vector3();
const targetLookVec = new THREE.Vector3();

function updateHotspots() {
  const w = window.innerWidth;
  const h = window.innerHeight;

  for (const id of INTERACTIVE_IDS) {
    const btn = hotspotButtons.get(id);
    if (!btn) continue;

    if (id === 'rubiks') {
      rubiks.getWorldPosition(projVec);
      projVec.y += 0.13;
    } else {
      character.getAnchorWorldPosition(id, projVec);
    }

    projVec.project(camera);
    const visible = projVec.z < 1 && projVec.x > -0.96 && projVec.x < 0.96 && projVec.y > -0.92 && projVec.y < 0.92;
    if (!visible) {
      btn.style.opacity = '0';
      btn.style.pointerEvents = 'none';
      continue;
    }

    const sx = (projVec.x * 0.5 + 0.5) * w;
    const sy = (-projVec.y * 0.5 + 0.5) * h;
    const alignLeft = sx > w * 0.62 || (id === 'notebook' && sx > 155);
    btn.classList.toggle('align-left', alignLeft);
    btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    btn.style.opacity = '';
    btn.style.pointerEvents = '';
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Soporte para parámetro de URL ?focus=notebook|headphones|backpack|rubiks|smartphone
{
  const params = new URLSearchParams(window.location.search);
  const initialFocus = params.get('focus');
  if (initialFocus && INTERACTIVE_IDS.includes(initialFocus)) {
    focusItem(initialFocus, true);
  }
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const aspect = window.innerWidth / window.innerHeight;
  const target = getCameraTargetFor(activeFocus, aspect);

  // Paralaje sutil con el cursor (la habitación nunca se gira como un diorama; siempre estás adentro)
  const allowParallax = !reducedMotion.matches && pointer.inside;
  const pScale = activeFocus ? 0.025 : 0.11;
  const px = allowParallax ? pointer.x * pScale : 0;
  const py = allowParallax ? -pointer.y * pScale * 0.45 : 0;

  targetPosVec.copy(target.pos);
  targetPosVec.x += px;
  targetPosVec.y += py;
  targetLookVec.copy(target.look);

  const ease = Math.min(1, dt * (reducedMotion.matches ? 16 : 4.8));
  camState.currentPos.lerp(targetPosVec, ease);
  camState.currentLook.lerp(targetLookVec, ease);
  camState.currentFov += (target.fov - camState.currentFov) * ease;

  camera.position.copy(camState.currentPos);
  if (Math.abs(camera.fov - camState.currentFov) > 0.01) {
    camera.fov = camState.currentFov;
    camera.updateProjectionMatrix();
  }
  camera.lookAt(camState.currentLook);

  // Actualizar animaciones del personaje y del cubo de Rubik
  character.update(dt, elapsed, allowParallax ? pointer.x : 0, allowParallax ? pointer.y : 0, activeFocus);
  rubiks.update(dt, elapsed);

  renderer.render(scene, camera);
  updateHotspots();
}

animate();

// ============================================================================
// PIE DE AÑO + SERVICE WORKER
// ============================================================================
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

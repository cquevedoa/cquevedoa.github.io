import * as THREE from 'three';
import { createRoom } from './scene/room.js';
import {
  createOpenNotebook,
  createTacticalBackpack,
  createInteractiveSmartphone,
} from './scene/objects.js';
import { createRubiksCube } from './scene/rubiks.js';
import { createAmbientAudio } from './audio.js';

const LINKEDIN_URL = 'https://bit.ly/cquevedoa-in';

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

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 30);

// ============================================================================
// HABITACIÓN LIMPIA + 4 ELEMENTOS 3D PROTAGONISTAS
// ============================================================================
createRoom(scene, maxAnisotropy);
const audio = createAmbientAudio();

const stageAnchor = new THREE.Group();
stageAnchor.name = 'ShowcaseStage';
scene.add(stageAnchor);

// Sombra sutil proyectada en el piso debajo del objeto flotante
const floorShadowCanvas = document.createElement('canvas');
floorShadowCanvas.width = 128;
floorShadowCanvas.height = 128;
{
  const sCtx = floorShadowCanvas.getContext('2d');
  const g = sCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(3, 8, 18, 0.56)');
  g.addColorStop(0.55, 'rgba(3, 8, 18, 0.24)');
  g.addColorStop(1, 'rgba(3, 8, 18, 0)');
  sCtx.fillStyle = g;
  sCtx.fillRect(0, 0, 128, 128);
}
const floorShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(1.15, 1.15),
  new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(floorShadowCanvas),
    transparent: true,
    depthWrite: false,
  })
);
floorShadow.rotation.x = -Math.PI * 0.5;
floorShadow.position.set(-0.08, 0.004, 0.24);
scene.add(floorShadow);

const notebookObj = createOpenNotebook(maxAnisotropy);
const rubiksObj = createRubiksCube();
const backpackObj = createTacticalBackpack(maxAnisotropy);
const phoneObj = createInteractiveSmartphone(maxAnisotropy);

const SECTIONS = ['about', 'skills', 'services', 'contact'];
const SECTION_ITEMS = {
  about: {
    obj: notebookObj,
    scale: 1.0,
    hint: 'Arrastrá para rotar la notebook 360° y ver el logo CQ en la tapa',
  },
  skills: {
    obj: rubiksObj,
    scale: 1.0,
    hint: 'Arrastrá para rotar el cubo · Clic sobre el cubo para girar una capa',
  },
  services: {
    obj: backpackObj,
    scale: 1.0,
    hint: 'Arrastrá para rotar la mochila táctica 360°',
  },
  contact: {
    obj: phoneObj,
    scale: 1.0,
    hint: 'Arrastrá para rotar el teléfono · Tocá Email o LinkedIn en pantalla',
  },
};

const itemStates = {};
for (const key of SECTIONS) {
  const entry = SECTION_ITEMS[key];
  const holder = new THREE.Group();
  holder.add(entry.obj.root);
  holder.visible = key === 'about';
  holder.scale.setScalar(key === 'about' ? 1 : 0.001);
  stageAnchor.add(holder);

  const defRot = entry.obj.defaultRotation || { x: 0.1, y: -0.35 };
  itemStates[key] = {
    holder,
    scale: key === 'about' ? 1 : 0,
    rotX: defRot.x,
    rotY: defRot.y,
    targetRotX: defRot.x,
    targetRotY: defRot.y,
    velX: 0,
    velY: 0,
  };
  holder.rotation.set(defRot.x, defRot.y, 0);
}

let activeSection = 'about';
let notebookViewSide = 'front';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// ============================================================================
// CÁMARA FIJA DENTRO DE LA HABITACIÓN (RESPONSIVE DESKTOP / MÓVIL)
// ============================================================================
function getCameraLayout(aspect) {
  const isMobile = aspect < 0.88;
  if (isMobile) {
    return {
      camPos: new THREE.Vector3(0.0, 1.18, 2.38),
      camLook: new THREE.Vector3(0.0, 0.90, 0.0),
      fov: 48,
      stagePos: new THREE.Vector3(0.0, 1.24, 0.22),
      shadowX: 0.0,
    };
  }
  return {
    camPos: new THREE.Vector3(0.0, 1.22, 2.26),
    camLook: new THREE.Vector3(0.28, 1.14, 0.0),
    fov: 42,
    stagePos: new THREE.Vector3(-0.08, 1.16, 0.24),
    shadowX: -0.08,
  };
}

let layout = getCameraLayout(window.innerWidth / window.innerHeight);
camera.fov = layout.fov;
camera.position.copy(layout.camPos);
camera.lookAt(layout.camLook);
camera.updateProjectionMatrix();
stageAnchor.position.copy(layout.stagePos);
floorShadow.position.x = layout.shadowX;

const camCurrentPos = layout.camPos.clone();
const camCurrentLook = layout.camLook.clone();

// ============================================================================
// INTERACCIÓN 3D: ARRASTRAR PARA ROTAR EL OBJETO + CLICS EN CUBO Y TELÉFONO
// ============================================================================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const pointerNorm = { x: 0, y: 0, inside: false };

const drag = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  moved: 0,
};

function updateNdc(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
}

function hitTestPhoneAction(clientX, clientY) {
  if (activeSection !== 'contact') return null;
  updateNdc(clientX, clientY);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(phoneObj.actionMeshes, false);
  return hits.length > 0 ? hits[0].object.userData.phoneAction : null;
}

function hitTestRubiks(clientX, clientY) {
  if (activeSection !== 'skills') return false;
  updateNdc(clientX, clientY);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObject(rubiksObj.root, true).length > 0;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  drag.active = true;
  drag.pointerId = e.pointerId;
  drag.startX = e.clientX;
  drag.startY = e.clientY;
  drag.lastX = e.clientX;
  drag.lastY = e.clientY;
  drag.moved = 0;
  renderer.domElement.setPointerCapture(e.pointerId);
  renderer.domElement.classList.add('is-grabbing');
});

renderer.domElement.addEventListener('pointermove', (e) => {
  pointerNorm.inside = true;
  pointerNorm.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNorm.y = (e.clientY / window.innerHeight) * 2 - 1;

  if (drag.active && e.pointerId === drag.pointerId) {
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.moved += Math.hypot(dx, dy);

    const st = itemStates[activeSection];
    st.targetRotY += dx * 0.0105;
    st.targetRotX = Math.max(-0.95, Math.min(0.95, st.targetRotX + dy * 0.0085));
    st.velY = dx * 0.003;
    st.velX = dy * 0.002;
    return;
  }

  if (e.pointerType === 'mouse') {
    const phoneAct = hitTestPhoneAction(e.clientX, e.clientY);
    phoneObj.setHoveredAction(phoneAct);
    if (phoneAct) {
      renderer.domElement.style.cursor = 'pointer';
    } else if (hitTestRubiks(e.clientX, e.clientY)) {
      renderer.domElement.style.cursor = 'pointer';
    } else {
      renderer.domElement.style.cursor = 'grab';
    }
  }
});

function endDrag(e) {
  if (!drag.active || (e.pointerId !== undefined && e.pointerId !== drag.pointerId)) return;
  drag.active = false;
  renderer.domElement.classList.remove('is-grabbing');

  if (drag.moved < 8 && e.clientX !== undefined) {
    // Clic limpio sin arrastrar
    if (activeSection === 'skills' && hitTestRubiks(e.clientX, e.clientY)) {
      rubiksObj.twistRandom(0.26);
      audio.playClick(640);
    } else if (activeSection === 'contact') {
      const action = hitTestPhoneAction(e.clientX, e.clientY);
      if (action === 'linkedin') {
        audio.playClick(700);
        window.open(LINKEDIN_URL, '_blank', 'noopener,noreferrer');
      } else if (action === 'mail') {
        audio.playClick(620);
        setContactFormOpen(true);
      }
    }
  }
}

renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);
renderer.domElement.addEventListener('pointerleave', () => {
  pointerNorm.inside = false;
  phoneObj.setHoveredAction(null);
});

// ============================================================================
// NAVEGACIÓN ENTRE SECCIONES (SOBRE MÍ · SKILLS · SERVICIOS · CONTACTO)
// ============================================================================
const dockBtns = [...document.querySelectorAll('.dock-btn[data-section]')];
const panelCards = [...document.querySelectorAll('.detail-card[data-card]')];
const hintEl = document.getElementById('room-hint');
const soundQuickBtn = document.getElementById('sound-quick-btn');
const contactQuickBtn = document.getElementById('contact-quick-btn');
const flipNotebookBtn = document.getElementById('flip-notebook-btn');

const contactFormWrap = document.getElementById('contact-form-wrap');
const openMailFormBtn = document.getElementById('open-mail-form-btn');
const closeMailFormBtn = document.getElementById('close-mail-form-btn');

function setContactFormOpen(open) {
  if (!contactFormWrap) return;
  contactFormWrap.hidden = !open;
  if (openMailFormBtn) {
    openMailFormBtn.setAttribute('aria-expanded', String(open));
    openMailFormBtn.classList.toggle('is-active', open);
  }
  if (open) {
    const nameInput = document.getElementById('f-name');
    if (nameInput && window.innerWidth > 768) {
      setTimeout(() => nameInput.focus({ preventScroll: true }), 120);
    }
  }
}

openMailFormBtn?.addEventListener('click', () => {
  const isHidden = contactFormWrap?.hidden ?? true;
  setContactFormOpen(isHidden);
  audio.playClick(600);
});

closeMailFormBtn?.addEventListener('click', () => {
  setContactFormOpen(false);
  audio.playClick(460);
});

function setSection(sectionId, { silent = false, immediate = false } = {}) {
  if (!SECTIONS.includes(sectionId)) return;
  const changed = activeSection !== sectionId;
  activeSection = sectionId;

  if (!silent && changed) {
    audio.playClick(580);
  }

  // Reiniciar suavemente la orientación del elemento entrante para que siempre se vea bien encuadrado
  const st = itemStates[sectionId];
  const defRot = SECTION_ITEMS[sectionId].obj.defaultRotation;
  st.targetRotX = defRot.x;
  st.targetRotY = defRot.y;
  st.velX = 0;
  st.velY = 0;
  if (sectionId === 'about') {
    notebookViewSide = 'front';
    if (flipNotebookBtn) flipNotebookBtn.textContent = 'Ver tapa con logo CQ ↻';
  }
  if (sectionId !== 'contact') {
    setContactFormOpen(false);
  }

  if (immediate) {
    for (const key of SECTIONS) {
      const s = itemStates[key];
      const on = key === sectionId;
      s.scale = on ? 1 : 0;
      s.holder.visible = on;
      s.holder.scale.setScalar(on ? 1 : 0.001);
      s.rotX = s.targetRotX;
      s.rotY = s.targetRotY;
      s.holder.rotation.set(s.rotX, s.rotY, 0);
    }
  }

  panelCards.forEach((card) => {
    card.hidden = card.dataset.card !== sectionId;
  });

  dockBtns.forEach((btn) => {
    const match = btn.dataset.section === sectionId;
    btn.classList.toggle('is-active', match);
    btn.setAttribute('aria-pressed', String(match));
  });

  if (hintEl) {
    hintEl.textContent = SECTION_ITEMS[sectionId].hint;
  }
}

dockBtns.forEach((btn) => {
  btn.addEventListener('click', () => setSection(btn.dataset.section));
});

contactQuickBtn?.addEventListener('click', () => {
  setSection('contact');
});

document.getElementById('about-contact-btn')?.addEventListener('click', () => {
  setSection('contact');
  setContactFormOpen(true);
});

flipNotebookBtn?.addEventListener('click', () => {
  notebookViewSide = notebookViewSide === 'front' ? 'back' : 'front';
  const preset = notebookObj.setPresetAngle(notebookViewSide);
  const st = itemStates.about;
  st.targetRotX = preset.x;
  st.targetRotY = preset.y;
  st.velX = 0;
  st.velY = 0;
  flipNotebookBtn.textContent =
    notebookViewSide === 'back' ? 'Ver pantalla abierta ↻' : 'Ver tapa con logo CQ ↻';
  audio.playClick(660);
});

// Atajos de teclado (1-4)
document.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') {
      document.activeElement.blur();
      setContactFormOpen(false);
    }
    return;
  }
  if (e.key >= '1' && e.key <= '4') {
    setSection(SECTIONS[Number(e.key) - 1]);
  }
});

// ============================================================================
// CONTROLES DEL CUBO DE RUBIK INTERACTIVO (SKILLS)
// ============================================================================
const rubikTwistBtn = document.getElementById('rubik-twist-btn');
const rubikScrambleBtn = document.getElementById('rubik-scramble-btn');
const rubikSolveBtn = document.getElementById('rubik-solve-btn');
const rubikStatusEl = document.getElementById('rubik-status');

rubiksObj.setOnStateChange(({ scrambledMoves, isBusy }) => {
  if (rubikStatusEl) {
    if (isBusy) {
      rubikStatusEl.textContent = 'Rotando capa…';
    } else if (scrambledMoves === 0) {
      rubikStatusEl.textContent = 'Cubo resuelto';
    } else {
      rubikStatusEl.textContent = `${scrambledMoves} ${scrambledMoves === 1 ? 'movimiento' : 'movimientos'}`;
    }
  }
  if (rubikSolveBtn) {
    rubikSolveBtn.disabled = scrambledMoves === 0 && !isBusy;
  }
});

rubikTwistBtn?.addEventListener('click', () => {
  rubiksObj.twistRandom(0.26);
  audio.playClick(640);
});
rubikScrambleBtn?.addEventListener('click', () => {
  rubiksObj.scramble(7);
  audio.playClick(520);
});
rubikSolveBtn?.addEventListener('click', () => {
  rubiksObj.solve();
  audio.playClick(780);
});

// ============================================================================
// AUDIO AMBIENTE OPCIONAL
// ============================================================================
function syncAudioUI() {
  const isOn = audio.getMode() !== 'off';
  if (soundQuickBtn) {
    soundQuickBtn.classList.toggle('is-active', isOn);
    soundQuickBtn.setAttribute('aria-pressed', String(isOn));
    soundQuickBtn.setAttribute('aria-label', isOn ? 'Silenciar ambiente' : 'Activar audio ambiente');
  }
}

soundQuickBtn?.addEventListener('click', () => {
  audio.toggle();
  syncAudioUI();
});
syncAudioUI();

// ============================================================================
// FORMULARIO DE CONTACTO REAL (GOOGLE APPS SCRIPT)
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
// SOPORTE DE URL (?section=about|skills|services|contact&form=1&side=back)
// ============================================================================
{
  const params = new URLSearchParams(window.location.search);
  const paramSection = params.get('section') || params.get('focus');
  const aliasMap = {
    about: 'about',
    notebook: 'about',
    skills: 'skills',
    rubiks: 'skills',
    services: 'services',
    backpack: 'services',
    contact: 'contact',
    smartphone: 'contact',
  };
  const initial = aliasMap[paramSection] || 'about';
  setSection(initial, { silent: true, immediate: true });
  if (initial === 'about' && params.get('side') === 'back') {
    notebookViewSide = 'back';
    const preset = notebookObj.setPresetAngle('back');
    itemStates.about.rotX = itemStates.about.targetRotX = preset.x;
    itemStates.about.rotY = itemStates.about.targetRotY = preset.y;
    itemStates.about.holder.rotation.set(preset.x, preset.y, 0);
  }
  if (initial === 'contact' && params.get('form') === '1') {
    setContactFormOpen(true);
  }
}

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  layout = getCameraLayout(aspect);
  camera.aspect = aspect;
  camera.fov = layout.fov;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// BUCLE DE ANIMACIÓN
// ============================================================================
const clock = new THREE.Clock();
const targetCamPos = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // Paralaje mínimo dentro de la habitación fija
  const allowMotion = !reducedMotion.matches;
  const px = allowMotion && pointerNorm.inside && !drag.active ? pointerNorm.x * 0.06 : 0;
  const py = allowMotion && pointerNorm.inside && !drag.active ? -pointerNorm.y * 0.03 : 0;

  targetCamPos.copy(layout.camPos);
  targetCamPos.x += px;
  targetCamPos.y += py;

  const camEase = Math.min(1, dt * 5.5);
  camCurrentPos.lerp(targetCamPos, camEase);
  camCurrentLook.lerp(layout.camLook, camEase);
  camera.position.copy(camCurrentPos);
  camera.lookAt(camCurrentLook);

  // Posición suave del escenario + levitación sutil
  const floatY = allowMotion ? Math.sin(elapsed * 1.45) * 0.016 : 0;
  stageAnchor.position.x += (layout.stagePos.x - stageAnchor.position.x) * camEase;
  stageAnchor.position.y += (layout.stagePos.y + floatY - stageAnchor.position.y) * camEase;
  stageAnchor.position.z += (layout.stagePos.z - stageAnchor.position.z) * camEase;
  floorShadow.position.x = stageAnchor.position.x;

  // Transiciones de escala e inercia de rotación de cada elemento
  const swapEase = Math.min(1, dt * (allowMotion ? 9.5 : 24));
  const rotEase = Math.min(1, dt * 11);

  for (const key of SECTIONS) {
    const st = itemStates[key];
    const isActive = key === activeSection;
    const targetScale = isActive ? SECTION_ITEMS[key].scale : 0;
    st.scale += (targetScale - st.scale) * swapEase;

    if (st.scale < 0.008) {
      st.holder.visible = false;
      continue;
    }

    st.holder.visible = true;
    st.holder.scale.setScalar(st.scale);

    // Inercia suave al soltar el arrastre
    if (isActive && !drag.active) {
      st.targetRotY += st.velY;
      st.targetRotX = Math.max(-0.95, Math.min(0.95, st.targetRotX + st.velX));
      st.velY *= Math.pow(0.08, dt);
      st.velX *= Math.pow(0.08, dt);
    }

    st.rotX += (st.targetRotX - st.rotX) * rotEase;
    st.rotY += (st.targetRotY - st.rotY) * rotEase;
    st.holder.rotation.set(st.rotX, st.rotY, 0);
  }

  rubiksObj.update(dt);
  phoneObj.update(dt);

  renderer.render(scene, camera);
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

import * as THREE from 'three';
import { createPixelCharacter } from './character.js';
import { SPRITE_HEIGHT } from './pixelArtData.js';
import { OUTFITS, getOutfitIndexForDate } from './outfits.js';

const container = document.getElementById('canvas-container');

// Crisp 2D WebGL Renderer (no tone mapping so pixel colors match the illustration 1:1)
const renderer = new THREE.WebGLRenderer({
  antialias: false,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Pure 2D Orthographic Scene
const scene = new THREE.Scene();

const BASE_FRUSTUM_HEIGHT = SPRITE_HEIGHT * 2.76;

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -20, 20);
camera.position.set(0, SPRITE_HEIGHT * 0.485, 10);

function updateCameraProjection() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  const frustumH = BASE_FRUSTUM_HEIGHT;
  const frustumW = frustumH * aspect;

  camera.left = -frustumW / 2;
  camera.right = frustumW / 2;
  camera.top = frustumH / 2;
  camera.bottom = -frustumH / 2;
  camera.updateProjectionMatrix();
}
updateCameraProjection();

// Build exact 2D Pixel-Art Character
const character = createPixelCharacter();
scene.add(character.group);

// Automatic monthly outfit selection (21st of previous month through 20th)
const params = new URLSearchParams(window.location.search);
let activeOutfitIndex = getOutfitIndexForDate();

const paramOutfit = params.get('outfit')?.toLowerCase();
const paramMonth = parseInt(params.get('month'), 10);
if (paramOutfit) {
  const idx = OUTFITS.findIndex((o) => o.id === paramOutfit);
  if (idx >= 0) activeOutfitIndex = idx;
} else if (!Number.isNaN(paramMonth)) {
  const idx = OUTFITS.findIndex((o) => o.month === paramMonth);
  if (idx >= 0) activeOutfitIndex = idx;
}

character.applyOutfit(OUTFITS[activeOutfitIndex]);

// Subtle entrance animation
let introProgress = 0;
character.group.scale.setScalar(0.95);

// Theme toggle (light = photochromic tinted lenses, dark = clear transparent lenses)
let isDark = false;
function applyTheme(dark, instant = false) {
  isDark = dark;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  character.setDarkMode(dark, instant);
}

// Accurate world-space pointer tracking for 360° eye gaze
const pointerWorld = new THREE.Vector3();

window.addEventListener('pointermove', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  pointerWorld.set(nx, ny, 0).unproject(camera);
  character.setPointerWorld(pointerWorld.x, pointerWorld.y);
});

document.addEventListener('mouseleave', () => {
  character.clearPointer();
});

window.addEventListener('blur', () => {
  character.clearPointer();
});

// Wire dark mode toggle
const themeBtn = document.getElementById('btn-theme');
themeBtn?.addEventListener('click', () => {
  applyTheme(!isDark);
  themeBtn.classList.toggle('is-active', isDark);
  themeBtn.setAttribute('aria-pressed', String(isDark));
});

// Optional URL param (?theme=dark)
if (params.get('theme') === 'dark') {
  applyTheme(true, true);
  themeBtn?.classList.add('is-active');
  themeBtn?.setAttribute('aria-pressed', 'true');
}

// Resize handling
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCameraProjection();
});

// Main animation loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (introProgress < 1) {
    introProgress = Math.min(1, introProgress + dt * 3.0);
    const ease = 1 - Math.pow(1 - introProgress, 3);
    character.group.scale.setScalar(0.95 + 0.05 * ease);
  }

  character.update(dt);
  renderer.render(scene, camera);
}

animate();

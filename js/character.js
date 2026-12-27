import * as THREE from 'three';
import { SPRITE_WIDTH, SPRITE_HEIGHT, PALETTE, SPRITE_ROWS } from './pixelArtData.js';

const COLOR_TINTED_SKIN = new THREE.Color(PALETTE.f);
const COLOR_LENS_TINT = new THREE.Color(PALETTE.e);
const COLOR_BLINK_LINE = new THREE.Color(PALETTE.b);
const COLOR_TINTED_SCLERA = new THREE.Color(PALETTE.o);
const COLOR_PUPIL_DARK = new THREE.Color(PALETTE.a);
const COLOR_PUPIL_MID = new THREE.Color(PALETTE.b);
const COLOR_GLINT = new THREE.Color(PALETTE.p);

// Exact eye sockets behind the tinted sunglasses in sprite coordinates (top-left origin).
// Both eyes are 10px wide with a 4px pupil so horizontal shifts [-3..+3] stay perfectly parallel.
const LEFT_EYE = { x0: 36, x1: 45, y0: 40, y1: 48, pupilX: 39, pupilW: 4, pupilColor: COLOR_PUPIL_MID };
const RIGHT_EYE = { x0: 58, x1: 67, y0: 40, y1: 48, pupilX: 61, pupilW: 4, pupilColor: COLOR_PUPIL_DARK };

function isShadowPixel(y, ch) {
  return ch === 'x' && y >= 202;
}

function isInEye(x, y, eye) {
  return x >= eye.x0 && x <= eye.x1 && y >= eye.y0 && y <= eye.y1;
}

/**
 * Builds the exact 2D pixel-art character in Three.js using flat InstancedMesh pixel quads.
 * Every pixel matches the original illustration 1:1 with zero seams, supporting subtle
 * idle animations (breathing, blinking, and full 2D eye-tracking).
 */
export function createPixelCharacter() {
  const group = new THREE.Group();
  group.name = 'PixelCharacter2D';

  const centerX = (SPRITE_WIDTH - 1) / 2;
  const footY = 204;

  // World-space midpoint between the two eyes for accurate 360° pointer tracking
  const eyeCenterSx =
    (LEFT_EYE.pupilX + LEFT_EYE.pupilW / 2 + RIGHT_EYE.pupilX + RIGHT_EYE.pupilW / 2) / 2;
  const eyeCenterSy = 44.5;
  const eyeWorldX = eyeCenterSx - centerX;
  const eyeWorldY = footY - eyeCenterSy;

  const charPixels = [];
  const shadowPixels = [];

  for (let sy = 0; sy < SPRITE_HEIGHT; sy++) {
    const row = SPRITE_ROWS[sy];
    for (let sx = 0; sx < SPRITE_WIDTH; sx++) {
      const ch = row[sx];
      if (ch === '.') continue;

      const baseX = sx - centerX;
      const baseY = footY - sy;
      const color = new THREE.Color(PALETTE[ch]);

      const entry = {
        sx,
        sy,
        baseX,
        baseY,
        color,
        isGlint: ch === 'g' || ch === 'p',
        eyeSide: isInEye(sx, sy, LEFT_EYE) ? 'left' : isInEye(sx, sy, RIGHT_EYE) ? 'right' : null,
      };

      if (isShadowPixel(sy, ch)) {
        shadowPixels.push(entry);
      } else {
        charPixels.push(entry);
      }
    }
  }

  // Slight overlap (1.03) prevents any sub-pixel hairline gaps across transforms
  const pixelGeo = new THREE.PlaneGeometry(1.03, 1.03);

  const shadowMat = new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity: 1,
  });
  const shadowMesh = new THREE.InstancedMesh(pixelGeo, shadowMat, shadowPixels.length);
  shadowMesh.name = 'GroundShadow2D';
  shadowMesh.position.z = -0.05;

  const charMat = new THREE.MeshBasicMaterial({
    toneMapped: false,
  });
  const charMesh = new THREE.InstancedMesh(pixelGeo, charMat, charPixels.length);
  charMesh.name = 'CharacterPixels2D';

  const dummy = new THREE.Object3D();

  for (let i = 0; i < shadowPixels.length; i++) {
    const p = shadowPixels[i];
    dummy.position.set(p.baseX, p.baseY, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    shadowMesh.setMatrixAt(i, dummy.matrix);
    shadowMesh.setColorAt(i, p.color);
  }
  shadowMesh.instanceMatrix.needsUpdate = true;
  if (shadowMesh.instanceColor) shadowMesh.instanceColor.needsUpdate = true;

  for (let i = 0; i < charPixels.length; i++) {
    const p = charPixels[i];
    dummy.position.set(p.baseX, p.baseY, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    charMesh.setMatrixAt(i, dummy.matrix);
    charMesh.setColorAt(i, p.color);
  }
  charMesh.instanceMatrix.needsUpdate = true;
  if (charMesh.instanceColor) charMesh.instanceColor.needsUpdate = true;

  group.add(shadowMesh);
  group.add(charMesh);

  const state = {
    time: 0,
    targetGazeX: 0,
    targetGazeY: 0,
    gazeX: 0,
    gazeY: 0,
    pupilShiftX: 0,
    pupilShiftY: 0,
    blinkTimer: 2.8,
    blinkProgress: 0,
    isBlinking: false,
  };

  function setPointerWorld(worldX, worldY) {
    const dx = worldX - eyeWorldX;
    const dy = worldY - eyeWorldY;
    const dist = Math.hypot(dx, dy);
    const deadzone = 10;
    const maxRange = 85;
    const strength = THREE.MathUtils.clamp((dist - deadzone) / maxRange, 0, 1);
    if (strength <= 0) {
      state.targetGazeX = 0;
      state.targetGazeY = 0;
      return;
    }
    const invDist = 1 / dist;
    state.targetGazeX = dx * invDist * strength;
    state.targetGazeY = dy * invDist * strength; // +1 = up, -1 = down
  }

  function clearPointer() {
    state.targetGazeX = 0;
    state.targetGazeY = 0;
  }

  function setDarkMode(dark) {
    shadowMat.opacity = dark ? 0.24 : 1.0;
  }

  let lastEyeState = '';
  const tempColor = new THREE.Color();

  function setEyeColor(index, baseColor, isGlint, isPupil) {
    if (isGlint) {
      tempColor.copy(baseColor).lerp(COLOR_GLINT, isPupil ? 0.12 : 0.22);
      charMesh.setColorAt(index, tempColor);
    } else {
      charMesh.setColorAt(index, baseColor);
    }
  }

  function updateEyes(isBlinking, shiftX, shiftY) {
    const sig = `${isBlinking ? 1 : 0}_${shiftX}_${shiftY}`;
    if (sig === lastEyeState) return;
    lastEyeState = sig;

    // Vertical eyelid & pupil layout for shiftY in [-2 (up) .. +2 (down)]
    let lidY0 = 41;
    let lidY1 = 42;
    let openY0 = 43;
    let openY1 = 46;
    let py0 = 43;
    let py1 = 46;

    if (shiftY <= -2) {
      lidY0 = 40;
      lidY1 = 40;
      openY0 = 41;
      openY1 = 46;
      py0 = 41;
      py1 = 43;
    } else if (shiftY === -1) {
      lidY0 = 41;
      lidY1 = 41;
      openY0 = 42;
      openY1 = 46;
      py0 = 42;
      py1 = 44;
    } else if (shiftY === 1) {
      lidY0 = 42;
      lidY1 = 43;
      openY0 = 44;
      openY1 = 47;
      py0 = 45;
      py1 = 47;
    } else if (shiftY >= 2) {
      lidY0 = 43;
      lidY1 = 43;
      openY0 = 44;
      openY1 = 48;
      py0 = 46;
      py1 = 48;
    }

    for (let i = 0; i < charPixels.length; i++) {
      const p = charPixels[i];
      if (!p.eyeSide) continue;

      if (isBlinking) {
        if (p.sy <= 40) {
          setEyeColor(i, COLOR_LENS_TINT, p.isGlint, false);
        } else if (p.sy <= 44) {
          setEyeColor(i, COLOR_TINTED_SKIN, p.isGlint, false);
        } else if (p.sy <= 46) {
          setEyeColor(i, COLOR_BLINK_LINE, p.isGlint, true);
        } else {
          charMesh.setColorAt(i, p.color);
        }
        continue;
      }

      if (shiftX === 0 && shiftY === 0) {
        charMesh.setColorAt(i, p.color);
        continue;
      }

      const eye = p.eyeSide === 'left' ? LEFT_EYE : RIGHT_EYE;
      const px0 = THREE.MathUtils.clamp(eye.pupilX + shiftX, eye.x0, eye.x1 - eye.pupilW + 1);
      const px1 = px0 + eye.pupilW - 1;

      if (p.sy < lidY0) {
        setEyeColor(i, p.sy <= 40 ? COLOR_LENS_TINT : COLOR_TINTED_SKIN, p.isGlint, false);
      } else if (p.sy >= lidY0 && p.sy <= lidY1) {
        const inLid =
          (p.sx >= eye.x0 + 1 && p.sx <= eye.x1 - 1) ||
          (p.sx === eye.x0 && shiftX < 0) ||
          (p.sx === eye.x1 && shiftX > 0);
        setEyeColor(i, inLid ? COLOR_BLINK_LINE : COLOR_LENS_TINT, p.isGlint, inLid);
      } else if (p.sy >= openY0 && p.sy <= openY1) {
        const inPupil = p.sx >= px0 && p.sx <= px1 && p.sy >= py0 && p.sy <= py1;
        setEyeColor(i, inPupil ? eye.pupilColor : COLOR_TINTED_SCLERA, p.isGlint, inPupil);
      } else {
        charMesh.setColorAt(i, p.color);
      }
    }

    if (charMesh.instanceColor) charMesh.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    const safeDt = Math.min(dt, 0.05);
    state.time += safeDt;
    const t = state.time;

    // Smoothly track gaze toward pointer so fast movements step naturally through pixels
    const follow = Math.min(1, safeDt * 18);
    state.gazeX = THREE.MathUtils.lerp(state.gazeX, state.targetGazeX, follow);
    state.gazeY = THREE.MathUtils.lerp(state.gazeY, state.targetGazeY, follow);

    // Natural blinking
    state.blinkTimer -= safeDt;
    if (state.blinkTimer <= 0) {
      state.blinkProgress += safeDt * 9.0;
      state.isBlinking = state.blinkProgress < 0.85;
      if (state.blinkProgress >= 1.0) {
        state.blinkProgress = 0;
        state.isBlinking = false;
        state.blinkTimer = 2.6 + Math.random() * 3.4;
      }
    }

    // Crisp 2D pixel shifts: X in [-3..+3], Y in [-2 (up) .. +2 (down)]
    state.pupilShiftX = THREE.MathUtils.clamp(Math.round(state.gazeX * 3.4), -3, 3);
    state.pupilShiftY = THREE.MathUtils.clamp(Math.round(-state.gazeY * 2.5), -2, 2);

    updateEyes(state.isBlinking, state.pupilShiftX, state.pupilShiftY);

    // Continuous, seam-free 2D idle animation
    const breath = Math.sin(t * 2.3);
    const globalScaleY = 1 + breath * 0.0085;
    const globalScaleX = 1 - breath * 0.0035;
    const globalTilt = state.gazeX * 0.014;

    const cosT = Math.cos(globalTilt);
    const sinT = Math.sin(globalTilt);

    for (let i = 0; i < charPixels.length; i++) {
      const p = charPixels[i];
      let px = p.baseX * globalScaleX;
      let py = p.baseY * globalScaleY;

      // Gentle whole-body tilt around feet
      if (Math.abs(globalTilt) > 0.0001) {
        const rx = px * cosT - py * sinT;
        const ry = px * sinT + py * cosT;
        px = rx;
        py = ry;
      }

      dummy.position.set(px, py, 0);
      dummy.rotation.set(0, 0, globalTilt);
      dummy.scale.set(globalScaleX, globalScaleY, 1);
      dummy.updateMatrix();
      charMesh.setMatrixAt(i, dummy.matrix);
    }

    charMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    state,
    setPointerWorld,
    clearPointer,
    setDarkMode,
    update,
  };
}

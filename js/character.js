import * as THREE from 'three';
import { SPRITE_WIDTH, SPRITE_HEIGHT, PALETTE, SPRITE_ROWS } from './pixelArtData.js';

const COLOR_TINTED_SKIN = new THREE.Color(PALETTE.f);
const COLOR_CLEAR_SKIN = new THREE.Color(PALETTE.j);
const COLOR_LENS_TINT = new THREE.Color(PALETTE.e);
const COLOR_BLINK_LINE = new THREE.Color(PALETTE.b);
const COLOR_TINTED_SCLERA = new THREE.Color(PALETTE.o);
const COLOR_CLEAR_SCLERA = new THREE.Color(PALETTE.v);
const COLOR_PUPIL_DARK = new THREE.Color(PALETTE.a);
const COLOR_PUPIL_MID = new THREE.Color(PALETTE.b);
const COLOR_TINTED_GLINT = new THREE.Color(PALETTE.p);
const COLOR_CLEAR_GLINT = new THREE.Color('#e8f0f8');
const COLOR_LIGHT_AMBIENT = new THREE.Color('#ffffff');
const COLOR_DARK_AMBIENT = new THREE.Color('#b8c3d9');

// Exact eye sockets behind the photochromic glasses in sprite coordinates (top-left origin).
// Both eyes are 10px wide with a 4px pupil so horizontal shifts [-3..+3] stay perfectly parallel.
const LEFT_EYE = { x0: 36, x1: 45, y0: 40, y1: 48, pupilX: 39, pupilW: 4, pupilColor: COLOR_PUPIL_MID };
const RIGHT_EYE = { x0: 58, x1: 67, y0: 40, y1: 48, pupilX: 61, pupilW: 4, pupilColor: COLOR_PUPIL_DARK };

function isShadowPixel(y, ch) {
  return ch === 'x' && y >= 202;
}

function isInEye(x, y, eye) {
  return x >= eye.x0 && x <= eye.x1 && y >= eye.y0 && y <= eye.y1;
}

function isInLens(x, y) {
  // Left lens glass interior (inside dark frame)
  if (y >= 39 && y <= 48 && x >= 31 && x <= 47) return true;
  if (y >= 49 && y <= 50 && x >= 33 && x <= 47) return true;
  // Right lens glass interior (stopping before hair/temple at x >= 70)
  if (y >= 39 && y <= 48 && x >= 58 && x <= 69) return true;
  if (y >= 49 && y <= 50 && x >= 59 && x <= 69) return true;
  return false;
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

  // Shared geometry & materials reused across outfit swaps
  // Slight overlap (1.03) prevents any sub-pixel hairline gaps across transforms
  const pixelGeo = new THREE.PlaneGeometry(1.03, 1.03);
  const shadowMat = new THREE.MeshBasicMaterial({
    toneMapped: false,
    transparent: true,
    opacity: 1,
  });
  const charMat = new THREE.MeshBasicMaterial({
    toneMapped: false,
  });

  const dummy = new THREE.Object3D();

  let charPixels = [];
  let shadowPixels = [];
  let charMesh = null;
  let shadowMesh = null;
  let activeRowsSignature = null;

  function buildMeshes(rowsOverride, extraPalette) {
    if (shadowMesh) {
      group.remove(shadowMesh);
      shadowMesh.dispose();
    }
    if (charMesh) {
      group.remove(charMesh);
      charMesh.dispose();
    }

    const mergedPalette = extraPalette ? { ...PALETTE, ...extraPalette } : PALETTE;
    charPixels = [];
    shadowPixels = [];

    for (let sy = 0; sy < SPRITE_HEIGHT; sy++) {
      const row = (rowsOverride && rowsOverride[sy]) || SPRITE_ROWS[sy];
      for (let sx = 0; sx < SPRITE_WIDTH; sx++) {
        const ch = row[sx];
        if (ch === '.') continue;

        const baseX = sx - centerX;
        const baseY = footY - sy;
        const color = new THREE.Color(mergedPalette[ch]);

        const inLens = isInLens(sx, sy);
        const eyeSide = isInEye(sx, sy, LEFT_EYE) ? 'left' : isInEye(sx, sy, RIGHT_EYE) ? 'right' : null;
        let clearLensColor = null;
        if (inLens && !eyeSide) {
          if (ch === 'a' || ch === 'b' || ch === 't' || ch === 'm') {
            clearLensColor = color.clone();
          } else {
            clearLensColor = COLOR_CLEAR_SKIN.clone();
            if (ch === 'g' || ch === 'p' || ch === 'o') {
              clearLensColor.lerp(COLOR_CLEAR_GLINT, 0.14);
            }
          }
        }

        const entry = {
          sx,
          sy,
          ch,
          baseX,
          baseY,
          baseColor: color,
          color: color.clone(),
          isGlint: ch === 'g' || ch === 'p',
          inLens,
          clearLensColor,
          eyeSide,
        };

        if (isShadowPixel(sy, ch)) {
          shadowPixels.push(entry);
        } else {
          charPixels.push(entry);
        }
      }
    }

    shadowMesh = new THREE.InstancedMesh(pixelGeo, shadowMat, shadowPixels.length);
    shadowMesh.name = 'GroundShadow2D';
    shadowMesh.position.z = -0.05;

    charMesh = new THREE.InstancedMesh(pixelGeo, charMat, charPixels.length);
    charMesh.name = 'CharacterPixels2D';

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
  }

  buildMeshes(null, null);
  activeRowsSignature = 'base';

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
    // Photochromic lenses: 1 = tinted sunglasses (light mode), 0 = clear transparent (dark mode)
    lensTint: 1,
    targetLensTint: 1,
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

  function setDarkMode(dark, instant = false) {
    shadowMat.opacity = dark ? 0.24 : 1.0;
    state.targetLensTint = dark ? 0 : 1;
    if (instant) {
      state.lensTint = state.targetLensTint;
      charMat.color.copy(COLOR_DARK_AMBIENT).lerp(COLOR_LIGHT_AMBIENT, state.lensTint);
    }
  }

  function applyOutfit(outfit) {
    const nextSig = outfit?.rows ? outfit.id : 'base';
    if (nextSig !== activeRowsSignature) {
      buildMeshes(outfit?.rows || null, outfit?.extraPalette || null);
      activeRowsSignature = nextSig;
    }

    const compiledRecolors = (outfit?.recolors || []).map((rule) => {
      const colorMap = {};
      for (const [key, hex] of Object.entries(rule.map)) {
        colorMap[key] = new THREE.Color(hex);
      }
      return { region: rule.region, colorMap };
    });

    for (let i = 0; i < charPixels.length; i++) {
      const p = charPixels[i];
      let nextColor = p.baseColor;

      for (let r = 0; r < compiledRecolors.length; r++) {
        const { region, colorMap } = compiledRecolors[r];
        const mapped = colorMap[p.ch];
        if (!mapped) continue;
        if (
          !region ||
          (p.sx >= region.x0 && p.sx <= region.x1 && p.sy >= region.y0 && p.sy <= region.y1)
        ) {
          nextColor = mapped;
          break;
        }
      }

      p.color.copy(nextColor);
      charMesh.setColorAt(i, p.color);
    }

    if (charMesh.instanceColor) charMesh.instanceColor.needsUpdate = true;
    // Re-apply current eye/blink/photochromic lens state
    lastEyeState = '';
    updateEyes(state.isBlinking, state.pupilShiftX, state.pupilShiftY, state.lensTint);
  }

  let lastEyeState = '';
  const tempColor = new THREE.Color();
  const clearRestColor = new THREE.Color();
  const curSkin = new THREE.Color();
  const curLensBg = new THREE.Color();
  const curSclera = new THREE.Color();
  const curLid = new THREE.Color();
  const curGlint = new THREE.Color();
  const curPupilLeft = new THREE.Color();

  function setEyeColor(index, baseColor, isGlint, isPupil, lensTint) {
    if (isGlint) {
      const strength = isPupil ? 0.12 * lensTint : THREE.MathUtils.lerp(0.14, 0.22, lensTint);
      tempColor.copy(baseColor).lerp(curGlint, strength);
      charMesh.setColorAt(index, tempColor);
    } else {
      charMesh.setColorAt(index, baseColor);
    }
  }

  function updateEyes(isBlinking, shiftX, shiftY, lensTint) {
    const tintStep = Math.round(lensTint * 100);
    const sig = `${isBlinking ? 1 : 0}_${shiftX}_${shiftY}_${tintStep}`;
    if (sig === lastEyeState) return;
    lastEyeState = sig;

    curSkin.copy(COLOR_CLEAR_SKIN).lerp(COLOR_TINTED_SKIN, lensTint);
    curLensBg.copy(COLOR_CLEAR_SKIN).lerp(COLOR_LENS_TINT, lensTint);
    curSclera.copy(COLOR_CLEAR_SCLERA).lerp(COLOR_TINTED_SCLERA, lensTint);
    curLid.copy(COLOR_PUPIL_DARK).lerp(COLOR_BLINK_LINE, lensTint);
    curGlint.copy(COLOR_CLEAR_GLINT).lerp(COLOR_TINTED_GLINT, lensTint);
    curPupilLeft.copy(COLOR_PUPIL_DARK).lerp(COLOR_PUPIL_MID, lensTint);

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

      // Non-eye glass pixels inside the photochromic lenses
      if (p.inLens && !p.eyeSide) {
        tempColor.copy(p.clearLensColor).lerp(p.color, lensTint);
        charMesh.setColorAt(i, tempColor);
        continue;
      }

      if (!p.eyeSide) continue;

      const eye = p.eyeSide === 'left' ? LEFT_EYE : RIGHT_EYE;
      const pupilCol = p.eyeSide === 'left' ? curPupilLeft : COLOR_PUPIL_DARK;

      if (isBlinking) {
        if (p.sy <= 40) {
          setEyeColor(i, curLensBg, p.isGlint, false, lensTint);
        } else if (p.sy <= 44) {
          setEyeColor(i, curSkin, p.isGlint, false, lensTint);
        } else if (p.sy <= 46) {
          setEyeColor(i, curLid, p.isGlint, true, lensTint);
        } else {
          // Lower cheek inside lens (rows 47..48)
          tempColor.copy(COLOR_CLEAR_SKIN);
          if (p.isGlint) tempColor.lerp(COLOR_CLEAR_GLINT, 0.14);
          tempColor.lerp(p.color, lensTint);
          charMesh.setColorAt(i, tempColor);
        }
        continue;
      }

      if (shiftX === 0 && shiftY === 0) {
        if (lensTint >= 0.999) {
          charMesh.setColorAt(i, p.color);
        } else {
          // Compute crystal-clear resting eye pixel, then lerp with original tinted pixel
          if (p.sy === 40 || p.sy >= 47) {
            clearRestColor.copy(COLOR_CLEAR_SKIN);
            if (p.isGlint) clearRestColor.lerp(COLOR_CLEAR_GLINT, 0.14);
          } else if (p.sy === 41 || p.sy === 42) {
            const inRestLid = p.sx >= eye.x0 + 1 && p.sx <= eye.x1 - 1;
            clearRestColor.copy(inRestLid ? COLOR_PUPIL_DARK : COLOR_CLEAR_SKIN);
          } else {
            // Rows 43..46
            const inRestPupil = p.sx >= eye.pupilX && p.sx < eye.pupilX + eye.pupilW;
            const inRestSclera =
              (p.eyeSide === 'left' && p.sx >= 36 && p.sx <= 44) ||
              (p.eyeSide === 'right' && p.sx >= 59 && p.sx <= 67);
            if (inRestPupil) {
              clearRestColor.copy(COLOR_PUPIL_DARK);
            } else if (inRestSclera) {
              clearRestColor.copy(COLOR_CLEAR_SCLERA);
            } else {
              clearRestColor.copy(COLOR_CLEAR_SKIN);
            }
          }
          tempColor.copy(clearRestColor).lerp(p.color, lensTint);
          charMesh.setColorAt(i, tempColor);
        }
        continue;
      }

      const px0 = THREE.MathUtils.clamp(eye.pupilX + shiftX, eye.x0, eye.x1 - eye.pupilW + 1);
      const px1 = px0 + eye.pupilW - 1;

      if (p.sy < lidY0) {
        setEyeColor(i, p.sy <= 40 ? curLensBg : curSkin, p.isGlint, false, lensTint);
      } else if (p.sy >= lidY0 && p.sy <= lidY1) {
        const inLid =
          (p.sx >= eye.x0 + 1 && p.sx <= eye.x1 - 1) ||
          (p.sx === eye.x0 && shiftX < 0) ||
          (p.sx === eye.x1 && shiftX > 0);
        setEyeColor(i, inLid ? curLid : curLensBg, p.isGlint, inLid, lensTint);
      } else if (p.sy >= openY0 && p.sy <= openY1) {
        const inPupil = p.sx >= px0 && p.sx <= px1 && p.sy >= py0 && p.sy <= py1;
        setEyeColor(i, inPupil ? pupilCol : curSclera, p.isGlint, inPupil, lensTint);
      } else {
        // Lower cheek inside lens (rows below openY1)
        tempColor.copy(COLOR_CLEAR_SKIN);
        if (p.isGlint) tempColor.lerp(COLOR_CLEAR_GLINT, 0.14);
        tempColor.lerp(p.color, lensTint);
        charMesh.setColorAt(i, tempColor);
      }
    }

    if (charMesh.instanceColor) charMesh.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    const safeDt = Math.min(dt, 0.05);
    state.time += safeDt;
    const t = state.time;

    // Smooth photochromic lens fade + ambient night-shadow dimming (~0.35s, matching CSS theme transition)
    if (Math.abs(state.lensTint - state.targetLensTint) > 0.002) {
      state.lensTint = THREE.MathUtils.lerp(state.lensTint, state.targetLensTint, Math.min(1, safeDt * 9));
    } else if (state.lensTint !== state.targetLensTint) {
      state.lensTint = state.targetLensTint;
    }
    charMat.color.copy(COLOR_DARK_AMBIENT).lerp(COLOR_LIGHT_AMBIENT, state.lensTint);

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

    updateEyes(state.isBlinking, state.pupilShiftX, state.pupilShiftY, state.lensTint);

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
    applyOutfit,
    update,
  };
}

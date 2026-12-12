import * as THREE from 'three';

const FACE_COLORS = {
  px: '#005fbf', // +X Azul marca CQ
  nx: '#139b56', // -X Verde
  py: '#f4f6f9', // +Y Blanco
  ny: '#f5c726', // -Y Amarillo
  pz: '#d9382b', // +Z Rojo
  nz: '#ef761d', // -Z Naranja
};

export function createRubiksCube(scene, plinthTopCenter) {
  const container = new THREE.Group();
  container.name = 'RubiksCubeRoot';

  const cubieSize = 0.052;
  const gap = 0.0036;
  const step = cubieSize + gap;
  const totalHeight = step * 3;

  // Apoyado con precisión sobre el pedestal holodeck + leve ángulo para ver 3 caras
  container.position.set(
    plinthTopCenter.x,
    plinthTopCenter.y + totalHeight * 0.5 + 0.002,
    plinthTopCenter.z
  );
  container.rotation.set(0, -0.58, 0);

  const cubeGroup = new THREE.Group();
  container.add(cubeGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#14161a',
    roughness: 0.38,
    metalness: 0.14,
  });

  const stickerMats = {};
  for (const [k, hex] of Object.entries(FACE_COLORS)) {
    stickerMats[k] = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.22,
      metalness: 0.06,
    });
  }

  const bodyGeom = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize);
  const stickerGeom = new THREE.PlaneGeometry(cubieSize * 0.84, cubieSize * 0.84);
  const half = cubieSize * 0.5 + 0.0008;

  const cubies = [];

  for (let gx = -1; gx <= 1; gx++) {
    for (let gy = -1; gy <= 1; gy++) {
      for (let gz = -1; gz <= 1; gz++) {
        const cubie = new THREE.Group();
        cubie.position.set(gx * step, gy * step, gz * step);
        cubie.userData.grid = { x: gx, y: gy, z: gz };
        cubie.userData.interactiveId = 'rubiks';

        const core = new THREE.Mesh(bodyGeom, bodyMat);
        core.castShadow = true;
        core.receiveShadow = true;
        core.userData.interactiveId = 'rubiks';
        cubie.add(core);

        const addSticker = (mat, pos, rot) => {
          const m = new THREE.Mesh(stickerGeom, mat);
          m.position.set(pos[0], pos[1], pos[2]);
          m.rotation.set(rot[0], rot[1], rot[2]);
          m.userData.interactiveId = 'rubiks';
          cubie.add(m);
        };

        if (gx === 1) addSticker(stickerMats.px, [half, 0, 0], [0, Math.PI * 0.5, 0]);
        if (gx === -1) addSticker(stickerMats.nx, [-half, 0, 0], [0, -Math.PI * 0.5, 0]);
        if (gy === 1) addSticker(stickerMats.py, [0, half, 0], [-Math.PI * 0.5, 0, 0]);
        if (gy === -1) addSticker(stickerMats.ny, [0, -half, 0], [Math.PI * 0.5, 0, 0]);
        if (gz === 1) addSticker(stickerMats.pz, [0, 0, half], [0, 0, 0]);
        if (gz === -1) addSticker(stickerMats.nz, [0, 0, -half], [0, Math.PI, 0]);

        cubeGroup.add(cubie);
        cubies.push(cubie);
      }
    }
  }

  // Sombra sutil / aro de contacto sobre el pedestal
  const shadowPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(totalHeight * 1.18, totalHeight * 1.18),
    new THREE.MeshBasicMaterial({
      color: '#040812',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadowPlate.rotation.x = -Math.PI * 0.5;
  shadowPlate.position.set(plinthTopCenter.x, plinthTopCenter.y + 0.002, plinthTopCenter.z);
  shadowPlate.rotation.z = 0.58;
  scene.add(shadowPlate);

  scene.add(container);

  // ==========================================================================
  // MOTOR REAL DE GIRO DE CARAS (CON HISTORIAL PARA RESOLVERLO)
  // ==========================================================================
  const pivot = new THREE.Group();
  cubeGroup.add(pivot);

  const moveQueue = [];
  const moveHistory = [];
  let activeMove = null;
  let onStateChange = null;
  let hovered = false;
  let focused = false;

  const AXES = ['x', 'y', 'z'];
  const LAYERS = [-1, 1];

  function startNextMove() {
    if (activeMove || moveQueue.length === 0) return;
    const next = moveQueue.shift();
    pivot.rotation.set(0, 0, 0);
    pivot.position.set(0, 0, 0);

    const moving = [];
    for (const c of cubies) {
      const coord = Math.round(c.position[next.axis] / step);
      if (coord === next.layer) {
        moving.push(c);
      }
    }
    for (const c of moving) {
      pivot.attach(c);
    }

    activeMove = {
      ...next,
      moving,
      elapsed: 0,
      duration: next.duration ?? 0.28,
    };
  }

  function finishActiveMove() {
    if (!activeMove) return;
    pivot.rotation[activeMove.axis] = activeMove.dir * Math.PI * 0.5;
    pivot.updateMatrixWorld(true);

    for (const c of activeMove.moving) {
      cubeGroup.attach(c);
      // Redondear posiciones a la grilla exacta para cero deriva numérica
      c.position.set(
        Math.round(c.position.x / step) * step,
        Math.round(c.position.y / step) * step,
        Math.round(c.position.z / step) * step
      );
      c.rotation.set(
        Math.round(c.rotation.x / (Math.PI * 0.5)) * (Math.PI * 0.5),
        Math.round(c.rotation.y / (Math.PI * 0.5)) * (Math.PI * 0.5),
        Math.round(c.rotation.z / (Math.PI * 0.5)) * (Math.PI * 0.5)
      );
    }

    pivot.rotation.set(0, 0, 0);
    if (activeMove.record) {
      moveHistory.push({ axis: activeMove.axis, layer: activeMove.layer, dir: activeMove.dir });
    }
    activeMove = null;
    notify();
    startNextMove();
  }

  function notify() {
    if (typeof onStateChange === 'function') {
      onStateChange({
        scrambledMoves: moveHistory.length,
        isBusy: Boolean(activeMove) || moveQueue.length > 0,
      });
    }
  }

  function twistRandom(duration = 0.3) {
    const last = moveHistory[moveHistory.length - 1];
    let axis = AXES[Math.floor(Math.random() * AXES.length)];
    let layer = LAYERS[Math.floor(Math.random() * LAYERS.length)];
    let dir = Math.random() > 0.5 ? 1 : -1;
    if (last && last.axis === axis && last.layer === layer && last.dir === -dir) {
      dir = -dir;
    }
    moveQueue.push({ axis, layer, dir, duration, record: true });
    startNextMove();
    notify();
  }

  function scramble(steps = 7) {
    for (let i = 0; i < steps; i++) {
      twistRandom(0.2);
    }
  }

  function solve() {
    if (moveHistory.length === 0 && moveQueue.length === 0) return;
    // Cancelar pendientes y revertir el historial exacto
    moveQueue.length = 0;
    const rev = moveHistory.splice(0).reverse();
    for (const m of rev) {
      moveQueue.push({ axis: m.axis, layer: m.layer, dir: -m.dir, duration: 0.21, record: false });
    }
    startNextMove();
    notify();
  }

  function setHover(isHovered) {
    hovered = isHovered;
    for (const mat of Object.values(stickerMats)) {
      mat.emissive.set(isHovered ? '#ffffff' : '#000000');
      mat.emissiveIntensity = isHovered ? 0.14 : 0.0;
    }
  }

  function setFocused(isFocused) {
    focused = isFocused;
  }

  function update(dt, elapsed) {
    if (activeMove) {
      activeMove.elapsed += dt;
      const t = Math.min(1, activeMove.elapsed / activeMove.duration);
      // Cubic ease-in-out
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      pivot.rotation[activeMove.axis] = activeMove.dir * Math.PI * 0.5 * ease;
      if (t >= 1) {
        finishActiveMove();
      }
    }

    // Sutil levitación al hacer hover o enfocar el cubo
    const baseY = plinthTopCenter.y + totalHeight * 0.5 + 0.002;
    const targetLift = focused ? 0.032 + Math.sin(elapsed * 2.4) * 0.008 : hovered ? 0.016 : 0;
    container.position.y += (baseY + targetLift - container.position.y) * Math.min(1, dt * 8);

    const targetTiltX = focused ? 0.16 : hovered ? 0.06 : 0;
    container.rotation.x += (targetTiltX - container.rotation.x) * Math.min(1, dt * 6);
  }

  function getWorldPosition(out = new THREE.Vector3()) {
    return container.getWorldPosition(out);
  }

  // Dejarlo con 2 giros iniciales sutiles para que se note dinámico y listo para resolver/mezclar
  // (en el arranque se ve casi armado y colorido; el usuario puede mezclar o resolver)
  return {
    root: container,
    twistRandom,
    scramble,
    solve,
    setHover,
    setFocused,
    setOnStateChange: (fn) => {
      onStateChange = fn;
    },
    getWorldPosition,
    update,
  };
}

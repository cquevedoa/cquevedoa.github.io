import * as THREE from 'three';

const FACE_COLORS = {
  px: '#005fbf', // +X Azul marca CQ
  nx: '#139b56', // -X Verde
  py: '#f4f6f9', // +Y Blanco
  ny: '#f5c726', // -Y Amarillo
  pz: '#d9382b', // +Z Rojo
  nz: '#ef761d', // -Z Naranja
};

export function createRubiksCube() {
  const root = new THREE.Group();
  root.name = 'RubiksCubeRoot';

  const cubieSize = 0.118;
  const gap = 0.008;
  const step = cubieSize + gap;

  const cubeGroup = new THREE.Group();
  root.add(cubeGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#14161a',
    roughness: 0.34,
    metalness: 0.18,
  });

  const stickerMats = {};
  for (const [k, hex] of Object.entries(FACE_COLORS)) {
    stickerMats[k] = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.20,
      metalness: 0.06,
    });
  }

  const bodyGeom = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize);
  const stickerGeom = new THREE.PlaneGeometry(cubieSize * 0.84, cubieSize * 0.84);
  const half = cubieSize * 0.5 + 0.0014;

  const cubies = [];

  for (let gx = -1; gx <= 1; gx++) {
    for (let gy = -1; gy <= 1; gy++) {
      for (let gz = -1; gz <= 1; gz++) {
        const cubie = new THREE.Group();
        cubie.position.set(gx * step, gy * step, gz * step);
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

  // ==========================================================================
  // MOTOR REAL DE GIRO DE CARAS (CON HISTORIAL PARA RESOLVERLO)
  // ==========================================================================
  const pivot = new THREE.Group();
  cubeGroup.add(pivot);

  const moveQueue = [];
  const moveHistory = [];
  let activeMove = null;
  let onStateChange = null;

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
      duration: next.duration ?? 0.26,
    };
  }

  function finishActiveMove() {
    if (!activeMove) return;
    pivot.rotation[activeMove.axis] = activeMove.dir * Math.PI * 0.5;
    pivot.updateMatrixWorld(true);

    for (const c of activeMove.moving) {
      cubeGroup.attach(c);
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

  function twistRandom(duration = 0.28) {
    const last = moveHistory[moveHistory.length - 1];
    const axis = AXES[Math.floor(Math.random() * AXES.length)];
    const layer = LAYERS[Math.floor(Math.random() * LAYERS.length)];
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
      twistRandom(0.18);
    }
  }

  function solve() {
    if (moveHistory.length === 0 && moveQueue.length === 0) return;
    moveQueue.length = 0;
    const rev = moveHistory.splice(0).reverse();
    for (const m of rev) {
      moveQueue.push({ axis: m.axis, layer: m.layer, dir: -m.dir, duration: 0.20, record: false });
    }
    startNextMove();
    notify();
  }

  function update(dt) {
    if (activeMove) {
      activeMove.elapsed += dt;
      const t = Math.min(1, activeMove.elapsed / activeMove.duration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      pivot.rotation[activeMove.axis] = activeMove.dir * Math.PI * 0.5 * ease;
      if (t >= 1) {
        finishActiveMove();
      }
    }
  }

  return {
    root,
    defaultRotation: { x: 0.42, y: -0.62 },
    twistRandom,
    scramble,
    solve,
    setOnStateChange: (fn) => {
      onStateChange = fn;
    },
    update,
  };
}

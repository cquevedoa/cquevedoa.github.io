import * as THREE from 'three';
import {
  createGridTextures,
  createFloorAOTexture,
  createWallAOTexture,
} from './textures.js?v=11';

// Habitación arquitectónica limpia en múltiplos exactos de TILE (0.40 m)
export const ROOM_CONFIG = {
  tileSize: 0.40,
  width: 4.40,   // 11 cuadros (x ∈ [-2.20, +2.20])
  height: 2.80,  // 7 cuadros  (y ∈ [0, 2.80])
  zBack: -2.00,  // pared trasera
  zFront: 4.40,  // pared frontal detrás de cámara (16 cuadros de profundidad)
};

function buildQuadsGeometry(quads) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const uv1s = [];
  const indices = [];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();

  let vertOffset = 0;

  for (const q of quads) {
    const [p0, p1, p2, p3] = q.corners;
    vA.set(p0[0], p0[1], p0[2]);
    vB.set(p1[0], p1[1], p1[2]);
    vC.set(p2[0], p2[1], p2[2]);
    ab.subVectors(vB, vA);
    ac.subVectors(vC, vA);
    n.crossVectors(ab, ac).normalize();

    for (let i = 0; i < 4; i++) {
      const p = q.corners[i];
      const uv = q.uvs[i];
      const ao = q.aoUvs[i];
      positions.push(p[0], p[1], p[2]);
      normals.push(n.x, n.y, n.z);
      uvs.push(uv[0], uv[1]);
      uv1s.push(ao[0], ao[1]);
    }

    indices.push(
      vertOffset, vertOffset + 1, vertOffset + 2,
      vertOffset, vertOffset + 2, vertOffset + 3
    );
    vertOffset += 4;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1s, 2));
  geom.setIndex(indices);
  return geom;
}

export function createRoom(scene, maxAnisotropy = 8) {
  const { width: W, height: H, zBack, zFront, tileSize } = ROOM_CONFIG;
  const HW = W * 0.5;
  const D = zFront - zBack;

  const gridTex = createGridTextures({
    baseColor: '#122947',
    gridColor: '#e5a038',
    tileSize,
    lineWidthPx: 25,
    maxAnisotropy,
  });

  const floorAO = createFloorAOTexture();
  const wallAO = createWallAOTexture();

  const makeGridMat = (aoMap, aoIntensity = 0.56) =>
    new THREE.MeshStandardMaterial({
      map: gridTex.map,
      roughnessMap: gridTex.roughnessMap,
      bumpMap: gridTex.bumpMap,
      bumpScale: 0.004,
      emissive: new THREE.Color('#d98c24'),
      emissiveMap: gridTex.emissiveMap,
      emissiveIntensity: 0.22,
      aoMap,
      aoMapIntensity: aoIntensity,
      roughness: 0.86,
      metalness: 0.05,
    });

  const floorMat = makeGridMat(floorAO, 0.54);
  const ceilingMat = makeGridMat(floorAO, 0.46);
  const wallMat = makeGridMat(wallAO, 0.58);

  const roomGroup = new THREE.Group();
  roomGroup.name = 'HolodeckRoom';

  // --- 1. PISO ---
  const floorGeom = buildQuadsGeometry([
    {
      corners: [
        [-HW, 0, zFront],
        [HW, 0, zFront],
        [HW, 0, zBack],
        [-HW, 0, zBack],
      ],
      uvs: [
        [0, D],
        [W, D],
        [W, 0],
        [0, 0],
      ],
      aoUvs: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
  ]);
  const floorMesh = new THREE.Mesh(floorGeom, floorMat);
  floorMesh.receiveShadow = true;
  roomGroup.add(floorMesh);

  // --- 2. TECHO ---
  const ceilingGeom = buildQuadsGeometry([
    {
      corners: [
        [-HW, H, zBack],
        [HW, H, zBack],
        [HW, H, zFront],
        [-HW, H, zFront],
      ],
      uvs: [
        [0, 0],
        [W, 0],
        [W, D],
        [0, D],
      ],
      aoUvs: [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
    },
  ]);
  roomGroup.add(new THREE.Mesh(ceilingGeom, ceilingMat));

  // --- 3. PARED TRASERA (z = zBack) ---
  const backGeom = buildQuadsGeometry([
    {
      corners: [
        [-HW, 0, zBack],
        [HW, 0, zBack],
        [HW, H, zBack],
        [-HW, H, zBack],
      ],
      uvs: [
        [0, 0],
        [W, 0],
        [W, H],
        [0, H],
      ],
      aoUvs: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
  ]);
  const backMesh = new THREE.Mesh(backGeom, wallMat);
  backMesh.receiveShadow = true;
  roomGroup.add(backMesh);

  // --- 4. PARED FRONTAL DETRÁS DE LA CÁMARA (z = zFront) ---
  const frontGeom = buildQuadsGeometry([
    {
      corners: [
        [HW, 0, zFront],
        [-HW, 0, zFront],
        [-HW, H, zFront],
        [HW, H, zFront],
      ],
      uvs: [
        [W, 0],
        [0, 0],
        [0, H],
        [W, H],
      ],
      aoUvs: [
        [1, 0],
        [0, 0],
        [0, 1],
        [1, 1],
      ],
    },
  ]);
  roomGroup.add(new THREE.Mesh(frontGeom, wallMat));

  // --- 5. PARED DERECHA (x = +HW) ---
  const rightGeom = buildQuadsGeometry([
    {
      corners: [
        [HW, 0, zBack],
        [HW, 0, zFront],
        [HW, H, zFront],
        [HW, H, zBack],
      ],
      uvs: [
        [0, 0],
        [D, 0],
        [D, H],
        [0, H],
      ],
      aoUvs: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    },
  ]);
  const rightMesh = new THREE.Mesh(rightGeom, wallMat);
  rightMesh.receiveShadow = true;
  roomGroup.add(rightMesh);

  // --- 6. PARED IZQUIERDA CONTINUA (x = -HW, sin puerta) ---
  const leftGeom = buildQuadsGeometry([
    {
      corners: [
        [-HW, 0, zFront],
        [-HW, 0, zBack],
        [-HW, H, zBack],
        [-HW, H, zFront],
      ],
      uvs: [
        [D, 0],
        [0, 0],
        [0, H],
        [D, H],
      ],
      aoUvs: [
        [1, 0],
        [0, 0],
        [0, 1],
        [1, 1],
      ],
    },
  ]);
  const leftMesh = new THREE.Mesh(leftGeom, wallMat);
  leftMesh.receiveShadow = true;
  roomGroup.add(leftMesh);

  scene.add(roomGroup);

  // ============================================================================
  // ILUMINACIÓN DE ESTUDIO PARA EXHIBIR EL OBJETO 3D PROTAGONISTA
  // ============================================================================
  const ambientLight = new THREE.AmbientLight(0x88b2e8, 0.65);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xfff3e0, 0x10284d, 0.92);
  hemiLight.position.set(0, H, 0);
  scene.add(hemiLight);

  // Foco cenital cálido con sombra suave sobre el piso
  const keySpot = new THREE.SpotLight(0xfff1dc, 30, 12, Math.PI * 0.44, 0.76, 1.4);
  keySpot.position.set(0.25, H - 0.14, 1.45);
  keySpot.target.position.set(-0.22, 1.15, 0.0);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(2048, 2048);
  keySpot.shadow.bias = -0.0004;
  keySpot.shadow.normalBias = 0.015;
  keySpot.shadow.radius = 4;
  scene.add(keySpot);
  scene.add(keySpot.target);

  // Luz principal frontal-lateral suave (resalta aluminio cepillado, MOLLE y colores del cubo)
  const frontFill = new THREE.DirectionalLight(0xfff6ea, 1.05);
  frontFill.position.set(-1.2, 2.0, 2.8);
  scene.add(frontFill);

  // Luz de contorno trasera azul-cálida para separar siluetas oscuras del fondo
  const rimLight = new THREE.SpotLight(0x9bc4ff, 14, 8, Math.PI * 0.45, 0.85, 1.4);
  rimLight.position.set(1.1, 2.25, -1.45);
  rimLight.target.position.set(-0.2, 1.15, 0.0);
  scene.add(rimLight);
  scene.add(rimLight.target);

  return {
    roomGroup,
    lights: { ambientLight, hemiLight, keySpot, frontFill, rimLight },
  };
}

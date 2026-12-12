import * as THREE from 'three';
import {
  createGridTextures,
  createFloorAOTexture,
  createWallAOTexture,
  createWarmDarkWoodTextures,
} from './textures.js';

// Dimensiones arquitectónicas en múltiplos exactos de TILE (0.40 m)
export const ROOM_CONFIG = {
  tileSize: 0.40,
  width: 4.40,      // 11 cuadros (x ∈ [-2.20, +2.20])
  height: 2.80,     // 7 cuadros  (y ∈ [0, 2.80])
  zBack: -2.00,     // pared trasera
  zFront: 4.40,     // pared frontal detrás de cámara (16 cuadros de profundidad)
  wallThickness: 0.44,
  door: {
    z0: -1.20,      // 3 cuadros de ancho (z ∈ [-1.20, 0.00])
    z1: 0.00,
    height: 2.00,   // 5 cuadros de alto
    hallDepth: 0.95,
  },
  // Pedestal holodeck integrado en la grilla del piso (1×1 cuadro, 2 cuadros de alto)
  plinth: {
    x0: 0.60,
    x1: 1.00,
    z0: -0.40,
    z1: 0.00,
    height: 0.80,
  },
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
  const { width: W, height: H, zBack, zFront, wallThickness: T, tileSize } = ROOM_CONFIG;
  const HW = W * 0.5;
  const D = zFront - zBack;
  const { z0: DOOR_Z0, z1: DOOR_Z1, height: DOOR_H, hallDepth: HALL_D } = ROOM_CONFIG.door;
  const DOOR_W = DOOR_Z1 - DOOR_Z0;
  const DOOR_ZC = (DOOR_Z0 + DOOR_Z1) * 0.5;

  const gridTex = createGridTextures({
    baseColor: '#122947',
    gridColor: '#e5a038',
    tileSize,
    lineWidthPx: 25,
    maxAnisotropy,
  });

  const floorAO = createFloorAOTexture();
  const wallAO = createWallAOTexture();
  const woodTex = createWarmDarkWoodTextures(maxAnisotropy);

  const makeGridMat = (aoMap, aoIntensity = 0.58) =>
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

  const floorMat = makeGridMat(floorAO, 0.52);
  const ceilingMat = makeGridMat(floorAO, 0.45);
  const wallMat = makeGridMat(wallAO, 0.56);
  const plinthMat = makeGridMat(wallAO, 0.35);

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    roughnessMap: woodTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
  });

  const hallDarkMat = new THREE.MeshStandardMaterial({
    color: '#110c09',
    roughness: 0.95,
    metalness: 0.02,
  });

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
  const ceilingMesh = new THREE.Mesh(ceilingGeom, ceilingMat);
  roomGroup.add(ceilingMesh);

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
  const frontMesh = new THREE.Mesh(frontGeom, wallMat);
  roomGroup.add(frontMesh);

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

  // --- 6. PARED IZQUIERDA (x = -HW) CON ABERTURA DE PUERTA Y JAMBAS CONTINUAS ---
  const leftQuads = [
    // Tramo frontal de la pared izquierda (z ∈ [DOOR_Z1, zFront])
    {
      corners: [
        [-HW, 0, zFront],
        [-HW, 0, DOOR_Z1],
        [-HW, H, DOOR_Z1],
        [-HW, H, zFront],
      ],
      uvs: [
        [D, 0],
        [DOOR_Z1 - zBack, 0],
        [DOOR_Z1 - zBack, H],
        [D, H],
      ],
      aoUvs: [
        [1, 0],
        [(DOOR_Z1 - zBack) / D, 0],
        [(DOOR_Z1 - zBack) / D, 1],
        [1, 1],
      ],
    },
    // Tramo trasero de la pared izquierda (z ∈ [zBack, DOOR_Z0])
    {
      corners: [
        [-HW, 0, DOOR_Z0],
        [-HW, 0, zBack],
        [-HW, H, zBack],
        [-HW, H, DOOR_Z0],
      ],
      uvs: [
        [DOOR_Z0 - zBack, 0],
        [0, 0],
        [0, H],
        [DOOR_Z0 - zBack, H],
      ],
      aoUvs: [
        [(DOOR_Z0 - zBack) / D, 0],
        [0, 0],
        [0, 1],
        [(DOOR_Z0 - zBack) / D, 1],
      ],
    },
    // Dintel sobre la puerta
    {
      corners: [
        [-HW, DOOR_H, DOOR_Z1],
        [-HW, DOOR_H, DOOR_Z0],
        [-HW, H, DOOR_Z0],
        [-HW, H, DOOR_Z1],
      ],
      uvs: [
        [DOOR_Z1 - zBack, DOOR_H],
        [DOOR_Z0 - zBack, DOOR_H],
        [DOOR_Z0 - zBack, H],
        [DOOR_Z1 - zBack, H],
      ],
      aoUvs: [
        [(DOOR_Z1 - zBack) / D, DOOR_H / H],
        [(DOOR_Z0 - zBack) / D, DOOR_H / H],
        [(DOOR_Z0 - zBack) / D, 1],
        [(DOOR_Z1 - zBack) / D, 1],
      ],
    },
    // Jamba lejana (z = DOOR_Z0, mirando hacia +Z)
    {
      corners: [
        [-HW - T, 0, DOOR_Z0],
        [-HW, 0, DOOR_Z0],
        [-HW, DOOR_H, DOOR_Z0],
        [-HW - T, DOOR_H, DOOR_Z0],
      ],
      uvs: [
        [T, 0],
        [0, 0],
        [0, DOOR_H],
        [T, DOOR_H],
      ],
      aoUvs: [
        [0.14, 0],
        [0.48, 0],
        [0.48, DOOR_H / H],
        [0.14, DOOR_H / H],
      ],
    },
    // Jamba cercana (z = DOOR_Z1, mirando hacia -Z)
    {
      corners: [
        [-HW, 0, DOOR_Z1],
        [-HW - T, 0, DOOR_Z1],
        [-HW - T, DOOR_H, DOOR_Z1],
        [-HW, DOOR_H, DOOR_Z1],
      ],
      uvs: [
        [0, 0],
        [T, 0],
        [T, DOOR_H],
        [0, DOOR_H],
      ],
      aoUvs: [
        [0.48, 0],
        [0.14, 0],
        [0.14, DOOR_H / H],
        [0.48, DOOR_H / H],
      ],
    },
    // Intradós / parte inferior del dintel
    {
      corners: [
        [-HW - T, DOOR_H, DOOR_Z0],
        [-HW, DOOR_H, DOOR_Z0],
        [-HW, DOOR_H, DOOR_Z1],
        [-HW - T, DOOR_H, DOOR_Z1],
      ],
      uvs: [
        [T, DOOR_Z0 - zBack],
        [0, DOOR_Z0 - zBack],
        [0, DOOR_Z1 - zBack],
        [T, DOOR_Z1 - zBack],
      ],
      aoUvs: [
        [0.2, 0.72],
        [0.5, 0.72],
        [0.5, 0.72],
        [0.2, 0.72],
      ],
    },
  ];
  const leftMesh = new THREE.Mesh(buildQuadsGeometry(leftQuads), wallMat);
  leftMesh.receiveShadow = true;
  roomGroup.add(leftMesh);

  // Umbral y pasillo interior con madera cálida oscura (fiel a la referencia y cozy-room-3d)
  const thresholdX0 = -HW - T - HALL_D;
  const thresholdX1 = -HW + 0.002;
  const woodFloor = new THREE.Mesh(
    new THREE.BoxGeometry(thresholdX1 - thresholdX0, 0.03, DOOR_W + 0.24),
    woodMat
  );
  woodFloor.position.set((thresholdX0 + thresholdX1) * 0.5, -0.014, DOOR_ZC);
  woodFloor.receiveShadow = true;
  roomGroup.add(woodFloor);

  // Pequeño pasillo oscuro tras la puerta para dar profundidad arquitectónica
  const hallH = DOOR_H + 0.16;
  const hallBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, hallH, DOOR_W + 0.36), hallDarkMat);
  hallBack.position.set(thresholdX0 - 0.05, hallH * 0.5, DOOR_ZC);
  roomGroup.add(hallBack);

  const hallSideGeom = new THREE.BoxGeometry(HALL_D + 0.08, hallH, 0.1);
  const hallFar = new THREE.Mesh(hallSideGeom, hallDarkMat);
  hallFar.position.set(-HW - T - HALL_D * 0.5, hallH * 0.5, DOOR_Z0 - 0.12);
  roomGroup.add(hallFar);

  const hallNear = new THREE.Mesh(hallSideGeom, hallDarkMat);
  hallNear.position.set(-HW - T - HALL_D * 0.5, hallH * 0.5, DOOR_Z1 + 0.12);
  roomGroup.add(hallNear);

  const hallTop = new THREE.Mesh(
    new THREE.BoxGeometry(HALL_D + 0.16, 0.1, DOOR_W + 0.36),
    hallDarkMat
  );
  hallTop.position.set(-HW - T - HALL_D * 0.5, hallH + 0.05, DOOR_ZC);
  roomGroup.add(hallTop);

  // --- 7. PEDESTAL HOLODECK INTEGRADO EN LA GRILLA (PARA EL CUBO DE RUBIK) ---
  const { x0: PX0, x1: PX1, z0: PZ0, z1: PZ1, height: PH } = ROOM_CONFIG.plinth;
  const PW = PX1 - PX0;
  const PD = PZ1 - PZ0;
  const plinthQuads = [
    // Tapa superior
    {
      corners: [
        [PX0, PH, PZ1],
        [PX1, PH, PZ1],
        [PX1, PH, PZ0],
        [PX0, PH, PZ0],
      ],
      uvs: [
        [0, PD],
        [PW, PD],
        [PW, 0],
        [0, 0],
      ],
      aoUvs: [
        [0.45, 0.45],
        [0.55, 0.45],
        [0.55, 0.55],
        [0.45, 0.55],
      ],
    },
    // Cara frontal (+Z)
    {
      corners: [
        [PX0, 0, PZ1],
        [PX1, 0, PZ1],
        [PX1, PH, PZ1],
        [PX0, PH, PZ1],
      ],
      uvs: [
        [0, 0],
        [PW, 0],
        [PW, PH],
        [0, PH],
      ],
      aoUvs: [
        [0.3, 0],
        [0.7, 0],
        [0.7, 0.85],
        [0.3, 0.85],
      ],
    },
    // Cara izquierda (-X)
    {
      corners: [
        [PX0, 0, PZ0],
        [PX0, 0, PZ1],
        [PX0, PH, PZ1],
        [PX0, PH, PZ0],
      ],
      uvs: [
        [0, 0],
        [PD, 0],
        [PD, PH],
        [0, PH],
      ],
      aoUvs: [
        [0.3, 0],
        [0.7, 0],
        [0.7, 0.85],
        [0.3, 0.85],
      ],
    },
    // Cara derecha (+X)
    {
      corners: [
        [PX1, 0, PZ1],
        [PX1, 0, PZ0],
        [PX1, PH, PZ0],
        [PX1, PH, PZ1],
      ],
      uvs: [
        [PD, 0],
        [0, 0],
        [0, PH],
        [PD, PH],
      ],
      aoUvs: [
        [0.3, 0],
        [0.7, 0],
        [0.7, 0.85],
        [0.3, 0.85],
      ],
    },
    // Cara trasera (-Z)
    {
      corners: [
        [PX1, 0, PZ0],
        [PX0, 0, PZ0],
        [PX0, PH, PZ0],
        [PX1, PH, PZ0],
      ],
      uvs: [
        [PW, 0],
        [0, 0],
        [0, PH],
        [PW, PH],
      ],
      aoUvs: [
        [0.3, 0],
        [0.7, 0],
        [0.7, 0.85],
        [0.3, 0.85],
      ],
    },
  ];
  const plinthMesh = new THREE.Mesh(buildQuadsGeometry(plinthQuads), plinthMat);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  roomGroup.add(plinthMesh);

  scene.add(roomGroup);

  // ============================================================================
  // ILUMINACIÓN CINEMATOGRÁFICA DE ESTUDIO DENTRO DE LA HABITACIÓN
  // ============================================================================
  const ambientLight = new THREE.AmbientLight(0x7ca7de, 0.58);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xfff1dc, 0x10294d, 0.85);
  hemiLight.position.set(0, H, 0);
  scene.add(hemiLight);

  // Foco cenital cálido principal (sombras suaves en el piso y el sujeto)
  const keySpot = new THREE.SpotLight(0xfff0d8, 28, 12, Math.PI * 0.46, 0.78, 1.45);
  keySpot.position.set(0.35, H - 0.12, 1.55);
  keySpot.target.position.set(0, 0.85, 0.0);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(2048, 2048);
  keySpot.shadow.bias = -0.0004;
  keySpot.shadow.normalBias = 0.015;
  keySpot.shadow.radius = 3.5;
  scene.add(keySpot);
  scene.add(keySpot.target);

  // Luz de relleno frontal cálida equilibrada para rostro, anteojos, barba y tapa plateada de notebook
  const frontFill = new THREE.DirectionalLight(0xffeede, 0.78);
  frontFill.position.set(-0.8, 2.0, 3.2);
  scene.add(frontFill);

  // Contraluz azul-cálido sutil para separar la silueta del hoodie negro y la mochila del muro
  const rimLight = new THREE.SpotLight(0x9bc4ff, 12, 8, Math.PI * 0.42, 0.85, 1.5);
  rimLight.position.set(1.25, 2.35, -1.35);
  rimLight.target.position.set(0, 1.15, 0.05);
  scene.add(rimLight);
  scene.add(rimLight.target);

  // Brillo cálido en el umbral de madera de la puerta izquierda
  const doorwayLight = new THREE.PointLight(0xffc982, 3.6, 3.2, 1.8);
  doorwayLight.position.set(-HW - T * 0.85, 0.85, DOOR_ZC);
  scene.add(doorwayLight);

  // Acento suave sobre el pedestal del cubo de Rubik
  const plinthLight = new THREE.PointLight(0xffe7c2, 2.2, 2.2, 1.8);
  plinthLight.position.set((PX0 + PX1) * 0.5, PH + 0.65, (PZ0 + PZ1) * 0.5 + 0.25);
  scene.add(plinthLight);

  return {
    roomGroup,
    lights: { ambientLight, hemiLight, keySpot, frontFill, rimLight, doorwayLight, plinthLight },
    plinthTopCenter: new THREE.Vector3((PX0 + PX1) * 0.5, PH, (PZ0 + PZ1) * 0.5),
  };
}

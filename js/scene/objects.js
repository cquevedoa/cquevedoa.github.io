import * as THREE from 'three';
import {
  createNotebookLidTextures,
  createNotebookScreenTexture,
  createNotebookDeckTexture,
  createPhoneBaseScreenTexture,
  createPhoneButtonTexture,
  createFabricTexture,
} from './textures.js?v=10';

function makeRoundedBox(w, h, d, r = 0.015, segs = 3) {
  const shape = new THREE.Shape();
  const hw = w * 0.5 - r;
  const hh = h * 0.5 - r;
  shape.moveTo(-hw, -h * 0.5);
  shape.lineTo(hw, -h * 0.5);
  shape.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.5, -hh);
  shape.lineTo(w * 0.5, hh);
  shape.quadraticCurveTo(w * 0.5, h * 0.5, hw, h * 0.5);
  shape.lineTo(-hw, h * 0.5);
  shape.quadraticCurveTo(-w * 0.5, h * 0.5, -w * 0.5, hh);
  shape.lineTo(-w * 0.5, -hh);
  shape.quadraticCurveTo(-w * 0.5, -h * 0.5, -hw, -h * 0.5);

  const extrudeSettings = {
    depth: Math.max(0.002, d - r * 2),
    bevelEnabled: true,
    bevelSegments: segs,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
  };
  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geom.center();
  return geom;
}

// ============================================================================
// 1. NOTEBOOK PLATEADA ABIERTA CON MARCA CQ (SOBRE MÍ)
// ============================================================================
export function createOpenNotebook(maxAnisotropy = 8) {
  const root = new THREE.Group();
  root.name = 'OpenNotebook';

  const lidTex = createNotebookLidTextures(maxAnisotropy);
  const screenTex = createNotebookScreenTexture(maxAnisotropy);
  const deckTex = createNotebookDeckTexture(maxAnisotropy);

  const aluminumMat = new THREE.MeshStandardMaterial({
    color: '#ccd3dc',
    roughness: 0.26,
    metalness: 0.84,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: '#171b22',
    roughness: 0.42,
    metalness: 0.35,
  });

  const lidBackMat = new THREE.MeshStandardMaterial({
    map: lidTex.map,
    emissive: new THREE.Color('#3b90ff'),
    emissiveMap: lidTex.emissiveMap,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.76,
  });

  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: screenTex,
    emissiveIntensity: 0.72,
    roughness: 0.55,
    metalness: 0.04,
  });

  const deckTopMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    roughness: 0.36,
    metalness: 0.58,
  });

  const W = 0.66;
  const D = 0.44;
  const baseH = 0.020;

  // Centramos el conjunto verticalmente para que gire sobre su centro de masa
  const model = new THREE.Group();
  model.position.set(0, -0.15, 0.06);
  root.add(model);

  // --- Base inferior de aluminio plateado ---
  const baseGeom = makeRoundedBox(W, D, baseH, 0.008, 3);
  baseGeom.rotateX(Math.PI * 0.5);
  const baseMesh = new THREE.Mesh(baseGeom, aluminumMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  model.add(baseMesh);

  // Superficie superior con teclado y trackpad
  const deckPlane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.018, D - 0.018), deckTopMat);
  deckPlane.rotation.x = -Math.PI * 0.5;
  deckPlane.position.y = baseH * 0.5 + 0.0012;
  model.add(deckPlane);

  // 4 patas discretas de goma en la base
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.005, 14), darkTrimMat);
      foot.position.set(sx * (W * 0.40), -baseH * 0.5 - 0.002, sz * (D * 0.38));
      model.add(foot);
    }
  }

  // Puertos USB-C / carga en ambos cantos laterales
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.022), darkTrimMat);
      port.position.set(sx * (W * 0.5 + 0.0005), 0, -D * 0.24 + i * 0.042);
      model.add(port);
    }
  }

  // Muesca frontal de apertura
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.007, 0.014), darkTrimMat);
  notch.position.set(0, baseH * 0.3, D * 0.5 - 0.004);
  model.add(notch);

  // Bisagra trasera oscura
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, W * 0.72, 16), darkTrimMat);
  hinge.rotation.z = Math.PI * 0.5;
  hinge.position.set(0, baseH * 0.5 + 0.005, -D * 0.5 + 0.012);
  model.add(hinge);

  // --- Tapa superior abierta (pivote en la bisagra) ---
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, baseH * 0.5 + 0.006, -D * 0.5 + 0.012);
  // Abierta a ~106° ergonómicos
  lidPivot.rotation.x = -0.28;
  model.add(lidPivot);

  const lidH = 0.43;
  const lidD = 0.013;

  const lidChassis = new THREE.Mesh(makeRoundedBox(W, lidH, lidD, 0.005, 3), aluminumMat);
  lidChassis.position.set(0, lidH * 0.5, 0);
  lidChassis.castShadow = true;
  lidChassis.receiveShadow = true;
  lidPivot.add(lidChassis);

  // Marco negro frontal de la pantalla
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.016, lidH - 0.016), darkTrimMat);
  bezel.position.set(0, lidH * 0.5, lidD * 0.5 + 0.0008);
  lidPivot.add(bezel);

  // Pantalla interna encendida con identidad CQ
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.042, lidH - 0.046), screenMat);
  screen.position.set(0, lidH * 0.5 + 0.004, lidD * 0.5 + 0.0018);
  lidPivot.add(screen);

  // Pequeña webcam superior
  const camDot = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 12), new THREE.MeshBasicMaterial({ color: '#395578' }));
  camDot.position.set(0, lidH - 0.013, lidD * 0.5 + 0.0022);
  lidPivot.add(camDot);

  // Cara trasera de la tapa: aluminio cepillado con tu LOGO CQ centrado como marca
  const lidBackPlate = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.016, lidH - 0.016), lidBackMat);
  lidBackPlate.rotation.y = Math.PI;
  lidBackPlate.position.set(0, lidH * 0.5, -lidD * 0.5 - 0.0012);
  lidPivot.add(lidBackPlate);

  return {
    root,
    defaultRotation: { x: 0.16, y: -0.46 },
    setPresetAngle(view) {
      if (view === 'back') return { x: 0.08, y: Math.PI - 0.35 };
      return { x: 0.16, y: -0.46 };
    },
  };
}

// ============================================================================
// 2. MOCHILA TÁCTICA NEGRA MOLLE (SERVICIOS)
// ============================================================================
export function createTacticalBackpack(maxAnisotropy = 8) {
  const root = new THREE.Group();
  root.name = 'TacticalBackpack';

  const nylonTex = createFabricTexture({
    baseColor: '#272b33',
    weaveContrast: 16,
    scale: 7,
    seed: 303,
    maxAnisotropy,
  });

  const backpackMat = new THREE.MeshStandardMaterial({
    map: nylonTex.map,
    bumpMap: nylonTex.bumpMap,
    bumpScale: 0.012,
    roughness: 0.85,
    metalness: 0.06,
  });
  const webbingMat = new THREE.MeshStandardMaterial({
    color: '#0f1116',
    roughness: 0.72,
    metalness: 0.1,
  });
  const meshBackMat = new THREE.MeshStandardMaterial({
    color: '#171a20',
    roughness: 0.94,
    metalness: 0.04,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: '#383e49',
    roughness: 0.34,
    metalness: 0.44,
  });
  const metalZipMat = new THREE.MeshStandardMaterial({
    color: '#aeb7c2',
    roughness: 0.28,
    metalness: 0.86,
  });

  // Escala protagónica (~0.62 m de alto) con el frente MOLLE mirando hacia +Z
  const pack = new THREE.Group();
  pack.scale.setScalar(1.24);
  root.add(pack);

  const mainPack = new THREE.Mesh(makeRoundedBox(0.355, 0.485, 0.175, 0.036, 3), backpackMat);
  mainPack.castShadow = true;
  mainPack.receiveShadow = true;
  pack.add(mainPack);

  // Cremallera metálica perimetral del compartimento principal
  const mainZip = new THREE.Mesh(makeRoundedBox(0.36, 0.46, 0.008, 0.002, 1), metalZipMat);
  mainZip.position.set(0, 0.005, -0.012);
  pack.add(mainZip);

  // Manija superior reforzada
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.068, 0.24, 0.01),
    new THREE.Vector3(-0.04, 0.288, 0.01),
    new THREE.Vector3(0.04, 0.288, 0.01),
    new THREE.Vector3(0.068, 0.24, 0.01),
  ]);
  pack.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 18, 0.012, 8, false), webbingMat));

  // Bolsillo frontal superior con 2 filas de velcro / MOLLE (hacia +Z)
  const upperPocket = new THREE.Mesh(makeRoundedBox(0.305, 0.148, 0.072, 0.022, 3), backpackMat);
  upperPocket.position.set(0, 0.138, 0.104);
  upperPocket.castShadow = true;
  pack.add(upperPocket);

  for (let row = 0; row < 2; row++) {
    const ry = 0.165 - row * 0.048;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.024, 0.011), webbingMat);
    strip.position.set(0, ry, 0.142);
    pack.add(strip);
    for (let col = -2; col <= 2; col++) {
      const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.014), buckleMat);
      stitch.position.set(col * 0.052, ry, 0.143);
      pack.add(stitch);
    }
  }

  // Bolsillo frontal inferior con 4 filas de cinchas MOLLE
  const lowerPocket = new THREE.Mesh(makeRoundedBox(0.312, 0.252, 0.082, 0.024, 3), backpackMat);
  lowerPocket.position.set(0, -0.082, 0.108);
  lowerPocket.castShadow = true;
  pack.add(lowerPocket);

  for (let row = 0; row < 4; row++) {
    const ry = -0.006 - row * 0.048;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.024, 0.012), webbingMat);
    strip.position.set(0, ry, 0.151);
    pack.add(strip);
    for (let col = -3; col <= 3; col++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.015), buckleMat);
      bar.position.set(col * 0.042, ry, 0.152);
      pack.add(bar);
    }
  }

  // Tiradores paracord + cursores metálicos
  const addZipPull = (x, y, z) => {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.014, 0.008), metalZipMat);
    head.position.set(x, y + 0.012, z);
    pack.add(head);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0034, 6, 12), webbingMat);
    ring.position.set(x, y, z);
    ring.rotation.x = -0.25;
    pack.add(ring);
  };
  addZipPull(-0.045, 0.046, 0.154);
  addZipPull(0.025, 0.046, 0.154);
  addZipPull(-0.148, 0.145, 0.125);
  addZipPull(0.148, 0.145, 0.125);

  // Laterales: bolsillo lateral, 2 cintas MOLLE, correa diagonal de compresión y hebilla
  for (const side of [-1, 1]) {
    const sidePocket = new THREE.Mesh(makeRoundedBox(0.032, 0.138, 0.134, 0.01, 2), backpackMat);
    sidePocket.position.set(side * 0.184, -0.152, 0.012);
    pack.add(sidePocket);

    for (let r = 0; r < 2; r++) {
      const sideWeb = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.023, 0.128), webbingMat);
      sideWeb.position.set(side * 0.183, 0.12 - r * 0.048, 0.01);
      pack.add(sideWeb);
    }

    const compStrap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.155), webbingMat);
    compStrap.position.set(side * 0.185, 0.008, 0.01);
    compStrap.rotation.x = -0.58;
    pack.add(compStrap);

    const sideBuckle = new THREE.Mesh(makeRoundedBox(0.022, 0.036, 0.042, 0.005, 2), buckleMat);
    sideBuckle.position.set(side * 0.188, 0.042, -0.034);
    pack.add(sideBuckle);
  }

  // Espaldar ergonómico + correas acolchadas traseras (visibles al rotar 360°)
  const backPad = new THREE.Mesh(makeRoundedBox(0.28, 0.40, 0.028, 0.012, 2), meshBackMat);
  backPad.position.set(0, -0.01, -0.095);
  pack.add(backPad);

  for (const side of [-1, 1]) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.085, 0.21, -0.09),
      new THREE.Vector3(side * 0.115, 0.18, -0.185),
      new THREE.Vector3(side * 0.132, 0.02, -0.215),
      new THREE.Vector3(side * 0.145, -0.14, -0.165),
      new THREE.Vector3(side * 0.155, -0.20, -0.07),
    ]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 26, 0.024, 10, false), backpackMat);
    strap.scale.set(1.0, 1.0, 0.48);
    strap.castShadow = true;
    pack.add(strap);

    const sBuckle = new THREE.Mesh(makeRoundedBox(0.028, 0.032, 0.014, 0.004, 2), buckleMat);
    sBuckle.position.set(side * 0.136, -0.09, -0.195);
    pack.add(sBuckle);
  }

  return {
    root,
    defaultRotation: { x: 0.06, y: -0.46 },
  };
}

// ============================================================================
// 3. SMARTPHONE INTERACTIVO CON BOTONES 3D DE LINKEDIN Y MAIL (CONTACTO)
// ============================================================================
export function createInteractiveSmartphone(maxAnisotropy = 8) {
  const root = new THREE.Group();
  root.name = 'InteractiveSmartphone';

  const baseScreenTex = createPhoneBaseScreenTexture(maxAnisotropy);
  const mailBtnTex = createPhoneButtonTexture('mail', maxAnisotropy);
  const linkedinBtnTex = createPhoneButtonTexture('linkedin', maxAnisotropy);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1d2430',
    roughness: 0.24,
    metalness: 0.86,
  });
  const backGlassMat = new THREE.MeshStandardMaterial({
    color: '#121a28',
    roughness: 0.34,
    metalness: 0.38,
  });
  const lensRimMat = new THREE.MeshStandardMaterial({
    color: '#6e7b8d',
    roughness: 0.22,
    metalness: 0.9,
  });
  const lensGlassMat = new THREE.MeshStandardMaterial({
    color: '#070b12',
    roughness: 0.08,
    metalness: 0.25,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    map: baseScreenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: baseScreenTex,
    emissiveIntensity: 0.78,
    roughness: 0.75,
    metalness: 0.0,
  });

  const makeActionMat = (tex) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tex,
      emissiveIntensity: 0.86,
      roughness: 0.68,
      metalness: 0.02,
    });

  const mailMat = makeActionMat(mailBtnTex);
  const linkedinMat = makeActionMat(linkedinBtnTex);

  const W = 0.29;
  const H = 0.58;
  const D = 0.024;

  // Chasis de titanio oscuro
  const body = new THREE.Mesh(makeRoundedBox(W, H, D, 0.011, 4), bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Botones laterales metálicos (encendido y volumen)
  const powerBtn = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.068, 0.007), lensRimMat);
  powerBtn.position.set(W * 0.5 + 0.002, 0.06, 0);
  root.add(powerBtn);

  for (let i = 0; i < 2; i++) {
    const volBtn = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.044, 0.007), lensRimMat);
    volBtn.position.set(-W * 0.5 - 0.002, 0.095 - i * 0.058, 0);
    root.add(volBtn);
  }

  // Pantalla OLED frontal
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.022, H - 0.024), screenMat);
  screen.position.set(0, 0, D * 0.5 + 0.0014);
  root.add(screen);

  // --- BOTÓN 3D INTERACTIVO: MAIL (abre formulario de contacto) ---
  const btnW = W - 0.062;
  const btnH = 0.082;
  const mailBtn = new THREE.Mesh(new THREE.BoxGeometry(btnW, btnH, 0.005), [
    bodyMat,
    bodyMat,
    bodyMat,
    bodyMat,
    mailMat,
    bodyMat,
  ]);
  mailBtn.position.set(0, -0.052, D * 0.5 + 0.0045);
  mailBtn.userData.phoneAction = 'mail';
  root.add(mailBtn);

  // --- BOTÓN 3D INTERACTIVO: LINKEDIN (abre perfil en nueva pestaña) ---
  const linkedinBtn = new THREE.Mesh(new THREE.BoxGeometry(btnW, btnH, 0.005), [
    bodyMat,
    bodyMat,
    bodyMat,
    bodyMat,
    linkedinMat,
    bodyMat,
  ]);
  linkedinBtn.position.set(0, -0.156, D * 0.5 + 0.0045);
  linkedinBtn.userData.phoneAction = 'linkedin';
  root.add(linkedinBtn);

  // Trasera de vidrio mate + módulo triple de cámaras (visible al rotar)
  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.024, H - 0.024), backGlassMat);
  backPanel.rotation.y = Math.PI;
  backPanel.position.set(0, 0, -D * 0.5 - 0.0012);
  root.add(backPanel);

  const camIsland = new THREE.Mesh(makeRoundedBox(0.105, 0.112, 0.009, 0.012, 3), bodyMat);
  camIsland.position.set(0.062, 0.19, -D * 0.5 - 0.005);
  root.add(camIsland);

  const lensPositions = [
    [0.036, 0.214],
    [0.036, 0.164],
    [0.086, 0.189],
  ];
  for (const [lx, ly] of lensPositions) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.021, 0.008, 22), lensRimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(lx, ly, -D * 0.5 - 0.010);
    root.add(rim);

    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.009, 18), lensGlassMat);
    glass.rotation.x = Math.PI * 0.5;
    glass.position.set(lx, ly, -D * 0.5 - 0.0105);
    root.add(glass);
  }

  let hoveredAction = null;
  function setHoveredAction(action) {
    hoveredAction = action;
    mailMat.emissiveIntensity = action === 'mail' ? 1.22 : 0.86;
    linkedinMat.emissiveIntensity = action === 'linkedin' ? 1.22 : 0.86;
  }

  function update(dt) {
    const mailTargetZ = D * 0.5 + (hoveredAction === 'mail' ? 0.011 : 0.0045);
    const liTargetZ = D * 0.5 + (hoveredAction === 'linkedin' ? 0.011 : 0.0045);
    mailBtn.position.z += (mailTargetZ - mailBtn.position.z) * Math.min(1, dt * 14);
    linkedinBtn.position.z += (liTargetZ - linkedinBtn.position.z) * Math.min(1, dt * 14);
  }

  return {
    root,
    actionMeshes: [mailBtn, linkedinBtn],
    defaultRotation: { x: 0.05, y: -0.22 },
    setHoveredAction,
    update,
  };
}

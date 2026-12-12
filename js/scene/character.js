import * as THREE from 'three';
import {
  createFaceTextures,
  createFabricTexture,
  createNotebookLidTextures,
  createPhoneScreenTexture,
} from './textures.js';

function tagInteractive(obj, id) {
  obj.traverse((child) => {
    child.userData.interactiveId = id;
  });
}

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

/**
 * Esculpe una cabeza estilizada con cráneo ovalado, pómulos suaves y mandíbula masculina definida.
 */
function createSculptedHeadGeometry() {
  const geom = new THREE.SphereGeometry(0.114, 48, 36);
  const pos = geom.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Nota: la esfera luego se rota -PI/2 en Y, por lo que +X local será +Z mundial (frente del rostro),
    // y Z local será el ancho (oreja a oreja).
    const ny = v.y / 0.114; // -1..+1
    let x = v.x; // profundidad frente/nuca (+X = frente)
    let y = v.y * 1.15; // altura del rostro
    let z = v.z * 0.90; // ancho de la cabeza

    // Afinar la mandíbula y el mentón suavemente hacia abajo
    if (ny < 0) {
      const t = Math.min(1, -ny);
      const jawTaper = 1.0 - t * t * 0.24;
      z *= jawTaper;
      // Mentón levemente proyectado hacia adelante (+X local)
      if (x > 0) {
        x += t * (1 - t) * 0.018;
      }
      y -= t * t * 0.01;
    }

    // Sutil achatamiento en las sienes
    if (ny > -0.1 && ny < 0.55) {
      z *= 0.97;
    }

    pos.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Esculpe un torso orgánico estilizado (hombros atléticos -> pecho -> cintura) mediante LatheGeometry.
 */
function createSculptedTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.165, 0.004),
    new THREE.Vector2(0.172, 0.055), // pretina
    new THREE.Vector2(0.170, 0.135), // cintura
    new THREE.Vector2(0.186, 0.245), // costillas
    new THREE.Vector2(0.205, 0.355), // pecho
    new THREE.Vector2(0.214, 0.435), // hombros anchos
    new THREE.Vector2(0.182, 0.478), // trapecio exterior
    new THREE.Vector2(0.115, 0.502), // base de cuello
    new THREE.Vector2(0.068, 0.508),
    new THREE.Vector2(0.001, 0.508),
  ];
  const geom = new THREE.LatheGeometry(pts, 36);
  // Comprimir en profundidad (Z) para anatomía humana natural
  geom.scale(1.0, 1.0, 0.59);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Esculpe una pierna continua (muslo -> rodilla -> pantorrilla -> tobillo) sin cortes robóticos.
 */
function createSculptedLegGeometry() {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.056, 0.006), // tobillo
    new THREE.Vector2(0.059, 0.11),
    new THREE.Vector2(0.068, 0.25),  // pantorrilla
    new THREE.Vector2(0.065, 0.39),  // rodilla
    new THREE.Vector2(0.075, 0.54),  // muslo medio
    new THREE.Vector2(0.088, 0.72),  // muslo alto
    new THREE.Vector2(0.078, 0.79),
    new THREE.Vector2(0.001, 0.80),
  ];
  const geom = new THREE.LatheGeometry(pts, 24);
  geom.scale(1.0, 1.0, 1.06);
  geom.computeVertexNormals();
  return geom;
}

export function createCharacter(scene, maxAnisotropy = 8) {
  const root = new THREE.Group();
  root.name = 'CarlosCharacter';
  root.position.set(0, 0, 0.12);

  // ==========================================================================
  // MATERIALES
  // ==========================================================================
  const hoodieTex = createFabricTexture({
    baseColor: '#1a1d22',
    weaveContrast: 7,
    scale: 6,
    seed: 101,
    maxAnisotropy,
  });
  const denimTex = createFabricTexture({
    baseColor: '#191d23',
    weaveContrast: 9,
    scale: 8,
    seed: 202,
    maxAnisotropy,
  });
  const nylonTex = createFabricTexture({
    baseColor: '#272b33',
    weaveContrast: 16,
    scale: 7,
    seed: 303,
    maxAnisotropy,
  });
  const faceTex = createFaceTextures(maxAnisotropy);
  const laptopTex = createNotebookLidTextures(maxAnisotropy);
  const phoneScreenTex = createPhoneScreenTexture(maxAnisotropy);

  const skinMat = new THREE.MeshStandardMaterial({
    color: '#d8a889',
    roughness: 0.62,
    metalness: 0.02,
  });

  const headSkinMat = new THREE.MeshStandardMaterial({
    map: faceTex.map,
    bumpMap: faceTex.bumpMap,
    bumpScale: 0.0045,
    roughness: 0.64,
    metalness: 0.02,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: '#141519',
    roughness: 0.68,
    metalness: 0.06,
  });

  const hoodieMat = new THREE.MeshStandardMaterial({
    map: hoodieTex.map,
    bumpMap: hoodieTex.bumpMap,
    bumpScale: 0.004,
    roughness: 0.88,
    metalness: 0.02,
  });

  const hoodieRibMat = new THREE.MeshStandardMaterial({
    color: '#13161b',
    roughness: 0.92,
    metalness: 0.02,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: '#737d88',
    roughness: 0.74,
    metalness: 0.04,
  });

  const denimMat = new THREE.MeshStandardMaterial({
    map: denimTex.map,
    bumpMap: denimTex.bumpMap,
    bumpScale: 0.005,
    roughness: 0.86,
    metalness: 0.03,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#191c20',
    roughness: 0.54,
    metalness: 0.09,
  });

  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: '#101215',
    roughness: 0.86,
    metalness: 0.04,
  });

  const metalZipMat = new THREE.MeshStandardMaterial({
    color: '#b2bbc6',
    roughness: 0.28,
    metalness: 0.88,
  });

  const glassesFrameMat = new THREE.MeshStandardMaterial({
    color: '#171a1f',
    roughness: 0.26,
    metalness: 0.35,
  });

  const glassesLensMat = new THREE.MeshPhysicalMaterial({
    color: '#dceeff',
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.20,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // Materiales interactivos
  const headphoneBodyMat = new THREE.MeshStandardMaterial({
    color: '#1b1f27',
    roughness: 0.40,
    metalness: 0.24,
  });
  const headphonePadMat = new THREE.MeshStandardMaterial({
    color: '#121519',
    roughness: 0.78,
    metalness: 0.05,
  });
  const headphoneMetalMat = new THREE.MeshStandardMaterial({
    color: '#6b7684',
    roughness: 0.26,
    metalness: 0.84,
  });
  const headphoneRgbMat = new THREE.MeshStandardMaterial({
    color: '#5aa2ff',
    emissive: new THREE.Color('#4a8eff'),
    emissiveIntensity: 1.75,
    roughness: 0.2,
    metalness: 0.1,
  });

  const backpackMat = new THREE.MeshStandardMaterial({
    map: nylonTex.map,
    bumpMap: nylonTex.bumpMap,
    bumpScale: 0.01,
    roughness: 0.86,
    metalness: 0.06,
  });
  const webbingMat = new THREE.MeshStandardMaterial({
    color: '#0e1014',
    roughness: 0.72,
    metalness: 0.1,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: '#343a44',
    roughness: 0.34,
    metalness: 0.42,
  });

  const laptopAluminumMat = new THREE.MeshStandardMaterial({
    color: '#c9d0d9',
    roughness: 0.26,
    metalness: 0.84,
  });
  const laptopLidFaceMat = new THREE.MeshStandardMaterial({
    map: laptopTex.map,
    emissive: new THREE.Color('#3b90ff'),
    emissiveMap: laptopTex.emissiveMap,
    emissiveIntensity: 0.45,
    roughness: 0.26,
    metalness: 0.78,
  });
  const laptopDarkEdgeMat = new THREE.MeshStandardMaterial({
    color: '#222730',
    roughness: 0.5,
    metalness: 0.5,
  });

  const phoneBodyMat = new THREE.MeshStandardMaterial({
    color: '#1c232e',
    roughness: 0.25,
    metalness: 0.85,
  });
  // Pantalla OLED nítida sin brillo especular quemado
  const phoneScreenMat = new THREE.MeshStandardMaterial({
    map: phoneScreenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: phoneScreenTex,
    emissiveIntensity: 0.85,
    roughness: 0.88,
    metalness: 0.0,
  });

  // ==========================================================================
  // 1. BOTAS NEGRAS + PIERNAS CONTINUAS CON JEANS OSCUROS (POSTURA A-STANCE)
  // ==========================================================================
  const lowerBody = new THREE.Group();
  root.add(lowerBody);

  const buildShoe = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 0.148, 0, 0.02);
    g.rotation.y = side * -0.17;

    const sole = new THREE.Mesh(makeRoundedBox(0.10, 0.026, 0.258, 0.011, 2), shoeSoleMat);
    sole.position.set(0, 0.013, 0.032);
    sole.castShadow = true;
    sole.receiveShadow = true;
    g.add(sole);

    const upper = new THREE.Mesh(makeRoundedBox(0.092, 0.064, 0.238, 0.022, 3), shoeMat);
    upper.position.set(0, 0.048, 0.026);
    upper.castShadow = true;
    g.add(upper);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.046, 18, 14), shoeMat);
    toe.scale.set(0.98, 0.6, 1.24);
    toe.position.set(0, 0.044, 0.115);
    toe.castShadow = true;
    g.add(toe);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.068, 18), shoeMat);
    collar.position.set(0, 0.09, -0.02);
    collar.castShadow = true;
    g.add(collar);

    for (let i = 0; i < 4; i++) {
      const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.034, 4, 8), shoeSoleMat);
      lace.rotation.z = Math.PI * 0.5;
      lace.position.set(0, 0.07 + i * 0.011, 0.076 - i * 0.019);
      g.add(lace);
    }

    return g;
  };

  lowerBody.add(buildShoe(-1));
  lowerBody.add(buildShoe(1));

  const legGeom = createSculptedLegGeometry();
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(legGeom, denimMat);
    leg.position.set(side * 0.146, 0.102, 0.0);
    leg.rotation.z = side * 0.072; // postura natural abierta en A
    leg.castShadow = true;
    leg.receiveShadow = true;
    lowerBody.add(leg);
  }

  // Cadera suave conectando ambas piernas
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.172, 24, 18), denimMat);
  pelvis.scale.set(1.04, 0.58, 0.66);
  pelvis.position.set(0, 0.875, 0.0);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  lowerBody.add(pelvis);

  // ==========================================================================
  // 2. TORSO ORGÁNICO (HOODIE NEGRO CON CIERRE + CAMISA GRIS CON CUELLO)
  // ==========================================================================
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.885, 0);
  root.add(upperBody);

  const torso = new THREE.Mesh(createSculptedTorsoGeometry(), hoodieMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBody.add(torso);

  // Pretina elástica sutil al borde inferior del hoodie
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.173, 0.168, 0.052, 32), hoodieRibMat);
  hem.scale.set(1.0, 1.0, 0.60);
  hem.position.set(0, 0.026, 0);
  hem.castShadow = true;
  upperBody.add(hem);

  // Hombros redondeados integrados suavemente
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.084, 20, 16), hoodieMat);
    shoulder.scale.set(1.02, 0.96, 0.98);
    shoulder.position.set(side * 0.195, 0.432, 0.0);
    shoulder.castShadow = true;
    upperBody.add(shoulder);
  }

  // Cierre metálico curvo siguiendo el contorno frontal del pecho
  const zipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0.104),
    new THREE.Vector3(0, 0.14, 0.104),
    new THREE.Vector3(0, 0.27, 0.118),
    new THREE.Vector3(0, 0.39, 0.126),
    new THREE.Vector3(0, 0.445, 0.116),
  ]);
  const zipTrack = new THREE.Mesh(new THREE.TubeGeometry(zipCurve, 18, 0.0046, 8, false), metalZipMat);
  upperBody.add(zipTrack);

  const zipSlider = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.024, 0.01), metalZipMat);
  zipSlider.position.set(0, 0.432, 0.123);
  zipSlider.rotation.x = 0.25;
  upperBody.add(zipSlider);

  // Bolsillos canguro divididos con bordes sutiles
  for (const side of [-1, 1]) {
    const pocket = new THREE.Mesh(makeRoundedBox(0.115, 0.138, 0.016, 0.008, 2), hoodieMat);
    pocket.position.set(side * 0.074, 0.125, 0.104);
    pocket.rotation.y = side * 0.28;
    pocket.castShadow = true;
    upperBody.add(pocket);
  }

  // Cordones del hoodie colgando sobre el pecho
  for (const side of [-1, 1]) {
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.052, 0.468, 0.095),
      new THREE.Vector3(side * 0.064, 0.385, 0.126),
      new THREE.Vector3(side * 0.062, 0.295, 0.122),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.004, 8, false), hoodieRibMat);
    upperBody.add(cord);

    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0042, 0.015, 8), metalZipMat);
    aglet.position.set(side * 0.062, 0.288, 0.122);
    upperBody.add(aglet);
  }

  // Capucha reposando detrás de la nuca y hombros (sin atravesar el pecho)
  const hoodBack = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.036, 14, 24, Math.PI * 1.08), hoodieMat);
  hoodBack.rotation.x = Math.PI * 0.56;
  hoodBack.rotation.z = Math.PI * 0.96;
  hoodBack.position.set(0, 0.495, -0.048);
  hoodBack.castShadow = true;
  upperBody.add(hoodBack);

  // Solapas V-neck del hoodie abriéndose para mostrar la camisa gris con cuello
  for (const side of [-1, 1]) {
    const lapelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.442, 0.116),
      new THREE.Vector3(side * 0.068, 0.488, 0.078),
      new THREE.Vector3(side * 0.096, 0.506, -0.012),
    ]);
    const lapel = new THREE.Mesh(new THREE.TubeGeometry(lapelCurve, 14, 0.016, 10, false), hoodieMat);
    upperBody.add(lapel);
  }

  // Camisa gris abotonada claramente visible en el cuello (detalle clave de la foto 3D)
  const shirtChest = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.076, 0.105, 20), shirtMat);
  shirtChest.scale.set(1.06, 1.0, 0.85);
  shirtChest.position.set(0, 0.488, 0.038);
  upperBody.add(shirtChest);

  for (const side of [-1, 1]) {
    const collarPoint = new THREE.Mesh(makeRoundedBox(0.056, 0.044, 0.012, 0.004, 2), shirtMat);
    collarPoint.position.set(side * 0.044, 0.525, 0.062);
    collarPoint.rotation.set(0.28, side * 0.52, side * -0.32);
    upperBody.add(collarPoint);
  }

  const shirtBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 10), hoodieRibMat);
  shirtBtn.rotation.x = Math.PI * 0.5;
  shirtBtn.position.set(0, 0.486, 0.098);
  upperBody.add(shirtBtn);

  // Cuello visible conectando cabeza y camisa
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.115, 20), skinMat);
  neck.position.set(0, 0.562, 0.006);
  neck.castShadow = true;
  upperBody.add(neck);

  // ==========================================================================
  // 3. CABEZA ESCULPIDA (ROSTRO LIMPIO, BARBA ENTRECANA INTEGRADA, ANTEOJOS)
  // ==========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.692, 0.012);
  upperBody.add(headGroup);

  const headMesh = new THREE.Mesh(createSculptedHeadGeometry(), headSkinMat);
  headMesh.rotation.y = -Math.PI * 0.5;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Nariz estilizada con puente y punta suaves
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.028, 6, 12), skinMat);
  noseBridge.position.set(0, -0.003, 0.111);
  noseBridge.rotation.x = -0.22;
  headGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 12), skinMat);
  noseTip.scale.set(1.14, 0.82, 0.92);
  noseTip.position.set(0, -0.018, 0.118);
  headGroup.add(noseTip);

  // Orejas 3D
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), skinMat);
    ear.scale.set(0.42, 1.05, 0.72);
    ear.position.set(side * 0.10, -0.004, -0.006);
    headGroup.add(ear);
  }

  // Ojos 3D expresivos + párpados con parpadeo natural
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#f6f5f2', roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.18 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.08 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const eyelids = [];
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.036, 0.016, 0.095);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 14, 12), eyeWhiteMat);
    sclera.scale.set(1.12, 0.78, 0.68);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0086, 12, 10), irisMat);
    iris.scale.set(1.0, 1.0, 0.55);
    iris.position.set(0, 0, 0.0068);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0044, 10, 10), pupilMat);
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(0, 0, 0.0096);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0019, 8, 8), catchlightMat);
    glint.position.set(0.0028, 0.0028, 0.0112);
    eyeGroup.add(glint);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      skinMat
    );
    lid.scale.set(1.15, 0.88, 0.76);
    lid.rotation.x = -0.82;
    eyeGroup.add(lid);
    eyelids.push(lid);

    headGroup.add(eyeGroup);

    // Ceja 3D natural
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0058, 0.028, 6, 10), hairMat);
    brow.rotation.z = Math.PI * 0.5 + side * -0.09;
    brow.rotation.y = side * -0.22;
    brow.position.set(side * 0.037, 0.04, 0.104);
    headGroup.add(brow);
  }

  // Cabello esculpido ceñido a la cabeza con volumen superior natural
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat
  );
  hairCap.scale.set(0.92, 1.15, 1.02);
  hairCap.position.set(0, 0.014, -0.006);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // Peinado lateral suave integrado sin puntas salientes
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 16), hairMat);
  hairTop.scale.set(1.06, 0.42, 0.96);
  hairTop.position.set(0.006, 0.114, 0.016);
  hairTop.rotation.set(0.12, 0.06, -0.08);
  headGroup.add(hairTop);

  // Anteojos clásicos de marco oscuro con doble puente
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.013, 0.111);

  for (const side of [-1, 1]) {
    const rim = new THREE.Group();
    rim.position.set(side * 0.039, 0, 0);
    rim.rotation.y = side * -0.10;

    const w = 0.054;
    const h = 0.040;
    const t = 0.0032;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.0045), glassesFrameMat);
    topBar.position.y = h * 0.5;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.90, t, 0.0045), glassesFrameMat);
    botBar.position.y = -h * 0.5;
    const outBar = new THREE.Mesh(new THREE.BoxGeometry(t, h, 0.0045), glassesFrameMat);
    outBar.position.x = side * w * 0.5;
    const inBar = new THREE.Mesh(new THREE.BoxGeometry(t, h * 0.90, 0.0045), glassesFrameMat);
    inBar.position.x = -side * w * 0.48;
    rim.add(topBar, botBar, outBar, inBar);

    const lens = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.004, h - 0.004), glassesLensMat);
    lens.position.z = -0.001;
    rim.add(lens);

    glassesGroup.add(rim);

    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.0034, 0.0042, 0.116), glassesFrameMat);
    temple.position.set(side * 0.072, 0.011, -0.056);
    temple.rotation.y = side * -0.15;
    glassesGroup.add(temple);
  }

  const bridgeTop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.003, 0.0045), glassesFrameMat);
  bridgeTop.position.set(0, 0.0185, 0.001);
  const bridgeMid = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.003, 0.0045), glassesFrameMat);
  bridgeMid.position.set(0, 0.007, 0.002);
  glassesGroup.add(bridgeTop, bridgeMid);
  headGroup.add(glassesGroup);

  // ==========================================================================
  // ELEMENTO INTERACTIVO #1: VINCHA AURICULARES (HEADPHONES)
  // ==========================================================================
  const headphonesGroup = new THREE.Group();
  headphonesGroup.name = 'Headphones';
  headGroup.add(headphonesGroup);

  const bandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.124, 0.018, -0.005),
    new THREE.Vector3(-0.121, 0.115, -0.005),
    new THREE.Vector3(-0.070, 0.162, -0.005),
    new THREE.Vector3(0.0, 0.175, -0.005),
    new THREE.Vector3(0.070, 0.162, -0.005),
    new THREE.Vector3(0.121, 0.115, -0.005),
    new THREE.Vector3(0.124, 0.018, -0.005),
  ]);
  const bandMesh = new THREE.Mesh(
    new THREE.TubeGeometry(bandCurve, 32, 0.0145, 12, false),
    headphoneBodyMat
  );
  bandMesh.scale.set(1.0, 1.0, 1.45);
  bandMesh.castShadow = true;
  headphonesGroup.add(bandMesh);

  const padCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.076, 0.148, -0.005),
    new THREE.Vector3(0.0, 0.161, -0.005),
    new THREE.Vector3(0.076, 0.148, -0.005),
  ]);
  const topPad = new THREE.Mesh(
    new THREE.TubeGeometry(padCurve, 18, 0.011, 10, false),
    headphonePadMat
  );
  topPad.scale.set(1, 0.82, 1.32);
  headphonesGroup.add(topPad);

  for (const side of [-1, 1]) {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(side * 0.124, -0.004, -0.005);

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.0075, 0.052, 0.014), headphoneMetalMat);
    slider.position.set(side * 0.006, 0.042, 0);
    cupGroup.add(slider);

    const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0155, 14, 26), headphonePadMat);
    cushion.rotation.y = Math.PI * 0.5;
    cushion.scale.set(1.0, 1.18, 1.0);
    cushion.position.set(side * -0.006, 0, 0);
    cupGroup.add(cushion);

    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.030, 24), headphoneBodyMat);
    shell.rotation.z = Math.PI * 0.5;
    shell.scale.set(1.16, 1.0, 0.96);
    shell.position.set(side * 0.011, 0, 0);
    shell.castShadow = true;
    cupGroup.add(shell);

    const rgbRing = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0042, 10, 28), headphoneRgbMat);
    rgbRing.rotation.y = Math.PI * 0.5;
    rgbRing.scale.set(1.0, 1.16, 1.0);
    rgbRing.position.set(side * 0.027, 0, 0);
    cupGroup.add(rgbRing);

    headphonesGroup.add(cupGroup);
  }
  tagInteractive(headphonesGroup, 'headphones');

  // ==========================================================================
  // ELEMENTO INTERACTIVO #2: MOCHILA TÁCTICA NEGRA (MOLLE — IMAGEN 2)
  // ==========================================================================
  const backpackGroup = new THREE.Group();
  backpackGroup.name = 'TacticalBackpack';
  upperBody.add(backpackGroup);

  // Correas acolchadas frontales siguiendo los hombros y pecho esculpidos
  for (const side of [-1, 1]) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.112, 0.455, -0.105),
      new THREE.Vector3(side * 0.140, 0.482, 0.012),
      new THREE.Vector3(side * 0.136, 0.365, 0.112),
      new THREE.Vector3(side * 0.145, 0.215, 0.105),
      new THREE.Vector3(side * 0.178, 0.125, 0.01),
      new THREE.Vector3(side * 0.155, 0.095, -0.115),
    ]);
    const strap = new THREE.Mesh(
      new THREE.TubeGeometry(strapCurve, 28, 0.023, 10, false),
      backpackMat
    );
    strap.scale.set(1.0, 1.0, 0.44);
    strap.castShadow = true;
    backpackGroup.add(strap);

    const buckle = new THREE.Mesh(makeRoundedBox(0.030, 0.034, 0.015, 0.004, 2), buckleMat);
    buckle.position.set(side * 0.142, 0.235, 0.114);
    buckle.rotation.y = side * 0.34;
    backpackGroup.add(buckle);

    const strapWeb = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.15, 0.006), webbingMat);
    strapWeb.position.set(side * 0.138, 0.355, 0.118);
    strapWeb.rotation.y = side * 0.28;
    backpackGroup.add(strapWeb);
  }

  // Cuerpo trasero de la mochila táctica (fiel a la foto 2)
  const packBody = new THREE.Group();
  packBody.position.set(0, 0.275, -0.195);
  backpackGroup.add(packBody);

  const mainPack = new THREE.Mesh(makeRoundedBox(0.355, 0.485, 0.175, 0.036, 3), backpackMat);
  mainPack.castShadow = true;
  mainPack.receiveShadow = true;
  packBody.add(mainPack);

  // Costura / cremallera perimetral metálica del compartimento principal
  const mainZip = new THREE.Mesh(makeRoundedBox(0.36, 0.46, 0.008, 0.002, 1), metalZipMat);
  mainZip.position.set(0, 0.005, 0.012);
  packBody.add(mainZip);

  // Manija superior reforzada
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.068, 0.24, -0.01),
    new THREE.Vector3(-0.04, 0.285, -0.01),
    new THREE.Vector3(0.04, 0.285, -0.01),
    new THREE.Vector3(0.068, 0.24, -0.01),
  ]);
  const topHandle = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 16, 0.011, 8, false),
    webbingMat
  );
  packBody.add(topHandle);

  // Bolsillo superior con 2 filas de velcro / cinchas MOLLE (fiel a la imagen 2)
  const upperPocket = new THREE.Mesh(makeRoundedBox(0.305, 0.148, 0.072, 0.022, 3), backpackMat);
  upperPocket.position.set(0, 0.138, -0.104);
  upperPocket.castShadow = true;
  packBody.add(upperPocket);

  for (let row = 0; row < 2; row++) {
    const ry = 0.165 - row * 0.048;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.024, 0.011), webbingMat);
    strip.position.set(0, ry, -0.142);
    packBody.add(strip);
    for (let col = -2; col <= 2; col++) {
      const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.014), buckleMat);
      stitch.position.set(col * 0.052, ry, -0.143);
      packBody.add(stitch);
    }
  }

  // Bolsillo inferior con 4 filas de cinchas MOLLE (fiel a la imagen 2)
  const lowerPocket = new THREE.Mesh(makeRoundedBox(0.312, 0.252, 0.082, 0.024, 3), backpackMat);
  lowerPocket.position.set(0, -0.082, -0.108);
  lowerPocket.castShadow = true;
  packBody.add(lowerPocket);

  for (let row = 0; row < 4; row++) {
    const ry = -0.006 - row * 0.048;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.024, 0.012), webbingMat);
    strip.position.set(0, ry, -0.151);
    packBody.add(strip);
    for (let col = -3; col <= 3; col++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.015), buckleMat);
      bar.position.set(col * 0.042, ry, -0.152);
      packBody.add(bar);
    }
  }

  // Tiradores paracord + cursores metálicos de cierres
  const addZipPull = (x, y, z) => {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.014, 0.008), metalZipMat);
    head.position.set(x, y + 0.012, z);
    packBody.add(head);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0034, 6, 12), webbingMat);
    ring.position.set(x, y, z);
    ring.rotation.x = 0.25;
    packBody.add(ring);
  };
  addZipPull(-0.045, 0.046, -0.154);
  addZipPull(0.025, 0.046, -0.154);
  addZipPull(-0.148, 0.145, -0.125);
  addZipPull(0.148, 0.145, -0.125);

  // Laterales: MOLLE lateral, correa diagonal de compresión con hebilla y bolsillo lateral
  for (const side of [-1, 1]) {
    const sidePocket = new THREE.Mesh(makeRoundedBox(0.032, 0.138, 0.134, 0.01, 2), backpackMat);
    sidePocket.position.set(side * 0.184, -0.152, -0.012);
    packBody.add(sidePocket);

    for (let r = 0; r < 2; r++) {
      const sideWeb = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.023, 0.128), webbingMat);
      sideWeb.position.set(side * 0.183, 0.12 - r * 0.048, -0.01);
      packBody.add(sideWeb);
    }

    const compStrap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.155), webbingMat);
    compStrap.position.set(side * 0.185, 0.008, -0.01);
    compStrap.rotation.x = 0.58;
    packBody.add(compStrap);

    const sideBuckle = new THREE.Mesh(makeRoundedBox(0.022, 0.036, 0.042, 0.005, 2), buckleMat);
    sideBuckle.position.set(side * 0.188, 0.042, 0.034);
    packBody.add(sideBuckle);
  }
  tagInteractive(backpackGroup, 'backpack');

  // ==========================================================================
  // 4. BRAZO DERECHO + ELEMENTO INTERACTIVO #3: NOTEBOOK PLATEADA CON LOGO CQ
  // ==========================================================================
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.222, 0.425, 0.0);
  rightArmPivot.rotation.set(0.05, 0.06, -0.14);
  upperBody.add(rightArmPivot);

  const rightUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 12, 18), hoodieMat);
  rightUpperArm.position.set(0, -0.135, 0);
  rightUpperArm.castShadow = true;
  rightArmPivot.add(rightUpperArm);

  const rightForearmGroup = new THREE.Group();
  rightForearmGroup.position.set(0, -0.265, 0);
  rightForearmGroup.rotation.set(-0.14, 0.0, 0.08);
  rightArmPivot.add(rightForearmGroup);

  const rightForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.21, 12, 18), hoodieMat);
  rightForearm.position.set(0, -0.125, 0);
  rightForearm.castShadow = true;
  rightForearmGroup.add(rightForearm);

  const rightCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.046, 16), hoodieRibMat);
  rightCuff.position.set(0, -0.252, 0);
  rightForearmGroup.add(rightCuff);

  const rightHand = new THREE.Group();
  rightHand.position.set(0, -0.305, 0.015);
  rightForearmGroup.add(rightHand);

  const rPalm = new THREE.Mesh(makeRoundedBox(0.054, 0.084, 0.038, 0.014, 2), skinMat);
  rPalm.castShadow = true;
  rightHand.add(rPalm);

  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.034, 5, 8), skinMat);
    finger.position.set(-0.012, -0.050, -0.018 + i * 0.013);
    finger.rotation.z = 0.42;
    rightHand.add(finger);
  }
  const rThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.034, 5, 8), skinMat);
  rThumb.position.set(0.022, -0.020, 0.022);
  rThumb.rotation.set(0.35, 0, -0.45);
  rightHand.add(rThumb);

  // --- NOTEBOOK PLATEADA CON LOGO CQ ---
  const notebookGroup = new THREE.Group();
  notebookGroup.name = 'SilverNotebook';
  notebookGroup.position.set(-0.044, -0.072, 0.028);
  notebookGroup.rotation.set(0.18, -0.44, 0.12);
  rightHand.add(notebookGroup);

  const nbW = 0.34;
  const nbH = 0.235;
  const nbD = 0.018;

  const nbChassis = new THREE.Mesh(makeRoundedBox(nbW, nbH, nbD, 0.007, 3), laptopAluminumMat);
  nbChassis.castShadow = true;
  nbChassis.receiveShadow = true;
  notebookGroup.add(nbChassis);

  const lidPlate = new THREE.Mesh(new THREE.PlaneGeometry(nbW - 0.014, nbH - 0.014), laptopLidFaceMat);
  lidPlate.position.set(0, 0, nbD * 0.5 + 0.0012);
  notebookGroup.add(lidPlate);

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.003, 10), laptopDarkEdgeMat);
      foot.rotation.x = Math.PI * 0.5;
      foot.position.set(sx * (nbW * 0.38), sy * (nbH * 0.36), -nbD * 0.5 - 0.001);
      notebookGroup.add(foot);
    }
  }

  for (let i = 0; i < 2; i++) {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.014, 0.006), laptopDarkEdgeMat);
    port.position.set(nbW * 0.5 + 0.0005, 0.04 - i * 0.024, 0);
    notebookGroup.add(port);
  }

  tagInteractive(notebookGroup, 'notebook');

  // ==========================================================================
  // 5. BRAZO IZQUIERDO + ELEMENTO INTERACTIVO #4: SMARTPHONE
  // ==========================================================================
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.222, 0.425, 0.0);
  leftArmPivot.rotation.set(-0.08, -0.06, 0.14);
  upperBody.add(leftArmPivot);

  const leftUpperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 12, 18), hoodieMat);
  leftUpperArm.position.set(0, -0.135, 0);
  leftUpperArm.castShadow = true;
  leftArmPivot.add(leftUpperArm);

  const leftForearmGroup = new THREE.Group();
  leftForearmGroup.position.set(0, -0.265, 0);
  leftForearmGroup.rotation.set(-0.82, -0.16, -0.10);
  leftArmPivot.add(leftForearmGroup);

  const leftForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.21, 12, 18), hoodieMat);
  leftForearm.position.set(0, -0.125, 0);
  leftForearm.castShadow = true;
  leftForearmGroup.add(leftForearm);

  const leftCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.046, 16), hoodieRibMat);
  leftCuff.position.set(0, -0.252, 0);
  leftForearmGroup.add(leftCuff);

  const leftHand = new THREE.Group();
  leftHand.position.set(0, -0.305, 0.012);
  leftForearmGroup.add(leftHand);

  const lPalm = new THREE.Mesh(makeRoundedBox(0.056, 0.082, 0.036, 0.014, 2), skinMat);
  lPalm.castShadow = true;
  leftHand.add(lPalm);

  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0082, 0.034, 5, 8), skinMat);
    finger.position.set(0.022, -0.036 + i * 0.014, 0.016);
    finger.rotation.set(0.95, 0, -0.32);
    leftHand.add(finger);
  }
  const lThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0094, 0.034, 5, 8), skinMat);
  lThumb.position.set(-0.032, -0.016, 0.012);
  lThumb.rotation.set(0.45, 0.2, 0.35);
  leftHand.add(lThumb);

  // --- SMARTPHONE EN LA MANO IZQUIERDA (UI NITIDA SIN REFLEJO QUEMADO) ---
  const smartphoneGroup = new THREE.Group();
  smartphoneGroup.name = 'Smartphone';
  smartphoneGroup.position.set(-0.004, -0.026, 0.046);
  smartphoneGroup.rotation.set(0.76, -0.14, 0.06);
  leftHand.add(smartphoneGroup);

  const phW = 0.084;
  const phH = 0.168;
  const phD = 0.010;

  const phBody = new THREE.Mesh(makeRoundedBox(phW, phH, phD, 0.0038, 3), phoneBodyMat);
  phBody.castShadow = true;
  smartphoneGroup.add(phBody);

  const phScreen = new THREE.Mesh(new THREE.PlaneGeometry(phW - 0.009, phH - 0.011), phoneScreenMat);
  phScreen.position.set(0, 0, phD * 0.5 + 0.0014);
  smartphoneGroup.add(phScreen);

  const camIsland = new THREE.Mesh(makeRoundedBox(0.032, 0.034, 0.004, 0.002, 2), buckleMat);
  camIsland.position.set(0.016, 0.052, -phD * 0.5 - 0.002);
  smartphoneGroup.add(camIsland);

  tagInteractive(smartphoneGroup, 'smartphone');

  scene.add(root);

  // ==========================================================================
  // ANIMACIONES ORGÁNICAS
  // ==========================================================================
  const animState = {
    blinkTimer: 2.6,
    blinkProgress: 0,
    targetYaw: 0,
    currentYaw: 0,
    targetNotebookBoost: 0,
    currentNotebookBoost: 0,
    targetPhoneBoost: 0,
    currentPhoneBoost: 0,
    headLookX: 0,
    headLookY: 0,
  };

  function setRgbColor(hex) {
    headphoneRgbMat.color.set(hex);
    headphoneRgbMat.emissive.set(hex);
  }

  function setFocusMode(focusId, immediate = false) {
    // Giro -2.58 rad (-148°) para mostrar de frente 3/4 la mochila táctica MOLLE hacia la cámara
    animState.targetYaw = focusId === 'backpack' ? -2.58 : 0.0;
    animState.targetNotebookBoost = focusId === 'notebook' ? 1.0 : 0.0;
    animState.targetPhoneBoost = focusId === 'smartphone' ? 1.0 : 0.0;
    if (immediate) {
      animState.currentYaw = animState.targetYaw;
      animState.currentNotebookBoost = animState.targetNotebookBoost;
      animState.currentPhoneBoost = animState.targetPhoneBoost;
      root.rotation.y = animState.currentYaw;
    }
  }

  function setHoverItem(hoverId) {
    headphoneRgbMat.emissiveIntensity = hoverId === 'headphones' ? 2.8 : 1.75;
    laptopLidFaceMat.emissiveIntensity = hoverId === 'notebook' ? 1.1 : 0.45;
    phoneScreenMat.emissiveIntensity = hoverId === 'smartphone' ? 1.15 : 0.85;
    if (hoverId === 'backpack') {
      backpackMat.emissive.set('#e5a038');
      backpackMat.emissiveIntensity = 0.16;
    } else {
      backpackMat.emissiveIntensity = 0.0;
    }
  }

  function update(dt, elapsed, pointerX, pointerY, activeFocus) {
    const breath = Math.sin(elapsed * 1.7);
    upperBody.position.y = 0.885 + breath * 0.005;
    upperBody.scale.set(1 + breath * 0.005, 1, 1 + breath * 0.007);

    const yawEase = Math.min(1, dt * 5.2);
    animState.currentYaw += (animState.targetYaw - animState.currentYaw) * yawEase;
    root.rotation.y = animState.currentYaw;

    const nbEase = Math.min(1, dt * 5.5);
    animState.currentNotebookBoost += (animState.targetNotebookBoost - animState.currentNotebookBoost) * nbEase;
    const nb = animState.currentNotebookBoost;
    rightArmPivot.rotation.set(0.05 - nb * 0.56, 0.06 + nb * 0.26, -0.14 - nb * 0.05);
    rightForearmGroup.rotation.set(-0.14 - nb * 0.44, 0.0, 0.08);
    notebookGroup.rotation.set(0.18 + nb * 0.68, -0.44 + nb * 0.42, 0.12 - nb * 0.10);

    animState.currentPhoneBoost += (animState.targetPhoneBoost - animState.currentPhoneBoost) * nbEase;
    const ph = animState.currentPhoneBoost;
    leftArmPivot.rotation.set(-0.08 - ph * 0.26, -0.06 - ph * 0.12, 0.14 - ph * 0.06);
    leftForearmGroup.rotation.set(-0.82 - ph * 0.34, -0.16 + ph * 0.18, -0.10);
    smartphoneGroup.rotation.set(0.76 + ph * 0.32, -0.14 + ph * 0.10, 0.06 - ph * 0.06);

    const lookStrength = activeFocus === 'backpack' ? 0.0 : activeFocus ? 0.05 : 0.16;
    const targetHX = pointerX * lookStrength;
    const targetHY = -pointerY * lookStrength * 0.55;
    animState.headLookX += (targetHX - animState.headLookX) * Math.min(1, dt * 4);
    animState.headLookY += (targetHY - animState.headLookY) * Math.min(1, dt * 4);
    headGroup.rotation.y = animState.headLookX + Math.sin(elapsed * 0.65) * 0.025;
    headGroup.rotation.x = animState.headLookY + Math.sin(elapsed * 0.9) * 0.015;

    animState.blinkTimer -= dt;
    if (animState.blinkTimer <= 0) {
      animState.blinkProgress += dt * 11.5;
      const blinkAmt = Math.sin(Math.min(Math.PI, animState.blinkProgress));
      for (const lid of eyelids) {
        lid.rotation.x = -0.82 + blinkAmt * 0.88;
      }
      if (animState.blinkProgress >= Math.PI) {
        animState.blinkProgress = 0;
        animState.blinkTimer = 2.8 + Math.random() * 2.8;
      }
    }
  }

  function getAnchorWorldPosition(id, out = new THREE.Vector3()) {
    switch (id) {
      case 'headphones':
        headphonesGroup.getWorldPosition(out);
        out.y += 0.175;
        return out;
      case 'backpack':
        if (Math.abs(animState.currentYaw) > 1.0) {
          packBody.getWorldPosition(out);
        } else {
          upperBody.localToWorld(out.set(0.15, 0.42, 0.06));
        }
        return out;
      case 'notebook':
        notebookGroup.getWorldPosition(out);
        out.x -= 0.08;
        out.y -= 0.08;
        return out;
      case 'smartphone':
        smartphoneGroup.getWorldPosition(out);
        out.x += 0.04;
        return out;
      default:
        return out.set(0, 1.2, 0);
    }
  }

  return {
    root,
    groups: {
      headphones: headphonesGroup,
      backpack: backpackGroup,
      notebook: notebookGroup,
      smartphone: smartphoneGroup,
    },
    setRgbColor,
    setFocusMode,
    setHoverItem,
    getAnchorWorldPosition,
    update,
  };
}

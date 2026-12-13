import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

// Path exacto del icono CQ (img/icon.svg, viewBox 0 0 10000 10000)
const CQ_ICON_PATH =
  'M3254.5 8356.08l2052.86 0c156.84,0 292.93,55.36 408.26,166.07 115.32,110.72 173,244.5 173,401.34 0,156.85 -57.67,290.63 -173,401.35 -115.33,110.72 -251.42,166.07 -408.26,166.07l-2124.36 0c-272.18,0 -551.28,-85.34 -839.6,-256.04 -288.32,-170.69 -489,-362.13 -602.02,-574.33l-1305.53 -2534.94c-175.3,-364.44 -262.95,-738.11 -262.95,-1121 0,-424.41 83.04,-791.16 249.11,-1102.54l1319.37 -2507.26c126.86,-235.27 322.92,-440.56 588.18,-618.16 267.56,-177.61 523.6,-267.56 772.7,-267.56l2246.62 0c156.84,0 290.63,55.36 401.34,168.38 110.72,113.02 166.07,246.8 166.07,399.04 0,156.84 -55.36,292.94 -166.07,408.26 -110.72,115.33 -246.8,173 -403.66,173l-2175.11 0c-179.91,-4.62 -327.54,99.18 -438.24,313.69l-1247.86 2357.33c-96.88,184.52 -147.63,403.65 -149.93,652.76 6.92,262.95 64.58,498.22 170.69,701.2l1194.81 2315.81c110.72,239.89 295.24,357.52 553.58,357.52zm1754.15 -5358.19l2419.6 -2089.76c325.23,-265.26 657.38,-399.04 1001.06,-399.04 378.28,0 705.82,138.4 982.6,412.88 276.8,274.48 415.19,569.72 415.19,883.42l0 3473.71c0,657.38 -281.41,1224.8 -844.21,1702.26l-756.56 638.92 283.72 735.8 756.56 0c154.54,0 288.32,55.36 396.73,166.07 108.41,110.72 163.77,244.5 163.77,401.34 0,156.85 -55.36,290.63 -163.77,401.35 -110.72,110.72 -244.5,166.07 -399.04,166.07l-1545.41 0 -419.8 -1084.1 -772.7 652.76c-339.07,288.33 -682.75,431.33 -1031.04,431.33 -396.74,0 -728.88,-136.09 -996.44,-408.26 -267.57,-272.18 -401.35,-602.02 -401.35,-989.52l0 -3169.24c0,-394.43 59.98,-735.8 182.22,-1021.82 122.25,-286.02 364.44,-588.18 728.88,-904.18zm3164.63 -1259.4l-2417.3 2087.46c-209.9,184.52 -350.6,359.82 -419.8,528.2 -69.2,166.07 -103.8,401.35 -103.8,708.12l0 2957.04c0,232.96 89.96,350.6 269.87,350.6 71.5,2.3 143.01,-25.37 209.9,-85.34l1153.29 -989.52 -373.67 -982.6c-55.36,-129.17 -83.04,-242.2 -83.04,-336.76 0,-138.4 55.36,-262.96 168.38,-373.67 110.72,-110.71 244.5,-166.07 396.74,-166.07 262.94,-11.54 440.55,92.26 525.9,311.39l297.55 770.4c318.31,-267.56 546.66,-484.38 680.44,-652.76 133.78,-168.38 200.67,-366.74 200.67,-595.1l0 -3328.4c0,-189.14 -87.65,-283.7 -260.64,-283.7 -94.57,-4.62 -177.61,23.06 -244.5,80.72z';

// ============================================================================
// 1. TEXTURA DE CUADRÍCULA CONTINUA DE LA HABITACIÓN
// ============================================================================
export function createGridTextures({
  baseColor = '#122a47',
  gridColor = '#e29e36',
  tileSize = 0.4,
  lineWidthPx = 24,
  maxAnisotropy = 8,
} = {}) {
  const S = 512;
  const halfLine = lineWidthPx * 0.5;
  const baseRgb = hexToRgb(baseColor);
  const lineRgb = hexToRgb(gridColor);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = S;
  colorCanvas.height = S;
  const colorCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = S;
  roughCanvas.height = S;
  const roughCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = S;
  bumpCanvas.height = S;
  const bumpCtx = bumpCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = S;
  emissiveCanvas.height = S;
  const emissiveCtx = emissiveCanvas.getContext('2d');

  const rand = mulberry32(4219);
  const img = colorCtx.createImageData(S, S);
  const data = img.data;

  for (let y = 0; y < S; y++) {
    const dy = Math.min(y, S - 1 - y);
    for (let x = 0; x < S; x++) {
      const dx = Math.min(x, S - 1 - x);
      const p = (y * S + x) * 4;
      const n = (rand() - 0.5) * 2.0;
      const edgeDist = Math.min(dx, dy);

      if (edgeDist < halfLine) {
        const grain = n * 4.0;
        const edgeFade = edgeDist > halfLine - 1.5 ? (halfLine - edgeDist) / 1.5 : 1.0;

        const rLine = Math.min(255, Math.max(0, lineRgb.r + grain));
        const gLine = Math.min(255, Math.max(0, lineRgb.g + grain * 0.85));
        const bLine = Math.min(255, Math.max(0, lineRgb.b + grain * 0.65));

        const rBase = Math.min(255, Math.max(0, baseRgb.r + n * 2.8));
        const gBase = Math.min(255, Math.max(0, baseRgb.g + n * 3.0));
        const bBase = Math.min(255, Math.max(0, baseRgb.b + n * 3.5));

        data[p] = rBase + (rLine - rBase) * edgeFade;
        data[p + 1] = gBase + (gLine - gBase) * edgeFade;
        data[p + 2] = bBase + (bLine - bBase) * edgeFade;
        data[p + 3] = 255;
      } else {
        const distFromLine = edgeDist - halfLine;
        const seamShade = distFromLine < 6 ? 0.92 + (distFromLine / 6) * 0.08 : 1.0;
        const grain = n * 3.0;

        data[p] = Math.min(255, Math.max(0, baseRgb.r * seamShade + grain));
        data[p + 1] = Math.min(255, Math.max(0, baseRgb.g * seamShade + grain * 1.05));
        data[p + 2] = Math.min(255, Math.max(0, baseRgb.b * seamShade + grain * 1.15));
        data[p + 3] = 255;
      }
    }
  }
  colorCtx.putImageData(img, 0, 0);

  roughCtx.fillStyle = 'rgb(218, 218, 218)';
  roughCtx.fillRect(0, 0, S, S);
  roughCtx.fillStyle = 'rgb(148, 148, 148)';
  roughCtx.fillRect(0, 0, S, halfLine);
  roughCtx.fillRect(0, S - halfLine, S, halfLine);
  roughCtx.fillRect(0, 0, halfLine, S);
  roughCtx.fillRect(S - halfLine, 0, halfLine, S);

  bumpCtx.fillStyle = 'rgb(142, 142, 142)';
  bumpCtx.fillRect(0, 0, S, S);
  bumpCtx.fillStyle = 'rgb(106, 106, 106)';
  bumpCtx.fillRect(0, 0, S, halfLine);
  bumpCtx.fillRect(0, S - halfLine, S, halfLine);
  bumpCtx.fillRect(0, 0, halfLine, S);
  bumpCtx.fillRect(S - halfLine, 0, halfLine, S);

  emissiveCtx.fillStyle = '#000000';
  emissiveCtx.fillRect(0, 0, S, S);
  emissiveCtx.fillStyle = gridColor;
  emissiveCtx.fillRect(0, 0, S, halfLine);
  emissiveCtx.fillRect(0, S - halfLine, S, halfLine);
  emissiveCtx.fillRect(0, 0, halfLine, S);
  emissiveCtx.fillRect(S - halfLine, 0, halfLine, S);

  const tilesPerUnit = 1 / tileSize;

  const configure = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(tilesPerUnit, tilesPerUnit);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    roughnessMap: configure(roughCanvas, false),
    bumpMap: configure(bumpCanvas, false),
    emissiveMap: configure(emissiveCanvas, true),
  };
}

// ============================================================================
// 2. MAPAS DE OCLUSIÓN AMBIENTAL (AO)
// ============================================================================
export function createFloorAOTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);

  const radial = ctx.createRadialGradient(S * 0.5, S * 0.5, S * 0.12, S * 0.5, S * 0.5, S * 0.72);
  radial.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
  radial.addColorStop(0.65, 'rgba(224, 224, 224, 1)');
  radial.addColorStop(1.0, 'rgba(130, 130, 130, 1)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, S, S);

  const edgeSize = S * 0.16;
  const drawEdge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  drawEdge(0, 0, 0, edgeSize, 0, 0, S, edgeSize);
  drawEdge(0, S, 0, S - edgeSize, 0, S - edgeSize, S, edgeSize);
  drawEdge(0, 0, edgeSize, 0, 0, 0, edgeSize, S);
  drawEdge(S, 0, S - edgeSize, 0, S - edgeSize, 0, edgeSize, S);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createWallAOTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);

  const vGrad = ctx.createLinearGradient(0, 0, 0, S);
  vGrad.addColorStop(0.0, 'rgba(160, 160, 160, 1)');
  vGrad.addColorStop(0.18, 'rgba(248, 248, 248, 1)');
  vGrad.addColorStop(0.55, 'rgba(255, 255, 255, 1)');
  vGrad.addColorStop(0.84, 'rgba(202, 202, 202, 1)');
  vGrad.addColorStop(1.0, 'rgba(128, 128, 128, 1)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, S, S);

  const sideW = S * 0.22;
  const gLeft = ctx.createLinearGradient(0, 0, sideW, 0);
  gLeft.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
  gLeft.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gLeft;
  ctx.fillRect(0, 0, sideW, S);

  const gRight = ctx.createLinearGradient(S, 0, S - sideW, 0);
  gRight.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
  gRight.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gRight;
  ctx.fillRect(S - sideW, 0, sideW, S);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 3. TAPA DE NOTEBOOK PLATEADA CON LOGO CQ (MARCA)
// ============================================================================
export function createNotebookLidTextures(maxAnisotropy = 8) {
  const W = 1024;
  const H = 680;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = W;
  emissiveCanvas.height = H;
  const eCtx = emissiveCanvas.getContext('2d');

  const rand = mulberry32(7711);

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0.0, '#d0d7e0');
  grad.addColorStop(0.35, '#e5eaf1');
  grad.addColorStop(0.68, '#bcc4ce');
  grad.addColorStop(1.0, '#a0a9b5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 950; i++) {
    const y = rand() * H;
    const alpha = 0.02 + rand() * 0.04;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(30,40,55,${alpha})`;
    ctx.fillRect(0, y, W, 1.2);
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  const logoSize = 264;
  const path = new Path2D(CQ_ICON_PATH);

  ctx.save();
  ctx.translate((W - logoSize) * 0.5, (H - logoSize) * 0.5);
  ctx.scale(logoSize / 10000, logoSize / 10000);

  ctx.save();
  ctx.translate(140, 140);
  ctx.fillStyle = 'rgba(18, 32, 52, 0.28)';
  ctx.fill(path);
  ctx.restore();

  const logoGrad = ctx.createLinearGradient(0, 0, 10000, 10000);
  logoGrad.addColorStop(0, '#0e7ae6');
  logoGrad.addColorStop(0.5, '#005fbf');
  logoGrad.addColorStop(1, '#00428a');
  ctx.fillStyle = logoGrad;
  ctx.fill(path);

  ctx.strokeStyle = 'rgba(170, 215, 255, 0.65)';
  ctx.lineWidth = 110;
  ctx.stroke(path);
  ctx.restore();

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, W, H);
  eCtx.save();
  eCtx.translate((W - logoSize) * 0.5, (H - logoSize) * 0.5);
  eCtx.scale(logoSize / 10000, logoSize / 10000);
  eCtx.shadowColor = '#3a95ff';
  eCtx.shadowBlur = 18;
  eCtx.fillStyle = '#3190ff';
  eCtx.fill(path);
  eCtx.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap };
}

// ============================================================================
// 4. PANTALLA INTERNA DE LA NOTEBOOK ABIERTA (IDENTIDAD CQ + DASHBOARD)
// ============================================================================
export function createNotebookScreenTexture(maxAnisotropy = 8) {
  const W = 1024;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Fondo nocturno azul marino
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#091527');
  bg.addColorStop(0.55, '#0f2340');
  bg.addColorStop(1, '#07101d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Grilla sutil holodeck
  ctx.strokeStyle = 'rgba(229, 160, 56, 0.12)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Barra superior tipo sistema
  ctx.fillStyle = 'rgba(6, 14, 26, 0.85)';
  ctx.fillRect(0, 0, W, 42);
  ctx.fillStyle = '#5aa2ff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CQ // WORKSTATION', 24, 26);

  ctx.fillStyle = '#e5a038';
  ctx.textAlign = 'right';
  ctx.fillText('BUENOS AIRES · AR   ● ONLINE', W - 24, 26);

  // Tarjeta central de presentación con marca CQ
  ctx.fillStyle = 'rgba(8, 19, 36, 0.80)';
  ctx.strokeStyle = 'rgba(90, 162, 255, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(72, 82, W - 144, 300, 22);
  ctx.fill();
  ctx.stroke();

  // Logo CQ grande a la izquierda de la tarjeta
  const path = new Path2D(CQ_ICON_PATH);
  ctx.save();
  ctx.translate(128, 152);
  ctx.scale(156 / 10000, 156 / 10000);
  ctx.fillStyle = '#5aa2ff';
  ctx.fill(path);
  ctx.restore();

  // Texto principal de identidad
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e5a038';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('ANALISTA TÉCNICO', 330, 178);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px monospace';
  ctx.fillText('CARLOS QUEVEDO', 330, 232);

  ctx.fillStyle = '#b4c7e0';
  ctx.font = '22px sans-serif';
  ctx.fillText('Seguridad Electrónica · Control de Accesos', 330, 274);
  ctx.fillStyle = '#8fa9cc';
  ctx.font = '18px sans-serif';
  ctx.fillText('Consultoría técnica orientada a soporte de sistemas', 330, 312);

  // 3 módulos inferiores
  const modules = [
    { label: 'CONTROL DE ACCESOS', sub: 'Lectores · Controladoras · Integración', accent: '#5aa2ff' },
    { label: 'SEGURIDAD ELECTRÓNICA', sub: 'Puesta en marcha · Diagnóstico', accent: '#e5a038' },
    { label: 'SOPORTE DE SISTEMAS', sub: 'Redes · Incidencias · Documentación', accent: '#5aa2ff' },
  ];
  const cardW = 276;
  const gap = 26;
  const startX = 72;
  modules.forEach((m, i) => {
    const cx = startX + i * (cardW + gap);
    ctx.fillStyle = 'rgba(7, 17, 32, 0.82)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx, 416, cardW, 148, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = m.accent;
    ctx.fillRect(cx + 20, 438, 42, 4);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(m.label, cx + 20, 474);

    ctx.fillStyle = '#9bb1cf';
    ctx.font = '14px sans-serif';
    ctx.fillText(m.sub, cx + 20, 506);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// 5. TECLADO Y TRACKPAD DE LA NOTEBOOK ABIERTA
// ============================================================================
export function createNotebookDeckTexture(maxAnisotropy = 8) {
  const W = 1024;
  const H = 680;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Aluminio anodizado superior
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#cfd6df');
  grad.addColorStop(0.5, '#dde3eb');
  grad.addColorStop(1, '#b6bfc9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Rejillas de parlantes laterales
  ctx.fillStyle = 'rgba(25, 32, 44, 0.35)';
  for (const sx of [34, W - 64]) {
    for (let y = 76; y < 350; y += 10) {
      for (let x = sx; x < sx + 30; x += 8) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Cavidad oscura del teclado
  ctx.fillStyle = '#151920';
  ctx.beginPath();
  ctx.roundRect(86, 66, W - 172, 310, 14);
  ctx.fill();

  // Filas de teclas retroiluminadas sutilmente
  const rows = [14, 14, 13, 12, 7];
  const kbX = 104;
  const kbY = 82;
  const kbW = W - 208;
  const rowH = 48;
  const gap = 8;

  rows.forEach((cols, rIdx) => {
    const y = kbY + rIdx * (rowH + gap);
    if (rIdx === 4) {
      // Fila inferior con barra espaciadora
      const widths = [74, 68, 68, 304, 68, 68, 126];
      let curX = kbX;
      widths.forEach((kw) => {
        ctx.fillStyle = '#202630';
        ctx.strokeStyle = 'rgba(90, 162, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(curX, y, kw, rowH, 6);
        ctx.fill();
        ctx.stroke();
        curX += kw + gap;
      });
    } else {
      const kw = (kbW - gap * (cols - 1)) / cols;
      for (let col = 0; col < cols; col++) {
        const x = kbX + col * (kw + gap);
        ctx.fillStyle = '#202630';
        ctx.strokeStyle = 'rgba(90, 162, 255, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(x, y, kw, rowH, 6);
        ctx.fill();
        ctx.stroke();
      }
    }
  });

  // Trackpad de vidrio pulido centrado abajo
  const tpW = 340;
  const tpH = 212;
  const tpX = (W - tpW) * 0.5;
  const tpY = 418;
  ctx.fillStyle = '#bec6d0';
  ctx.strokeStyle = 'rgba(30, 42, 60, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(tpX, tpY, tpW, tpH, 16);
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// 6. PANTALLA DEL SMARTPHONE + BOTONES 3D INTERACTIVOS (LINKEDIN Y MAIL)
// ============================================================================
export function createPhoneBaseScreenTexture(maxAnisotropy = 8) {
  const W = 440;
  const H = 880;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a182b');
  bg.addColorStop(0.55, '#112747');
  bg.addColorStop(1, '#071120');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(229, 160, 56, 0.14)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 55) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 55) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Isla dinámica superior
  ctx.fillStyle = '#04070d';
  ctx.beginPath();
  ctx.roundRect(W * 0.34, 24, W * 0.32, 24, 12);
  ctx.fill();

  // Logo CQ arriba
  const path = new Path2D(CQ_ICON_PATH);
  ctx.save();
  ctx.translate(W * 0.5 - 66, 108);
  ctx.scale(132 / 10000, 132 / 10000);
  ctx.fillStyle = '#5aa2ff';
  ctx.fill(path);
  ctx.restore();

  ctx.fillStyle = '#f4f8ff';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CARLOS QUEVEDO', W * 0.5, 292);

  ctx.fillStyle = '#9db7db';
  ctx.font = '18px sans-serif';
  ctx.fillText('Contacto directo', W * 0.5, 326);

  ctx.fillStyle = 'rgba(229, 160, 56, 0.85)';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('TOCÁ UN BOTÓN EN PANTALLA', W * 0.5, 386);

  // Indicador inferior
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.roundRect(W * 0.32, H - 28, W * 0.36, 6, 3);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPhoneButtonTexture(kind, maxAnisotropy = 8) {
  const W = 380;
  const H = 136;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const isMail = kind === 'mail';
  const grad = ctx.createLinearGradient(0, 0, W, H);
  if (isMail) {
    grad.addColorStop(0, '#0d6ed1');
    grad.addColorStop(1, '#004ea0');
  } else {
    grad.addColorStop(0, '#13315c');
    grad.addColorStop(1, '#0c203d');
  }

  ctx.fillStyle = grad;
  ctx.strokeStyle = isMail ? '#7bc0ff' : '#e5a038';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 24);
  ctx.fill();
  ctx.stroke();

  // Caja del ícono a la izquierda
  ctx.fillStyle = isMail ? 'rgba(255, 255, 255, 0.16)' : 'rgba(229, 160, 56, 0.18)';
  ctx.beginPath();
  ctx.roundRect(22, 26, 84, 84, 18);
  ctx.fill();

  if (isMail) {
    // Ícono de sobre (Mail)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeRect(40, 48, 48, 38);
    ctx.beginPath();
    ctx.moveTo(42, 50);
    ctx.lineTo(64, 70);
    ctx.lineTo(86, 50);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Email', 124, 62);
    ctx.fillStyle = '#cfe4ff';
    ctx.font = '18px sans-serif';
    ctx.fillText('Abrir formulario →', 124, 94);
  } else {
    // Ícono LinkedIn ("in")
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('in', 64, 84);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('LinkedIn', 124, 62);
    ctx.fillStyle = '#ffd992';
    ctx.font = '18px sans-serif';
    ctx.fillText('Abrir perfil ↗', 124, 94);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// 7. TEXTURA BALÍSTICA DE NYLON CORDURA (MOCHILA TÁCTICA NEGRA)
// ============================================================================
export function createFabricTexture({
  baseColor = '#272b33',
  weaveContrast = 16,
  scale = 7,
  seed = 303,
  maxAnisotropy = 8,
} = {}) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = S;
  bCanvas.height = S;
  const bCtx = bCanvas.getContext('2d');

  const rgb = hexToRgb(baseColor);
  const rand = mulberry32(seed);
  const img = ctx.createImageData(S, S);
  const bImg = bCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const p = (y * S + x) * 4;
      const weave = ((x >> 1) + (y >> 1)) % 2 === 0 ? weaveContrast : -weaveContrast * 0.7;
      const noise = (rand() - 0.5) * weaveContrast * 1.4;
      const d = weave * 0.45 + noise;

      img.data[p] = Math.min(255, Math.max(0, rgb.r + d));
      img.data[p + 1] = Math.min(255, Math.max(0, rgb.g + d));
      img.data[p + 2] = Math.min(255, Math.max(0, rgb.b + d));
      img.data[p + 3] = 255;

      const bv = Math.min(255, Math.max(0, 128 + weave * 3.5 + noise * 2));
      bImg.data[p] = bv;
      bImg.data[p + 1] = bv;
      bImg.data[p + 2] = bv;
      bImg.data[p + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(scale, scale);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(scale, scale);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

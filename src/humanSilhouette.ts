import * as THREE from "three";
import type { Kind } from "./data";
import type { AvatarProfile, FitAnalysis } from "./fitEngine";

type TorsoStation = {
  y: number;
  cx?: number;
  cz: number;
  rx: number;
  rzF: number;
  rzB: number;
  pow?: number;
  nose?: number;
  brow?: number;
  orbital?: number;
  lipU?: number;
  lipL?: number;
  chin?: number;
  jaw?: number;
  ear?: number;
  bust?: number;
  pec?: number;
  spine?: number;
  clav?: number;
};

type SampledTorsoStation = Required<TorsoStation>;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function normalizeStation(s: TorsoStation): SampledTorsoStation {
  return {
    y: s.y,
    cx: s.cx ?? 0,
    cz: s.cz,
    rx: s.rx,
    rzF: s.rzF,
    rzB: s.rzB,
    pow: s.pow ?? 2.0,
    nose: s.nose ?? 0,
    brow: s.brow ?? 0,
    orbital: s.orbital ?? 0,
    lipU: s.lipU ?? 0,
    lipL: s.lipL ?? 0,
    chin: s.chin ?? 0,
    jaw: s.jaw ?? 0,
    ear: s.ear ?? 0,
    bust: s.bust ?? 0,
    pec: s.pec ?? 0,
    spine: s.spine ?? 0,
    clav: s.clav ?? 0,
  };
}

function resampleStations(stations: TorsoStation[], subdivisions = 3): SampledTorsoStation[] {
  const norm = stations.map(normalizeStation);
  const out: SampledTorsoStation[] = [];
  const n = norm.length;

  for (let i = 0; i < n - 1; i++) {
    const p0 = norm[Math.max(0, i - 1)];
    const p1 = norm[i];
    const p2 = norm[i + 1];
    const p3 = norm[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? subdivisions + 1 : subdivisions;

    for (let s = 0; s < steps; s++) {
      const t = s / subdivisions;
      out.push({
        y: catmull(p0.y, p1.y, p2.y, p3.y, t),
        cx: catmull(p0.cx, p1.cx, p2.cx, p3.cx, t),
        cz: catmull(p0.cz, p1.cz, p2.cz, p3.cz, t),
        rx: Math.max(0.0015, catmull(p0.rx, p1.rx, p2.rx, p3.rx, t)),
        rzF: Math.max(0.0015, catmull(p0.rzF, p1.rzF, p2.rzF, p3.rzF, t)),
        rzB: Math.max(0.0015, catmull(p0.rzB, p1.rzB, p2.rzB, p3.rzB, t)),
        pow: Math.max(1.5, Math.min(2.6, catmull(p0.pow, p1.pow, p2.pow, p3.pow, t))),
        nose: Math.max(0, catmull(p0.nose, p1.nose, p2.nose, p3.nose, t)),
        brow: Math.max(0, catmull(p0.brow, p1.brow, p2.brow, p3.brow, t)),
        orbital: Math.max(0, catmull(p0.orbital, p1.orbital, p2.orbital, p3.orbital, t)),
        lipU: Math.max(0, catmull(p0.lipU, p1.lipU, p2.lipU, p3.lipU, t)),
        lipL: Math.max(0, catmull(p0.lipL, p1.lipL, p2.lipL, p3.lipL, t)),
        chin: Math.max(0, catmull(p0.chin, p1.chin, p2.chin, p3.chin, t)),
        jaw: Math.max(0, catmull(p0.jaw, p1.jaw, p2.jaw, p3.jaw, t)),
        ear: Math.max(0, catmull(p0.ear, p1.ear, p2.ear, p3.ear, t)),
        bust: Math.max(0, catmull(p0.bust, p1.bust, p2.bust, p3.bust, t)),
        pec: Math.max(0, catmull(p0.pec, p1.pec, p2.pec, p3.pec, t)),
        spine: Math.max(0, catmull(p0.spine, p1.spine, p2.spine, p3.spine, t)),
        clav: Math.max(0, catmull(p0.clav, p1.clav, p2.clav, p3.clav, t)),
      });
    }
  }
  return out;
}

function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function gauss(x: number, sigma: number): number {
  const k = x / sigma;
  return Math.exp(-k * k);
}

/**
 * Builds a closed, seamless indexed BufferGeometry from monotonic-Y stations.
 * Shared ring vertices eliminate vertical shading seams.
 */
function buildLoftedMeshGeometry(
  stations: SampledTorsoStation[],
  radialSegs = 56,
  capBottom = true,
  capTop = true,
): THREE.BufferGeometry {
  const ringCount = stations.length;
  const ringVerts = radialSegs;
  const totalRingVerts = ringCount * ringVerts;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const st = stations[i];
    const vCoord = i / Math.max(1, ringCount - 1);

    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const a = wrapAngle(theta);
      const absA = Math.abs(a);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const rzBase = cosT >= 0 ? st.rzF : st.rzB;
      const p = st.pow;
      const denom = Math.pow(Math.pow(Math.abs(sinT), p) + Math.pow(Math.abs(cosT), p), 1 / p) || 1;

      let x = st.cx + (st.rx * sinT) / denom;
      let z = st.cz + (rzBase * cosT) / denom;

      // Facial anatomical silhouette sculpting (front centerline = theta 0)
      if (st.nose > 0) {
        z += st.nose * gauss(a, 0.14);
      }
      if (st.brow > 0) {
        z += st.brow * gauss(a, 0.42);
      }
      if (st.orbital > 0) {
        const orb = gauss(absA - 0.36, 0.16);
        z -= st.orbital * orb;
      }
      if (st.lipU > 0) {
        z += st.lipU * gauss(a, 0.24);
      }
      if (st.lipL > 0) {
        z += st.lipL * gauss(a, 0.22);
      }
      if (st.chin > 0) {
        z += st.chin * gauss(a, 0.28);
      }
      if (st.jaw > 0) {
        const jawAngle = gauss(absA - 1.15, 0.34);
        x += Math.sign(sinT) * st.jaw * 0.65 * jawAngle;
        z += st.jaw * 0.25 * gauss(a, 0.72);
      }
      if (st.ear > 0) {
        const earG = gauss(absA - 1.66, 0.11);
        x += Math.sign(sinT) * st.ear * earG;
        z -= st.ear * 0.28 * earG;
      }

      // Torso anatomical contours
      if (st.bust > 0) {
        const dualBust = gauss(absA - 0.4, 0.25);
        z += st.bust * dualBust;
      }
      if (st.pec > 0) {
        const pecShelf = gauss(a, 0.68) * (1 - 0.22 * gauss(a, 0.1));
        z += st.pec * pecShelf;
      }
      if (st.spine > 0) {
        const backDist = Math.PI - absA;
        z += st.spine * gauss(backDist, 0.17); // +Z moves spine slightly inward relative to -Z back
        z -= st.spine * 0.55 * gauss(backDist - 0.48, 0.28); // subtle erector/scapula fullness
      }
      if (st.clav > 0) {
        z -= st.clav * gauss(a, 0.26);
      }

      positions.push(x, st.y, z);
      uvs.push(j / radialSegs, vCoord);
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    const row0 = i * ringVerts;
    const row1 = (i + 1) * ringVerts;
    for (let j = 0; j < radialSegs; j++) {
      const nextJ = (j + 1) % radialSegs;
      const a = row0 + j;
      const b = row0 + nextJ;
      const c = row1 + j;
      const d = row1 + nextJ;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  if (capBottom) {
    const first = stations[0];
    const centerIdx = positions.length / 3;
    positions.push(first.cx, first.y, first.cz);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      const nextJ = (j + 1) % radialSegs;
      indices.push(centerIdx, nextJ, j);
    }
  }

  if (capTop) {
    const last = stations[ringCount - 1];
    const centerIdx = positions.length / 3;
    const rowTop = (ringCount - 1) * ringVerts;
    positions.push(last.cx, last.y, last.cz);
    uvs.push(0.5, 1);
    for (let j = 0; j < radialSegs; j++) {
      const nextJ = (j + 1) % radialSegs;
      indices.push(centerIdx, rowTop + j, rowTop + nextJ);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Ensure closed ring count
  void totalRingVerts;
  return geo;
}

/**
 * Custom WebGL Shadow Material:
 * Renders the human figure as a dark luxury velvet silhouette ("ظل إنسان")
 * with a fine warm champagne-gold Fresnel edge contour along the anatomical profile.
 */
export function createShadowBodyMaterial(options?: {
  coreBrightness?: number;
  rimIntensity?: number;
  rimPower?: number;
  rimColor?: number;
}): THREE.ShaderMaterial {
  const core = options?.coreBrightness ?? 0.022;
  const rim = options?.rimIntensity ?? 0.68;
  const power = options?.rimPower ?? 2.35;
  const rimCol = new THREE.Color(options?.rimColor ?? 0xd8b878);

  return new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: new THREE.Color(core, core * 0.94, core * 0.88) },
      uRimColor: { value: rimCol },
      uRimIntensity: { value: rim },
      uRimPower: { value: power },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCore;
      uniform vec3 uRimColor;
      uniform float uRimIntensity;
      uniform float uRimPower;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, uRimPower);

        // Soft studio key + warm side backlight directional sculpting
        float backDir = clamp(dot(N, normalize(vec3(0.62, 0.34, -0.71))), 0.0, 1.0);
        float topDir = clamp(dot(N, normalize(vec3(-0.32, 0.88, 0.36))), 0.0, 1.0);

        vec3 baseShadow = uCore + vec3(0.018, 0.015, 0.012) * topDir;
        vec3 goldEdge = uRimColor * fresnel * uRimIntensity * (0.45 + 0.65 * backDir + 0.25 * topDir);

        vec3 col = baseShadow + goldEdge;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createBacklightHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uGlow: { value: new THREE.Color(0xc6a15b) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGlow;
      varying vec2 vUv;
      void main() {
        vec2 d = (vUv - 0.5) * vec2(2.0, 1.5);
        float r = length(d);
        float alpha = smoothstep(1.0, 0.05, r);
        alpha = pow(alpha, 2.2) * 0.22;
        gl_FragColor = vec4(uGlow, alpha);
      }
    `,
  });
}

export function getArmCenterline(
  female: boolean,
  visual: FitAnalysis["visual"],
  side: -1 | 1,
) {
  const { avatarWidthScale: wScale, avatarShoulderBoost: sBoost, avatarHipScale: hipScale } = visual;
  const shoulderOut = (female ? 0.168 : 0.194) * wScale * sBoost;
  const hipClear = (female ? 0.02 : 0) * (hipScale - 1);

  return [
    { t: 0.0, y: 1.382, x: side * (shoulderOut - 0.038), z: -0.008, rx: 0.056, rz: 0.054 },
    { t: 0.12, y: 1.345, x: side * (shoulderOut + 0.01), z: -0.012, rx: 0.049, rz: 0.049 },
    { t: 0.35, y: 1.225, x: side * (shoulderOut + 0.032), z: -0.018, rx: 0.042, rz: 0.044 },
    { t: 0.54, y: 1.105, x: side * (shoulderOut + 0.046), z: -0.022, rx: 0.036, rz: 0.038 },
    { t: 0.74, y: 0.985, x: side * (shoulderOut + 0.056 + hipClear), z: 0.004, rx: 0.032, rz: 0.033 },
    { t: 0.88, y: 0.875, x: side * (shoulderOut + 0.052 + hipClear), z: 0.026, rx: 0.022, rz: 0.026 },
    { t: 0.95, y: 0.81, x: side * (shoulderOut + 0.046 + hipClear), z: 0.034, rx: 0.013, rz: 0.034 },
    { t: 1.0, y: 0.728, x: side * (shoulderOut + 0.038 + hipClear), z: 0.026, rx: 0.007, rz: 0.02 },
  ].map((pt) => ({
    ...pt,
    rx: pt.rx * (female ? 0.84 : 1.02) * (0.72 + wScale * 0.28),
    rz: pt.rz * (female ? 0.84 : 1.02) * (0.72 + wScale * 0.28),
  }));
}

function buildBodyTorsoAndHeadStations(
  profile: AvatarProfile,
  visual: FitAnalysis["visual"],
): TorsoStation[] {
  const female = profile.gender === "female";
  const { avatarWidthScale: wScale, avatarShoulderBoost: sBoost, avatarWaistRatio: wRatio, avatarHipScale: hipScale } =
    visual;

  const w = wScale;
  const s = wScale * sBoost;
  const waistW = w * wRatio;
  const hipW = w * hipScale;

  // Pelvis -> Waist -> Chest -> Shoulders -> Neck -> Facial Profile -> Cranium
  return [
    // Pelvis & hips
    { y: 0.835, cz: -0.008, rx: 0.132 * hipW, rzF: 0.072 * w, rzB: 0.088 * w, pow: 2.0 },
    {
      y: 0.895,
      cz: -0.012,
      rx: (female ? 0.174 : 0.156) * hipW,
      rzF: 0.088 * w,
      rzB: (female ? 0.128 : 0.112) * w,
      pow: 1.95,
    },
    {
      y: 0.975,
      cz: 0.002,
      rx: (female ? 0.146 : 0.148) * w,
      rzF: 0.092 * w,
      rzB: 0.092 * w,
      spine: 0.005,
    },
    // Natural waist (anatomical lumbar curve)
    {
      y: 1.075,
      cz: 0.011,
      rx: (female ? 0.118 : 0.14) * waistW,
      rzF: 0.084 * waistW,
      rzB: 0.082 * waistW,
      spine: 0.006,
    },
    // Ribcage
    {
      y: 1.18,
      cz: 0.008,
      rx: (female ? 0.134 : 0.156) * w,
      rzF: 0.094 * w,
      rzB: 0.092 * w,
      spine: 0.006,
    },
    // Bust / Chest
    {
      y: 1.285,
      cz: 0.003,
      rx: (female ? 0.152 : 0.175) * s,
      rzF: (female ? 0.102 : 0.112) * w,
      rzB: 0.104 * w,
      pow: female ? 2.05 : 2.2,
      bust: female ? 0.032 * w : 0,
      pec: female ? 0 : 0.014 * w,
      spine: 0.006,
    },
    // Upper chest / Shoulder line
    {
      y: 1.365,
      cz: -0.004,
      rx: (female ? 0.16 : 0.184) * s,
      rzF: 0.092 * w,
      rzB: 0.102 * w,
      pow: 2.25,
      bust: female ? 0.01 * w : 0,
      pec: female ? 0 : 0.008 * w,
      spine: 0.005,
    },
    // Clavicle / Trapezius slope
    {
      y: 1.408,
      cz: -0.008,
      rx: (female ? 0.125 : 0.146) * s,
      rzF: 0.072 * w,
      rzB: 0.08 * w,
      pow: 2.1,
      clav: 0.006,
    },
    // Base of neck
    {
      y: 1.448,
      cz: -0.006,
      rx: (female ? 0.056 : 0.068) * (0.65 + 0.35 * w),
      rzF: 0.056,
      rzB: 0.06,
      clav: 0.005,
    },
    // Mid neck
    {
      y: 1.495,
      cz: 0.003,
      rx: (female ? 0.043 : 0.054) * (0.7 + 0.3 * w),
      rzF: female ? 0.046 : 0.053,
      rzB: 0.052,
    },
    // Upper throat
    {
      y: 1.535,
      cz: 0.01,
      rx: female ? 0.042 : 0.052,
      rzF: female ? 0.045 : 0.052,
      rzB: 0.054,
    },
    // Submental / Under-jaw transition
    {
      y: 1.553,
      cz: 0.016,
      rx: female ? 0.054 : 0.061,
      rzF: 0.072,
      rzB: 0.064,
      jaw: female ? 0.004 : 0.008,
    },
    // Chin & jawline
    {
      y: 1.568,
      cz: 0.016,
      rx: female ? 0.061 : 0.067,
      rzF: 0.084,
      rzB: 0.076,
      chin: female ? 0.01 : 0.013,
      jaw: female ? 0.006 : 0.011,
    },
    // Mentolabial groove
    {
      y: 1.581,
      cz: 0.014,
      rx: female ? 0.065 : 0.07,
      rzF: 0.084,
      rzB: 0.082,
      jaw: female ? 0.005 : 0.009,
    },
    // Lower lip
    {
      y: 1.592,
      cz: 0.013,
      rx: female ? 0.068 : 0.072,
      rzF: 0.086,
      rzB: 0.086,
      lipL: female ? 0.012 : 0.01,
      jaw: female ? 0.004 : 0.007,
    },
    // Lip parting
    {
      y: 1.601,
      cz: 0.012,
      rx: female ? 0.07 : 0.073,
      rzF: 0.085,
      rzB: 0.09,
    },
    // Upper lip
    {
      y: 1.61,
      cz: 0.012,
      rx: female ? 0.071 : 0.074,
      rzF: 0.087,
      rzB: 0.093,
      lipU: female ? 0.013 : 0.011,
    },
    // Philtrum / Subnasale
    {
      y: 1.619,
      cz: 0.011,
      rx: female ? 0.072 : 0.075,
      rzF: 0.086,
      rzB: 0.096,
      ear: 0.007,
    },
    // Nose tip
    {
      y: 1.63,
      cz: 0.01,
      rx: female ? 0.072 : 0.075,
      rzF: 0.087,
      rzB: 0.098,
      nose: female ? 0.023 : 0.026,
      ear: 0.01,
    },
    // Nasal bridge + orbital sockets
    {
      y: 1.65,
      cz: 0.008,
      rx: female ? 0.072 : 0.075,
      rzF: 0.088,
      rzB: 0.1,
      nose: female ? 0.013 : 0.015,
      orbital: 0.006,
      ear: 0.008,
    },
    // Brow ridge / Glabella
    {
      y: 1.669,
      cz: 0.006,
      rx: female ? 0.073 : 0.075,
      rzF: 0.092,
      rzB: 0.102,
      brow: female ? 0.003 : 0.007,
    },
    // Forehead
    {
      y: 1.702,
      cz: 0.002,
      rx: female ? 0.071 : 0.073,
      rzF: 0.088,
      rzB: 0.1,
    },
    // Upper cranium
    {
      y: 1.738,
      cz: -0.004,
      rx: 0.059,
      rzF: 0.072,
      rzB: 0.085,
    },
    // Crown
    {
      y: 1.762,
      cz: -0.007,
      rx: 0.022,
      rzF: 0.025,
      rzB: 0.029,
    },
    {
      y: 1.768,
      cz: -0.008,
      rx: 0.002,
      rzF: 0.002,
      rzB: 0.002,
    },
  ];
}

function buildLegStations(profile: AvatarProfile, visual: FitAnalysis["visual"], side: -1 | 1): TorsoStation[] {
  const female = profile.gender === "female";
  const { avatarWidthScale: wScale, avatarHipScale: hipScale } = visual;
  const legW = 0.72 + wScale * 0.28;

  const hipX = side * (female ? 0.086 : 0.096) * hipScale;
  const kneeX = side * (female ? 0.076 : 0.09);
  const ankleX = side * (female ? 0.076 : 0.09);

  // Build bottom-to-top from floor (y = 0) up into pelvis (y = 0.895)
  return [
    {
      y: 0.001,
      cx: ankleX,
      cz: 0.044,
      rx: (female ? 0.036 : 0.041) * legW,
      rzF: female ? 0.098 : 0.112,
      rzB: 0.048,
      pow: 2.2,
    },
    {
      y: 0.022,
      cx: ankleX,
      cz: 0.042,
      rx: (female ? 0.035 : 0.04) * legW,
      rzF: female ? 0.092 : 0.105,
      rzB: 0.046,
      pow: 2.15,
    },
    {
      y: 0.052,
      cx: ankleX,
      cz: 0.022,
      rx: (female ? 0.032 : 0.037) * legW,
      rzF: female ? 0.058 : 0.068,
      rzB: 0.044,
    },
    // Ankle taper
    {
      y: 0.092,
      cx: ankleX,
      cz: 0.0,
      rx: (female ? 0.031 : 0.036) * legW,
      rzF: (female ? 0.033 : 0.038) * legW,
      rzB: (female ? 0.036 : 0.04) * legW,
    },
    // Lower shin
    {
      y: 0.21,
      cx: ankleX,
      cz: -0.004,
      rx: (female ? 0.04 : 0.046) * legW,
      rzF: (female ? 0.04 : 0.045) * legW,
      rzB: (female ? 0.048 : 0.053) * legW,
    },
    // Gastrocnemius calf swell (projects backward)
    {
      y: 0.355,
      cx: kneeX,
      cz: -0.009,
      rx: (female ? 0.052 : 0.058) * legW,
      rzF: (female ? 0.048 : 0.054) * legW,
      rzB: (female ? 0.062 : 0.067) * legW,
    },
    // Knee (patella forward)
    {
      y: 0.485,
      cx: kneeX,
      cz: 0.008,
      rx: (female ? 0.051 : 0.056) * legW,
      rzF: (female ? 0.052 : 0.056) * legW,
      rzB: (female ? 0.048 : 0.053) * legW,
    },
    // Mid thigh
    {
      y: 0.64,
      cx: (kneeX + hipX) * 0.5,
      cz: 0.005,
      rx: (female ? 0.072 : 0.074) * legW,
      rzF: (female ? 0.072 : 0.074) * legW,
      rzB: (female ? 0.074 : 0.076) * legW,
    },
    // Upper thigh
    {
      y: 0.785,
      cx: hipX,
      cz: -0.002,
      rx: (female ? 0.086 : 0.084) * legW * hipScale * 0.94,
      rzF: (female ? 0.084 : 0.084) * legW,
      rzB: (female ? 0.092 : 0.088) * legW,
    },
    // Pelvis join
    {
      y: 0.89,
      cx: hipX * 0.88,
      cz: -0.006,
      rx: (female ? 0.086 : 0.082) * legW,
      rzF: 0.08 * legW,
      rzB: 0.092 * legW,
    },
  ];
}

function buildArmStations(female: boolean, visual: FitAnalysis["visual"], side: -1 | 1): TorsoStation[] {
  const path = getArmCenterline(female, visual, side);
  // Reverse to go bottom-to-top (fingertips -> shoulder) for consistent outward triangle winding
  const rev = [...path].reverse();

  return rev.map((pt) => ({
    y: pt.y,
    cx: pt.x,
    cz: pt.z,
    rx: pt.rx,
    rzF: pt.rz,
    rzB: pt.rz,
    pow: pt.t > 0.9 ? 1.85 : 2.0,
  }));
}

function buildThumbStations(female: boolean, visual: FitAnalysis["visual"], side: -1 | 1): TorsoStation[] {
  const path = getArmCenterline(female, visual, side);
  const wrist = path[5];
  const palm = path[6];
  const scale = female ? 0.86 : 1;

  return [
    {
      y: palm.y - 0.015,
      cx: palm.x - side * 0.004,
      cz: palm.z + 0.036,
      rx: 0.007 * scale,
      rzF: 0.008 * scale,
      rzB: 0.008 * scale,
    },
    {
      y: palm.y + 0.015,
      cx: palm.x - side * 0.002,
      cz: palm.z + 0.026,
      rx: 0.009 * scale,
      rzF: 0.011 * scale,
      rzB: 0.01 * scale,
    },
    {
      y: wrist.y - 0.012,
      cx: wrist.x,
      cz: wrist.z + 0.008,
      rx: 0.012 * scale,
      rzF: 0.014 * scale,
      rzB: 0.012 * scale,
    },
  ];
}

function buildHairMesh(
  female: boolean,
  hairMat: THREE.Material,
): THREE.Group {
  const hairGroup = new THREE.Group();

  if (female) {
    // Sleek editorial hair volume hugging the cranium with natural wave framing the temples & nape
    const crownStations: TorsoStation[] = [
      { y: 1.522, cz: -0.036, rx: 0.054, rzF: 0.014, rzB: 0.068 },
      { y: 1.568, cz: -0.022, rx: 0.068, rzF: 0.028, rzB: 0.088 },
      { y: 1.622, cz: -0.013, rx: 0.08, rzF: 0.048, rzB: 0.106 },
      { y: 1.678, cz: -0.008, rx: 0.082, rzF: 0.078, rzB: 0.112 },
      { y: 1.72, cz: -0.008, rx: 0.078, rzF: 0.092, rzB: 0.108 },
      { y: 1.754, cz: -0.009, rx: 0.058, rzF: 0.072, rzB: 0.086 },
      { y: 1.776, cz: -0.009, rx: 0.018, rzF: 0.022, rzB: 0.028 },
    ];
    const crownGeo = buildLoftedMeshGeometry(resampleStations(crownStations, 3), 42, false, true);
    hairGroup.add(new THREE.Mesh(crownGeo, hairMat));

    // Soft side-swept hair curves framing the sides of the face & jawline
    for (const side of [-1, 1] as const) {
      const lockStations: TorsoStation[] = [
        { y: 1.515, cx: side * 0.058, cz: -0.008, rx: 0.012, rzF: 0.014, rzB: 0.018 },
        { y: 1.575, cx: side * 0.071, cz: 0.002, rx: 0.017, rzF: 0.022, rzB: 0.024 },
        { y: 1.64, cx: side * 0.074, cz: 0.008, rx: 0.018, rzF: 0.024, rzB: 0.026 },
        { y: 1.695, cx: side * 0.064, cz: 0.018, rx: 0.015, rzF: 0.022, rzB: 0.022 },
      ];
      hairGroup.add(
        new THREE.Mesh(
          buildLoftedMeshGeometry(resampleStations(lockStations, 2), 18, true, true),
          hairMat,
        ),
      );
    }

    // Graceful low runway chignon / swept bun at the back of the head (above any hood/collar)
    const chignonStations: TorsoStation[] = [
      { y: 1.552, cz: -0.102, rx: 0.022, rzF: 0.022, rzB: 0.024 },
      { y: 1.585, cz: -0.116, rx: 0.044, rzF: 0.036, rzB: 0.044 },
      { y: 1.624, cz: -0.116, rx: 0.045, rzF: 0.038, rzB: 0.045 },
      { y: 1.656, cz: -0.102, rx: 0.026, rzF: 0.026, rzB: 0.026 },
    ];
    const chignonGeo = buildLoftedMeshGeometry(resampleStations(chignonStations, 3), 28, true, true);
    hairGroup.add(new THREE.Mesh(chignonGeo, hairMat));
  } else {
    // Tailored cropped male hair silhouette: clean hairline & slight crown texture
    const maleHairStations: TorsoStation[] = [
      { y: 1.615, cz: -0.018, rx: 0.068, rzF: 0.032, rzB: 0.096 },
      { y: 1.672, cz: -0.005, rx: 0.077, rzF: 0.074, rzB: 0.108 },
      { y: 1.714, cz: 0.003, rx: 0.076, rzF: 0.096, rzB: 0.105 },
      { y: 1.748, cz: -0.002, rx: 0.061, rzF: 0.08, rzB: 0.089 },
      { y: 1.773, cz: -0.007, rx: 0.024, rzF: 0.03, rzB: 0.034 },
    ];
    const hairGeo = buildLoftedMeshGeometry(resampleStations(maleHairStations, 3), 40, false, true);
    hairGroup.add(new THREE.Mesh(hairGeo, hairMat));
  }

  return hairGroup;
}

export function buildHumanShadowFigure(
  bodyGroup: THREE.Group,
  shadowMat: THREE.Material,
  hairMat: THREE.Material,
  profile: AvatarProfile,
  fit: FitAnalysis,
) {
  const female = profile.gender === "female";

  // 1. Seamless Continuous Torso + Neck + Head + Facial Profile
  const torsoStations = resampleStations(buildBodyTorsoAndHeadStations(profile, fit.visual), 3);
  const torsoGeo = buildLoftedMeshGeometry(torsoStations, 56, true, true);
  bodyGroup.add(new THREE.Mesh(torsoGeo, shadowMat));

  // 2. Sculpted Human Hair Silhouette
  bodyGroup.add(buildHairMesh(female, hairMat));

  // 3. Seamless Left & Right Arms + Hands + Thumbs
  for (const side of [-1, 1] as const) {
    const armStations = resampleStations(buildArmStations(female, fit.visual, side), 3);
    const armGeo = buildLoftedMeshGeometry(armStations, 28, true, true);
    bodyGroup.add(new THREE.Mesh(armGeo, shadowMat));

    const thumbStations = resampleStations(buildThumbStations(female, fit.visual, side), 2);
    const thumbGeo = buildLoftedMeshGeometry(thumbStations, 16, true, true);
    bodyGroup.add(new THREE.Mesh(thumbGeo, shadowMat));
  }

  // 4. Seamless Left & Right Legs + Calves + Ankles + Sculpted Feet
  for (const side of [-1, 1] as const) {
    const legStations = resampleStations(buildLegStations(profile, fit.visual, side), 3);
    const legGeo = buildLoftedMeshGeometry(legStations, 32, true, true);
    bodyGroup.add(new THREE.Mesh(legGeo, shadowMat));
  }
}

/**
 * Tailored 3D Garment Builder aligned 1:1 with the human shadow anatomy and spline paths.
 * Guarantees sleeves wrap real arms cleanly and chest/waist drape matches size & build.
 */
export function buildTailoredGarment(
  group: THREE.Group,
  kind: Kind,
  clothMat: THREE.MeshStandardMaterial,
  ribMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  darkTrimMat: THREE.MeshStandardMaterial,
  profile: AvatarProfile,
  fit: FitAnalysis,
) {
  const female = profile.gender === "female";
  const {
    avatarWidthScale: wScale,
    avatarShoulderBoost: sBoost,
    avatarWaistRatio: wRatio,
    avatarHipScale: hipScale,
    garmentRadialEase: ease,
    garmentShoulderDrop: sDrop,
    garmentLengthScale: lenScale,
    garmentSleeveScale: slvScale,
  } = fit.visual;

  const w = wScale;
  const s = wScale * sBoost;
  const easeRx = Math.max(0.012, (ease - 0.96) * 0.125);
  const easeRz = Math.max(0.01, (ease - 0.96) * 0.095);

  const torsoHemY =
    kind === "coat"
      ? Math.max(0.24, 0.38 - (lenScale - 1) * 0.36)
      : kind === "bomber"
        ? 0.92 - (lenScale - 1) * 0.22
        : kind === "hoodie"
          ? 0.835 - (lenScale - 1) * 0.25
          : kind === "zip"
            ? 0.855 - (lenScale - 1) * 0.24
            : 0.865 - (lenScale - 1) * 0.24;

  const ribBandH = kind === "hoodie" || kind === "bomber" || kind === "zip" ? 0.048 : 0;
  const mainStartY = torsoHemY + ribBandH;

  // Build garment torso shell aligned with body spine cz
  const hemWFactor =
    kind === "coat"
      ? (female ? 0.245 : 0.235) * w + easeRx * 0.9
      : kind === "bomber"
        ? (female ? 0.145 : 0.155) * w * (0.65 + 0.35 * wRatio) + easeRx * 0.55
        : kind === "zip"
          ? (female ? 0.148 : 0.152) * w * (0.55 + 0.45 * wRatio) + easeRx * 0.72
          : (female ? 0.172 : 0.168) * Math.max(w, hipScale * w * 0.94) + easeRx * 0.95;

  const hemZFactor =
    kind === "coat" ? 0.165 * w + easeRz : 0.115 * w + easeRz * 0.9;

  const waistRx =
    kind === "coat"
      ? 0.152 * w + easeRx * 0.85
      : kind === "bomber"
        ? 0.168 * w + easeRx * 1.15
        : kind === "zip"
          ? (female ? 0.142 : 0.152) * (0.5 + 0.5 * wRatio) * w + easeRx * 0.8
          : (female ? 0.158 : 0.162) * w + easeRx;

  const waistRzF =
    kind === "bomber" ? 0.118 * w + easeRz * 1.15 : 0.104 * w + easeRz * 0.95;

  const chestRx = (female ? 0.166 : 0.184) * s + easeRx * 0.95 + sDrop * 0.16;
  const chestRzF = (female ? 0.118 : 0.122) * w + easeRz * 0.95;
  const chestRzB = 0.114 * w + easeRz * 0.9;

  const shoulderRx = (female ? 0.172 : 0.194) * s + easeRx * 0.75 + sDrop * 0.28;

  const garmentStations: TorsoStation[] = [
    ...(kind === "coat"
      ? [
          {
            y: mainStartY,
            cz: -0.008,
            rx: hemWFactor,
            rzF: hemZFactor,
            rzB: hemZFactor * 1.12,
            pow: 2.0,
          },
          {
            y: 0.74,
            cz: -0.008,
            rx: hemWFactor * 0.86,
            rzF: hemZFactor * 0.88,
            rzB: hemZFactor * 0.98,
          },
          {
            y: 0.92,
            cz: -0.006,
            rx: Math.max(waistRx, 0.178 * hipScale * w) + easeRx * 0.4,
            rzF: 0.112 * w + easeRz,
            rzB: 0.132 * w + easeRz,
          },
        ]
      : [
          {
            y: mainStartY,
            cz: -0.004,
            rx: hemWFactor,
            rzF: hemZFactor,
            rzB: (kind === "bomber" ? 0.118 : 0.128) * w + easeRz * 0.9,
          },
        ]),
    {
      y: Math.max(mainStartY + 0.04, 1.075),
      cz: 0.008,
      rx: waistRx,
      rzF: waistRzF,
      rzB: 0.1 * w + easeRz * 0.85,
      pow: 2.05,
    },
    {
      y: 1.285,
      cz: 0.003,
      rx: chestRx,
      rzF: chestRzF,
      rzB: chestRzB,
      pow: 2.15,
      bust: female ? 0.022 * w : 0,
    },
    {
      y: 1.375,
      cz: -0.004,
      rx: shoulderRx,
      rzF: 0.104 * w + easeRz * 0.72,
      rzB: 0.112 * w + easeRz * 0.72,
      pow: 2.25,
    },
    {
      y: 1.422,
      cz: -0.007,
      rx: (female ? 0.135 : 0.155) * s + easeRx * 0.4,
      rzF: 0.084 * w + easeRz * 0.4,
      rzB: 0.09 * w + easeRz * 0.4,
      pow: 2.1,
    },
    {
      y: 1.452,
      cz: -0.004,
      rx: (female ? 0.072 : 0.082) * (0.7 + 0.3 * w),
      rzF: 0.068,
      rzB: 0.072,
    },
  ];

  const garmentGeo = buildLoftedMeshGeometry(resampleStations(garmentStations, 3), 56, false, false);
  group.add(new THREE.Mesh(garmentGeo, clothMat));

  // Ribbed hem band for Hoodie, Bomber, Zip
  if (ribBandH > 0) {
    const ribRx =
      kind === "bomber"
        ? hemWFactor * 0.89
        : kind === "hoodie"
          ? hemWFactor * 0.92
          : hemWFactor * 0.94;
    const ribRz = hemZFactor * 0.92;
    const ribStations = resampleStations(
      [
        { y: torsoHemY, cz: -0.004, rx: ribRx * 0.97, rzF: ribRz * 0.97, rzB: ribRz * 1.02 },
        { y: mainStartY + 0.004, cz: -0.004, rx: ribRx, rzF: ribRz, rzB: ribRz * 1.05 },
      ],
      2,
    );
    const ribGeo = buildLoftedMeshGeometry(ribStations, 48, true, false);
    group.add(new THREE.Mesh(ribGeo, ribMat));
  }

  // Sleeves wrapped around exact arm spline with smooth continuous endpoint interpolation
  const sleeveMaxT = kind === "tee" ? 0.42 * slvScale : Math.min(0.94, 0.87 * slvScale);
  const sleeveEaseR =
    kind === "hoodie" ? 0.022 + easeRx * 0.42 : kind === "tee" ? 0.016 + easeRx * 0.35 : 0.018 + easeRx * 0.35;

  const sliceArmToT = (full: ReturnType<typeof getArmCenterline>, targetT: number) => {
    const out: typeof full = [];
    for (let i = 0; i < full.length; i++) {
      const cur = full[i];
      if (cur.t <= targetT) {
        out.push(cur);
        if (i < full.length - 1 && full[i + 1].t > targetT) {
          const nxt = full[i + 1];
          const k = (targetT - cur.t) / Math.max(0.0001, nxt.t - cur.t);
          out.push({
            t: targetT,
            y: cur.y + (nxt.y - cur.y) * k,
            x: cur.x + (nxt.x - cur.x) * k,
            z: cur.z + (nxt.z - cur.z) * k,
            rx: cur.rx + (nxt.rx - cur.rx) * k,
            rz: cur.rz + (nxt.rz - cur.rz) * k,
          });
          break;
        }
      }
    }
    return out;
  };

  for (const side of [-1, 1] as const) {
    const armPts = sliceArmToT(getArmCenterline(female, fit.visual, side), sleeveMaxT);
    const revPts = [...armPts].reverse();

    const sleeveStations: TorsoStation[] = revPts.map((pt, idx) => {
      const isCuff = idx === 0 && kind !== "tee" && kind !== "coat";
      const rBoost = isCuff ? sleeveEaseR * 0.35 : sleeveEaseR;
      const taperDrop = pt.t < 0.14 ? sDrop * 0.15 : 0;
      return {
        y: pt.y - taperDrop,
        cx: pt.x + (pt.t > 0.08 ? side * sDrop * 0.18 : 0),
        cz: pt.z,
        rx: pt.rx + rBoost,
        rzF: pt.rz + rBoost,
        rzB: pt.rz + rBoost,
      };
    });

    const sleeveGeo = buildLoftedMeshGeometry(resampleStations(sleeveStations, 3), 28, false, true);
    group.add(new THREE.Mesh(sleeveGeo, clothMat));

    // Ribbed cuff at wrist for Bomber, Hoodie, Zip
    if (kind === "bomber" || kind === "hoodie" || kind === "zip") {
      const wristPt = revPts[0];
      if (wristPt) {
      const cuffStations = resampleStations(
        [
          {
            y: wristPt.y - 0.034,
            cx: wristPt.x + side * sDrop * 0.18,
            cz: wristPt.z,
            rx: wristPt.rx + sleeveEaseR * 0.18,
            rzF: wristPt.rz + sleeveEaseR * 0.18,
            rzB: wristPt.rz + sleeveEaseR * 0.18,
          },
          {
            y: wristPt.y + 0.004,
            cx: wristPt.x + side * sDrop * 0.18,
            cz: wristPt.z,
            rx: wristPt.rx + sleeveEaseR * 0.34,
            rzF: wristPt.rz + sleeveEaseR * 0.34,
            rzB: wristPt.rz + sleeveEaseR * 0.34,
          },
        ],
        2,
      );
      group.add(new THREE.Mesh(buildLoftedMeshGeometry(cuffStations, 24, true, false), ribMat));
      }
    }
  }

  // Signature garment architectural details aligned to exact garment front contour
  const neckW = (female ? 0.07 : 0.08) * (0.7 + 0.3 * w);
  const frontChestZ = chestRzF + 0.006;
  const frontWaistZ = 0.008 + waistRzF + 0.003;
  const frontHemZ = -0.004 + hemZFactor + 0.003;

  const addFrontCurveTrack = (width: number, mat: THREE.Material) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, torsoHemY + 0.006, frontHemZ),
      new THREE.Vector3(0, Math.max(torsoHemY + 0.06, 1.075), frontWaistZ),
      new THREE.Vector3(0, 1.285, frontChestZ),
      new THREE.Vector3(0, 1.444, 0.068),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 26, width, 8, false);
    group.add(new THREE.Mesh(tubeGeo, mat));
  };

  if (kind === "tee") {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(neckW, 0.011, 14, 40), ribMat);
    collar.position.set(0, 1.454, -0.002);
    collar.rotation.x = Math.PI / 2 + 0.06;
    collar.scale.set(1.04, 0.96, 1);
    group.add(collar);

    const goldStitch = new THREE.Mesh(new THREE.TorusGeometry(neckW + 0.009, 0.0024, 10, 48), goldMat);
    goldStitch.position.set(0, 1.448, -0.001);
    goldStitch.rotation.x = Math.PI / 2 + 0.06;
    goldStitch.scale.set(1.04, 0.96, 1);
    group.add(goldStitch);
  } else if (kind === "hoodie" || kind === "zip") {
    // Hood resting naturally below the hair/nape line (y = 1.44..1.52)
    const hoodRing = new THREE.Mesh(new THREE.TorusGeometry(neckW * 1.28, 0.026, 16, 42), clothMat);
    hoodRing.position.set(0, 1.462, -0.018);
    hoodRing.rotation.x = Math.PI / 2 - 0.25;
    hoodRing.scale.set(1.06, 1.14, 1);
    group.add(hoodRing);

    const hoodBack = new THREE.Mesh(
      new THREE.SphereGeometry(neckW * 1.35, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.6),
      clothMat,
    );
    hoodBack.position.set(0, 1.482, -0.072);
    hoodBack.rotation.x = -0.92;
    hoodBack.scale.set(1.02, 1.05, 0.85);
    group.add(hoodBack);

    if (kind === "hoodie") {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(waistRx * 1.06, 0.132, 0.028), clothMat);
      pocket.position.set(0, mainStartY + 0.115, frontHemZ - 0.01);
      group.add(pocket);

      for (const side of [-1, 1] as const) {
        const cordCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.032, 1.442, 0.068),
          new THREE.Vector3(side * 0.034, 1.355, frontChestZ * 0.96),
          new THREE.Vector3(side * 0.034, 1.268, frontChestZ + 0.004),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 14, 0.003, 8, false), darkTrimMat));

        const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.004, 0.025, 12), goldMat);
        aglet.position.set(side * 0.034, 1.256, frontChestZ + 0.004);
        group.add(aglet);
      }
    } else {
      addFrontCurveTrack(0.0042, goldMat);

      const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.028, 0.014), goldMat);
      zipPull.position.set(0, 1.415, 0.088);
      zipPull.rotation.x = -0.35;
      group.add(zipPull);
    }
  } else if (kind === "bomber") {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(neckW * 1.04, 0.018, 16, 40), ribMat);
    collar.position.set(0, 1.46, -0.002);
    collar.rotation.x = Math.PI / 2 + 0.04;
    group.add(collar);

    addFrontCurveTrack(0.0045, darkTrimMat);

    const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.014), goldMat);
    zipPull.position.set(0, 1.415, 0.088);
    zipPull.rotation.x = -0.35;
    group.add(zipPull);

    for (const side of [-1, 1] as const) {
      const welt = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.125, 0.014), ribMat);
      welt.position.set(side * waistRx * 0.56, mainStartY + 0.115, hemZFactor * 0.9);
      welt.rotation.z = side * 0.24;
      group.add(welt);
    }
  } else if (kind === "coat") {
    const backCollar = new THREE.Mesh(
      new THREE.TorusGeometry(neckW * 1.12, 0.016, 14, 32, Math.PI * 1.15),
      clothMat,
    );
    backCollar.position.set(0, 1.468, -0.01);
    backCollar.rotation.set(Math.PI / 2 - 0.15, 0, Math.PI * 0.92);
    group.add(backCollar);

    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.052 * w, 0.31, 0.015), ribMat);
      lapel.position.set(side * 0.046 * w, 1.275, frontChestZ * 0.92 + (side === -1 ? 0.006 : 0.001));
      lapel.rotation.z = side * 0.21;
      lapel.rotation.y = side * -0.16;
      lapel.rotation.x = -0.14;
      group.add(lapel);
    }

    const btnRim = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 20), goldMat);
    btnRim.rotation.x = Math.PI / 2;
    btnRim.position.set(-0.024, 1.08, frontWaistZ + 0.002);
    group.add(btnRim);

    const btnCore = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 18), darkTrimMat);
    btnCore.rotation.x = Math.PI / 2;
    btnCore.position.set(-0.024, 1.08, frontWaistZ + 0.003);
    group.add(btnCore);

    const ventH = Math.max(0.18, 0.72 - torsoHemY);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.008, ventH, 0.015), darkTrimMat);
    vent.position.set(0, torsoHemY + ventH * 0.5, -hemZFactor * 1.1);
    group.add(vent);
  }
}

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const STORAGE_KEY = "agent_city_3d_v3";
const CUBICLES_PER_FLOOR = 4;
const FLOOR_W = 19.6;
const FLOOR_D = 8.8;
const FLOOR_H = 3.45;

const CITY_LOTS = [
  { x: 0,   z: 0,   label: "Main Plaza" },
  { x: -25, z: -4,  label: "West Lot" },
  { x: 25,  z: -4,  label: "East Lot" },
  { x: 0,   z: -18, label: "North Lot" }
];

// Appearance Pools
const SKIN_TONES = [0xf1c7a5, 0xe0ac82, 0xc68657, 0x9e633b, 0x704224, 0x4a2c1a];
const HAIR_COLORS = [0x14100e, 0x2c1d15, 0x523420, 0x8f6339, 0xbfa06a, 0x6b2f21, 0x4d515c];
const EYE_COLORS = [0x2b1d14, 0x4f3222, 0x3b7a57, 0x2e6da4, 0x6b5632];
const OUTFIT_COLORS = [0x1e293b, 0x334155, 0x3b5998, 0x0f766e, 0x7c2d12, 0x4c1d95, 0x831843, 0x27272a, 0x1d4ed8];
const PANTS_COLORS = [0x111827, 0x1f2937, 0x27272a, 0x1e293b, 0x3f3f46];
const HAIR_STYLES_WOMEN = ["long", "bob", "bun", "curly"];
const HAIR_STYLES_MEN = ["fade", "short", "afro"];

// Life & Personality Pools
const MOODS = ["Energized", "Focused", "Caffeinated", "Creative", "Chill", "Inspired"];
const TRAITS = ["Detail-Oriented", "Fast Learner", "Night Owl", "Problem Solver", "Team Player", "Perfectionist"];
const DRINKS = ["Iced Caramel Latte", "Matcha Oat Latte", "Double Espresso", "Cold Brew", "Chai Tea", "Sparkling Water"];
const HOBBIES = ["Gaming", "Cooking", "City Walks", "Music Production", "Photography", "Chess"];
const BIOS = [
  "Always has fresh coffee ready before standup and loves tackling tricky bugs.",
  "Prefers quiet focus time at the desk, then chatting in the break lounge.",
  "Brings great design ideas to every project and keeps the floor upbeat.",
  "Known for fast research, clean notes, and always sharing snacks."
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function generateAppearance() {
  const gender = Math.random() < 0.5 ? "woman" : "man";
  return {
    gender,
    skin: pick(SKIN_TONES),
    hairColor: pick(HAIR_COLORS),
    hairStyle: gender === "woman" ? pick(HAIR_STYLES_WOMEN) : pick(HAIR_STYLES_MEN),
    eyeColor: pick(EYE_COLORS),
    outfitColor: pick(OUTFIT_COLORS),
    pantsColor: pick(PANTS_COLORS)
  };
}

function generateLife() {
  return {
    mood: pick(MOODS),
    energy: Math.floor(Math.random() * 35) + 60,
    trait: pick(TRAITS),
    drink: pick(DRINKS),
    hobby: pick(HOBBIES),
    bio: pick(BIOS),
    spot: "At Desk"
  };
}

function getDefaultState() {
  return {
    buildings: [
      { id: "b_hq", name: "Agent HQ", department: "Executive & Operations", color: "#38bdf8", lotIndex: 0 }
    ],
    agents: JSON.parse(JSON.stringify(DEFAULT_AGENTS)).map((a) => ({
      ...a,
      buildingId: "b_hq",
      appearance: generateAppearance(),
      life: generateLife()
    }))
  };
}

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || getDefaultState();
state.agents = state.agents.map((a) => ({ ...a, life: a.life || generateLife() }));

let activeBuildingId = state.buildings[0]?.id || "b_hq";
let activeAgentId = null;
let draftAppearance = null;
let camGoal = null;

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// --- Procedural PBR Textures ---
function createWoodTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8a6240"; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(62,39,20,0.14)" : "rgba(186,140,99,0.12)";
    ctx.fillRect(0, Math.random() * 256, 256, 1 + Math.random() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCarpetTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#cfd6e0"; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? "rgba(100,116,139,0.08)" : "rgba(255,255,255,0.12)";
      ctx.fillRect(x, y, 64, 64);
      ctx.strokeStyle = "rgba(100,116,139,0.12)"; ctx.strokeRect(x, y, 64, 64);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2.5);
  return tex;
}

function createRoadTexture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#181d26"; ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }
  ctx.fillStyle = "#e2b857"; ctx.fillRect(0, 124, 512, 4); ctx.fillRect(0, 132, 512, 4);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  for (let x = 0; x < 512; x += 48) { ctx.fillRect(x, 62, 24, 3); ctx.fillRect(x, 194, 24, 3); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 1);
  return tex;
}

function createMonitorScreenTexture(status) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0b1120"; ctx.fillRect(0, 0, 256, 128);
  const accent = status === "working" ? "#10b981" : status === "calling_tool" ? "#38bdf8" : "#64748b";
  ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, 256, 16);
  ctx.fillStyle = accent; ctx.fillRect(8, 5, 36, 6);
  for (let y = 28; y < 110; y += 10) {
    ctx.fillStyle = y % 20 === 0 ? accent : "rgba(226,232,240,0.45)";
    ctx.fillRect(14, y, 40 + ((y * 7) % 110), 4);
    ctx.fillStyle = "rgba(148,163,184,0.22)"; ctx.fillRect(180, y, 56, 4);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingWindowTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#172033"; ctx.fillRect(0, 0, 256, 512);
  for (let y = 12; y < 500; y += 22) {
    for (let x = 10; x < 246; x += 24) {
      const r = Math.random();
      if (r > 0.35) {
        ctx.fillStyle = r > 0.72 ? "#ffe8b6" : "#9bd4ff";
        ctx.globalAlpha = 0.25 + Math.random() * 0.55; ctx.fillRect(x, y, 16, 12);
      } else {
        ctx.fillStyle = "#0f172a"; ctx.globalAlpha = 0.85; ctx.fillRect(x, y, 16, 12);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// --- Scene & Renderer ---
const container = document.getElementById("canvasContainer");
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 280);
camera.position.set(17.5, 9.8, 21);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.03; controls.minDistance = 6; controls.maxDistance = 72;
controls.target.set(0, 2, 0);
controls.addEventListener("start", () => { camGoal = null; });

const hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x4b4252, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff0dd, 2.3);
sunLight.position.set(24, 34, 22); sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -40; sunLight.shadow.camera.right = 40;
sunLight.shadow.camera.top = 40; sunLight.shadow.camera.bottom = -40;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);

// --- Dynamic Weather System ---
const WEATHER_MODES = [
  { id: "sunny",  label: "☀️ Sunny",  skyTop: "#1d4ed8", skyMid: "#60a5fa", skyBot: "#fde68a", fog: 0x93c5fd, fogDensity: 0.0045, sunColor: 0xfff7e6, sunInt: 2.8, hemiInt: 1.15, clouds: false, rain: false },
  { id: "clear",  label: "🌙 Clear",  skyTop: "#0f1a30", skyMid: "#2b3d63", skyBot: "#d19d92", fog: 0x2b3556, fogDensity: 0.0075, sunColor: 0xc7d2fe, sunInt: 1.4, hemiInt: 0.75, clouds: false, rain: false },
  { id: "cloudy", label: "☁️ Cloudy", skyTop: "#475569", skyMid: "#64748b", skyBot: "#cbd5e1", fog: 0x94a3b8, fogDensity: 0.011,  sunColor: 0xe2e8f0, sunInt: 1.35, hemiInt: 1.05, clouds: true,  rain: false },
  { id: "rainy",  label: "🌧️ Rainy",  skyTop: "#1e293b", skyMid: "#334155", skyBot: "#64748b", fog: 0x334155, fogDensity: 0.014,  sunColor: 0x94a3b8, sunInt: 0.9,  hemiInt: 0.65, clouds: true,  rain: true  }
];
let currentWeatherIdx = 0;

function makeSkyGradient(top, mid, bot) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1.0, bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3D Cloud Layer
const cloudsGroup = new THREE.Group();
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 1, transparent: true, opacity: 0.78 });
for (let i = 0; i < 14; i++) {
  const puffGroup = new THREE.Group();
  for (let p = 0; p < 3; p++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + Math.random() * 1.8, 12, 12), cloudMat);
    puff.position.set(p * 2.4 - 2.4, Math.random() * 0.8, Math.random() * 1.5 - 0.75);
    puff.scale.set(1.3, 0.58, 1);
    puffGroup.add(puff);
  }
  puffGroup.position.set((Math.random() - 0.5) * 90, 22 + Math.random() * 8, (Math.random() - 0.5) * 70 - 8);
  cloudsGroup.add(puffGroup);
}
scene.add(cloudsGroup);

// 3D Rain Particle System
const RAIN_COUNT = 1200;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_COUNT * 3);
for (let i = 0; i < RAIN_COUNT; i++) {
  rainPos[i * 3]     = (Math.random() - 0.5) * 75;
  rainPos[i * 3 + 1] = Math.random() * 32;
  rainPos[i * 3 + 2] = (Math.random() - 0.5) * 65;
}
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.22, transparent: true, opacity: 0.75 });
const rainSystem = new THREE.Points(rainGeo, rainMat);
scene.add(rainSystem);

function applyWeather(idx) {
  currentWeatherIdx = idx % WEATHER_MODES.length;
  const w = WEATHER_MODES[currentWeatherIdx];

  scene.background = makeSkyGradient(w.skyTop, w.skyMid, w.skyBot);
  scene.fog = new THREE.FogExp2(w.fog, w.fogDensity);
  sunLight.color.setHex(w.sunColor);
  sunLight.intensity = w.sunInt;
  hemiLight.intensity = w.hemiInt;
  cloudsGroup.visible = w.clouds;
  rainSystem.visible = w.rain;

  const btn = document.getElementById("weatherBtn");
  if (btn) btn.textContent = w.label;
}

document.getElementById("weatherBtn")?.addEventListener("click", () => {
  applyWeather(currentWeatherIdx + 1);
});

applyWeather(0);

// --- Shared Materials ---
const woodTex = createWoodTexture();
const carpetTex = createCarpetTexture();
const roadTex = createRoadTexture();
const sharedSlabMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.45, metalness: 0.08 });
const sharedDarkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.3, metalness: 0.82 });
const sharedCarpetMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.92 });
const sharedWoodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.48 });
const sharedGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.24, roughness: 0.06, reflectivity: 0.9 });
const sharedPartitionMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.58, roughness: 0.28 });

// --- City Environment ---
function createStreetLamp(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8), sharedDarkMetal); pole.position.y = 1.7;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); bulb.position.y = 3.45;
  g.add(pole, bulb); g.position.set(x, 0, z);
  return g;
}

function buildCityBase() {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 64), new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const mainAve = new THREE.Mesh(new THREE.PlaneGeometry(98, 5.2), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 }));
  mainAve.rotation.x = -Math.PI / 2; mainAve.position.set(0, 0.02, 8.6); mainAve.receiveShadow = true; scene.add(mainAve);

  [-20, -10, 0, 10, 20].forEach((lx) => scene.add(createStreetLamp(lx, 5.6)));

  const winTex = createBuildingWindowTexture();
  const backdrop = [
    [-44, -30, 10, 32, 10], [-28, -40, 11, 42, 10], [-4, -44, 13, 48, 11],
    [22, -40, 10, 36, 10], [42, -28, 11, 29, 10], [-48, 4, 10, 22, 10], [48, 2, 10, 26, 10]
  ];
  backdrop.forEach(([x, z, w, h, d]) => {
    const tex = winTex.clone(); tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, w / 5.5), Math.max(1, h / 11));
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: 0x243047, map: tex, emissive: 0x22304c, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.25, metalness: 0.65 })
    );
    mesh.position.set(x, h / 2, z); mesh.receiveShadow = true; scene.add(mesh);
  });
}
buildCityBase();

// --- Dynamic City Builder ---
const cityGroup = new THREE.Group();
scene.add(cityGroup);

let interactiveMeshes = [];
let agentEntities = [];

const CUBICLE_OFFSETS = [
  { x: -7.1, z: -1.75, deskZ: -2.95 },
  { x: -4.1, z: -1.75, deskZ: -2.95 },
  { x: -1.1, z: -1.75, deskZ: -2.95 },
  { x: 1.9,  z: -1.75, deskZ: -2.95 }
];

const BREAK_SPOTS = [
  { x: 6.4, z: -1.8, label: "At Coffee Bar" },
  { x: 7.4, z: 1.2,  label: "On Lounge Sofa" },
  { x: 5.2, z: 1.6,  label: "At Water Cooler" }
];

function createOfficeChair(x, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 10), sharedDarkMetal); base.position.y = 0.08;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), sharedDarkMetal); stem.position.y = 0.28;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.48), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })); seat.position.y = 0.5;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.08), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })); back.position.set(0, 0.82, 0.22);
  g.add(base, stem, seat, back); g.position.set(x, 0.28, z);
  return g;
}

function createBreakRoom(fGroup) {
  const loungeFloor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.04, FLOOR_D - 0.6), sharedWoodMat);
  loungeFloor.position.set(6.7, 0.265, 0); loungeFloor.receiveShadow = true;
  fGroup.add(loungeFloor);

  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 4.2), sharedPartitionMat);
  divider.position.set(3.85, 1.0, -1.9);
  fGroup.add(divider);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.0), new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.4 }));
  counter.position.set(6.7, 0.78, -3.1); counter.castShadow = true; counter.receiveShadow = true;
  fGroup.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 1.08), sharedSlabMat);
  counterTop.position.set(6.7, 1.32, -3.1);
  fGroup.add(counterTop);

  const machine = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 0.45), sharedDarkMetal);
  machine.position.set(6.2, 1.62, -3.1);
  fGroup.add(machine);

  [7.0, 7.25].forEach((cx) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    cup.position.set(cx, 1.43, -2.95);
    fGroup.add(cup);
  });

  const coolerBase = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 0.45), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }));
  coolerBase.position.set(4.6, 0.8, -3.1);
  const waterJug = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.48, 12), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }));
  waterJug.position.set(4.6, 1.56, -3.1);
  fGroup.add(coolerBase, waterJug);

  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.95), sofaMat);
  sofaSeat.position.set(6.8, 0.5, 2.0); sofaSeat.castShadow = true;
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.25), sofaMat);
  sofaBack.position.set(6.8, 0.88, 2.38); sofaBack.castShadow = true;
  fGroup.add(sofaSeat, sofaBack);

  const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.75), sharedWoodMat);
  table.position.set(6.8, 0.62, 0.75); table.castShadow = true;
  const tLeg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.06), sharedDarkMetal);
  tLeg.position.set(6.8, 0.44, 0.75);
  fGroup.add(table, tLeg);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }));
  pot.position.set(8.8, 0.5, 2.2);
  const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }));
  foliage.position.set(8.8, 1.05, 2.2); foliage.scale.set(1, 1.3, 1);
  fGroup.add(pot, foliage);
}

function create3DHuman(ap) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: ap.skin, roughness: 0.52 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: ap.outfitColor, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: ap.pantsColor, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: ap.hairColor, roughness: 0.8 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: ap.eyeColor });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  const leftLeg = new THREE.Group(); leftLeg.position.set(-0.095, 0.52, 0);
  const lPants = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 6, 10), pantsMat); lPants.position.y = -0.22;
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.24), shoeMat); lShoe.position.set(0, -0.46, 0.04);
  leftLeg.add(lPants, lShoe);

  const rightLeg = new THREE.Group(); rightLeg.position.set(0.095, 0.52, 0);
  const rPants = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 6, 10), pantsMat); rPants.position.y = -0.22;
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.24), shoeMat); rShoe.position.set(0, -0.46, 0.04);
  rightLeg.add(rPants, rShoe);
  group.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.34, 8, 14), outfitMat);
  torso.position.y = 0.84; torso.scale.set(1.06, 1, 0.76); torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 20), skinMat);
  head.position.y = 1.38; head.castShadow = true; group.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat); eyeL.position.set(-0.07, 1.4, 0.19);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat); eyeR.position.set(0.07, 1.4, 0.19);
  group.add(eyeL, eyeR);

  if (ap.hairStyle === "long") {
    const hair = new THREE.Mesh(new THREE.CapsuleGeometry(0.225, 0.32, 8, 12), hairMat);
    hair.position.set(0, 1.32, -0.07); group.add(hair);
  } else if (ap.hairStyle === "bun") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 14, 0, Math.PI * 2, 0, Math.PI / 2), hairMat); cap.position.y = 1.4;
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 12), hairMat); bun.position.set(0, 1.62, -0.1);
    group.add(cap, bun);
  } else if (ap.hairStyle === "afro" || ap.hairStyle === "curly") {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 16), hairMat); puff.position.set(0, 1.46, -0.02);
    group.add(puff);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 14, 0, Math.PI * 2, 0, Math.PI / 1.75), hairMat); cap.position.y = 1.4;
    group.add(cap);
  }
  return { group, leftLeg, rightLeg };
}

function buildCity() {
  while (cityGroup.children.length > 0) cityGroup.remove(cityGroup.children[0]);
  interactiveMeshes = [];
  agentEntities = [];

  const occupiedLots = new Set(state.buildings.map((b) => b.lotIndex));

  state.buildings.forEach((b) => {
    const lot = CITY_LOTS[b.lotIndex] || CITY_LOTS[0];
    const bGroup = new THREE.Group();
    bGroup.position.set(lot.x, 0, lot.z);

    const podium = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 2.4, 0.3, FLOOR_D + 2.4), new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.8 }));
    podium.position.y = 0.15; podium.receiveShadow = true; bGroup.add(podium);

    const bAgents = state.agents.filter((a) => a.buildingId === b.id);
    const totalFloors = Math.max(1, Math.ceil(bAgents.length / CUBICLES_PER_FLOOR));

    for (let f = 0; f < totalFloors; f++) {
      const fGroup = new THREE.Group();
      fGroup.position.y = 0.3 + f * FLOOR_H;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W, 0.24, FLOOR_D), sharedSlabMat);
      slab.position.y = 0.12; slab.receiveShadow = true; slab.castShadow = true; fGroup.add(slab);

      const carpet = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W - 0.5, 0.03, FLOOR_D - 0.5), sharedCarpetMat);
      carpet.position.y = 0.255; carpet.receiveShadow = true; fGroup.add(carpet);

      const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_H), sharedGlassMat);
      backGlass.position.set(0, FLOOR_H / 2, -FLOOR_D / 2); fGroup.add(backGlass);
      for (let mx = -FLOOR_W / 2; mx <= FLOOR_W / 2; mx += 3.9) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, FLOOR_H, 0.12), sharedDarkMetal);
        mullion.position.set(mx, FLOOR_H / 2, -FLOOR_D / 2); fGroup.add(mullion);
      }

      const colGeo = new THREE.BoxGeometry(0.28, FLOOR_H, 0.28);
      [[-FLOOR_W/2+0.14,-FLOOR_D/2+0.14],[FLOOR_W/2-0.14,-FLOOR_D/2+0.14],[-FLOOR_W/2+0.14,FLOOR_D/2-0.14],[FLOOR_W/2-0.14,FLOOR_D/2-0.14]].forEach(([cx, cz]) => {
        const col = new THREE.Mesh(colGeo, sharedDarkMetal); col.position.set(cx, FLOOR_H / 2, cz); col.castShadow = true; fGroup.add(col);
      });

      createBreakRoom(fGroup);

      const slice = bAgents.slice(f * CUBICLES_PER_FLOOR, (f + 1) * CUBICLES_PER_FLOOR);

      CUBICLE_OFFSETS.forEach((off, idx) => {
        const agent = slice[idx];
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.09, 0.98), sharedWoodMat);
        desk.position.set(off.x, 0.96, off.deskZ); desk.castShadow = true; desk.receiveShadow = true; fGroup.add(desk);

        const legGeo = new THREE.BoxGeometry(0.06, 0.72, 0.82);
        const l1 = new THREE.Mesh(legGeo, sharedDarkMetal); l1.position.set(off.x - 1.0, 0.6, off.deskZ);
        const l2 = new THREE.Mesh(legGeo, sharedDarkMetal); l2.position.set(off.x + 1.0, 0.6, off.deskZ);
        fGroup.add(l1, l2);

        fGroup.add(createOfficeChair(off.x, off.z + 0.1));

        if (idx > 0) {
          const part = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.38, 1.95), sharedPartitionMat);
          part.position.set(off.x - 1.5, 0.96, off.deskZ + 0.5); fGroup.add(part);
        }

        const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), sharedDarkMetal);
        monStand.position.set(off.x, 1.12, off.deskZ - 0.18); fGroup.add(monStand);

        const monFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 0.05), sharedDarkMetal);
        monFrame.position.set(off.x, 1.44, off.deskZ - 0.15); fGroup.add(monFrame);

        const scrTex = createMonitorScreenTexture(agent ? agent.status : "idle");
        const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ map: scrTex }));
        monScreen.position.set(off.x, 1.44, off.deskZ - 0.12); fGroup.add(monScreen);

        if (agent) {
          const human = create3DHuman(agent.appearance);
          human.group.position.set(off.x, 0.27, off.z);
          human.group.traverse((child) => {
            if (child.isMesh) {
              child.userData = { type: "agent", agentId: agent.id };
              interactiveMeshes.push(child);
            }
          });
          fGroup.add(human.group);

          monScreen.userData = { type: "agent", agentId: agent.id };
          interactiveMeshes.push(monScreen);

          agentEntities.push({
            agent, human, homeX: off.x, homeZ: off.z, targetX: off.x, targetZ: off.z,
            waitTimer: Math.random() * 140 + 40, bob: Math.random() * Math.PI * 2
          });
        }
      });

      bGroup.add(fGroup);
    }

    const roofY = 0.3 + totalFloors * FLOOR_H;
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.45, 0.38, FLOOR_D + 0.45), sharedDarkMetal);
    roofSlab.position.y = roofY + 0.19; roofSlab.castShadow = true;
    roofSlab.userData = { type: "building", buildingId: b.id };
    interactiveMeshes.push(roofSlab);
    bGroup.add(roofSlab);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.48, 0.06, FLOOR_D + 0.48), new THREE.MeshBasicMaterial({ color: b.color }));
    trim.position.y = roofY + 0.04; bGroup.add(trim);

    cityGroup.add(bGroup);
  });

  CITY_LOTS.forEach((lot, idx) => {
    if (occupiedLots.has(idx)) return;
    const lotPad = new THREE.Mesh(
      new THREE.BoxGeometry(FLOOR_W + 1.2, 0.16, FLOOR_D + 1.2),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18, roughness: 0.25 })
    );
    lotPad.position.set(lot.x, 0.08, lot.z);
    lotPad.userData = { type: "emptyLot", lotIndex: idx };
    interactiveMeshes.push(lotPad); cityGroup.add(lotPad);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(FLOOR_W + 1.2, 0.2, FLOOR_D + 1.2)),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc })
    );
    border.position.set(lot.x, 0.1, lot.z); cityGroup.add(border);
  });

  renderBuildingChips();
  document.getElementById("buildingCount").textContent = state.buildings.length;
  document.getElementById("agentCount").textContent = state.agents.length;
}

function focusBuilding(buildingId) {
  activeBuildingId = buildingId;
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b) return;
  const lot = CITY_LOTS[b.lotIndex] || CITY_LOTS[0];
  document.getElementById("activeBuildingTitle").textContent = b.name;
  camGoal = { target: new THREE.Vector3(lot.x, 2.2, lot.z), pos: new THREE.Vector3(lot.x + 17.5, 9.8, lot.z + 20) };
  renderBuildingChips();
}

function showCityOverview() {
  document.getElementById("activeBuildingTitle").textContent = "Agent City 3D";
  camGoal = { target: new THREE.Vector3(0, 2, -6), pos: new THREE.Vector3(0, 28, 44) };
}

function renderBuildingChips() {
  const wrap = document.getElementById("buildingChips");
  wrap.innerHTML = "";
  state.buildings.forEach((b) => {
    const btn = document.createElement("button");
    btn.className = `chip ${b.id === activeBuildingId ? "active" : ""}`;
    btn.innerHTML = `<span class="chip-dot" style="background:${b.color}"></span>${b.name}`;
    btn.addEventListener("click", () => focusBuilding(b.id));
    wrap.appendChild(btn);
  });

  if (state.buildings.length < CITY_LOTS.length) {
    const nextLot = CITY_LOTS.findIndex((_, i) => !state.buildings.some((b) => b.lotIndex === i));
    const addBtn = document.createElement("button");
    addBtn.className = "chip"; addBtn.textContent = "+ New Building";
    addBtn.addEventListener("click", () => openBuildModal(nextLot));
    wrap.appendChild(addBtn);
  }
}

buildCity();

// --- 3D Raycasting ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

renderer.domElement.addEventListener("pointerdown", (e) => { downPos = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener("pointerup", (e) => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(interactiveMeshes, false);
  if (!hits.length) return;
  const data = hits[0].object.userData;

  if (data.type === "agent") {
    const found = state.agents.find((a) => a.id === data.agentId);
    if (found) openDrawer(found, "computer");
  } else if (data.type === "emptyLot") {
    openBuildModal(data.lotIndex);
  } else if (data.type === "building") {
    focusBuilding(data.buildingId);
  }
});

function animate() {
  requestAnimationFrame(animate);
  if (camGoal) {
    camera.position.lerp(camGoal.pos, 0.06);
    controls.target.lerp(camGoal.target, 0.06);
    if (camera.position.distanceTo(camGoal.pos) < 0.15) camGoal = null;
  }

  for (const ent of agentEntities) {
    const dx = ent.targetX - ent.human.group.position.x;
    const dz = ent.targetZ - ent.human.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.08) {
      ent.human.group.position.x += (dx / dist) * 0.036;
      ent.human.group.position.z += (dz / dist) * 0.036;
      ent.human.group.rotation.y = Math.atan2(dx, dz);
      ent.bob += 0.16;
      ent.human.leftLeg.rotation.x = Math.sin(ent.bob) * 0.4;
      ent.human.rightLeg.rotation.x = -Math.sin(ent.bob) * 0.4;
    } else {
      ent.human.leftLeg.rotation.x = 0;
      ent.human.rightLeg.rotation.x = 0;
      ent.waitTimer -= 1;
      if (ent.waitTimer <= 0) {
        const goBreak = ent.agent.status === "idle" ? Math.random() < 0.8 : Math.random() < 0.35;
        if (goBreak) {
          const spot = pick(BREAK_SPOTS);
          ent.targetX = spot.x + (Math.random() - 0.5) * 0.6;
          ent.targetZ = spot.z + (Math.random() - 0.5) * 0.5;
          ent.agent.life.spot = spot.label;
        } else {
          ent.targetX = ent.homeX;
          ent.targetZ = ent.homeZ;
          ent.agent.life.spot = "At Desk";
        }
        ent.waitTimer = Math.random() * 240 + 120;
      }
    }
  }

  // Animate Weather
  if (cloudsGroup.visible) {
    cloudsGroup.children.forEach((c) => {
      c.position.x += 0.018;
      if (c.position.x > 52) c.position.x = -52;
    });
  }
  if (rainSystem.visible) {
    const pos = rainSystem.geometry.attributes.position.array;
    for (let i = 0; i < RAIN_COUNT; i++) {
      pos[i * 3 + 1] -= 0.45;
      if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 32;
    }
    rainSystem.geometry.attributes.position.needsUpdate = true;
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Modals & Forms ---
const drawerBackdrop = document.getElementById("drawerBackdrop");
const buildModalBackdrop = document.getElementById("buildModalBackdrop");
const tabBar = document.getElementById("tabBar");
const tabComputer = document.getElementById("tabComputer");
const tabLife = document.getElementById("tabLife");
const agentForm = document.getElementById("agentForm");
const taskForm = document.getElementById("taskForm");
const deleteBtn = document.getElementById("deleteBtn");

function populateBuildingSelect(selectedId) {
  const sel = document.getElementById("agentBuildingSelect");
  sel.innerHTML = state.buildings.map((b) =>
    `<option value="${b.id}" ${b.id === selectedId ? "selected" : ""}>${b.name} (${b.department})</option>`
  ).join("");
}

function setTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
  tabComputer.classList.toggle("hidden", tabName !== "computer");
  tabLife.classList.toggle("hidden", tabName !== "life");
  agentForm.classList.toggle("hidden", tabName !== "settings");
}

function renderLifeTab(agent) {
  const life = agent.life || generateLife();
  document.getElementById("lifeMood").textContent = life.mood;
  document.getElementById("lifeEnergyText").textContent = `${life.energy}%`;
  document.getElementById("lifeEnergyBar").style.width = `${life.energy}%`;
  document.getElementById("lifeTrait").textContent = life.trait;
  document.getElementById("lifeDrink").textContent = life.drink;
  document.getElementById("lifeHobby").textContent = life.hobby;
  document.getElementById("lifeSpot").textContent = life.spot || "At Desk";
  document.getElementById("lifeBio").textContent = life.bio;
}

function renderComputerScreen(agent) {
  document.getElementById("drawerAvatarBadge").textContent = agent.appearance.gender === "woman" ? "👩" : "👨";
  document.getElementById("drawerTitle").textContent = `${agent.name}'s Cubicle`;
  document.getElementById("drawerSub").textContent = `${agent.role} • ${agent.appearance.gender === "woman" ? "Woman" : "Man"}`;
  document.getElementById("monitorTitle").textContent = `${agent.name.toLowerCase()}@skyrise:~`;

  const badge = document.getElementById("monitorBadge");
  badge.textContent = agent.status.replace("_", " ");
  badge.className = `status-pill ${agent.status}`;

  document.getElementById("screenTask").textContent = agent.currentTask || "No active task";
  document.getElementById("screenProgress").style.width = `${agent.progress ?? 50}%`;
  document.getElementById("screenTerminal").innerHTML = (agent.terminal || ["> Workstation online."]).map((l) => `<div>${l}</div>`).join("");
  renderLifeTab(agent);
}

function openDrawer(agent, defaultTab) {
  const isNew = !agent;
  activeAgentId = isNew ? null : agent.id;
  draftAppearance = isNew ? generateAppearance() : { ...agent.appearance };
  tabBar.classList.toggle("hidden", isNew);
  populateBuildingSelect(isNew ? activeBuildingId : agent.buildingId);

  if (isNew) {
    document.getElementById("drawerAvatarBadge").textContent = draftAppearance.gender === "woman" ? "👩" : "👨";
    document.getElementById("drawerTitle").textContent = "Hire New Agent";
    document.getElementById("drawerSub").textContent = "Gets a cubicle & break room access";
    document.getElementById("agentId").value = "";
    document.getElementById("agentName").value = "";
    document.getElementById("agentRole").value = "";
    document.getElementById("agentStatus").value = "working";
    document.getElementById("agentTask").value = "Setting up 3D workstation";
    document.getElementById("agentPrompt").value = "";
    deleteBtn.style.display = "none";
    setTab("settings");
  } else {
    renderComputerScreen(agent);
    document.getElementById("agentId").value = agent.id;
    document.getElementById("agentName").value = agent.name;
    document.getElementById("agentRole").value = agent.role;
    document.getElementById("agentStatus").value = agent.status;
    document.getElementById("agentTask").value = agent.currentTask || "";
    document.getElementById("agentPrompt").value = agent.prompt || "";
    deleteBtn.style.display = "inline-block";
    setTab(defaultTab || "computer");
  }
  drawerBackdrop.classList.remove("hidden");
}

function openBuildModal(lotIndex) {
  document.getElementById("buildLotIndex").value = lotIndex;
  document.getElementById("newBuildingName").value = "";
  document.getElementById("newBuildingDept").value = "";
  buildModalBackdrop.classList.remove("hidden");
}

document.getElementById("sendBreakBtn").addEventListener("click", () => {
  const ent = agentEntities.find((e) => e.agent.id === activeAgentId);
  if (!ent) return;
  const spot = pick(BREAK_SPOTS);
  ent.targetX = spot.x; ent.targetZ = spot.z; ent.waitTimer = 360;
  ent.agent.status = "idle";
  ent.agent.life.spot = spot.label;
  ent.agent.life.mood = "Caffeinated";
  ent.agent.life.energy = Math.min(100, ent.agent.life.energy + 15);
  renderComputerScreen(ent.agent);
  saveState();
});

document.getElementById("buildForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const lotIndex = Number(document.getElementById("buildLotIndex").value);
  const newB = {
    id: "b_" + Date.now(),
    name: document.getElementById("newBuildingName").value.trim(),
    department: document.getElementById("newBuildingDept").value.trim(),
    color: document.getElementById("newBuildingColor").value,
    lotIndex
  };
  state.buildings.push(newB);
  saveState(); buildCity();
  buildModalBackdrop.classList.add("hidden");
  focusBuilding(newB.id);
});

document.getElementById("randomizeLookBtn").addEventListener("click", () => {
  draftAppearance = generateAppearance();
  document.getElementById("drawerAvatarBadge").textContent = draftAppearance.gender === "woman" ? "👩" : "👨";
});

document.querySelectorAll(".tab-btn").forEach((btn) => btn.addEventListener("click", () => setTab(btn.dataset.tab)));

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("newTaskInput");
  const taskText = input.value.trim();
  if (!taskText || !activeAgentId) return;
  state.agents = state.agents.map((a) => {
    if (a.id !== activeAgentId) return a;
    const updated = {
      ...a, status: "working", currentTask: taskText, progress: 25,
      terminal: [...(a.terminal || []).slice(-3), `> TASK: ${taskText}`, "> [RUNNING] Executing workflow..."]
    };
    renderComputerScreen(updated);
    return updated;
  });
  input.value = ""; saveState(); buildCity();
});

agentForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("agentId").value;
  const payload = {
    id: id || "agent_" + Date.now(),
    buildingId: document.getElementById("agentBuildingSelect").value,
    name: document.getElementById("agentName").value.trim(),
    role: document.getElementById("agentRole").value.trim(),
    status: document.getElementById("agentStatus").value,
    currentTask: document.getElementById("agentTask").value.trim() || "Standby",
    prompt: document.getElementById("agentPrompt").value.trim(),
    appearance: draftAppearance || generateAppearance()
  };
  if (id) state.agents = state.agents.map((a) => (a.id === id ? { ...a, ...payload } : a));
  else state.agents.push({ ...payload, life: generateLife(), progress: 10, terminal: ["> Cubicle powered on.", `> Initial task: ${payload.currentTask}`] });
  saveState(); buildCity(); drawerBackdrop.classList.add("hidden"); focusBuilding(payload.buildingId);
});

deleteBtn.addEventListener("click", () => {
  const id = document.getElementById("agentId").value;
  state.agents = state.agents.filter((a) => a.id !== id);
  saveState(); buildCity(); drawerBackdrop.classList.add("hidden");
});

document.getElementById("hireBtn").addEventListener("click", () => openDrawer(null, "settings"));
document.getElementById("overviewBtn").addEventListener("click", showCityOverview);
document.getElementById("closeDrawerBtn").addEventListener("click", () => drawerBackdrop.classList.add("hidden"));
document.getElementById("closeBuildModalBtn").addEventListener("click", () => buildModalBackdrop.classList.add("hidden"));
drawerBackdrop.addEventListener("click", (e) => { if (e.target === drawerBackdrop) drawerBackdrop.classList.add("hidden"); });
buildModalBackdrop.addEventListener("click", (e) => { if (e.target === buildModalBackdrop) buildModalBackdrop.classList.add("hidden"); });
document.getElementById("resetBtn").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  state = getDefaultState();
  activeBuildingId = state.buildings[0].id;
  buildCity(); showCityOverview();
});
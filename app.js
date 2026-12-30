import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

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

function createBuildingWindowTexture(isDay = false) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = isDay ? "#64748b" : "#172033";
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 12; y < 500; y += 22) {
    for (let x = 10; x < 246; x += 24) {
      const r = Math.random();
      if (isDay) {
        ctx.fillStyle = r > 0.5 ? "#bae6fd" : "#93c5fd";
        ctx.globalAlpha = 0.55 + Math.random() * 0.35;
        ctx.fillRect(x, y, 16, 12);
      } else {
        if (r > 0.35) {
          ctx.fillStyle = r > 0.72 ? "#ffe8b6" : "#9bd4ff";
          ctx.globalAlpha = 0.25 + Math.random() * 0.55;
          ctx.fillRect(x, y, 16, 12);
        } else {
          ctx.fillStyle = "#0f172a"; ctx.globalAlpha = 0.85;
          ctx.fillRect(x, y, 16, 12);
        }
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Procedural Hair Strand Texture
function createHairTexture(hexColor) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const ctx = c.getContext("2d");
  const base = new THREE.Color(hexColor);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 128;
    const isHighlight = Math.random() > 0.55;
    ctx.strokeStyle = isHighlight ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.28)";
    ctx.lineWidth = 1 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x - 4, 42, x + 4, 84, x, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

// --- Scene, Renderer & Post-Processing Bloom ---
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
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.25,
  0.55,
  0.88
);
composer.addPass(bloomPass);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.03; controls.minDistance = 6; controls.maxDistance = 72;
controls.target.set(0, 2, 0);
controls.addEventListener("start", () => { camGoal = null; });

const hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x4b4252, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff0dd, 2.2);
sunLight.position.set(24, 34, 22); sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -40; sunLight.shadow.camera.right = 40;
sunLight.shadow.camera.top = 40; sunLight.shadow.camera.bottom = -40;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);

// --- Shared Environment Materials ---
const roadTex = createRoadTexture();
const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85, metalness: 0.05 });
const groundMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, metalness: 0.05 });
const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
const backdropMats = [];

const celestialDisc = new THREE.Mesh(
  new THREE.SphereGeometry(4.2, 24, 24),
  new THREE.MeshBasicMaterial({ color: 0xfff7d6 })
);
celestialDisc.position.set(36, 32, -62);
scene.add(celestialDisc);

// --- Dynamic Weather System (balanced bloom) ---
const WEATHER_MODES = [
  {
    id: "sunny", label: "☀️ Sunny",
    skyTop: "#1d4ed8", skyMid: "#60a5fa", skyBot: "#e0f2fe",
    fog: 0xbfdbfe, fogDensity: 0.0042,
    sunColor: 0xfff7e6, sunInt: 2.5, hemiInt: 1.2,
    bloomStr: 0.22, roadRough: 0.82, roadMetal: 0.08,
    groundColor: 0x475569, discVisible: true, discColor: 0xfff7d6,
    isDay: true, clouds: true, cloudOpacity: 0.42, rain: false
  },
  {
    id: "clear", label: "🌙 Clear",
    skyTop: "#090f24", skyMid: "#1e293b", skyBot: "#475569",
    fog: 0x1e293b, fogDensity: 0.0068,
    sunColor: 0xc7d2fe, sunInt: 1.15, hemiInt: 0.65,
    bloomStr: 0.28, roadRough: 0.65, roadMetal: 0.18,
    groundColor: 0x1e293b, discVisible: true, discColor: 0xe2e8f0,
    isDay: false, clouds: false, cloudOpacity: 0.0, rain: false
  },
  {
    id: "cloudy", label: "☁️ Cloudy",
    skyTop: "#475569", skyMid: "#94a3b8", skyBot: "#e2e8f0",
    fog: 0xcbd5e1, fogDensity: 0.0095,
    sunColor: 0xf1f5f9, sunInt: 1.35, hemiInt: 1.05,
    bloomStr: 0.18, roadRough: 0.78, roadMetal: 0.1,
    groundColor: 0x334155, discVisible: false, discColor: 0xf1f5f9,
    isDay: true, clouds: true, cloudOpacity: 0.82, rain: false
  },
  {
    id: "rainy", label: "🌧️ Rainy",
    skyTop: "#0f172a", skyMid: "#334155", skyBot: "#475569",
    fog: 0x334155, fogDensity: 0.0125,
    sunColor: 0x94a3b8, sunInt: 0.9, hemiInt: 0.7,
    bloomStr: 0.22, roadRough: 0.16, roadMetal: 0.65,
    groundColor: 0x1e293b, discVisible: false, discColor: 0x94a3b8,
    isDay: false, clouds: true, cloudOpacity: 0.9, rain: true
  }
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
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const cloudsGroup = new THREE.Group();
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 1, transparent: true, opacity: 0.7 });
for (let i = 0; i < 16; i++) {
  const puffGroup = new THREE.Group();
  for (let p = 0; p < 3; p++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + Math.random() * 1.8, 12, 12), cloudMat);
    puff.position.set(p * 2.4 - 2.4, Math.random() * 0.7, Math.random() * 1.4 - 0.7);
    puff.scale.set(1.4, 0.52, 1);
    puffGroup.add(puff);
  }
  puffGroup.position.set((Math.random() - 0.5) * 95, 22 + Math.random() * 8, (Math.random() - 0.5) * 70 - 8);
  cloudsGroup.add(puffGroup);
}
scene.add(cloudsGroup);

const RAIN_COUNT = 900;
const rainGeo = new THREE.BufferGeometry();
const rainPositions = new Float32Array(RAIN_COUNT * 6);
for (let i = 0; i < RAIN_COUNT; i++) {
  const rx = (Math.random() - 0.5) * 76;
  const ry = Math.random() * 34;
  const rz = (Math.random() - 0.5) * 66;
  const idx = i * 6;
  rainPositions[idx]     = rx;
  rainPositions[idx + 1] = ry;
  rainPositions[idx + 2] = rz;
  rainPositions[idx + 3] = rx - 0.16;
  rainPositions[idx + 4] = ry - 1.35;
  rainPositions[idx + 5] = rz;
}
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
const rainSystem = new THREE.LineSegments(
  rainGeo,
  new THREE.LineBasicMaterial({ color: 0xcbe9ff, transparent: true, opacity: 0.45 })
);
scene.add(rainSystem);

const dayWindowTex = createBuildingWindowTexture(true);
const nightWindowTex = createBuildingWindowTexture(false);

function applyWeather(idx) {
  currentWeatherIdx = idx % WEATHER_MODES.length;
  const w = WEATHER_MODES[currentWeatherIdx];

  scene.background = makeSkyGradient(w.skyTop, w.skyMid, w.skyBot);
  scene.fog = new THREE.FogExp2(w.fog, w.fogDensity);
  sunLight.color.setHex(w.sunColor);
  sunLight.intensity = w.sunInt;
  hemiLight.intensity = w.hemiInt;
  bloomPass.strength = w.bloomStr;

  roadMat.roughness = w.roadRough;
  roadMat.metalness = w.roadMetal;
  groundMat.color.setHex(w.groundColor);

  celestialDisc.visible = w.discVisible;
  celestialDisc.material.color.setHex(w.discColor);

  cloudsGroup.visible = w.clouds;
  cloudMat.opacity = w.cloudOpacity;
  rainSystem.visible = w.rain;

  backdropMats.forEach(({ mat, rx, ry }) => {
    const tex = (w.isDay ? dayWindowTex : nightWindowTex).clone();
    tex.needsUpdate = true;
    tex.repeat.set(rx, ry);
    mat.map = tex;
    mat.color.setHex(w.isDay ? 0x94a3b8 : 0x1e293b);
    mat.emissive.setHex(w.isDay ? 0x000000 : 0x22304c);
    mat.emissiveMap = w.isDay ? null : tex;
    mat.emissiveIntensity = w.isDay ? 0 : 0.95;
    mat.roughness = w.isDay ? 0.14 : 0.28;
    mat.metalness = w.isDay ? 0.85 : 0.55;
    mat.needsUpdate = true;
  });

  const btn = document.getElementById("weatherBtn");
  if (btn) btn.textContent = w.label;
}

document.getElementById("weatherBtn")?.addEventListener("click", () => {
  applyWeather(currentWeatherIdx + 1);
});

// --- Shared Interior Materials ---
const woodTex = createWoodTexture();
const carpetTex = createCarpetTexture();
const sharedSlabMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.45, metalness: 0.08 });
const sharedDarkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.28, metalness: 0.85 });
const sharedCarpetMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.92 });
const sharedWoodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.46 });
const sharedGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.24, roughness: 0.06, reflectivity: 0.95 });
const sharedPartitionMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.58, roughness: 0.28 });

// --- City Environment ---
function createStreetLamp(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8), sharedDarkMetal); pole.position.y = 1.7;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), lampBulbMat); bulb.position.y = 3.45;
  g.add(pole, bulb); g.position.set(x, 0, z);
  return g;
}

function buildCityBase() {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 64), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const mainAve = new THREE.Mesh(new THREE.PlaneGeometry(98, 5.2), roadMat);
  mainAve.rotation.x = -Math.PI / 2; mainAve.position.set(0, 0.02, 8.6); mainAve.receiveShadow = true; scene.add(mainAve);

  [-20, -10, 0, 10, 20].forEach((lx) => scene.add(createStreetLamp(lx, 5.6)));

  const backdrop = [
    [-44, -30, 10, 32, 10], [-28, -40, 11, 42, 10], [-4, -44, 13, 48, 11],
    [22, -40, 10, 36, 10], [42, -28, 11, 29, 10], [-48, 4, 10, 22, 10], [48, 2, 10, 26, 10]
  ];
  backdrop.forEach(([x, z, w, h, d]) => {
    const rx = Math.max(1, w / 5.5);
    const ry = Math.max(1, h / 11);
    const mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.8 });
    backdropMats.push({ mat, rx, ry });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h / 2, z); mesh.receiveShadow = true; scene.add(mesh);
  });
}
buildCityBase();
applyWeather(0);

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
  loungeFloor.position.set(6.7, 0.265, 0); loungeFloor.receiveShadow = true; fGroup.add(loungeFloor);

  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 4.2), sharedPartitionMat);
  divider.position.set(3.85, 1.0, -1.9); fGroup.add(divider);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.0), new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.4 }));
  counter.position.set(6.7, 0.78, -3.1); counter.castShadow = true; counter.receiveShadow = true; fGroup.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 1.08), sharedSlabMat);
  counterTop.position.set(6.7, 1.32, -3.1); fGroup.add(counterTop);

  const machine = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 0.45), sharedDarkMetal);
  machine.position.set(6.2, 1.62, -3.1); fGroup.add(machine);

  [7.0, 7.25].forEach((cx) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    cup.position.set(cx, 1.43, -2.95); fGroup.add(cup);
  });

  const coolerBase = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 0.45), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }));
  coolerBase.position.set(4.6, 0.8, -3.1);
  const waterJug = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.48, 12), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }));
  waterJug.position.set(4.6, 1.56, -3.1); fGroup.add(coolerBase, waterJug);

  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.95), sofaMat);
  sofaSeat.position.set(6.8, 0.5, 2.0); sofaSeat.castShadow = true;
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.25), sofaMat);
  sofaBack.position.set(6.8, 0.88, 2.38); sofaBack.castShadow = true; fGroup.add(sofaSeat, sofaBack);

  const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.75), sharedWoodMat);
  table.position.set(6.8, 0.62, 0.75); table.castShadow = true;
  const tLeg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.06), sharedDarkMetal);
  tLeg.position.set(6.8, 0.44, 0.75); fGroup.add(table, tLeg);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }));
  pot.position.set(8.8, 0.5, 2.2);
  const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }));
  foliage.position.set(8.8, 1.05, 2.2); foliage.scale.set(1, 1.3, 1); fGroup.add(pot, foliage);
}

// Upgraded 3D Human with Textured, Sculpted Multi-Strand Hair
function create3DHuman(ap) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: ap.skin, roughness: 0.58 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: ap.outfitColor, roughness: 0.68 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: ap.pantsColor, roughness: 0.78 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: ap.eyeColor });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  const hairTex = createHairTexture(ap.hairColor);
  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex,
    roughness: 0.65,
    metalness: 0.08
  });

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

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 22, 22), skinMat);
  head.position.y = 1.38; head.castShadow = true;
  group.add(head);

  const browMat = new THREE.MeshStandardMaterial({ color: ap.hairColor, roughness: 0.8 });
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.02), browMat); browL.position.set(-0.07, 1.445, 0.195);
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.02), browMat); browR.position.set(0.07, 1.445, 0.195);
  group.add(browL, browR);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat); eyeL.position.set(-0.07, 1.4, 0.19);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat); eyeR.position.set(0.07, 1.4, 0.19);
  group.add(eyeL, eyeR);

  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 1.38, 0);

  const baseCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  baseCap.rotation.x = -0.18;
  hairGroup.add(baseCap);

  if (ap.hairStyle === "long") {
    for (let i = -3; i <= 3; i++) {
      const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 6, 10), hairMat);
      strand.position.set(i * 0.052, -0.18, -0.15 + Math.abs(i) * 0.02);
      strand.rotation.z = i * 0.04;
      hairGroup.add(strand);
    }
    [-1, 1].forEach((side) => {
      const frontLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.28, 6, 10), hairMat);
      frontLock.position.set(side * 0.18, -0.06, 0.08);
      frontLock.rotation.z = side * -0.12;
      hairGroup.add(frontLock);
    });
  } else if (ap.hairStyle === "bob") {
    for (let i = -3; i <= 3; i++) {
      const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 6, 10), hairMat);
      strand.position.set(i * 0.056, -0.08, -0.12 + Math.abs(i) * 0.03);
      hairGroup.add(strand);
    }
    [-1, 1].forEach((side) => {
      const sidePanel = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 6, 10), hairMat);
      sidePanel.position.set(side * 0.19, -0.03, 0.06);
      hairGroup.add(sidePanel);
    });
  } else if (ap.hairStyle === "bun") {
    const bunCore = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 14), hairMat);
    bunCore.position.set(0, 0.25, -0.09);
    const bunWrap = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 16), hairMat);
    bunWrap.position.set(0, 0.24, -0.09);
    bunWrap.rotation.x = Math.PI / 2.2;
    hairGroup.add(bunCore, bunWrap);
    [-1, 1].forEach((side) => {
      const tendril = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.14, 4, 8), hairMat);
      tendril.position.set(side * 0.19, -0.02, 0.1);
      tendril.rotation.z = side * 0.18;
      hairGroup.add(tendril);
    });
  } else if (ap.hairStyle === "afro" || ap.hairStyle === "curly") {
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const ringR = i % 2 === 0 ? 0.19 : 0.13;
      const yOff = i % 2 === 0 ? 0.09 : 0.19;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.085 + Math.random() * 0.02, 10, 10), hairMat);
      curl.position.set(Math.cos(angle) * ringR, yOff, Math.sin(angle) * ringR * 0.9 - 0.02);
      hairGroup.add(curl);
    }
    const topCurl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), hairMat);
    topCurl.position.set(0, 0.24, -0.01);
    hairGroup.add(topCurl);
  } else if (ap.hairStyle === "fade") {
    for (let i = -2; i <= 2; i++) {
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.24), hairMat);
      tuft.position.set(i * 0.055, 0.21, 0.01);
      tuft.rotation.x = -0.1;
      hairGroup.add(tuft);
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), hairMat);
      lock.position.set(i * 0.058, 0.19, 0.04);
      lock.rotation.set(Math.PI / 2.6, 0, i * -0.12);
      hairGroup.add(lock);
    }
  }

  group.add(hairGroup);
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

    const trim = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.48, 0.08, FLOOR_D + 0.48), new THREE.MeshBasicMaterial({ color: b.color }));
    trim.position.y = roofY - 0.02; bGroup.add(trim);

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

  if (cloudsGroup.visible) {
    cloudsGroup.children.forEach((c) => {
      c.position.x += 0.022;
      if (c.position.x > 54) c.position.x = -54;
    });
  }
  if (rainSystem.visible) {
    const pos = rainSystem.geometry.attributes.position.array;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const idx = i * 6;
      pos[idx + 1] -= 0.75;
      pos[idx + 4] -= 0.75;
      pos[idx]     -= 0.08;
      pos[idx + 3] -= 0.08;
      if (pos[idx + 1] < 0) {
        const rx = (Math.random() - 0.5) * 76;
        const ry = 32 + Math.random() * 4;
        pos[idx]     = rx;
        pos[idx + 1] = ry;
        pos[idx + 3] = rx - 0.16;
        pos[idx + 4] = ry - 1.35;
      }
    }
    rainSystem.geometry.attributes.position.needsUpdate = true;
  }

  controls.update();
  composer.render();
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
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
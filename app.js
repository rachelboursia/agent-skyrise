import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const STORAGE_KEY = "agent_city_3d_v1";
const CUBICLES_PER_FLOOR = 4;
const FLOOR_W = 14.4;
const FLOOR_D = 8.4;
const FLOOR_H = 3.35;

// 4 City Block Plots: Slot 0 is Main HQ, 1–3 are expandable lots around the city!
const CITY_LOTS = [
  { x: 0,   z: 0,   label: "Main Plaza" },
  { x: -20, z: -4,  label: "West Lot" },
  { x: 20,  z: -4,  label: "East Lot" },
  { x: 0,   z: -16, label: "North Lot" }
];

// Diverse Random Appearance Pools
const SKIN_TONES = [0xf7d7c4, 0xecc19c, 0xd9a077, 0xb97d56, 0x8d5524, 0x5c381f];
const HAIR_COLORS = [0x1a1412, 0x3b271c, 0x6e472b, 0xb58148, 0xd6b06d, 0x8c3b2b, 0x4a4e69];
const EYE_COLORS = [0x2b1d14, 0x4f3222, 0x3b7a57, 0x2e6da4, 0x8a6d3b];
const OUTFIT_COLORS = [0xff4fa3, 0x6366f1, 0x38bdf8, 0x10b981, 0xf59e0b, 0xf43f5e, 0xa855f7, 0x14b8a6, 0x3b82f6];
const PANTS_COLORS = [0x1e293b, 0x334155, 0x0f172a, 0x3f3f46, 0x1e3a5f, 0x4b3832];
const HAIR_STYLES_WOMEN = ["long", "bob", "bun", "curly"];
const HAIR_STYLES_MEN = ["fade", "short", "afro"];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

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

function getDefaultState() {
  return {
    buildings: [
      { id: "b_hq", name: "Agent HQ", department: "Command & Operations", color: "#ff4fa3", lotIndex: 0 }
    ],
    agents: JSON.parse(JSON.stringify(DEFAULT_AGENTS)).map((a) => ({
      ...a,
      buildingId: "b_hq",
      appearance: generateAppearance()
    }))
  };
}

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || getDefaultState();
let activeBuildingId = state.buildings[0]?.id || "b_hq";
let activeAgentId = null;
let draftAppearance = null;
let camGoal = null;

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// --- Three.js Scene ---
const container = document.getElementById("canvasContainer");
const scene = new THREE.Scene();

function createSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#0f1a36");
  grad.addColorStop(0.45, "#263363");
  grad.addColorStop(0.75, "#5c4a82");
  grad.addColorStop(0.92, "#b56e96");
  grad.addColorStop(1.0, "#f2b29b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

scene.background = createSkyTexture();
scene.fog = new THREE.FogExp2(0x2a2f56, 0.0085);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(16, 11, 20);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 7;
controls.maxDistance = 68;
controls.target.set(0, 2, 0);

// Cancel auto-glide when user manually drags
controls.addEventListener("start", () => { camGoal = null; });

// Lighting
scene.add(new THREE.HemisphereLight(0xb8ccff, 0x3b2f4d, 1.15));
const sunLight = new THREE.DirectionalLight(0xffe7d1, 2.1);
sunLight.position.set(22, 32, 24);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -35; sunLight.shadow.camera.right = 35;
sunLight.shadow.camera.top = 35; sunLight.shadow.camera.bottom = -35;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.9);
rimLight.position.set(-20, 14, -22);
scene.add(rimLight);

// --- City Ground, Roads & Background Skyline ---
function createBuildingWindowTexture() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#162038";
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 10; y < 246; y += 16) {
    for (let x = 10; x < 118; x += 18) {
      const r = Math.random();
      if (r > 0.45) {
        ctx.fillStyle = r > 0.78 ? "#ffe7a3" : "#7dd3fc";
        ctx.globalAlpha = 0.35 + Math.random() * 0.45;
        ctx.fillRect(x, y, 10, 9);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildCityBase() {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(110, 64),
    new THREE.MeshStandardMaterial({ color: 0x192136, roughness: 0.85 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Sleek Avenue Roads connecting lots
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const mainAve = new THREE.Mesh(new THREE.PlaneGeometry(80, 4.2), roadMat);
  mainAve.rotation.x = -Math.PI / 2; mainAve.position.set(0, 0.02, 7.5);
  scene.add(mainAve);

  const crossAve = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 64), roadMat);
  crossAve.rotation.x = -Math.PI / 2; crossAve.position.set(-10, 0.02, -6);
  scene.add(crossAve);

  const crossAve2 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 64), roadMat);
  crossAve2.rotation.x = -Math.PI / 2; crossAve2.position.set(10, 0.02, -6);
  scene.add(crossAve2);

  // Ambient Background Skyline (non-interactive city depth)
  const winTex = createBuildingWindowTexture();
  const backdrop = [
    [-38, -28, 9, 28, 9], [-24, -36, 10, 38, 9], [-4, -38, 12, 44, 10],
    [18, -36, 9, 34, 9], [36, -26, 10, 26, 9], [-42, 4, 9, 20, 9], [42, 2, 9, 24, 9]
  ];
  backdrop.forEach(([x, z, w, h, d]) => {
    const tex = winTex.clone(); tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, w / 5), Math.max(1, h / 8));
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: 0x22304f, map: tex, emissive: 0x1a2744, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35
      })
    );
    mesh.position.set(x, h / 2, z);
    scene.add(mesh);
  });
}
buildCityBase();

// --- Dynamic City Group ---
const cityGroup = new THREE.Group();
scene.add(cityGroup);

let interactiveMeshes = [];
let agentEntities = [];

const CUBICLE_OFFSETS = [
  { x: -4.4, z: -1.8, deskZ: -2.95 },
  { x: -1.45, z: -1.8, deskZ: -2.95 },
  { x: 1.45, z: -1.8, deskZ: -2.95 },
  { x: 4.4, z: -1.8, deskZ: -2.95 }
];

function create3DHuman(ap) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: ap.skin, roughness: 0.55 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: ap.outfitColor, roughness: 0.45 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: ap.pantsColor, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: ap.hairColor, roughness: 0.75 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: ap.eyeColor });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });

  const leftLeg = new THREE.Group(); leftLeg.position.set(-0.1, 0.52, 0);
  const lPants = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 6, 10), pantsMat); lPants.position.y = -0.22;
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), shoeMat); lShoe.position.set(0, -0.46, 0.04);
  leftLeg.add(lPants, lShoe);

  const rightLeg = new THREE.Group(); rightLeg.position.set(0.1, 0.52, 0);
  const rPants = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 6, 10), pantsMat); rPants.position.y = -0.22;
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), shoeMat); rShoe.position.set(0, -0.46, 0.04);
  rightLeg.add(rPants, rShoe);

  group.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.34, 8, 14), outfitMat);
  torso.position.y = 0.84; torso.scale.set(1.08, 1, 0.78); torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 20), skinMat);
  head.position.y = 1.38; head.castShadow = true;
  group.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat); eyeL.position.set(-0.075, 1.4, 0.2);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat); eyeR.position.set(0.075, 1.4, 0.2);
  group.add(eyeL, eyeR);

  if (ap.hairStyle === "long") {
    const hair = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.32, 8, 12), hairMat);
    hair.position.set(0, 1.32, -0.07); group.add(hair);
  } else if (ap.hairStyle === "bun") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14, 0, Math.PI * 2, 0, Math.PI / 2), hairMat); cap.position.y = 1.4;
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), hairMat); bun.position.set(0, 1.62, -0.11);
    group.add(cap, bun);
  } else if (ap.hairStyle === "afro" || ap.hairStyle === "curly") {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.285, 16, 16), hairMat); puff.position.set(0, 1.46, -0.02);
    group.add(puff);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14, 0, Math.PI * 2, 0, Math.PI / 1.75), hairMat); cap.position.y = 1.4;
    group.add(cap);
  }
  return { group, leftLeg, rightLeg };
}

function buildCity() {
  while (cityGroup.children.length > 0) cityGroup.remove(cityGroup.children[0]);
  interactiveMeshes = [];
  agentEntities = [];

  const slabMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.1 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ef, roughness: 0.5 });
  const columnMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xcbe9ff, transparent: true, opacity: 0.22, roughness: 0.08 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0xc29368, roughness: 0.55 });
  const partMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55, roughness: 0.2 });

  const occupiedLots = new Set(state.buildings.map((b) => b.lotIndex));

  // Build every constructed skyscraper
  state.buildings.forEach((b) => {
    const lot = CITY_LOTS[b.lotIndex] || CITY_LOTS[0];
    const bGroup = new THREE.Group();
    bGroup.position.set(lot.x, 0, lot.z);

    // Sidewalk podium
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(FLOOR_W + 2.4, 0.28, FLOOR_D + 2.4),
      new THREE.MeshStandardMaterial({ color: 0x26314c, roughness: 0.4 })
    );
    podium.position.y = 0.14; podium.receiveShadow = true;
    bGroup.add(podium);

    const bAgents = state.agents.filter((a) => a.buildingId === b.id);
    const totalFloors = Math.max(1, Math.ceil(bAgents.length / CUBICLES_PER_FLOOR));

    for (let f = 0; f < totalFloors; f++) {
      const fGroup = new THREE.Group();
      fGroup.position.y = 0.28 + f * FLOOR_H;

      const slab = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W, 0.26, FLOOR_D), slabMat);
      slab.position.y = 0.13; slab.receiveShadow = true; slab.castShadow = true;
      fGroup.add(slab);

      const carpet = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W - 0.6, 0.03, FLOOR_D - 0.6), carpetMat);
      carpet.position.y = 0.27; fGroup.add(carpet);

      const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_H), glassMat);
      backGlass.position.set(0, FLOOR_H / 2, -FLOOR_D / 2); fGroup.add(backGlass);

      const colGeo = new THREE.CylinderGeometry(0.14, 0.14, FLOOR_H, 12);
      [[-FLOOR_W/2+0.1,-FLOOR_D/2+0.1],[FLOOR_W/2-0.1,-FLOOR_D/2+0.1],[-FLOOR_W/2+0.1,FLOOR_D/2-0.1],[FLOOR_W/2-0.1,FLOOR_D/2-0.1]].forEach(([cx, cz]) => {
        const col = new THREE.Mesh(colGeo, columnMat); col.position.set(cx, FLOOR_H / 2, cz); fGroup.add(col);
      });

      const slice = bAgents.slice(f * CUBICLES_PER_FLOOR, (f + 1) * CUBICLES_PER_FLOOR);

      CUBICLE_OFFSETS.forEach((off, idx) => {
        const agent = slice[idx];
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 0.95), deskMat);
        desk.position.set(off.x, 0.95, off.deskZ); fGroup.add(desk);

        if (idx > 0) {
          const part = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 1.9), partMat);
          part.position.set(off.x - 1.47, 0.95, off.deskZ + 0.5); fGroup.add(part);
        }

        const statusColor = !agent ? 0x64748b : agent.status === "working" ? 0x10b981 : agent.status === "calling_tool" ? 0x38bdf8 : 0x94a3b8;
        const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.46), new THREE.MeshBasicMaterial({ color: statusColor }));
        monScreen.position.set(off.x, 1.38, off.deskZ - 0.125); fGroup.add(monScreen);

        if (agent) {
          const human = create3DHuman(agent.appearance);
          human.group.position.set(off.x, 0.28, off.z);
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

    // Rooftop crown colored by building accent
    const roofY = 0.28 + totalFloors * FLOOR_H;
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.5, 0.34, FLOOR_D + 0.5), slabMat);
    roofSlab.position.y = roofY + 0.17;
    roofSlab.userData = { type: "building", buildingId: b.id };
    interactiveMeshes.push(roofSlab);
    bGroup.add(roofSlab);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(FLOOR_W + 0.54, 0.12, FLOOR_D + 0.54),
      new THREE.MeshBasicMaterial({ color: b.color })
    );
    strip.position.y = roofY + 0.38;
    bGroup.add(strip);

    cityGroup.add(bGroup);
  });

  // Draw Expandable Empty City Lots
  CITY_LOTS.forEach((lot, idx) => {
    if (occupiedLots.has(idx)) return;
    const lotPad = new THREE.Mesh(
      new THREE.BoxGeometry(FLOOR_W + 1.2, 0.18, FLOOR_D + 1.2),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, roughness: 0.2 })
    );
    lotPad.position.set(lot.x, 0.09, lot.z);
    lotPad.userData = { type: "emptyLot", lotIndex: idx };
    interactiveMeshes.push(lotPad);
    cityGroup.add(lotPad);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(FLOOR_W + 1.2, 0.22, FLOOR_D + 1.2)),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc })
    );
    border.position.set(lot.x, 0.11, lot.z);
    cityGroup.add(border);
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
  camGoal = {
    target: new THREE.Vector3(lot.x, 2.2, lot.z),
    pos: new THREE.Vector3(lot.x + 14, 9.5, lot.z + 16)
  };
  renderBuildingChips();
}

function showCityOverview() {
  document.getElementById("activeBuildingTitle").textContent = "Agent City 3D";
  camGoal = {
    target: new THREE.Vector3(0, 2, -6),
    pos: new THREE.Vector3(0, 26, 38)
  };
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
    addBtn.className = "chip";
    addBtn.textContent = "+ New Building";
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

// --- Animation Loop ---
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
      ent.human.group.position.x += (dx / dist) * 0.035;
      ent.human.group.position.z += (dz / dist) * 0.035;
      ent.human.group.rotation.y = Math.atan2(dx, dz);
      ent.bob += 0.18;
      ent.human.leftLeg.rotation.x = Math.sin(ent.bob) * 0.42;
      ent.human.rightLeg.rotation.x = -Math.sin(ent.bob) * 0.42;
    } else {
      ent.human.leftLeg.rotation.x = 0;
      ent.human.rightLeg.rotation.x = 0;
      ent.waitTimer -= 1;
      if (ent.waitTimer <= 0) {
        const wander = ent.agent.status === "idle" ? Math.random() < 0.75 : Math.random() < 0.35;
        ent.targetX = wander ? (Math.random() - 0.5) * 10.5 : ent.homeX;
        ent.targetZ = wander ? 0.8 + Math.random() * 2.2 : ent.homeZ;
        ent.waitTimer = Math.random() * 220 + 100;
      }
    }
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
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  tabComputer.classList.toggle("hidden", tabName !== "computer");
  agentForm.classList.toggle("hidden", tabName !== "settings");
}

function renderComputerScreen(agent) {
  document.getElementById("drawerAvatarBadge").textContent = agent.appearance.gender === "woman" ? "👩" : "👨";
  document.getElementById("drawerTitle").textContent = `${agent.name}'s Computer`;
  document.getElementById("drawerSub").textContent = `${agent.role} • ${agent.appearance.gender === "woman" ? "Woman" : "Man"}`;
  document.getElementById("monitorTitle").textContent = `${agent.name.toLowerCase()}@skyrise:~`;

  const badge = document.getElementById("monitorBadge");
  badge.textContent = agent.status.replace("_", " ");
  badge.className = `status-pill ${agent.status}`;

  document.getElementById("screenTask").textContent = agent.currentTask || "No active task";
  document.getElementById("screenProgress").style.width = `${agent.progress ?? 50}%`;
  document.getElementById("screenTerminal").innerHTML = (agent.terminal || ["> Workstation online."]).map((l) => `<div>${l}</div>`).join("");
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
    document.getElementById("drawerSub").textContent = "Assign to any building in the city";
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
  saveState();
  buildCity();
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
  input.value = "";
  saveState();
  buildCity();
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

  if (id) {
    state.agents = state.agents.map((a) => (a.id === id ? { ...a, ...payload } : a));
  } else {
    state.agents.push({ ...payload, progress: 10, terminal: ["> Cubicle powered on.", `> Initial task: ${payload.currentTask}`] });
  }
  saveState();
  buildCity();
  drawerBackdrop.classList.add("hidden");
  focusBuilding(payload.buildingId);
});

deleteBtn.addEventListener("click", () => {
  const id = document.getElementById("agentId").value;
  state.agents = state.agents.filter((a) => a.id !== id);
  saveState();
  buildCity();
  drawerBackdrop.classList.add("hidden");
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
  buildCity();
  showCityOverview();
});
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const STORAGE_KEY = "agent_skyrise_roster_3d_v1";
const CUBICLES_PER_FLOOR = 4;
const FLOOR_W = 14;
const FLOOR_D = 8;
const FLOOR_H = 3.2;

// Diverse Random Appearance Pools
const SKIN_TONES = [0xf7d7c4, 0xecc19c, 0xd9a077, 0xb97d56, 0x8d5524, 0x5c381f];
const HAIR_COLORS = [0x1a1412, 0x3b271c, 0x6e472b, 0xb58148, 0xd6b06d, 0x8c3b2b, 0x4a4e69];
const EYE_COLORS = [0x2b1d14, 0x4f3222, 0x3b7a57, 0x2e6da4, 0x8a6d3b];
const OUTFIT_COLORS = [0xff4fa3, 0x38bdf8, 0x818cf8, 0x22c55e, 0xf59e0b, 0xef4444, 0xa855f7, 0x14b8a6, 0xf43f5e, 0x3b82f6];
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

function ensureAppearances(list) {
  return list.map((a) => ({
    ...a,
    appearance: a.appearance && typeof a.appearance.skin === "number" ? a.appearance : generateAppearance()
  }));
}

let agents = ensureAppearances(
  JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || JSON.parse(JSON.stringify(DEFAULT_AGENTS))
);
let activeAgentId = null;
let draftAppearance = null;

function saveAgents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
}

// --- Three.js Scene Setup ---
const container = document.getElementById("canvasContainer");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b18);
scene.fog = new THREE.FogExp2(0x070b18, 0.018);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(16, 12, 18);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI / 2 - 0.04;
controls.minDistance = 6;
controls.maxDistance = 42;
controls.target.set(0, 2.5, 0);

// Lighting
scene.add(new THREE.AmbientLight(0x8899cc, 0.9));

const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
keyLight.position.set(14, 24, 16);
keyLight.castShadow = true;
scene.add(keyLight);

const neonPink = new THREE.PointLight(0xff4fa3, 1.8, 35);
neonPink.position.set(-10, 8, 8);
scene.add(neonPink);

const neonCyan = new THREE.PointLight(0x38bdf8, 1.6, 35);
neonCyan.position.set(10, 6, -8);
scene.add(neonCyan);

// City Ground & Surrounding Skyline
function buildCityEnvironment() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(140, 48, 0x24345c, 0x131d36);
  grid.position.y = 0.02;
  scene.add(grid);

  const bMat = new THREE.MeshStandardMaterial({ color: 0x10172b, roughness: 0.6 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const warmMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

  const positions = [
    [-22, -14, 6, 18, 6], [-14, -22, 8, 26, 7], [16, -20, 7, 22, 7],
    [24, -8, 6, 15, 6], [-24, 8, 7, 14, 6], [22, 14, 8, 20, 6],
    [0, -26, 10, 30, 7], [-12, 22, 7, 12, 6]
  ];

  positions.forEach(([x, z, w, h, d], i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
    mesh.position.set(x, h / 2, z);
    scene.add(mesh);

    // Simple glowing window strip
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.6, h * 0.7),
      i % 2 === 0 ? winMat : warmMat
    );
    strip.position.set(x, h / 2, z + (z < 0 ? d / 2 + 0.05 : -d / 2 - 0.05));
    if (z >= 0) strip.rotation.y = Math.PI;
    strip.material = strip.material.clone();
    strip.material.opacity = 0.18;
    strip.material.transparent = true;
    scene.add(strip);
  });
}
buildCityEnvironment();

// --- Skyrise & Agents Builder ---
const towerGroup = new THREE.Group();
scene.add(towerGroup);

let interactiveMeshes = [];
let agentEntities = [];

const CUBICLE_OFFSETS = [
  { x: -4.2, z: -2.0, deskZ: -3.0 },
  { x: -1.4, z: -2.0, deskZ: -3.0 },
  { x: 1.4,  z: -2.0, deskZ: -3.0 },
  { x: 4.2,  z: -2.0, deskZ: -3.0 }
];

function create3DHuman(ap) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: ap.skin, roughness: 0.7 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: ap.outfitColor, roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: ap.pantsColor, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: ap.hairColor, roughness: 0.85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: ap.eyeColor });

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.16), pantsMat);
  leftLeg.position.set(-0.1, 0.26, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.16), pantsMat);
  rightLeg.position.set(0.1, 0.26, 0);
  group.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.26), outfitMat);
  torso.position.y = 0.8;
  torso.castShadow = true;
  group.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), skinMat);
  head.position.y = 1.28;
  head.castShadow = true;
  group.add(head);

  // Eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  eyeL.position.set(-0.075, 1.3, 0.19);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  eyeR.position.set(0.075, 1.3, 0.19);
  group.add(eyeL, eyeR);

  // Hair styles
  if (ap.hairStyle === "long") {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.22), hairMat);
    hair.position.set(0, 1.22, -0.09);
    group.add(hair);
  } else if (ap.hairStyle === "bun") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 12, 0, Math.PI * 2, 0, Math.PI / 2), hairMat);
    cap.position.y = 1.3;
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), hairMat);
    bun.position.set(0, 1.52, -0.1);
    group.add(cap, bun);
  } else if (ap.hairStyle === "afro" || ap.hairStyle === "curly") {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), hairMat);
    puff.position.set(0, 1.36, -0.02);
    group.add(puff);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 12, 0, Math.PI * 2, 0, Math.PI / 1.8), hairMat);
    cap.position.y = 1.3;
    group.add(cap);
  }

  return { group, leftLeg, rightLeg };
}

function buildSkyrise3D() {
  while (towerGroup.children.length > 0) towerGroup.remove(towerGroup.children[0]);
  interactiveMeshes = [];
  agentEntities = [];

  const totalFloors = Math.max(1, Math.ceil(agents.length / CUBICLES_PER_FLOOR));

  const slabMat = new THREE.MeshStandardMaterial({ color: 0x161f38, roughness: 0.7 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x26355a, roughness: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    roughness: 0.1,
    metalness: 0.2
  });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x6e523f, roughness: 0.8 });

  for (let f = 0; f < totalFloors; f++) {
    const floorY = f * FLOOR_H;
    const floorGroup = new THREE.Group();
    floorGroup.position.y = floorY;

    // Floor Slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W, 0.22, FLOOR_D), slabMat);
    slab.position.y = 0.11;
    slab.receiveShadow = true;
    floorGroup.add(slab);

    // Back & Side Glass Curtain Walls (leaves front open like a Sims cutaway!)
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_H), glassMat);
    backGlass.position.set(0, FLOOR_H / 2, -FLOOR_D / 2);
    floorGroup.add(backGlass);

    const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_D, FLOOR_H), glassMat);
    leftGlass.rotation.y = Math.PI / 2;
    leftGlass.position.set(-FLOOR_W / 2, FLOOR_H / 2, 0);
    floorGroup.add(leftGlass);

    const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_D, FLOOR_H), glassMat);
    rightGlass.rotation.y = -Math.PI / 2;
    rightGlass.position.set(FLOOR_W / 2, FLOOR_H / 2, 0);
    floorGroup.add(rightGlass);

    // Corner Structural Columns
    const colGeo = new THREE.BoxGeometry(0.32, FLOOR_H, 0.32);
    [[-FLOOR_W/2, -FLOOR_D/2], [FLOOR_W/2, -FLOOR_D/2], [-FLOOR_W/2, FLOOR_D/2], [FLOOR_W/2, FLOOR_D/2]].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(colGeo, wallMat);
      col.position.set(cx, FLOOR_H / 2, cz);
      floorGroup.add(col);
    });

    // 4 Cubicles along the back glass wall
    const slice = agents.slice(f * CUBICLES_PER_FLOOR, (f + 1) * CUBICLES_PER_FLOOR);

    CUBICLE_OFFSETS.forEach((off, idx) => {
      const agent = slice[idx];

      // Desk
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.9), deskMat);
      desk.position.set(off.x, 0.85, off.deskZ);
      floorGroup.add(desk);

      // Partition wall on left side of cubicle
      const part = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 1.9), wallMat);
      part.position.set(off.x - 1.25, 0.8, off.deskZ + 0.5);
      floorGroup.add(part);

      // Monitor
      const statusColor = !agent ? 0x334155 : agent.status === "working" ? 0x22c55e : agent.status === "calling_tool" ? 0x38bdf8 : 0x64748b;
      const mon = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.45, 0.06),
        new THREE.MeshBasicMaterial({ color: statusColor })
      );
      mon.position.set(off.x, 1.22, off.deskZ - 0.1);
      floorGroup.add(mon);

      if (agent) {
        const human = create3DHuman(agent.appearance);
        human.group.position.set(off.x, 0.22, off.z);
        human.group.traverse((child) => {
          if (child.isMesh) {
            child.userData = { agentId: agent.id };
            interactiveMeshes.push(child);
          }
        });
        floorGroup.add(human.group);

        // Make desk/monitor clickable too
        mon.userData = { agentId: agent.id };
        interactiveMeshes.push(mon);

        agentEntities.push({
          agent,
          human,
          homeX: off.x,
          homeZ: off.z,
          targetX: off.x,
          targetZ: off.z,
          waitTimer: Math.random() * 140 + 40,
          bob: Math.random() * Math.PI * 2
        });
      }
    });

    towerGroup.add(floorGroup);
  }

  // Rooftop Cap & Neon Spire
  const roofY = totalFloors * FLOOR_H;
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.4, 0.35, FLOOR_D + 0.4), slabMat);
  roofSlab.position.y = roofY + 0.17;
  towerGroup.add(roofSlab);

  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.14, 3.2, 12),
    new THREE.MeshBasicMaterial({ color: 0xff4fa3 })
  );
  spire.position.y = roofY + 1.9;
  towerGroup.add(spire);

  document.getElementById("floorCount").textContent = totalFloors;
  document.getElementById("agentCount").textContent = agents.length;
  controls.target.y = Math.max(2, roofY / 2);
}

buildSkyrise3D();

// --- Tap / Click 3D Raycasting ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

renderer.domElement.addEventListener("pointerdown", (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener("pointerup", (e) => {
  // Ignore drags used to orbit the camera
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;

  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(interactiveMeshes, false);
  if (hits.length > 0) {
    const agentId = hits[0].object.userData.agentId;
    const found = agents.find((a) => a.id === agentId);
    if (found) openDrawer(found, "computer");
  }
});

// --- Animation Loop ---
function animate() {
  requestAnimationFrame(animate);

  for (const ent of agentEntities) {
    const dx = ent.targetX - ent.human.group.position.x;
    const dz = ent.targetZ - ent.human.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.08) {
      const speed = 0.035;
      ent.human.group.position.x += (dx / dist) * speed;
      ent.human.group.position.z += (dz / dist) * speed;
      ent.human.group.rotation.y = Math.atan2(dx, dz);

      ent.bob += 0.2;
      ent.human.leftLeg.rotation.x = Math.sin(ent.bob) * 0.45;
      ent.human.rightLeg.rotation.x = -Math.sin(ent.bob) * 0.45;
    } else {
      ent.human.leftLeg.rotation.x = 0;
      ent.human.rightLeg.rotation.x = 0;
      ent.waitTimer -= 1;
      if (ent.waitTimer <= 0) {
        const wander = ent.agent.status === "idle" ? Math.random() < 0.75 : Math.random() < 0.35;
        if (wander) {
          ent.targetX = (Math.random() - 0.5) * 10;
          ent.targetZ = 0.8 + Math.random() * 2.2;
        } else {
          ent.targetX = ent.homeX;
          ent.targetZ = ent.homeZ;
        }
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

// --- UI Drawer Logic ---
const drawerBackdrop = document.getElementById("drawerBackdrop");
const tabBar = document.getElementById("tabBar");
const tabComputer = document.getElementById("tabComputer");
const agentForm = document.getElementById("agentForm");
const taskForm = document.getElementById("taskForm");
const deleteBtn = document.getElementById("deleteBtn");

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

  const term = document.getElementById("screenTerminal");
  const lines = agent.terminal || ["> Workstation online."];
  term.innerHTML = lines.map((l) => `<div>${l}</div>`).join("");
}

function openDrawer(agent, defaultTab) {
  const isNew = !agent;
  activeAgentId = isNew ? null : agent.id;
  draftAppearance = isNew ? generateAppearance() : { ...agent.appearance };
  tabBar.classList.toggle("hidden", isNew);

  if (isNew) {
    document.getElementById("drawerAvatarBadge").textContent = draftAppearance.gender === "woman" ? "👩" : "👨";
    document.getElementById("drawerTitle").textContent = "Hire New Agent";
    document.getElementById("drawerSub").textContent = "Adds a 3D avatar & cubicle";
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

function closeDrawer() {
  drawerBackdrop.classList.add("hidden");
}

document.getElementById("randomizeLookBtn").addEventListener("click", () => {
  draftAppearance = generateAppearance();
  document.getElementById("drawerAvatarBadge").textContent = draftAppearance.gender === "woman" ? "👩" : "👨";
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => setTab(btn.dataset.tab));
});

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("newTaskInput");
  const taskText = input.value.trim();
  if (!taskText || !activeAgentId) return;

  agents = agents.map((a) => {
    if (a.id !== activeAgentId) return a;
    const updated = {
      ...a,
      status: "working",
      currentTask: taskText,
      progress: 25,
      terminal: [...(a.terminal || []).slice(-3), `> TASK: ${taskText}`, "> [RUNNING] Executing workflow..."]
    };
    renderComputerScreen(updated);
    return updated;
  });

  input.value = "";
  saveAgents();
  buildSkyrise3D();
});

agentForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("agentId").value;
  const payload = {
    id: id || "agent_" + Date.now(),
    name: document.getElementById("agentName").value.trim(),
    role: document.getElementById("agentRole").value.trim(),
    status: document.getElementById("agentStatus").value,
    currentTask: document.getElementById("agentTask").value.trim() || "Standby",
    prompt: document.getElementById("agentPrompt").value.trim(),
    appearance: draftAppearance || generateAppearance()
  };

  if (id) {
    agents = agents.map((a) => (a.id === id ? { ...a, ...payload } : a));
  } else {
    agents.push({
      ...payload,
      progress: 10,
      terminal: ["> Cubicle powered on.", `> Initial task: ${payload.currentTask}`]
    });
  }

  saveAgents();
  buildSkyrise3D();
  closeDrawer();
});

deleteBtn.addEventListener("click", () => {
  const id = document.getElementById("agentId").value;
  agents = agents.filter((a) => a.id !== id);
  saveAgents();
  buildSkyrise3D();
  closeDrawer();
});

document.getElementById("hireBtn").addEventListener("click", () => openDrawer(null, "settings"));
document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", (e) => {
  if (e.target === drawerBackdrop) closeDrawer();
});
document.getElementById("resetBtn").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  agents = ensureAppearances(JSON.parse(JSON.stringify(DEFAULT_AGENTS)));
  buildSkyrise3D();
});
const STORAGE_KEY = "agent_skyrise_roster_v4";
const CUBICLES_PER_FLOOR = 4;
const FLOOR_W = 720;
const FLOOR_H = 340;
const WINDOW_H = 66; // Panoramic skyscraper window band at the top of each floor

// Random Appearance Pools
const SKIN_TONES = ["#f7d7c4", "#ecc19c", "#d9a077", "#b97d56", "#8d5524", "#5c381f"];
const HAIR_COLORS = ["#1a1412", "#3b271c", "#6e472b", "#b58148", "#d6b06d", "#8c3b2b", "#4a4e69"];
const EYE_COLORS = ["#2b1d14", "#4f3222", "#3b7a57", "#2e6da4", "#8a6d3b", "#111827"];
const OUTFIT_COLORS = ["#ff4fa3", "#38bdf8", "#818cf8", "#22c55e", "#f59e0b", "#ef4444", "#a855f7", "#14b8a6", "#f43f5e", "#3b82f6"];
const PANTS_COLORS = ["#1e293b", "#334155", "#0f172a", "#3f3f46", "#1e3a5f", "#4b3832"];
const HAIR_STYLES_WOMEN = ["long", "bob", "bun", "curly", "braids"];
const HAIR_STYLES_MEN = ["fade", "short", "curly", "afro", "sidepart"];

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
    appearance: a.appearance || generateAppearance()
  }));
}

let agents = loadAgents();
let activeAgentId = null;
let draftAppearance = null;
let floorSimulations = [];
let animFrameId = null;

const skyriseEl = document.getElementById("skyrise");
const floorCountEl = document.getElementById("floorCount");
const agentCountEl = document.getElementById("agentCount");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const tabBar = document.getElementById("tabBar");
const tabComputer = document.getElementById("tabComputer");
const agentForm = document.getElementById("agentForm");
const taskForm = document.getElementById("taskForm");
const deleteBtn = document.getElementById("deleteBtn");
const drawerAvatarCanvas = document.getElementById("drawerAvatarCanvas");

// Pre-generated skyline buildings for the window view
const SKYLINE_BUILDERS = [
  { x: 10, w: 38, h: 48 }, { x: 52, w: 28, h: 36 }, { x: 86, w: 50, h: 56 },
  { x: 142, w: 34, h: 42 }, { x: 184, w: 46, h: 52 }, { x: 238, w: 32, h: 34 },
  { x: 278, w: 56, h: 60 }, { x: 342, w: 40, h: 44 }, { x: 388, w: 48, h: 54 },
  { x: 444, w: 36, h: 38 }, { x: 488, w: 54, h: 58 }, { x: 548, w: 38, h: 46 },
  { x: 594, w: 48, h: 50 }, { x: 648, w: 62, h: 57 }
];

// Cubicle slot coordinates shifted below the window band
const CUBICLE_SLOTS = [
  { x: 24,  y: WINDOW_H + 14,  w: 190, h: 98, seatX: 118, seatY: WINDOW_H + 74,  deskY: WINDOW_H + 30 },
  { x: 234, y: WINDOW_H + 14,  w: 190, h: 98, seatX: 328, seatY: WINDOW_H + 74,  deskY: WINDOW_H + 30 },
  { x: 24,  y: WINDOW_H + 162, w: 190, h: 98, seatX: 118, seatY: WINDOW_H + 190, deskY: WINDOW_H + 224 },
  { x: 234, y: WINDOW_H + 162, w: 190, h: 98, seatX: 328, seatY: WINDOW_H + 190, deskY: WINDOW_H + 224 }
];

const LOUNGE_POINTS = [
  { x: 520, y: WINDOW_H + 138 },
  { x: 595, y: WINDOW_H + 96 },
  { x: 605, y: WINDOW_H + 192 },
  { x: 472, y: WINDOW_H + 138 },
  { x: 225, y: WINDOW_H + 138 }
];

function loadAgents() {
  const saved = localStorage.getItem(STORAGE_KEY);
  const raw = saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(DEFAULT_AGENTS));
  return ensureAppearances(raw);
}

function saveAgents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
}

// Draws a custom human character with their exact skin, hair, eyes, and outfit
function drawHuman(ctx, x, y, ap, walking, bob, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const legSwing = walking ? Math.sin(bob * 1.4) * 3.5 : 0;
  const bounce = walking ? Math.abs(Math.sin(bob)) * -2 : 0;

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.ellipse(0, 20, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = ap.pantsColor;
  ctx.fillRect(-6, 8 + legSwing * 0.5, 5, 11);
  ctx.fillRect(1, 8 - legSwing * 0.5, 5, 11);

  // Torso / Outfit
  ctx.fillStyle = ap.outfitColor;
  ctx.beginPath();
  ctx.roundRect(-9, -4 + bounce, 18, 14, 4);
  ctx.fill();

  // Collar / shirt detail
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(-3, -4 + bounce, 6, 4);

  // Arms
  ctx.fillStyle = ap.skin;
  ctx.fillRect(-12, -2 + bounce, 3.5, 9);
  ctx.fillRect(8.5, -2 + bounce, 3.5, 9);

  // Back hair layer for long / braids
  ctx.fillStyle = ap.hairColor;
  if (ap.hairStyle === "long") {
    ctx.beginPath();
    ctx.roundRect(-10.5, -20 + bounce, 21, 22, 6);
    ctx.fill();
  } else if (ap.hairStyle === "braids") {
    ctx.fillRect(-11, -16 + bounce, 3.5, 18);
    ctx.fillRect(7.5, -16 + bounce, 3.5, 18);
  } else if (ap.hairStyle === "bun") {
    ctx.beginPath();
    ctx.arc(0, -25 + bounce, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head
  ctx.fillStyle = ap.skin;
  ctx.beginPath();
  ctx.arc(0, -14 + bounce, 9.2, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (using agent's unique eye color)
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-5, -15 + bounce, 3.2, 2.5);
  ctx.fillRect(1.8, -15 + bounce, 3.2, 2.5);
  ctx.fillStyle = ap.eyeColor;
  ctx.fillRect(-4, -14.8 + bounce, 1.8, 2.1);
  ctx.fillRect(2.8, -14.8 + bounce, 1.8, 2.1);

  // Front hair styles
  ctx.fillStyle = ap.hairColor;
  if (ap.hairStyle === "afro" || ap.hairStyle === "curly") {
    ctx.beginPath();
    ctx.arc(0, -19 + bounce, 10.5, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-6, -21 + bounce, 4.5, 0, Math.PI * 2);
    ctx.arc(6, -21 + bounce, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (ap.hairStyle === "bob") {
    ctx.beginPath();
    ctx.arc(0, -16 + bounce, 10.2, Math.PI * 0.9, Math.PI * 0.1);
    ctx.fill();
    ctx.fillRect(-10, -16 + bounce, 3, 10);
    ctx.fillRect(7, -16 + bounce, 3, 10);
  } else if (ap.hairStyle === "fade") {
    ctx.beginPath();
    ctx.arc(0, -17.5 + bounce, 9.2, Math.PI, 0);
    ctx.fill();
  } else if (ap.hairStyle === "sidepart") {
    ctx.beginPath();
    ctx.arc(0, -16.5 + bounce, 9.6, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-9, -19 + bounce, 12, 4);
  } else {
    ctx.beginPath();
    ctx.arc(0, -16.5 + bounce, 9.6, Math.PI, 0);
    ctx.fill();
  }

  ctx.restore();
}

function drawDrawerAvatar(ap) {
  const ctx = drawerAvatarCanvas.getContext("2d");
  ctx.clearRect(0, 0, 48, 48);
  drawHuman(ctx, 24, 34, ap, false, 0, 1.05);
}

function buildSkyrise() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  skyriseEl.innerHTML = "";
  floorSimulations = [];

  const totalFloors = Math.max(1, Math.ceil(agents.length / CUBICLES_PER_FLOOR));

  for (let f = 0; f < totalFloors; f++) {
    const slice = agents.slice(f * CUBICLES_PER_FLOOR, (f + 1) * CUBICLES_PER_FLOOR);

    const card = document.createElement("section");
    card.className = "floor-card";

    const header = document.createElement("div");
    header.className = "floor-header";
    header.innerHTML = `<span>Floor ${f + 1} • Skyscraper Suite</span><span>${slice.length}/${CUBICLES_PER_FLOOR} Occupied</span>`;
    card.appendChild(header);

    const canvas = document.createElement("canvas");
    canvas.className = "floor-canvas";
    canvas.width = FLOOR_W;
    canvas.height = FLOOR_H;
    card.appendChild(canvas);

    const entities = slice.map((agent, idx) => {
      const slot = CUBICLE_SLOTS[idx];
      return {
        agent,
        slot,
        x: slot.seatX,
        y: slot.seatY,
        targetX: slot.seatX,
        targetY: slot.seatY,
        waitTimer: Math.random() * 140 + 40,
        bob: Math.random() * Math.PI * 2,
        walking: false
      };
    });

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const cx = (e.clientX - rect.left) * (FLOOR_W / rect.width);
      const cy = (e.clientY - rect.top) * (FLOOR_H / rect.height);

      for (const ent of entities) {
        if (Math.hypot(cx - ent.x, cy - ent.y) < 30) {
          openDrawer(ent.agent, "computer");
          return;
        }
      }

      for (let i = 0; i < CUBICLE_SLOTS.length; i++) {
        const s = CUBICLE_SLOTS[i];
        if (cx >= s.x && cx <= s.x + s.w && cy >= s.y && cy <= s.y + s.h) {
          if (slice[i]) openDrawer(slice[i], "computer");
          else openDrawer(null, "settings");
          return;
        }
      }
    });

    skyriseEl.appendChild(card);
    floorSimulations.push({ canvas, ctx: canvas.getContext("2d"), entities, floorNum: f + 1 });
  }

  const roof = document.createElement("div");
  roof.className = "roof-banner";
  roof.textContent = "▲ AGENT SKYRISE HQ • PANORAMIC CITY VIEW ▲";
  skyriseEl.appendChild(roof);

  floorCountEl.textContent = totalFloors;
  agentCountEl.textContent = agents.length;

  animate();
}

function drawSkylineWindows(ctx, time, floorNum) {
  // Twilight / Night Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WINDOW_H);
  skyGrad.addColorStop(0, "#0b1026");
  skyGrad.addColorStop(0.6, "#1f1d4a");
  skyGrad.addColorStop(1, "#4c2a6b");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, FLOOR_W, WINDOW_H);

  // Subtle stars
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 53 + floorNum * 19) % FLOOR_W);
    const sy = 6 + ((i * 17) % 24);
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }

  // Distant skyscraper silhouettes & lit windows
  SKYLINE_BUILDERS.forEach((b, idx) => {
    const topY = WINDOW_H - b.h;
    ctx.fillStyle = "#0e152b";
    ctx.fillRect(b.x, topY, b.w, b.h);

    for (let wy = topY + 6; wy < WINDOW_H - 6; wy += 9) {
      for (let wx = b.x + 5; wx < b.x + b.w - 6; wx += 8) {
        const lit = Math.sin(idx * 13 + wx * 3 + wy * 7 + Math.floor(time / 4000)) > 0.15;
        if (lit) {
          ctx.fillStyle = (wx + wy) % 3 === 0 ? "rgba(56, 189, 248, 0.7)" : "rgba(253, 224, 71, 0.65)";
          ctx.fillRect(wx, wy, 4, 4);
        }
      }
    }
  });

  // Floor-to-ceiling window frame mullions
  ctx.strokeStyle = "#33446e";
  ctx.lineWidth = 4;
  for (let x = 0; x <= FLOOR_W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WINDOW_H);
    ctx.stroke();
  }

  // Glass diagonal sheen
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath();
  ctx.moveTo(40, 0); ctx.lineTo(120, 0); ctx.lineTo(60, WINDOW_H); ctx.lineTo(0, WINDOW_H);
  ctx.fill();

  // Window sill divider
  ctx.fillStyle = "#26355a";
  ctx.fillRect(0, WINDOW_H - 4, FLOOR_W, 6);
}

function drawFloor(sim, time) {
  const { ctx, entities, floorNum } = sim;

  // 1. Panoramic Windows View
  drawSkylineWindows(ctx, time, floorNum);

  // 2. Office Floor Base
  ctx.fillStyle = "#161d30";
  ctx.fillRect(0, WINDOW_H, FLOOR_W, FLOOR_H - WINDOW_H);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < FLOOR_W; gx += 30) {
    ctx.beginPath(); ctx.moveTo(gx, WINDOW_H); ctx.lineTo(gx, FLOOR_H); ctx.stroke();
  }
  for (let gy = WINDOW_H; gy < FLOOR_H; gy += 30) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(FLOOR_W, gy); ctx.stroke();
  }

  // Central neon walkway carpet
  ctx.fillStyle = "#1f2942";
  ctx.fillRect(0, WINDOW_H + 116, FLOOR_W, 42);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.strokeRect(0, WINDOW_H + 116, FLOOR_W, 42);

  // Break Lounge
  ctx.fillStyle = "#1c243b";
  ctx.fillRect(452, WINDOW_H + 14, 244, 246);
  ctx.strokeStyle = "#33446e";
  ctx.lineWidth = 2;
  ctx.strokeRect(452, WINDOW_H + 14, 244, 246);

  ctx.fillStyle = "#5c4033";
  ctx.fillRect(620, WINDOW_H + 40, 52, 108);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(634, WINDOW_H + 58, 24, 26);

  ctx.fillStyle = "#ff4fa3";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("BREAK LOUNGE", 550, WINDOW_H + 36);

  ctx.fillStyle = "#3b2f63";
  ctx.fillRect(500, WINDOW_H + 198, 110, 38);
  ctx.fillStyle = "#4f3e82";
  ctx.fillRect(500, WINDOW_H + 224, 110, 14);

  // Cubicles
  CUBICLE_SLOTS.forEach((s, i) => {
    const ent = entities[i];
    ctx.fillStyle = ent ? "#1e2a47" : "rgba(15, 22, 41, 0.65)";
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.strokeStyle = ent ? "#3d5285" : "#2b3859";
    ctx.lineWidth = 3;
    ctx.strokeRect(s.x, s.y, s.w, s.h);

    ctx.fillStyle = "#6e523f";
    ctx.fillRect(s.x + 28, s.deskY, 134, 24);

    const status = ent ? ent.agent.status : "empty";
    let glowColor = "#334155";
    if (status === "working") glowColor = "#22c55e";
    if (status === "calling_tool") glowColor = "#38bdf8";

    ctx.fillStyle = "#070b14";
    ctx.fillRect(s.x + 70, s.deskY + 4, 50, 15);
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x + 70, s.deskY + 4, 50, 15);

    if (status === "working" || status === "calling_tool") {
      ctx.fillStyle = glowColor;
      const barW = 14 + Math.sin(time * 0.008 + i) * 14;
      ctx.fillRect(s.x + 76, s.deskY + 9, barW, 4);
    }

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(s.seatX, s.seatY, 12, 0, Math.PI * 2);
    ctx.fill();

    if (!ent) {
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("+ Empty Cubicle", s.x + s.w / 2, s.y + s.h / 2 + 4);
    }
  });

  // Update & draw walking human agents
  for (const ent of entities) {
    const dx = ent.targetX - ent.x;
    const dy = ent.targetY - ent.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 2) {
      const speed = 1.05;
      ent.x += (dx / dist) * speed;
      ent.y += (dy / dist) * speed;
      ent.walking = true;
      ent.bob += 0.25;
    } else {
      ent.walking = false;
      ent.waitTimer -= 1;
      if (ent.waitTimer <= 0) {
        const goToLounge = ent.agent.status === "idle" ? Math.random() < 0.75 : Math.random() < 0.3;
        if (goToLounge) {
          const p = LOUNGE_POINTS[Math.floor(Math.random() * LOUNGE_POINTS.length)];
          ent.targetX = p.x + (Math.random() * 24 - 12);
          ent.targetY = p.y + (Math.random() * 24 - 12);
        } else {
          ent.targetX = ent.slot.seatX;
          ent.targetY = ent.slot.seatY;
        }
        ent.waitTimer = Math.random() * 220 + 120;
      }
    }

    // Status glow ring under feet
    ctx.strokeStyle =
      ent.agent.status === "working" ? "#22c55e" :
      ent.agent.status === "calling_tool" ? "#38bdf8" : "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ent.x, ent.y + 18, 13, 5, 0, 0, Math.PI * 2);
    ctx.stroke();

    drawHuman(ctx, ent.x, ent.y, ent.agent.appearance, ent.walking, ent.bob, 1);

    // Name tag above head
    ctx.fillStyle = "rgba(7, 10, 19, 0.85)";
    ctx.fillRect(ent.x - 28, ent.y - 44, 56, 14);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ent.agent.name, ent.x, ent.y - 34);
  }
}

function animate(time = 0) {
  for (const sim of floorSimulations) drawFloor(sim, time);
  animFrameId = requestAnimationFrame(animate);
}

function setTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  tabComputer.classList.toggle("hidden", tabName !== "computer");
  agentForm.classList.toggle("hidden", tabName !== "settings");
}

function renderComputerScreen(agent) {
  drawDrawerAvatar(agent.appearance);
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
    drawDrawerAvatar(draftAppearance);
    document.getElementById("drawerTitle").textContent = "Hire New Agent";
    document.getElementById("drawerSub").textContent = "Randomized human avatar ready";
    document.getElementById("agentId").value = "";
    document.getElementById("agentName").value = "";
    document.getElementById("agentRole").value = "";
    document.getElementById("agentStatus").value = "working";
    document.getElementById("agentTask").value = "Setting up new workstation";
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
  drawDrawerAvatar(draftAppearance);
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
      terminal: [
        ...(a.terminal || []).slice(-3),
        `> TASK: ${taskText}`,
        `> [RUNNING] Executing workflow...`
      ]
    };
    renderComputerScreen(updated);
    return updated;
  });

  input.value = "";
  saveAgents();
  buildSkyrise();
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
  buildSkyrise();
  closeDrawer();
});

deleteBtn.addEventListener("click", () => {
  const id = document.getElementById("agentId").value;
  agents = agents.filter((a) => a.id !== id);
  saveAgents();
  buildSkyrise();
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
  buildSkyrise();
});

buildSkyrise();
const STORAGE_KEY = "agent_skyrise_roster_v3";
const CUBICLES_PER_FLOOR = 4;
const FLOOR_W = 720;
const FLOOR_H = 300;

let agents = loadAgents();
let activeAgentId = null;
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

// Cubicle slot coordinates (2 on top row, 2 on bottom row, hallway down middle)
const CUBICLE_SLOTS = [
  { x: 24,  y: 22,  w: 190, h: 104, seatX: 118, seatY: 88,  deskY: 42 },
  { x: 234, y: 22,  w: 190, h: 104, seatX: 328, seatY: 88,  deskY: 42 },
  { x: 24,  y: 174, w: 190, h: 104, seatX: 118, seatY: 204, deskY: 240 },
  { x: 234, y: 174, w: 190, h: 104, seatX: 328, seatY: 204, deskY: 240 }
];

const LOUNGE_POINTS = [
  { x: 520, y: 150 },
  { x: 600, y: 110 },
  { x: 615, y: 205 },
  { x: 470, y: 150 },
  { x: 225, y: 150 }
];

function loadAgents() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(DEFAULT_AGENTS));
}

function saveAgents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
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
    header.innerHTML = `<span>Floor ${f + 1} • Cutaway Office</span><span>${slice.length}/${CUBICLES_PER_FLOOR} Occupied</span>`;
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
      const scaleX = FLOOR_W / rect.width;
      const scaleY = FLOOR_H / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;

      // 1. Check if user tapped a walking agent
      for (const ent of entities) {
        if (Math.hypot(cx - ent.x, cy - ent.y) < 30) {
          openDrawer(ent.agent, "computer");
          return;
        }
      }

      // 2. Check if user tapped a cubicle desk
      for (let i = 0; i < CUBICLE_SLOTS.length; i++) {
        const s = CUBICLE_SLOTS[i];
        if (cx >= s.x && cx <= s.x + s.w && cy >= s.y && cy <= s.y + s.h) {
          if (slice[i]) {
            openDrawer(slice[i], "computer");
          } else {
            openDrawer(null, "settings");
          }
          return;
        }
      }
    });

    skyriseEl.appendChild(card);
    floorSimulations.push({ canvas, ctx: canvas.getContext("2d"), entities, floorAgents: slice });
  }

  const roof = document.createElement("div");
  roof.className = "roof-banner";
  roof.textContent = "▲ AGENT SKYRISE HQ • LIVE CITY SIM ▲";
  skyriseEl.appendChild(roof);

  floorCountEl.textContent = totalFloors;
  agentCountEl.textContent = agents.length;

  animate();
}

function drawFloor(sim, time) {
  const { ctx, entities } = sim;

  // Floor base & architectural grid
  ctx.fillStyle = "#161d30";
  ctx.fillRect(0, 0, FLOOR_W, FLOOR_H);

  // Subtle tile grid (Sims cutaway floor)
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx < FLOOR_W; gx += 30) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, FLOOR_H); ctx.stroke();
  }
  for (let gy = 0; gy < FLOOR_H; gy += 30) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(FLOOR_W, gy); ctx.stroke();
  }

  // Central neon walkway carpet
  ctx.fillStyle = "#1f2942";
  ctx.fillRect(0, 128, FLOOR_W, 44);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.strokeRect(0, 128, FLOOR_W, 44);

  // Right-side Lounge / Coffee Bar area
  ctx.fillStyle = "#1c243b";
  ctx.fillRect(452, 22, 244, 256);
  ctx.strokeStyle = "#33446e";
  ctx.lineWidth = 2;
  ctx.strokeRect(452, 22, 244, 256);

  // Coffee counter
  ctx.fillStyle = "#5c4033";
  ctx.fillRect(620, 48, 52, 110);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(634, 66, 24, 28); // espresso machine
  ctx.fillStyle = "#ff4fa3";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("BREAK LOUNGE", 550, 44);

  // Lounge Sofa
  ctx.fillStyle = "#3b2f63";
  ctx.fillRect(500, 210, 110, 40);
  ctx.fillStyle = "#4f3e82";
  ctx.fillRect(500, 238, 110, 14);

  // Draw 4 Cubicles
  CUBICLE_SLOTS.forEach((s, i) => {
    const ent = entities[i];

    // Cubicle carpet
    ctx.fillStyle = ent ? "#1e2a47" : "rgba(15, 22, 41, 0.65)";
    ctx.fillRect(s.x, s.y, s.w, s.h);

    // Partition walls
    ctx.strokeStyle = ent ? "#3d5285" : "#2b3859";
    ctx.lineWidth = 3;
    ctx.strokeRect(s.x, s.y, s.w, s.h);

    // Desk
    ctx.fillStyle = "#6e523f";
    ctx.fillRect(s.x + 28, s.deskY, 134, 26);

    // Glowing Computer Monitor on Desk
    const status = ent ? ent.agent.status : "empty";
    let glowColor = "#334155";
    if (status === "working") glowColor = "#22c55e";
    if (status === "calling_tool") glowColor = "#38bdf8";

    ctx.fillStyle = "#070b14";
    ctx.fillRect(s.x + 70, s.deskY + 4, 50, 16);
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x + 70, s.deskY + 4, 50, 16);

    // Animated screen pulse
    if (status === "working" || status === "calling_tool") {
      ctx.fillStyle = glowColor;
      const barW = 14 + Math.sin(time * 0.008 + i) * 14;
      ctx.fillRect(s.x + 76, s.deskY + 10, barW, 4);
    }

    // Office chair
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(s.seatX, s.seatY, 13, 0, Math.PI * 2);
    ctx.fill();

    if (!ent) {
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("+ Empty Cubicle", s.x + s.w / 2, s.y + s.h / 2 + 4);
    }
  });

  // Update & draw walking agents
  for (const ent of entities) {
    const dx = ent.targetX - ent.x;
    const dy = ent.targetY - ent.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 2) {
      const speed = 1.1;
      ent.x += (dx / dist) * speed;
      ent.y += (dy / dist) * speed;
      ent.walking = true;
      ent.bob += 0.25;
    } else {
      ent.walking = false;
      ent.waitTimer -= 1;
      if (ent.waitTimer <= 0) {
        // Decide whether to go back to desk or wander the floor/lounge
        const goToLounge = ent.agent.status === "idle" ? Math.random() < 0.75 : Math.random() < 0.3;
        if (goToLounge) {
          const p = LOUNGE_POINTS[Math.floor(Math.random() * LOUNGE_POINTS.length)];
          ent.targetX = p.x + (Math.random() * 26 - 13);
          ent.targetY = p.y + (Math.random() * 26 - 13);
        } else {
          ent.targetX = ent.slot.seatX;
          ent.targetY = ent.slot.seatY;
        }
        ent.waitTimer = Math.random() * 220 + 120;
      }
    }

    const bobY = ent.walking ? Math.sin(ent.bob) * 2.5 : 0;

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(ent.x, ent.y + 16, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Status ring around agent (Sims plumbob-style highlight)
    ctx.strokeStyle =
      ent.agent.status === "working" ? "#22c55e" :
      ent.agent.status === "calling_tool" ? "#38bdf8" : "#94a3b8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ent.x, ent.y + bobY, 17, 0, Math.PI * 2);
    ctx.stroke();

    // Agent avatar circle
    ctx.fillStyle = "#16213d";
    ctx.beginPath();
    ctx.arc(ent.x, ent.y + bobY, 15, 0, Math.PI * 2);
    ctx.fill();

    // Emoji character
    ctx.font = "19px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ent.agent.emoji, ent.x, ent.y + bobY + 1);

    // Floating Name Tag
    ctx.fillStyle = "rgba(7, 10, 19, 0.85)";
    ctx.fillRect(ent.x - 28, ent.y + bobY - 34, 56, 15);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText(ent.agent.name, ent.x, ent.y + bobY - 26);
  }
}

function animate(time = 0) {
  for (const sim of floorSimulations) {
    drawFloor(sim, time);
  }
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
  document.getElementById("drawerEmoji").textContent = agent.emoji;
  document.getElementById("drawerTitle").textContent = `${agent.name}'s Computer`;
  document.getElementById("drawerSub").textContent = agent.role;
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

  tabBar.classList.toggle("hidden", isNew);

  if (isNew) {
    document.getElementById("drawerEmoji").textContent = "🧠";
    document.getElementById("drawerTitle").textContent = "Hire New Agent";
    document.getElementById("drawerSub").textContent = "Spawns a new agent & cubicle";
    document.getElementById("agentId").value = "";
    document.getElementById("agentEmoji").value = "🧠";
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
    document.getElementById("agentEmoji").value = agent.emoji;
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
    emoji: document.getElementById("agentEmoji").value.trim() || "🤖",
    name: document.getElementById("agentName").value.trim(),
    role: document.getElementById("agentRole").value.trim(),
    status: document.getElementById("agentStatus").value,
    currentTask: document.getElementById("agentTask").value.trim() || "Standby",
    prompt: document.getElementById("agentPrompt").value.trim()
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
  agents = JSON.parse(JSON.stringify(DEFAULT_AGENTS));
  buildSkyrise();
});

buildSkyrise();
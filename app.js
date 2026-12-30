const STORAGE_KEY = "agent_skyrise_roster_v2";
const CUBICLES_PER_FLOOR = 4;

let agents = loadAgents();
let activeAgentId = null;

const skyriseEl = document.getElementById("skyrise");
const floorCountEl = document.getElementById("floorCount");
const agentCountEl = document.getElementById("agentCount");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const tabBar = document.getElementById("tabBar");
const tabComputer = document.getElementById("tabComputer");
const agentForm = document.getElementById("agentForm");
const taskForm = document.getElementById("taskForm");
const deleteBtn = document.getElementById("deleteBtn");

function loadAgents() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(DEFAULT_AGENTS));
}

function saveAgents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
}

function renderSkyrise() {
  skyriseEl.innerHTML = "";
  const totalFloors = Math.max(1, Math.ceil(agents.length / CUBICLES_PER_FLOOR));

  for (let f = 0; f < totalFloors; f++) {
    const floorEl = document.createElement("section");
    floorEl.className = "floor";

    const slice = agents.slice(f * CUBICLES_PER_FLOOR, (f + 1) * CUBICLES_PER_FLOOR);

    const label = document.createElement("div");
    label.className = "floor-label";
    label.innerHTML = `<span>Floor ${f + 1}</span><span>${slice.length}/${CUBICLES_PER_FLOOR} Cubicles</span>`;
    floorEl.appendChild(label);

    const grid = document.createElement("div");
    grid.className = "cubicle-grid";

    for (let c = 0; c < CUBICLES_PER_FLOOR; c++) {
      const agent = slice[c];
      if (agent) {
        const card = document.createElement("button");
        card.className = "cubicle";
        card.type = "button";
        card.innerHTML = `
          <div class="office-scene">
            <div class="scene-top">
              <span class="mini-agent">${agent.emoji}</span>
              <div class="mini-monitor ${agent.status}">
                <div class="code-line"></div>
                <div class="code-line mid"></div>
                <div class="code-line short"></div>
              </div>
            </div>
            <div class="desk"></div>
          </div>
          <div class="cubicle-meta">
            <span class="agent-name">${agent.name}</span>
            <span class="status-dot ${agent.status}"></span>
          </div>
          <div class="agent-role">${agent.role}</div>
          <div class="mini-task">${agent.currentTask || "Standby"}</div>
        `;
        card.addEventListener("click", () => openDrawer(agent, "computer"));
        grid.appendChild(card);
      } else {
        const empty = document.createElement("button");
        empty.className = "cubicle empty";
        empty.type = "button";
        empty.textContent = "+ Assign Cubicle";
        empty.addEventListener("click", () => openDrawer(null, "settings"));
        grid.appendChild(empty);
      }
    }

    floorEl.appendChild(grid);
    skyriseEl.appendChild(floorEl);
  }

  const roof = document.createElement("div");
  roof.className = "roof";
  roof.innerHTML = `<div class="spire"></div><div class="roof-cap">▲ Agent Skyrise HQ ▲</div>`;
  skyriseEl.appendChild(roof);

  floorCountEl.textContent = totalFloors;
  agentCountEl.textContent = agents.length;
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
  document.getElementById("drawerTitle").textContent = `${agent.name}'s Cubicle`;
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
    document.getElementById("drawerSub").textContent = "Adds a new cubicle to the skyrise";
    document.getElementById("agentId").value = "";
    document.getElementById("agentEmoji").value = "🧠";
    document.getElementById("agentName").value = "";
    document.getElementById("agentRole").value = "";
    document.getElementById("agentStatus").value = "idle";
    document.getElementById("agentTask").value = "Onboarding in new cubicle";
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
  renderSkyrise();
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
  renderSkyrise();
  closeDrawer();
});

deleteBtn.addEventListener("click", () => {
  const id = document.getElementById("agentId").value;
  agents = agents.filter((a) => a.id !== id);
  saveAgents();
  renderSkyrise();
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
  renderSkyrise();
});

renderSkyrise();
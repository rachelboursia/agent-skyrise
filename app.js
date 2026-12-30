const STORAGE_KEY = "agent_skyrise_roster_v1";
const CUBICLES_PER_FLOOR = 4;

let agents = loadAgents();

const skyriseEl = document.getElementById("skyrise");
const floorCountEl = document.getElementById("floorCount");
const agentCountEl = document.getElementById("agentCount");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const agentForm = document.getElementById("agentForm");
const deleteBtn = document.getElementById("deleteBtn");

function loadAgents() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : [...DEFAULT_AGENTS];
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
          <div class="cubicle-top">
            <span class="avatar">${agent.emoji}</span>
            <span class="status-dot ${agent.status}" title="${agent.status}"></span>
          </div>
          <div class="agent-name">${agent.name}</div>
          <div class="agent-role">${agent.role}</div>
        `;
        card.addEventListener("click", () => openDrawer(agent));
        grid.appendChild(card);
      } else {
        const empty = document.createElement("button");
        empty.className = "cubicle empty";
        empty.type = "button";
        empty.textContent = "+ Empty";
        empty.addEventListener("click", () => openDrawer(null));
        grid.appendChild(empty);
      }
    }

    floorEl.appendChild(grid);
    skyriseEl.appendChild(floorEl);
  }

  const roof = document.createElement("div");
  roof.className = "roof";
  roof.textContent = "▲ Agent Skyrise HQ ▲";
  skyriseEl.appendChild(roof);

  floorCountEl.textContent = totalFloors;
  agentCountEl.textContent = agents.length;
}

function openDrawer(agent) {
  const isNew = !agent;
  document.getElementById("drawerTitle").textContent = isNew ? "Hire New Agent" : "Agent Cubicle";
  document.getElementById("agentId").value = isNew ? "" : agent.id;
  document.getElementById("agentEmoji").value = isNew ? "🧠" : agent.emoji;
  document.getElementById("agentName").value = isNew ? "" : agent.name;
  document.getElementById("agentRole").value = isNew ? "" : agent.role;
  document.getElementById("agentStatus").value = isNew ? "idle" : agent.status;
  document.getElementById("agentPrompt").value = isNew ? "" : agent.prompt;

  const logsEl = document.getElementById("agentLogs");
  const logs = isNew ? ["New cubicle ready for assignment."] : agent.logs || [];
  logsEl.innerHTML = logs.map((line) => `<div>• ${line}</div>`).join("");

  deleteBtn.style.display = isNew ? "none" : "inline-block";
  drawerBackdrop.classList.remove("hidden");
}

function closeDrawer() {
  drawerBackdrop.classList.add("hidden");
}

agentForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("agentId").value;
  const payload = {
    id: id || "agent_" + Date.now(),
    emoji: document.getElementById("agentEmoji").value.trim() || "🤖",
    name: document.getElementById("agentName").value.trim(),
    role: document.getElementById("agentRole").value.trim(),
    status: document.getElementById("agentStatus").value,
    prompt: document.getElementById("agentPrompt").value.trim(),
    logs: [`Updated status to "${document.getElementById("agentStatus").value}"`]
  };

  if (id) {
    agents = agents.map((a) => (a.id === id ? { ...a, ...payload, logs: [...payload.logs, ...(a.logs || [])].slice(0, 4) } : a));
  } else {
    agents.push(payload);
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

document.getElementById("hireBtn").addEventListener("click", () => openDrawer(null));
document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", (e) => {
  if (e.target === drawerBackdrop) closeDrawer();
});

document.getElementById("resetBtn").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  agents = [...DEFAULT_AGENTS];
  renderSkyrise();
});

renderSkyrise();
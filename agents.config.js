const DEFAULT_AGENTS = [
  {
    id: "agent_1",
    name: "Nova",
    role: "Lobby Receptionist",
    department: "Lobby & Routing",
    emoji: "🤖",
    status: "working",
    prompt: "You greet users, clarify their goals, and route tasks to the right floor.",
    logs: ["Booted up and ready at the front desk."]
  },
  {
    id: "agent_2",
    name: "Scout",
    role: "Research Analyst",
    department: "Research & Data",
    emoji: "🕵️",
    status: "calling_tool",
    prompt: "You gather facts, verify stats, and summarize findings concisely.",
    logs: ["Scanning APIs for latest updates..."]
  },
  {
    id: "agent_3",
    name: "Pixel",
    role: "UI Designer",
    department: "Creative Lab",
    emoji: "🎨",
    status: "idle",
    prompt: "You design clean, mobile-first layouts and suggest color palettes.",
    logs: ["Waiting for next design brief."]
  }
];
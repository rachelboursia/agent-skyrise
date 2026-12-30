const DEFAULT_AGENTS = [
  {
    id: "agent_1",
    name: "Nova",
    role: "Lobby Receptionist",
    emoji: "🤖",
    status: "working",
    currentTask: "Routing incoming user requests to Floor 2",
    progress: 68,
    prompt: "You greet users, clarify their goals, and route tasks to the right floor.",
    terminal: [
      "> Booting reception router...",
      "> Connected to Skyrise Hub v1.2",
      "> [OK] Assigned research brief to Scout",
      "> Waiting for next visitor prompt..."
    ]
  },
  {
    id: "agent_2",
    name: "Scout",
    role: "Research Analyst",
    emoji: "🕵️",
    status: "calling_tool",
    currentTask: "Querying live APIs & verifying stats",
    progress: 42,
    prompt: "You gather facts, verify stats, and summarize findings concisely.",
    terminal: [
      "> Initializing search tool...",
      "> GET /api/v3/stats?live=true",
      "> [200 OK] Parsing JSON payload (14 records)",
      "> Cross-checking numbers..."
    ]
  },
  {
    id: "agent_3",
    name: "Pixel",
    role: "UI Designer",
    emoji: "🎨",
    status: "idle",
    currentTask: "Standby — awaiting next design brief",
    progress: 100,
    prompt: "You design clean, mobile-first layouts and suggest color palettes.",
    terminal: [
      "> Saved palette: obsidian + neon pink",
      "> Exported mobile grid tokens",
      "> [IDLE] Screensaver active."
    ]
  }
];
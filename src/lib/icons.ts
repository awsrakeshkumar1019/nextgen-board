export interface BoardIconDef {
  name: string;
  label: string;
  category: "Cloud" | "Data" | "AI & Web3" | "AI & Agents" | "DevOps" | "Security" | "UI & Flow";
  color: string;
  /** SVG inner markup using viewBox="0 0 24 24", stroke="currentColor" */
  svg: string;
}

export const BOARD_ICONS: BoardIconDef[] = [
  // Cloud
  {
    name: "server",
    label: "Server",
    category: "Cloud",
    color: "#38bdf8",
    svg: `<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/>`,
  },
  {
    name: "cloud",
    label: "Cloud",
    category: "Cloud",
    color: "#38bdf8",
    svg: `<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>`,
  },
  {
    name: "globe",
    label: "CDN / Globe",
    category: "Cloud",
    color: "#22d3ee",
    svg: `<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>`,
  },
  {
    name: "gateway",
    label: "API Gateway",
    category: "Cloud",
    color: "#818cf8",
    svg: `<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="9" y="15" width="6" height="6" rx="1"/><path d="M6 9v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9"/><path d="M12 12v3"/>`,
  },
  {
    name: "loadbalancer",
    label: "Load Balancer",
    category: "Cloud",
    color: "#60a5fa",
    svg: `<circle cx="5" cy="12" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 12h10"/><path d="M7 11l10-4"/><path d="M7 13l10 4"/>`,
  },
  {
    name: "container",
    label: "Container",
    category: "Cloud",
    color: "#0ea5e9",
    svg: `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>`,
  },
  {
    name: "lambda",
    label: "Function",
    category: "Cloud",
    color: "#f59e0b",
    svg: `<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>`,
  },
  {
    name: "queue",
    label: "Msg Queue",
    category: "Cloud",
    color: "#f97316",
    svg: `<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M7 7v10"/><path d="M12 7v10"/><path d="M17 7v10"/>`,
  },
  {
    name: "router",
    label: "Network",
    category: "Cloud",
    color: "#38bdf8",
    svg: `<rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6.01 18H6"/><path d="M10.01 18H10"/><path d="M15 10v4"/><path d="M17.84 7.17a4 4 0 0 0-5.66 0"/><path d="M20.66 4.34a8 8 0 0 0-11.31 0"/>`,
  },
  {
    name: "laptop",
    label: "Client Web",
    category: "Cloud",
    color: "#94a3b8",
    svg: `<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>`,
  },
  {
    name: "mobile",
    label: "Mobile App",
    category: "Cloud",
    color: "#a78bfa",
    svg: `<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>`,
  },

  // Data
  {
    name: "database",
    label: "Database",
    category: "Data",
    color: "#10b981",
    svg: `<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>`,
  },
  {
    name: "cache",
    label: "Redis Cache",
    category: "Data",
    color: "#ef4444",
    svg: `<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>`,
  },
  {
    name: "storage",
    label: "S3 Bucket",
    category: "Data",
    color: "#f59e0b",
    svg: `<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>`,
  },
  {
    name: "stream",
    label: "Kafka Stream",
    category: "Data",
    color: "#14b8a6",
    svg: `<path d="M2 12h4l3-9 4 18 3-9h6"/>`,
  },
  {
    name: "analytics",
    label: "Analytics",
    category: "Data",
    color: "#34d399",
    svg: `<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>`,
  },
  {
    name: "pie",
    label: "Metrics",
    category: "Data",
    color: "#2dd4bf",
    svg: `<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>`,
  },
  {
    name: "table",
    label: "Schema",
    category: "Data",
    color: "#4ade80",
    svg: `<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="9" x2="9" y2="21"/>`,
  },
  {
    name: "search",
    label: "Vector Search",
    category: "Data",
    color: "#38bdf8",
    svg: `<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>`,
  },
  {
    name: "warehouse",
    label: "Warehouse",
    category: "Data",
    color: "#10b981",
    svg: `<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/>`,
  },
  {
    name: "vector-database",
    label: "Vector Database",
    category: "Data",
    color: "#2dd4bf",
    svg: `<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/><circle cx="8" cy="8" r=".7"/><circle cx="13" cy="6" r=".7"/><circle cx="17" cy="9" r=".7"/>`,
  },

  // AI & Web3
  {
    name: "sparkles",
    label: "AI / LLM",
    category: "AI & Web3",
    color: "#a855f7",
    svg: `<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>`,
  },
  {
    name: "brain",
    label: "Neural Net",
    category: "AI & Web3",
    color: "#c084fc",
    svg: `<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M12 5v13"/>`,
  },
  {
    name: "bot",
    label: "AI Agent",
    category: "AI & Web3",
    color: "#8b5cf6",
    svg: `<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="16" x2="8" y2="16"/><line x1="16" y1="16" x2="16" y2="16"/>`,
  },
  {
    name: "cpu",
    label: "GPU / Compute",
    category: "AI & Web3",
    color: "#6366f1",
    svg: `<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>`,
  },
  {
    name: "atom",
    label: "Quantum",
    category: "AI & Web3",
    color: "#38bdf8",
    svg: `<circle cx="12" cy="12" r="1.5"/><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"/><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"/>`,
  },
  {
    name: "orbit",
    label: "Blackhole / Orbit",
    category: "AI & Web3",
    color: "#e879f9",
    svg: `<circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M10.4 21.9a10 10 0 0 0 9.941-15.416"/><path d="M13.5 2.1a10 10 0 0 0-9.841 15.416"/>`,
  },
  {
    name: "blocks",
    label: "Blockchain",
    category: "AI & Web3",
    color: "#f59e0b",
    svg: `<rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h7v7h-7z"/><path d="M3 3h7v7H3z"/>`,
  },
  {
    name: "contract",
    label: "Smart Contract",
    category: "AI & Web3",
    color: "#22d3ee",
    svg: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m10 13-2 2 2 2"/><path d="m14 17 2-2-2-2"/>`,
  },
  {
    name: "wallet",
    label: "Wallet",
    category: "AI & Web3",
    color: "#34d399",
    svg: `<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>`,
  },
  {
    name: "coins",
    label: "Token",
    category: "AI & Web3",
    color: "#eab308",
    svg: `<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/>`,
  },

  // AI & Agents
  {
    name: "langchain",
    label: "LangChain",
    category: "AI & Agents",
    color: "#22c55e",
    svg: `<path d="M8.5 8.5 6 6a4 4 0 0 0-5.7 5.7l4 4a4 4 0 0 0 5.7 0l2-2"/><path d="m15.5 15.5 2.5 2.5a4 4 0 0 0 5.7-5.7l-4-4a4 4 0 0 0-5.7 0l-2 2"/><path d="m9 15 6-6"/>`,
  },
  {
    name: "langgraph",
    label: "LangGraph",
    category: "AI & Agents",
    color: "#14b8a6",
    svg: `<circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="12" cy="10" r="2"/><path d="M6.5 6.5 10.5 9"/><path d="m13.5 9 4-2.5"/><path d="m12 12 0 5"/>`,
  },
  {
    name: "agentic-ai",
    label: "Agentic AI",
    category: "AI & Agents",
    color: "#8b5cf6",
    svg: `<rect x="5" y="7" width="14" height="12" rx="3"/><path d="M12 3v4"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M9 16h6"/><path d="M3 12a9 9 0 0 1 2-5"/><path d="m3 7 2 .3L5.5 5"/><path d="M21 12a9 9 0 0 1-2 5"/><path d="m21 17-2-.3-.5 2.3"/>`,
  },
  {
    name: "rag",
    label: "RAG Pipeline",
    category: "AI & Agents",
    color: "#38bdf8",
    svg: `<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5"/><path d="M8 12h7M8 16h4"/><path d="M2 10v10"/><path d="m0 18 2 2 2-2"/>`,
  },
  {
    name: "ai-tools",
    label: "AI Tools",
    category: "AI & Agents",
    color: "#f59e0b",
    svg: `<path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L2 19l3 3 6.3-6.3a5 5 0 0 0 6.4-6.4L14 13l-3-3z"/><circle cx="19" cy="5" r="2"/>`,
  },

  // DevOps
  {
    name: "git",
    label: "Git Branch",
    category: "DevOps",
    color: "#f97316",
    svg: `<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>`,
  },
  {
    name: "terminal",
    label: "CLI / Shell",
    category: "DevOps",
    color: "#94a3b8",
    svg: `<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>`,
  },
  {
    name: "code",
    label: "Code Service",
    category: "DevOps",
    color: "#818cf8",
    svg: `<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>`,
  },
  {
    name: "code-file",
    label: "Code File",
    category: "DevOps",
    color: "#818cf8",
    svg: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m10 13-2 2 2 2"/><path d="m14 17 2-2-2-2"/>`,
  },
  {
    name: "pipeline",
    label: "Pipeline",
    category: "DevOps",
    color: "#22c55e",
    svg: `<rect x="2" y="4" width="5" height="5" rx="1"/><rect x="17" y="15" width="5" height="5" rx="1"/><circle cx="12" cy="12" r="2.5"/><path d="M7 6.5h2a3 3 0 0 1 3 3V9.5"/><path d="M14.5 12h1.5a3 3 0 0 1 3 3"/>`,
  },
  {
    name: "workflow",
    label: "CI / CD",
    category: "DevOps",
    color: "#22c55e",
    svg: `<rect x="3" y="3" width="8" height="8" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect x="13" y="13" width="8" height="8" rx="2"/>`,
  },
  {
    name: "gauge",
    label: "Monitor",
    category: "DevOps",
    color: "#10b981",
    svg: `<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>`,
  },
  {
    name: "bug",
    label: "Bug / Alert",
    category: "DevOps",
    color: "#ef4444",
    svg: `<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/>`,
  },
  {
    name: "rocket",
    label: "Deploy",
    category: "DevOps",
    color: "#f43f5e",
    svg: `<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>`,
  },
  {
    name: "settings",
    label: "Config",
    category: "DevOps",
    color: "#94a3b8",
    svg: `<circle cx="12" cy="12" r="3"/><path d="M12 1v6m0 6v6M4.22 4.22l4.24 4.24m7.08 7.08 4.24 4.24M1 12h6m6 0h6M4.22 19.78l4.24-4.24m7.08-7.08 4.24-4.24"/>`,
  },

  // Security
  {
    name: "shield",
    label: "Firewall / WAF",
    category: "Security",
    color: "#10b981",
    svg: `<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>`,
  },
  {
    name: "lock",
    label: "Auth / OAuth",
    category: "Security",
    color: "#f59e0b",
    svg: `<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`,
  },
  {
    name: "key",
    label: "API Key / KMS",
    category: "Security",
    color: "#eab308",
    svg: `<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>`,
  },
  {
    name: "fingerprint",
    label: "Biometrics",
    category: "Security",
    color: "#ec4899",
    svg: `<path d="M2 12C2 6.5 6.5 2 12 2a10 10 0 0 1 8 4"/><path d="M5 19.5C5.5 18 6 15 6 12c0-.7.12-1.37.34-2"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/>`,
  },
  {
    name: "eye",
    label: "Audit / Logs",
    category: "Security",
    color: "#38bdf8",
    svg: `<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>`,
  },
  {
    name: "alert",
    label: "Warning",
    category: "Security",
    color: "#ef4444",
    svg: `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>`,
  },

  // UI & Flow
  {
    name: "user",
    label: "User",
    category: "UI & Flow",
    color: "#38bdf8",
    svg: `<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>`,
  },
  {
    name: "users",
    label: "Team",
    category: "UI & Flow",
    color: "#818cf8",
    svg: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>`,
  },
  {
    name: "mail",
    label: "Email",
    category: "UI & Flow",
    color: "#f472b6",
    svg: `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>`,
  },
  {
    name: "bell",
    label: "Notification",
    category: "UI & Flow",
    color: "#facc15",
    svg: `<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>`,
  },
  {
    name: "check",
    label: "Success",
    category: "UI & Flow",
    color: "#22c55e",
    svg: `<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>`,
  },
  {
    name: "clock",
    label: "Scheduler",
    category: "UI & Flow",
    color: "#fb923c",
    svg: `<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>`,
  },
  {
    name: "file",
    label: "Document",
    category: "UI & Flow",
    color: "#94a3b8",
    svg: `<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/>`,
  },
  {
    name: "files",
    label: "Files",
    category: "UI & Flow",
    color: "#60a5fa",
    svg: `<path d="M8 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9"/><path d="M13 7h5l4 4v9a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><path d="M18 7v4h4"/>`,
  },
  {
    name: "documents",
    label: "Documents",
    category: "UI & Flow",
    color: "#94a3b8",
    svg: `<path d="M6 3h9l5 5v13H6z"/><path d="M15 3v5h5"/><path d="M9 13h8M9 17h8"/>`,
  },
  {
    name: "website",
    label: "Website",
    category: "UI & Flow",
    color: "#38bdf8",
    svg: `<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M2 8h20"/><circle cx="5.5" cy="5.5" r=".5"/><circle cx="8.5" cy="5.5" r=".5"/><path d="m8 14 2 2 5-5"/>`,
  },
  {
    name: "message",
    label: "Chat / Webhook",
    category: "UI & Flow",
    color: "#a78bfa",
    svg: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`,
  },
  {
    name: "target",
    label: "Goal / KPI",
    category: "UI & Flow",
    color: "#f43f5e",
    svg: `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>`,
  },
  {
    name: "star",
    label: "Highlight",
    category: "UI & Flow",
    color: "#facc15",
    svg: `<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>`,
  },
  {
    name: "creditcard",
    label: "Payments",
    category: "UI & Flow",
    color: "#34d399",
    svg: `<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>`,
  },
  {
    name: "flame",
    label: "Hot Path",
    category: "UI & Flow",
    color: "#f97316",
    svg: `<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>`,
  },
];

export const ICON_CATEGORIES = [
  "All",
  "Cloud",
  "Data",
  "AI & Web3",
  "AI & Agents",
  "DevOps",
  "Security",
  "UI & Flow",
] as const;

export function getBoardIcon(name?: string): BoardIconDef | undefined {
  return BOARD_ICONS.find((i) => i.name === name);
}

export function iconToSvgDataUrl(icon: BoardIconDef, color?: string): string {
  const stroke = color || icon.color;
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon.svg}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
}

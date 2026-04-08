export const DD_API_KEY = process.env.DD_API_KEY ?? ""
export const DD_APP_KEY = process.env.DD_APP_KEY ?? ""
export const DD_BASE_URL = process.env.DD_BASE_URL ?? "https://api.datadoghq.com"

export type ParsedLog = {
  timestamp: string
  userId: string
  url: string
  method: string
}

export const TIME_RANGES = [
  { label: "1 min", value: "1m", ms: 60 * 1000 },
  { label: "5 min", value: "5m", ms: 5 * 60 * 1000 },
  { label: "15 min", value: "15m", ms: 15 * 60 * 1000 },
  { label: "1 hour", value: "1h", ms: 60 * 60 * 1000 },
  { label: "6 hours", value: "6h", ms: 6 * 60 * 60 * 1000 },
  { label: "1 day", value: "1d", ms: 24 * 60 * 60 * 1000 },
  { label: "3 days", value: "3d", ms: 3 * 24 * 60 * 60 * 1000 },
  { label: "7 days", value: "7d", ms: 7 * 24 * 60 * 60 * 1000 },
  { label: "15 days", value: "15d", ms: 15 * 24 * 60 * 60 * 1000 },
  { label: "1 month", value: "1mo", ms: 30 * 24 * 60 * 60 * 1000 },
] as const

export const GRANULARITIES = [
  { label: "1 sec", value: "1s", ms: 1000 },
  { label: "5 sec", value: "5s", ms: 5 * 1000 },
  { label: "30 sec", value: "30s", ms: 30 * 1000 },
  { label: "1 min", value: "1m", ms: 60 * 1000 },
  { label: "5 min", value: "5m", ms: 5 * 60 * 1000 },
  { label: "30 min", value: "30m", ms: 30 * 60 * 1000 },
  { label: "1 hour", value: "1h", ms: 60 * 60 * 1000 },
  { label: "1 day", value: "1d", ms: 24 * 60 * 60 * 1000 },
] as const

export const SERVICES = [
  { label: "aistudio", value: "aistudio" },
  { label: "aistudio-worker", value: "aistudio-worker" },
] as const

export const ENVIRONMENTS = [
  { label: "dev1", value: "dev1" },
  { label: "dev2", value: "dev2" },
  { label: "staging", value: "staging" },
  { label: "production", value: "production" },
  { label: "All Prod", value: "(usprod OR usdr OR euprod OR sgprod)" },
  { label: "US Prod", value: "usprod" },
  { label: "US DR", value: "usdr" },
  { label: "EU Prod", value: "euprod" },
  { label: "SG Prod", value: "sgprod" },
] as const

export const REDIS_ENDPOINTS: Record<string, string[]> = {
  "Editor Lock": [
    "/api/resources/editor-lock/:resourceType/:id",
    "/api/resources/editor-lock/:resourceType/:id/acquire",
    "/api/resources/editor-lock/:resourceType/:id/heartbeat",
    "/api/resources/editor-lock/:resourceType/:id/release",
    "/api/resources/editor-lock/release-all",
  ],
  "Editor Lock Guard": [
    "/api/resources/task-flow/:id",
    "/api/resources/task-flow/performAction/:id",
    "/api/resources/task-flow/restore/:id",
    "/api/resources/action/:id",
    "/api/resources/action/:id/performAction",
    "/api/resources/action/:id/restore",
    "/api/resources/knowledge-tools/:id",
    "/api/resources/knowledge-tools/:id/performAction",
    "/api/resources/knowledge-tools/:id/restore",
  ],
  "Redis Cache": ["/api/resources/redis-cache"],
  "Variant Concurrency": [
    "/api/resources/intents/redis/variant/:id",
    "/api/resources/intents/redis/delete/variant/:id",
  ],
  "Auth & Session": ["/api/auth/logout", "/api/auth/refreshToken"],
  "Analytics / Wishperer": [
    "/api/charts/wishperer/query",
    "/api/charts/wishperer/clear-context",
    "/api/charts/widgetQuery",
  ],
  "Conversation Viewer": ["/api/conversation-viewer/getConversationSummary"],
}

export const ALL_REDIS_ENDPOINT_PATTERNS = Object.values(REDIS_ENDPOINTS).flat()

export type TimeRangeValue = (typeof TIME_RANGES)[number]["value"]
export type GranularityValue = (typeof GRANULARITIES)[number]["value"]

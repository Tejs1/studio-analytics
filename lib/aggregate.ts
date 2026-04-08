import { format } from "date-fns"
import type { GranularityValue, ParsedLog } from "./datadog"
import { GRANULARITIES } from "./datadog"

export function tooltipTimeFormat(timeRangeMs: number): string {
  if (timeRangeMs >= 24 * 60 * 60 * 1000) return "MMM d, yyyy HH:mm:ss"
  return "HH:mm:ss"
}

const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

export function normalizeEndpoint(url: string): string {
  // Strip query params
  const path = url.split("?")[0]
  // Replace UUIDs with :id
  return path.replace(UUID_RE, ":id")
}

export function extractEndpoints(logs: ParsedLog[]): string[] {
  const set = new Set<string>()
  for (const log of logs) {
    set.add(normalizeEndpoint(log.url))
  }
  return Array.from(set).sort()
}

function getGranularityMs(granularity: GranularityValue): number {
  return GRANULARITIES.find((g) => g.value === granularity)!.ms
}

function bucketKey(timestamp: string, granularityMs: number): number {
  const ts = new Date(timestamp).getTime()
  return Math.floor(ts / granularityMs) * granularityMs
}

export type BucketData = {
  time: number
  label: string
  uniqueUsers: number
  requestCount: number
}

export function bucketLogs(
  logs: ParsedLog[],
  granularity: GranularityValue
): BucketData[] {
  const ms = getGranularityMs(granularity)
  const buckets = new Map<number, Set<string>>()
  const counts = new Map<number, number>()

  for (const log of logs) {
    const key = bucketKey(log.timestamp, ms)
    if (!buckets.has(key)) {
      buckets.set(key, new Set())
      counts.set(key, 0)
    }
    if (log.userId) buckets.get(key)!.add(log.userId)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  const formatStr =
    ms >= 24 * 60 * 60 * 1000
      ? "MMM d"
      : ms >= 60 * 60 * 1000
        ? "MMM d HH:mm"
        : ms >= 60 * 1000
          ? "HH:mm"
          : "HH:mm:ss"

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a - b)
    .map(([time, users]) => ({
      time,
      label: format(new Date(time), formatStr),
      uniqueUsers: users.size,
      requestCount: counts.get(time) ?? 0,
    }))
}

export type UserBucketData = {
  time: number
  label: string
  total: number
  [userId: string]: number | string
}

export function bucketLogsByUser(
  logs: ParsedLog[],
  granularity: GranularityValue
): { data: UserBucketData[]; users: string[] } {
  const ms = getGranularityMs(granularity)
  // bucket -> userId -> count
  const buckets = new Map<number, Map<string, number>>()

  for (const log of logs) {
    if (!log.userId) continue
    const key = bucketKey(log.timestamp, ms)
    if (!buckets.has(key)) buckets.set(key, new Map())
    const userMap = buckets.get(key)!
    userMap.set(log.userId, (userMap.get(log.userId) ?? 0) + 1)
  }

  // Collect all users sorted by total requests desc
  const userTotals = new Map<string, number>()
  for (const userMap of buckets.values()) {
    for (const [userId, count] of userMap) {
      userTotals.set(userId, (userTotals.get(userId) ?? 0) + count)
    }
  }
  const allUsers = Array.from(userTotals.entries())
    .sort((a, b) => b[1] - a[1])

  // Top 15 users individually, rest as "others"
  const topUsers = allUsers.slice(0, 15).map(([id]) => id)
  const topSet = new Set(topUsers)
  const hasOthers = allUsers.length > 15

  const formatStr =
    ms >= 24 * 60 * 60 * 1000
      ? "MMM d"
      : ms >= 60 * 60 * 1000
        ? "MMM d HH:mm"
        : ms >= 60 * 1000
          ? "HH:mm"
          : "HH:mm:ss"

  const data = Array.from(buckets.entries())
    .sort(([a], [b]) => a - b)
    .map(([time, userMap]) => {
      const row: UserBucketData = {
        time,
        label: format(new Date(time), formatStr),
        total: 0,
      }
      let othersCount = 0
      for (const [userId, count] of userMap) {
        row.total += count
        if (topSet.has(userId)) {
          row[userId] = count
        } else {
          othersCount += count
        }
      }
      if (othersCount > 0) row["others"] = othersCount
      return row
    })

  const users = hasOthers ? [...topUsers, "others"] : topUsers
  return { data, users }
}

export type EndpointSummary = {
  endpoint: string
  requestCount: number
  uniqueUsers: number
}

export function summarizeEndpoints(logs: ParsedLog[]): EndpointSummary[] {
  const map = new Map<string, { count: number; users: Set<string> }>()

  for (const log of logs) {
    const ep = normalizeEndpoint(log.url)
    if (!map.has(ep)) map.set(ep, { count: 0, users: new Set() })
    const entry = map.get(ep)!
    entry.count++
    if (log.userId) entry.users.add(log.userId)
  }

  return Array.from(map.entries())
    .map(([endpoint, { count, users }]) => ({
      endpoint,
      requestCount: count,
      uniqueUsers: users.size,
    }))
    .sort((a, b) => b.requestCount - a.requestCount)
}

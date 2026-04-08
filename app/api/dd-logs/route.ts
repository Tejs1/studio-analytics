import { NextRequest } from "next/server"
import { writeFile, readFile, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import { DD_API_KEY, DD_APP_KEY, DD_BASE_URL } from "@/lib/datadog"
import type { ParsedLog } from "@/lib/datadog"

const CACHE_DIR = path.join(process.cwd(), ".cache", "dd-logs")

const CONCURRENCY = 8 // parallel time slices

function parseMessage(message: string): Partial<ParsedLog> | null {
  if (!message.startsWith("Request Received:")) return null
  try {
    const jsonStr = message.slice(message.indexOf("{"))
    const parsed = JSON.parse(jsonStr)
    return {
      url: parsed.url ?? "",
      method: parsed.method ?? "",
      userId: parsed.userId ?? "",
    }
  } catch {
    return null
  }
}

function parsePage(data: { data?: unknown[] }): {
  logs: ParsedLog[]
  lastTimestamp: string | null
} {
  const rawLogs = (data.data ?? []) as Array<{
    attributes?: {
      timestamp?: string
      message?: string
      attributes?: {
        usr?: { id?: string }
        userId?: string
      }
    }
  }>
  const logs: ParsedLog[] = []

  for (const log of rawLogs) {
    const message = log.attributes?.message ?? ""
    const parsed = parseMessage(message)
    if (!parsed) continue

    const userId =
      parsed.userId ||
      log.attributes?.attributes?.usr?.id ||
      log.attributes?.attributes?.userId ||
      ""

    if (!userId) continue

    logs.push({
      timestamp: log.attributes?.timestamp ?? "",
      userId,
      url: parsed.url ?? "",
      method: parsed.method ?? "",
    })
  }

  const lastRaw = rawLogs[rawLogs.length - 1]
  const lastTimestamp = lastRaw?.attributes?.timestamp ?? null

  return { logs, lastTimestamp }
}

async function fetchOnePage(
  query: string,
  from: string,
  to: string,
  cursor: string | null
) {
  const body: Record<string, unknown> = {
    filter: { query, from, to },
    sort: "timestamp",
    page: { limit: 1000 },
  }
  if (cursor) (body.page as Record<string, unknown>).cursor = cursor

  const res = await fetch(`${DD_BASE_URL}/api/v2/logs/events/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "DD-API-KEY": DD_API_KEY,
      "DD-APPLICATION-KEY": DD_APP_KEY,
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Datadog API error ${res.status}: ${text}`)
  }

  const data = await res.json()
  const rawCount = (data.data ?? []).length
  const nextCursor = data.meta?.page?.after ?? null
  const { logs, lastTimestamp } = parsePage(data)

  return {
    logs,
    lastTimestamp,
    rawCount,
    nextCursor: rawCount > 0 ? nextCursor : null,
  }
}

// Fetch all pages for a single time slice
async function* fetchSlice(
  query: string,
  from: string,
  to: string,
  sliceIndex: number
) {
  let cursor: string | null = null
  let slicePage = 0

  while (true) {
    slicePage++
    const result = await fetchOnePage(query, from, to, cursor)

    yield {
      logs: result.logs,
      lastTimestamp: result.lastTimestamp,
      sliceIndex,
      slicePage,
      hasMore: !!result.nextCursor,
    }

    cursor = result.nextCursor
    if (!cursor) break
  }
}

function splitTimeRange(
  fromMs: number,
  toMs: number,
  slices: number
): Array<{ from: string; to: string }> {
  const step = (toMs - fromMs) / slices
  const ranges: Array<{ from: string; to: string }> = []
  for (let i = 0; i < slices; i++) {
    ranges.push({
      from: new Date(fromMs + step * i).toISOString(),
      to: new Date(
        i === slices - 1 ? toMs : fromMs + step * (i + 1)
      ).toISOString(),
    })
  }
  return ranges
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const from = searchParams.get("from")
  const to = searchParams.get("to")
  const service = searchParams.get("service") || "aistudio"
  const env = searchParams.get("env") || "dev1"

  if (!from || !to) {
    return new Response(
      JSON.stringify({ error: "from and to are required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    )
  }

  const query = `service:${service} env:${env} "Request Received"`
  const fromMs = new Date(from).getTime()
  const toMs = new Date(to).getTime()
  const durationMs = toMs - fromMs

  // Cache for ranges >= 7 days
  const shouldCache = durationMs >= 7 * 86400000
  const cacheKey = `${service}_${env}_${from}_${to}`.replace(/[^a-zA-Z0-9_-]/g, "_")
  const cacheFile = path.join(CACHE_DIR, `${cacheKey}.json`)

  const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour

  if (shouldCache && existsSync(cacheFile)) {
    try {
      const { statSync } = await import("fs")
      const stat = statSync(cacheFile)
      const age = Date.now() - stat.mtimeMs
      if (age > CACHE_TTL_MS) throw new Error("cache expired")

      const cached = await readFile(cacheFile, "utf-8")
      const logs = JSON.parse(cached) as ParsedLog[]
      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "page",
                page: 1,
                logs,
                pageTotal: logs.length,
                runningTotal: logs.length,
                hasMore: false,
                lastTimestamp: logs[logs.length - 1]?.timestamp ?? null,
                slice: "cached",
              }) + "\n"
            )
          )
          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "done",
                total: logs.length,
                pages: 1,
                slices: 0,
                cached: true,
              }) + "\n"
            )
          )
          controller.close()
        },
      })
      return new Response(stream, {
        headers: {
          "Content-Type": "application/x-ndjson",
          "Transfer-Encoding": "chunked",
        },
      })
    } catch {
      // cache read failed, fetch fresh
    }
  }

  // Use more slices for longer ranges
  const sliceCount =
    durationMs > 15 * 86400000
      ? 8 // month / 15 days
      : durationMs > 7 * 86400000
        ? 6 // week+
        : durationMs > 86400000
          ? 4 // multi-day
          : durationMs > 3600000
            ? 2
            : 1

  const timeSlices = splitTimeRange(fromMs, toMs, sliceCount)

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      let totalLogs = 0
      let totalPages = 0
      const allLogs: ParsedLog[] = []

      try {
        // Process slices in batches of CONCURRENCY
        for (let batch = 0; batch < timeSlices.length; batch += CONCURRENCY) {
          const batchSlices = timeSlices.slice(batch, batch + CONCURRENCY)

          // Start all slice generators in this batch
          const generators = batchSlices.map((slice, i) =>
            fetchSlice(query, slice.from, slice.to, batch + i)
          )

          // Run all generators concurrently, streaming results as they arrive
          const activeGens = generators.map(async (gen) => {
            for await (const result of gen) {
              totalLogs += result.logs.length
              totalPages++
              allLogs.push(...result.logs)

              controller.enqueue(
                encoder.encode(
                  JSON.stringify({
                    type: "page",
                    page: totalPages,
                    logs: result.logs,
                    pageTotal: result.logs.length,
                    runningTotal: totalLogs,
                    hasMore: true,
                    lastTimestamp: result.lastTimestamp,
                    slice: `${result.sliceIndex + 1}/${timeSlices.length}`,
                  }) + "\n"
                )
              )
            }
          })

          await Promise.all(activeGens)
        }

        // Save to cache for large ranges
        if (shouldCache && allLogs.length > 0) {
          try {
            await mkdir(CACHE_DIR, { recursive: true })
            await writeFile(cacheFile, JSON.stringify(allLogs))
          } catch {
            // cache write failed, non-fatal
          }
        }

        controller.enqueue(
          encoder.encode(
            JSON.stringify({
              type: "done",
              total: totalLogs,
              pages: totalPages,
              slices: timeSlices.length,
            }) + "\n"
          )
        )
      } catch (err) {
        controller.enqueue(
          encoder.encode(
            JSON.stringify({
              type: "error",
              error: "Failed to fetch logs",
              detail: String(err),
            }) + "\n"
          )
        )
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Transfer-Encoding": "chunked",
    },
  })
}

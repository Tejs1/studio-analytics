"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { FilterBar } from "@/components/filter-bar"
import { ConcurrentUsersChart } from "@/components/concurrent-users-chart"
import { EndpointUsageChart } from "@/components/endpoint-usage-chart"
import { RequestsByUserChart } from "@/components/requests-by-user-chart"
import { Skeleton } from "@/components/ui/skeleton"
import { Progress } from "@/components/ui/progress"
import { TIME_RANGES } from "@/lib/datadog"
import type {
  ParsedLog,
  TimeRangeValue,
  GranularityValue,
} from "@/lib/datadog"
import { extractEndpoints } from "@/lib/aggregate"

type FetchStatus = {
  page: number
  runningTotal: number
  hasMore: boolean
  done: boolean
  progress: number
  lastTimestamp: string | null
  logsPerSec: number
  slice: string
}

export function Dashboard() {
  const [service, setService] = useState("aistudio")
  const [env, setEnv] = useState("dev1")
  const [timeRange, setTimeRange] = useState<TimeRangeValue>("1h")
  const [granularity, setGranularity] = useState<GranularityValue>("5m")
  const [endpointFilter, setEndpointFilter] = useState<string[]>([])
  const [logs, setLogs] = useState<ParsedLog[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fetchStatus, setFetchStatus] = useState<FetchStatus>({
    page: 0,
    runningTotal: 0,
    hasMore: false,
    done: false,
    progress: 0,
    lastTimestamp: null,
    slice: "",
    logsPerSec: 0,
  })
  const abortRef = useRef<AbortController | null>(null)
  const fetchStartRef = useRef<number>(0)

  const fetchLogs = useCallback(async () => {
    // Abort any in-flight request
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)
    setLogs([])
    fetchStartRef.current = Date.now()
    setFetchStatus({
      page: 0,
      runningTotal: 0,
      hasMore: true,
      done: false,
      progress: 0,
      lastTimestamp: null,
      logsPerSec: 0,
      slice: "",
    })

    const rangeConfig = TIME_RANGES.find((r) => r.value === timeRange)!
    const now = Date.now()
    const from = new Date(now - rangeConfig.ms).toISOString()
    const to = new Date(now).toISOString()

    const fromMs = now - rangeConfig.ms
    const toMs = now
    const totalMs = toMs - fromMs

    const params = new URLSearchParams({ from, to, service, env })

    try {
      const res = await fetch(`/api/dd-logs?${params}`, {
        signal: controller.signal,
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? `HTTP ${res.status}`)
      }

      const reader = res.body?.getReader()
      if (!reader) throw new Error("No response body")

      const decoder = new TextDecoder()
      let buffer = ""
      let accumulated: ParsedLog[] = []

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
          if (!line.trim()) continue
          try {
            const msg = JSON.parse(line)

            if (msg.type === "page") {
              accumulated = [...accumulated, ...msg.logs]
              setLogs(accumulated)

              let progress = 0
              if (msg.lastTimestamp && totalMs > 0) {
                const lastMs = new Date(msg.lastTimestamp).getTime()
                progress = Math.min(
                  99,
                  Math.round(((lastMs - fromMs) / totalMs) * 100)
                )
              }

              const elapsed =
                (Date.now() - fetchStartRef.current) / 1000
              const logsPerSec =
                elapsed > 0
                  ? Math.round(msg.runningTotal / elapsed)
                  : 0

              setFetchStatus({
                page: msg.page,
                runningTotal: msg.runningTotal,
                hasMore: msg.hasMore,
                done: false,
                progress,
                lastTimestamp: msg.lastTimestamp,
                logsPerSec,
                slice: msg.slice ?? "",
              })
            } else if (msg.type === "done") {
              setFetchStatus((prev) => ({
                ...prev,
                done: true,
                hasMore: false,
                progress: 100,
              }))
            } else if (msg.type === "error") {
              setError(msg.error)
            }
          } catch {
            // skip malformed lines
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return
      setError(err instanceof Error ? err.message : "Failed to fetch logs")
      setLogs([])
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    }
  }, [timeRange, service, env])

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const endpoints = useMemo(() => extractEndpoints(logs), [logs])

  const timeRangeMs = useMemo(
    () => TIME_RANGES.find((r) => r.value === timeRange)!.ms,
    [timeRange]
  )

  const isStreaming = loading && fetchStatus.page > 0

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            AI Studio Analytics
          </h1>
          <p className="text-sm text-muted-foreground">
            service:{service} env:{env}
          </p>
        </div>
        <div className="text-right text-sm text-muted-foreground">
          {fetchStatus.done && (
            <span>{logs.length.toLocaleString()} logs loaded</span>
          )}
        </div>
      </div>

      <FilterBar
        service={service}
        env={env}
        timeRange={timeRange}
        granularity={granularity}
        endpointFilter={endpointFilter}
        endpoints={endpoints}
        loading={loading}
        onServiceChange={setService}
        onEnvChange={setEnv}
        onTimeRangeChange={setTimeRange}
        onGranularityChange={setGranularity}
        onEndpointFilterChange={setEndpointFilter}
        onRefetch={fetchLogs}
      />

      {loading && (
        <div className="rounded-lg border bg-card p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium">
              {fetchStatus.page === 0
                ? "Connecting to Datadog..."
                : `Fetching page ${fetchStatus.page} (${fetchStatus.slice})...`}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {fetchStatus.runningTotal.toLocaleString()} logs
              {fetchStatus.logsPerSec > 0 && (
                <> &middot; {fetchStatus.logsPerSec.toLocaleString()} logs/sec</>
              )}
              {fetchStatus.progress > 0 && (
                <> &middot; {fetchStatus.progress}%</>
              )}
            </span>
          </div>
          <Progress
            value={
              fetchStatus.page === 0
                ? undefined
                : fetchStatus.progress
            }
            className="h-2"
          />
          {fetchStatus.page > 0 && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              {fetchStatus.hasMore
                ? `${100 - fetchStatus.progress}% of time range remaining — charts update as data arrives`
                : "Finalizing..."}
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading && fetchStatus.page === 0 ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[380px] w-full rounded-lg" />
          <Skeleton className="h-[400px] w-full rounded-lg" />
        </div>
      ) : !loading && logs.length === 0 && !error ? (
        <div className="flex h-[300px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
          Click Fetch to load logs
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <ConcurrentUsersChart
            logs={logs}
            granularity={granularity}
            timeRangeMs={timeRangeMs}
            loading={loading}
          />
          <RequestsByUserChart
            logs={logs}
            granularity={granularity}
            timeRangeMs={timeRangeMs}
            loading={loading}
          />
          <EndpointUsageChart
            logs={logs}
            granularity={granularity}
            timeRangeMs={timeRangeMs}
            endpointFilter={endpointFilter}
            loading={loading}
          />
        </div>
      )}
    </div>
  )
}

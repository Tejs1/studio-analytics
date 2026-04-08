"use client"

import { useMemo } from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"
import { bucketLogs, summarizeEndpoints, normalizeEndpoint, tooltipTimeFormat } from "@/lib/aggregate"
import type { ParsedLog, GranularityValue } from "@/lib/datadog"

const chartConfig = {
  requestCount: {
    label: "Requests",
    color: "var(--chart-2)",
  },
  uniqueUsers: {
    label: "Unique Users",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

type Props = {
  logs: ParsedLog[]
  granularity: GranularityValue
  timeRangeMs: number
  endpointFilter: string[]
  loading?: boolean
}

export function EndpointUsageChart({ logs, granularity, timeRangeMs, endpointFilter, loading }: Props) {
  const filteredLogs = useMemo(() => {
    if (endpointFilter.length === 0) return logs
    const filterSet = new Set(endpointFilter)
    return logs.filter((log) => filterSet.has(normalizeEndpoint(log.url)))
  }, [logs, endpointFilter])

  const bucketData = useMemo(
    () => bucketLogs(filteredLogs, granularity),
    [filteredLogs, granularity]
  )

  const summaryData = useMemo(
    () => summarizeEndpoints(endpointFilter.length > 0 ? filteredLogs : logs),
    [logs, filteredLogs, endpointFilter]
  )

  const hasFilter = endpointFilter.length > 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {hasFilter ? "Endpoint Usage" : "Top Endpoints"}
          {hasFilter && (
            <Badge variant="secondary" className="text-xs">
              {endpointFilter.length} selected
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {hasFilter
            ? "Requests and unique users over time for selected endpoints"
            : `By request count (${summaryData.length} endpoints)`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hasFilter && (
          <>
            {bucketData.length === 0 ? (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                No data for selected endpoints
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="mb-6 h-[300px] w-full">
                <BarChart data={bucketData} accessibilityLayer>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    interval="preserveStartEnd"
                    fontSize={12}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    allowDecimals={false}
                    fontSize={12}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_label, payload) => {
                          const time = payload?.[0]?.payload?.time
                          return time
                            ? format(new Date(time), tooltipTimeFormat(timeRangeMs))
                            : _label
                        }}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    dataKey="requestCount"
                    fill="var(--color-requestCount)"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={!loading}
                  />
                  <Bar
                    dataKey="uniqueUsers"
                    fill="var(--color-uniqueUsers)"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={!loading}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Endpoint</TableHead>
              <TableHead className="w-[120px] text-right">Requests</TableHead>
              <TableHead className="w-[120px] text-right">
                Unique Users
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summaryData.slice(0, 20).map((row) => (
              <TableRow key={row.endpoint}>
                <TableCell className="font-mono text-xs">
                  {row.endpoint}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.requestCount.toLocaleString()}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.uniqueUsers}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

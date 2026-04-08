"use client"

import { useMemo } from "react"
import { format } from "date-fns"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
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
import { bucketLogsByUser, tooltipTimeFormat } from "@/lib/aggregate"
import type { ParsedLog, GranularityValue } from "@/lib/datadog"

const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "oklch(0.65 0.15 30)",
  "oklch(0.65 0.15 60)",
  "oklch(0.65 0.15 90)",
  "oklch(0.65 0.15 150)",
  "oklch(0.65 0.15 210)",
  "oklch(0.65 0.15 270)",
  "oklch(0.65 0.15 330)",
  "oklch(0.55 0.12 45)",
  "oklch(0.55 0.12 135)",
  "oklch(0.55 0.12 225)",
  "oklch(0.45 0.1 180)",
]

function shortId(userId: string): string {
  if (userId === "others") return "others"
  return userId.slice(0, 8)
}

type Props = {
  logs: ParsedLog[]
  granularity: GranularityValue
  timeRangeMs: number
  loading?: boolean
}

export function RequestsByUserChart({ logs, granularity, timeRangeMs, loading }: Props) {
  const { data, users } = useMemo(
    () => bucketLogsByUser(logs, granularity),
    [logs, granularity]
  )

  const chartConfig = useMemo(() => {
    const config: ChartConfig = {}
    users.forEach((userId, i) => {
      config[userId] = {
        label: shortId(userId),
        color: COLORS[i % COLORS.length],
      }
    })
    return config
  }, [users])

  const totalRequests = useMemo(
    () => data.reduce((sum, d) => sum + d.total, 0),
    [data]
  )

  const peakBucket = useMemo(() => {
    if (data.length === 0) return null
    return data.reduce((max, d) => (d.total > max.total ? d : max), data[0])
  }, [data])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Requests by User</CardTitle>
        <CardDescription>
          {totalRequests.toLocaleString()} total requests across{" "}
          {users.length <= 15
            ? users.length
            : `${users.length - 1}+ `}
          users
          {peakBucket && (
            <>
              {" "}&middot; Peak: {peakBucket.total.toLocaleString()} reqs at{" "}
              {peakBucket.label}
            </>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="flex h-[350px] items-center justify-center text-sm text-muted-foreground">
            No data for selected range
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[350px] w-full">
            <BarChart data={data} accessibilityLayer>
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
              {peakBucket && (
                <ReferenceLine
                  y={peakBucket.total}
                  stroke="var(--chart-5)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.7}
                  label={{
                    value: `Max: ${peakBucket.total}`,
                    position: "insideTopRight",
                    fontSize: 11,
                    fill: "var(--chart-5)",
                  }}
                />
              )}
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_label, payload) => {
                      const row = payload?.[0]?.payload
                      const total = row?.total ?? ""
                      const time = row?.time
                        ? format(new Date(row.time), tooltipTimeFormat(timeRangeMs))
                        : _label
                      return `${time} — Total: ${total}`
                    }}
                  />
                }
              />
              <ChartLegend
                content={<ChartLegendContent />}
                wrapperStyle={{ maxHeight: 60, overflowY: "auto" }}
              />
              {users.map((userId, i) => (
                <Bar
                  key={userId}
                  dataKey={userId}
                  stackId="users"
                  fill={COLORS[i % COLORS.length]}
                  radius={
                    i === users.length - 1 ? [2, 2, 0, 0] : [0, 0, 0, 0]
                  }
                  isAnimationActive={!loading}
                />
              ))}
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

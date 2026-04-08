"use client"

import { useMemo } from "react"
import { format } from "date-fns"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { bucketLogs, tooltipTimeFormat } from "@/lib/aggregate"
import type { ParsedLog, GranularityValue } from "@/lib/datadog"

const chartConfig = {
  uniqueUsers: {
    label: "Unique Users",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

type Props = {
  logs: ParsedLog[]
  granularity: GranularityValue
  timeRangeMs: number
  loading?: boolean
}

export function ConcurrentUsersChart({ logs, granularity, timeRangeMs, loading }: Props) {
  const data = useMemo(
    () => bucketLogs(logs, granularity),
    [logs, granularity]
  )

  const peak = useMemo(
    () => Math.max(0, ...data.map((d) => d.uniqueUsers)),
    [data]
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Concurrent Users</CardTitle>
        <CardDescription>
          Unique users per time bucket (peak: {peak})
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
            No data for selected range
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <AreaChart data={data} accessibilityLayer>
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
              <Area
                type="monotone"
                dataKey="uniqueUsers"
                stroke="var(--color-uniqueUsers)"
                fill="var(--color-uniqueUsers)"
                fillOpacity={0.2}
                strokeWidth={2}
                isAnimationActive={!loading}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

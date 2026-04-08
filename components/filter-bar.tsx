"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { EndpointFilter } from "@/components/endpoint-filter"
import { IconRefresh } from "@tabler/icons-react"
import {
  TIME_RANGES,
  GRANULARITIES,
  SERVICES,
  ENVIRONMENTS,
} from "@/lib/datadog"
import type { TimeRangeValue, GranularityValue } from "@/lib/datadog"

type FilterBarProps = {
  service: string
  env: string
  timeRange: TimeRangeValue
  granularity: GranularityValue
  endpointFilter: string[]
  endpoints: string[]
  loading: boolean
  onServiceChange: (value: string) => void
  onEnvChange: (value: string) => void
  onTimeRangeChange: (value: TimeRangeValue) => void
  onGranularityChange: (value: GranularityValue) => void
  onEndpointFilterChange: (value: string[]) => void
  onRefetch: () => void
}

export function FilterBar({
  service,
  env,
  timeRange,
  granularity,
  endpointFilter,
  endpoints,
  loading,
  onServiceChange,
  onEnvChange,
  onTimeRangeChange,
  onGranularityChange,
  onEndpointFilterChange,
  onRefetch,
}: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Service</span>
        <Select value={service} onValueChange={onServiceChange}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SERVICES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Environment</span>
        <Select value={env} onValueChange={onEnvChange}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ENVIRONMENTS.map((e) => (
              <SelectItem key={e.value} value={e.value}>
                {e.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Time Range</span>
        <Select value={timeRange} onValueChange={onTimeRangeChange}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TIME_RANGES.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Granularity</span>
        <Select value={granularity} onValueChange={onGranularityChange}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {GRANULARITIES.map((g) => (
              <SelectItem key={g.value} value={g.value}>
                {g.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <EndpointFilter
        selected={endpointFilter}
        endpoints={endpoints}
        onChange={onEndpointFilterChange}
      />

      <Button
        variant="outline"
        size="sm"
        onClick={onRefetch}
        disabled={loading}
        className="h-8"
      >
        <IconRefresh className={loading ? "animate-spin" : ""} />
        Fetch
      </Button>
    </div>
  )
}

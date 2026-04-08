"use client"

import { useMemo, useState } from "react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { IconFilter, IconX } from "@tabler/icons-react"
import {
  REDIS_ENDPOINTS,
  ALL_REDIS_ENDPOINT_PATTERNS,
} from "@/lib/datadog"

type EndpointFilterProps = {
  selected: string[]
  endpoints: string[]
  onChange: (value: string[]) => void
}

function matchesGroup(ep: string, patterns: string[]) {
  return patterns.some((p) => ep.startsWith(p.split(":id")[0]))
}

function getGroupEndpoints(
  group: string,
  patterns: string[],
  discovered: string[]
) {
  const matching = discovered.filter((ep) => matchesGroup(ep, patterns))
  return matching.length > 0 ? matching : patterns
}

export function EndpointFilter({
  selected,
  endpoints,
  onChange,
}: EndpointFilterProps) {
  const [search, setSearch] = useState("")

  const groups = useMemo(() => {
    const result: { name: string; endpoints: string[] }[] = []

    for (const [group, patterns] of Object.entries(REDIS_ENDPOINTS)) {
      const eps = getGroupEndpoints(group, patterns, endpoints)
      result.push({ name: `${group} (Redis)`, endpoints: eps })
    }

    const otherEps = endpoints.filter(
      (ep) =>
        !ALL_REDIS_ENDPOINT_PATTERNS.some((p) =>
          ep.startsWith(p.split(":id")[0])
        )
    )
    if (otherEps.length > 0) {
      result.push({ name: "Other Endpoints", endpoints: otherEps })
    }

    return result
  }, [endpoints])

  const filteredGroups = useMemo(() => {
    if (!search) return groups
    const q = search.toLowerCase()
    return groups
      .map((g) => ({
        ...g,
        endpoints: g.endpoints.filter((ep) =>
          ep.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.endpoints.length > 0)
  }, [groups, search])

  const toggleEndpoint = (ep: string) => {
    if (selected.includes(ep)) {
      onChange(selected.filter((s) => s !== ep))
    } else {
      onChange([...selected, ep])
    }
  }

  const toggleGroup = (groupEndpoints: string[]) => {
    const allSelected = groupEndpoints.every((ep) => selected.includes(ep))
    if (allSelected) {
      onChange(selected.filter((s) => !groupEndpoints.includes(s)))
    } else {
      const newSelected = new Set([...selected, ...groupEndpoints])
      onChange(Array.from(newSelected))
    }
  }

  const clearAll = () => onChange([])

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">Endpoint Filter</span>
      <Popover>
        <div className="flex items-center gap-1">
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="h-8 w-[360px] justify-start gap-2 font-normal"
            >
              <IconFilter className="size-4 shrink-0 text-muted-foreground" />
              {selected.length === 0 ? (
                <span className="text-muted-foreground">All endpoints</span>
              ) : (
                <span className="flex items-center gap-1.5 truncate">
                  <Badge variant="secondary" className="text-xs">
                    {selected.length}
                  </Badge>
                  <span className="truncate">
                    {selected.length === 1
                      ? selected[0]
                      : "endpoints selected"}
                  </span>
                </span>
              )}
            </Button>
          </PopoverTrigger>
          {selected.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 shrink-0 p-0"
              onClick={clearAll}
            >
              <IconX className="size-3.5" />
            </Button>
          )}
        </div>
        <PopoverContent className="w-[420px] p-0" align="start">
          <div className="p-2">
            <Input
              placeholder="Search endpoints..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8"
            />
          </div>
          <Separator />
          <div className="max-h-[350px] overflow-y-auto">
            <div className="p-1">
              {filteredGroups.map((group) => {
                const allSelected = group.endpoints.every((ep) =>
                  selected.includes(ep)
                )
                const someSelected =
                  !allSelected &&
                  group.endpoints.some((ep) => selected.includes(ep))

                return (
                  <div key={group.name} className="mb-1">
                    <div
                      role="button"
                      tabIndex={0}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      onClick={() => toggleGroup(group.endpoints)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          toggleGroup(group.endpoints)
                        }
                      }}
                    >
                      <Checkbox
                        checked={
                          allSelected
                            ? true
                            : someSelected
                              ? "indeterminate"
                              : false
                        }
                        className="pointer-events-none"
                      />
                      {group.name}
                      <span className="ml-auto tabular-nums text-muted-foreground">
                        {group.endpoints.length}
                      </span>
                    </div>
                    {group.endpoints.map((ep) => (
                      <div
                        key={ep}
                        role="button"
                        tabIndex={0}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 pl-6 text-xs hover:bg-accent hover:text-accent-foreground"
                        onClick={() => toggleEndpoint(ep)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            toggleEndpoint(ep)
                          }
                        }}
                      >
                        <Checkbox
                          checked={selected.includes(ep)}
                          className="pointer-events-none"
                        />
                        <span className="truncate font-mono">{ep}</span>
                      </div>
                    ))}
                  </div>
                )
              })}
              {filteredGroups.length === 0 && (
                <div className="py-4 text-center text-xs text-muted-foreground">
                  No endpoints found
                </div>
              )}
            </div>
          </div>
          {selected.length > 0 && (
            <>
              <Separator />
              <div className="flex items-center justify-between p-2">
                <span className="text-xs text-muted-foreground">
                  {selected.length} selected
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs"
                  onClick={clearAll}
                >
                  Clear all
                </Button>
              </div>
            </>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}

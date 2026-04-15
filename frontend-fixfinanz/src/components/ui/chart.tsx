"use client"

import * as React from "react"
import {
  ResponsiveContainer,
  Tooltip,
  type TooltipProps,
} from "recharts"

import { cn } from "@/lib/utils"

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    color?: string
  }
>

type ChartContainerProps = React.HTMLAttributes<HTMLDivElement> & {
  config: ChartConfig
  children: React.ReactElement
}

const ChartContainer = React.forwardRef<HTMLDivElement, ChartContainerProps>(
  ({ className, config, children, style, ...props }, ref) => {
    const cssVars = React.useMemo(() => {
      const vars: Record<string, string> = {}
      for (const [key, v] of Object.entries(config)) {
        if (v?.color) vars[`--color-${key}`] = v.color
      }
      return vars
    }, [config])

    return (
      <div
        ref={ref}
        className={cn("w-full overflow-hidden", className)}
        style={{ ...(style || {}), ...(cssVars as React.CSSProperties) }}
        {...props}
      >
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    )
  },
)
ChartContainer.displayName = "ChartContainer"

type ChartTooltipProps = TooltipProps<any, any>

function ChartTooltip(props: ChartTooltipProps) {
  return <Tooltip {...props} />
}

type ChartTooltipContentProps = {
  active?: boolean
  payload?: Array<any>
  label?: any
  labelFormatter?: (label: any) => React.ReactNode
  indicator?: "dot" | "line"
}

function ChartTooltipContent({
  active,
  payload,
  label,
  labelFormatter,
  indicator = "dot",
}: ChartTooltipContentProps) {
  if (!active || !payload?.length) return null

  const title = labelFormatter ? labelFormatter(label) : label

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur">
      {title ? (
        <div className="mb-2 text-[11px] font-semibold text-slate-900">{title}</div>
      ) : null}

      <div className="space-y-1">
        {payload.map((p, idx) => {
          const color = p?.color || p?.stroke || "#94a3b8"
          const name = p?.name ?? p?.dataKey ?? ""
          const rawValue = p?.value ?? 0
          const value = Number.isFinite(Number(rawValue))
            ? Math.round(Number(rawValue))
            : rawValue

          return (
            <div key={idx} className="flex items-center justify-between gap-6">
              <div className="flex items-center gap-2">
                {indicator === "dot" ? (
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: color }}
                  />
                ) : (
                  <span className="h-0.5 w-3 rounded" style={{ backgroundColor: color }} />
                )}
                <span className="text-[11px] font-medium text-slate-700">{name}</span>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-slate-900">
                {value}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export { ChartContainer, ChartTooltip, ChartTooltipContent }

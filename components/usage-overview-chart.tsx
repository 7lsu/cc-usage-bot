'use client'

import * as React from 'react'
import useSWR from 'swr'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'

const fetcher = (url: string) => fetch(url).then((res) => res.json())

interface OverviewResponse {
  data: Record<string, unknown>[]
  accounts: string[]
}

const timeRanges = [
  { label: '最近 1 天', value: '24' },
  { label: '最近 7 天', value: '168' },
  { label: '最近 30 天', value: '720' }
]

// 预定义颜色调色板
const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  '#f97316',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
  '#a855f7'
]

export function UsageOverviewChart() {
  const [hours, setHours] = React.useState('24')

  const { data, isLoading } = useSWR<OverviewResponse>(`/api/usage/overview?hours=${hours}`, fetcher, {
    refreshInterval: 300000
  })

  const chartData = React.useMemo(() => {
    if (!data?.data) return []
    return data.data.map((entry) => ({
      ...entry,
      time: new Date(entry.timestamp as string).toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    }))
  }, [data])

  const accountNames = data?.accounts ?? []

  // 动态生成 chartConfig
  const chartConfig = React.useMemo<ChartConfig>(() => {
    const config: ChartConfig = {}
    accountNames.forEach((name, i) => {
      config[name] = {
        label: name,
        color: CHART_COLORS[i % CHART_COLORS.length]
      }
    })
    return config
  }, [accountNames])

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base font-medium">5 小时用量趋势</CardTitle>
          <CardDescription>每小时自动采集，展示各账号用量百分比</CardDescription>
        </div>
        <Select value={hours} onValueChange={setHours}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="选择时间范围" />
          </SelectTrigger>
          <SelectContent>
            {timeRanges.map((range) => (
              <SelectItem key={range.value} value={range.value}>
                {range.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[300px] w-full" />
        ) : chartData.length === 0 ? (
          <div className="h-[300px] flex items-center justify-center text-muted-foreground">
            暂无趋势数据，等待首次数据采集...
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <LineChart accessibilityLayer data={chartData} margin={{ left: -10, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="time" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
              <YAxis tickLine={false} axisLine={false} tickMargin={4} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              {accountNames.map((name) => (
                <Line
                  key={name}
                  dataKey={name}
                  type="monotone"
                  stroke={`var(--color-${name})`}
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              ))}
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

'use client'

import * as React from 'react'
import useSWR from 'swr'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { AccountWithUsage } from '@/lib/types'

const fetcher = (url: string) => fetch(url).then((res) => res.json())


interface UsageLogEntry {
  timestamp: string
  fiveHourUtilization: number
  sevenDayUtilization: number
}

interface UsageDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: AccountWithUsage | null
}

const timeRanges = [
  { label: '最近 1 天', value: '24' },
  { label: '最近 7 天', value: '168' },
  { label: '最近 30 天', value: '720' }
]

const chartConfig = {
  fiveHour: {
    label: '5h 用量',
    color: 'var(--chart-1)'
  },
  sevenDay: {
    label: '7d 用量',
    color: 'var(--chart-3)'
  }
} satisfies ChartConfig

export function UsageDetailDialog({ open, onOpenChange, account }: UsageDetailDialogProps) {
  const [hours, setHours] = React.useState('24')

  const { data: logs, isLoading } = useSWR<UsageLogEntry[]>(
    open && account ? `/api/accounts/${account.id}/usage?hours=${hours}` : null,
    fetcher,
    { refreshInterval: 300000 }
  )

  const chartData = React.useMemo(() => {
    if (!logs) return []
    return logs.map((log) => ({
      time: new Date(log.timestamp).toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      fiveHour: log.fiveHourUtilization,
      sevenDay: log.sevenDayUtilization
    }))
  }, [logs])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl" showCloseButton={false}>
        <DialogHeader className="flex flex-row items-center justify-between">
          <div>
            <DialogTitle>{account?.name} - 用量历史</DialogTitle>
            <DialogDescription>查看该账号的用量变化趋势</DialogDescription>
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
        </DialogHeader>

        {isLoading ? (
          <Skeleton className="h-[300px] w-full" />
        ) : chartData.length === 0 ? (
          <div className="h-[300px] flex items-center justify-center text-muted-foreground">暂无用量数据</div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <AreaChart accessibilityLayer data={chartData} margin={{ left: -10, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="time" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
              <YAxis tickLine={false} axisLine={false} tickMargin={4} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <defs>
                <linearGradient id="fillFiveHour" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-fiveHour)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-fiveHour)" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id="fillSevenDay" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-sevenDay)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-sevenDay)" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <Area
                dataKey="fiveHour"
                type="natural"
                fill="url(#fillFiveHour)"
                fillOpacity={0.4}
                stroke="var(--color-fiveHour)"
                strokeWidth={2}
              />
              <Area
                dataKey="sevenDay"
                type="natural"
                fill="url(#fillSevenDay)"
                fillOpacity={0.4}
                stroke="var(--color-sevenDay)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </DialogContent>
    </Dialog>
  )
}

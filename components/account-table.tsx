'use client'

import * as React from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState
} from '@tanstack/react-table'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Field, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Checkbox } from '@/components/ui/checkbox'
import { ArrowUpArrowDown, Pencil, TrashBin, ArrowsRotateLeft, ChartLine, CircleCheckFill } from '@gravity-ui/icons'
import { AccountWithUsage } from '@/lib/types'

interface AccountTableProps {
  accounts: AccountWithUsage[]
  isLoading: boolean
  onEdit: (account: AccountWithUsage) => void
  onDelete: (account: AccountWithUsage) => void
  onRefresh: (account: AccountWithUsage) => void
  onViewHistory: (account: AccountWithUsage) => void
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'active':
      return (
        <Badge variant="outline" className="text-muted-foreground px-1.5">
          <CircleCheckFill className="fill-green-400" />
          Good
        </Badge>
      )
    case 'paused':
      return <Badge variant="secondary">Paused</Badge>
    case 'error':
      return <Badge variant="destructive">Error</Badge>
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

function UtilizationCell({ value, label }: { value: number | undefined; label: string }) {
  const v = value ?? 0
  return (
    <Field className="min-w-[120px] gap-1">
      <FieldLabel>
        {/* <span className="text-xs text-muted-foreground">{label}</span> */}
        <span className="ml-auto text-xs tabular-nums font-mono">{v.toFixed(0)}%</span>
      </FieldLabel>
      <Progress
        value={v}
        className={`h-1.5 ${v >= 80 ? '[&>[data-slot=progress-indicator]]:bg-red-500' : v >= 50 ? '[&>[data-slot=progress-indicator]]:bg-yellow-500' : '[&>[data-slot=progress-indicator]]:bg-emerald-500'}`}
      />
    </Field>
  )
}

function formatResetTime(resetsAt: string | null | undefined): string {
  if (!resetsAt) return '-'
  const date = new Date(resetsAt)
  const now = new Date()
  const diff = date.getTime() - now.getTime()
  if (diff <= 0) return '已重置'
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  return `${hours}h ${minutes}m`
}

export function AccountTable({ accounts, isLoading, onEdit, onDelete, onRefresh, onViewHistory }: AccountTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [rowSelection, setRowSelection] = React.useState({})
  const [statusFilter, setStatusFilter] = React.useState<string>('all')

  const filteredAccounts = React.useMemo(() => {
    if (statusFilter === 'all') return accounts
    return accounts.filter((a) => a.status === statusFilter)
  }, [accounts, statusFilter])

  const columns: ColumnDef<AccountWithUsage>[] = React.useMemo(
    () => [
      {
        id: 'select',
        size: 32,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label="全选"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            onClick={(e) => e.stopPropagation()}
            aria-label="选择行"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: 'name',
        header: '账号',
        cell: ({ row }) => <div className="font-medium truncate">{row.original.name}</div>
      },
      {
        id: 'fiveHourUtilization',
        accessorFn: (row) => row.latestUsage?.fiveHourUtilization ?? 0,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            5h 用量
            <ArrowUpArrowDown className="ml-1 h-3 w-3" />
          </Button>
        ),
        cell: ({ row }) => <UtilizationCell value={row.original.latestUsage?.fiveHourUtilization} label="5h" />
      },
      {
        id: 'sevenDayUtilization',
        accessorFn: (row) => row.latestUsage?.sevenDayUtilization ?? 0,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            7d 用量
            <ArrowUpArrowDown className="ml-1 h-3 w-3" />
          </Button>
        ),
        cell: ({ row }) => <UtilizationCell value={row.original.latestUsage?.sevenDayUtilization} label="7d" />
      },
      {
        id: 'resetsAt',
        header: '5h 重置',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums font-mono text-muted-foreground">
            {formatResetTime(row.original.latestUsage?.fiveHourResetsAt)}
          </span>
        )
      },
      {
        accessorKey: 'note',
        header: '备注',
        cell: ({ row }) => <div className="text-muted-foreground truncate">{row.original.note || '-'}</div>
      },
      {
        accessorKey: 'status',
        header: '状态',
        cell: ({ row }) => getStatusBadge(row.original.status)
      },
      {
        id: 'actions',
        header: '',
        size: 120,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(e) => {
                e.stopPropagation()
                onViewHistory(row.original)
              }}
              title="查看历史"
            >
              <ChartLine className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(e) => {
                e.stopPropagation()
                onRefresh(row.original)
              }}
              title="手动刷新"
            >
              <ArrowsRotateLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(e) => {
                e.stopPropagation()
                onEdit(row.original)
              }}
              title="编辑"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(row.original)
              }}
              title="删除"
              className="text-destructive hover:text-destructive"
            >
              <TrashBin className="h-3.5 w-3.5" />
            </Button>
          </div>
        )
      }
    ],
    [onEdit, onDelete, onRefresh, onViewHistory]
  )

  const table = useReactTable({
    data: filteredAccounts,
    columns,
    state: { sorting, columnFilters, rowSelection },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    enableRowSelection: true
  })

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Status filter */}
      <div className="flex items-center gap-2">
        {['all', 'active', 'paused', 'error'].map((s) => (
          <Button key={s} variant={statusFilter === s ? 'default' : 'outline'} size="xs" onClick={() => setStatusFilter(s)}>
            {s === 'all' ? '全部' : s === 'active' ? '正常' : s === 'paused' ? '暂停' : '异常'}
          </Button>
        ))}
        <span className="text-xs text-muted-foreground ml-auto">共 {filteredAccounts.length} 个账号</span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const colSize = header.column.columnDef.size
                  return (
                    <TableHead
                      key={header.id}
                      style={colSize ? { width: colSize } : undefined}
                      className={header.id === 'actions' ? 'text-right' : undefined}
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="cursor-pointer" onClick={() => onViewHistory(row.original)}>
                  {row.getVisibleCells().map((cell) => {
                    const colSize = cell.column.columnDef.size
                    return (
                      <TableCell key={cell.id} style={colSize ? { width: colSize } : undefined}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  暂无账号数据
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

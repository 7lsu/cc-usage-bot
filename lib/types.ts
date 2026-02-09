export interface LatestUsage {
  fiveHourUtilization: number
  sevenDayUtilization: number
  fiveHourResetsAt: string | null
  sevenDayResetsAt: string | null
  timestamp: string
}

export interface AccountWithUsage {
  id: number
  uuid: string
  name: string
  note: string
  status: string
  proxy: string
  createdAt: string
  updatedAt: string
  latestUsage: LatestUsage | null
}

import cron from 'node-cron'
import { prisma } from '@/lib/prisma'
import { fetchClaudeUsage } from '@/lib/claude-api'

async function fetchAllUsage() {
  const accounts = await prisma.account.findMany({
    where: { status: { in: ['active', 'error'] } }
  })

  console.log(`[Cron] Fetching usage for ${accounts.length} accounts (active + error retry)...`)

  for (const account of accounts) {
    try {
      const result = await fetchClaudeUsage(account.uuid, account.headers, account.proxy || undefined)

      await prisma.usageLog.create({
        data: {
          accountId: account.id,
          fiveHourUtilization: result.usage.five_hour?.utilization ?? 0,
          sevenDayUtilization: result.usage.seven_day?.utilization ?? 0,
          fiveHourResetsAt: result.usage.five_hour?.resets_at ? new Date(result.usage.five_hour.resets_at) : null,
          sevenDayResetsAt: result.usage.seven_day?.resets_at ? new Date(result.usage.seven_day.resets_at) : null
        }
      })

      // Update headers if Set-Cookie was present
      const updates: Record<string, unknown> = {}
      if (result.updatedHeaders) {
        updates.headers = result.updatedHeaders
      }
      if (account.status === 'error') {
        updates.status = 'active'
      }

      if (Object.keys(updates).length > 0) {
        await prisma.account.update({
          where: { id: account.id },
          data: updates
        })
      }

      console.log(`[Cron] ${account.name}: 5h=${result.usage.five_hour?.utilization ?? 0}%, 7d=${result.usage.seven_day?.utilization ?? 0}%`)
    } catch (error) {
      console.error(`[Cron] Failed to fetch usage for ${account.name}:`, error)

      if (account.status !== 'error') {
        await prisma.account.update({
          where: { id: account.id },
          data: { status: 'error' }
        })
      }
    }
  }
}

let started = false

export function startCronJobs() {
  if (started) return
  started = true

  console.log('[Cron] Starting scheduled usage fetch (every hour)...')

  // Run immediately on startup
  fetchAllUsage().catch(console.error)

  // Then every hour
  cron.schedule('0 * * * *', () => {
    fetchAllUsage().catch(console.error)
  })
}

// Export for manual trigger from API
export { fetchAllUsage }

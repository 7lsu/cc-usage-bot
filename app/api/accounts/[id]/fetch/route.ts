import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { fetchClaudeUsage } from '@/lib/claude-api'
import { ChevronsLeftRightIcon } from 'lucide-react'

// POST /api/accounts/[id]/fetch - Manually trigger usage fetch for an account
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const accountId = parseInt(id, 10)

  if (isNaN(accountId)) {
    return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 })
  }

  const account = await prisma.account.findUnique({
    where: { id: accountId }
  })

  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 })
  }

  try {
    const result = await fetchClaudeUsage(account.uuid, account.headers, account.proxy || undefined)

    console.warn('res', JSON.stringify(result))

    const log = await prisma.usageLog.create({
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

    return NextResponse.json(log)
  } catch (error) {
    await prisma.account.update({
      where: { id: account.id },
      data: { status: 'error' }
    })

    return NextResponse.json(
      {
        error: `Failed to fetch usage: ${error instanceof Error ? error.message : 'Unknown error'}`
      },
      { status: 502 }
    )
  }
}

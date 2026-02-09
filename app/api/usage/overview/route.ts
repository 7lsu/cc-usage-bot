import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/usage/overview - Get per-account usage trend data
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const hours = parseInt(searchParams.get("hours") ?? "24", 10);

  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const logs = await prisma.usageLog.findMany({
    where: {
      timestamp: { gte: since },
    },
    orderBy: { timestamp: "asc" },
    include: {
      account: {
        select: { id: true, name: true },
      },
    },
  });

  // Group logs by rounded timestamp (10-minute intervals)
  const grouped = new Map<
    string,
    Map<string, number> // accountName -> fiveHourUtilization
  >();

  const accountNames = new Set<string>();

  for (const log of logs) {
    const ts = new Date(log.timestamp);
    ts.setMinutes(Math.floor(ts.getMinutes() / 10) * 10, 0, 0);
    const key = ts.toISOString();

    if (!grouped.has(key)) {
      grouped.set(key, new Map());
    }

    const bucket = grouped.get(key)!;
    accountNames.add(log.account.name);
    // Keep latest value per account per bucket
    bucket.set(log.account.name, log.fiveHourUtilization);
  }

  // Build flat array: { timestamp, accountA: val, accountB: val, ... }
  const data = Array.from(grouped.entries()).map(([timestamp, accounts]) => {
    const entry: Record<string, string | number> = { timestamp };
    for (const name of accountNames) {
      const val = accounts.get(name);
      if (val !== undefined) entry[name] = val;
    }
    return entry;
  });

  return NextResponse.json({
    accounts: Array.from(accountNames),
    data,
  });
}

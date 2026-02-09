import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/accounts/[id]/usage - Get usage history for an account
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const accountId = parseInt(id, 10);

  if (isNaN(accountId)) {
    return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const hours = parseInt(searchParams.get("hours") ?? "24", 10);

  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const logs = await prisma.usageLog.findMany({
    where: {
      accountId,
      timestamp: { gte: since },
    },
    orderBy: { timestamp: "asc" },
    select: {
      fiveHourUtilization: true,
      sevenDayUtilization: true,
      fiveHourResetsAt: true,
      sevenDayResetsAt: true,
      timestamp: true,
    },
  });

  return NextResponse.json(logs);
}

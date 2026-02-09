import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { extractUuidFromHeaders } from "@/lib/claude-api";

// GET /api/accounts - List all accounts with latest usage
export async function GET() {
  const accounts = await prisma.account.findMany({
    select: {
      id: true,
      uuid: true,
      name: true,
      note: true,
      status: true,
      proxy: true,
      createdAt: true,
      updatedAt: true,
      usageLogs: {
        orderBy: { timestamp: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const result = accounts.map((account) => {
    const latestLog = account.usageLogs[0] ?? null;
    return {
      id: account.id,
      uuid: account.uuid,
      name: account.name,
      note: account.note,
      status: account.status,
      proxy: account.proxy,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
      latestUsage: latestLog
        ? {
            fiveHourUtilization: latestLog.fiveHourUtilization,
            sevenDayUtilization: latestLog.sevenDayUtilization,
            fiveHourResetsAt: latestLog.fiveHourResetsAt,
            sevenDayResetsAt: latestLog.sevenDayResetsAt,
            timestamp: latestLog.timestamp,
          }
        : null,
    };
  });

  return NextResponse.json(result);
}

// POST /api/accounts - Create a new account
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, note, headers, proxy } = body;

    if (!name || !headers) {
      return NextResponse.json(
        { error: "name and headers are required" },
        { status: 400 }
      );
    }

    // Auto-extract UUID from cookie's lastActiveOrg
    const uuid = extractUuidFromHeaders(headers);
    if (!uuid) {
      return NextResponse.json(
        {
          error:
            "Could not extract lastActiveOrg from cookie. Make sure headers JSON contains a cookie with lastActiveOrg.",
        },
        { status: 400 }
      );
    }

    const account = await prisma.account.create({
      data: {
        uuid,
        name,
        note: note ?? "",
        headers,
        proxy: proxy ?? "",
      },
    });

    return NextResponse.json(account, { status: 201 });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Unique constraint")
    ) {
      return NextResponse.json(
        { error: "An account with this UUID already exists" },
        { status: 409 }
      );
    }
    throw error;
  }
}

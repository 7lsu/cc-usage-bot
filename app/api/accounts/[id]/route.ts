import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { extractUuidFromHeaders } from "@/lib/claude-api";

// PUT /api/accounts/[id] - Update an account
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const accountId = parseInt(id, 10);

  if (isNaN(accountId)) {
    return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
  }

  const body = await request.json();
  const { name, note, headers, proxy, status } = body;

  const updateData: Record<string, unknown> = {};
  if (name !== undefined) updateData.name = name;
  if (note !== undefined) updateData.note = note;
  if (proxy !== undefined) updateData.proxy = proxy;
  if (status !== undefined) updateData.status = status;

  // If headers changed, re-extract UUID
  if (headers !== undefined) {
    updateData.headers = headers;
    const uuid = extractUuidFromHeaders(headers);
    if (!uuid) {
      return NextResponse.json(
        {
          error:
            "Could not extract lastActiveOrg from cookie in the provided headers.",
        },
        { status: 400 }
      );
    }
    updateData.uuid = uuid;
  }

  try {
    const account = await prisma.account.update({
      where: { id: accountId },
      data: updateData,
    });

    return NextResponse.json(account);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Record to update not found")
    ) {
      return NextResponse.json(
        { error: "Account not found" },
        { status: 404 }
      );
    }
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

// DELETE /api/accounts/[id] - Delete an account
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const accountId = parseInt(id, 10);

  if (isNaN(accountId)) {
    return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
  }

  try {
    await prisma.account.delete({
      where: { id: accountId },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }
}

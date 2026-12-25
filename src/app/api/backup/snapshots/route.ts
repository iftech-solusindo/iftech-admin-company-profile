import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { listSnapshots, saveSnapshot, SNAPSHOTS_KEPT } from "@/lib/maintenance";
import { prisma } from "@/lib/prisma";

export const GET = adminRoute(
  async () => {
    const [snapshots, lastFull] = await Promise.all([
      listSnapshots(),
      prisma.activityLog.findFirst({
        where: { action: "BACKUP" },
        orderBy: { id: "desc" },
      }),
    ]);
    return {
      snapshots,
      kept: SNAPSHOTS_KEPT,
      lastFull: lastFull?.createdAt ?? null,
    };
  },
  { superAdmin: true },
);

export const POST = adminRoute(
  async ({ admin }) => {
    const name = await saveSnapshot(admin.username);
    return NextResponse.json({ success: true, name }, { status: 201 });
  },
  { superAdmin: true },
);

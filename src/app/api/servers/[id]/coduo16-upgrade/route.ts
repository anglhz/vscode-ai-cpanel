import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { isLocalNode } from "@/lib/node-client";
import { prisma } from "@/lib/prisma";
import { canAccessServer } from "@/lib/rbac";
import { serializeServerWithEffectiveExecStart } from "@/lib/serializers";
import { upgradeCodUoServerTo16 } from "@/lib/systemd";

function canUpgradeCodUo16(role: string) {
  return role === "ADMIN" || role === "STARTUP_USER";
}

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await context.params;

  if (!canUpgradeCodUo16(user.role)) {
    return NextResponse.json({ error: "Only admins and startup users can enable UOx RC7." }, { status: 403 });
  }

  if (!(await canAccessServer(user, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const server = await prisma.gameServer.findUnique({
    where: { id },
    include: { assignedUsers: true, node: true },
  });

  if (!server) {
    return NextResponse.json({ error: "Server not found." }, { status: 404 });
  }

  if (!isLocalNode(server.node)) {
    return NextResponse.json({ error: "UOx RC7 currently supports local servers only." }, { status: 400 });
  }

  try {
    const upgraded = await upgradeCodUoServerTo16(server.systemdServiceName, server.execStart);
    const updated = await prisma.gameServer.update({
      where: { id },
      data: { execStart: upgraded.execStart },
      include: { assignedUsers: true, node: true },
    });

    return NextResponse.json({
      server: await serializeServerWithEffectiveExecStart(updated, user.role),
      serverDirectory: upgraded.serverDirectory,
      skipped: upgraded.skipped,
    });
  } catch (error) {
    console.error("[coduo16-upgrade] Failed to enable UOx", {
      serverId: id,
      serviceName: server.systemdServiceName,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not enable UOx RC7." },
      { status: 500 },
    );
  }
}

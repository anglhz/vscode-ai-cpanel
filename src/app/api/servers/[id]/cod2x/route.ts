import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { isLocalNode } from "@/lib/node-client";
import { prisma } from "@/lib/prisma";
import { canAccessServer } from "@/lib/rbac";
import { setCod2xVersion } from "@/lib/systemd";

const requestSchema = z.object({ enabled: z.boolean() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await context.params;
  if ((user.role !== "ADMIN" && user.role !== "STARTUP_USER") || !(await canAccessServer(user, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid CoD2x setting." }, { status: 400 });

  const server = await prisma.gameServer.findUnique({ where: { id }, include: { node: true } });
  if (!server) return NextResponse.json({ error: "Server not found." }, { status: 404 });
  if (!isLocalNode(server.node)) {
    return NextResponse.json({ error: "CoD2x toggles currently support local servers only." }, { status: 400 });
  }

  try {
    const execStart = await setCod2xVersion(server.systemdServiceName, server.execStart, parsed.data.enabled);
    await prisma.gameServer.update({ where: { id }, data: { execStart } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not change the CoD2x startup setting.";
    console.error("[cod2x] Startup update failed", { id, serviceName: server.systemdServiceName, message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

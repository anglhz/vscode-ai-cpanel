import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth";
import { isLocalNode, remoteDeleteServer } from "@/lib/node-client";
import { prisma } from "@/lib/prisma";
import { canAccessServer } from "@/lib/rbac";
import { serializeServerWithEffectiveExecStart } from "@/lib/serializers";
import { composeExecStartFromExisting } from "@/lib/exec-start";
import { isCod1Version16ExecStart } from "@/lib/cod1-version";
import { isCodUo16ExecStart } from "@/lib/coduo-version";
import {
  applySystemdExecStart,
  deleteProvisionedServerDirectory,
  getEffectiveSystemdExecStart,
} from "@/lib/systemd";

const execStartSchema = z.string().min(1).max(1000).refine((value) => !/[\r\n]/.test(value), {
  message: "ExecStart must be a single line.",
});
const startupValueSchema = z.string().max(200).refine((value) => !/[\r\n"]/.test(value), {
  message: "Startup values must be single-line values without quotes.",
});
const extraParametersSchema = z.string().max(500).refine((value) => !/[\r\n]/.test(value), {
  message: "Extra parameters must be a single line.",
});

const serverSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(2),
  systemdServiceName: z.string().regex(/^[a-zA-Z0-9_.@:-]+\.service$/),
  execStart: execStartSchema,
});

const fullStartupUserServerSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(2),
  execStart: execStartSchema,
});

const userServerSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(2),
  fsGame: startupValueSchema,
  punkbuster: z.boolean(),
  configFile: startupValueSchema,
  rconPassword: z.string().max(128).refine((value) => !/[\r\n]/.test(value), {
    message: "RCON password must be a single line.",
  }),
  extraParameters: extraParametersSchema,
});

function isVoiceServer(serviceName: string) {
  return serviceName.startsWith("ts3-");
}

function canEditFullStartup(role: string) {
  return role === "ADMIN" || role === "STARTUP_USER";
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await context.params;
  const body = await request.json();

  if (!(await canAccessServer(user, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed =
    user.role === "ADMIN"
      ? serverSchema.safeParse(body)
      : user.role === "STARTUP_USER"
        ? fullStartupUserServerSchema.safeParse(body)
        : userServerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid server payload." }, { status: 400 });
  }

  const existingServer = await prisma.gameServer.findUnique({ where: { id } });

  if (!existingServer) {
    return NextResponse.json({ error: "Server not found." }, { status: 404 });
  }

  let data;
  let targetServiceName = existingServer.systemdServiceName;
  let targetExecStart = existingServer.execStart;
  const voiceServer = isVoiceServer(existingServer.systemdServiceName);
  const effectiveExecStart = voiceServer
    ? existingServer.execStart
    : await getEffectiveSystemdExecStart(existingServer.systemdServiceName, existingServer.execStart);
  let shouldApplyExecStart = !voiceServer;

  if (user.role === "ADMIN") {
    const adminParsed = serverSchema.parse(body);
    data = voiceServer
      ? {
          name: adminParsed.name,
          description: adminParsed.description,
          systemdServiceName: adminParsed.systemdServiceName,
        }
      : adminParsed;
    targetServiceName = adminParsed.systemdServiceName;
    targetExecStart = voiceServer ? existingServer.execStart : adminParsed.execStart;
  } else if (canEditFullStartup(user.role)) {
    const fullStartupParsed = fullStartupUserServerSchema.parse(body);
    targetExecStart = voiceServer ? existingServer.execStart : fullStartupParsed.execStart;
    data = voiceServer
      ? {
          name: fullStartupParsed.name,
          description: fullStartupParsed.description,
        }
      : {
          name: fullStartupParsed.name,
          description: fullStartupParsed.description,
          execStart: targetExecStart,
        };
  } else {
    const userParsed = userServerSchema.parse(body);
    const cod1Version16 = !voiceServer && isCod1Version16ExecStart(effectiveExecStart);
    const codUoVersion16 = !voiceServer && isCodUo16ExecStart(effectiveExecStart);
    const startupSettings = codUoVersion16 ? { ...userParsed, punkbuster: false } : userParsed;

    shouldApplyExecStart = !voiceServer && !cod1Version16;
    targetExecStart = shouldApplyExecStart
      ? composeExecStartFromExisting(
          effectiveExecStart,
          existingServer.systemdServiceName,
          startupSettings,
          existingServer,
        )
      : existingServer.execStart;

    data = voiceServer || cod1Version16
      ? {
          name: userParsed.name,
          description: userParsed.description,
        }
      : {
          name: userParsed.name,
          description: userParsed.description,
          fsGame: userParsed.fsGame,
          punkbuster: startupSettings.punkbuster,
          configFile: userParsed.configFile,
          rconPassword: userParsed.rconPassword,
          extraParameters: userParsed.extraParameters,
          execStart: targetExecStart,
        };
  }

  if (shouldApplyExecStart) {
    await applySystemdExecStart(targetServiceName, targetExecStart);
  }

  const server = await prisma.gameServer.update({
    where: { id },
    data,
    include: { assignedUsers: true },
  });

  return NextResponse.json({ server: await serializeServerWithEffectiveExecStart(server, user.role) });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await context.params;
  const server = await prisma.gameServer.findUnique({
    where: { id },
    include: { node: true },
  });

  if (!server) {
    return NextResponse.json({ error: "Server not found." }, { status: 404 });
  }

  try {
    if (!server.node || isLocalNode(server.node)) {
      await deleteProvisionedServerDirectory(server.systemdServiceName, server.execStart);
    } else {
      await remoteDeleteServer(server.node, server.systemdServiceName, server.execStart);
    }
  } catch (error) {
    console.error("[server-delete] Host cleanup failed", { id, serviceName: server.systemdServiceName, error });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not delete server directory." },
      { status: 500 },
    );
  }

  try {
    await prisma.gameServer.delete({ where: { id } });
  } catch (error) {
    console.error("[server-delete] Database deletion failed", { id, serviceName: server.systemdServiceName, error });
    return NextResponse.json(
      { error: "Could not remove the server from the database. Check the panel service logs before retrying." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}

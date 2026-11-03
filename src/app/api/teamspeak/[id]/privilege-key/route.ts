import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createTeamSpeakPrivilegeKey } from "@/lib/teamspeak-admin";

const SERVER_ADMIN_GROUP_ID = "6";

const keySchema = z.object({
  description: z.string().max(120).optional().default("Created from Intuitive Gamepanel"),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await context.params;

  const parsed = keySchema.safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid privilege key request." }, { status: 400 });
  }

  const server = await prisma.teamSpeakServer.findUnique({ where: { id } });

  if (!server) {
    return NextResponse.json({ error: "TeamSpeak server not found." }, { status: 404 });
  }

  try {
    const result = await createTeamSpeakPrivilegeKey(server, {
      groupId: SERVER_ADMIN_GROUP_ID,
      description: parsed.data.description || "Created from Intuitive Gamepanel",
    });

    if (!result.token) {
      throw new Error("TeamSpeak accepted the request but did not return a privilege key.");
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("TeamSpeak Server Admin privilege key creation failed", {
      teamspeakId: id,
      host: server.host,
      queryPort: server.queryPort,
      voicePort: server.voicePort,
      error: error instanceof Error ? error.message : String(error),
    });

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create privilege key." },
      { status: 502 },
    );
  }
}

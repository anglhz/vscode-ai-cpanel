import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createTeamSpeakPrivilegeKey, getTeamSpeakServerGroups } from "@/lib/teamspeak-admin";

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
    const { groups } = await getTeamSpeakServerGroups(server);
    const serverAdminGroup =
      groups.find((group) => group.name.trim().toLowerCase() === "server admin") ??
      groups.find((group) => group.id === "6");

    if (!serverAdminGroup) {
      return NextResponse.json(
        { error: "The Server Admin group could not be found on this TeamSpeak server." },
        { status: 409 },
      );
    }

    return NextResponse.json(await createTeamSpeakPrivilegeKey(server, {
      groupId: serverAdminGroup.id,
      description: parsed.data.description || "Created from Intuitive Gamepanel",
    }));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create privilege key." },
      { status: 502 },
    );
  }
}

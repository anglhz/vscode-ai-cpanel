import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const teamspeakSchema = z.object({
  name: z.string().min(2),
  description: z.string().max(300).optional().default(""),
  host: z.string().min(2),
  queryPort: z.coerce.number().int().min(1).max(65535).default(10011),
  voicePort: z.coerce.number().int().min(1).max(65535).default(9987),
  apiKey: z.string().optional().default(""),
  queryUsername: z.string().optional().default(""),
  queryPassword: z.string().optional().default(""),
}).refine((value) => value.apiKey || (value.queryUsername && value.queryPassword), {
  message: "API key or ServerQuery login is required.",
});

function serializeTeamSpeak(server: {
  id: string;
  name: string;
  description: string;
  host: string;
  queryPort: number;
  voicePort: number;
  apiKey: string;
  queryUsername: string;
  queryPassword: string;
}) {
  return {
    id: server.id,
    name: server.name,
    description: server.description,
    host: server.host,
    queryPort: server.queryPort,
    voicePort: server.voicePort,
    hasApiKey: Boolean(server.apiKey),
    hasQueryPassword: Boolean(server.queryPassword),
    queryUsername: server.queryUsername,
  };
}

export async function GET() {
  await requireAdmin();
  const servers = await prisma.teamSpeakServer.findMany({
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ servers: servers.map(serializeTeamSpeak) });
}

export async function POST(request: Request) {
  await requireAdmin();
  const parsed = teamspeakSchema.safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid TeamSpeak payload." }, { status: 400 });
  }

  const server = await prisma.teamSpeakServer.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      host: parsed.data.host,
      queryPort: parsed.data.queryPort,
      voicePort: parsed.data.voicePort,
      apiKey: parsed.data.apiKey,
      queryUsername: parsed.data.queryUsername,
      queryPassword: parsed.data.queryPassword,
    },
  });

  return NextResponse.json({ server: serializeTeamSpeak(server) }, { status: 201 });
}

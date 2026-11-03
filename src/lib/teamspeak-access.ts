import type { SessionUser } from "@/lib/auth";

export async function canAccessTeamSpeak(user: SessionUser, teamspeakId: string) {
  void teamspeakId;
  return user.role === "ADMIN";
}

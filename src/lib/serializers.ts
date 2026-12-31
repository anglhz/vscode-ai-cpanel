import { getExecStartBase, getExecStartExtra } from "@/lib/exec-start";
import { isCod1Version16ExecStart } from "@/lib/cod1-version";
import { isCod2xExecStart } from "@/lib/cod2-version";
import { isCodUo16ExecStart } from "@/lib/coduo-version";
import { getEffectiveSystemdExecStart } from "@/lib/systemd";

type ServerWithAccess = {
  id: string;
  name: string;
  description: string;
  systemdServiceName: string;
  execStart: string;
  fsGame: string;
  punkbuster: boolean;
  configFile: string;
  rconPassword: string;
  extraParameters: string;
  status: string;
  displayOrder: number;
  node?: {
    id: string;
    name: string;
    publicIp: string;
    isLocal: boolean;
  } | null;
  assignedUsers?: { userId: string }[];
};

function getServerGameVersion(serviceName: string, execStart: string) {
  if (serviceName.startsWith("cod1-")) {
    return isCod1Version16ExecStart(execStart) ? "1.6" : "1.5";
  }

  if (serviceName.startsWith("coduo-")) {
    return isCodUo16ExecStart(execStart) ? "1.51 + UOx" : "1.51";
  }

  if (serviceName.startsWith("cod2-")) {
    return isCod2xExecStart(execStart) ? "CoD2x" : "1.3";
  }

  if (serviceName.startsWith("cod4-")) {
    return /\/cod4x18_dedrun(?:\s|$)/.test(execStart) ? "CoD4x" : "1.7";
  }

  if (serviceName.startsWith("ts3-")) {
    return "3";
  }

  return "Custom";
}

export function serializeServer(server: ServerWithAccess, role?: string) {
  return serializeServerWithExecStart(server, server.execStart, role);
}

export async function serializeServerWithEffectiveExecStart(server: ServerWithAccess, role?: string) {
  return serializeServerWithExecStart(
    server,
    await getEffectiveSystemdExecStart(server.systemdServiceName, server.execStart),
    role,
  );
}

function serializeServerWithExecStart(server: ServerWithAccess, execStart: string, role?: string) {
  const addressPort =
    execStart.match(/\+set\s+net_port\s+(\d+)/)?.[1] ??
    execStart.match(/default_voice_port=(\d+)/)?.[1] ??
    server.systemdServiceName.match(/^[a-zA-Z0-9_-]+-(\d+)\.service$/)?.[1] ??
    null;

  return {
    id: server.id,
    name: server.name,
    description: server.description,
    status: server.status,
    displayOrder: server.displayOrder,
    addressPort,
    gameVersion: getServerGameVersion(server.systemdServiceName, execStart),
    node: server.node
      ? {
          id: server.node.id,
          name: server.node.name,
          publicIp: server.node.publicIp,
          isLocal: server.node.isLocal,
        }
      : null,
    systemdServiceName: role === "ADMIN" ? server.systemdServiceName : undefined,
    execStart,
    execStartBase: getExecStartBase(server.systemdServiceName),
    execStartExtra: getExecStartExtra(execStart, server.systemdServiceName),
    startupSettings: {
      fsGame: server.fsGame,
      punkbuster: server.punkbuster,
      configFile: server.configFile,
      rconPassword: server.rconPassword,
      extraParameters: server.extraParameters,
    },
    assignedUserIds: server.assignedUsers?.map((access) => access.userId) ?? [],
  };
}

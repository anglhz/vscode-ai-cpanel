import { spawn } from "node:child_process";
import dgram from "node:dgram";
import { GAMEPANEL_HOST_HELPER } from "@/lib/game-profiles";

const SERVICE_NAME_PATTERN = /^[a-zA-Z0-9_.@:-]+\.service$/;
const SUDO_JOURNALCTL = "/usr/bin/journalctl";

function assertSafeServiceName(serviceName: string) {
  if (!SERVICE_NAME_PATTERN.test(serviceName)) {
    throw new Error("Invalid systemd service name.");
  }
}

export function streamSystemdLogs(serviceName: string, signal: AbortSignal) {
  assertSafeServiceName(serviceName);

  const encoder = new TextEncoder();
  const cod4Port = /^cod4-(\d+)\.service$/.exec(serviceName)?.[1];
  const args = cod4Port
    ? [GAMEPANEL_HOST_HELPER, "logs", cod4Port]
    : [SUDO_JOURNALCTL, "-u", serviceName, "-n", "200", "-f", "--no-pager", "-o", "short-iso"];
  let cancelStream: (() => void) | undefined;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      const journalctl = spawn(
        "sudo",
        ["-n", ...args],
        {
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: true,
        },
      );
      const stdout = journalctl.stdout.setEncoding("utf8");
      const stderr = journalctl.stderr.setEncoding("utf8");
      let finished = false;
      let pending = "";

      const send = (event: string, payload: unknown) => {
        if (!finished) controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`));
      };

      const keepAlive = () => {
        if (!finished) controller.enqueue(encoder.encode(": keep-alive\n\n"));
      };
      const heartbeat = setInterval(keepAlive, 15_000);

      const finish = (cancelled = false) => {
        if (finished) return;
        finished = true;
        clearInterval(heartbeat);
        signal.removeEventListener("abort", abort);
        if (!cancelled) controller.close();
      };
      const stop = (cancelled = false) => {
        finish(cancelled);
        if (journalctl.exitCode === null && !journalctl.killed) journalctl.kill("SIGTERM");
      };
      const abort = () => stop();
      cancelStream = () => stop(true);

      signal.addEventListener("abort", abort, { once: true });

      stdout.on("data", (chunk) => {
        const lines = (pending + chunk).split(/\r?\n/);
        pending = lines.pop() ?? "";
        for (const line of lines) {
          if (line.trim()) {
            send("log", { line });
          }
        }
      });

      stderr.on("data", (chunk) => {
        const message = chunk.toString().trim();
        if (message) {
          send("console-error", { message });
        }
      });

      journalctl.on("error", (error) => {
        send("console-error", { message: error.message });
        finish();
      });

      journalctl.on("close", (code) => {
        if (pending.trim()) send("log", { line: pending });
        send("close", { code });
        finish();
      });

      if (signal.aborted) abort();
      else keepAlive();
    },
    cancel() {
      cancelStream?.();
    },
  });
}

export function sendCodRcon({
  host,
  port,
  password,
  command,
}: {
  host: string;
  port: number;
  password: string;
  command: string;
}) {
  return new Promise<string>((resolve, reject) => {
    const trimmedCommand = command.trim();

    if (!trimmedCommand || /[\r\n]/.test(trimmedCommand) || trimmedCommand.length > 200) {
      reject(new Error("RCON command must be a single line under 200 characters."));
      return;
    }

    if (!password.trim()) {
      reject(new Error("This server does not have an RCON password configured in the panel."));
      return;
    }

    const socket = dgram.createSocket("udp4");
    const header = Buffer.from([255, 255, 255, 255]);
    const packet = Buffer.concat([header, Buffer.from(`rcon ${password} ${trimmedCommand}`, "latin1")]);
    const responses: string[] = [];
    let responseTimer: ReturnType<typeof setTimeout> | undefined;
    let finished = false;
    const timeout = setTimeout(() => finish(new Error("RCON request timed out.")), 5_000);

    function finish(error?: Error) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      clearTimeout(responseTimer);
      socket.close();
      if (error) reject(error);
      else resolve(responses.filter(Boolean).join("\n") || "RCON command sent.");
    }

    socket.on("message", (message) => {
      if (!message.subarray(0, header.length).equals(header)) return;
      const output = message.subarray(header.length).toString("utf8").replace(/^print(?:\r?\n|$)/, "").trim();
      if (/^(?:bad rcon|invalid rcon password|no rconpassword set)/i.test(output)) {
        finish(new Error("The game server rejected the RCON password. Check the running server's RCON setting."));
        return;
      }
      responses.push(output);
      clearTimeout(responseTimer);
      responseTimer = setTimeout(() => finish(), 150);
    });

    socket.on("error", finish);
    socket.send(packet, port, host, (error) => {
      if (error) finish(error);
    });
  });
}

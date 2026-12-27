export const CODUO16_PRELOAD = "LD_PRELOAD=./coduoplus_sv.so";

export function isCodUo16ExecStart(execStart: string) {
  return /(?:^|\s)LD_PRELOAD=\.\/coduoplus_sv\.so(?:\s|$)/.test(execStart);
}

export function buildCodUo16ExecStart(execStart: string, binaryPath: string) {
  const existingArguments = getExecStartArguments(execStart, binaryPath);
  const configMatches = [...existingArguments.matchAll(/(?:^|\s)\+exec\s+("[^"]*"|\S+)/gi)];
  const configFile = configMatches.at(-1)?.[1] ?? "";
  const hasMapRotate = /(?:^|\s)\+map_rotate(?:\s|$)/i.test(existingArguments);
  const preservedArguments = withoutCodUoHunkMegs(existingArguments)
    .replace(/(?:^|\s)\+set\s+sv_punkbuster\s+(?:"[^"]*"|\S+)/gi, " ")
    .replace(/(?:^|\s)\+exec\s+(?:"[^"]*"|\S+)/gi, " ")
    .replace(/(?:^|\s)\+map_rotate(?=\s|$)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const parts = [
    `/usr/bin/env ${CODUO16_PRELOAD} ${binaryPath}`,
    "+set com_hunkMegs 256",
    "+set sv_punkbuster 0",
  ];

  if (preservedArguments) {
    parts.push(preservedArguments);
  }

  if (configFile) {
    parts.push(`+exec ${configFile}`);
  }

  if (hasMapRotate) {
    parts.push("+map_rotate");
  }

  return parts.join(" ");
}

export function buildCodUo151ExecStart(execStart: string, binaryPath: string) {
  const preservedArguments = withoutCodUoHunkMegs(getExecStartArguments(execStart, binaryPath));

  return `${binaryPath}${preservedArguments ? ` ${preservedArguments}` : ""}`;
}

function getExecStartArguments(execStart: string, binaryPath: string) {
  const binaryIndex = execStart.indexOf(binaryPath);

  if (binaryIndex < 0) {
    throw new Error("Could not find the game server binary in ExecStart.");
  }

  return execStart.slice(binaryIndex + binaryPath.length).trim();
}

function withoutCodUoHunkMegs(argumentsValue: string) {
  return argumentsValue
    .replace(/(?:^|\s)\+set\s+com_hunkMegs\s+(?:"[^"]*"|\S+)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

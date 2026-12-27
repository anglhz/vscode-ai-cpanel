export const CODUO16_PRELOAD = "LD_PRELOAD=./coduoplus_sv.so";

export function isCodUo16ExecStart(execStart: string) {
  return /(?:^|\s)LD_PRELOAD=\.\/coduoplus_sv\.so(?:\s|$)/.test(execStart);
}

export function buildCodUo16ExecStart(execStart: string, binaryPath: string) {
  const preservedArguments = withoutCodUoHunkMegs(getExecStartArguments(execStart, binaryPath));

  return `/usr/bin/env ${CODUO16_PRELOAD} ${binaryPath} +set com_hunkMegs 256${preservedArguments ? ` ${preservedArguments}` : ""}`;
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

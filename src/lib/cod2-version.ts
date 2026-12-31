const COD2X_PREFIX = "/usr/bin/env LD_PRELOAD=./libCoD2x.so ";

export function isCod2xExecStart(execStart: string) {
  return execStart.startsWith(COD2X_PREFIX);
}

export function buildCod2ExecStart(execStart: string, binaryPath: string, enabled: boolean) {
  const command = isCod2xExecStart(execStart) ? execStart.slice(COD2X_PREFIX.length) : execStart;
  if (command !== binaryPath && !command.startsWith(`${binaryPath} `)) {
    throw new Error("CoD2x requires a direct cod2_lnxded startup command in the instance directory.");
  }
  return enabled ? COD2X_PREFIX + command : command;
}

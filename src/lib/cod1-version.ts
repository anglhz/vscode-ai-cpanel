export function isCod1Version16ExecStart(execStart: string) {
  return /\/cod16\/start\.sh(?:\s|$)/.test(execStart);
}

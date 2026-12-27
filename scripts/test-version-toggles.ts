import assert from "node:assert/strict";
import { isCod1Version16ExecStart } from "../src/lib/cod1-version";
import {
  buildCodUo151ExecStart,
  buildCodUo16ExecStart,
  isCodUo16ExecStart,
} from "../src/lib/coduo-version";
import { composeExecStartFromExisting } from "../src/lib/exec-start";

const binaryPath = "/opt/game-servers/unitedbase/coduo/28801/coduo_lnxded";
const vanilla = `${binaryPath} +set fs_homepath /opt/game-servers/unitedbase/coduo/28801 +set fs_basepath /opt/game-servers/unitedbase/coduo/28801 +set dedicated 2 +set net_port 28801 +set sv_maxclients 16 +exec server_config.cfg +map_rotate +set sv_punkbuster 1 +exec server_config.cfg +set rconpassword unitedbase`;
const upgraded = buildCodUo16ExecStart(vanilla, binaryPath);

assert.equal(isCod1Version16ExecStart("/opt/game-servers/mcfly/cod1/28901/cod16/start.sh"), true);
assert.equal(isCod1Version16ExecStart("/opt/game-servers/mcfly/cod1/28901/cod_lnxded"), false);
assert.equal(isCodUo16ExecStart(upgraded), true);
assert.equal((upgraded.match(/LD_PRELOAD=\.\/coduoplus_sv\.so/g) ?? []).length, 1);
assert.equal((upgraded.match(/\+set com_hunkMegs 256/g) ?? []).length, 1);
assert.equal((upgraded.match(/\+set sv_punkbuster 0/g) ?? []).length, 1);
assert.equal((upgraded.match(/\+exec server_config\.cfg/g) ?? []).length, 1);
assert.equal((upgraded.match(/\+map_rotate/g) ?? []).length, 1);
assert.equal(upgraded.endsWith("+map_rotate"), true);
assert.equal(upgraded.includes("+set sv_punkbuster 1"), false);

const upgradedAgain = buildCodUo16ExecStart(upgraded, binaryPath);

assert.equal(upgradedAgain, upgraded);

const legacyDowngrade = buildCodUo151ExecStart(upgraded, binaryPath);

assert.equal(isCodUo16ExecStart(legacyDowngrade), false);
assert.equal(legacyDowngrade.startsWith(binaryPath), true);
assert.equal(legacyDowngrade.includes("com_hunkMegs"), false);

const repairedUox = composeExecStartFromExisting(
  `/usr/bin/env LD_PRELOAD=./coduoplus_sv.so ${binaryPath} +set dedicated 2 +set net_port 28801`,
  "coduo-28801.service",
  { punkbuster: false },
);

assert.equal(
  repairedUox.includes("+set fs_homepath /opt/game-servers/unitedbase/coduo/28801"),
  true,
);
assert.equal(
  repairedUox.includes("+set fs_basepath /opt/game-servers/unitedbase/coduo/28801"),
  true,
);
assert.equal(repairedUox.includes("+set fs_homepath /usr/bin"), false);

console.log("Version toggle command tests passed.");

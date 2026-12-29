import assert from "node:assert/strict";
import { isCod1Version16ExecStart } from "../src/lib/cod1-version";
import {
  buildCodUo151ExecStart,
  buildCodUo16ExecStart,
  isCodUo16ExecStart,
} from "../src/lib/coduo-version";
import { composeExecStartFromExisting } from "../src/lib/exec-start";
import { buildProvisionedServerConfig } from "../src/lib/systemd";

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

const cod4x = buildProvisionedServerConfig({
  name: "CoD4x Test",
  ownerFolder: "sftp_anglhz",
  game: "cod4",
  port: 28802,
  maxClients: 32,
  binaryName: "cod4x18_dedrun",
});

assert.equal(cod4x.serviceName, "cod4-28802.service");
assert.equal(cod4x.workingDirectory, cod4x.serverDir);
assert.ok(cod4x.serviceContent.includes("\nUser=sftp_anglhz\n"));
assert.ok(cod4x.execStart.startsWith(`${cod4x.serverDir}/cod4x18_dedrun `));
assert.ok(cod4x.execStart.includes(`+set fs_homepath ${cod4x.serverDir} +set fs_basepath ${cod4x.serverDir}`));
assert.ok(cod4x.execStart.includes("+set net_port 28802 +set sv_maxclients 32"));
assert.ok(cod4x.execStart.endsWith("+exec cod4server.cfg +map mp_crossfire"));
assert.ok(!cod4x.execStart.includes("+map_rotate"));

const savedCod4x = composeExecStartFromExisting(cod4x.execStart, cod4x.serviceName, {
  configFile: "cod4server.cfg",
  extraParameters: "+set g_gametype sd",
});
assert.ok(savedCod4x.endsWith("+exec cod4server.cfg +set g_gametype sd +map mp_crossfire"));
assert.equal(savedCod4x.match(/\+map mp_crossfire/g)?.length, 1);

console.log("Version toggle and CoD4x startup command tests passed.");

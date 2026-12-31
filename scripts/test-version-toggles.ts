import assert from "node:assert/strict";
import dgram from "node:dgram";
import { once } from "node:events";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isCod1Version16ExecStart } from "../src/lib/cod1-version";
import { buildCod2ExecStart, isCod2xExecStart } from "../src/lib/cod2-version";
import {
  buildCodUo151ExecStart,
  buildCodUo16ExecStart,
  isCodUo16ExecStart,
} from "../src/lib/coduo-version";
import { composeExecStart, composeExecStartFromExisting, getRconPasswordFromExecStart } from "../src/lib/exec-start";
import { buildProvisionedServerConfig, deleteProvisionedServerDirectory, provisionSystemdServer } from "../src/lib/systemd";
import { sendCodRcon } from "../src/lib/server-console";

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

const cod2Binary = "/opt/game-servers/sftp_anglhz/cod2/28803/cod2_lnxded";
const cod2Base = `${cod2Binary} +set net_port 28803 +exec server_config.cfg +map mp_toujane`;
const cod2x = buildCod2ExecStart(cod2Base, cod2Binary, true);
assert.equal(cod2x, `/usr/bin/env LD_PRELOAD=./libCoD2x.so ${cod2Base}`);
assert.equal(isCod2xExecStart(cod2x), true);
assert.equal(buildCod2ExecStart(cod2x, cod2Binary, true), cod2x);
assert.equal(buildCod2ExecStart(cod2x, cod2Binary, false), cod2Base);
assert.throws(() => buildCod2ExecStart(`/usr/bin/env LD_PRELOAD=other.so ${cod2Base}`, cod2Binary, false));
const cod2Saved = composeExecStartFromExisting(
  `${cod2x} +set rconpassword old +set rcon_password older`,
  "cod2-28803.service",
  { configFile: "server_config.cfg", rconPassword: "test-password" },
);
assert.equal(isCod2xExecStart(cod2Saved), true);
assert.equal(cod2Saved.match(/\+set rcon_?password/gi)?.length, 1);
assert.equal(getRconPasswordFromExecStart(cod2Saved, "cod2-28803.service"), "test-password");
assert.ok(cod2Saved.endsWith('+exec server_config.cfg +set rcon_password "test-password" +map mp_toujane'));
assert.equal(getRconPasswordFromExecStart('+set rcon_password "example-password"', "cod2-28803.service"), "example-password");
assert.equal(getRconPasswordFromExecStart("+set rconpassword old", "cod2-28803.service"), undefined);

const cod4xInput = {
  name: "CoD4x Test",
  ownerFolder: "sftp_anglhz",
  game: "cod4",
  port: 28802,
  maxClients: 32,
  binaryName: "cod4x18_dedrun",
};
const cod4x = buildProvisionedServerConfig(cod4xInput);

assert.equal(cod4x.serviceName, "cod4-28802.service");
assert.equal(cod4x.workingDirectory, cod4x.serverDir);
assert.ok(cod4x.serviceContent.includes("\nType=exec\n"));
assert.ok(cod4x.serviceContent.includes("\nUser=sftp_anglhz\n"));
assert.ok(cod4x.serviceContent.includes(`\nExecStart=${cod4x.execStart}\n`));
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

const cod4xWithRcon = composeExecStartFromExisting(
  cod4x.execStart.replace("+map mp_crossfire", '+set rconpassword "old" +set rcon_password "older" +map mp_crossfire'),
  cod4x.serviceName,
  { configFile: "cod4server.cfg", rconPassword: "example-password" },
);
assert.ok(cod4xWithRcon.endsWith('+exec cod4server.cfg +set rcon_password "example-password" +map mp_crossfire'));
assert.equal(cod4xWithRcon.match(/\+set rcon_?password/gi)?.length, 1);
assert.equal(getRconPasswordFromExecStart(cod4xWithRcon, cod4x.serviceName), "example-password");
assert.equal(getRconPasswordFromExecStart('+set RCON_PASSWORD first +set rcon_password ""', cod4x.serviceName), "");
assert.equal(getRconPasswordFromExecStart("+set rconpassword old", cod4x.serviceName), undefined);
const legacyRcon = composeExecStart("cod1-28901.service", { rconPassword: 'a"b\\c' });
assert.ok(legacyRcon.includes("+set rconpassword"));
assert.equal(getRconPasswordFromExecStart(legacyRcon, "cod1-28901.service"), 'a"b\\c');
assert.equal(
  composeExecStartFromExisting(`${cod4x.execStart} +map_rotate`, cod4x.serviceName, { configFile: "cod4server.cfg" })
    .includes("+map_rotate"),
  false,
);

async function testCod4xLifecycleGuards() {
  const tmp = await mkdtemp(join(tmpdir(), "gamepanel-cod4x-"));
  const keys = ["SYSTEMD_UNIT_DIR", "SYSTEMD_SERVER_PROVISIONING_ENABLED", "CALL_OF_DUTY4_TEMPLATE_ROOT"] as const;
  const previous = keys.map((key) => process.env[key]);
  try {
    process.env.SYSTEMD_UNIT_DIR = tmp;
    process.env.SYSTEMD_SERVER_PROVISIONING_ENABLED = "true";
    process.env.CALL_OF_DUTY4_TEMPLATE_ROOT = `${tmp}/empty-template`;
    const unitPath = `${tmp}/${cod4x.serviceName}`;

    await writeFile(unitPath, cod4x.serviceContent);
    await assert.rejects(provisionSystemdServer(cod4xInput), /unit already exists/i);
    await assert.rejects(deleteProvisionedServerDirectory("cod4-28803.service", cod4x.execStart), /does not match/);
    await writeFile(unitPath, cod4x.serviceContent.replaceAll("sftp_anglhz", "other-user"));
    await assert.rejects(deleteProvisionedServerDirectory(cod4x.serviceName, cod4x.execStart), /No files were removed/);
    await rm(unitPath);

    await mkdir(`${unitPath}.d`);
    const overridePath = `${unitPath}.d/override.conf`;
    await writeFile(overridePath, "[Service]\nExecStart=\nExecStart=/old/cod4x18_dedrun +map_rotate\n");
    await assert.rejects(provisionSystemdServer(cod4xInput), /drop-ins already exist/i);
    await rm(overridePath);
    await assert.rejects(provisionSystemdServer(cod4xInput), /helper requires the default game root/);
  } finally {
    keys.forEach((key, index) => {
      const value = previous[index];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    });
    await rm(tmp, { recursive: true, force: true });
  }
}

async function testRconResponses() {
  const server = dgram.createSocket("udp4");
  const ready = once(server, "listening");
  server.bind(0, "127.0.0.1");
  await ready;

  const header = Buffer.from([255, 255, 255, 255]);
  server.on("message", (request, source) => {
    if (!request.subarray(0, 4).equals(header)) return;
    const outputs = request.subarray(4).toString() === "rcon example-password status"
      ? ["map: mp_crossfire", "0 players"]
      : ["Bad rconpassword."];
    for (const output of outputs) {
      server.send(Buffer.concat([header, Buffer.from(`print\n${output}`)]), source.port, source.address);
    }
  });

  try {
    const request = { host: "127.0.0.1", port: server.address().port, command: "status" };
    assert.equal(await sendCodRcon({ ...request, password: "example-password" }), "map: mp_crossfire\n0 players");
    await assert.rejects(sendCodRcon({ ...request, password: "wrong-password" }), /rejected the RCON password/);
  } finally {
    server.close();
  }
}

testCod4xLifecycleGuards().then(testRconResponses).then(() => {
  console.log("Version toggle, CoD4x lifecycle, and RCON checks passed.");
}).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

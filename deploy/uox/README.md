# UOx per-server toggle

The panel expects the extracted UOx server bundle at:

```text
/opt/game-servers/game_root/coduo1.6/
|-- coduoplus_sv.so
|-- competitive.cfg
`-- uo/
    |-- cup.cfg
    |-- dm.cfg
    |-- soloq.cfg
    |-- german_town.pk3
    |-- z_uopam_nolib_2_7_3_uox11.pk3
    |-- z_xp_hanoi.pk3
    `-- zz_uox_hitboxes.pk3
```

The path can be changed with `CALL_OF_DUTY_UO16_TEMPLATE_ROOT`.

## Install the library

Upload the UOx server archive to `/tmp` on the panel host. The following example uses `UOx-RC7-SERVER.zip`:

```bash
sudo mkdir -p /opt/game-servers/game_root/coduo1.6
```

```bash
sudo unzip -o /tmp/UOx-RC7-SERVER.zip -d /opt/game-servers/game_root/coduo1.6
```

```bash
sudo chown -R root:gamepanel-games /opt/game-servers/game_root/coduo1.6
```

```bash
sudo find /opt/game-servers/game_root/coduo1.6 -type d -exec chmod 755 {} \;
```

```bash
sudo find /opt/game-servers/game_root/coduo1.6 -type f -exec chmod 644 {} \;
```

The panel does not use the archive's launcher. It provisions only the selected server:

- `coduoplus_sv.so` and shared UO assets are symlinked.
- `competitive.cfg`, `cup.cfg`, `dm.cfg`, and `soloq.cfg` are copied so each server can edit them independently.
- The selected server's existing startup arguments and `+exec` config are preserved.
- `+set com_hunkMegs 256` and the preload are added to its systemd override.

The resulting startup command is equivalent to:

```text
/usr/bin/env LD_PRELOAD=./coduoplus_sv.so /opt/game-servers/USER/coduo/PORT/coduo_lnxded +set com_hunkMegs 256 ...
```

The override keeps `WorkingDirectory` set to that server's own port folder. Other UO services are unchanged.

## Sudoers

Open the panel sudoers file with:

```bash
sudo nano /etc/sudoers.d/intuitive-gamepanel
```

Add these rules alongside the existing game-file provisioning rules:

```sudoers
gamepanel ALL=(root) NOPASSWD: /usr/bin/ln -s /opt/game-servers/game_root/coduo1.6/coduoplus_sv.so /opt/game-servers/*/coduo/*/coduoplus_sv.so
gamepanel ALL=(root) NOPASSWD: /usr/bin/ln -s /opt/game-servers/game_root/coduo1.6/uo/* /opt/game-servers/*/coduo/*/uo/*
gamepanel ALL=(root) NOPASSWD: /usr/bin/cp /opt/game-servers/game_root/coduo1.6/competitive.cfg /opt/game-servers/*/coduo/*/competitive.cfg
gamepanel ALL=(root) NOPASSWD: /usr/bin/cp /opt/game-servers/game_root/coduo1.6/uo/*.cfg /opt/game-servers/*/coduo/*/uo/*.cfg
gamepanel ALL=(root) NOPASSWD: /usr/bin/chown *\:gamepanel-games /opt/game-servers/*/coduo/*/competitive.cfg
gamepanel ALL=(root) NOPASSWD: /usr/bin/chown *\:gamepanel-games /opt/game-servers/*/coduo/*/uo/*.cfg
gamepanel ALL=(root) NOPASSWD: /usr/bin/chmod 664 /opt/game-servers/*/coduo/*/competitive.cfg
gamepanel ALL=(root) NOPASSWD: /usr/bin/chmod 664 /opt/game-servers/*/coduo/*/uo/*.cfg
```

Validate it before leaving the session:

```bash
sudo visudo -cf /etc/sudoers.d/intuitive-gamepanel
```

## Verify an upgraded server

After clicking **Upgrade to UOx v1.6**, restart only that server and check its journal:

```bash
sudo journalctl -u coduo-PORT.service -n 100 --no-pager | grep -E "UOx RC[0-9]+ server library loaded, number [0-9]+"
```

Success is reported as:

```text
[coduoplus] UOx RC8 server library loaded, number 108
```

The upgrade refuses to continue when `uomappack00.pk3` is absent or conflicting `z_uopam*.pk3`/`zzz_unitedbase*.pk3` files remain in that server's `uo` folder. It reports the conflicting filenames and does not delete them automatically.

The copied UOx configs still contain `CHANGE_ME_JOIN` and `CHANGE_ME_RCON`. Replace those values before selecting one of the configs in the server's `+exec` startup argument.

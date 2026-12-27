# UOx 1.6 per-server toggle

The panel expects the supplied `coduoplus_sv.so` at:

```text
/opt/game-servers/game_root/coduo1.6/coduoplus_sv.so
```

The path can be changed with `CALL_OF_DUTY_UO16_TEMPLATE_ROOT`.

## Install the library

Upload `uox-linux-rc6b.zip` to `/tmp` on the panel host, then run:

```bash
sudo mkdir -p /opt/game-servers/game_root/coduo1.6
```

```bash
sudo unzip -j /tmp/uox-linux-rc6b.zip coduoplus_sv.so -d /opt/game-servers/game_root/coduo1.6
```

```bash
sudo chown root:gamepanel-games /opt/game-servers/game_root/coduo1.6/coduoplus_sv.so
```

```bash
sudo chmod 644 /opt/game-servers/game_root/coduo1.6/coduoplus_sv.so
```

The panel does not use the archive's launcher. It preserves the selected server's current arguments and writes a systemd override equivalent to:

```text
/usr/bin/env LD_PRELOAD=./coduoplus_sv.so /opt/game-servers/USER/coduo/PORT/coduo_lnxded +set com_hunkMegs 256 ...
```

The override keeps `WorkingDirectory` set to that server's own port folder. Other UO services are unchanged.

## Sudoers

Open the panel sudoers file with:

```bash
sudo nano /etc/sudoers.d/intuitive-gamepanel
```

Add this rule alongside the existing game-file symlink rules:

```sudoers
gamepanel ALL=(root) NOPASSWD: /usr/bin/ln -s /opt/game-servers/game_root/coduo1.6/coduoplus_sv.so /opt/game-servers/*/coduo/*/coduoplus_sv.so
```

Validate it before leaving the session:

```bash
sudo visudo -cf /etc/sudoers.d/intuitive-gamepanel
```

## Verify an upgraded server

After clicking **Upgrade to UOx v1.6**, restart only that server and check its journal:

```bash
sudo journalctl -u coduo-PORT.service -n 100 --no-pager | grep -F "UOx RC6 server library loaded"
```

Success is reported as:

```text
[coduoplus] UOx RC6 server library loaded, number 106
```

The supplied archive contains only the preload library, launcher, and README. It does not contain the separately referenced UO PK3/config bundle. Install that bundle in the server's `uo` content separately if the patch provider requires it.

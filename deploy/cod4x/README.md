# CoD4x provisioning

Choose **Call of Duty: Modern Warfare** and leave the binary set to
`cod4x18_dedrun`. New instances start as CoD4x without an upgrade step. The
template must be on the Ubuntu machine that runs the game service, including
on a remote node when provisioning through its agent.

## Template

```text
/opt/game-servers/game_root/callofduty4/
|-- cod4x18_dedrun          # executable regular file
|-- globalconfig.cfg       # optional, copied per instance
|-- steam_api.so            # if present in the working install
|-- steamclient.so          # if present in the working install
|-- runtime/                # if present in the working install
|-- main/
|   |-- cod4server.cfg      # required regular file, copied per instance
|   `-- *.iwd               # stock game archives, linked per instance
`-- zone/                   # stock fastfiles, linked per instance
```

Use the matching files from your working installation. Keep the template
root-owned, readable by the panel and game accounts, and not writable by them.
Check `main/cod4server.cfg` before using it as a template: remove RCON passwords,
join passwords, master-server tokens, and machine-specific paths. Keep any
configs it executes with the instance, or remove those references. Do not copy
old `Logs/`, `serverstatus.xml`, or `sys_error.txt` into new instances. Add mods,
custom maps, and plugins to the individual instance as needed. Check capitalization
when setting `fs_game`: Linux distinguishes `Mods/` from `mods/`.

The default template location follows `GAME_SERVERS_ROOT`. Override it with
`CALL_OF_DUTY4_TEMPLATE_ROOT` only when needed and update the paths in the sudoers
rules accordingly. See the [CoD4x setup guide](https://github.com/callofduty4x/CoD4x_Server#setting-up-a-call-of-duty-4-server-with-cod4x)
for the stock assets.

## Ubuntu Permissions

CoD4x file setup runs as the selected SFTP owner with group `gamepanel-games`.
That user must already exist and have write access to their `cod4/` folder.
The existing panel rules for creating and enabling systemd units still apply.

This example authorizes `gamepanel` to provision **one instance** for
`sftp_anglhz` on port `28802`. Replace that owner and port with your choices.
On a remote node, use its agent account instead of `gamepanel`. Use `sudo
visudo -f /etc/sudoers.d/intuitive-gamepanel-cod4x` to edit the drop-in:

```sudoers
Cmnd_Alias GP_COD4X_28802 = \
  /usr/bin/mkdir -p /opt/game-servers/sftp_anglhz/cod4/28802/main, \
  /usr/bin/cp -nPT /opt/game-servers/game_root/callofduty4/cod4x18_dedrun /opt/game-servers/sftp_anglhz/cod4/28802/cod4x18_dedrun, \
  /usr/bin/cp -nPT /opt/game-servers/game_root/callofduty4/main/cod4server.cfg /opt/game-servers/sftp_anglhz/cod4/28802/main/cod4server.cfg, \
  /usr/bin/cp -nPT /opt/game-servers/game_root/callofduty4/globalconfig.cfg /opt/game-servers/sftp_anglhz/cod4/28802/globalconfig.cfg, \
  /usr/bin/cp -nPT /opt/game-servers/game_root/callofduty4/steam_api.so /opt/game-servers/sftp_anglhz/cod4/28802/steam_api.so, \
  /usr/bin/cp -nPT /opt/game-servers/game_root/callofduty4/steamclient.so /opt/game-servers/sftp_anglhz/cod4/28802/steamclient.so, \
  /usr/bin/cp -RnPT /opt/game-servers/game_root/callofduty4/runtime /opt/game-servers/sftp_anglhz/cod4/28802/runtime, \
  /usr/bin/ln -sT /opt/game-servers/game_root/callofduty4/zone /opt/game-servers/sftp_anglhz/cod4/28802/zone, \
  /usr/bin/ln -sT /opt/game-servers/game_root/callofduty4/main/*.iwd /opt/game-servers/sftp_anglhz/cod4/28802/main/*.iwd
gamepanel ALL=(sftp_anglhz : gamepanel-games) NOPASSWD: GP_COD4X_28802
```

Validate the file with `sudo visudo -cf /etc/sudoers.d/intuitive-gamepanel-cod4x`.
Do not grant these file-copy commands as root; instance directories are writable
by their owners.

## First Start

Create the server in the panel. Its working directory, `fs_homepath`, and
`fs_basepath` all point at its own `<owner>/cod4/<port>` directory. Provisioning
does not overwrite existing instance files or modify existing services by itself.
Shared links resolve on Ubuntu; an SFTP client confined to the owner's directory
may not be able to open links pointing outside its chroot.

The default command executes `cod4server.cfg` before loading `mp_crossfire`.
Review the copied config before starting, stop any LinuxGSM process already using
that port, then start from the panel and check the journal:

```bash
sudo journalctl -u cod4-28802.service -n 80 --no-pager
```

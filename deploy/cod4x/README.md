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

The helper uses this fixed Ubuntu layout: `/opt/game-servers`,
`/etc/systemd/system`, `gamepanel-sftp`, and `gamepanel-games`. It accepts
the shipped binary name `cod4x18_dedrun`. See the [CoD4x setup guide](https://github.com/callofduty4x/CoD4x_Server#setting-up-a-call-of-duty-4-server-with-cod4x)
for the stock assets.

## One-Time Ubuntu Setup

After pulling the code, install the helper from the checkout as an administrator.
Never point sudoers at the copy inside the panel's writable checkout.

```bash
sudo install -o root -g root -m 0755 deploy/cod4x/gamepanel-cod4x /usr/local/sbin/gamepanel-cod4x
```

The [consolidated sudoers file](../intuitive-gamepanel.sudoers) retains the
existing non-CoD4 permissions from the main host. Review it against your live file
before installing; keep any local additions that other services still need.
For a minimal change to the live file, use
`sudo visudo -f /etc/sudoers.d/intuitive-gamepanel` and add:

```sudoers
# CoD4x file setup, service cleanup, and live logs for all instance ports.
gamepanel ALL=(root) NOPASSWD: NOSETENV: /usr/local/sbin/gamepanel-cod4x
```

Run `sudo visudo -c`. Keep your existing systemd unit creation and control
rules. Once the new panel is running and tested, archive the obsolete per-port
`/etc/sudoers.d/intuitive-gamepanel-cod4x` file outside `/etc/sudoers.d`.
On a remote node, install the helper there too, use the agent account in the rule,
and update and restart that agent.

New instances can use any valid port without another sudoers edit. The chosen
SFTP owner must have a matching home and an existing writable `cod4/` directory.
The helper creates and removes files as that owner, not as root. On deletion
it checks the base unit, stops and disables it, and removes the instance,
the unit, and the panel's `override.conf`. It leaves the shared template and
any other drop-ins alone. Back up per-instance settings first.

## First Start

Create the server in the panel. Its working directory, `fs_homepath`, and
`fs_basepath` all point at its own `<owner>/cod4/<port>` directory. Provisioning
does not overwrite existing instance files or modify existing services by itself.
Shared links resolve on Ubuntu; an SFTP client confined to the owner's directory
may not be able to open links pointing outside its chroot.

The default command executes `cod4server.cfg` before loading `mp_crossfire`,
without adding `+map_rotate` to `ExecStart`. If a cfg executes `map_rotate`
itself, remove that command from the template to avoid loading two maps.
Review the copied config before starting, stop any LinuxGSM process already using
that port, then start from the panel and check the journal:

```bash
sudo journalctl -u cod4-28802.service -n 80 --no-pager
```

## Live Console And RCON

**Connect** reads systemd logs through the same helper. It does not use RCON.
Check the rule as the panel account (`Ctrl+C` to stop):

```bash
sudo -u gamepanel sudo -n /usr/local/sbin/gamepanel-cod4x logs 28802
```

**Send** uses the running game's RCON password. CoD4x uses `rcon_password`,
as documented in the [CoD4x setup guide](https://github.com/callofduty4x/CoD4x_Server/wiki/Server-setup#configuration).
The panel reads it from `ExecStart` or its saved RCON field, not from `.cfg`
files. If editing `ExecStart` directly, put `+set rcon_password "YOUR_PASSWORD"`
after `+exec cod4server.cfg` and before `+map mp_crossfire`, then restart the
game and try `status`. Use a unique password of at least eight characters,
without spaces, and do not put it in the shared template.

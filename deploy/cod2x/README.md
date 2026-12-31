# CoD2x

Put the Linux `libCoD2x.so` from your CoD2x archive at
`/opt/game-servers/game_root/callofduty2/libCoD2x.so`. Keep it root-owned,
readable by the game account, and not writable by game accounts. Leave the
existing CoD2 v1.3 executable and assets in place.

The toggle is available for local managed CoD2 servers to admins and assigned
startup users. It requires `SYSTEMD_EXECSTART_WRITE_ENABLED=true`, the default
game root and groups, and a unit that runs as its SFTP owner. Install the updated
host helper using the [CoD4x helper instructions](../cod4x/README.md#one-time-ubuntu-setup).
It keeps its existing path and sudoers rule, so no additional permission per
instance or port is needed.

Click **Upgrade to CoD2x**, then restart that game server. The helper uses a
private copy of the library, replacing a legacy symlink without touching the
template. Re-enabling CoD2x keeps an existing instance copy so it does not
overwrite a version updated in place. The panel prepends
`/usr/bin/env LD_PRELOAD=./libCoD2x.so` to the existing dedicated server command.
**Downgrade to v1.3** removes that prefix and leaves files and settings intact.
Neither button restarts the server. Check the CoD2x startup banner after restart.
Manage update preferences with `sv_update` as described by CoD2x; the panel does
not change the firewall.

## RCON

CoD2 expects `rcon_password`. Use `+set rcon_password "YOUR_NEW_PASSWORD"` after
`+exec server_config.cfg` and before the map command, or use the matching
per-server configuration and panel RCON field. Save, restart the game server,
and try `status` in the panel. Do not put instance passwords in the shared template.

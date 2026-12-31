# Gamepanel Host Helper

`gamepanel-host` is the shared Ubuntu helper for CoD4x instance setup, deletion,
and live logs, and for installing the CoD2x library into individual instances.
The installed helper must be root-owned. Do not authorize the copy in the
panel's writable checkout in sudoers.

After pulling the update, install the helper from the repository root:

```bash
sudo install -o root -g root -m 0755 deploy/gamepanel-host /usr/local/sbin/gamepanel-host
```

Use `sudo visudo -f /etc/sudoers.d/intuitive-gamepanel` to add this rule
alongside your existing rules:

```sudoers
gamepanel ALL=(root) NOPASSWD: NOSETENV: /usr/local/sbin/gamepanel-host
```

Run `sudo visudo -c`. Keep the old `gamepanel-cod4x` binary and rule during
the cutover so the previous panel build still works. After rebuilding and
restarting the panel, verify the helper using **Connect** on a local CoD4x
server. Then remove the old helper rule with `visudo`. Keep any unrelated
local rules and the existing systemd unit creation and control rules.

For each remote agent that provisions CoD4x, install the helper on its host,
authorize its agent account instead of `gamepanel`, and update and restart
the agent before removing its old helper rule.

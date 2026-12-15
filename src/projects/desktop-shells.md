---
title: Desktop shells: Caelestia, iNiR and Noctalia
thumbnail: shell-switcher.png
uploadDate: 2026-12-15
---

I use Hyprland with a few different desktop shells and switch between them depending on mood. Each one is a fork or a config with my own changes on top.

## Caelestia

My daily driver. About 60 commits on top of upstream:

- A settings app (Nexus) that exposes almost every `shell.json` option, so I don't hand-edit JSON for fonts, idle timeouts or the lock screen
- Templates that re-theme kitty, fish, Hyprland, hyprlock, Neovim and Chromium when the wallpaper changes
- Launcher file search, web search, shell commands and unit and currency conversion
- Clipboard history, an emoji and kaomoji picker, per-app audio mixing and privacy indicators for mic, camera and screen sharing
- A planner tab with timers, pomodoro, todos, notes and ICS calendar events
- A workspace overview, keybind cheatsheet, night light, colour picker and a built-in polkit agent
- An always-on dashboard for a small 480x1920 touch screen that shows media, system stats and my blood sugar from Nightscout

[My fork](https://github.com/miikamenk/shell) · [Upstream](https://github.com/caelestia-dots/shell)

## iNiR

snowarch's shell for niri and Hyprland. My changes:

- A liquid glass look with shaders and more consistent transparency
- Wallhaven filters and a reworked wallpaper selector with animations
- Neovim theme generation from the wallpaper, and fixes for focus ring, Neovim and fish colours not following it
- A privacy mode that hides identifiable info while screen sharing
- A DVD-style screensaver on the lock screen to spare my OLED, with an optional blank screen
- Hyprland 0.55 support

[My fork](https://github.com/miikamenk/iNiR) · [Upstream](https://github.com/snowarch/iNiR)

## Noctalia

Noctalia v5 is a native shell, not a Quickshell config, so I run it mostly stock. My part is a keybind layer that maps the same keys I use in Caelestia onto `noctalia msg` commands.

## Shell switcher

`shellctl` is a small script plus a Quickshell picker on Ctrl+Super+Alt+S. It currently lists Caelestia, end-4's illogical-impulse and Noctalia. Shells are listed in one config file, and switching:

1. writes the chosen shell to a state file
2. stops the running shell
3. reloads Hyprland so the keybinds for the new shell take over
4. starts the new shell

If the new shell doesn't come up within 15 seconds, it rolls back the state, keybinds and shell, so a bad switch never leaves me on a bare desktop. Adding a shell is one config section and an optional keybind file.

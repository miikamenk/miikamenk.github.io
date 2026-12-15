---
title: Dilemma max custom mechanical keyboard
thumbnail: dilemma.avif
uploadDate: 2026-02-11
---

A split keyboard from [BastardKB](https://bastardkb.com/) with a [Procyon](https://github.com/george-norton/procyon) touchpad. I wired in an ILI9341 LCD and draw the UI on it with QMK's Quantum Painter.

## The screen

- Layer, DPI bar and RGB mode
- Held modifiers and caps word
- WPM counter and graph
- A keypress log, drawn like a terminal and synced from the other half line by line
- Live blood glucose from my Dexcom G7 over raw HID

The whole layout is styled after Windows XP.

## Firmware changes

The touchpad needs BastardKB's multitouch branch of QMK, so I keep [a fork](https://github.com/miikamenk/menk-custom-qmk/) of it. On top of it I:

- Matched the touchpad's DPI and CPI to the Dilemma so the cursor speed stays the same across the two
- Fixed the split serial speed being read as a string instead of a number

In the keymap:

- The touchpad switches itself between native multitouch on Linux and Windows and plain mouse mode elsewhere, using OS detection
- In mouse mode, tapping a top corner sends back or forward, and sliding along the right or bottom edge scrolls
- The LCD backlight works on both halves
- Glucose readings come from a Python script on the PC, which resends them when the keyboard reconnects. The sync code lives in its own [QMK module](https://github.com/miikamenk/qmk_modules) so the Killerwhale can use it too

[My QMK keymap](https://github.com/miikamenk/qmk_userspace/tree/main/keyboards/bastardkb/dilemma/4x6_4_procyon/keymaps/menk)

[BastardKB on GitHub](https://github.com/Bastardkb)

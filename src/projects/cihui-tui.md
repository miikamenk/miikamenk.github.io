---
title: Cihui TUI, a Chinese vocabulary tool
thumbnail: cihui-tui.png
uploadDate: 2026-03-13
---

A terminal app in Rust (ratatui) I use to learn Chinese. It shows any Chinese text as characters, pinyin and an English translation side by side, with each pinyin syllable lined up over its character.

There are three ways in:

- **cihui-ocr** reads pasted text or images
- **cihui-transcribe** listens to a mic or to what's playing on the PC and transcribes speech live with Whisper
- **cihui-translate** is a small helper the other two start for offline translation

## Translation

It tries Google Translate, MyMemory and LibreTranslate in order, and falls back to Tencent's Hy-MT3 running locally once you've downloaded it. The models range from 1.3 GB to 8.7 GB. Each download is pinned to a commit and checked against a SHA-256.

## Subtitle overlay

The transcriber can float live subtitles over games and fullscreen video on Wayland. The overlay is click-through and never takes focus, so the game keeps your keyboard and mouse. You can set its position, font, colours, rows and how long each line stays from a settings menu with a live preview.

A Unix socket lets you control a running instance from compositor keybinds, for example to start recording or toggle pinyin without leaving the game.

[cihui-tui on GitHub](https://github.com/miikamenk/cihui-tui)

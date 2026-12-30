# KID-1: the guide for young sailors

29 December 2026, decision D201. The game rules did not change.

![screens](art/kids/kid-1-title.png)

| Where | What |
|---|---|
| title screen | a sixth button after HOW: KIDS GUIDE / ДЛЯ ЮНГ / GUIDE JUNIOR |
| LAN lobby | the same, under the big button: a guest reads while he waits |
| language | French opens `#fr`, English and Russian open the English pages |
| opening | a new tab; if the browser blocks it, the same tab (BACK returns) |

## In the code
- `view/kidsGuide.ts` (pure, with tests): the address and the opening. `kids.ts` adds the language.
- `scenes/TitleScene.ts`: opens on pointer up, so that a phone does not block the tab. `scenes/LobbyPanel.ts`: a real link.
- `view/splash.ts`: six buttons; on a phone the version line moves up if the row reaches the corner.
- `host/files.ts`: a folder of the game gives its `index.html` (`kids-intro/`), the root stays as before.
- `vite.test.config.ts`: the single-file build carries the page inside and opens it from memory.

## Not checked
A real iPhone, iPad and Android, and the tunnel.

## KID-1a (30 Dec 2026)
The developer could not open slide 10. There are 9 slides: a `<style>` block inside the slide strip was counted as a tenth one. The script of the page now takes only the `<section>` elements; a test guards it.

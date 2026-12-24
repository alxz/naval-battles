# AUD-2: the build label in its own file (23 Dec 2026)

On top of LAN-1. The game is unchanged: both arenas gave the same fingerprints as LAN-1.

## Done
- `BUILD_LABEL` was one line of 36,000 characters in `view/arenaLog.ts`, and every page of the game loaded it. Now there is `view/buildLabel.ts` with the note of the current build only; the number comes from `version.ts`.
- The old notes are kept word for word in `docs/build-history.md`, 100 items, the newest first.
- `arenaLog.ts`: 129 KB → 92 KB. The game code for the browser: 2,528,229 → 2,492,291 bytes.
- `vite.test.config.ts` used to look for the label in the text of the file with a regular expression. Now it imports it like any module.
- `shortBuildLabel` is gone: there is nothing left to shorten.

## The technique in simple words
**One fact lives in one place.** The version number used to be written twice: in `version.ts` and at the start of the long line. Now the label is put together from `VERSION` and `BUILD_NOTE`, so the two cannot differ.

## The new delivery rule (instead of item 2)
1. Change `VERSION` in `view/version.ts`.
2. Change `BUILD_NOTE` in `view/buildLabel.ts` (one sentence, no apostrophes).
3. Add the same note as the first item of the list in `docs/build-history.md`.

The test `view/buildLabel.test.ts` checks that the three places agree and that the label is shorter than 400 characters.

## Checked
- 1840 tests, `tsc`, all builds. Arenas 5150 `cf3cc29613dfe322`, 777 `8595713b69fec875`, warnings 0.
- Chrome 1280x720 and 844x390, Solo and LAN with two captains: no errors. The host log has the new short label.

## Limits
- Not checked on real devices.

## Next
AUD-3 from the audit plan, the next big file. The linter as a step of its own.

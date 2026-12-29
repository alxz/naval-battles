import { RemoteSimulation } from './net/remoteSimulation';
import Phaser from 'phaser';
import './style.css';
import { SeaScene } from './scenes/SeaScene';
import { TitleScene } from './scenes/TitleScene';
import { loadFonts } from './scenes/text';
import { BUILD_INFO, TEST_BUILD } from './assets';
import { hasSession, lastingStorage } from './view/sessionSave';
import { inviteIn, keepInvite } from './view/playerKey';
import { lang, watchMissed } from './view/lang';

document.documentElement.lang = lang(); // L10N-1: the browser must not offer to translate the page

// MOB-5: a friend opened the link with the invite code: keep it, and take it out of the address (a screenshot must not show it).
const invite = inviteIn(window.location.hash);
if (invite !== '') {
  keepInvite(lastingStorage(), invite);
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

function start(): void {
  // The size here is only a first guess. SeaScene measures the screen and picks
  // a logical size with integer pixel scaling (plan D27, see scenes/ScreenFit.ts).
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: 640,
    height: 360,
    backgroundColor: '#1d5b8f',
    pixelArt: true,
    // Draw everything on whole pixels: no shimmering text or sprites between two pixels.
    roundPixels: true,
    scale: {
      // NONE: we set the canvas size and its CSS zoom ourselves.
      mode: Phaser.Scale.NONE,
    },
    // The splash screen comes first; the dev build can skip it with ?nosplash (for the headless checks). M4f-2: a battle kept
    // in the session (the page was loaded again after the phone slept) skips it too and goes on.
    scene: (import.meta.env.DEV && new URLSearchParams(window.location.search).has('nosplash')) || (hasSession() && !new URLSearchParams(window.location.search).has('arena')) || new URLSearchParams(window.location.search).has('join') ? [SeaScene, TitleScene] : [TitleScene, SeaScene], // MP-3: ?join goes straight into the host's battle
  });

  // Development only: lets automated browser tests reach the game (window.naval). Not in the release build.
  if (import.meta.env.DEV) RemoteSimulation.watchWrites = true; // NET-2: the screen may not write into the world of the host
  if (import.meta.env.DEV) (window as unknown as { naval?: Phaser.Game }).naval = game;
  if (import.meta.env.DEV) (window as unknown as { missed?: Set<string> }).missed = watchMissed(); // L10N-2a: what the dictionary did not know
  if (TEST_BUILD) showVersion();
}

/** The test build's version in the lower right corner (a page element over the canvas, not part of the game). */
function showVersion(): void {
  const label = document.createElement('div');
  label.textContent = `TEST BUILD ${BUILD_INFO}`;
  label.style.cssText =
    'position:fixed;right:4px;bottom:2px;font:10px monospace;color:#ffffff;opacity:0.55;pointer-events:none;z-index:10;text-shadow:0 0 2px #000';
  document.body.appendChild(label);
}

// M4e-5c (your test 6 Dec: no pinch zoom on the iPad): iOS Safari ignores user-scalable=no and turns a two-finger pinch
// into its own page zoom (gesture events), cancelling the touches the game wanted. The game takes the pinch itself.
for (const name of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(name, (e) => e.preventDefault(), { passive: false });

// The pixel fonts must be ready before Phaser draws any text (see scenes/text.ts).
void loadFonts().then(start);

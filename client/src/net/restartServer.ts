// E1-4 (your wish 15 Dec): the gears item "restart server". The page asks the host that served it (`npm run serve`) to start again; the
// host answers, ends with the code 42 and the serve script starts it afresh (a new world, the lobby). The page waits until the host
// answers again and then loads the start screen. From the dev server (no host) it says so and does nothing.

/** The pure part: what the page should do for the answers it gets. */
export type RestartStep = 'ask' | 'wait' | 'reload' | 'none';

export function nextRestartStep(asked: boolean, statusOk: boolean, askedOk: boolean): RestartStep {
  if (!asked) return askedOk ? 'wait' : 'none';
  return statusOk ? 'reload' : 'wait';
}

/** `refused`: the host obeys only its owner (NET-3). */
export function restartServer(refused: () => void): void {
  fetch('/restart', { method: 'POST', cache: 'no-store' })
    .then((r) => {
      if (r.status === 403) return refused();
      if (nextRestartStep(false, false, r.ok) === 'none') throw new Error('no host here');
      waitForHost(Date.now());
    })
    .catch(() => {
      console.warn('restart server: this page was not served by the LAN host (npm run serve)');
    });
}

function waitForHost(since: number): void {
  window.setTimeout(() => {
    fetch('/status', { cache: 'no-store' })
      .then((r) => {
        // (the first answers may come from the old process before it ends: wait 2 s at least)
        if (nextRestartStep(true, r.ok && Date.now() - since > 2000, true) === 'reload') window.location.href = window.location.pathname;
        else waitForHost(since);
      })
      .catch(() => waitForHost(since));
  }, 1000);
}

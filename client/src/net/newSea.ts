// NET-3: NEW SEA throws everybody out of the running game, so the host obeys only its owner (his computer, or a browser that has shown the key at /admin).

/** Ask the host for a new sea; `refused` is called when this browser is not the owner's. */
export async function askNewSea(httpBase: string, refused: () => void): Promise<void> {
  try {
    const r = await fetch(`${httpBase}/new`, { method: 'POST' });
    if (r.status === 403) refused();
  } catch {
    // the host is gone: the line of the game says so by itself
  }
}

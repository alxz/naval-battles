// AUD-1a: what every http request goes through before the host (or the page of the headless arena) looks at it. Pure helpers, so the
// tests can drive them.

/** The address of a request, or null when it is none (`new URL('//')` throws, and that error used to stop the host). */
export function requestUrl(raw: string | undefined): URL | null {
  try {
    const text = raw ?? '/';
    return new URL(text.startsWith('/') ? `http://x${text}` : text);
  } catch {
    return null;
  }
}

/** The path with its %-codes read, or null when they are broken (`/%`). */
export function decodedPath(path: string): string | null {
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}

/**
 * May the page that sent this request change something here? A browser names the page's site in the header `Origin` of every POST, and a
 * page cannot forge it. Any site open on the host's own computer could else press "stop" for you (this trick is called CSRF: a strange
 * page uses the rights of your computer). No `Origin` = not a browser page (curl, a script): the other rules decide.
 * Only the computer's name is compared, not the port: a page of the dev server (5173) may ask the host (4200) on the same computer.
 */
export function sameSite(origin: string | undefined, host: string | undefined): boolean {
  if (origin === undefined) return true;
  try {
    return host !== undefined && new URL(origin).hostname === new URL(`http://${host}`).hostname;
  } catch {
    return false; // "null" (a page from a file, a sandbox) or nonsense
  }
}

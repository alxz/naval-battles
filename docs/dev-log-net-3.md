# NET-3: the key of the owner

28 December 2026, decision D194. The LAN host only. The rules of the game, Solo and Career are unchanged.

![screens](art/net-3/net-3-screens.png)

## Why

The server moves to the guest Wi-Fi. For the host everybody there is "at home", and any guest could do this without a password:

| Address | What a guest got | Now |
|---|---|---|
| `/logs`, `/logs/sea`, `/log` | the whole truth about the sea, a help in the game | the page asks for the key |
| `/new` | everybody back to the lobby | refused, 403 |
| `/restart` | a restart of the host | refused, 403 |
| `/clientlog`, `/status`, the game | his own log, the state | as before |

The computer of the host needs no key. A guest through a tunnel gets 403 even with the key.

## New idea: a cookie

A small note the server gives to a browser; the browser shows it by itself with every request. The owner types the key at `/admin` once, the host leaves the note for a year, and LOGS, NEW SEA and restart server work again on his phone. `HttpOnly`: no script can read it. `SameSite`: another site cannot send an order with it.

The key is the old one: `host-logs/admin-token.txt`. The old link `/admin?token=...` works too and leaves the note as well.

## Found on the way

**The page `/admin` was dead since MOB-5 (26 December).** Its script is a text inside a TypeScript text, and `/\/+$/` had lost its backslash: `//+$/` is a comment, so the whole script did not run. The page stood at "loading...", and no link for friends could be made. The old test only looked for words in the text; the new one reads the whole script.

## Where

- `host/ownerKey.ts`: `forOwner` (what is only for the owner), `isOwner`, `ownerCookie`. `adminAllowed` is gone, `isOwner` does its work.
- `host/pages.ts`: `notOwner`; `host/adminPage.ts`: the form for the key, `?next=/logs`.
- `net/newSea.ts`, `net/restartServer.ts`: the game tells when the host refused.

## Small decisions

- NEW SEA in the lobby is for the owner too. The first captain may START, as before.
- Guests keep the buttons; they answer OWNER ONLY.
- The logs are no longer given to other sites (no `access-control-allow-origin`).
- A page of the dev server (port 5173) on another device does not send the note: NEW SEA is refused there.

## Checks

New tests: `host/ownerKey.test.ts`, `net/newSea.test.ts`, a guest over the network in `host/lanHost.live.test.ts` (skipped when the computer has no home address). `npm run fuzz` 12 minutes, seeds 1, 2, 3. Computer, phone, iPad: a guest is refused, a wrong key does not fit, the right one opens the logs, the admin page and NEW SEA.

Not checked: real phones, the guest network of the router, Tailscale.

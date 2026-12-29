// E1-5a: the page of `/admin`: plain HTML and a little script, no libraries. The script reads `?token=` from the address and sends it
// in the header x-admin-token (this computer itself needs none). NET-3: without it the page asks for the key; the host then gives this browser a
// cookie, so the key is typed once. `?next=/logs`: where to go after that. All words are English like the rest of the game.

export function adminHtml(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Naval host: admin</title>
<style>
body{font:15px/1.4 system-ui,sans-serif;background:#10222e;color:#e8dcc0;margin:0;padding:16px;max-width:760px}
h1{font-size:20px;margin:0 0 4px} .sub{color:#9fb4bd;margin-bottom:14px}
fieldset{border:1px solid #3b5a6b;border-radius:6px;margin:0 0 14px;padding:10px 14px}
legend{color:#f1c867;padding:0 6px} label{display:inline-block;min-width:150px}
input,select{background:#0a161e;color:#e8dcc0;border:1px solid #3b5a6b;border-radius:4px;padding:4px 6px;margin:3px 0;width:150px}
button{background:#2c5d73;color:#fff;border:0;border-radius:4px;padding:8px 14px;margin:4px 6px 4px 0;cursor:pointer;font-weight:600}
button.warn{background:#8b3a2e} button:disabled{opacity:.5}
pre{background:#0a161e;border:1px solid #3b5a6b;border-radius:6px;padding:8px;overflow:auto;max-height:260px;font-size:12px}
.note{color:#9fb4bd;font-size:13px} #msg{min-height:1.4em;color:#f1c867}
table{border-collapse:collapse} td{padding:2px 14px 2px 0}
</style></head><body>
<h1>Cane, Salt &amp; Gunpowder: host admin</h1>
<div class="sub" id="head">loading...</div>
<form id="ask" hidden><fieldset><legend>Only for the owner of the host</legend>
<div><label for="key">Key</label><input id="key" type="password" autocomplete="off" autocapitalize="none"> <button>OPEN</button></div>
<div class="note">The host prints the key when it starts (the admin line, after token=); it is also in host-logs/admin-token.txt. This browser remembers it.</div>
</fieldset></form>
<div id="all" hidden>
<fieldset><legend>Now</legend><table id="now"></table></fieldset>
<fieldset><legend>Settings (they work from the next new sea)</legend>
<div><label for="mode">Mode</label><select id="mode"><option value="battle">Battle (captains, lobby)</option><option value="arena">Arena (bots only, people watch)</option></select></div>
<div><label for="rate">Arena time</label><select id="rate"><option value="1">x1</option><option value="2">x2</option><option value="4">x4</option><option value="8">x8</option></select><span class="note">arena only, at once (SAVE)</span></div>
<div><label for="finance">Port money</label><input id="finance" type="checkbox"> <span class="note">captains of a battle see the money of the ports on the port card (debug; the arena always shows it), at once (SAVE)</span></div>
<div><label for="bots">Bots</label><input id="bots" type="number" min="0" max="40"> <span class="note">0 - 40 (arena: 0 = the arena's own number)</span></div>
<div><label for="speed">Ship speed x</label><input id="speed" placeholder="default"> <span class="note">0.5 - 4, empty = default</span></div>
<div><label for="snap">Snapshot every</label><input id="snap" placeholder="default"> <span class="note">steps, 1 - 6 (1 = 30 a second)</span></div>
<div><label for="seed">Seed</label><input id="seed" placeholder="random"> <span class="note">empty = a random seed at every new sea</span></div>
<div><label for="choice">Start side</label><select id="choice"><option value="spain">Spanish navy</option><option value="france">French navy</option><option value="england">English navy</option><option value="pirate">Pirates</option><option value="renegade">Each for himself</option></select></div>
<button id="save">SAVE</button><button id="new" class="warn">SAVE + NEW SEA</button>
<div class="note">NEW SEA sends everybody back to the lobby. The settings are kept in host-settings.json: the next start needs no options.</div>
</fieldset>
<fieldset><legend>Friends from the internet</legend>
<div><label>Invite code</label><b id="invite" style="font-size:20px;letter-spacing:3px"></b> <button id="newinvite">NEW CODE</button></div>
<div><label for="pub">Your public address</label><input id="pub" style="width:320px" placeholder="https://my-pc.tail1234.ts.net"></div>
<div><label>Link for friends</label><code id="link"></code> <button id="copy">COPY</button></div>
<div class="note">At home nobody needs the code. NEW CODE: the old links stop working; who is aboard stays. This page never opens from the internet.</div>
</fieldset>
<fieldset><legend>Process</legend>
<button id="restart" class="warn">RESTART HOST</button><button id="stop" class="warn">STOP HOST</button>
<div class="note">RESTART ends the program with the code 42: <code>npm run serve</code> starts it again (new code is picked up with <code>--rebuild</code>). STOP ends it for good.</div>
</fieldset>
<div id="msg"></div>
<fieldset><legend>Host log (last lines)</legend><pre id="log"></pre> <a href="/log" style="color:#f1c867">whole log</a> | <a href="/logs" style="color:#f1c867">logs of all captains</a></fieldset>
</div>
<script>
const query = new URLSearchParams(location.search);
const next = ['/log', '/logs'].find((p) => p === query.get('next'));
const headers = { 'content-type': 'application/json' };
if (query.get('token')) headers['x-admin-token'] = query.get('token');
const $ = (id) => document.getElementById(id);
let filled = false;
function say(t){ $('msg').textContent = t; }
async function call(path, body){
  const r = await fetch(path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  if (r.status === 403) { $('ask').hidden = false; $('all').hidden = true; }
  if (!r.ok) throw new Error(text || r.status);
  return text ? JSON.parse(text) : {};
}
function form(){ return { finance: $('finance').checked, rate: Number($('rate').value), mode: $('mode').value, bots: $('bots').value, speed: $('speed').value, snap: $('snap').value, seed: $('seed').value, choice: $('choice').value }; }
async function refresh(){
  try {
    const s = await call('/admin/state');
    if (next) { location.replace(next); return; }
    $('ask').hidden = true; $('all').hidden = false;
    $('head').textContent = s.build + ' | up ' + s.uptimeMin + ' min | port ' + s.port;
    $('now').innerHTML = [['Mode', s.mode], ['Time', 'x' + (s.rate ?? 1)], ['Phase', s.phase], [s.mode === 'arena' ? 'Watching' : 'Captains', s.players.join(', ') || 'nobody'], ['Waiting in the lobby', s.lobby.join(', ') || 'nobody'], ['Lines (snapshots a second)', s.lines || '-'], ['Seed of this sea', s.seed], ['Ships', s.ships], ['Game time', Math.floor(s.tick / 1800) + ' min']].map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('');
    if (!filled) { $('bots').value = s.settings.bots; $('speed').value = s.settings.speed ?? ''; $('snap').value = s.settings.snap ?? ''; $('seed').value = s.settings.seed ?? ''; $('choice').value = s.settings.choice; $('mode').value = s.settings.mode; $('rate').value = String(s.settings.rate ?? 1); $('finance').checked = !!s.settings.finance; filled = true; }
    $('invite').textContent = s.invite; $('link').textContent = link();
    $('log').textContent = s.log.join('\\n');
  } catch (e) { $('head').textContent = 'no answer: ' + e.message; }
}
function link(){ const p = $('pub').value.trim().replace(/\\/+$/, ''); return p ? p + '/?join#invite=' + $('invite').textContent : ''; }
try { $('pub').value = localStorage.getItem('pub') || ''; } catch { }
$('pub').oninput = () => { try { localStorage.setItem('pub', $('pub').value); } catch { } $('link').textContent = link(); };
$('copy').onclick = () => { const t = link(); if (!t) return say('type your public address first'); navigator.clipboard ? navigator.clipboard.writeText(t).then(() => say('copied')) : say('mark the link and copy it'); };
$('newinvite').onclick = () => { if (confirm('The old links stop working. Make a new code?')) act('/admin/invite', {}, 'a new code'); };
async function act(path, body, ok){ try { await call(path, body); say(ok); } catch (e) { say('REFUSED: ' + e.message); } refresh(); }
$('save').onclick = () => act('/admin/settings', form(), 'saved');
$('new').onclick = async () => { if (!confirm('Everybody goes back to the lobby. Make a new sea?')) return; try { await call('/admin/settings', form()); await call('/admin/new', {}); say('a new sea'); } catch (e) { say('REFUSED: ' + e.message); } refresh(); };
$('restart').onclick = () => { if (confirm('Restart the host process?')) act('/admin/restart', {}, 'restarting: reload this page in a few seconds'); };
$('stop').onclick = () => { if (confirm('Stop the host for good?')) act('/admin/stop', {}, 'stopped'); };
$('ask').onsubmit = (e) => { e.preventDefault(); headers['x-admin-token'] = $('key').value.trim(); refresh(); };
refresh(); setInterval(() => { if ($('ask').hidden) refresh(); }, 3000);
</script></body></html>
`;
}

// Collects every English text of the game from the code into docs/translations/catalog-ui.json and keeps the translations already made.
// Run from the root of the repository (TypeScript 7 of the game has no parser for scripts, so TypeScript 5 is taken for this run only):
//   npm install --no-save --prefix /tmp/ts5 typescript@5
//   node tools/extract_ui_strings.cjs /tmp/ts5/node_modules/typescript
// Write the translations into docs/translations/{ru,fr}-ui.json (texts of the code), data-texts-{ru,fr}.json (texts of the data files) and
// names-{ru,fr}.json (ports, islands, classes of ships), then run this again: it puts all that is translated into client/src/data/lang/{ru,fr}.json,
// which the game reads (view/lang.ts). A number has forms: {"one": ..., "few": ..., "many": ...} in Russian, {"one": ..., "other": ...} in French.
// more-{ru,fr}.json: whole phrases that the code puts together from pieces (view/lang.ts, shown): the collector cannot see them, they are written by hand.
// The HOW screen has pages of its own: client/src/data/howto.{ru,fr}.json.
// Translations of texts that are gone from the code move to {ru,fr}-extra-not-in-code.json: nothing is thrown away.
const path=require('path'),fs=require('fs');
const ts=require(path.resolve(process.argv[2]||'typescript'));
const repo=path.resolve(__dirname,'..');
const root=path.join(repo,'client/src');
const dirs=['scenes','view','sim','net'];
const out=[],ones=new Map(),keys=new Set(); // `keys`: written inside tr(), short words too
function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())walk(p);else if(p.endsWith('.ts')&&!p.endsWith('.test.ts'))file(p);}}
function textLike(s){
  if(/^[^|]+\|[a-z]+$/.test(s))return true; // 'BOARD|fight': a word marked with its meaning
  if(s.length<2||s.length>400)return false;
  if(!/[A-Za-z]{2}/.test(s))return false;
  if(/^[a-z][A-Za-z0-9_]*$/.test(s))return false; // identifier / camelCase key
  if(/^[a-z0-9_.\-/]+$/.test(s))return false; // path / id
  if(/^(#|\.|\/|https?:|rgba?\(|\d+px|data:)/.test(s))return false;
  if(/^[A-Z0-9_]+$/.test(s)&&s.length<3)return false;
  if(/^(sans|monospace|bold|italic|\d+(\.\d+)?px )/.test(s))return false;
  // must contain an uppercase word of 2+ letters or a space with letters (UI text is usually CAPS / sentences)
  return /[A-Z]{2}/.test(s)||/[A-Za-z]+ [A-Za-z]+/.test(s);
}
function file(p){
  const rel=path.relative(root,p).replace(/\\/g,'/');
  const src=fs.readFileSync(p,'utf8');
  const sf=ts.createSourceFile(p,src,ts.ScriptTarget.Latest,true);
  function add(node,text){const {line}=sf.getLineAndCharacterOfPosition(node.getStart());out.push({file:rel,line:line+1,text});}
  const asked=(n)=>ts.isCallExpression(n.parent)&&/^trn?$/.test(n.parent.expression.getText(sf))&&n.parent.arguments.includes(n); // tr('...'): always a text of the game
  function skip(n){ // imports, type literal, property names, comparisons
    const par=n.parent; if(!par)return false;
    if(ts.isImportDeclaration(par)||ts.isExportDeclaration(par)||ts.isLiteralTypeNode(par)||ts.isPropertyAssignment(par)&&par.name===n||ts.isElementAccessExpression(par)&&par.argumentExpression===n)return true;
    if(ts.isBinaryExpression(par)&&[ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(par.operatorToken.kind))return true;
    if(ts.isCaseClause(par))return true;
    if(ts.isCallExpression(par)){const t=par.expression.getText(sf);if(/^(console\.|document\.|JSON\.|String|Symbol|require|import|assert|expect|describe|it|test)|\.(getItem|setItem|removeItem|on|once|off|emit|add|has|get|set|startsWith|endsWith|includes|indexOf|test|match|replace|split|querySelector|setAttribute|getElementById|addEventListener|createElement)$/.test(t))return true;}
    return false;}
  function visit(n){
    if(ts.isStringLiteral(n)&&asked(n)){
      if(n.parent.expression.getText(sf)==='trn'&&n.parent.arguments[0]===n)ones.set(n.parent.arguments[1].text,n.text); // the form for 1: the key is the other one
      else {add(n,n.text);keys.add(n.text);}
    }
    else if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)){ if(!skip(n)&&textLike(n.text))add(n,n.text); }
    else if(ts.isTemplateExpression(n)){
      if(!skip(n)){let s=n.head.text,i=0;for(const sp of n.templateSpans){s+='{'+(i++)+'}'+sp.literal.text;}
        if(textLike(s.replace(/\{\d+\}/g,'')))add(n,s);}
      n.templateSpans.forEach(sp=>ts.forEachChild(sp.expression,visit)); return;}
    ts.forEachChild(n,visit);}
  visit(sf);
}
for(const d of dirs)walk(path.join(root,d));

// Stay English on purpose: the battle log, the arena log, the report of a fight and the tuning panel.
const english=/^(view\/log\/|view\/(arenaLog|battleReport|economyReport|buildLabel|version)\.ts|scenes\/TuningPanel\.ts)/;
const noise=(t)=>/^[BGKLORSTWCN.]{8,}$/.test(t)||/^[IVX]{2,5}$/.test(t)||['ST-3','DEV','"Press Start 2P"','"Silkscreen"'].includes(t);
const by=new Map();
for(const o of out)if((keys.has(o.text)||!noise(o.text))&&!english.test(o.file))by.set(o.text,[...(by.get(o.text)||[]),o.file+':'+o.line]);
// Words inside a style sheet (content:"MORE") are cut out of the long text they stand in.
for(const o of out)for(const m of o.text.matchAll(/content:"([A-Z][A-Za-z ]+)/g))by.set(m[1].trim(),[...(by.get(m[1].trim())||[]),o.file+':'+o.line]);
for(const t of [...by.keys()])if(/^\s*[.@][a-z-]+.*\{/.test(t))by.delete(t);
const texts=[...by.keys()].sort();
const D=path.join(repo,'docs/translations');
const save=(n,v)=>fs.writeFileSync(path.join(D,n),JSON.stringify(v,null,1)+'\n');
const load=(n)=>{try{return JSON.parse(fs.readFileSync(path.join(D,n),'utf8'));}catch{return {};}};
save('catalog-ui.json',texts.map(en=>({en,where:by.get(en).slice(0,3),uses:by.get(en).length,...(ones.has(en)?{one:ones.get(en)}:{}),placeholders:[...new Set(en.match(/\{\d+\}/g)||[])].sort(),maxLen:Math.max(4,Math.round(en.trim().length*1.3))})));
const long={};
for(const l of ['ru','fr']){
  const old=load(l+'-ui.json'),extra=load(l+'-extra-not-in-code.json'),all={...extra,...Object.fromEntries(Object.entries(old).filter(([k,v])=>!k.startsWith('_')&&v))};
  const d={},done=texts.filter(t=>all[t]);
  for(const t of texts)d[t]=all[t]||'';
  save(l+'-ui.json',{_language:l,_format:old._format,_done:done.length,_total:texts.length,...d});
  save(l+'-extra-not-in-code.json',Object.fromEntries(Object.entries(all).filter(([k])=>!by.has(k))));
  long[l]=done.filter(t=>typeof d[t]==='string'&&d[t].length>t.trim().length*1.3+2).map(t=>({en:t,tr:d[t],enLen:t.length,trLen:d[t].length}));
  console.log(l,'translated',done.length,'of',texts.length,'too long',long[l].length);
}
save('_long-translations.json',long);

// The texts of the data files. Names of ships, ports and villages are not here. Notes for the developer are left out.
const NOTE=/^(_.*|note|notes|comment|about)$/i;
const data={};
const isText=(v)=>(/ /.test(v)&&/[A-Za-z]{3}/.test(v))||(/^[A-Z' !?.-]{3,}$/.test(v));
const dig=(v,p,key)=>{
  if(typeof v==='string'){if(isText(v)&&!NOTE.test(key))data[p]=v;}
  else if(Array.isArray(v))v.forEach((x,i)=>dig(x,p+'['+i+']',key));
  else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))dig(x,p.endsWith(':')?p+k:p+'.'+k,k);
};
for(const f of ['tavern','gazette','about','sides','rules','secrets','governors','ammo','boarding'])dig(JSON.parse(fs.readFileSync(path.join(root,'data',f+'.json'),'utf8')),f+'.json:','');
save('data-texts-en.json',data);
for(const l of ['ru','fr']){const old=load('data-texts-'+l+'.json');save('data-texts-'+l+'.json',Object.fromEntries(Object.keys(data).map(k=>[k,old[k]||''])));}
console.log('data texts',Object.keys(data).length);

// Names that are translated (your answer 28 Dec): ports, islands, classes of ships, and the words under the pictures of the ports.
// Ships and pirates keep their names.
const names={};
const json=(f)=>JSON.parse(fs.readFileSync(path.join(root,'data',f+'.json'),'utf8'));
const name=(v,where)=>{if(typeof v==='string'&&/^[A-Z]/.test(v))names[v]=where;};
const seek=(v,where,fields)=>{if(Array.isArray(v))v.forEach(x=>seek(x,where,fields));else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))fields.includes(k)&&typeof x==='string'?name(x,where):seek(x,where,fields);};
seek(json('map'),'map.json',['name','island']);
seek(json('islandsGenerated'),'islandsGenerated.json',['name']);
seek(json('ships'),'ships.json',['name']);
seek(json('portPictures'),'portPictures.json',['caption']);
for(const k of Object.keys(json('villageLand').villages||json('villageLand')))name(k,'villageLand.json');
save('names-en.json',names);
for(const l of ['ru','fr']){const old=load('names-'+l+'.json');save('names-'+l+'.json',Object.fromEntries(Object.keys(names).sort().map(k=>[k,old[k]||''])));}
console.log('names',Object.keys(names).length);

// What the game reads: every translation there is, by its English text. A name also in capitals, as most screens show it.
for(const l of ['ru','fr']){
  const all={};
  const put=(en,v)=>{if(v&&!(en in all))all[en]=v;};
  for(const [en,v] of Object.entries(load(l+'-ui.json')))if(!en.startsWith('_'))put(en,v);
  const texts2=load('data-texts-'+l+'.json');
  for(const [k,v] of Object.entries(texts2))put(data[k],v);
  for(const [en,v] of Object.entries(load('more-'+l+'.json')))if(!en.startsWith('_'))put(en,v);
  for(const [en,v] of Object.entries(load('names-'+l+'.json'))){put(en,v);if(v)put(en.toUpperCase(),v.toUpperCase());}
  fs.mkdirSync(path.join(root,'data/lang'),{recursive:true});
  fs.writeFileSync(path.join(root,'data/lang',l+'.json'),JSON.stringify(Object.fromEntries(Object.keys(all).sort().map(k=>[k,all[k]])),null,1)+'\n');
  console.log(l,'in the game',Object.keys(all).length);
}

// Collects every English text of the game from the code into docs/translations/catalog-ui.json and keeps the translations already made.
// Run from the root of the repository (TypeScript 7 of the game has no parser for scripts, so TypeScript 5 is taken for this run only):
//   npm install --no-save --prefix /tmp/ts5 typescript@5
//   node tools/extract_ui_strings.cjs /tmp/ts5/node_modules/typescript
// Translations of texts that are gone from the code move to {ru,fr}-extra-not-in-code.json: nothing is thrown away.
const path=require('path'),fs=require('fs');
const ts=require(path.resolve(process.argv[2]||'typescript'));
const repo=path.resolve(__dirname,'..');
const root=path.join(repo,'client/src');
const dirs=['scenes','view','sim','net'];
const out=[];
function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())walk(p);else if(p.endsWith('.ts')&&!p.endsWith('.test.ts'))file(p);}}
function textLike(s){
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
  function skip(n){ // imports, type literal, property names, comparisons
    const par=n.parent; if(!par)return false;
    if(ts.isImportDeclaration(par)||ts.isExportDeclaration(par)||ts.isLiteralTypeNode(par)||ts.isPropertyAssignment(par)&&par.name===n||ts.isElementAccessExpression(par)&&par.argumentExpression===n)return true;
    if(ts.isBinaryExpression(par)&&[ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(par.operatorToken.kind))return true;
    if(ts.isCaseClause(par))return true;
    if(ts.isCallExpression(par)){const t=par.expression.getText(sf);if(/^(console\.|document\.|JSON\.|String|Symbol|require|import|assert|expect|describe|it|test)|\.(getItem|setItem|removeItem|on|once|off|emit|add|has|get|set|startsWith|endsWith|includes|indexOf|test|match|replace|split|querySelector|setAttribute|getElementById|addEventListener|createElement)$/.test(t))return true;}
    return false;}
  function visit(n){
    if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)){ if(!skip(n)&&textLike(n.text))add(n,n.text); }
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
for(const o of out)if(!noise(o.text)&&!english.test(o.file))by.set(o.text,[...(by.get(o.text)||[]),o.file+':'+o.line]);
const texts=[...by.keys()].sort();
const D=path.join(repo,'docs/translations');
const save=(n,v)=>fs.writeFileSync(path.join(D,n),JSON.stringify(v,null,1)+'\n');
const load=(n)=>{try{return JSON.parse(fs.readFileSync(path.join(D,n),'utf8'));}catch{return {};}};
save('catalog-ui.json',texts.map(en=>({en,where:by.get(en).slice(0,3),uses:by.get(en).length,placeholders:[...new Set(en.match(/\{\d+\}/g)||[])].sort(),maxLen:Math.max(4,Math.round(en.trim().length*1.3))})));
const long={};
for(const l of ['ru','fr']){
  const old=load(l+'-ui.json'),extra=load(l+'-extra-not-in-code.json'),all={...extra,...Object.fromEntries(Object.entries(old).filter(([k,v])=>!k.startsWith('_')&&v))};
  const d={},done=texts.filter(t=>all[t]);
  for(const t of texts)d[t]=all[t]||'';
  save(l+'-ui.json',{_language:l,_format:old._format,_done:done.length,_total:texts.length,...d});
  save(l+'-extra-not-in-code.json',Object.fromEntries(Object.entries(all).filter(([k])=>!by.has(k))));
  long[l]=done.filter(t=>d[t].length>t.trim().length*1.3+2).map(t=>({en:t,tr:d[t],enLen:t.length,trLen:d[t].length}));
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
for(const f of ['howto','tavern','gazette','about','sides','secrets','governors','ammo','boarding'])dig(JSON.parse(fs.readFileSync(path.join(root,'data',f+'.json'),'utf8')),f+'.json:','');
save('data-texts-en.json',data);
for(const l of ['ru','fr']){const old=load('data-texts-'+l+'.json');save('data-texts-'+l+'.json',Object.fromEntries(Object.keys(data).map(k=>[k,old[k]||''])));}
console.log('data texts',Object.keys(data).length);

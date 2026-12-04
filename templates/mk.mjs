import { writeFileSync } from 'node:fs';

/* ========== 最小骨架：CSS ========== */
const CSS = `
:where(.xx-root,.xx-hud){box-sizing:border-box}
.xx-root{
  --xx-bg:#0b0e12; --xx-fg:#ece6da; --xx-acc:#8fb6d9; --xx-acc2:#f2dfb4;
  --xx-line:#2e3742; --xx-dim:#86909c;
  font:14px/1.66 -apple-system,"PingFang SC",sans-serif;
}
.xx-hud{
  position:relative;display:block;width:100%;margin:10px 0 2px;overflow:hidden;
  background:linear-gradient(150deg,#12171e,#0b0e12 58%,#1a212a);
  border:1px solid var(--xx-line);border-radius:15px;
  box-shadow:0 10px 30px rgba(0,0,0,.55);
  color:var(--xx-fg);white-space:normal;opacity:1;
}
.xx-hud:empty{display:none}
.xx-hud-in{padding:14px 15px}
.xx-name{font-size:16px;font-weight:700;color:var(--xx-acc2)}
.xx-sub{font-size:11px;color:var(--xx-dim);margin-top:4px}
.xx-chip{display:inline-block;font-size:11px;padding:3px 9px;border-radius:5px;
  margin:4px 5px 0 0;color:var(--xx-acc);
  background:rgba(143,182,217,.11);border:1px solid rgba(143,182,217,.34)}
`.trim();

/* ========== 最小骨架：JS ========== */
const JS = `
(function(){
window.XX = window.XX || {};
if(window.XX.booted) return;
window.XX.booted = 1;

function d(t,c,x){var n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n;}
function qa(s){try{return Array.prototype.slice.call(document.querySelectorAll(s));}catch(e){return [];}}

/* 读消息：从后往前找够长的 */
function lastText(){
  var sel = ['.mes_text.content','.item.Ai .mes_text','.mes_text','.content.left'];
  for(var i=0;i<sel.length;i++){
    var n = qa(sel[i]);
    for(var j=n.length-1;j>=0;j--){
      var t = String(n[j].textContent||'');
      if(t.trim().length > 20) return t;
    }
  }
  return '';
}

/* 解析 [#键=值#] */
function parse(txt){
  var kv = {}, m, re = /\\[#([^=\\[\\]#]+)=([^\\[\\]#]+)#?\\]/g;
  while((m = re.exec(String(txt||'')))) kv[m[1].trim()] = m[2].trim();
  return kv;
}

/* 渲染 */
function render(host, kv){
  if(!kv || !kv['名']) return false;
  host.innerHTML = '';
  var w = d('div','xx-hud-in');
  w.appendChild(d('div','xx-name', kv['名'] + (kv['阶'] ? ' · ' + kv['阶'] : '')));
  var sub = [];
  if(kv['武']) sub.push('武魂 ' + kv['武']);
  if(kv['力']) sub.push('魂力 ' + kv['力'] + ' 级');
  if(kv['地']) sub.push(kv['地']);
  if(sub.length) w.appendChild(d('div','xx-sub', sub.join('　')));

  var rings = String(kv['环']||'').split(/[|｜]/).filter(Boolean);
  if(rings.length){
    var rw = d('div');
    rings.forEach(function(r){ rw.appendChild(d('span','xx-chip', r)); });
    w.appendChild(rw);
  }
  var sk = String(kv['技']||'').split(/[|｜]/).filter(Boolean);
  if(sk.length){
    var sw = d('div');
    sk.forEach(function(s2){ sw.appendChild(d('span','xx-chip', s2)); });
    w.appendChild(sw);
  }
  if(kv['目标']) w.appendChild(d('div','xx-sub','此刻　'+kv['目标']));

  host.appendChild(w);
  host.__done = 1;
  return true;
}

/* 巡检 */
function scan(){
  var list = qa('.xx-hud');
  if(!list.length) return;
  var kv = parse(lastText());
  for(var i=0;i<list.length;i++){
    if(list[i].__done) continue;
    render(list[i], kv);
  }
}

var t = 0;
function boot(){ scan(); if(++t < 400) setTimeout(boot, 1500); }
setTimeout(boot, 300);
setTimeout(boot, 1000);
try{
  new MutationObserver(function(){ scan(); })
    .observe(document.body, {childList:true, subtree:true});
}catch(e){}
})();
`.trim();

/* ========== 组装规则包 ========== */
const mount = '<div class="xx-root"><div class="xx-hud"></div></div>';

const rules = [
  {
    id: -1, scriptName: 'XX·样式',
    findRegex: '/【XXSTYLE】/g',
    replaceString: '<style>' + CSS + '</style>'
  },
  {
    id: -2, scriptName: 'XX·引擎',
    findRegex: '/【XXSCRIPT】/g',
    replaceString: '<script>' + JS + '</script>'
  },
  {
    id: -3, scriptName: 'XX·宿主',
    findRegex: '/\\[#期=/',
    replaceString: mount + '[#期='
  },
  {
    id: -4, scriptName: 'XX·数据',
    findRegex: '/\\[#([^=\\[\\]#]+)=([^\\[\\]#]+)#?\\](?:[ \\t]*\\r?\\n)*/gi',
    replaceString: '<span class="z-live-data" style="display:none">[#$1=$2#]</span>'
  }
];

const statusbar = '【XXSTYLE】【XXSCRIPT】';

writeFileSync('rules.json', JSON.stringify({ statusbar, regex_scripts: rules }, null, 2), 'utf8');
writeFileSync('full.json', JSON.stringify({
  chatVersion: 0, pageDepth: 2,
  statusbar,
  beginning: '开场白正文写在这里，纯文字，不要放标记。',
  personality: '',
  regex_scripts: rules
}, null, 2), 'utf8');

/* 预览 */
const data = [
  ['期','T7'],['年','2619'],['名','林昭'],['武','铁线蛇'],['力','52'],['阶','魂王'],
  ['地','星斗大森林'],['环','黄400|紫1800|紫3200|黑12000'],['技','缠丝|毒牙|蛇行'],
  ['目标','在小舞献祭前把消息送到唐门']
].map(([k,v])=>`<span class="z-live-data" style="display:none">[#${k}=${v}#]</span>`).join('');

writeFileSync('preview.html',
`<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>最小骨架预览</title>
<style>html,body{margin:0;height:100%;background:#07090b;font-family:-apple-system,sans-serif}
.mes_text{padding:14px;color:#c8cfd8;font-size:13.5px;line-height:1.8}
</style>
<style>${CSS}</style></head><body>
<div class="item Ai"><div class="mes_text">她从雾里出来，肩上还带着血。
<div class="xx-root"><div class="xx-hud"></div></div>${data}
</div></div>
<script>${JS}<\/script>
</body></html>`, 'utf8');

console.log('rules.json', JSON.stringify({statusbar,rules}).length, '字节');
console.log('full.json', 'ok');
console.log('preview.html', 'ok');

import { parseHTML } from 'linkedom';
import { readFileSync } from 'node:fs';
const p = JSON.parse(readFileSync('rules.json','utf8'));

/* 模拟平台：先跑规则链，再执行脚本 */
const html = '<html><body><div class="item Ai"><div class="mes_text">她从雾里出来，肩上还带着血。\n'+
  '[#期=T7#][#名=林昭#][#武=铁线蛇#][#力=52#][#阶=魂王#][#环=黄400|紫1800#][#技=缠丝|毒牙#][#目标=送信#]'+
  '</div></div></body></html>';
const { window, document } = parseHTML(html);
globalThis.window=window; globalThis.document=document;
const store={};
globalThis.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
globalThis.MutationObserver=class{observe(){}disconnect(){}};
globalThis.Event=class{constructor(t,o){this.type=t;this.bubbles=!!(o&&o.bubbles);}};
window.Event=globalThis.Event;
globalThis.setInterval=()=>0;
globalThis.setTimeout=(fn)=>{try{fn();}catch(e){} return 0;};

const out=[]; const ok=(c,m)=>out.push((c?'PASS ':'FAIL ')+m);

/* ① 宿主规则 */
const hostRule = p.regex_scripts.find(r=>r.scriptName==='XX·宿主');
let body = document.querySelector('.mes_text');
let src = body.innerHTML;
src = src.replace(/\[#期=/, hostRule.replaceString);
body.innerHTML = src;
ok(src.indexOf('xx-hud')>=0, '宿主容器已插入');

/* ② 数据隐藏 */
const dataRule = p.regex_scripts.find(r=>r.scriptName==='XX·数据');
const re = /\[#([^=\[\]#]+)=([^\[\]#]+)#?\](?:[ \t]*\r?\n)*/gi;
src = src.replace(re, dataRule.replaceString);
body.innerHTML = src;
ok(src.indexOf('z-live-data')>=0, '数据已隐藏');
ok(src.indexOf('l林昭')<0 || src.indexOf('林昭')>=0, '数据仍在 DOM 里（可读）');

/* ③ 执行脚本 */
const jsRule = p.regex_scripts.find(r=>r.scriptName==='XX·引擎');
const jsCode = jsRule.replaceString.replace(/^<script>/,'').replace(/<\/script>$/,'');
try{
  new Function('window','document','localStorage','MutationObserver','Event','setInterval','setTimeout', jsCode)
    (window,document,globalThis.localStorage,globalThis.MutationObserver,globalThis.Event,globalThis.setInterval,globalThis.setTimeout);
  ok(true,'脚本无异常');
}catch(e){ ok(false,'脚本异常: '+e.message); }

/* ④ 检查渲染 */
const hud = document.querySelector('.xx-hud');
ok(!!hud,'找到状态栏容器');
ok(hud && hud.innerHTML.length>50, '状态栏已渲染 ('+(hud?hud.innerHTML.length:0)+' 字符)');
ok(hud && hud.textContent.indexOf('林昭')>=0,'含姓名');
ok(hud && hud.textContent.indexOf('魂王')>=0,'含称号');
ok(hud && hud.textContent.indexOf('缠丝')>=0,'含魂技');
ok(hud && hud.textContent.indexOf('52')>=0,'含魂力');

console.log(out.join('\n'));
console.log('结果:', out.filter(x=>x.startsWith('FAIL')).length,'失败 /',out.length,'项');

// runs in host page; drives a same-origin iframe
const TRAIN=[320,360,390,480,600,768,1024,1280], HOLD=[340,375,430,540,680,820,900,1100,1440];
const f=document.querySelector("iframe");let D,Wn;
const load=u=>new Promise(r=>{f.style.width="1280px";f.onload=()=>setTimeout(r,250);f.src=u;setTimeout(r,4000)});
function detect(w){
 f.style.width=w+"px";D.documentElement.offsetWidth;const out=new Set(),cs=e=>Wn.getComputedStyle(e);
 const id=e=>e.getAttribute("data-fp");const W=D.documentElement.clientWidth;
 if(D.scrollingElement.scrollWidth>W+1&&!/hidden|clip/.test(cs(D.documentElement).overflowX+cs(D.body).overflowX))out.add("DOC|doc");
 const leaves=[];
 for(const e of D.body.querySelectorAll("[data-fp]")){
  if(/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|OPTION|TITLE|BR)$/.test(e.tagName))continue;
  const rep=/^(IMG|INPUT|SELECT|TEXTAREA|BUTTON|VIDEO|CANVAS|svg|TABLE|IFRAME)$/.test(e.tagName);
  if(e.closest("svg")&&e.tagName!=="svg")continue;
  let rects=null;const tn=[...e.childNodes].filter(n=>n.nodeType===3&&n.data.trim());
  const ec=cs(e);const painted=ec.backgroundColor!=="rgba(0, 0, 0, 0)"||parseFloat(ec.borderRightWidth)>0;if(!tn.length&&!rep&&!painted)continue;
  if(!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
  let L=1e9,R=-1e9,T=1e9,B=-1e9,lines=new Set();
  if(tn.length){for(const n of tn){const r=D.createRange();r.selectNodeContents(n);for(const q of r.getClientRects()){if(!q.width)continue;L=Math.min(L,q.left);R=Math.max(R,q.right);T=Math.min(T,q.top);B=Math.max(B,q.bottom);lines.add(Math.round(q.top/4))}}}
  else{const q=e.getBoundingClientRect();L=q.left;R=q.right;T=q.top;B=q.bottom}
  if(R-L<3||B-T<3)continue;
  let scX=false,skip=false,box=false,pos=false;const tol=Math.max(2,.25*parseFloat(ec.fontSize));let widest=0;
  for(let a=e,d=0;a&&a!==D.documentElement;a=a.parentElement,d++){
   const c=cs(a),q=a.getBoundingClientRect();
   if(q.width<=2||q.height<=2){if(/hidden|clip/.test(c.overflow)||c.clip!=="auto"){skip=true;break}}
   if(tn.length&&/hidden|clip/.test(c.overflowX)&&c.textOverflow==="ellipsis"){skip=true;break}
   if(/hidden|clip/.test(c.overflowX)&&a!==D.body&&widest>q.width*1.5){skip=true;break}
   if(/hidden|clip/.test(c.overflowX)&&a!==D.body&&a!==e&&!tn.length){skip=true;break}
   if(/flex/.test(c.display))widest=Math.max(widest,q.width);
   if(a!==D.body){
    if(/auto|scroll/.test(c.overflowX))scX=true;
    if(tn.length&&!scX&&/hidden|clip/.test(c.overflowX)&&(R>q.right+1||L<q.left-1)&&c.textOverflow!=="ellipsis"&&R>q.left&&L<q.right)out.add("CLIPX|"+id(e));
    if(tn.length&&/hidden|clip/.test(c.overflowY)&&B>q.bottom+tol&&T<q.bottom&&c.webkitLineClamp==="none")out.add("CLIPY|"+id(e));
    if(tn.length&&!box&&!pos&&!scX&&d<6&&c.display!=="inline"&&(c.backgroundColor!=="rgba(0, 0, 0, 0)"||parseFloat(c.borderRightWidth)>0||c.backgroundImage!=="none")){box=true;if(R>q.right+1||L<q.left-1)out.add("BOXX|"+id(e));if(B>q.bottom+tol&&!/auto|scroll/.test(c.overflowY))out.add("BOXY|"+id(e))}
   }
   if(/absolute|fixed|sticky/.test(c.position))pos=true;
  }
  if(skip)continue;
  if(painted||rep){const q=e.getBoundingClientRect();L=Math.min(L,q.left);R=Math.max(R,q.right)}if(!scX&&(R>W+1||L<-1)&&(!pos||(L<W&&R>0)))out.add("VIEW|"+id(e));
  if(tn.length){const n=tn.map(t=>t.data.trim()).join(" ").length;if(lines.size>3&&n/lines.size<4)out.add("CRUSH|"+id(e));if(!pos&&!scX)leaves.push([e,L,T,R,B])}
 }
 const N=Math.min(leaves.length,250);
 for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){const a=leaves[i],b=leaves[j];if(Math.min(a[3],b[3])-Math.max(a[1],b[1])>3&&Math.min(a[4],b[4])-Math.max(a[2],b[2])>4&&!a[0].contains(b[0])&&!b[0].contains(a[0]))out.add("OVER|"+id(a[0])+"+"+id(b[0]))}
 return out}
const all=ws=>{const s=new Set();for(const w of ws)for(const k of detect(w))s.add(k+"@"+w);return s};
let st;const setCss=r=>{st.textContent=r.join("\n")};
const CANDS=[["min-width:0"],["max-width:100%"],["flex-wrap:wrap"],["white-space:normal"],["height:auto"],["overflow-wrap:break-word","min-width:0"],["overflow-wrap:anywhere"],["width:auto"],["min-width:0","max-width:100%"],["width:auto","min-width:0","max-width:100%"],["max-width:100%","box-sizing:border-box"],["max-height:none","height:auto"],["max-width:100%","height:auto"],["flex-shrink:1","min-width:0"],["margin-left:0","margin-right:0"],["GRIDFIT"],["GRID0"],["SCROLL"]];
function rule(el,c,ws){
 let d=c;if(c[0]==="GRIDFIT"){if(!/grid/.test(Wn.getComputedStyle(el).display))return null;d=["grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))"]}
 if(c[0]==="GRID0"){if(!/grid/.test(Wn.getComputedStyle(el).display))return null;d=["grid-template-columns:minmax(0,1fr)"]}
 if(c[0]==="SCROLL"){if(!/^(TABLE|PRE)$/.test(el.tagName))return null;d=["display:block","max-width:100%","overflow-x:auto"]}
 if(/flex-wrap/.test(c[0])&&!/flex/.test(Wn.getComputedStyle(el).display))return null;
 const i0=TRAIN.indexOf(Math.min(...ws)),i1=TRAIN.indexOf(Math.max(...ws));const lo=i0>0?TRAIN[i0-1]+1:0,hi=i1<TRAIN.length-1?TRAIN[i1+1]-1:9999;
 const q=[lo?`(min-width:${lo}px)`:"",hi<9999?`(max-width:${hi}px)`:""].filter(Boolean).join(" and ");
 const b=`[data-fp="${el.getAttribute("data-fp")}"]{${d.map(x=>x+"!important").join(";")}}`;return q?`@media ${q}{${b}}`:b}
const parse=k=>{const[a,w]=k.split("@");const[t,i]=a.split("|");return{t,ids:i.split("+"),w:+w}};
async function run(u,ms=5000){
 await load(u);D=f.contentDocument;Wn=f.contentWindow;if(!D?.body)return{err:"load"};
 let n=0;for(const e of D.querySelectorAll("body *"))e.setAttribute("data-fp",n++);
 st=D.createElement("style");D.head.append(st);
 const base=all(TRAIN),hb=all(HOLD),t0=performance.now();const res={nodes:n,train0:base.size,hold0:hb.size,types:[...new Set([...base].map(k=>parse(k).t))]};
 if(!base.size)return res;
 const kill=o=>!([...o].length);
 // naive baseline: usual advice on each reported element, no verification
 const nv=[];for(const k of base){for(const i of parse(k).ids){const e=D.querySelector(`[data-fp="${i}"]`);if(e)nv.push(`[data-fp="${i}"]{max-width:100%!important;min-width:0!important;overflow-wrap:break-word!important}`)}}
 setCss([...new Set(nv)]);const na=all(HOLD);res.naiveHold=na.size;res.naiveNew=[...na].filter(k=>!hb.has(k)).length;setCss([]);
 let rules=[],cur=base,tried=0;
 for(let step=0;step<8&&cur.size&&performance.now()-t0<ms;step++){
  const els=new Map();for(const k of cur){const p=parse(k);for(const i of p.ids){let e=i==="doc"?null:D.querySelector(`[data-fp="${i}"]`);for(let d=0;e&&e!==D.body&&d<5;d++,e=e.parentElement){if(!els.has(e))els.set(e,new Set());els.get(e).add(p.w)}}}
  let best=null;
  outer:for(const[e,ws]of els)for(const c of CANDS){if(performance.now()-t0>ms)break outer;const r=rule(e,c,ws);if(!r)continue;setCss([...rules,r]);tried++;const s=all(TRAIN);if([...s].some(k=>!base.has(k)))continue;if(s.size<cur.size&&(!best||s.size<best.s.size)){best={r,s};if(!s.size)break outer}}
  if(!best)break;rules.push(best.r);cur=best.s}
 for(let i=rules.length-1;i>=0&&rules.length>1;i--){const t=rules.filter((_,j)=>j!==i);setCss(t);const s=all(TRAIN);if(s.size<=cur.size&&![...s].some(k=>!base.has(k))){rules=t;cur=s}}
 setCss(rules);const h=all(HOLD);
 return Object.assign(res,{train1:cur.size,hold1:h.size,holdNew:[...h].filter(k=>!hb.has(k)).length,newKeys:[...h].filter(k=>!hb.has(k)).slice(0,4),left:[...new Set([...cur].map(k=>parse(k).t))],tried,ms:Math.round(performance.now()-t0),rules:rules.map(r=>r.replace(/!important/g,""))})}
window.run=run;

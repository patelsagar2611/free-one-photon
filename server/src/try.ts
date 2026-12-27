// A bare page for trying the shared photon on your own computer, until the real view exists. Never served live.
export const TRY = `<!DOCTYPE html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shared photon: test page</title>
<style>
body{margin:0 auto;max-width:900px;padding:16px;font:16px/1.4 system-ui,sans-serif;background:#150a26;color:#fff4d9}
h1{font-size:20px;margin:0 0 8px}p{margin:6px 0;min-height:1.4em}
.v{display:grid;grid-template-columns:1fr 1fr;gap:12px}canvas{width:100%;background:#1f1033;border-radius:8px}figure{margin:0}figcaption{font-size:14px;color:#c9bbd6}
button{font:600 16px system-ui;min-height:48px;padding:0 18px;border:0;border-radius:24px;cursor:pointer}
#push{background:#fff4d9;color:#2e0400}#boost{background:#e0a526;color:#2e0400}button:disabled{opacity:.45;cursor:default}
.t{margin-top:20px;border-top:1px solid #55406b;padding-top:10px}.t button{background:#443058;color:#fff4d9;min-height:40px}
</style>
<h1>Shared photon: test page</h1>
<p id="info">Connecting</p>
<div class="v"><figure><canvas id="all" width="600" height="600"></canvas><figcaption>The whole Sun, from the front</figcaption></figure><figure><canvas id="near" width="600" height="600"></canvas><figcaption>Close up, following the photon. Gold is yours</figcaption></figure></div>
<p id="news"></p>
<button id="push">Push: 7 months</button> <button id="boost">Boost</button>
<div class="t"><p>Only on this computer:</p><button data-t='{"tank":12000}'>Half fill the boost</button> <button data-t='{"tank":24000}'>Fill the boost</button> <button data-t='{"depth":0.95}'>Move it near the edge</button> <button data-t='{"depth":0.9995}'>Move it to the very edge</button></div>
<script>
const $=id=>document.getElementById(id),nf=x=>Math.floor(x).toLocaleString("en-US");
let ws,s=null,path=[],mine=[],queue=[],online=0,tank=0,at=0,busy=0,last="",held=0,sent=0,pushedOn=0;
const news=t=>{$("news").textContent=t};
const decode=t=>{const b=Uint8Array.from(atob(t),c=>c.charCodeAt(0)),v=new DataView(b.buffer),o=[];for(let i=0;i<b.length;i+=6)o.push([v.getInt16(i,true)/32767,v.getInt16(i+2,true)/32767,v.getInt16(i+4,true)/32767]);return o};
function open(){
  ws=new WebSocket(location.origin.replace("http","ws")+"/live");
  ws.onopen=()=>ws.send('{"type":"join"}');
  ws.onclose=()=>{s=null;$("info").textContent="Lost the connection. Trying again.";setTimeout(open,1500)};
  ws.onmessage=e=>{const m=JSON.parse(e.data);
    if(m.type==="hello"){if(!s||s.photon!==m.photon)mine=[];s=m;path=decode(m.path);path.push(m.pos);queue=[];online=m.online;tank=m.tank;at=Date.now()}
    if(m.type==="online")online=m.count;
    if(m.type==="moved"){let from=path[path.length-1];const own=new Set();for(const[a,n]of m.mine)for(let i=a;i<a+n;i++)own.add(i);
      m.points.forEach((p,i)=>{if(own.has(i))mine.push([from,p]);path.push(p);from=p});s.years=m.years;s.pushes=m.pushes;s.people=m.people;tank=m.tank;at=Date.now()}
    if(m.type==="boost"){busy=Date.now()+m.seconds*1000;news(m.mine?"Your boost!":"Someone just used the boost.");queue=m.points.map((p,i)=>({p,mine:m.mine,t:Date.now()+(i+1)/m.points.length*m.seconds*1000}));s.years=m.years;tank=0;at=Date.now()}
    if(m.type==="escape"){const wait=Math.max(0,busy-Date.now());setTimeout(()=>{news((m.mine?"You freed it! ":"It's out! ")+"Photon "+m.photon+" took "+nf(m.years)+" years and "+nf(m.pushes)+" pushes from "+m.people+" people. The next one has started.");ws.send('{"type":"join"}')},wait+300)}
  };
}
const first=()=>{const f=pushedOn!==s.photon;pushedOn=s.photon;return f};
function flush(){if(!s||!held||Date.now()<busy)return;while(held>0){const n=Math.min(10,held);ws.send(JSON.stringify({type:"push",count:n,first:first()}));held-=n}sent=Date.now()}
let timer=0;const tap=()=>{held++;if(Date.now()-sent>1000)flush()};
$("push").onpointerdown=()=>{tap();timer=setInterval(tap,200)};
const up=()=>{clearInterval(timer);timer=0};onpointerup=up;onblur=up;setInterval(()=>{if(Date.now()-sent>1000)flush()},100);
$("boost").onclick=()=>s&&ws.send(JSON.stringify({type:"boost",badges:0,first:first()}));
for(const b of document.querySelectorAll("[data-t]"))b.onclick=()=>ws.send(JSON.stringify({type:"test",...JSON.parse(b.dataset.t)}));
function draw(id,scale,centre){const c=$(id).getContext("2d"),q=p=>[300+(p[0]-centre[0])*scale,300-(p[1]-centre[1])*scale];
  c.clearRect(0,0,600,600);c.lineJoin="round";c.strokeStyle="#ff9d3c";c.lineWidth=2;c.beginPath();c.arc(...q([0,0]),scale,0,7);c.stroke();
  c.strokeStyle="#b79be0";c.lineWidth=id==="all"?1.5:2.5;c.beginPath();for(const p of path)c.lineTo(...q(p));c.stroke();
  c.strokeStyle="#ffd34d";c.lineWidth=id==="all"?2:3.5;c.beginPath();for(const[a,b]of mine){c.moveTo(...q(a));c.lineTo(...q(b))}c.stroke();
  c.fillStyle="#fff";const h=q(path[path.length-1]);c.beginPath();c.arc(...h,6,0,7);c.fill()}
(function frame(){requestAnimationFrame(frame);if(!s||!path.length)return;
  while(queue.length&&queue[0].t<=Date.now()){const x=queue.shift();if(x.mine)mine.push([path[path.length-1],x.p]);path.push(x.p)}
  const p=path[path.length-1],r=Math.hypot(...p),quiet=(Date.now()-at)/1000,b=Math.min(24000,quiet<10?tank:tank+quiet/3.6),wait=Date.now()<busy;
  $("info").textContent=online+(online===1?" person":" people")+" here. Photon "+s.photon+", "+nf(s.years)+" years, "+nf(s.pushes)+" pushes. "+nf((1-r)*695700)+" km from the surface.";
  $("boost").textContent="Boost: "+nf(b)+" years";$("boost").disabled=b<170||wait;$("push").disabled=wait;
  draw("all",285,[0,0]);draw("near",5000,p)})();
open();
</script></html>`;

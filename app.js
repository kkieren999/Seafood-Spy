/* Molecule Heist UI */
(function ui(){
"use strict";
const G=window.Heist,$=id=>document.getElementById(id);
let s=null,mode=null,me=0,peer=null,conn=null,session=0,botTimer=null,waiting=false,netReady=false,level="smart",roomTimer=null;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const name=p=>mode==="local"?"Player "+(p+1):p===me?"You":mode==="bot"?"Lab rival":"Friend";
const show=(id,on)=>{$(id).hidden=!on};
const network=t=>{$("network").textContent=t;show("network",!!t)};
function cleanup(){session++;clearTimeout(botTimer);clearTimeout(roomTimer);waiting=false;netReady=false;const old=peer;peer=null;conn=null;if(old)old.destroy()}
function menu(){cleanup();s=null;mode=null;show("lobby",true);show("game",false);show("home",false);show("room",false);network("");for(const id of ["solo","local","host","join"])$(id).disabled=false}
function enter(){show("lobby",false);show("game",true);show("home",true);render()}
function start(m){cleanup();mode=m;me=0;level=$("difficulty").value;s=G.create(m,Number($("target").value));enter()}
function send(data){if(conn&&conn.open){try{conn.send(data);return true}catch(e){disconnect("Connection lost. Return to menu to start another game.");}}return false}
function sync(){if(mode==="host"&&netReady)send({type:"state",state:s})}
function disconnect(t){netReady=false;waiting=false;clearTimeout(roomTimer);if(s&&["host","guest"].includes(mode)){render();$("message").textContent=t}else{show("room",false);network(t);for(const id of ["solo","local","host","join"])$(id).disabled=false}}
function after(){render();sync();scheduleBot()}
function dispatch(a){
if(!s||s.winner!==null)return;
const p=mode==="local"?G.actor(s):me;
if(G.actor(s)!==p||waiting||(["host","guest"].includes(mode)&&!netReady))return;
if(mode==="guest"){waiting=true;render();if(!send({type:"action",action:a})){waiting=false;render()}return}
if(G.apply(s,p,a))after()
}
function scheduleBot(){clearTimeout(botTimer);if(mode!=="bot"||!s||s.winner!==null||G.actor(s)!==1)return;const ticket=session;botTimer=setTimeout(()=>{if(ticket!==session||!s||G.actor(s)!==1)return;const a=G.botAction(s,1,level);if(G.apply(s,1,a))after();else $("message").textContent="The rival could not move. Restart from the menu."},430)}
function atom(x,i,can){const e=G.E[x];let svg='<svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="4" fill="#315763"/>';const max=e[3].length;for(let j=0;j<max;j++){let r=7+(j+1)*34/max;svg+='<circle cx="44" cy="44" r="'+r+'" fill="none" stroke="#589fac" stroke-width=".6"/>';for(let k=0;k<e[3][j];k++){let a=2*Math.PI*k/e[3][j]-Math.PI/2;svg+='<circle cx="'+(44+r*Math.cos(a))+'" cy="'+(44+r*Math.sin(a))+'" r="'+(max>4?1.05:2)+'" fill="#a2e5e7"/>'}}svg+="</svg>";return '<button class="atom '+(["Au","Pt"].includes(x)?"rare":"")+'" data-take="'+i+'" aria-label="Collect '+e[0]+'" '+(can?"":"disabled")+'><span class="z">'+e[1]+' ♦</span>'+svg+'<b>'+x+'</b><span class="ename">'+e[0]+'</span><span class="mass">'+e[2]+'</span><span class="powername">'+(e[5]||"&nbsp;")+'</span></button>'}
function inv(p,canPower){const list=Object.entries(G.count(s.lab[p]));return list.length?list.map(([x,n])=>'<div class="chip"><b>'+x+'</b><small>×'+n+'</small>'+(G.E[x][5]?'<small title="'+esc(G.E[x][6])+'">'+esc(G.E[x][5])+'</small>':'')+(canPower&&G.E[x][5]?'<button data-power="'+x+'" title="'+esc(G.E[x][6])+'">Use power</button>':'')+'</div>').join(""):'<span class="empty">No elements yet.</span>'}
function choices(id,list){const el=$(id),old=el.value;el.replaceChildren();for(const x of [...new Set(list)]){const o=document.createElement("option");o.value=x;o.textContent=x+" — "+G.E[x][0];el.appendChild(o)}if([...el.options].some(o=>o.value===old))el.value=old}
function render(){if(!s)return;
const p=mode==="local"?G.actor(s):me,q=1-p,active=G.actor(s),connected=!["host","guest"].includes(mode)||netReady;
const allowed=connected&&!waiting&&s.winner===null&&active===p;
const normal=allowed&&!s.pending,canTake=normal&&(!s.stepTaken||s.bonus>0);
$("modeLabel").textContent=mode==="bot"?"VS COMPUTER":mode==="local"?"LOCAL TWO PLAYER":"ONLINE FRIEND";
$("turnLabel").textContent="ROUND "+s.round+" · TARGET "+s.target;
$("scores").innerHTML=[0,1].map(k=>'<div class="score '+(s.turn===k?"active":"")+'"><b>'+name(k)+'</b><span class="num">'+s.score[k]+'</span><div class="bar"><i style="width:'+Math.min(100,s.score[k]/s.target*100)+'%"></i></div><small>'+esc(s.won[k].map(i=>G.C[i].f).join(" · ")||"No contracts completed")+'</small></div>').join("");
let msg=s.winner!==null?(s.winner===2?"Game drawn.":name(s.winner)+" wins!"):!connected?"Friend disconnected. Return to menu.":waiting?"Waiting for host…":s.pending?(name(active)+" must respond to a trade."):active!==p?name(active)+" is taking a turn…":s.bonus?"Power activated — take "+s.bonus+" extra element"+(s.bonus===1?"":"s")+".":!s.stepTaken?name(p)+": choose an element from the market.":name(p)+": claim a contract, trade, use a power or end your turn.";
$("message").textContent=msg;
$("contracts").innerHTML=s.open.map(i=>{const c=G.C[i],h=G.count(s.lab[p]),m=G.missing(c,s.lab[p]).length,b=G.missing(c,s.lab[q]).length,ready=normal&&s.stepTaken&&!s.bonus&&!s.claimed&&!m;return '<div class="contract '+(c.p>=5?"rare":"")+'"><span class="tier">'+(c.p>=5?"RARE CONTRACT":"CONTRACT")+'</span><div class="formula">'+c.f+'</div><div class="name">'+c.n+'</div><div class="pts">+'+c.p+' PTS</div><div class="atoms">'+c.r.map(x=>{const yes=h[x]>0;if(yes)h[x]--;return '<span class="'+(yes?"have":"")+'">'+(yes?"✓ ":"")+x+'</span>'}).join("")+'</div><small>'+name(p)+': '+(c.r.length-m)+'/'+c.r.length+' · '+name(q)+': '+(c.r.length-b)+'/'+c.r.length+'</small><button data-claim="'+i+'" '+(ready?"":"disabled")+'>'+(m?"Need "+m:ready?"Claim now":"Ready")+'</button></div>'}).join("");
$("market").innerHTML=s.market.map((x,i)=>atom(x,i,canTake)).join("");
$("stock").textContent=s.deck.length+" in draw pile";
$("labTitle").textContent=name(p)+" laboratory";$("rivalTitle").textContent=name(q)+" laboratory";
$("lab").innerHTML=inv(p,normal&&s.stepTaken&&!s.power&&!s.bonus);$("rival").innerHTML=inv(q,false);
$("refresh").disabled=!normal||!!s.stepTaken;$("end").disabled=!normal||!s.stepTaken||!!(s.bonus&&s.market.length);
choices("give",s.lab[p]);choices("want",s.lab[q]);$("offer").disabled=!normal||s.traded||!!s.bonus||!s.lab[p].length||!s.lab[q].length||$("give").value===$("want").value;
show("pending",!!s.pending);if(s.pending){$("offerText").textContent=name(s.pending.from)+" offers "+s.pending.give+" for "+s.pending.want+"."; $("accept").disabled=!allowed;$("decline").disabled=!allowed}
show("result",s.winner!==null);if(s.winner!==null){$("winner").textContent=s.winner===2?"Draw!":name(s.winner)+" wins!";$("rematch").disabled=mode==="guest"||mode==="host"&&!connected;$("rematch").textContent=mode==="guest"?"Host starts rematch":"Play again"}
$("logs").replaceChildren();for(const t of s.log){const li=document.createElement("li");li.textContent=t;$("logs").appendChild(li)}
}
function roomId(){return "mh2-"+Array.from(crypto.getRandomValues(new Uint8Array(7)),x=>x.toString(16).padStart(2,"0")).join("")}
function connect(m){
cleanup();mode=m;me=m==="host"?0:1;
if(!window.Peer){network("Online service could not load. Local and computer modes still work.");return}
const id=m==="host"?roomId():$("code").value.trim().toLowerCase();
if(m==="guest"&&!/^mh2-[a-f0-9]{14}$/.test(id)){network("Enter the full room code from your friend.");return}
for(const k of ["solo","local","host","join"])$(k).disabled=true;
network("Connecting to the online service…");const ticket=session;
peer=m==="host"?new Peer(id,{debug:0}):new Peer({debug:0});
const alive=()=>ticket===session;
function attach(c){if(!alive())return;if(conn){c.close();return}conn=c;
c.on("open",()=>{if(!alive())return;netReady=true;clearTimeout(roomTimer);if(m==="host"){s=G.create("online",Number($("target").value));enter();sync()}else network("Connected. Waiting for the host to start…")});
c.on("data",d=>{if(!alive()||!d||typeof d!=="object")return;
if(m==="host"&&d.type==="action"&&netReady&&s){if(G.apply(s,1,d.action))after();else sync()}
if(m==="guest"&&d.type==="state"&&d.state&&Array.isArray(d.state.market)&&Array.isArray(d.state.lab)&&Array.isArray(d.state.open)){s=d.state;waiting=false;enter()}
});
c.on("close",()=>{if(alive())disconnect("Friend disconnected. Return to the menu to reconnect.")});
c.on("error",()=>{if(alive())disconnect("Peer connection failed. Try a different network or local mode.")})
}
peer.on("open",()=>{if(!alive())return;if(m==="host"){show("room",true);$("roomcode").textContent=id;network("Room open. Send your friend the invite link.")}else{network("Joining friend…");attach(peer.connect(id,{reliable:true}));roomTimer=setTimeout(()=>{if(alive()&&!s)disconnect("Could not reach the host. Check the code or try another network.")},18000)}});
peer.on("connection",c=>{if(m==="host")attach(c);else c.close()});
peer.on("error",()=>{if(alive())disconnect("Online connection unavailable. Check the room code or try local play.")});
peer.on("disconnected",()=>{if(alive()&&!netReady)disconnect("Online service disconnected.")});
roomTimer=setTimeout(()=>{if(alive()&&!netReady&&m==="guest")disconnect("Connection timed out. Try local play.")},25000)
}
$("solo").onclick=()=>start("bot");$("local").onclick=()=>start("local");$("host").onclick=()=>connect("host");$("join").onclick=()=>connect("guest");$("cancel").onclick=menu;
$("home").onclick=()=>{if(s&&s.winner===null&&!confirm("Leave this match?"))return;menu()};
$("copy").onclick=async()=>{const url=new URL(location.href);url.hash="room="+$("roomcode").textContent;try{await navigator.clipboard.writeText(url.href);network("Invite link copied.")}catch(e){network("Copy this invite: "+url.href)}};
$("market").onclick=e=>{const b=e.target.closest("[data-take]");if(b)dispatch({type:"take",i:Number(b.dataset.take)})};
$("contracts").onclick=e=>{const b=e.target.closest("[data-claim]");if(b)dispatch({type:"claim",i:Number(b.dataset.claim)})};
$("lab").onclick=e=>{const b=e.target.closest("[data-power]");if(b)dispatch({type:"power",x:b.dataset.power})};
$("refresh").onclick=()=>dispatch({type:"refresh"});$("end").onclick=()=>dispatch({type:"end"});
$("offer").onclick=()=>dispatch({type:"trade",give:$("give").value,want:$("want").value});
$("give").onchange=$("want").onchange=()=>{if(s)render()};
$("accept").onclick=()=>dispatch({type:"accept"});$("decline").onclick=()=>dispatch({type:"decline"});
$("rematch").onclick=()=>{if(mode==="guest")return;if(mode==="host"){s=G.create("online",Number($("target").value));after()}else start(mode)};
const invite=location.hash.match(/^#room=(mh2-[a-f0-9]{14})$/);if(invite){$("code").value=invite[1];network("Your friend's room code is ready. Press Join.")}
})();

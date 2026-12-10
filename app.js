/* Molecule Heist UI */
(function ui(){
"use strict";
const G=window.Heist,$=id=>document.getElementById(id);
let s=null,mode=null,me=0,peer=null,conn=null,session=0,botTimer=null,waiting=false,netReady=false,level="smart",roomTimer=null,guestReady=false,view="landing",resultId=null; const A=window.MHAnalytics;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const name=p=>mode==="local"?"Player "+(p+1):p===me?"You":mode==="bot"?"Lab rival":"Friend";
const show=(id,on)=>{$(id).hidden=!on};
const network=t=>{$("network").textContent=t;show("network",!!t)};
const pages=["landing","lobby","waitingRoom","game","resultsPage","historyPage"];
function page(id){view=id;document.body.classList.toggle("arena-active",id==="game");if(id!=="game"){show("trade",false);show("logOverlay",false);show("pending",false);if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});}else requestAnimationFrame(fitArena);for(const p of pages)show(p,p===id);show("home",id==="game");for(const [nav,target] of [["navHome","landing"],["navPlay","lobby"],["navHistory","historyPage"]]){const active=id===target||nav==="navPlay"&&["waitingRoom","game","resultsPage"].includes(id);$(nav).classList.toggle("selected",active);if(active)$(nav).setAttribute("aria-current","page");else $(nav).removeAttribute("aria-current")}}
function fitArena(){if(view!=="game")return;const stage=$("arenaStage"),box=$("game");const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;const portrait=w<720;const minW=portrait?350:720,minH=portrait?570:410;const scale=Math.min(1,w/minW,h/minH);stage.style.width=(w/scale)+"px";stage.style.height=(h/scale)+"px";stage.style.transform="scale("+scale+")";stage.classList.toggle("portrait",portrait);stage.classList.toggle("tight",h/scale<650);stage.classList.toggle("short",h/scale<500);}
function save(status="in_progress"){if(s) return A.record(s,mode,me,status,level)}
function navigate(id){if(s&&s.winner===null){if(!confirm("Leave this match? Your partial playtest will be saved."))return;save("abandoned")}menu(id)}
function duration(sec){return Math.floor(sec/60)+"m "+String(Math.floor(sec%60)).padStart(2,"0")+"s"}
function metric(label,value){return '<div class="stat"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>'}
function graph(r){const ev=r.events||[],points=[[0,0],...ev.map(x=>x.after.score)],w=640,h=180,top=Math.max(r.target,...points.flat()),xp=i=>36+i*580/Math.max(1,points.length-1),yp=v=>150-v*125/top;return '<svg viewBox="0 0 640 180" role="img" aria-label="Score progression, player one cyan and player two gold">'+[0,Math.round(top/2),top].map(v=>'<path d="M36 '+yp(v)+'H616" stroke="#35515f"/><text x="28" y="'+(yp(v)+4)+'" text-anchor="end" fill="#9ab2c4" font-size="11">'+v+'</text>').join("")+[0,1].map(p=>'<polyline fill="none" stroke="'+(p===0?"#78dbe0":"#e8c17a")+'" stroke-width="3" stroke-linejoin="round" points="'+points.map((v,i)=>xp(i)+","+yp(v[p])).join(" ")+'"/>').join("")+'<text x="36" y="170" fill="#9ab2c4" font-size="11">Start</text><text x="616" y="170" text-anchor="end" fill="#9ab2c4" font-size="11">Final action</text></svg><div class="legend"><span>● Player 1</span><span>● Player 2</span></div>'}
function results(){const r=save(),t=A.stats(r);page("resultsPage");$("winner").textContent=s.winner===2?"Draw!":mode==="local"?name(s.winner)+" wins!":s.winner===me?"Victory!":"Defeat — rematch?";$("finalScore").textContent=name(0)+" "+s.score[0]+" : "+s.score[1]+" "+name(1);$("rematch").disabled=mode==="guest"||mode==="host"&&!netReady;$("rematch").textContent=mode==="guest"?"Waiting for host rematch":"Play again";$("resultStats").innerHTML=metric("Duration",duration(t.seconds))+metric("Actions",t.actions)+metric("Contracts",t.claims)+metric("Powers used",t.powers)+metric("Trades accepted",t.accepted+"/"+t.offers)+metric("Market refreshes",t.refresh);$("scoreGraph").innerHTML=graph(r);$("breakdown").innerHTML='<div class="tablewrap"><table><thead><tr><th>Player</th><th>Elements</th><th>Contracts</th><th>Powers</th><th>Avg action gap</th></tr></thead><tbody>'+t.by.map(p=>'<tr><td>'+name(p.p)+'</td><td>'+p.takes+'</td><td>'+p.claims+'</td><td>'+p.powers+'</td><td>'+(p.meanDecision/1000).toFixed(1)+'s</td></tr>').join("")+'</tbody></table></div><p class="subtle">Action gap includes waiting and network delays; it is not a direct measure of thinking time.</p>';if(resultId!==r.id){resultId=r.id;$("rating").value=r.feedback?.rating||"";$("feedback").value=r.feedback?.comment||"";$("feedbackStatus").textContent=""}}
function history(){const list=A.read(),done=list.filter(r=>r.status==="completed");$("historyStats").innerHTML=metric("Saved matches",list.length)+metric("Completed",done.length)+metric("Completion rate",list.length?Math.round(done.length/list.length*100)+"%":"—")+metric("Avg completed time",done.length?duration(done.reduce((n,r)=>n+A.stats(r).seconds,0)/done.length):"—");$("storageNotice").textContent=A.warning()||"Up to 50 recent matches. Unfinished matches may be from a closed or interrupted tab."; $("historyList").innerHTML=list.length?list.map(r=>'<article class="historyrow"><div><b>'+esc(r.mode==="bot"?"Computer":r.mode==="local"?"Local friend":"Online friend")+' · '+esc(r.score.join(" : "))+'</b><small>'+esc(new Date(r.startedAt).toLocaleString())+' · '+esc(r.status.replace("_"," "))+' · '+duration(A.stats(r).seconds)+'</small></div><button class="quiet" data-export="'+esc(r.id)+'">Export</button></article>').join(""):'<p class="empty">No saved playtests yet. Start a match to create one.</p>';page("historyPage")}

function cleanup(){session++;clearTimeout(botTimer);clearTimeout(roomTimer);waiting=false;netReady=false;const old=peer;peer=null;conn=null;if(old)old.destroy()}
function menu(id="lobby"){cleanup();s=null;mode=null;guestReady=false;show("room",false);network("");for(const k of ["solo","local","host","join"])$(k).disabled=false;if(id==="historyPage")history();else page(id)}
function enter(){page("game");save();render()}
function start(m){cleanup();mode=m;me=0;level=$("difficulty").value;s=G.create(m,Number($("target").value));enter()}
function send(data){if(conn&&conn.open){try{conn.send(data);return true}catch(e){disconnect("Connection lost. Return to menu to start another game.");}}return false}
function sync(){if(mode==="host"&&netReady)send({type:"state",state:s})}
function disconnect(t){netReady=false;waiting=false;clearTimeout(roomTimer);if(s&&["host","guest"].includes(mode)){if(s.winner===null)save("abandoned");render();$("message").textContent=t}else{show("room",false);show("readyGuest",false);$("startOnline").disabled=true;network(t);for(const id of ["solo","local","host","join"])$(id).disabled=false}}
function after(){save();render();sync();scheduleBot()}
function dispatch(a){
if(!s||s.winner!==null)return;
const p=mode==="local"?G.actor(s):me;
if(G.actor(s)!==p||waiting||(["host","guest"].includes(mode)&&!netReady))return;
if(mode==="guest"){waiting=true;render();if(!send({type:"action",action:a})){waiting=false;render()}return}
if(G.apply(s,p,a))after()
}
function scheduleBot(){clearTimeout(botTimer);if(mode!=="bot"||!s||s.winner!==null||G.actor(s)!==1)return;const ticket=session;botTimer=setTimeout(()=>{if(ticket!==session||!s||G.actor(s)!==1)return;const a=G.botAction(s,1,level);if(G.apply(s,1,a))after();else $("message").textContent="The rival could not move. Restart from the menu."},430)}
function atom(x,i,can){const e=G.E[x];let svg='<svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="4" fill="#315763"/>';const max=e[3].length;for(let j=0;j<max;j++){let r=7+(j+1)*34/max;svg+='<circle cx="44" cy="44" r="'+r+'" fill="none" stroke="#589fac" stroke-width=".6"/>';for(let k=0;k<e[3][j];k++){let a=2*Math.PI*k/e[3][j]-Math.PI/2;svg+='<circle cx="'+(44+r*Math.cos(a))+'" cy="'+(44+r*Math.sin(a))+'" r="'+(max>4?1.05:2)+'" fill="#a2e5e7"/>'}}svg+="</svg>";return '<button class="atom '+(["Au","Pt"].includes(x)?"rare":"")+'" data-take="'+i+'" aria-label="Collect '+e[0]+'" '+(can?"":"disabled")+'><span class="z">'+e[1]+' ♦</span>'+svg+'<b>'+x+'</b><span class="ename">'+e[0]+'</span><span class="mass">'+e[2]+'</span><span class="powername">'+(e[5]||"&nbsp;")+'</span></button>'}
function inv(p,canPower){const list=Object.entries(G.count(s.lab[p]));return list.length?list.map(([x,n])=>'<div class="chip"><b>'+x+'</b><small>×'+n+'</small>'+(G.E[x][5]?'<small class="chip-power" title="'+esc(G.E[x][6])+'">'+esc(G.E[x][5])+'</small>':'')+(canPower&&G.E[x][5]?'<button data-power="'+x+'" title="'+esc(G.E[x][6])+'">Power</button>':'')+'</div>').join(""):'<span class="empty">No elements yet.</span>'}
function choices(id,list){const el=$(id),old=el.value;el.replaceChildren();for(const x of [...new Set(list)]){const o=document.createElement("option");o.value=x;o.textContent=x+" — "+G.E[x][0];el.appendChild(o)}if([...el.options].some(o=>o.value===old))el.value=old}
function render(){if(!s)return;if(s.winner!==null){results();return}if(view!=="game")page("game");
const p=mode==="local"?G.actor(s):me,q=1-p,active=G.actor(s),connected=!["host","guest"].includes(mode)||netReady;
const allowed=connected&&!waiting&&s.winner===null&&active===p;
const normal=allowed&&!s.pending,canTake=normal&&(!s.stepTaken||s.bonus>0);
$("modeLabel").textContent=mode==="bot"?"VS COMPUTER":mode==="local"?"LOCAL TWO PLAYER":"ONLINE FRIEND";
$("turnLabel").textContent="ROUND "+s.round+" · TARGET "+s.target;
$("scores").innerHTML=[0,1].map(k=>'<div class="score '+(s.turn===k?"active":"")+'"><b>'+name(k)+'</b><span class="num">'+s.score[k]+'</span><div class="bar"><i style="width:'+Math.min(100,s.score[k]/s.target*100)+'%"></i></div><small>'+esc(s.won[k].map(i=>G.C[i].f).join(" · ")||"No contracts completed")+'</small></div>').join("");
let msg=s.winner!==null?(s.winner===2?"Game drawn.":name(s.winner)+" wins!"):!connected?"Friend disconnected. Return to menu.":waiting?"Waiting for host…":s.pending?(name(active)+" must respond to a trade."):active!==p?name(active)+" is taking a turn…":s.bonus?"Power activated — take "+s.bonus+" extra element"+(s.bonus===1?"":"s")+".":!s.stepTaken?name(p)+": choose an element from the market.":name(p)+": claim a contract, trade, use a power or end your turn.";
$("message").textContent=msg;$("latestAction").textContent=s.log[0]||"";for(const [id,activeStep] of [["stepCollect",!s.stepTaken||s.bonus>0],["stepBuild",!!s.stepTaken&&!s.bonus&&!s.claimed],["stepEnd",!!s.claimed]])$(id).classList.toggle("current",activeStep);
$("contracts").innerHTML=s.open.map(i=>{const c=G.C[i],h=G.count(s.lab[p]),m=G.missing(c,s.lab[p]).length,b=G.missing(c,s.lab[q]).length,ready=normal&&s.stepTaken&&!s.bonus&&!s.claimed&&!m;return '<div class="contract '+(c.p>=5?"rare":"")+'"><span class="tier">'+(c.p>=5?"RARE CONTRACT":"CONTRACT")+'</span><div class="formula">'+c.f+'</div><div class="name">'+c.n+'</div><div class="pts">+'+c.p+' PTS</div><div class="atoms">'+c.r.map(x=>{const yes=h[x]>0;if(yes)h[x]--;return '<span class="'+(yes?"have":"")+'">'+(yes?"✓ ":"")+x+'</span>'}).join("")+'</div><small>'+name(p)+': '+(c.r.length-m)+'/'+c.r.length+' · '+name(q)+': '+(c.r.length-b)+'/'+c.r.length+'</small><button data-claim="'+i+'" '+(ready?"":"disabled")+'>'+(m?"Need "+m:ready?"Claim now":"Ready")+'</button></div>'}).join("");
$("market").innerHTML=s.market.map((x,i)=>atom(x,i,canTake)).join("");
$("stock").textContent=s.deck.length+" in draw pile";
$("labTitle").textContent=name(p)+" laboratory";$("rivalTitle").textContent=name(q)+" laboratory";
$("lab").innerHTML=inv(p,normal&&s.stepTaken&&!s.power&&!s.bonus);$("rival").innerHTML=inv(q,false);
$("refresh").disabled=!normal||!!s.stepTaken;$("end").disabled=!normal||!s.stepTaken||!!(s.bonus&&s.market.length);
choices("give",s.lab[p]);choices("want",s.lab[q]);$("offer").disabled=!normal||s.traded||!!s.bonus||!s.lab[p].length||!s.lab[q].length||$("give").value===$("want").value;
$("openTrade").disabled=!normal||s.traded||!!s.bonus||!s.lab[p].length||!s.lab[q].length; if(s.pending||!normal){show("trade",false)}$("tradeHint").textContent=$("offer").disabled?"Choose two different elements.":"Your opponent can accept or decline.";show("pending",!!s.pending);if(s.pending){show("logOverlay",false);$("offerText").textContent=name(s.pending.from)+" offers "+s.pending.give+" for "+s.pending.want+"."; $("accept").disabled=!allowed;$("decline").disabled=!allowed}
$("logs").replaceChildren();for(const t of s.log){const li=document.createElement("li");li.textContent=t;$("logs").appendChild(li)}
}
function roomId(){return "mh2-"+Array.from(crypto.getRandomValues(new Uint8Array(7)),x=>x.toString(16).padStart(2,"0")).join("")}
function connect(m){
cleanup();mode=m;me=m==="host"?0:1;guestReady=false;page("waitingRoom");show("room",false);show("startOnline",m==="host");$("startOnline").disabled=true;show("readyGuest",false);$("readyGuest").disabled=false;$("hostStatus").textContent="Connecting";$("guestStatus").textContent="Waiting";
if(!window.Peer){network("Online service could not load. Local and computer modes still work.");return}
const id=m==="host"?roomId():$("code").value.trim().toLowerCase();
if(m==="guest"&&!/^mh2-[a-f0-9]{14}$/.test(id)){network("Enter the full room code from your friend.");return}
for(const k of ["solo","local","host","join"])$(k).disabled=true;
network("Connecting to the online service…");const ticket=session;
peer=m==="host"?new Peer(id,{debug:0}):new Peer({debug:0});
const alive=()=>ticket===session;
function attach(c){if(!alive())return;if(conn){c.close();return}conn=c;
c.on("open",()=>{if(!alive())return;netReady=true;clearTimeout(roomTimer);$("hostStatus").textContent="Connected";$("guestStatus").textContent="Connected · not ready";if(m==="host"){network("Friend connected. Wait for them to mark ready.")}else{show("readyGuest",true);network("Connected. Mark yourself ready.")}});
c.on("data",d=>{if(!alive()||!d||typeof d!=="object")return;
if(m==="host"&&d.type==="ready"&&netReady&&!s){guestReady=true;$("guestStatus").textContent="Ready";$("startOnline").disabled=false;network("Both players connected. Start the match when ready.")}
if(m==="host"&&d.type==="action"&&netReady&&s){if(G.apply(s,1,d.action))after();else sync()}
if(m==="guest"&&d.type==="state"&&d.state&&Array.isArray(d.state.market)&&Array.isArray(d.state.lab)&&Array.isArray(d.state.open)){s=d.state;waiting=false;enter()}
});
c.on("close",()=>{if(alive())disconnect("Friend disconnected. Return to the menu to reconnect.")});
c.on("error",()=>{if(alive())disconnect("Peer connection failed. Try a different network or local mode.")})
}
peer.on("open",()=>{if(!alive())return;if(m==="host"){$("hostStatus").textContent="Connected";show("room",true);$("roomcode").textContent=id;network("Room open. Send your friend the invite link.")}else{network("Joining friend…");attach(peer.connect(id,{reliable:true}));roomTimer=setTimeout(()=>{if(alive()&&!s)disconnect("Could not reach the host. Check the code or try another network.")},18000)}});
peer.on("connection",c=>{if(m==="host")attach(c);else c.close()});
peer.on("error",()=>{if(alive())disconnect("Online connection unavailable. Check the room code or try local play.")});
peer.on("disconnected",()=>{if(alive()&&!netReady)disconnect("Online service disconnected.")});
roomTimer=setTimeout(()=>{if(alive()&&!netReady&&(m==="guest"||!$("roomcode").textContent))disconnect("Connection timed out. Try local play.")},25000)
}
$("readyGuest").onclick=()=>{if(netReady&&send({type:"ready"})){$("readyGuest").disabled=true;$("guestStatus").textContent="Ready";network("Ready. Waiting for the host.")}};$("startOnline").onclick=()=>{if(mode==="host"&&netReady&&guestReady&&!s){s=G.create("online",Number($("target").value));enter();sync()}};
$("solo").onclick=()=>start("bot");$("local").onclick=()=>start("local");$("host").onclick=()=>connect("host");$("join").onclick=()=>connect("guest");$("cancel").onclick=()=>menu();
$("home").onclick=()=>navigate("lobby");$("openTrade").onclick=()=>{show("logOverlay",false);show("trade",true);$("give").focus()};$("closeTrade").onclick=()=>{show("trade",false);$("openTrade").focus()};$("openLog").onclick=()=>{show("trade",false);show("logOverlay",true);$("closeLog").focus()};$("closeLog").onclick=()=>{show("logOverlay",false);$("openLog").focus()};$("fullscreen").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($("game").requestFullscreen)await $("game").requestFullscreen();else $("message").textContent="Fullscreen is not supported in this browser."}catch(e){$("message").textContent="Fullscreen is not available on this device."}};window.addEventListener("resize",fitArena);document.addEventListener("fullscreenchange",fitArena);document.addEventListener("keydown",e=>{if(e.key==="Escape"){show("trade",false);show("logOverlay",false)}});$("navHome").onclick=()=>navigate("landing");$("brandHome").onclick=e=>{e.preventDefault();navigate("landing")};$("navPlay").onclick=()=>navigate("lobby");$("navHistory").onclick=()=>navigate("historyPage");$("playNow").onclick=()=>page("lobby");$("learn").onclick=()=>{$("rules").open=true;$("rules").scrollIntoView({behavior:"smooth"})};$("resultsHome").onclick=()=>menu();$("resultHistory").onclick=()=>menu("historyPage");$("exportMatch").onclick=()=>{const r=A.read().find(x=>x.id===s?.id);if(r)A.download(r,"molecule-heist-"+r.id+".json")};$("exportAll").onclick=()=>A.download({schema:1,exportedAt:new Date().toISOString(),matches:A.read()},"molecule-heist-playtests.json");$("clearHistory").onclick=()=>{if(confirm("Delete all locally saved playtest logs?")){A.clear();history()}};$("historyList").onclick=e=>{const b=e.target.closest("[data-export]");if(b){const r=A.read().find(x=>x.id===b.dataset.export);if(r)A.download(r,"molecule-heist-"+r.id+".json")}};$("saveFeedback").onclick=()=>{$("feedbackStatus").textContent=A.updateFeedback(s.id,$("rating").value,$("feedback").value)?"Feedback saved on this device.":"Storage unavailable; feedback may not persist."};
$("copy").onclick=async()=>{const url=new URL(location.href);url.hash="room="+$("roomcode").textContent;try{await navigator.clipboard.writeText(url.href);network("Invite link copied.")}catch(e){network("Copy this invite: "+url.href)}};
$("market").onclick=e=>{const b=e.target.closest("[data-take]");if(b)dispatch({type:"take",i:Number(b.dataset.take)})};
$("contracts").onclick=e=>{const b=e.target.closest("[data-claim]");if(b)dispatch({type:"claim",i:Number(b.dataset.claim)})};
$("lab").onclick=e=>{const b=e.target.closest("[data-power]");if(b)dispatch({type:"power",x:b.dataset.power})};
$("refresh").onclick=()=>dispatch({type:"refresh"});$("end").onclick=()=>dispatch({type:"end"});
$("offer").onclick=()=>{show("trade",false);dispatch({type:"trade",give:$("give").value,want:$("want").value})};
$("give").onchange=$("want").onchange=()=>{if(s)render()};
$("accept").onclick=()=>dispatch({type:"accept"});$("decline").onclick=()=>dispatch({type:"decline"});
$("rematch").onclick=()=>{if(mode==="guest")return;if(mode==="host"){s=G.create("online",Number($("target").value));after()}else start(mode)};
const invite=location.hash.match(/^#room=(mh2-[a-f0-9]{14})$/);if(invite){page("lobby");$("code").value=invite[1]}else page("landing");
})();

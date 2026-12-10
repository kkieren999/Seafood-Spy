/* Molecule Heist V2 — game engine */
window.Heist=(function engine(){
const E={
H:["Hydrogen",1,"1.008",[1],16],C:["Carbon",6,"12.011",[2,4],8],N:["Nitrogen",7,"14.007",[2,5],7],O:["Oxygen",8,"15.999",[2,6],16],Na:["Sodium",11,"22.990",[2,8,1],6,"Rapid reaction","Spend Na to take one extra element. Inspired by sodium's reactivity."],Mg:["Magnesium",12,"24.305",[2,8,2],5],Cl:["Chlorine",17,"35.45",[2,8,7],10],Li:["Lithium",3,"6.94",[2,1],5],Au:["Gold",79,"196.967",[2,8,18,32,18,1],3,"Fortune","Spend Au to take two extra elements. Inspired by gold's economic value."],Pt:["Platinum",78,"195.084",[2,8,18,32,17,1],3,"Catalyst","Spend Pt to refresh the market and take one extra element. Inspired by platinum's use as a catalyst."]};
const C=[
["H₂O","Water",3,"H H O"],["CO₂","Carbon dioxide",3,"C O O"],["NH₃","Ammonia",4,"N H H H"],["NaCl","Sodium chloride",2,"Na Cl"],["MgO","Magnesium oxide",2,"Mg O"],["HCl","Hydrogen chloride",2,"H Cl"],["CH₄","Methane",5,"C H H H H"],["H₂O₂","Hydrogen peroxide",4,"H H O O"],["Li₂O","Lithium oxide",5,"Li Li O"],["MgCl₂","Magnesium chloride",3,"Mg Cl Cl"],["LiCl","Lithium chloride",3,"Li Cl"],["Na₂O","Sodium oxide",3,"Na Na O"],["AuCl₃","Gold(III) chloride",7,"Au Cl Cl Cl"],["PtCl₂","Platinum(II) chloride",6,"Pt Cl Cl"],["C₂H₂","Ethyne",4,"C C H H"],["NO₂","Nitrogen dioxide",3,"N O O"]
].map(([f,n,p,r])=>({f,n,p,r:r.split(" ")}));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const count=a=>a.reduce((o,x)=>(o[x]=(o[x]||0)+1,o),{});
function missing(c,lab){const h=count(lab);return c.r.filter(x=>h[x]>0?(h[x]--,false):true)}
function note(s,t){s.log.unshift(t);s.log=s.log.slice(0,8)}
function draw(s){if(!s.deck.length&&s.discard.length){s.deck=shuffle(s.discard);s.discard=[]}return s.deck.pop()}
function fill(s){while(s.market.length<5){const x=draw(s);if(!x)break;s.market.push(x)}}
function create(mode="bot",target=15){
const pool=shuffle(C.map((_,i)=>i).filter(i=>i!==0&&i!==3&&i!==12));
const s={mode,target,deck:shuffle(Object.keys(E).flatMap(k=>Array(E[k][4]).fill(k))),discard:[],market:[],open:[0,3,12],queue:pool,lab:[[],[]],score:[0,0],won:[[],[]],turn:0,round:1,step:1,bonus:0,power:false,traded:false,pending:null,winner:null,log:["The heist begins."]};
s.id="mh-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);s.startedAt=Date.now();s.events=[];fill(s);return s
}
function actor(s){return s.pending?1-s.pending.from:s.turn}
function end(s){s.turn=1-s.turn;s.step++;if(s.turn===0)s.round++;s.bonus=0;s.power=false;s.traded=false;s.pending=null;if(s.step>100||!s.market.length){s.winner=s.score[0]===s.score[1]?2:s.score[0]>s.score[1]?0:1}}
function remove(a,x){const i=a.indexOf(x);if(i<0)return false;a.splice(i,1);return true}
function ready(s,i,p){return s.open.includes(i)&&missing(C[i],s.lab[p]).length===0}
function rawApply(s,p,a){
if(!a||typeof a!=="object"||s.winner!==null||p!==actor(s))return false;
const lab=s.lab[p],other=s.lab[1-p],name="Player "+(p+1);
if(s.pending){
if(!["accept","decline"].includes(a.type))return false;
const {from,give,want}=s.pending;
if(a.type==="accept"&&s.lab[from].includes(give)&&lab.includes(want)){remove(s.lab[from],give);remove(lab,want);s.lab[from].push(want);lab.push(give);note(s,"Trade completed: "+give+" ↔ "+want+".")}
else note(s,"Trade declined.");
s.pending=null;return true
}
switch(a.type){
case "take":
if(s.bonus<=0&&s.stepTaken||!Number.isInteger(a.i)||!s.market[a.i])return false;
{const x=s.market.splice(a.i,1)[0];lab.push(x);if(s.bonus>0)s.bonus--;else s.stepTaken=true;fill(s);note(s,name+" collected "+x+".");return true}
case "power":
if(!s.stepTaken||s.power||s.bonus||!["Na","Au","Pt"].includes(a.x)||!lab.includes(a.x))return false;
remove(lab,a.x);s.discard.push(a.x);s.power=true;
if(a.x==="Pt"){s.deck=shuffle([...s.deck,...s.market,...s.discard]);s.market=[];s.discard=[];fill(s)}
s.bonus=a.x==="Au"?2:1;note(s,name+" activated "+E[a.x][5]+".");return true;
case "trade":
if(s.traded||s.bonus||a.give===a.want||!lab.includes(a.give)||!other.includes(a.want))return false;
s.traded=true;s.pending={from:p,give:a.give,want:a.want};note(s,name+" offers "+a.give+" for "+a.want+".");return true;
case "claim":
if(!s.stepTaken||s.bonus||s.claimed||!Number.isInteger(a.i)||!ready(s,a.i,p))return false;
{const c=C[a.i];for(const x of c.r){remove(lab,x);s.discard.push(x)}s.score[p]+=c.p;s.won[p].push(a.i);s.queue.push(a.i);s.open[s.open.indexOf(a.i)]=s.queue.shift();s.claimed=true;fill(s);note(s,name+" completed "+c.f+" for +"+c.p+" points!");if(s.score[p]>=s.target)s.winner=p;return true}
case "refresh":
if(s.stepTaken||s.bonus)return false;
s.deck=shuffle([...s.deck,...s.market,...s.discard]);s.market=[];s.discard=[];fill(s);s.stepTaken=true;note(s,name+" refreshed the market instead of taking an element.");return true;
case "end":
if(!s.stepTaken||s.bonus&&s.market.length)return false;
s.stepTaken=false;s.claimed=false;end(s);return true;
default:return false
}
}
function value(s,p,lab){let best=0;for(const i of s.open){const c=C[i],m=missing(c,lab).length;best=Math.max(best,m===0?18+c.p: (c.r.length-m)*3/m+c.p*.25)}return best}
function botAction(s,p,level="smart"){
const lab=s.lab[p],opp=s.lab[1-p];
if(s.pending){const {give,want}=s.pending;const after=lab.slice();remove(after,want);after.push(give);const rival=opp.slice();remove(rival,give);rival.push(want);return {type:value(s,p,after)-value(s,p,lab) >= Math.max(.1,(value(s,1-p,rival)-value(s,1-p,opp))*.8)? "accept":"decline"}}
if(!s.stepTaken||s.bonus&&s.market.length){
if(!s.market.length)return {type:"refresh"};
const options=s.market.map((x,i)=>{let v=value(s,p,[...lab,x])-value(s,p,lab);if(level==="smart"){v+=s.open.some(id=>{const m=missing(C[id],opp);return m.length===1&&m[0]===x})?3:0;v+=E[x][5]?1:0}return {i,v:v+Math.random()*(level==="easy"?5:.4)}}).sort((a,b)=>b.v-a.v);
return {type:"take",i:options[0].i}
}
if(!s.claimed){const q=s.open.filter(i=>ready(s,i,p)).sort((a,b)=>C[b].p-C[a].p);if(q.length)return {type:"claim",i:q[0]}}
if(level==="smart"&&!s.traded&&!s.claimed){for(const give of [...new Set(lab)])for(const want of [...new Set(opp)]){if(give===want)continue;const next=lab.slice();remove(next,give);next.push(want);const their=opp.slice();remove(their,want);their.push(give);if(value(s,p,next)>value(s,p,lab)+2&&value(s,1-p,their)>value(s,1-p,opp)+.1)return {type:"trade",give,want}}}
if(!s.power&&!s.bonus&&level==="smart"&&!s.claimed){for(const x of ["Au","Na","Pt"])if(lab.includes(x)&&s.market.length&& !s.open.some(i=>C[i].r.includes(x)&&missing(C[i],lab).length<=1)){if(x==="Au"||x==="Pt"||s.market.some(y=>value(s,p,[...lab,y])>value(s,p,lab)))return {type:"power",x}}}
return {type:"end"}
}
function apply(s,p,a){
const before={market:s.market.slice(),score:s.score.slice(),lab:s.lab.map(x=>x.slice()),round:s.round,step:s.step,turn:s.turn,pending:s.pending?{...s.pending}:null};
if(!rawApply(s,p,a))return false;
if(!s.events)s.events=[];
const now=Date.now(),previous=s.events.at(-1);
s.events.push({seq:s.events.length+1,at:now,elapsedMs:Math.max(0,now-s.startedAt),decisionMs:Math.max(0,now-(previous?.at||s.startedAt)),player:p,action:{...a},element:a.type==="take"?before.market[a.i]:undefined,contract:a.type==="claim"?C[a.i].f:undefined,before,after:{market:s.market.slice(),score:s.score.slice(),lab:s.lab.map(x=>x.slice()),round:s.round,step:s.step,turn:s.turn,pending:s.pending?{...s.pending}:null},message:s.log[0]});
if(s.winner!==null)s.endedAt=now;
return true
}
return {E,C,create,apply,actor,missing,ready,botAction,count}
})();

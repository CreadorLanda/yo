"use strict";(()=>{var cm=Object.create;var kc=Object.defineProperty;var hm=Object.getOwnPropertyDescriptor;var um=Object.getOwnPropertyNames;var dm=Object.getPrototypeOf,fm=Object.prototype.hasOwnProperty;var pm=(i,t,e)=>t in i?kc(i,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):i[t]=e;var mm=(i=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(i,{get:(t,e)=>(typeof require<"u"?require:t)[e]}):i)(function(i){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+i+'" is not supported')});var gm=(i,t,e,n)=>{if(t&&typeof t=="object"||typeof t=="function")for(let s of um(t))!fm.call(i,s)&&s!==e&&kc(i,s,{get:()=>t[s],enumerable:!(n=hm(t,s))||n.enumerable});return i};var xm=(i,t,e)=>(e=i!=null?cm(dm(i)):{},gm(t||!i||!i.__esModule?kc(e,"default",{value:i,enumerable:!0}):e,i));var B=(i,t,e)=>pm(i,typeof t!="symbol"?t+"":t,e);var $u=["#7856E5","#FE9E0E","#599EFE","#F85102","#139987","#E864C5","#41CE84","#A3503A"],_m="#FFB90F",vm=[.41222,.53633,.05145,.2119,.6807,.1074,.0883,.28172,.62998],ym=[.21045,.79362,-.00407,1.978,-2.42859,.45059,.0259,.78277,-.80868],bm=[1,.39634,.2158,1,-.10556,-.06385,1,-.08948,-1.29149],Mm=[4.07674,-3.30771,.23097,-1.26844,2.60976,-.34132,-.0042,-.70342,1.70761],Xa=(i,[t,e,n])=>[0,3,6].map(s=>i[s]*t+i[s+1]*e+i[s+2]*n),qu=[0,1,2];function Sm(i){let t=i[0]==="#"?i.slice(1):"",e=t.length<6?t.replace(/./g,"$&$&"):t,n=t?qu.map(s=>parseInt(e.substr(s*2,2),16)):(i.match(/[\d.]+/g)??[]).map(Number);return qu.map(s=>{let r=(n[s]>=0?n[s]:128)/255;return r<.04045?r/12.92:((r+.055)/1.055)**2.4})}var Bc=i=>Xa(ym,Xa(vm,Sm(i)).map(Math.cbrt)),Yu=i=>Xa(Mm,Xa(bm,i).map(t=>t**3));function zc([i,t,e]){let n=1;for(;n>.02&&Yu([i,t*n,e*n]).some(r=>r<-.001||r>1.001);)n-=.02;return`#${Yu([i,t*n,e*n]).map(r=>r<.0031308?r*12.92:1.055*r**(1/2.4)-.055).map(r=>Math.round(Math.min(1,Math.max(0,r))*255+256).toString(16).slice(1)).join("")}`}function Zu(i,t,e){let[n,s]=[Bc(i),Bc(t)];return zc(n.map((r,a)=>r+(s[a]-r)*Math.min(1,Math.max(0,e))))}function Ju(i,t){let[e,n,s]=Bc(i),r=Math.atan2(s,n),a=Math.hypot(n,s)<.03,o=(l,c,u=r)=>zc(a?[l,0,0]:[l,c*Math.cos(u),c*Math.sin(u)]);return{dark:t,main:zc([e,n,s]),onMain:e<.58?o(.99,.005):o(.2,.035),pop:a||Math.abs(r+1.3)<.3?_m:o(t?.83:.79,.165,r+Math.PI),ground:t?o(.175,.018):o(.977,.008),card:t?o(.245,.028):o(.932,.022),ink:t?o(.955,.01):o(.215,.035),dim:t?o(.73,.025):o(.48,.035)}}function qa(){let i={};return{on(t,e){let n=i[t]??(i[t]=new Set);return n.add(e),()=>n.delete(e)},tell(t,...e){return i[t]?.forEach(n=>{try{n(...e)}catch(s){setTimeout(()=>{throw s})}}),i[t]?.size}}}var zn=()=>performance.now(),Qn=JSON.stringify,Ku=new Set;function Sn(i){Ku.has(i)||console.warn(`[zwo] ${i}`),Ku.add(i)}async function wm(){return location.protocol==="file:"?null:fetch("zwo-game.json").then(i=>i.json()).catch(()=>null)}async function ju(i,t,e){let n=(await wm())?.permissions;n&&!n.includes(t)?Sn(`${i} takes the permission "${t}" in zwo-game.json.`):e||Sn(`${i} is not in this app yet. Ask zwo.can first.`)}function Lr(i,t,e){let n="something that JSON cannot say";try{let s=Qn(i??null,(r,a)=>(typeof a=="number"&&!isFinite(a)&&Sn(`${e} was given NaN or Infinity.`),a));if(s.length<=t)return s;n=`${s.length} characters, and ${t} is the most`}catch{}Sn(`${e} did nothing: it was given ${n}.`)}function Qu(i,t){for(let e=i.length-1;t[0]!=="msg"&&e>=0&&i[e][0]!=="msg";e--)if(i[e][0]===t[0]&&i[e][1]===t[1]){i[e]=t;return}i.push(t)}function Vc(i,t,e){return typeof t=="number"?typeof i=="number"?i+(t-i)*e:t:typeof t!="object"||!t||typeof i!="object"||!i?t:Array.isArray(t)?t.map((n,s)=>Vc(i[s],n,e)):Object.fromEntries(Object.entries(t).map(([n,s])=>[n,Vc(i[n],s,e)]))}function td(i,t){let e=[{t,value:i}],n=50,s=0,r=90,a=t;return{push(o,l){let c=e[e.length-1],u=l-c.t-n;u>n*2?e.push({t:l-n,value:c.value},{t:l,value:o}):(s=Math.max(s*.97,Math.abs(u)),n+=u*.01,e.push({t:c.t+Math.max(1,n+u*.15),value:o})),e.splice(0,e.length-12)},read(o){let l=(o-a)*.05;r+=Math.min(l,Math.max(-l,n*1.5+s+8-r)),a=o;let c=o-r,u=e.length-1;for(;u>0&&e[u].t>c;)u--;let[h,d]=[e[u],e[u+1]];return d&&c>h.t?Vc(h.value,d.value,(c-h.t)/(d.t-h.t)):h.value}}}function ed(i,t){let e=()=>i.get("turn")??{id:"",seat:-1,count:0},n=l=>i.players.find(c=>c.seat>l)??i.players[0]??null,s=()=>i.players.find(l=>l.id===e().id)??n(e().seat),r=(l,c)=>l&&i.set("turn",{id:l.id,seat:l.seat,count:c}),a=()=>`${s()?.id} ${e().count}`,o=a();return{get player(){return s()},get isMine(){return!!s()?.isMe},get count(){return e().count},next(l){let c=s();c?.isMe||i.isHost?r(l??n(c?.seat??-1),e().count+1):Sn("turns.next did nothing: it is not your turn. See turns.isMine.")},peek(){let{id:l,count:c}=e();l&&i.isHost&&s()?.id!==l&&r(s(),c),a()!==o&&(o=a(),t(s()))}}}var Gc=(i,t,e)=>e==null?i.delete(t):i.set(t,e);function Am(i){let t=2166136261;for(let e of i)t=Math.imul(t^e.charCodeAt(0),16777619);return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/2**32}function nd(i,t,e){let n=new Map,s=new Map,r=new Map,a=new Map,o=qa(),l=[],c=[],u=[],h=[],d,f=null,m=!1,x=0,p=0,g=0,v=0,M,y=o.tell,S=()=>{let k=[...n.values()];u=k.filter(V=>!V.watching).sort((V,st)=>V.seat-st.seat),h=k.filter(V=>V.watching)},w=k=>{let V=new Map,st={id:k,own:V,tracks:new Map,get watching(){return st.seat===null},get color(){return st.watching?"#889":$u[st.seat%8]},get isMe(){return st===d},get isHost(){return st===f},get:((H,rt)=>V.get(H)??rt),set(H,rt){st===d?T("mine",H,rt):Sn("Only room.me can be set.")}};return n.set(k,st),st},_=k=>{if(!m&&!d.watching)return!0;Sn(`${k} did nothing: ${m?"this room is over":"you are watching"}.`)},b=()=>c.length&&t(c.splice(0)),C=k=>{c.length||queueMicrotask(b),Qu(c,k)},T=(k,V,st)=>{let H=`room.${k==="set"?"":"me."}set("${V}", \u2026)`,rt=k==="set"?16384:8192-Qn([...d.own].filter(Nt=>Nt[0]!==V)).length-V.length,ct=_(H)&&Lr(st,rt,H);if(!ct||r.get(k+V)===ct)return;r.set(k+V,ct);let xt=JSON.parse(ct),ht=k==="set"?s:d.own;Gc(ht,V,xt),k==="set"&&a.set(V,[ct,zn()]),C(xt===null?[k,V]:[k,V,xt]),queueMicrotask(()=>{k==="set"?y("state",V,ht.get(V),d):y("player",d,V,ht.get(V)),M?.peek()})},I=k=>{let V=n.get(k)??null;V!==f&&(f=V,y("host",V))},N=({id:k,name:V,avatar:st,look:H,seat:rt})=>{let ct=n.get(k),xt=ct??w(k),{seat:ht,away:Nt}=xt,Re=xt.name!==V||xt.avatarUrl!==st||xt.look!==H;Object.assign(xt,{name:V,avatarUrl:st,look:H,seat:rt,away:!1}),S(),ct?(ht!==rt&&y("seat",xt),Re&&y("person",xt)):y("join",xt),Nt&&y("away",xt)},F=(k,V)=>{let st=n.get(k);if(!(!st||st===d)){if(V){st.away=!0,y("away",st);return}n.delete(k),S(),y("leave",st),f===st&&I(u[0]?.id)}},G=(k,V,st)=>{let H=Qn(V??null),rt=r.get(`set${k}`),[ct,xt]=a.get(k)??[];rt===H||st===d&&ct!==H&&zn()-xt<1e3||(r.set(`set${k}`,H),Gc(s,k,V),y("state",k,s.get(k),st??null))},Y=(k,V,st)=>{!k||k===d||(Gc(k.own,V,st),k.own.has(V)?k.tracks.get(V)?.push(st,zn()):k.tracks.delete(V),y("player",k,V,k.own.get(V)))},K=(k,V={},st)=>{for(let H of[...k.keys()])H in V||st(H,null);for(let H in V)Qn(k.get(H))!==Qn(V[H])&&st(H,V[H])},X=({people:k,clock:V,state:st,mine:H,host:rt,me:ct,seed:xt})=>{x=V-zn(),p!==xt&&(g=0),p=xt;for(let ht of[...n.keys()])k.some(Nt=>Nt.id===ht)||F(ht);k.forEach(N);for(let ht of n.values())K(ht.own,H[ht.id],(Nt,Re)=>Y(ht,Nt,Re));d=n.get(ct)??d,K(s,st,G),I(rt)},j=k=>{m||(m=!0,y("end",k))},Z={here:X,in:N,out:F,seat(k,V){let st=n.get(k);st&&N({...st,id:k,avatar:st.avatarUrl,seat:V})},host:I,msg(k,V){let st=n.get(k);st&&!y("message",st,V)&&l.length<256&&l.push([st,V])},clock(k){x=k-zn()},set:(k,V,st)=>G(k,V,n.get(st)),mine:(k,V,st)=>Y(n.get(k),V,st),back:k=>y("back",k),slow:()=>Sn("Dropped: at most 60 messages a second. See room.me.set."),end:j};X(i);let O={get me(){return d},get players(){return u},get watchers(){return h},get host(){return f},get isHost(){return f===d},on(k,V){return k==="message"&&queueMicrotask(()=>l.splice(0).forEach(st=>y("message",...st))),o.on(k,V)},send(k,{to:V,fast:st}={}){let H=_("room.send")&&Lr(k,16384,"room.send"),rt=V&&[].concat(V).map(ct=>ct.id);H&&C(["msg",JSON.parse(H),{to:rt,fast:st}])},set:(k,V)=>T("set",k,V),get:((k,V)=>s.get(k)??V),all:()=>Object.fromEntries(s),smooth:((k,V,st)=>{let{own:H,tracks:rt}=k,ct=H.get(V);if(k===d||ct===void 0)return ct??st;let xt=rt.get(V);return xt||rt.set(V,xt=td(ct,zn())),xt.read(zn())}),time:()=>g=Math.max(g,zn()+x),random:k=>Am(`${p} ${k??`#${v++}`}`),turns:()=>M??(M=ed(O,k=>y("turn",k))),leave(){m||(b(),j("left"),e())}};return{room:O,over:()=>m,hear(k){for(let[V,...st]of k){let H=Z[V];H&&!m&&H(...st)}m||M?.peek()}}}var id="1.0.0";var Tm=1,Em=6e3;function sd(i,t){let e={theme:{dark:!1,main:"#5B3DF5"},insets:[0,0,0,0],name:"Player",lang:"en",calm:!1},n=!1,s,r,a=0,o=[],l=new Map,c=x=>{s=x,o.splice(0).forEach(x)},u=(x,p)=>{let g={type:x,...p};if(s)return s(g);o.push(g),m()},h=x=>{if(x.id!==void 0){l.get(x.id)?.(x),l.delete(x.id);return}x.hello&&(e={...e,...x.hello}),i(x)},d=async()=>{let x={hello:e,say:({type:p,id:g})=>p==="ask"&&h({id:g})};try{x=(await t()).standIn(p=>n||h(p))}catch{Sn("For rooms and storage here, put zwo-alone.js beside zwo.js.")}n||(e=x.hello,c(x.say))},f=async()=>{let x=window,p=x.ReactNativeWebView;if(!p&&parent===window)return d();await new Promise(g=>{let v=setTimeout(()=>{d().then(g)},Em),M=(S,w)=>{S?.zwo==="hello"&&(clearTimeout(v),n=!0,c(_=>w(Qn(_))),h({say:"theme",hello:S.hello}),g())},y={zwo:"here",v:Tm,sdk:id};if(p){x.zwoHear=S=>n?h(S):M(S,w=>p.postMessage(w)),p.postMessage(Qn(y));return}addEventListener("message",({source:S,ports:[w],data:_})=>{S!==parent||!w||n||(w.onmessage=b=>h(b.data),M(_,b=>w.postMessage(b)))}),parent.postMessage(y,"*")})},m=()=>r??(r=f());return{who:()=>e,inApp:()=>n,open:m,tell:u,async ask(x,p){await m();let g=++a,{value:v,error:M}=await new Promise(y=>{l.set(g,y),u(x==="share"&&!e.caps?x:"ask",{id:g,what:x,...p})});return M&&Sn(`"${x}" did not work: ${M}.`),v}}}var rd={player:["player","profile.basic"],rooms:["join","rooms"],invite:["invite","rooms"],leaderboard:["score","leaderboard"],share:["share","share"]},Rm=/^[a-z][\w.-]{0,39}$/i;function ad(i,t){let e=qa(),n=!1,s,r="",a=!1,o=!1,l=1,c=0,u=sd(({say:O,room:k})=>{O==="theme"?v():O&&(O!=="look"&&(n=O==="pause")&&G(),e.tell(O)),k&&w(k)},i),{open:h,tell:d,ask:f,who:m}=u,x=()=>{let{dark:O,main:k}=m().theme,V=k+O+g();return s?.from!==V&&(s={from:V,theme:Ju(k,O)}),s.theme},p=()=>{let[O,k,V,st]=m().insets;return{top:O,right:k,bottom:V,left:st}},g=()=>m().letters??1,v=()=>{let[O,k]=[s,r],V={...x(),...p(),letters:g()};r=m().insets.join();for(let[st,H]of Object.entries(V))document.documentElement.style.setProperty(`--zwo-${st.replace("M","-m")}`,st in p()?`${H}px`:`${H}`);a&&(s!==O&&e.tell("theme"),r!==k&&e.tell("insets"))},M,y=null,S=null,w=O=>{let k=O.findIndex(([V])=>V==="here");S&&k>=0&&(M=t(O[k][1],V=>d("room",{do:V}),()=>{f("leave")}),S(M.room),S=null,O=O.slice(k+1)),M?.hear(O)},_=async()=>{if(M&&!M.over())return M.room;let O=new Promise(k=>S=k);return!await Z("rooms")||!await f("join")?null:(setTimeout(()=>S?.(null),3e4),O)},b=()=>{o||requestAnimationFrame(()=>d("painted")),o=!0},C=()=>a&&setTimeout(()=>l===1&&b(),1e3),T=new Set,I=(O,k)=>{T.size>=20||T.has(O)||(T.add(O),d("error",{message:O,stack:k?.stack?.slice(0,2e3)}))};if(typeof window<"u"){let{addEventListener:O}=window;O("error",({message:k,error:V})=>I(k,V)),O("unhandledrejection",({reason:k})=>I(String(k?.message??k),k)),O("pagehide",()=>G())}let N=new Set,F=()=>{var O;return(O=m()).store??(O.store={})},G=()=>{N.forEach(O=>d("store",{key:O,value:F()[O]})),N.clear()},Y=(O,k)=>{F()[O]=k,k===void 0&&delete F()[O],N.size||setTimeout(G,250),N.add(O)},K=(O,k)=>{let V=`zwo.storage.set("${O}", \u2026)`,st=Lr(k,65536,V);if(!st)return!1;let H={...F(),[O]:JSON.parse(st)},rt=Rm.test(O)&&Object.keys(H).length<=64&&Qn(H).length<=65536;return rt?Y(O,H[O]??void 0):Sn(`${V} did nothing: at most 64 names of 40 letters, and 64 KB.`),rt},X=O=>{let{caps:k,share:V}=m();return k?k.includes(rd[O][0]):O==="share"&&V!==!1},j=new Set,Z=async O=>(await h(),!j.has(O)&&(!X(O)||!u.inApp())&&ju(`zwo.${O}`,rd[O][1],X(O)),j.add(O),X(O));return{async ready(){await h(),!a&&(v(),a=!0,d("alive"),setInterval(d,1e3,"alive"),C())},get inApp(){return u.inApp()},get theme(){return x()},get insets(){return p()},get lang(){return m().lang},get pt(){return/^pt/i.test(m().lang)},get calm(){return m().calm},get letters(){return g()},get paused(){return n},get start(){return m().start},can:X,async player(O){let k=await Z("player")&&await f("player",O),{id:V,name:st=m().name,avatar:H,look:rt}=k||{};return{id:V??"me",name:st||"Player",avatarUrl:H,look:rt}},rooms:{join:()=>y??(y=_().finally(()=>y=S=null))},leaderboard:{submit:async O=>await Z("leaderboard")&&await f("score",O)||null,top:async O=>await Z("leaderboard")&&await f("scores",O)||[]},storage:{get:((O,k)=>(O in{}?null:F()[O])??k),set:K,remove:O=>Y(O),keys:()=>Object.keys(F())},invite:async()=>await Z("invite")&&await f("invite")===!0,share:async O=>await Z("share")&&await f("share",{card:O})===!0,exit(){G(),d("exit")},haptic(O){zn()<c||(c=zn()+40,d("haptic",{kind:O}))},progress(O){let k=Math.min(1,Math.max(0,O||0));k===l||k<1&&Math.abs(k-l)<.01||(l=k,d("progress",{done:l}),C())},painted(O){o||O?.readPixels(0,0,1,1,O.RGBA,O.UNSIGNED_BYTE,new Uint8Array(4)),b()},on:e.on,mix:Zu}}var te=ad(()=>import("./alone.js"),nd);var Xd=0,Eh=1,qd=2;var bs=1,Yd=2,ur=3,ss=0,dn=1,Be=2,Vi=0,dr=1,Ms=2,Rh=3,Ch=4,$d=5;var Ss=100,Zd=101,Jd=102,Kd=103,jd=104,Qd=200,tf=201,ef=202,nf=203,Ph=204,Ih=205,sf=206,rf=207,af=208,of=209,lf=210,cf=211,hf=212,uf=213,df=214,Eo=0,Ro=1,Co=2,Js=3,Po=4,Io=5,Lo=6,Do=7,hl=0,ff=1,pf=2,wi=0,Lh=1,Dh=2,Nh=3,Fh=4,Uh=5,Oh=6,kh=7;var Bh=300,Gi=301,rs=302,_a=303,va=304,ri=1e3,Gn=1001,No=1002,Ne=1003,ul=1004;var zh=1005;var rn=1006,mf=1007;var On=1008;var Rn=1009,Vh=1010,Gh=1011,fr=1012,dl=1013,oi=1014,An=1015,li=1016,fl=1017,pl=1018,ws=1020,Hh=35902,Wh=35899,Xh=1021,qh=1022,kn=1023,bi=1026,Ai=1027,ml=1028,gl=1029,as=1030,xl=1031;var _l=1033,ya=33776,ba=33777,Ma=33778,Sa=33779,vl=35840,yl=35841,bl=35842,Ml=35843,Sl=36196,wl=37492,Al=37496,Tl=37488,El=37489,wa=37490,Rl=37491,Cl=37808,Pl=37809,Il=37810,Ll=37811,Dl=37812,Nl=37813,Fl=37814,Ul=37815,Ol=37816,kl=37817,Bl=37818,zl=37819,Vl=37820,Gl=37821,Hl=36492,Wl=36494,Xl=36495,ql=36283,Yl=36284,Aa=36285,$l=36286;var Gr=2300,Fo=2301,wo=2302,gh=2303,xh=2400,_h=2401,vh=2402;var gf=3200,Yh=3201;var Zl=0,xf=1,Hi="",cn="srgb",Hr="srgb-linear",Wr="linear",be="srgb";var Ao=7680;var _f=519,vf=512,yf=513,bf=514,$h=515,Mf=516,Sf=517,Zh=518,Jh=519,wf=35044,Kh=35048;var jh="300 es",Hn=2e3,Ks=2001;function Cm(i){for(let t=i.length-1;t>=0;--t)if(i[t]>=65535)return!0;return!1}var Pm={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Pm.Float16Array=Float16Array);function Im(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function js(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Af(){let i=js("canvas");return i.style.display="block",i}var od={},Qs=null;function Qh(...i){let t="THREE."+i.shift();Qs?Qs("log",t,...i):console.log(t,...i)}function Tf(i){let t=i[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=i[1];e&&e.isStackTrace?i[0]+=" "+e.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function Wt(...i){i=Tf(i);let t="THREE."+i.shift();if(Qs)Qs("warn",t,...i);else{let e=i[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...i)}}function Ht(...i){i=Tf(i);let t="THREE."+i.shift();if(Qs)Qs("error",t,...i);else{let e=i[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...i)}}function yi(...i){let t=i.join(" ");t in od||(od[t]=!0,Wt(...i))}function Ef(i,t,e){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(t,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:n()}}setTimeout(r,e)})}var Rf={[Eo]:Eo,[Co]:Lo,[Po]:Po,[Js]:Io,[Ro]:Ro,[Lo]:Co,[Do]:Do,[Io]:Js},Mi=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){let n=this._listeners;return n===void 0?!1:n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){let n=this._listeners;if(n===void 0)return;let s=n[t];if(s!==void 0){let r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let n=e[t.type];if(n!==void 0){t.target=this;let s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}},gn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Hc=Math.PI/180,Uo=180/Math.PI;function pr(){let i=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(gn[i&255]+gn[i>>8&255]+gn[i>>16&255]+gn[i>>24&255]+"-"+gn[t&255]+gn[t>>8&255]+"-"+gn[t>>16&15|64]+gn[t>>24&255]+"-"+gn[e&63|128]+gn[e>>8&255]+"-"+gn[e>>16&255]+gn[e>>24&255]+gn[n&255]+gn[n>>8&255]+gn[n>>16&255]+gn[n>>24&255]).toLowerCase()}function oe(i,t,e){return Math.max(t,Math.min(e,i))}function Lm(i,t){return(i%t+t)%t}function Wc(i,t,e){return(1-e)*i+e*t}function Jl(i){return Math.pow(2,Math.floor(Math.log2(i)))}function tu(i){switch(i.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Dm(i,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return i;let e=tu(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(i/e,-1)}function Nm(i,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return i;let e=tu(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(i*e)}var au=class au{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6],this.y=s[1]*e+s[4]*n+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=oe(this.x,t.x,e.x),this.y=oe(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=oe(this.x,t,e),this.y=oe(this.y,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(oe(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(oe(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*n-a*s+t.x,this.y=r*s+a*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};au.prototype.isVector2=!0;var wt=au,ke=class{constructor(t=0,e=0,n=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=s}static slerpFlat(t,e,n,s,r,a,o){let l=n[s+0],c=n[s+1],u=n[s+2],h=n[s+3],d=r[a+0],f=r[a+1],m=r[a+2],x=r[a+3];if(h!==x||l!==d||c!==f||u!==m){let p=l*d+c*f+u*m+h*x;p<0&&(d=-d,f=-f,m=-m,x=-x,p=-p);let g=1-o;if(p<.9995){let v=Math.acos(p),M=Math.sin(v);g=Math.sin(g*v)/M,o=Math.sin(o*v)/M,l=l*g+d*o,c=c*g+f*o,u=u*g+m*o,h=h*g+x*o}else{l=l*g+d*o,c=c*g+f*o,u=u*g+m*o,h=h*g+x*o;let v=1/Math.sqrt(l*l+c*c+u*u+h*h);l*=v,c*=v,u*=v,h*=v}}t[e]=l,t[e+1]=c,t[e+2]=u,t[e+3]=h}static multiplyQuaternionsFlat(t,e,n,s,r,a){let o=n[s],l=n[s+1],c=n[s+2],u=n[s+3],h=r[a],d=r[a+1],f=r[a+2],m=r[a+3];return t[e]=o*m+u*h+l*f-c*d,t[e+1]=l*m+u*d+c*h-o*f,t[e+2]=c*m+u*f+o*d-l*h,t[e+3]=u*m-o*h-l*d-c*f,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,s){return this._x=t,this._y=e,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let n=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(n/2),u=o(s/2),h=o(r/2),d=l(n/2),f=l(s/2),m=l(r/2);switch(a){case"XYZ":this._x=d*u*h+c*f*m,this._y=c*f*h-d*u*m,this._z=c*u*m+d*f*h,this._w=c*u*h-d*f*m;break;case"YXZ":this._x=d*u*h+c*f*m,this._y=c*f*h-d*u*m,this._z=c*u*m-d*f*h,this._w=c*u*h+d*f*m;break;case"ZXY":this._x=d*u*h-c*f*m,this._y=c*f*h+d*u*m,this._z=c*u*m+d*f*h,this._w=c*u*h-d*f*m;break;case"ZYX":this._x=d*u*h-c*f*m,this._y=c*f*h+d*u*m,this._z=c*u*m-d*f*h,this._w=c*u*h+d*f*m;break;case"YZX":this._x=d*u*h+c*f*m,this._y=c*f*h+d*u*m,this._z=c*u*m-d*f*h,this._w=c*u*h-d*f*m;break;case"XZY":this._x=d*u*h-c*f*m,this._y=c*f*h-d*u*m,this._z=c*u*m+d*f*h,this._w=c*u*h+d*f*m;break;default:Wt("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let n=e/2,s=Math.sin(n);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],s=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],u=e[6],h=e[10],d=n+o+h;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(u-l)*f,this._y=(r-c)*f,this._z=(a-s)*f}else if(n>o&&n>h){let f=2*Math.sqrt(1+n-o-h);this._w=(u-l)/f,this._x=.25*f,this._y=(s+a)/f,this._z=(r+c)/f}else if(o>h){let f=2*Math.sqrt(1+o-n-h);this._w=(r-c)/f,this._x=(s+a)/f,this._y=.25*f,this._z=(l+u)/f}else{let f=2*Math.sqrt(1+h-n-o);this._w=(a-s)/f,this._x=(r+c)/f,this._y=(l+u)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<1e-8?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(oe(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let s=Math.min(1,e/n);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,u=e._w;return this._x=n*u+a*o+s*c-r*l,this._y=s*u+a*l+r*o-n*c,this._z=r*u+a*c+n*l-s*o,this._w=a*u-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(n=-n,s=-s,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),u=Math.sin(c);l=Math.sin(l*c)/u,e=Math.sin(e*c)/u,this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},ou=class ou{constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(ld.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(ld.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*n+r[6]*s,this.y=r[1]*e+r[4]*n+r[7]*s,this.z=r[2]*e+r[5]*n+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(t){let e=this.x,n=this.y,s=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*s-o*n),u=2*(o*e-r*s),h=2*(r*n-a*e);return this.x=e+l*c+a*h-o*u,this.y=n+l*u+o*c-r*h,this.z=s+l*h+r*u-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*n+r[8]*s,this.y=r[1]*e+r[5]*n+r[9]*s,this.z=r[2]*e+r[6]*n+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=oe(this.x,t.x,e.x),this.y=oe(this.y,t.y,e.y),this.z=oe(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=oe(this.x,t,e),this.y=oe(this.y,t,e),this.z=oe(this.z,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(oe(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let n=t.x,s=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return Xc.copy(this).projectOnVector(t),this.sub(Xc)}reflect(t){return this.sub(Xc.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(oe(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,s=this.z-t.z;return e*e+n*n+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let s=Math.sin(e)*t;return this.x=s*Math.sin(n),this.y=Math.cos(e)*t,this.z=s*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};ou.prototype.isVector3=!0;var R=ou,Xc=new R,ld=new ke,lu=class lu{constructor(t,e,n,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c)}set(t,e,n,s,r,a,o,l,c){let u=this.elements;return u[0]=t,u[1]=s,u[2]=o,u[3]=e,u[4]=r,u[5]=l,u[6]=n,u[7]=a,u[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],u=n[4],h=n[7],d=n[2],f=n[5],m=n[8],x=s[0],p=s[3],g=s[6],v=s[1],M=s[4],y=s[7],S=s[2],w=s[5],_=s[8];return r[0]=a*x+o*v+l*S,r[3]=a*p+o*M+l*w,r[6]=a*g+o*y+l*_,r[1]=c*x+u*v+h*S,r[4]=c*p+u*M+h*w,r[7]=c*g+u*y+h*_,r[2]=d*x+f*v+m*S,r[5]=d*p+f*M+m*w,r[8]=d*g+f*y+m*_,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],u=t[8];return e*a*u-e*o*c-n*r*u+n*o*l+s*r*c-s*a*l}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],u=t[8],h=u*a-o*c,d=o*l-u*r,f=c*r-a*l,m=e*h+n*d+s*f;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/m;return t[0]=h*x,t[1]=(s*c-u*n)*x,t[2]=(o*n-s*a)*x,t[3]=d*x,t[4]=(u*e-s*l)*x,t[5]=(s*r-o*e)*x,t[6]=f*x,t[7]=(n*l-c*e)*x,t[8]=(a*e-n*r)*x,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+t,-s*c,s*l,-s*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return yi("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(qc.makeScale(t,e)),this}rotate(t){return yi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(qc.makeRotation(-t)),this}translate(t,e){return yi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(qc.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<9;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}};lu.prototype.isMatrix3=!0;var Zt=lu,qc=new Zt,cd=new Zt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),hd=new Zt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Fm(){let i={enabled:!0,workingColorSpace:Hr,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===be&&(s.r=Oi(s.r),s.g=Oi(s.g),s.b=Oi(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===be&&(s.r=$s(s.r),s.g=$s(s.g),s.b=$s(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Hi?Wr:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[Hr]:{primaries:t,whitePoint:n,transfer:Wr,toXYZ:cd,fromXYZ:hd,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:cn},outputColorSpaceConfig:{drawingBufferColorSpace:cn}},[cn]:{primaries:t,whitePoint:n,transfer:be,toXYZ:cd,fromXYZ:hd,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:cn}}}),i}var ue=Fm();function Oi(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function $s(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var Ds,Oo=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{Ds===void 0&&(Ds=js("canvas")),Ds.width=t.width,Ds.height=t.height;let s=Ds.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),n=Ds}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=js("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let s=n.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Oi(r[a]/255)*255;return n.putImageData(s,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(Oi(e[n]/255)*255):e[n]=Oi(e[n]);return{data:e,width:t.width,height:t.height}}else return Wt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Um=0,tr=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Um++}),this.uuid=pr(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(Yc(s[a].image)):r.push(Yc(s[a]))}else r=Yc(s);n.url=r}return e||(t.images[this.uuid]=n),n}};function Yc(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Oo.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(Wt("Texture: Unable to serialize Texture."),{})}var Om=0,$c=new R,an=class i extends Mi{constructor(t=i.DEFAULT_IMAGE,e=i.DEFAULT_MAPPING,n=Gn,s=Gn,r=rn,a=On,o=kn,l=Rn,c=i.DEFAULT_ANISOTROPY,u=Hi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Om++}),this.uuid=pr(),this.name="",this.source=new tr(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new wt(0,0),this.repeat=new wt(1,1),this.center=new wt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Zt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize($c).x}get height(){return this.source.getSize($c).y}get depth(){return this.source.getSize($c).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let n=t[e];if(n===void 0){Wt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Wt(`Texture.setValues(): property '${e}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Bh)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case ri:t.x=t.x-Math.floor(t.x);break;case Gn:t.x=t.x<0?0:1;break;case No:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case ri:t.y=t.y-Math.floor(t.y);break;case Gn:t.y=t.y<0?0:1;break;case No:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};an.DEFAULT_IMAGE=null;an.DEFAULT_MAPPING=Bh;an.DEFAULT_ANISOTROPY=1;var cu=class cu{constructor(t=0,e=0,n=0,s=1){this.x=t,this.y=e,this.z=n,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,s){return this.x=t,this.y=e,this.z=n,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*n+a[11]*s+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=oe(t.w,-1,1);this.w=2*Math.acos(e);let n=Math.sqrt(1-e*e);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/n,this.y=t.y/n,this.z=t.z/n),this}setAxisAngleFromRotationMatrix(t){let e,n,s,r,l=t.elements,c=l[0],u=l[4],h=l[8],d=l[1],f=l[5],m=l[9],x=l[2],p=l[6],g=l[10];if(Math.abs(u-d)<.01&&Math.abs(h-x)<.01&&Math.abs(m-p)<.01){if(Math.abs(u+d)<.1&&Math.abs(h+x)<.1&&Math.abs(m+p)<.1&&Math.abs(c+f+g-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let M=(c+1)/2,y=(f+1)/2,S=(g+1)/2,w=(u+d)/4,_=(h+x)/4,b=(m+p)/4;return M>y&&M>S?M<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(M),s=w/n,r=_/n):y>S?y<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),n=w/s,r=b/s):S<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(S),n=_/r,s=b/r),this.set(n,s,r,e),this}let v=Math.sqrt((p-m)*(p-m)+(h-x)*(h-x)+(d-u)*(d-u));return Math.abs(v)<.001&&(v=1),this.x=(p-m)/v,this.y=(h-x)/v,this.z=(d-u)/v,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=oe(this.x,t.x,e.x),this.y=oe(this.y,t.y,e.y),this.z=oe(this.z,t.z,e.z),this.w=oe(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=oe(this.x,t,e),this.y=oe(this.y,t,e),this.z=oe(this.z,t,e),this.w=oe(this.w,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(oe(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};cu.prototype.isVector4=!0;var Ie=cu,ko=class extends Mi{constructor(t=1,e=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:rn,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new Ie(0,0,t,e),this.scissorTest=!1,this.viewport=new Ie(0,0,t,e),this.textures=[];let s=n.count;for(let r=0;r<s;r++)this.textures[r]=new an({width:t,height:e,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:rn,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=t,l.height=e,l.depth=n,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=t,s.image.height=e,s.image.depth=n),this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let s=Object.assign({},t.textures[e].image);this.textures[e].source=new tr(s)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},wn=class extends ko{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}},Xr=class extends an{constructor(t=null,e=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Ne,this.minFilter=Ne,this.wrapR=Gn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var Bo=class extends an{constructor(t=null,e=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=Ne,this.minFilter=Ne,this.wrapR=Gn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}};var cl=class cl{constructor(t,e,n,s,r,a,o,l,c,u,h,d,f,m,x,p){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c,u,h,d,f,m,x,p)}set(t,e,n,s,r,a,o,l,c,u,h,d,f,m,x,p){let g=this.elements;return g[0]=t,g[4]=e,g[8]=n,g[12]=s,g[1]=r,g[5]=a,g[9]=o,g[13]=l,g[2]=c,g[6]=u,g[10]=h,g[14]=d,g[3]=f,g[7]=m,g[11]=x,g[15]=p,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new cl().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),n.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,n=t.elements,s=1/Ns.setFromMatrixColumn(t,0).length(),r=1/Ns.setFromMatrixColumn(t,1).length(),a=1/Ns.setFromMatrixColumn(t,2).length();return e[0]=n[0]*s,e[1]=n[1]*s,e[2]=n[2]*s,e[3]=0,e[4]=n[4]*r,e[5]=n[5]*r,e[6]=n[6]*r,e[7]=0,e[8]=n[8]*a,e[9]=n[9]*a,e[10]=n[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,n=t.x,s=t.y,r=t.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),u=Math.cos(r),h=Math.sin(r);if(t.order==="XYZ"){let d=a*u,f=a*h,m=o*u,x=o*h;e[0]=l*u,e[4]=-l*h,e[8]=c,e[1]=f+m*c,e[5]=d-x*c,e[9]=-o*l,e[2]=x-d*c,e[6]=m+f*c,e[10]=a*l}else if(t.order==="YXZ"){let d=l*u,f=l*h,m=c*u,x=c*h;e[0]=d+x*o,e[4]=m*o-f,e[8]=a*c,e[1]=a*h,e[5]=a*u,e[9]=-o,e[2]=f*o-m,e[6]=x+d*o,e[10]=a*l}else if(t.order==="ZXY"){let d=l*u,f=l*h,m=c*u,x=c*h;e[0]=d-x*o,e[4]=-a*h,e[8]=m+f*o,e[1]=f+m*o,e[5]=a*u,e[9]=x-d*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let d=a*u,f=a*h,m=o*u,x=o*h;e[0]=l*u,e[4]=m*c-f,e[8]=d*c+x,e[1]=l*h,e[5]=x*c+d,e[9]=f*c-m,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let d=a*l,f=a*c,m=o*l,x=o*c;e[0]=l*u,e[4]=x-d*h,e[8]=m*h+f,e[1]=h,e[5]=a*u,e[9]=-o*u,e[2]=-c*u,e[6]=f*h+m,e[10]=d-x*h}else if(t.order==="XZY"){let d=a*l,f=a*c,m=o*l,x=o*c;e[0]=l*u,e[4]=-h,e[8]=c*u,e[1]=d*h+x,e[5]=a*u,e[9]=f*h-m,e[2]=m*h-f,e[6]=o*u,e[10]=x*h+d}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(km,t,Bm)}lookAt(t,e,n){let s=this.elements;return Ln.subVectors(t,e),Ln.lengthSq()===0&&(Ln.z=1),Ln.normalize(),Zi.crossVectors(n,Ln),Zi.lengthSq()===0&&(Math.abs(n.z)===1?Ln.x+=1e-4:Ln.z+=1e-4,Ln.normalize(),Zi.crossVectors(n,Ln)),Zi.normalize(),Ya.crossVectors(Ln,Zi),s[0]=Zi.x,s[4]=Ya.x,s[8]=Ln.x,s[1]=Zi.y,s[5]=Ya.y,s[9]=Ln.y,s[2]=Zi.z,s[6]=Ya.z,s[10]=Ln.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],u=n[1],h=n[5],d=n[9],f=n[13],m=n[2],x=n[6],p=n[10],g=n[14],v=n[3],M=n[7],y=n[11],S=n[15],w=s[0],_=s[4],b=s[8],C=s[12],T=s[1],I=s[5],N=s[9],F=s[13],G=s[2],Y=s[6],K=s[10],X=s[14],j=s[3],Z=s[7],O=s[11],k=s[15];return r[0]=a*w+o*T+l*G+c*j,r[4]=a*_+o*I+l*Y+c*Z,r[8]=a*b+o*N+l*K+c*O,r[12]=a*C+o*F+l*X+c*k,r[1]=u*w+h*T+d*G+f*j,r[5]=u*_+h*I+d*Y+f*Z,r[9]=u*b+h*N+d*K+f*O,r[13]=u*C+h*F+d*X+f*k,r[2]=m*w+x*T+p*G+g*j,r[6]=m*_+x*I+p*Y+g*Z,r[10]=m*b+x*N+p*K+g*O,r[14]=m*C+x*F+p*X+g*k,r[3]=v*w+M*T+y*G+S*j,r[7]=v*_+M*I+y*Y+S*Z,r[11]=v*b+M*N+y*K+S*O,r[15]=v*C+M*F+y*X+S*k,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],u=t[2],h=t[6],d=t[10],f=t[14],m=t[3],x=t[7],p=t[11],g=t[15],v=l*f-c*d,M=o*f-c*h,y=o*d-l*h,S=a*f-c*u,w=a*d-l*u,_=a*h-o*u;return e*(x*v-p*M+g*y)-n*(m*v-p*S+g*w)+s*(m*M-x*S+g*_)-r*(m*y-x*w+p*_)}determinantAffine(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],u=t[10];return e*(a*u-o*c)-n*(r*u-o*l)+s*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=n),this}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],u=t[8],h=t[9],d=t[10],f=t[11],m=t[12],x=t[13],p=t[14],g=t[15],v=e*o-n*a,M=e*l-s*a,y=e*c-r*a,S=n*l-s*o,w=n*c-r*o,_=s*c-r*l,b=u*x-h*m,C=u*p-d*m,T=u*g-f*m,I=h*p-d*x,N=h*g-f*x,F=d*g-f*p,G=v*F-M*N+y*I+S*T-w*C+_*b;if(G===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let Y=1/G;return t[0]=(o*F-l*N+c*I)*Y,t[1]=(s*N-n*F-r*I)*Y,t[2]=(x*_-p*w+g*S)*Y,t[3]=(d*w-h*_-f*S)*Y,t[4]=(l*T-a*F-c*C)*Y,t[5]=(e*F-s*T+r*C)*Y,t[6]=(p*y-m*_-g*M)*Y,t[7]=(u*_-d*y+f*M)*Y,t[8]=(a*N-o*T+c*b)*Y,t[9]=(n*T-e*N-r*b)*Y,t[10]=(m*w-x*y+g*v)*Y,t[11]=(h*y-u*w-f*v)*Y,t[12]=(o*C-a*I-l*b)*Y,t[13]=(e*I-n*C+s*b)*Y,t[14]=(x*M-m*S-p*v)*Y,t[15]=(u*S-h*M+d*v)*Y,this}scale(t){let e=this.elements,n=t.x,s=t.y,r=t.z;return e[0]*=n,e[4]*=s,e[8]*=r,e[1]*=n,e[5]*=s,e[9]*=r,e[2]*=n,e[6]*=s,e[10]*=r,e[3]*=n,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,s))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),s=Math.sin(e),r=1-n,a=t.x,o=t.y,l=t.z,c=r*a,u=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,u*o+n,u*l-s*a,0,c*l-s*o,u*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,s,r,a){return this.set(1,n,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,n){let s=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,u=a+a,h=o+o,d=r*c,f=r*u,m=r*h,x=a*u,p=a*h,g=o*h,v=l*c,M=l*u,y=l*h,S=n.x,w=n.y,_=n.z;return s[0]=(1-(x+g))*S,s[1]=(f+y)*S,s[2]=(m-M)*S,s[3]=0,s[4]=(f-y)*w,s[5]=(1-(d+g))*w,s[6]=(p+v)*w,s[7]=0,s[8]=(m+M)*_,s[9]=(p-v)*_,s[10]=(1-(d+x))*_,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,n){let s=this.elements;t.x=s[12],t.y=s[13],t.z=s[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),e.identity(),this;let a=Ns.set(s[0],s[1],s[2]).length(),o=Ns.set(s[4],s[5],s[6]).length(),l=Ns.set(s[8],s[9],s[10]).length();r<0&&(a=-a),ti.copy(this);let c=1/a,u=1/o,h=1/l;return ti.elements[0]*=c,ti.elements[1]*=c,ti.elements[2]*=c,ti.elements[4]*=u,ti.elements[5]*=u,ti.elements[6]*=u,ti.elements[8]*=h,ti.elements[9]*=h,ti.elements[10]*=h,e.setFromRotationMatrix(ti),n.x=a,n.y=o,n.z=l,this}makePerspective(t,e,n,s,r,a,o=Hn,l=!1){let c=this.elements,u=2*r/(e-t),h=2*r/(n-s),d=(e+t)/(e-t),f=(n+s)/(n-s),m,x;if(l)m=r/(a-r),x=a*r/(a-r);else if(o===Hn)m=-(a+r)/(a-r),x=-2*a*r/(a-r);else if(o===Ks)m=-a/(a-r),x=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=u,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=h,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=m,c[14]=x,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,n,s,r,a,o=Hn,l=!1){let c=this.elements,u=2/(e-t),h=2/(n-s),d=-(e+t)/(e-t),f=-(n+s)/(n-s),m,x;if(l)m=1/(a-r),x=a/(a-r);else if(o===Hn)m=-2/(a-r),x=-(a+r)/(a-r);else if(o===Ks)m=-1/(a-r),x=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=u,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=h,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=m,c[14]=x,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<16;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}};cl.prototype.isMatrix4=!0;var $t=cl,Ns=new R,ti=new $t,km=new R(0,0,0),Bm=new R(1,1,1),Zi=new R,Ya=new R,Ln=new R,ud=new $t,dd=new ke,Nn=class i{constructor(t=0,e=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,s=this._order){return this._x=t,this._y=e,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let s=t.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],u=s[9],h=s[2],d=s[6],f=s[10];switch(e){case"XYZ":this._y=Math.asin(oe(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-u,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-oe(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-h,r),this._z=0);break;case"ZXY":this._x=Math.asin(oe(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-h,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-oe(h,-1,1)),Math.abs(h)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(oe(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-u,c),this._y=Math.atan2(-h,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-oe(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-u,f),this._y=0);break;default:Wt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return ud.makeRotationFromQuaternion(t),this.setFromRotationMatrix(ud,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return dd.setFromEuler(this),this.setFromQuaternion(dd,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Nn.DEFAULT_ORDER="XYZ";var qr=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},zm=0,fd=new R,Fs=new ke,Li=new $t,$a=new R,Dr=new R,Vm=new R,Gm=new ke,pd=new R(1,0,0),md=new R(0,1,0),gd=new R(0,0,1),xd={type:"added"},Hm={type:"removed"},Us={type:"childadded",child:null},Zc={type:"childremoved",child:null},Jc=!0,Kc=!0,qe=class i extends Mi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:zm++}),this.uuid=pr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let t=new R,e=new Nn,n=new ke,s=new R(1,1,1);function r(){n.setFromEuler(e,!1)}function a(){e.setFromQuaternion(n,void 0,!1)}e._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new $t},normalMatrix:{value:new Zt}}),this.matrix=new $t,this.matrixWorld=new $t,this.matrixAutoUpdate=Jc,this.matrixWorldAutoUpdate=Kc,this.matrixWorldNeedsUpdate=!1,this.layers=new qr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Fs.setFromAxisAngle(t,e),this.quaternion.multiply(Fs),this}rotateOnWorldAxis(t,e){return Fs.setFromAxisAngle(t,e),this.quaternion.premultiply(Fs),this}rotateX(t){return this.rotateOnAxis(pd,t)}rotateY(t){return this.rotateOnAxis(md,t)}rotateZ(t){return this.rotateOnAxis(gd,t)}translateOnAxis(t,e){return fd.copy(t).applyQuaternion(this.quaternion),this.position.add(fd.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(pd,t)}translateY(t){return this.translateOnAxis(md,t)}translateZ(t){return this.translateOnAxis(gd,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Li.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?$a.copy(t):$a.set(t,e,n);let s=this.parent;this.updateWorldMatrix(!0,!1),Dr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Li.lookAt(Dr,$a,this.up):Li.lookAt($a,Dr,this.up),this.quaternion.setFromRotationMatrix(Li),s&&(Li.extractRotation(s.matrixWorld),Fs.setFromRotationMatrix(Li),this.quaternion.premultiply(Fs.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Ht("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(xd),Us.child=t,this.dispatchEvent(Us),Us.child=null):Ht("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Hm),Zc.child=t,this.dispatchEvent(Zc),Zc.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Li.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Li.multiply(t.parent.matrixWorld)),t.applyMatrix4(Li),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(xd),Us.child=t,this.dispatchEvent(Us),Us.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,s=this.children.length;n<s;n++){let a=this.children[n].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,n=[]){this[t]===e&&n.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Dr,t,Vm),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Dr,Gm,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,n=t.y,s=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*n-r[8]*s,r[13]+=n-r[1]*e-r[5]*n-r[9]*s,r[14]+=s-r[2]*e-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e,n=!1){let s=this.parent;if(t===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,n)}return n}toJSON(t){let e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(t))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,u=l.length;c<u;c++){let h=l[c];r(t.shapes,h)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),u=a(t.images),h=a(t.shapes),d=a(t.skeletons),f=a(t.animations),m=a(t.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),u.length>0&&(n.images=u),h.length>0&&(n.shapes=h),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),m.length>0&&(n.nodes=m)}return n.object=s,n;function a(o){let l=[];for(let c in o){let u=o[c];delete u.metadata,l.push(u)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let s=t.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return yi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Jc}static set DEFAULT_MATRIX_AUTO_UPDATE(t){yi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Jc=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return yi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Kc}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){yi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Kc=t}};qe.DEFAULT_UP=new R(0,1,0);var sn=class extends qe{constructor(){super(),this.isGroup=!0,this.type="Group"}},Wm={type:"move"},er=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new sn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new sn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new R,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new R),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new sn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new R,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new R,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let x of t.hand.values()){let p=e.getJointPose(x,n),g=this._getHandJoint(c,x);p!==null&&(g.matrix.fromArray(p.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=p.radius),g.visible=p!==null}let u=c.joints["index-finger-tip"],h=c.joints["thumb-tip"],d=u.position.distanceTo(h.position),f=.02,m=.005;c.inputState.pinching&&d>f+m?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&d<=f-m&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(s=e.getPose(t.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Wm)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new sn;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}},Cf={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},ei={h:0,s:0,l:0},us={h:0,s:0,l:0};function jc(i,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?i+(t-i)*6*e:e<1/2?t:e<2/3?i+(t-i)*6*(2/3-e):i}var Gt=class{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=cn){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,ue.colorSpaceToWorking(this,e),this}setRGB(t,e,n,s=ue.workingColorSpace){return this.r=t,this.g=e,this.b=n,ue.colorSpaceToWorking(this,s),this}setHSL(t,e,n,s=ue.workingColorSpace){if(t=Lm(t,1),e=oe(e,0,1),n=oe(n,0,1),e===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+e):n+e-n*e,a=2*n-r;this.r=jc(a,r,t+1/3),this.g=jc(a,r,t),this.b=jc(a,r,t-1/3)}return ue.colorSpaceToWorking(this,s),this}setStyle(t,e=cn){function n(r){r!==void 0&&parseFloat(r)<1&&Wt("Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Wt("Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Wt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=cn){let n=Cf[t.toLowerCase()];return n!==void 0?this.setHex(n,e):Wt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Oi(t.r),this.g=Oi(t.g),this.b=Oi(t.b),this}copyLinearToSRGB(t){return this.r=$s(t.r),this.g=$s(t.g),this.b=$s(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=cn){return ue.workingToColorSpace(xn.copy(this),t),Math.round(oe(xn.r*255,0,255))*65536+Math.round(oe(xn.g*255,0,255))*256+Math.round(oe(xn.b*255,0,255))}getHexString(t=cn){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=ue.workingColorSpace){ue.workingToColorSpace(xn.copy(this),e);let n=xn.r,s=xn.g,r=xn.b,a=Math.max(n,s,r),o=Math.min(n,s,r),l,c,u=(o+a)/2;if(o===a)l=0,c=0;else{let h=a-o;switch(c=u<=.5?h/(a+o):h/(2-a-o),a){case n:l=(s-r)/h+(s<r?6:0);break;case s:l=(r-n)/h+2;break;case r:l=(n-s)/h+4;break}l/=6}return t.h=l,t.s=c,t.l=u,t}getRGB(t,e=ue.workingColorSpace){return ue.workingToColorSpace(xn.copy(this),e),t.r=xn.r,t.g=xn.g,t.b=xn.b,t}getStyle(t=cn){ue.workingToColorSpace(xn.copy(this),t);let e=xn.r,n=xn.g,s=xn.b;return t!==cn?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(t,e,n){return this.getHSL(ei),this.setHSL(ei.h+t,ei.s+e,ei.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(ei),t.getHSL(us),ei.s===0&&(ei.h=us.h),us.s===0&&(us.h=ei.h);let n=Wc(ei.h,us.h,e),s=Wc(ei.s,us.s,e),r=Wc(ei.l,us.l,e);return this.setHSL(n,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*n+r[6]*s,this.g=r[1]*e+r[4]*n+r[7]*s,this.b=r[2]*e+r[5]*n+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},xn=new Gt;Gt.NAMES=Cf;var Qi=class extends qe{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Nn,this.environmentIntensity=1,this.environmentRotation=new Nn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},ni=new R,Di=new R,Qc=new R,Ni=new R,Os=new R,ks=new R,_d=new R,th=new R,eh=new R,nh=new R,ih=new Ie,sh=new Ie,rh=new Ie,Yr=class i{constructor(t=new R,e=new R,n=new R){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,s){s.subVectors(n,e),ni.subVectors(t,e),s.cross(ni);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,n,s,r){ni.subVectors(s,e),Di.subVectors(n,e),Qc.subVectors(t,e);let a=ni.dot(ni),o=ni.dot(Di),l=ni.dot(Qc),c=Di.dot(Di),u=Di.dot(Qc),h=a*c-o*o;if(h===0)return r.set(0,0,0),null;let d=1/h,f=(c*l-o*u)*d,m=(a*u-o*l)*d;return r.set(1-f-m,m,f)}static containsPoint(t,e,n,s){return this.getBarycoord(t,e,n,s,Ni)===null?!1:Ni.x>=0&&Ni.y>=0&&Ni.x+Ni.y<=1}static getInterpolation(t,e,n,s,r,a,o,l){return this.getBarycoord(t,e,n,s,Ni)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Ni.x),l.addScaledVector(a,Ni.y),l.addScaledVector(o,Ni.z),l)}static getInterpolatedAttribute(t,e,n,s,r,a){return ih.setScalar(0),sh.setScalar(0),rh.setScalar(0),ih.fromBufferAttribute(t,e),sh.fromBufferAttribute(t,n),rh.fromBufferAttribute(t,s),a.setScalar(0),a.addScaledVector(ih,r.x),a.addScaledVector(sh,r.y),a.addScaledVector(rh,r.z),a}static isFrontFacing(t,e,n,s){return ni.subVectors(n,e),Di.subVectors(t,e),ni.cross(Di).dot(s)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,s){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,n,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return ni.subVectors(this.c,this.b),Di.subVectors(this.a,this.b),ni.cross(Di).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return i.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return i.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,s,r){return i.getInterpolation(t,this.a,this.b,this.c,e,n,s,r)}containsPoint(t){return i.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return i.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,s=this.b,r=this.c,a,o;Os.subVectors(s,n),ks.subVectors(r,n),th.subVectors(t,n);let l=Os.dot(th),c=ks.dot(th);if(l<=0&&c<=0)return e.copy(n);eh.subVectors(t,s);let u=Os.dot(eh),h=ks.dot(eh);if(u>=0&&h<=u)return e.copy(s);let d=l*h-u*c;if(d<=0&&l>=0&&u<=0&&l-u>0)return a=l/(l-u),e.copy(n).addScaledVector(Os,a);nh.subVectors(t,r);let f=Os.dot(nh),m=ks.dot(nh);if(m>=0&&f<=m)return e.copy(r);let x=f*c-l*m;if(x<=0&&c>=0&&m<=0)return o=c/(c-m),e.copy(n).addScaledVector(ks,o);let p=u*m-f*h;if(p<=0&&h-u>=0&&f-m>=0)return _d.subVectors(r,s),o=(h-u)/(h-u+(f-m)),e.copy(s).addScaledVector(_d,o);let g=1/(p+x+d);return a=x*g,o=d*g,e.copy(n).addScaledVector(Os,a).addScaledVector(ks,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},Si=class{constructor(t=new R(1/0,1/0,1/0),e=new R(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(ii.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(ii.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=ii.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let n=t.geometry;if(n!==void 0){let r=n.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,ii):ii.fromBufferAttribute(r,a),ii.applyMatrix4(t.matrixWorld),this.expandByPoint(ii);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Za.copy(t.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Za.copy(n.boundingBox)),Za.applyMatrix4(t.matrixWorld),this.union(Za)}let s=t.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return t.isEmpty()?!1:(this.clampPoint(t.center,ii),ii.distanceToSquared(t.center)<=t.radius*t.radius)}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty()||(this.getCenter(Nr),Ja.subVectors(this.max,Nr),Bs.subVectors(t.a,Nr),zs.subVectors(t.b,Nr),Vs.subVectors(t.c,Nr),!ah(Xm,Bs,zs,Vs,Ja)))return!1;Ji.subVectors(zs,Bs),Ki.subVectors(Vs,zs),ds.subVectors(Bs,Vs);let e=[0,-Ji.z,Ji.y,0,-Ki.z,Ki.y,0,-ds.z,ds.y,Ji.z,0,-Ji.x,Ki.z,0,-Ki.x,ds.z,0,-ds.x,-Ji.y,Ji.x,0,-Ki.y,Ki.x,0,-ds.y,ds.x,0];return ah(e,Bs,zs,Vs,Ja)?(Ka.crossVectors(Ji,Ki),e=[Ka.x,Ka.y,Ka.z],ah(e,Bs,zs,Vs,Ja)):!1}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,ii).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(ii).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(Fi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Fi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Fi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Fi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Fi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Fi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Fi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Fi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Fi),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},Fi=[new R,new R,new R,new R,new R,new R,new R,new R],ii=new R,Za=new Si,Bs=new R,zs=new R,Vs=new R,Ji=new R,Ki=new R,ds=new R,Nr=new R,Ja=new R,Ka=new R,fs=new R,Xm=[1,0,0,0,1,0,0,0,1];function ah(i,t,e,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){fs.fromArray(i,r);let o=s.x*Math.abs(fs.x)+s.y*Math.abs(fs.y)+s.z*Math.abs(fs.z),l=t.dot(fs),c=e.dot(fs),u=n.dot(fs);if(Math.max(-Math.max(l,c,u),Math.min(l,c,u))>o)return!1}return!0}var Xe=new R,ja=new wt,qm=0,ce=class extends Mi{constructor(t,e,n=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:qm++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=wf,this.updateRanges=[],this.gpuType=An,this.version=0,this._normalizationScale=t!==void 0?tu(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[n+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)ja.fromBufferAttribute(this,e),ja.applyMatrix3(t),this.setXY(e,ja.x,ja.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)Xe.fromBufferAttribute(this,e),Xe.applyMatrix3(t),this.setXYZ(e,Xe.x,Xe.y,Xe.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)Xe.fromBufferAttribute(this,e),Xe.applyMatrix4(t),this.setXYZ(e,Xe.x,Xe.y,Xe.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Xe.fromBufferAttribute(this,e),Xe.applyNormalMatrix(t),this.setXYZ(e,Xe.x,Xe.y,Xe.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Xe.fromBufferAttribute(this,e),Xe.transformDirection(t),this.setXYZ(e,Xe.x,Xe.y,Xe.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=this._denormalize(n)),n}setComponent(t,e,n){return this.normalized&&(n=this._normalize(n)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Dm(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Nm(t,this.array)}};var $r=class extends ce{constructor(t,e,n){super(new Uint16Array(t),e,n)}};var Zr=class extends ce{constructor(t,e,n){super(new Uint32Array(t),e,n)}};var Me=class extends ce{constructor(t,e,n){super(new Float32Array(t),e,n)}},Ym=new Si,Fr=new R,oh=new R,ki=class{constructor(t=new R,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;e!==void 0?n.copy(e):Ym.setFromPoints(t).getCenter(n);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,n.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Fr.subVectors(t,this.center);let e=Fr.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),s=(n-this.radius)*.5;this.center.addScaledVector(Fr,s/n),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(oh.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Fr.copy(t.center).add(oh)),this.expandByPoint(Fr.copy(t.center).sub(oh))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},$m=0,Vn=new $t,lh=new qe,Gs=new R,Dn=new Si,Ur=new Si,_i=new R,Qa=new R,to=new R,Se=class i extends Mi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:$m++}),this.uuid=pr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Cm(t)?Zr:$r)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Zt().getNormalMatrix(t);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return Vn.makeRotationFromQuaternion(t),this.applyMatrix4(Vn),this}rotateX(t){return Vn.makeRotationX(t),this.applyMatrix4(Vn),this}rotateY(t){return Vn.makeRotationY(t),this.applyMatrix4(Vn),this}rotateZ(t){return Vn.makeRotationZ(t),this.applyMatrix4(Vn),this}translate(t,e,n){return Vn.makeTranslation(t,e,n),this.applyMatrix4(Vn),this}scale(t,e,n){return Vn.makeScale(t,e,n),this.applyMatrix4(Vn),this}lookAt(t){return lh.lookAt(t),lh.updateMatrix(),this.applyMatrix4(lh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Gs).negate(),this.translate(Gs.x,Gs.y,Gs.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let n=[];for(let s=0,r=t.length;s<r;s++){let a=t[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Me(n,3))}else{let n=Math.min(t.length,e.count);for(let s=0;s<n;s++){let r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&Wt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Si);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ht("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new R(-1/0,-1/0,-1/0),new R(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,s=e.length;n<s;n++){let r=e[n];Dn.setFromBufferAttribute(r),this.morphTargetsRelative?(Qa.addVectors(this.boundingBox.min,Dn.min),to.addVectors(this.boundingBox.max,Dn.max),this.boundingBox.expandByPoint(Qa),this.boundingBox.expandByPoint(to)):(this.boundingBox.expandByPoint(Dn.min),this.boundingBox.expandByPoint(Dn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Ht('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ki);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ht("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new R,1/0);return}if(t){let n=this.boundingSphere.center;if(Dn.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];Ur.setFromBufferAttribute(o),this.morphTargetsRelative?(Qa.addVectors(Dn.min,Ur.min),to.addVectors(Dn.max,Ur.max),Dn.expandByPoint(Qa),Dn.expandByPoint(to)):(Dn.expandByPoint(Ur.min),Dn.expandByPoint(Ur.max))}Dn.getCenter(n);let s=0;for(let r=0,a=t.count;r<a;r++)_i.fromBufferAttribute(t,r),s=Math.max(s,n.distanceToSquared(_i));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,u=o.count;c<u;c++)_i.fromBufferAttribute(o,c),l&&(Gs.fromBufferAttribute(t,c),_i.add(Gs)),s=Math.max(s,n.distanceToSquared(_i))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&Ht('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Ht("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=e.position,s=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new ce(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(n.count);for(let C=0;C<n.count;C++)o[C]=new R,l[C]=new R;let u=new R,h=new R,d=new R,f=new wt,m=new wt,x=new wt,p=new R,g=new R;function v(C,T,I){c[C]=c[T]=c[I]=1,u.fromBufferAttribute(n,C),h.fromBufferAttribute(n,T),d.fromBufferAttribute(n,I),f.fromBufferAttribute(r,C),m.fromBufferAttribute(r,T),x.fromBufferAttribute(r,I),h.sub(u),d.sub(u),m.sub(f),x.sub(f);let N=1/(m.x*x.y-x.x*m.y);isFinite(N)&&(p.copy(h).multiplyScalar(x.y).addScaledVector(d,-m.y).multiplyScalar(N),g.copy(d).multiplyScalar(m.x).addScaledVector(h,-x.x).multiplyScalar(N),o[C].add(p),o[T].add(p),o[I].add(p),l[C].add(g),l[T].add(g),l[I].add(g))}let M=this.groups;M.length===0&&(M=[{start:0,count:t.count}]);for(let C=0,T=M.length;C<T;++C){let I=M[C],N=I.start,F=I.count;for(let G=N,Y=Math.min(t.count,N+F);G<Y;G+=3)v(t.getX(G+0),t.getX(G+1),t.getX(G+2))}let y=new R,S=new R,w=new R,_=new R;function b(C){w.fromBufferAttribute(s,C),_.copy(w);let T=o[C];y.copy(T),y.sub(w.multiplyScalar(w.dot(T))).normalize(),y.lengthSq()===0&&(Math.abs(_.x)<.9?y.set(1,0,0):y.set(0,1,0),y.crossVectors(_,y).normalize()),S.crossVectors(_,T);let N=S.dot(l[C])<0?-1:1;a.setXYZW(C,y.x,y.y,y.z,N)}for(let C=0,T=n.count;C<T;++C)c[C]&&b(C);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==e.count)n=new ce(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let s=new R,r=new R,a=new R,o=new R,l=new R,c=new R,u=new R,h=new R;if(t)for(let d=0,f=t.count;d<f;d+=3){let m=t.getX(d+0),x=t.getX(d+1),p=t.getX(d+2);s.fromBufferAttribute(e,m),r.fromBufferAttribute(e,x),a.fromBufferAttribute(e,p),u.subVectors(a,r),h.subVectors(s,r),u.cross(h),o.fromBufferAttribute(n,m),l.fromBufferAttribute(n,x),c.fromBufferAttribute(n,p),o.add(u),l.add(u),c.add(u),n.setXYZ(m,o.x,o.y,o.z),n.setXYZ(x,l.x,l.y,l.z),n.setXYZ(p,c.x,c.y,c.z)}else for(let d=0,f=e.count;d<f;d+=3)s.fromBufferAttribute(e,d+0),r.fromBufferAttribute(e,d+1),a.fromBufferAttribute(e,d+2),u.subVectors(a,r),h.subVectors(s,r),u.cross(h),n.setXYZ(d+0,u.x,u.y,u.z),n.setXYZ(d+1,u.x,u.y,u.z),n.setXYZ(d+2,u.x,u.y,u.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)_i.fromBufferAttribute(t,e),_i.normalize(),t.setXYZ(e,_i.x,_i.y,_i.z)}toNonIndexed(){function t(o,l){let c=o.array,u=o.itemSize,h=o.normalized,d=new c.constructor(l.length*u),f=0,m=0;for(let x=0,p=l.length;x<p;x++){o.isInterleavedBufferAttribute?f=l[x]*o.data.stride+o.offset:f=l[x]*u;for(let g=0;g<u;g++)d[m++]=c[f++]}return new ce(d,u,h)}if(this.index===null)return Wt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new i,n=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=t(l,n);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let u=0,h=c.length;u<h;u++){let d=c[u],f=t(d,n);l.push(f)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let n=this.attributes;for(let l in n){let c=n[l];t.data.attributes[l]=c.toJSON(t.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],u=[];for(let h=0,d=c.length;h<d;h++){let f=c[h];u.push(f.toJSON(t.data))}u.length>0&&(s[l]=u,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;n!==null&&this.setIndex(n.clone());let s=t.attributes;for(let c in s){let u=s[c];this.setAttribute(c,u.clone(e))}let r=t.morphAttributes;for(let c in r){let u=[],h=r[c];for(let d=0,f=h.length;d<f;d++)u.push(h[d].clone(e));this.morphAttributes[c]=u}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,u=a.length;c<u;c++){let h=a[c];this.addGroup(h.start,h.count,h.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var ch=new R,Zm=new R,Jm=new Zt,si=class{constructor(t=new R(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,s){return this.normal.set(t,e,n),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let s=ch.subVectors(n,e).cross(Zm.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,n=!0){let s=t.delta(ch),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return n===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(s,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||Jm.getNormalMatrix(t),s=this.coplanarPoint(ch).applyMatrix4(t),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},Km=0,Bi=class extends Mi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Km++}),this.uuid=pr(),this.name="",this.type="Material",this.blending=dr,this.side=ss,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Ph,this.blendDst=Ih,this.blendEquation=Ss,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Gt(0,0,0),this.blendAlpha=0,this.depthFunc=Js,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=_f,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ao,this.stencilZFail=Ao,this.stencilZPass=Ao,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let n=t[e];if(n===void 0){Wt(`Material: parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Wt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=s(t.textures),a=s(t.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new Gt().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(n=>new si().fromJSON(n))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let n=t.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new wt().fromArray(n)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new wt().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let s=e.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=e[r].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}};var Ui=new R,hh=new R,eo=new R,no=new R,Jr=class{constructor(t=new R,e=new R(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Ui)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Ui.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Ui.copy(this.origin).addScaledVector(this.direction,e),Ui.distanceToSquared(t))}distanceSqToSegment(t,e,n,s){hh.copy(t).add(e).multiplyScalar(.5),eo.copy(e).sub(t).normalize(),no.copy(this.origin).sub(hh);let r=t.distanceTo(e)*.5,a=-this.direction.dot(eo),o=no.dot(this.direction),l=-no.dot(eo),c=no.lengthSq(),u=Math.abs(1-a*a),h,d,f,m;if(u>0)if(h=a*l-o,d=a*o-l,m=r*u,h>=0)if(d>=-m)if(d<=m){let x=1/u;h*=x,d*=x,f=h*(h+a*d+2*o)+d*(a*h+d+2*l)+c}else d=r,h=Math.max(0,-(a*d+o)),f=-h*h+d*(d+2*l)+c;else d=-r,h=Math.max(0,-(a*d+o)),f=-h*h+d*(d+2*l)+c;else d<=-m?(h=Math.max(0,-(-a*r+o)),d=h>0?-r:Math.min(Math.max(-r,-l),r),f=-h*h+d*(d+2*l)+c):d<=m?(h=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(h=Math.max(0,-(a*r+o)),d=h>0?r:Math.min(Math.max(-r,-l),r),f=-h*h+d*(d+2*l)+c);else d=a>0?-r:r,h=Math.max(0,-(a*d+o)),f=-h*h+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,h),s&&s.copy(hh).addScaledVector(eo,d),f}intersectSphere(t,e){if(t.radius<0)return null;Ui.subVectors(t.center,this.origin);let n=Ui.dot(this.direction),s=Ui.dot(Ui)-n*n,r=t.radius*t.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,s,r,a,o,l,c=1/this.direction.x,u=1/this.direction.y,h=1/this.direction.z,d=this.origin;return c>=0?(n=(t.min.x-d.x)*c,s=(t.max.x-d.x)*c):(n=(t.max.x-d.x)*c,s=(t.min.x-d.x)*c),u>=0?(r=(t.min.y-d.y)*u,a=(t.max.y-d.y)*u):(r=(t.max.y-d.y)*u,a=(t.min.y-d.y)*u),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),h>=0?(o=(t.min.z-d.z)*h,l=(t.max.z-d.z)*h):(o=(t.max.z-d.z)*h,l=(t.min.z-d.z)*h),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,e)}intersectsBox(t){return this.intersectBox(t,Ui)!==null}intersectTriangle(t,e,n,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,u=o.z,h=t.x-a.x,d=t.y-a.y,f=t.z-a.z,m=e.x-a.x,x=e.y-a.y,p=e.z-a.z,g=n.x-a.x,v=n.y-a.y,M=n.z-a.z,y=Math.abs(l),S=Math.abs(c),w=Math.abs(u),_,b,C,T,I,N,F,G,Y,K,X,j;if(y>=S&&y>=w?(C=l,N=h,Y=m,j=g,l>=0?(_=c,b=u,T=d,I=f,F=x,G=p,K=v,X=M):(_=u,b=c,T=f,I=d,F=p,G=x,K=M,X=v)):S>=w?(C=c,N=d,Y=x,j=v,c>=0?(_=u,b=l,T=f,I=h,F=p,G=m,K=M,X=g):(_=l,b=u,T=h,I=f,F=m,G=p,K=g,X=M)):(C=u,N=f,Y=p,j=M,u>=0?(_=l,b=c,T=h,I=d,F=m,G=x,K=g,X=v):(_=c,b=l,T=d,I=h,F=x,G=m,K=v,X=g)),C===0)return null;let Z=_/C,O=b/C,k=1/C,V=T-Z*N,st=I-O*N,H=F-Z*Y,rt=G-O*Y,ct=K-Z*j,xt=X-O*j,ht=ct*rt-xt*H,Nt=V*xt-st*ct,Re=H*st-rt*V;if(s){if(ht<0||Nt<0||Re<0)return null}else if((ht<0||Nt<0||Re<0)&&(ht>0||Nt>0||Re>0))return null;let zt=ht+Nt+Re;if(zt===0)return null;let pe=k*(ht*N+Nt*Y+Re*j);return(zt>0?pe<0:pe>0)?null:this.at(pe/zt,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Wn=class extends Bi{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Gt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Nn,this.combine=hl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},vd=new $t,ps=new Jr,io=new ki,yd=new R,so=new R,ro=new R,ao=new R,bd=new R,Md=new R,Sd=new R,oo=new wt,lo=new wt,co=new wt,uh=new Ie,ho=new Ie,wd=new R,uo=new R,se=class extends qe{constructor(t=new Se,e=new Wn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,n){let s=this.geometry,r=s.attributes[t],a=s.morphAttributes[t],o=s.morphTargetsRelative;n.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(a&&l){ho.setScalar(0);for(let c=0,u=a.length;c<u;c++){let h=l[c];h!==0&&(uh.fromBufferAttribute(a[c],e),o?ho.addScaledVector(uh,h):ho.addScaledVector(uh.sub(n),h))}n.add(ho)}return n}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),io.copy(n.boundingSphere),io.applyMatrix4(r),ps.copy(t.ray).recast(t.near),!(io.containsPoint(ps.origin)===!1&&(ps.intersectSphere(io,yd)===null||ps.origin.distanceToSquared(yd)>(t.far-t.near)**2))&&(vd.copy(r).invert(),ps.copy(t.ray).applyMatrix4(vd),!(n.boundingBox!==null&&ps.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,ps)))}_computeIntersections(t,e,n){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,u=r.attributes.uv1,h=r.attributes.normal,d=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let m=0,x=d.length;m<x;m++){let p=d[m],g=a[p.materialIndex],v=Math.max(p.start,f.start),M=Math.min(o.count,Math.min(p.start+p.count,f.start+f.count));for(let y=v,S=M;y<S;y+=3){let w=o.getX(y),_=o.getX(y+1),b=o.getX(y+2);s=fo(this,g,t,n,c,u,h,w,_,b),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=p.materialIndex,e.push(s))}}else{let m=Math.max(0,f.start),x=Math.min(o.count,f.start+f.count);for(let p=m,g=x;p<g;p+=3){let v=o.getX(p),M=o.getX(p+1),y=o.getX(p+2);s=fo(this,a,t,n,c,u,h,v,M,y),s&&(s.faceIndex=Math.floor(p/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let m=0,x=d.length;m<x;m++){let p=d[m],g=a[p.materialIndex],v=Math.max(p.start,f.start),M=Math.min(l.count,Math.min(p.start+p.count,f.start+f.count));for(let y=v,S=M;y<S;y+=3){let w=y,_=y+1,b=y+2;s=fo(this,g,t,n,c,u,h,w,_,b),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=p.materialIndex,e.push(s))}}else{let m=Math.max(0,f.start),x=Math.min(l.count,f.start+f.count);for(let p=m,g=x;p<g;p+=3){let v=p,M=p+1,y=p+2;s=fo(this,a,t,n,c,u,h,v,M,y),s&&(s.faceIndex=Math.floor(p/3),e.push(s))}}}};function jm(i,t,e,n,s,r,a,o){let l;if(t.side===dn?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,t.side===ss,o),l===null)return null;uo.copy(o),uo.applyMatrix4(i.matrixWorld);let c=e.ray.origin.distanceTo(uo);return c<e.near||c>e.far?null:{distance:c,point:uo.clone(),object:i}}function fo(i,t,e,n,s,r,a,o,l,c){i.getVertexAttribute("position",o,so),i.getVertexAttribute("position",l,ro),i.getVertexAttribute("position",c,ao);let u=jm(i,t,e,n,so,ro,ao,wd);if(u){let h=new R;Yr.getBarycoord(wd,so,ro,ao,h),s&&(i.getVertexAttribute("uv",o,oo),i.getVertexAttribute("uv",l,lo),i.getVertexAttribute("uv",c,co),u.uv=new wt().addScaledVector(oo,h.x).addScaledVector(lo,h.y).addScaledVector(co,h.z)),r&&(i.getVertexAttribute("uv1",o,oo),i.getVertexAttribute("uv1",l,lo),i.getVertexAttribute("uv1",c,co),u.uv1=new wt().addScaledVector(oo,h.x).addScaledVector(lo,h.y).addScaledVector(co,h.z)),a&&(i.getVertexAttribute("normal",o,bd),i.getVertexAttribute("normal",l,Md),i.getVertexAttribute("normal",c,Sd),u.normal=new R().addScaledVector(bd,h.x).addScaledVector(Md,h.y).addScaledVector(Sd,h.z),u.normal.dot(n.direction)>0&&u.normal.multiplyScalar(-1));let d={a:o,b:l,c,normal:new R,materialIndex:0};Yr.getNormal(so,ro,ao,d.normal),u.face=d,u.barycoord=h}return u}var gs=class extends an{constructor(t=null,e=1,n=1,s,r,a,o,l,c=Ne,u=Ne,h,d){super(null,a,o,l,c,u,s,r,h,d),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var xs=class extends ce{constructor(t,e,n,s=1){super(t,e,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},Hs=new $t,Ad=new $t,po=[],Td=new Si,Qm=new $t,Or=new se,kr=new ki,Xn=class extends se{constructor(t,e,n){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new xs(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<n;s++)this.setMatrixAt(s,Qm)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new Si),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Hs),Td.copy(t.boundingBox).applyMatrix4(Hs),this.boundingBox.union(Td)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new ki),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Hs),kr.copy(t.boundingSphere).applyMatrix4(Hs),this.boundingSphere.union(kr)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),this.morphTexture=t.morphTexture!==null?t.morphTexture.clone():null,this.instanceColor=t.instanceColor!==null?t.instanceColor.clone():null,this.count=t.count,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let n=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=n.length+1,a=t*r+1;for(let o=0;o<n.length;o++)n[o]=s[a+o]}raycast(t,e){let n=this.matrixWorld,s=this.count;if(Or.geometry=this.geometry,Or.material=this.material,Or.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),kr.copy(this.boundingSphere),kr.applyMatrix4(n),t.ray.intersectsSphere(kr)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Hs),Ad.multiplyMatrices(n,Hs),Or.matrixWorld=Ad,Or.raycast(t,po);for(let a=0,o=po.length;a<o;a++){let l=po[a];l.instanceId=r,l.object=this,e.push(l)}po.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new xs(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){let n=e.morphTargetInfluences,s=n.length+1;this.morphTexture===null&&(this.morphTexture=new gs(new Float32Array(s*this.count),s,this.count,ml,An));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<n.length;c++)a+=n[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*t;return r[l]=o,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},ms=new ki,t0=new wt(.5,.5),mo=new R,ts=class{constructor(t=new si,e=new si,n=new si,s=new si,r=new si,a=new si){this.planes=[t,e,n,s,r,a]}set(t,e,n,s,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=Hn,n=!1){let s=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],u=r[4],h=r[5],d=r[6],f=r[7],m=r[8],x=r[9],p=r[10],g=r[11],v=r[12],M=r[13],y=r[14],S=r[15];if(s[0].setComponents(c-a,f-u,g-m,S-v).normalize(),s[1].setComponents(c+a,f+u,g+m,S+v).normalize(),s[2].setComponents(c+o,f+h,g+x,S+M).normalize(),s[3].setComponents(c-o,f-h,g-x,S-M).normalize(),n)s[4].setComponents(l,d,p,y).normalize(),s[5].setComponents(c-l,f-d,g-p,S-y).normalize();else if(s[4].setComponents(c-l,f-d,g-p,S-y).normalize(),e===Hn)s[5].setComponents(c+l,f+d,g+p,S+y).normalize();else if(e===Ks)s[5].setComponents(l,d,p,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),ms.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),ms.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(ms)}intersectsSprite(t){ms.center.set(0,0,0);let e=t0.distanceTo(t.center);return ms.radius=.7071067811865476+e,ms.applyMatrix4(t.matrixWorld),this.intersectsSphere(ms)}intersectsSphere(t){let e=this.planes,n=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let s=e[n];if(mo.x=s.normal.x>0?t.max.x:t.min.x,mo.y=s.normal.y>0?t.max.y:t.min.y,mo.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(mo)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Ed=new $t,zo=class i{constructor(){this.coordinateSystem=Hn,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,n=this._frustums;for(let s=0;s<e.length;s++){let r=e[s];Ed.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[s]===void 0&&(n[s]=new ts),n[s].setFromProjectionMatrix(Ed,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,n=t._frustums;for(let s=0;s<t._count;s++)e[s]===void 0&&(e[s]=new ts),e[s].copy(n[s]);return this._count=t._count,this}clone(){return new i().copy(this)}};var Vo=class extends Bi{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Gt(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},Rd=new $t,yh=new Jr,go=new ki,xo=new R,nr=class extends qe{constructor(t=new Se,e=new Vo){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,s=this.matrixWorld,r=t.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),go.copy(n.boundingSphere),go.applyMatrix4(s),go.radius+=r,t.ray.intersectsSphere(go)===!1)return;Rd.copy(s).invert(),yh.copy(t.ray).applyMatrix4(Rd);let o=r/s.getMaxScaleOnAxis(),l=o*o,c=n.index,h=n.attributes.position;if(c!==null){let d=Math.max(0,a.start),f=Math.min(c.count,a.start+a.count);for(let m=d,x=f;m<x;m++){let p=c.getX(m);xo.fromBufferAttribute(h,p),Cd(xo,p,l,s,t,e,this)}}else{let d=Math.max(0,a.start),f=Math.min(h.count,a.start+a.count);for(let m=d,x=f;m<x;m++)xo.fromBufferAttribute(h,m),Cd(xo,m,l,s,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Cd(i,t,e,n,s,r,a){let o=yh.distanceSqToPoint(i);if(o<e){let l=new R;yh.closestPointToPoint(i,l),l.applyMatrix4(n);let c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:a})}}var Kr=class extends an{constructor(t=[],e=Gi,n,s,r,a,o,l,c,u){super(t,e,n,s,r,a,o,l,c,u),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},jr=class extends an{constructor(t,e,n,s,r,a,o,l,c){super(t,e,n,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var zi=class extends an{constructor(t,e,n=oi,s,r,a,o=Ne,l=Ne,c,u=bi,h=1){if(u!==bi&&u!==Ai)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:t,height:e,depth:h};super(d,s,r,a,o,l,u,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new tr(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},Qr=class extends zi{constructor(t,e=oi,n=Gi,s,r,a=Ne,o=Ne,l,c=bi){let u={width:t,height:t,depth:1},h=[u,u,u,u,u,u];super(t,t,e,n,s,r,a,o,l,c),this.image=h,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},ta=class extends an{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},un=class i extends Se{constructor(t=1,e=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],u=[],h=[],d=0,f=0;m("z","y","x",-1,-1,n,e,t,a,r,0),m("z","y","x",1,-1,n,e,-t,a,r,1),m("x","z","y",1,1,t,n,e,s,a,2),m("x","z","y",1,-1,t,n,-e,s,a,3),m("x","y","z",1,-1,t,e,n,s,r,4),m("x","y","z",-1,-1,t,e,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new Me(c,3)),this.setAttribute("normal",new Me(u,3)),this.setAttribute("uv",new Me(h,2));function m(x,p,g,v,M,y,S,w,_,b,C){let T=y/_,I=S/b,N=y/2,F=S/2,G=w/2,Y=_+1,K=b+1,X=0,j=0,Z=new R;for(let O=0;O<K;O++){let k=O*I-F;for(let V=0;V<Y;V++){let st=V*T-N;Z[x]=st*v,Z[p]=k*M,Z[g]=G,c.push(Z.x,Z.y,Z.z),Z[x]=0,Z[p]=0,Z[g]=w>0?1:-1,u.push(Z.x,Z.y,Z.z),h.push(V/_),h.push(1-O/b),X+=1}}for(let O=0;O<b;O++)for(let k=0;k<_;k++){let V=d+k+Y*O,st=d+k+Y*(O+1),H=d+(k+1)+Y*(O+1),rt=d+(k+1)+Y*O;l.push(V,st,rt),l.push(st,H,rt),j+=6}o.addGroup(f,j,C),f+=j,d+=X}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}};var Ye=class i extends Se{constructor(t=1,e=1,n=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:n,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let u=[],h=[],d=[],f=[],m=0,x=[],p=n/2,g=0;v(),a===!1&&(t>0&&M(!0),e>0&&M(!1)),this.setIndex(u),this.setAttribute("position",new Me(h,3)),this.setAttribute("normal",new Me(d,3)),this.setAttribute("uv",new Me(f,2));function v(){let y=new R,S=new R,w=0,_=(e-t)/n;for(let b=0;b<=r;b++){let C=[],T=b/r,I=T*(e-t)+t;for(let N=0;N<=s;N++){let F=N/s,G=F*l+o,Y=Math.sin(G),K=Math.cos(G);S.x=I*Y,S.y=-T*n+p,S.z=I*K,h.push(S.x,S.y,S.z),y.set(Y,_,K).normalize(),d.push(y.x,y.y,y.z),f.push(F,1-T),C.push(m++)}x.push(C)}for(let b=0;b<s;b++)for(let C=0;C<r;C++){let T=x[C][b],I=x[C+1][b],N=x[C+1][b+1],F=x[C][b+1];(t>0||C!==0)&&(u.push(T,I,F),w+=3),(e>0||C!==r-1)&&(u.push(I,N,F),w+=3)}c.addGroup(g,w,0),g+=w}function M(y){let S=m,w=new wt,_=new R,b=0,C=y===!0?t:e,T=y===!0?1:-1;for(let N=1;N<=s;N++)h.push(0,p*T,0),d.push(0,T,0),f.push(.5,.5),m++;let I=m;for(let N=0;N<=s;N++){let G=N/s*l+o,Y=Math.cos(G),K=Math.sin(G);_.x=C*K,_.y=p*T,_.z=C*Y,h.push(_.x,_.y,_.z),d.push(0,T,0),w.x=Y*.5+.5,w.y=K*.5*T+.5,f.push(w.x,w.y),m++}for(let N=0;N<s;N++){let F=S+N,G=I+N;y===!0?u.push(G,G+1,F):u.push(G+1,G,F),b+=3}c.addGroup(g,b,y===!0?1:2),g+=b}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},ir=class i extends Ye{constructor(t=1,e=1,n=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,t,e,n,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:n,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(t){return new i(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},Go=class i extends Se{constructor(t=[],e=[],n=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:n,detail:s};let r=[],a=[];o(s),c(n),u(),this.setAttribute("position",new Me(r,3)),this.setAttribute("normal",new Me(r.slice(),3)),this.setAttribute("uv",new Me(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(v){let M=new R,y=new R,S=new R;for(let w=0;w<e.length;w+=3)f(e[w+0],M),f(e[w+1],y),f(e[w+2],S),l(M,y,S,v)}function l(v,M,y,S){let w=S+1,_=[];for(let b=0;b<=w;b++){_[b]=[];let C=v.clone().lerp(y,b/w),T=M.clone().lerp(y,b/w),I=w-b;for(let N=0;N<=I;N++)N===0&&b===w?_[b][N]=C:_[b][N]=C.clone().lerp(T,N/I)}for(let b=0;b<w;b++)for(let C=0;C<2*(w-b)-1;C++){let T=Math.floor(C/2);C%2===0?(d(_[b][T+1]),d(_[b+1][T]),d(_[b][T])):(d(_[b][T+1]),d(_[b+1][T+1]),d(_[b+1][T]))}}function c(v){let M=new R;for(let y=0;y<r.length;y+=3)M.x=r[y+0],M.y=r[y+1],M.z=r[y+2],M.normalize().multiplyScalar(v),r[y+0]=M.x,r[y+1]=M.y,r[y+2]=M.z}function u(){let v=new R;for(let M=0;M<r.length;M+=3){v.x=r[M+0],v.y=r[M+1],v.z=r[M+2];let y=p(v)/2/Math.PI+.5,S=g(v)/Math.PI+.5;a.push(y,1-S)}m(),h()}function h(){for(let v=0;v<a.length;v+=6){let M=a[v+0],y=a[v+2],S=a[v+4],w=Math.max(M,y,S),_=Math.min(M,y,S);w>.9&&_<.1&&(M<.2&&(a[v+0]+=1),y<.2&&(a[v+2]+=1),S<.2&&(a[v+4]+=1))}}function d(v){r.push(v.x,v.y,v.z)}function f(v,M){let y=v*3;M.x=t[y+0],M.y=t[y+1],M.z=t[y+2]}function m(){let v=new R,M=new R,y=new R,S=new R,w=new wt,_=new wt,b=new wt;for(let C=0,T=0;C<r.length;C+=9,T+=6){v.set(r[C+0],r[C+1],r[C+2]),M.set(r[C+3],r[C+4],r[C+5]),y.set(r[C+6],r[C+7],r[C+8]),w.set(a[T+0],a[T+1]),_.set(a[T+2],a[T+3]),b.set(a[T+4],a[T+5]),S.copy(v).add(M).add(y).divideScalar(3);let I=p(S);x(w,T+0,v,I),x(_,T+2,M,I),x(b,T+4,y,I)}}function x(v,M,y,S){S<0&&v.x===1&&(a[M]=v.x-1),y.x===0&&y.z===0&&(a[M]=S/2/Math.PI+.5)}function p(v){return Math.atan2(v.z,-v.x)}function g(v){return Math.atan2(-v.y,Math.sqrt(v.x*v.x+v.z*v.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.vertices,t.indices,t.radius,t.detail)}};var Fn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Wt("Curve: .getPoint() not implemented.")}getPointAt(t,e){let n=this.getUtoTmapping(t);return this.getPoint(n,e)}getPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return e}getSpacedPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPointAt(n/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],n,s=this.getPoint(0),r=0;e.push(0);for(let a=1;a<=t;a++)n=this.getPoint(a/t),r+=n.distanceTo(s),e.push(r),s=n;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let n=this.getLengths(),s=0,r=n.length,a;e?a=e:a=t*n[r-1];let o=0,l=r-1,c;for(;o<=l;)if(s=Math.floor(o+(l-o)/2),c=n[s]-a,c<0)o=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,n[s]===a)return s/(r-1);let u=n[s],d=n[s+1]-u,f=(a-u)/d;return(s+f)/(r-1)}getTangent(t,e){let s=t-1e-4,r=t+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),l=e||(a.isVector2?new wt:new R);return l.copy(o).sub(a).normalize(),l}getTangentAt(t,e){let n=this.getUtoTmapping(t);return this.getTangent(n,e)}computeFrenetFrames(t,e=!1){let n=new R,s=[],r=[],a=[],o=new R,l=new $t;for(let f=0;f<=t;f++){let m=f/t;s[f]=this.getTangentAt(m,new R)}r[0]=new R,a[0]=new R;let c=Number.MAX_VALUE,u=Math.abs(s[0].x),h=Math.abs(s[0].y),d=Math.abs(s[0].z);u<=c&&(c=u,n.set(1,0,0)),h<=c&&(c=h,n.set(0,1,0)),d<=c&&n.set(0,0,1),o.crossVectors(s[0],n).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let f=1;f<=t;f++){if(r[f]=r[f-1].clone(),a[f]=a[f-1].clone(),o.crossVectors(s[f-1],s[f]),o.length()>Number.EPSILON){o.normalize();let m=Math.acos(oe(s[f-1].dot(s[f]),-1,1));r[f].applyMatrix4(l.makeRotationAxis(o,m))}a[f].crossVectors(s[f],r[f])}if(e===!0){let f=Math.acos(oe(r[0].dot(r[t]),-1,1));f/=t,s[0].dot(o.crossVectors(r[0],r[t]))>0&&(f=-f);for(let m=1;m<=t;m++)r[m].applyMatrix4(l.makeRotationAxis(s[m],f*m)),a[m].crossVectors(s[m],r[m])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}},sr=class extends Fn{constructor(t=0,e=0,n=1,s=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=t,this.aY=e,this.xRadius=n,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(t,e=new wt){let n=e,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(a?r=0:r=s),this.aClockwise===!0&&!a&&(r===s?r=-s:r=r-s);let o=this.aStartAngle+t*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let u=Math.cos(this.aRotation),h=Math.sin(this.aRotation),d=l-this.aX,f=c-this.aY;l=d*u-f*h+this.aX,c=d*h+f*u+this.aY}return n.set(l,c)}copy(t){return super.copy(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}toJSON(){let t=super.toJSON();return t.aX=this.aX,t.aY=this.aY,t.xRadius=this.xRadius,t.yRadius=this.yRadius,t.aStartAngle=this.aStartAngle,t.aEndAngle=this.aEndAngle,t.aClockwise=this.aClockwise,t.aRotation=this.aRotation,t}fromJSON(t){return super.fromJSON(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}},Ho=class extends sr{constructor(t,e,n,s,r,a){super(t,e,n,n,s,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function eu(){let i=0,t=0,e=0,n=0;function s(r,a,o,l){i=r,t=o,e=-3*r+3*a-2*o-l,n=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){s(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,u,h){let d=(a-r)/c-(o-r)/(c+u)+(o-a)/u,f=(o-a)/u-(l-a)/(u+h)+(l-o)/h;d*=u,f*=u,s(a,o,d,f)},calc:function(r){let a=r*r,o=a*r;return i+t*r+e*a+n*o}}}var Pd=new R,Id=new R,dh=new eu,fh=new eu,ph=new eu,Wo=class extends Fn{constructor(t=[],e=!1,n="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=n,this.tension=s}getPoint(t,e=new R){let n=e,s=this.points,r=s.length,a=(r-(this.closed?0:1))*t,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,u;this.closed||o>0?c=s[(o-1)%r]:(Id.subVectors(s[0],s[1]).add(s[0]),c=Id);let h=s[o%r],d=s[(o+1)%r];if(this.closed||o+2<r?u=s[(o+2)%r]:(Pd.subVectors(s[r-1],s[r-2]).add(s[r-1]),u=Pd),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,m=Math.pow(c.distanceToSquared(h),f),x=Math.pow(h.distanceToSquared(d),f),p=Math.pow(d.distanceToSquared(u),f);x<1e-4&&(x=1),m<1e-4&&(m=x),p<1e-4&&(p=x),dh.initNonuniformCatmullRom(c.x,h.x,d.x,u.x,m,x,p),fh.initNonuniformCatmullRom(c.y,h.y,d.y,u.y,m,x,p),ph.initNonuniformCatmullRom(c.z,h.z,d.z,u.z,m,x,p)}else this.curveType==="catmullrom"&&(dh.initCatmullRom(c.x,h.x,d.x,u.x,this.tension),fh.initCatmullRom(c.y,h.y,d.y,u.y,this.tension),ph.initCatmullRom(c.z,h.z,d.z,u.z,this.tension));return n.set(dh.calc(l),fh.calc(l),ph.calc(l)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(s.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let s=this.points[e];t.points.push(s.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(new R().fromArray(s))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};function Ld(i,t,e,n,s){let r=(n-t)*.5,a=(s-e)*.5,o=i*i,l=i*o;return(2*e-2*n+r+a)*l+(-3*e+3*n-2*r-a)*o+r*i+e}function e0(i,t){let e=1-i;return e*e*t}function n0(i,t){return 2*(1-i)*i*t}function i0(i,t){return i*i*t}function zr(i,t,e,n){return e0(i,t)+n0(i,e)+i0(i,n)}function s0(i,t){let e=1-i;return e*e*e*t}function r0(i,t){let e=1-i;return 3*e*e*i*t}function a0(i,t){return 3*(1-i)*i*i*t}function o0(i,t){return i*i*i*t}function Vr(i,t,e,n,s){return s0(i,t)+r0(i,e)+a0(i,n)+o0(i,s)}var ea=class extends Fn{constructor(t=new wt,e=new wt,n=new wt,s=new wt){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=t,this.v1=e,this.v2=n,this.v3=s}getPoint(t,e=new wt){let n=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(Vr(t,s.x,r.x,a.x,o.x),Vr(t,s.y,r.y,a.y,o.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Xo=class extends Fn{constructor(t=new R,e=new R,n=new R,s=new R){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=t,this.v1=e,this.v2=n,this.v3=s}getPoint(t,e=new R){let n=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(Vr(t,s.x,r.x,a.x,o.x),Vr(t,s.y,r.y,a.y,o.y),Vr(t,s.z,r.z,a.z,o.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},na=class extends Fn{constructor(t=new wt,e=new wt){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=t,this.v2=e}getPoint(t,e=new wt){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new wt){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},qo=class extends Fn{constructor(t=new R,e=new R){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=t,this.v2=e}getPoint(t,e=new R){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new R){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},ia=class extends Fn{constructor(t=new wt,e=new wt,n=new wt){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new wt){let n=e,s=this.v0,r=this.v1,a=this.v2;return n.set(zr(t,s.x,r.x,a.x),zr(t,s.y,r.y,a.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Yo=class extends Fn{constructor(t=new R,e=new R,n=new R){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new R){let n=e,s=this.v0,r=this.v1,a=this.v2;return n.set(zr(t,s.x,r.x,a.x),zr(t,s.y,r.y,a.y),zr(t,s.z,r.z,a.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},sa=class extends Fn{constructor(t=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=t}getPoint(t,e=new wt){let n=e,s=this.points,r=(s.length-1)*t,a=Math.floor(r),o=r-a,l=s[a===0?a:a-1],c=s[a],u=s[a>s.length-2?s.length-1:a+1],h=s[a>s.length-3?s.length-1:a+2];return n.set(Ld(o,l.x,c.x,u.x,h.x),Ld(o,l.y,c.y,u.y,h.y)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let s=this.points[e];t.points.push(s.toArray())}return t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(new wt().fromArray(s))}return this}},Dd=Object.freeze({__proto__:null,ArcCurve:Ho,CatmullRomCurve3:Wo,CubicBezierCurve:ea,CubicBezierCurve3:Xo,EllipseCurve:sr,LineCurve:na,LineCurve3:qo,QuadraticBezierCurve:ia,QuadraticBezierCurve3:Yo,SplineCurve:sa}),$o=class extends Fn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(t){this.curves.push(t)}closePath(){let t=this.curves[0].getPoint(0),e=this.curves[this.curves.length-1].getPoint(1);if(!t.equals(e)){let n=t.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new Dd[n](e,t))}return this}getPoint(t,e){let n=t*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=n){let a=s[r]-n,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,e)}r++}return null}getLength(){let t=this.getCurveLengths();return t[t.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let t=[],e=0;for(let n=0,s=this.curves.length;n<s;n++)e+=this.curves[n].getLength(),t.push(e);return this.cacheLengths=t,t}getSpacedPoints(t=40){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return this.autoClose&&e.push(e[0]),e}getPoints(t=12){let e=[],n;for(let s=0,r=this.curves;s<r.length;s++){let a=r[s],o=a.isEllipseCurve?t*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?t*a.points.length:t,l=a.getPoints(o);for(let c=0;c<l.length;c++){let u=l[c];n&&n.equals(u)||(e.push(u),n=u)}}return this.autoClose&&e.length>1&&!e[e.length-1].equals(e[0])&&e.push(e[0]),e}copy(t){super.copy(t),this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let s=t.curves[e];this.curves.push(s.clone())}return this.autoClose=t.autoClose,this.cacheLengths=null,this}toJSON(){let t=super.toJSON();t.autoClose=this.autoClose,t.curves=[];for(let e=0,n=this.curves.length;e<n;e++){let s=this.curves[e];t.curves.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.autoClose=t.autoClose,this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let s=t.curves[e];this.curves.push(new Dd[s.type]().fromJSON(s))}return this.cacheLengths=null,this}},ra=class extends $o{constructor(t){super(),this.type="Path",this.currentPoint=new wt,t&&this.setFromPoints(t)}setFromPoints(t){this.moveTo(t[0].x,t[0].y);for(let e=1,n=t.length;e<n;e++)this.lineTo(t[e].x,t[e].y);return this}moveTo(t,e){return this.currentPoint.set(t,e),this}lineTo(t,e){let n=new na(this.currentPoint.clone(),new wt(t,e));return this.curves.push(n),this.currentPoint.set(t,e),this}quadraticCurveTo(t,e,n,s){let r=new ia(this.currentPoint.clone(),new wt(t,e),new wt(n,s));return this.curves.push(r),this.currentPoint.set(n,s),this}bezierCurveTo(t,e,n,s,r,a){let o=new ea(this.currentPoint.clone(),new wt(t,e),new wt(n,s),new wt(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(t){let e=[this.currentPoint.clone()].concat(t),n=new sa(e);return this.curves.push(n),this.currentPoint.copy(t[t.length-1]),this}arc(t,e,n,s,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(t+o,e+l,n,s,r,a),this}absarc(t,e,n,s,r,a){return this.absellipse(t,e,n,n,s,r,a),this}ellipse(t,e,n,s,r,a,o,l){let c=this.currentPoint.x,u=this.currentPoint.y;return this.absellipse(t+c,e+u,n,s,r,a,o,l),this}absellipse(t,e,n,s,r,a,o,l){let c=new sr(t,e,n,s,r,a,o,l);if(this.curves.length>0){let h=c.getPoint(0);h.equals(this.currentPoint)||this.lineTo(h.x,h.y)}this.curves.push(c);let u=c.getPoint(1);return this.currentPoint.copy(u),this}copy(t){return super.copy(t),this.currentPoint.copy(t.currentPoint),this}toJSON(){let t=super.toJSON();return t.currentPoint=this.currentPoint.toArray(),t}fromJSON(t){return super.fromJSON(t),this.currentPoint.fromArray(t.currentPoint),this}},rr=class extends ra{constructor(t){super(t),this.uuid=pr(),this.type="Shape",this.holes=[]}getPointsHoles(t){let e=[];for(let n=0,s=this.holes.length;n<s;n++)e[n]=this.holes[n].getPoints(t);return e}extractPoints(t){return{shape:this.getPoints(t),holes:this.getPointsHoles(t)}}copy(t){super.copy(t),this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let s=t.holes[e];this.holes.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.uuid=this.uuid,t.holes=[];for(let e=0,n=this.holes.length;e<n;e++){let s=this.holes[e];t.holes.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.uuid=t.uuid,this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let s=t.holes[e];this.holes.push(new ra().fromJSON(s))}return this}};function l0(i,t,e=2){let n=t&&t.length,s=n?t[0]*e:i.length,r=Pf(i,0,s,e,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(n&&(r=f0(i,t,r,e)),i.length>80*e){o=i[0],l=i[1];let u=o,h=l;for(let d=e;d<s;d+=e){let f=i[d],m=i[d+1];f<o&&(o=f),m<l&&(l=m),f>u&&(u=f),m>h&&(h=m)}c=Math.max(u-o,h-l),c=c!==0?32767/c:0}return aa(r,a,e,o,l,c,0),a}function Pf(i,t,e,n,s){let r;if(s===w0(i,t,e,n)>0)for(let a=t;a<e;a+=n)r=Nd(a/n|0,i[a],i[a+1],r);else for(let a=e-n;a>=t;a-=n)r=Nd(a/n|0,i[a],i[a+1],r);return r&&ar(r,r.next)&&(la(r),r=r.next),r}function _s(i,t){if(!i)return i;t||(t=i);let e=i,n;do if(n=!1,!e.steiner&&(ar(e,e.next)||Oe(e.prev,e,e.next)===0)){if(la(e),e=t=e.prev,e===e.next)break;n=!0}else e=e.next;while(n||e!==t);return t}function aa(i,t,e,n,s,r,a){if(!i)return;!a&&r&&_0(i,n,s,r);let o=i;for(;i.prev!==i.next;){let l=i.prev,c=i.next;if(r?h0(i,n,s,r):c0(i)){t.push(l.i,i.i,c.i),la(i),i=c.next,o=c.next;continue}if(i=c,i===o){a?a===1?(i=u0(_s(i),t),aa(i,t,e,n,s,r,2)):a===2&&d0(i,t,e,n,s,r):aa(_s(i),t,e,n,s,r,1);break}}}function c0(i){let t=i.prev,e=i,n=i.next;if(Oe(t,e,n)>=0)return!1;let s=t.x,r=e.x,a=n.x,o=t.y,l=e.y,c=n.y,u=Math.min(s,r,a),h=Math.min(o,l,c),d=Math.max(s,r,a),f=Math.max(o,l,c),m=n.next;for(;m!==t;){if(m.x>=u&&m.x<=d&&m.y>=h&&m.y<=f&&Br(s,o,r,l,a,c,m.x,m.y)&&Oe(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function h0(i,t,e,n){let s=i.prev,r=i,a=i.next;if(Oe(s,r,a)>=0)return!1;let o=s.x,l=r.x,c=a.x,u=s.y,h=r.y,d=a.y,f=Math.min(o,l,c),m=Math.min(u,h,d),x=Math.max(o,l,c),p=Math.max(u,h,d),g=bh(f,m,t,e,n),v=bh(x,p,t,e,n),M=i.prevZ,y=i.nextZ;for(;M&&M.z>=g&&y&&y.z<=v;){if(M.x>=f&&M.x<=x&&M.y>=m&&M.y<=p&&M!==s&&M!==a&&Br(o,u,l,h,c,d,M.x,M.y)&&Oe(M.prev,M,M.next)>=0||(M=M.prevZ,y.x>=f&&y.x<=x&&y.y>=m&&y.y<=p&&y!==s&&y!==a&&Br(o,u,l,h,c,d,y.x,y.y)&&Oe(y.prev,y,y.next)>=0))return!1;y=y.nextZ}for(;M&&M.z>=g;){if(M.x>=f&&M.x<=x&&M.y>=m&&M.y<=p&&M!==s&&M!==a&&Br(o,u,l,h,c,d,M.x,M.y)&&Oe(M.prev,M,M.next)>=0)return!1;M=M.prevZ}for(;y&&y.z<=v;){if(y.x>=f&&y.x<=x&&y.y>=m&&y.y<=p&&y!==s&&y!==a&&Br(o,u,l,h,c,d,y.x,y.y)&&Oe(y.prev,y,y.next)>=0)return!1;y=y.nextZ}return!0}function u0(i,t){let e=i;do{let n=e.prev,s=e.next.next;!ar(n,s)&&Lf(n,e,e.next,s)&&oa(n,s)&&oa(s,n)&&(t.push(n.i,e.i,s.i),la(e),la(e.next),e=i=s),e=e.next}while(e!==i);return _s(e)}function d0(i,t,e,n,s,r){let a=i;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&b0(a,o)){let l=Df(a,o);a=_s(a,a.next),l=_s(l,l.next),aa(a,t,e,n,s,r,0),aa(l,t,e,n,s,r,0);return}o=o.next}a=a.next}while(a!==i)}function f0(i,t,e,n){let s=[];for(let r=0,a=t.length;r<a;r++){let o=t[r]*n,l=r<a-1?t[r+1]*n:i.length,c=Pf(i,o,l,n,!1);c===c.next&&(c.steiner=!0),s.push(y0(c))}s.sort(p0);for(let r=0;r<s.length;r++)e=m0(s[r],e);return e}function p0(i,t){let e=i.x-t.x;if(e===0&&(e=i.y-t.y,e===0)){let n=(i.next.y-i.y)/(i.next.x-i.x),s=(t.next.y-t.y)/(t.next.x-t.x);e=n-s}return e}function m0(i,t){let e=g0(i,t);if(!e)return t;let n=Df(e,i);return _s(n,n.next),_s(e,e.next)}function g0(i,t){let e=t,n=i.x,s=i.y,r=-1/0,a;if(ar(i,e))return e;do{if(ar(i,e.next))return e.next;if(s<=e.y&&s>=e.next.y&&e.next.y!==e.y){let h=e.x+(s-e.y)*(e.next.x-e.x)/(e.next.y-e.y);if(h<=n&&h>r&&(r=h,a=e.x<e.next.x?e:e.next,h===n))return a}e=e.next}while(e!==t);if(!a)return null;let o=a,l=a.x,c=a.y,u=1/0;e=a;do{if(n>=e.x&&e.x>=l&&n!==e.x&&If(s<c?n:r,s,l,c,s<c?r:n,s,e.x,e.y)){let h=Math.abs(s-e.y)/(n-e.x);oa(e,i)&&(h<u||h===u&&(e.x>a.x||e.x===a.x&&x0(a,e)))&&(a=e,u=h)}e=e.next}while(e!==o);return a}function x0(i,t){return Oe(i.prev,i,t.prev)<0&&Oe(t.next,i,i.next)<0}function _0(i,t,e,n){let s=i;do s.z===0&&(s.z=bh(s.x,s.y,t,e,n)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==i);s.prevZ.nextZ=null,s.prevZ=null,v0(s)}function v0(i){let t,e=1;do{let n=i,s;i=null;let r=null;for(t=0;n;){t++;let a=n,o=0;for(let c=0;c<e&&(o++,a=a.nextZ,!!a);c++);let l=e;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||n.z<=a.z)?(s=n,n=n.nextZ,o--):(s=a,a=a.nextZ,l--),r?r.nextZ=s:i=s,s.prevZ=r,r=s;n=a}r.nextZ=null,e*=2}while(t>1);return i}function bh(i,t,e,n,s){return i=(i-e)*s|0,t=(t-n)*s|0,i=(i|i<<8)&16711935,i=(i|i<<4)&252645135,i=(i|i<<2)&858993459,i=(i|i<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,i|t<<1}function y0(i){let t=i,e=i;do(t.x<e.x||t.x===e.x&&t.y<e.y)&&(e=t),t=t.next;while(t!==i);return e}function If(i,t,e,n,s,r,a,o){return(s-a)*(t-o)>=(i-a)*(r-o)&&(i-a)*(n-o)>=(e-a)*(t-o)&&(e-a)*(r-o)>=(s-a)*(n-o)}function Br(i,t,e,n,s,r,a,o){return!(i===a&&t===o)&&If(i,t,e,n,s,r,a,o)}function b0(i,t){return i.next.i!==t.i&&i.prev.i!==t.i&&!M0(i,t)&&(oa(i,t)&&oa(t,i)&&S0(i,t)&&(Oe(i.prev,i,t.prev)||Oe(i,t.prev,t))||ar(i,t)&&Oe(i.prev,i,i.next)>0&&Oe(t.prev,t,t.next)>0)}function Oe(i,t,e){return(t.y-i.y)*(e.x-t.x)-(t.x-i.x)*(e.y-t.y)}function ar(i,t){return i.x===t.x&&i.y===t.y}function Lf(i,t,e,n){let s=vo(Oe(i,t,e)),r=vo(Oe(i,t,n)),a=vo(Oe(e,n,i)),o=vo(Oe(e,n,t));return!!(s!==r&&a!==o||s===0&&_o(i,e,t)||r===0&&_o(i,n,t)||a===0&&_o(e,i,n)||o===0&&_o(e,t,n))}function _o(i,t,e){return t.x<=Math.max(i.x,e.x)&&t.x>=Math.min(i.x,e.x)&&t.y<=Math.max(i.y,e.y)&&t.y>=Math.min(i.y,e.y)}function vo(i){return i>0?1:i<0?-1:0}function M0(i,t){let e=i;do{if(e.i!==i.i&&e.next.i!==i.i&&e.i!==t.i&&e.next.i!==t.i&&Lf(e,e.next,i,t))return!0;e=e.next}while(e!==i);return!1}function oa(i,t){return Oe(i.prev,i,i.next)<0?Oe(i,t,i.next)>=0&&Oe(i,i.prev,t)>=0:Oe(i,t,i.prev)<0||Oe(i,i.next,t)<0}function S0(i,t){let e=i,n=!1,s=(i.x+t.x)/2,r=(i.y+t.y)/2;do e.y>r!=e.next.y>r&&e.next.y!==e.y&&s<(e.next.x-e.x)*(r-e.y)/(e.next.y-e.y)+e.x&&(n=!n),e=e.next;while(e!==i);return n}function Df(i,t){let e=Mh(i.i,i.x,i.y),n=Mh(t.i,t.x,t.y),s=i.next,r=t.prev;return i.next=t,t.prev=i,e.next=s,s.prev=e,n.next=e,e.prev=n,r.next=n,n.prev=r,n}function Nd(i,t,e,n){let s=Mh(i,t,e);return n?(s.next=n.next,s.prev=n,n.next.prev=s,n.next=s):(s.prev=s,s.next=s),s}function la(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function Mh(i,t,e){return{i,x:t,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function w0(i,t,e,n){let s=0;for(let r=t,a=e-n;r<e;r+=n)s+=(i[a]-i[r])*(i[r+1]+i[a+1]),a=r;return s}var Sh=class{static triangulate(t,e,n=2){return l0(t,e,n)}},Zs=class i{static area(t){let e=t.length,n=0;for(let s=e-1,r=0;r<e;s=r++)n+=t[s].x*t[r].y-t[r].x*t[s].y;return n*.5}static isClockWise(t){return i.area(t)<0}static triangulateShape(t,e){let n=[],s=[],r=[];Fd(t),Ud(n,t);let a=t.length;e.forEach(Fd);for(let l=0;l<e.length;l++)s.push(a),a+=e[l].length,Ud(n,e[l]);let o=Sh.triangulate(n,s);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function Fd(i){let t=i.length;t>2&&i[t-1].equals(i[0])&&i.pop()}function Ud(i,t){for(let e=0;e<t.length;e++)i.push(t[e].x),i.push(t[e].y)}var vs=class i extends Go{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,s=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}},ca=class i extends Se{constructor(t=[new wt(0,-.5),new wt(.5,0),new wt(0,.5)],e=12,n=0,s=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:t,segments:e,phiStart:n,phiLength:s},e=Math.floor(e),s=oe(s,0,Math.PI*2);let r=[],a=[],o=[],l=[],c=[],u=1/e,h=new R,d=new wt,f=new R,m=new R,x=new R,p=0,g=0;for(let v=0;v<=t.length-1;v++)switch(v){case 0:p=t[v+1].x-t[v].x,g=t[v+1].y-t[v].y,f.x=g*1,f.y=-p,f.z=g*0,x.copy(f),f.normalize(),l.push(f.x,f.y,f.z);break;case t.length-1:x.normalize(),l.push(x.x,x.y,x.z);break;default:p=t[v+1].x-t[v].x,g=t[v+1].y-t[v].y,f.x=g*1,f.y=-p,f.z=g*0,m.copy(f),f.x+=x.x,f.y+=x.y,f.z+=x.z,f.normalize(),l.push(f.x,f.y,f.z),x.copy(m)}for(let v=0;v<=e;v++){let M=n+v*u*s,y=Math.sin(M),S=Math.cos(M);for(let w=0;w<=t.length-1;w++){h.x=t[w].x*y,h.y=t[w].y,h.z=t[w].x*S,a.push(h.x,h.y,h.z),d.x=v/e,d.y=w/(t.length-1),o.push(d.x,d.y);let _=l[3*w+0]*y,b=l[3*w+1],C=l[3*w+0]*S;c.push(_,b,C)}}for(let v=0;v<e;v++)for(let M=0;M<t.length-1;M++){let y=M+v*t.length,S=y,w=y+t.length,_=y+t.length+1,b=y+1;r.push(S,w,b),r.push(_,b,w)}this.setIndex(r),this.setAttribute("position",new Me(a,3)),this.setAttribute("uv",new Me(o,2)),this.setAttribute("normal",new Me(c,3))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.points,t.segments,t.phiStart,t.phiLength)}};var Je=class i extends Se{constructor(t=1,e=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:s};let r=t/2,a=e/2,o=Math.floor(n),l=Math.floor(s),c=o+1,u=l+1,h=t/o,d=e/l,f=[],m=[],x=[],p=[];for(let g=0;g<u;g++){let v=g*d-a;for(let M=0;M<c;M++){let y=M*h-r;m.push(y,-v,0),x.push(0,0,1),p.push(M/o),p.push(1-g/l)}}for(let g=0;g<l;g++)for(let v=0;v<o;v++){let M=v+c*g,y=v+c*(g+1),S=v+1+c*(g+1),w=v+1+c*g;f.push(M,y,w),f.push(y,S,w)}this.setIndex(f),this.setAttribute("position",new Me(m,3)),this.setAttribute("normal",new Me(x,3)),this.setAttribute("uv",new Me(p,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.widthSegments,t.heightSegments)}};var ha=class i extends Se{constructor(t=new rr([new wt(0,.5),new wt(-.5,-.5),new wt(.5,-.5)]),e=12){super(),this.type="ShapeGeometry",this.parameters={shapes:t,curveSegments:e};let n=[],s=[],r=[],a=[],o=0,l=0;if(Array.isArray(t)===!1)c(t);else for(let u=0;u<t.length;u++)c(t[u]),this.addGroup(o,l,u),o+=l,l=0;this.setIndex(n),this.setAttribute("position",new Me(s,3)),this.setAttribute("normal",new Me(r,3)),this.setAttribute("uv",new Me(a,2));function c(u){let h=s.length/3,d=u.extractPoints(e),f=d.shape,m=d.holes;Zs.isClockWise(f)===!1&&(f=f.reverse());for(let p=0,g=m.length;p<g;p++){let v=m[p];Zs.isClockWise(v)===!0&&(m[p]=v.reverse())}let x=Zs.triangulateShape(f,m);for(let p=0,g=m.length;p<g;p++){let v=m[p];f=f.concat(v)}for(let p=0,g=f.length;p<g;p++){let v=f[p];s.push(v.x,v.y,0),r.push(0,0,1),a.push(v.x,v.y)}for(let p=0,g=x.length;p<g;p++){let v=x[p],M=v[0]+h,y=v[1]+h,S=v[2]+h;n.push(M,y,S),l+=3}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes;return A0(e,t)}static fromJSON(t,e){let n=[];for(let s=0,r=t.shapes.length;s<r;s++){let a=e[t.shapes[s]];n.push(a)}return new i(n,t.curveSegments)}};function A0(i,t){if(t.shapes=[],Array.isArray(i))for(let e=0,n=i.length;e<n;e++){let s=i[e];t.shapes.push(s.uuid)}else t.shapes.push(i.uuid);return t}var qn=class i extends Se{constructor(t=1,e=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,u=[],h=new R,d=new R,f=[],m=[],x=[],p=[];for(let g=0;g<=n;g++){let v=[],M=g/n,y=a+M*o,S=t*Math.cos(y),w=Math.sqrt(t*t-S*S),_=0;g===0&&a===0?_=.5/e:g===n&&l===Math.PI&&(_=-.5/e);for(let b=0;b<=e;b++){let C=b/e,T=s+C*r;h.x=-w*Math.cos(T),h.y=S,h.z=w*Math.sin(T),m.push(h.x,h.y,h.z),d.copy(h).normalize(),x.push(d.x,d.y,d.z),p.push(C+_,1-M),v.push(c++)}u.push(v)}for(let g=0;g<n;g++)for(let v=0;v<e;v++){let M=u[g][v+1],y=u[g][v],S=u[g+1][v],w=u[g+1][v+1];(g!==0||a>0)&&f.push(M,y,w),(g!==n-1||l<Math.PI)&&f.push(y,S,w)}this.setIndex(f),this.setAttribute("position",new Me(m,3)),this.setAttribute("normal",new Me(x,3)),this.setAttribute("uv",new Me(p,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};var ai=class i extends Se{constructor(t=1,e=.4,n=12,s=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:n,tubularSegments:s,arc:r,thetaStart:a,thetaLength:o},n=Math.floor(n),s=Math.floor(s);let l=[],c=[],u=[],h=[],d=new R,f=new R,m=new R;for(let x=0;x<=n;x++){let p=a+x/n*o;for(let g=0;g<=s;g++){let v=g/s*r;f.x=(t+e*Math.cos(p))*Math.cos(v),f.y=(t+e*Math.cos(p))*Math.sin(v),f.z=e*Math.sin(p),c.push(f.x,f.y,f.z),d.x=t*Math.cos(v),d.y=t*Math.sin(v),m.subVectors(f,d).normalize(),u.push(m.x,m.y,m.z),h.push(g/s),h.push(x/n)}}for(let x=1;x<=n;x++)for(let p=1;p<=s;p++){let g=(s+1)*x+p-1,v=(s+1)*(x-1)+p-1,M=(s+1)*(x-1)+p,y=(s+1)*x+p;l.push(g,v,y),l.push(v,M,y)}this.setIndex(l),this.setAttribute("position",new Me(c,3)),this.setAttribute("normal",new Me(u,3)),this.setAttribute("uv",new Me(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};function As(i){let t={};for(let e in i){t[e]={};for(let n in i[e]){let s=i[e][n];if(Od(s))s.isRenderTargetTexture?(Wt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=s.clone();else if(Array.isArray(s))if(Od(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();t[e][n]=r}else t[e][n]=s.slice();else t[e][n]=s}}return t}function _n(i){let t={};for(let e=0;e<i.length;e++){let n=As(i[e]);for(let s in n)t[s]=n[s]}return t}function Od(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function T0(i){let t=[];for(let e=0;e<i.length;e++)t.push(i[e].clone());return t}function nu(i){let t=i.getRenderTarget();return t===null?i.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:ue.workingColorSpace}var Nf={clone:As,merge:_n},E0=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,R0=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Ve=class extends Bi{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=E0,this.fragmentShader=R0,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=As(t.uniforms),this.uniformsGroups=T0(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let n in t.uniforms){let s=t.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=e[s.value]||null;break;case"c":this.uniforms[n].value=new Gt().setHex(s.value);break;case"v2":this.uniforms[n].value=new wt().fromArray(s.value);break;case"v3":this.uniforms[n].value=new R().fromArray(s.value);break;case"v4":this.uniforms[n].value=new Ie().fromArray(s.value);break;case"m3":this.uniforms[n].value=new Zt().fromArray(s.value);break;case"m4":this.uniforms[n].value=new $t().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let n in t.extensions)this.extensions[n]=t.extensions[n];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Zo=class extends Ve{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var ua=class extends Bi{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Gt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Gt(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Zl,this.normalScale=new wt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Nn,this.combine=hl,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},or=class extends Bi{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=gf,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},Jo=class extends Bi{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function Ws(i,t){return!i||i.constructor===t?i:typeof t.BYTES_PER_ELEMENT=="number"?new t(i):Array.prototype.slice.call(i)}function yo(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}var es=class{constructor(t,e,n,s){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,s=e[n],r=e[n-1];n:{t:{let a;e:{i:if(!(t<s)){for(let o=n+2;;){if(s===void 0){if(t<r)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=s,s=e[++n],t<s)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(n=2,r=o);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=e[--n-1],t>=r)break t}a=n,n=0;break e}break n}for(;n<a;){let o=n+a>>>1;t<e[o]?a=o:n=o+1}if(s=e[n],r=e[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,t,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=t*s;for(let a=0;a!==s;++a)e[a]=n[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Ko=class extends es{constructor(t,e,n,s){super(t,e,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:xh,endingEnd:xh}}intervalChanged_(t,e,n){let s=this.parameterPositions,r=t-2,a=t+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case _h:r=t,o=2*e-n;break;case vh:r=s.length-2,o=e+s[r]-s[r+1];break;default:r=t,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case _h:a=t,l=2*n-e;break;case vh:a=1,l=n+s[1]-s[0];break;default:a=t-1,l=e}let c=(n-e)*.5,u=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-n),this._offsetPrev=r*u,this._offsetNext=a*u}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,u=this._offsetPrev,h=this._offsetNext,d=this._weightPrev,f=this._weightNext,m=(n-e)/(s-e),x=m*m,p=x*m,g=-d*p+2*d*x-d*m,v=(1+d)*p+(-1.5-2*d)*x+(-.5+d)*m+1,M=(-1-f)*p+(1.5+f)*x+.5*m,y=f*p-f*x;for(let S=0;S!==o;++S)r[S]=g*a[u+S]+v*a[c+S]+M*a[l+S]+y*a[h+S];return r}},jo=class extends es{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,u=(n-e)/(s-e),h=1-u;for(let d=0;d!==o;++d)r[d]=a[c+d]*h+a[l+d]*u;return r}},Qo=class extends es{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t){return this.copySampleValue_(t-1)}},tl=class extends es{interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,u=this.inTangents,h=this.outTangents;if(!u||!h){let m=(n-e)/(s-e),x=1-m;for(let p=0;p!==o;++p)r[p]=a[c+p]*x+a[l+p]*m;return r}let d=o*2,f=t-1;for(let m=0;m!==o;++m){let x=a[c+m],p=a[l+m],g=f*d+m*2,v=h[g],M=h[g+1],y=t*d+m*2,S=u[y],w=u[y+1],_=P0(n,e,v,S,s);r[m]=Ff(_,x,M,w,p)}return r}};function Ff(i,t,e,n,s){let r=1-i;return r*r*r*t+3*r*r*i*e+3*r*i*i*n+i*i*i*s}function C0(i,t,e,n,s){let r=1-i;return 3*r*r*(e-t)+6*r*i*(n-e)+3*i*i*(s-n)}function P0(i,t,e,n,s){let r=(i-t)/(s-t);for(let a=0;a<8;a++){let o=Ff(r,t,e,n,s)-i;if(Math.abs(o)<1e-10)break;let l=C0(r,t,e,n,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var Un=class{constructor(t,e,n,s){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Ws(e,this.TimeBufferType),this.values=Ws(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:Ws(t.times,Array),values:Ws(t.values,Array)};let s=t.getInterpolation();s!==t.DefaultInterpolation&&(n.interpolation=s),yo(t.settings)&&(n.settings={inTangents:Ws(t.settings.inTangents,Array),outTangents:Ws(t.settings.outTangents,Array)})}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new Qo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new jo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Ko(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new tl(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case Gr:e=this.InterpolantFactoryMethodDiscrete;break;case Fo:e=this.InterpolantFactoryMethodLinear;break;case wo:e=this.InterpolantFactoryMethodSmooth;break;case gh:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Wt("KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Gr;case this.InterpolantFactoryMethodLinear:return Fo;case this.InterpolantFactoryMethodSmooth:return wo;case this.InterpolantFactoryMethodBezier:return gh}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]+=t;yo(this.settings)&&(kd(this.settings.inTangents,t),kd(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]*=t;yo(this.settings)&&(Bd(this.settings.inTangents,t),Bd(this.settings.outTangents,t))}return this}trim(t,e){let n=this.times,s=n.length,r=0,a=s-1;for(;r!==s&&n[r]<t;)++r;for(;a!==-1&&n[a]>e;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=n.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Ht("KeyframeTrack: Invalid value size in track.",this),t=!1);let n=this.times,s=this.values,r=n.length;r===0&&(Ht("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){Ht("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){Ht("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(s!==void 0&&Im(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){Ht("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===wo,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],u=t[o+1];if(c!==u&&(o!==1||c!==t[0]))if(s)l=!0;else{let h=o*n,d=h-n,f=h+n;for(let m=0;m!==n;++m){let x=e[h+m];if(x!==e[d+m]||x!==e[f+m]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let h=o*n,d=a*n;for(let f=0;f!==n;++f)e[d+f]=e[h+f]}++a}}if(r>0){t[a]=t[r];for(let o=r*n,l=a*n,c=0;c!==n;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*n)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),n=this.constructor,s=new n(this.name,t,e);return s.createInterpolant=this.createInterpolant,yo(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function kd(i,t){for(let e=0,n=i.length;e!==n;e+=2)i[e]+=t}function Bd(i,t){for(let e=0,n=i.length;e!==n;e+=2)i[e]*=t}Un.prototype.ValueTypeName="";Un.prototype.TimeBufferType=Float32Array;Un.prototype.ValueBufferType=Float32Array;Un.prototype.DefaultInterpolation=Fo;var ns=class extends Un{constructor(t,e,n){super(t,e,n)}};ns.prototype.ValueTypeName="bool";ns.prototype.ValueBufferType=Array;ns.prototype.DefaultInterpolation=Gr;ns.prototype.InterpolantFactoryMethodLinear=void 0;ns.prototype.InterpolantFactoryMethodSmooth=void 0;var el=class extends Un{constructor(t,e,n,s){super(t,e,n,s)}};el.prototype.ValueTypeName="color";var nl=class extends Un{constructor(t,e,n,s){super(t,e,n,s)}};nl.prototype.ValueTypeName="number";var il=class extends es{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-e)/(s-e),c=t*o;for(let u=c+o;c!==u;c+=4)ke.slerpFlat(r,0,a,c-o,a,c,l);return r}},da=class extends Un{constructor(t,e,n,s){super(t,e,n,s)}InterpolantFactoryMethodLinear(t){return new il(this.times,this.values,this.getValueSize(),t)}};da.prototype.ValueTypeName="quaternion";da.prototype.InterpolantFactoryMethodSmooth=void 0;var is=class extends Un{constructor(t,e,n){super(t,e,n)}};is.prototype.ValueTypeName="string";is.prototype.ValueBufferType=Array;is.prototype.DefaultInterpolation=Gr;is.prototype.InterpolantFactoryMethodLinear=void 0;is.prototype.InterpolantFactoryMethodSmooth=void 0;var sl=class extends Un{constructor(t,e,n,s){super(t,e,n,s)}};sl.prototype.ValueTypeName="vector";var To={enabled:!1,files:{},add:function(i,t){this.enabled!==!1&&(zd(i)||(this.files[i]=t))},get:function(i){if(this.enabled!==!1&&!zd(i))return this.files[i]},remove:function(i){delete this.files[i]},clear:function(){this.files={}}};function zd(i){try{let t=i.slice(i.indexOf(":")+1);return new URL(t).protocol==="blob:"}catch{return!1}}var rl=class{constructor(t,e,n){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this._abortController=null,this.itemStart=function(u){o++,r===!1&&s.onStart!==void 0&&s.onStart(u,a,o),r=!0},this.itemEnd=function(u){a++,s.onProgress!==void 0&&s.onProgress(u,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(u){s.onError!==void 0&&s.onError(u)},this.resolveURL=function(u){return u=u.normalize("NFC"),l?l(u):u},this.setURLModifier=function(u){return l=u,this},this.addHandler=function(u,h){return c.push(u,h),this},this.removeHandler=function(u){let h=c.indexOf(u);return h!==-1&&c.splice(h,2),this},this.getHandler=function(u){for(let h=0,d=c.length;h<d;h+=2){let f=c[h],m=c[h+1];if(f.global&&(f.lastIndex=0),f.test(u))return m}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Uf=new rl,lr=class{constructor(t){this.manager=t!==void 0?t:Uf,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let n=this;return new Promise(function(s,r){n.load(t,s,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};lr.DEFAULT_MATERIAL_NAME="__DEFAULT";var Xs=new WeakMap,al=class extends lr{constructor(t){super(t)}load(t,e,n,s){this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let r=this,a=To.get(`image:${t}`);if(a!==void 0){if(a.complete===!0)r.manager.itemStart(t),setTimeout(function(){e&&e(a),r.manager.itemEnd(t)},0);else{let h=Xs.get(a);h===void 0&&(h=[],Xs.set(a,h)),h.push({onLoad:e,onError:s})}return a}let o=js("img");function l(){u(),e&&e(this);let h=Xs.get(this)||[];for(let d=0;d<h.length;d++){let f=h[d];f.onLoad&&f.onLoad(this)}Xs.delete(this),r.manager.itemEnd(t)}function c(h){u(),s&&s(h),To.remove(`image:${t}`);let d=Xs.get(this)||[];for(let f=0;f<d.length;f++){let m=d[f];m.onError&&m.onError(h)}Xs.delete(this),r.manager.itemError(t),r.manager.itemEnd(t)}function u(){o.removeEventListener("load",l,!1),o.removeEventListener("error",c,!1)}return o.addEventListener("load",l,!1),o.addEventListener("error",c,!1),t.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),To.add(`image:${t}`,o),r.manager.itemStart(t),o.fetchPriority=this.priority,o.src=t,o}};var fa=class extends lr{constructor(t){super(t)}load(t,e,n,s){let r=new an,a=new al(this.manager);return a.setPriority(this.priority),a.setCache(this.cache),a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(t,function(o){r.image=o,r.needsUpdate=!0,e!==void 0&&e(r)},n,s),r}},pa=class extends qe{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Gt(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},ma=class extends pa{constructor(t,e,n){super(t,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(qe.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Gt(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},mh=new $t,Vd=new R,Gd=new R,ol=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new wt(512,512),this.mapType=Rn,this.map=null,this.mapPass=null,this.matrix=new $t,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new ts,this._frameExtents=new wt(1,1),this._viewportCount=1,this._viewports=[new Ie(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;Vd.setFromMatrixPosition(t.matrixWorld),e.position.copy(Vd),Gd.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(Gd),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,n,s){mh.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),n.setFromProjectionMatrix(mh,t.coordinateSystem,t.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;t.coordinateSystem===Ks||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(mh)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this.filterNode=t.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.autoUpdate=this.autoUpdate,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},bo=new R,Mo=new ke,vi=new R,ys=class extends qe{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new $t,this.projectionMatrix=new $t,this.projectionMatrixInverse=new $t,this.coordinateSystem=Hn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(bo,Mo,vi),vi.x===1&&vi.y===1&&vi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(bo,Mo,vi.set(1,1,1)).invert()}updateWorldMatrix(t,e,n=!1){let s=super.updateWorldMatrix(t,e,n);return this.matrixWorld.decompose(bo,Mo,vi),vi.x===1&&vi.y===1&&vi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(bo,Mo,vi.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},ji=new R,Hd=new wt,Wd=new wt,hn=class extends ys{constructor(t=50,e=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=Uo*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Hc*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Uo*2*Math.atan(Math.tan(Hc*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){ji.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(ji.x,ji.y).multiplyScalar(-t/ji.z),ji.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(ji.x,ji.y).multiplyScalar(-t/ji.z)}getViewSize(t,e){return this.getViewBounds(t,Hd,Wd),e.subVectors(Wd,Hd)}setViewOffset(t,e,n,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Hc*.5*this.fov)/this.zoom,n=2*e,s=this.aspect*n,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,e-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var ga=class extends ys{constructor(t=-1,e=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-t,a=n+t,o=s+e,l=s-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,u=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=u*this.view.offsetY,l=o-u*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},wh=class extends ol{constructor(){super(new ga(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},cr=class extends pa{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(qe.DEFAULT_UP),this.updateMatrix(),this.target=new qe,this.shadow=new wh}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}};var xa=class extends Se{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}};var qs=-90,Ys=1,hr=class extends qe{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new hn(qs,Ys,t,e);s.layers=this.layers,this.add(s);let r=new hn(qs,Ys,t,e);r.layers=this.layers,this.add(r);let a=new hn(qs,Ys,t,e);a.layers=this.layers,this.add(a);let o=new hn(qs,Ys,t,e);o.layers=this.layers,this.add(o);let l=new hn(qs,Ys,t,e);l.layers=this.layers,this.add(l);let c=new hn(qs,Ys,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,s,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===Hn)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Ks)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,u]=this.children,h=t.getRenderTarget(),d=t.getActiveCubeFace(),f=t.getActiveMipmapLevel(),m=t.xr.enabled;t.xr.enabled=!1;let x=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let p=!1;t.isWebGLRenderer===!0?p=t.state.buffers.depth.getReversed():p=t.reversedDepthBuffer,t.setRenderTarget(n,0,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(n,1,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(n,2,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(n,3,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(n,4,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),n.texture.mipmapsAutoUpdate=x,t.setRenderTarget(n,5,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,u),t.setRenderTarget(h,d,f),t.xr.enabled=m,n.texture.needsPMREMUpdate=!0}},ll=class extends hn{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}};var iu="\\[\\]\\.:\\/",I0=new RegExp("["+iu+"]","g"),su="[^"+iu+"]",L0="[^"+iu.replace("\\.","")+"]",D0=/((?:WC+[\/:])*)/.source.replace("WC",su),N0=/(WCOD+)?/.source.replace("WCOD",L0),F0=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",su),U0=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",su),O0=new RegExp("^"+D0+N0+F0+U0+"$"),k0=["material","materials","bones","map"],So=["__proto__","constructor","prototype"],Ah=class{constructor(t,e,n){let s=n||De.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,s)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}},De=class i{constructor(t,e,n){this.path=e,this.parsedPath=n||i.parseTrackName(e),this.node=i.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){return t&&t.isAnimationObjectGroup?new i.Composite(t,e,n):new i(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(I0,"")}static parseTrackName(t){let e=O0.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);k0.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=n(o.children);if(l)return l}return null},s=n(t.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)t[e++]=n[s]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,n=e.objectName,s=e.propertyName,r=e.propertyIndex;if(t||(t=i.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Wt("PropertyBinding: No target node found for track: "+this.path+".");return}if(So.includes(n)||So.includes(e.objectIndex)||So.includes(s)||So.includes(r)){Ht("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let c=e.objectIndex;switch(n){case"materials":if(!t.material){Ht("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Ht("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Ht("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let u=0;u<t.length;u++)if(t[u].name===c){c=u;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Ht("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Ht("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){Ht("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(c!==void 0){if(t[c]===void 0){Ht("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[s];if(a===void 0){let c=e.nodeName;Ht("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!t.geometry){Ht("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Ht("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}if(a[r]===void 0){Ht("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};De.Composite=Ah;De.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};De.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};De.prototype.GetterByBindingType=[De.prototype._getValue_direct,De.prototype._getValue_array,De.prototype._getValue_arrayElement,De.prototype._getValue_toArray];De.prototype.SetterByBindingTypeAndVersioning=[[De.prototype._setValue_direct,De.prototype._setValue_direct_setNeedsUpdate,De.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[De.prototype._setValue_array,De.prototype._setValue_array_setNeedsUpdate,De.prototype._setValue_array_setMatrixWorldNeedsUpdate],[De.prototype._setValue_arrayElement,De.prototype._setValue_arrayElement_setNeedsUpdate,De.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[De.prototype._setValue_fromArray,De.prototype._setValue_fromArray_setNeedsUpdate,De.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var $b=new Float32Array(1);var hu=class hu{constructor(t,e,n,s){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,n,s)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let n=0;n<4;n++)this.elements[n]=t[n+e];return this}set(t,e,n,s){let r=this.elements;return r[0]=t,r[2]=e,r[1]=n,r[3]=s,this}};hu.prototype.isMatrix2=!0;var Th=hu;function ru(i,t,e,n){let s=B0(n);switch(e){case Xh:return i*t;case ml:return i*t/s.components*s.byteLength;case gl:return i*t/s.components*s.byteLength;case as:return i*t*2/s.components*s.byteLength;case xl:return i*t*2/s.components*s.byteLength;case qh:return i*t*3/s.components*s.byteLength;case kn:return i*t*4/s.components*s.byteLength;case _l:return i*t*4/s.components*s.byteLength;case ya:case ba:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case Ma:case Sa:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case yl:case Ml:return Math.max(i,16)*Math.max(t,8)/4;case vl:case bl:return Math.max(i,8)*Math.max(t,8)/2;case Sl:case wl:case Tl:case El:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case Al:case wa:case Rl:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case Cl:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case Pl:return Math.floor((i+4)/5)*Math.floor((t+3)/4)*16;case Il:return Math.floor((i+4)/5)*Math.floor((t+4)/5)*16;case Ll:return Math.floor((i+5)/6)*Math.floor((t+4)/5)*16;case Dl:return Math.floor((i+5)/6)*Math.floor((t+5)/6)*16;case Nl:return Math.floor((i+7)/8)*Math.floor((t+4)/5)*16;case Fl:return Math.floor((i+7)/8)*Math.floor((t+5)/6)*16;case Ul:return Math.floor((i+7)/8)*Math.floor((t+7)/8)*16;case Ol:return Math.floor((i+9)/10)*Math.floor((t+4)/5)*16;case kl:return Math.floor((i+9)/10)*Math.floor((t+5)/6)*16;case Bl:return Math.floor((i+9)/10)*Math.floor((t+7)/8)*16;case zl:return Math.floor((i+9)/10)*Math.floor((t+9)/10)*16;case Vl:return Math.floor((i+11)/12)*Math.floor((t+9)/10)*16;case Gl:return Math.floor((i+11)/12)*Math.floor((t+11)/12)*16;case Hl:case Wl:case Xl:return Math.ceil(i/4)*Math.ceil(t/4)*16;case ql:case Yl:return Math.ceil(i/4)*Math.ceil(t/4)*8;case Aa:case $l:return Math.ceil(i/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function B0(i){switch(i){case Rn:case Vh:return{byteLength:1,components:1};case fr:case Gh:case li:return{byteLength:2,components:1};case fl:case pl:return{byteLength:2,components:4};case oi:case dl:case An:return{byteLength:4,components:1};case Hh:case Wh:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Wt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function sp(){let i=null,t=!1,e=null,n=null;function s(r,a){n=i.requestAnimationFrame(s),e(r,a)}return{start:function(){t!==!0&&e!==null&&i!==null&&(n=i.requestAnimationFrame(s),t=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){i=r}}}function G0(i){let t=new WeakMap;function e(l,c){let u=l.array,h=l.usage,d=u.byteLength,f=i.createBuffer();i.bindBuffer(c,f),i.bufferData(c,u,h),l.onUploadCallback();let m;if(u instanceof Float32Array)m=i.FLOAT;else if(typeof Float16Array<"u"&&u instanceof Float16Array)m=i.HALF_FLOAT;else if(u instanceof Uint16Array)m=i.UNSIGNED_SHORT;else if(u instanceof Int16Array)m=i.SHORT;else if(u instanceof Uint32Array)m=i.UNSIGNED_INT;else if(u instanceof Int32Array)m=i.INT;else if(u instanceof Int8Array)m=i.BYTE;else if(u instanceof Uint8Array)m=i.UNSIGNED_BYTE;else if(u instanceof Uint8ClampedArray)m=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+u);return{buffer:f,type:m,bytesPerElement:u.BYTES_PER_ELEMENT,version:l.version,size:d}}function n(l,c,u){let h=c.array,d=c.updateRanges;if(i.bindBuffer(u,l),d.length===0)i.bufferSubData(u,0,h);else{d.sort(s);let f=0;for(let m=1;m<d.length;m++){let x=d[f],p=d[m];p.start<=x.start+x.count+1?x.count=Math.max(x.count,p.start+p.count-x.start):(++f,d[f]=p)}d.length=f+1;for(let m=0,x=d.length;m<x;m++){let p=d[m];i.bufferSubData(u,p.start*h.BYTES_PER_ELEMENT,h,p.start,p.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),t.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=t.get(l);c&&(i.deleteBuffer(c.buffer),t.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let h=t.get(l);(!h||h.version<l.version)&&t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let u=t.get(l);if(u===void 0)t.set(l,e(l,c));else if(u.version<l.version){if(u.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(u.buffer,l,c),u.version=l.version}}return{get:r,remove:a,update:o}}var H0=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,W0=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,X0=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,q0=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Y0=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,$0=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Z0=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,J0=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,K0=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,j0=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Q0=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,tg=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,eg=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,ng=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,ig=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,sg=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,rg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,ag=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,og=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,lg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,cg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,hg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,ug=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,dg=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,fg=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,pg=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,mg=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,gg=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,xg=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,_g="gl_FragColor = linearToOutputTexel( gl_FragColor );",vg=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,yg=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,bg=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Mg=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Sg=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,wg=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Ag=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Tg=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Eg=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Rg=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Cg=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Pg=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Ig=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Lg=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Dg=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,Ng=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Fg=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Ug=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Og=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,kg=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Bg=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,zg=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,Vg=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Gg=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Hg=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Wg=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,Xg=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,qg=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Yg=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,$g=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Zg=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Jg=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Kg=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,jg=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Qg=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,tx=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,ex=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,nx=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,ix=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,sx=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,rx=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,ax=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,ox=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,lx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,cx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,hx=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,ux=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,dx=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,fx=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,px=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,mx=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,gx=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,xx=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,_x=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,vx=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,yx=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,bx=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Mx=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Sx=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,wx=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,Ax=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Tx=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Ex=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Rx=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Cx=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,Px=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Ix=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Lx=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Dx=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Nx=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Fx=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Ux=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Ox=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,kx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Bx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,zx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Vx=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Gx=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Hx=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Wx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Xx=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,qx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Yx=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,$x=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Zx=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Jx=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Kx=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,jx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Qx=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,t_=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,e_=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,n_=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,i_=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,s_=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,r_=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,a_=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,o_=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,l_=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,c_=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,h_=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,u_=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,d_=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,f_=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,p_=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,m_=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,g_=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,x_=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,__=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,v_=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,y_=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,b_=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,ne={alphahash_fragment:H0,alphahash_pars_fragment:W0,alphamap_fragment:X0,alphamap_pars_fragment:q0,alphatest_fragment:Y0,alphatest_pars_fragment:$0,aomap_fragment:Z0,aomap_pars_fragment:J0,batching_pars_vertex:K0,batching_vertex:j0,begin_vertex:Q0,beginnormal_vertex:tg,bsdfs:eg,iridescence_fragment:ng,bumpmap_pars_fragment:ig,clipping_planes_fragment:sg,clipping_planes_pars_fragment:rg,clipping_planes_pars_vertex:ag,clipping_planes_vertex:og,color_fragment:lg,color_pars_fragment:cg,color_pars_vertex:hg,color_vertex:ug,common:dg,defaultnormal_vertex:fg,displacementmap_pars_vertex:pg,displacementmap_vertex:mg,emissivemap_fragment:gg,emissivemap_pars_fragment:xg,colorspace_fragment:_g,colorspace_pars_fragment:vg,envmap_fragment:yg,envmap_common_pars_fragment:bg,envmap_pars_fragment:Mg,envmap_pars_vertex:Sg,envmap_physical_pars_fragment:Ng,envmap_vertex:wg,fog_vertex:Ag,fog_pars_vertex:Tg,fog_fragment:Eg,fog_pars_fragment:Rg,gradientmap_pars_fragment:Cg,lightmap_pars_fragment:Pg,lights_lambert_fragment:Ig,lights_lambert_pars_fragment:Lg,lights_pars_begin:Dg,lights_toon_fragment:Fg,lights_toon_pars_fragment:Ug,lights_phong_fragment:Og,lights_phong_pars_fragment:kg,lights_physical_fragment:Bg,lights_physical_pars_fragment:zg,lights_fragment_begin:Vg,lights_fragment_maps:Gg,lights_fragment_end:Hg,lightprobes_pars_fragment:Wg,logdepthbuf_fragment:Xg,logdepthbuf_pars_fragment:qg,logdepthbuf_pars_vertex:Yg,logdepthbuf_vertex:$g,map_fragment:Zg,map_pars_fragment:Jg,map_particle_fragment:Kg,map_particle_pars_fragment:jg,metalnessmap_fragment:Qg,metalnessmap_pars_fragment:tx,morphinstance_vertex:ex,morphcolor_vertex:nx,morphnormal_vertex:ix,morphtarget_pars_vertex:sx,morphtarget_vertex:rx,normal_fragment_begin:ax,normal_fragment_maps:ox,normal_pars_fragment:lx,normal_pars_vertex:cx,normal_vertex:hx,normalmap_pars_fragment:ux,clearcoat_normal_fragment_begin:dx,clearcoat_normal_fragment_maps:fx,clearcoat_pars_fragment:px,iridescence_pars_fragment:mx,opaque_fragment:gx,packing:xx,premultiplied_alpha_fragment:_x,project_vertex:vx,dithering_fragment:yx,dithering_pars_fragment:bx,roughnessmap_fragment:Mx,roughnessmap_pars_fragment:Sx,shadowmap_pars_fragment:wx,shadowmap_pars_vertex:Ax,shadowmap_vertex:Tx,shadowmask_pars_fragment:Ex,skinbase_vertex:Rx,skinning_pars_vertex:Cx,skinning_vertex:Px,skinnormal_vertex:Ix,specularmap_fragment:Lx,specularmap_pars_fragment:Dx,tonemapping_fragment:Nx,tonemapping_pars_fragment:Fx,transmission_fragment:Ux,transmission_pars_fragment:Ox,uv_pars_fragment:kx,uv_pars_vertex:Bx,uv_vertex:zx,worldpos_vertex:Vx,background_vert:Gx,background_frag:Hx,backgroundCube_vert:Wx,backgroundCube_frag:Xx,cube_vert:qx,cube_frag:Yx,depth_vert:$x,depth_frag:Zx,distance_vert:Jx,distance_frag:Kx,equirect_vert:jx,equirect_frag:Qx,linedashed_vert:t_,linedashed_frag:e_,meshbasic_vert:n_,meshbasic_frag:i_,meshlambert_vert:s_,meshlambert_frag:r_,meshmatcap_vert:a_,meshmatcap_frag:o_,meshnormal_vert:l_,meshnormal_frag:c_,meshphong_vert:h_,meshphong_frag:u_,meshphysical_vert:d_,meshphysical_frag:f_,meshtoon_vert:p_,meshtoon_frag:m_,points_vert:g_,points_frag:x_,shadow_vert:__,shadow_frag:v_,sprite_vert:y_,sprite_frag:b_},Ra=class extends wn{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},s=[n,n,n,n,n,n];this.texture=new Kr(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new un(5,5,5),r=new Ve({name:"CubemapFromEquirect",uniforms:As(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:dn,blending:Vi});r.uniforms.tEquirect.value=e;let a=new se(s,r),o=e.minFilter;return e.minFilter===On&&(e.minFilter=rn),new hr(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,n=!0,s=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,n,s);t.setRenderTarget(r)}},Ql=class{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new hr(1,10,null),this._boxMesh=new se(new un(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let n;return t.mapping===Gi||t.mapping===rs?(this._cubemapMaterial===null&&(this._cubemapMaterial=kf(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Of(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=t,this.render(e,0,n),e}render(t,e,n){let s=this._boxMesh,r=this._cubeCamera;s.material=n,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,s),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=kf(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Of(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function tc(i,t,e){return new Ra(i,{minFilter:On,generateMipmaps:t,type:li,colorSpace:Hr,depthBuffer:e})}function gr(i,t,e){return new Ve({name:i,uniforms:t,vertexShader:ne.cube_vert,fragmentShader:e,side:dn,blending:Vi,depthTest:!1,depthWrite:!1})}function Of(i){return gr(i+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function kf(i){return gr(i+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var M_=256,Bf=256,S_=512,fu=class{constructor(t){this._cubeMapGenerator=new Ql(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,n=null){let s=e*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,a=Math.min(Math.max(Jl(6/r),16),M_),o=Math.min(2*a,Bf),l=2/o,c=2/a,u=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);n!==null&&n.width!==a&&(n.dispose(),n=null),n===null&&(n=tc(a,!1,!1),n.texture.minFilter=rn);let h=this._getSourceTarget(t);this._blurMaterial===null&&(this._blurMaterial=w_());let d=this._blurMaterial.uniforms;return d.envMap.value=h.texture,d.falloff.value=-.5/(u*u),d.level.value=Math.log2(h.width/o),d.sourceSize.value=o,d.radius.value=a>16?Math.ceil(4*u/l):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,s=t.mapping===Gi||t.mapping===rs?e[0].width||e[0].image.width:e.width/8,r=Math.min(Math.max(Jl(s),Bf),S_);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=tc(r,!0,!1)),this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}};function w_(){return gr("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var At={common:{diffuse:{value:new Gt(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Zt},alphaMap:{value:null},alphaMapTransform:{value:new Zt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Zt}},envmap:{envMap:{value:null},envMapRotation:{value:new Zt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Zt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Zt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Zt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Zt},normalScale:{value:new wt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Zt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Zt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Zt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Zt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Gt(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new Gt(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Zt},alphaTest:{value:0},uvTransform:{value:new Zt}},sprite:{diffuse:{value:new Gt(16777215)},opacity:{value:1},center:{value:new wt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Zt},alphaMap:{value:null},alphaMapTransform:{value:new Zt},alphaTest:{value:0}}},Ei={basic:{uniforms:_n([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.fog]),vertexShader:ne.meshbasic_vert,fragmentShader:ne.meshbasic_frag},lambert:{uniforms:_n([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.fog,At.lights,{emissive:{value:new Gt(0)},envMapIntensity:{value:1}}]),vertexShader:ne.meshlambert_vert,fragmentShader:ne.meshlambert_frag},phong:{uniforms:_n([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.fog,At.lights,{emissive:{value:new Gt(0)},specular:{value:new Gt(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:ne.meshphong_vert,fragmentShader:ne.meshphong_frag},standard:{uniforms:_n([At.common,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.roughnessmap,At.metalnessmap,At.fog,At.lights,{emissive:{value:new Gt(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:ne.meshphysical_vert,fragmentShader:ne.meshphysical_frag},toon:{uniforms:_n([At.common,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.gradientmap,At.fog,At.lights,{emissive:{value:new Gt(0)}}]),vertexShader:ne.meshtoon_vert,fragmentShader:ne.meshtoon_frag},matcap:{uniforms:_n([At.common,At.bumpmap,At.normalmap,At.displacementmap,At.fog,{matcap:{value:null}}]),vertexShader:ne.meshmatcap_vert,fragmentShader:ne.meshmatcap_frag},points:{uniforms:_n([At.points,At.fog]),vertexShader:ne.points_vert,fragmentShader:ne.points_frag},dashed:{uniforms:_n([At.common,At.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:ne.linedashed_vert,fragmentShader:ne.linedashed_frag},depth:{uniforms:_n([At.common,At.displacementmap]),vertexShader:ne.depth_vert,fragmentShader:ne.depth_frag},normal:{uniforms:_n([At.common,At.bumpmap,At.normalmap,At.displacementmap,{opacity:{value:1}}]),vertexShader:ne.meshnormal_vert,fragmentShader:ne.meshnormal_frag},sprite:{uniforms:_n([At.sprite,At.fog]),vertexShader:ne.sprite_vert,fragmentShader:ne.sprite_frag},background:{uniforms:{uvTransform:{value:new Zt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:ne.background_vert,fragmentShader:ne.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Zt}},vertexShader:ne.backgroundCube_vert,fragmentShader:ne.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:ne.cube_vert,fragmentShader:ne.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:ne.equirect_vert,fragmentShader:ne.equirect_frag},distance:{uniforms:_n([At.common,At.displacementmap,{referencePosition:{value:new R},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:ne.distance_vert,fragmentShader:ne.distance_frag},shadow:{uniforms:_n([At.lights,At.fog,{color:{value:new Gt(0)},opacity:{value:1}}]),vertexShader:ne.shadow_vert,fragmentShader:ne.shadow_frag}};Ei.physical={uniforms:_n([Ei.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Zt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Zt},clearcoatNormalScale:{value:new wt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Zt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Zt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Zt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Zt},sheen:{value:0},sheenColor:{value:new Gt(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Zt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Zt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Zt},transmissionSamplerSize:{value:new wt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Zt},attenuationDistance:{value:0},attenuationColor:{value:new Gt(0)},specularColor:{value:new Gt(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Zt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Zt},anisotropyVector:{value:new wt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Zt}}]),vertexShader:ne.meshphysical_vert,fragmentShader:ne.meshphysical_frag};var Kl={r:0,b:0,g:0},A_=new $t,rp=new Zt;rp.set(-1,0,0,0,1,0,0,0,1);function T_(i,t,e,n,s,r){let a=new Gt(0),o=s===!0?0:1,l,c,u=null,h=0,d=null,f=new WeakMap,m=null;function x(S){let w=S.isScene===!0?S.background:null;if(w&&w.isTexture){let _=w.mapping;(_===Gi||_===rs||_===_a||_===va)&&S.backgroundBlurriness>0&&w.isPMREMTexture===!1?w=p(S):w=t.get(w)}return w}function p(S){let w=S.background,_=f.get(S);_===void 0&&(_={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){_.texture.removeEventListener("dispose",_.onTextureDispose),_.texture=null,_.renderTarget.dispose(),_.renderTarget=null}},f.set(S,_));let b=S.backgroundBlurriness;if(_.texture!==w||_.version!==w.pmremVersion||_.blurriness!==b){let C=w.image;if(!(C&&(w.isCubeTexture===!0?C.length===6&&C.includes(void 0)===!1:C.height>0)))return null;m===null&&(m=new fu(i)),_.renderTarget=m.fromTexture(w,b,_.renderTarget),_.texture!==w&&(_.texture!==null&&_.texture.removeEventListener("dispose",_.onTextureDispose),w.addEventListener("dispose",_.onTextureDispose),_.texture=w),_.version=w.pmremVersion,_.blurriness=b}return _.renderTarget.texture}function g(S){let w=!1,_=x(S);_===null?M(a,o):_&&_.isColor&&(M(_,1),w=!0);let b=i.xr.getEnvironmentBlendMode();b==="additive"?e.buffers.color.setClear(0,0,0,1,r):b==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(i.autoClear||w)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function v(S,w){let _=x(w);_&&_.isCubeTexture?(c===void 0&&(c=new se(new un(1,1,1),new Ve({name:"BackgroundCubeMaterial",uniforms:As(Ei.backgroundCube.uniforms),vertexShader:Ei.backgroundCube.vertexShader,fragmentShader:Ei.backgroundCube.fragmentShader,side:dn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(b,C,T){this.matrixWorld.copyPosition(T.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=_,c.material.uniforms.backgroundBlurriness.value=w.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=w.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(A_.makeRotationFromEuler(w.backgroundRotation)).transpose(),_.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(rp),c.material.toneMapped=ue.getTransfer(_.colorSpace)!==be,(u!==_||h!==_.version||d!==i.toneMapping)&&(c.material.needsUpdate=!0,u=_,h=_.version,d=i.toneMapping),c.layers.enableAll(),S.unshift(c,c.geometry,c.material,0,0,null)):_&&_.isTexture&&(l===void 0&&(l=new se(new Je(2,2),new Ve({name:"BackgroundMaterial",uniforms:As(Ei.background.uniforms),vertexShader:Ei.background.vertexShader,fragmentShader:Ei.background.fragmentShader,side:ss,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=_,l.material.uniforms.backgroundIntensity.value=w.backgroundIntensity,l.material.toneMapped=ue.getTransfer(_.colorSpace)!==be,_.matrixAutoUpdate===!0&&_.updateMatrix(),l.material.uniforms.uvTransform.value.copy(_.matrix),(u!==_||h!==_.version||d!==i.toneMapping)&&(l.material.needsUpdate=!0,u=_,h=_.version,d=i.toneMapping),l.layers.enableAll(),S.unshift(l,l.geometry,l.material,0,0,null))}function M(S,w){S.getRGB(Kl,nu(i)),e.buffers.color.setClear(Kl.r,Kl.g,Kl.b,w,r)}function y(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),f=new WeakMap,m!==null&&(m.dispose(),m=null)}return{getClearColor:function(){return a},setClearColor:function(S,w=1){a.set(S),o=w,M(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(S){o=S,M(a,o)},render:g,addToRenderList:v,dispose:y}}function E_(i,t){let e=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=d(null),r=s,a=!1;function o(I,N,F,G,Y){let K=!1,X=h(I,G,F,N);r!==X&&(r=X,c(r.object)),K=f(I,G,F,Y),K&&m(I,G,F,Y),Y!==null&&t.update(Y,i.ELEMENT_ARRAY_BUFFER),(K||a)&&(a=!1,y(I,N,F,G),Y!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,t.get(Y).buffer))}function l(){return i.createVertexArray()}function c(I){return i.bindVertexArray(I)}function u(I){return i.deleteVertexArray(I)}function h(I,N,F,G){let Y=G.wireframe===!0,K=n[N.id];K===void 0&&(K={},n[N.id]=K);let X=I.isInstancedMesh===!0?I.id:0,j=K[X];j===void 0&&(j={},K[X]=j);let Z=j[F.id];Z===void 0&&(Z={},j[F.id]=Z);let O=Z[Y];return O===void 0&&(O=d(l()),Z[Y]=O),O}function d(I){let N=[],F=[],G=[];for(let Y=0;Y<e;Y++)N[Y]=0,F[Y]=0,G[Y]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:N,enabledAttributes:F,attributeDivisors:G,object:I,attributes:{},index:null}}function f(I,N,F,G){let Y=r.attributes,K=N.attributes,X=0,j=F.getAttributes();for(let Z in j)if(j[Z].location>=0){let k=Y[Z],V=K[Z];if(V===void 0&&(Z==="instanceMatrix"&&I.instanceMatrix&&(V=I.instanceMatrix),Z==="instanceColor"&&I.instanceColor&&(V=I.instanceColor)),k===void 0||k.attribute!==V||V&&k.data!==V.data)return!0;X++}return r.attributesNum!==X||r.index!==G}function m(I,N,F,G){let Y={},K=N.attributes,X=0,j=F.getAttributes();for(let Z in j)if(j[Z].location>=0){let k=K[Z];k===void 0&&(Z==="instanceMatrix"&&I.instanceMatrix&&(k=I.instanceMatrix),Z==="instanceColor"&&I.instanceColor&&(k=I.instanceColor));let V={};V.attribute=k,k&&k.data&&(V.data=k.data),Y[Z]=V,X++}r.attributes=Y,r.attributesNum=X,r.index=G}function x(){let I=r.newAttributes;for(let N=0,F=I.length;N<F;N++)I[N]=0}function p(I){g(I,0)}function g(I,N){let F=r.newAttributes,G=r.enabledAttributes,Y=r.attributeDivisors;F[I]=1,G[I]===0&&(i.enableVertexAttribArray(I),G[I]=1),Y[I]!==N&&(i.vertexAttribDivisor(I,N),Y[I]=N)}function v(){let I=r.newAttributes,N=r.enabledAttributes;for(let F=0,G=N.length;F<G;F++)N[F]!==I[F]&&(i.disableVertexAttribArray(F),N[F]=0)}function M(I,N,F,G,Y,K,X){X===!0?i.vertexAttribIPointer(I,N,F,Y,K):i.vertexAttribPointer(I,N,F,G,Y,K)}function y(I,N,F,G){x();let Y=G.attributes,K=F.getAttributes(),X=N.defaultAttributeValues;for(let j in K){let Z=K[j];if(Z.location>=0){let O=Y[j];if(O===void 0&&(j==="instanceMatrix"&&I.instanceMatrix&&(O=I.instanceMatrix),j==="instanceColor"&&I.instanceColor&&(O=I.instanceColor)),O!==void 0){let k=O.normalized,V=O.itemSize,st=t.get(O);if(st===void 0)continue;let H=st.buffer,rt=st.type,ct=st.bytesPerElement,xt=rt===i.INT||rt===i.UNSIGNED_INT||O.gpuType===dl;if(O.isInterleavedBufferAttribute){let ht=O.data,Nt=ht.isInterleavedBuffer===!0?ht.stride:ht.itemSize,Re=O.offset;if(ht.isInstancedInterleavedBuffer||ht.isInstancedBufferAttribute){for(let zt=0;zt<Z.locationSize;zt++)g(Z.location+zt,ht.meshPerAttribute);I.isInstancedMesh!==!0&&G._maxInstanceCount===void 0&&(G._maxInstanceCount=ht.meshPerAttribute*ht.count)}else for(let zt=0;zt<Z.locationSize;zt++)p(Z.location+zt);i.bindBuffer(i.ARRAY_BUFFER,H);for(let zt=0;zt<Z.locationSize;zt++)M(Z.location+zt,V/Z.locationSize,rt,k,Nt*ct,(Re+V/Z.locationSize*zt)*ct,xt)}else{if(O.isInstancedBufferAttribute){for(let ht=0;ht<Z.locationSize;ht++)g(Z.location+ht,O.meshPerAttribute);I.isInstancedMesh!==!0&&G._maxInstanceCount===void 0&&(G._maxInstanceCount=O.meshPerAttribute*O.count)}else for(let ht=0;ht<Z.locationSize;ht++)p(Z.location+ht);i.bindBuffer(i.ARRAY_BUFFER,H);for(let ht=0;ht<Z.locationSize;ht++)M(Z.location+ht,V/Z.locationSize,rt,k,V*ct,V/Z.locationSize*ht*ct,xt)}}else if(X!==void 0){let k=X[j];if(k!==void 0)switch(k.length){case 2:i.vertexAttrib2fv(Z.location,k);break;case 3:i.vertexAttrib3fv(Z.location,k);break;case 4:i.vertexAttrib4fv(Z.location,k);break;default:i.vertexAttrib1fv(Z.location,k)}}}}v()}function S(){C();for(let I in n){let N=n[I];for(let F in N){let G=N[F];for(let Y in G){let K=G[Y];for(let X in K)u(K[X].object),delete K[X];delete G[Y]}}delete n[I]}}function w(I){if(n[I.id]===void 0)return;let N=n[I.id];for(let F in N){let G=N[F];for(let Y in G){let K=G[Y];for(let X in K)u(K[X].object),delete K[X];delete G[Y]}}delete n[I.id]}function _(I){for(let N in n){let F=n[N];for(let G in F){let Y=F[G];if(Y[I.id]===void 0)continue;let K=Y[I.id];for(let X in K)u(K[X].object),delete K[X];delete Y[I.id]}}}function b(I){for(let N in n){let F=n[N],G=I.isInstancedMesh===!0?I.id:0,Y=F[G];if(Y!==void 0){for(let K in Y){let X=Y[K];for(let j in X)u(X[j].object),delete X[j];delete Y[K]}delete F[G],Object.keys(F).length===0&&delete n[N]}}}function C(){T(),a=!0,r!==s&&(r=s,c(r.object))}function T(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:C,resetDefaultState:T,dispose:S,releaseStatesOfGeometry:w,releaseStatesOfObject:b,releaseStatesOfProgram:_,initAttributes:x,enableAttribute:p,disableUnusedAttributes:v}}function R_(i,t,e){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),e.update(c,n,1)}function a(l,c,u){u!==0&&(i.drawArraysInstanced(n,l,c,u),e.update(c,n,u))}function o(l,c,u){if(u===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,u);let d=0;for(let f=0;f<u;f++)d+=c[f];e.update(d,n,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function C_(i,t,e,n){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){let _=t.get("EXT_texture_filter_anisotropic");s=i.getParameter(_.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(_){return!(_!==kn&&n.convert(_)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(_){let b=_===li&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(_!==Rn&&_!==An&&!b&&n.convert(_)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(_){if(_==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";_="mediump"}return _==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",u=l(c);u!==c&&(Wt("WebGLRenderer:",c,"not supported, using",u,"instead."),c=u);let h=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),d=e.logarithmicDepthBuffer===!0&&h===!1;e.reversedDepthBuffer===!0&&h===!1&&Wt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&h===!0&&Wt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),m=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=i.getParameter(i.MAX_TEXTURE_SIZE),p=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),g=i.getParameter(i.MAX_VERTEX_ATTRIBS),v=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),M=i.getParameter(i.MAX_VARYING_VECTORS),y=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),S=i.getParameter(i.MAX_SAMPLES),w=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:h,maxTextures:f,maxVertexTextures:m,maxTextureSize:x,maxCubemapSize:p,maxAttributes:g,maxVertexUniforms:v,maxVaryings:M,maxFragmentUniforms:y,maxSamples:S,samples:w}}function P_(i){let t=this,e=null,n=0,s=!1,r=!1,a=new si,o=new Zt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(h,d){let f=h.length!==0||d||n!==0||s;return s=d,n=h.length,f},this.beginShadows=function(){r=!0,u(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(h,d){e=u(h,d,0)},this.setState=function(h,d,f){let m=h.clippingPlanes,x=h.clipIntersection,p=h.clipShadows,g=i.get(h);if(!s||m===null||m.length===0||r&&!p)r?u(null):c();else{let v=r?0:n,M=v*4,y=g.clippingState||null;l.value=y,y=u(m,d,M,f);for(let S=0;S!==M;++S)y[S]=e[S];g.clippingState=y,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=v}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function u(h,d,f,m){let x=h!==null?h.length:0,p=null;if(x!==0){if(p=l.value,m!==!0||p===null){let g=f+x*4,v=d.matrixWorldInverse;o.getNormalMatrix(v),(p===null||p.length<g)&&(p=new Float32Array(g));for(let M=0,y=f;M!==x;++M,y+=4)a.copy(h[M]).applyMatrix4(v,o),a.normal.toArray(p,y),p[y+3]=a.constant}l.value=p,l.needsUpdate=!0}return t.numPlanes=x,t.numIntersection=0,p}}var zf=256,I_=3,L_=20,ap=256,op=16,D_=3,N_=new R,F_=new Gt,ec=class i{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Ql(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,n=.1,s=100,r={}){let{size:a=256,position:o=N_}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),u=this._getSourceTarget(!0);e>0&&(u.texture.mipmapsAutoUpdate=!1);let h=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,m=l.autoClearStencil,x=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,x===null&&(t.background=l.getClearColor(F_));let p=new hr(n,s,u);return p.position.copy(o),p.update(l,t),l.autoClear=h,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=m,t.background=x,e>0&&(u.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(zf,Jl(t))}_fromTexture(t,e){t.mapping===Gi||t.mapping===rs?this._setSize(t.image.length===0?zf:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let n=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let t=this._cubeSize,e=tc(t,!1,!1),n=Math.log2(t)-I_;for(let s=0;s<=n;s++)e.texture.mipmaps.push({width:t>>s,height:t>>s});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==e||t&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=tc(e,!0,t)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=U_(),this._integrationMaterial=O_());let e=this._cubeSize,n=t.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/op);for(let a=0;a<=n;a++){let o=i.lodToRoughness(a,n);if(a>n-D_)r.roughness.value=o,this._cubeMapGenerator.render(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(ap*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._cubeMapGenerator.render(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=k_());let n=this._blurMaterial,s=n.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(t,0,n),s.envMap.value=t.texture,this._cubeMapGenerator.render(r,0,n)}};function U_(){return gr("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${ap}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function O_(){return gr("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:op}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function k_(){return gr("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${L_}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function B_(i){let t=new WeakMap,e=new WeakMap,n=null;function s(d,f=!1){return d==null?null:f?a(d):r(d)}function r(d){if(d&&d.isTexture){let f=d.mapping;if(f===_a||f===va)if(t.has(d)){let m=t.get(d).texture;return o(m,d.mapping)}else{let m=d.image;if(m&&m.height>0){let x=new Ra(m.height);return x.fromEquirectangularTexture(i,d),t.set(d,x),d.addEventListener("dispose",c),o(x.texture,d.mapping)}else return null}}return d}function a(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let f=d.mapping,m=f===_a||f===va,x=f===Gi||f===rs;if(m||x){let p=e.get(d),g=p!==void 0?p.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==g)return n===null&&(n=new ec(i)),p=m?n.fromEquirectangular(d,p):n.fromCubemap(d,p),p.texture.pmremVersion=d.pmremVersion,e.set(d,p),p.texture;if(p!==void 0)return p.texture;{let v=d.image;return m&&v&&v.height>0||x&&v&&l(v)?(n===null&&(n=new ec(i)),p=m?n.fromEquirectangular(d):n.fromCubemap(d),p.texture.pmremVersion=d.pmremVersion,e.set(d,p),d.addEventListener("dispose",u),p.texture):null}}}return d}function o(d,f){return f===_a?d.mapping=Gi:f===va&&(d.mapping=rs),d}function l(d){let f=0,m=6;for(let x=0;x<m;x++)d[x]!==void 0&&f++;return f===m}function c(d){let f=d.target;f.removeEventListener("dispose",c);let m=t.get(f);m!==void 0&&(t.delete(f),m.dispose())}function u(d){let f=d.target;f.removeEventListener("dispose",u);let m=e.get(f);m!==void 0&&(e.delete(f),m.dispose())}function h(){t=new WeakMap,e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:h}}function z_(i){let t={};function e(n){if(t[n]!==void 0)return t[n];let s=i.getExtension(n);return t[n]=s,s}return{has:function(n){return e(n)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(n){let s=e(n);return s===null&&yi("WebGLRenderer: "+n+" extension not supported."),s}}}function V_(i,t,e,n){let s={},r=new WeakMap,a=new FinalizationRegistry(m=>delete s[m]);function o(m){l(m.target)}function l(m){m.index!==null&&t.remove(m.index);for(let p in m.attributes)t.remove(m.attributes[p]);m.removeEventListener("dispose",o),delete s[m.id],a.unregister(m);let x=r.get(m);x&&(t.remove(x),r.delete(m)),n.releaseStatesOfGeometry(m),m.isInstancedBufferGeometry===!0&&delete m._maxInstanceCount,e.memory.geometries--}function c(m,x){return s[x.id]!==void 0||(x.addEventListener("dispose",o),s[x.id]=new WeakRef(x),a.register(x,x.id,x),e.memory.geometries++),x}function u(m){let x=m.attributes;for(let p in x)t.update(x[p],i.ARRAY_BUFFER)}function h(m){let x=m.index,p=m.attributes.position,g=0;if(p===void 0)return;let v=x!==null?x.count:p.count-1,M=p.count>=65535?Zr:$r,y=new M(Math.ceil(v/3)*6,1),S=y.array;if(x!==null){let _=x.array;g=x.version;for(let b=0,C=0;b<v;b+=3){let T=_[b+0],I=_[b+1],N=_[b+2];S[C++]=T,S[C++]=I,S[C++]=I,S[C++]=N,S[C++]=N,S[C++]=T}}else{g=p.version;for(let _=0,b=0;_<v;_+=3){let C=_+0,T=_+1,I=_+2;S[b++]=C,S[b++]=T,S[b++]=T,S[b++]=I,S[b++]=I,S[b++]=C}}y.version=g;let w=r.get(m);w&&t.remove(w),r.set(m,y)}function d(m){let x=r.get(m);if(x){let p=m.index;p!==null&&x.version<p.version&&h(m)}else h(m);return r.get(m)}function f(){for(let m in s){let x=s[m].deref();x!==void 0&&l(x)}}return{get:c,update:u,getWireframeAttribute:d,dispose:f}}function G_(i,t,e){let n;function s(h){n=h}let r,a;function o(h){r=h.type,a=h.bytesPerElement}function l(h,d){i.drawElements(n,d,r,h*a),e.update(d,n,1)}function c(h,d,f){f!==0&&(i.drawElementsInstanced(n,d,r,h*a,f),e.update(d,n,f))}function u(h,d,f){if(f===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,d,0,r,h,0,f);let x=0;for(let p=0;p<f;p++)x+=d[p];e.update(x,n,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=u}function H_(i){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(e.calls++,a){case i.TRIANGLES:e.triangles+=o*(r/3);break;case i.LINES:e.lines+=o*(r/2);break;case i.LINE_STRIP:e.lines+=o*(r-1);break;case i.LINE_LOOP:e.lines+=o*r;break;case i.POINTS:e.points+=o*r;break;default:Ht("WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:n}}function W_(i,t,e){let n=new WeakMap,s=new Ie;function r(a,o,l){let c=a.morphTargetInfluences,u=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,h=u!==void 0?u.length:0,d=n.get(o);if(d===void 0||d.count!==h){let C=function(){_.dispose(),n.delete(o),o.removeEventListener("dispose",C)};d!==void 0&&d.texture.dispose();let f=o.morphAttributes.position!==void 0,m=o.morphAttributes.normal!==void 0,x=o.morphAttributes.color!==void 0,p=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],v=o.morphAttributes.color||[],M=0;f===!0&&(M=1),m===!0&&(M=2),x===!0&&(M=3);let y=o.attributes.position.count*M,S=1;y>t.maxTextureSize&&(S=Math.ceil(y/t.maxTextureSize),y=t.maxTextureSize);let w=new Float32Array(y*S*4*h),_=new Xr(w,y,S,h);_.type=An,_.needsUpdate=!0;let b=M*4;for(let T=0;T<h;T++){let I=p[T],N=g[T],F=v[T],G=y*S*4*T;for(let Y=0;Y<I.count;Y++){let K=Y*b;f===!0&&(s.fromBufferAttribute(I,Y),w[G+K+0]=s.x,w[G+K+1]=s.y,w[G+K+2]=s.z,w[G+K+3]=0),m===!0&&(s.fromBufferAttribute(N,Y),w[G+K+4]=s.x,w[G+K+5]=s.y,w[G+K+6]=s.z,w[G+K+7]=0),x===!0&&(s.fromBufferAttribute(F,Y),w[G+K+8]=s.x,w[G+K+9]=s.y,w[G+K+10]=s.z,w[G+K+11]=F.itemSize===4?s.w:1)}}d={count:h,texture:_,size:new wt(y,S)},n.set(o,d),o.addEventListener("dispose",C)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",a.morphTexture,e);else{let f=0;for(let x=0;x<c.length;x++)f+=c[x];let m=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(i,"morphTargetBaseInfluence",m),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",d.texture,e),l.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}return{update:r}}function X_(i,t,e,n,s){let r=new WeakMap;function a(c){let u=s.render.frame,h=c.geometry,d=t.get(c,h);if(r.get(d)!==u&&(t.update(d),r.set(d,u)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==u&&(e.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,u))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==u&&(f.update(),r.set(f,u))}return d}function o(){r=new WeakMap}function l(c){let u=c.target;u.removeEventListener("dispose",l),n.releaseStatesOfObject(u),e.remove(u.instanceMatrix),u.instanceColor!==null&&e.remove(u.instanceColor)}return{update:a,dispose:o}}var q_={[Lh]:"LINEAR_TONE_MAPPING",[Dh]:"REINHARD_TONE_MAPPING",[Nh]:"CINEON_TONE_MAPPING",[Fh]:"ACES_FILMIC_TONE_MAPPING",[Oh]:"AGX_TONE_MAPPING",[kh]:"NEUTRAL_TONE_MAPPING",[Uh]:"CUSTOM_TONE_MAPPING"};function Y_(i,t,e,n,s,r){let a=new wn(t,e,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,u=new Se;u.setAttribute("position",new Me([-1,3,0,-1,-1,0,3,-1,0],3)),u.setAttribute("uv",new Me([0,2,0,0,2,0],2));let h=new Zo({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),d=new se(u,h),f=new ga(-1,1,1,-1,0,1),m=null,x=null,p=!1,g,v=null,M=[],y=!1,S=performance.now();this.setSize=function(w,_){a.setSize(w,_),o!==null&&o.setSize(w,_),l!==null&&l.setSize(w,_);for(let b=0;b<M.length;b++){let C=M[b];C.setSize&&C.setSize(w,_)}},this.setEffects=function(w){M=w,y=M.length>0&&M[0].isRenderPass===!0;let _=a.width,b=a.height;M.length>0&&o===null&&(o=new wn(_,b,{type:li,depthBuffer:!1,stencilBuffer:!1}),l=new wn(_,b,{type:li,depthBuffer:!1,stencilBuffer:!1}));let C=s===!0&&M.some(T=>T.needsDepthTexture===!0);C!==(a.depthTexture!==null)&&(C===!0&&c===null&&(c=new zi(_,b),r===!0&&(c.format=Ai,c.type=ws)),a.dispose(),a.depthTexture=C?c:null,a.resolveDepthBuffer=C,a.storeMultisampledDepthBuffer=C);for(let T=0;T<M.length;T++){let I=M[T];I.setSize&&I.setSize(_,b),C&&I.needsDepthTexture===!0&&I.setDepthTexture&&I.setDepthTexture(c)}},this.begin=function(w,_){if(p||w.toneMapping===wi&&M.length===0)return!1;if(v=_,_!==null){let b=_.width,C=_.height;(a.width!==b||a.height!==C)&&this.setSize(b,C)}return y===!1&&w.setRenderTarget(a),g=w.toneMapping,w.toneMapping=wi,!0},this.hasRenderPass=function(){return y},this.end=function(w){w.toneMapping=g,p=!0;let _=performance.now(),b=(_-S)/1e3;S=_;let C=a,T=o;for(let I=0;I<M.length;I++){let N=M[I];N.enabled!==!1&&(N.render(w,T,C,b),N.needsSwap!==!1&&(C=T,T=T===o?l:o))}if(m!==w.outputColorSpace||x!==w.toneMapping){m=w.outputColorSpace,x=w.toneMapping,h.defines={},ue.getTransfer(m)===be&&(h.defines.SRGB_TRANSFER="");let I=q_[x];I&&(h.defines[I]=""),h.needsUpdate=!0}h.uniforms.tDiffuse.value=C.texture,w.setRenderTarget(v),w.render(d,f),v=null,p=!1},this.isCompositing=function(){return p},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),u.dispose(),h.dispose()}}var lp=new an,cp=new zi(1,1),hp=new Qr(1),up=new Xr,dp=new Bo,fp=new Kr,Vf=[],Gf=[],Hf=new Float32Array(16),Wf=new Float32Array(9),Xf=new Float32Array(4);function xr(i,t,e){let n=i[0];if(n<=0||n>0)return i;let s=t*e,r=Vf[s];if(r===void 0&&(r=new Float32Array(s),Vf[s]=r),t!==0){n.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,i[a].toArray(r,o)}return r}function Ke(i,t){if(i.length!==t.length)return!1;for(let e=0,n=i.length;e<n;e++)if(i[e]!==t[e])return!1;return!0}function je(i,t){for(let e=0,n=t.length;e<n;e++)i[e]=t[e]}function ic(i,t){let e=Gf[t];e===void 0&&(e=new Int32Array(t),Gf[t]=e);for(let n=0;n!==t;++n)e[n]=i.allocateTextureUnit();return e}function $_(i,t){let e=this.cache;e[0]!==t&&(i.uniform1f(this.addr,t),e[0]=t)}function Z_(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ke(e,t))return;i.uniform2fv(this.addr,t),je(e,t)}}function J_(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(i.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(Ke(e,t))return;i.uniform3fv(this.addr,t),je(e,t)}}function K_(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ke(e,t))return;i.uniform4fv(this.addr,t),je(e,t)}}function j_(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Ke(e,t))return;i.uniformMatrix2fv(this.addr,!1,t),je(e,t)}else{if(Ke(e,n))return;Xf.set(n),i.uniformMatrix2fv(this.addr,!1,Xf),je(e,n)}}function Q_(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Ke(e,t))return;i.uniformMatrix3fv(this.addr,!1,t),je(e,t)}else{if(Ke(e,n))return;Wf.set(n),i.uniformMatrix3fv(this.addr,!1,Wf),je(e,n)}}function tv(i,t){let e=this.cache,n=t.elements;if(n===void 0){if(Ke(e,t))return;i.uniformMatrix4fv(this.addr,!1,t),je(e,t)}else{if(Ke(e,n))return;Hf.set(n),i.uniformMatrix4fv(this.addr,!1,Hf),je(e,n)}}function ev(i,t){let e=this.cache;t=Number(t),e[0]!==t&&(i.uniform1i(this.addr,t),e[0]=t)}function nv(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ke(e,t))return;i.uniform2iv(this.addr,t),je(e,t)}}function iv(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Ke(e,t))return;i.uniform3iv(this.addr,t),je(e,t)}}function sv(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ke(e,t))return;i.uniform4iv(this.addr,t),je(e,t)}}function rv(i,t){let e=this.cache;e[0]!==t&&(i.uniform1ui(this.addr,t),e[0]=t)}function av(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Ke(e,t))return;i.uniform2uiv(this.addr,t),je(e,t)}}function ov(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Ke(e,t))return;i.uniform3uiv(this.addr,t),je(e,t)}}function lv(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Ke(e,t))return;i.uniform4uiv(this.addr,t),je(e,t)}}function sc(i){return i.version===0&&(i.compareFunction=Jh,i.needsUpdate=!0),i}function cv(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?r=sc(cp):r=lp,e.setTexture2D(t||r,s)}function hv(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture3D(t||dp,s)}function uv(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_CUBE_SHADOW?r=sc(hp):r=fp,e.setTextureCube(t||r,s)}function dv(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture2DArray(t||up,s)}function fv(i){switch(i){case 5126:return $_;case 35664:return Z_;case 35665:return J_;case 35666:return K_;case 35674:return j_;case 35675:return Q_;case 35676:return tv;case 5124:case 35670:return ev;case 35667:case 35671:return nv;case 35668:case 35672:return iv;case 35669:case 35673:return sv;case 5125:return rv;case 36294:return av;case 36295:return ov;case 36296:return lv;case 35678:case 36198:case 36298:case 36306:case 35682:return cv;case 35679:case 36299:case 36307:return hv;case 35680:case 36300:case 36308:case 36293:return uv;case 36289:case 36303:case 36311:case 36292:return dv}}function pv(i,t){i.uniform1fv(this.addr,t)}function mv(i,t){let e=xr(t,this.size,2);i.uniform2fv(this.addr,e)}function gv(i,t){let e=xr(t,this.size,3);i.uniform3fv(this.addr,e)}function xv(i,t){let e=xr(t,this.size,4);i.uniform4fv(this.addr,e)}function _v(i,t){let e=xr(t,this.size,4);i.uniformMatrix2fv(this.addr,!1,e)}function vv(i,t){let e=xr(t,this.size,9);i.uniformMatrix3fv(this.addr,!1,e)}function yv(i,t){let e=xr(t,this.size,16);i.uniformMatrix4fv(this.addr,!1,e)}function bv(i,t){i.uniform1iv(this.addr,t)}function Mv(i,t){i.uniform2iv(this.addr,t)}function Sv(i,t){i.uniform3iv(this.addr,t)}function wv(i,t){i.uniform4iv(this.addr,t)}function Av(i,t){i.uniform1uiv(this.addr,t)}function Tv(i,t){i.uniform2uiv(this.addr,t)}function Ev(i,t){i.uniform3uiv(this.addr,t)}function Rv(i,t){i.uniform4uiv(this.addr,t)}function Cv(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);Ke(n,r)||(i.uniform1iv(this.addr,r),je(n,r));let a;this.type===i.SAMPLER_2D_SHADOW?a=sc(cp):a=lp;for(let o=0;o!==s;++o)e.setTexture2D(t[o]||a,r[o])}function Pv(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);Ke(n,r)||(i.uniform1iv(this.addr,r),je(n,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||dp,r[a])}function Iv(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);Ke(n,r)||(i.uniform1iv(this.addr,r),je(n,r));let a;this.type===i.SAMPLER_CUBE_SHADOW?a=sc(hp):a=fp;for(let o=0;o!==s;++o)e.setTextureCube(t[o]||a,r[o])}function Lv(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);Ke(n,r)||(i.uniform1iv(this.addr,r),je(n,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||up,r[a])}function Dv(i){switch(i){case 5126:return pv;case 35664:return mv;case 35665:return gv;case 35666:return xv;case 35674:return _v;case 35675:return vv;case 35676:return yv;case 5124:case 35670:return bv;case 35667:case 35671:return Mv;case 35668:case 35672:return Sv;case 35669:case 35673:return wv;case 5125:return Av;case 36294:return Tv;case 36295:return Ev;case 36296:return Rv;case 35678:case 36198:case 36298:case 36306:case 35682:return Cv;case 35679:case 36299:case 36307:return Pv;case 35680:case 36300:case 36308:case 36293:return Iv;case 36289:case 36303:case 36311:case 36292:return Lv}}var pu=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=fv(e.type)}},mu=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=Dv(e.type)}},gu=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(t,e[o.id],n)}}},uu=/(\w+)(\])?(\[|\.)?/g;function qf(i,t){i.seq.push(t),i.map[t.id]=t}function Nv(i,t,e){let n=i.name,s=n.length;for(uu.lastIndex=0;;){let r=uu.exec(n),a=uu.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){qf(e,c===void 0?new pu(o,i,t):new mu(o,i,t));break}else{let h=e.map[o];h===void 0&&(h=new gu(o),qf(e,h)),e=h}}}var mr=class{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);Nv(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(t,e,n,s){let r=this.map[e];r!==void 0&&r.setValue(t,n,s)}setOptional(t,e,n){let s=e[n];s!==void 0&&this.setValue(t,n,s)}static upload(t,e,n,s){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,s)}}static seqWithValue(t,e){let n=[];for(let s=0,r=t.length;s!==r;++s){let a=t[s];a.id in e&&n.push(a)}return n}};function Yf(i,t,e){let n=i.createShader(t);return i.shaderSource(n,e),i.compileShader(n),n}var Fv=37297,Uv=0;function Ov(i,t){let e=i.split(`
`),n=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){let o=a+1;n.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return n.join(`
`)}var $f=new Zt;function kv(i){ue._getMatrix($f,ue.workingColorSpace,i);let t=`mat3( ${$f.elements.map(e=>e.toFixed(4))} )`;switch(ue.getTransfer(i)){case Wr:return[t,"LinearTransferOETF"];case be:return[t,"sRGBTransferOETF"];default:return Wt("WebGLProgram: Unsupported color space: ",i),[t,"LinearTransferOETF"]}}function Zf(i,t,e){let n=i.getShaderParameter(t,i.COMPILE_STATUS),r=(i.getShaderInfoLog(t)||"").trim();if(n&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+Ov(i.getShaderSource(t),o)}else return r}function Bv(i,t){let e=kv(t);return[`vec4 ${i}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var zv={[Lh]:"Linear",[Dh]:"Reinhard",[Nh]:"Cineon",[Fh]:"ACESFilmic",[Oh]:"AgX",[kh]:"Neutral",[Uh]:"Custom"};function Vv(i,t){let e=zv[t];return e===void 0?(Wt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var jl=new R;function Gv(){ue.getLuminanceCoefficients(jl);let i=jl.x.toFixed(4),t=jl.y.toFixed(4),e=jl.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Hv(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ea).join(`
`)}function Wv(i){let t=[];for(let e in i){let n=i[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function Xv(i,t){let e={},n=i.getProgramParameter(t,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(t,s),a=r.name,o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:i.getAttribLocation(t,a),locationSize:o}}return e}function Ea(i){return i!==""}function Jf(i,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Kf(i,t){return i.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var qv=/^[ \t]*#include +<([\w\d./]+)>/gm;function xu(i){return i.replace(qv,Yv)}function Yv(i,t){let e=ne[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return xu(e)}var $v=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function jf(i){return i.replace($v,Zv)}function Zv(i,t,e,n){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Qf(i){let t=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?t+=`
#define HIGH_PRECISION`:i.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var Jv={[bs]:"SHADOWMAP_TYPE_PCF",[ur]:"SHADOWMAP_TYPE_VSM"};function Kv(i){return Jv[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var jv={[rs]:"ENVMAP_MODE_REFRACTION"};function Qv(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":jv[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var ty={[hl]:"ENVMAP_BLENDING_MULTIPLY",[ff]:"ENVMAP_BLENDING_MIX",[pf]:"ENVMAP_BLENDING_ADD"};function ey(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":ty[i.combine]||"ENVMAP_BLENDING_NONE"}function ny(i,t,e,n){let s=i.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=Kv(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",u=Qv(e),h=ey(e),d=Hv(e),f=Wv(r),m=s.createProgram(),x,p,g=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(x=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(Ea).join(`
`),x.length>0&&(x+=`
`),p=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(Ea).join(`
`),p.length>0&&(p+=`
`)):(x=[Qf(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+u:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Ea).join(`
`),p=[Qf(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+u:"",e.envMap?"#define "+h:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==wi?"#define TONE_MAPPING":"",e.toneMapping!==wi?ne.tonemapping_pars_fragment:"",e.toneMapping!==wi?Vv("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",ne.colorspace_pars_fragment,Bv("linearToOutputTexel",e.outputColorSpace),Gv(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Ea).join(`
`)),a=xu(a),a=Jf(a,e),a=Kf(a,e),o=xu(o),o=Jf(o,e),o=Kf(o,e),a=jf(a),o=jf(o),e.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,x=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,p=["#define varying in",e.glslVersion===jh?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===jh?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let v=g+x+a,M=g+p+o,y=Yf(s,s.VERTEX_SHADER,v),S=Yf(s,s.FRAGMENT_SHADER,M);s.attachShader(m,y),s.attachShader(m,S),e.index0AttributeName!==void 0?s.bindAttribLocation(m,0,e.index0AttributeName):e.hasPositionAttribute===!0&&s.bindAttribLocation(m,0,"position"),s.linkProgram(m);function w(T){if(i.debug.checkShaderErrors){let I=s.getProgramInfoLog(m)||"",N=s.getShaderInfoLog(y)||"",F=s.getShaderInfoLog(S)||"",G=I.trim(),Y=N.trim(),K=F.trim(),X=!0,j=!0;if(s.getProgramParameter(m,s.LINK_STATUS)===!1)if(X=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,m,y,S);else{let Z=Zf(s,y,"vertex"),O=Zf(s,S,"fragment");Ht("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(m,s.VALIDATE_STATUS)+`

Material Name: `+T.name+`
Material Type: `+T.type+`

Program Info Log: `+G+`
`+Z+`
`+O)}else G!==""?Wt("WebGLProgram: Program Info Log:",G):(Y===""||K==="")&&(j=!1);j&&(T.diagnostics={runnable:X,programLog:G,vertexShader:{log:Y,prefix:x},fragmentShader:{log:K,prefix:p}})}s.deleteShader(y),s.deleteShader(S),_=new mr(s,m),b=Xv(s,m)}let _;this.getUniforms=function(){return _===void 0&&w(this),_};let b;this.getAttributes=function(){return b===void 0&&w(this),b};let C=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return C===!1&&(C=s.getProgramParameter(m,Fv)),C},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(m),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=Uv++,this.cacheKey=t,this.usedTimes=1,this.program=m,this.vertexShader=y,this.fragmentShader=S,this}var iy=0,_u=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,n){let s=this._getShaderCacheForMaterial(t);return s.has(e)===!1&&(s.add(e),e.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);return n===void 0&&(n=new vu(t),e.set(t,n)),n}},vu=class{constructor(t){this.id=iy++,this.code=t,this.usedTimes=0}};function sy(i){return i===as||i===wa||i===Aa}function ry(i,t,e,n,s,r){let a=new qr,o=new _u,l=new Set,c=[],u=new Map,h=n.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(_){return l.add(_),_===0?"uv":`uv${_}`}function m(_,b,C,T,I,N){let F=T.fog,G=I.geometry,Y=_.isMeshStandardMaterial||_.isMeshLambertMaterial||_.isMeshPhongMaterial?T.environment:null,K=_.isMeshStandardMaterial||_.isMeshLambertMaterial&&!_.envMap||_.isMeshPhongMaterial&&!_.envMap,X=t.get(_.envMap||Y,K),j=d[_.type],Z=n.precision;_.precision!==null&&(Z=n.getMaxPrecision(_.precision),Z!==_.precision&&Wt("WebGLProgram.getParameters:",_.precision,"not supported, using",Z,"instead."));let O=G.morphAttributes.position||G.morphAttributes.normal||G.morphAttributes.color,k=O!==void 0?O.length:0,V=0;G.morphAttributes.position!==void 0&&(V=1),G.morphAttributes.normal!==void 0&&(V=2),G.morphAttributes.color!==void 0&&(V=3);let st,H,rt,ct;if(j){let Mt=Ei[j];st=Mt.vertexShader,H=Mt.fragmentShader}else{st=_.vertexShader,H=_.fragmentShader;let Mt=o.getVertexShaderStage(_),Qt=o.getFragmentShaderStage(_);o.update(_,Mt,Qt),rt=Mt.id,ct=Qt.id}let xt=i.getRenderTarget(),ht=i.state.buffers.depth.getReversed(),Nt=I.isInstancedMesh===!0,Re=I.isBatchedMesh===!0,zt=!!_.map,pe=!!_.matcap,Ae=!!X,ee=Ae&&X.isPMREMTexture===!0,de=!!_.aoMap,we=!!_.lightMap,bn=!!_.bumpMap&&_.wireframe===!1,Ce=!!_.normalMap,We=!!_.displacementMap,Ge=!!_.emissiveMap,en=!!_.metalnessMap,En=!!_.roughnessMap,Bt=_.anisotropy>0,L=_.clearcoat>0,xe=_.diffuseRoughness>0,ye=_.dispersion>0,Te=_.retroreflectivity>0,gt=_.iridescence>0,Fe=_.sheen>0,kt=_.transmission>0,qt=Bt&&!!_.anisotropyMap,P=L&&!!_.clearcoatMap,A=L&&!!_.clearcoatNormalMap,W=L&&!!_.clearcoatRoughnessMap,at=xe&&!!_.diffuseRoughnessMap,it=gt&&!!_.iridescenceMap,ft=gt&&!!_.iridescenceThicknessMap,pt=Fe&&!!_.sheenColorMap,tt=Fe&&!!_.sheenRoughnessMap,et=!!_.specularMap,mt=!!_.specularColorMap,Rt=!!_.specularIntensityMap,D=kt&&!!_.transmissionMap,Q=kt&&!!_.thicknessMap,ot=!!_.gradientMap,dt=!!_.alphaMap,_t=_.alphaTest>0,St=!!_.alphaHash,Vt=!!_.extensions,lt=wi;_.toneMapped&&(xt===null||xt.isXRRenderTarget===!0)&&(lt=i.toneMapping);let jt=ee?X.isCompressedCubeTexture?X.image[0].mipmaps:X.mipmaps:null,Ct={shaderID:j,shaderType:_.type,shaderName:_.name,vertexShader:st,fragmentShader:H,defines:_.defines,customVertexShaderID:rt,customFragmentShaderID:ct,isRawShaderMaterial:_.isRawShaderMaterial===!0,glslVersion:_.glslVersion,precision:Z,batching:Re,batchingColor:Re&&I._colorsTexture!==null,instancing:Nt,instancingColor:Nt&&I.instanceColor!==null,instancingMorph:Nt&&I.morphTexture!==null,outputColorSpace:xt===null?i.outputColorSpace:xt.isXRRenderTarget===!0?xt.texture.colorSpace:ue.workingColorSpace,alphaToCoverage:!!_.alphaToCoverage,map:zt,matcap:pe,envMap:Ae,envMapMode:Ae&&X.mapping,envMapPMREM:ee,envMapMaxLod:ee?jt.length-1:null,envMapSize:ee?jt[0].width:null,aoMap:de,lightMap:we,bumpMap:bn,normalMap:Ce,displacementMap:We,emissiveMap:Ge,normalMapObjectSpace:Ce&&_.normalMapType===xf,normalMapTangentSpace:Ce&&_.normalMapType===Zl,packedNormalMap:Ce&&_.normalMapType===Zl&&sy(_.normalMap.format),metalnessMap:en,roughnessMap:En,anisotropy:Bt,anisotropyMap:qt,clearcoat:L,clearcoatMap:P,clearcoatNormalMap:A,clearcoatRoughnessMap:W,diffuseRoughness:xe,diffuseRoughnessMap:at,dispersion:ye,retroreflection:Te,iridescence:gt,iridescenceMap:it,iridescenceThicknessMap:ft,sheen:Fe,sheenColorMap:pt,sheenRoughnessMap:tt,specularMap:et,specularColorMap:mt,specularIntensityMap:Rt,transmission:kt,transmissionMap:D,thicknessMap:Q,gradientMap:ot,opaque:_.transparent===!1&&_.blending===dr&&_.alphaToCoverage===!1,alphaMap:dt,alphaTest:_t,alphaHash:St,combine:_.combine,mapUv:zt&&f(_.map.channel),aoMapUv:de&&f(_.aoMap.channel),lightMapUv:we&&f(_.lightMap.channel),bumpMapUv:bn&&f(_.bumpMap.channel),normalMapUv:Ce&&f(_.normalMap.channel),displacementMapUv:We&&f(_.displacementMap.channel),emissiveMapUv:Ge&&f(_.emissiveMap.channel),metalnessMapUv:en&&f(_.metalnessMap.channel),roughnessMapUv:En&&f(_.roughnessMap.channel),anisotropyMapUv:qt&&f(_.anisotropyMap.channel),clearcoatMapUv:P&&f(_.clearcoatMap.channel),clearcoatNormalMapUv:A&&f(_.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:W&&f(_.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:at&&f(_.diffuseRoughnessMap.channel),iridescenceMapUv:it&&f(_.iridescenceMap.channel),iridescenceThicknessMapUv:ft&&f(_.iridescenceThicknessMap.channel),sheenColorMapUv:pt&&f(_.sheenColorMap.channel),sheenRoughnessMapUv:tt&&f(_.sheenRoughnessMap.channel),specularMapUv:et&&f(_.specularMap.channel),specularColorMapUv:mt&&f(_.specularColorMap.channel),specularIntensityMapUv:Rt&&f(_.specularIntensityMap.channel),transmissionMapUv:D&&f(_.transmissionMap.channel),thicknessMapUv:Q&&f(_.thicknessMap.channel),alphaMapUv:dt&&f(_.alphaMap.channel),vertexTangents:!!G.attributes.tangent&&(Ce||Bt),vertexNormals:!!G.attributes.normal,vertexColors:_.vertexColors,vertexAlphas:_.vertexColors===!0&&!!G.attributes.color&&G.attributes.color.itemSize===4,pointsUvs:I.isPoints===!0&&!!G.attributes.uv&&(zt||dt),fog:!!F,useFog:_.fog===!0,fogExp2:!!F&&F.isFogExp2,flatShading:_.wireframe===!1&&(_.flatShading===!0||G.attributes.normal===void 0&&Ce===!1&&(_.isMeshLambertMaterial||_.isMeshPhongMaterial||_.isMeshStandardMaterial||_.isMeshPhysicalMaterial)),sizeAttenuation:_.sizeAttenuation===!0,logarithmicDepthBuffer:h,reversedDepthBuffer:ht,skinning:I.isSkinnedMesh===!0,hasPositionAttribute:G.attributes.position!==void 0,morphTargets:G.morphAttributes.position!==void 0,morphNormals:G.morphAttributes.normal!==void 0,morphColors:G.morphAttributes.color!==void 0,morphTargetsCount:k,morphTextureStride:V,numSunLights:b.sun.length,numDirLights:b.directional.length,numPointLights:b.point.length,numSpotLights:b.spot.length,numSpotLightMaps:b.spotLightMap.length,numRectAreaLights:b.rectArea.length,numHemiLights:b.hemi.length,numSunLightShadows:b.sunShadowMap.length,numDirLightShadows:b.directionalShadowMap.length,numPointLightShadows:b.pointShadowMap.length,numSpotLightShadows:b.spotShadowMap.length,numSpotLightShadowsWithMaps:b.numSpotLightShadowsWithMaps,numLightProbeGrids:N.filter(Mt=>Mt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:_.dithering,shadowMapEnabled:i.shadowMap.enabled&&C.length>0,shadowMapType:i.shadowMap.type,toneMapping:lt,decodeVideoTexture:zt&&_.map.isVideoTexture===!0&&ue.getTransfer(_.map.colorSpace)===be,decodeVideoTextureEmissive:Ge&&_.emissiveMap.isVideoTexture===!0&&ue.getTransfer(_.emissiveMap.colorSpace)===be,premultipliedAlpha:_.premultipliedAlpha,doubleSided:_.side===Be,flipSided:_.side===dn,useDepthPacking:_.depthPacking>=0,depthPacking:_.depthPacking||0,index0AttributeName:_.index0AttributeName,extensionClipCullDistance:Vt&&_.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Vt&&_.extensions.multiDraw===!0||Re)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:_.customProgramCacheKey()};return Ct.vertexUv1s=l.has(1),Ct.vertexUv2s=l.has(2),Ct.vertexUv3s=l.has(3),l.clear(),Ct}function x(_){let b=[];if(_.shaderID?b.push(_.shaderID):(b.push(_.customVertexShaderID),b.push(_.customFragmentShaderID)),_.defines!==void 0)for(let C in _.defines)b.push(C),b.push(_.defines[C]);return _.isRawShaderMaterial===!1&&(p(b,_),g(b,_)),b.push(_.customProgramCacheKey),b.join()}function p(_,b){_.push(b.precision),_.push(b.outputColorSpace),_.push(b.envMapMode),_.push(b.envMapPMREM),_.push(b.envMapMaxLod),_.push(b.envMapSize),_.push(b.mapUv),_.push(b.alphaMapUv),_.push(b.lightMapUv),_.push(b.aoMapUv),_.push(b.bumpMapUv),_.push(b.normalMapUv),_.push(b.displacementMapUv),_.push(b.emissiveMapUv),_.push(b.metalnessMapUv),_.push(b.roughnessMapUv),_.push(b.anisotropyMapUv),_.push(b.clearcoatMapUv),_.push(b.clearcoatNormalMapUv),_.push(b.clearcoatRoughnessMapUv),_.push(b.diffuseRoughnessMapUv),_.push(b.iridescenceMapUv),_.push(b.iridescenceThicknessMapUv),_.push(b.sheenColorMapUv),_.push(b.sheenRoughnessMapUv),_.push(b.specularMapUv),_.push(b.specularColorMapUv),_.push(b.specularIntensityMapUv),_.push(b.transmissionMapUv),_.push(b.thicknessMapUv),_.push(b.combine),_.push(b.fogExp2),_.push(b.sizeAttenuation),_.push(b.morphTargetsCount),_.push(b.numSunLights),_.push(b.numDirLights),_.push(b.numPointLights),_.push(b.numSpotLights),_.push(b.numSpotLightMaps),_.push(b.numHemiLights),_.push(b.numRectAreaLights),_.push(b.numSunLightShadows),_.push(b.numDirLightShadows),_.push(b.numPointLightShadows),_.push(b.numSpotLightShadows),_.push(b.numSpotLightShadowsWithMaps),_.push(b.numLightProbeGrids),_.push(b.shadowMapType),_.push(b.toneMapping),_.push(b.numClippingPlanes),_.push(b.numClipIntersection),_.push(b.depthPacking)}function g(_,b){a.disableAll(),b.instancing&&a.enable(0),b.instancingColor&&a.enable(1),b.instancingMorph&&a.enable(2),b.matcap&&a.enable(3),b.envMap&&a.enable(4),b.normalMapObjectSpace&&a.enable(5),b.normalMapTangentSpace&&a.enable(6),b.clearcoat&&a.enable(7),b.iridescence&&a.enable(8),b.alphaTest&&a.enable(9),b.vertexColors&&a.enable(10),b.vertexAlphas&&a.enable(11),b.vertexUv1s&&a.enable(12),b.vertexUv2s&&a.enable(13),b.vertexUv3s&&a.enable(14),b.vertexTangents&&a.enable(15),b.anisotropy&&a.enable(16),b.alphaHash&&a.enable(17),b.batching&&a.enable(18),b.dispersion&&a.enable(19),b.retroreflection&&a.enable(24),b.diffuseRoughness&&a.enable(25),b.batchingColor&&a.enable(20),b.gradientMap&&a.enable(21),b.packedNormalMap&&a.enable(22),b.vertexNormals&&a.enable(23),_.push(a.mask),a.disableAll(),b.fog&&a.enable(0),b.useFog&&a.enable(1),b.flatShading&&a.enable(2),b.logarithmicDepthBuffer&&a.enable(3),b.reversedDepthBuffer&&a.enable(4),b.skinning&&a.enable(5),b.morphTargets&&a.enable(6),b.morphNormals&&a.enable(7),b.morphColors&&a.enable(8),b.premultipliedAlpha&&a.enable(9),b.shadowMapEnabled&&a.enable(10),b.doubleSided&&a.enable(11),b.flipSided&&a.enable(12),b.useDepthPacking&&a.enable(13),b.dithering&&a.enable(14),b.transmission&&a.enable(15),b.sheen&&a.enable(16),b.opaque&&a.enable(17),b.pointsUvs&&a.enable(18),b.decodeVideoTexture&&a.enable(19),b.decodeVideoTextureEmissive&&a.enable(20),b.alphaToCoverage&&a.enable(21),b.numLightProbeGrids>0&&a.enable(22),b.hasPositionAttribute&&a.enable(23),_.push(a.mask)}function v(_){let b=d[_.type],C;if(b){let T=Ei[b];C=Nf.clone(T.uniforms)}else C=_.uniforms;return C}function M(_,b){let C=u.get(b);return C!==void 0?++C.usedTimes:(C=new ny(i,b,_,s),c.push(C),u.set(b,C)),C}function y(_){if(--_.usedTimes===0){let b=c.indexOf(_);c[b]=c[c.length-1],c.pop(),u.delete(_.cacheKey),_.destroy()}}function S(_){o.remove(_)}function w(){o.dispose()}return{getParameters:m,getProgramCacheKey:x,getUniforms:v,acquireProgram:M,releaseProgram:y,releaseShaderCache:S,programs:c,dispose:w}}function ay(){let i=new WeakMap;function t(a){return i.has(a)}function e(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,l){i.get(a)[o]=l}function r(){i=new WeakMap}return{has:t,get:e,remove:n,update:s,dispose:r}}function oy(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.material.id!==t.material.id?i.material.id-t.material.id:i.materialVariant!==t.materialVariant?i.materialVariant-t.materialVariant:i.z!==t.z?i.z-t.z:i.id-t.id}function tp(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.z!==t.z?t.z-i.z:i.id-t.id}function ep(){let i=[],t=0,e=[],n=[],s=[];function r(){t=0,e.length=0,n.length=0,s.length=0}function a(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function o(d,f,m,x,p,g){let v=i[t];return v===void 0?(v={id:d.id,object:d,geometry:f,material:m,materialVariant:a(d),groupOrder:x,renderOrder:d.renderOrder,z:p,group:g},i[t]=v):(v.id=d.id,v.object=d,v.geometry=f,v.material=m,v.materialVariant=a(d),v.groupOrder=x,v.renderOrder=d.renderOrder,v.z=p,v.group=g),t++,v}function l(d,f,m,x,p,g,v){v.reversedDepth===!0&&(p=-p);let M=o(d,f,m,x,p,g);m.transmission>0?n.push(M):m.transparent===!0?s.push(M):e.push(M)}function c(d,f,m,x,p,g){let v=o(d,f,m,x,p,g);m.transmission>0?n.unshift(v):m.transparent===!0?s.unshift(v):e.unshift(v)}function u(d,f){e.length>1&&e.sort(d||oy),n.length>1&&n.sort(f||tp),s.length>1&&s.sort(f||tp)}function h(){for(let d=t,f=i.length;d<f;d++){let m=i[d];if(m.id===null)break;m.id=null,m.object=null,m.geometry=null,m.material=null,m.group=null}}return{opaque:e,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:h,sort:u}}function ly(){let i=new WeakMap;function t(n,s){let r=i.get(n),a;return r===void 0?(a=new ep,i.set(n,[a])):s>=r.length?(a=new ep,r.push(a)):a=r[s],a}function e(){i=new WeakMap}return{get:t,dispose:e}}function cy(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new R,color:new Gt};break;case"SpotLight":e={position:new R,direction:new R,color:new Gt,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new R,color:new Gt,distance:0,decay:0};break;case"HemisphereLight":e={direction:new R,skyColor:new Gt,groundColor:new Gt};break;case"RectAreaLight":e={color:new Gt,position:new R,halfWidth:new R,halfHeight:new R};break}return i[t.id]=e,e}}}function hy(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new wt};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new wt};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new wt,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[t.id]=e,e}}}var uy=0;function dy(i,t){return(t.castShadow?2:0)-(i.castShadow?2:0)+(t.map?1:0)-(i.map?1:0)}function fy(i){let t=new cy,e=hy(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new R,r=new $t,a=new $t;function o(c){let u=0,h=0,d=0,f=0,m=0,x=0,p=0,g=0,v=0,M=0,y=0,S=0,w=0,_=0,b=0,C=0;c.sort(dy);for(let I=0,N=c.length;I<N;I++){let F=c[I],G=F.color,Y=F.intensity,K=F.distance,X=null;if(F.shadow&&F.shadow.map&&(F.shadow.map.texture.format===as?X=F.shadow.map.texture:X=F.shadow.map.depthTexture||F.shadow.map.texture),F.isAmbientLight)u+=G.r*Y,h+=G.g*Y,d+=G.b*Y;else if(F.isSunLight){let j=t.get(F);if(j.color.copy(F.color).multiplyScalar(F.intensity),F.castShadow){let Z=F.shadow,O=e.get(F);O.shadowIntensity=Z.intensity,O.shadowBias=Z.bias,O.shadowNormalBias=Z.normalBias,O.shadowRadius=Z.radius,O.shadowMapSize.copy(Z.mapSize).multiply(Z.getFrameExtents()),n.sunShadow[m]=O,n.sunShadowMap[m]=X;let k=Z.getViewportCount();for(let V=0;V<k;V++)n.sunShadowMatrix[x+V]=Z.getMatrix(V),n.sunShadowCascade[x+V]=Z._cascadeData[V];x+=k,m++}n.sun[f]=j,f++}else if(F.isDirectionalLight){let j=t.get(F);if(j.color.copy(F.color).multiplyScalar(F.intensity),F.castShadow){let Z=F.shadow,O=e.get(F);O.shadowIntensity=Z.intensity,O.shadowBias=Z.bias,O.shadowNormalBias=Z.normalBias,O.shadowRadius=Z.radius,O.shadowMapSize=Z.mapSize,n.directionalShadow[p]=O,n.directionalShadowMap[p]=X,n.directionalShadowMatrix[p]=F.shadow.matrix,S++}n.directional[p]=j,p++}else if(F.isSpotLight){let j=t.get(F);j.position.setFromMatrixPosition(F.matrixWorld),j.color.copy(G).multiplyScalar(Y),j.distance=K,j.coneCos=Math.cos(F.angle),j.penumbraCos=Math.cos(F.angle*(1-F.penumbra)),j.decay=F.decay,n.spot[v]=j;let Z=F.shadow;if(F.map&&(n.spotLightMap[b]=F.map,b++,Z.updateMatrices(F),F.castShadow&&C++),n.spotLightMatrix[v]=Z.matrix,F.castShadow){let O=e.get(F);O.shadowIntensity=Z.intensity,O.shadowBias=Z.bias,O.shadowNormalBias=Z.normalBias,O.shadowRadius=Z.radius,O.shadowMapSize=Z.mapSize,n.spotShadow[v]=O,n.spotShadowMap[v]=X,_++}v++}else if(F.isRectAreaLight){let j=t.get(F);j.color.copy(G).multiplyScalar(Y),j.halfWidth.set(F.width*.5,0,0),j.halfHeight.set(0,F.height*.5,0),n.rectArea[M]=j,M++}else if(F.isPointLight){let j=t.get(F);if(j.color.copy(F.color).multiplyScalar(F.intensity),j.distance=F.distance,j.decay=F.decay,F.castShadow){let Z=F.shadow,O=e.get(F);O.shadowIntensity=Z.intensity,O.shadowBias=Z.bias,O.shadowNormalBias=Z.normalBias,O.shadowRadius=Z.radius,O.shadowMapSize=Z.mapSize,O.shadowCameraNear=Z.camera.near,O.shadowCameraFar=Z.camera.far,n.pointShadow[g]=O,n.pointShadowMap[g]=X,n.pointShadowMatrix[g]=F.shadow.matrix,w++}n.point[g]=j,g++}else if(F.isHemisphereLight){let j=t.get(F);j.skyColor.copy(F.color).multiplyScalar(Y),j.groundColor.copy(F.groundColor).multiplyScalar(Y),n.hemi[y]=j,y++}}M>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=At.LTC_FLOAT_1,n.rectAreaLTC2=At.LTC_FLOAT_2):(n.rectAreaLTC1=At.LTC_HALF_1,n.rectAreaLTC2=At.LTC_HALF_2)),n.ambient[0]=u,n.ambient[1]=h,n.ambient[2]=d;let T=n.hash;(T.sunLength!==f||T.directionalLength!==p||T.pointLength!==g||T.spotLength!==v||T.rectAreaLength!==M||T.hemiLength!==y||T.numSunShadows!==m||T.numDirectionalShadows!==S||T.numPointShadows!==w||T.numSpotShadows!==_||T.numSpotMaps!==b)&&(n.sun.length=f,n.directional.length=p,n.spot.length=v,n.rectArea.length=M,n.point.length=g,n.hemi.length=y,n.sunShadow.length=m,n.sunShadowMap.length=m,n.sunShadowMatrix.length=x,n.sunShadowCascade.length=x,n.directionalShadow.length=S,n.directionalShadowMap.length=S,n.directionalShadowMatrix.length=S,n.pointShadow.length=w,n.pointShadowMap.length=w,n.pointShadowMatrix.length=w,n.spotShadow.length=_,n.spotShadowMap.length=_,n.spotLightMatrix.length=_+b-C,n.spotLightMap.length=b,n.numSpotLightShadowsWithMaps=C,T.sunLength=f,T.directionalLength=p,T.pointLength=g,T.spotLength=v,T.rectAreaLength=M,T.hemiLength=y,T.numSunShadows=m,T.numDirectionalShadows=S,T.numPointShadows=w,T.numSpotShadows=_,T.numSpotMaps=b,n.version=uy++)}function l(c,u){let h=0,d=0,f=0,m=0,x=0,p=0,g=u.matrixWorldInverse;for(let v=0,M=c.length;v<M;v++){let y=c[v];if(y.isSunLight){let S=n.sun[h];S.direction.setFromMatrixPosition(y.matrixWorld),S.direction.transformDirection(g),h++}else if(y.isDirectionalLight){let S=n.directional[d];S.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(g),d++}else if(y.isSpotLight){let S=n.spot[m];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(g),S.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(g),m++}else if(y.isRectAreaLight){let S=n.rectArea[x];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(g),a.identity(),r.copy(y.matrixWorld),r.premultiply(g),a.extractRotation(r),S.halfWidth.set(y.width*.5,0,0),S.halfHeight.set(0,y.height*.5,0),S.halfWidth.applyMatrix4(a),S.halfHeight.applyMatrix4(a),x++}else if(y.isPointLight){let S=n.point[f];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(g),f++}else if(y.isHemisphereLight){let S=n.hemi[p];S.direction.setFromMatrixPosition(y.matrixWorld),S.direction.transformDirection(g),p++}}}return{setup:o,setupView:l,state:n}}function np(i){let t=new fy(i),e=[],n=[],s=[];function r(h){u.camera=h,e.length=0,n.length=0,s.length=0}function a(h){h.isLightProbeGrid?s.push(h):e.push(h)}function o(h){n.push(h)}function l(){t.setup(e),s.sort((h,d)=>h.priority-d.priority||h.id-d.id)}function c(h){t.setupView(e,h)}let u={lightsArray:e,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:u,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function py(i){let t=new WeakMap;function e(s,r=0){let a=t.get(s),o;return a===void 0?(o=new np(i),t.set(s,[o])):r>=a.length?(o=new np(i),a.push(o)):o=a[r],o}function n(){t=new WeakMap}return{get:e,dispose:n}}var my=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,gy=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,xy=[new R(1,0,0),new R(-1,0,0),new R(0,1,0),new R(0,-1,0),new R(0,0,1),new R(0,0,-1)],_y=[new R(0,-1,0),new R(0,-1,0),new R(0,0,1),new R(0,0,-1),new R(0,-1,0),new R(0,-1,0)],ip=new $t,Ta=new R,du=new R;function vy(i,t,e){let n=new ts,s=new wt,r=new wt,a=new Ie,o=new or,l=new Jo,c={},u=e.maxTextureSize,h={[ss]:dn,[dn]:ss,[Be]:Be},d=new Ve({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new wt},radius:{value:4}},vertexShader:my,fragmentShader:gy}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let m=new Se;m.setAttribute("position",new ce(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new se(m,d),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=bs;let g=this.type;this.render=function(w,_,b){if(p.enabled===!1||p.autoUpdate===!1&&p.needsUpdate===!1||w.length===0)return;this.type===Yd&&(Wt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=bs);let C=i.getRenderTarget(),T=i.getActiveCubeFace(),I=i.getActiveMipmapLevel(),N=i.state;N.setBlending(Vi),N.buffers.depth.getReversed()===!0?N.buffers.color.setClear(0,0,0,0):N.buffers.color.setClear(1,1,1,1),N.buffers.depth.setTest(!0),N.setScissorTest(!1);let F=g!==this.type;F&&_.traverse(function(G){G.material&&(Array.isArray(G.material)?G.material.forEach(Y=>Y.needsUpdate=!0):G.material.needsUpdate=!0)});for(let G=0,Y=w.length;G<Y;G++){let K=w[G],X=K.shadow;if(X===void 0){Wt("WebGLShadowMap:",K,"has no shadow.");continue}if(X.autoUpdate===!1&&X.needsUpdate===!1)continue;s.copy(X.mapSize);let j=X.getFrameExtents();s.multiply(j),r.copy(X.mapSize),(s.x>u||s.y>u)&&(s.x>u&&(r.x=Math.floor(u/j.x),s.x=r.x*j.x,X.mapSize.x=r.x),s.y>u&&(r.y=Math.floor(u/j.y),s.y=r.y*j.y,X.mapSize.y=r.y));let Z=i.state.buffers.depth.getReversed();if(X.camera._reversedDepth=Z,X.map===null||F===!0){if(X.map!==null&&(X.map.depthTexture!==null&&(X.map.depthTexture.dispose(),X.map.depthTexture=null),X.map.dispose()),this.type===ur){if(K.isPointLight){Wt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}X.map=new wn(s.x,s.y,{format:as,type:li,minFilter:rn,magFilter:rn,generateMipmaps:!1}),X.map.texture.name=K.name+".shadowMap",X.map.depthTexture=new zi(s.x,s.y,An),X.map.depthTexture.name=K.name+".shadowMapDepth",X.map.depthTexture.format=bi,X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=Ne,X.map.depthTexture.magFilter=Ne}else K.isPointLight?(X.map=new Ra(s.x),X.map.depthTexture=new Qr(s.x,oi)):(X.map=new wn(s.x,s.y),X.map.depthTexture=new zi(s.x,s.y,oi)),X.map.depthTexture.name=K.name+".shadowMap",X.map.depthTexture.format=bi,this.type===bs?(X.map.depthTexture.compareFunction=Z?Zh:$h,X.map.depthTexture.minFilter=rn,X.map.depthTexture.magFilter=rn):(X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=Ne,X.map.depthTexture.magFilter=Ne);X.camera.updateProjectionMatrix()}X.map.isWebGLCubeRenderTarget!==!0&&(X.map.width!==s.x||X.map.height!==s.y)&&X.map.setSize(s.x,s.y);let O=X.map.isWebGLCubeRenderTarget?6:X.getViewportCount();K.isPointLight!==!0&&X.updateMatrices(K,b);let k=(X.camera.layers.mask&4294967294)!==0?X.camera.layers:b.layers;for(let V=0;V<O;V++){let st=X.getCamera(V);if(K.isPointLight){let H=X.camera,rt=X.matrix,ct=K.distance||H.far;ct!==H.far&&(H.far=ct,H.updateProjectionMatrix()),Ta.setFromMatrixPosition(K.matrixWorld),H.position.copy(Ta),du.copy(H.position),du.add(xy[V]),H.up.copy(_y[V]),H.lookAt(du),H.updateMatrixWorld(),rt.makeTranslation(-Ta.x,-Ta.y,-Ta.z),ip.multiplyMatrices(H.projectionMatrix,H.matrixWorldInverse),X._frustum.setFromProjectionMatrix(ip,H.coordinateSystem,H.reversedDepth)}if(X.map.isWebGLCubeRenderTarget)i.setRenderTarget(X.map,V),i.clear();else{V===0&&(i.setRenderTarget(X.map),i.clear());let H=X.getViewport(V);a.set(r.x*H.x,r.y*H.y,r.x*H.z,r.y*H.w),N.viewport(a)}n=X.getFrustum(V),y(_,b,st,K,k,this.type)}X.isPointLightShadow!==!0&&this.type===ur&&v(X,b),X.needsUpdate=!1}g=this.type,p.needsUpdate=!1,i.setRenderTarget(C,T,I)};function v(w,_){let b=t.update(x);d.defines.VSM_SAMPLES!==w.blurSamples&&(d.defines.VSM_SAMPLES=w.blurSamples,f.defines.VSM_SAMPLES=w.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),w.mapPass===null?w.mapPass=new wn(s.x,s.y,{format:as,type:li}):(w.mapPass.width!==w.map.width||w.mapPass.height!==w.map.height)&&w.mapPass.setSize(w.map.width,w.map.height),d.uniforms.shadow_pass.value=w.map.depthTexture,d.uniforms.resolution.value.set(w.map.width,w.map.height),d.uniforms.radius.value=w.radius,i.setRenderTarget(w.mapPass),i.clear(),i.renderBufferDirect(_,null,b,d,x,null),f.uniforms.shadow_pass.value=w.mapPass.texture,f.uniforms.resolution.value.set(w.map.width,w.map.height),f.uniforms.radius.value=w.radius,i.setRenderTarget(w.map),i.clear(),i.renderBufferDirect(_,null,b,f,x,null)}function M(w,_,b,C){let T=null,I=b.isPointLight===!0?w.customDistanceMaterial:w.customDepthMaterial;if(I!==void 0)T=I;else if(T=b.isPointLight===!0?l:o,i.localClippingEnabled&&_.clipShadows===!0&&Array.isArray(_.clippingPlanes)&&_.clippingPlanes.length!==0||_.displacementMap&&_.displacementScale!==0||_.alphaMap&&_.alphaTest>0||_.map&&_.alphaTest>0||_.alphaToCoverage===!0){let N=T.uuid,F=_.uuid,G=c[N];G===void 0&&(G={},c[N]=G);let Y=G[F];Y===void 0&&(Y=T.clone(),G[F]=Y,_.addEventListener("dispose",S)),T=Y}if(T.visible=_.visible,T.wireframe=_.wireframe,C===ur?T.side=_.shadowSide!==null?_.shadowSide:_.side:T.side=_.shadowSide!==null?_.shadowSide:h[_.side],T.alphaMap=_.alphaMap,T.alphaTest=_.alphaToCoverage===!0?.5:_.alphaTest,T.map=_.map,T.clipShadows=_.clipShadows,T.clippingPlanes=_.clippingPlanes,T.clipIntersection=_.clipIntersection,T.displacementMap=_.displacementMap,T.displacementScale=_.displacementScale,T.displacementBias=_.displacementBias,T.wireframeLinewidth=_.wireframeLinewidth,T.linewidth=_.linewidth,b.isPointLight===!0&&T.isMeshDistanceMaterial===!0){let N=i.properties.get(T);N.light=b}return T}function y(w,_,b,C,T,I){if(w.visible===!1)return;if(w.layers.test(T)&&(w.isMesh||w.isLine||w.isPoints)&&(w.castShadow||w.receiveShadow&&I===ur)&&(!w.frustumCulled||w.intersectsFrustum(n))){w.modelViewMatrix.multiplyMatrices(b.matrixWorldInverse,w.matrixWorld);let G=t.update(w),Y=w.material;if(Array.isArray(Y)){let K=G.groups;for(let X=0,j=K.length;X<j;X++){let Z=K[X],O=Y[Z.materialIndex];if(O&&O.visible){let k=M(w,O,C,I);w.onBeforeShadow(i,w,_,b,G,k,Z),i.renderBufferDirect(b,null,G,k,w,Z),w.onAfterShadow(i,w,_,b,G,k,Z)}}}else if(Y.visible){let K=M(w,Y,C,I);w.onBeforeShadow(i,w,_,b,G,K,null),i.renderBufferDirect(b,null,G,K,w,null),w.onAfterShadow(i,w,_,b,G,K,null)}}let F=w.children;for(let G=0,Y=F.length;G<Y;G++)y(F[G],_,b,C,T,I)}function S(w){w.target.removeEventListener("dispose",S);for(let b in c){let C=c[b],T=w.target.uuid;T in C&&(C[T].dispose(),delete C[T])}}}function yy(i,t){function e(){let D=!1,Q=new Ie,ot=null,dt=new Ie(0,0,0,0);return{setMask:function(_t){ot!==_t&&!D&&(i.colorMask(_t,_t,_t,_t),ot=_t)},setLocked:function(_t){D=_t},setClear:function(_t,St,Vt,lt,jt){jt===!0&&(_t*=lt,St*=lt,Vt*=lt),Q.set(_t,St,Vt,lt),dt.equals(Q)===!1&&(i.clearColor(_t,St,Vt,lt),dt.copy(Q))},reset:function(){D=!1,ot=null,dt.set(-1,0,0,0)}}}function n(){let D=!1,Q=!1,ot=null,dt=null,_t=null;return{setReversed:function(St){if(Q!==St){let Vt=t.get("EXT_clip_control");St?Vt.clipControlEXT(Vt.LOWER_LEFT_EXT,Vt.ZERO_TO_ONE_EXT):Vt.clipControlEXT(Vt.LOWER_LEFT_EXT,Vt.NEGATIVE_ONE_TO_ONE_EXT),Q=St;let lt=_t;_t=null,this.setClear(lt)}},getReversed:function(){return Q},setTest:function(St){St?ht(i.DEPTH_TEST):Nt(i.DEPTH_TEST)},setMask:function(St){ot!==St&&!D&&(i.depthMask(St),ot=St)},setFunc:function(St){if(Q&&(St=Rf[St]),dt!==St){switch(St){case Eo:i.depthFunc(i.NEVER);break;case Ro:i.depthFunc(i.ALWAYS);break;case Co:i.depthFunc(i.LESS);break;case Js:i.depthFunc(i.LEQUAL);break;case Po:i.depthFunc(i.EQUAL);break;case Io:i.depthFunc(i.GEQUAL);break;case Lo:i.depthFunc(i.GREATER);break;case Do:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}dt=St}},setLocked:function(St){D=St},setClear:function(St){_t!==St&&(_t=St,Q&&(St=1-St),i.clearDepth(St))},reset:function(){D=!1,ot=null,dt=null,_t=null,Q=!1}}}function s(){let D=!1,Q=null,ot=null,dt=null,_t=null,St=null,Vt=null,lt=null,jt=null;return{setTest:function(Ct){D||(Ct?ht(i.STENCIL_TEST):Nt(i.STENCIL_TEST))},setMask:function(Ct){Q!==Ct&&!D&&(i.stencilMask(Ct),Q=Ct)},setFunc:function(Ct,Mt,Qt){(ot!==Ct||dt!==Mt||_t!==Qt)&&(i.stencilFunc(Ct,Mt,Qt),ot=Ct,dt=Mt,_t=Qt)},setOp:function(Ct,Mt,Qt){(St!==Ct||Vt!==Mt||lt!==Qt)&&(i.stencilOp(Ct,Mt,Qt),St=Ct,Vt=Mt,lt=Qt)},setLocked:function(Ct){D=Ct},setClear:function(Ct){jt!==Ct&&(i.clearStencil(Ct),jt=Ct)},reset:function(){D=!1,Q=null,ot=null,dt=null,_t=null,St=null,Vt=null,lt=null,jt=null}}}let r=new e,a=new n,o=new s,l={},c=new WeakMap,u={},h={},d={},f=new WeakMap,m=[],x=null,p=!1,g=null,v=null,M=null,y=null,S=null,w=null,_=null,b=new Gt(0,0,0),C=0,T=!1,I=null,N=null,F=null,G=null,Y=null,K=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),X=!1,j=0,Z=i.getParameter(i.VERSION);Z.indexOf("WebGL")!==-1?(j=parseFloat(/^WebGL (\d)/.exec(Z)[1]),X=j>=1):Z.indexOf("OpenGL ES")!==-1&&(j=parseFloat(/^OpenGL ES (\d)/.exec(Z)[1]),X=j>=2);let O=null,k={},V=i.getParameter(i.SCISSOR_BOX),st=i.getParameter(i.VIEWPORT),H=new Ie().fromArray(V),rt=new Ie().fromArray(st);function ct(D,Q,ot,dt){let _t=new Uint8Array(4),St=i.createTexture();i.bindTexture(D,St),i.texParameteri(D,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(D,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Vt=0;Vt<ot;Vt++)D===i.TEXTURE_3D||D===i.TEXTURE_2D_ARRAY?i.texImage3D(Q,0,i.RGBA,1,1,dt,0,i.RGBA,i.UNSIGNED_BYTE,_t):i.texImage2D(Q+Vt,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,_t);return St}let xt={};xt[i.TEXTURE_2D]=ct(i.TEXTURE_2D,i.TEXTURE_2D,1),xt[i.TEXTURE_CUBE_MAP]=ct(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),xt[i.TEXTURE_2D_ARRAY]=ct(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),xt[i.TEXTURE_3D]=ct(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),ht(i.DEPTH_TEST),a.setFunc(Js),Ce(!1),We(Eh),ht(i.CULL_FACE),we(Vi);function ht(D){u[D]!==!0&&(i.enable(D),u[D]=!0)}function Nt(D){u[D]!==!1&&(i.disable(D),u[D]=!1)}function Re(D,Q){return D===i.FRAMEBUFFER?d[i.DRAW_FRAMEBUFFER]===Q&&d[i.READ_FRAMEBUFFER]===Q?!1:(i.bindFramebuffer(i.FRAMEBUFFER,Q),d[i.DRAW_FRAMEBUFFER]=Q,d[i.READ_FRAMEBUFFER]=Q,!0):d[D]===Q?!1:(i.bindFramebuffer(D,Q),d[D]=Q,!0)}function zt(D){return D===i.FRAMEBUFFER&&(D=i.DRAW_FRAMEBUFFER),d[D]||null}function pe(D,Q){let ot=m,dt=!1;if(D){ot=f.get(Q),ot===void 0&&(ot=[],f.set(Q,ot));let _t=D.textures;if(ot.length!==_t.length||ot[0]!==i.COLOR_ATTACHMENT0){for(let St=0,Vt=_t.length;St<Vt;St++)ot[St]=i.COLOR_ATTACHMENT0+St;ot.length=_t.length,dt=!0}}else ot[0]!==i.BACK&&(ot[0]=i.BACK,dt=!0);dt&&i.drawBuffers(ot)}function Ae(D){return x!==D?(i.useProgram(D),x=D,!0):!1}let ee={[Ss]:i.FUNC_ADD,[Zd]:i.FUNC_SUBTRACT,[Jd]:i.FUNC_REVERSE_SUBTRACT};ee[Kd]=i.MIN,ee[jd]=i.MAX;let de={[Qd]:i.ZERO,[tf]:i.ONE,[ef]:i.SRC_COLOR,[Ph]:i.SRC_ALPHA,[lf]:i.SRC_ALPHA_SATURATE,[af]:i.DST_COLOR,[sf]:i.DST_ALPHA,[nf]:i.ONE_MINUS_SRC_COLOR,[Ih]:i.ONE_MINUS_SRC_ALPHA,[of]:i.ONE_MINUS_DST_COLOR,[rf]:i.ONE_MINUS_DST_ALPHA,[cf]:i.CONSTANT_COLOR,[hf]:i.ONE_MINUS_CONSTANT_COLOR,[uf]:i.CONSTANT_ALPHA,[df]:i.ONE_MINUS_CONSTANT_ALPHA};function we(D,Q,ot,dt,_t,St,Vt,lt,jt,Ct){if(D===Vi){p===!0&&(Nt(i.BLEND),p=!1);return}if(p===!1&&(ht(i.BLEND),p=!0),D!==$d){if(D!==g||Ct!==T){if((v!==Ss||S!==Ss)&&(i.blendEquation(i.FUNC_ADD),v=Ss,S=Ss),Ct)switch(D){case dr:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ms:i.blendFunc(i.ONE,i.ONE);break;case Rh:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case Ch:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:Ht("WebGLState: Invalid blending: ",D);break}else switch(D){case dr:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Ms:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case Rh:Ht("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Ch:Ht("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Ht("WebGLState: Invalid blending: ",D);break}M=null,y=null,w=null,_=null,b.set(0,0,0),C=0,g=D,T=Ct}return}_t=_t||Q,St=St||ot,Vt=Vt||dt,(Q!==v||_t!==S)&&(i.blendEquationSeparate(ee[Q],ee[_t]),v=Q,S=_t),(ot!==M||dt!==y||St!==w||Vt!==_)&&(i.blendFuncSeparate(de[ot],de[dt],de[St],de[Vt]),M=ot,y=dt,w=St,_=Vt),(lt.equals(b)===!1||jt!==C)&&(i.blendColor(lt.r,lt.g,lt.b,jt),b.copy(lt),C=jt),g=D,T=!1}function bn(D,Q){D.side===Be?Nt(i.CULL_FACE):ht(i.CULL_FACE);let ot=D.side===dn;Q&&(ot=!ot),Ce(ot),D.blending===dr&&D.transparent===!1?we(Vi):we(D.blending,D.blendEquation,D.blendSrc,D.blendDst,D.blendEquationAlpha,D.blendSrcAlpha,D.blendDstAlpha,D.blendColor,D.blendAlpha,D.premultipliedAlpha),a.setFunc(D.depthFunc),a.setTest(D.depthTest),a.setMask(D.depthWrite),r.setMask(D.colorWrite);let dt=D.stencilWrite;o.setTest(dt),dt&&(o.setMask(D.stencilWriteMask),o.setFunc(D.stencilFunc,D.stencilRef,D.stencilFuncMask),o.setOp(D.stencilFail,D.stencilZFail,D.stencilZPass)),en(D.polygonOffset,D.polygonOffsetFactor,D.polygonOffsetUnits),D.alphaToCoverage===!0?ht(i.SAMPLE_ALPHA_TO_COVERAGE):Nt(i.SAMPLE_ALPHA_TO_COVERAGE)}function Ce(D){I!==D&&(D?i.frontFace(i.CW):i.frontFace(i.CCW),I=D)}function We(D){D!==Xd?(ht(i.CULL_FACE),D!==N&&(D===Eh?i.cullFace(i.BACK):D===qd?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):Nt(i.CULL_FACE),N=D}function Ge(D){D!==F&&(X&&i.lineWidth(D),F=D)}function en(D,Q,ot){D?(ht(i.POLYGON_OFFSET_FILL),(G!==Q||Y!==ot)&&(G=Q,Y=ot,a.getReversed()&&(Q=-Q,ot=-ot),i.polygonOffset(Q,ot))):Nt(i.POLYGON_OFFSET_FILL)}function En(D){D?ht(i.SCISSOR_TEST):Nt(i.SCISSOR_TEST)}function Bt(D){D===void 0&&(D=i.TEXTURE0+K-1),O!==D&&(i.activeTexture(D),O=D)}function L(D,Q,ot){ot===void 0&&(O===null?ot=i.TEXTURE0+K-1:ot=O);let dt=k[ot];dt===void 0&&(dt={type:void 0,texture:void 0},k[ot]=dt),(dt.type!==D||dt.texture!==Q)&&(O!==ot&&(i.activeTexture(ot),O=ot),i.bindTexture(D,Q||xt[D]),dt.type=D,dt.texture=Q)}function xe(){let D=k[O];D!==void 0&&D.type!==void 0&&(i.bindTexture(D.type,null),D.type=void 0,D.texture=void 0)}function ye(){try{i.compressedTexImage2D(...arguments)}catch(D){Ht("WebGLState:",D)}}function Te(){try{i.compressedTexImage3D(...arguments)}catch(D){Ht("WebGLState:",D)}}function gt(){try{i.texSubImage2D(...arguments)}catch(D){Ht("WebGLState:",D)}}function Fe(){try{i.texSubImage3D(...arguments)}catch(D){Ht("WebGLState:",D)}}function kt(){try{i.compressedTexSubImage2D(...arguments)}catch(D){Ht("WebGLState:",D)}}function qt(){try{i.compressedTexSubImage3D(...arguments)}catch(D){Ht("WebGLState:",D)}}function P(){try{i.texStorage2D(...arguments)}catch(D){Ht("WebGLState:",D)}}function A(){try{i.texStorage3D(...arguments)}catch(D){Ht("WebGLState:",D)}}function W(){try{i.texImage2D(...arguments)}catch(D){Ht("WebGLState:",D)}}function at(){try{i.texImage3D(...arguments)}catch(D){Ht("WebGLState:",D)}}function it(D){return h[D]!==void 0?h[D]:i.getParameter(D)}function ft(D,Q){h[D]!==Q&&(i.pixelStorei(D,Q),h[D]=Q)}function pt(D){H.equals(D)===!1&&(i.scissor(D.x,D.y,D.z,D.w),H.copy(D))}function tt(D){rt.equals(D)===!1&&(i.viewport(D.x,D.y,D.z,D.w),rt.copy(D))}function et(D,Q){let ot=c.get(Q);ot===void 0&&(ot=new WeakMap,c.set(Q,ot));let dt=ot.get(D);dt===void 0&&(dt=i.getUniformBlockIndex(Q,D.name),i.uniformBlockBinding(Q,dt,dt),ot.set(D,dt))}function mt(D,Q,ot){let _t=c.get(Q).get(D);l[_t]!==ot&&(i.bindBufferBase(i.UNIFORM_BUFFER,_t,ot),l[_t]=ot)}function Rt(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),u={},h={},O=null,k={},d={},l={},f=new WeakMap,m=[],x=null,p=!1,g=null,v=null,M=null,y=null,S=null,w=null,_=null,b=new Gt(0,0,0),C=0,T=!1,I=null,N=null,F=null,G=null,Y=null,H.set(0,0,i.canvas.width,i.canvas.height),rt.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:ht,disable:Nt,bindFramebuffer:Re,getBoundFramebuffer:zt,drawBuffers:pe,useProgram:Ae,setBlending:we,setMaterial:bn,setFlipSided:Ce,setCullFace:We,setLineWidth:Ge,setPolygonOffset:en,setScissorTest:En,activeTexture:Bt,bindTexture:L,unbindTexture:xe,compressedTexImage2D:ye,compressedTexImage3D:Te,texImage2D:W,texImage3D:at,pixelStorei:ft,getParameter:it,updateUBOMapping:et,uniformBlockBinding:mt,texStorage2D:P,texStorage3D:A,texSubImage2D:gt,texSubImage3D:Fe,compressedTexSubImage2D:kt,compressedTexSubImage3D:qt,scissor:pt,viewport:tt,reset:Rt}}function by(i,t,e,n,s,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new wt,u=new WeakMap,h=new Set,d,f=new WeakMap,m=new Set,x=new FinalizationRegistry(P=>m.delete(P)),p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(P,A){return p?new OffscreenCanvas(P,A):js("canvas")}function v(P,A,W){let at=1,it=qt(P);if((it.width>W||it.height>W)&&(at=W/Math.max(it.width,it.height)),at<1)if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let ft=Math.floor(at*it.width),pt=Math.floor(at*it.height);d===void 0&&(d=g(ft,pt));let tt=A?g(ft,pt):d;return tt.width=ft,tt.height=pt,tt.getContext("2d").drawImage(P,0,0,ft,pt),Wt("WebGLRenderer: Texture has been resized from ("+it.width+"x"+it.height+") to ("+ft+"x"+pt+")."),tt}else return"data"in P&&Wt("WebGLRenderer: Image in DataTexture is too big ("+it.width+"x"+it.height+")."),P;return P}function M(P){return P.type===An&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1)?!1:P.generateMipmaps}function y(P){i.generateMipmap(P)}function S(P){return P.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?i.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function w(P,A,W,at,it,ft=!1){if(P!==null){if(i[P]!==void 0)return i[P];Wt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let pt;at&&(pt=t.get("EXT_texture_norm16"),pt||Wt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let tt=A;if(A===i.RED&&(W===i.FLOAT&&(tt=i.R32F),W===i.HALF_FLOAT&&(tt=i.R16F),W===i.UNSIGNED_BYTE&&(tt=i.R8),W===i.UNSIGNED_SHORT&&pt&&(tt=pt.R16_EXT),W===i.SHORT&&pt&&(tt=pt.R16_SNORM_EXT)),A===i.RED_INTEGER&&(W===i.UNSIGNED_BYTE&&(tt=i.R8UI),W===i.UNSIGNED_SHORT&&(tt=i.R16UI),W===i.UNSIGNED_INT&&(tt=i.R32UI),W===i.BYTE&&(tt=i.R8I),W===i.SHORT&&(tt=i.R16I),W===i.INT&&(tt=i.R32I)),A===i.RG&&(W===i.FLOAT&&(tt=i.RG32F),W===i.HALF_FLOAT&&(tt=i.RG16F),W===i.UNSIGNED_BYTE&&(tt=i.RG8),W===i.UNSIGNED_SHORT&&pt&&(tt=pt.RG16_EXT),W===i.SHORT&&pt&&(tt=pt.RG16_SNORM_EXT)),A===i.RG_INTEGER&&(W===i.UNSIGNED_BYTE&&(tt=i.RG8UI),W===i.UNSIGNED_SHORT&&(tt=i.RG16UI),W===i.UNSIGNED_INT&&(tt=i.RG32UI),W===i.BYTE&&(tt=i.RG8I),W===i.SHORT&&(tt=i.RG16I),W===i.INT&&(tt=i.RG32I)),A===i.RGB_INTEGER&&(W===i.UNSIGNED_BYTE&&(tt=i.RGB8UI),W===i.UNSIGNED_SHORT&&(tt=i.RGB16UI),W===i.UNSIGNED_INT&&(tt=i.RGB32UI),W===i.BYTE&&(tt=i.RGB8I),W===i.SHORT&&(tt=i.RGB16I),W===i.INT&&(tt=i.RGB32I)),A===i.RGBA_INTEGER&&(W===i.UNSIGNED_BYTE&&(tt=i.RGBA8UI),W===i.UNSIGNED_SHORT&&(tt=i.RGBA16UI),W===i.UNSIGNED_INT&&(tt=i.RGBA32UI),W===i.BYTE&&(tt=i.RGBA8I),W===i.SHORT&&(tt=i.RGBA16I),W===i.INT&&(tt=i.RGBA32I)),A===i.RGB&&(W===i.UNSIGNED_SHORT&&pt&&(tt=pt.RGB16_EXT),W===i.SHORT&&pt&&(tt=pt.RGB16_SNORM_EXT),W===i.UNSIGNED_INT_5_9_9_9_REV&&(tt=i.RGB9_E5),W===i.UNSIGNED_INT_10F_11F_11F_REV&&(tt=i.R11F_G11F_B10F)),A===i.RGBA){let et=ft?Wr:ue.getTransfer(it);W===i.FLOAT&&(tt=i.RGBA32F),W===i.HALF_FLOAT&&(tt=i.RGBA16F),W===i.UNSIGNED_BYTE&&(tt=et===be?i.SRGB8_ALPHA8:i.RGBA8),W===i.UNSIGNED_SHORT&&pt&&(tt=pt.RGBA16_EXT),W===i.SHORT&&pt&&(tt=pt.RGBA16_SNORM_EXT),W===i.UNSIGNED_SHORT_4_4_4_4&&(tt=i.RGBA4),W===i.UNSIGNED_SHORT_5_5_5_1&&(tt=i.RGB5_A1)}return(tt===i.R16F||tt===i.R32F||tt===i.RG16F||tt===i.RG32F||tt===i.RGBA16F||tt===i.RGBA32F)&&t.get("EXT_color_buffer_float"),tt}function _(P,A){let W;return P?A===null||A===oi||A===ws?W=i.DEPTH24_STENCIL8:A===An?W=i.DEPTH32F_STENCIL8:A===fr&&(W=i.DEPTH24_STENCIL8,Wt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):A===null||A===oi||A===ws?W=i.DEPTH_COMPONENT24:A===An?W=i.DEPTH_COMPONENT32F:A===fr&&(W=i.DEPTH_COMPONENT16),W}function b(P,A){return M(P)===!0||P.isFramebufferTexture&&P.minFilter!==Ne&&P.minFilter!==rn?Math.log2(Math.max(A.width,A.height))+1:P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?A.mipmaps.length:1}function C(P){let A=new WeakRef(P);n.get(P).__ref=A,m.add(A),x.register(P,A,A)}function T(P){let A=n.get(P).__ref;A!==void 0&&(m.delete(A),x.unregister(A))}function I(P){F(P.target)}function N(P){G(P.target)}function F(P){P.removeEventListener("dispose",I),T(P),K(P),P.isVideoTexture&&u.delete(P),P.isHTMLTexture&&h.delete(P)}function G(P){P.removeEventListener("dispose",N),T(P),j(P)}function Y(){for(let P of m){let A=P.deref();A!==void 0&&(A.isRenderTarget===!0?G(A):F(A))}m.clear(),h.clear()}function K(P){let A=n.get(P);if(A.__webglInit===void 0)return;let W=P.source,at=f.get(W);if(at){let it=at[A.__cacheKey];it.usedTimes--,it.usedTimes===0&&X(P),Object.keys(at).length===0&&f.delete(W)}n.remove(P)}function X(P){let A=n.get(P);i.deleteTexture(A.__webglTexture);let W=P.source,at=f.get(W);delete at[A.__cacheKey],a.memory.textures--}function j(P){let A=n.get(P);A.__depthDisposeCallback&&A.__depthDisposeCallback();let W=P.depthTexture;if(W&&W.renderTarget===P&&F(W),P.isWebGLCubeRenderTarget)for(let it=0;it<6;it++){if(Array.isArray(A.__webglFramebuffer[it]))for(let ft=0;ft<A.__webglFramebuffer[it].length;ft++)i.deleteFramebuffer(A.__webglFramebuffer[it][ft]);else i.deleteFramebuffer(A.__webglFramebuffer[it]);A.__webglDepthbuffer&&i.deleteRenderbuffer(A.__webglDepthbuffer[it])}else{if(Array.isArray(A.__webglFramebuffer))for(let it=0;it<A.__webglFramebuffer.length;it++)i.deleteFramebuffer(A.__webglFramebuffer[it]);else i.deleteFramebuffer(A.__webglFramebuffer);if(A.__webglDepthbuffer&&i.deleteRenderbuffer(A.__webglDepthbuffer),A.__webglMultisampledFramebuffer&&i.deleteFramebuffer(A.__webglMultisampledFramebuffer),A.__webglColorRenderbuffer)for(let it=0;it<A.__webglColorRenderbuffer.length;it++)A.__webglColorRenderbuffer[it]&&i.deleteRenderbuffer(A.__webglColorRenderbuffer[it]);A.__webglDepthRenderbuffer&&i.deleteRenderbuffer(A.__webglDepthRenderbuffer)}let at=P.textures;for(let it=0,ft=at.length;it<ft;it++){let pt=n.get(at[it]);pt.__webglTexture&&(i.deleteTexture(pt.__webglTexture),a.memory.textures--),n.remove(at[it])}n.remove(P)}let Z=0;function O(){Z=0}function k(){return Z}function V(P){Z=P}function st(){let P=Z;return P>=s.maxTextures&&Wt("WebGLTextures: Trying to use "+(P+1)+" texture units while this GPU supports only "+s.maxTextures),Z+=1,P}function H(P){let A=[];return A.push(P.wrapS),A.push(P.wrapT),A.push(P.wrapR||0),A.push(P.magFilter),A.push(P.minFilter),A.push(P.anisotropy),A.push(P.internalFormat),A.push(P.format),A.push(P.type),A.push(P.generateMipmaps),A.push(P.mipmapsAutoUpdate),A.push(P.premultiplyAlpha),A.push(P.flipY),A.push(P.unpackAlignment),A.push(P.colorSpace),A.join()}function rt(P,A){let W=n.get(P);if(P.isVideoTexture&&Fe(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&W.__version!==P.version){let at=P.image;if(at===null)Wt("WebGLRenderer: Texture marked for update but no image data found.");else if(at.complete===!1)Wt("WebGLRenderer: Texture marked for update but image is incomplete");else{we(W,P,A);return}}else P.isExternalTexture&&(W.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(i.TEXTURE_2D,W.__webglTexture,i.TEXTURE0+A)}function ct(P,A){let W=n.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&W.__version!==P.version){we(W,P,A);return}else P.isExternalTexture&&(W.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(i.TEXTURE_2D_ARRAY,W.__webglTexture,i.TEXTURE0+A)}function xt(P,A){let W=n.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&W.__version!==P.version){we(W,P,A);return}e.bindTexture(i.TEXTURE_3D,W.__webglTexture,i.TEXTURE0+A)}function ht(P,A){let W=n.get(P);if(P.version>0&&W.__version!==P.version){bn(W,P,A);return}e.bindTexture(i.TEXTURE_CUBE_MAP,W.__webglTexture,i.TEXTURE0+A)}let Nt={[ri]:i.REPEAT,[Gn]:i.CLAMP_TO_EDGE,[No]:i.MIRRORED_REPEAT},Re={[Ne]:i.NEAREST,[ul]:i.NEAREST_MIPMAP_NEAREST,[zh]:i.NEAREST_MIPMAP_LINEAR,[rn]:i.LINEAR,[mf]:i.LINEAR_MIPMAP_NEAREST,[On]:i.LINEAR_MIPMAP_LINEAR},zt={[vf]:i.NEVER,[Jh]:i.ALWAYS,[yf]:i.LESS,[$h]:i.LEQUAL,[bf]:i.EQUAL,[Zh]:i.GEQUAL,[Mf]:i.GREATER,[Sf]:i.NOTEQUAL};function pe(P,A){let W=A.magFilter,at=A.minFilter;if(A.type===An&&A.format!==bi&&A.format!==Ai&&t.has("OES_texture_float_linear")===!1&&((W!==Ne||at!==Ne&&at!==ul)&&yi("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),W=Ne,at=at!==Ne&&at!==rn&&A.mipmaps.length>0?ul:Ne),i.texParameteri(P,i.TEXTURE_WRAP_S,Nt[A.wrapS]),i.texParameteri(P,i.TEXTURE_WRAP_T,Nt[A.wrapT]),(P===i.TEXTURE_3D||P===i.TEXTURE_2D_ARRAY)&&i.texParameteri(P,i.TEXTURE_WRAP_R,Nt[A.wrapR]),i.texParameteri(P,i.TEXTURE_MAG_FILTER,Re[W]),i.texParameteri(P,i.TEXTURE_MIN_FILTER,Re[at]),A.compareFunction&&(i.texParameteri(P,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(P,i.TEXTURE_COMPARE_FUNC,zt[A.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(A.magFilter===Ne||A.minFilter!==zh&&A.minFilter!==On||A.type===An&&t.has("OES_texture_float_linear")===!1)return;if(A.anisotropy>1||n.get(A).__currentAnisotropy){let it=t.get("EXT_texture_filter_anisotropic");i.texParameterf(P,it.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(A.anisotropy,s.getMaxAnisotropy())),n.get(A).__currentAnisotropy=A.anisotropy}}}function Ae(P,A){let W=!1;P.__webglInit===void 0&&(P.__webglInit=!0,A.addEventListener("dispose",I),C(A));let at=A.source,it=f.get(at);it===void 0&&(it={},f.set(at,it));let ft=H(A);if(ft!==P.__cacheKey){it[ft]===void 0&&(it[ft]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,W=!0),it[ft].usedTimes++;let pt=it[P.__cacheKey];pt!==void 0&&(it[P.__cacheKey].usedTimes--,pt.usedTimes===0&&X(A)),P.__cacheKey=ft,P.__webglTexture=it[ft].texture}return W}function ee(P,A,W){return Math.floor(Math.floor(P/W)/A)}function de(P,A,W,at){let ft=P.updateRanges;if(ft.length===0)e.texSubImage2D(i.TEXTURE_2D,0,0,0,A.width,A.height,W,at,A.data);else{ft.sort((Rt,D)=>Rt.start-D.start);let pt=0;for(let Rt=1;Rt<ft.length;Rt++){let D=ft[pt],Q=ft[Rt],ot=D.start+D.count,dt=ee(Q.start,A.width,4),_t=ee(D.start,A.width,4);Q.start<=ot+1&&dt===_t&&ee(Q.start+Q.count-1,A.width,4)===dt?D.count=Math.max(D.count,Q.start+Q.count-D.start):(++pt,ft[pt]=Q)}ft.length=pt+1;let tt=e.getParameter(i.UNPACK_ROW_LENGTH),et=e.getParameter(i.UNPACK_SKIP_PIXELS),mt=e.getParameter(i.UNPACK_SKIP_ROWS);e.pixelStorei(i.UNPACK_ROW_LENGTH,A.width);for(let Rt=0,D=ft.length;Rt<D;Rt++){let Q=ft[Rt],ot=Math.floor(Q.start/4),dt=Math.ceil(Q.count/4),_t=ot%A.width,St=Math.floor(ot/A.width),Vt=dt,lt=1;e.pixelStorei(i.UNPACK_SKIP_PIXELS,_t),e.pixelStorei(i.UNPACK_SKIP_ROWS,St),e.texSubImage2D(i.TEXTURE_2D,0,_t,St,Vt,lt,W,at,A.data)}P.clearUpdateRanges(),e.pixelStorei(i.UNPACK_ROW_LENGTH,tt),e.pixelStorei(i.UNPACK_SKIP_PIXELS,et),e.pixelStorei(i.UNPACK_SKIP_ROWS,mt)}}function we(P,A,W){let at=i.TEXTURE_2D;(A.isDataArrayTexture||A.isCompressedArrayTexture)&&(at=i.TEXTURE_2D_ARRAY),A.isData3DTexture&&(at=i.TEXTURE_3D);let it=Ae(P,A),ft=A.source;e.bindTexture(at,P.__webglTexture,i.TEXTURE0+W);let pt=n.get(ft);if(ft.version!==pt.__version||it===!0){if(e.activeTexture(i.TEXTURE0+W),(typeof ImageBitmap<"u"&&A.image instanceof ImageBitmap)===!1){let lt=ue.getPrimaries(ue.workingColorSpace),jt=A.colorSpace===Hi?null:ue.getPrimaries(A.colorSpace),Ct=A.colorSpace===Hi||lt===jt?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,A.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,A.premultiplyAlpha),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,Ct)}e.pixelStorei(i.UNPACK_ALIGNMENT,A.unpackAlignment);let et=v(A.image,!1,s.maxTextureSize);et=kt(A,et);let mt=r.convert(A.format,A.colorSpace),Rt=r.convert(A.type),D=w(A.internalFormat,mt,Rt,A.normalized,A.colorSpace,A.isVideoTexture);pe(at,A);let Q,ot=A.mipmaps,dt=A.isVideoTexture!==!0,_t=pt.__version===void 0||it===!0,St=ft.dataReady,Vt=b(A,et);if(A.isDepthTexture)D=_(A.format===Ai,A.type),_t&&(dt?e.texStorage2D(i.TEXTURE_2D,1,D,et.width,et.height):e.texImage2D(i.TEXTURE_2D,0,D,et.width,et.height,0,mt,Rt,null));else if(A.isDataTexture)if(ot.length>0){dt&&_t&&e.texStorage2D(i.TEXTURE_2D,Vt,D,ot[0].width,ot[0].height);for(let lt=0,jt=ot.length;lt<jt;lt++)Q=ot[lt],dt?St&&e.texSubImage2D(i.TEXTURE_2D,lt,0,0,Q.width,Q.height,mt,Rt,Q.data):e.texImage2D(i.TEXTURE_2D,lt,D,Q.width,Q.height,0,mt,Rt,Q.data);A.generateMipmaps=!1}else dt?(_t&&e.texStorage2D(i.TEXTURE_2D,Vt,D,et.width,et.height),St&&de(A,et,mt,Rt)):e.texImage2D(i.TEXTURE_2D,0,D,et.width,et.height,0,mt,Rt,et.data);else if(A.isCompressedTexture)if(A.isCompressedArrayTexture){dt&&_t&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Vt,D,ot[0].width,ot[0].height,et.depth);for(let lt=0,jt=ot.length;lt<jt;lt++)if(Q=ot[lt],A.format!==kn)if(mt!==null)if(dt){if(St)if(A.layerUpdates.size>0){let Ct=ru(Q.width,Q.height,A.format,A.type);for(let Mt of A.layerUpdates){let Qt=Q.data.subarray(Mt*Ct/Q.data.BYTES_PER_ELEMENT,(Mt+1)*Ct/Q.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,lt,0,0,Mt,Q.width,Q.height,1,mt,Qt)}}else e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,lt,0,0,0,Q.width,Q.height,et.depth,mt,Q.data)}else e.compressedTexImage3D(i.TEXTURE_2D_ARRAY,lt,D,Q.width,Q.height,et.depth,0,Q.data,0,0);else Wt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else dt?St&&e.texSubImage3D(i.TEXTURE_2D_ARRAY,lt,0,0,0,Q.width,Q.height,et.depth,mt,Rt,Q.data):e.texImage3D(i.TEXTURE_2D_ARRAY,lt,D,Q.width,Q.height,et.depth,0,mt,Rt,Q.data);A.layerUpdates.size>0&&A.clearLayerUpdates()}else{dt&&_t&&e.texStorage2D(i.TEXTURE_2D,Vt,D,ot[0].width,ot[0].height);for(let lt=0,jt=ot.length;lt<jt;lt++)Q=ot[lt],A.format!==kn?mt!==null?dt?St&&e.compressedTexSubImage2D(i.TEXTURE_2D,lt,0,0,Q.width,Q.height,mt,Q.data):e.compressedTexImage2D(i.TEXTURE_2D,lt,D,Q.width,Q.height,0,Q.data):Wt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):dt?St&&e.texSubImage2D(i.TEXTURE_2D,lt,0,0,Q.width,Q.height,mt,Rt,Q.data):e.texImage2D(i.TEXTURE_2D,lt,D,Q.width,Q.height,0,mt,Rt,Q.data)}else if(A.isDataArrayTexture)if(dt){if(_t&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Vt,D,et.width,et.height,et.depth),St)if(A.layerUpdates.size>0){let lt=ru(et.width,et.height,A.format,A.type);for(let jt of A.layerUpdates){let Ct=et.data.subarray(jt*lt/et.data.BYTES_PER_ELEMENT,(jt+1)*lt/et.data.BYTES_PER_ELEMENT);e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,jt,et.width,et.height,1,mt,Rt,Ct)}A.clearLayerUpdates()}else e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,et.width,et.height,et.depth,mt,Rt,et.data)}else e.texImage3D(i.TEXTURE_2D_ARRAY,0,D,et.width,et.height,et.depth,0,mt,Rt,et.data);else if(A.isData3DTexture)dt?(_t&&e.texStorage3D(i.TEXTURE_3D,Vt,D,et.width,et.height,et.depth),St&&e.texSubImage3D(i.TEXTURE_3D,0,0,0,0,et.width,et.height,et.depth,mt,Rt,et.data)):e.texImage3D(i.TEXTURE_3D,0,D,et.width,et.height,et.depth,0,mt,Rt,et.data);else if(A.isFramebufferTexture){if(_t)if(dt)e.texStorage2D(i.TEXTURE_2D,Vt,D,et.width,et.height);else{let lt=et.width,jt=et.height;for(let Ct=0;Ct<Vt;Ct++)e.texImage2D(i.TEXTURE_2D,Ct,D,lt,jt,0,mt,Rt,null),lt>>=1,jt>>=1}}else if(A.isHTMLTexture){if(typeof i.texElementSubImage2D=="function"){let lt=i.canvas;if(lt.getAttribute("content")!=="drawable"&&lt.setAttribute("content","drawable"),et.hasAttribute("drawable")||et.setAttribute("drawable",""),et.parentNode!==lt){lt.appendChild(et),h.add(A),lt.onpaint=Qt=>{let Ue=Qt.changedElements;for(let He of h)Ue.includes(He.image)&&(He.needsUpdate=!0)},lt.requestPaint();return}let jt;try{jt=lt.getElementImageDefaultSize(et)}catch(Qt){if(Qt.name!=="InvalidStateError")throw Qt;lt.requestPaint();return}let Ct=Math.ceil(jt.width),Mt=Math.ceil(jt.height);if(Ct===0||Mt===0)return;(_t||P.__width!==Ct||P.__height!==Mt)&&(e.texImage2D(i.TEXTURE_2D,0,i.RGBA8,Ct,Mt,0,i.RGBA,i.UNSIGNED_BYTE,null),P.__width=Ct,P.__height=Mt),i.texElementSubImage2D(i.TEXTURE_2D,0,0,0,et,{width:Ct,height:Mt}),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(ot.length>0){if(dt&&_t){let lt=qt(ot[0]);e.texStorage2D(i.TEXTURE_2D,Vt,D,lt.width,lt.height)}for(let lt=0,jt=ot.length;lt<jt;lt++)Q=ot[lt],dt?St&&e.texSubImage2D(i.TEXTURE_2D,lt,0,0,mt,Rt,Q):e.texImage2D(i.TEXTURE_2D,lt,D,mt,Rt,Q);A.generateMipmaps=!1}else if(dt){if(_t){let lt=qt(et);e.texStorage2D(i.TEXTURE_2D,Vt,D,lt.width,lt.height)}St&&e.texSubImage2D(i.TEXTURE_2D,0,0,0,mt,Rt,et)}else e.texImage2D(i.TEXTURE_2D,0,D,mt,Rt,et);M(A)&&A.mipmapsAutoUpdate===!0&&y(at),pt.__version=ft.version,A.onUpdate&&A.onUpdate(A)}P.__version=A.version}function bn(P,A,W){if(A.image.length!==6)return;let at=Ae(P,A),it=A.source;e.bindTexture(i.TEXTURE_CUBE_MAP,P.__webglTexture,i.TEXTURE0+W);let ft=n.get(it);if(it.version!==ft.__version||at===!0){e.activeTexture(i.TEXTURE0+W);let pt=ue.getPrimaries(ue.workingColorSpace),tt=A.colorSpace===Hi?null:ue.getPrimaries(A.colorSpace),et=A.colorSpace===Hi||pt===tt?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,A.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,A.premultiplyAlpha),e.pixelStorei(i.UNPACK_ALIGNMENT,A.unpackAlignment),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,et);let mt=A.isCompressedTexture||A.image[0].isCompressedTexture,Rt=A.image[0]&&A.image[0].isDataTexture,D=[];for(let Mt=0;Mt<6;Mt++)!mt&&!Rt?D[Mt]=v(A.image[Mt],!0,s.maxCubemapSize):D[Mt]=Rt?A.image[Mt].image:A.image[Mt],D[Mt]=kt(A,D[Mt]);let Q=D[0],ot=r.convert(A.format,A.colorSpace),dt=r.convert(A.type),_t=w(A.internalFormat,ot,dt,A.normalized,A.colorSpace),St=A.isVideoTexture!==!0,Vt=ft.__version===void 0||at===!0,lt=it.dataReady,jt=b(A,Q);pe(i.TEXTURE_CUBE_MAP,A);let Ct;if(A.isDepthTexture){if(_t=_(A.format===Ai,A.type),Vt)if(St)e.texStorage2D(i.TEXTURE_CUBE_MAP,1,_t,Q.width,Q.height);else for(let Mt=0;Mt<6;Mt++)e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,_t,Q.width,Q.height,0,ot,dt,null)}else if(mt){St&&Vt&&e.texStorage2D(i.TEXTURE_CUBE_MAP,jt,_t,Q.width,Q.height);for(let Mt=0;Mt<6;Mt++){Ct=D[Mt].mipmaps;for(let Qt=0;Qt<Ct.length;Qt++){let Ue=Ct[Qt];A.format!==kn?ot!==null?St?lt&&e.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt,0,0,Ue.width,Ue.height,ot,Ue.data):e.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt,_t,Ue.width,Ue.height,0,Ue.data):Wt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt,0,0,Ue.width,Ue.height,ot,dt,Ue.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt,_t,Ue.width,Ue.height,0,ot,dt,Ue.data)}}}else{if(Ct=A.mipmaps,St&&Vt){Ct.length>0&&jt++;let Mt=qt(D[0]);e.texStorage2D(i.TEXTURE_CUBE_MAP,jt,_t,Mt.width,Mt.height)}for(let Mt=0;Mt<6;Mt++)if(Rt){St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,D[Mt].width,D[Mt].height,ot,dt,D[Mt].data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,_t,D[Mt].width,D[Mt].height,0,ot,dt,D[Mt].data);for(let Qt=0;Qt<Ct.length;Qt++){let He=Ct[Qt].image[Mt].image;St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt+1,0,0,He.width,He.height,ot,dt,He.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt+1,_t,He.width,He.height,0,ot,dt,He.data)}}else{St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,ot,dt,D[Mt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,_t,ot,dt,D[Mt]);for(let Qt=0;Qt<Ct.length;Qt++){let Ue=Ct[Qt];St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt+1,0,0,ot,dt,Ue.image[Mt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,Qt+1,_t,ot,dt,Ue.image[Mt])}}}M(A)&&A.mipmapsAutoUpdate===!0&&y(i.TEXTURE_CUBE_MAP),ft.__version=it.version,A.onUpdate&&A.onUpdate(A)}P.__version=A.version}function Ce(P,A,W,at,it,ft){let pt=r.convert(W.format,W.colorSpace),tt=r.convert(W.type),et=w(W.internalFormat,pt,tt,W.normalized,W.colorSpace),mt=n.get(A),Rt=n.get(W);if(Rt.__renderTarget=A,!mt.__hasExternalTextures){let D=Math.max(1,A.width>>ft),Q=Math.max(1,A.height>>ft);it===i.TEXTURE_3D||it===i.TEXTURE_2D_ARRAY?e.texImage3D(it,ft,et,D,Q,A.depth,0,pt,tt,null):e.texImage2D(it,ft,et,D,Q,0,pt,tt,null)}e.bindFramebuffer(i.FRAMEBUFFER,P),gt(A)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,at,it,Rt.__webglTexture,0,Te(A)):(it===i.TEXTURE_2D||it>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&it<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,at,it,Rt.__webglTexture,ft),e.bindFramebuffer(i.FRAMEBUFFER,null)}function We(P,A,W){if(i.bindRenderbuffer(i.RENDERBUFFER,P),A.depthBuffer){let at=A.depthTexture,it=at&&at.isDepthTexture?at.type:null,ft=_(A.stencilBuffer,it),pt=A.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;gt(A)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Te(A),ft,A.width,A.height):W?i.renderbufferStorageMultisample(i.RENDERBUFFER,Te(A),ft,A.width,A.height):i.renderbufferStorage(i.RENDERBUFFER,ft,A.width,A.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,pt,i.RENDERBUFFER,P)}else{let at=A.textures;for(let it=0;it<at.length;it++){let ft=at[it],pt=r.convert(ft.format,ft.colorSpace),tt=r.convert(ft.type),et=w(ft.internalFormat,pt,tt,ft.normalized,ft.colorSpace);gt(A)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Te(A),et,A.width,A.height):W?i.renderbufferStorageMultisample(i.RENDERBUFFER,Te(A),et,A.width,A.height):i.renderbufferStorage(i.RENDERBUFFER,et,A.width,A.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Ge(P,A,W){let at=A.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(i.FRAMEBUFFER,P),!(A.depthTexture&&A.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let it=n.get(A.depthTexture);it.__renderTarget=A;let ft=at?A.depthTexture.image[0]:A.depthTexture.image;(!it.__webglTexture||ft.width!==A.width||ft.height!==A.height)&&(ft.width=A.width,ft.height=A.height,A.depthTexture.needsUpdate=!0),at?ht(A.depthTexture,0):rt(A.depthTexture,0);let pt=it.__webglTexture,tt=Te(A),et=at?i.TEXTURE_CUBE_MAP_POSITIVE_X+W:i.TEXTURE_2D,mt=A.depthTexture.format===Ai?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(A.depthTexture.format===bi)gt(A)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,mt,et,pt,0,tt):i.framebufferTexture2D(i.FRAMEBUFFER,mt,et,pt,0);else if(A.depthTexture.format===Ai)gt(A)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,mt,et,pt,0,tt):i.framebufferTexture2D(i.FRAMEBUFFER,mt,et,pt,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function en(P){let A=n.get(P),W=P.isWebGLCubeRenderTarget===!0;if(A.__boundDepthTexture!==P.depthTexture){let at=P.depthTexture;if(A.__depthDisposeCallback&&A.__depthDisposeCallback(),at){let it=()=>{delete A.__boundDepthTexture,delete A.__depthDisposeCallback,at.removeEventListener("dispose",it)};at.addEventListener("dispose",it),A.__depthDisposeCallback=it}A.__boundDepthTexture=at}if(P.depthTexture&&!A.__autoAllocateDepthBuffer)if(W)for(let at=0;at<6;at++)Ge(A.__webglFramebuffer[at],P,at);else P.texture.mipmaps.length>0?Ge(A.__webglFramebuffer[0],P,0):Ge(A.__webglFramebuffer,P,0);else if(W){A.__webglDepthbuffer=[];for(let at=0;at<6;at++)if(e.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer[at]),A.__webglDepthbuffer[at]===void 0)A.__webglDepthbuffer[at]=i.createRenderbuffer(),We(A.__webglDepthbuffer[at],P,!1);else{let it=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ft=A.__webglDepthbuffer[at];i.bindRenderbuffer(i.RENDERBUFFER,ft),i.framebufferRenderbuffer(i.FRAMEBUFFER,it,i.RENDERBUFFER,ft)}}else if(P.texture.mipmaps.length>0?e.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer[0]):e.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer),A.__webglDepthbuffer===void 0)A.__webglDepthbuffer=i.createRenderbuffer(),We(A.__webglDepthbuffer,P,!1);else{let it=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ft=A.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,ft),i.framebufferRenderbuffer(i.FRAMEBUFFER,it,i.RENDERBUFFER,ft)}e.bindFramebuffer(i.FRAMEBUFFER,null)}function En(P,A,W){let at=n.get(P);A!==void 0&&Ce(at.__webglFramebuffer,P,P.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),W!==void 0&&en(P)}function Bt(P){let A=P.texture,W=n.get(P),at=n.get(A);P.addEventListener("dispose",N),C(P);let it=P.textures,ft=P.isWebGLCubeRenderTarget===!0,pt=it.length>1;if(pt||(at.__webglTexture===void 0&&(at.__webglTexture=i.createTexture()),at.__version=A.version,a.memory.textures++),ft){W.__webglFramebuffer=[];for(let tt=0;tt<6;tt++)if(A.mipmaps.length>0){W.__webglFramebuffer[tt]=[];for(let et=0;et<A.mipmaps.length;et++)W.__webglFramebuffer[tt][et]=i.createFramebuffer()}else W.__webglFramebuffer[tt]=i.createFramebuffer()}else{if(A.mipmaps.length>0){W.__webglFramebuffer=[];for(let tt=0;tt<A.mipmaps.length;tt++)W.__webglFramebuffer[tt]=i.createFramebuffer()}else W.__webglFramebuffer=i.createFramebuffer();if(pt)for(let tt=0,et=it.length;tt<et;tt++){let mt=n.get(it[tt]);mt.__webglTexture===void 0&&(mt.__webglTexture=i.createTexture(),a.memory.textures++)}if(P.samples>0&&gt(P)===!1){W.__webglMultisampledFramebuffer=i.createFramebuffer(),W.__webglColorRenderbuffer=[],e.bindFramebuffer(i.FRAMEBUFFER,W.__webglMultisampledFramebuffer);for(let tt=0;tt<it.length;tt++){let et=it[tt];W.__webglColorRenderbuffer[tt]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,W.__webglColorRenderbuffer[tt]);let mt=r.convert(et.format,et.colorSpace),Rt=r.convert(et.type),D=w(et.internalFormat,mt,Rt,et.normalized,et.colorSpace,P.isXRRenderTarget===!0),Q=Te(P);i.renderbufferStorageMultisample(i.RENDERBUFFER,Q,D,P.width,P.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+tt,i.RENDERBUFFER,W.__webglColorRenderbuffer[tt])}i.bindRenderbuffer(i.RENDERBUFFER,null),P.depthBuffer&&(W.__webglDepthRenderbuffer=i.createRenderbuffer(),We(W.__webglDepthRenderbuffer,P,!0)),e.bindFramebuffer(i.FRAMEBUFFER,null)}}if(ft){e.bindTexture(i.TEXTURE_CUBE_MAP,at.__webglTexture),pe(i.TEXTURE_CUBE_MAP,A);for(let tt=0;tt<6;tt++)if(A.mipmaps.length>0)for(let et=0;et<A.mipmaps.length;et++)Ce(W.__webglFramebuffer[tt][et],P,A,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+tt,et);else Ce(W.__webglFramebuffer[tt],P,A,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+tt,0);M(A)?y(i.TEXTURE_CUBE_MAP):A.mipmaps.length>0&&i.texParameteri(i.TEXTURE_CUBE_MAP,i.TEXTURE_MAX_LEVEL,A.mipmaps.length-1),e.unbindTexture()}else if(pt){for(let tt=0,et=it.length;tt<et;tt++){let mt=it[tt],Rt=n.get(mt),D=i.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(D=P.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(D,Rt.__webglTexture),pe(D,mt),Ce(W.__webglFramebuffer,P,mt,i.COLOR_ATTACHMENT0+tt,D,0),M(mt)&&y(D)}e.unbindTexture()}else{let tt=i.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(tt=P.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(tt,at.__webglTexture),pe(tt,A),A.mipmaps.length>0)for(let et=0;et<A.mipmaps.length;et++)Ce(W.__webglFramebuffer[et],P,A,i.COLOR_ATTACHMENT0,tt,et);else Ce(W.__webglFramebuffer,P,A,i.COLOR_ATTACHMENT0,tt,0);M(A)?y(tt):A.mipmaps.length>0&&i.texParameteri(tt,i.TEXTURE_MAX_LEVEL,A.mipmaps.length-1),e.unbindTexture()}P.depthBuffer&&en(P)}function L(P){let A=P.textures;for(let W=0,at=A.length;W<at;W++){let it=A[W];if(M(it)&&it.mipmapsAutoUpdate===!0){let ft=S(P),pt=n.get(it).__webglTexture;e.bindTexture(ft,pt),y(ft),e.unbindTexture()}}}let xe=[];function ye(P){if(P.samples>0){if(gt(P)===!1){let A=P.textures,W=P.width,at=P.height,it=i.COLOR_BUFFER_BIT,ft=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,pt=n.get(P),tt=A.length>1;if(tt)for(let mt=0;mt<A.length;mt++)e.bindFramebuffer(i.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+mt,i.RENDERBUFFER,null),e.bindFramebuffer(i.FRAMEBUFFER,pt.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+mt,i.TEXTURE_2D,null,0);e.bindFramebuffer(i.READ_FRAMEBUFFER,pt.__webglMultisampledFramebuffer),P.texture.mipmaps.length>0?e.bindFramebuffer(i.DRAW_FRAMEBUFFER,pt.__webglFramebuffer[0]):e.bindFramebuffer(i.DRAW_FRAMEBUFFER,pt.__webglFramebuffer);for(let mt=0;mt<A.length;mt++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(it|=i.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(it|=i.STENCIL_BUFFER_BIT)),tt){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,pt.__webglColorRenderbuffer[mt]);let Rt=n.get(A[mt]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,Rt,0)}i.blitFramebuffer(0,0,W,at,0,0,W,at,it,i.NEAREST),l===!0&&(xe.length=0,xe.push(i.COLOR_ATTACHMENT0+mt),P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&xe.push(ft),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,xe))}if(e.bindFramebuffer(i.READ_FRAMEBUFFER,null),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),tt)for(let mt=0;mt<A.length;mt++){e.bindFramebuffer(i.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+mt,i.RENDERBUFFER,pt.__webglColorRenderbuffer[mt]);let Rt=n.get(A[mt]).__webglTexture;e.bindFramebuffer(i.FRAMEBUFFER,pt.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+mt,i.TEXTURE_2D,Rt,0)}e.bindFramebuffer(i.DRAW_FRAMEBUFFER,pt.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&l){let A=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[A])}}}function Te(P){return Math.min(s.maxSamples,P.samples)}function gt(P){let A=n.get(P);return P.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&A.__useRenderToTexture!==!1}function Fe(P){let A=a.render.frame;u.get(P)!==A&&(u.set(P,A),P.update())}function kt(P,A){let W=P.colorSpace,at=P.format,it=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||W!==Hr&&W!==Hi&&(ue.getTransfer(W)===be?(at!==kn||it!==Rn)&&Wt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Ht("WebGLTextures: Unsupported texture color space:",W)),A}function qt(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=st,this.resetTextureUnits=O,this.getTextureUnits=k,this.setTextureUnits=V,this.setTexture2D=rt,this.setTexture2DArray=ct,this.setTexture3D=xt,this.setTextureCube=ht,this.rebindTextures=En,this.setupRenderTarget=Bt,this.updateRenderTargetMipmap=L,this.updateMultisampleRenderTarget=ye,this.setupDepthRenderbuffer=en,this.setupFrameBufferTexture=Ce,this.useMultisampledRTT=gt,this.dispose=Y}function My(i,t){function e(n,s=Hi){let r,a=ue.getTransfer(s);if(n===Rn)return i.UNSIGNED_BYTE;if(n===fl)return i.UNSIGNED_SHORT_4_4_4_4;if(n===pl)return i.UNSIGNED_SHORT_5_5_5_1;if(n===Hh)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===Wh)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===Vh)return i.BYTE;if(n===Gh)return i.SHORT;if(n===fr)return i.UNSIGNED_SHORT;if(n===dl)return i.INT;if(n===oi)return i.UNSIGNED_INT;if(n===An)return i.FLOAT;if(n===li)return i.HALF_FLOAT;if(n===Xh)return i.ALPHA;if(n===qh)return i.RGB;if(n===kn)return i.RGBA;if(n===bi)return i.DEPTH_COMPONENT;if(n===Ai)return i.DEPTH_STENCIL;if(n===ml)return i.RED;if(n===gl)return i.RED_INTEGER;if(n===as)return i.RG;if(n===xl)return i.RG_INTEGER;if(n===_l)return i.RGBA_INTEGER;if(n===ya||n===ba||n===Ma||n===Sa)if(a===be)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===ya)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===ba)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===Ma)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Sa)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===ya)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===ba)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===Ma)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Sa)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===vl||n===yl||n===bl||n===Ml)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===vl)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===yl)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===bl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Ml)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Sl||n===wl||n===Al||n===Tl||n===El||n===wa||n===Rl)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Sl||n===wl)return a===be?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===Al)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===Tl)return r.COMPRESSED_R11_EAC;if(n===El)return r.COMPRESSED_SIGNED_R11_EAC;if(n===wa)return r.COMPRESSED_RG11_EAC;if(n===Rl)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===Cl||n===Pl||n===Il||n===Ll||n===Dl||n===Nl||n===Fl||n===Ul||n===Ol||n===kl||n===Bl||n===zl||n===Vl||n===Gl)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(n===Cl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Pl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===Il)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===Ll)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===Dl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===Nl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===Fl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===Ul)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Ol)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===kl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Bl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===zl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===Vl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Gl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Hl||n===Wl||n===Xl)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(n===Hl)return a===be?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Wl)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Xl)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===ql||n===Yl||n===Aa||n===$l)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(n===ql)return r.COMPRESSED_RED_RGTC1_EXT;if(n===Yl)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Aa)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===$l)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===ws?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:e}}var Sy=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,wy=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,yu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let n=new ta(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=n}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,n=new Ve({vertexShader:Sy,fragmentShader:wy,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new se(new Je(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},bu=class extends Mi{constructor(t,e){super();let n=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,u=null,h=null,d=null,f=null,m=null,x=typeof XRWebGLBinding<"u",p=new yu,g={},v=e.getContextAttributes(),M=null,y=null,S=[],w=[],_=new wt,b=null,C=null,T=new hn;T.viewport=new Ie;let I=new hn;I.viewport=new Ie;let N=[T,I],F=new ll,G=null,Y=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(H){let rt=S[H];return rt===void 0&&(rt=new er,S[H]=rt),rt.getTargetRaySpace()},this.getControllerGrip=function(H){let rt=S[H];return rt===void 0&&(rt=new er,S[H]=rt),rt.getGripSpace()},this.getHand=function(H){let rt=S[H];return rt===void 0&&(rt=new er,S[H]=rt),rt.getHandSpace()};function K(H){let rt=w.indexOf(H.inputSource);if(rt===-1)return;let ct=S[rt];ct!==void 0&&(ct.update(H.inputSource,H.frame,c||a),ct.dispatchEvent({type:H.type,data:H.inputSource}))}function X(){s.removeEventListener("select",K),s.removeEventListener("selectstart",K),s.removeEventListener("selectend",K),s.removeEventListener("squeeze",K),s.removeEventListener("squeezestart",K),s.removeEventListener("squeezeend",K),s.removeEventListener("end",X),s.removeEventListener("inputsourceschange",j);for(let H=0;H<S.length;H++){let rt=w[H];rt!==null&&(w[H]=null,S[H].disconnect(rt))}G=null,Y=null,p.reset();for(let H in g)delete g[H];if(t.setRenderTarget(M),f=null,d=null,h=null,s=null,y=null,st.stop(),n.isPresenting=!1,t.setPixelRatio(b),t.setSize(_.width,_.height,!1),C!==null){let H=C.camera;H.fov=C.fov,H.zoom=C.zoom,H.updateProjectionMatrix(),C=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(H){r=H,n.isPresenting===!0&&Wt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(H){o=H,n.isPresenting===!0&&Wt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(H){c=H},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return h===null&&x&&(h=new XRWebGLBinding(s,e)),h},this.getFrame=function(){return m},this.getSession=function(){return s},this.setSession=async function(H){if(s=H,s!==null){if(M=t.getRenderTarget(),s.addEventListener("select",K),s.addEventListener("selectstart",K),s.addEventListener("selectend",K),s.addEventListener("squeeze",K),s.addEventListener("squeezestart",K),s.addEventListener("squeezeend",K),s.addEventListener("end",X),s.addEventListener("inputsourceschange",j),v.xrCompatible!==!0&&await e.makeXRCompatible(),b=t.getPixelRatio(),t.getSize(_),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let ct=null,xt=null,ht=null;v.depth&&(ht=v.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,ct=v.stencil?Ai:bi,xt=v.stencil?ws:oi);let Nt={colorFormat:e.RGBA8,depthFormat:ht,scaleFactor:r};h=this.getBinding(),d=h.createProjectionLayer(Nt),s.updateRenderState({layers:[d]}),t.setPixelRatio(1),t.setSize(d.textureWidth,d.textureHeight,!1),y=new wn(d.textureWidth,d.textureHeight,{format:kn,type:Rn,depthTexture:new zi(d.textureWidth,d.textureHeight,xt,void 0,void 0,void 0,void 0,void 0,void 0,ct),stencilBuffer:v.stencil,colorSpace:t.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let ct={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,e,ct),s.updateRenderState({baseLayer:f}),t.setPixelRatio(1),t.setSize(f.framebufferWidth,f.framebufferHeight,!1),y=new wn(f.framebufferWidth,f.framebufferHeight,{format:kn,type:Rn,colorSpace:t.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),st.setContext(s),st.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return p.getDepthTexture()};function j(H){for(let rt=0;rt<H.removed.length;rt++){let ct=H.removed[rt],xt=w.indexOf(ct);xt>=0&&(w[xt]=null,S[xt].disconnect(ct))}for(let rt=0;rt<H.added.length;rt++){let ct=H.added[rt],xt=w.indexOf(ct);if(xt===-1){for(let Nt=0;Nt<S.length;Nt++)if(Nt>=w.length){w.push(ct),xt=Nt;break}else if(w[Nt]===null){w[Nt]=ct,xt=Nt;break}if(xt===-1)break}let ht=S[xt];ht&&ht.connect(ct)}}function Z(H,rt){rt===null?H.matrixWorld.copy(H.matrix):H.matrixWorld.multiplyMatrices(rt.matrixWorld,H.matrix),H.matrixWorldInverse.copy(H.matrixWorld).invert()}this.updateCamera=function(H){if(s===null)return;let rt=H.near,ct=H.far;p.texture!==null&&(p.depthNear>0&&(rt=p.depthNear),p.depthFar>0&&(ct=p.depthFar)),F.near=I.near=T.near=rt,F.far=I.far=T.far=ct,(G!==F.near||Y!==F.far)&&(s.updateRenderState({depthNear:F.near,depthFar:F.far}),G=F.near,Y=F.far),F.layers.mask=H.layers.mask|6,T.layers.mask=F.layers.mask&-5,I.layers.mask=F.layers.mask&-3;let xt=H.parent,ht=F.cameras;Z(F,xt);for(let Nt=0;Nt<ht.length;Nt++)Z(ht[Nt],xt);F.projectionMatrix.copy(T.projectionMatrix),F.projectionMatrixInverse.copy(T.projectionMatrixInverse),C===null&&H.isPerspectiveCamera&&(C={camera:H,fov:H.fov,zoom:H.zoom}),O(H,F,xt)};function O(H,rt,ct){ct===null?H.matrix.copy(rt.matrixWorld):(H.matrix.copy(ct.matrixWorld),H.matrix.invert(),H.matrix.multiply(rt.matrixWorld)),H.matrix.decompose(H.position,H.quaternion,H.scale),H.updateMatrixWorld(!0),H.projectionMatrix.copy(rt.projectionMatrix),H.projectionMatrixInverse.copy(rt.projectionMatrixInverse),H.isPerspectiveCamera&&(H.fov=Uo*2*Math.atan(1/H.projectionMatrix.elements[5]),H.zoom=1)}this.getCamera=function(){return F},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(H){l=H,d!==null&&(d.fixedFoveation=H),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=H)},this.hasDepthSensing=function(){return p.texture!==null},this.getDepthSensingMesh=function(){return p.getMesh(F)},this.getCameraTexture=function(H){return g[H]};let k=null;function V(H,rt){if(u=rt.getViewerPose(c||a),m=rt,u!==null){let ct=u.views;f!==null&&(t.setRenderTargetFramebuffer(y,f.framebuffer),t.setRenderTarget(y));let xt=!1;ct.length!==F.cameras.length&&(F.cameras.length=0,xt=!0);for(let zt=0;zt<ct.length;zt++){let pe=ct[zt],Ae=null;if(f!==null)Ae=f.getViewport(pe);else{let de=h.getViewSubImage(d,pe);Ae=de.viewport,zt===0&&(t.setRenderTargetTextures(y,de.colorTexture,de.depthStencilTexture),t.setRenderTarget(y))}let ee=N[zt];ee===void 0&&(ee=new hn,ee.layers.enable(zt),ee.viewport=new Ie,N[zt]=ee),ee.matrix.fromArray(pe.transform.matrix),ee.matrix.decompose(ee.position,ee.quaternion,ee.scale),ee.projectionMatrix.fromArray(pe.projectionMatrix),ee.projectionMatrixInverse.copy(ee.projectionMatrix).invert(),ee.viewport.set(Ae.x,Ae.y,Ae.width,Ae.height),zt===0&&(F.matrix.copy(ee.matrix),F.matrix.decompose(F.position,F.quaternion,F.scale)),xt===!0&&F.cameras.push(ee)}let ht=s.enabledFeatures;if(ht&&ht.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&x){h=n.getBinding();let zt=h.getDepthInformation(ct[0]);zt&&zt.isValid&&zt.texture&&p.init(zt,s.renderState)}if(ht&&ht.includes("camera-access")&&x){t.state.unbindTexture(),h=n.getBinding();for(let zt=0;zt<ct.length;zt++){let pe=ct[zt].camera;if(pe){let Ae=g[pe];Ae||(Ae=new ta,g[pe]=Ae);let ee=h.getCameraImage(pe);Ae.sourceTexture=ee}}}}for(let ct=0;ct<S.length;ct++){let xt=w[ct],ht=S[ct];xt!==null&&ht!==void 0&&ht.update(xt,rt,c||a)}k&&k(H,rt),rt.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:rt}),m=null}let st=new sp;st.setAnimationLoop(V),this.setAnimationLoop=function(H){k=H},this.dispose=function(){}}},Ay=new $t,pp=new Zt;pp.set(-1,0,0,0,1,0,0,0,1);function Ty(i,t){function e(p,g){p.matrixAutoUpdate===!0&&p.updateMatrix(),g.value.copy(p.matrix)}function n(p,g){g.color.getRGB(p.fogColor.value,nu(i)),g.isFog?(p.fogNear.value=g.near,p.fogFar.value=g.far):g.isFogExp2&&(p.fogDensity.value=g.density)}function s(p,g,v,M,y){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(p,g):g.isMeshLambertMaterial?(r(p,g),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(p,g),h(p,g)):g.isMeshPhongMaterial?(r(p,g),u(p,g),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(p,g),d(p,g),g.isMeshPhysicalMaterial&&f(p,g,y)):g.isMeshMatcapMaterial?(r(p,g),m(p,g)):g.isMeshDepthMaterial?r(p,g):g.isMeshDistanceMaterial?(r(p,g),x(p,g)):g.isMeshNormalMaterial?r(p,g):g.isLineBasicMaterial?(a(p,g),g.isLineDashedMaterial&&o(p,g)):g.isPointsMaterial?l(p,g,v,M):g.isSpriteMaterial?c(p,g):g.isShadowMaterial?(p.color.value.copy(g.color),p.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(p,g){p.opacity.value=g.opacity,g.color&&p.diffuse.value.copy(g.color),g.emissive&&p.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(p.map.value=g.map,e(g.map,p.mapTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,e(g.alphaMap,p.alphaMapTransform)),g.bumpMap&&(p.bumpMap.value=g.bumpMap,e(g.bumpMap,p.bumpMapTransform),p.bumpScale.value=g.bumpScale,g.side===dn&&(p.bumpScale.value*=-1)),g.normalMap&&(p.normalMap.value=g.normalMap,e(g.normalMap,p.normalMapTransform),p.normalScale.value.copy(g.normalScale),g.side===dn&&p.normalScale.value.negate()),g.displacementMap&&(p.displacementMap.value=g.displacementMap,e(g.displacementMap,p.displacementMapTransform),p.displacementScale.value=g.displacementScale,p.displacementBias.value=g.displacementBias),g.emissiveMap&&(p.emissiveMap.value=g.emissiveMap,e(g.emissiveMap,p.emissiveMapTransform)),g.specularMap&&(p.specularMap.value=g.specularMap,e(g.specularMap,p.specularMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest);let v=t.get(g),M=v.envMap,y=v.envMapRotation;M&&(p.envMap.value=M,p.envMapRotation.value.setFromMatrix4(Ay.makeRotationFromEuler(y)).transpose(),M.isCubeTexture&&M.isRenderTargetTexture===!1&&p.envMapRotation.value.premultiply(pp),p.reflectivity.value=g.reflectivity,p.ior.value=g.ior,p.refractionRatio.value=g.refractionRatio),g.lightMap&&(p.lightMap.value=g.lightMap,p.lightMapIntensity.value=g.lightMapIntensity,e(g.lightMap,p.lightMapTransform)),g.aoMap&&(p.aoMap.value=g.aoMap,p.aoMapIntensity.value=g.aoMapIntensity,e(g.aoMap,p.aoMapTransform))}function a(p,g){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,g.map&&(p.map.value=g.map,e(g.map,p.mapTransform))}function o(p,g){p.dashSize.value=g.dashSize,p.totalSize.value=g.dashSize+g.gapSize,p.scale.value=g.scale}function l(p,g,v,M){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.size.value=g.size*v,p.scale.value=M*.5,g.map&&(p.map.value=g.map,e(g.map,p.uvTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,e(g.alphaMap,p.alphaMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest)}function c(p,g){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.rotation.value=g.rotation,g.map&&(p.map.value=g.map,e(g.map,p.mapTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,e(g.alphaMap,p.alphaMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest)}function u(p,g){p.specular.value.copy(g.specular),p.shininess.value=Math.max(g.shininess,1e-4)}function h(p,g){g.gradientMap&&(p.gradientMap.value=g.gradientMap)}function d(p,g){p.metalness.value=g.metalness,g.metalnessMap&&(p.metalnessMap.value=g.metalnessMap,e(g.metalnessMap,p.metalnessMapTransform)),p.roughness.value=g.roughness,g.roughnessMap&&(p.roughnessMap.value=g.roughnessMap,e(g.roughnessMap,p.roughnessMapTransform)),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)}function f(p,g,v){p.ior.value=g.ior,g.diffuseRoughness>0&&(p.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(p.diffuseRoughnessMap.value=g.diffuseRoughnessMap,e(g.diffuseRoughnessMap,p.diffuseRoughnessMapTransform))),g.sheen>0&&(p.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),p.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(p.sheenColorMap.value=g.sheenColorMap,e(g.sheenColorMap,p.sheenColorMapTransform)),g.sheenRoughnessMap&&(p.sheenRoughnessMap.value=g.sheenRoughnessMap,e(g.sheenRoughnessMap,p.sheenRoughnessMapTransform))),g.clearcoat>0&&(p.clearcoat.value=g.clearcoat,p.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(p.clearcoatMap.value=g.clearcoatMap,e(g.clearcoatMap,p.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(p.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,e(g.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(p.clearcoatNormalMap.value=g.clearcoatNormalMap,e(g.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===dn&&p.clearcoatNormalScale.value.negate())),g.dispersion>0&&(p.dispersion.value=g.dispersion),g.retroreflectivity>0&&(p.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(p.iridescence.value=g.iridescence,p.iridescenceIOR.value=g.iridescenceIOR,p.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,p.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(p.iridescenceMap.value=g.iridescenceMap,e(g.iridescenceMap,p.iridescenceMapTransform)),g.iridescenceThicknessMap&&(p.iridescenceThicknessMap.value=g.iridescenceThicknessMap,e(g.iridescenceThicknessMap,p.iridescenceThicknessMapTransform))),g.transmission>0&&(p.transmission.value=g.transmission,p.transmissionSamplerMap.value=v.texture,p.transmissionSamplerSize.value.set(v.width,v.height),g.transmissionMap&&(p.transmissionMap.value=g.transmissionMap,e(g.transmissionMap,p.transmissionMapTransform)),p.thickness.value=g.thickness,g.thicknessMap&&(p.thicknessMap.value=g.thicknessMap,e(g.thicknessMap,p.thicknessMapTransform)),p.attenuationDistance.value=g.attenuationDistance,p.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(p.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(p.anisotropyMap.value=g.anisotropyMap,e(g.anisotropyMap,p.anisotropyMapTransform))),p.specularIntensity.value=g.specularIntensity,p.specularColor.value.copy(g.specularColor),g.specularColorMap&&(p.specularColorMap.value=g.specularColorMap,e(g.specularColorMap,p.specularColorMapTransform)),g.specularIntensityMap&&(p.specularIntensityMap.value=g.specularIntensityMap,e(g.specularIntensityMap,p.specularIntensityMapTransform))}function m(p,g){g.matcap&&(p.matcap.value=g.matcap)}function x(p,g){let v=t.get(g).light;p.referencePosition.value.setFromMatrixPosition(v.matrixWorld),p.nearDistance.value=v.shadow.camera.near,p.farDistance.value=v.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function Ey(i,t,e,n){let s={},r={};function a(v,M){let y=M.program;n.uniformBlockBinding(v,y,s[v.id])}function o(v,M){let y=s[v.id];y===void 0&&(m(v),y=l(v),s[v.id]=y,v.addEventListener("dispose",p));let S=M.program;n.updateUBOMapping(v,S);let w=t.render.frame;r[v.id]!==w&&(c(v),r[v.id]=w)}function l(v){let M=i.createBuffer(),y=v.__size,S=v.usage;return i.bindBuffer(i.UNIFORM_BUFFER,M),i.bufferData(i.UNIFORM_BUFFER,y,S),i.bindBuffer(i.UNIFORM_BUFFER,null),M}function c(v){let M=s[v.id],y=v.uniforms,S=v.__cache;i.bindBuffer(i.UNIFORM_BUFFER,M);for(let w=0,_=y.length;w<_;w++){let b=y[w];if(Array.isArray(b))for(let C=0,T=b.length;C<T;C++)u(b[C],w,C,S);else u(b,w,0,S)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function u(v,M,y,S){if(d(v,M,y,S)===!0){let w=v.__offset,_=v.value;if(Array.isArray(_)){let b=0;for(let C=0;C<_.length;C++){let T=_[C],I=x(T,!0);h(T,v.__data,b),b+=I.storage/Float32Array.BYTES_PER_ELEMENT}}else h(_,v.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,w,v.__data)}}function h(v,M,y){typeof v=="number"||typeof v=="boolean"?M[y]=v:v.isMatrix3?(M[y]=v.elements[0],M[y+1]=v.elements[1],M[y+2]=v.elements[2],M[y+3]=0,M[y+4]=v.elements[3],M[y+5]=v.elements[4],M[y+6]=v.elements[5],M[y+7]=0,M[y+8]=v.elements[6],M[y+9]=v.elements[7],M[y+10]=v.elements[8],M[y+11]=0):ArrayBuffer.isView(v)?M.set(v.subarray(0,M.length-y),y):v.toArray(M,y)}function d(v,M,y,S){let w=v.value,_=M+"_"+y;if(Array.isArray(w)){S[_]===void 0&&(S[_]=[]);let b=S[_],C=!1;for(let T=0;T<w.length;T++)f(w[T],b,T)===!0&&(C=!0);return C}return f(w,S,_)}function f(v,M,y){if(M[y]===void 0)return typeof v=="number"||typeof v=="boolean"?M[y]=v:ArrayBuffer.isView(v)?M[y]=v.slice():M[y]=v.clone(),!0;{let S=M[y];if(typeof v=="number"||typeof v=="boolean"){if(S!==v)return M[y]=v,!0}else{if(ArrayBuffer.isView(v))return!0;if(S.equals(v)===!1)return S.copy(v),!0}}return!1}function m(v){let M=v.uniforms,y=0,S=16;for(let _=0,b=M.length;_<b;_++){let C=Array.isArray(M[_])?M[_]:[M[_]];for(let T=0,I=C.length;T<I;T++){let N=C[T],F=Array.isArray(N.value)?N.value:[N.value],G=Array.isArray(M[_])||Array.isArray(N.value),Y=y;for(let X=0,j=F.length;X<j;X++){let Z=F[X],O=x(Z,G),k=y%S,V=k%O.boundary,st=k+V;y+=V,st!==0&&S-st<O.storage&&(y+=S-st),X===0&&(Y=y),y+=O.storage}let K=N.type==="int"?Int32Array:N.type==="uint"?Uint32Array:Float32Array;N.__data=new K((y-Y)/Float32Array.BYTES_PER_ELEMENT),N.__offset=Y}}let w=y%S;return w>0&&(y+=S-w),v.__size=y,v.__cache={},this}function x(v,M){let y={boundary:0,storage:0};return typeof v=="number"||typeof v=="boolean"?(y.boundary=4,y.storage=4):v.isVector2?(y.boundary=8,y.storage=8):v.isVector3||v.isColor?(y.boundary=16,y.storage=12):v.isVector4?(y.boundary=16,y.storage=16):v.isMatrix3?(y.boundary=16,y.storage=48):v.isMatrix4?(y.boundary=16,y.storage=64):v.isTexture?Wt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(v)?(y.boundary=16,y.storage=v.byteLength):Wt("WebGLRenderer: Unsupported uniform value type.",v),M===!0&&(y.boundary=16,y.storage=Math.ceil(y.storage/16)*16),y}function p(v){let M=v.target;M.removeEventListener("dispose",p),i.deleteBuffer(s[M.id]),delete s[M.id],delete r[M.id]}function g(){for(let v in s)i.deleteBuffer(s[v]);s={},r={}}return{bind:a,update:o,dispose:g}}var Ry=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Ti=null;function Cy(){return Ti===null&&(Ti=new gs(Ry,16,16,as,li),Ti.name="DFG_LUT",Ti.minFilter=rn,Ti.magFilter=rn,Ti.wrapS=Gn,Ti.wrapT=Gn,Ti.generateMipmaps=!1,Ti.needsUpdate=!0),Ti}var nc=class{constructor(t={}){let{canvas:e=Af(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:u="default",failIfMajorPerformanceCaveat:h=!1,reversedDepthBuffer:d=!1,outputBufferType:f=Rn}=t;this.isWebGLRenderer=!0;let m;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=n.getContextAttributes().alpha}else m=a;let x=f,p=new Set([_l,xl,gl]),g=new Set([Rn,oi,fr,ws,fl,pl]),v=new Uint32Array(4),M=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[],intensity:[]},S=null,w=null,_=[],b=[],C=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=wi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let T=this,I=!1,N=null,F=null,G=null,Y=null;this._outputColorSpace=cn;let K=0,X=0,j=null,Z=-1,O=null,k=new Ie,V=new Ie,st=null,H=new Gt(0),rt=0,ct=e.width,xt=e.height,ht=1,Nt=null,Re=null,zt=new Ie(0,0,ct,xt),pe=new Ie(0,0,ct,xt),Ae=!1,ee=new ts,de=new zo,we=!1,bn=!1,Ce=new $t,We=new R,Ge=new Ie,en={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},En=!1;function Bt(){return j===null?ht:1}let L=n;function xe(E,U){return e.getContext(E,U)}let ye,Te,gt,Fe,kt,qt,P,A,W,at,it,ft,pt,tt,et,mt,Rt,D,Q,ot,dt,_t,St;try{let E={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:u,failIfMajorPerformanceCaveat:h};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"188"}`),e.addEventListener("webglcontextlost",jt,!1),e.addEventListener("webglcontextrestored",Ct,!1),e.addEventListener("webglcontextcreationerror",Mt,!1),L===null){let U="webgl2";if(L=xe(U,E),L===null)throw xe(U)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Vt()}catch(E){throw e.removeEventListener("webglcontextlost",jt,!1),e.removeEventListener("webglcontextrestored",Ct,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),Ht("WebGLRenderer: "+E.message),E}function Vt(){ye=new z_(L),ye.init(),dt=new My(L,ye),Te=new C_(L,ye,t,dt),gt=new yy(L,ye),Te.reversedDepthBuffer&&d&&gt.buffers.depth.setReversed(!0),F=L.createFramebuffer(),G=L.createFramebuffer(),Y=L.createFramebuffer(),Fe=new H_(L),kt=new ay,qt=new by(L,ye,gt,kt,Te,dt,Fe),P=new B_(T),A=new G0(L),_t=new E_(L,A),W=new V_(L,A,Fe,_t),at=new X_(L,W,A,_t,Fe),D=new W_(L,Te,qt),et=new P_(kt),it=new ry(T,P,ye,Te,_t,et),ft=new Ty(T,kt),pt=new ly,tt=new py(ye),Rt=new T_(T,P,gt,at,m,l),mt=new vy(T,at,Te),St=new Ey(L,Fe,Te,gt),Q=new R_(L,ye,Fe),ot=new G_(L,ye,Fe),Fe.programs=it.programs,T.capabilities=Te,T.extensions=ye,T.properties=kt,T.renderLists=pt,T.shadowMap=mt,T.state=gt,T.info=Fe}x!==Rn&&(C=new Y_(x,e.width,e.height,o,s,r));let lt=new bu(T,L);this.xr=lt,this.getContext=function(){return L},this.getContextAttributes=function(){return L.getContextAttributes()},this.forceContextLoss=function(){let E=ye.get("WEBGL_lose_context");E&&E.loseContext()},this.forceContextRestore=function(){let E=ye.get("WEBGL_lose_context");E&&E.restoreContext()},this.getPixelRatio=function(){return ht},this.setPixelRatio=function(E){E===void 0||E===ht||(ht=E,this.setSize(ct,xt,!1))},this.getSize=function(E){return E.set(ct,xt)},this.setSize=function(E,U,J=!0){if(lt.isPresenting){Wt("WebGLRenderer: Can't change size while VR device is presenting.");return}ct=E,xt=U,e.width=Math.floor(E*ht),e.height=Math.floor(U*ht),J===!0&&(e.style.width=E+"px",e.style.height=U+"px"),C!==null&&C.setSize(e.width,e.height),this.setViewport(0,0,E,U)},this.getDrawingBufferSize=function(E){return E.set(ct*ht,xt*ht).floor()},this.setDrawingBufferSize=function(E,U,J){ct=E,xt=U,ht=J,e.width=Math.floor(E*J),e.height=Math.floor(U*J),C!==null&&C.setSize(e.width,e.height),this.setViewport(0,0,E,U)},this.setEffects=function(E){if(x===Rn){Ht("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(E){for(let U=0;U<E.length;U++)if(E[U].isOutputPass===!0){Wt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}C.setEffects(E||[])},this.getCurrentViewport=function(E){return E.copy(k)},this.getViewport=function(E){return E.copy(zt)},this.setViewport=function(E,U,J,q){E.isVector4?zt.set(E.x,E.y,E.z,E.w):zt.set(E,U,J,q),gt.viewport(k.copy(zt).multiplyScalar(Bt()).round())},this.getScissor=function(E){return E.copy(pe)},this.setScissor=function(E,U,J,q){E.isVector4?pe.set(E.x,E.y,E.z,E.w):pe.set(E,U,J,q),gt.scissor(V.copy(pe).multiplyScalar(Bt()).round())},this.getScissorTest=function(){return Ae},this.setScissorTest=function(E){gt.setScissorTest(Ae=E)},this.setOpaqueSort=function(E){Nt=E},this.setTransparentSort=function(E){Re=E},this.getClearColor=function(E){return E.copy(Rt.getClearColor())},this.setClearColor=function(){Rt.setClearColor(...arguments)},this.getClearAlpha=function(){return Rt.getClearAlpha()},this.setClearAlpha=function(){Rt.setClearAlpha(...arguments)},this.clear=function(E=!0,U=!0,J=!0){let q=0;if(E){let $=!1;if(j!==null){let vt=j.texture.format;$=p.has(vt)}if($){let vt=j.texture.type,Pt=g.has(vt),yt=Rt.getClearColor(),Tt=Rt.getClearAlpha(),Ot=yt.r,Yt=yt.g,he=yt.b;Pt?(v[0]=Ot,v[1]=Yt,v[2]=he,v[3]=Tt,L.clearBufferuiv(L.COLOR,0,v)):(M[0]=Ot,M[1]=Yt,M[2]=he,M[3]=Tt,L.clearBufferiv(L.COLOR,0,M))}else q|=L.COLOR_BUFFER_BIT}U&&(q|=L.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),J&&(q|=L.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),q!==0&&L.clear(q)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(E){E.setRenderer(this),N=E},this.dispose=function(){e.removeEventListener("webglcontextlost",jt,!1),e.removeEventListener("webglcontextrestored",Ct,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),C!==null&&C.dispose(),Rt.dispose(),pt.dispose(),tt.dispose(),qt.dispose(),kt.dispose(),P.dispose(),at.dispose(),W.dispose(),_t.dispose(),St.dispose(),it.dispose(),lt.dispose(),lt.removeEventListener("sessionstart",Rr),lt.removeEventListener("sessionend",Yi),gi.stop()};function jt(E){E.preventDefault(),Qh("WebGLRenderer: Context Lost."),I=!0}function Ct(){Qh("WebGLRenderer: Context Restored."),I=!1;let E=Fe.autoReset,U=mt.enabled,J=mt.autoUpdate,q=mt.needsUpdate,$=mt.type;Vt(),Fe.autoReset=E,mt.enabled=U,mt.autoUpdate=J,mt.needsUpdate=q,mt.type=$}function Mt(E){Ht("WebGLRenderer: A WebGL context could not be created. Reason: ",E.statusMessage)}function Qt(E){let U=E.target;U.removeEventListener("dispose",Qt),Ue(U)}function Ue(E){He(E),kt.remove(E)}function He(E){let U=kt.get(E).programs;U!==void 0&&(U.forEach(function(J){it.releaseProgram(J)}),(E.isShaderMaterial||E.isNodeMaterial)&&it.releaseShaderCache(E))}this.renderBufferDirect=function(E,U,J,q,$,vt){U===null&&(U=en);let Pt=$.isMesh&&$.matrixWorld.determinantAffine()<0,yt=Jn(E,U,J,q,$);gt.setMaterial(q,Pt);let Tt=J.index,Ot=1;if(q.wireframe===!0){if(Tt=W.getWireframeAttribute(J),Tt===void 0)return;Ot=2}let Yt=J.drawRange,he=J.attributes.position,Lt=Yt.start*Ot,le=(Yt.start+Yt.count)*Ot;vt!==null&&(Lt=Math.max(Lt,vt.start*Ot),le=Math.min(le,(vt.start+vt.count)*Ot)),Tt!==null?(Lt=Math.max(Lt,0),le=Math.min(le,Tt.count)):he!=null&&(Lt=Math.max(Lt,0),le=Math.min(le,he.count));let ze=le-Lt;if(ze<0||ze===1/0)return;_t.setup($,q,yt,J,Tt);let Pe,Ee=Q;if(Tt!==null&&(Pe=A.get(Tt),Ee=ot,Ee.setIndex(Pe)),$.isMesh)q.wireframe===!0?(gt.setLineWidth(q.wireframeLinewidth*Bt()),Ee.setMode(L.LINES)):Ee.setMode(L.TRIANGLES);else if($.isLine){let pn=q.linewidth;pn===void 0&&(pn=1),gt.setLineWidth(pn*Bt()),$.isLineSegments?Ee.setMode(L.LINES):$.isLineLoop?Ee.setMode(L.LINE_LOOP):Ee.setMode(L.LINE_STRIP)}else $.isPoints?Ee.setMode(L.POINTS):$.isSprite&&Ee.setMode(L.TRIANGLES);if($.isBatchedMesh)if(ye.get("WEBGL_multi_draw"))Ee.renderMultiDraw($._multiDrawStarts,$._multiDrawCounts,$._multiDrawCount);else{let pn=$._multiDrawStarts,It=$._multiDrawCounts,Mn=$._multiDrawCount,_e=Tt?A.get(Tt).bytesPerElement:1,cs=kt.get(q).currentProgram.getUniforms();for(let mn=0;mn<Mn;mn++)cs.setValue(L,"_gl_DrawID",mn),Ee.render(pn[mn]/_e,It[mn])}else if($.isInstancedMesh)Ee.renderInstances(Lt,ze,$.count);else if(J.isInstancedBufferGeometry){let pn=J._maxInstanceCount!==void 0?J._maxInstanceCount:1/0,It=Math.min(J.instanceCount,pn);Ee.renderInstances(Lt,ze,It)}else Ee.render(Lt,ze)};function Ii(E,U,J,q){N!==null&&E.isNodeMaterial&&N.setObject(q,E),we===!0&&et.setState(E,J,!1),E.transparent===!0&&E.side===Be&&E.forceSinglePass===!1?(E.side=dn,E.needsUpdate=!0,ut(E,U,q),E.side=ss,E.needsUpdate=!0,ut(E,U,q),E.side=Be):ut(E,U,q)}this.compile=function(E,U,J=null){J===null&&(J=E),N!==null&&N.renderStart(E,U,J),w=tt.get(J),w.init(U),b.push(w),J.traverseVisible(function($){$.isLight&&$.layers.test(U.layers)&&(w.pushLight($),$.castShadow&&w.pushShadow($))}),E!==J&&E.traverseVisible(function($){$.isLight&&$.layers.test(U.layers)&&(w.pushLight($),$.castShadow&&w.pushShadow($))}),w.setupLights(),N!==null&&N.updateLights(w.state.lightsArray),bn=this.localClippingEnabled,we=et.init(this.clippingPlanes,bn),we===!0&&et.setGlobalState(this.clippingPlanes,U),N!==null&&mt.render(w.state.shadowsArray,J,U);let q=new Set;return E.traverse(function($){if(!($.isMesh||$.isPoints||$.isLine||$.isSprite))return;let vt=$.material;if(vt)if(Array.isArray(vt))for(let Pt=0;Pt<vt.length;Pt++){let yt=vt[Pt];Ii(yt,J,U,$),q.add(yt)}else Ii(vt,J,U,$),q.add(vt)}),w=b.pop(),N!==null&&N.renderEnd(),q},this.compileAsync=function(E,U,J=null){let q=this.compile(E,U,J);return new Promise($=>{function vt(){if(q.forEach(function(Pt){let Tt=kt.get(Pt).currentProgram;(Tt===void 0||Tt.isReady())&&q.delete(Pt)}),q.size===0){$(E);return}setTimeout(vt,10)}ye.get("KHR_parallel_shader_compile")!==null?vt():setTimeout(vt,10)})};let mi=null;function Er(E){mi&&mi(E)}function Rr(){gi.stop()}function Yi(){gi.start()}let gi=new sp;gi.setAnimationLoop(Er),typeof self<"u"&&gi.setContext(self),this.setAnimationLoop=function(E){mi=E,lt.setAnimationLoop(E),E===null?gi.stop():gi.start()},lt.addEventListener("sessionstart",Rr),lt.addEventListener("sessionend",Yi),this.render=function(E,U){if(U!==void 0&&U.isCamera!==!0){Ht("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(I===!0)return;N!==null&&N.renderStart(E,U);let J=lt.enabled===!0&&lt.isPresenting===!0,q=C!==null&&(j===null||J)&&C.begin(T,j);if(E.matrixWorldAutoUpdate===!0&&E.updateMatrixWorld(),U.parent===null&&U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),lt.enabled===!0&&lt.isPresenting===!0&&(C===null||C.isCompositing()===!1)&&(lt.cameraAutoUpdate===!0&&lt.updateCamera(U),U=lt.getCamera()),E.isScene===!0&&E.onBeforeRender(T,E,U,j),w=tt.get(E,b.length),w.init(U),w.state.textureUnits=qt.getTextureUnits(),b.push(w),Ce.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),U.isArrayCamera?de.setFromArrayCamera(U):ee.setFromProjectionMatrix(Ce,Hn,U.reversedDepth),bn=this.localClippingEnabled,we=et.init(this.clippingPlanes,bn),S=pt.get(E,_.length),S.init(),_.push(S),this.info.render.frame++,lt.enabled===!0&&lt.isPresenting===!0){let Pt=T.xr.getDepthSensingMesh();Pt!==null&&Ls(Pt,U,-1/0,T.sortObjects)}Ls(E,U,0,T.sortObjects),S.finish(),N!==null&&N.updateLights(w.state.lightsArray),T.sortObjects===!0&&S.sort(Nt,Re),En=lt.enabled===!1||lt.isPresenting===!1||lt.hasDepthSensing()===!1,En&&Rt.addToRenderList(S,E),this.info.autoReset===!0&&this.info.reset(),we===!0&&et.beginShadows();let $=w.state.shadowsArray;if(mt.render($,E,U),we===!0&&et.endShadows(),(q&&C.hasRenderPass())===!1){let Pt=S.opaque,yt=S.transmissive;if(w.setupLights(),U.isArrayCamera){let Tt=U.cameras;if(yt.length>0)for(let Ot=0,Yt=Tt.length;Ot<Yt;Ot++){let he=Tt[Ot];Pr(Pt,yt,E,he)}En&&Rt.render(E);for(let Ot=0,Yt=Tt.length;Ot<Yt;Ot++){let he=Tt[Ot];Cr(S,E,he,he.viewport)}}else yt.length>0&&Pr(Pt,yt,E,U),En&&Rt.render(E),Cr(S,E,U)}j!==null&&X===0&&(qt.updateMultisampleRenderTarget(j),qt.updateRenderTargetMipmap(j)),q&&C.end(T),E.isScene===!0&&E.onAfterRender(T,E,U),_t.resetDefaultState(),Z=-1,O=null,b.pop(),b.length>0?(w=b[b.length-1],qt.setTextureUnits(w.state.textureUnits),we===!0&&et.setGlobalState(T.clippingPlanes,w.state.camera)):w=null,_.pop(),_.length>0?S=_[_.length-1]:S=null,N!==null&&N.renderEnd()};function Ls(E,U,J,q){if(E.visible===!1)return;if(E.layers.test(U.layers)){if(E.isGroup)J=E.renderOrder;else if(E.isLOD)E.autoUpdate===!0&&E.update(U);else if(E.isLight)w.pushLight(E),E.castShadow&&w.pushShadow(E);else if(E.isSprite){let Pt=U.isArrayCamera?de:ee;if(!E.frustumCulled||E.intersectsFrustum(Pt)){q&&Ge.setFromMatrixPosition(E.matrixWorld).applyMatrix4(Ce);let yt=at.update(E),Tt=E.material;Tt.visible&&S.push(E,yt,Tt,J,Ge.z,null,U)}}else if(E.isMesh||E.isLine||E.isPoints){let Pt=U.isArrayCamera?de:ee;if(!E.frustumCulled||E.intersectsFrustum(Pt)){let yt=at.update(E),Tt=E.material;if(q&&(E.boundingSphere!==void 0?(E.boundingSphere===null&&E.computeBoundingSphere(),Ge.copy(E.boundingSphere.center)):(yt.boundingSphere===null&&yt.computeBoundingSphere(),Ge.copy(yt.boundingSphere.center)),Ge.applyMatrix4(E.matrixWorld).applyMatrix4(Ce)),Array.isArray(Tt)){let Ot=yt.groups;for(let Yt=0,he=Ot.length;Yt<he;Yt++){let Lt=Ot[Yt],le=Tt[Lt.materialIndex];le&&le.visible&&S.push(E,yt,le,J,Ge.z,Lt,U)}}else Tt.visible&&S.push(E,yt,Tt,J,Ge.z,null,U)}}}let vt=E.children;for(let Pt=0,yt=vt.length;Pt<yt;Pt++)Ls(vt[Pt],U,J,q)}function Cr(E,U,J,q){let{opaque:$,transmissive:vt,transparent:Pt}=E;w.setupLightsView(J),we===!0&&et.setGlobalState(T.clippingPlanes,J),q&&gt.viewport(k.copy(q)),$.length>0&&ls($,U,J),vt.length>0&&ls(vt,U,J),Pt.length>0&&ls(Pt,U,J),gt.buffers.depth.setTest(!0),gt.buffers.depth.setMask(!0),gt.buffers.color.setMask(!0),gt.setPolygonOffset(!1)}function Pr(E,U,J,q){if((J.isScene===!0?J.overrideMaterial:null)!==null)return;if(w.state.transmissionRenderTarget[q.id]===void 0){let Lt=ye.has("EXT_color_buffer_half_float")||ye.has("EXT_color_buffer_float");w.state.transmissionRenderTarget[q.id]=new wn(1,1,{generateMipmaps:!0,type:Lt?li:Rn,minFilter:On,samples:Math.max(4,Te.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:ue.workingColorSpace})}let vt=w.state.transmissionRenderTarget[q.id],Pt=q.viewport||k;vt.setSize(Pt.z*T.transmissionResolutionScale,Pt.w*T.transmissionResolutionScale);let yt=T.getRenderTarget(),Tt=T.getActiveCubeFace(),Ot=T.getActiveMipmapLevel();T.setRenderTarget(vt),T.getClearColor(H),rt=T.getClearAlpha(),rt<1&&T.setClearColor(16777215,.5),T.clear(),En&&Rt.render(J);let Yt=T.toneMapping;T.toneMapping=wi;let he=q.viewport;if(q.viewport!==void 0&&(q.viewport=void 0),w.setupLightsView(q),we===!0&&et.setGlobalState(T.clippingPlanes,q),ls(E,J,q),qt.updateMultisampleRenderTarget(vt),qt.updateRenderTargetMipmap(vt),ye.has("WEBGL_multisampled_render_to_texture")===!1){let Lt=!1;for(let le=0,ze=U.length;le<ze;le++){let Pe=U[le],{object:Ee,geometry:pn,material:It,group:Mn}=Pe;if(It.side===Be&&Ee.layers.test(q.layers)){let _e=It.side;It.side=dn,It.needsUpdate=!0,z(Ee,J,q,pn,It,Mn),It.side=_e,It.needsUpdate=!0,Lt=!0}}Lt===!0&&(qt.updateMultisampleRenderTarget(vt),qt.updateRenderTargetMipmap(vt))}T.setRenderTarget(yt,Tt,Ot),T.setClearColor(H,rt),he!==void 0&&(q.viewport=he),T.toneMapping=Yt}function ls(E,U,J){let q=U.isScene===!0?U.overrideMaterial:null;for(let $=0,vt=E.length;$<vt;$++){let Pt=E[$],{object:yt,geometry:Tt,group:Ot}=Pt,Yt=Pt.material;Yt.allowOverride===!0&&q!==null&&(Yt=q),yt.layers.test(J.layers)&&z(yt,U,J,Tt,Yt,Ot)}}function z(E,U,J,q,$,vt){N!==null&&$.isNodeMaterial&&N.setObject(E,$),E.onBeforeRender(T,U,J,q,$,vt),E.modelViewMatrix.multiplyMatrices(J.matrixWorldInverse,E.matrixWorld),E.normalMatrix.getNormalMatrix(E.modelViewMatrix),$.onBeforeRender(T,U,J,q,E,vt),$.transparent===!0&&$.side===Be&&$.forceSinglePass===!1?($.side=dn,$.needsUpdate=!0,T.renderBufferDirect(J,U,q,$,E,vt),$.side=ss,$.needsUpdate=!0,T.renderBufferDirect(J,U,q,$,E,vt),$.side=Be):T.renderBufferDirect(J,U,q,$,E,vt),E.onAfterRender(T,U,J,q,$,vt)}function nt(E){let U=0;for(let J of E)J.texture!==null&&U++;return U}function ut(E,U,J){U.isScene!==!0&&(U=en);let q=kt.get(E),$=w.state.lights,vt=w.state.shadowsArray,Pt=$.state.version,yt=it.getParameters(E,$.state,vt,U,J,w.state.lightProbeGridArray),Tt=it.getProgramCacheKey(yt),Ot=q.programs;q.environment=E.isMeshStandardMaterial||E.isMeshLambertMaterial||E.isMeshPhongMaterial?U.environment:null,q.fog=U.fog;let Yt=E.isMeshStandardMaterial||E.isMeshLambertMaterial&&!E.envMap||E.isMeshPhongMaterial&&!E.envMap;q.envMap=P.get(E.envMap||q.environment,Yt),q.envMapRotation=q.environment!==null&&E.envMap===null?U.environmentRotation:E.envMapRotation,Ot===void 0&&(E.addEventListener("dispose",Qt),Ot=new Map,q.programs=Ot,q.programVariants=new Map);let he=Ot.get(Tt);if(he!==void 0){if(q.currentProgram===he&&q.lightsStateVersion===Pt)return ae(E,yt),he}else yt.uniforms=it.getUniforms(E),N!==null&&E.isNodeMaterial&&N.build(E,J,yt),E.onBeforeCompile(yt,T),he=it.acquireProgram(yt,Tt),Ot.set(Tt,he),q.uniforms=yt.uniforms;let Lt=q.uniforms;return(!E.isShaderMaterial&&!E.isRawShaderMaterial||E.clipping===!0)&&(Lt.clippingPlanes=et.uniform),ae(E,yt),q.needsLights=Ha(E),q.lightsStateVersion=Pt,q.needsLights&&(Lt.ambientLightColor.value=$.state.ambient,Lt.sunLights.value=$.state.sun,Lt.sunLightShadows.value=$.state.sunShadow,Lt.directionalLights.value=$.state.directional,Lt.directionalLightShadows.value=$.state.directionalShadow,Lt.spotLights.value=$.state.spot,Lt.spotLightShadows.value=$.state.spotShadow,Lt.rectAreaLights.value=$.state.rectArea,Lt.ltc_1.value=$.state.rectAreaLTC1,Lt.ltc_2.value=$.state.rectAreaLTC2,Lt.pointLights.value=$.state.point,Lt.pointLightShadows.value=$.state.pointShadow,Lt.hemisphereLights.value=$.state.hemi,Lt.sunShadowMatrix.value=$.state.sunShadowMatrix,Lt.sunShadowCascade.value=$.state.sunShadowCascade,Lt.directionalShadowMatrix.value=$.state.directionalShadowMatrix,Lt.spotLightMatrix.value=$.state.spotLightMatrix,Lt.spotLightMap.value=$.state.spotLightMap,Lt.pointShadowMatrix.value=$.state.pointShadowMatrix),q.numLightProbeGrids=nt(w.state.lightProbeGridArray),q.currentProgram=he,q.uniformsList=null,he}function Ft(E,U,J,q,$){let vt=kt.get(E),Pt=vt.currentProgram.id+","+q+","+$,yt=vt.programVariants.get(Pt);return yt===void 0?(yt=ut(E,U,J),vt.programVariants.set(Pt,yt)):(vt.currentProgram=yt,vt.uniformsList=null,vt.outputColorSpace=q,vt.toneMapping=$),yt}function Jt(E){if(E.uniformsList===null){let U=E.currentProgram.getUniforms();E.uniformsList=mr.seqWithValue(U.seq,E.uniforms)}return E.uniformsList}function ae(E,U){let J=kt.get(E);J.outputColorSpace=U.outputColorSpace,J.batching=U.batching,J.batchingColor=U.batchingColor,J.instancing=U.instancing,J.instancingColor=U.instancingColor,J.instancingMorph=U.instancingMorph,J.skinning=U.skinning,J.morphTargets=U.morphTargets,J.morphNormals=U.morphNormals,J.morphColors=U.morphColors,J.morphTargetsCount=U.morphTargetsCount,J.numClippingPlanes=U.numClippingPlanes,J.numIntersection=U.numClipIntersection,J.vertexAlphas=U.vertexAlphas,J.vertexTangents=U.vertexTangents,J.toneMapping=U.toneMapping}function Jn(E,U,J,q,$){U.isScene!==!0&&(U=en),qt.resetTextureUnits();let vt=U.fog,Pt=q.isMeshStandardMaterial||q.isMeshLambertMaterial||q.isMeshPhongMaterial?U.environment:null,yt=j===null?T.outputColorSpace:j.isXRRenderTarget===!0?j.texture.colorSpace:ue.workingColorSpace,Tt=q.isMeshStandardMaterial||q.isMeshLambertMaterial&&!q.envMap||q.isMeshPhongMaterial&&!q.envMap,Ot=P.get(q.envMap||Pt,Tt),Yt=q.vertexColors===!0&&!!J.attributes.color&&J.attributes.color.itemSize===4,he=!!J.attributes.tangent&&(!!q.normalMap||q.anisotropy>0),Lt=!!J.morphAttributes.position,le=!!J.morphAttributes.normal,ze=!!J.morphAttributes.color,Pe=wi;q.toneMapped&&(j===null||j.isXRRenderTarget===!0)&&(Pe=T.toneMapping);let Ee=J.morphAttributes.position||J.morphAttributes.normal||J.morphAttributes.color,pn=Ee!==void 0?Ee.length:0,It=kt.get(q),Mn=w.state.lights;if(we===!0&&(bn===!0||E!==O)){let Le=E===O&&q.id===Z;et.setState(q,E,Le)}let _e=!1,cs=!1;q.version===It.__version?It.needsLights&&It.lightsStateVersion!==Mn.state.version||$.isBatchedMesh&&It.batching===!1||!$.isBatchedMesh&&It.batching===!0||$.isBatchedMesh&&It.batchingColor===!0&&$._colorsTexture===null||$.isBatchedMesh&&It.batchingColor===!1&&$._colorsTexture!==null||$.isInstancedMesh&&It.instancing===!1||!$.isInstancedMesh&&It.instancing===!0||$.isSkinnedMesh&&It.skinning===!1||!$.isSkinnedMesh&&It.skinning===!0||$.isInstancedMesh&&It.instancingColor===!0&&$.instanceColor===null||$.isInstancedMesh&&It.instancingColor===!1&&$.instanceColor!==null||$.isInstancedMesh&&It.instancingMorph===!0&&$.morphTexture===null||$.isInstancedMesh&&It.instancingMorph===!1&&$.morphTexture!==null||It.envMap!==Ot||q.fog===!0&&It.fog!==vt||It.numClippingPlanes!==void 0&&(It.numClippingPlanes!==et.numPlanes||It.numIntersection!==et.numIntersection)||It.vertexAlphas!==Yt||It.vertexTangents!==he||It.morphTargets!==Lt||It.morphNormals!==le||It.morphColors!==ze||It.morphTargetsCount!==pn||It.numLightProbeGrids!==nt(w.state.lightProbeGridArray)?_e=!0:(It.outputColorSpace!==yt||It.toneMapping!==Pe)&&(cs=!0):(_e=!0,It.__version=q.version);let mn=It.currentProgram;(_e===!0||cs===!0)&&(mn=cs===!0?Ft(q,U,$,yt,Pe):ut(q,U,$),N&&q.isNodeMaterial&&N.onUpdateProgram(q,mn,It));let Wa=!1,$i=!1,hs=!1,fe=mn.getUniforms(),nn=It.uniforms;if(gt.useProgram(mn.program)&&(Wa=!0,$i=!0,hs=!0),q.id!==Z&&(Z=q.id,$i=!0),Wa||O!==E){gt.buffers.depth.getReversed()&&E.reversedDepth!==!0&&(E._reversedDepth=!0,E.updateProjectionMatrix()),fe.setValue(L,"projectionMatrix",E.projectionMatrix),fe.setValue(L,"viewMatrix",E.matrixWorldInverse);let Ze=fe.map.cameraPosition;Ze!==void 0&&Ze.setValue(L,We.setFromMatrixPosition(E.matrixWorld)),Te.logarithmicDepthBuffer&&fe.setValue(L,"logDepthBufFC",2/(Math.log(E.far+1)/Math.LN2)),(q.isMeshPhongMaterial||q.isMeshToonMaterial||q.isMeshLambertMaterial||q.isMeshBasicMaterial||q.isMeshStandardMaterial||q.isShaderMaterial)&&fe.setValue(L,"isOrthographic",E.isOrthographicCamera===!0),O!==E&&(O=E,$i=!0,hs=!0)}if(It.needsLights&&(Mn.state.sunShadowMap.length>0&&fe.setValue(L,"sunShadowMap",Mn.state.sunShadowMap,qt),Mn.state.directionalShadowMap.length>0&&fe.setValue(L,"directionalShadowMap",Mn.state.directionalShadowMap,qt),Mn.state.spotShadowMap.length>0&&fe.setValue(L,"spotShadowMap",Mn.state.spotShadowMap,qt),Mn.state.pointShadowMap.length>0&&fe.setValue(L,"pointShadowMap",Mn.state.pointShadowMap,qt)),$.isSkinnedMesh){fe.setOptional(L,$,"bindMatrix"),fe.setOptional(L,$,"bindMatrixInverse");let Le=$.skeleton;Le&&(Le.boneTexture===null&&Le.computeBoneTexture(),fe.setValue(L,"boneTexture",Le.boneTexture,qt))}$.isBatchedMesh&&(fe.setOptional(L,$,"batchingTexture"),fe.setValue(L,"batchingTexture",$._matricesTexture,qt),fe.setOptional(L,$,"batchingIdTexture"),fe.setValue(L,"batchingIdTexture",$._indirectTexture,qt),fe.setOptional(L,$,"batchingColorTexture"),$._colorsTexture!==null&&fe.setValue(L,"batchingColorTexture",$._colorsTexture,qt));let jn=J.morphAttributes;if((jn.position!==void 0||jn.normal!==void 0||jn.color!==void 0)&&D.update($,J,mn),($i||It.receiveShadow!==$.receiveShadow)&&(It.receiveShadow=$.receiveShadow,fe.setValue(L,"receiveShadow",$.receiveShadow)),(q.isMeshStandardMaterial||q.isMeshLambertMaterial||q.isMeshPhongMaterial)&&q.envMap===null&&U.environment!==null&&(nn.envMapIntensity.value=U.environmentIntensity),nn.dfgLUT!==void 0&&(nn.dfgLUT.value=Cy()),$i){if(fe.setValue(L,"toneMappingExposure",T.toneMappingExposure),It.needsLights&&Kn(nn,hs),vt&&q.fog===!0&&ft.refreshFogUniforms(nn,vt),ft.refreshMaterialUniforms(nn,q,ht,xt,w.state.transmissionRenderTarget[E.id]),It.needsLights&&It.numLightProbeGrids>0){let Le=y,Ze=0;for(let xi of w.state.lightProbeGridArray)xi.texture!==null&&(Le.textures[Ze]=xi.texture,Le.min[Ze]=xi.boundingBox.min,Le.max[Ze]=xi.boundingBox.max,Le.resolution[Ze]=xi.resolution,Le.intensity[Ze]=xi.intensity,Ze++);for(let xi in Le)Le[xi].length=Ze;nn.probesSH.value=Le.textures,nn.probesMin.value=Le.min,nn.probesMax.value=Le.max,nn.probesResolution.value=Le.resolution,nn.probesIntensity.value=Le.intensity}mr.upload(L,Jt(It),nn,qt)}if(q.isShaderMaterial&&q.uniformsNeedUpdate===!0&&(mr.upload(L,Jt(It),nn,qt),q.uniformsNeedUpdate=!1),q.isSpriteMaterial&&fe.setValue(L,"center",$.center),fe.setValue(L,"modelViewMatrix",$.modelViewMatrix),fe.setValue(L,"normalMatrix",$.normalMatrix),fe.setValue(L,"modelMatrix",$.matrixWorld),q.uniformsGroups!==void 0){let Le=q.uniformsGroups;for(let Ze=0,xi=Le.length;Ze<xi;Ze++){let Xu=Le[Ze];St.update(Xu,mn),St.bind(Xu,mn)}}return mn}function Kn(E,U){E.ambientLightColor.needsUpdate=U,E.sunLights.needsUpdate=U,E.sunLightShadows.needsUpdate=U,E.directionalLights.needsUpdate=U,E.directionalLightShadows.needsUpdate=U,E.pointLights.needsUpdate=U,E.pointLightShadows.needsUpdate=U,E.spotLights.needsUpdate=U,E.spotLightShadows.needsUpdate=U,E.rectAreaLights.needsUpdate=U,E.hemisphereLights.needsUpdate=U}function Ha(E){return E.isMeshLambertMaterial||E.isMeshToonMaterial||E.isMeshPhongMaterial||E.isMeshStandardMaterial||E.isShadowMaterial||E.isShaderMaterial&&E.lights===!0}this.getActiveCubeFace=function(){return K},this.getActiveMipmapLevel=function(){return X},this.getRenderTarget=function(){return j},this.setRenderTargetTextures=function(E,U,J){let q=kt.get(E);q.__autoAllocateDepthBuffer=E.resolveDepthBuffer===!1,q.__autoAllocateDepthBuffer===!1&&(q.__useRenderToTexture=!1),kt.get(E.texture).__webglTexture=U,kt.get(E.depthTexture).__webglTexture=q.__autoAllocateDepthBuffer?void 0:J,q.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(E,U){let J=kt.get(E);J.__webglFramebuffer=U,J.__useDefaultFramebuffer=U===void 0},this.setRenderTarget=function(E,U=0,J=0){j=E,K=U,X=J;let q=null,$=!1,vt=!1;if(E){let yt=kt.get(E);if(yt.__useDefaultFramebuffer!==void 0){gt.bindFramebuffer(L.FRAMEBUFFER,yt.__webglFramebuffer),k.copy(E.viewport),V.copy(E.scissor),st=E.scissorTest,gt.viewport(k),gt.scissor(V),gt.setScissorTest(st),Z=-1;return}else if(yt.__webglFramebuffer===void 0)qt.setupRenderTarget(E);else if(yt.__hasExternalTextures)qt.rebindTextures(E,kt.get(E.texture).__webglTexture,kt.get(E.depthTexture).__webglTexture);else if(E.depthBuffer){let Yt=E.depthTexture;if(yt.__boundDepthTexture!==Yt){if(Yt!==null&&kt.has(Yt)&&(E.width!==Yt.image.width||E.height!==Yt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");qt.setupDepthRenderbuffer(E)}}let Tt=E.texture;(Tt.isData3DTexture||Tt.isDataArrayTexture||Tt.isCompressedArrayTexture)&&(vt=!0);let Ot=kt.get(E).__webglFramebuffer;E.isWebGLCubeRenderTarget?(Array.isArray(Ot[U])?q=Ot[U][J]:q=Ot[U],$=!0):E.samples>0&&qt.useMultisampledRTT(E)===!1?q=kt.get(E).__webglMultisampledFramebuffer:Array.isArray(Ot)?q=Ot[J]:q=Ot,k.copy(E.viewport),V.copy(E.scissor),st=E.scissorTest}else k.copy(zt).multiplyScalar(ht).round(),V.copy(pe).multiplyScalar(ht).round(),st=Ae;if(J!==0&&(q=F),gt.bindFramebuffer(L.FRAMEBUFFER,q)&&gt.drawBuffers(E,q),gt.viewport(k),gt.scissor(V),gt.setScissorTest(st),$){let yt=kt.get(E.texture);L.framebufferTexture2D(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_CUBE_MAP_POSITIVE_X+U,yt.__webglTexture,J)}else if(vt){let yt=U;for(let Tt=0;Tt<E.textures.length;Tt++){let Ot=kt.get(E.textures[Tt]);L.framebufferTextureLayer(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0+Tt,Ot.__webglTexture,J,yt)}}else if(E!==null&&J!==0){let yt=kt.get(E.texture);L.framebufferTexture2D(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,yt.__webglTexture,J)}Z=-1};function Ir(E){let U=kt.get(E);return(U.__readFormat!==E.format||U.__readType!==E.type)&&(U.__readFormat=E.format,U.__readType=E.type,U.__formatReadable=Te.textureFormatReadable(E.format),U.__typeReadable=Te.textureTypeReadable(E.type)),U}this.readRenderTargetPixels=function(E,U,J,q,$,vt,Pt,yt=0){if(!(E&&E.isWebGLRenderTarget)){Ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Tt=kt.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Pt!==void 0&&(Tt=Tt[Pt]),Array.isArray(Tt)&&(Tt=Tt[0]),Tt){let Ot=gt.getBoundFramebuffer(L.READ_FRAMEBUFFER);gt.bindFramebuffer(L.READ_FRAMEBUFFER,Tt);try{let Yt=E.textures[yt],he=Yt.format,Lt=Yt.type;E.textures.length>1&&L.readBuffer(L.COLOR_ATTACHMENT0+yt);let le=Ir(Yt);if(le.__formatReadable===!1){Ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(le.__typeReadable===!1){Ht("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}U>=0&&U<=E.width-q&&J>=0&&J<=E.height-$&&L.readPixels(U,J,q,$,dt.convert(he),dt.convert(Lt),vt)}finally{gt.bindFramebuffer(L.READ_FRAMEBUFFER,Ot)}}},this.readRenderTargetPixelsAsync=async function(E,U,J,q,$,vt,Pt,yt=0){if(!(E&&E.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Tt=kt.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Pt!==void 0&&(Tt=Tt[Pt]),Array.isArray(Tt)&&(Tt=Tt[0]),Tt)if(U>=0&&U<=E.width-q&&J>=0&&J<=E.height-$){let Ot=gt.getBoundFramebuffer(L.READ_FRAMEBUFFER);gt.bindFramebuffer(L.READ_FRAMEBUFFER,Tt);let Yt=E.textures[yt],he=Yt.format,Lt=Yt.type;E.textures.length>1&&L.readBuffer(L.COLOR_ATTACHMENT0+yt);let le=Ir(Yt);if(le.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(le.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ze=L.createBuffer();L.bindBuffer(L.PIXEL_PACK_BUFFER,ze),L.bufferData(L.PIXEL_PACK_BUFFER,vt.byteLength,L.STREAM_READ),L.readPixels(U,J,q,$,dt.convert(he),dt.convert(Lt),0),L.bindBuffer(L.PIXEL_PACK_BUFFER,null),gt.bindFramebuffer(L.READ_FRAMEBUFFER,Ot);let Pe=L.fenceSync(L.SYNC_GPU_COMMANDS_COMPLETE,0);return L.flush(),await Ef(L,Pe,4),L.bindBuffer(L.PIXEL_PACK_BUFFER,ze),L.getBufferSubData(L.PIXEL_PACK_BUFFER,0,vt),L.bindBuffer(L.PIXEL_PACK_BUFFER,null),L.deleteBuffer(ze),L.deleteSync(Pe),vt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(E,U=null,J=0){let q=Math.pow(2,-J),$=Math.floor(E.image.width*q),vt=Math.floor(E.image.height*q),Pt=U!==null?U.x:0,yt=U!==null?U.y:0;qt.setTexture2D(E,0),gt.activeTexture(L.TEXTURE0),L.copyTexSubImage2D(L.TEXTURE_2D,J,0,0,Pt,yt,$,vt),gt.unbindTexture()},this.copyTextureToTexture=function(E,U,J=null,q=null,$=0,vt=0){let Pt,yt,Tt,Ot,Yt,he,Lt,le,ze,Pe=E.isCompressedTexture?E.mipmaps[vt]:E.image;if(J!==null)Pt=J.max.x-J.min.x,yt=J.max.y-J.min.y,Tt=J.isBox3?J.max.z-J.min.z:1,Ot=J.min.x,Yt=J.min.y,he=J.isBox3?J.min.z:0;else{let fe=Math.pow(2,-$);Pt=Math.floor(E.width*fe),yt=Math.floor(E.height*fe),E.isDataArrayTexture?Tt=Pe.depth:E.isData3DTexture?Tt=Math.floor(Pe.depth*fe):Tt=1,Ot=0,Yt=0,he=0}q!==null?(Lt=q.x,le=q.y,ze=q.z):(Lt=0,le=0,ze=0);let Ee=dt.convert(U.format),pn=dt.convert(U.type),It;U.isData3DTexture?(qt.setTexture3D(U,0),It=L.TEXTURE_3D):U.isDataArrayTexture||U.isCompressedArrayTexture?(qt.setTexture2DArray(U,0),It=L.TEXTURE_2D_ARRAY):(qt.setTexture2D(U,0),It=L.TEXTURE_2D),gt.activeTexture(L.TEXTURE0),gt.pixelStorei(L.UNPACK_FLIP_Y_WEBGL,U.flipY),gt.pixelStorei(L.UNPACK_PREMULTIPLY_ALPHA_WEBGL,U.premultiplyAlpha),gt.pixelStorei(L.UNPACK_ALIGNMENT,U.unpackAlignment);let Mn=gt.getParameter(L.UNPACK_ROW_LENGTH),_e=gt.getParameter(L.UNPACK_IMAGE_HEIGHT),cs=gt.getParameter(L.UNPACK_SKIP_PIXELS),mn=gt.getParameter(L.UNPACK_SKIP_ROWS),Wa=gt.getParameter(L.UNPACK_SKIP_IMAGES);gt.pixelStorei(L.UNPACK_ROW_LENGTH,Pe.width),gt.pixelStorei(L.UNPACK_IMAGE_HEIGHT,Pe.height),gt.pixelStorei(L.UNPACK_SKIP_PIXELS,Ot),gt.pixelStorei(L.UNPACK_SKIP_ROWS,Yt),gt.pixelStorei(L.UNPACK_SKIP_IMAGES,he);let $i=E.isDataArrayTexture||E.isData3DTexture,hs=U.isDataArrayTexture||U.isData3DTexture;if(E.isDepthTexture){let fe=kt.get(E),nn=kt.get(U),jn=kt.get(fe.__renderTarget),Le=kt.get(nn.__renderTarget);gt.bindFramebuffer(L.READ_FRAMEBUFFER,jn.__webglFramebuffer),gt.bindFramebuffer(L.DRAW_FRAMEBUFFER,Le.__webglFramebuffer);for(let Ze=0;Ze<Tt;Ze++)$i&&(L.framebufferTextureLayer(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,kt.get(E).__webglTexture,$,he+Ze),L.framebufferTextureLayer(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,kt.get(U).__webglTexture,vt,ze+Ze)),L.blitFramebuffer(Ot,Yt,Ot+Pt,Yt+yt,Lt,le,Lt+Pt,le+yt,L.DEPTH_BUFFER_BIT,L.NEAREST);gt.bindFramebuffer(L.READ_FRAMEBUFFER,null),gt.bindFramebuffer(L.DRAW_FRAMEBUFFER,null)}else if($!==0||E.isRenderTargetTexture||kt.has(E)){let fe=kt.get(E),nn=kt.get(U);gt.bindFramebuffer(L.READ_FRAMEBUFFER,G),gt.bindFramebuffer(L.DRAW_FRAMEBUFFER,Y);for(let jn=0;jn<Tt;jn++)$i?L.framebufferTextureLayer(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,fe.__webglTexture,$,he+jn):L.framebufferTexture2D(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,fe.__webglTexture,$),hs?L.framebufferTextureLayer(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,nn.__webglTexture,vt,ze+jn):L.framebufferTexture2D(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,nn.__webglTexture,vt),$!==0?L.blitFramebuffer(Ot,Yt,Ot+Pt,Yt+yt,Lt,le,Lt+Pt,le+yt,L.COLOR_BUFFER_BIT,L.NEAREST):hs?L.copyTexSubImage3D(It,vt,Lt,le,ze+jn,Ot,Yt,Pt,yt):L.copyTexSubImage2D(It,vt,Lt,le,Ot,Yt,Pt,yt);gt.bindFramebuffer(L.READ_FRAMEBUFFER,null),gt.bindFramebuffer(L.DRAW_FRAMEBUFFER,null)}else hs?E.isDataTexture||E.isData3DTexture?L.texSubImage3D(It,vt,Lt,le,ze,Pt,yt,Tt,Ee,pn,Pe.data):U.isCompressedArrayTexture?L.compressedTexSubImage3D(It,vt,Lt,le,ze,Pe.width,Pe.height,Tt,Ee,Pe.data):L.texSubImage3D(It,vt,Lt,le,ze,Pt,yt,Tt,Ee,pn,Pe):E.isDataTexture?L.texSubImage2D(L.TEXTURE_2D,vt,Lt,le,Pt,yt,Ee,pn,Pe.data):E.isCompressedTexture?L.compressedTexSubImage2D(L.TEXTURE_2D,vt,Lt,le,Pe.width,Pe.height,Ee,Pe.data):L.texSubImage2D(L.TEXTURE_2D,vt,Lt,le,Pt,yt,Ee,pn,Pe);gt.pixelStorei(L.UNPACK_ROW_LENGTH,Mn),gt.pixelStorei(L.UNPACK_IMAGE_HEIGHT,_e),gt.pixelStorei(L.UNPACK_SKIP_PIXELS,cs),gt.pixelStorei(L.UNPACK_SKIP_ROWS,mn),gt.pixelStorei(L.UNPACK_SKIP_IMAGES,Wa),vt===0&&U.generateMipmaps===!0&&U.mipmapsAutoUpdate===!0&&L.generateMipmap(It),gt.unbindTexture()},this.initRenderTarget=function(E){kt.get(E).__webglFramebuffer===void 0&&qt.setupRenderTarget(E)},this.initTexture=function(E){E.isCubeTexture?qt.setTextureCube(E,0):E.isData3DTexture?qt.setTexture3D(E,0):E.isDataArrayTexture||E.isCompressedArrayTexture?qt.setTexture2DArray(E,0):qt.setTexture2D(E,0),gt.unbindTexture()},this.resetState=function(){K=0,X=0,j=null,gt.reset(),_t.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Hn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=ue._getDrawingBufferColorSpace(t),e.unpackColorSpace=ue._getUnpackColorSpace()}};var Mu=i=>i<=.04045?i/12.92:((i+.055)/1.055)**2.4,Py=i=>i<=.0031308?i*12.92:1.055*i**.4166666666666667-.055;function rc(i){let t=i.replace("#","");t.length<6&&(t=[...t.slice(0,3)].map(n=>n+n).join(""));let e=parseInt(t.slice(0,6),16);return Number.isNaN(e)?[.5,.5,.5]:[(e>>16&255)/255,(e>>8&255)/255,(e&255)/255]}function ac([i,t,e]){let n=Mu(i),s=Mu(t),r=Mu(e),a=Math.cbrt(.4122214708*n+.5363325363*s+.0514459929*r),o=Math.cbrt(.2119034982*n+.6806995451*s+.1073969566*r),l=Math.cbrt(.0883024619*n+.2817188376*s+.6299787005*r);return[.2104542553*a+.793617785*o-.0040720468*l,1.9779984951*a-2.428592205*o+.4505937099*l,.0259040371*a+.7827717662*o-.808675766*l]}var mp=([i,t,e])=>{let n=(i+.3963377774*t+.2158037573*e)**3,s=(i-.1055613458*t-.0638541728*e)**3,r=(i-.0894841775*t-1.291485548*e)**3;return[4.0767416621*n-3.3077115913*s+.2309699292*r,-1.2684380046*n+2.6097574011*s-.3413193965*r,-.0041960863*n-.7034186147*s+1.707614701*r]};function bt(i,t,e){let n=e*Math.PI/180;for(let s=t;s>0;s-=.004){let r=[i,s*Math.cos(n),s*Math.sin(n)];if(mp(r).every(a=>a>=-5e-4&&a<=1.0005))return r}return[i,0,0]}var oc=i=>mp(i).map(t=>Math.min(1,Math.max(0,Py(Math.max(0,t))))),gp=i=>{let[,t,e]=ac(rc(i));return Math.hypot(t,e)<.02?270:(Math.atan2(e,t)*180/Math.PI+360)%360},xp=i=>{let[,t,e]=ac(rc(i));return Math.hypot(t,e)},re=(i,t,e)=>[i[0]+(t[0]-i[0])*e,i[1]+(t[1]-i[1])*e,i[2]+(t[2]-i[2])*e],Iy=(i,t=1)=>{let[e,n,s]=oc(i).map(r=>Math.round(r*255));return t===1?`rgb(${e},${n},${s})`:`rgba(${e},${n},${s},${t})`},_p=(i,t)=>{for(let[e,n]of Object.entries(t))i.setProperty(`--${e}`,Iy(n)),i.setProperty(`--${e}-rgb`,oc(n).map(s=>Math.round(s*255)).join(" "))};var lc=class{constructor(t,e){B(this,"now",t);B(this,"least",e);B(this,"times",[]);B(this,"all",0);B(this,"slow",0);B(this,"rest",0);B(this,"from",null)}frame(t){this.times.push(t),this.all+=t;let e=this.times.length;if(e<45&&(e<9||this.all<2e3))return!1;let n=this.times.sort((r,a)=>r-a)[e>>1];this.times=[],this.all=0;let s=this.now;return this.look(n),this.now!==s}look(t){if(this.rest>0){this.rest--;return}if(this.from){if(t<=this.from.ms*.85)this.from=null;else if(this.from.tries>1||this.now<=this.least){this.now=this.from.now,this.from=null,this.rest=60;return}}this.slow=t>20.5?this.slow+1:0,t<=20.5&&(this.from=null),!(this.now<=this.least||!this.from&&this.slow<2||!this.slow)&&(this.from={now:this.from?.now??this.now,ms:this.from?.ms??t,tries:(this.from?.tries??0)+1},this.now=Math.max(this.least,this.now*.8))}};var Ly=[{name:["Baliza aberta","Open goal"],hint:["Desenhe o caminho da bola at\xE9 \xE0 baliza","Draw the way of the ball into the goal"],ball:[.6,13],aims:["goal","first","corner"]},{name:["O mais novo \xE0 baliza","The youngest in goal"],hint:["Aponte para longe das m\xE3os","Aim away from the hands"],ball:[-1.2,15],keeper:.1,tall:.78,aims:["goal","first","corner"]},{name:["D\xE1 a volta","Around"],hint:["Desenhe uma curva: a bola vai por onde for o dedo","Draw a bend: the ball goes where the finger went"],ball:[.4,17],foes:[{at:[.1,9.2]}],keeper:.2,aims:["goal","bend","first"]},{name:["O pneu","The tyre"],hint:["Passe a bola por dentro do pneu","Put the ball through the tyre"],ball:[-.5,12],tyre:[.2,1.22],aims:["goal","tyre","first"]},{name:["D\xE1 e corre","Give and go"],hint:["Acabe o tra\xE7o em cima de quem est\xE1 sozinho","End your line on whoever is free"],ball:[-2.6,24],mates:[{at:[1.9,15],run:[1.5,11.5]}],foes:[{at:[-1.6,15.5]}],keeper:.3,aims:["goal","first","corner"]},{name:["O cabrito","The goat"],hint:["Espere que o cabrito passe","Let the goat go by"],ball:[.9,16],goats:[{at:[-2.6,8.6],walk:[2.8,8.2]}],keeper:.2,aims:["goal","first","corner"]},{name:["Barreira","The wall"],ball:[1.7,18.5],foes:[{at:[.35,9.6]},{at:[.95,9.55]},{at:[1.55,9.6]}],keeper:.42,aims:["goal","bend","corner"]},{name:["O vaiv\xE9m","Back and forth"],ball:[-1.4,19],foes:[{at:[-2.6,10],walk:[1.6,10]},{at:[2.2,6.4],walk:[-1.4,6.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["Tabela","One two"],ball:[2.4,27],mates:[{at:[-1.6,19],run:[-1.9,17]},{at:[2.5,14],run:[1.9,9.8]}],foes:[{at:[1.5,18.6]},{at:[-.8,10.2]}],keeper:.5,aims:["goal","first","corner"]},{name:["Do canto da \xE1rea","From the edge"],ball:[-5.4,13],foes:[{at:[-3.4,8.2]},{at:[-2.6,7.8]}],keeper:.62,aims:["goal","bend","corner"]},{name:["Pneu ao canto","Tyre in the corner"],ball:[-1.2,15],foes:[{at:[.2,7.6]}],tyre:[1.62,1.3],keeper:.3,aims:["goal","tyre","bend"]},{name:["De longe","From far"],ball:[.2,26],foes:[{at:[-.9,15.5],walk:[.9,15.5]},{at:[1.9,9]},{at:[-2.2,9]}],keeper:.55,aims:["goal","bend","first"]},{name:["O pastor","The shepherd"],ball:[-.6,20.5],goats:[{at:[-3,13.2],walk:[2.4,12.8]},{at:[3.1,7.6],walk:[-2.4,8]}],foes:[{at:[.5,10.4]}],keeper:.5,aims:["goal","first","bend"]},{name:["Tr\xEAs toques","Three touches"],ball:[-2.8,30],mates:[{at:[2.7,23],run:[2.9,20.5]},{at:[-2.4,15],run:[-1.5,11.5]}],foes:[{at:[-1.2,23]},{at:[1.5,14.6]},{at:[-.5,7]}],keeper:.55,aims:["goal","first","bend"]},{name:["Corredor","The corridor"],ball:[.3,21],foes:[{at:[-.85,13.4]},{at:[1.15,13.2]},{at:[.15,7.2]}],keeper:.55,aims:["goal","bend","corner"]},{name:["Quase sem \xE2ngulo","Hardly an angle"],ball:[-6.3,5.2],foes:[{at:[-4.3,3.1]}],keeper:.45,aims:["goal","bend","corner"]},{name:["Por cima da barreira","Over the wall"],ball:[-1.4,17.5],foes:[{at:[-.9,9.4]},{at:[-.3,9.35]},{at:[.3,9.4]}],tyre:[-1.55,1.3],keeper:.35,aims:["goal","bend","tyre"]},{name:["No poste e dentro","In off the post"],ball:[1.1,15.5],foes:[{at:[.2,8.4],walk:[1.6,8.4]}],keeper:.6,aims:["goal","first","post"]},{name:["A final","The final"],ball:[2.2,29],mates:[{at:[-2.4,21],run:[-2.6,18.5]},{at:[2.8,15.5],run:[2.4,11.5]}],foes:[{at:[.9,21.5],walk:[2.2,21]},{at:[-1.4,11.8],walk:[.6,11.8]},{at:[1.2,6.6],walk:[-.6,6.6]}],keeper:.8,aims:["goal","first","corner"]},{name:["O dono da rua","King of the street"],ball:[-1.5,28],mates:[{at:[2.3,21],run:[2.5,18]},{at:[-2.7,16],run:[-2.3,11.5]}],foes:[{at:[.4,20.5],walk:[-1.6,20.5]},{at:[.6,12.5],walk:[2.2,12.5]},{at:[-.8,6.8]}],goats:[{at:[3.4,9.4],walk:[-.4,9.2]}],keeper:.92,aims:["goal","bend","first"]},{name:["Os gigantes","The giants"],hint:["Por cima n\xE3o d\xE1: contorne-os","There is no way over them: go around"],ball:[.3,16.5],foes:[{at:[-.45,8.8],tall:1.36},{at:[.5,8.8],tall:1.36}],keeper:.25,aims:["goal","bend","first"]},{name:["O pneu passeia","The tyre goes for a walk"],hint:["Aponte para onde o pneu vai estar","Aim at where the tyre will be"],ball:[.4,12.5],tyre:[0,1.2],swing:1.1,keeper:.2,tall:.8,aims:["goal","tyre","first"]},{name:["A miudagem","The little ones"],hint:["S\xE3o baixinhos: passe-lhes por cima","They are small: go over them"],ball:[-1.1,17],foes:[{at:[-1.3,8.2],tall:.7},{at:[-.75,8.1],tall:.66},{at:[-.2,8.15],tall:.72},{at:[.35,8.2],tall:.66}],keeper:.4,aims:["goal","first","corner"]},{name:["Contra-ataque","On the break"],ball:[-3.2,29],mates:[{at:[2.8,18.5],run:[1.9,15]}],foes:[{at:[-1.5,19.5]},{at:[-.9,7.4],walk:[.9,7.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["O rebanho","The herd"],ball:[.8,18],goats:[{at:[-3,12],walk:[2.6,11.8]},{at:[2.9,9],walk:[-2.6,9.2]},{at:[-2.4,6],walk:[2.4,6.2]}],keeper:.3,aims:["goal","first","corner"]},{name:["M\xE3os compridas","Long arms"],hint:["Quem est\xE1 \xE0 baliza chega longe: s\xF3 o canto serve","This keeper reaches far: only the corner will do"],ball:[-.8,17],keeper:.34,tall:1.22,aims:["goal","corner","bend"]},{name:["Ziguezague","Zigzag"],ball:[-.4,22],foes:[{at:[-.9,15.5]},{at:[.7,11.8]},{at:[-.7,8.2]},{at:[.9,5]}],keeper:.35,aims:["goal","bend","first"]},{name:["Pneu fugitivo","Runaway tyre"],ball:[1.3,16],foes:[{at:[.4,8],walk:[-1,8]}],tyre:[.4,1.28],swing:1.3,keeper:.25,aims:["goal","tyre","bend"]},{name:["Do meio da rua","From halfway"],ball:[-.3,31],foes:[{at:[.4,17]},{at:[-1.6,10],walk:[1.4,10]}],keeper:.45,aims:["goal","bend","corner"]},{name:["A correr","On the run"],hint:["Estes correm: escolha bem o momento","These ones run: pick your moment"],ball:[.6,18.5],foes:[{at:[-2.8,11],walk:[2.8,11],quick:2.1},{at:[2.6,6.8],walk:[-2.6,6.8],quick:1.7}],keeper:.45,aims:["goal","first","bend"]},{name:["Todos \xE0 bola","After the ball"],hint:["Correm para a bola a cada toque: chame-os e passe","They run for the ball at each touch: draw them in and pass"],ball:[-2.4,25],mates:[{at:[2.7,20.5],run:[2.9,18]},{at:[-2.7,14],run:[-1.9,12.5]}],foes:[{at:[.4,13.2],hunts:!0},{at:[1.5,11.3],hunts:!0},{at:[.4,5.3],hunts:!0}],keeper:.45,aims:["goal","first","corner"]},{name:["M\xE3e e filhos","Mother and children"],ball:[1.6,18],foes:[{at:[.7,9],walk:[1.5,9],tall:1.34},{at:[0,8.4],tall:.66},{at:[-.7,8.4],tall:.7}],keeper:.5,aims:["goal","corner","bend"]},{name:["Tabela com pressa","One two in a hurry"],ball:[-2.2,28],mates:[{at:[1.9,20.5],run:[2.1,17]},{at:[-2.6,14],run:[-1.4,9.6]}],foes:[{at:[-.4,21],walk:[-1.8,21],quick:1.6},{at:[.9,10.8],quick:1.6,walk:[1.9,10.8]},{at:[.7,6.2]}],keeper:.55,aims:["goal","first","corner"]},{name:["Do outro canto","From the other corner"],ball:[6.2,6.4],foes:[{at:[4.1,4.1],tall:1.2}],goats:[{at:[2.6,3.2],walk:[-1.8,3.4]}],keeper:.45,aims:["goal","bend","corner"]},{name:["Hora do pasto","Grazing time"],ball:[-1.2,22],goats:[{at:[-3.2,14.6],walk:[2.2,14.2]},{at:[3,7],walk:[-2.2,7.2]}],foes:[{at:[.2,10.6],walk:[-1.4,10.6]},{at:[1.5,9.8],tall:.7}],keeper:.5,aims:["goal","first","bend"]},{name:["Beijo no poste","Kiss the post"],ball:[-1.4,17],foes:[{at:[-.7,9],tall:1.3},{at:[1.2,7.4],walk:[-.2,7.4]}],keeper:.55,aims:["goal","post","bend"]},{name:["Quatro toques","Four touches"],ball:[2.6,33],mates:[{at:[-2.2,27],run:[-2.4,24.5]},{at:[2.4,20],run:[2.5,17.5]},{at:[-2,13.5],run:[-1.2,10.5]}],foes:[{at:[.8,26.5]},{at:[-.7,18.8]},{at:[1.2,12]},{at:[.4,6.4],walk:[-.8,6.4]}],keeper:.55,aims:["goal","first","corner"]},{name:["A muralha","The rampart"],ball:[.2,19.5],foes:[{at:[-1.2,10],tall:1.36},{at:[-.4,9.9],tall:1.36},{at:[.4,9.9],tall:1.36},{at:[1.15,10],tall:.66}],keeper:.36,aims:["goal","bend","corner"]},{name:["Agulha no palheiro","Needle in a haystack"],ball:[-.9,20],foes:[{at:[-1.8,12],walk:[1.2,12],quick:1.4},{at:[.6,7.6],tall:.72}],goats:[{at:[2.8,9.8],walk:[-2.2,9.6]}],tyre:[-.3,1.34],swing:1.2,keeper:.4,aims:["goal","tyre","first"]},{name:["A desforra","The rematch"],ball:[-2.4,30],mates:[{at:[2.2,22],run:[2.6,19]},{at:[-2.6,15],run:[-2,11]}],foes:[{at:[0,22],walk:[-1.8,22],quick:1.4},{at:[1,12.4],walk:[-.6,12.4]},{at:[-1.1,7],tall:1.3},{at:[.5,5],walk:[-.3,5]}],keeper:.86,tall:1.14,aims:["goal","bend","corner"]},{name:["A lenda do bairro","Legend of the street"],ball:[1.8,32],mates:[{at:[-2.5,24.5],run:[-2.6,21.5]},{at:[2.7,18],run:[2.6,14.5]},{at:[-2.3,13.5],run:[-1.6,11.6]}],foes:[{at:[1.5,18.6],hunts:!0},{at:[-1,12.6],hunts:!0},{at:[.9,8.4],tall:1.34},{at:[-1,7.2],tall:1.3},{at:[-.4,4.4],walk:[.7,4.4],quick:1.5}],goats:[{at:[3.3,12.4],walk:[-.8,12.2]}],keeper:.92,tall:1.14,aims:["goal","first","bend"]},{name:["Futebol de fim de tarde","Late afternoon football"],ball:[-1.6,17.5],foes:[{at:[-.7,10],walk:[.9,10]},{at:[.9,6],tall:.7}],keeper:.4,aims:["goal","first","corner"]},{name:["O port\xE3o","The gate"],hint:["H\xE1 uma porta entre os dois gigantes","There is a door between the two giants"],ball:[.2,18],foes:[{at:[-1.15,9],tall:1.36},{at:[1,9],tall:1.36}],keeper:.42,aims:["goal","bend","corner"]},{name:["Cabrito na \xE1rea","A goat in the box"],ball:[2.6,26],mates:[{at:[-2,17],run:[-1.7,13.5]}],foes:[{at:[1.9,18.6]},{at:[-.4,6.8],walk:[-1.6,6.8]}],goats:[{at:[2.9,9.6],walk:[-2.4,9.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["Pneu e tabela","Tyre and one two"],ball:[-2.6,25],mates:[{at:[2.1,17],run:[1.7,13.5]}],foes:[{at:[-.8,17.4]},{at:[.6,7.6]}],tyre:[-.7,1.26],keeper:.35,aims:["goal","tyre","first"]},{name:["Escadinha","Little steps"],hint:["Do mais baixo ao mais alto: escolha o lado","From the shortest to the tallest: pick a side"],ball:[.5,18.5],foes:[{at:[-1.2,9.2],tall:.66},{at:[-.5,9.1],tall:.86},{at:[.2,9.1],tall:1.1},{at:[.95,9.2],tall:1.36}],keeper:.45,aims:["goal","bend","corner"]},{name:["Sem parar","Without a rest"],ball:[-.7,20],foes:[{at:[-2.4,12.6],walk:[2.2,12.6],quick:1.5},{at:[2.2,9],walk:[-2.2,9],quick:1.8},{at:[-1.4,5.6],walk:[1.4,5.6]}],keeper:.4,aims:["goal","first","bend"]},{name:["Livre \xE0 entrada","Free kick on the edge"],ball:[-2.6,16],foes:[{at:[-2.05,7.6],tall:1.1},{at:[-1.45,7.4]},{at:[-.85,7.3],tall:1.1}],keeper:.5,aims:["goal","bend","corner"]},{name:["Atr\xE1s de si","Right behind"],hint:["Passe antes que cheguem","Pass before they get there"],ball:[2.2,27],mates:[{at:[-2.4,21.5],run:[-2.6,19]},{at:[2.5,15],run:[1.8,12.5]}],foes:[{at:[-.3,14],hunts:!0},{at:[-1.4,11.5],hunts:!0},{at:[-.5,6],walk:[.8,6]}],keeper:.5,aims:["goal","first","corner"]},{name:["Linha de fundo","By the goal line"],ball:[-5.8,6.6],foes:[{at:[-3.8,4.4]},{at:[-1.7,3.4],walk:[.4,3.4],tall:.72}],keeper:.5,aims:["goal","bend","corner"]},{name:["A transum\xE2ncia","Moving the herd"],ball:[1,23],goats:[{at:[-3.2,15.4],walk:[2.6,15.2]},{at:[3.2,11.4],walk:[-2.6,11.6]},{at:[-3,7.6],walk:[2.6,7.4]}],foes:[{at:[.3,9.6],tall:1.2}],keeper:.45,aims:["goal","first","bend"]},{name:["Mira de el\xE1stico","Slingshot aim"],ball:[-1.8,18.5],foes:[{at:[-1.2,9.8],tall:1.3},{at:[.7,7.2],walk:[-.7,7.2]}],tyre:[.5,1.3],swing:1.25,keeper:.35,aims:["goal","tyre","bend"]},{name:["O gigante \xE0 baliza","The giant in goal"],hint:["Quase tapa a baliza: rente ao poste","Nearly fills the goal: close to the post"],ball:[.9,18],foes:[{at:[.4,9],tall:.7}],keeper:.38,tall:1.26,aims:["goal","corner","bend"]},{name:["Zigue, zague e golo","Zig, zag and goal"],ball:[-2.6,32],mates:[{at:[2.4,25.5],run:[2.6,23]},{at:[-2.4,19],run:[-2.5,16.5]},{at:[1.8,13.5],run:[1.2,11]}],foes:[{at:[-.8,25.5]},{at:[.6,18],quick:1.3,walk:[1.8,18]},{at:[-1,11.6]},{at:[.3,6.6],walk:[-.9,6.6]}],keeper:.6,aims:["goal","first","corner"]},{name:["A porta girat\xF3ria","The revolving door"],ball:[.3,20],foes:[{at:[-1.5,10],tall:1.34},{at:[1.4,10],tall:1.34},{at:[-1.1,8.4],walk:[1.1,8.4],quick:1.5}],keeper:.38,aims:["goal","first","bend"]},{name:["No ferro","Off the woodwork"],ball:[2,19],foes:[{at:[1.1,10.4]},{at:[.4,10.3],tall:1.2},{at:[-1,6.4],walk:[.4,6.4]}],keeper:.55,aims:["goal","post","bend"]},{name:["A festa do pasto","The pasture party"],ball:[2.4,29],mates:[{at:[-2.3,21.5],run:[-2.5,19]},{at:[2.5,15],run:[2,12.5]}],foes:[{at:[.4,21.8],quick:1.4,walk:[1.6,21.8]},{at:[-.8,7.6],tall:1.3}],goats:[{at:[3.2,9.8],walk:[-1.6,9.6]},{at:[-3.2,5.4],walk:[1.8,5.6]}],keeper:.6,aims:["goal","first","corner"]},{name:["Do lado de l\xE1","From the other side"],ball:[-.4,32],foes:[{at:[-1.4,18],walk:[.6,18]},{at:[1.3,11],tall:1.3},{at:[-.9,6.4],tall:.72}],keeper:.42,aims:["goal","bend","corner"]},{name:["A meia-final","The semi-final"],ball:[-2.2,31],mates:[{at:[2.5,23.5],run:[2.7,20.5]},{at:[-2.6,16],run:[-1.9,12]}],foes:[{at:[2.6,13.4],hunts:!0},{at:[1.7,10.6],hunts:!0},{at:[.8,7.4],tall:1.32},{at:[-.6,5],walk:[.5,5],quick:1.3}],keeper:.8,tall:1.1,aims:["goal","bend","corner"]},{name:["O trumuno da vida","The game of a lifetime"],ball:[-1.9,33],mates:[{at:[2.5,25.5],run:[2.7,22.5]},{at:[-2.7,19],run:[-2.6,15.5]},{at:[2.3,14],run:[1.6,11.8]}],foes:[{at:[-1.4,19],hunts:!0},{at:[1,13],hunts:!0},{at:[-.9,8.6],tall:1.36},{at:[1,7.4],tall:1.32},{at:[.5,4.6],walk:[-.8,4.6],quick:1.6}],goats:[{at:[-3.3,12.6],walk:[.8,12.4]},{at:[3.2,6],walk:[-1.4,6.2]}],keeper:.94,tall:1.16,aims:["goal","first","bend"]}],on=Ly.map((i,t)=>({id:t+1,...i}));var Ut=(i,t,e)=>i+(t-i)*e,Dt=(i,t=0,e=1)=>Math.min(e,Math.max(t,i)),ie=(i,t,e)=>{let n=Dt((e-i)/(t-i));return n*n*(3-2*n)},Bn=(i,t,e,n)=>Ut(i,t,1-Math.exp(-e*n));function ci(i){let t=i>>>0;return()=>{t=t+1831565813>>>0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Wi(i,t,e,n=10,s=0){let r=[];for(let a=0;a<=4;a++){let o=a/4*(Math.PI/2);r.push(new wt(Math.cos(Math.PI/2-o)*t,Math.sin(Math.PI/2-o)*t))}for(let a=1;a<5;a++){let o=a/5;r.push(new wt(Ut(t,e,o)*(1+s*Math.sin(Math.PI*Math.min(1,o*1.35))),-i*o))}for(let a=0;a<=4;a++){let o=a/4*(Math.PI/2);r.push(new wt(Math.max(1e-4,Math.cos(o)*e),-i-Math.sin(o)*e))}return new ca(r.reverse(),n).toNonIndexed().computeOut()}function os(i,t=16,e=.82,n=!0){let s=[],r=[],a=u=>Math.sign(u)*Math.abs(u)**e;for(let[u,h,d,f=0]of i)for(let m=0;m<=t;m++){let x=m/t*Math.PI*2;s.push(a(Math.sin(x))*h,u,a(Math.cos(x))*d+f)}let o=t+1;for(let u=0;u+1<i.length;u++)for(let h=0;h<t;h++){let d=u*o+h,f=d+1,m=d+o,x=m+1;r.push(d,f,m,f,x,m)}if(n)for(let[u,h]of[[0,!1],[i.length-1,!0]]){let d=s.length/3;s.push(0,i[u][0],i[u][3]??0);for(let f=0;f<t;f++)r.push(d,...h?[u*o+f,u*o+f+1]:[u*o+f+1,u*o+f])}let l=new Se;l.setAttribute("position",new ce(new Float32Array(s),3)),l.setIndex(r),l.computeVertexNormals();let c=l.getAttribute("normal");for(let u=0;u<i.length;u++){let h=u*o,d=h+t,f=c.getX(h)+c.getX(d),m=c.getY(h)+c.getY(d),x=c.getZ(h)+c.getZ(d),p=Math.hypot(f,m,x)||1;for(let g of[h,d])c.setXYZ(g,f/p,m/p,x/p)}return l}var vp=(i,t=0,e=0,n=0,s=1,r=1,a=1,o=16,l=12)=>new qn(i,o,l).scale(s,r,a).translate(t,e,n);function Cn(i,t=!0){let e=0,n=i.map(h=>{let d=h.g.index?h.g.toNonIndexed():h.g.clone();return h.m&&d.applyMatrix4(h.m),e+=d.getAttribute("position").count,d}),s=new Float32Array(e*3),r=new Float32Array(e*3),a=new Float32Array(e*3),o=new R,l=new R,c=0;n.forEach((h,d)=>{let f=h.getAttribute("position"),m=h.getAttribute("normal"),x=i[d].c??new Gt(1,1,1),p=i[d].shade;s.set(f.array,c*3),r.set(m.array,c*3);for(let g=0;g<f.count;g++){let v=p?p(o.fromBufferAttribute(f,g),l.fromBufferAttribute(m,g)):1;a[(c+g)*3]=x.r*v,a[(c+g)*3+1]=x.g*v,a[(c+g)*3+2]=x.b*v}c+=f.count,h.dispose()});let u=new Se;return u.setAttribute("position",new ce(s,3)),u.setAttribute("normal",new ce(r,3)),t&&u.setAttribute("color",new ce(a,3)),u}Se.prototype.computeOut=function(){let i=this.getAttribute("position"),t=this.getAttribute("normal"),e=0;for(let n=0;n<i.count;n++)e+=i.getX(n)*t.getX(n)+i.getZ(n)*t.getZ(n);if(e<0){for(let n=0;n<t.count;n++)t.setXYZ(n,-t.getX(n),-t.getY(n),-t.getZ(n));for(let n=0;n<i.count;n+=3){let s=[i.getX(n),i.getY(n),i.getZ(n)],r=[t.getX(n),t.getY(n),t.getZ(n)];i.setXYZ(n,i.getX(n+1),i.getY(n+1),i.getZ(n+1)),i.setXYZ(n+1,s[0],s[1],s[2]),t.setXYZ(n,t.getX(n+1),t.getY(n+1),t.getZ(n+1)),t.setXYZ(n+1,r[0],r[1],r[2])}}return this};var me=.145,Tn=32;function Ri(i,t,e,n,s,r=-1){let a=Math.max(.001,Math.hypot(t.x-i.x,t.z-i.z)),o=new Float32Array(Tn+1),l=0;for(let h=0;h<=Tn;h++)o[h]=Dt(e[h]??0,-.34*a,.34*a),Math.abs(o[h])>Math.abs(l)&&(l=o[h]);o[0]=o[Tn]=0;let c=a*(1+1.6*(l/a)**2)/n,u=s==="ground"?0:s==="pass"?Math.min(.16,.16*a*.1):9.8*c*c/8;return{a:i.clone(),b:t.clone(),lat:o,h:u,T:c,kind:s,to:r,bend:l,speed:n}}function Qe(i,t,e){let n=i.b.x-i.a.x,s=i.b.z-i.a.z,r=Math.hypot(n,s)||1,a=Dt(t)*Tn,o=Math.min(Tn-1,Math.floor(a)),l=Ut(i.lat[o],i.lat[o+1],a-o);return e.set(i.a.x+n*t-s/r*l,Math.max(me,Ut(i.a.y,i.b.y,t)+4*i.h*t*(1-t)),i.a.z+s*t+n/r*l)}var yp=new R;function Ca(i,t,e){let s=Math.max(0,t-.02),r=Math.min(1,t+.02);return Qe(i,r,e),Qe(i,s,yp),e.sub(yp).divideScalar((r-s)*i.T)}var Pa=(i,t=0)=>Float32Array.from({length:Tn+1},(e,n)=>{let s=n/Tn;return i*4*s*(1-s)*(1+t*(s-.5))});var _r=1/120,$e={w:5,h:2.1,d:1.7,r:.055},hi={r:.5,t:.12},Su={z:-4.45,h:1.3},wu={pace:3.7,run:.95,takes:.9},tn={bend:2.25,across:1.5,run:.1,hop:.17,plant:.14,fly:.34,lift:.55,low:1.05,z:.22},Ia=.92,Yn=new R,ln=new R,Dy=9.8,ui=class{constructor(t,e=()=>{},n=1){B(this,"level",t);B(this,"tell",e);B(this,"seed",n);B(this,"phase","aim");B(this,"t",0);B(this,"time",0);B(this,"ticks",0);B(this,"drawn",[]);B(this,"ball",{p:new R,v:new R,r:me,mode:"still",roll:new R,was:new R});B(this,"bodies",[]);B(this,"me");B(this,"keeper",null);B(this,"goats",[]);B(this,"tyre",null);B(this,"path",null);B(this,"s",0);B(this,"passes",0);B(this,"scored",!1);B(this,"hitPost",!1);B(this,"shot",null);B(this,"script",null);B(this,"line",0);B(this,"left",0);B(this,"rnd",ci(1));B(this,"read",{at:9,done:!1});B(this,"spring",null);this.reset()}reset(t=this.level){this.level=t,this.phase="aim",this.t=this.time=this.left=this.ticks=this.line=0,this.drawn.length=0,this.passes=0,this.scored=this.hitPost=!1,this.path=this.shot=this.spring=null,this.rnd=ci(t.id*977+this.seed);let e=(s,r,[a,o],l)=>({kind:s,n:r,at:new R(a,0,o),yaw:0,home:new R(a,0,o),to:l?new R(l[0],0,l[1]):null,pace:0,state:s==="foe"||s==="keeper"?"ready":"stand",t:0,jump:null,dive:null,size:s==="keeper"?t.tall??1:s==="foe"?t.foes[r-1].tall??1:1,quick:s==="foe"?t.foes[r-1].quick??1:1,hunt:s==="foe"&&t.foes[r-1].hunts?0:null,seed:r*1.7+t.id,was:new R(a,0,o)});this.ball.p.set(t.ball[0],me,t.ball[1]),this.ball.was.copy(this.ball.p),this.ball.v.set(0,0,0),this.ball.roll.set(0,0,0),this.ball.mode="still";let n=Yn.set(-t.ball[0],0,-t.ball[1]).normalize();this.me=e("me",0,[t.ball[0]-n.x*.95+n.z*.34,t.ball[1]-n.z*.95-n.x*.34]),this.keeper=t.keeper===void 0?null:e("keeper",9,[0,.5]),this.bodies=[this.me,...(t.mates??[]).map((s,r)=>e("mate",r+1,s.at,s.run)),...(t.foes??[]).map((s,r)=>e("foe",r+1,s.at,s.walk)),...this.keeper?[this.keeper]:[]],this.goats=(t.goats??[]).map((s,r)=>({at:new R(s.at[0],0,s.at[1]),was:new R(s.at[0],0,s.at[1]),home:new R(s.at[0],0,s.at[1]),to:new R(s.walk[0],0,s.walk[1]),yaw:Math.atan2(s.walk[0]-s.at[0],s.walk[1]-s.at[1]),speed:0,hop:0,seed:r*1.9})),this.tyre=t.tyre?{x:t.tyre[0],y:t.tyre[1],hits:0,push:0,through:!1}:null;for(let s of this.goats)this.graze(s,0),s.was.copy(s.at);for(let s of this.bodies)this.face(s,s===this.me?new R(0,0,0):this.ball.p,1)}face(t,e,n){let r=Math.atan2(e.x-t.at.x,e.z-t.at.z)-t.yaw;r-=Math.round(r/(Math.PI*2))*Math.PI*2,t.yaw+=r*n}set(t,e){t.state!==e&&(t.state=e,t.t=0)}get holder(){return this.me}mates(){return this.bodies.filter(t=>t.kind==="mate"&&t!==this.me)}soon(t,e,n){let s=t.to??t.home,r=Math.hypot(s.x-t.at.x,s.z-t.at.z),a=Math.max(0,e-.1)*5.4;return n.copy(t.at).lerp(s,r<.01?1:Dt(a/r))}play(t){this.phase==="aim"&&(this.path=t,this.phase="strike",this.t=0,this.s=0,this.set(this.me,"strike"),t.kind!=="pass"&&(this.shot=t),this.drawn.push({at:this.ticks,path:t}))}get between(){return this.left/_r}step(t){for(this.left+=t;this.left>=_r;)this.left-=_r,this.tick(_r)}tick(t){let e=this.script?.[this.line];e&&this.ticks>=e.at&&(this.line++,this.play(typeof e.path=="function"?e.path(this.ball.p):e.path)),this.time+=t,this.t+=t,this.ticks++,this.ball.was.copy(this.ball.p);for(let n of this.bodies)n.was.copy(n.at);for(let n of this.bodies)this.move(n,t);this.hang();for(let n of this.goats)n.was.copy(n.at),this.graze(n,t);if(this.phase==="strike"){let n=this.path,s=this.me,r=Ca(n,0,Yn).setY(0).normalize(),a=ie(0,.27,this.t);s.yaw=Ut(s.yaw,s.yaw+Fy(s.yaw,Math.atan2(r.x,r.z)),1-Math.exp(-t*16)),ln.set(this.ball.p.x-r.x*.43+r.z*.1,0,this.ball.p.z-r.z*.43-r.x*.1),s.at.lerp(ln,Dt(a*.3+.02)),this.t>=.36&&(this.phase="fly",this.t=0,this.ball.mode="path",this.launch(),this.tell({kind:"strike"}))}else(this.phase==="fly"||this.phase==="after")&&this.fly(t)}hang(){this.tyre&&this.level.swing&&!this.tyre.hits&&this.phase!=="after"&&(this.tyre.x=this.level.tyre[0]+this.level.swing*Math.sin(this.time*1.15))}graze(t,e){t.hop>0&&(t.hop=Math.max(0,t.hop-e));let n=Yn.subVectors(t.to,t.home).length(),s=n/1.55,r=.9,a=2*(s+r),o=(this.time+.35*s+t.seed)%a,l=o>s+r,c=Dt((l?o-s-r:o)/s),u=c*c*(3-2*c);t.at.lerpVectors(l?t.to:t.home,l?t.home:t.to,u),t.speed=c<1?6*c*(1-c)*n/s:0,t.yaw=Math.atan2(t.to.x-t.home.x,t.to.z-t.home.z)+(l?Math.PI:0)}launch(){let t=this.path;for(let e of this.bodies){if(e.kind==="mate"&&e!==this.me&&e.to&&this.set(e,"run"),e.kind!=="foe")continue;e.hunt!==null&&(e.hunt=wu.run);let n=9,s=0;for(let o=2;o<=40;o++){Qe(t,o/40,ln);let l=Math.hypot(ln.x-e.at.x,ln.z-e.at.z);l<n&&(n=l,s=o/40)}Qe(t,s,ln);let r=s*t.T,a=Math.max(0,r-.24)*2.1;if(n<1.7&&r>.1){let o=Math.min(n,a,.62);e.to=e.at.clone().add(Yn.set(ln.x-e.at.x,0,ln.z-e.at.z).setLength(n>.05?o:0)),e.home.copy(e.at),ln.y>1.05*e.size&&ln.y<2.35*e.size&&(e.jump={t:0,at:r,h:.42*e.size}),ln.y<2.4*e.size&&(e.state="block",e.t=0)}}this.spring=this.keeper?Ny(t):null,this.read={at:this.keeper?Ut(.3,.13,this.level.keeper):9,done:!1}}fly(t){let e=this.ball,n=Yn.copy(e.p);if(e.mode==="path"){let s=this.path;if(this.s+=t/s.T,this.s>=1){if(s.kind==="pass"){let r=this.bodies.find(a=>a.kind!=="foe"&&a.kind!=="keeper"&&a.n===s.to&&a!==this.me);if(r&&Math.hypot(r.at.x-s.b.x,r.at.z-s.b.z)<1.3){this.receive(r);return}}Qe(s,1,e.p),Ca(s,1,e.v),e.mode="free"}else Qe(s,this.s,e.p),e.v.subVectors(e.p,n).divideScalar(t)}else if(e.mode==="free"){if(e.v.y-=Dy*t,e.v.multiplyScalar(1-.1*t),e.p.addScaledVector(e.v,t),e.p.y<me)if(e.p.y=me,e.v.y<-.7)this.tell({kind:"bounce",v:-e.v.y,x:e.p.x,z:e.p.z}),e.v.y*=-.52,e.v.x*=.82,e.v.z*=.82;else{e.v.y=0;let s=Math.exp(-t*.9);e.v.x*=s,e.v.z*=s}this.netting(t)}else if(e.mode==="held"&&this.keeper){let s=this.keeper.dive?.hands;s&&e.p.lerp(s,.5);return}e.roll.set(e.v.z,0,-e.v.x).multiplyScalar(1/me),e.mode!=="held"&&this.meet(n),this.phase==="fly"&&this.judge(n)}meet(t){let e=this.ball,n=$e;for(let s of[-n.w/2,n.w/2]){let r=e.p.x-s,a=e.p.z,o=Math.hypot(r,a),l=me+n.r;o<l&&e.p.y<n.h+.05&&this.bump(r/o,0,a/o,l-o,.62,"post")}{let s=e.p.y-n.h,r=e.p.z,a=Math.hypot(s,r),o=me+n.r;a<o&&Math.abs(e.p.x)<n.w/2+.1&&this.bump(0,s/a,r/a,o-a,.62,"post")}if(e.p.z<Su.z+me&&e.p.y<Su.h&&this.bump(0,0,1,Su.z+me-e.p.z,.45,"wall"),this.tyre){let s=this.tyre,r=e.p.x-s.x,a=e.p.y-s.y,o=Math.hypot(r,a)||1e-6,l=r-r/o*hi.r,c=a-a/o*hi.r,u=Math.hypot(l,c,e.p.z)||1e-6,h=me*.8+hi.t;if(u<h){let d=e.v.z;this.bump(l/u,c/u,e.p.z/u,h-u,.45,"tyre"),d<-1&&(s.hits++,s.push=Dt(d*.13,-3.2,0),this.tell({kind:"tyre"}))}}for(let s of this.goats){let r=Math.sin(s.yaw),a=Math.cos(s.yaw),o=Dt((e.p.x-s.at.x)*r+(e.p.z-s.at.z)*a,-.3,.42),l=e.p.x-s.at.x-r*o,c=e.p.y-(o>.3?.78:.6),u=e.p.z-s.at.z-a*o,h=Math.hypot(l,c,u),d=me+.17;h<d&&(this.bump(l/h,c/h,u/h,d-h,.4,"block"),s.hop||(s.hop=.62,this.tell({kind:"goat"})),this.lose("goat"))}for(let s of this.bodies){if(s.kind!=="foe"&&s.kind!=="keeper")continue;if(s.kind==="keeper"){this.phase==="fly"&&!this.scored&&this.save(s);continue}let r=e.p.x-s.at.x,a=e.p.z-s.at.z,o=Math.hypot(r,a),l=.21*s.size+me,c=e.p.y-s.at.y;o<l&&c>0&&c<1.62*s.size&&(this.bump(r/(o||1),.12,a/(o||1),l-o,.34,"block"),this.phase==="fly"&&(this.tell({kind:"block",n:s.n}),this.lose("blocked")))}}bump(t,e,n,s,r,a){let o=this.ball,l=o.v.x*t+o.v.y*e+o.v.z*n;o.mode="free",o.p.x+=t*s,o.p.y+=e*s,o.p.z+=n*s,!(l>=0)&&(o.v.x-=(1+r)*l*t,o.v.y-=(1+r)*l*e,o.v.z-=(1+r)*l*n,a==="block"&&o.v.multiplyScalar(.72),a==="post"&&(this.hitPost=!0,this.tell({kind:"post"})))}netting(t){let e=this.ball,n=$e;if(!this.scored||e.p.z>0)return;let s=(l,c,u,h)=>{if(h<=0)return;let d=e.v.x*l+e.v.y*c+e.v.z*u,f=620*h-30*d;e.v.x+=l*f*t,e.v.y+=c*f*t,e.v.z+=u*f*t;let m=Math.exp(-t*7);e.v.multiplyScalar(m)},r=Math.hypot(n.h,n.d),a=-n.d/r,o=n.h/r;s(0,a,o,-(e.p.z*o+(e.p.y-n.h)*a)+.04),s(-1,0,0,e.p.x+me-n.w/2),s(1,0,0,-e.p.x+me-n.w/2)}judge(t){let e=this.ball,n=$e,s=Math.hypot(e.v.x,e.v.z);if(t.z>0&&e.p.z<=0){let r=t.z/(t.z-e.p.z),a=Ut(t.x,e.p.x,r),o=Ut(t.y,e.p.y,r);if(this.tyre&&Math.hypot(a-this.tyre.x,o-this.tyre.y)<hi.r&&(this.tyre.through=!0),Math.abs(a)<n.w/2&&o<n.h){this.goal(a,o);return}this.lose(this.hitPost?"post":o>=n.h&&Math.abs(a)<n.w/2+.6?"over":"wide");return}e.mode==="free"&&this.t>.3&&(Math.abs(e.p.x)>13||e.p.z>36?this.lose(this.hitPost?"post":"lost"):s<.7&&e.p.y<.3?this.lose(this.hitPost?"post":"short"):this.t>5&&this.lose("lost"))}goal(t,e){this.scored=!0,this.phase="after",this.t=0;let n=this.shot??this.path,s={goal:!0,bend:Math.abs(n.bend)>1.05,corner:Math.abs(t)>$e.w/2-.85&&e>$e.h-.85,first:!0,post:this.hitPost,tyre:!!this.tyre?.through};this.ball.mode==="path"&&(Ca(this.path,Math.min(1,this.s),this.ball.v),this.ball.mode="free");for(let r of this.bodies)this.set(r,r.kind==="me"||r.kind==="mate"?"joy":r.dive?r.state:"sorry");this.tell({kind:"goal",caps:this.level.aims.map(r=>s[r])})}cheer(){this.scored=!0,this.phase="after",this.t=0;for(let t of this.bodies)this.set(t,t.kind==="me"||t.kind==="mate"?"joy":"sorry")}lose(t){if(!(this.phase!=="fly"&&!(t==="stolen"&&this.phase==="aim"))){this.phase="after",this.t=0,this.ball.mode==="path"&&(Ca(this.path,Math.min(1,this.s),this.ball.v),this.ball.mode="free"),this.set(this.me,"sorry");for(let e of this.mates())this.set(e,"sorry");this.tell({kind:"miss",why:t})}}receive(t){let e=this.ball,n=this.me;this.passes++,e.mode="still",e.v.set(0,0,0),this.path=null,this.phase="aim",this.t=0,n.kind="mate",n.to=null,n.home.copy(n.at),this.set(n,"stand");let s=n.n;t.kind="me",this.me=t,this.set(t,"stand"),t.to=null,e.p.set(t.at.x,me,t.at.z);let r=Yn.set(-e.p.x,0,-e.p.z).normalize();e.p.addScaledVector(r,.72),e.p.x-=r.z*.12,e.p.z+=r.x*.12;for(let a of this.bodies)a.kind==="foe"&&(a.jump=null,a.state==="block"&&this.set(a,"ready"),a.to=null,a.home.copy(a.at));this.tell({kind:"received",n:t.n})}move(t,e){t.t+=e;let n=this.ball;if(t.jump){t.jump.t+=e;let s=(t.jump.t-(t.jump.at-.27))/.54;t.at.y=s>0&&s<1?t.jump.h*4*s*(1-s):0,s>=1&&(t.jump=null,t.at.y=0)}if(t.kind==="keeper"){this.keep(t,e);return}if(t.state==="run"&&t.to){let s=Yn.set(t.to.x-t.at.x,0,t.to.z-t.at.z),r=s.length();if(r>.08){t.pace=Ut(t.pace,5.4,1-Math.exp(-e*7));let a=Math.min(r,5.4*e);t.at.addScaledVector(s.normalize(),a),this.face(t,ln.copy(t.at).add(s),1-Math.exp(-e*12))}else t.pace*=Math.exp(-e*9),this.set(t,"stand");return}if(t.kind==="foe"&&t.hunt&&t.state!=="block"&&this.phase!=="after"){this.chase(t,e);return}if(t.kind==="foe"){if(this.face(t,n.p,1-Math.exp(-e*8)),t.state==="block"&&t.to){let s=Yn.set(t.to.x-t.at.x,0,t.to.z-t.at.z),r=s.length();t.t>.24&&r>.02&&t.at.addScaledVector(s.normalize(),Math.min(r,2.1*e))}else if(t.to&&t.state==="ready"&&this.phase!=="after"){let s=.5-.5*Math.cos(this.time*1.25*t.quick+t.seed);t.at.lerpVectors(t.home,t.to,s)}}else t.state==="stand"&&this.phase!=="strike"&&this.face(t,t===this.me?ln.set(0,0,0):n.p,1-Math.exp(-e*6))}chase(t,e){t.hunt=Math.max(0,t.hunt-e),t.to=null;let n=this.ball,s=this.path?.kind==="pass"&&this.phase==="fly"?this.path.b:n.p,r=(t.n%3-1)*.55,a=Yn.set(s.x+r-t.at.x,0,s.z-.5-t.at.z),o=a.length();if(this.phase==="aim"&&Math.hypot(n.p.x-t.at.x,n.p.z-t.at.z)<wu.takes){t.hunt=0,this.set(t,"ready"),n.mode="free",n.v.set((t.at.x-n.p.x)*2.4,1.1,5.2),this.lose("stolen");return}t.pace=Ut(t.pace,wu.pace,1-Math.exp(-e*7)),o>.05&&t.at.addScaledVector(a.normalize(),Math.min(o,t.pace*e)),this.face(t,s,1-Math.exp(-e*12)),!t.hunt||o<=.05?(t.pace=0,this.set(t,"ready")):this.set(t,"run"),t.home.copy(t.at)}keep(t,e){let n=this.ball,s=this.level.keeper;if(t.dive){this.dive(t,e);return}if(this.spring&&this.phase==="fly"&&n.mode==="path"){this.vault(t,e);return}if(this.phase==="aim"||this.phase==="strike"){let p=Dt(n.p.x*.13,-.8,.8);t.at.x=Ut(t.at.x,p,1-Math.exp(-e*3)),this.face(t,n.p,1-Math.exp(-e*6));return}if(this.phase!=="fly"||n.v.z>-1||!this.path||this.path.kind==="pass"){this.face(t,n.p,1-Math.exp(-e*6));return}if(this.t<this.read.at)return;let r=(n.p.z-t.at.z)/-n.v.z;if(r<0)return;let a=n.p.x+n.v.x*r,o=Dt(n.mode==="path"?Qe(this.path,Dt(this.s+r/this.path.T),ln).y:n.p.y+n.v.y*r-4.9*r*r,.2,2.25);if(Math.abs(a)>$e.w/2+.75)return;let l=Math.abs(a-t.at.x),c=Ut(2.2,5,s),u=Math.hypot(l,o-.75*t.size),h=Math.max(0,u-.95*t.size)/c+.2;if(r>h+.1&&l>.2){t.at.x+=Math.sign(a-t.at.x)*Math.min(l,2.5*e),this.set(t,"ready");return}if(r>h+.03)return;let d=new R(t.at.x,.72*t.size,t.at.z),f=new R(Dt(a,-$e.w/2-.15,$e.w/2+.15),o,t.at.z-.05),m=f.clone().sub(d),x=m.length();m.normalize(),t.dive={from:d,dir:m,far:Math.min(Math.max(0,x-Ia*t.size),Math.max(0,r-.08)*c+.15),t:0,T:Math.max(.2,r),side:Math.sign(m.x)||1,hands:d.clone()},this.set(t,"dive"),this.tell({kind:"dive"})}get springs(){return!!this.spring&&(this.phase==="after"||this.phase==="fly"&&this.t>this.spring.when-.78)}vault(t,e){let n=this.spring,s=tn.hop+tn.plant+tn.fly,r=Math.min(1,(n.when-tn.run)/(s+.24)),a=n.when-s*r,o=n.side*($e.w/2-.75);if(this.t<a){if(this.t<tn.run)return;let d=Math.max(e,a-this.t);t.at.x+=(o-t.at.x)*e/d,t.at.z+=(tn.z-t.at.z)*e/d,this.face(t,this.ball.p,1-Math.exp(-e*6)),this.set(t,"ready");return}let l=new R(n.side*($e.w/2-.5*t.size),.72*t.size+tn.lift,tn.z),c=new R(Dt(n.x,-$e.w/2+.1,$e.w/2-.1),Math.max(n.y,tn.low),tn.z),u=c.sub(l),h=u.length();u.normalize(),t.dive={from:l,dir:u,far:Math.max(0,h-Ia*t.size),t:-(tn.hop+tn.plant)*r,T:tn.fly*r,side:-n.side,hands:l.clone(),post:{x:t.at.x,hop:tn.hop*r,plant:tn.plant*r,lift:tn.lift}},this.set(t,"dive"),this.tell({kind:"dive"})}dive(t,e){let n=t.dive,s=n.t,r=n.post?.lift??0;if(n.t+=e,n.post&&n.t<0){let u=Dt((n.t+n.post.plant+n.post.hop)/n.post.hop);t.at.set(Ut(n.post.x,n.from.x,u),r*(u+.35*4*u*(1-u)),n.from.z),n.hands.copy(n.from).addScaledVector(n.dir,Ia*t.size*.45),s<-n.post.plant&&n.t>=-n.post.plant&&this.tell({kind:"spring"});return}let a=Dt(n.t/n.T),o=ie(0,.85,a),l=Ia*t.size*(.45+.55*o),c=n.far*(1-(1-a)**1.7);if(n.hands.copy(n.from).addScaledVector(n.dir,l+c),t.at.set(n.from.x+n.dir.x*c,Math.max(0,r+n.dir.y*c),n.from.z),n.t>n.T){let u=n.t-n.T,h=Math.max(r+n.dir.y*n.far,0)+.02;t.at.y=h-4.9*u*u;let d=-.52*t.size*Math.abs(n.dir.x)**2;t.at.y<d&&(t.at.y=d,s-n.T<Math.sqrt((h-d)/4.9)&&this.tell({kind:"land"})),t.at.x=n.from.x+n.dir.x*n.far+n.dir.x*.5*(1-Math.exp(-u*3.5)),n.hands.y=Math.max(.16,n.hands.y-4.9*u*u),n.hands.x=t.at.x+n.dir.x*Ia*t.size}}save(t){let e=this.ball,n=t.dive;if(Math.abs(e.p.z-t.at.z)>.42)return;let s=n?bp(e.p,ln.copy(n.hands),Yn.copy(n.hands).addScaledVector(n.dir,-.95*t.size)):bp(e.p,ln.set(t.at.x,.1,t.at.z),Yn.set(t.at.x,1.45*t.size,t.at.z)),r=n?e.p.distanceTo(n.hands):9;if(s>me+.17&&r>me+.19)return;let a=e.v.length(),o=r<me+.1&&a<20&&this.rnd()<.55+.4*this.level.keeper;if(o&&n)e.mode="held",e.v.set(0,0,0),this.set(t,"hold");else{let l=Math.sign(e.p.x-t.at.x)||1;e.mode="free",e.v.set(l*(2.4+this.rnd()*2.6),Math.max(1.2,e.p.y*1.4+1.2*this.rnd()),Math.abs(e.v.z)*(.16+.1*this.rnd()))}this.tell({kind:"save",hold:o}),this.lose(n?.post?"spring":"saved")}};function Ny(i){if(i.kind!=="shot"||Math.abs(i.bend)<tn.bend||Math.abs(i.b.x)>$e.w/2||i.b.y>$e.h)return null;let t=Math.sign(Qe(i,.55,Yn).x-Ut(i.a.x,i.b.x,.55))||1,e=1;for(;e>.5&&Qe(i,e,ln).z<tn.z;)e-=.004;let{x:n,y:s}=Qe(i,e,ln);return Math.abs(t*$e.w*.5-n)<tn.across?null:{side:t,x:n,y:s,when:e*i.T}}var Fy=(i,t)=>{let e=t-i;return e-Math.round(e/(Math.PI*2))*Math.PI*2};function bp(i,t,e){let n=e.clone().sub(t),s=Dt(i.clone().sub(t).dot(n)/(n.lengthSq()||1));return i.distanceTo(t.clone().addScaledVector(n,s))}var Mp=12,vr=18,Sp=(i,t)=>({t:i,k:t.kind,to:t.to,b:[t.b.x,t.b.y,t.b.z].map(e=>Math.round(e*1e3)),s:Math.round(t.speed*100),l:btoa(Array.from(t.lat,e=>{let n=Math.round(Dt(e/Mp*.5+.5)*65535);return String.fromCharCode(n>>8,n&255)}).join(""))});function wp(i,t){let e="";try{e=atob(i.l)}catch{}let n=Array.from({length:Tn+1},(s,r)=>2*r+1<e.length?((e.charCodeAt(2*r)<<8|e.charCodeAt(2*r+1))/65535-.5)*2*Mp:0);return Ri(t,new R(i.b[0]/1e3,i.b[1]/1e3,i.b[2]/1e3),n,i.s/100,i.k,Number(i.to)||0)}var Ap=i=>Array.isArray(i)&&i.length<=vr+1&&i.every(Pp)?i:null,Tp=["shot","pass","ground"],Ep=i=>[i.b.x,i.b.y,i.b.z,i.speed,Tp.indexOf(i.kind),...Array.from({length:9},(t,e)=>i.lat[e*4])].map(t=>Math.round(t*1e3)/1e3);function Rp(i,t){if(!Array.isArray(i)||i.length!==14||!i.every(c=>Number.isFinite(c)&&Math.abs(c)<100))return null;let[e,n,s,r,a,...o]=i,l=Array.from({length:Tn+1},(c,u)=>{let h=Math.min(7,u>>2),d=u/4-h;return o[h]+(o[h+1]-o[h])*d});return Ri(t,new R(e,n,s),l,Dt(r,5,40),Tp[Math.round(a)]??"shot")}var Cp=i=>wp(Sp(0,i),i.a),Au=(i,t,e)=>({v:1,play:i.id,caps:t,lines:e.map(n=>Sp(n.at,n.path))}),Pp=i=>!!i&&Number.isFinite(i.t)&&i.t>=0&&i.t<=72e3&&(i.k==="shot"||i.k==="pass"||i.k==="ground")&&Array.isArray(i.b)&&i.b.length===3&&i.b.every(t=>Number.isFinite(t)&&Math.abs(t)<6e4)&&i.s>=500&&i.s<=4e3&&typeof i.l=="string"&&i.l.length<=90;function Ip(i){let t=i,e=on.find(s=>s.id===t?.play);if(!t||t.v!==1||!e||!Array.isArray(t.lines)||!t.lines.length||t.lines.length>vr+1||!t.lines.every(Pp))return null;let n=Uy(e,t.lines);return n===null?null:{level:e,caps:Dt(Math.floor(Number(t.caps)||0),0,n),lines:t.lines}}function Uy(i,t){let e=null,n=new ui(i,r=>{r.kind==="goal"?e=r.caps.filter(Boolean).length:r.kind==="miss"&&(e??(e=1))});n.script=cc(t);let s=t[t.length-1].t+2400;for(;e===null&&n.ticks<s;)n.step(1/120);return Number.isFinite(n.ball.p.length()+n.me.yaw)?e:null}var cc=i=>i.map(t=>({at:t.t,path:e=>wp(t,e)}));var Pn=new R,In=new R,Lp=new R,hc=new R,di=new R,Dp={slow:19,quick:28},La=class{constructor(t){B(this,"cam",t);B(this,"pts",[]);B(this,"raw",[])}screen(t,e,n){return hc.copy(t).project(this.cam),{x:(hc.x*.5+.5)*e,y:(.5-hc.y*.5)*n}}ray(t,e,n,s){Pn.setFromMatrixPosition(this.cam.matrixWorld),In.set(t/n*2-1,1-e/s*2,.5).unproject(this.cam).sub(Pn).normalize()}begin(t,e,n){this.raw=[{x:t,y:e,t:n}],this.pts=[]}move(t,e,n){let s=this.raw[this.raw.length-1];Math.hypot(t-s.x,e-s.y)>=3&&this.raw.push({x:t,y:e,t:n})}hold(t,e,n){let s=this.screen(t.ball.p,e,n),r=this.raw[0];this.pts=this.raw.map(a=>({x:a.x-r.x+s.x,y:a.y-r.y+s.y,t:a.t}))}get length(){let t=0;for(let e=1;e<this.pts.length;e++)t+=Math.hypot(this.pts[e].x-this.pts[e-1].x,this.pts[e].y-this.pts[e-1].y);return t}path(t,e,n){this.hold(t,e,n);let s=this.pts.length;if(s<3||this.length<n*.045)return null;let r=this.pts[s-1],a=Math.max(60,r.t-this.pts[0].t),o=this.length/n/(a/1e3),l=Ut(Dp.slow,Dp.quick,ie(.35,2.3,o)),c="shot",u=-1,h=t.ball.p,d=Math.max(34,n*.05);for(let m of t.passes<vr?t.mates():[]){let x=1e9;for(let p of[.1,.8,1.4]){t.soon(m,.8,Lp);let g=this.screen(Lp.setY(p),e,n),v=this.screen(hc.clone().copy(m.at).setY(p),e,n);x=Math.min(x,Math.hypot(g.x-r.x,g.y-r.y),Math.hypot(v.x-r.x,v.y-r.y)*1.1)}x<d&&(d=x,u=m.n)}if(u>=0){c="pass",l=Ut(11.5,17,ie(.35,2.3,o));let m=t.mates().find(x=>x.n===u);di.copy(m.at);for(let x=0;x<4;x++)t.soon(m,Math.hypot(di.x-h.x,di.z-h.z)/l,di);di.y=me}else{this.ray(r.x,r.y,e,n);let m=-Pn.z/In.z,x=Pn.y+In.y*m;if(In.z<-.01&&x>=me*.7)di.set(Pn.x+In.x*m,Dt(x,me,6),0);else{let p=(me-Pn.y)/In.y;if(!(p>0)||(di.copy(Pn).addScaledVector(In,p),c="ground",di.z>h.z-.6&&Math.abs(di.x-h.x)<.6))return null}}let f=this.sides(h,di,l,c,e,n);return Ri(h,di,f,l,c,u)}sides(t,e,n,s,r,a){let o=e.x-t.x,l=e.z-t.z,c=Math.hypot(o,l),u=o/c,h=l/c,d=c/n,f=s==="shot"?9.8*d*d/8:s==="pass"?Math.min(.16,.016*c):0,m=[[0,0]],x=v=>Ut(t.y,e.y,v)+4*f*v*(1-v);for(let v=1;v<this.pts.length-1;v++){let M=this.pts[v];this.ray(M.x,M.y,r,a);let y=0,S=0,w=In.x*u+In.z*h;if(w<=.02)continue;S=(c*1.02-((Pn.x-t.x)*u+(Pn.z-t.z)*h))/w;let _=I=>{let N=Pn.x+In.x*I-t.x,F=Pn.z+In.z*I-t.z;return Pn.y+In.y*I-x((N*u+F*h)/c)};if(S<=0||_(S)>0)continue;for(let I=0;I<22;I++){let N=(y+S)/2;_(N)>0?y=N:S=N}let b=Pn.x+In.x*S-t.x,C=Pn.z+In.z*S-t.z,T=(b*u+C*h)/c;T>m[m.length-1][0]+.004&&T<.995&&m.push([T,-b*h+C*u])}m.push([1,0]);let p=new Float32Array(Tn+1),g=0;for(let v=0;v<=Tn;v++){let M=v/Tn;for(;g<m.length-2&&m[g+1][0]<M;)g++;let[y,S]=m[g],[w,_]=m[g+1];p[v]=Ut(S,_,Dt((M-y)/Math.max(1e-4,w-y)))}for(let v=0;v<7;v++){let M=p.slice();for(let y=1;y<Tn;y++)M[y]=p[y-1]*.25+p[y]*.5+p[y+1]*.25;p=M}return p}};var Oy=9/19.5,Np={id:0,name:["",""],ball:[-.25,13.4],mates:[{at:[-2.45,9.2]}],foes:[{at:[-.95,6.6]},{at:[1,7.3]}],keeper:.5,aims:["goal","bend","corner"]};var Ts={pos:new R(-.9,6.1,32),look:new R(.1,.55,0),fov:29};function Fp(i,t=26){let e=new hn(Ts.fov,Oy,.1,100);e.position.copy(Ts.pos),e.lookAt(Ts.look),e.updateMatrixWorld();let n=new R(Np.ball[0],i.a.y,Np.ball[1]),s=Math.hypot(i.b.x-i.a.x,i.b.z-i.a.z)||1,r=Math.hypot(i.b.x-n.x,i.b.z-n.z),a=[];for(let o=1;o>=0;o-=.05){let l={...i,a:n,lat:i.lat.map(c=>c*r*o/s)};if(a=Array.from({length:t+1},(c,u)=>{let h=Qe(l,u/t,new R).project(e);return[(h.x+1)/2,(1-h.y)/2]}),a.every(([c])=>c>.06&&c<.94))break}return a.map(o=>o.map(l=>Math.round(Dt(l)*1e3)))}var uc=(i,t=i.got.length)=>(t+i.k)%2,Es=i=>i.got.length>=10,Da=i=>Es(i)?null:i.ids[uc(i)],Up=i=>i.plays[Math.min(4,i.got.length>>1)],Tu=(i,t)=>i.got.filter((e,n)=>uc(i,n)===t),yr=(i,t)=>Tu(i,t).reduce((e,n)=>e+n,0),Eu=i=>{let[t,e]=[yr(i,0),yr(i,1)];return t===e?null:t>e?0:1},br=i=>i.k*5*2+i.got.length,Op=i=>{let t=Math.ceil(30-i);return t>10?null:Math.max(0,t)};function ky(i){let t=Array.from({length:13},(e,n)=>2+n);return Array.from({length:5},()=>t.splice(Math.floor(i()*t.length),1)[0]).sort((e,n)=>e-n)}var kp=(i,t,e)=>({k:t,ids:i,plays:ky(e),got:[]}),Ru=(i,t)=>({...i,got:[...i.got,t]});function Bp(i,t){let e=i.ids.findIndex(r=>!t.includes(r)),n=t.find(r=>!i.ids.includes(r));if(e<0||!n||Es(i))return null;let s=[...i.ids];return s[e]=n,{...i,ids:s}}function zp(i){let t=i,e=(n,s,r)=>Number.isInteger(n)&&n>=s&&n<=r;return!t||!e(t.k,0,1e6)||!Array.isArray(t.ids)||t.ids.length!==2||!t.ids.every(n=>typeof n=="string")||!Array.isArray(t.plays)||t.plays.length!==5||!t.plays.every(n=>e(n,2,14))||!Array.isArray(t.got)||t.got.length>10||!t.got.every(n=>e(n,0,3))?null:{k:t.k,ids:[...t.ids],plays:[...t.plays],got:[...t.got]}}var By={T:["########","########","#..##..#","...##...","...##...","...##...","...##...","..####..","..####.."],R:["######..","#######.","##...##.","##...##.","######..","#####...","##.###..","##..###.","##...###"],U:["##...##","##...##","##...##","##...##","##...##","##...##","##...##","#######",".#####."],M:["##.....##","###...###","####.####","#########","##.###.##","##..#..##","##.....##","##.....##","##.....##"],N:["##...##","###..##","###..##","####.##","##.####","##..###","##..###","##...##","##...##"],O:["...###...","..#####..",".###.###.","###...###","##..#..##","###...###",".###.###.","..#####..","...###..."],o:["..#####..",".#######.","###...###","##.....##","##.....##","##.....##","###...###",".#######.","..#####.."],G:["..#####.",".#######","###...##","##......","##..####","##..####","###...##",".#######","..#####."],L:["##.....","##.....","##.....","##.....","##.....","##.....","##....#","#######","#######"],A:["...##...","..####..","..####..",".##..##.",".##..##.",".######.","########","##....##","##....##"]};function dc(i){let t=[],e=0;return[...i].forEach((n,s)=>{let r=By[n];if(!r){e+=3;return}r.forEach((a,o)=>{for(let l=0;l<a.length;){if(a[l]!=="#"){l++;continue}let c=1;for(;a[l+c]==="#";)c++;t.push({x:e+l,y:o,w:c,n:s}),l+=c}}),e+=r[0].length+1}),{cells:t,w:e-1,h:9}}var Na=["kiame","zeca","nayma","edson","beto","luena","nelo","tito","dito","manel"];function zy(i){let t=new Uint32Array(i,0,1)[0],e=JSON.parse(new TextDecoder().decode(new Uint8Array(i,4,t))),n=4+t,s=o=>i.slice(n,n+=o),r=([o,l,c])=>{let u=new Se,h=new Int16Array(s(o*6)),d=new Uint16Array(s(o*4)),f=new Uint16Array(s(l*6)),m=new Int8Array(s(o*3)),x=new Uint8Array(s(o*4)),p=new Uint8Array(s(o*4)),g=new Uint8Array(s(o)),v=new Uint8Array(s(o)),M=new Uint8Array(s(o)),y=new Uint8Array(s(o*3)),S=Array.from({length:4},()=>new Int8Array(s(c*3)));n+=-n&3;let w=new Float32Array(o*3),_=new Int8Array(o*4),b=new Uint8Array(o*4),C=new Uint8Array(o*4);for(let T=0;T<o;T++){for(let I=0;I<3;I++)[w[T*3+I],_[T*4+I]]=[h[T*3+I]/16e3,m[T*3+I]];b.set([g[T],v[T],M[T],0],T*4);for(let I=0;I<3;I++)C[T*4+I]=y[T*3+I]}return u.setAttribute("position",new ce(w,3)),u.setAttribute("normal",new ce(_,4,!0)),u.setAttribute("uv",new ce(d,2,!0)),u.setAttribute("bone",new ce(x,4)),u.setAttribute("weigh",new ce(p,4,!0)),u.setAttribute("is",new ce(b,4)),u.setAttribute("hem",new ce(C,4,!0)),c&&S.forEach((T,I)=>{let N=new Int8Array(o*4);for(let F=0;F<c;F++)for(let G=0;G<3;G++)N[F*4+G]=T[F*3+G];u.setAttribute(`mood${I}`,new ce(N,4,!0))}),u.setIndex(new ce(f,1)),u},a=Object.fromEntries(Object.entries(e.sexes).map(([o,l])=>[o,{joints:l.joints,shapes:l.shapes.map(r)}]));return{bones:e.bones,sexes:a,heads:e.heads.map(o=>({...o,shapes:o.shapes.map(r)}))}}async function Vp(i=()=>{}){let t=new fa,e=0,n=(o,l)=>o.then(c=>(i(e+=l),c)),[s,r,a]=await Promise.all([n(fetch("people.bin").then(o=>o.ok?o.arrayBuffer():Promise.reject(new Error(`people.bin: ${o.status}`))),.8),n(t.loadAsync("cloth.webp"),.1),n(t.loadAsync("face.webp"),.1)]);for(let o of[r,a])o.minFilter=On,o.anisotropy=4;return{...zy(s),cloth:r,face:a}}var Vy=[0,2,4,7,9],Gy=392,fc=class{constructor(){B(this,"c",null);B(this,"out");B(this,"air");B(this,"room");B(this,"hiss");B(this,"fly");B(this,"off",!1);B(this,"k",1)}wake(){if(!this.off){if(this.c){let t=this.c;t.state==="suspended"&&t.resume();return}this.build(new AudioContext)}}build(t){this.c=t,this.out=t.createGain(),this.out.gain.value=.85;let e=t.createDynamicsCompressor();e.threshold.value=-12,e.ratio.value=6,e.attack.value=.002,e.release.value=.16,this.air=t.createBiquadFilter(),this.air.type="lowpass",this.air.frequency.value=19e3,this.air.Q.value=.4,this.out.connect(this.air).connect(e).connect(t.destination);let n=t.sampleRate*2;this.hiss=t.createBuffer(1,n,t.sampleRate);let s=this.hiss.getChannelData(0);for(let u=0;u<n;u++)s[u]=Math.random()*2-1;let r=t.createBuffer(2,t.sampleRate*.9,t.sampleRate);for(let u=0;u<2;u++){let h=r.getChannelData(u);for(let d=0;d<h.length;d++){let f=d/t.sampleRate;h[d]=(Math.random()*2-1)*Math.exp(-f*9)*.5+(Math.abs(f-.061-u*.009)<.0012?.8:0)+(Math.abs(f-.118+u*.007)<.0012?.45:0)}}let a=t.createConvolver();a.buffer=r,this.room=t.createGain(),this.room.gain.value=.16,this.room.connect(a).connect(this.air);let o=this.noise(0,1e6),l=t.createBiquadFilter(),c=t.createGain();l.type="bandpass",l.frequency.value=500,l.Q.value=.7,c.gain.value=0,o.connect(l).connect(c).connect(this.out),this.fly={g:c,f:l}}hush(t){let e=this.c;e&&(t?e.suspend():e.resume())}noise(t,e){let n=this.c.createBufferSource();return n.buffer=this.hiss,n.loop=!0,n.start(t,Math.random()),e<1e5&&n.stop(t+e),n}burst(t,e,n,s,r,a,o,l=!0){let c=this.c,u=c.createBiquadFilter(),h=c.createGain();u.type=n,u.frequency.setValueAtTime(s,t),o&&u.frequency.exponentialRampToValueAtTime(o,t+e),u.Q.value=r,h.gain.setValueAtTime(0,t),h.gain.linearRampToValueAtTime(a*this.k,t+.002),h.gain.exponentialRampToValueAtTime(4e-4,t+e),this.noise(t,e+.02).connect(u).connect(h),h.connect(this.out),l&&h.connect(this.room)}tone(t,e,n,s,r,a="sine",o=!1){let l=this.c,c=l.createOscillator(),u=l.createGain();c.type=a,c.frequency.setValueAtTime(n,t),r&&c.frequency.exponentialRampToValueAtTime(r,t+e*.7),u.gain.setValueAtTime(0,t),u.gain.linearRampToValueAtTime(s*this.k,t+.003),u.gain.exponentialRampToValueAtTime(4e-4,t+e),c.connect(u).connect(this.out),o&&u.connect(this.room),c.start(t),c.stop(t+e+.03)}get now(){return this.c.currentTime+.005}breath(t){this.c&&this.air.frequency.setTargetAtTime(t?620:19e3,this.c.currentTime,t?.05:.03)}wind(t){if(!this.c)return;let e=this.c.currentTime,n=Math.min(1,t/28);this.fly.g.gain.setTargetAtTime(n*n*.3,e,.04),this.fly.f.frequency.setTargetAtTime(360+900*n,e,.05)}kick(t){if(!this.c)return;this.k=3.2;let e=this.now;this.tone(e,.2,172+30*t,.85,52),this.burst(e,.05,"bandpass",900+500*t,.8,.8+.5*t),this.burst(e,.014,"highpass",2600,.5,.42),this.burst(e+.01,.16,"lowpass",520,.4,.3),this.k=1}touch(t=.5){if(!this.c)return;this.k=3;let e=this.now;this.tone(e,.11,150,.36*t+.12,70),this.burst(e,.035,"bandpass",760,.9,.5*t+.1),this.k=1}post(){if(!this.c)return;this.k=1.5;let t=this.now;for(let[e,n,s]of[[392,.42,1.1],[1046,.3,.75],[2060,.2,.5],[3390,.11,.3],[5170,.06,.16]])this.tone(t,s,e,n,void 0,"sine",!0);this.burst(t,.03,"bandpass",1700,.8,.7),this.k=1}net(){if(!this.c)return;this.k=2.6;let t=this.now;this.burst(t,.34,"bandpass",5200,.6,.55,1700),this.burst(t+.05,.42,"highpass",3800,.4,.2),this.tone(t,.16,110,.4,60),this.k=1}bleat(){if(!this.c)return;let t=this.c,e=this.now+.05,n=.78,s=t.createOscillator(),r=t.createGain(),a=t.createGain(),o=t.createOscillator(),l=t.createGain();s.type="sawtooth",s.frequency.setValueAtTime(390,e),s.frequency.linearRampToValueAtTime(470,e+.12),s.frequency.linearRampToValueAtTime(345,e+n),o.type="triangle",o.frequency.value=10.5,l.gain.value=.5,a.gain.value=.55,o.connect(l).connect(a.gain),r.gain.setValueAtTime(0,e),r.gain.linearRampToValueAtTime(1.5,e+.05),r.gain.setValueAtTime(1.3,e+n*.7),r.gain.linearRampToValueAtTime(0,e+n);for(let[c,u,h]of[[760,5,1],[1750,7,.75],[2900,8,.4]]){let d=t.createBiquadFilter(),f=t.createGain();d.type="bandpass",d.frequency.value=c,d.Q.value=u,f.gain.value=h,s.connect(d).connect(f).connect(a)}a.connect(r).connect(this.out),r.connect(this.room),s.start(e),o.start(e),s.stop(e+n+.05),o.stop(e+n+.05)}rubber(){if(!this.c)return;this.k=2.4;let t=this.now;this.tone(t,.26,118,.8,64),this.burst(t,.07,"bandpass",520,1.2,.7),this.k=1}slap(){if(!this.c)return;this.k=3.4;let t=this.now;this.burst(t,.06,"bandpass",1250,.7,.95),this.tone(t,.14,140,.5,62),this.k=1}fall(){if(!this.c)return;this.k=3.2;let t=this.now;this.tone(t,.16,92,.45,46),this.burst(t,.2,"lowpass",640,.3,.32),this.k=1}voices(t,e,n,s,r,a,o=.12){let l=this.c,c=this.now;for(let u=0;u<t;u++){let h=c+Math.random()*o,d=.82+Math.random()*.5,f=l.createOscillator(),m=l.createOscillator(),x=l.createGain(),p=l.createGain(),g=l.createGain(),v=e*(.75+Math.random()*.4);f.type="sawtooth",f.frequency.setValueAtTime(n*d,h),f.frequency.linearRampToValueAtTime(s*d,h+v*.35),f.frequency.linearRampToValueAtTime(s*d*.86,h+v),m.frequency.value=5+Math.random()*2,x.gain.value=7,m.connect(x).connect(f.frequency),p.gain.setValueAtTime(0,h),p.gain.linearRampToValueAtTime(a/t,h+.07),p.gain.setValueAtTime(a/t,h+v*.55),p.gain.linearRampToValueAtTime(0,h+v),r.forEach((w,_)=>{let b=l.createBiquadFilter();b.type="bandpass",b.frequency.value=w*(.94+Math.random()*.14),b.Q.value=5+_*2;let C=l.createGain();C.gain.value=[1,.62,.3][_],f.connect(b).connect(C).connect(g)});let M=l.createBiquadFilter();M.type="bandpass",M.frequency.value=2300,M.Q.value=.6;let y=l.createGain();y.gain.value=.05,this.noise(h,v).connect(M).connect(y).connect(g),g.connect(p);let S="createStereoPanner"in l?l.createStereoPanner():null;S?(S.pan.value=Math.random()*1.6-.8,p.connect(S).connect(this.out),S.connect(this.room)):p.connect(this.out),f.start(h),m.start(h),f.stop(h+v+.05),m.stop(h+v+.05)}}oh(){this.c&&this.voices(6,.95,400,268,[560,960,2700],2.1)}claps(t,e){for(let n=0;n<e*26;n++){let s=t+Math.random()*e;this.burst(s,.03+Math.random()*.02,"bandpass",1300+Math.random()*1400,1.4,.18*(1-(s-t)/e)+.03,void 0,!1)}}whistle(t){let e=this.c,n=e.createOscillator(),s=e.createGain();n.frequency.setValueAtTime(1750,t),n.frequency.linearRampToValueAtTime(2700,t+.16),n.frequency.linearRampToValueAtTime(2050,t+.3),n.frequency.linearRampToValueAtTime(3050,t+.62),s.gain.setValueAtTime(0,t),s.gain.linearRampToValueAtTime(.1,t+.05),s.gain.setValueAtTime(.1,t+.5),s.gain.linearRampToValueAtTime(0,t+.66),n.connect(s).connect(this.out),s.connect(this.room),n.start(t),n.stop(t+.7)}tine(t,e,n=1){for(let[s,r,a]of[[1,1,1.3],[2.02,.16,.45],[5.42,.22,.1],[8.9,.07,.05]])this.tone(e,a,t*s,.17*r*n)}note(t){return Gy*2**(Math.floor(t/5)+Vy[(t%5+5)%5]/12)}drum(t,e,n=1){e==="low"?(this.tone(t,.24,132,.6*n,47),this.burst(t,.02,"lowpass",900,.4,.22*n,void 0,!1)):e==="mid"?(this.tone(t,.16,240,.32*n,150),this.burst(t,.03,"bandpass",1100,.8,.26*n,void 0,!1)):e==="rim"?this.burst(t,.035,"bandpass",2300,2.2,.36*n):this.burst(t,.04,"highpass",6800,.4,.09*n,void 0,!1)}goal(){if(!this.c)return;let t=this.now;this.voices(9,1.9,380,560,[620,1850,2900],2.4),this.whistle(t+.35),this.whistle(t+1.15),this.claps(t+.1,3);let e=60/138/4,n=[0,3,6,8,11,14],s=[4,7,10,12,15],r=[2,5,10,13];for(let a=0;a<3;a++)for(let o=0;o<16;o++){let l=t+.42+(a*16+o)*e,c=a===2?1-o/18:1;n.includes(o)&&this.drum(l,"low",c),s.includes(o)&&this.drum(l,"mid",c),r.includes(o)&&this.drum(l,"rim",c),this.drum(l,"shake",c*(o%2?.7:1.2))}[5,7,9,7,10,9,7,5,9,10,12,10,14,12,10,12].forEach((a,o)=>{let l=t+.42+o*3*e*(o%2,1);this.tine(this.note(a),l,.85),o%4===0&&this.tine(this.note(a-5),l,.5)})}cap(t,e){if(!this.c)return;let n=this.now;if(!e){this.burst(n,.05,"bandpass",900,1.2,.9),this.tone(n,.07,210,.16,150);return}this.k=1.9;for(let[s,r,a]of[[2140,.12,.3],[3480,.08,.2],[5390,.05,.13]])this.tone(n,a,s*(1+t*.05),r,void 0,"sine",!0);this.burst(n,.02,"highpass",4200,.6,.2),this.tine(this.note([5,7,10][t]),n,.9),this.k=1}tick(){this.c&&this.tine(this.note(5),this.now,.8)}};var Et={hy:0,hp:1,hr:2,ht:3,sp:4,sy:5,sr:6,np:7,ny:8,lap:9,lar:10,lae:11,lat:12,rap:13,rar:14,rae:15,rat:16,llp:17,llr:18,llk:19,lla:20,rlp:21,rlr:22,rlk:23,rla:24},Cu=()=>new Float32Array(25),fn=(i,t)=>{for(let e in t)i[Et[e]]=t[e]},Hy=(i,t)=>{for(let e in t)i[Et[e]]+=t[e]},{sin:ve,cos:Fa,max:Xi,abs:Ua,PI:Rs}=Math;function Mr(i,t,e){let n=ve(t*2.1+e),s=ve(t*.6+e*2.3);i.fill(0),fn(i,{hy:-.012+.006*n,hr:.035*s,sp:.03+.02*n,sr:-.05*s,ny:.12*ve(t*.43+e),np:.02,lap:.1+.03*n,rap:.06-.03*n,lar:.16,rar:.18,lae:.35,rae:.3,llp:.05,rlp:.02,llk:.07+.05*Xi(0,s),rlk:.07+.05*Xi(0,-s),llr:.07-.03*s,rlr:.07+.03*s,lla:-.02,rla:-.02})}function Oa(i,t,e,n=1){let s=ve(t*7.2+e),r=.5+.5*s;i.fill(0),fn(i,{hy:-.11*n-.03*r,hp:.32*n,sp:.16,np:-.34*n,sr:.05*ve(t*3.6+e),lap:.42,rap:.42,lar:.62+.06*s,rar:.62+.06*s,lae:.95,rae:.95,llp:.72*n+.06*r,rlp:.72*n+.06*r,llk:.86*n+.12*r,rlk:.86*n+.12*r,llr:.24,rlr:.24,lla:.18,rla:.18})}function ka(i,t,e){let n=t*Rs*2;i.fill(0);let s=d=>[.12+.2*e+ve(d)*(.42+.5*e),.14+.12*e+(.75+.95*e)*Xi(0,Fa(d+.42))**1.35+.16*Xi(0,-Fa(d)),-.06-(.24+.3*e)*Xi(0,-ve(d+.35))+.22*Xi(0,ve(d))],[r,a,o]=s(n),[l,c,u]=s(n+Rs),h=.42+.62*e;fn(i,{hy:-.03-.045*e+(.018+.034*e)*Ua(Fa(n)),hp:.05+.2*e,ht:-.16*ve(n)*(.5+.5*e),hr:.05*Fa(n),sp:.05+.05*e,sy:.34*ve(n)*(.4+.6*e),np:-.06-.14*e,ny:-.14*ve(n)*e,lap:.05-ve(n)*h,rap:.05+ve(n)*h,lar:.16+.1*e,rar:.16+.1*e,lae:.5+1*e-.2*ve(n),rae:.5+1*e+.2*ve(n),llp:r,llk:a,lla:o,rlp:l,rlk:c,rla:u,llr:.03,rlr:.03})}function Wy(i,t,e){let n=0;for(;n<e.length-2&&t>e[n+1][0];)n++;let[s,r]=e[n],[a,o]=e[n+1],l=ie(s,a,t);for(let c in{...r,...o}){let u=c;i[Et[u]]=Ut(r[u]??0,o[u]??0,l)}}var pc={from:-.36,to:.62};function Gp(i,t,e){i.fill(0);let n=.75+.35*e;Wy(i,Dt(t,pc.from,pc.to),[[-.36,{hy:-.02,hp:.1,llp:.1,llk:.2,rlp:.05,rlk:.2,lar:.3,rar:.3,lae:.5,rae:.5,llr:.05,rlr:.05}],[-.2,{hy:-.05,hp:.02,ht:.25,sy:-.2,llp:.75,llk:.55,lla:.15,rlp:-.55,rlk:.9,rla:-.3,lap:1,lar:.8,lae:.5,rap:-.6,rar:.45,rae:.7,np:.2,rlr:.1}],[-.09,{hy:-.09,hp:-.06,ht:.42*n,sy:-.42*n,sr:.1,llp:.22,llk:.42,lla:.2,rlp:-.98*n,rlk:1.6*n,rla:-.45,lap:1.35*n,lar:.95,lae:.35,rap:-.95,rar:.6,rae:.55,np:.34,rlr:.24,llr:-.03}],[0,{hy:-.07,hp:-.12,ht:-.12,sy:.05,sr:.12,llp:-.02,llk:.32,lla:.28,rlp:.42,rlk:.34,rla:-.55,lap:.3,lar:1.15,lae:.4,rap:-.35,rar:.7,rae:.6,np:.42,rlr:.16}],[.13,{hy:.03,hp:-.2,ht:-.5*n,sy:.42*n,sr:.05,llp:-.22,llk:.12,lla:-.3,rlp:1.5*n,rlk:.34,rla:-.4,lap:-.75,lar:.95,lae:.5,rap:.75,rar:.7,rae:.6,np:.1,rlr:-.12}],[.34,{hy:-.03,hp:.05,ht:-.3,sy:.25,llp:-.1,llk:.25,rlp:.75,rlk:.75,rla:0,lap:-.25,lar:.6,lae:.6,rap:.35,rar:.5,rae:.6,np:-.05}],[.62,{hy:-.03,hp:.05,llp:.1,llk:.2,rlp:.12,rlk:.25,lar:.3,rar:.3,lae:.5,rae:.5,llr:.06,rlr:.06}]])}function Hp(i,t){let e=ie(-.3,0,t)*(1-ie(.12,.4,t));i.fill(0),fn(i,{hy:-.05,hp:.08,np:.4,llp:.1,llk:.28,rlp:.1+.5*e,rlk:.25+.2*e,rlr:.1+.25*e,rla:.25*e,lar:.45+.25*e,rar:.45,lae:.6,rae:.6,lap:.2,rap:-.1})}function Wp(i,t,e,n){i.fill(0);let s=.6+2.35*t;fn(i,{hp:.05,sp:-.12*t,sr:.1*e*t,np:-.35*t,lap:s,rap:s,lar:.18,rar:.18,lae:.75*(1-t)+.08,rae:.75*(1-t)+.08});let r={p:.95*(1-.4*t),k:1.25*(1-.35*t)},a={p:-.25*t+.05*ve(n*20),k:.35};fn(i,e>0?{llp:r.p,llk:r.k,rlp:a.p,rlk:a.k,rlr:.12}:{rlp:r.p,rlk:r.k,llp:a.p,llk:a.k,llr:.12})}function Xp(i,t){i.fill(0),fn(i,{hy:0,hp:-.05,sp:.1,np:-.1,lap:.55,rap:.55,lar:.05,rar:.05,lae:1.9,rae:1.9,lat:.6,rat:.6,llp:.25*t,llk:.65*t,rlp:-.1*t,rlk:.8*t,lla:-.4*t,rla:-.4*t})}function qp(i,t,e){ka(i,t,.75),fn(i,{lap:0,rap:0,lar:1.45-e*.5,rar:1.45+e*.5,lae:.12,rae:.12,sr:e*.4,np:-.3,sy:0})}function Pu(i,t,e){let n=(t*2.3+e)%1,s=Xi(0,ve(n*Rs)),r=1-s;return i.fill(0),fn(i,{hy:-.13*r*r,hp:.08,np:-.4,lap:2.7+.25*ve(t*17),rap:2.7-.25*ve(t*17),lar:.35,rar:.35,lae:.35*r+.1,rae:.35*r+.1,llp:.62*r,llk:1.05*r+.3*s,rlp:.62*r,rlk:1.05*r+.55*s,lla:.3*r-.5*s,rla:.3*r-.5*s,llr:.12,rlr:.12}),s*.34}function Iu(i,t,e){let n=t*2.25+e,s=n%1,r=Math.floor(n)%2?1:-1,a=ve(s*Rs),o=ie(0,.35,s)*(1-ie(.6,1,s));i.fill(0),fn(i,{hy:-.17+.07*a,hp:.22,ht:.32*r*o,hr:.16*r*o,sp:.1+.1*a,sy:-.5*r*o,sr:-.16*r*o,np:-.1+.2*a,ny:.3*r*o});let l={p:.85,k:.35,r:.6},c={p:.75,k:1.15,r:.12},u=r>0?l:c,h=r>0?c:l;fn(i,{llp:Ut(.75,u.p,o),llk:Ut(1.05,u.k,o),llr:Ut(.2,u.r,o),rlp:Ut(.75,h.p,o),rlk:Ut(1.05,h.k,o),rlr:Ut(.2,h.r,o),lla:.2,rla:.2,lap:.9+.7*r*o,rap:.9-.7*r*o,lar:.75+.35*a,rar:.75+.35*a,lae:1.35-.5*o,rae:1.35-.5*o})}function Yp(i,t){let e=ve(Dt(t)*Rs);i.fill(0),fn(i,{hp:.1,sp:.35*e,np:.3*e,lap:Ut(2.6,.9,e),rap:Ut(2.6,.9,e),lar:.3,rar:.3,lae:.2+1.2*e,rae:.2+1.2*e,llp:.2+1.75*e,rlp:.2+1.75*e,llk:.4+1.8*e,rlk:.4+1.8*e})}function Lu(i,t){i.fill(0),fn(i,{hy:-.42,hp:-.18,sp:-.12,np:-.35,lap:1.3+.1*ve(t*9),rap:1.3-.1*ve(t*9),lar:1.15,rar:1.15,lae:.5,rae:.5,llp:.35,rlp:.35,llk:1.95,rlk:1.95,llr:.22,rlr:.22,lla:-.9,rla:-.9})}function $p(i,t,e){Mr(i,t,e),fn(i,{sp:.2,np:.42+.05*ve(t*1.4+e),hp:.06,lap:2.45,rap:2.45,lar:.42,rar:.42,lae:2.15,rae:2.15})}function mc(i,t,e){let n=ve(t*1.7+e),s=ve(t*1.9+e*2);i.fill(0),fn(i,{sp:.16+.02*n,np:-.12,ny:.25*ve(t*.37+e*3),sr:.05*ve(t*.7+e),llp:1.48,rlp:1.48,llk:1.42+.2*n,rlk:1.42-.2*s,llr:.14,rlr:.14,lap:.12,rap:.12,lar:.3,rar:.3,lae:.15,rae:.15})}function Zp(i,t,e){mc(i,t,e);let n=ve(t*11+e*5);fn(i,{sp:-.02+.06*n,np:-.25,lap:2.75+.25*n,rap:2.75-.25*n,lar:.4,rar:.4,lae:.3-.2*n,rae:.3+.2*n,llk:1.2+.35*n,rlk:1.2-.35*n})}function Jp(i,t,e){Mr(i,t,e);let n=ve(t*6.4+e);fn(i,{rap:2.7+.2*n,rar:.26,rae:.3-.14*n,np:-.12,hy:-.03+.03*Ua(n),llk:.12+.1*Ua(n),rlk:.12+.1*Ua(n)})}function gc(i,t,e){let n=ve(t*Rs*2),s=Fa(t*Rs*2);Hy(i,{llr:.17*n*e,rlr:-.17*n*e,llp:.1*s*e,rlp:-.1*s*e,llk:.34*Xi(0,s)*e,rlk:.34*Xi(0,-s)*e,hy:.025*Ua(n)*e,hr:.04*n*e})}var Cs=new R,qy=new R,Nu=Math.PI*2,Sr=(i,t)=>{let e=t-i;return e-Math.round(e/Nu)*Nu},Fu=3,Uu=5,jp=Fu+1,Qp=jp+Uu,Du=Qp+1,Kp=i=>i.kind==="keeper"?Qp:i.kind==="foe"?jp-1+i.n:i.n,xc=class{constructor(t,e){B(this,"cast",t);B(this,"seats",e);B(this,"joy",null);B(this,"ph",new Float32Array(16));B(this,"spot",Array.from({length:16},()=>new R));B(this,"onStep",()=>{});B(this,"ball",new R)}hero(){return this.joy?this.cast.all[this.joy.hero].at:null}clear(t){let e=this.hero();e&&t.bodies.forEach((n,s)=>{if(n.kind!=="foe")return;let r=s%2?1:-1;n.at.z>e.z-1.2&&(n.at.z=e.z-1.5-.5*s,n.at.x=Math.min(8,Math.max(-8,e.x+r*(1.3+.55*s))),n.was.copy(n.at),n.jump=null,n.at.y=0)})}place(t){this.joy=null;for(let e of t.bodies)this.spot[Kp(e)].copy(e.at);for(let e=0;e<40;e++)this.tick(1/60,t,t.time+3);for(let e of this.cast.all)e.pose.set(e.want)}tick(t,e,n){let s=e.between,r=this.cast.all,a=new Set;this.ball.lerpVectors(e.ball.was,e.ball.p,s),e.scored&&!this.joy&&(this.joy={t:0,style:(e.level.id+e.passes)%3,hero:e.me.n,from:e.me.at.clone(),spin:e.ball.p.x>0?1:-1,fell:!1}),e.scored||(this.joy=null),this.joy&&(this.joy.t+=t);for(let o of e.bodies){let l=Kp(o),c=r[l],u=c.want;if(a.add(l),c.mood="calm",c.quick=16,c.size=o.size,Cs.lerpVectors(o.was,o.at,s),this.joy&&o.state==="joy"){this.celebrate(c,l,t,n),this.watch(c,.2);continue}let h=Math.hypot(Cs.x-this.spot[l].x,Cs.z-this.spot[l].z),d=h<1?h/Math.max(t,1e-4):0;this.spot[l].copy(Cs),c.at.copy(Cs),c.yaw+=Sr(c.yaw,o.yaw)*(1-Math.exp(-t*22)),c.roll=Bn(c.roll,0,9,t),c.flip=0;let f=this.ph[l];this.ph[l]+=Math.min(d,7)*t/Ut(1.05,2.15,Dt(d/5.5)),d>2&&Math.floor(this.ph[l]*2)!==Math.floor(f*2)&&this.onStep(c.foot,d/6),this.pose(o,c,u,e,n,d,l),o.state!=="strike"&&this.watch(c,o.kind==="keeper"?.8:1)}for(let o=0;o<Du;o++)a.has(o)||(r[o].at.y=-40);this.crowd(e,n)}pose(t,e,n,s,r,a,o){if(t.kind==="keeper"){if(t.dive){let l=t.dive,c=ie(0,.8,Dt((l.t+.01)/Math.min(l.T,.45))),u=Math.atan2(Math.abs(l.dir.x),Math.max(.12,l.dir.y+.1));if(Wp(n,c,l.side,l.t),e.quick=26,e.roll=-l.side*u*c*(t.at.y<0?1.04:1),l.post){let h=ie(-l.post.plant-l.post.hop,-l.post.plant,l.t)*(1-ie(-.02,.13,l.t));e.roll=-l.side*1.42*ie(-l.post.plant-l.post.hop,-l.post.plant*.8,l.t),n[Et.llp]=Ut(n[Et.llp],1.5,h),n[Et.rlp]=Ut(n[Et.rlp],1.5,h),n[Et.llk]=Ut(n[Et.llk],1.75,h),n[Et.rlk]=Ut(n[Et.rlk],1.75,h),n[Et.llr]=n[Et.rlr]=.1,l.t>.05&&l.t<l.T&&(n[Et.llp]=n[Et.rlp]=n[Et.llk]=n[Et.rlk]=.06)}e.mood="shout",t.state==="hold"&&(n[Et.lae]=n[Et.rae]=.7,n[Et.lat]=n[Et.rat]=.5);return}Oa(n,r,t.seed,s.phase==="fly"?1.25:1.02),a>.15&&gc(n,this.ph[o]*1.6,Dt(a));return}switch(t.state){case"strike":case"follow":{let l=t.t-.36;l<pc.to?(Gp(n,l,s.path?Dt((s.path.speed-12)/14):.6),e.quick=46):(Oa(n,r,t.seed,.45),e.quick=9),e.mood=l>-.15&&l<.3?"shout":"calm";return}case"run":ka(n,this.ph[o],Dt(a/5.4)),e.quick=24;return;case"ready":Oa(n,r,t.seed,.82),a>.15&&(gc(n,this.ph[o]*1.5,Dt(a)),e.quick=24);return;case"block":{let l=t.jump?ie(-.2,.14,t.jump.t-(t.jump.at-.27)):.25;Xp(n,l),e.quick=22,e.blink=Math.min(e.blink,t.t>.2&&t.t<1.4?-.02:e.blink),e.mood="sad",a>.3&&gc(n,this.ph[o]*1.5,1);return}case"sorry":$p(n,r,t.seed),e.quick=8,e.mood="sad";return;default:if(a>.5){ka(n,this.ph[o],Dt(a/5.4)),e.quick=24;return}if(t.kind==="mate"&&s.phase==="aim"){Jp(n,r,t.seed),e.mood="shout";return}if(t.kind==="me"&&s.passes&&s.t<.4&&s.phase==="aim"){Hp(n,s.t-.12),e.quick=24;return}if(t.kind==="me"){Oa(n,r*.62,t.seed,.34),n[Et.lar]=n[Et.rar]=.34,n[Et.lae]=n[Et.rae]=.62,n[Et.lap]=.16,n[Et.rap]=.24,n[Et.llp]+=.22,n[Et.llk]+=.12,n[Et.rlp]-=.2,e.mood="happy";return}Mr(n,r,t.seed)}}watch(t,e){let n=this.ball.x-t.at.x,s=this.ball.z-t.at.z,r=Math.hypot(n,s);if(r<.3)return;let a=Dt(Sr(t.yaw+t.want[Et.sy]+t.want[Et.ht],Math.atan2(n,s)),-1.05,1.05)*e,o=Dt(Math.atan2(t.at.y+1.35-this.ball.y,r),-.5,.62)*e;t.want[Et.ny]=a,t.want[Et.np]=Ut(t.want[Et.np],o-t.want[Et.sp]-t.want[Et.hp],.75*e)}crowd(t,e){let n=this.cast.all,s=t.phase==="fly"&&t.path?.kind!=="pass";this.seats.forEach((r,a)=>{let o=n[Du+a];o&&(o.at.set(r.x,r.y-this.cast.tall(Du+a)*o.size+.09,r.z),o.yaw=r.yaw,o.quick=12,t.scored?(Zp(o.want,e,a),o.mood="shout"):t.phase==="after"?(mc(o.want,e,a),a%2&&(o.want[Et.lap]=o.want[Et.rap]=2.4,o.want[Et.lae]=o.want[Et.rae]=2.1),o.mood="sad"):(mc(o.want,e,a),s?(o.want[Et.sp]=.42,o.mood="shout"):o.mood=a%3?"happy":"calm"),this.watch(o,.9))})}celebrate(t,e,n,s){let r=this.joy,a=t.want,o=e===r.hero;t.mood="shout",t.quick=18,t.roll=Bn(t.roll,0,9,n);let l=this.cast.all[r.hero];if(!o){let h=e%2?1:-1,d=l.at.x+h*1.12,f=l.at.z-.28-.22*(e%3),m=d-t.at.x,x=f-t.at.z,p=Math.hypot(m,x);if(p>.35){let g=Math.min(6.2,2+p*2.6);t.at.x+=m/p*Math.min(p,g*n),t.at.z+=x/p*Math.min(p,g*n),t.at.y=0,t.yaw+=Sr(t.yaw,Math.atan2(m,x))*(1-Math.exp(-n*10)),this.ph[e]+=g*n/2.1,ka(a,this.ph[e],Dt(g/6)),a[Et.lap]=a[Et.rap]=2.3,a[Et.lae]=a[Et.rae]=.4,t.quick=24}else t.at.y=Pu(a,s,e*.37),t.yaw+=Sr(t.yaw,Math.atan2(l.at.x-t.at.x,l.at.z+1.6-t.at.z))*(1-Math.exp(-n*6));return}let c=1.15,u=r.t-c;if(u<0){let h=Math.atan2(-r.from.x*.22+r.spin*1.1*Math.cos(r.t*2.1),3.4),d=5.4*ie(0,.35,r.t);t.yaw+=Sr(t.yaw,h)*(1-Math.exp(-n*7)),t.at.x+=Math.sin(t.yaw)*d*n,t.at.z+=Math.cos(t.yaw)*d*n,t.at.y=0;let f=this.ph[e];this.ph[e]+=d*n/2.1,Math.floor(this.ph[e]*2)!==Math.floor(f*2)&&this.onStep(t.foot,1);let m=Math.sin(r.t*4.2)*.8;qp(a,this.ph[e],m),t.roll=-m*.16,t.quick=24;return}if(t.yaw+=Sr(t.yaw,0)*(1-Math.exp(-n*5)),r.style===0){let h=5.2*Math.max(0,1-u/.85);t.at.x+=Math.sin(t.yaw)*h*n,t.at.z+=Math.cos(t.yaw)*h*n,h>.6&&this.onStep(Cs.copy(t.at).setY(.05),1.5*(h/5)),u<2.6?(Lu(a,s),t.at.y=0,t.quick=15):t.at.y=Pu(a,s,0)}else if(r.style===1){let d=Dt(u/.74);u<.74?(t.at.z+=Math.cos(t.yaw)*3.1*n,t.at.x+=Math.sin(t.yaw)*3.1*n,t.at.y=1.02*4*d*(1-d),t.flip=ie(.04,.96,d)*Nu,Yp(a,d),t.quick=26):(t.flip=0,r.fell||(r.fell=!0,this.onStep(Cs.copy(t.at).setY(.05),2.4)),u<1.3?(t.at.y=0,Lu(a,s),a[Et.hy]=-.16,a[Et.llp]=a[Et.rlp]=.75,a[Et.llk]=a[Et.rlk]=1.2,a[Et.lla]=a[Et.rla]=.35):(t.at.y=0,Iu(a,s,0)))}else t.at.y=0,Iu(a,s,0)}};var Xt=i=>{let[t,e,n]=oc(i);return new Gt().setRGB(t,e,n,cn)},Ps=i=>ac(rc(i));function tm(i){let t=i.dark,e=gp(i.main),n=Math.min(1,Math.max(.12,xp(i.main)/.1)),s=(c,u,h)=>bt(c,u*n,h),r=n<.5||e>268&&e<302,a=(e+180)%360,o=r?Ps("#FFB90F"):bt(.84,.16,a),l=n<.3?t?bt(.95,.01,e):bt(.27,.01,e):s(t?.6:.5,.23,e);return{dark:t,hue:e,main:l,gold:o,ink:s(.2,.06,e),paper:Ps("#FFFCF6"),sky:t?{top:s(.12,.05,e),mid:s(.21,.095,e+4),low:s(.4,.14,e+34),under:s(.3,.1,e+20)}:{top:s(.56,.17,e),mid:s(.74,.125,e+16),low:re(s(.88,.08,e+60),bt(.92,.085,72),.62),under:bt(.86,.08,62)},disc:t?s(.95,.03,e+30):bt(.985,.055,88),glow:t?s(.62,.12,e+10):bt(.88,.13,72),sun:t?bt(.95,.05,82):bt(.92,.1,68),sunPower:t?2.5:3.3,above:t?re(s(.46,.13,e),bt(.44,.09,288),.35):re(s(.74,.12,e+2),bt(.74,.08,292),.55),below:t?s(.22,.05,e+40):bt(.55,.11,42),airPower:t?1.35:1.6,fill:t?bt(.93,.05,84):re(bt(.95,.05,70),s(.86,.09,e),.45),fillPower:t?1.35:1.15,wall:t?s(.34,.15,e):s(.44,.19,e),rim:t?s(.8,.09,e):bt(.94,.1,74),haze:t?s(.27,.1,e+14):re(bt(.86,.085,58),s(.8,.1,e+20),.42),earth:t?[bt(.5,.09,42),bt(.42,.085,38),bt(.58,.085,50)]:[bt(.69,.13,50),bt(.6,.135,43),bt(.79,.11,64)],chalk:bt(.93,.02,80),foe:l[0]>.8?bt(.36,.03,40):t?bt(.9,.02,80):Ps("#FFFCF6"),foeTrim:s(.3,.09,e),keeper:o}}var Ou=[bt(.5,.075,48),bt(.44,.07,44),bt(.56,.082,53),bt(.39,.06,42),bt(.62,.085,57)],em=[bt(.2,.018,40),bt(.17,.01,300),bt(.24,.03,40)];var $n={uSun:{value:new R(0,.3,-1)},uRim:{value:new Gt(1,1,1)},uHaze:{value:new Gt(1,1,1)},uHot:{value:new Gt(1,1,1)},uAir:{value:new R(14,95,.9)},uTime:{value:0}};function vn(i,t={}){let e=new ua(i);return e.onBeforeCompile=n=>{Object.assign(n.uniforms,$n,t.uniforms),n.vertexShader=`varying vec3 vAt;uniform float uTime;
${t.vertexHead??""}
${n.vertexShader}`.replace("#include <beginnormal_vertex>",`#include <beginnormal_vertex>
${t.before??""}`).replace("#include <begin_vertex>",`#include <begin_vertex>
${t.vertex??""}`).replace("#include <project_vertex>",`#include <project_vertex>
vec4 atW=vec4(transformed,1.);
#ifdef USE_INSTANCING
atW=instanceMatrix*atW;
#endif
vAt=(modelMatrix*atW).xyz;`),n.fragmentShader=`varying vec3 vAt;uniform vec3 uSun,uRim,uHaze,uHot,uAir;uniform float uTime;
${t.head??""}
${n.fragmentShader}`.replace("#include <lights_fragment_begin>",t.sunlit?ne.lights_fragment_begin.replace("getShadow( directionalShadowMap",`${t.sunlit}*getShadow( directionalShadowMap`):"#include <lights_fragment_begin>").replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
${t.bend??""}`).replace("#include <color_fragment>",`#include <color_fragment>
${t.color??""}`).replace("#include <opaque_fragment>",`
        vec3 eye=normalize(vViewPosition);
        float edge=pow(1.-clamp(dot(normal,eye),0.,1.),2.4);
        vec3 sunV=normalize((viewMatrix*vec4(uSun,0.)).xyz);
        float back=clamp(dot(normal,sunV)*.5+.62,0.,1.)*clamp(.55-dot(eye,sunV)*.75,0.,1.);
        outgoingLight+=uRim*edge*back*${(t.rim??.5).toFixed(3)};
        ${t.light??""}
        #include <opaque_fragment>
        ${t.haze===!1?"":`
        vec3 way=normalize(vAt-cameraPosition);float gone=distance(vAt,cameraPosition);
        float thick=(1.-exp(-max(gone-uAir.x,0.)/uAir.y))*uAir.z*mix(1.,.45,smoothstep(0.,16.,vAt.y));
        float toSun=pow(clamp(dot(way,uSun),0.,1.),7.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uHaze,uHot,toSun),clamp(thick+toSun*.11*smoothstep(4.,30.,gone),0.,1.));`}`)},e.customProgramCacheKey=()=>JSON.stringify([t.rim,t.haze,t.vertexHead,t.vertex,t.head,t.color,t.light,t.sunlit,t.before,t.bend]),e}var Ci={x:16,z0:-9,z:40},Yy="varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",_c=class{constructor(t){B(this,"gl",t);B(this,"scene",new Qi);B(this,"cam",new ys);B(this,"quad",new se(new Je(2,2)));B(this,"made",[]);this.quad.frustumCulled=!1,this.scene.add(this.quad)}target(t,e,n=!1,s=0){let r=new wn(t,e,{depthBuffer:!1,samples:s,generateMipmaps:n,minFilter:n?On:rn,magFilter:rn});return n&&(r.texture.anisotropy=Math.min(8,this.gl.capabilities.getMaxAnisotropy())),this.made.push(r),r}paint(t,e,n){let s=new Ve({vertexShader:Yy,fragmentShader:e,uniforms:n,depthTest:!1,depthWrite:!1,blending:Vi});this.quad.material=s,this.draw(t,this.scene),s.dispose()}draw(t,e){let n=this.gl,s=n.getRenderTarget();n.setRenderTarget(t),n.render(e,this.cam),n.setRenderTarget(s)}shadow(t,e){let s=this.target(2048,2048,!1,4),r=this.target(2048,2048),a=new Qi,o=new Ve({depthTest:!1,depthWrite:!1,side:2,uniforms:{l:{value:e}},vertexShader:`uniform vec3 l;void main(){vec4 w=modelMatrix*vec4(position,1.);vec2 g=w.xz-l.xz*max(w.y,0.)/l.y;gl_Position=vec4(g.x/${Ci.x.toFixed(1)},(g.y-(${Ci.z0.toFixed(1)}))/${(Ci.z/2).toFixed(1)}-1.,0.,1.);}`,fragmentShader:"void main(){gl_FragColor=vec4(1.);}"});for(let u of t){u.updateWorldMatrix(!0,!1);let h=new se(u.geometry,o);h.matrixAutoUpdate=!1,h.matrix.copy(u.matrixWorld),h.frustumCulled=!1,a.add(h)}this.draw(s,a),o.dispose();let l=(u,h,d,f)=>this.paint(h,"varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=texture2D(t,u+d*float(i)).r*k;w+=k;}gl_FragColor=vec4(s/w);}",{t:{value:u.texture},d:{value:{x:d/2048,y:f/2048}}}),c=this.target(2048,2048);return l(s,r,1.1,0),l(r,c,0,.9),c}done(t){for(let e of this.made)t.includes(e)||e.dispose();this.quad.geometry.dispose()}};var ge=(i=0,t=0,e=0,n=0,s=1,r=1,a=1,o=0,l=0)=>new $t().compose(new R(i,t,e),new ke().setFromEuler(new qe().rotation.set(o,n,l)),new R(s,r,a)),wr=(i,t=.7,e=.72)=>n=>e+(1-e)*ie(i,i+t,n.y),vc=`float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n2(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.1;a*=.5;}return r;}`,Ba={w:5,h:2.1,d:1.7,r:.055},yc={w:21,l:34},qi={z:-4.6,h:1.25},bc=class{constructor(t){B(this,"group",new sn);B(this,"sun",new R);B(this,"light",new R);B(this,"seats",[]);B(this,"clouds",{value:null});B(this,"earth",{value:null});B(this,"kept",[]);B(this,"still",[]);this.sun.set(...t.dark?[.1,.335,-1]:[-.115,.185,-1]).normalize(),this.light.set(...t.dark?[.34,.8,-.5]:[-.3,.44,-.9]).normalize(),$n.uSun.value.copy(this.sun),$n.uAir.value.set(t.dark?26:25,t.dark?130:120,t.dark?.7:.8),$n.uRim.value.copy(Xt(t.rim)),$n.uHaze.value.copy(Xt(t.haze)),$n.uHot.value.copy(Xt(t.dark?t.haze:t.glow)),this.sky(t),this.ground(t),this.town(t),this.far(t),this.bits(t)}sky(t){let e=new qn(400,32,24),n=t.sky,s=new Ve({side:dn,depthWrite:!1,fog:!1,uniforms:{...$n,clouds:this.clouds,top:{value:Xt(n.top)},mid:{value:Xt(n.mid)},low:{value:Xt(n.low)},under:{value:Xt(n.under)},disc:{value:Xt(t.disc)},glow:{value:Xt(t.glow)},dark:{value:t.dark?1:0},sunAt:{value:this.sun},lit:{value:Xt(t.dark?re(n.mid,n.low,.45):Ps("#FFF6EA"))},dim:{value:Xt(t.dark?re(n.top,n.mid,.7):re(n.mid,n.low,.35))}},vertexShader:"varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}",fragmentShader:`varying vec3 d;uniform vec3 top,mid,low,under,disc,glow,sunAt,lit,dim;uniform float dark,uTime;uniform sampler2D clouds;${vc}
        void main(){vec3 v=normalize(d);float h=v.y;vec3 c=mix(low,mid,smoothstep(.0,.24,h));c=mix(c,top,smoothstep(.16,.62,h));c=mix(c,under,smoothstep(.0,-.08,h));
        float s=max(dot(v,sunAt),0.);c+=glow*(pow(s,9.)*.24+pow(s,60.)*.34)*mix(1.,.55,dark);
        vec4 cl=texture2D(clouds,vec2(atan(v.x,-v.z)*.15915494+.5+uTime*.0004,sqrt(clamp(h,0.,.9)/.9)));float a=cl.r*step(0.,h);c=mix(c,mix(dim,lit,cl.g)+glow*pow(s,5.)*.30,a*mix(.82,.6,dark));
        if(dark>.5){vec2 g=vec2(atan(v.x,-v.z),v.y)*92.;vec2 i=floor(g);float r=h2(i);vec2 o=fract(g)-.5-(vec2(h2(i+3.),h2(i+7.))-.5)*.7;c+=step(r,.16)*exp(-dot(o,o)*110.)*(.35+.65*h2(i+5.))*(.75+.25*sin(uTime*2.+r*90.))*(1.-a)*smoothstep(.02,.3,h);}
        float r=mix(.052,.034,dark);float e=acos(clamp(dot(v,sunAt),-1.,1.));float mare=0.;if(dark>.5&&e<r+.004)mare=smoothstep(.45,.7,f2((v.xy-sunAt.xy)*64.+4.))*.16;c=mix(c,disc*(1.-mare),smoothstep(r+.0022,r-.0012,e)*(1.-a*.55));
        gl_FragColor=vec4(c,1.);#include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;}`.replace("#include",`
#include`)}),r=new se(e,s);if(r.frustumCulled=!1,r.renderOrder=1,this.group.add(r),!t.dark){let a=new se(new Je(150,150),new Ve({transparent:!0,depthWrite:!1,depthTest:!1,blending:Ms,uniforms:{c:{value:Xt(t.glow)}},vertexShader:"varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec2 u;uniform vec3 c;void main(){float r=length(u);float a=pow(max(1.-r,0.),2.8)*.27;gl_FragColor=vec4(c*a,a);}"}));a.position.copy(this.sun).multiplyScalar(170),a.lookAt(0,0,20),a.renderOrder=60,a.name="spill",this.group.add(a)}}ground(t){let e=new Je(150,130,1,1).rotateX(-Math.PI/2).translate(0,0,10),n=vn({color:16777215},{rim:0,uniforms:{earth:this.earth,plain:{value:Xt(re(t.earth[0],t.earth[1],.4))}},sunlit:"still",head:`uniform sampler2D earth;uniform vec3 plain;float still=1.;${vc}`,color:`vec2 p=vAt.xz;vec2 q=vec2(p.x/${(Ci.x*2).toFixed(1)}+.5,(p.y-(${Ci.z0.toFixed(1)}))/${Ci.z.toFixed(1)});vec4 e=texture2D(earth,q);vec2 o=abs(q-.5);float inn=smoothstep(.5,.47,max(o.x,o.y));float gone0=clamp(distance(vAt,cameraPosition)/26.,0.,1.);
        still=mix(1.,1.-e.a,inn);diffuseColor.rgb=mix(plain,e.rgb*e.rgb,inn)*(1.+((n2(p*13.)-.5)*.13+(n2(p*41.)-.5)*.12)*(1.-gone0*.8));`}),s=new se(e,n);s.receiveShadow=!0,s.name="ground",this.group.add(s)}bake(t,e,n){let s=new _c(t),[r,a,o]=e.earth.map(Xt),l=s.target(2048,512),c=s.shadow([...this.still,...n],this.light),u=s.target(2048,2048,!0);l.texture.wrapS=ri,s.paint(l,`varying vec2 u;uniform vec3 sunAt;${vc}void main(){float h=.9*u.y*u.y,az=(u.x-.5)*6.2831853,c=sqrt(1.-h*h);vec3 v=vec3(sin(az)*c,h,-cos(az)*c);
      vec2 q=v.xz/max(h+.16,.05);float k=f2(q*vec2(.62,1.7)+vec2(0.,3.));float k2=f2(q*vec2(1.5,4.4)+vec2(0.,9.));float a=smoothstep(.50,.72,k*.74+k2*.30)*smoothstep(.03,.16,h)*(1.-smoothstep(.5,.85,h));
      float l=clamp((k-f2(q*vec2(.62,1.7)+vec2(0.,3.)+vec2(sunAt.x,-.6)*.17))*4.2+.55,0.,1.);gl_FragColor=vec4(a,l,0.,1.);}`,{sunAt:{value:this.sun}}),s.paint(u,`varying vec2 u;uniform vec3 ea,eb,ec,ch;uniform sampler2D dark;${vc}
      float line(float d,float w,vec2 p){float e=.022;return smoothstep(w+e,w-e*.4,abs(d+(n2(p*3.1)-.5)*.05))*smoothstep(.18,.62,n2(p*1.7+5.)*.6+n2(p*9.)*.45);}
      void main(){vec2 p=vec2((u.x-.5)*${(Ci.x*2).toFixed(1)},${Ci.z0.toFixed(1)}+u.y*${Ci.z.toFixed(1)});float n=f2(p*.23+2.),n1=f2(p*1.3);
        vec3 e=mix(ea,eb,smoothstep(.38,.72,n));e=mix(e,ec,smoothstep(.46,.78,n1)*.62);
        // Worn pale where they run most: in front of the goal and down the middle.
        float worn=exp(-pow(p.x/5.5,2.))*exp(-pow((p.y-3.)/6.,2.))+.55*exp(-pow(p.x/7.,2.))*smoothstep(-2.,8.,p.y);e=mix(e,ec*1.05,worn*.42*(.55+.7*n1));
        // Marks of feet and of a bicycle that crossed it.
        float tr=min(abs(p.x-6.+sin(p.y*.21)*1.6),abs(p.x-6.55+sin(p.y*.21+.12)*1.6));e*=1.-.15*smoothstep(.07,.02,tr)*smoothstep(.3,.6,n2(vec2(p.y*7.,1.)));vec2 fp=floor(p*2.6);vec2 fo=fract(p*2.6)-.5-(vec2(h2(fp+1.),h2(fp+8.))-.5)*.6;float fa=h2(fp+4.)*6.28;fo=mat2(cos(fa),-sin(fa),sin(fa),cos(fa))*fo;e*=1.-.09*step(.72,h2(fp))*smoothstep(1.,.5,length(fo*vec2(9.,4.2)));
        float W=${(yc.w/2).toFixed(1)},L=${yc.l.toFixed(1)};float in0=step(abs(p.x),W+.06)*step(-.06,p.y);
        float k=line(p.y,.05,p)*step(abs(p.x),W);k=max(k,line(abs(p.x)-W,.05,p)*step(0.,p.y));
        float bx=max(abs(p.x)-5.6,p.y-5.4);k=max(k,line(bx,.05,p)*step(0.,p.y));k=max(k,line(length(p-vec2(0.,L*.62))-3.1,.05,p));k=max(k,line(p.y-L*.62,.05,p)*step(abs(p.x),W));k=max(k,smoothstep(.13,.08,length(p-vec2(0.,8.2)))*.8);
        e=mix(e,ch,k*.72*in0);gl_FragColor=vec4(sqrt(clamp(e,0.,1.)),texture2D(dark,u).r);}`,{ea:{value:r},eb:{value:a},ec:{value:o},ch:{value:Xt(e.chalk)},dark:{value:c.texture}}),this.clouds.value=l.texture,this.earth.value=u.texture,this.kept=[l,u],s.done(this.kept)}gone(){for(let t of this.kept)t.dispose()}town(t){let e=ci(11),n=[],s=[],r=Xt,a=b=>r(t.dark?re(b,bt(.2,.05,t.hue),.42):b),o=[bt(.86,.075,85),bt(.72,.1,230),bt(.76,.12,25),bt(.84,.05,160),bt(.9,.025,80),bt(.74,.1,300)].map(a),l=a(bt(.42,.06,50)),c=a(bt(.66,.02,250)),u=a(bt(.52,.1,42)),h=a(bt(.25,.04,t.hue)),d=a(bt(.94,.02,80)),f=a(bt(.72,.02,70)),m=(b,C,T,I,N,F,G,Y=0,K)=>n.push({g:new un(I,N,F,1,3,1),m:ge(b,C+N/2,T,Y),c:G,shade:K}),x=(b,C,T,I,N,F,G,Y)=>{let K=ge(b,0,C,F),X=(V,st,H,rt)=>n.push({g:V,m:K.clone().multiply(st),c:H,shade:rt}),j=(V,st,H,rt,ct,xt,ht,Nt)=>X(new un(rt,ct,xt,1,3,1),ge(V,st+ct/2,H),ht,Nt);j(0,0,0,T,I,N,G,wr(0,.9,.66)),j(0,0,N/2+.03,T+.04,.34,.08,a(re(t.main,bt(.4,.08,40),.55)));let Z=-T*.24,O=T*.2;j(Z,0,N/2+.03,1.02,2.12,.06,l),j(Z,.02,N/2+.06,.82,1.98,.05,h),j(Z+.12,.25,N/2+.09,.56,1.72,.02,a(Y%2?t.gold:t.main)),j(O,1.08,N/2+.03,1.22,1.06,.06,d),t.dark&&Y!==2?s.push({g:new Je(1.04,.9),m:K.clone().multiply(ge(O,1.61,N/2+.085)),c:r(re(Ps("#FFC861"),Ps("#FF9D4D"),e()))}):j(O,1.16,N/2+.06,1.04,.9,.04,h);for(let V=0;V<4;V++)j(O-.39+V*.26,1.16,N/2+.09,.028,.9,.028,d);let k=.13;for(let V=0;V<Math.round(T/.5);V++)X(new un(.47,.05,N+.9),ge(-T/2+.25+V*.5,I+.2+V%2*.022,.05,0,1,1,1,k),V%5===3?u:c,()=>.9+.1*(V%2));for(let V=0;V<3;V++)X(new vs(.13+e()*.06,0),ge((e()-.5)*T*.8,I+.34,(e()-.5)*N*.5,e()*3),f);if(Y===0||Y===3){for(let[V,st]of[[-1,-1],[1,-1],[-1,1],[1,1]])X(new Ye(.03,.03,.8,5),ge(T*.26+V*.35,I+.62,st*.35),c);X(new Ye(.56,.6,1.05,14),ge(T*.26,I+1.52,0),a(Y?bt(.3,.03,260):bt(.6,.13,245)),wr(I,2,.8)),X(new Ye(.16,.5,.16,14),ge(T*.26,I+2.12,0),a(Y?bt(.3,.03,260):bt(.6,.13,245)))}else{X(new Ye(.018,.018,2.2,4),ge(-T*.32,I+1.2,0),c);for(let V=0;V<5;V++)X(new un(.9-V*.14,.02,.02),ge(-T*.32,I+2.2-V*.16,0),c)}};x(-10.6,-10.6,7,3,4.6,.07,o[1],0),x(-3.1,-11.7,6.6,3.3,4.6,-.03,o[0],1),x(4.1,-11.1,5.6,2.9,4.4,.04,o[2],2),x(16.8,-12.8,7.2,3.2,5,-.12,o[4],3),x(-15.6,1.5,7,3,4.6,1.52,o[2],1),x(-15.9,10.4,7.6,3.3,4.8,1.6,o[3],3),x(-15.8,20,7,3,4.6,1.55,o[5],2),x(16.2,9.6,7.4,3.1,4.6,-1.55,o[0],2),x(16.4,19.2,7.4,3.2,4.6,-1.6,o[1],0);let p=25,g=qi.h;m(0,0,qi.z,p,g,.26,r(t.wall),0,wr(0,.6,.72)),m(0,0,qi.z+.135,p,.3,.02,r(re(t.wall,t.ink,.45)),0,wr(0,.4,.72)),m(0,1.06,qi.z+.135,p,.05,.02,r(t.gold)),m(0,g,qi.z,p+.06,.07,.36,f);let v=.052,M=r(t.gold),y=dc("TRUMUNO"),S=.074,w=-8.75;for(let b of y.cells)n.push({g:new Je(b.w*S+.004,S+.004),m:ge(w+(b.x+b.w/2)*S,1-(b.y+.5)*S,qi.z+.1345),c:M});for(let b=0;b<36;b++)for(let C=-3;C<=3;C++){let T=3-Math.abs(C),I=-p/2+.5+b*.69+C*v;I>w-.45&&I<w+y.w*S+.4||n.push({g:new Je(v*1.02,(2*T+1)*v),m:ge(I,.72,qi.z+.134),c:M})}for(let[b,C]of[[-8.2,.12],[-7.35,-.1],[-5.3,.05],[5.1,-.12],[6,.06],[7.9,-.2]])this.seats.push({x:b,y:g+.07,z:qi.z+.02,yaw:C});for(let b=0;b<9;b++)for(let C of[-1,1])C>0&&b>1&&b<4||n.push({g:new ai(.3,.1,7,18),m:ge(C*(yc.w/2+.75),.17,1.4+b*3.3+e()*.4,Math.PI/2+(e()-.5)*.4),c:b%2?r(t.dark?re(t.paper,t.ink,.3):t.paper):r(t.dark?re(t.gold,t.ink,.35):t.gold),shade:wr(0,.35,.7)});this.van(n,13.3,2.2,-1.72,a),this.lamps(t,n),this.imbondeiro(n,10.4,-8.4,1,a),this.crates(n,-11.4,4.6,a),this.crates(n,9.8,-3.6,a);let _=new se(Cn(n),vn({vertexColors:!0,side:Be},{rim:.22}));_.name="town",this.group.add(_),this.still.push(_),s.length&&this.group.add(new se(Cn(s),new Wn({vertexColors:!0}))),this.washing(t,a)}van(t,e,n,s,r){let a=ge(e,0,n,s),o=(m,x,p,g)=>t.push({g:m,m:a.clone().multiply(x),c:p,shade:g}),l=r(bt(.66,.12,235)),c=r(bt(.95,.01,90)),u=r(bt(.34,.04,250)),h=r(bt(.2,.01,280)),d=[[.34,.8,2.2],[.5,.86,2.3],[1,.87,2.3],[1.08,.86,2.27]],f=[[1.08,.86,2.27],[1.2,.85,2.18,.05],[1.8,.77,1.86,.22],[1.96,.7,1.74,.25]];o(os(d,28,.42),ge(),l,wr(.2,.7,.72)),o(os(f,28,.42),ge(),c),o(os([[1.24,.862,2.12,.06],[1.72,.795,1.9,.2]],28,.42,!1),ge(),u);for(let m of[-1.05,-.2,.62,1.4])o(new un(1.76,.52,.07),ge(0,1.48,m),c);for(let[m,x]of[[-.8,-1.4],[.8,-1.4],[-.8,1.35],[.8,1.35]])o(new Ye(.34,.34,.2,16).rotateZ(Math.PI/2),ge(m,.34,x),h),o(new Ye(.17,.17,.22,10).rotateZ(Math.PI/2),ge(m,.34,x),c);for(let m of[-1,1])o(new un(.26,.16,.06),ge(m*.56,.78,-2.27),c);o(new un(1.5,.12,.1),ge(0,.44,-2.28),h)}crates(t,e,n,s){let r=[bt(.6,.18,28),bt(.6,.13,245),bt(.8,.16,88)].map(s);[[0,0,0,.1],[.62,0,.05,-.2],[.28,.34,.02,.35]].forEach(([a,o,l,c],u)=>{let h=ge(e+a,o,n+l,c);for(let[d,f,m,x,p,g]of[[0,.02,0,.5,.04,.36],[0,.17,.17,.52,.3,.03],[0,.17,-.17,.52,.3,.03],[.245,.17,0,.03,.3,.36],[-.245,.17,0,.03,.3,.36]])t.push({g:new un(x,p,g),m:h.clone().multiply(ge(d,f,m)),c:r[u]})})}imbondeiro(t,e,n,s,r){let a=ci(5),o=r(bt(.56,.05,48)),l=[bt(.52,.1,128),bt(.6,.12,120),bt(.46,.09,135)].map(r),c=ge(e,0,n,.6,s,s,s);t.push({g:os([[-.1,1.55,1.4],[.35,1.12,1.05],[1.2,.98,.95],[2.6,1.08,1],[3.7,.98,.92],[4.35,.66,.6]],18,.95),m:c,c:o,shade:h=>.74+.26*ie(0,1.6,h.y)+.07*Math.sin(Math.atan2(h.z-n,h.x-e)*9)});let u=(h,d,f,m,x)=>{let p=new ke().setFromUnitVectors(new R(0,-1,0),d),g=new $t().compose(h,p,new R(1,1,1));t.push({g:Wi(f,m,m*.6,7),m:c.clone().multiply(g),c:o});let v=h.clone().addScaledVector(d,f);if(x===0){for(let S=0;S<2;S++){let w=.42+a()*.42;t.push({g:new vs(w,1).scale(1.35,.62,1.2),m:c.clone().multiply(ge(v.x+(a()-.5)*.7,v.y+.1+a()*.25,v.z+(a()-.5)*.7,a()*3)),c:l[Math.floor(a()*3)],shade:_=>.8+.26*ie(v.y-.6,v.y+.7,_.y)})}return}let M=x>1?3:2+Math.floor(a()*2),y=a()*7;for(let S=0;S<M;S++){let w=y+S/M*6.283,_=new R(Math.cos(w),0,Math.sin(w));u(v,d.clone().multiplyScalar(.72).addScaledVector(_,.66+a()*.2).add(new R(0,.3,0)).normalize(),f*(.62+a()*.2),m*.58,x-1)}};for(let h=0;h<6;h++){let d=h/6*6.283+a()*.5;u(new R(Math.cos(d)*.42,4.05,Math.sin(d)*.42),new R(Math.cos(d)*.85,.75+a()*.3,Math.sin(d)*.85).normalize(),1.35+a()*.4,.34,2)}}lamps(t,e){let n=Xt(bt(t.dark?.3:.5,.03,60)),s=[];for(let[a,o]of[[-6.1,-5.5],[6.4,-5.7],[-12.3,14.5],[12.4,15.2]]){e.push({g:new Ye(.07,.1,6.6,8),m:ge(a,3.3,o),c:n});let l=a<0?1:-1;if(e.push({g:new Ye(.035,.035,1.3,6).rotateZ(Math.PI/2),m:ge(a+l*.6,6.5,o),c:n}),e.push({g:new Ye(.1,.3,.24,12),m:ge(a+l*1.25,6.4,o),c:n}),s.push(new R(a,6.45,o)),t.dark){let c=new R(a+l*1.25,6.26,o),u=new se(new qn(.17,12,8),new Wn({color:Xt(bt(.98,.06,88))}));u.position.copy(c),this.group.add(u);let h=new se(new ir(3.6,6.4,28,1,!0).translate(0,-3.2,0),new Ve({transparent:!0,depthWrite:!1,side:Be,blending:Ms,uniforms:{c:{value:Xt(bt(.9,.09,84))}},vertexShader:"varying float y;varying vec3 n,v;void main(){y=-position.y/6.4;vec4 e=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-e.xyz;gl_Position=projectionMatrix*e;}",fragmentShader:"varying float y;varying vec3 n,v;uniform vec3 c;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.6);float a=f*pow(1.-y,1.7)*.30;gl_FragColor=vec4(c*a,a);}"}));h.position.copy(c),h.renderOrder=40,this.group.add(h);let d=new se(new Je(4.6,4.6),Zy(Xt(bt(.92,.1,84)),.75));d.position.copy(c),d.name="halo",d.renderOrder=41,this.group.add(d)}}let r=(a,o,l)=>{let u=a;for(let h=1;h<=14;h++){let d=h/14,f=a.clone().lerp(o,d);f.y-=l*4*d*(1-d);let m=f.clone().sub(u),x=m.length();e.push({g:new Ye(.014,.014,x,3),m:new $t().compose(u.clone().add(f).multiplyScalar(.5),new ke().setFromUnitVectors(new R(0,1,0),m.normalize()),new R(1,1,1)),c:Xt(t.ink)}),u=f}};r(s[0],new R(-26,7,-9),1),r(s[0],s[1],1.5),r(s[1],s[3],1.2),r(s[0],s[2],1.3),r(s[1],new R(30,7,-8),1)}washing(t,e){let n=(s,r,a,o,l)=>{let c=[t.paper,t.gold,t.main,bt(.7,.13,25),bt(.75,.09,200)],u=ci(Math.round(s*7+r*3+50)),h=Math.hypot(a-s,o-r),d=[];for(let p=.4;p<h-.7;){let g=.55+u()*.6,v=.7+u()*.5,M=(p+g/2)/h;d.push({g:new Je(g,v,6,6).translate(0,-v/2,0),m:ge(Ut(s,a,M),l-1.12*M*(1-M)*.6,Ut(r,o,M),Math.atan2(-(o-r),a-s)),c:e(c[Math.floor(u()*c.length)])}),p+=g+.16}let f=Cn(d),m=l,x=new se(f,vn({vertexColors:!0,side:Be},{rim:.3,vertex:`float fall=max(0.,${m.toFixed(2)}-position.y);transformed.z+=sin(uTime*2.6+position.x*2.2)*.16*fall+.18*fall;transformed.x+=sin(uTime*2.1+position.z*2.2)*.12*fall;`}));this.group.add(x),this.still.push(x)};n(-12.1,5.4,-12.1,9.6,2.5),n(-7.4,-8.2,-.6,-8.4,2.55)}far(t){let e=ci(23);for(let[n,s,r,a]of[[-34,5.4,.42,0],[-62,9.5,.62,1],[-105,15,.8,2]]){let o=[],l=[],u=Xt(re(t.dark?re(t.ink,t.main,.2):re(t.main,bt(.45,.1,30),.45),t.haze,r)),h=(...x)=>{let p=o.length/3;o.push(...x),l.push(p,p+1,p+2)},d=(x,p,g,v)=>{h(x,p,0,x+g,p,0,x+g,p+v,0),h(x,p,0,x+g,p+v,0,x,p+v,0)};if(a===2)for(let x=-260/2;x<260/2;x+=3){let p=g=>s*(.45+.3*Math.sin(g/23+1)+.16*Math.sin(g/9));h(x,-4,0,x+3,-4,0,x+3,p(x+3),0),h(x,-4,0,x+3,p(x+3),0,x,p(x),0)}else for(let x=-260/2;x<260/2;){let p=3+e()*5,g=s*(.4+e()*.42);d(x,-3,p+.05,g+3);let v=e();if(v<.25)d(x+p*.3,g,.12,1.1),d(x+p*.3+1.1,g,.12,1.1),d(x+p*.3-.1,g+1.1,1.4,1.1);else if(v<.5){d(x+p*.5,g,.09,2.6);for(let M=0;M<4;M++)d(x+p*.5-.6+M*.1,g+2.5-M*.3,1.2-M*.2,.07)}x+=p}if(a===1)for(let x of[-52,-19,21,44]){let p=10+e()*5,g=(M,y,S,w)=>{for(let _=0;_<18;_++){let b=_/18*6.283,C=(_+1)/18*6.283;h(M,y,0,M+Math.cos(b)*S,y+Math.sin(b)*w,0,M+Math.cos(C)*S,y+Math.sin(C)*w,0)}},v=(M,y,S,w,_,b)=>{let C=Math.hypot(S-M,w-y),T=-(w-y)/C,I=(S-M)/C;h(M-T*_,y-I*_,0,M+T*_,y+I*_,0,S+T*b,w+I*b,0),h(M-T*_,y-I*_,0,S+T*b,w+I*b,0,S-T*b,w-I*b,0)};v(x,-2,x,p*.56,p*.15,p*.1);for(let M=0;M<7;M++){let y=.5+M/6*2.14,S=x+Math.cos(y)*p*.48,w=p*.56+Math.sin(y)*p*.3;v(x+Math.cos(y)*p*.05,p*.5,S,w,p*.045,p*.015),g(S,w+p*.02,p*(.13+e()*.05),p*(.05+e()*.025)),g(S+(e()-.5)*p*.16,w+p*.055,p*.1,p*.045)}}let f=new Se;f.setAttribute("position",$y(o)),f.setIndex(l);let m=new se(f,new Wn({color:u,side:Be}));m.position.z=n,this.group.add(m)}}bits(t){let e=ci(9),n=new qe,s=new Xn(new vs(.05,0),vn({color:16777215},{rim:.2}),240),r=new Xn(Cn(Array.from({length:7},(a,o)=>({g:new ir(.014,.26+o%3*.07,3),m:ge(Math.cos(o*2.4)*.05,.12,Math.sin(o*2.4)*.05,o,1,1,1,Math.sin(o*2.4)*.5,-Math.cos(o*2.4)*.5)})),!1),vn({color:16777215},{rim:.5,vertex:"transformed.x+=sin(uTime*2.+instanceMatrix[3].x*3.)*.05*position.y;"}),260);for(let a=0;a<240;a++){let o=(e()-.5)*26,l=-3.5+e()*34;n.position.set(o,.01,l),n.rotation.set(e()*6,e()*6,0),n.scale.setScalar(.3+e()*e()*1.5),n.updateMatrix(),s.setMatrixAt(a,n.matrix),s.setColorAt(a,Xt(re(t.earth[Math.floor(e()*3)],t.paper,e()*.25)))}for(let a=0;a<260;a++){let o=a%3,l=o<2?(o?1:-1)*(yc.w/2+.6+e()*2.6):(e()-.5)*24,c=o<2?-3+e()*30:qi.z+.3+e()*.5;n.position.set(l,0,c),n.rotation.set(0,e()*6,0),n.scale.setScalar(.7+e()*1.1),n.updateMatrix(),r.setMatrixAt(a,n.matrix),r.setColorAt(a,Xt(re(bt(t.dark?.36:.62,.1,112),t.earth[2],e()*.6)))}s.receiveShadow=r.receiveShadow=!0,this.group.add(s,r)}tick(t,e){$n.uTime.value=t;for(let n of this.group.children)n.name==="halo"&&n.quaternion.copy(e.quaternion)}},$y=i=>new ce(new Float32Array(i),3),Zy=(i,t)=>new Ve({transparent:!0,depthWrite:!1,blending:Ms,uniforms:{c:{value:i},a:{value:t}},vertexShader:"varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec2 u;uniform vec3 c;uniform float a;void main(){float r=length(u);float k=(pow(max(1.-r,0.),3.)*.7+exp(-r*r*26.)*.6)*a;gl_FragColor=vec4(c*k,k);}"});function Ar(i,t,e,n=!0){let s=document.createElement("canvas");s.width=i,s.height=t,e(s.getContext("2d"));let r=new jr(s);return n&&(r.colorSpace=cn),r.minFilter=On,r.wrapS=r.wrapT=Gn,r.anisotropy=4,r}var Jy=.77,ku=class{constructor(t,e){B(this,"n",t);B(this,"wear",e);B(this,"at",new R);B(this,"yaw",0);B(this,"roll",0);B(this,"flip",0);B(this,"pose",Cu());B(this,"want",Cu());B(this,"quick",16);B(this,"mood","calm");B(this,"hand",new R);B(this,"foot",new R);B(this,"head",new R);B(this,"chest",new R);B(this,"hips",new R);B(this,"blink",0);B(this,"size");B(this,"face",new Float32Array(4));this.size=e.size??1,Mr(this.pose,t,t),this.want.set(this.pose),this.blink=1+t*.37}tick(t){let e=1-Math.exp(-this.quick*t);for(let r=0;r<25;r++)this.pose[r]+=(this.want[r]-this.pose[r])*e;this.blink-=t,this.blink<-.12&&(this.blink=1.4+Math.random()*3);let n=this.mood,s=this.face;s[0]=Bn(s[0],this.blink<0?1:n==="sad"?.22:0,60,t),s[1]=Bn(s[1],n==="happy"?.75:n==="calm"?.12:0,9,t),s[2]=Bn(s[2],n==="shout"?1:0,11,t),s[3]=Bn(s[3],n==="sad"?1:0,7,t)}},Is=21,Mc=Is*3+10,Ky=new Nn,Sc=new ke,Zn=new R,jy=new R,Bu=new R(1,1,1),zu=new R(0,-1,0),im=new ke,yn=(i,t,e,n,s="YXZ")=>i.setFromEuler(Ky.set(t,e,n,s)),wc=class{constructor(t,e){B(this,"at");B(this,"back");B(this,"long");B(this,"tall");B(this,"step");B(this,"id");let n=this.id=Object.fromEntries(t.map((o,l)=>[o,l]));this.at=t.map(o=>new R(...e[o]));let s=(o,l)=>this.at[n[o]].distanceTo(this.at[n[l]]);this.long={upper:s("upperL","foreL"),fore:s("foreL","handL"),thigh:s("thighL","shinL"),shin:s("shinL","footL")},this.tall=this.long.thigh+this.long.shin+e.footL[1]+e.hips[1]-e.thighL[1];let r={upper:"fore",fore:"hand",thigh:"shin",shin:"foot"};this.back=t.map((o,l)=>{let c=o.slice(-1),u=o.slice(0,-1),h=u==="hand"?"fore":u,d=r[h];return Sc.identity(),d&&"LR".includes(c)&&Sc.setFromUnitVectors(zu,Zn.subVectors(this.at[n[d+c]],this.at[n[h+c]]).normalize()),u==="delt"&&Sc.setFromUnitVectors(zu,Zn.subVectors(this.at[n["fore"+c]],this.at[l]).normalize()).slerp(im,.5),new $t().compose(this.at[l],Sc,Bu).invert()});let a={belly:"hips",chest:"belly",neck:"chest",head:"neck",clavL:"chest",clavR:"chest",upperL:"clavL",upperR:"clavR",thighL:"hips",thighR:"hips"};this.step=t.map((o,l)=>a[o]?new R().subVectors(this.at[l],this.at[n[a[o]]]):new R)}},Qy=`
attribute vec4 bone,weigh,is,hem;
attribute float who;
#ifdef MOODS
attribute vec4 mood0,mood1,mood2,mood3;
#endif
uniform highp sampler2D uMany;
flat varying int vWho,vIs;
varying vec3 vRest,vRn;
varying vec2 vOn;
varying float vSky;
varying vec3 vHem;
varying vec3 vT0,vT1,vT2;
vec4 many(int x){return texelFetch(uMany,ivec2(x,int(who+.5)),0);}
mat4 boned(){
  vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);
  for(int i=0;i<4;i++){
    float w=weigh[i];
    if(w<=0.)continue;
    int k=int(bone[i]+.5)*3;
    a+=many(k)*w;b+=many(k+1)*w;c+=many(k+2)*w;
  }
  return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);
}
vec3 faced(vec3 p){
  #ifdef MOODS
  vec4 m=many(${Is*3+7});
  p+=(mood0.xyz*m.x+mood1.xyz*m.y+mood2.xyz*m.z+mood3.xyz*m.w)*.05;
  #endif
  return p;
}
/** Of two things only one is worn: the other is nowhere. */
bool worn(){vec4 w=many(${Is*3+8});int a=int(is.y+.5);return a==0||(a==1&&w.x<.5)||(a==2&&w.x>.5)||(a==3&&w.y<.5)||(a==4&&w.y>.5);}
`,tb=`
mat4 mine=boned();
vWho=int(who+.5);vIs=int(is.x+.5);vRest=position;vRn=normal;vOn=uv;vSky=is.z/255.;vHem=hem.xyz;
vT0=mine[0].xyz;vT1=mine[1].xyz;vT2=mine[2].xyz;
objectNormal=mat3(mine)*objectNormal;
`,nm="transformed=worn()?(mine*vec4(faced(position),1.)).xyz:vec3(0.,-60.,0.);",eb=`
uniform highp sampler2D uMany;
uniform sampler2D uCloth,uFace,uDigits,uBand;
flat varying int vWho,vIs;
varying vec3 vRest,vRn;
varying vec2 vOn;
varying float vSky;
varying vec3 vHem;
varying vec3 vT0,vT1,vT2;
float gloss_;
vec3 bump_;
vec4 many(int x){return texelFetch(uMany,ivec2(${Is*3}+x,vWho),0);}
float edge_(float d){float w=fwidth(d)+1e-5;return clamp(.5-d/w,0.,1.);}
float hash_(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
/** Curls: from -1 to 1, and nowhere twice the same. */
float grain_(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return 2.*mix(mix(mix(hash_(i),hash_(i+e.yxx),f.x),mix(hash_(i+e.xyx),hash_(i+e.yyx),f.x),f.y),mix(mix(hash_(i+e.xxy),hash_(i+e.yxy),f.x),mix(hash_(i+e.xyy),hash_(i+1.),f.x),f.y),f.z)-1.;
}
`,nb=`
vec4 A=many(0),B=many(1),C=many(2),D=many(3),F=many(4),G=many(5),K=many(6),O=many(8);
vec3 c=A.rgb*1.22;gloss_=0.;bump_=vec3(0.);
bool girl=A.a>.5;
float far_=distance(vAt,cameraPosition);
if(vIs==11){
  // The face: shade and lips, a beard for who has one, and hair cut close where it grows.
  vec4 t=texture2D(uFace,vOn);
  c*=t.r*2.;
  float lip=clamp(t.g*2.-1.,0.,1.);
  c=mix(c,c*vec3(1.28,.80,.84)+vec3(.030,.004,.006),lip);
  float beard=clamp(1.-t.g*2.,0.,1.)*F.a;
  c=mix(c,F.rgb*1.1,clamp(max(t.b*K.a,beard),0.,1.)*.93);
  gloss_=.16+.16*lip;
}else if(vIs==0){
  gloss_=.12;
  // Long sleeves under the shirt of whoever keeps the goal.
  float s=vRest.x>0.?1.:-1.;
  if(O.x>.5&&vRest.y>.95){c=mix(D.rgb,B.rgb,.25)*.8;gloss_=0.;}
}else if(vIs==1||vIs==2){
  vec2 u=vec2(vOn.x*.5+(girl?.5:0.),vOn.y);
  vec3 f=texture2D(uCloth,u).rgb*2.-1.;
  if(dot(f,f)>.3)bump_=f;
  if(vIs==1){
    c=B.rgb;
    // Three widths of a finger from where it ends, and a seam.
    float cuff=(1.-vHem.y)*.06,neck=(1.-vHem.z)*.06,seam=1.-smoothstep(3.,9.,far_);
    c=mix(c,D.rgb,max(edge_(cuff-.017),edge_(neck-.017)));
    c*=1.-.32*seam*max(edge_(abs(cuff-.018)-.0011),edge_(abs(neck-.018)-.0011));
    if(O.z>.5){
      // The cloth round the chest.
      float y=vRest.y-1.150-.02*sin(atan(vRest.x,vRest.z)),h=.060;
      float in_=edge_(abs(y)-h)*edge_(vHem.x-.5)*step(abs(vRest.x),.19);
      vec3 band=texture2D(uBand,vec2(atan(vRest.x,vRest.z)*1.9099,y/(h*2.)+.5)).rgb;
      c*=1.-.45*smoothstep(.016,.0,abs(y+h+.004))*(1.-in_)*edge_(vHem.x-.5)*step(abs(vRest.x),.19);
      c=mix(c,band,in_);
    }
    // The number, on the back.
    if(G.a>.5&&vRn.z<-.2){
      vec2 p=vec2(-vRest.x/.215+.5,(vRest.y-1.128)/.215+.5);
      if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.){
        float n=G.a-1.;
        c=mix(c,G.rgb,texture2D(uDigits,vec2((p.x+mod(n,8.))/8.,1.-(1.-p.y+floor(n/8.))/2.)).a);
      }
    }
  }else{
    c=C.rgb;
    float side=edge_(abs(vRest.z-(girl?.018:.004))-.016)*step(.12,abs(vRest.x));
    c=mix(c,D.rgb,side);
  }
  // Threads, for whoever comes near.
  float near_=smoothstep(5.,1.5,far_);
  c*=1.-near_*.10*(.5+.5*sin(vRest.y*2600.))*(.5+.5*sin(vRest.x*2600.));
}else if(vIs==3){
  float d=vOn.y*1.3;
  c=mix(C.rgb,B.rgb,.0);
  c=mix(c,D.rgb,edge_(abs(d-.30)-.022)+edge_(abs(d-.38)-.012));
  c*=.90+.10*sin(vOn.x*2.*6.2832*34.)*smoothstep(6.,2.,far_);
}else if(vIs==4){
  c=K.rgb;gloss_=.55;
  float sole=edge_(vRest.y-.013);
  float a=abs(fract(vOn.y)-.5);
  // Two strokes on each side, and the laces.
  float st=edge_(abs(fract((vOn.x+a*.35)*9.)-.5)-.16)*step(.42,vOn.x+a*.35)*step(vOn.x+a*.35,.66)*step(.10,a)*step(a,.30);
  c=mix(c,D.rgb,st);
  float lace=edge_(a-.075)*step(.36,vOn.x)*step(vOn.x,.66);
  c=mix(c,mix(K.rgb*.55,vec3(.85),step(.5,fract(vOn.x*26.))),lace);
  c=mix(c,vec3(.10,.09,.09),sole);
  gloss_*=1.-sole;
}else if(vIs==5){
  c=mix(D.rgb,vec3(.92),smoothstep(-.1,.5,vRn.z)*.75);
  c*=.86+.14*step(.5,fract(vRest.y*70.+vRest.x*40.));
}else if(vIs==6){
  c=F.rgb;
  vec3 r=vRest*190.+40.;
  float g=grain_(r),near_=smoothstep(12.,3.,far_);
  c*=mix(1.,.92+.42*g,near_);
  bump_=vec3(0.);
  gloss_=.10;
}else if(vIs==7){
  vec2 p=vOn*2.-1.;float d=length(p);
  c=mix(vec3(.80,.77,.74),vec3(.62,.42,.38),smoothstep(.55,1.,d)*.7);
  float w=fwidth(d)+.01;
  c=mix(c,vec3(.075,.032,.014),smoothstep(.45+w,.45-w,d));
  c=mix(c,vec3(.006),smoothstep(.20+w,.20-w,d)+.7*smoothstep(w,0.,abs(d-.44)));
  c=mix(c,vec3(1.),smoothstep(.10+w,.10-w,length(p-vec2(.16,.20))));
  // The lid lies over it.
  c*=.42+.58*smoothstep(.62,.10,p.y);
  gloss_=.5;
}else if(vIs==8){c=vec3(.86,.82,.76)*(.6+.4*smoothstep(-.1,.0,vRn.z));}
else if(vIs==9){c=D.rgb;}
else{c=vec3(.80,.46,.05);gloss_=.6;}
c*=mix(.42,1.,vSky);
diffuseColor.rgb=c;
`,ib=`
vec3 flat_=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
flat_*=sign(dot(flat_,vViewPosition));
if(dot(bump_,bump_)>.1)normal=normalize((viewMatrix*vec4(mat3(vT0,vT1,vT2)*bump_,0.)).xyz)*(gl_FrontFacing?1.:-1.);
// Where the cloth is pulled, its folds are not where they were.
if(vIs==1||vIs==2)normal=normalize(mix(flat_,normal,smoothstep(.05,.55,dot(normal,flat_))));
if(vIs==6){vec3 r=vRest*190.+40.;normal=normalize(normal+.30*smoothstep(12.,3.,distance(vAt,cameraPosition))*vec3(grain_(r+7.),grain_(r+31.),grain_(r+53.)));}
`,sb=`
// The bright edge is where the body turns away, and not wherever a fold does.
if(vIs==1||vIs==2)outgoingLight-=uRim*back*RIM*max(0.,edge-pow(1.-clamp(dot(flat_,eye),0.,1.),2.4));
if(vIs==6)outgoingLight-=uRim*edge*back*.34;
if(vIs==11||vIs==0)outgoingLight-=uRim*edge*back*.20;
if(gloss_>0.){
  vec3 h=normalize(sunV+eye);
  float open_=clamp(dot(normal,sunV)*3.,0.,1.)*vSky;
  outgoingLight+=uRim*gloss_*(pow(clamp(dot(normal,h),0.,1.),vIs==4||vIs==7?60.:18.)*open_*.55+pow(1.-clamp(dot(normal,eye),0.,1.),4.)*.10*vSky);
}`,rb=()=>Ar(256,128,i=>{let[t,e,n,s]=["#17110f","#b3261e","#f2b01e","#f4ead8"],r=(o,l,c,u,h)=>(i.fillStyle=o,i.fillRect(l,c,u,h)),a=(o,...l)=>{i.fillStyle=o,i.beginPath();for(let c=0;c<l.length;c+=2)i.lineTo(l[c],l[c+1]);i.fill()};r(t,0,0,256,128);for(let o of[0,120])r(n,0,o,256,8);for(let o of[10,114])r(s,0,o,256,4);for(let o of[0,128]){for(let[l,c]of[e,t,s,t,n].entries()){let u=46-l*10;a(c,o+64,64-u,o+64+u,64,o+64,64+u,o+64-u,64)}for(let l of[-1,1])a(n,o+64-64,64,o+64-64+0,64+l*46,o+64-40,64+l*46),a(e,o+128,64,o+128,64+l*46,o+128-24,64+l*46);for(let l=0;l<4;l++)r(s,o+4+l*0,34+l*17,6,6)}}),Ac=class{constructor(t,e,n){B(this,"group",new sn);B(this,"all",[]);B(this,"frames");B(this,"sex",[]);B(this,"head",[]);B(this,"data");B(this,"many");B(this,"kinds",[]);B(this,"bodies");B(this,"heads",[]);B(this,"blob");B(this,"hidden",new $t().makeScale(0,0,0));B(this,"m",Array.from({length:Is},()=>new $t));B(this,"q",Array.from({length:6},()=>new ke));B(this,"t",new $t);B(this,"u",new $t);B(this,"v",new R);let s=n.length;this.frames={m:new wc(e.bones,e.sexes.m.joints),f:new wc(e.bones,e.sexes.f.joints)},this.data=new Float32Array(Mc*s*4),this.many=new gs(this.data,Mc,s,kn,An),this.many.minFilter=this.many.magFilter=Ne;let r=Ar(1024,256,m=>{m.fillStyle="#fff",m.textAlign="center",m.textBaseline="middle",m.font="900 104px system-ui, sans-serif";for(let x=0;x<12;x++)m.save(),m.translate(x%8*128+64,Math.floor(x/8)*128+68),m.scale(x>9?.78:1,1),m.fillText(String(x),0,0),m.restore()}),a=rb();a.wrapS=ri;let o={uMany:{value:this.many},uCloth:{value:e.cloth},uFace:{value:e.face},uDigits:{value:r},uBand:{value:a}},l=t.dark?.42:.55,c=m=>{let x=(m?`#define MOODS
`:"")+Qy,p=vn({color:16777215,side:Be},{rim:l,uniforms:o,vertexHead:x,before:tb,vertex:nm,head:eb,color:nb,bend:ib,light:sb.replace("RIM",l.toFixed(3))}),g=new or({depthPacking:Yh,side:Be});return g.onBeforeCompile=v=>{v.uniforms.uMany=o.uMany,v.vertexShader=`${x}
${v.vertexShader}`.replace("#include <begin_vertex>",`#include <begin_vertex>
mat4 mine=boned();${nm}`)},g.customProgramCacheKey=()=>`cast-${m}`,[p,g]},u=c(!1),h=c(!0),d=(m,x)=>{let p=new xa,[g,v]=m.getAttribute("mood0")?h:u,M=new xs(new Float32Array(Math.max(1,x)),1);M.setUsage(Kh);for(let[S,w]of Object.entries(m.attributes))p.setAttribute(S,w);p.setIndex(m.index),p.setAttribute("who",M);let y=new se(p,g);return y.customDepthMaterial=v,y.castShadow=y.receiveShadow=!0,y.frustumCulled=!1,this.group.add(y),this.kinds.push({mesh:y,who:M,n:0})-1},f=(m,x)=>m.map(p=>d(p,x))[0];this.head=n.map(m=>Na.indexOf(m.who)),this.sex=this.head.map(m=>e.heads[m].sex),this.bodies={m:f(e.sexes.m.shapes,s),f:f(e.sexes.f.shapes,s)},this.heads=e.heads.map((m,x)=>this.head.includes(x)?f(m.shapes,this.head.filter(p=>p===x).length):-1),this.blob=new Xn(new Je(1,1).rotateX(-Math.PI/2),new Wn({transparent:!0,depthWrite:!1,color:Xt(re(t.ink,t.earth[1],.25)),map:Ar(64,64,m=>{let x=m.createRadialGradient(32,32,2,32,32,31);x.addColorStop(0,"rgba(255,255,255,.62)"),x.addColorStop(.5,"rgba(255,255,255,.26)"),x.addColorStop(1,"rgba(255,255,255,0)"),m.fillStyle=x,m.fillRect(0,0,64,64)}),polygonOffset:!0,polygonOffsetFactor:-3}),s*2+1),this.blob.frustumCulled=!1,this.blob.renderOrder=2,this.group.add(this.blob),n.forEach((m,x)=>{this.all.push(new ku(x,m)),this.dress(x,m,e.heads[this.head[x]].hair)})}tall(t){return this.frames[this.sex[t]].tall}dress(t,e,n){let s=(t*Mc+Is*3)*4,r=(o,l,c=0)=>{let u=l instanceof Gt?l:Xt(l);this.data.set([u.r,u.g,u.b,c],s+o*4)},a=Ou[e.skin%Ou.length];r(0,a,this.sex[t]==="f"?1:0),r(1,e.shirt),r(2,e.shorts),r(3,e.trim),r(4,em[t*7%3],e.beard??0),r(5,e.digits,e.number?e.number+1:0),r(6,e.shoe??a,n==="bald"?.4:1),this.data.set([e.keeper?1:0,e.shoe?1:0,e.keeper?1:0,0],s+32)}hang(t,e,n,s){return this.m[t].multiplyMatrices(this.m[e],this.t.compose(n,s,Bu))}update(t,e=0,n){let{m:s,t:r,u:a,v:o}=this,[l,c]=this.q;for(let h of this.kinds)h.n=0;for(let h of this.all){let d=h.pose,f=h.n,m=h.size,x=this.frames[this.sex[f]],p=x.id,g=x.tall/Jy,v=h.at.y>-30;a.compose(Zn.set(h.at.x,h.at.y+x.tall*m,h.at.z),yn(l,0,h.yaw,0),jy.set(m,m,m)),(h.roll||h.flip)&&a.multiply(r.makeRotationFromQuaternion(yn(l,h.flip,0,h.roll))),s[p.hips].multiplyMatrices(a,r.compose(Zn.set(0,d[Et.hy]*g,0),yn(l,d[Et.hp],d[Et.ht],d[Et.hr]),Bu)),h.hips.setFromMatrixPosition(s[p.hips]),this.hang(p.belly,p.hips,x.step[p.belly],yn(l,d[Et.sp]*.42,d[Et.sy]*.42,d[Et.sr]*.42)),this.hang(p.chest,p.belly,x.step[p.chest],yn(l,d[Et.sp]*.58,d[Et.sy]*.58,d[Et.sr]*.58)),h.chest.set(0,.06,0).applyMatrix4(s[p.chest]),this.hang(p.neck,p.chest,x.step[p.neck],yn(l,d[Et.np]*.4,d[Et.ny]*.42,0)),this.hang(p.head,p.neck,x.step[p.head],yn(l,d[Et.np]*.6,d[Et.ny]*.58,0));let M=1+Dt(1-m,0,.35)*.42;M>1&&s[p.head].scale(Zn.set(M,M,M)),h.head.set(0,.1,.02).applyMatrix4(s[p.head]);let y=9;for(let C of[0,1]){let T=C?-1:1,I=C?"R":"L",N=C?Et.rap:Et.lap,F=C?Et.rlp:Et.llp;yn(l,-d[N],0,T*(d[N+1]+.07),"XZY");let G=Math.acos(Dt(Zn.copy(zu).applyQuaternion(l).y*-1,-1,1)),Y=.5*ie(1,2.9,G);this.hang(p["clav"+I],p.chest,x.step[p["clav"+I]],yn(c,0,0,T*Y)),d[N+3]&&l.multiply(yn(c,0,-T*d[N+3],0)),o.copy(x.step[p["upper"+I]]).applyQuaternion(yn(c,0,0,T*Y)).add(x.step[p["clav"+I]]),this.hang(p["delt"+I],p.chest,o,c.copy(l).slerp(im,.5)),this.hang(p["upper"+I],p.chest,o,l),this.hang(p["fore"+I],p["upper"+I],o.set(0,-x.long.upper,0),yn(l,-d[N+2],0,0)),this.hang(p["hand"+I],p["fore"+I],o.set(0,-x.long.fore,0),yn(l,-.12,0,T*-.08)),C&&h.hand.set(0,-.07,0).applyMatrix4(s[p.handR]),this.hang(p["thigh"+I],p.hips,x.step[p["thigh"+I]],yn(l,-d[F],0,T*d[F+1],"XZY")),this.hang(p["shin"+I],p["thigh"+I],o.set(0,-x.long.thigh,0),yn(l,d[F+2],0,0)),this.hang(p["foot"+I],p["shin"+I],o.set(0,-x.long.shin,0),yn(l,-d[F+3],0,0));let K=-x.at[p["foot"+I]].y;for(let O of[-.04,.13])y=Math.min(y,Zn.set(0,K,O).applyMatrix4(s[p["foot"+I]]).y);Zn.set(T*.01,-.06,.05).applyMatrix4(s[p["foot"+I]]),C&&h.foot.copy(Zn);let X=Math.max(0,Zn.y),j=.46*m*(1+X*.8),Z=j*Math.max(.1,1-X*.7);this.blob.setMatrixAt(f*2+C,h.at.y>.9||h.at.y<-2?this.hidden:r.makeScale(Z,1,Z).setPosition(Zn.x,.012+.001*C,Zn.z))}if(!v)continue;if(y<0&&y>-.25){for(let C of s)C.elements[13]-=y;for(let C of[h.hips,h.chest,h.head,h.hand,h.foot])C.y-=y}let S=this.data,w=f*Mc*4;for(let C=0;C<Is;C++){let T=r.multiplyMatrices(s[C],x.back[C]).elements;for(let I=0;I<3;I++)for(let N=0;N<4;N++)S[w++]=T[N*4+I]}S.set(h.face,w+28);let _=n?n.distanceTo(h.head)/m:0,b=_>8.5?1:0;for(let C of[this.bodies[this.sex[f]]+b,this.heads[this.head[f]]+b]){let T=this.kinds[C];T.who.array[T.n++]=f}}for(let h of this.kinds)h.mesh.visible=h.n>0,h.mesh.geometry.instanceCount=h.n,h.who.needsUpdate=!0;this.many.needsUpdate=!0;let u=this.all.length*2;if(t){let h=Math.max(0,t.y-e),d=e*3.4*(1+h*.5)*Math.max(0,1-h*.35);this.blob.setMatrixAt(u,r.makeScale(d,1,d).setPosition(t.x,.015,t.z))}else this.blob.setMatrixAt(u,this.hidden);this.blob.instanceMatrix.needsUpdate=!0}tick(t){for(let e of this.all)e.tick(t)}gone(){this.many.dispose()}};var ab=new R,Vu=new R,Gu={least:5.1,most:15},Tc=.42,ob=.93;function sm(i,t,e={pos:new R,look:new R,fov:54}){let n=i.ball.p,s=ab.set(-n.x,0,-n.z).normalize(),r=Math.hypot(n.x,n.z),a=Ut(2.45,3.05,ie(12,26,r)),o=Ut(54,47,ie(17,30,r))+(t>.7?-6:0),l=Gu.least,c=0,u=i.mates().filter(x=>(x.at.x-n.x)*s.x+(x.at.z-n.z)*s.z>0);for(;;l+=.4){let x=Math.atan(Math.tan(o*Math.PI/360)*t*ob),p=0,g=0,v=(M,y,S)=>{let w=M-(n.x-s.x*l),_=y-(n.z-s.z*l),b=w*s.x+_*s.z,C=Math.atan2(w*-s.z+_*s.x,b),T=Math.atan2(S,b);p=Math.min(p,C-T),g=Math.max(g,C+T)};v(n.x,n.z,Tc),u.length&&v(i.me.at.x,i.me.at.z,Tc);for(let M of u)v(M.at.x,M.at.z,Tc),i.soon(M,.8,Vu),v(Vu.x,Vu.z,Tc);if(c=Dt(0,g-x,Math.max(g-x,p+x)),g-p<=2*x||l>=Gu.most)break}a+=(l-Gu.least)*.16;let h=Math.cos(c),d=Math.sin(c),f=l+9;e.pos.set(n.x-s.x*l,a,n.z-s.z*l),e.look.set(e.pos.x+(s.x*h-s.z*d)*f,.8,e.pos.z+(s.z*h+s.x*d)*f);let m=Math.atan2(a,l-.2)-Math.atan2(a-.8,f);return o=Math.max(o,(m*180/Math.PI+1.5)*2),e.fov=o,e}var rm=i=>i<.5?4*i*i*i:1-(-2*i+2)**3/2,fi=new R,Ec=new R,am=new R,Rc=class{constructor(t,e){B(this,"cam",t);B(this,"act",e);B(this,"shot","open");B(this,"t",0);B(this,"time",1);B(this,"calm",!1);B(this,"pos",new R);B(this,"look",new R);B(this,"fov",54);B(this,"toPos",new R);B(this,"toLook",new R);B(this,"toFov",54);B(this,"from",{pos:new R,look:new R,fov:54,T:0});B(this,"shake",0);B(this,"clock",0);B(this,"cut",!0);B(this,"eye",{pos:new R,look:new R,fov:54})}go(t,e=0){this.from.pos.copy(this.pos),this.from.look.copy(this.look),this.from.fov=this.fov,this.from.T=this.calm?0:e,this.cut=!this.from.T&&t!=="follow",this.shot=t,this.t=0}as(t){for(let e of["pos","look","toPos","toLook"])this[e].copy(t[e]);this.from=t.from;for(let e of["fov","toFov","t","time","clock"])this[e]=t[e];this.shot=t.shot,this.calm=t.calm,this.cut=!1}get settled(){return this.shot!=="open"||this.t>3.8}bump(t){this.calm||(this.shake=Math.max(this.shake,t))}frame(t,e){let n=this.act.ball,s=this.toPos,r=this.toLook,a=this.cam.aspect;switch(this.toFov=54,this.shot){case"open":case"aim":{let{pos:o,look:l,fov:c}=sm(t,a,this.eye);if(s.copy(o),r.copy(l),this.toFov=c,e&&s.addScaledVector(fi.subVectors(r,s).setY(0).normalize(),.22),this.shot==="open"){let u=Dt((this.t-1.15)/2.6),h=rm(u),d=Math.min(this.t,1.4);Ec.set(-6.05+d*.1,1.35,6.5-d*.25),s.lerpVectors(Ec,am.copy(s),h),s.y+=Math.sin(h*Math.PI)*.8,Ec.set(-6.62+d*.04,1.85,-4.6),r.lerpVectors(Ec,am.copy(r),ie(.04,.9,u)),this.toFov=Ut(52,this.toFov,h)}break}case"follow":{if(t.springs){s.set(0,1.7,9.4),r.set(0,1.12,0),this.toFov=Dt(Math.atan(3/9.4/a)*360/Math.PI,34,80);break}let o=t.ball.v,l=Math.hypot(o.x,o.z),c=t.path?.kind==="pass",u=t.path?.b??n;l>1&&fi.set(o.x/l,0,o.z/l);let h=Math.max(c?-99:7.2,n.z-fi.z*3.7),d=ie(13,5,n.z);s.set(Ut(n.x-fi.x*3.7,Ut(n.x,u.x,.6)*.5,c?0:d),1.5+.2*n.y,h);let f=0;for(let m of t.bodies)m.kind==="foe"&&(f=Math.max(f,ie(2.6,1,Math.hypot(m.at.x-s.x,m.at.z-s.z))));s.y+=f*1.05,r.set(c?n.x+fi.x*1.6:Ut(n.x,u.x,.45*d),Ut(.55,.95,d)+n.y*.3,Math.min(n.z,n.z+fi.z*2.4)),this.toFov=c?58:Ut(56,68,d);break}case"net":s.set(n.x*.62,.84+.16*this.t,-3.5),r.set(n.x*.86,Ut(1,n.y,.35),2.2),this.toFov=66-this.t*4;break;case"side":s.set(n.x>0?-4.6:4.6,1.15,Math.max(2.6,n.z*.62+2)),r.set(n.x*.75,.85+n.y*.3,n.z-.9),this.toFov=52;break;case"above":s.set(n.x*.4+2.4,5.4,n.z+4.4),r.set(n.x*.8,.4,n.z-2.6),this.toFov=50;break;case"cover":s.copy(Ts.pos),r.copy(Ts.look),this.toFov=Ts.fov;break;case"joy":{let o=this.act.joy,l=this.act.hero();if(!o||!l)break;let c=-o.spin*(.42-this.t*.11),u=3.9+.12*this.t;s.set(l.x+Math.sin(c)*u,.92+.05*this.t,l.z+Math.cos(c)*u),r.set(l.x,.98+.45*Math.max(0,l.y),l.z),this.toFov=50;break}case"sad":{let o=t.me.at;fi.set(-o.x,0,-o.z).normalize(),s.set(o.x+fi.x*2.6+fi.z*.9,1.35,o.z+fi.z*2.6-fi.x*.9),r.set(o.x,1.16,o.z),this.toFov=44;break}}}tick(t,e,n){this.t+=t,this.clock+=t,this.frame(e,n);let s=this.from,r=this.shot==="follow"?7.5:this.shot==="joy"?5:this.shot==="aim"?9:0;if(this.shot==="open"||this.cut||!r&&!s.T)this.cut=!1,this.pos.copy(this.toPos),this.look.copy(this.toLook),this.fov=this.toFov;else if(s.T&&this.t<s.T){let c=rm(Dt(this.t/s.T));this.pos.lerpVectors(s.pos,this.toPos,c),this.look.lerpVectors(s.look,this.toLook,c),this.fov=Ut(s.fov,this.toFov,c)}else if(r){let c=1-Math.exp(-r*t);this.pos.lerp(this.toPos,c),this.look.lerp(this.toLook,1-Math.exp(-r*1.5*t)),this.fov=Bn(this.fov,this.toFov,r*.7,t)}else this.pos.copy(this.toPos),this.look.copy(this.toLook),this.fov=this.toFov;this.shake*=Math.exp(-t*6.5);let a=this.shake,o=this.clock,l=this.calm?0:.012;this.cam.position.set(this.pos.x+Math.sin(o*61)*a*.07+Math.sin(o*.9)*l,this.pos.y+Math.sin(o*73+1)*a*.07+Math.sin(o*1.3)*l,this.pos.z),this.cam.lookAt(this.look.x+Math.sin(o*57)*a*.05,this.look.y+Math.sin(o*67)*a*.05,this.look.z),Math.abs(this.cam.fov-this.fov)>.01&&(this.cam.fov=this.fov,this.cam.updateProjectionMatrix()),this.cam.updateMatrixWorld(),this.time=Bn(this.time,this.wish(e,n),13,t)}wish(t,e){if(t.phase==="aim")return e?.05:1;if(this.calm)return 1;let n=t.keeper?.dive?.post;return n&&t.phase==="fly"?t.keeper.dive.t>-n.plant-.03?.24:.7:t.phase==="fly"&&t.path&&t.path.kind!=="pass"&&t.ball.v.z<-2&&t.ball.p.z/-t.ball.v.z<.3?.27:this.shot==="net"?this.t<.75?.2:.75:1}};var Hu=`
#include <colorspace_fragment>
}`,Pi=new R,Tr=new R,pi=new R,za=class{constructor(t,e,n=!1){B(this,"n",t);B(this,"flat",n);B(this,"mesh");B(this,"p");B(this,"g",new Se);this.p=new Float32Array(t*6);let s=new Float32Array(t*4),r=[];for(let a=0;a<t;a++)s.set([a/(t-1),-1,a/(t-1),1],a*4),a+1<t&&r.push(a*2,a*2+1,a*2+2,a*2+1,a*2+3,a*2+2);this.g.setAttribute("position",new ce(this.p,3)),this.g.setAttribute("uv",new ce(s,2)),this.g.setIndex(r),this.mesh=new se(this.g,e),this.mesh.frustumCulled=!1}set(t,e,n){let s=this.n;for(let r=0;r<s;r++)t(r,Pi),t(Math.min(s-1,r+1),Tr),t(Math.max(0,r-1),pi),Tr.sub(pi),this.flat?pi.set(-Tr.z,0,Tr.x):pi.copy(Pi).sub(n).cross(Tr),pi.setLength(e(r/(s-1))/2||1e-5),this.p[r*6]=Pi.x-pi.x,this.p[r*6+1]=Pi.y-pi.y,this.p[r*6+2]=Pi.z-pi.z,this.p[r*6+3]=Pi.x+pi.x,this.p[r*6+4]=Pi.y+pi.y,this.p[r*6+5]=Pi.z+pi.z;this.g.getAttribute("position").needsUpdate=!0}},Cc=(i,t,e=!1)=>new Ve({transparent:!0,depthWrite:!1,depthTest:e,side:Be,uniforms:{...t,uTime:$n.uTime},vertexShader:"varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec2 u;uniform float uTime;${i}${Hu}`}),Pc=class{constructor(t){B(this,"group",new sn);B(this,"line");B(this,"under");B(this,"ring");B(this,"lineU");B(this,"ringU");B(this,"tail");B(this,"tailU",{c:{value:new Gt},d:{value:new Gt},a:{value:0}});B(this,"past",Array.from({length:26},()=>new R));B(this,"dust",[]);B(this,"dustG",new Se);B(this,"dustP",new Float32Array(420));B(this,"dustA",new Float32Array(280));B(this,"next",0);B(this,"bits");B(this,"paper",[]);B(this,"o",new qe);B(this,"shown",0);B(this,"real",0);B(this,"clock",{value:0});B(this,"scale",{value:800});let e=Xt(t.paper),n=Xt(t.main),s=Xt(t.gold);this.lineU={c:{value:n},p:{value:e},g:{value:s},a:{value:0},len:{value:10},clock:this.clock},this.line=new za(54,Cc("uniform vec3 c,p,g;uniform float a,len,clock;void main(){float s=abs(u.y);float w=fwidth(s)+.02;float out0=smoothstep(1.,1.-w*1.5,s);float in0=smoothstep(.62+w,.62-w,s);float k=fract(u.x*len*.62+s*.32-clock*1.7);float arrow=smoothstep(.0,.08,k)*smoothstep(.46,.38,k);vec3 col=mix(p,mix(c,p,arrow*.9),in0);float al=out0*a*smoothstep(0.,.09,u.x);gl_FragColor=vec4(col,al);",this.lineU)),this.line.mesh.renderOrder=70,this.under=new za(54,Cc("uniform float a;void main(){float s=abs(u.y);gl_FragColor=vec4(.05,.02,.03,a*.26*smoothstep(1.,.3,s)*smoothstep(0.,.12,u.x));",{a:this.lineU.a},!0),!0),this.under.mesh.renderOrder=4,this.ringU={c:{value:n},p:{value:e},a:this.lineU.a,clock:this.clock},this.ring=new se(new Je(1,1),Cc("uniform vec3 c,p;uniform float a,clock;void main(){vec2 q=u*2.-1.;float r=length(q);float w=fwidth(r)*1.4;float k=.62+.05*sin(clock*7.);float r1=smoothstep(.17+w,.17,abs(r-k));float r2=smoothstep(.085+w,.085,abs(r-k));float d=smoothstep(.2+w,.2,r);float d2=smoothstep(.12+w,.12,r);vec3 col=mix(p,c,max(r2,d2));gl_FragColor=vec4(col,max(r1,d)*a);",this.ringU)),this.ring.renderOrder=71,this.tailU.c.value.copy(e),this.tailU.d.value.copy(t.dark?s:n),this.tail=new za(26,Cc("uniform vec3 c,d;uniform float a;void main(){float s=abs(u.y);float f=u.x*u.x;gl_FragColor=vec4(mix(d,c,smoothstep(.35,1.,u.x)*.85),a*f*smoothstep(1.,.25,s)*.82);",this.tailU,!0)),this.tail.mesh.renderOrder=30,this.dustG.setAttribute("position",new ce(this.dustP,3)),this.dustG.setAttribute("of",new ce(this.dustA,2));let r=new nr(this.dustG,new Ve({transparent:!0,depthWrite:!1,uniforms:{c:{value:Xt(re(t.earth[2],t.dark?t.haze:t.paper,t.dark?.15:.32))},scale:this.scale},vertexShader:"attribute vec2 of;varying float a;uniform float scale;void main(){a=of.y;vec4 e=modelViewMatrix*vec4(position,1.);gl_PointSize=min(of.x*scale/max(-e.z,.2),420.);gl_Position=projectionMatrix*e;}",fragmentShader:`varying float a;uniform vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);float k=smoothstep(1.,.1,r)*(.8+.2*sin(q.x*5.+a*30.)*sin(q.y*6.));gl_FragColor=vec4(c*(1.+.12*-q.y),k*a);${Hu}`}));r.frustumCulled=!1,r.renderOrder=28;for(let m=0;m<140;m++)this.dust.push({p:new R(0,-9,0),v:new R,t:9,T:1,s:0,grow:1,a:0});let a=new rr;a.moveTo(0,.062),a.lineTo(.042,0),a.lineTo(0,-.062),a.lineTo(-.042,0),this.bits=new Xn(new ha(a),new Wn({side:Be}),190),this.bits.frustumCulled=!1,this.bits.count=0;let o=[t.gold,t.main,t.paper,re(t.gold,t.main,.5)];for(let m=0;m<190;m++)this.bits.setColorAt(m,Xt(o[m%4])),this.paper.push({p:new R(0,-9,0),v:new R,q:new R,w:new R,t:99,s:1});let l=ci(3),c=t.dark?46:90,u=new Float32Array(c*3),h=new Float32Array(c*2);for(let m=0;m<c;m++)u.set([(l()-.5)*13,.3+l()*l()*4.6,-1+l()*26],m*3),h.set([.4+l(),l()*40],m*2);let d=new Se;d.setAttribute("position",new ce(u,3)),d.setAttribute("of",new ce(h,2));let f=new nr(d,new Ve({transparent:!0,depthWrite:!1,uniforms:{c:{value:Xt(t.dark?t.gold:t.disc)},uTime:$n.uTime,scale:this.scale},vertexShader:"attribute vec2 of;varying float a;uniform float uTime,scale;void main(){vec3 p=position;float t=uTime*.35+of.y;p+=vec3(sin(t*1.3)*.5,sin(t*.9+2.)*.3,cos(t*1.1)*.5);vec4 e=modelViewMatrix*vec4(p,1.);a=(.35+.65*pow(.5+.5*sin(t*3.),2.))*smoothstep(.6,2.2,-e.z)*smoothstep(24.,9.,-e.z);gl_PointSize=min(.032*of.x*scale/max(-e.z,.3),26.);gl_Position=projectionMatrix*e;}",fragmentShader:`varying float a;uniform vec3 c;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(c,smoothstep(1.,.0,r)*a*${t.dark?".8":".62"});${Hu}`}));f.frustumCulled=!1,f.renderOrder=50,this.group.add(this.under.mesh,this.line.mesh,this.ring,this.tail.mesh,r,this.bits,f)}size(t,e){this.scale.value=t/(2*Math.tan(e*Math.PI/360))}draw(t,e,n=1){if(this.shown=t?1:0,!t)return;let s=Pi.setFromMatrixPosition(e.matrixWorld).clone(),r=Math.hypot(t.b.x-t.a.x,t.b.z-t.a.z);this.lineU.len.value=r;let a=Math.min(n,1-(t.kind==="shot"?Math.min(.12,.2/r):0));this.line.set((l,c)=>Qe(t,l/53*a,c),l=>(.052+.0175*Qe(t,l,Tr).distanceTo(s))*Ut(1,.8,l),s),this.under.set((l,c)=>Qe(t,l/53*n,c).setY(.03),()=>.2,s),this.ring.position.copy(t.b);let o=t.b.distanceTo(s);t.kind==="shot"?(this.ring.quaternion.copy(e.quaternion),this.ring.position.z+=.06,this.ring.scale.setScalar(.28+o*.021)):(this.ring.quaternion.setFromAxisAngle(Pi.set(1,0,0),-Math.PI/2),this.ring.position.y=.05,this.ring.scale.setScalar(t.kind==="pass"?1.7:.9)),this.ring.scale.multiplyScalar(Math.max(.001,ie(.86,1,n)))}puff(t,e,n,s){for(let r=0;r<e;r++){let a=this.dust[this.next++%this.dust.length],o=Math.random()*6.28,l=Math.random()*n;a.p.set(t.x+(Math.random()-.5)*.16,.05+Math.random()*.08,t.z+(Math.random()-.5)*.16),a.v.set(Math.cos(o)*l,.35+Math.random()*.8*n,Math.sin(o)*l),s&&a.v.addScaledVector(s,.6+Math.random()),a.t=0,a.T=.55+Math.random()*.75,a.s=.12+Math.random()*.2*n,a.grow=1.5+Math.random()*1.7,a.a=.32+Math.random()*.22}}party(t,e,n){this.paper.forEach((s,r)=>{let a=r%2?1:-1;s.p.set(t+a*(2.4+Math.random()*1.2),e+Math.random()*.6,n+(Math.random()-.5)*2.4),s.v.set(-a*(.6+Math.random()*2.6),3.4+Math.random()*4.2,(Math.random()-.3)*2.4),s.q.set(Math.random()*6,Math.random()*6,Math.random()*6),s.w.set(4+Math.random()*9,3+Math.random()*7,2+Math.random()*5),s.t=-Math.random()*.25,s.s=.75+Math.random()*.75}),this.bits.count=this.paper.length}clear(t){this.past.forEach(e=>e.copy(t)),this.tailU.a.value=0,this.dust.forEach(e=>{e.t=9}),this.bits.count=0}tick(t,e,n,s,r){this.real+=e,this.clock.value=this.real;let a=this.lineU.a;a.value+=(this.shown-a.value)*(1-Math.exp(-e*(this.shown?26:12))),this.line.mesh.visible=this.under.mesh.visible=this.ring.visible=a.value>.01;let o=this.past;if(n.distanceTo(o[25])>.001){o[25].copy(n);for(let u=24;u>=0;u--){let d=o[u].distanceTo(o[u+1]);d>.17&&o[u].lerp(o[u+1],1-.17/d)}}let l=this.tailU.a;l.value+=(ie(7,15,s)-l.value)*(1-Math.exp(-e*9)),this.tail.mesh.visible=l.value>.02,this.tail.mesh.visible&&this.tail.set((u,h)=>h.copy(o[u]),u=>.03+.2*u,r);let c=!1;if(this.dust.forEach((u,h)=>{u.t+=t;let d=u.t/u.T;d<1?(c=!0,u.v.multiplyScalar(Math.exp(-t*3.4)),u.p.addScaledVector(u.v,t),u.p.x+=.25*t,this.dustP.set([u.p.x,u.p.y,u.p.z],h*3),this.dustA[h*2]=u.s*(1+u.grow*Math.sqrt(d))*2,this.dustA[h*2+1]=u.a*ie(0,.08,d)*(1-d)**1.4):this.dustA[h*2+1]=0}),this.dustG.getAttribute("position").needsUpdate=this.dustG.getAttribute("of").needsUpdate=!0,this.bits.count){let u=0;this.paper.forEach((h,d)=>{if(h.t+=t,h.t>0&&h.p.y>.015){u++,h.v.y-=6.4*t;let m=Math.exp(-t*2.1);h.v.multiplyScalar(m),h.p.addScaledVector(h.v,t),h.p.x+=Math.sin(h.t*5+d)*.5*t,h.q.addScaledVector(h.w,t),h.p.y<=.015&&(h.p.y=.015,h.q.set(-Math.PI/2,0,h.q.z))}let f=this.o;f.position.copy(h.p),f.rotation.set(h.q.x,h.q.y,h.q.z),f.scale.setScalar(h.t>0?h.s:0),f.updateMatrix(),this.bits.setMatrixAt(d,f.matrix)}),this.bits.instanceMatrix.needsUpdate=!0}}};var Ic=class{constructor(t){B(this,"group",new sn);B(this,"frame");B(this,"panels",[]);B(this,"stir",0);let e=Xt(t.dark?re(t.paper,t.ink,.12):t.paper),{w:n,h:s,d:r,r:a}=Ba,o=[],l=(f,m,x)=>{let p=m.clone().sub(f),g=p.length(),v=new $t().makeTranslation(0,0,0),M=new Ye(x,x,g,10);M.translate(0,g/2,0);let y=new R(0,1,0),S=p.normalize(),w=new R().crossVectors(y,S),_=Math.acos(y.dot(S));w.length()>1e-5&&v.makeRotationAxis(w.normalize(),_),v.setPosition(f),o.push({g:M,m:v,c:e})},c=n/2,u=Math.hypot(s,r);l(new R(-c,0,0),new R(-c-.015,s+a,0),a),l(new R(c,0,0),new R(c+.02,s+a,.01),a),l(new R(-c-.12,s,0),new R(c+.14,s+.02,.005),a*.96);for(let f of[-1,1])l(new R(f*c,s-.02,0),new R(f*c,.02,-r),a*.5),l(new R(f*c,.02,0),new R(f*c,.02,-r),a*.4);l(new R(-c,.02,-r),new R(c,.02,-r),a*.4),this.frame=new se(Cn(o),vn({vertexColors:!0},{rim:.6})),this.group.add(this.frame);let h=Ar(128,128,f=>{f.clearRect(0,0,128,128),f.strokeStyle="#fff",f.lineWidth=7,f.lineCap="round";for(let[m,x,p,g]of[[-8,-8,136,136],[136,-8,-8,136]])f.beginPath(),f.moveTo(m,x),f.lineTo(p,g),f.stroke();f.fillStyle="#fff",f.beginPath(),f.arc(64,64,8,0,7),f.fill()});h.wrapS=h.wrapT=ri;let d=vn({map:h,transparent:!0,side:Be,depthWrite:!1,color:Xt(t.paper),opacity:t.dark?.8:.92},{rim:.2});this.panels.push(this.panel(new R(0,r/u,-s/u),21,11,(f,m,x)=>x.set((f*2-1)*c,s*(1-m),-r*m),(f,m)=>m===0||m===10||f===0||f===20,n,Math.hypot(s,r)));for(let f of[-1,1])this.panels.push(this.panel(new R(f,0,0),8,11,(m,x,p)=>p.set(f*c,s*(1-x),-r*x*m),(m,x)=>m===0||x===0||x===10||m===7,r,s));for(let f of this.panels){let m=new se(f.g,d);m.renderOrder=20,m.frustumCulled=!1,this.group.add(m)}for(let f=0;f<90;f++)this.tick(1/60)}panel(t,e,n,s,r,a,o){let l=e*n,c=new Float32Array(l*3),u=new Float32Array(l*2),h=new Uint8Array(l),d=[],f=[],m=new R;for(let g=0;g<n;g++)for(let v=0;v<e;v++){let M=g*e+v;s(v/(e-1),g/(n-1),m).toArray(c,M*3),u[M*2]=v/(e-1)*a*5.6,u[M*2+1]=g/(n-1)*o*5.6,h[M]=r(v,g)?1:0,v+1<e&&g+1<n&&d.push(M,M+1,M+e,M+1,M+e+1,M+e)}let x=(g,v)=>f.push({a:g,b:v,l:Math.hypot(c[g*3]-c[v*3],c[g*3+1]-c[v*3+1],c[g*3+2]-c[v*3+2])*1.07});for(let g=0;g<n;g++)for(let v=0;v<e;v++){let M=g*e+v;v+1<e&&x(M,M+1),g+1<n&&x(M,M+e)}let p=new Se;return p.setAttribute("position",new ce(c,3)),p.setAttribute("uv",new ce(u,2)),p.setIndex(d),p.computeVertexNormals(),{out:t,cols:e,rows:n,p:c,old:c.slice(),pin:h,rest:f,g:p}}tick(t,e){let n=e&&e.p.z<.3&&e.p.z>-Ba.d-1.4&&Math.abs(e.p.x)<Ba.w/2+1.2&&e.p.y<Ba.h+.9;if(n&&(this.stir=2.6),this.stir-=t,this.stir<0&&!n)return;let s=Math.min(t,1/40)/2,r=e?e.r*1.35:0;for(let a=0;a<2;a++)for(let o of this.panels){let{p:l,old:c,pin:u,rest:h,out:d}=o,f=.965**(s*120);for(let m=0;m<u.length;m++){if(u[m])continue;let x=m*3;for(let p=0;p<3;p++){let g=(l[x+p]-c[x+p])*f;c[x+p]=l[x+p],l[x+p]+=g+(p===1?-4.5*s*s:0)}}if(n)for(let m=0;m<u.length;m++){if(u[m])continue;let x=m*3,p=l[x]-e.p.x,g=l[x+1]-e.p.y,v=l[x+2]-e.p.z,M=p*d.x+g*d.y+v*d.z,y=Math.hypot(p-M*d.x,g-M*d.y,v-M*d.z);if(y<r+.12){let S=Math.sqrt(Math.max(0,(r+.12)**2-y*y))*.9-.05-M;S>0&&(l[x]+=d.x*S,l[x+1]+=d.y*S,l[x+2]+=d.z*S)}}for(let m=0;m<4;m++)for(let{a:x,b:p,l:g}of h){let v=x*3,M=p*3,y=l[M]-l[v],S=l[M+1]-l[v+1],w=l[M+2]-l[v+2],_=Math.hypot(y,S,w);if(_<=g)continue;let b=(_-g)/_,C=u[x]?0:u[p]?1:.5,T=u[p]?0:u[x]?1:.5;l[v]+=y*b*C,l[v+1]+=S*b*C,l[v+2]+=w*b*C,l[M]-=y*b*T,l[M+1]-=S*b*T,l[M+2]-=w*b*T}for(let m=0;m<u.length;m++)l[m*3+1]<.02&&(l[m*3+1]=.02);o.g.getAttribute("position").needsUpdate=!0}for(let a of this.panels)a.g.computeVertexNormals()}};var lb=new Nn,cb=new ke,Fc=new R,hb=new R(1,1,1),om=new $t,Lc=new $t,Dc=new $t,Wu=(i,t,e,n,s=0,r=0,a=0)=>i.compose(Fc.set(t,e,n),cb.setFromEuler(lb.set(s,r,a,"YXZ")),hb),ub=[[-.095,.24],[.095,.24],[-.095,-.25],[.095,-.25]],Nc={x:.17,a:Math.asin(.17/(hi.r+hi.t))},Uc=class{constructor(t){B(this,"group",new sn);B(this,"body");B(this,"head");B(this,"leg");B(this,"tyre",new sn);B(this,"a",0);B(this,"v",0);B(this,"was",0);B(this,"ph",[0,0,0]);B(this,"yaw",[0,0,0]);B(this,"go",[0,0,0]);let e=S=>Xt(t.dark?re(S,t.ink,.22):S),n=e(bt(.93,.03,76)),s=e(bt(.5,.04,60)),r=e(bt(.28,.03,40)),a=e(bt(.62,.09,28)),o=e(bt(.16,.02,40)),l=Xt(t.gold),c=S=>Math.sin(S.x*9+1.2)*.35+Math.sin(S.z*8.4+.6)+Math.sin(S.y*10+S.z*3)*.5>.52?.36:1,u=vn({vertexColors:!0},{rim:t.dark?.5:.8}),h=(S,w)=>{let _=new Xn(S,u,w);return _.count=0,_.frustumCulled=!1,_.castShadow=_.receiveShadow=!0,this.group.add(_),_};this.body=h(Cn([{g:os([[-.4,.05,.06],[-.37,.12,.13],[-.27,.165,.175,.005],[-.08,.175,.185,.02],[.12,.165,.18,.012],[.27,.14,.17,-.005],[.36,.085,.12,-.03],[.39,.04,.05,-.04]],18,.95).rotateX(Math.PI/2),c:n,shade:c},{g:Wi(.3,.12,.078,12).rotateX(-2.45).translate(0,.05,.28),c:n,shade:c},{g:Wi(.15,.036,.018,7).rotateX(2.55).translate(0,.09,-.36),c:n},{g:new ai(.092,.016,6,16).rotateX(-.85).translate(0,.2,.41),c:l}]),3),this.head=h(Cn([{g:os([[-.12,.034,.042],[-.1,.05,.056],[0,.062,.068],[.1,.085,.09],[.17,.075,.08],[.2,.04,.05]],14,.95).rotateX(-Math.PI/2+.42).translate(0,0,.1),c:n,shade:S=>S.z<.06?.36:1},{g:vp(.034,0,-.045,.21,1.1,.7,.7,10,8),c:a},...[-1,1].flatMap(S=>[{g:Wi(.13,.03,.012,7).rotateX(.5).rotateZ(S*1.18).translate(S*.066,.045,-.015),c:n,shade:()=>.36},{g:Wi(.17,.024,.007,7).rotateX(2.35).translate(S*.036,.075,0),c:s},{g:new qn(.018,8,6).translate(S*.073,.03,.07),c:o}]),{g:Wi(.09,.022,.004,6).rotateX(.15).translate(0,-.07,.15),c:n}]),3),this.leg=h(Cn([{g:Wi(.34,.056,.027,8),c:n,shade:S=>S.y<-.2?.4:1},{g:new Ye(.028,.036,.06,8).translate(0,-.365,.004),c:r}]),12);let d=e(bt(.9,.055,88)),f=e(bt(.27,.015,280)),m=hi.r,x=hi.t,p=[],g=S=>new ai(S,.022,6,14).rotateY(Math.PI/2);for(let S of[-1,1])p.push({g:g(x+.012).translate(0,m,0).rotateZ(-S*Nc.a),c:d});for(let S=0;S<30;S++)p.push({g:new un(.035,.03,x*1.5).translate(0,m+x*.98,0).rotateZ(S/30*Math.PI*2),c:f});let v=new se(Cn([{g:new ai(m,x,12,36).scale(1,1,.92),c:f},{g:new ai(m,x*.62,10,36).translate(0,0,x*.5),c:l},{g:new ai(m,x*.24,6,36).translate(0,0,x*.98),c:Xt(t.paper)},...p]),vn({vertexColors:!0},{rim:.4}));v.castShadow=!0;let M=new se(Cn([-1,1].map(S=>({g:new Ye(.022,.022,1,6).translate(S*Nc.x,-.5,0),c:d}))),v.material),y=new se(Cn([-1,1].map(S=>({g:g($e.r+.014).translate(S*Nc.x,0,0),c:d}))),v.material);M.castShadow=!0,this.tyre.add(v,M,y),this.tyre.visible=!1,this.group.add(this.tyre)}set(t){this.body.count=this.head.count=t.goats.length,this.leg.count=t.goats.length*4,t.goats.forEach((n,s)=>{this.ph[s]=0,this.yaw[s]=n.yaw,this.go[s]=0}),this.a=this.v=this.was=0;let e=t.tyre;this.tyre.visible=!!e,e&&(this.tyre.position.set(e.x,$e.h,0),this.tyre.children[0].position.set(0,e.y-$e.h,0),this.tyre.children[1].scale.y=$e.h-e.y-(hi.r+hi.t)*Math.cos(Nc.a)),this.tick(0,t)}tick(t,e){let n=e.tyre;n&&(n.hits!==this.was&&(this.was=n.hits,this.v+=n.push),this.v+=(-(9.8/.9)*Math.sin(this.a)-.5*this.v)*t,this.a+=this.v*t,this.tyre.rotation.x=this.a,this.tyre.position.x=n.x),e.goats.forEach((s,r)=>{Fc.lerpVectors(s.was,s.at,e.between);let a=Fc.x,o=Fc.z,l=s.speed,c=s.yaw-this.yaw[r];c-=Math.round(c/(Math.PI*2))*Math.PI*2,this.yaw[r]+=c*(1-Math.exp(-7*t)),this.ph[r]+=l*t*5.2,this.go[r]=Bn(this.go[r],Math.min(1,l/1.1),8,t);let u=this.ph[r],h=this.go[r],d=s.hop>0?ie(0,.12,.62-s.hop)*4*(s.hop/.62)*(1-s.hop/.62):0,f=.6+Math.abs(Math.sin(u))*.018*h+d*.34,m=s.hop>0?1:0;Wu(Dc,a,f,o,d*-.22,this.yaw[r],Math.sin(u)*.02*h),this.body.setMatrixAt(r,Dc),Wu(Lc,0,.31,.47,m?-.35:.12*Math.sin(u*2)*h+(1-h)*(.05+.05*Math.sin(e.time*.9+r)),(1-h)*.35*Math.sin(e.time*.7+r*2)),this.head.setMatrixAt(r,om.multiplyMatrices(Dc,Lc)),ub.forEach(([x,p],g)=>{let v=Math.sin(u+(g===0||g===3?0:Math.PI));Wu(Lc,x,-.2,p,m?(p>0?-.5:.5)*d*2:v*.5*h,0,0),this.leg.setMatrixAt(r*4+g,om.multiplyMatrices(Dc,Lc))})}),this.body.instanceMatrix.needsUpdate=this.head.instanceMatrix.needsUpdate=this.leg.instanceMatrix.needsUpdate=!0}};var db=new ke,Va=new R,Ga=class{constructor(t,e,n){B(this,"gl",t);B(this,"look");B(this,"cam",new hn(54,.46,.08,900));B(this,"scene",new Qi);B(this,"film");B(this,"act");B(this,"fx");B(this,"cast");B(this,"world");B(this,"goal");B(this,"props");B(this,"ball");B(this,"sun");B(this,"t",0);B(this,"h",1);let s=this.look=tm(e),r=this.scene;t.shadowMap.enabled=!0,t.shadowMap.type=bs,this.world=new bc(s),this.goal=new Ic(s),this.world.bake(t,s,[this.goal.frame]);let a=h=>({who:["kiame","nayma","zeca","edson"][h],skin:[0,2,1,3][h],shirt:s.main,shorts:s.paper,trim:s.gold,shoe:h===2?null:[s.gold,s.paper,null,s.ink][h],number:[10,7,9,8][h],digits:s.main[0]>.8?s.ink:s.paper,beard:h===3?.8:0}),o=h=>({who:["beto","luena","nelo","tito","dito"][h],skin:[1,4,3,2,0][h],shirt:s.foe,shorts:s.foeTrim,trim:re(s.foeTrim,s.main,.25),shoe:h===1?null:[s.ink,null,s.gold,s.paper,s.foeTrim][h],number:3+h,digits:s.foeTrim,beard:h===3?.9:0}),l=h=>({who:Na[(h*3+2)%Na.length],skin:h*3%5,shirt:[s.gold,s.paper,s.main,re(s.main,s.paper,.55)][h%4],shorts:s.foeTrim,trim:s.paper,shoe:null,number:0,digits:s.paper,size:.88+.03*(h%3)});this.cast=new Ac(s,n,[...Array.from({length:Fu+1},(h,d)=>a(d)),...Array.from({length:Uu},(h,d)=>o(d)),{who:"manel",skin:0,shirt:s.gold,shorts:s.ink,trim:s.ink,shoe:s.paper,number:1,digits:s.ink,keeper:!0,beard:1},...this.world.seats.map((h,d)=>l(d))]),this.props=new Uc(s),this.act=new xc(this.cast,this.world.seats),this.film=new Rc(this.cam,this.act),this.fx=new Pc(s),this.ball=new se(new qn(me,30,22),vn({color:Xt(re(s.paper,s.earth[2],.1))},{rim:.8,uniforms:{spot:{value:Xt(s.dark?re(s.main,s.ink,.35):re(s.main,s.ink,.45))}},vertexHead:"varying vec3 vOb;",vertex:"vOb=position;",head:"varying vec3 vOb;uniform vec3 spot;",color:"vec3 o=normalize(vOb);float a=0.,b=0.;vec3 k[6];k[0]=vec3(0.,.8507,.5257);k[1]=vec3(0.,.8507,-.5257);k[2]=vec3(.5257,0.,.8507);k[3]=vec3(-.5257,0.,.8507);k[4]=vec3(.8507,.5257,0.);k[5]=vec3(.8507,-.5257,0.);for(int i=0;i<6;i++){float d=abs(dot(o,k[i]));if(d>a){b=a;a=d;}else if(d>b)b=d;}float w=fwidth(a)+.002;diffuseColor.rgb=mix(diffuseColor.rgb,spot,smoothstep(.925-w,.925+w,a));float e=fwidth(a-b)+.004;diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.018+e,abs(a-b)))*(.93+.07*sin(o.x*9.+o.y*7.));"})),this.ball.castShadow=!0;let c=this.sun=new cr(Xt(s.sun),s.sunPower);c.castShadow=!0,c.shadow.mapSize.set(1536,1536),Object.assign(c.shadow.camera,{left:-8,right:8,top:13,bottom:-10,near:1,far:90}),c.shadow.bias=-7e-4,c.shadow.normalBias=.02;let u=new cr(Xt(s.fill),s.fillPower);u.position.set(6,9,20),r.add(this.world.group,this.goal.group,this.cast.group,this.props.group,this.ball,this.fx.group,c,c.target,u,new ma(Xt(s.above),Xt(s.below),s.airPower)),this.act.onStep=(h,d)=>this.fx.puff(h,d>1?4:2,.35*d)}size(t,e,n){this.h=e*n,this.gl.setPixelRatio(n),this.gl.setSize(t,e,!1),this.cam.aspect=t/e,this.cam.updateProjectionMatrix()}set(t){this.act.place(t),this.props.set(t),this.fx.clear(t.ball.p),this.ball.quaternion.identity(),this.fx.draw(null,this.cam)}aim(t,e=1){this.fx.draw(t,this.cam,e)}hear(t,e){let n=e.ball.p;t.kind==="strike"?(Va.copy(e.ball.v).setLength(1.6),this.fx.puff(n,12,1,Va),this.film.bump(.35)):t.kind==="bounce"?this.fx.puff(Va.set(t.x,0,t.z),4,fb(t.v/5)*.8):t.kind==="post"?this.film.bump(1):t.kind==="save"||t.kind==="block"?this.film.bump(.6):t.kind==="goat"?(this.film.bump(.7),this.fx.puff(Va.set(n.x,0,n.z),10,.8)):t.kind==="tyre"?this.film.bump(.8):t.kind==="land"&&e.keeper?this.fx.puff(e.keeper.at,16,1):t.kind==="goal"&&this.film.bump(.8)}tick(t,e,n,s){this.t+=t,this.act.tick(t,n,this.t),this.cast.tick(t);let r=this.act.ball,a=n.ball.roll,o=a.length();this.ball.position.copy(r),o>.01&&this.ball.quaternion.premultiply(db.setFromAxisAngle(Va.copy(a).divideScalar(o),Math.min(o,26)*t)),this.cast.update(r,me,this.cam.position),this.props.tick(t,n),this.goal.tick(t,n.scored?{p:r,r:me}:void 0),this.film.tick(e,n,s),this.world.tick(this.t,this.cam),this.fx.size(this.h,this.cam.fov),this.fx.tick(t,e,r,n.phase==="aim"?0:n.ball.v.length(),this.cam.position);let l=Math.min(24,Math.max(2,this.cam.position.z-9));this.sun.target.position.set(0,0,l),this.sun.position.copy(this.world.light).multiplyScalar(42).add(this.sun.target.position)}draw(){this.gl.render(this.scene,this.cam)}gone(){this.world.gone(),this.cast.gone(),this.sun.shadow.map?.dispose(),this.scene.traverse(t=>{let e=t;e.geometry?.dispose();let n=e.material;if(n)for(let s of Array.isArray(n)?n:[n]){for(let r of Object.values(s))r instanceof an&&r.dispose();s.dispose()}})}},fb=i=>Math.min(1,Math.max(0,i));var NT=new URLSearchParams(location.search),Kt=i=>document.getElementById(i),gb={pt:{why:{saved:"Defesa",blocked:"Bloqueado",wide:"Ao lado",over:"Por cima",post:"No poste",lost:"Fora",short:"Faltou for\xE7a",goat:"No cabrito",stolen:"Roubaram a bola",spring:"Voou do poste!",late:"Passou o tempo"},aim:{goal:"Golo",bend:"Em arco",corner:"No canto",first:"\xC0 primeira",post:"No poste",tyre:"No pneu"},goal:"GoLo",next:"Pr\xF3xima",again:"Outra vez",send:"Enviar",sent:"Enviado",plays:"Jogadas",close:"Fechar",paused:"Em pausa",go:"Toque para continuar",from:i=>`${i} marcou assim`,yours:"A sua vez",more:i=>`Superou ${i}`,same:i=>`Igualou ${i}`,less:i=>`${i} fez melhor`,caps:i=>i===1?"1 rolha":`${i} rolhas`,has:i=>i?", ganha":", por ganhar",skip:"Passar \xE0 frente",duel:"Duelo",wait:"\xC0 espera de algu\xE9m",mine:"A sua vez",turn:i=>`Remata ${i}`,waits:i=>`\xC0 espera de ${i}`,won:"Vit\xF3ria",wonBy:i=>`Ganhou ${i}`,draw:"Empate",rematch:"Desforra",alone:"Jogar sozinho",left:i=>`${i} saiu`,kept:"Se voltar, continuam de onde estavam.",place:i=>`${i}.\xBA no quadro da conversa`,side:(i,t)=>`${i}, ${t===1?"1 rolha":`${t} rolhas`}`,none:"Este telem\xF3vel n\xE3o consegue abrir o jogo.",failed:"N\xE3o foi poss\xEDvel carregar o jogo. Verifique a liga\xE7\xE3o e abra-o de novo.",list:(i,t)=>`Jogadas, ${i} de ${t} rolhas`,play:i=>`Jogada ${i}`},en:{why:{saved:"Saved",blocked:"Blocked",wide:"Wide",over:"Over",post:"Off the post",lost:"Out",short:"Too soft",goat:"Hit the goat",stolen:"They took it",spring:"Off the post!",late:"Time is up"},aim:{goal:"Goal",bend:"Bent it",corner:"Top corner",first:"First try",post:"Off the post",tyre:"Through it"},goal:"GoAL",next:"Next",again:"Again",send:"Send",sent:"Sent",plays:"Plays",close:"Close",paused:"Paused",go:"Tap to go on",from:i=>`${i} scored like this`,yours:"Your turn",more:i=>`You did better than ${i}`,same:i=>`You matched ${i}`,less:i=>`${i} did better`,caps:i=>i===1?"1 cap":`${i} caps`,has:i=>i?", won":", not yet",skip:"Skip this one",duel:"Duel",wait:"Waiting for somebody",mine:"Your shot",turn:i=>`${i} shoots`,waits:i=>`Waiting for ${i}`,won:"You won",wonBy:i=>`${i} won`,draw:"A draw",rematch:"Rematch",alone:"Play alone",left:i=>`${i} left`,kept:"If they come back, you go on from where you were.",place:i=>`Number ${i} on the board of the chat`,side:(i,t)=>`${i}, ${t===1?"1 cap":`${t} caps`}`,none:"This phone cannot open the game.",failed:"The game could not be loaded. Check the connection and open it again.",list:(i,t)=>`Plays, ${i} of ${t} caps`,play:i=>`Play ${i}`}},xb=i=>{let t="";for(let e=0;e<=126;e++){let n=e/126*Math.PI*2,s=i*(1+.045*Math.cos(n*21));t+=`${e?"L":"M"}${(s*Math.sin(n)).toFixed(2)} ${(-s*Math.cos(n)).toFixed(2)}`}return t+"Z"},_b=xb(28),vb="M-2 -12h4v3h3v3h3v3h3v6h-3v3h-3v3h-3v3h-4v-3h-3v-3h-3v-3h-3v-6h3v-3h3v-3h3z",Oc=(i,t="")=>`<svg viewBox="-32 -32 64 64" class="cap${i?" on":""}" aria-hidden="true"><path class="rim" d="${_b}"/>${i?'<circle class="lip" r="21.5"/><path class="shine" d="M-15.5 -11.5A19.5 19.5 0 0 1 6 -18.6"/>':""}${t||`<path class="dia" d="${vb}"/>`}</svg>`;globalThis.FinalizationRegistry??(globalThis.FinalizationRegistry=class{register(){}unregister(){}});globalThis.WeakRef??(globalThis.WeakRef=class{constructor(i){B(this,"it",i)}deref(){return this.it}});async function yb(){await te.ready();let i=gb[te.pt?"pt":"en"],t=te.pt?0:1,e=document.documentElement,n=Kt("street"),s=!1;e.lang=te.pt?"pt":"en",Kt("send").hidden=!te.can("share");let r;try{r=new nc({canvas:n,antialias:!0,powerPreference:"high-performance",preserveDrawingBuffer:s})}catch{Kt("word").textContent=i.none,e.dataset.at="none",te.painted();return}let a;try{a=await Vp(z=>te.progress(z))}catch(z){console.error(z),Kt("word").textContent=i.failed,e.dataset.at="none",te.painted();return}let o=new fc;o.off=s||!1;let l=te.storage.get("caps",{}),c=te.storage.get("open",1);for(;c<on.length&&l[c];)c++;let u=()=>Object.values(l).reduce((z,nt)=>z+nt.filter(Boolean).length,0),h=Ip(te.start?.data),d=te.start?.from||(te.pt?"Algu\xE9m":"Someone"),f=new Ga(r,te.theme,a),m=new La(f.cam),x=new lc(Math.min(devicePixelRatio||1,2),.9);f.film.calm=te.calm;let p=()=>f.size(innerWidth,innerHeight,x.now);p();let g=()=>{let z=f.look,nt=e.style,ut=te.insets,[Ft,Jt]=[re(z.gold,z.paper,.18),re(z.gold,z.ink,.28)];_p(nt,{accent:z.gold,"accent-lit":Ft,"accent-deep":Jt,ink:z.ink,paper:z.paper,main:z.main}),nt.setProperty("--top",`${ut.top}px`),nt.setProperty("--bottom",`${ut.bottom}px`),e.dataset.dark=String(z.dark)};g();let v=h?.level??on[Dt(Number(c)-1,0,on.length-1)],M=0,y=!1,S=0,w=[],_=0,b=h?"friend":"play",C=0,T=new ui(v,z=>Z(z)),I=T,N=(z,nt)=>{let ut=Kt(z);ut.textContent!==nt&&(ut.textContent=nt)},F=z=>{e.dataset.at=z},G=(z,nt=!1)=>{let ut=Kt("word");if(ut.className=nt?"woven":z?"said":"",ut.removeAttribute("aria-label"),!nt){ut.textContent=z;return}let Ft=dc(z);ut.setAttribute("aria-label",z.toUpperCase()),ut.innerHTML=`<svg viewBox="-1 -1 ${Ft.w+3} 12" aria-hidden="true">${[1,0].map(Jt=>Ft.cells.map(ae=>`<rect class="${Jt?"back":"front"}" x="${ae.x+Jt}" y="${ae.y+Jt}" width="${ae.w+.03}" height="1.03" style="--d:${ae.n*60+ae.y*14}ms"/>`).join("")).join("")}</svg>`},Y=()=>{Kt("no").innerHTML=Oc(!0,`<text y="8" text-anchor="middle">${v.id}</text>`),N("name",v.name[t]),Kt("aims").innerHTML=v.aims.map((z,nt)=>`<span class="${l[v.id]?.[nt]?"on":""}"><u></u>${i.aim[z]}</span>`).join(""),Kt("all").innerHTML=`${Oc(!0)}<b>${u()}</b>`,Kt("all").setAttribute("aria-label",i.list(u(),on.length*3))},K=(z,nt)=>{delete e.dataset.again,v=z,b="play",T=I=new ui(z,ut=>Z(ut)),f.set(T),f.film.go(nt==="open"?"open":"aim",nt==="fly"?.9:0),S=0,C=0,xt=0,G(""),Y(),F("aim"),Kt("skip").hidden=_<4||v.id===on.length,e.toggleAttribute("data-first",nt==="open")},X=()=>{v=h.level,b="friend",T=I=new ui(v,nt=>Z(nt)),T.script=cc(h.lines);let z=0;for(;T.ticks<h.lines[0].t-90&&z++<72e3;)T.step(1/120);f.set(T),f.film.go("aim"),S=0,C=0,Y(),F("friend"),N("who",i.from(d))},j=!1,Z=z=>{b!=="again"&&!j&&(z.kind==="strike"?(o.breath(!1),o.kick(Dt((T.path.speed-12)/16)),te.haptic("firm")):z.kind==="received"?o.touch(.6):z.kind==="bounce"?o.touch(Dt(z.v/7)):z.kind==="post"?(o.post(),te.haptic("firm")):z.kind==="save"||z.kind==="block"?(o.slap(),te.haptic("light")):z.kind==="land"?o.fall():z.kind==="spring"?(o.post(),te.haptic("firm")):z.kind==="goat"?(o.bleat(),te.haptic("firm")):z.kind==="tyre"&&(o.rubber(),te.haptic("light"))),f.hear(z,I),z.kind==="strike"?f.film.go(b==="again"&&O===1?"above":b==="again"&&O===0?"side":"follow"):z.kind==="received"?(f.film.go("aim",.5),(b==="play"||b==="mine")&&F("aim"),xt=0):z.kind==="goal"?(f.film.go("net"),S=0,C=0,b!=="again"&&(j||(o.net(),o.goal(),b!=="theirs"&&te.haptic("win")),w=z.caps.map((nt,ut)=>nt&&(v.aims[ut]!=="first"||M===0)),F("goal"),G(i.goal,!0))):z.kind==="miss"&&b==="friend"?(S=0,C=9,N("who",i.yours)):z.kind==="miss"&&b!=="again"&&(S=0,C=0,j||o.oh(),L||(M++,_++),F("miss"),G(i.why[z.why]))},O=0,k=()=>{let z=l[v.id]??[0,0,0],nt=v.aims.map((Jt,ae)=>z[ae]||(w[ae]?1:0));l[v.id]=nt,te.storage.set("caps",l),V(),_=0;let ut=w.filter(Boolean).length;Kt("caps").innerHTML=v.aims.map((Jt,ae)=>`<li${w[ae]?"":' class="no"'} style="--i:${ae}">${Oc(w[ae])}<span>${i.aim[Jt]}<s>${i.has(w[ae])}</s></span></li>`).join(""),N("versus",h&&v===h.level?ut>h.caps?i.more(d):ut===h.caps?i.same(d):i.less(d):""),N("sendit",i.send),Kt("send").disabled=!1;let Ft=v.id===on.length;N("next",Ft?i.plays:i.next),Y(),F("end"),w.forEach((Jt,ae)=>setTimeout(()=>{e.dataset.at==="end"&&o.cap(ae,Jt)},320+ae*190))},V=()=>{v.id!==c||v.id===on.length||(c=v.id+1,te.storage.set("open",c))},st=()=>{b="again",e.dataset.again="";let z=T.drawn[0]?.at??0,nt=new ui(v,ut=>Z(ut));for(nt.script=T.drawn.slice();nt.ticks<z-45;)nt.step(1/120);I=nt,f.set(nt),f.film.go(O===1?"above":O===0?"side":"aim"),S=0,C=0};Kt("again").onclick=()=>{o.wake(),o.tick(),M=0,K(v,"cut")},Kt("next").onclick=()=>{o.wake(),o.tick(),M=0,v.id===on.length?H(!0):K(on[Math.min(v.id,c-1)],"cut")},Kt("skip").onclick=()=>{o.wake(),M=_=0,V(),K(on[Math.min(v.id,c-1)],"cut")},Kt("send").onclick=async()=>{let z=Kt("send"),nt=w.filter(Boolean).length;z.disabled=!0,await te.share({title:"Trumuno",text:`${v.name[t]} \xB7 ${i.caps(nt)}`,line:Fp(T.shot),data:Au(v,nt,T.drawn)})?N("sendit",i.sent):z.disabled=!1};let H=z=>{if(e.toggleAttribute("data-list",z),Kt("list").toggleAttribute("inert",!z),!z){Kt("all").focus({preventScroll:!0});return}N("plays",i.plays),Kt("close").setAttribute("aria-label",i.close),Kt("grid").innerHTML=on.map(nt=>{let ut=l[nt.id]??[],Ft=nt.id>c&&!ut.length;return`<li><button data-n="${nt.id}" ${Ft?"disabled":""} ${nt===v?'aria-current="true"':""} aria-label="${i.play(nt.id)}: ${nt.name[t]}, ${i.caps(ut.filter(Boolean).length)}">${Oc(!Ft,`<text y="8" text-anchor="middle">${nt.id}</text>`)}<i>${[0,1,2].map(Jt=>`<u class="${ut[Jt]?"on":""}"></u>`).join("")}</i><span>${nt.name[t]}</span></button></li>`}).join(""),Kt("close").focus({preventScroll:!0})};Kt("all").onclick=()=>{o.wake(),o.tick(),H(!0)},Kt("close").onclick=()=>H(!1),Kt("grid").onclick=z=>{let nt=z.target.closest("button");nt&&(o.wake(),o.tick(),H(!1),M=_=0,K(on[Number(nt.dataset.n)-1],"cut"),n.focus({preventScroll:!0}))};let rt=-1,ct=null,xt=0,ht=()=>innerWidth,Nt=()=>innerHeight,Re=z=>{if(o.wake(),He){Yi();return}if(!z.target.closest("button,#list")){if(e.dataset.at==="friend"&&S>.6){K(v,"cut");return}e.dataset.at==="miss"&&S>.35&&!L&&K(v,"cut"),f.film.shot==="open"&&(f.film.settled||f.film.go("aim",.5)),!(e.dataset.at!=="aim"||T.phase!=="aim"||rt!==-1)&&(rt=z.pointerId,n.setPointerCapture?.(rt),m.begin(z.clientX,z.clientY,z.timeStamp),y=!0,ct=null,en(!1),o.breath(!0))}},zt=z=>{if(z.pointerId!==rt)return;for(let ut of z.getCoalescedEvents?.()??[z])m.move(ut.clientX,ut.clientY,ut.timeStamp||z.timeStamp);m.move(z.clientX,z.clientY,z.timeStamp);let nt=m.path(T,ht(),Nt());nt&&nt.to!==ct?.to&&nt.kind==="pass"&&te.haptic("light"),ct=nt,f.aim(nt)},pe=z=>{He||o.wake(),z.pointerId===rt&&(rt=-1,y=!1,o.breath(!1),f.aim(null),z.type==="pointerup"&&ct&&Ae(ct),ct=null,xt=0)},Ae=z=>{T.phase==="aim"&&(T.play(Cp(z)),F("fly"),b==="mine"&&ot())};addEventListener("pointerdown",Re),addEventListener("pointermove",zt),addEventListener("pointerup",pe),addEventListener("pointercancel",pe);let ee=()=>{we.clear(),rt!==-1&&(rt=-1,y=!1,ct=null,o.breath(!1),f.aim(null))};addEventListener("blur",ee),addEventListener("contextmenu",z=>z.preventDefault());let de={x:0,y:1.2,bend:0,on:!1},we=new Set,bn=()=>Ri(T.ball.p,new R(de.x,de.y,0),Pa(de.bend),23,"shot");addEventListener("keydown",z=>{if(z.key==="Escape"){e.hasAttribute("data-list")&&H(!1);return}let nt=z.key===" "||z.key==="Enter";if(!(nt&&z.target.closest("button")||e.hasAttribute("data-list"))&&(we.add(z.key.toLowerCase()),!z.repeat&&(nt&&(o.wake(),He?Yi():e.dataset.at==="friend"?K(v,"cut"):e.dataset.at==="aim"?(f.film.shot==="open"&&f.film.go("aim",.4),f.aim(null),de.on=!1,Ae(bn())):e.dataset.at==="miss"&&!L&&K(v,"cut")),z.key.toLowerCase()==="p"&&e.dataset.at==="aim"))){let ut=T.passes<vr&&T.mates().sort((Ft,Jt)=>Ft.at.z-Jt.at.z)[0];if(ut){o.wake();let Ft=T.soon(ut,.7,new R).setY(me);Ae(Ri(T.ball.p,Ft,Pa(de.bend),14,"pass",ut.n))}}}),addEventListener("keyup",z=>we.delete(z.key.toLowerCase()));let Ce=z=>{let nt=(ae,Jn)=>(we.has(Jn)?1:0)-(we.has(ae)?1:0),ut=nt("arrowleft","arrowright"),Ft=nt("arrowdown","arrowup"),Jt=nt("a","d");!ut&&!Ft&&!Jt||(de.on=!0,en(!1),de.x=Dt(de.x+ut*2.6*z,-3,3),de.y=Dt(de.y+Ft*1.6*z,.2,2.6),de.bend=Dt(de.bend+Jt*4*z,-5,5))},We=null,Ge=0,en=z=>{if(!z){We&&f.aim(null),We=null,Kt("tip").classList.remove("on"),e.removeAttribute("data-ghost");return}let nt=T.mates()[0];Ge=0,We=nt&&!T.passes?Ri(T.ball.p,T.soon(nt,.75,new R).setY(me),Pa(.7),14,"pass",nt.n):Ri(T.ball.p,new R(T.tyre?.x??1.75,v.tyre?.[1]??1.5,0),Pa(v.foes?1.7:.55),21,"shot")},En=z=>{if(!(!!v.hint&&!l[v.id]&&e.dataset.at==="aim"&&!y&&!de.on&&f.film.settled&&b==="play")){We&&en(!1);return}if(xt+=z,!We&&xt>.5&&(en(!0),N("tip",T.passes?on[0].hint[t]:v.hint[t]),Kt("tip").classList.add("on")),!We)return;Ge+=z;let ut=Ge%3.1,Ft=ie(.1,1.25,ut),Jt=Kt("finger"),ae=m.screen(Qe(We,Math.max(.001,Ft),new R),ht(),Nt());f.aim(ut<1.9&&Ft>.08?We:null,Ft),Jt.style.transform=`translate(${ae.x}px,${ae.y}px)`,e.toggleAttribute("data-ghost",ut<1.75)},Bt=null,L=null,xe=-1,ye=!0,Te=0,gt=0,Fe=0,kt=0,qt=0,P=-1,A=0,W=1e5,at=z=>[...Bt?.players??[],...Bt?.watchers??[]].find(nt=>nt.id===z),it=new Map,ft=z=>at(z)?.name??it.get(z)??d,pt=(z,nt=0)=>{clearTimeout(A),z&&N("turn",z),Kt("turn").classList.toggle("on",!!z),nt&&(A=window.setTimeout(()=>Kt("turn").classList.remove("on"),nt))},tt=()=>{if(e.toggleAttribute("data-room",!!Bt),e.toggleAttribute("data-duel",!!L),!L)return;let z=L;document.querySelectorAll(".side").forEach((nt,ut)=>{let Ft=z.ids[ut],Jt=at(Ft),ae=ft(Ft),Jn=Tu(z,ut);Jt&&it.set(Ft,Jt.name),nt.className=`side${Da(z)===Ft?" on":""}${!Jt||Jt.away?" off":""}`,nt.setAttribute("role","img"),nt.setAttribute("aria-label",i.side(ae,yr(z,ut)));let Kn=document.createElement("span"),Ha=document.createElement("p"),Ir=document.createElement("b"),E=document.createElement("i"),U=document.createElement("strong");Kn.className="face",nt.style.setProperty("--seat",Jt&&!Jt.watching?Jt.color:ut?"#FE9E0E":"#7856E5"),Jt?.avatarUrl?Kn.style.backgroundImage=`url("${Jt.avatarUrl}")`:Kn.textContent=[...ae][0]?.toUpperCase()??"",Ir.textContent=ae;for(let J=0;J<5;J++){let q=document.createElement("u");J<Jn.length&&(q.className=`${Jn[J]?"goal":"miss"}${J===Jn.length-1&&uc(z,z.got.length-1)===ut?" new":""}`),E.append(q)}U.textContent=String(yr(z,ut)),Ha.append(Ir,E),nt.replaceChildren(Kn,Ha,U)})},et=(z,nt)=>{N("won",z),N("place",nt),N("alone",i.alone),e.dataset.over="",Kt("over").removeAttribute("inert"),pt("")},mt=()=>{delete e.dataset.over,Kt("over").setAttribute("inert","")},Rt=z=>{let nt=Kt("clock"),ut=z===null?"":String(z);ut&&nt.textContent!==ut&&(nt.textContent=ut,b==="mine"&&z<=3&&te.haptic("light")),nt.classList.toggle("on",z!==null),nt.classList.toggle("last",z!==null&&z<=3)},D=()=>{ee(),Rt(null),S=0,C=1,o.oh(),F("miss"),G(i.why.late)},Q=()=>{let z=performance.now(),nt=Math.min(1e3,z-qt)/1e3;if(qt=z,!L||ye||br(L)!==xe){Rt(null);return}let ut=e.dataset.at,Ft=at(Da(L));if(b==="mine"){ut==="aim"&&T.phase==="aim"&&(Fe+=nt);let ae=ut==="aim"?Op(Fe):null;Rt(ae),Bt.me.set("left",ae),ut==="aim"&&Fe>=30&&D();return}let Jt=Ft?.get("left",null);Rt(ut==="watch"&&typeof Jt=="number"&&Jt>=0&&Jt<=30?Math.round(Jt):null),!(!Ft||Ft.away)&&(kt+=nt,kt>75&&!Bt.me.watching&&Bt.set("duel",Ru(L,0)))},ot=()=>Bt?.me.set("try",{n:xe,lines:Au(v,0,T.drawn).lines}),dt=()=>{let z=Da(L),nt=z===Bt.me.id&&!Bt.me.watching;xe=br(L),Fe=kt=0,Rt(null),ye=!1,Te=0,M=0,mt(),ee(),K(on.find(ut=>ut.id===Up(L)),"cut"),b=nt?"mine":"theirs",nt?ot():F("watch"),pt(nt?i.mine:i.turn(ft(z)),1900),nt&&te.haptic("light")},_t=()=>{ye=!0,G("");let z=e.dataset.at==="goal"?w.filter(Boolean).length:0;Rt(null),F("rest"),b==="mine"&&L&&br(L)===xe&&Bt.set("duel",Ru(L,z))},St=()=>{xe=-2;let z=Eu(L),nt=L.ids.indexOf(Bt.me.id),ut=z!==null&&z===nt;if(F("rest"),b="mine",T=I=new ui(v),T.cheer(),f.set(T),C=0,et(z===null?i.draw:ut?i.won:i.wonBy(ft(L.ids[z])),""),N("rematch",i.rematch),Kt("rematch").hidden=nt<0,Kt("rematch").disabled=!1,ut&&(o.goal(),te.haptic("win")),nt<0||P===L.k)return;P=L.k;let{k:Ft}=L,Jt=yr(L,nt);!Jt||!te.can("leaderboard")||te.leaderboard.submit({board:"duel",score:Jt}).then(ae=>{ae?.rank&&xe===-2&&L?.k===Ft&&N("place",i.place(ae.rank))})},Vt=z=>{let nt=Bt.players.filter(Ft=>!Ft.away).map(Ft=>Ft.id);if(!L||Es(L)&&Bt.players.length===2&&Bt.players.every(Ft=>Ft.get("again")===L.k)){if(gt=nt.length>1?gt+z:0,gt<1.4)return;gt=0;let Ft=L?L.k+1:0,Jt=0;Bt.set("duel",kp(L&&L.ids.every(ae=>nt.includes(ae))?L.ids:[nt[0],nt[1]],Ft,()=>Bt.random(`plays ${Ft} ${Jt++}`)));return}let ut=Bp(L,Bt.players.map(Ft=>Ft.id));ut&&Bt.set("duel",ut)},lt=z=>{let nt=at(Da(L))??at(L.ids[xe%2]),ut=nt?.get("try"),Ft=ut?.n===xe?Ap(ut.lines):null,Jt=nt?Bt.smooth(nt,"tick",-1):-1,ae=Math.floor(Jt/W),Jn=ae===xe?Math.floor(Jt-ae*W):T.ticks;if(!L||br(L)!==xe){I.step(z);return}let Kn=T.drawn.length;for(Ft&&(Ft.length<Kn||Ft[Kn]&&Ft[Kn].t<T.ticks||Jn<T.ticks-240)&&(T=I=new ui(v,Z),f.set(T),F("watch")),Ft&&(T.script=cc(Ft)),j=Jn-T.ticks>90;T.ticks<Jn&&T.ticks<72e3;)T.step(_r);j=!1,T.phase==="aim"&&e.dataset.at==="watch"?f.aim(nt?Rp(Bt.smooth(nt,"line",[]),T.ball.p):null):Kn<T.drawn.length&&f.aim(null)},jt=z=>{if(!Bt||(Bt.isHost&&Vt(z),!L))return;let nt=Es(L)?-2:br(L);if(nt===xe){let ut=nt===-2&&C===0&&f.act.hero();ut&&(C=1,f.film.go("joy"),Eu(L)!==null&&f.fx.party(ut.x,.4,ut.z+2.4));return}if(Te+=z,e.dataset.at==="watch"&&T.phase==="aim"&&L.got[L.got.length-1]===0){D();return}(ye||xe<0||Te>(e.dataset.at==="watch"?.7:5))&&(nt===-2?St():dt())},Ct=()=>{if(tt(),!L){pt(Bt&&Bt.players.length<2?i.wait:"");return}if(Es(L))return;let z=L.ids.find(ut=>!Bt.players.some(Ft=>Ft.id===ut)),nt=Bt.players.find(ut=>ut.away&&L.ids.includes(ut.id));if(z){et(i.left(ft(z)),Bt.me.watching?"":i.kept),Kt("rematch").hidden=!0;return}xe>=0&&mt(),nt?pt(i.waits(nt.name)):Kt("turn").textContent?.startsWith(i.waits(""))&&pt("")},Mt=()=>{let z=L;L=zp(Bt.get("duel")),!(L&&z&&JSON.stringify(z)===JSON.stringify(L))&&(L&&z&&L.ids.join()!==z.ids.join()&&(xe=-1),L&&!z&&pt(""),Ct())},Qt=()=>{Bt=L=null,xe=-1,mt(),pt(""),Rt(null),tt(),(b==="mine"||b==="theirs")&&K(on[c-1],"cut")},Ue=async()=>{let z=await te.rooms.join();if(!(!z||z===Bt)){Bt=z,xe=-1,H(!1);for(let nt of["join","leave","away","seat","host","back"])z.on(nt,Ct);z.on("state",Mt),z.on("player",(nt,ut)=>{ut!=="again"||!L||!Es(L)||nt.isMe||nt.get("again")!==L.k||N("place",`${nt.name}: ${i.rematch}`)}),z.on("end",Qt),Mt(),Ct(),He&&Yi()}};Kt("with").onclick=()=>{o.wake(),o.tick(),Ue()},Kt("alone").onclick=()=>{o.wake(),o.tick(),Bt?.leave(),Qt()},Kt("rematch").onclick=()=>{o.wake(),o.tick(),!(!Bt||!L)&&(Bt.me.set("again",L.k),Kt("rematch").disabled=!0,N("rematch",i.waits(ft(L.ids[L.ids.indexOf(Bt.me.id)?0:1]))))},N("withit",i.duel),Kt("with").hidden=!te.can("rooms");let He=!1,Ii=0,mi=0,Er=0,Rr=()=>{ee(),cancelAnimationFrame(Ii),Ii=0,o.hush(!0),!(He||e.dataset.at==="end")&&(He=!0,e.dataset.paused="",N("paused",i.paused),N("goon",i.go))},Yi=()=>{He=!1,delete e.dataset.paused,o.hush(!1),gi()},gi=()=>{Ii||(mi=0,Ii=requestAnimationFrame(ls))};te.on("pause",Rr),te.on("resume",()=>{(!He||Bt)&&Yi()}),document.addEventListener("visibilitychange",()=>document.hidden?Rr():!He&&Yi());let Ls=()=>{Ii||(f.tick(1/60,1/60,I,!1),f.draw())};addEventListener("resize",()=>{p(),Ls()});let Cr=()=>{ee();let{film:z}=f;f.gone(),f=new Ga(r,te.theme,a),m=new La(f.cam),p(),g(),f.set(I),f.film.as(z),Ls()};te.on("theme",Cr),te.on("insets",g),n.addEventListener("webglcontextrestored",()=>setTimeout(Cr));let Pr=z=>{S+=z;let nt=f.film.time*z;jt(z),Bt&&Q(),b==="theirs"?lt(nt):I.step(nt),b==="mine"&&!ye&&(Bt.me.set("tick",xe*W+T.ticks),Bt.me.set("line",y&&ct?Ep(ct):null)),Ce(z),En(z),de.on&&e.dataset.at==="aim"&&f.aim(bn()),y&&ct&&(ct=m.path(T,ht(),Nt()),f.aim(ct)),f.tick(nt,z,I,y||de.on&&we.size>0),o.wind(I.phase==="fly"&&b!=="again"?I.ball.v.length()*f.film.time:0);let ut=e.dataset.at;if(ut==="goal"&&C===0&&S>1){C=1;let Ft=f.act.hero();f.act.clear(I),f.film.go("joy"),Ft&&f.fx.party(Ft.x,.4,Ft.z+2.4)}ut==="goal"&&C===1&&S>2.35&&(C=2,G(""),b==="friend"?(N("who",i.yours),F("friend"),C=9,S=0):L?_t():k()),ut==="friend"&&C===9&&S>1.1&&K(v,"cut"),ut==="end"&&(b==="play"&&S>6.2?(O=0,st()):b==="again"&&(I.scored&&S>1.7||S>14)&&(O=(O+1)%3,st())),ut==="miss"&&C===0&&S>.4&&(C=1,f.film.go("sad",.55)),ut==="miss"&&S>1.75&&(L&&xe>=0?_t():K(v,"cut"))},ls=z=>{Ii=requestAnimationFrame(ls);let nt=mi?Math.min(.05,(z-mi)/1e3):1/60,ut=mi?z-mi:16;mi=z,x.frame(ut)&&p(),Pr(nt),Er=e.hasAttribute("data-list")?Er+nt:0,Er<.7&&f.draw()};N("againit",i.again),Kt("again").setAttribute("aria-label",i.again),N("skip",i.skip),te.start?.room&&Ue(),h?X():K(v,s||te.calm?"cut":"open"),Pr(1/60),f.draw(),s||gi(),te.painted(r.getContext())}yb();})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/

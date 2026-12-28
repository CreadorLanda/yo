"use strict";(()=>{var mm=Object.create;var Oc=Object.defineProperty;var gm=Object.getOwnPropertyDescriptor;var xm=Object.getOwnPropertyNames;var vm=Object.getPrototypeOf,ym=Object.prototype.hasOwnProperty;var _m=(i,t,e)=>t in i?Oc(i,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):i[t]=e;var bm=(i=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(i,{get:(t,e)=>(typeof require<"u"?require:t)[e]}):i)(function(i){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+i+'" is not supported')});var Mm=(i,t,e,n)=>{if(t&&typeof t=="object"||typeof t=="function")for(let s of xm(t))!ym.call(i,s)&&s!==e&&Oc(i,s,{get:()=>t[s],enumerable:!(n=gm(t,s))||n.enumerable});return i};var Sm=(i,t,e)=>(e=i!=null?mm(vm(i)):{},Mm(t||!i||!i.__esModule?Oc(e,"default",{value:i,enumerable:!0}):e,i));var z=(i,t,e)=>_m(i,typeof t!="symbol"?t+"":t,e);var $u=["#7856E5","#FE9E0E","#599EFE","#F85102","#139987","#E864C5","#41CE84","#A3503A"],wm="#FFB90F",Am=[.41222,.53633,.05145,.2119,.6807,.1074,.0883,.28172,.62998],Tm=[.21045,.79362,-.00407,1.978,-2.42859,.45059,.0259,.78277,-.80868],Em=[1,.39634,.2158,1,-.10556,-.06385,1,-.08948,-1.29149],Rm=[4.07674,-3.30771,.23097,-1.26844,2.60976,-.34132,-.0042,-.70342,1.70761],Xa=(i,[t,e,n])=>[0,3,6].map(s=>i[s]*t+i[s+1]*e+i[s+2]*n),qu=[0,1,2];function Cm(i){let t=i[0]==="#"?i.slice(1):"",e=t.length<6?t.replace(/./g,"$&$&"):t,n=t?qu.map(s=>parseInt(e.substr(s*2,2),16)):(i.match(/[\d.]+/g)??[]).map(Number);return qu.map(s=>{let r=(n[s]>=0?n[s]:128)/255;return r<.04045?r/12.92:((r+.055)/1.055)**2.4})}var kc=i=>Xa(Tm,Xa(Am,Cm(i)).map(Math.cbrt)),Yu=i=>Xa(Rm,Xa(Em,i).map(t=>t**3));function Bc([i,t,e]){let n=1;for(;n>.02&&Yu([i,t*n,e*n]).some(r=>r<-.001||r>1.001);)n-=.02;return`#${Yu([i,t*n,e*n]).map(r=>r<.0031308?r*12.92:1.055*r**(1/2.4)-.055).map(r=>Math.round(Math.min(1,Math.max(0,r))*255+256).toString(16).slice(1)).join("")}`}function Zu(i,t,e){let[n,s]=[kc(i),kc(t)];return Bc(n.map((r,a)=>r+(s[a]-r)*Math.min(1,Math.max(0,e))))}function Ju(i,t){let[e,n,s]=kc(i),r=Math.atan2(s,n),a=Math.hypot(n,s)<.03,o=(l,c,h=r)=>Bc(a?[l,0,0]:[l,c*Math.cos(h),c*Math.sin(h)]);return{dark:t,main:Bc([e,n,s]),onMain:e<.58?o(.99,.005):o(.2,.035),pop:a||Math.abs(r+1.3)<.3?wm:o(t?.83:.79,.165,r+Math.PI),ground:t?o(.175,.018):o(.977,.008),card:t?o(.245,.028):o(.932,.022),ink:t?o(.955,.01):o(.215,.035),dim:t?o(.73,.025):o(.48,.035)}}function qa(){let i={};return{on(t,e){let n=i[t]??(i[t]=new Set);return n.add(e),()=>n.delete(e)},tell(t,...e){return i[t]?.forEach(n=>{try{n(...e)}catch(s){setTimeout(()=>{throw s})}}),i[t]?.size}}}var Vn=()=>performance.now(),jn=JSON.stringify,Ku=new Set;function _n(i){Ku.has(i)||console.warn(`[zwo] ${i}`),Ku.add(i)}async function Pm(){return location.protocol==="file:"?null:fetch("zwo-game.json").then(i=>i.json()).catch(()=>null)}async function ju(i,t,e){let n=(await Pm())?.permissions;n&&!n.includes(t)?_n(`${i} takes the permission "${t}" in zwo-game.json.`):e||_n(`${i} is not in this app yet. Ask zwo.can first.`)}function Lr(i,t,e){let n="something that JSON cannot say";try{let s=jn(i??null,(r,a)=>(typeof a=="number"&&!isFinite(a)&&_n(`${e} was given NaN or Infinity.`),a));if(s.length<=t)return s;n=`${s.length} characters, and ${t} is the most`}catch{}_n(`${e} did nothing: it was given ${n}.`)}function Qu(i,t){for(let e=i.length-1;t[0]!=="msg"&&e>=0&&i[e][0]!=="msg";e--)if(i[e][0]===t[0]&&i[e][1]===t[1]){i[e]=t;return}i.push(t)}function zc(i,t,e){return typeof t=="number"?typeof i=="number"?i+(t-i)*e:t:typeof t!="object"||!t||typeof i!="object"||!i?t:Array.isArray(t)?t.map((n,s)=>zc(i[s],n,e)):Object.fromEntries(Object.entries(t).map(([n,s])=>[n,zc(i[n],s,e)]))}function td(i,t){let e=[{t,value:i}],n=50,s=0,r=90,a=t;return{push(o,l){let c=e[e.length-1],h=l-c.t-n;h>n*2?e.push({t:l-n,value:c.value},{t:l,value:o}):(s=Math.max(s*.97,Math.abs(h)),n+=h*.01,e.push({t:c.t+Math.max(1,n+h*.15),value:o})),e.splice(0,e.length-12)},read(o){let l=(o-a)*.05;r+=Math.min(l,Math.max(-l,n*1.5+s+8-r)),a=o;let c=o-r,h=e.length-1;for(;h>0&&e[h].t>c;)h--;let[d,u]=[e[h],e[h+1]];return u&&c>d.t?zc(d.value,u.value,(c-d.t)/(u.t-d.t)):d.value}}}function ed(i,t){let e=()=>i.get("turn")??{id:"",seat:-1,count:0},n=l=>i.players.find(c=>c.seat>l)??i.players[0]??null,s=()=>i.players.find(l=>l.id===e().id)??n(e().seat),r=(l,c)=>l&&i.set("turn",{id:l.id,seat:l.seat,count:c}),a=()=>`${s()?.id} ${e().count}`,o=a();return{get player(){return s()},get isMine(){return!!s()?.isMe},get count(){return e().count},next(l){let c=s();c?.isMe||i.isHost?r(l??n(c?.seat??-1),e().count+1):_n("turns.next did nothing: it is not your turn. See turns.isMine.")},peek(){let{id:l,count:c}=e();l&&i.isHost&&s()?.id!==l&&r(s(),c),a()!==o&&(o=a(),t(s()))}}}var Vc=(i,t,e)=>e==null?i.delete(t):i.set(t,e);function Im(i){let t=2166136261;for(let e of i)t=Math.imul(t^e.charCodeAt(0),16777619);return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/2**32}function nd(i,t,e){let n=new Map,s=new Map,r=new Map,a=new Map,o=qa(),l=[],c=[],h=[],d=[],u,m=null,f=!1,v=0,p=0,g=0,y=0,_,b=o.tell,T=()=>{let O=[...n.values()];h=O.filter($=>!$.watching).sort(($,rt)=>$.seat-rt.seat),d=O.filter($=>$.watching)},S=O=>{let $=new Map,rt={id:O,own:$,tracks:new Map,get watching(){return rt.seat===null},get color(){return rt.watching?"#889":$u[rt.seat%8]},get isMe(){return rt===u},get isHost(){return rt===m},get:((X,at)=>$.get(X)??at),set(X,at){rt===u?R("mine",X,at):_n("Only room.me can be set.")}};return n.set(O,rt),rt},x=O=>{if(!f&&!u.watching)return!0;_n(`${O} did nothing: ${f?"this room is over":"you are watching"}.`)},M=()=>c.length&&t(c.splice(0)),P=O=>{c.length||queueMicrotask(M),Qu(c,O)},R=(O,$,rt)=>{let X=`room.${O==="set"?"":"me."}set("${$}", \u2026)`,at=O==="set"?16384:8192-jn([...u.own].filter(kt=>kt[0]!==$)).length-$.length,ut=x(X)&&Lr(rt,at,X);if(!ut||r.get(O+$)===ut)return;r.set(O+$,ut);let ft=JSON.parse(ut),ct=O==="set"?s:u.own;Vc(ct,$,ft),O==="set"&&a.set($,[ut,Vn()]),P(ft===null?[O,$]:[O,$,ft]),queueMicrotask(()=>{O==="set"?b("state",$,ct.get($),u):b("player",u,$,ct.get($)),_?.peek()})},C=O=>{let $=n.get(O)??null;$!==m&&(m=$,b("host",$))},N=({id:O,name:$,avatar:rt,look:X,seat:at})=>{let ut=n.get(O),ft=ut??S(O),{seat:ct,away:kt}=ft,Me=ft.name!==$||ft.avatarUrl!==rt||ft.look!==X;Object.assign(ft,{name:$,avatarUrl:rt,look:X,seat:at,away:!1}),T(),ut?(ct!==at&&b("seat",ft),Me&&b("person",ft)):b("join",ft),kt&&b("away",ft)},L=(O,$)=>{let rt=n.get(O);if(!(!rt||rt===u)){if($){rt.away=!0,b("away",rt);return}n.delete(O),T(),b("leave",rt),m===rt&&C(h[0]?.id)}},k=(O,$,rt)=>{let X=jn($??null),at=r.get(`set${O}`),[ut,ft]=a.get(O)??[];at===X||rt===u&&ut!==X&&Vn()-ft<1e3||(r.set(`set${O}`,X),Vc(s,O,$),b("state",O,s.get(O),rt??null))},W=(O,$,rt)=>{!O||O===u||(Vc(O.own,$,rt),O.own.has($)?O.tracks.get($)?.push(rt,Vn()):O.tracks.delete($),b("player",O,$,O.own.get($)))},j=(O,$={},rt)=>{for(let X of[...O.keys()])X in $||rt(X,null);for(let X in $)jn(O.get(X))!==jn($[X])&&rt(X,$[X])},G=({people:O,clock:$,state:rt,mine:X,host:at,me:ut,seed:ft})=>{v=$-Vn(),p!==ft&&(g=0),p=ft;for(let ct of[...n.keys()])O.some(kt=>kt.id===ct)||L(ct);O.forEach(N);for(let ct of n.values())j(ct.own,X[ct.id],(kt,Me)=>W(ct,kt,Me));u=n.get(ut)??u,j(s,rt,k),C(at)},it=O=>{f||(f=!0,b("end",O))},Z={here:G,in:N,out:L,seat(O,$){let rt=n.get(O);rt&&N({...rt,id:O,avatar:rt.avatarUrl,seat:$})},host:C,msg(O,$){let rt=n.get(O);rt&&!b("message",rt,$)&&l.length<256&&l.push([rt,$])},clock(O){v=O-Vn()},set:(O,$,rt)=>k(O,$,n.get(rt)),mine:(O,$,rt)=>W(n.get(O),$,rt),back:O=>b("back",O),slow:()=>_n("Dropped: at most 60 messages a second. See room.me.set."),end:it};G(i);let B={get me(){return u},get players(){return h},get watchers(){return d},get host(){return m},get isHost(){return m===u},on(O,$){return O==="message"&&queueMicrotask(()=>l.splice(0).forEach(rt=>b("message",...rt))),o.on(O,$)},send(O,{to:$,fast:rt}={}){let X=x("room.send")&&Lr(O,16384,"room.send"),at=$&&[].concat($).map(ut=>ut.id);X&&P(["msg",JSON.parse(X),{to:at,fast:rt}])},set:(O,$)=>R("set",O,$),get:((O,$)=>s.get(O)??$),all:()=>Object.fromEntries(s),smooth:((O,$,rt)=>{let{own:X,tracks:at}=O,ut=X.get($);if(O===u||ut===void 0)return ut??rt;let ft=at.get($);return ft||at.set($,ft=td(ut,Vn())),ft.read(Vn())}),time:()=>g=Math.max(g,Vn()+v),random:O=>Im(`${p} ${O??`#${y++}`}`),turns:()=>_??(_=ed(B,O=>b("turn",O))),leave(){f||(M(),it("left"),e())}};return{room:B,over:()=>f,hear(O){for(let[$,...rt]of O){let X=Z[$];X&&!f&&X(...rt)}f||_?.peek()}}}var id="1.0.0";var Lm=1,Dm=6e3;function sd(i,t){let e={theme:{dark:!1,main:"#5B3DF5"},insets:[0,0,0,0],name:"Player",lang:"en",calm:!1},n=!1,s,r,a=0,o=[],l=new Map,c=v=>{s=v,o.splice(0).forEach(v)},h=(v,p)=>{let g={type:v,...p};if(s)return s(g);o.push(g),f()},d=v=>{if(v.id!==void 0){l.get(v.id)?.(v),l.delete(v.id);return}v.hello&&(e={...e,...v.hello}),i(v)},u=async()=>{let v={hello:e,say:({type:p,id:g})=>p==="ask"&&d({id:g})};try{v=(await t()).standIn(p=>n||d(p))}catch{_n("For rooms and storage here, put zwo-alone.js beside zwo.js.")}n||(e=v.hello,c(v.say))},m=async()=>{let v=window,p=v.ReactNativeWebView;if(!p&&parent===window)return u();await new Promise(g=>{let y=setTimeout(()=>{u().then(g)},Dm),_=(T,S)=>{T?.zwo==="hello"&&(clearTimeout(y),n=!0,c(x=>S(jn(x))),d({say:"theme",hello:T.hello}),g())},b={zwo:"here",v:Lm,sdk:id};if(p){v.zwoHear=T=>n?d(T):_(T,S=>p.postMessage(S)),p.postMessage(jn(b));return}addEventListener("message",({source:T,ports:[S],data:x})=>{T!==parent||!S||n||(S.onmessage=M=>d(M.data),_(x,M=>S.postMessage(M)))}),parent.postMessage(b,"*")})},f=()=>r??(r=m());return{who:()=>e,inApp:()=>n,open:f,tell:h,async ask(v,p){await f();let g=++a,{value:y,error:_}=await new Promise(b=>{l.set(g,b),h(v==="share"&&!e.caps?v:"ask",{id:g,what:v,...p})});return _&&_n(`"${v}" did not work: ${_}.`),y}}}var rd={player:["player","profile.basic"],rooms:["join","rooms"],invite:["invite","rooms"],leaderboard:["score","leaderboard"],share:["share","share"]},Nm=/^[a-z][\w.-]{0,39}$/i;function ad(i,t){let e=qa(),n=!1,s,r="",a=!1,o=!1,l=1,c=0,h=sd(({say:B,room:O})=>{B==="theme"?y():B&&(B!=="look"&&(n=B==="pause")&&k(),e.tell(B)),O&&S(O)},i),{open:d,tell:u,ask:m,who:f}=h,v=()=>{let{dark:B,main:O}=f().theme,$=O+B+g();return s?.from!==$&&(s={from:$,theme:Ju(O,B)}),s.theme},p=()=>{let[B,O,$,rt]=f().insets;return{top:B,right:O,bottom:$,left:rt}},g=()=>f().letters??1,y=()=>{let[B,O]=[s,r],$={...v(),...p(),letters:g()};r=f().insets.join();for(let[rt,X]of Object.entries($))document.documentElement.style.setProperty(`--zwo-${rt.replace("M","-m")}`,rt in p()?`${X}px`:`${X}`);a&&(s!==B&&e.tell("theme"),r!==O&&e.tell("insets"))},_,b=null,T=null,S=B=>{let O=B.findIndex(([$])=>$==="here");T&&O>=0&&(_=t(B[O][1],$=>u("room",{do:$}),()=>{m("leave")}),T(_.room),T=null,B=B.slice(O+1)),_?.hear(B)},x=async()=>{if(_&&!_.over())return _.room;let B=new Promise(O=>T=O);return!await Z("rooms")||!await m("join")?null:(setTimeout(()=>T?.(null),3e4),B)},M=()=>{o||requestAnimationFrame(()=>u("painted")),o=!0},P=()=>a&&setTimeout(()=>l===1&&M(),1e3),R=new Set,C=(B,O)=>{R.size>=20||R.has(B)||(R.add(B),u("error",{message:B,stack:O?.stack?.slice(0,2e3)}))};if(typeof window<"u"){let{addEventListener:B}=window;B("error",({message:O,error:$})=>C(O,$)),B("unhandledrejection",({reason:O})=>C(String(O?.message??O),O)),B("pagehide",()=>k())}let N=new Set,L=()=>{var B;return(B=f()).store??(B.store={})},k=()=>{N.forEach(B=>u("store",{key:B,value:L()[B]})),N.clear()},W=(B,O)=>{L()[B]=O,O===void 0&&delete L()[B],N.size||setTimeout(k,250),N.add(B)},j=(B,O)=>{let $=`zwo.storage.set("${B}", \u2026)`,rt=Lr(O,65536,$);if(!rt)return!1;let X={...L(),[B]:JSON.parse(rt)},at=Nm.test(B)&&Object.keys(X).length<=64&&jn(X).length<=65536;return at?W(B,X[B]??void 0):_n(`${$} did nothing: at most 64 names of 40 letters, and 64 KB.`),at},G=B=>{let{caps:O,share:$}=f();return O?O.includes(rd[B][0]):B==="share"&&$!==!1},it=new Set,Z=async B=>(await d(),!it.has(B)&&(!G(B)||!h.inApp())&&ju(`zwo.${B}`,rd[B][1],G(B)),it.add(B),G(B));return{async ready(){await d(),!a&&(y(),a=!0,u("alive"),setInterval(u,1e3,"alive"),P())},get inApp(){return h.inApp()},get theme(){return v()},get insets(){return p()},get lang(){return f().lang},get pt(){return/^pt/i.test(f().lang)},get calm(){return f().calm},get letters(){return g()},get paused(){return n},get start(){return f().start},can:G,async player(B){let O=await Z("player")&&await m("player",B),{id:$,name:rt=f().name,avatar:X,look:at}=O||{};return{id:$??"me",name:rt||"Player",avatarUrl:X,look:at}},rooms:{join:()=>b??(b=x().finally(()=>b=T=null))},leaderboard:{submit:async B=>await Z("leaderboard")&&await m("score",B)||null,top:async B=>await Z("leaderboard")&&await m("scores",B)||[]},storage:{get:((B,O)=>(B in{}?null:L()[B])??O),set:j,remove:B=>W(B),keys:()=>Object.keys(L())},invite:async()=>await Z("invite")&&await m("invite")===!0,share:async B=>await Z("share")&&await m("share",{card:B})===!0,exit(){k(),u("exit")},haptic(B){Vn()<c||(c=Vn()+40,u("haptic",{kind:B}))},progress(B){let O=Math.min(1,Math.max(0,B||0));O===l||O<1&&Math.abs(O-l)<.01||(l=O,u("progress",{done:l}),P())},painted(B){o||B?.readPixels(0,0,1,1,B.RGBA,B.UNSIGNED_BYTE,new Uint8Array(4)),M()},on:e.on,mix:Zu}}var ie=ad(()=>import("./alone.js"),nd);var Xd=0,Th=1,qd=2;var _s=1,Yd=2,hr=3,ns=0,cn=1,Ee=2,zi=0,ur=1,bs=2,Eh=3,Rh=4,$d=5;var Ms=100,Zd=101,Jd=102,Kd=103,jd=104,Qd=200,tf=201,ef=202,nf=203,Ch=204,Ph=205,sf=206,rf=207,af=208,of=209,lf=210,cf=211,hf=212,uf=213,df=214,Eo=0,Ro=1,Co=2,Js=3,Po=4,Io=5,Lo=6,Do=7,hl=0,ff=1,pf=2,Mi=0,Ih=1,Lh=2,Dh=3,Nh=4,Fh=5,Uh=6,Oh=7;var kh=300,Vi=301,is=302,xa=303,va=304,En=1e3,Hn=1001,No=1002,De=1003,ul=1004;var Bh=1005;var ze=1006,mf=1007;var mn=1008;var gn=1009,zh=1010,Vh=1011,dr=1012,dl=1013,si=1014,Mn=1015,ri=1016,fl=1017,pl=1018,Ss=1020,Gh=35902,Hh=35899,Wh=1021,Xh=1022,Sn=1023,vi=1026,Si=1027,ml=1028,gl=1029,ss=1030,xl=1031;var vl=1033,ya=33776,_a=33777,ba=33778,Ma=33779,yl=35840,_l=35841,bl=35842,Ml=35843,Sl=36196,wl=37492,Al=37496,Tl=37488,El=37489,Sa=37490,Rl=37491,Cl=37808,Pl=37809,Il=37810,Ll=37811,Dl=37812,Nl=37813,Fl=37814,Ul=37815,Ol=37816,kl=37817,Bl=37818,zl=37819,Vl=37820,Gl=37821,Hl=36492,Wl=36494,Xl=36495,ql=36283,Yl=36284,wa=36285,$l=36286;var Gr=2300,Fo=2301,wo=2302,mh=2303,gh=2400,xh=2401,vh=2402;var gf=3200,qh=3201;var Zl=0,xf=1,ai="",on="srgb",Hr="srgb-linear",Wr="linear",be="srgb";var Ao=7680;var vf=519,yf=512,_f=513,bf=514,Yh=515,Mf=516,Sf=517,$h=518,Zh=519,wf=35044,Jh=35048;var Kh="300 es",Wn=2e3,Ks=2001;function Fm(i){for(let t=i.length-1;t>=0;--t)if(i[t]>=65535)return!0;return!1}var Um={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Um.Float16Array=Float16Array);function Om(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function js(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Af(){let i=js("canvas");return i.style.display="block",i}var od={},Qs=null;function jh(...i){let t="THREE."+i.shift();Qs?Qs("log",t,...i):console.log(t,...i)}function Tf(i){let t=i[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=i[1];e&&e.isStackTrace?i[0]+=" "+e.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function Yt(...i){i=Tf(i);let t="THREE."+i.shift();if(Qs)Qs("warn",t,...i);else{let e=i[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...i)}}function qt(...i){i=Tf(i);let t="THREE."+i.shift();if(Qs)Qs("error",t,...i);else{let e=i[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...i)}}function xi(...i){let t=i.join(" ");t in od||(od[t]=!0,Yt(...i))}function Ef(i,t,e){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(t,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:n()}}setTimeout(r,e)})}var Rf={[Eo]:Eo,[Co]:Lo,[Po]:Po,[Js]:Io,[Ro]:Ro,[Lo]:Co,[Do]:Do,[Io]:Js},yi=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[t]===void 0&&(n[t]=[]),n[t].indexOf(e)===-1&&n[t].push(e)}hasEventListener(t,e){let n=this._listeners;return n===void 0?!1:n[t]!==void 0&&n[t].indexOf(e)!==-1}removeEventListener(t,e){let n=this._listeners;if(n===void 0)return;let s=n[t];if(s!==void 0){let r=s.indexOf(e);r!==-1&&s.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let n=e[t.type];if(n!==void 0){t.target=this;let s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,t);t.target=null}}},fn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Gc=Math.PI/180,Uo=180/Math.PI;function fr(){let i=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(fn[i&255]+fn[i>>8&255]+fn[i>>16&255]+fn[i>>24&255]+"-"+fn[t&255]+fn[t>>8&255]+"-"+fn[t>>16&15|64]+fn[t>>24&255]+"-"+fn[e&63|128]+fn[e>>8&255]+"-"+fn[e>>16&255]+fn[e>>24&255]+fn[n&255]+fn[n>>8&255]+fn[n>>16&255]+fn[n>>24&255]).toLowerCase()}function he(i,t,e){return Math.max(t,Math.min(e,i))}function km(i,t){return(i%t+t)%t}function Hc(i,t,e){return(1-e)*i+e*t}function Jl(i){return Math.pow(2,Math.floor(Math.log2(i)))}function Qh(i){switch(i.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Bm(i,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return i;let e=Qh(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(i/e,-1)}function zm(i,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return i;let e=Qh(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(i*e)}var ru=class ru{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,n=this.y,s=t.elements;return this.x=s[0]*e+s[3]*n+s[6],this.y=s[1]*e+s[4]*n+s[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=he(this.x,t.x,e.x),this.y=he(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=he(this.x,t,e),this.y=he(this.y,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(he(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(he(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y;return e*e+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let n=Math.cos(e),s=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*n-a*s+t.x,this.y=r*s+a*n+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};ru.prototype.isVector2=!0;var Rt=ru,Be=class{constructor(t=0,e=0,n=0,s=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=n,this._w=s}static slerpFlat(t,e,n,s,r,a,o){let l=n[s+0],c=n[s+1],h=n[s+2],d=n[s+3],u=r[a+0],m=r[a+1],f=r[a+2],v=r[a+3];if(d!==v||l!==u||c!==m||h!==f){let p=l*u+c*m+h*f+d*v;p<0&&(u=-u,m=-m,f=-f,v=-v,p=-p);let g=1-o;if(p<.9995){let y=Math.acos(p),_=Math.sin(y);g=Math.sin(g*y)/_,o=Math.sin(o*y)/_,l=l*g+u*o,c=c*g+m*o,h=h*g+f*o,d=d*g+v*o}else{l=l*g+u*o,c=c*g+m*o,h=h*g+f*o,d=d*g+v*o;let y=1/Math.sqrt(l*l+c*c+h*h+d*d);l*=y,c*=y,h*=y,d*=y}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=d}static multiplyQuaternionsFlat(t,e,n,s,r,a){let o=n[s],l=n[s+1],c=n[s+2],h=n[s+3],d=r[a],u=r[a+1],m=r[a+2],f=r[a+3];return t[e]=o*f+h*d+l*m-c*u,t[e+1]=l*f+h*u+c*d-o*m,t[e+2]=c*f+h*m+o*u-l*d,t[e+3]=h*f-o*d-l*u-c*m,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,n,s){return this._x=t,this._y=e,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let n=t._x,s=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(s/2),d=o(r/2),u=l(n/2),m=l(s/2),f=l(r/2);switch(a){case"XYZ":this._x=u*h*d+c*m*f,this._y=c*m*d-u*h*f,this._z=c*h*f+u*m*d,this._w=c*h*d-u*m*f;break;case"YXZ":this._x=u*h*d+c*m*f,this._y=c*m*d-u*h*f,this._z=c*h*f-u*m*d,this._w=c*h*d+u*m*f;break;case"ZXY":this._x=u*h*d-c*m*f,this._y=c*m*d+u*h*f,this._z=c*h*f+u*m*d,this._w=c*h*d-u*m*f;break;case"ZYX":this._x=u*h*d-c*m*f,this._y=c*m*d+u*h*f,this._z=c*h*f-u*m*d,this._w=c*h*d+u*m*f;break;case"YZX":this._x=u*h*d+c*m*f,this._y=c*m*d+u*h*f,this._z=c*h*f-u*m*d,this._w=c*h*d-u*m*f;break;case"XZY":this._x=u*h*d-c*m*f,this._y=c*m*d-u*h*f,this._z=c*h*f+u*m*d,this._w=c*h*d+u*m*f;break;default:Yt("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let n=e/2,s=Math.sin(n);return this._x=t.x*s,this._y=t.y*s,this._z=t.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,n=e[0],s=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],d=e[10],u=n+o+d;if(u>0){let m=.5/Math.sqrt(u+1);this._w=.25/m,this._x=(h-l)*m,this._y=(r-c)*m,this._z=(a-s)*m}else if(n>o&&n>d){let m=2*Math.sqrt(1+n-o-d);this._w=(h-l)/m,this._x=.25*m,this._y=(s+a)/m,this._z=(r+c)/m}else if(o>d){let m=2*Math.sqrt(1+o-n-d);this._w=(r-c)/m,this._x=(s+a)/m,this._y=.25*m,this._z=(l+h)/m}else{let m=2*Math.sqrt(1+d-n-o);this._w=(a-s)/m,this._x=(r+c)/m,this._y=(l+h)/m,this._z=.25*m}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let n=t.dot(e)+1;return n<1e-8?(n=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=n):(this._x=0,this._y=-t.z,this._z=t.y,this._w=n)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=n),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(he(this.dot(t),-1,1)))}rotateTowards(t,e){let n=this.angleTo(t);if(n===0)return this;let s=Math.min(1,e/n);return this.slerp(t,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=n*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-s*o,this._w=a*h-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(t,e){let n=t._x,s=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(n=-n,s=-s,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+n*e,this._y=this._y*l+s*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,n){return this.copy(t).slerp(e,n)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(t),s*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},au=class au{constructor(t=0,e=0,n=0){this.x=t,this.y=e,this.z=n}set(t,e,n){return n===void 0&&(n=this.z),this.x=t,this.y=e,this.z=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(ld.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(ld.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[3]*n+r[6]*s,this.y=r[1]*e+r[4]*n+r[7]*s,this.z=r[2]*e+r[5]*n+r[8]*s,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=t.elements,a=1/(r[3]*e+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*e+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*e+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*e+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(t){let e=this.x,n=this.y,s=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*s-o*n),h=2*(o*e-r*s),d=2*(r*n-a*e);return this.x=e+l*c+a*d-o*h,this.y=n+l*h+o*c-r*d,this.z=s+l*d+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,n=this.y,s=this.z,r=t.elements;return this.x=r[0]*e+r[4]*n+r[8]*s,this.y=r[1]*e+r[5]*n+r[9]*s,this.z=r[2]*e+r[6]*n+r[10]*s,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=he(this.x,t.x,e.x),this.y=he(this.y,t.y,e.y),this.z=he(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=he(this.x,t,e),this.y=he(this.y,t,e),this.z=he(this.z,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(he(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let n=t.x,s=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let n=t.dot(this)/e;return this.copy(t).multiplyScalar(n)}projectOnPlane(t){return Wc.copy(this).projectOnVector(t),this.sub(Wc)}reflect(t){return this.sub(Wc.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let n=this.dot(t)/e;return Math.acos(he(n,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,n=this.y-t.y,s=this.z-t.z;return e*e+n*n+s*s}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,n){let s=Math.sin(e)*t;return this.x=s*Math.sin(n),this.y=Math.cos(e)*t,this.z=s*Math.cos(n),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,n){return this.x=t*Math.sin(e),this.y=n,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),n=this.setFromMatrixColumn(t,1).length(),s=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=n,this.z=s,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,n=Math.sqrt(1-e*e);return this.x=n*Math.cos(t),this.y=e,this.z=n*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};au.prototype.isVector3=!0;var E=au,Wc=new E,ld=new Be,ou=class ou{constructor(t,e,n,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c)}set(t,e,n,s,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=s,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],this}extractBasis(t,e,n){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],d=n[7],u=n[2],m=n[5],f=n[8],v=s[0],p=s[3],g=s[6],y=s[1],_=s[4],b=s[7],T=s[2],S=s[5],x=s[8];return r[0]=a*v+o*y+l*T,r[3]=a*p+o*_+l*S,r[6]=a*g+o*b+l*x,r[1]=c*v+h*y+d*T,r[4]=c*p+h*_+d*S,r[7]=c*g+h*b+d*x,r[2]=u*v+m*y+f*T,r[5]=u*p+m*_+f*S,r[8]=u*g+m*b+f*x,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-n*r*h+n*o*l+s*r*c-s*a*l}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],d=h*a-o*c,u=o*l-h*r,m=c*r-a*l,f=e*d+n*u+s*m;if(f===0)return this.set(0,0,0,0,0,0,0,0,0);let v=1/f;return t[0]=d*v,t[1]=(s*c-h*n)*v,t[2]=(o*n-s*a)*v,t[3]=u*v,t[4]=(h*e-s*l)*v,t[5]=(s*r-o*e)*v,t[6]=m*v,t[7]=(n*l-c*e)*v,t[8]=(a*e-n*r)*v,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,n,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+t,-s*c,s*l,-s*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return xi("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Xc.makeScale(t,e)),this}rotate(t){return xi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Xc.makeRotation(-t)),this}translate(t,e){return xi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Xc.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,n,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<9;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<9;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t}clone(){return new this.constructor().fromArray(this.elements)}};ou.prototype.isMatrix3=!0;var Jt=ou,Xc=new Jt,cd=new Jt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),hd=new Jt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Vm(){let i={enabled:!0,workingColorSpace:Hr,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===be&&(s.r=Fi(s.r),s.g=Fi(s.g),s.b=Fi(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===be&&(s.r=$s(s.r),s.g=$s(s.g),s.b=$s(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===ai?Wr:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[Hr]:{primaries:t,whitePoint:n,transfer:Wr,toXYZ:cd,fromXYZ:hd,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:on},outputColorSpaceConfig:{drawingBufferColorSpace:on}},[on]:{primaries:t,whitePoint:n,transfer:be,toXYZ:cd,fromXYZ:hd,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:on}}}),i}var fe=Vm();function Fi(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function $s(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var Ds,Oo=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let n;if(t instanceof HTMLCanvasElement)n=t;else{Ds===void 0&&(Ds=js("canvas")),Ds.width=t.width,Ds.height=t.height;let s=Ds.getContext("2d");t instanceof ImageData?s.putImageData(t,0,0):s.drawImage(t,0,0,t.width,t.height),n=Ds}return n.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=js("canvas");e.width=t.width,e.height=t.height;let n=e.getContext("2d");n.drawImage(t,0,0,t.width,t.height);let s=n.getImageData(0,0,t.width,t.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Fi(r[a]/255)*255;return n.putImageData(s,0,0),e}else if(t.data){let e=t.data.slice(0);for(let n=0;n<e.length;n++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[n]=Math.floor(Fi(e[n]/255)*255):e[n]=Fi(e[n]);return{data:e,width:t.width,height:t.height}}else return Yt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Gm=0,tr=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Gm++}),this.uuid=fr(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(qc(s[a].image)):r.push(qc(s[a]))}else r=qc(s);n.url=r}return e||(t.images[this.uuid]=n),n}};function qc(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Oo.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(Yt("Texture: Unable to serialize Texture."),{})}var Hm=0,Yc=new E,tn=class i extends yi{constructor(t=i.DEFAULT_IMAGE,e=i.DEFAULT_MAPPING,n=Hn,s=Hn,r=ze,a=mn,o=Sn,l=gn,c=i.DEFAULT_ANISOTROPY,h=ai){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Hm++}),this.uuid=fr(),this.name="",this.source=new tr(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new Rt(0,0),this.repeat=new Rt(1,1),this.center=new Rt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Jt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Yc).x}get height(){return this.source.getSize(Yc).y}get depth(){return this.source.getSize(Yc).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let n=t[e];if(n===void 0){Yt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Yt(`Texture.setValues(): property '${e}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),e||(t.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==kh)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case En:t.x=t.x-Math.floor(t.x);break;case Hn:t.x=t.x<0?0:1;break;case No:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case En:t.y=t.y-Math.floor(t.y);break;case Hn:t.y=t.y<0?0:1;break;case No:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};tn.DEFAULT_IMAGE=null;tn.DEFAULT_MAPPING=kh;tn.DEFAULT_ANISOTROPY=1;var lu=class lu{constructor(t=0,e=0,n=0,s=1){this.x=t,this.y=e,this.z=n,this.w=s}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,n,s){return this.x=t,this.y=e,this.z=n,this.w=s,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,n=this.y,s=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*e+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*e+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*e+a[7]*n+a[11]*s+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=he(t.w,-1,1);this.w=2*Math.acos(e);let n=Math.sqrt(1-e*e);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/n,this.y=t.y/n,this.z=t.z/n),this}setAxisAngleFromRotationMatrix(t){let e,n,s,r,l=t.elements,c=l[0],h=l[4],d=l[8],u=l[1],m=l[5],f=l[9],v=l[2],p=l[6],g=l[10];if(Math.abs(h-u)<.01&&Math.abs(d-v)<.01&&Math.abs(f-p)<.01){if(Math.abs(h+u)<.1&&Math.abs(d+v)<.1&&Math.abs(f+p)<.1&&Math.abs(c+m+g-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let _=(c+1)/2,b=(m+1)/2,T=(g+1)/2,S=(h+u)/4,x=(d+v)/4,M=(f+p)/4;return _>b&&_>T?_<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(_),s=S/n,r=x/n):b>T?b<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(b),n=S/s,r=M/s):T<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(T),n=x/r,s=M/r),this.set(n,s,r,e),this}let y=Math.sqrt((p-f)*(p-f)+(d-v)*(d-v)+(u-h)*(u-h));return Math.abs(y)<.001&&(y=1),this.x=(p-f)/y,this.y=(d-v)/y,this.z=(u-h)/y,this.w=Math.acos((c+m+g-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=he(this.x,t.x,e.x),this.y=he(this.y,t.y,e.y),this.z=he(this.z,t.z,e.z),this.w=he(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=he(this.x,t,e),this.y=he(this.y,t,e),this.z=he(this.z,t,e),this.w=he(this.w,t,e),this}clampLength(t,e){let n=this.length();return this.divideScalar(n||1).multiplyScalar(he(n,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,n){return this.x=t.x+(e.x-t.x)*n,this.y=t.y+(e.y-t.y)*n,this.z=t.z+(e.z-t.z)*n,this.w=t.w+(e.w-t.w)*n,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};lu.prototype.isVector4=!0;var Pe=lu,ko=class extends yi{constructor(t=1,e=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:ze,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=n.depth,this.scissor=new Pe(0,0,t,e),this.scissorTest=!1,this.viewport=new Pe(0,0,t,e),this.textures=[];let s=n.count;for(let r=0;r<s;r++)this.textures[r]=new tn({width:t,height:e,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:ze,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,n=1){if(this.width!==t||this.height!==e||this.depth!==n){this.width=t,this.height=e,this.depth=n;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=t,l.height=e,l.depth=n,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=t,s.image.height=e,s.image.depth=n),this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,n=t.textures.length;e<n;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let s=Object.assign({},t.textures[e].image);this.textures[e].source=new tr(s)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},bn=class extends ko{constructor(t=1,e=1,n={}){super(t,e,n),this.isWebGLRenderTarget=!0}},fs=class extends tn{constructor(t=null,e=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=De,this.minFilter=De,this.wrapR=Hn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var Bo=class extends tn{constructor(t=null,e=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:n,depth:s},this.magFilter=De,this.minFilter=De,this.wrapR=Hn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}};var cl=class cl{constructor(t,e,n,s,r,a,o,l,c,h,d,u,m,f,v,p){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,n,s,r,a,o,l,c,h,d,u,m,f,v,p)}set(t,e,n,s,r,a,o,l,c,h,d,u,m,f,v,p){let g=this.elements;return g[0]=t,g[4]=e,g[8]=n,g[12]=s,g[1]=r,g[5]=a,g[9]=o,g[13]=l,g[2]=c,g[6]=h,g[10]=d,g[14]=u,g[3]=m,g[7]=f,g[11]=v,g[15]=p,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new cl().fromArray(this.elements)}copy(t){let e=this.elements,n=t.elements;return e[0]=n[0],e[1]=n[1],e[2]=n[2],e[3]=n[3],e[4]=n[4],e[5]=n[5],e[6]=n[6],e[7]=n[7],e[8]=n[8],e[9]=n[9],e[10]=n[10],e[11]=n[11],e[12]=n[12],e[13]=n[13],e[14]=n[14],e[15]=n[15],this}copyPosition(t){let e=this.elements,n=t.elements;return e[12]=n[12],e[13]=n[13],e[14]=n[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,n){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),n.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(t,e,n){return this.set(t.x,e.x,n.x,0,t.y,e.y,n.y,0,t.z,e.z,n.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,n=t.elements,s=1/Ns.setFromMatrixColumn(t,0).length(),r=1/Ns.setFromMatrixColumn(t,1).length(),a=1/Ns.setFromMatrixColumn(t,2).length();return e[0]=n[0]*s,e[1]=n[1]*s,e[2]=n[2]*s,e[3]=0,e[4]=n[4]*r,e[5]=n[5]*r,e[6]=n[6]*r,e[7]=0,e[8]=n[8]*a,e[9]=n[9]*a,e[10]=n[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,n=t.x,s=t.y,r=t.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),d=Math.sin(r);if(t.order==="XYZ"){let u=a*h,m=a*d,f=o*h,v=o*d;e[0]=l*h,e[4]=-l*d,e[8]=c,e[1]=m+f*c,e[5]=u-v*c,e[9]=-o*l,e[2]=v-u*c,e[6]=f+m*c,e[10]=a*l}else if(t.order==="YXZ"){let u=l*h,m=l*d,f=c*h,v=c*d;e[0]=u+v*o,e[4]=f*o-m,e[8]=a*c,e[1]=a*d,e[5]=a*h,e[9]=-o,e[2]=m*o-f,e[6]=v+u*o,e[10]=a*l}else if(t.order==="ZXY"){let u=l*h,m=l*d,f=c*h,v=c*d;e[0]=u-v*o,e[4]=-a*d,e[8]=f+m*o,e[1]=m+f*o,e[5]=a*h,e[9]=v-u*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let u=a*h,m=a*d,f=o*h,v=o*d;e[0]=l*h,e[4]=f*c-m,e[8]=u*c+v,e[1]=l*d,e[5]=v*c+u,e[9]=m*c-f,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let u=a*l,m=a*c,f=o*l,v=o*c;e[0]=l*h,e[4]=v-u*d,e[8]=f*d+m,e[1]=d,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=m*d+f,e[10]=u-v*d}else if(t.order==="XZY"){let u=a*l,m=a*c,f=o*l,v=o*c;e[0]=l*h,e[4]=-d,e[8]=c*h,e[1]=u*d+v,e[5]=a*h,e[9]=m*d-f,e[2]=f*d-m,e[6]=o*h,e[10]=v*d+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Wm,t,Xm)}lookAt(t,e,n){let s=this.elements;return Dn.subVectors(t,e),Dn.lengthSq()===0&&(Dn.z=1),Dn.normalize(),qi.crossVectors(n,Dn),qi.lengthSq()===0&&(Math.abs(n.z)===1?Dn.x+=1e-4:Dn.z+=1e-4,Dn.normalize(),qi.crossVectors(n,Dn)),qi.normalize(),Ya.crossVectors(Dn,qi),s[0]=qi.x,s[4]=Ya.x,s[8]=Dn.x,s[1]=qi.y,s[5]=Ya.y,s[9]=Dn.y,s[2]=qi.z,s[6]=Ya.z,s[10]=Dn.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let n=t.elements,s=e.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],d=n[5],u=n[9],m=n[13],f=n[2],v=n[6],p=n[10],g=n[14],y=n[3],_=n[7],b=n[11],T=n[15],S=s[0],x=s[4],M=s[8],P=s[12],R=s[1],C=s[5],N=s[9],L=s[13],k=s[2],W=s[6],j=s[10],G=s[14],it=s[3],Z=s[7],B=s[11],O=s[15];return r[0]=a*S+o*R+l*k+c*it,r[4]=a*x+o*C+l*W+c*Z,r[8]=a*M+o*N+l*j+c*B,r[12]=a*P+o*L+l*G+c*O,r[1]=h*S+d*R+u*k+m*it,r[5]=h*x+d*C+u*W+m*Z,r[9]=h*M+d*N+u*j+m*B,r[13]=h*P+d*L+u*G+m*O,r[2]=f*S+v*R+p*k+g*it,r[6]=f*x+v*C+p*W+g*Z,r[10]=f*M+v*N+p*j+g*B,r[14]=f*P+v*L+p*G+g*O,r[3]=y*S+_*R+b*k+T*it,r[7]=y*x+_*C+b*W+T*Z,r[11]=y*M+_*N+b*j+T*B,r[15]=y*P+_*L+b*G+T*O,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],d=t[6],u=t[10],m=t[14],f=t[3],v=t[7],p=t[11],g=t[15],y=l*m-c*u,_=o*m-c*d,b=o*u-l*d,T=a*m-c*h,S=a*u-l*h,x=a*d-o*h;return e*(v*y-p*_+g*b)-n*(f*y-p*T+g*S)+s*(f*_-v*T+g*x)-r*(f*b-v*S+p*x)}determinantAffine(){let t=this.elements,e=t[0],n=t[4],s=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-n*(r*h-o*l)+s*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,n){let s=this.elements;return t.isVector3?(s[12]=t.x,s[13]=t.y,s[14]=t.z):(s[12]=t,s[13]=e,s[14]=n),this}invert(){let t=this.elements,e=t[0],n=t[1],s=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],d=t[9],u=t[10],m=t[11],f=t[12],v=t[13],p=t[14],g=t[15],y=e*o-n*a,_=e*l-s*a,b=e*c-r*a,T=n*l-s*o,S=n*c-r*o,x=s*c-r*l,M=h*v-d*f,P=h*p-u*f,R=h*g-m*f,C=d*p-u*v,N=d*g-m*v,L=u*g-m*p,k=y*L-_*N+b*C+T*R-S*P+x*M;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let W=1/k;return t[0]=(o*L-l*N+c*C)*W,t[1]=(s*N-n*L-r*C)*W,t[2]=(v*x-p*S+g*T)*W,t[3]=(u*S-d*x-m*T)*W,t[4]=(l*R-a*L-c*P)*W,t[5]=(e*L-s*R+r*P)*W,t[6]=(p*b-f*x-g*_)*W,t[7]=(h*x-u*b+m*_)*W,t[8]=(a*N-o*R+c*M)*W,t[9]=(n*R-e*N-r*M)*W,t[10]=(f*S-v*b+g*y)*W,t[11]=(d*b-h*S-m*y)*W,t[12]=(o*P-a*C-l*M)*W,t[13]=(e*C-n*P+s*M)*W,t[14]=(v*_-f*T-p*y)*W,t[15]=(h*T-d*_+u*y)*W,this}scale(t){let e=this.elements,n=t.x,s=t.y,r=t.z;return e[0]*=n,e[4]*=s,e[8]*=r,e[1]*=n,e[5]*=s,e[9]*=r,e[2]*=n,e[6]*=s,e[10]*=r,e[3]*=n,e[7]*=s,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],n=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],s=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,n,s))}makeTranslation(t,e,n){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,n,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),n=Math.sin(t);return this.set(1,0,0,0,0,e,-n,0,0,n,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,0,n,0,0,1,0,0,-n,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),n=Math.sin(t);return this.set(e,-n,0,0,n,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let n=Math.cos(e),s=Math.sin(e),r=1-n,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+n,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(t,e,n){return this.set(t,0,0,0,0,e,0,0,0,0,n,0,0,0,0,1),this}makeShear(t,e,n,s,r,a){return this.set(1,n,r,0,t,1,a,0,e,s,1,0,0,0,0,1),this}compose(t,e,n){let s=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,d=o+o,u=r*c,m=r*h,f=r*d,v=a*h,p=a*d,g=o*d,y=l*c,_=l*h,b=l*d,T=n.x,S=n.y,x=n.z;return s[0]=(1-(v+g))*T,s[1]=(m+b)*T,s[2]=(f-_)*T,s[3]=0,s[4]=(m-b)*S,s[5]=(1-(u+g))*S,s[6]=(p+y)*S,s[7]=0,s[8]=(f+_)*x,s[9]=(p-y)*x,s[10]=(1-(u+v))*x,s[11]=0,s[12]=t.x,s[13]=t.y,s[14]=t.z,s[15]=1,this}decompose(t,e,n){let s=this.elements;t.x=s[12],t.y=s[13],t.z=s[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),e.identity(),this;let a=Ns.set(s[0],s[1],s[2]).length(),o=Ns.set(s[4],s[5],s[6]).length(),l=Ns.set(s[8],s[9],s[10]).length();r<0&&(a=-a),Qn.copy(this);let c=1/a,h=1/o,d=1/l;return Qn.elements[0]*=c,Qn.elements[1]*=c,Qn.elements[2]*=c,Qn.elements[4]*=h,Qn.elements[5]*=h,Qn.elements[6]*=h,Qn.elements[8]*=d,Qn.elements[9]*=d,Qn.elements[10]*=d,e.setFromRotationMatrix(Qn),n.x=a,n.y=o,n.z=l,this}makePerspective(t,e,n,s,r,a,o=Wn,l=!1){let c=this.elements,h=2*r/(e-t),d=2*r/(n-s),u=(e+t)/(e-t),m=(n+s)/(n-s),f,v;if(l)f=r/(a-r),v=a*r/(a-r);else if(o===Wn)f=-(a+r)/(a-r),v=-2*a*r/(a-r);else if(o===Ks)f=-a/(a-r),v=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=d,c[9]=m,c[13]=0,c[2]=0,c[6]=0,c[10]=f,c[14]=v,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,n,s,r,a,o=Wn,l=!1){let c=this.elements,h=2/(e-t),d=2/(n-s),u=-(e+t)/(e-t),m=-(n+s)/(n-s),f,v;if(l)f=1/(a-r),v=a/(a-r);else if(o===Wn)f=-2/(a-r),v=-(a+r)/(a-r);else if(o===Ks)f=-1/(a-r),v=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=d,c[9]=0,c[13]=m,c[2]=0,c[6]=0,c[10]=f,c[14]=v,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,n=t.elements;for(let s=0;s<16;s++)if(e[s]!==n[s])return!1;return!0}fromArray(t,e=0){for(let n=0;n<16;n++)this.elements[n]=t[n+e];return this}toArray(t=[],e=0){let n=this.elements;return t[e]=n[0],t[e+1]=n[1],t[e+2]=n[2],t[e+3]=n[3],t[e+4]=n[4],t[e+5]=n[5],t[e+6]=n[6],t[e+7]=n[7],t[e+8]=n[8],t[e+9]=n[9],t[e+10]=n[10],t[e+11]=n[11],t[e+12]=n[12],t[e+13]=n[13],t[e+14]=n[14],t[e+15]=n[15],t}};cl.prototype.isMatrix4=!0;var jt=cl,Ns=new E,Qn=new jt,Wm=new E(0,0,0),Xm=new E(1,1,1),qi=new E,Ya=new E,Dn=new E,ud=new jt,dd=new Be,Fn=class i{constructor(t=0,e=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=n,this._order=s}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,n,s=this._order){return this._x=t,this._y=e,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,n=!0){let s=t.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],d=s[2],u=s[6],m=s[10];switch(e){case"XYZ":this._y=Math.asin(he(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,m),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-he(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,m),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-d,r),this._z=0);break;case"ZXY":this._x=Math.asin(he(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-d,m),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-he(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(u,m),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(he(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-d,r)):(this._x=0,this._y=Math.atan2(o,m));break;case"XZY":this._z=Math.asin(-he(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,m),this._y=0);break;default:Yt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,n===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,n){return ud.makeRotationFromQuaternion(t),this.setFromRotationMatrix(ud,e,n)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return dd.setFromEuler(this),this.setFromQuaternion(dd,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Fn.DEFAULT_ORDER="XYZ";var Xr=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},qm=0,fd=new E,Fs=new Be,Pi=new jt,$a=new E,Dr=new E,Ym=new E,$m=new Be,pd=new E(1,0,0),md=new E(0,1,0),gd=new E(0,0,1),xd={type:"added"},Zm={type:"removed"},Us={type:"childadded",child:null},$c={type:"childremoved",child:null},Zc=!0,Jc=!0,He=class i extends yi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:qm++}),this.uuid=fr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let t=new E,e=new Fn,n=new Be,s=new E(1,1,1);function r(){n.setFromEuler(e,!1)}function a(){e.setFromQuaternion(n,void 0,!1)}e._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new jt},normalMatrix:{value:new Jt}}),this.matrix=new jt,this.matrixWorld=new jt,this.matrixAutoUpdate=Zc,this.matrixWorldAutoUpdate=Jc,this.matrixWorldNeedsUpdate=!1,this.layers=new Xr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Fs.setFromAxisAngle(t,e),this.quaternion.multiply(Fs),this}rotateOnWorldAxis(t,e){return Fs.setFromAxisAngle(t,e),this.quaternion.premultiply(Fs),this}rotateX(t){return this.rotateOnAxis(pd,t)}rotateY(t){return this.rotateOnAxis(md,t)}rotateZ(t){return this.rotateOnAxis(gd,t)}translateOnAxis(t,e){return fd.copy(t).applyQuaternion(this.quaternion),this.position.add(fd.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(pd,t)}translateY(t){return this.translateOnAxis(md,t)}translateZ(t){return this.translateOnAxis(gd,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Pi.copy(this.matrixWorld).invert())}lookAt(t,e,n){t.isVector3?$a.copy(t):$a.set(t,e,n);let s=this.parent;this.updateWorldMatrix(!0,!1),Dr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Pi.lookAt(Dr,$a,this.up):Pi.lookAt($a,Dr,this.up),this.quaternion.setFromRotationMatrix(Pi),s&&(Pi.extractRotation(s.matrixWorld),Fs.setFromRotationMatrix(Pi),this.quaternion.premultiply(Fs.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(qt("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(xd),Us.child=t,this.dispatchEvent(Us),Us.child=null):qt("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Zm),$c.child=t,this.dispatchEvent($c),$c.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Pi.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Pi.multiply(t.parent.matrixWorld)),t.applyMatrix4(Pi),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(xd),Us.child=t,this.dispatchEvent(Us),Us.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let n=0,s=this.children.length;n<s;n++){let a=this.children[n].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,n=[]){this[t]===e&&n.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(t,e,n);return n}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Dr,t,Ym),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Dr,$m,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,n=t.y,s=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*n-r[8]*s,r[13]+=n-r[1]*e-r[5]*n-r[9]*s,r[14]+=s-r[2]*e-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let n=0,s=e.length;n<s;n++)e[n].updateMatrixWorld(t)}updateWorldMatrix(t,e,n=!1){let s=this.parent;if(t===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,n)}return n}toJSON(t){let e=t===void 0||typeof t=="string",n={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(t))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(t),s.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let d=l[c];r(t.shapes,d)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));s.material=o}else s.material=r(t.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),d=a(t.shapes),u=a(t.skeletons),m=a(t.animations),f=a(t.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),d.length>0&&(n.shapes=d),u.length>0&&(n.skeletons=u),m.length>0&&(n.animations=m),f.length>0&&(n.nodes=f)}return n.object=s,n;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let n=0;n<t.children.length;n++){let s=t.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return xi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Zc}static set DEFAULT_MATRIX_AUTO_UPDATE(t){xi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Zc=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return xi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Jc}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){xi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Jc=t}};He.DEFAULT_UP=new E(0,1,0);var Qe=class extends He{constructor(){super(),this.isGroup=!0,this.type="Group"}},Jm={type:"move"},er=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Qe,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Qe,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new E,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new E),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Qe,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new E,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new E,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let n of t.hand.values())this._getHandJoint(e,n)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,n){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let v of t.hand.values()){let p=e.getJointPose(v,n),g=this._getHandJoint(c,v);p!==null&&(g.matrix.fromArray(p.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=p.radius),g.visible=p!==null}let h=c.joints["index-finger-tip"],d=c.joints["thumb-tip"],u=h.position.distanceTo(d.position),m=.02,f=.005;c.inputState.pinching&&u>m+f?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&u<=m-f&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(s=e.getPose(t.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Jm)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let n=new Qe;n.matrixAutoUpdate=!1,n.visible=!1,t.joints[e.jointName]=n,t.add(n)}return t.joints[e.jointName]}},Cf={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},ti={h:0,s:0,l:0},ls={h:0,s:0,l:0};function Kc(i,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?i+(t-i)*6*e:e<1/2?t:e<2/3?i+(t-i)*6*(2/3-e):i}var Gt=class{constructor(t,e,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,n)}set(t,e,n){if(e===void 0&&n===void 0){let s=t;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(t,e,n);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=on){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,fe.colorSpaceToWorking(this,e),this}setRGB(t,e,n,s=fe.workingColorSpace){return this.r=t,this.g=e,this.b=n,fe.colorSpaceToWorking(this,s),this}setHSL(t,e,n,s=fe.workingColorSpace){if(t=km(t,1),e=he(e,0,1),n=he(n,0,1),e===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+e):n+e-n*e,a=2*n-r;this.r=Kc(a,r,t+1/3),this.g=Kc(a,r,t),this.b=Kc(a,r,t-1/3)}return fe.colorSpaceToWorking(this,s),this}setStyle(t,e=on){function n(r){r!==void 0&&parseFloat(r)<1&&Yt("Color: Alpha component of "+t+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Yt("Color: Unknown color model "+t)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Yt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=on){let n=Cf[t.toLowerCase()];return n!==void 0?this.setHex(n,e):Yt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Fi(t.r),this.g=Fi(t.g),this.b=Fi(t.b),this}copyLinearToSRGB(t){return this.r=$s(t.r),this.g=$s(t.g),this.b=$s(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=on){return fe.workingToColorSpace(pn.copy(this),t),Math.round(he(pn.r*255,0,255))*65536+Math.round(he(pn.g*255,0,255))*256+Math.round(he(pn.b*255,0,255))}getHexString(t=on){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=fe.workingColorSpace){fe.workingToColorSpace(pn.copy(this),e);let n=pn.r,s=pn.g,r=pn.b,a=Math.max(n,s,r),o=Math.min(n,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let d=a-o;switch(c=h<=.5?d/(a+o):d/(2-a-o),a){case n:l=(s-r)/d+(s<r?6:0);break;case s:l=(r-n)/d+2;break;case r:l=(n-s)/d+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=fe.workingColorSpace){return fe.workingToColorSpace(pn.copy(this),e),t.r=pn.r,t.g=pn.g,t.b=pn.b,t}getStyle(t=on){fe.workingToColorSpace(pn.copy(this),t);let e=pn.r,n=pn.g,s=pn.b;return t!==on?`color(${t} ${e.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(t,e,n){return this.getHSL(ti),this.setHSL(ti.h+t,ti.s+e,ti.l+n)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,n){return this.r=t.r+(e.r-t.r)*n,this.g=t.g+(e.g-t.g)*n,this.b=t.b+(e.b-t.b)*n,this}lerpHSL(t,e){this.getHSL(ti),t.getHSL(ls),ti.s===0&&(ti.h=ls.h),ls.s===0&&(ls.h=ti.h);let n=Hc(ti.h,ls.h,e),s=Hc(ti.s,ls.s,e),r=Hc(ti.l,ls.l,e);return this.setHSL(n,s,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,n=this.g,s=this.b,r=t.elements;return this.r=r[0]*e+r[3]*n+r[6]*s,this.g=r[1]*e+r[4]*n+r[7]*s,this.b=r[2]*e+r[5]*n+r[8]*s,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},pn=new Gt;Gt.NAMES=Cf;var ps=class extends He{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Fn,this.environmentIntensity=1,this.environmentRotation=new Fn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},ei=new E,Ii=new E,jc=new E,Li=new E,Os=new E,ks=new E,vd=new E,Qc=new E,th=new E,eh=new E,nh=new Pe,ih=new Pe,sh=new Pe,qr=class i{constructor(t=new E,e=new E,n=new E){this.a=t,this.b=e,this.c=n}static getNormal(t,e,n,s){s.subVectors(n,e),ei.subVectors(t,e),s.cross(ei);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(t,e,n,s,r){ei.subVectors(s,e),Ii.subVectors(n,e),jc.subVectors(t,e);let a=ei.dot(ei),o=ei.dot(Ii),l=ei.dot(jc),c=Ii.dot(Ii),h=Ii.dot(jc),d=a*c-o*o;if(d===0)return r.set(0,0,0),null;let u=1/d,m=(c*l-o*h)*u,f=(a*h-o*l)*u;return r.set(1-m-f,f,m)}static containsPoint(t,e,n,s){return this.getBarycoord(t,e,n,s,Li)===null?!1:Li.x>=0&&Li.y>=0&&Li.x+Li.y<=1}static getInterpolation(t,e,n,s,r,a,o,l){return this.getBarycoord(t,e,n,s,Li)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Li.x),l.addScaledVector(a,Li.y),l.addScaledVector(o,Li.z),l)}static getInterpolatedAttribute(t,e,n,s,r,a){return nh.setScalar(0),ih.setScalar(0),sh.setScalar(0),nh.fromBufferAttribute(t,e),ih.fromBufferAttribute(t,n),sh.fromBufferAttribute(t,s),a.setScalar(0),a.addScaledVector(nh,r.x),a.addScaledVector(ih,r.y),a.addScaledVector(sh,r.z),a}static isFrontFacing(t,e,n,s){return ei.subVectors(n,e),Ii.subVectors(t,e),ei.cross(Ii).dot(s)<0}set(t,e,n){return this.a.copy(t),this.b.copy(e),this.c.copy(n),this}setFromPointsAndIndices(t,e,n,s){return this.a.copy(t[e]),this.b.copy(t[n]),this.c.copy(t[s]),this}setFromAttributeAndIndices(t,e,n,s){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,n),this.c.fromBufferAttribute(t,s),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return ei.subVectors(this.c,this.b),Ii.subVectors(this.a,this.b),ei.cross(Ii).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return i.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return i.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,n,s,r){return i.getInterpolation(t,this.a,this.b,this.c,e,n,s,r)}containsPoint(t){return i.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return i.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let n=this.a,s=this.b,r=this.c,a,o;Os.subVectors(s,n),ks.subVectors(r,n),Qc.subVectors(t,n);let l=Os.dot(Qc),c=ks.dot(Qc);if(l<=0&&c<=0)return e.copy(n);th.subVectors(t,s);let h=Os.dot(th),d=ks.dot(th);if(h>=0&&d<=h)return e.copy(s);let u=l*d-h*c;if(u<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(n).addScaledVector(Os,a);eh.subVectors(t,r);let m=Os.dot(eh),f=ks.dot(eh);if(f>=0&&m<=f)return e.copy(r);let v=m*c-l*f;if(v<=0&&c>=0&&f<=0)return o=c/(c-f),e.copy(n).addScaledVector(ks,o);let p=h*f-m*d;if(p<=0&&d-h>=0&&m-f>=0)return vd.subVectors(r,s),o=(d-h)/(d-h+(m-f)),e.copy(s).addScaledVector(vd,o);let g=1/(p+v+u);return a=v*g,o=u*g,e.copy(n).addScaledVector(Os,a).addScaledVector(ks,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},_i=class{constructor(t=new E(1/0,1/0,1/0),e=new E(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e+=3)this.expandByPoint(ni.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,n=t.count;e<n;e++)this.expandByPoint(ni.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,n=t.length;e<n;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let n=ni.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(n),this.max.copy(t).add(n),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let n=t.geometry;if(n!==void 0){let r=n.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,ni):ni.fromBufferAttribute(r,a),ni.applyMatrix4(t.matrixWorld),this.expandByPoint(ni);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Za.copy(t.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Za.copy(n.boundingBox)),Za.applyMatrix4(t.matrixWorld),this.union(Za)}let s=t.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return t.isEmpty()?!1:(this.clampPoint(t.center,ni),ni.distanceToSquared(t.center)<=t.radius*t.radius)}intersectsPlane(t){let e,n;return t.normal.x>0?(e=t.normal.x*this.min.x,n=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,n=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,n+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,n+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,n+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,n+=t.normal.z*this.min.z),e<=-t.constant&&n>=-t.constant}intersectsTriangle(t){if(this.isEmpty()||(this.getCenter(Nr),Ja.subVectors(this.max,Nr),Bs.subVectors(t.a,Nr),zs.subVectors(t.b,Nr),Vs.subVectors(t.c,Nr),!rh(Km,Bs,zs,Vs,Ja)))return!1;Yi.subVectors(zs,Bs),$i.subVectors(Vs,zs),cs.subVectors(Bs,Vs);let e=[0,-Yi.z,Yi.y,0,-$i.z,$i.y,0,-cs.z,cs.y,Yi.z,0,-Yi.x,$i.z,0,-$i.x,cs.z,0,-cs.x,-Yi.y,Yi.x,0,-$i.y,$i.x,0,-cs.y,cs.x,0];return rh(e,Bs,zs,Vs,Ja)?(Ka.crossVectors(Yi,$i),e=[Ka.x,Ka.y,Ka.z],rh(e,Bs,zs,Vs,Ja)):!1}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,ni).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(ni).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(Di[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Di[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Di[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Di[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Di[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Di[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Di[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Di[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Di),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},Di=[new E,new E,new E,new E,new E,new E,new E,new E],ni=new E,Za=new _i,Bs=new E,zs=new E,Vs=new E,Yi=new E,$i=new E,cs=new E,Nr=new E,Ja=new E,Ka=new E,hs=new E,Km=[1,0,0,0,1,0,0,0,1];function rh(i,t,e,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){hs.fromArray(i,r);let o=s.x*Math.abs(hs.x)+s.y*Math.abs(hs.y)+s.z*Math.abs(hs.z),l=t.dot(hs),c=e.dot(hs),h=n.dot(hs);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var Ge=new E,ja=new Rt,jm=0,Bt=class extends yi{constructor(t,e,n=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:jm++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=n,this.usage=wf,this.updateRanges=[],this.gpuType=Mn,this.version=0,this._normalizationScale=t!==void 0?Qh(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,n){t*=this.itemSize,n*=e.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[t+s]=e.array[n+s];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,n=this.count;e<n;e++)ja.fromBufferAttribute(this,e),ja.applyMatrix3(t),this.setXY(e,ja.x,ja.y);else if(this.itemSize===3)for(let e=0,n=this.count;e<n;e++)Ge.fromBufferAttribute(this,e),Ge.applyMatrix3(t),this.setXYZ(e,Ge.x,Ge.y,Ge.z);return this}applyMatrix4(t){for(let e=0,n=this.count;e<n;e++)Ge.fromBufferAttribute(this,e),Ge.applyMatrix4(t),this.setXYZ(e,Ge.x,Ge.y,Ge.z);return this}applyNormalMatrix(t){for(let e=0,n=this.count;e<n;e++)Ge.fromBufferAttribute(this,e),Ge.applyNormalMatrix(t),this.setXYZ(e,Ge.x,Ge.y,Ge.z);return this}transformDirection(t){for(let e=0,n=this.count;e<n;e++)Ge.fromBufferAttribute(this,e),Ge.transformDirection(t),this.setXYZ(e,Ge.x,Ge.y,Ge.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let n=this.array[t*this.itemSize+e];return this.normalized&&(n=this._denormalize(n)),n}setComponent(t,e,n){return this.normalized&&(n=this._normalize(n)),this.array[t*this.itemSize+e]=n,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=n,this}setXYZ(t,e,n,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this}setXYZW(t,e,n,s,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=n,this.array[t+2]=s,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Bm(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):zm(t,this.array)}};var Yr=class extends Bt{constructor(t,e,n){super(new Uint16Array(t),e,n)}};var $r=class extends Bt{constructor(t,e,n){super(new Uint32Array(t),e,n)}};var Te=class extends Bt{constructor(t,e,n){super(new Float32Array(t),e,n)}},Qm=new _i,Fr=new E,ah=new E,Ui=class{constructor(t=new E,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let n=this.center;e!==void 0?n.copy(e):Qm.setFromPoints(t).getCenter(n);let s=0;for(let r=0,a=t.length;r<a;r++)s=Math.max(s,n.distanceToSquared(t[r]));return this.radius=Math.sqrt(s),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let n=this.center.distanceToSquared(t);return e.copy(t),n>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Fr.subVectors(t,this.center);let e=Fr.lengthSq();if(e>this.radius*this.radius){let n=Math.sqrt(e),s=(n-this.radius)*.5;this.center.addScaledVector(Fr,s/n),this.radius+=s}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(ah.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Fr.copy(t.center).add(ah)),this.expandByPoint(Fr.copy(t.center).sub(ah))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},t0=0,Gn=new jt,oh=new He,Gs=new E,Nn=new _i,Ur=new _i,mi=new E,Qa=new E,to=new E,pe=class i extends yi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:t0++}),this.uuid=fr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Fm(t)?$r:Yr)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,n=0){this.groups.push({start:t,count:e,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Jt().getNormalMatrix(t);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(t),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return Gn.makeRotationFromQuaternion(t),this.applyMatrix4(Gn),this}rotateX(t){return Gn.makeRotationX(t),this.applyMatrix4(Gn),this}rotateY(t){return Gn.makeRotationY(t),this.applyMatrix4(Gn),this}rotateZ(t){return Gn.makeRotationZ(t),this.applyMatrix4(Gn),this}translate(t,e,n){return Gn.makeTranslation(t,e,n),this.applyMatrix4(Gn),this}scale(t,e,n){return Gn.makeScale(t,e,n),this.applyMatrix4(Gn),this}lookAt(t){return oh.lookAt(t),oh.updateMatrix(),this.applyMatrix4(oh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Gs).negate(),this.translate(Gs.x,Gs.y,Gs.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let n=[];for(let s=0,r=t.length;s<r;s++){let a=t[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Te(n,3))}else{let n=Math.min(t.length,e.count);for(let s=0;s<n;s++){let r=t[s];e.setXYZ(s,r.x,r.y,r.z||0)}t.length>e.count&&Yt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new _i);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){qt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new E(-1/0,-1/0,-1/0),new E(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let n=0,s=e.length;n<s;n++){let r=e[n];Nn.setFromBufferAttribute(r),this.morphTargetsRelative?(Qa.addVectors(this.boundingBox.min,Nn.min),to.addVectors(this.boundingBox.max,Nn.max),this.boundingBox.expandByPoint(Qa),this.boundingBox.expandByPoint(to)):(this.boundingBox.expandByPoint(Nn.min),this.boundingBox.expandByPoint(Nn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&qt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Ui);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){qt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new E,1/0);return}if(t){let n=this.boundingSphere.center;if(Nn.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];Ur.setFromBufferAttribute(o),this.morphTargetsRelative?(Qa.addVectors(Nn.min,Ur.min),to.addVectors(Nn.max,Ur.max),Nn.expandByPoint(Qa),Nn.expandByPoint(to)):(Nn.expandByPoint(Ur.min),Nn.expandByPoint(Ur.max))}Nn.getCenter(n);let s=0;for(let r=0,a=t.count;r<a;r++)mi.fromBufferAttribute(t,r),s=Math.max(s,n.distanceToSquared(mi));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)mi.fromBufferAttribute(o,c),l&&(Gs.fromBufferAttribute(t,c),mi.add(Gs)),s=Math.max(s,n.distanceToSquared(mi))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&qt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){qt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=e.position,s=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new Bt(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(n.count);for(let P=0;P<n.count;P++)o[P]=new E,l[P]=new E;let h=new E,d=new E,u=new E,m=new Rt,f=new Rt,v=new Rt,p=new E,g=new E;function y(P,R,C){c[P]=c[R]=c[C]=1,h.fromBufferAttribute(n,P),d.fromBufferAttribute(n,R),u.fromBufferAttribute(n,C),m.fromBufferAttribute(r,P),f.fromBufferAttribute(r,R),v.fromBufferAttribute(r,C),d.sub(h),u.sub(h),f.sub(m),v.sub(m);let N=1/(f.x*v.y-v.x*f.y);isFinite(N)&&(p.copy(d).multiplyScalar(v.y).addScaledVector(u,-f.y).multiplyScalar(N),g.copy(u).multiplyScalar(f.x).addScaledVector(d,-v.x).multiplyScalar(N),o[P].add(p),o[R].add(p),o[C].add(p),l[P].add(g),l[R].add(g),l[C].add(g))}let _=this.groups;_.length===0&&(_=[{start:0,count:t.count}]);for(let P=0,R=_.length;P<R;++P){let C=_[P],N=C.start,L=C.count;for(let k=N,W=Math.min(t.count,N+L);k<W;k+=3)y(t.getX(k+0),t.getX(k+1),t.getX(k+2))}let b=new E,T=new E,S=new E,x=new E;function M(P){S.fromBufferAttribute(s,P),x.copy(S);let R=o[P];b.copy(R),b.sub(S.multiplyScalar(S.dot(R))).normalize(),b.lengthSq()===0&&(Math.abs(x.x)<.9?b.set(1,0,0):b.set(0,1,0),b.crossVectors(x,b).normalize()),T.crossVectors(x,R);let N=T.dot(l[P])<0?-1:1;a.setXYZW(P,b.x,b.y,b.z,N)}for(let P=0,R=n.count;P<R;++P)c[P]&&M(P);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==e.count)n=new Bt(new Float32Array(e.count*3),3),this.setAttribute("normal",n);else for(let u=0,m=n.count;u<m;u++)n.setXYZ(u,0,0,0);let s=new E,r=new E,a=new E,o=new E,l=new E,c=new E,h=new E,d=new E;if(t)for(let u=0,m=t.count;u<m;u+=3){let f=t.getX(u+0),v=t.getX(u+1),p=t.getX(u+2);s.fromBufferAttribute(e,f),r.fromBufferAttribute(e,v),a.fromBufferAttribute(e,p),h.subVectors(a,r),d.subVectors(s,r),h.cross(d),o.fromBufferAttribute(n,f),l.fromBufferAttribute(n,v),c.fromBufferAttribute(n,p),o.add(h),l.add(h),c.add(h),n.setXYZ(f,o.x,o.y,o.z),n.setXYZ(v,l.x,l.y,l.z),n.setXYZ(p,c.x,c.y,c.z)}else for(let u=0,m=e.count;u<m;u+=3)s.fromBufferAttribute(e,u+0),r.fromBufferAttribute(e,u+1),a.fromBufferAttribute(e,u+2),h.subVectors(a,r),d.subVectors(s,r),h.cross(d),n.setXYZ(u+0,h.x,h.y,h.z),n.setXYZ(u+1,h.x,h.y,h.z),n.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,n=t.count;e<n;e++)mi.fromBufferAttribute(t,e),mi.normalize(),t.setXYZ(e,mi.x,mi.y,mi.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,d=o.normalized,u=new c.constructor(l.length*h),m=0,f=0;for(let v=0,p=l.length;v<p;v++){o.isInterleavedBufferAttribute?m=l[v]*o.data.stride+o.offset:m=l[v]*h;for(let g=0;g<h;g++)u[f++]=c[m++]}return new Bt(u,h,d)}if(this.index===null)return Yt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new i,n=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=t(l,n);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,d=c.length;h<d;h++){let u=c[h],m=t(u,n);l.push(m)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let n=this.attributes;for(let l in n){let c=n[l];t.data.attributes[l]=c.toJSON(t.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let d=0,u=c.length;d<u;d++){let m=c[d];h.push(m.toJSON(t.data))}h.length>0&&(s[l]=h,r=!0)}r&&(t.data.morphAttributes=s,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let n=t.index;n!==null&&this.setIndex(n.clone());let s=t.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],d=r[c];for(let u=0,m=d.length;u<m;u++)h.push(d[u].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let d=a[c];this.addGroup(d.start,d.count,d.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var lh=new E,e0=new E,n0=new Jt,ii=class{constructor(t=new E(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,n,s){return this.normal.set(t,e,n),this.constant=s,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,n){let s=lh.subVectors(n,e).cross(e0.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(s,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,n=!0){let s=t.delta(lh),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return n===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(s,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),n=this.distanceToPoint(t.end);return e<0&&n>0||n<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let n=e||n0.getNormalMatrix(t),s=this.coplanarPoint(lh).applyMatrix4(t),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},i0=0,Oi=class extends yi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:i0++}),this.uuid=fr(),this.name="",this.type="Material",this.blending=ur,this.side=ns,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Ch,this.blendDst=Ph,this.blendEquation=Ms,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Gt(0,0,0),this.blendAlpha=0,this.depthFunc=Js,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=vf,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ao,this.stencilZFail=Ao,this.stencilZPass=Ao,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let n=t[e];if(n===void 0){Yt(`Material: parameter '${e}' has value of undefined.`);continue}let s=this[e];if(s===void 0){Yt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[e]=n}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(t).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(t).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(t).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(t).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(t).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=s(t.textures),a=s(t.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new Gt().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(n=>new ii().fromJSON(n))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let n=t.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new Rt().fromArray(n)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Rt().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,n=null;if(e!==null){let s=e.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=e[r].clone()}return this.clippingPlanes=n,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}};var Ni=new E,ch=new E,eo=new E,no=new E,Zr=class{constructor(t=new E,e=new E(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Ni)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let n=e.dot(this.direction);return n<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Ni.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Ni.copy(this.origin).addScaledVector(this.direction,e),Ni.distanceToSquared(t))}distanceSqToSegment(t,e,n,s){ch.copy(t).add(e).multiplyScalar(.5),eo.copy(e).sub(t).normalize(),no.copy(this.origin).sub(ch);let r=t.distanceTo(e)*.5,a=-this.direction.dot(eo),o=no.dot(this.direction),l=-no.dot(eo),c=no.lengthSq(),h=Math.abs(1-a*a),d,u,m,f;if(h>0)if(d=a*l-o,u=a*o-l,f=r*h,d>=0)if(u>=-f)if(u<=f){let v=1/h;d*=v,u*=v,m=d*(d+a*u+2*o)+u*(a*d+u+2*l)+c}else u=r,d=Math.max(0,-(a*u+o)),m=-d*d+u*(u+2*l)+c;else u=-r,d=Math.max(0,-(a*u+o)),m=-d*d+u*(u+2*l)+c;else u<=-f?(d=Math.max(0,-(-a*r+o)),u=d>0?-r:Math.min(Math.max(-r,-l),r),m=-d*d+u*(u+2*l)+c):u<=f?(d=0,u=Math.min(Math.max(-r,-l),r),m=u*(u+2*l)+c):(d=Math.max(0,-(a*r+o)),u=d>0?r:Math.min(Math.max(-r,-l),r),m=-d*d+u*(u+2*l)+c);else u=a>0?-r:r,d=Math.max(0,-(a*u+o)),m=-d*d+u*(u+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,d),s&&s.copy(ch).addScaledVector(eo,u),m}intersectSphere(t,e){if(t.radius<0)return null;Ni.subVectors(t.center,this.origin);let n=Ni.dot(this.direction),s=Ni.dot(Ni)-n*n,r=t.radius*t.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(t.normal)+t.constant)/e;return n>=0?n:null}intersectPlane(t,e){let n=this.distanceToPlane(t);return n===null?null:this.at(n,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let n,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,d=1/this.direction.z,u=this.origin;return c>=0?(n=(t.min.x-u.x)*c,s=(t.max.x-u.x)*c):(n=(t.max.x-u.x)*c,s=(t.min.x-u.x)*c),h>=0?(r=(t.min.y-u.y)*h,a=(t.max.y-u.y)*h):(r=(t.max.y-u.y)*h,a=(t.min.y-u.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),d>=0?(o=(t.min.z-u.z)*d,l=(t.max.z-u.z)*d):(o=(t.max.z-u.z)*d,l=(t.min.z-u.z)*d),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,e)}intersectsBox(t){return this.intersectBox(t,Ni)!==null}intersectTriangle(t,e,n,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,d=t.x-a.x,u=t.y-a.y,m=t.z-a.z,f=e.x-a.x,v=e.y-a.y,p=e.z-a.z,g=n.x-a.x,y=n.y-a.y,_=n.z-a.z,b=Math.abs(l),T=Math.abs(c),S=Math.abs(h),x,M,P,R,C,N,L,k,W,j,G,it;if(b>=T&&b>=S?(P=l,N=d,W=f,it=g,l>=0?(x=c,M=h,R=u,C=m,L=v,k=p,j=y,G=_):(x=h,M=c,R=m,C=u,L=p,k=v,j=_,G=y)):T>=S?(P=c,N=u,W=v,it=y,c>=0?(x=h,M=l,R=m,C=d,L=p,k=f,j=_,G=g):(x=l,M=h,R=d,C=m,L=f,k=p,j=g,G=_)):(P=h,N=m,W=p,it=_,h>=0?(x=l,M=c,R=d,C=u,L=f,k=v,j=g,G=y):(x=c,M=l,R=u,C=d,L=v,k=f,j=y,G=g)),P===0)return null;let Z=x/P,B=M/P,O=1/P,$=R-Z*N,rt=C-B*N,X=L-Z*W,at=k-B*W,ut=j-Z*it,ft=G-B*it,ct=ut*at-ft*X,kt=$*ft-rt*ut,Me=X*rt-at*$;if(s){if(ct<0||kt<0||Me<0)return null}else if((ct<0||kt<0||Me<0)&&(ct>0||kt>0||Me>0))return null;let Ht=ct+kt+Me;if(Ht===0)return null;let xe=O*(ct*N+kt*W+Me*it);return(Ht>0?xe<0:xe>0)?null:this.at(xe/Ht,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Xn=class extends Oi{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Gt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Fn,this.combine=hl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},yd=new jt,us=new Zr,io=new Ui,_d=new E,so=new E,ro=new E,ao=new E,bd=new E,Md=new E,Sd=new E,oo=new Rt,lo=new Rt,co=new Rt,hh=new Pe,ho=new Pe,wd=new E,uo=new E,se=class extends He{constructor(t=new pe,e=new Xn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,n){let s=this.geometry,r=s.attributes[t],a=s.morphAttributes[t],o=s.morphTargetsRelative;n.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(a&&l){ho.setScalar(0);for(let c=0,h=a.length;c<h;c++){let d=l[c];d!==0&&(hh.fromBufferAttribute(a[c],e),o?ho.addScaledVector(hh,d):ho.addScaledVector(hh.sub(n),d))}n.add(ho)}return n}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),io.copy(n.boundingSphere),io.applyMatrix4(r),us.copy(t.ray).recast(t.near),!(io.containsPoint(us.origin)===!1&&(us.intersectSphere(io,_d)===null||us.origin.distanceToSquared(_d)>(t.far-t.near)**2))&&(yd.copy(r).invert(),us.copy(t.ray).applyMatrix4(yd),!(n.boundingBox!==null&&us.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(t,e,us)))}_computeIntersections(t,e,n){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,d=r.attributes.normal,u=r.groups,m=r.drawRange;if(o!==null)if(Array.isArray(a))for(let f=0,v=u.length;f<v;f++){let p=u[f],g=a[p.materialIndex],y=Math.max(p.start,m.start),_=Math.min(o.count,Math.min(p.start+p.count,m.start+m.count));for(let b=y,T=_;b<T;b+=3){let S=o.getX(b),x=o.getX(b+1),M=o.getX(b+2);s=fo(this,g,t,n,c,h,d,S,x,M),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=p.materialIndex,e.push(s))}}else{let f=Math.max(0,m.start),v=Math.min(o.count,m.start+m.count);for(let p=f,g=v;p<g;p+=3){let y=o.getX(p),_=o.getX(p+1),b=o.getX(p+2);s=fo(this,a,t,n,c,h,d,y,_,b),s&&(s.faceIndex=Math.floor(p/3),e.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let f=0,v=u.length;f<v;f++){let p=u[f],g=a[p.materialIndex],y=Math.max(p.start,m.start),_=Math.min(l.count,Math.min(p.start+p.count,m.start+m.count));for(let b=y,T=_;b<T;b+=3){let S=b,x=b+1,M=b+2;s=fo(this,g,t,n,c,h,d,S,x,M),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=p.materialIndex,e.push(s))}}else{let f=Math.max(0,m.start),v=Math.min(l.count,m.start+m.count);for(let p=f,g=v;p<g;p+=3){let y=p,_=p+1,b=p+2;s=fo(this,a,t,n,c,h,d,y,_,b),s&&(s.faceIndex=Math.floor(p/3),e.push(s))}}}};function s0(i,t,e,n,s,r,a,o){let l;if(t.side===cn?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,t.side===ns,o),l===null)return null;uo.copy(o),uo.applyMatrix4(i.matrixWorld);let c=e.ray.origin.distanceTo(uo);return c<e.near||c>e.far?null:{distance:c,point:uo.clone(),object:i}}function fo(i,t,e,n,s,r,a,o,l,c){i.getVertexAttribute("position",o,so),i.getVertexAttribute("position",l,ro),i.getVertexAttribute("position",c,ao);let h=s0(i,t,e,n,so,ro,ao,wd);if(h){let d=new E;qr.getBarycoord(wd,so,ro,ao,d),s&&(i.getVertexAttribute("uv",o,oo),i.getVertexAttribute("uv",l,lo),i.getVertexAttribute("uv",c,co),h.uv=new Rt().addScaledVector(oo,d.x).addScaledVector(lo,d.y).addScaledVector(co,d.z)),r&&(i.getVertexAttribute("uv1",o,oo),i.getVertexAttribute("uv1",l,lo),i.getVertexAttribute("uv1",c,co),h.uv1=new Rt().addScaledVector(oo,d.x).addScaledVector(lo,d.y).addScaledVector(co,d.z)),a&&(i.getVertexAttribute("normal",o,bd),i.getVertexAttribute("normal",l,Md),i.getVertexAttribute("normal",c,Sd),h.normal=new E().addScaledVector(bd,d.x).addScaledVector(Md,d.y).addScaledVector(Sd,d.z),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let u={a:o,b:l,c,normal:new E,materialIndex:0};qr.getNormal(so,ro,ao,u.normal),h.face=u,h.barycoord=d}return h}var ms=class extends tn{constructor(t=null,e=1,n=1,s,r,a,o,l,c=De,h=De,d,u){super(null,a,o,l,c,h,s,r,d,u),this.isDataTexture=!0,this.image={data:t,width:e,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var gs=class extends Bt{constructor(t,e,n,s=1){super(t,e,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},Hs=new jt,Ad=new jt,po=[],Td=new _i,r0=new jt,Or=new se,kr=new Ui,qn=class extends se{constructor(t,e,n){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new gs(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<n;s++)this.setMatrixAt(s,r0)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new _i),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Hs),Td.copy(t.boundingBox).applyMatrix4(Hs),this.boundingBox.union(Td)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new Ui),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<e;n++)this.getMatrixAt(n,Hs),kr.copy(t.boundingSphere).applyMatrix4(Hs),this.boundingSphere.union(kr)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),this.morphTexture=t.morphTexture!==null?t.morphTexture.clone():null,this.instanceColor=t.instanceColor!==null?t.instanceColor.clone():null,this.count=t.count,this.boundingBox=t.boundingBox!==null?t.boundingBox.clone():null,this.boundingSphere=t.boundingSphere!==null?t.boundingSphere.clone():null,this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,e){let n=e.morphTargetInfluences,s=this.morphTexture.source.data.data,r=n.length+1,a=t*r+1;for(let o=0;o<n.length;o++)n[o]=s[a+o]}raycast(t,e){let n=this.matrixWorld,s=this.count;if(Or.geometry=this.geometry,Or.material=this.material,Or.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),kr.copy(this.boundingSphere),kr.applyMatrix4(n),t.ray.intersectsSphere(kr)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Hs),Ad.multiplyMatrices(n,Hs),Or.matrixWorld=Ad,Or.raycast(t,po);for(let a=0,o=po.length;a<o;a++){let l=po[a];l.instanceId=r,l.object=this,e.push(l)}po.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new gs(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),e.toArray(this.instanceColor.array,t*3),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,t*16),this}setMorphAt(t,e){let n=e.morphTargetInfluences,s=n.length+1;this.morphTexture===null&&(this.morphTexture=new ms(new Float32Array(s*this.count),s,this.count,ml,Mn));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<n.length;c++)a+=n[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*t;return r[l]=o,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},ds=new Ui,a0=new Rt(.5,.5),mo=new E,Ji=class{constructor(t=new ii,e=new ii,n=new ii,s=new ii,r=new ii,a=new ii){this.planes=[t,e,n,s,r,a]}set(t,e,n,s,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let n=0;n<6;n++)e[n].copy(t.planes[n]);return this}setFromProjectionMatrix(t,e=Wn,n=!1){let s=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],d=r[5],u=r[6],m=r[7],f=r[8],v=r[9],p=r[10],g=r[11],y=r[12],_=r[13],b=r[14],T=r[15];if(s[0].setComponents(c-a,m-h,g-f,T-y).normalize(),s[1].setComponents(c+a,m+h,g+f,T+y).normalize(),s[2].setComponents(c+o,m+d,g+v,T+_).normalize(),s[3].setComponents(c-o,m-d,g-v,T-_).normalize(),n)s[4].setComponents(l,u,p,b).normalize(),s[5].setComponents(c-l,m-u,g-p,T-b).normalize();else if(s[4].setComponents(c-l,m-u,g-p,T-b).normalize(),e===Wn)s[5].setComponents(c+l,m+u,g+p,T+b).normalize();else if(e===Ks)s[5].setComponents(l,u,p,b).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),ds.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),ds.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(ds)}intersectsSprite(t){ds.center.set(0,0,0);let e=a0.distanceTo(t.center);return ds.radius=.7071067811865476+e,ds.applyMatrix4(t.matrixWorld),this.intersectsSphere(ds)}intersectsSphere(t){let e=this.planes,n=t.center,s=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(t){let e=this.planes;for(let n=0;n<6;n++){let s=e[n];if(mo.x=s.normal.x>0?t.max.x:t.min.x,mo.y=s.normal.y>0?t.max.y:t.min.y,mo.z=s.normal.z>0?t.max.z:t.min.z,s.distanceToPoint(mo)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let n=0;n<6;n++)if(e[n].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Ed=new jt,zo=class i{constructor(){this.coordinateSystem=Wn,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,n=this._frustums;for(let s=0;s<e.length;s++){let r=e[s];Ed.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[s]===void 0&&(n[s]=new Ji),n[s].setFromProjectionMatrix(Ed,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let n=0;n<this._count;n++)if(e[n].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,n=t._frustums;for(let s=0;s<t._count;s++)e[s]===void 0&&(e[s]=new Ji),e[s].copy(n[s]);return this._count=t._count,this}clone(){return new i().copy(this)}};var Vo=class extends Oi{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Gt(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},Rd=new jt,yh=new Zr,go=new Ui,xo=new E,nr=class extends He{constructor(t=new pe,e=new Vo){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let n=this.geometry,s=this.matrixWorld,r=t.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),go.copy(n.boundingSphere),go.applyMatrix4(s),go.radius+=r,t.ray.intersectsSphere(go)===!1)return;Rd.copy(s).invert(),yh.copy(t.ray).applyMatrix4(Rd);let o=r/s.getMaxScaleOnAxis(),l=o*o,c=n.index,d=n.attributes.position;if(c!==null){let u=Math.max(0,a.start),m=Math.min(c.count,a.start+a.count);for(let f=u,v=m;f<v;f++){let p=c.getX(f);xo.fromBufferAttribute(d,p),Cd(xo,p,l,s,t,e,this)}}else{let u=Math.max(0,a.start),m=Math.min(d.count,a.start+a.count);for(let f=u,v=m;f<v;f++)xo.fromBufferAttribute(d,f),Cd(xo,f,l,s,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,n=Object.keys(e);if(n.length>0){let s=e[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Cd(i,t,e,n,s,r,a){let o=yh.distanceSqToPoint(i);if(o<e){let l=new E;yh.closestPointToPoint(i,l),l.applyMatrix4(n);let c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:a})}}var Jr=class extends tn{constructor(t=[],e=Vi,n,s,r,a,o,l,c,h){super(t,e,n,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},Kr=class extends tn{constructor(t,e,n,s,r,a,o,l,c){super(t,e,n,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var ki=class extends tn{constructor(t,e,n=si,s,r,a,o=De,l=De,c,h=vi,d=1){if(h!==vi&&h!==Si)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:t,height:e,depth:d};super(u,s,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new tr(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},jr=class extends ki{constructor(t,e=si,n=Vi,s,r,a=De,o=De,l,c=vi){let h={width:t,height:t,depth:1},d=[h,h,h,h,h,h];super(t,t,e,n,s,r,a,o,l,c),this.image=d,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},Qr=class extends tn{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},Ki=class i extends pe{constructor(t=1,e=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],d=[],u=0,m=0;f("z","y","x",-1,-1,n,e,t,a,r,0),f("z","y","x",1,-1,n,e,-t,a,r,1),f("x","z","y",1,1,t,n,e,s,a,2),f("x","z","y",1,-1,t,n,-e,s,a,3),f("x","y","z",1,-1,t,e,n,s,r,4),f("x","y","z",-1,-1,t,e,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new Te(c,3)),this.setAttribute("normal",new Te(h,3)),this.setAttribute("uv",new Te(d,2));function f(v,p,g,y,_,b,T,S,x,M,P){let R=b/x,C=T/M,N=b/2,L=T/2,k=S/2,W=x+1,j=M+1,G=0,it=0,Z=new E;for(let B=0;B<j;B++){let O=B*C-L;for(let $=0;$<W;$++){let rt=$*R-N;Z[v]=rt*y,Z[p]=O*_,Z[g]=k,c.push(Z.x,Z.y,Z.z),Z[v]=0,Z[p]=0,Z[g]=S>0?1:-1,h.push(Z.x,Z.y,Z.z),d.push($/x),d.push(1-B/M),G+=1}}for(let B=0;B<M;B++)for(let O=0;O<x;O++){let $=u+O+W*B,rt=u+O+W*(B+1),X=u+(O+1)+W*(B+1),at=u+(O+1)+W*B;l.push($,rt,at),l.push(rt,X,at),it+=6}o.addGroup(m,it,P),m+=it,u+=G}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}};var bi=class i extends pe{constructor(t=1,e=1,n=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:n,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],d=[],u=[],m=[],f=0,v=[],p=n/2,g=0;y(),a===!1&&(t>0&&_(!0),e>0&&_(!1)),this.setIndex(h),this.setAttribute("position",new Te(d,3)),this.setAttribute("normal",new Te(u,3)),this.setAttribute("uv",new Te(m,2));function y(){let b=new E,T=new E,S=0,x=(e-t)/n;for(let M=0;M<=r;M++){let P=[],R=M/r,C=R*(e-t)+t;for(let N=0;N<=s;N++){let L=N/s,k=L*l+o,W=Math.sin(k),j=Math.cos(k);T.x=C*W,T.y=-R*n+p,T.z=C*j,d.push(T.x,T.y,T.z),b.set(W,x,j).normalize(),u.push(b.x,b.y,b.z),m.push(L,1-R),P.push(f++)}v.push(P)}for(let M=0;M<s;M++)for(let P=0;P<r;P++){let R=v[P][M],C=v[P+1][M],N=v[P+1][M+1],L=v[P][M+1];(t>0||P!==0)&&(h.push(R,C,L),S+=3),(e>0||P!==r-1)&&(h.push(C,N,L),S+=3)}c.addGroup(g,S,0),g+=S}function _(b){let T=f,S=new Rt,x=new E,M=0,P=b===!0?t:e,R=b===!0?1:-1;for(let N=1;N<=s;N++)d.push(0,p*R,0),u.push(0,R,0),m.push(.5,.5),f++;let C=f;for(let N=0;N<=s;N++){let k=N/s*l+o,W=Math.cos(k),j=Math.sin(k);x.x=P*j,x.y=p*R,x.z=P*W,d.push(x.x,x.y,x.z),u.push(0,R,0),S.x=W*.5+.5,S.y=j*.5*R+.5,m.push(S.x,S.y),f++}for(let N=0;N<s;N++){let L=T+N,k=C+N;b===!0?h.push(k,k+1,L):h.push(k+1,k,L),M+=3}c.addGroup(g,M,b===!0?1:2),g+=M}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},ta=class i extends bi{constructor(t=1,e=1,n=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,t,e,n,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:n,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(t){return new i(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},Go=class i extends pe{constructor(t=[],e=[],n=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:n,detail:s};let r=[],a=[];o(s),c(n),h(),this.setAttribute("position",new Te(r,3)),this.setAttribute("normal",new Te(r.slice(),3)),this.setAttribute("uv",new Te(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(y){let _=new E,b=new E,T=new E;for(let S=0;S<e.length;S+=3)m(e[S+0],_),m(e[S+1],b),m(e[S+2],T),l(_,b,T,y)}function l(y,_,b,T){let S=T+1,x=[];for(let M=0;M<=S;M++){x[M]=[];let P=y.clone().lerp(b,M/S),R=_.clone().lerp(b,M/S),C=S-M;for(let N=0;N<=C;N++)N===0&&M===S?x[M][N]=P:x[M][N]=P.clone().lerp(R,N/C)}for(let M=0;M<S;M++)for(let P=0;P<2*(S-M)-1;P++){let R=Math.floor(P/2);P%2===0?(u(x[M][R+1]),u(x[M+1][R]),u(x[M][R])):(u(x[M][R+1]),u(x[M+1][R+1]),u(x[M+1][R]))}}function c(y){let _=new E;for(let b=0;b<r.length;b+=3)_.x=r[b+0],_.y=r[b+1],_.z=r[b+2],_.normalize().multiplyScalar(y),r[b+0]=_.x,r[b+1]=_.y,r[b+2]=_.z}function h(){let y=new E;for(let _=0;_<r.length;_+=3){y.x=r[_+0],y.y=r[_+1],y.z=r[_+2];let b=p(y)/2/Math.PI+.5,T=g(y)/Math.PI+.5;a.push(b,1-T)}f(),d()}function d(){for(let y=0;y<a.length;y+=6){let _=a[y+0],b=a[y+2],T=a[y+4],S=Math.max(_,b,T),x=Math.min(_,b,T);S>.9&&x<.1&&(_<.2&&(a[y+0]+=1),b<.2&&(a[y+2]+=1),T<.2&&(a[y+4]+=1))}}function u(y){r.push(y.x,y.y,y.z)}function m(y,_){let b=y*3;_.x=t[b+0],_.y=t[b+1],_.z=t[b+2]}function f(){let y=new E,_=new E,b=new E,T=new E,S=new Rt,x=new Rt,M=new Rt;for(let P=0,R=0;P<r.length;P+=9,R+=6){y.set(r[P+0],r[P+1],r[P+2]),_.set(r[P+3],r[P+4],r[P+5]),b.set(r[P+6],r[P+7],r[P+8]),S.set(a[R+0],a[R+1]),x.set(a[R+2],a[R+3]),M.set(a[R+4],a[R+5]),T.copy(y).add(_).add(b).divideScalar(3);let C=p(T);v(S,R+0,y,C),v(x,R+2,_,C),v(M,R+4,b,C)}}function v(y,_,b,T){T<0&&y.x===1&&(a[_]=y.x-1),b.x===0&&b.z===0&&(a[_]=T/2/Math.PI+.5)}function p(y){return Math.atan2(y.z,-y.x)}function g(y){return Math.atan2(-y.y,Math.sqrt(y.x*y.x+y.z*y.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.vertices,t.indices,t.radius,t.detail)}};var Un=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Yt("Curve: .getPoint() not implemented.")}getPointAt(t,e){let n=this.getUtoTmapping(t);return this.getPoint(n,e)}getPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return e}getSpacedPoints(t=5){let e=[];for(let n=0;n<=t;n++)e.push(this.getPointAt(n/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],n,s=this.getPoint(0),r=0;e.push(0);for(let a=1;a<=t;a++)n=this.getPoint(a/t),r+=n.distanceTo(s),e.push(r),s=n;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let n=this.getLengths(),s=0,r=n.length,a;e?a=e:a=t*n[r-1];let o=0,l=r-1,c;for(;o<=l;)if(s=Math.floor(o+(l-o)/2),c=n[s]-a,c<0)o=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,n[s]===a)return s/(r-1);let h=n[s],u=n[s+1]-h,m=(a-h)/u;return(s+m)/(r-1)}getTangent(t,e){let s=t-1e-4,r=t+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),l=e||(a.isVector2?new Rt:new E);return l.copy(o).sub(a).normalize(),l}getTangentAt(t,e){let n=this.getUtoTmapping(t);return this.getTangent(n,e)}computeFrenetFrames(t,e=!1){let n=new E,s=[],r=[],a=[],o=new E,l=new jt;for(let m=0;m<=t;m++){let f=m/t;s[m]=this.getTangentAt(f,new E)}r[0]=new E,a[0]=new E;let c=Number.MAX_VALUE,h=Math.abs(s[0].x),d=Math.abs(s[0].y),u=Math.abs(s[0].z);h<=c&&(c=h,n.set(1,0,0)),d<=c&&(c=d,n.set(0,1,0)),u<=c&&n.set(0,0,1),o.crossVectors(s[0],n).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let m=1;m<=t;m++){if(r[m]=r[m-1].clone(),a[m]=a[m-1].clone(),o.crossVectors(s[m-1],s[m]),o.length()>Number.EPSILON){o.normalize();let f=Math.acos(he(s[m-1].dot(s[m]),-1,1));r[m].applyMatrix4(l.makeRotationAxis(o,f))}a[m].crossVectors(s[m],r[m])}if(e===!0){let m=Math.acos(he(r[0].dot(r[t]),-1,1));m/=t,s[0].dot(o.crossVectors(r[0],r[t]))>0&&(m=-m);for(let f=1;f<=t;f++)r[f].applyMatrix4(l.makeRotationAxis(s[f],m*f)),a[f].crossVectors(s[f],r[f])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this.cacheArcLengths=null,this}},ir=class extends Un{constructor(t=0,e=0,n=1,s=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=t,this.aY=e,this.xRadius=n,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(t,e=new Rt){let n=e,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(a?r=0:r=s),this.aClockwise===!0&&!a&&(r===s?r=-s:r=r-s);let o=this.aStartAngle+t*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),d=Math.sin(this.aRotation),u=l-this.aX,m=c-this.aY;l=u*h-m*d+this.aX,c=u*d+m*h+this.aY}return n.set(l,c)}copy(t){return super.copy(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}toJSON(){let t=super.toJSON();return t.aX=this.aX,t.aY=this.aY,t.xRadius=this.xRadius,t.yRadius=this.yRadius,t.aStartAngle=this.aStartAngle,t.aEndAngle=this.aEndAngle,t.aClockwise=this.aClockwise,t.aRotation=this.aRotation,t}fromJSON(t){return super.fromJSON(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}},Ho=class extends ir{constructor(t,e,n,s,r,a){super(t,e,n,n,s,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function tu(){let i=0,t=0,e=0,n=0;function s(r,a,o,l){i=r,t=o,e=-3*r+3*a-2*o-l,n=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){s(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,h,d){let u=(a-r)/c-(o-r)/(c+h)+(o-a)/h,m=(o-a)/h-(l-a)/(h+d)+(l-o)/d;u*=h,m*=h,s(a,o,u,m)},calc:function(r){let a=r*r,o=a*r;return i+t*r+e*a+n*o}}}var Pd=new E,Id=new E,uh=new tu,dh=new tu,fh=new tu,Wo=class extends Un{constructor(t=[],e=!1,n="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=n,this.tension=s}getPoint(t,e=new E){let n=e,s=this.points,r=s.length,a=(r-(this.closed?0:1))*t,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,h;this.closed||o>0?c=s[(o-1)%r]:(Id.subVectors(s[0],s[1]).add(s[0]),c=Id);let d=s[o%r],u=s[(o+1)%r];if(this.closed||o+2<r?h=s[(o+2)%r]:(Pd.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=Pd),this.curveType==="centripetal"||this.curveType==="chordal"){let m=this.curveType==="chordal"?.5:.25,f=Math.pow(c.distanceToSquared(d),m),v=Math.pow(d.distanceToSquared(u),m),p=Math.pow(u.distanceToSquared(h),m);v<1e-4&&(v=1),f<1e-4&&(f=v),p<1e-4&&(p=v),uh.initNonuniformCatmullRom(c.x,d.x,u.x,h.x,f,v,p),dh.initNonuniformCatmullRom(c.y,d.y,u.y,h.y,f,v,p),fh.initNonuniformCatmullRom(c.z,d.z,u.z,h.z,f,v,p)}else this.curveType==="catmullrom"&&(uh.initCatmullRom(c.x,d.x,u.x,h.x,this.tension),dh.initCatmullRom(c.y,d.y,u.y,h.y,this.tension),fh.initCatmullRom(c.z,d.z,u.z,h.z,this.tension));return n.set(uh.calc(l),dh.calc(l),fh.calc(l)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(s.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let s=this.points[e];t.points.push(s.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(new E().fromArray(s))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};function Ld(i,t,e,n,s){let r=(n-t)*.5,a=(s-e)*.5,o=i*i,l=i*o;return(2*e-2*n+r+a)*l+(-3*e+3*n-2*r-a)*o+r*i+e}function o0(i,t){let e=1-i;return e*e*t}function l0(i,t){return 2*(1-i)*i*t}function c0(i,t){return i*i*t}function zr(i,t,e,n){return o0(i,t)+l0(i,e)+c0(i,n)}function h0(i,t){let e=1-i;return e*e*e*t}function u0(i,t){let e=1-i;return 3*e*e*i*t}function d0(i,t){return 3*(1-i)*i*i*t}function f0(i,t){return i*i*i*t}function Vr(i,t,e,n,s){return h0(i,t)+u0(i,e)+d0(i,n)+f0(i,s)}var ea=class extends Un{constructor(t=new Rt,e=new Rt,n=new Rt,s=new Rt){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=t,this.v1=e,this.v2=n,this.v3=s}getPoint(t,e=new Rt){let n=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(Vr(t,s.x,r.x,a.x,o.x),Vr(t,s.y,r.y,a.y,o.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Xo=class extends Un{constructor(t=new E,e=new E,n=new E,s=new E){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=t,this.v1=e,this.v2=n,this.v3=s}getPoint(t,e=new E){let n=e,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(Vr(t,s.x,r.x,a.x,o.x),Vr(t,s.y,r.y,a.y,o.y),Vr(t,s.z,r.z,a.z,o.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},na=class extends Un{constructor(t=new Rt,e=new Rt){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=t,this.v2=e}getPoint(t,e=new Rt){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new Rt){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},qo=class extends Un{constructor(t=new E,e=new E){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=t,this.v2=e}getPoint(t,e=new E){let n=e;return t===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(t).add(this.v1)),n}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new E){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},ia=class extends Un{constructor(t=new Rt,e=new Rt,n=new Rt){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new Rt){let n=e,s=this.v0,r=this.v1,a=this.v2;return n.set(zr(t,s.x,r.x,a.x),zr(t,s.y,r.y,a.y)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Yo=class extends Un{constructor(t=new E,e=new E,n=new E){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=t,this.v1=e,this.v2=n}getPoint(t,e=new E){let n=e,s=this.v0,r=this.v1,a=this.v2;return n.set(zr(t,s.x,r.x,a.x),zr(t,s.y,r.y,a.y),zr(t,s.z,r.z,a.z)),n}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},sa=class extends Un{constructor(t=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=t}getPoint(t,e=new Rt){let n=e,s=this.points,r=(s.length-1)*t,a=Math.floor(r),o=r-a,l=s[a===0?a:a-1],c=s[a],h=s[a>s.length-2?s.length-1:a+1],d=s[a>s.length-3?s.length-1:a+2];return n.set(Ld(o,l.x,c.x,h.x,d.x),Ld(o,l.y,c.y,h.y,d.y)),n}copy(t){super.copy(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,n=this.points.length;e<n;e++){let s=this.points[e];t.points.push(s.toArray())}return t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,n=t.points.length;e<n;e++){let s=t.points[e];this.points.push(new Rt().fromArray(s))}return this}},Dd=Object.freeze({__proto__:null,ArcCurve:Ho,CatmullRomCurve3:Wo,CubicBezierCurve:ea,CubicBezierCurve3:Xo,EllipseCurve:ir,LineCurve:na,LineCurve3:qo,QuadraticBezierCurve:ia,QuadraticBezierCurve3:Yo,SplineCurve:sa}),$o=class extends Un{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(t){this.curves.push(t)}closePath(){let t=this.curves[0].getPoint(0),e=this.curves[this.curves.length-1].getPoint(1);if(!t.equals(e)){let n=t.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new Dd[n](e,t))}return this}getPoint(t,e){let n=t*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=n){let a=s[r]-n,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,e)}r++}return null}getLength(){let t=this.getCurveLengths();return t[t.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let t=[],e=0;for(let n=0,s=this.curves.length;n<s;n++)e+=this.curves[n].getLength(),t.push(e);return this.cacheLengths=t,t}getSpacedPoints(t=40){let e=[];for(let n=0;n<=t;n++)e.push(this.getPoint(n/t));return this.autoClose&&e.push(e[0]),e}getPoints(t=12){let e=[],n;for(let s=0,r=this.curves;s<r.length;s++){let a=r[s],o=a.isEllipseCurve?t*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?t*a.points.length:t,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];n&&n.equals(h)||(e.push(h),n=h)}}return this.autoClose&&e.length>1&&!e[e.length-1].equals(e[0])&&e.push(e[0]),e}copy(t){super.copy(t),this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let s=t.curves[e];this.curves.push(s.clone())}return this.autoClose=t.autoClose,this.cacheLengths=null,this}toJSON(){let t=super.toJSON();t.autoClose=this.autoClose,t.curves=[];for(let e=0,n=this.curves.length;e<n;e++){let s=this.curves[e];t.curves.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.autoClose=t.autoClose,this.curves=[];for(let e=0,n=t.curves.length;e<n;e++){let s=t.curves[e];this.curves.push(new Dd[s.type]().fromJSON(s))}return this.cacheLengths=null,this}},ra=class extends $o{constructor(t){super(),this.type="Path",this.currentPoint=new Rt,t&&this.setFromPoints(t)}setFromPoints(t){this.moveTo(t[0].x,t[0].y);for(let e=1,n=t.length;e<n;e++)this.lineTo(t[e].x,t[e].y);return this}moveTo(t,e){return this.currentPoint.set(t,e),this}lineTo(t,e){let n=new na(this.currentPoint.clone(),new Rt(t,e));return this.curves.push(n),this.currentPoint.set(t,e),this}quadraticCurveTo(t,e,n,s){let r=new ia(this.currentPoint.clone(),new Rt(t,e),new Rt(n,s));return this.curves.push(r),this.currentPoint.set(n,s),this}bezierCurveTo(t,e,n,s,r,a){let o=new ea(this.currentPoint.clone(),new Rt(t,e),new Rt(n,s),new Rt(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(t){let e=[this.currentPoint.clone()].concat(t),n=new sa(e);return this.curves.push(n),this.currentPoint.copy(t[t.length-1]),this}arc(t,e,n,s,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(t+o,e+l,n,s,r,a),this}absarc(t,e,n,s,r,a){return this.absellipse(t,e,n,n,s,r,a),this}ellipse(t,e,n,s,r,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(t+c,e+h,n,s,r,a,o,l),this}absellipse(t,e,n,s,r,a,o,l){let c=new ir(t,e,n,s,r,a,o,l);if(this.curves.length>0){let d=c.getPoint(0);d.equals(this.currentPoint)||this.lineTo(d.x,d.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(t){return super.copy(t),this.currentPoint.copy(t.currentPoint),this}toJSON(){let t=super.toJSON();return t.currentPoint=this.currentPoint.toArray(),t}fromJSON(t){return super.fromJSON(t),this.currentPoint.fromArray(t.currentPoint),this}},sr=class extends ra{constructor(t){super(t),this.uuid=fr(),this.type="Shape",this.holes=[]}getPointsHoles(t){let e=[];for(let n=0,s=this.holes.length;n<s;n++)e[n]=this.holes[n].getPoints(t);return e}extractPoints(t){return{shape:this.getPoints(t),holes:this.getPointsHoles(t)}}copy(t){super.copy(t),this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let s=t.holes[e];this.holes.push(s.clone())}return this}toJSON(){let t=super.toJSON();t.uuid=this.uuid,t.holes=[];for(let e=0,n=this.holes.length;e<n;e++){let s=this.holes[e];t.holes.push(s.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.uuid=t.uuid,this.holes=[];for(let e=0,n=t.holes.length;e<n;e++){let s=t.holes[e];this.holes.push(new ra().fromJSON(s))}return this}};function p0(i,t,e=2){let n=t&&t.length,s=n?t[0]*e:i.length,r=Pf(i,0,s,e,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(n&&(r=y0(i,t,r,e)),i.length>80*e){o=i[0],l=i[1];let h=o,d=l;for(let u=e;u<s;u+=e){let m=i[u],f=i[u+1];m<o&&(o=m),f<l&&(l=f),m>h&&(h=m),f>d&&(d=f)}c=Math.max(h-o,d-l),c=c!==0?32767/c:0}return aa(r,a,e,o,l,c,0),a}function Pf(i,t,e,n,s){let r;if(s===P0(i,t,e,n)>0)for(let a=t;a<e;a+=n)r=Nd(a/n|0,i[a],i[a+1],r);else for(let a=e-n;a>=t;a-=n)r=Nd(a/n|0,i[a],i[a+1],r);return r&&rr(r,r.next)&&(la(r),r=r.next),r}function xs(i,t){if(!i)return i;t||(t=i);let e=i,n;do if(n=!1,!e.steiner&&(rr(e,e.next)||Oe(e.prev,e,e.next)===0)){if(la(e),e=t=e.prev,e===e.next)break;n=!0}else e=e.next;while(n||e!==t);return t}function aa(i,t,e,n,s,r,a){if(!i)return;!a&&r&&w0(i,n,s,r);let o=i;for(;i.prev!==i.next;){let l=i.prev,c=i.next;if(r?g0(i,n,s,r):m0(i)){t.push(l.i,i.i,c.i),la(i),i=c.next,o=c.next;continue}if(i=c,i===o){a?a===1?(i=x0(xs(i),t),aa(i,t,e,n,s,r,2)):a===2&&v0(i,t,e,n,s,r):aa(xs(i),t,e,n,s,r,1);break}}}function m0(i){let t=i.prev,e=i,n=i.next;if(Oe(t,e,n)>=0)return!1;let s=t.x,r=e.x,a=n.x,o=t.y,l=e.y,c=n.y,h=Math.min(s,r,a),d=Math.min(o,l,c),u=Math.max(s,r,a),m=Math.max(o,l,c),f=n.next;for(;f!==t;){if(f.x>=h&&f.x<=u&&f.y>=d&&f.y<=m&&Br(s,o,r,l,a,c,f.x,f.y)&&Oe(f.prev,f,f.next)>=0)return!1;f=f.next}return!0}function g0(i,t,e,n){let s=i.prev,r=i,a=i.next;if(Oe(s,r,a)>=0)return!1;let o=s.x,l=r.x,c=a.x,h=s.y,d=r.y,u=a.y,m=Math.min(o,l,c),f=Math.min(h,d,u),v=Math.max(o,l,c),p=Math.max(h,d,u),g=_h(m,f,t,e,n),y=_h(v,p,t,e,n),_=i.prevZ,b=i.nextZ;for(;_&&_.z>=g&&b&&b.z<=y;){if(_.x>=m&&_.x<=v&&_.y>=f&&_.y<=p&&_!==s&&_!==a&&Br(o,h,l,d,c,u,_.x,_.y)&&Oe(_.prev,_,_.next)>=0||(_=_.prevZ,b.x>=m&&b.x<=v&&b.y>=f&&b.y<=p&&b!==s&&b!==a&&Br(o,h,l,d,c,u,b.x,b.y)&&Oe(b.prev,b,b.next)>=0))return!1;b=b.nextZ}for(;_&&_.z>=g;){if(_.x>=m&&_.x<=v&&_.y>=f&&_.y<=p&&_!==s&&_!==a&&Br(o,h,l,d,c,u,_.x,_.y)&&Oe(_.prev,_,_.next)>=0)return!1;_=_.prevZ}for(;b&&b.z<=y;){if(b.x>=m&&b.x<=v&&b.y>=f&&b.y<=p&&b!==s&&b!==a&&Br(o,h,l,d,c,u,b.x,b.y)&&Oe(b.prev,b,b.next)>=0)return!1;b=b.nextZ}return!0}function x0(i,t){let e=i;do{let n=e.prev,s=e.next.next;!rr(n,s)&&Lf(n,e,e.next,s)&&oa(n,s)&&oa(s,n)&&(t.push(n.i,e.i,s.i),la(e),la(e.next),e=i=s),e=e.next}while(e!==i);return xs(e)}function v0(i,t,e,n,s,r){let a=i;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&E0(a,o)){let l=Df(a,o);a=xs(a,a.next),l=xs(l,l.next),aa(a,t,e,n,s,r,0),aa(l,t,e,n,s,r,0);return}o=o.next}a=a.next}while(a!==i)}function y0(i,t,e,n){let s=[];for(let r=0,a=t.length;r<a;r++){let o=t[r]*n,l=r<a-1?t[r+1]*n:i.length,c=Pf(i,o,l,n,!1);c===c.next&&(c.steiner=!0),s.push(T0(c))}s.sort(_0);for(let r=0;r<s.length;r++)e=b0(s[r],e);return e}function _0(i,t){let e=i.x-t.x;if(e===0&&(e=i.y-t.y,e===0)){let n=(i.next.y-i.y)/(i.next.x-i.x),s=(t.next.y-t.y)/(t.next.x-t.x);e=n-s}return e}function b0(i,t){let e=M0(i,t);if(!e)return t;let n=Df(e,i);return xs(n,n.next),xs(e,e.next)}function M0(i,t){let e=t,n=i.x,s=i.y,r=-1/0,a;if(rr(i,e))return e;do{if(rr(i,e.next))return e.next;if(s<=e.y&&s>=e.next.y&&e.next.y!==e.y){let d=e.x+(s-e.y)*(e.next.x-e.x)/(e.next.y-e.y);if(d<=n&&d>r&&(r=d,a=e.x<e.next.x?e:e.next,d===n))return a}e=e.next}while(e!==t);if(!a)return null;let o=a,l=a.x,c=a.y,h=1/0;e=a;do{if(n>=e.x&&e.x>=l&&n!==e.x&&If(s<c?n:r,s,l,c,s<c?r:n,s,e.x,e.y)){let d=Math.abs(s-e.y)/(n-e.x);oa(e,i)&&(d<h||d===h&&(e.x>a.x||e.x===a.x&&S0(a,e)))&&(a=e,h=d)}e=e.next}while(e!==o);return a}function S0(i,t){return Oe(i.prev,i,t.prev)<0&&Oe(t.next,i,i.next)<0}function w0(i,t,e,n){let s=i;do s.z===0&&(s.z=_h(s.x,s.y,t,e,n)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==i);s.prevZ.nextZ=null,s.prevZ=null,A0(s)}function A0(i){let t,e=1;do{let n=i,s;i=null;let r=null;for(t=0;n;){t++;let a=n,o=0;for(let c=0;c<e&&(o++,a=a.nextZ,!!a);c++);let l=e;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||n.z<=a.z)?(s=n,n=n.nextZ,o--):(s=a,a=a.nextZ,l--),r?r.nextZ=s:i=s,s.prevZ=r,r=s;n=a}r.nextZ=null,e*=2}while(t>1);return i}function _h(i,t,e,n,s){return i=(i-e)*s|0,t=(t-n)*s|0,i=(i|i<<8)&16711935,i=(i|i<<4)&252645135,i=(i|i<<2)&858993459,i=(i|i<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,i|t<<1}function T0(i){let t=i,e=i;do(t.x<e.x||t.x===e.x&&t.y<e.y)&&(e=t),t=t.next;while(t!==i);return e}function If(i,t,e,n,s,r,a,o){return(s-a)*(t-o)>=(i-a)*(r-o)&&(i-a)*(n-o)>=(e-a)*(t-o)&&(e-a)*(r-o)>=(s-a)*(n-o)}function Br(i,t,e,n,s,r,a,o){return!(i===a&&t===o)&&If(i,t,e,n,s,r,a,o)}function E0(i,t){return i.next.i!==t.i&&i.prev.i!==t.i&&!R0(i,t)&&(oa(i,t)&&oa(t,i)&&C0(i,t)&&(Oe(i.prev,i,t.prev)||Oe(i,t.prev,t))||rr(i,t)&&Oe(i.prev,i,i.next)>0&&Oe(t.prev,t,t.next)>0)}function Oe(i,t,e){return(t.y-i.y)*(e.x-t.x)-(t.x-i.x)*(e.y-t.y)}function rr(i,t){return i.x===t.x&&i.y===t.y}function Lf(i,t,e,n){let s=yo(Oe(i,t,e)),r=yo(Oe(i,t,n)),a=yo(Oe(e,n,i)),o=yo(Oe(e,n,t));return!!(s!==r&&a!==o||s===0&&vo(i,e,t)||r===0&&vo(i,n,t)||a===0&&vo(e,i,n)||o===0&&vo(e,t,n))}function vo(i,t,e){return t.x<=Math.max(i.x,e.x)&&t.x>=Math.min(i.x,e.x)&&t.y<=Math.max(i.y,e.y)&&t.y>=Math.min(i.y,e.y)}function yo(i){return i>0?1:i<0?-1:0}function R0(i,t){let e=i;do{if(e.i!==i.i&&e.next.i!==i.i&&e.i!==t.i&&e.next.i!==t.i&&Lf(e,e.next,i,t))return!0;e=e.next}while(e!==i);return!1}function oa(i,t){return Oe(i.prev,i,i.next)<0?Oe(i,t,i.next)>=0&&Oe(i,i.prev,t)>=0:Oe(i,t,i.prev)<0||Oe(i,i.next,t)<0}function C0(i,t){let e=i,n=!1,s=(i.x+t.x)/2,r=(i.y+t.y)/2;do e.y>r!=e.next.y>r&&e.next.y!==e.y&&s<(e.next.x-e.x)*(r-e.y)/(e.next.y-e.y)+e.x&&(n=!n),e=e.next;while(e!==i);return n}function Df(i,t){let e=bh(i.i,i.x,i.y),n=bh(t.i,t.x,t.y),s=i.next,r=t.prev;return i.next=t,t.prev=i,e.next=s,s.prev=e,n.next=e,e.prev=n,r.next=n,n.prev=r,n}function Nd(i,t,e,n){let s=bh(i,t,e);return n?(s.next=n.next,s.prev=n,n.next.prev=s,n.next=s):(s.prev=s,s.next=s),s}function la(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function bh(i,t,e){return{i,x:t,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function P0(i,t,e,n){let s=0;for(let r=t,a=e-n;r<e;r+=n)s+=(i[a]-i[r])*(i[r+1]+i[a+1]),a=r;return s}var Mh=class{static triangulate(t,e,n=2){return p0(t,e,n)}},Zs=class i{static area(t){let e=t.length,n=0;for(let s=e-1,r=0;r<e;s=r++)n+=t[s].x*t[r].y-t[r].x*t[s].y;return n*.5}static isClockWise(t){return i.area(t)<0}static triangulateShape(t,e){let n=[],s=[],r=[];Fd(t),Ud(n,t);let a=t.length;e.forEach(Fd);for(let l=0;l<e.length;l++)s.push(a),a+=e[l].length,Ud(n,e[l]);let o=Mh.triangulate(n,s);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function Fd(i){let t=i.length;t>2&&i[t-1].equals(i[0])&&i.pop()}function Ud(i,t){for(let e=0;e<t.length;e++)i.push(t[e].x),i.push(t[e].y)}var ca=class i extends Go{constructor(t=1,e=0){let n=(1+Math.sqrt(5))/2,s=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new i(t.radius,t.detail)}};var We=class i extends pe{constructor(t=1,e=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:n,heightSegments:s};let r=t/2,a=e/2,o=Math.floor(n),l=Math.floor(s),c=o+1,h=l+1,d=t/o,u=e/l,m=[],f=[],v=[],p=[];for(let g=0;g<h;g++){let y=g*u-a;for(let _=0;_<c;_++){let b=_*d-r;f.push(b,-y,0),v.push(0,0,1),p.push(_/o),p.push(1-g/l)}}for(let g=0;g<l;g++)for(let y=0;y<o;y++){let _=y+c*g,b=y+c*(g+1),T=y+1+c*(g+1),S=y+1+c*g;m.push(_,b,S),m.push(b,T,S)}this.setIndex(m),this.setAttribute("position",new Te(f,3)),this.setAttribute("normal",new Te(v,3)),this.setAttribute("uv",new Te(p,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.width,t.height,t.widthSegments,t.heightSegments)}};var ha=class i extends pe{constructor(t=new sr([new Rt(0,.5),new Rt(-.5,-.5),new Rt(.5,-.5)]),e=12){super(),this.type="ShapeGeometry",this.parameters={shapes:t,curveSegments:e};let n=[],s=[],r=[],a=[],o=0,l=0;if(Array.isArray(t)===!1)c(t);else for(let h=0;h<t.length;h++)c(t[h]),this.addGroup(o,l,h),o+=l,l=0;this.setIndex(n),this.setAttribute("position",new Te(s,3)),this.setAttribute("normal",new Te(r,3)),this.setAttribute("uv",new Te(a,2));function c(h){let d=s.length/3,u=h.extractPoints(e),m=u.shape,f=u.holes;Zs.isClockWise(m)===!1&&(m=m.reverse());for(let p=0,g=f.length;p<g;p++){let y=f[p];Zs.isClockWise(y)===!0&&(f[p]=y.reverse())}let v=Zs.triangulateShape(m,f);for(let p=0,g=f.length;p<g;p++){let y=f[p];m=m.concat(y)}for(let p=0,g=m.length;p<g;p++){let y=m[p];s.push(y.x,y.y,0),r.push(0,0,1),a.push(y.x,y.y)}for(let p=0,g=v.length;p<g;p++){let y=v[p],_=y[0]+d,b=y[1]+d,T=y[2]+d;n.push(_,b,T),l+=3}}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON(),e=this.parameters.shapes;return I0(e,t)}static fromJSON(t,e){let n=[];for(let s=0,r=t.shapes.length;s<r;s++){let a=e[t.shapes[s]];n.push(a)}return new i(n,t.curveSegments)}};function I0(i,t){if(t.shapes=[],Array.isArray(i))for(let e=0,n=i.length;e<n;e++){let s=i[e];t.shapes.push(s.uuid)}else t.shapes.push(i.uuid);return t}var Bi=class i extends pe{constructor(t=1,e=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,h=[],d=new E,u=new E,m=[],f=[],v=[],p=[];for(let g=0;g<=n;g++){let y=[],_=g/n,b=a+_*o,T=t*Math.cos(b),S=Math.sqrt(t*t-T*T),x=0;g===0&&a===0?x=.5/e:g===n&&l===Math.PI&&(x=-.5/e);for(let M=0;M<=e;M++){let P=M/e,R=s+P*r;d.x=-S*Math.cos(R),d.y=T,d.z=S*Math.sin(R),f.push(d.x,d.y,d.z),u.copy(d).normalize(),v.push(u.x,u.y,u.z),p.push(P+x,1-_),y.push(c++)}h.push(y)}for(let g=0;g<n;g++)for(let y=0;y<e;y++){let _=h[g][y+1],b=h[g][y],T=h[g+1][y],S=h[g+1][y+1];(g!==0||a>0)&&m.push(_,b,S),(g!==n-1||l<Math.PI)&&m.push(b,T,S)}this.setIndex(m),this.setAttribute("position",new Te(f,3)),this.setAttribute("normal",new Te(v,3)),this.setAttribute("uv",new Te(p,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};var ji=class i extends pe{constructor(t=1,e=.4,n=12,s=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:n,tubularSegments:s,arc:r,thetaStart:a,thetaLength:o},n=Math.floor(n),s=Math.floor(s);let l=[],c=[],h=[],d=[],u=new E,m=new E,f=new E;for(let v=0;v<=n;v++){let p=a+v/n*o;for(let g=0;g<=s;g++){let y=g/s*r;m.x=(t+e*Math.cos(p))*Math.cos(y),m.y=(t+e*Math.cos(p))*Math.sin(y),m.z=e*Math.sin(p),c.push(m.x,m.y,m.z),u.x=t*Math.cos(y),u.y=t*Math.sin(y),f.subVectors(m,u).normalize(),h.push(f.x,f.y,f.z),d.push(g/s),d.push(v/n)}}for(let v=1;v<=n;v++)for(let p=1;p<=s;p++){let g=(s+1)*v+p-1,y=(s+1)*(v-1)+p-1,_=(s+1)*(v-1)+p,b=(s+1)*v+p;l.push(g,y,b),l.push(y,_,b)}this.setIndex(l),this.setAttribute("position",new Te(c,3)),this.setAttribute("normal",new Te(h,3)),this.setAttribute("uv",new Te(d,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new i(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};function ws(i){let t={};for(let e in i){t[e]={};for(let n in i[e]){let s=i[e][n];if(Od(s))s.isRenderTargetTexture?(Yt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][n]=null):t[e][n]=s.clone();else if(Array.isArray(s))if(Od(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();t[e][n]=r}else t[e][n]=s.slice();else t[e][n]=s}}return t}function xn(i){let t={};for(let e=0;e<i.length;e++){let n=ws(i[e]);for(let s in n)t[s]=n[s]}return t}function Od(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function L0(i){let t=[];for(let e=0;e<i.length;e++)t.push(i[e].clone());return t}function eu(i){let t=i.getRenderTarget();return t===null?i.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:fe.workingColorSpace}var Nf={clone:ws,merge:xn},D0=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,N0=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Ve=class extends Oi{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=D0,this.fragmentShader=N0,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=ws(t.uniforms),this.uniformsGroups=L0(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?e.uniforms[s]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[s]={type:"m4",value:a.toArray()}:e.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(e.extensions=n),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let n in t.uniforms){let s=t.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=e[s.value]||null;break;case"c":this.uniforms[n].value=new Gt().setHex(s.value);break;case"v2":this.uniforms[n].value=new Rt().fromArray(s.value);break;case"v3":this.uniforms[n].value=new E().fromArray(s.value);break;case"v4":this.uniforms[n].value=new Pe().fromArray(s.value);break;case"m3":this.uniforms[n].value=new Jt().fromArray(s.value);break;case"m4":this.uniforms[n].value=new jt().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let n in t.extensions)this.extensions[n]=t.extensions[n];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Zo=class extends Ve{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var ua=class extends Oi{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Gt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Gt(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Zl,this.normalScale=new Rt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Fn,this.combine=hl,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},ar=class extends Oi{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=gf,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},Jo=class extends Oi{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function Ws(i,t){return!i||i.constructor===t?i:typeof t.BYTES_PER_ELEMENT=="number"?new t(i):Array.prototype.slice.call(i)}function _o(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}var Qi=class{constructor(t,e,n,s){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new e.constructor(n),this.sampleValues=e,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,n=this._cachedIndex,s=e[n],r=e[n-1];n:{t:{let a;e:{i:if(!(t<s)){for(let o=n+2;;){if(s===void 0){if(t<r)break i;return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=s,s=e[++n],t<s)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(n=2,r=o);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=e[--n-1],t>=r)break t}a=n,n=0;break e}break n}for(;n<a;){let o=n+a>>>1;t<e[o]?a=o:n=o+1}if(s=e[n],r=e[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=e.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,t,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=t*s;for(let a=0;a!==s;++a)e[a]=n[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Ko=class extends Qi{constructor(t,e,n,s){super(t,e,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:gh,endingEnd:gh}}intervalChanged_(t,e,n){let s=this.parameterPositions,r=t-2,a=t+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case xh:r=t,o=2*e-n;break;case vh:r=s.length-2,o=e+s[r]-s[r+1];break;default:r=t,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case xh:a=t,l=2*n-e;break;case vh:a=1,l=n+s[1]-s[0];break;default:a=t-1,l=e}let c=(n-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,d=this._offsetNext,u=this._weightPrev,m=this._weightNext,f=(n-e)/(s-e),v=f*f,p=v*f,g=-u*p+2*u*v-u*f,y=(1+u)*p+(-1.5-2*u)*v+(-.5+u)*f+1,_=(-1-m)*p+(1.5+m)*v+.5*f,b=m*p-m*v;for(let T=0;T!==o;++T)r[T]=g*a[h+T]+y*a[c+T]+_*a[l+T]+b*a[d+T];return r}},jo=class extends Qi{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(n-e)/(s-e),d=1-h;for(let u=0;u!==o;++u)r[u]=a[c+u]*d+a[l+u]*h;return r}},Qo=class extends Qi{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t){return this.copySampleValue_(t-1)}},tl=class extends Qi{interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,d=this.outTangents;if(!h||!d){let f=(n-e)/(s-e),v=1-f;for(let p=0;p!==o;++p)r[p]=a[c+p]*v+a[l+p]*f;return r}let u=o*2,m=t-1;for(let f=0;f!==o;++f){let v=a[c+f],p=a[l+f],g=m*u+f*2,y=d[g],_=d[g+1],b=t*u+f*2,T=h[b],S=h[b+1],x=U0(n,e,y,T,s);r[f]=Ff(x,v,_,S,p)}return r}};function Ff(i,t,e,n,s){let r=1-i;return r*r*r*t+3*r*r*i*e+3*r*i*i*n+i*i*i*s}function F0(i,t,e,n,s){let r=1-i;return 3*r*r*(e-t)+6*r*i*(n-e)+3*i*i*(s-n)}function U0(i,t,e,n,s){let r=(i-t)/(s-t);for(let a=0;a<8;a++){let o=Ff(r,t,e,n,s)-i;if(Math.abs(o)<1e-10)break;let l=F0(r,t,e,n,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var On=class{constructor(t,e,n,s){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Ws(e,this.TimeBufferType),this.values=Ws(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,n;if(e.toJSON!==this.toJSON)n=e.toJSON(t);else{n={name:t.name,times:Ws(t.times,Array),values:Ws(t.values,Array)};let s=t.getInterpolation();s!==t.DefaultInterpolation&&(n.interpolation=s),_o(t.settings)&&(n.settings={inTangents:Ws(t.settings.inTangents,Array),outTangents:Ws(t.settings.outTangents,Array)})}return n.type=t.ValueTypeName,n}InterpolantFactoryMethodDiscrete(t){return new Qo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new jo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Ko(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new tl(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case Gr:e=this.InterpolantFactoryMethodDiscrete;break;case Fo:e=this.InterpolantFactoryMethodLinear;break;case wo:e=this.InterpolantFactoryMethodSmooth;break;case mh:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Yt("KeyframeTrack:",n),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Gr;case this.InterpolantFactoryMethodLinear:return Fo;case this.InterpolantFactoryMethodSmooth:return wo;case this.InterpolantFactoryMethodBezier:return mh}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]+=t;_o(this.settings)&&(kd(this.settings.inTangents,t),kd(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let n=0,s=e.length;n!==s;++n)e[n]*=t;_o(this.settings)&&(Bd(this.settings.inTangents,t),Bd(this.settings.outTangents,t))}return this}trim(t,e){let n=this.times,s=n.length,r=0,a=s-1;for(;r!==s&&n[r]<t;)++r;for(;a!==-1&&n[a]>e;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=n.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(qt("KeyframeTrack: Invalid value size in track.",this),t=!1);let n=this.times,s=this.values,r=n.length;r===0&&(qt("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){qt("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){qt("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(s!==void 0&&Om(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){qt("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===wo,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(s)l=!0;else{let d=o*n,u=d-n,m=d+n;for(let f=0;f!==n;++f){let v=e[d+f];if(v!==e[u+f]||v!==e[m+f]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let d=o*n,u=a*n;for(let m=0;m!==n;++m)e[u+m]=e[d+m]}++a}}if(r>0){t[a]=t[r];for(let o=r*n,l=a*n,c=0;c!==n;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*n)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),n=this.constructor,s=new n(this.name,t,e);return s.createInterpolant=this.createInterpolant,_o(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function kd(i,t){for(let e=0,n=i.length;e!==n;e+=2)i[e]+=t}function Bd(i,t){for(let e=0,n=i.length;e!==n;e+=2)i[e]*=t}On.prototype.ValueTypeName="";On.prototype.TimeBufferType=Float32Array;On.prototype.ValueBufferType=Float32Array;On.prototype.DefaultInterpolation=Fo;var ts=class extends On{constructor(t,e,n){super(t,e,n)}};ts.prototype.ValueTypeName="bool";ts.prototype.ValueBufferType=Array;ts.prototype.DefaultInterpolation=Gr;ts.prototype.InterpolantFactoryMethodLinear=void 0;ts.prototype.InterpolantFactoryMethodSmooth=void 0;var el=class extends On{constructor(t,e,n,s){super(t,e,n,s)}};el.prototype.ValueTypeName="color";var nl=class extends On{constructor(t,e,n,s){super(t,e,n,s)}};nl.prototype.ValueTypeName="number";var il=class extends Qi{constructor(t,e,n,s){super(t,e,n,s)}interpolate_(t,e,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-e)/(s-e),c=t*o;for(let h=c+o;c!==h;c+=4)Be.slerpFlat(r,0,a,c-o,a,c,l);return r}},da=class extends On{constructor(t,e,n,s){super(t,e,n,s)}InterpolantFactoryMethodLinear(t){return new il(this.times,this.values,this.getValueSize(),t)}};da.prototype.ValueTypeName="quaternion";da.prototype.InterpolantFactoryMethodSmooth=void 0;var es=class extends On{constructor(t,e,n){super(t,e,n)}};es.prototype.ValueTypeName="string";es.prototype.ValueBufferType=Array;es.prototype.DefaultInterpolation=Gr;es.prototype.InterpolantFactoryMethodLinear=void 0;es.prototype.InterpolantFactoryMethodSmooth=void 0;var sl=class extends On{constructor(t,e,n,s){super(t,e,n,s)}};sl.prototype.ValueTypeName="vector";var To={enabled:!1,files:{},add:function(i,t){this.enabled!==!1&&(zd(i)||(this.files[i]=t))},get:function(i){if(this.enabled!==!1&&!zd(i))return this.files[i]},remove:function(i){delete this.files[i]},clear:function(){this.files={}}};function zd(i){try{let t=i.slice(i.indexOf(":")+1);return new URL(t).protocol==="blob:"}catch{return!1}}var rl=class{constructor(t,e,n){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=n,this._abortController=null,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,d){return c.push(h,d),this},this.removeHandler=function(h){let d=c.indexOf(h);return d!==-1&&c.splice(d,2),this},this.getHandler=function(h){for(let d=0,u=c.length;d<u;d+=2){let m=c[d],f=c[d+1];if(m.global&&(m.lastIndex=0),m.test(h))return f}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Uf=new rl,or=class{constructor(t){this.manager=t!==void 0?t:Uf,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let n=this;return new Promise(function(s,r){n.load(t,s,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};or.DEFAULT_MATERIAL_NAME="__DEFAULT";var Xs=new WeakMap,al=class extends or{constructor(t){super(t)}load(t,e,n,s){this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let r=this,a=To.get(`image:${t}`);if(a!==void 0){if(a.complete===!0)r.manager.itemStart(t),setTimeout(function(){e&&e(a),r.manager.itemEnd(t)},0);else{let d=Xs.get(a);d===void 0&&(d=[],Xs.set(a,d)),d.push({onLoad:e,onError:s})}return a}let o=js("img");function l(){h(),e&&e(this);let d=Xs.get(this)||[];for(let u=0;u<d.length;u++){let m=d[u];m.onLoad&&m.onLoad(this)}Xs.delete(this),r.manager.itemEnd(t)}function c(d){h(),s&&s(d),To.remove(`image:${t}`);let u=Xs.get(this)||[];for(let m=0;m<u.length;m++){let f=u[m];f.onError&&f.onError(d)}Xs.delete(this),r.manager.itemError(t),r.manager.itemEnd(t)}function h(){o.removeEventListener("load",l,!1),o.removeEventListener("error",c,!1)}return o.addEventListener("load",l,!1),o.addEventListener("error",c,!1),t.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),To.add(`image:${t}`,o),r.manager.itemStart(t),o.fetchPriority=this.priority,o.src=t,o}};var vs=class extends or{constructor(t){super(t)}load(t,e,n,s){let r=new tn,a=new al(this.manager);return a.setPriority(this.priority),a.setCache(this.cache),a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(t,function(o){r.image=o,r.needsUpdate=!0,e!==void 0&&e(r)},n,s),r}},fa=class extends He{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Gt(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},pa=class extends fa{constructor(t,e,n){super(t,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(He.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Gt(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},ph=new jt,Vd=new E,Gd=new E,ol=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Rt(512,512),this.mapType=gn,this.map=null,this.mapPass=null,this.matrix=new jt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Ji,this._frameExtents=new Rt(1,1),this._viewportCount=1,this._viewports=[new Pe(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;Vd.setFromMatrixPosition(t.matrixWorld),e.position.copy(Vd),Gd.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(Gd),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,n,s){ph.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),n.setFromProjectionMatrix(ph,t.coordinateSystem,t.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;t.coordinateSystem===Ks||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(ph)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this.filterNode=t.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.autoUpdate=this.autoUpdate,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},bo=new E,Mo=new Be,gi=new E,ys=class extends He{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new jt,this.projectionMatrix=new jt,this.projectionMatrixInverse=new jt,this.coordinateSystem=Wn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(bo,Mo,gi),gi.x===1&&gi.y===1&&gi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(bo,Mo,gi.set(1,1,1)).invert()}updateWorldMatrix(t,e,n=!1){let s=super.updateWorldMatrix(t,e,n);return this.matrixWorld.decompose(bo,Mo,gi),gi.x===1&&gi.y===1&&gi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(bo,Mo,gi.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},Zi=new E,Hd=new Rt,Wd=new Rt,ln=class extends ys{constructor(t=50,e=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=Uo*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Gc*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Uo*2*Math.atan(Math.tan(Gc*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,n){Zi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Zi.x,Zi.y).multiplyScalar(-t/Zi.z),Zi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Zi.x,Zi.y).multiplyScalar(-t/Zi.z)}getViewSize(t,e){return this.getViewBounds(t,Hd,Wd),e.subVectors(Wd,Hd)}setViewOffset(t,e,n,s,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Gc*.5*this.fov)/this.zoom,n=2*e,s=this.aspect*n,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,e-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,e,e-n,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var ma=class extends ys{constructor(t=-1,e=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-t,a=n+t,o=s+e,l=s-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},Sh=class extends ol{constructor(){super(new ma(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},lr=class extends fa{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(He.DEFAULT_UP),this.updateMatrix(),this.target=new He,this.shadow=new Sh}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}};var ga=class extends pe{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}};var qs=-90,Ys=1,cr=class extends He{constructor(t,e,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new ln(qs,Ys,t,e);s.layers=this.layers,this.add(s);let r=new ln(qs,Ys,t,e);r.layers=this.layers,this.add(r);let a=new ln(qs,Ys,t,e);a.layers=this.layers,this.add(a);let o=new ln(qs,Ys,t,e);o.layers=this.layers,this.add(o);let l=new ln(qs,Ys,t,e);l.layers=this.layers,this.add(l);let c=new ln(qs,Ys,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[n,s,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===Wn)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Ks)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,d=t.getRenderTarget(),u=t.getActiveCubeFace(),m=t.getActiveMipmapLevel(),f=t.xr.enabled;t.xr.enabled=!1;let v=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let p=!1;t.isWebGLRenderer===!0?p=t.state.buffers.depth.getReversed():p=t.reversedDepthBuffer,t.setRenderTarget(n,0,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(n,1,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(n,2,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(n,3,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(n,4,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),n.texture.mipmapsAutoUpdate=v,t.setRenderTarget(n,5,s),p&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(d,u,m),t.xr.enabled=f,n.texture.needsPMREMUpdate=!0}},ll=class extends ln{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}};var nu="\\[\\]\\.:\\/",O0=new RegExp("["+nu+"]","g"),iu="[^"+nu+"]",k0="[^"+nu.replace("\\.","")+"]",B0=/((?:WC+[\/:])*)/.source.replace("WC",iu),z0=/(WCOD+)?/.source.replace("WCOD",k0),V0=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",iu),G0=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",iu),H0=new RegExp("^"+B0+z0+V0+G0+"$"),W0=["material","materials","bones","map"],So=["__proto__","constructor","prototype"],wh=class{constructor(t,e,n){let s=n||Le.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,s)}getValue(t,e){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(t,e)}setValue(t,e){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,n=t.length;e!==n;++e)t[e].unbind()}},Le=class i{constructor(t,e,n){this.path=e,this.parsedPath=n||i.parseTrackName(e),this.node=i.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,n){return t&&t.isAnimationObjectGroup?new i.Composite(t,e,n):new i(t,e,n)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(O0,"")}static parseTrackName(t){let e=H0.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let n={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);W0.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return n}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let n=t.skeleton.getBoneByName(e);if(n!==void 0)return n}if(t.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=n(o.children);if(l)return l}return null},s=n(t.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)t[e++]=n[s]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,n=e.objectName,s=e.propertyName,r=e.propertyIndex;if(t||(t=i.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Yt("PropertyBinding: No target node found for track: "+this.path+".");return}if(So.includes(n)||So.includes(e.objectIndex)||So.includes(s)||So.includes(r)){qt("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let c=e.objectIndex;switch(n){case"materials":if(!t.material){qt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){qt("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){qt("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){qt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){qt("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[n]===void 0){qt("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[n]}if(c!==void 0){if(t[c]===void 0){qt("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[s];if(a===void 0){let c=e.nodeName;qt("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!t.geometry){qt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){qt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}if(a[r]===void 0){qt("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Le.Composite=wh;Le.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Le.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Le.prototype.GetterByBindingType=[Le.prototype._getValue_direct,Le.prototype._getValue_array,Le.prototype._getValue_arrayElement,Le.prototype._getValue_toArray];Le.prototype.SetterByBindingTypeAndVersioning=[[Le.prototype._setValue_direct,Le.prototype._setValue_direct_setNeedsUpdate,Le.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Le.prototype._setValue_array,Le.prototype._setValue_array_setNeedsUpdate,Le.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Le.prototype._setValue_arrayElement,Le.prototype._setValue_arrayElement_setNeedsUpdate,Le.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Le.prototype._setValue_fromArray,Le.prototype._setValue_fromArray_setNeedsUpdate,Le.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var r1=new Float32Array(1);var cu=class cu{constructor(t,e,n,s){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,n,s)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let n=0;n<4;n++)this.elements[n]=t[n+e];return this}set(t,e,n,s){let r=this.elements;return r[0]=t,r[2]=e,r[1]=n,r[3]=s,this}};cu.prototype.isMatrix2=!0;var Ah=cu;function su(i,t,e,n){let s=X0(n);switch(e){case Wh:return i*t;case ml:return i*t/s.components*s.byteLength;case gl:return i*t/s.components*s.byteLength;case ss:return i*t*2/s.components*s.byteLength;case xl:return i*t*2/s.components*s.byteLength;case Xh:return i*t*3/s.components*s.byteLength;case Sn:return i*t*4/s.components*s.byteLength;case vl:return i*t*4/s.components*s.byteLength;case ya:case _a:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case ba:case Ma:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case _l:case Ml:return Math.max(i,16)*Math.max(t,8)/4;case yl:case bl:return Math.max(i,8)*Math.max(t,8)/2;case Sl:case wl:case Tl:case El:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*8;case Al:case Sa:case Rl:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case Cl:return Math.floor((i+3)/4)*Math.floor((t+3)/4)*16;case Pl:return Math.floor((i+4)/5)*Math.floor((t+3)/4)*16;case Il:return Math.floor((i+4)/5)*Math.floor((t+4)/5)*16;case Ll:return Math.floor((i+5)/6)*Math.floor((t+4)/5)*16;case Dl:return Math.floor((i+5)/6)*Math.floor((t+5)/6)*16;case Nl:return Math.floor((i+7)/8)*Math.floor((t+4)/5)*16;case Fl:return Math.floor((i+7)/8)*Math.floor((t+5)/6)*16;case Ul:return Math.floor((i+7)/8)*Math.floor((t+7)/8)*16;case Ol:return Math.floor((i+9)/10)*Math.floor((t+4)/5)*16;case kl:return Math.floor((i+9)/10)*Math.floor((t+5)/6)*16;case Bl:return Math.floor((i+9)/10)*Math.floor((t+7)/8)*16;case zl:return Math.floor((i+9)/10)*Math.floor((t+9)/10)*16;case Vl:return Math.floor((i+11)/12)*Math.floor((t+9)/10)*16;case Gl:return Math.floor((i+11)/12)*Math.floor((t+11)/12)*16;case Hl:case Wl:case Xl:return Math.ceil(i/4)*Math.ceil(t/4)*16;case ql:case Yl:return Math.ceil(i/4)*Math.ceil(t/4)*8;case wa:case $l:return Math.ceil(i/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function X0(i){switch(i){case gn:case zh:return{byteLength:1,components:1};case dr:case Vh:case ri:return{byteLength:2,components:1};case fl:case pl:return{byteLength:2,components:4};case si:case dl:case Mn:return{byteLength:4,components:1};case Gh:case Hh:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Yt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function sp(){let i=null,t=!1,e=null,n=null;function s(r,a){n=i.requestAnimationFrame(s),e(r,a)}return{start:function(){t!==!0&&e!==null&&i!==null&&(n=i.requestAnimationFrame(s),t=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){i=r}}}function Z0(i){let t=new WeakMap;function e(l,c){let h=l.array,d=l.usage,u=h.byteLength,m=i.createBuffer();i.bindBuffer(c,m),i.bufferData(c,h,d),l.onUploadCallback();let f;if(h instanceof Float32Array)f=i.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)f=i.HALF_FLOAT;else if(h instanceof Uint16Array)f=i.UNSIGNED_SHORT;else if(h instanceof Int16Array)f=i.SHORT;else if(h instanceof Uint32Array)f=i.UNSIGNED_INT;else if(h instanceof Int32Array)f=i.INT;else if(h instanceof Int8Array)f=i.BYTE;else if(h instanceof Uint8Array)f=i.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)f=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:m,type:f,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:u}}function n(l,c,h){let d=c.array,u=c.updateRanges;if(i.bindBuffer(h,l),u.length===0)i.bufferSubData(h,0,d);else{u.sort(s);let m=0;for(let f=1;f<u.length;f++){let v=u[m],p=u[f];p.start<=v.start+v.count+1?v.count=Math.max(v.count,p.start+p.count-v.start):(++m,u[m]=p)}u.length=m+1;for(let f=0,v=u.length;f<v;f++){let p=u[f];i.bufferSubData(h,p.start*d.BYTES_PER_ELEMENT,d,p.start,p.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),t.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=t.get(l);c&&(i.deleteBuffer(c.buffer),t.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let d=t.get(l);(!d||d.version<l.version)&&t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=t.get(l);if(h===void 0)t.set(l,e(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var J0=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,K0=`#ifdef USE_ALPHAHASH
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
#endif`,j0=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Q0=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,tg=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,eg=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,ng=`#ifdef USE_AOMAP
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
#endif`,ig=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,sg=`#ifdef USE_BATCHING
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
#endif`,rg=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,ag=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,og=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,lg=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,cg=`#ifdef USE_IRIDESCENCE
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
#endif`,hg=`#ifdef USE_BUMPMAP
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
#endif`,ug=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,dg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,fg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,pg=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,mg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,gg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,xg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,vg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,yg=`#define PI 3.141592653589793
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
} // validated`,_g=`vec3 transformedNormal = objectNormal;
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
#endif`,bg=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Mg=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Sg=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,wg=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Ag="gl_FragColor = linearToOutputTexel( gl_FragColor );",Tg=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Eg=`#ifdef USE_ENVMAP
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
#endif`,Rg=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Cg=`#ifdef USE_ENVMAP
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
#endif`,Pg=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Ig=`#ifdef USE_ENVMAP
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
#endif`,Lg=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Dg=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Ng=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Fg=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Ug=`#ifdef USE_GRADIENTMAP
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
}`,Og=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,kg=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Bg=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,zg=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,Vg=`#ifdef USE_ANISOTROPY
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
#endif`,Gg=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Hg=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Wg=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Xg=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,qg=`PhysicalMaterial material;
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
#endif`,Yg=`uniform sampler2D dfgLUT;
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
}`,$g=`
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
#endif`,Zg=`#if defined( RE_IndirectDiffuse )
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
#endif`,Jg=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Kg=`#if NUM_LIGHT_PROBE_GRIDS > 0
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
#endif`,jg=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Qg=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,tx=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,ex=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,nx=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,ix=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,sx=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,rx=`#if defined( USE_POINTS_UV )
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
#endif`,ax=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,ox=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,lx=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,cx=`#if defined( USE_MORPHCOLORS )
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
#endif`,hx=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,ux=`#ifdef USE_MORPHTARGETS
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
#endif`,dx=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,fx=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,px=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,mx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,gx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,xx=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,vx=`#ifdef USE_NORMALMAP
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
#endif`,yx=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,_x=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,bx=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Mx=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Sx=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,wx=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,Ax=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Tx=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,Ex=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Rx=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Cx=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Px=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,Ix=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,Lx=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,Dx=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,Nx=`float getShadowMask() {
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
}`,Fx=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Ux=`#ifdef USE_SKINNING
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
#endif`,Ox=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,kx=`#ifdef USE_SKINNING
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
#endif`,Bx=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,zx=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Vx=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Gx=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,Hx=`#ifdef USE_TRANSMISSION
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
#endif`,Wx=`#ifdef USE_TRANSMISSION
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
#endif`,Xx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,qx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Yx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,$x=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Zx=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Jx=`uniform sampler2D t2D;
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
}`,Kx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,jx=`uniform float backgroundBlurriness;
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
}`,Qx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,tv=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,ev=`#include <common>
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
}`,nv=`#if DEPTH_PACKING == 3200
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
}`,iv=`#define DISTANCE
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
}`,sv=`#define DISTANCE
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
}`,rv=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,av=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,ov=`uniform float scale;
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
}`,lv=`uniform vec3 diffuse;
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
}`,cv=`#include <common>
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
}`,hv=`uniform vec3 diffuse;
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
}`,uv=`#define LAMBERT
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
}`,dv=`#define LAMBERT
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
}`,fv=`#define MATCAP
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
}`,pv=`#define MATCAP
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
}`,mv=`#define NORMAL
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
}`,gv=`#define NORMAL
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
}`,xv=`#define PHONG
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
}`,vv=`#define PHONG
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
}`,yv=`#define STANDARD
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
}`,_v=`#define STANDARD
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
}`,bv=`#define TOON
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
}`,Mv=`#define TOON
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
}`,Sv=`uniform float size;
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
}`,wv=`uniform vec3 diffuse;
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
}`,Av=`#include <common>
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
}`,Tv=`uniform vec3 color;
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
}`,Ev=`uniform float rotation;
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
}`,Rv=`uniform vec3 diffuse;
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
}`,re={alphahash_fragment:J0,alphahash_pars_fragment:K0,alphamap_fragment:j0,alphamap_pars_fragment:Q0,alphatest_fragment:tg,alphatest_pars_fragment:eg,aomap_fragment:ng,aomap_pars_fragment:ig,batching_pars_vertex:sg,batching_vertex:rg,begin_vertex:ag,beginnormal_vertex:og,bsdfs:lg,iridescence_fragment:cg,bumpmap_pars_fragment:hg,clipping_planes_fragment:ug,clipping_planes_pars_fragment:dg,clipping_planes_pars_vertex:fg,clipping_planes_vertex:pg,color_fragment:mg,color_pars_fragment:gg,color_pars_vertex:xg,color_vertex:vg,common:yg,defaultnormal_vertex:_g,displacementmap_pars_vertex:bg,displacementmap_vertex:Mg,emissivemap_fragment:Sg,emissivemap_pars_fragment:wg,colorspace_fragment:Ag,colorspace_pars_fragment:Tg,envmap_fragment:Eg,envmap_common_pars_fragment:Rg,envmap_pars_fragment:Cg,envmap_pars_vertex:Pg,envmap_physical_pars_fragment:Vg,envmap_vertex:Ig,fog_vertex:Lg,fog_pars_vertex:Dg,fog_fragment:Ng,fog_pars_fragment:Fg,gradientmap_pars_fragment:Ug,lightmap_pars_fragment:Og,lights_lambert_fragment:kg,lights_lambert_pars_fragment:Bg,lights_pars_begin:zg,lights_toon_fragment:Gg,lights_toon_pars_fragment:Hg,lights_phong_fragment:Wg,lights_phong_pars_fragment:Xg,lights_physical_fragment:qg,lights_physical_pars_fragment:Yg,lights_fragment_begin:$g,lights_fragment_maps:Zg,lights_fragment_end:Jg,lightprobes_pars_fragment:Kg,logdepthbuf_fragment:jg,logdepthbuf_pars_fragment:Qg,logdepthbuf_pars_vertex:tx,logdepthbuf_vertex:ex,map_fragment:nx,map_pars_fragment:ix,map_particle_fragment:sx,map_particle_pars_fragment:rx,metalnessmap_fragment:ax,metalnessmap_pars_fragment:ox,morphinstance_vertex:lx,morphcolor_vertex:cx,morphnormal_vertex:hx,morphtarget_pars_vertex:ux,morphtarget_vertex:dx,normal_fragment_begin:fx,normal_fragment_maps:px,normal_pars_fragment:mx,normal_pars_vertex:gx,normal_vertex:xx,normalmap_pars_fragment:vx,clearcoat_normal_fragment_begin:yx,clearcoat_normal_fragment_maps:_x,clearcoat_pars_fragment:bx,iridescence_pars_fragment:Mx,opaque_fragment:Sx,packing:wx,premultiplied_alpha_fragment:Ax,project_vertex:Tx,dithering_fragment:Ex,dithering_pars_fragment:Rx,roughnessmap_fragment:Cx,roughnessmap_pars_fragment:Px,shadowmap_pars_fragment:Ix,shadowmap_pars_vertex:Lx,shadowmap_vertex:Dx,shadowmask_pars_fragment:Nx,skinbase_vertex:Fx,skinning_pars_vertex:Ux,skinning_vertex:Ox,skinnormal_vertex:kx,specularmap_fragment:Bx,specularmap_pars_fragment:zx,tonemapping_fragment:Vx,tonemapping_pars_fragment:Gx,transmission_fragment:Hx,transmission_pars_fragment:Wx,uv_pars_fragment:Xx,uv_pars_vertex:qx,uv_vertex:Yx,worldpos_vertex:$x,background_vert:Zx,background_frag:Jx,backgroundCube_vert:Kx,backgroundCube_frag:jx,cube_vert:Qx,cube_frag:tv,depth_vert:ev,depth_frag:nv,distance_vert:iv,distance_frag:sv,equirect_vert:rv,equirect_frag:av,linedashed_vert:ov,linedashed_frag:lv,meshbasic_vert:cv,meshbasic_frag:hv,meshlambert_vert:uv,meshlambert_frag:dv,meshmatcap_vert:fv,meshmatcap_frag:pv,meshnormal_vert:mv,meshnormal_frag:gv,meshphong_vert:xv,meshphong_frag:vv,meshphysical_vert:yv,meshphysical_frag:_v,meshtoon_vert:bv,meshtoon_frag:Mv,points_vert:Sv,points_frag:wv,shadow_vert:Av,shadow_frag:Tv,sprite_vert:Ev,sprite_frag:Rv},Ea=class extends bn{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let n={width:t,height:t,depth:1},s=[n,n,n,n,n,n];this.texture=new Jr(s),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},s=new Ki(5,5,5),r=new Ve({name:"CubemapFromEquirect",uniforms:ws(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:cn,blending:zi});r.uniforms.tEquirect.value=e;let a=new se(s,r),o=e.minFilter;return e.minFilter===mn&&(e.minFilter=ze),new cr(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,n=!0,s=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,n,s);t.setRenderTarget(r)}},Ql=class{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new cr(1,10,null),this._boxMesh=new se(new Ki(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let n;return t.mapping===Vi||t.mapping===is?(this._cubemapMaterial===null&&(this._cubemapMaterial=kf(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=Of(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=t,this.render(e,0,n),e}render(t,e,n){let s=this._boxMesh,r=this._cubeCamera;s.material=n,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,s),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=kf(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Of(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function tc(i,t,e){return new Ea(i,{minFilter:mn,generateMipmaps:t,type:ri,colorSpace:Hr,depthBuffer:e})}function mr(i,t,e){return new Ve({name:i,uniforms:t,vertexShader:re.cube_vert,fragmentShader:e,side:cn,blending:zi,depthTest:!1,depthWrite:!1})}function Of(i){return mr(i+"EquirectangularToCubemap",{envMap:{value:null}},`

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
	`)}function kf(i){return mr(i+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var Cv=256,Bf=256,Pv=512,du=class{constructor(t){this._cubeMapGenerator=new Ql(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,n=null){let s=e*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,a=Math.min(Math.max(Jl(6/r),16),Cv),o=Math.min(2*a,Bf),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);n!==null&&n.width!==a&&(n.dispose(),n=null),n===null&&(n=tc(a,!1,!1),n.texture.minFilter=ze);let d=this._getSourceTarget(t);this._blurMaterial===null&&(this._blurMaterial=Iv());let u=this._blurMaterial.uniforms;return u.envMap.value=d.texture,u.falloff.value=-.5/(h*h),u.level.value=Math.log2(d.width/o),u.sourceSize.value=o,u.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,s=t.mapping===Vi||t.mapping===is?e[0].width||e[0].image.width:e.width/8,r=Math.min(Math.max(Jl(s),Bf),Pv);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=tc(r,!0,!1)),this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}};function Iv(){return mr("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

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
	`)}var At={common:{diffuse:{value:new Gt(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Jt},alphaMap:{value:null},alphaMapTransform:{value:new Jt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Jt}},envmap:{envMap:{value:null},envMapRotation:{value:new Jt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Jt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Jt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Jt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Jt},normalScale:{value:new Rt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Jt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Jt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Jt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Jt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Gt(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new Gt(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Jt},alphaTest:{value:0},uvTransform:{value:new Jt}},sprite:{diffuse:{value:new Gt(16777215)},opacity:{value:1},center:{value:new Rt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Jt},alphaMap:{value:null},alphaMapTransform:{value:new Jt},alphaTest:{value:0}}},Ai={basic:{uniforms:xn([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.fog]),vertexShader:re.meshbasic_vert,fragmentShader:re.meshbasic_frag},lambert:{uniforms:xn([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.fog,At.lights,{emissive:{value:new Gt(0)},envMapIntensity:{value:1}}]),vertexShader:re.meshlambert_vert,fragmentShader:re.meshlambert_frag},phong:{uniforms:xn([At.common,At.specularmap,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.fog,At.lights,{emissive:{value:new Gt(0)},specular:{value:new Gt(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:re.meshphong_vert,fragmentShader:re.meshphong_frag},standard:{uniforms:xn([At.common,At.envmap,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.roughnessmap,At.metalnessmap,At.fog,At.lights,{emissive:{value:new Gt(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:re.meshphysical_vert,fragmentShader:re.meshphysical_frag},toon:{uniforms:xn([At.common,At.aomap,At.lightmap,At.emissivemap,At.bumpmap,At.normalmap,At.displacementmap,At.gradientmap,At.fog,At.lights,{emissive:{value:new Gt(0)}}]),vertexShader:re.meshtoon_vert,fragmentShader:re.meshtoon_frag},matcap:{uniforms:xn([At.common,At.bumpmap,At.normalmap,At.displacementmap,At.fog,{matcap:{value:null}}]),vertexShader:re.meshmatcap_vert,fragmentShader:re.meshmatcap_frag},points:{uniforms:xn([At.points,At.fog]),vertexShader:re.points_vert,fragmentShader:re.points_frag},dashed:{uniforms:xn([At.common,At.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:re.linedashed_vert,fragmentShader:re.linedashed_frag},depth:{uniforms:xn([At.common,At.displacementmap]),vertexShader:re.depth_vert,fragmentShader:re.depth_frag},normal:{uniforms:xn([At.common,At.bumpmap,At.normalmap,At.displacementmap,{opacity:{value:1}}]),vertexShader:re.meshnormal_vert,fragmentShader:re.meshnormal_frag},sprite:{uniforms:xn([At.sprite,At.fog]),vertexShader:re.sprite_vert,fragmentShader:re.sprite_frag},background:{uniforms:{uvTransform:{value:new Jt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:re.background_vert,fragmentShader:re.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Jt}},vertexShader:re.backgroundCube_vert,fragmentShader:re.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:re.cube_vert,fragmentShader:re.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:re.equirect_vert,fragmentShader:re.equirect_frag},distance:{uniforms:xn([At.common,At.displacementmap,{referencePosition:{value:new E},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:re.distance_vert,fragmentShader:re.distance_frag},shadow:{uniforms:xn([At.lights,At.fog,{color:{value:new Gt(0)},opacity:{value:1}}]),vertexShader:re.shadow_vert,fragmentShader:re.shadow_frag}};Ai.physical={uniforms:xn([Ai.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Jt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Jt},clearcoatNormalScale:{value:new Rt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Jt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Jt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Jt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Jt},sheen:{value:0},sheenColor:{value:new Gt(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Jt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Jt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Jt},transmissionSamplerSize:{value:new Rt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Jt},attenuationDistance:{value:0},attenuationColor:{value:new Gt(0)},specularColor:{value:new Gt(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Jt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Jt},anisotropyVector:{value:new Rt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Jt}}]),vertexShader:re.meshphysical_vert,fragmentShader:re.meshphysical_frag};var Kl={r:0,b:0,g:0},Lv=new jt,rp=new Jt;rp.set(-1,0,0,0,1,0,0,0,1);function Dv(i,t,e,n,s,r){let a=new Gt(0),o=s===!0?0:1,l,c,h=null,d=0,u=null,m=new WeakMap,f=null;function v(T){let S=T.isScene===!0?T.background:null;if(S&&S.isTexture){let x=S.mapping;(x===Vi||x===is||x===xa||x===va)&&T.backgroundBlurriness>0&&S.isPMREMTexture===!1?S=p(T):S=t.get(S)}return S}function p(T){let S=T.background,x=m.get(T);x===void 0&&(x={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){x.texture.removeEventListener("dispose",x.onTextureDispose),x.texture=null,x.renderTarget.dispose(),x.renderTarget=null}},m.set(T,x));let M=T.backgroundBlurriness;if(x.texture!==S||x.version!==S.pmremVersion||x.blurriness!==M){let P=S.image;if(!(P&&(S.isCubeTexture===!0?P.length===6&&P.includes(void 0)===!1:P.height>0)))return null;f===null&&(f=new du(i)),x.renderTarget=f.fromTexture(S,M,x.renderTarget),x.texture!==S&&(x.texture!==null&&x.texture.removeEventListener("dispose",x.onTextureDispose),S.addEventListener("dispose",x.onTextureDispose),x.texture=S),x.version=S.pmremVersion,x.blurriness=M}return x.renderTarget.texture}function g(T){let S=!1,x=v(T);x===null?_(a,o):x&&x.isColor&&(_(x,1),S=!0);let M=i.xr.getEnvironmentBlendMode();M==="additive"?e.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(i.autoClear||S)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function y(T,S){let x=v(S);x&&x.isCubeTexture?(c===void 0&&(c=new se(new Ki(1,1,1),new Ve({name:"BackgroundCubeMaterial",uniforms:ws(Ai.backgroundCube.uniforms),vertexShader:Ai.backgroundCube.vertexShader,fragmentShader:Ai.backgroundCube.fragmentShader,side:cn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,P,R){this.matrixWorld.copyPosition(R.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=x,c.material.uniforms.backgroundBlurriness.value=S.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(Lv.makeRotationFromEuler(S.backgroundRotation)).transpose(),x.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(rp),c.material.toneMapped=fe.getTransfer(x.colorSpace)!==be,(h!==x||d!==x.version||u!==i.toneMapping)&&(c.material.needsUpdate=!0,h=x,d=x.version,u=i.toneMapping),c.layers.enableAll(),T.unshift(c,c.geometry,c.material,0,0,null)):x&&x.isTexture&&(l===void 0&&(l=new se(new We(2,2),new Ve({name:"BackgroundMaterial",uniforms:ws(Ai.background.uniforms),vertexShader:Ai.background.vertexShader,fragmentShader:Ai.background.fragmentShader,side:ns,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=x,l.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,l.material.toneMapped=fe.getTransfer(x.colorSpace)!==be,x.matrixAutoUpdate===!0&&x.updateMatrix(),l.material.uniforms.uvTransform.value.copy(x.matrix),(h!==x||d!==x.version||u!==i.toneMapping)&&(l.material.needsUpdate=!0,h=x,d=x.version,u=i.toneMapping),l.layers.enableAll(),T.unshift(l,l.geometry,l.material,0,0,null))}function _(T,S){T.getRGB(Kl,eu(i)),e.buffers.color.setClear(Kl.r,Kl.g,Kl.b,S,r)}function b(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),m=new WeakMap,f!==null&&(f.dispose(),f=null)}return{getClearColor:function(){return a},setClearColor:function(T,S=1){a.set(T),o=S,_(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(T){o=T,_(a,o)},render:g,addToRenderList:y,dispose:b}}function Nv(i,t){let e=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=u(null),r=s,a=!1;function o(C,N,L,k,W){let j=!1,G=d(C,k,L,N);r!==G&&(r=G,c(r.object)),j=m(C,k,L,W),j&&f(C,k,L,W),W!==null&&t.update(W,i.ELEMENT_ARRAY_BUFFER),(j||a)&&(a=!1,b(C,N,L,k),W!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,t.get(W).buffer))}function l(){return i.createVertexArray()}function c(C){return i.bindVertexArray(C)}function h(C){return i.deleteVertexArray(C)}function d(C,N,L,k){let W=k.wireframe===!0,j=n[N.id];j===void 0&&(j={},n[N.id]=j);let G=C.isInstancedMesh===!0?C.id:0,it=j[G];it===void 0&&(it={},j[G]=it);let Z=it[L.id];Z===void 0&&(Z={},it[L.id]=Z);let B=Z[W];return B===void 0&&(B=u(l()),Z[W]=B),B}function u(C){let N=[],L=[],k=[];for(let W=0;W<e;W++)N[W]=0,L[W]=0,k[W]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:N,enabledAttributes:L,attributeDivisors:k,object:C,attributes:{},index:null}}function m(C,N,L,k){let W=r.attributes,j=N.attributes,G=0,it=L.getAttributes();for(let Z in it)if(it[Z].location>=0){let O=W[Z],$=j[Z];if($===void 0&&(Z==="instanceMatrix"&&C.instanceMatrix&&($=C.instanceMatrix),Z==="instanceColor"&&C.instanceColor&&($=C.instanceColor)),O===void 0||O.attribute!==$||$&&O.data!==$.data)return!0;G++}return r.attributesNum!==G||r.index!==k}function f(C,N,L,k){let W={},j=N.attributes,G=0,it=L.getAttributes();for(let Z in it)if(it[Z].location>=0){let O=j[Z];O===void 0&&(Z==="instanceMatrix"&&C.instanceMatrix&&(O=C.instanceMatrix),Z==="instanceColor"&&C.instanceColor&&(O=C.instanceColor));let $={};$.attribute=O,O&&O.data&&($.data=O.data),W[Z]=$,G++}r.attributes=W,r.attributesNum=G,r.index=k}function v(){let C=r.newAttributes;for(let N=0,L=C.length;N<L;N++)C[N]=0}function p(C){g(C,0)}function g(C,N){let L=r.newAttributes,k=r.enabledAttributes,W=r.attributeDivisors;L[C]=1,k[C]===0&&(i.enableVertexAttribArray(C),k[C]=1),W[C]!==N&&(i.vertexAttribDivisor(C,N),W[C]=N)}function y(){let C=r.newAttributes,N=r.enabledAttributes;for(let L=0,k=N.length;L<k;L++)N[L]!==C[L]&&(i.disableVertexAttribArray(L),N[L]=0)}function _(C,N,L,k,W,j,G){G===!0?i.vertexAttribIPointer(C,N,L,W,j):i.vertexAttribPointer(C,N,L,k,W,j)}function b(C,N,L,k){v();let W=k.attributes,j=L.getAttributes(),G=N.defaultAttributeValues;for(let it in j){let Z=j[it];if(Z.location>=0){let B=W[it];if(B===void 0&&(it==="instanceMatrix"&&C.instanceMatrix&&(B=C.instanceMatrix),it==="instanceColor"&&C.instanceColor&&(B=C.instanceColor)),B!==void 0){let O=B.normalized,$=B.itemSize,rt=t.get(B);if(rt===void 0)continue;let X=rt.buffer,at=rt.type,ut=rt.bytesPerElement,ft=at===i.INT||at===i.UNSIGNED_INT||B.gpuType===dl;if(B.isInterleavedBufferAttribute){let ct=B.data,kt=ct.isInterleavedBuffer===!0?ct.stride:ct.itemSize,Me=B.offset;if(ct.isInstancedInterleavedBuffer||ct.isInstancedBufferAttribute){for(let Ht=0;Ht<Z.locationSize;Ht++)g(Z.location+Ht,ct.meshPerAttribute);C.isInstancedMesh!==!0&&k._maxInstanceCount===void 0&&(k._maxInstanceCount=ct.meshPerAttribute*ct.count)}else for(let Ht=0;Ht<Z.locationSize;Ht++)p(Z.location+Ht);i.bindBuffer(i.ARRAY_BUFFER,X);for(let Ht=0;Ht<Z.locationSize;Ht++)_(Z.location+Ht,$/Z.locationSize,at,O,kt*ut,(Me+$/Z.locationSize*Ht)*ut,ft)}else{if(B.isInstancedBufferAttribute){for(let ct=0;ct<Z.locationSize;ct++)g(Z.location+ct,B.meshPerAttribute);C.isInstancedMesh!==!0&&k._maxInstanceCount===void 0&&(k._maxInstanceCount=B.meshPerAttribute*B.count)}else for(let ct=0;ct<Z.locationSize;ct++)p(Z.location+ct);i.bindBuffer(i.ARRAY_BUFFER,X);for(let ct=0;ct<Z.locationSize;ct++)_(Z.location+ct,$/Z.locationSize,at,O,$*ut,$/Z.locationSize*ct*ut,ft)}}else if(G!==void 0){let O=G[it];if(O!==void 0)switch(O.length){case 2:i.vertexAttrib2fv(Z.location,O);break;case 3:i.vertexAttrib3fv(Z.location,O);break;case 4:i.vertexAttrib4fv(Z.location,O);break;default:i.vertexAttrib1fv(Z.location,O)}}}}y()}function T(){P();for(let C in n){let N=n[C];for(let L in N){let k=N[L];for(let W in k){let j=k[W];for(let G in j)h(j[G].object),delete j[G];delete k[W]}}delete n[C]}}function S(C){if(n[C.id]===void 0)return;let N=n[C.id];for(let L in N){let k=N[L];for(let W in k){let j=k[W];for(let G in j)h(j[G].object),delete j[G];delete k[W]}}delete n[C.id]}function x(C){for(let N in n){let L=n[N];for(let k in L){let W=L[k];if(W[C.id]===void 0)continue;let j=W[C.id];for(let G in j)h(j[G].object),delete j[G];delete W[C.id]}}}function M(C){for(let N in n){let L=n[N],k=C.isInstancedMesh===!0?C.id:0,W=L[k];if(W!==void 0){for(let j in W){let G=W[j];for(let it in G)h(G[it].object),delete G[it];delete W[j]}delete L[k],Object.keys(L).length===0&&delete n[N]}}}function P(){R(),a=!0,r!==s&&(r=s,c(r.object))}function R(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:P,resetDefaultState:R,dispose:T,releaseStatesOfGeometry:S,releaseStatesOfObject:M,releaseStatesOfProgram:x,initAttributes:v,enableAttribute:p,disableUnusedAttributes:y}}function Fv(i,t,e){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),e.update(c,n,1)}function a(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),e.update(c,n,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let u=0;for(let m=0;m<h;m++)u+=c[m];e.update(u,n,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function Uv(i,t,e,n){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){let x=t.get("EXT_texture_filter_anisotropic");s=i.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(x){return!(x!==Sn&&n.convert(x)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(x){let M=x===ri&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(x!==gn&&x!==Mn&&!M&&n.convert(x)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(x){if(x==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";x="mediump"}return x==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Yt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let d=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),u=e.logarithmicDepthBuffer===!0&&d===!1;e.reversedDepthBuffer===!0&&d===!1&&Yt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&d===!0&&Yt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let m=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),f=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),v=i.getParameter(i.MAX_TEXTURE_SIZE),p=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),g=i.getParameter(i.MAX_VERTEX_ATTRIBS),y=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),_=i.getParameter(i.MAX_VARYING_VECTORS),b=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),T=i.getParameter(i.MAX_SAMPLES),S=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:d,maxTextures:m,maxVertexTextures:f,maxTextureSize:v,maxCubemapSize:p,maxAttributes:g,maxVertexUniforms:y,maxVaryings:_,maxFragmentUniforms:b,maxSamples:T,samples:S}}function Ov(i){let t=this,e=null,n=0,s=!1,r=!1,a=new ii,o=new Jt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(d,u){let m=d.length!==0||u||n!==0||s;return s=u,n=d.length,m},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(d,u){e=h(d,u,0)},this.setState=function(d,u,m){let f=d.clippingPlanes,v=d.clipIntersection,p=d.clipShadows,g=i.get(d);if(!s||f===null||f.length===0||r&&!p)r?h(null):c();else{let y=r?0:n,_=y*4,b=g.clippingState||null;l.value=b,b=h(f,u,_,m);for(let T=0;T!==_;++T)b[T]=e[T];g.clippingState=b,this.numIntersection=v?this.numPlanes:0,this.numPlanes+=y}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=n>0),t.numPlanes=n,t.numIntersection=0}function h(d,u,m,f){let v=d!==null?d.length:0,p=null;if(v!==0){if(p=l.value,f!==!0||p===null){let g=m+v*4,y=u.matrixWorldInverse;o.getNormalMatrix(y),(p===null||p.length<g)&&(p=new Float32Array(g));for(let _=0,b=m;_!==v;++_,b+=4)a.copy(d[_]).applyMatrix4(y,o),a.normal.toArray(p,b),p[b+3]=a.constant}l.value=p,l.needsUpdate=!0}return t.numPlanes=v,t.numIntersection=0,p}}var zf=256,kv=3,Bv=20,ap=256,op=16,zv=3,Vv=new E,Gv=new Gt,ec=class i{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Ql(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,n=.1,s=100,r={}){let{size:a=256,position:o=Vv}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);let d=l.autoClear,u=l.autoClearColor,m=l.autoClearDepth,f=l.autoClearStencil,v=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,v===null&&(t.background=l.getClearColor(Gv));let p=new cr(n,s,h);return p.position.copy(o),p.update(l,t),l.autoClear=d,l.autoClearColor=u,l.autoClearDepth=m,l.autoClearStencil=f,t.background=v,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(zf,Jl(t))}_fromTexture(t,e){t.mapping===Vi||t.mapping===is?this._setSize(t.image.length===0?zf:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let n=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let t=this._cubeSize,e=tc(t,!1,!1),n=Math.log2(t)-kv;for(let s=0;s<=n;s++)e.texture.mipmaps.push({width:t>>s,height:t>>s});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==e||t&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=tc(e,!0,t)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=Hv(),this._integrationMaterial=Wv());let e=this._cubeSize,n=t.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/op);for(let a=0;a<=n;a++){let o=i.lodToRoughness(a,n);if(a>n-zv)r.roughness.value=o,this._cubeMapGenerator.render(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(ap*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._cubeMapGenerator.render(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=Xv());let n=this._blurMaterial,s=n.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(t,0,n),s.envMap.value=t.texture,this._cubeMapGenerator.render(r,0,n)}};function Hv(){return mr("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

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
	`)}function Wv(){return mr("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:op}},`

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
	`)}function Xv(){return mr("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Bv}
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
	`)}function qv(i){let t=new WeakMap,e=new WeakMap,n=null;function s(u,m=!1){return u==null?null:m?a(u):r(u)}function r(u){if(u&&u.isTexture){let m=u.mapping;if(m===xa||m===va)if(t.has(u)){let f=t.get(u).texture;return o(f,u.mapping)}else{let f=u.image;if(f&&f.height>0){let v=new Ea(f.height);return v.fromEquirectangularTexture(i,u),t.set(u,v),u.addEventListener("dispose",c),o(v.texture,u.mapping)}else return null}}return u}function a(u){if(u&&u.isTexture&&u.isPMREMTexture!==!0){let m=u.mapping,f=m===xa||m===va,v=m===Vi||m===is;if(f||v){let p=e.get(u),g=p!==void 0?p.texture.pmremVersion:0;if(u.isRenderTargetTexture&&u.pmremVersion!==g)return n===null&&(n=new ec(i)),p=f?n.fromEquirectangular(u,p):n.fromCubemap(u,p),p.texture.pmremVersion=u.pmremVersion,e.set(u,p),p.texture;if(p!==void 0)return p.texture;{let y=u.image;return f&&y&&y.height>0||v&&y&&l(y)?(n===null&&(n=new ec(i)),p=f?n.fromEquirectangular(u):n.fromCubemap(u),p.texture.pmremVersion=u.pmremVersion,e.set(u,p),u.addEventListener("dispose",h),p.texture):null}}}return u}function o(u,m){return m===xa?u.mapping=Vi:m===va&&(u.mapping=is),u}function l(u){let m=0,f=6;for(let v=0;v<f;v++)u[v]!==void 0&&m++;return m===f}function c(u){let m=u.target;m.removeEventListener("dispose",c);let f=t.get(m);f!==void 0&&(t.delete(m),f.dispose())}function h(u){let m=u.target;m.removeEventListener("dispose",h);let f=e.get(m);f!==void 0&&(e.delete(m),f.dispose())}function d(){t=new WeakMap,e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:d}}function Yv(i){let t={};function e(n){if(t[n]!==void 0)return t[n];let s=i.getExtension(n);return t[n]=s,s}return{has:function(n){return e(n)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(n){let s=e(n);return s===null&&xi("WebGLRenderer: "+n+" extension not supported."),s}}}function $v(i,t,e,n){let s={},r=new WeakMap,a=new FinalizationRegistry(f=>delete s[f]);function o(f){l(f.target)}function l(f){f.index!==null&&t.remove(f.index);for(let p in f.attributes)t.remove(f.attributes[p]);f.removeEventListener("dispose",o),delete s[f.id],a.unregister(f);let v=r.get(f);v&&(t.remove(v),r.delete(f)),n.releaseStatesOfGeometry(f),f.isInstancedBufferGeometry===!0&&delete f._maxInstanceCount,e.memory.geometries--}function c(f,v){return s[v.id]!==void 0||(v.addEventListener("dispose",o),s[v.id]=new WeakRef(v),a.register(v,v.id,v),e.memory.geometries++),v}function h(f){let v=f.attributes;for(let p in v)t.update(v[p],i.ARRAY_BUFFER)}function d(f){let v=f.index,p=f.attributes.position,g=0;if(p===void 0)return;let y=v!==null?v.count:p.count-1,_=p.count>=65535?$r:Yr,b=new _(Math.ceil(y/3)*6,1),T=b.array;if(v!==null){let x=v.array;g=v.version;for(let M=0,P=0;M<y;M+=3){let R=x[M+0],C=x[M+1],N=x[M+2];T[P++]=R,T[P++]=C,T[P++]=C,T[P++]=N,T[P++]=N,T[P++]=R}}else{g=p.version;for(let x=0,M=0;x<y;x+=3){let P=x+0,R=x+1,C=x+2;T[M++]=P,T[M++]=R,T[M++]=R,T[M++]=C,T[M++]=C,T[M++]=P}}b.version=g;let S=r.get(f);S&&t.remove(S),r.set(f,b)}function u(f){let v=r.get(f);if(v){let p=f.index;p!==null&&v.version<p.version&&d(f)}else d(f);return r.get(f)}function m(){for(let f in s){let v=s[f].deref();v!==void 0&&l(v)}}return{get:c,update:h,getWireframeAttribute:u,dispose:m}}function Zv(i,t,e){let n;function s(d){n=d}let r,a;function o(d){r=d.type,a=d.bytesPerElement}function l(d,u){i.drawElements(n,u,r,d*a),e.update(u,n,1)}function c(d,u,m){m!==0&&(i.drawElementsInstanced(n,u,r,d*a,m),e.update(u,n,m))}function h(d,u,m){if(m===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,u,0,r,d,0,m);let v=0;for(let p=0;p<m;p++)v+=u[p];e.update(v,n,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Jv(i){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(e.calls++,a){case i.TRIANGLES:e.triangles+=o*(r/3);break;case i.LINES:e.lines+=o*(r/2);break;case i.LINE_STRIP:e.lines+=o*(r-1);break;case i.LINE_LOOP:e.lines+=o*r;break;case i.POINTS:e.points+=o*r;break;default:qt("WebGLInfo: Unknown draw mode:",a);break}}function s(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:s,update:n}}function Kv(i,t,e){let n=new WeakMap,s=new Pe;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,d=h!==void 0?h.length:0,u=n.get(o);if(u===void 0||u.count!==d){let P=function(){x.dispose(),n.delete(o),o.removeEventListener("dispose",P)};u!==void 0&&u.texture.dispose();let m=o.morphAttributes.position!==void 0,f=o.morphAttributes.normal!==void 0,v=o.morphAttributes.color!==void 0,p=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],y=o.morphAttributes.color||[],_=0;m===!0&&(_=1),f===!0&&(_=2),v===!0&&(_=3);let b=o.attributes.position.count*_,T=1;b>t.maxTextureSize&&(T=Math.ceil(b/t.maxTextureSize),b=t.maxTextureSize);let S=new Float32Array(b*T*4*d),x=new fs(S,b,T,d);x.type=Mn,x.needsUpdate=!0;let M=_*4;for(let R=0;R<d;R++){let C=p[R],N=g[R],L=y[R],k=b*T*4*R;for(let W=0;W<C.count;W++){let j=W*M;m===!0&&(s.fromBufferAttribute(C,W),S[k+j+0]=s.x,S[k+j+1]=s.y,S[k+j+2]=s.z,S[k+j+3]=0),f===!0&&(s.fromBufferAttribute(N,W),S[k+j+4]=s.x,S[k+j+5]=s.y,S[k+j+6]=s.z,S[k+j+7]=0),v===!0&&(s.fromBufferAttribute(L,W),S[k+j+8]=s.x,S[k+j+9]=s.y,S[k+j+10]=s.z,S[k+j+11]=L.itemSize===4?s.w:1)}}u={count:d,texture:x,size:new Rt(b,T)},n.set(o,u),o.addEventListener("dispose",P)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",a.morphTexture,e);else{let m=0;for(let v=0;v<c.length;v++)m+=c[v];let f=o.morphTargetsRelative?1:1-m;l.getUniforms().setValue(i,"morphTargetBaseInfluence",f),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",u.texture,e),l.getUniforms().setValue(i,"morphTargetsTextureSize",u.size)}return{update:r}}function jv(i,t,e,n,s){let r=new WeakMap;function a(c){let h=s.render.frame,d=c.geometry,u=t.get(c,d);if(r.get(u)!==h&&(t.update(u),r.set(u,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let m=c.skeleton;r.get(m)!==h&&(m.update(),r.set(m,h))}return u}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}var Qv={[Ih]:"LINEAR_TONE_MAPPING",[Lh]:"REINHARD_TONE_MAPPING",[Dh]:"CINEON_TONE_MAPPING",[Nh]:"ACES_FILMIC_TONE_MAPPING",[Uh]:"AGX_TONE_MAPPING",[Oh]:"NEUTRAL_TONE_MAPPING",[Fh]:"CUSTOM_TONE_MAPPING"};function ty(i,t,e,n,s,r){let a=new bn(t,e,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new pe;h.setAttribute("position",new Te([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new Te([0,2,0,0,2,0],2));let d=new Zo({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),u=new se(h,d),m=new ma(-1,1,1,-1,0,1),f=null,v=null,p=!1,g,y=null,_=[],b=!1,T=performance.now();this.setSize=function(S,x){a.setSize(S,x),o!==null&&o.setSize(S,x),l!==null&&l.setSize(S,x);for(let M=0;M<_.length;M++){let P=_[M];P.setSize&&P.setSize(S,x)}},this.setEffects=function(S){_=S,b=_.length>0&&_[0].isRenderPass===!0;let x=a.width,M=a.height;_.length>0&&o===null&&(o=new bn(x,M,{type:ri,depthBuffer:!1,stencilBuffer:!1}),l=new bn(x,M,{type:ri,depthBuffer:!1,stencilBuffer:!1}));let P=s===!0&&_.some(R=>R.needsDepthTexture===!0);P!==(a.depthTexture!==null)&&(P===!0&&c===null&&(c=new ki(x,M),r===!0&&(c.format=Si,c.type=Ss)),a.dispose(),a.depthTexture=P?c:null,a.resolveDepthBuffer=P,a.storeMultisampledDepthBuffer=P);for(let R=0;R<_.length;R++){let C=_[R];C.setSize&&C.setSize(x,M),P&&C.needsDepthTexture===!0&&C.setDepthTexture&&C.setDepthTexture(c)}},this.begin=function(S,x){if(p||S.toneMapping===Mi&&_.length===0)return!1;if(y=x,x!==null){let M=x.width,P=x.height;(a.width!==M||a.height!==P)&&this.setSize(M,P)}return b===!1&&S.setRenderTarget(a),g=S.toneMapping,S.toneMapping=Mi,!0},this.hasRenderPass=function(){return b},this.end=function(S){S.toneMapping=g,p=!0;let x=performance.now(),M=(x-T)/1e3;T=x;let P=a,R=o;for(let C=0;C<_.length;C++){let N=_[C];N.enabled!==!1&&(N.render(S,R,P,M),N.needsSwap!==!1&&(P=R,R=R===o?l:o))}if(f!==S.outputColorSpace||v!==S.toneMapping){f=S.outputColorSpace,v=S.toneMapping,d.defines={},fe.getTransfer(f)===be&&(d.defines.SRGB_TRANSFER="");let C=Qv[v];C&&(d.defines[C]=""),d.needsUpdate=!0}d.uniforms.tDiffuse.value=P.texture,S.setRenderTarget(y),S.render(u,m),y=null,p=!1},this.isCompositing=function(){return p},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),d.dispose()}}var lp=new tn,cp=new ki(1,1),hp=new jr(1),up=new fs,dp=new Bo,fp=new Jr,Vf=[],Gf=[],Hf=new Float32Array(16),Wf=new Float32Array(9),Xf=new Float32Array(4);function gr(i,t,e){let n=i[0];if(n<=0||n>0)return i;let s=t*e,r=Vf[s];if(r===void 0&&(r=new Float32Array(s),Vf[s]=r),t!==0){n.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,i[a].toArray(r,o)}return r}function $e(i,t){if(i.length!==t.length)return!1;for(let e=0,n=i.length;e<n;e++)if(i[e]!==t[e])return!1;return!0}function Ze(i,t){for(let e=0,n=t.length;e<n;e++)i[e]=t[e]}function ic(i,t){let e=Gf[t];e===void 0&&(e=new Int32Array(t),Gf[t]=e);for(let n=0;n!==t;++n)e[n]=i.allocateTextureUnit();return e}function ey(i,t){let e=this.cache;e[0]!==t&&(i.uniform1f(this.addr,t),e[0]=t)}function ny(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if($e(e,t))return;i.uniform2fv(this.addr,t),Ze(e,t)}}function iy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(i.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if($e(e,t))return;i.uniform3fv(this.addr,t),Ze(e,t)}}function sy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if($e(e,t))return;i.uniform4fv(this.addr,t),Ze(e,t)}}function ry(i,t){let e=this.cache,n=t.elements;if(n===void 0){if($e(e,t))return;i.uniformMatrix2fv(this.addr,!1,t),Ze(e,t)}else{if($e(e,n))return;Xf.set(n),i.uniformMatrix2fv(this.addr,!1,Xf),Ze(e,n)}}function ay(i,t){let e=this.cache,n=t.elements;if(n===void 0){if($e(e,t))return;i.uniformMatrix3fv(this.addr,!1,t),Ze(e,t)}else{if($e(e,n))return;Wf.set(n),i.uniformMatrix3fv(this.addr,!1,Wf),Ze(e,n)}}function oy(i,t){let e=this.cache,n=t.elements;if(n===void 0){if($e(e,t))return;i.uniformMatrix4fv(this.addr,!1,t),Ze(e,t)}else{if($e(e,n))return;Hf.set(n),i.uniformMatrix4fv(this.addr,!1,Hf),Ze(e,n)}}function ly(i,t){let e=this.cache;t=Number(t),e[0]!==t&&(i.uniform1i(this.addr,t),e[0]=t)}function cy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if($e(e,t))return;i.uniform2iv(this.addr,t),Ze(e,t)}}function hy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if($e(e,t))return;i.uniform3iv(this.addr,t),Ze(e,t)}}function uy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if($e(e,t))return;i.uniform4iv(this.addr,t),Ze(e,t)}}function dy(i,t){let e=this.cache;e[0]!==t&&(i.uniform1ui(this.addr,t),e[0]=t)}function fy(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(i.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if($e(e,t))return;i.uniform2uiv(this.addr,t),Ze(e,t)}}function py(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(i.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if($e(e,t))return;i.uniform3uiv(this.addr,t),Ze(e,t)}}function my(i,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(i.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if($e(e,t))return;i.uniform4uiv(this.addr,t),Ze(e,t)}}function sc(i){return i.version===0&&(i.compareFunction=Zh,i.needsUpdate=!0),i}function gy(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?r=sc(cp):r=lp,e.setTexture2D(t||r,s)}function xy(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture3D(t||dp,s)}function vy(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_CUBE_SHADOW?r=sc(hp):r=fp,e.setTextureCube(t||r,s)}function yy(i,t,e){let n=this.cache,s=e.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),e.setTexture2DArray(t||up,s)}function _y(i){switch(i){case 5126:return ey;case 35664:return ny;case 35665:return iy;case 35666:return sy;case 35674:return ry;case 35675:return ay;case 35676:return oy;case 5124:case 35670:return ly;case 35667:case 35671:return cy;case 35668:case 35672:return hy;case 35669:case 35673:return uy;case 5125:return dy;case 36294:return fy;case 36295:return py;case 36296:return my;case 35678:case 36198:case 36298:case 36306:case 35682:return gy;case 35679:case 36299:case 36307:return xy;case 35680:case 36300:case 36308:case 36293:return vy;case 36289:case 36303:case 36311:case 36292:return yy}}function by(i,t){i.uniform1fv(this.addr,t)}function My(i,t){let e=gr(t,this.size,2);i.uniform2fv(this.addr,e)}function Sy(i,t){let e=gr(t,this.size,3);i.uniform3fv(this.addr,e)}function wy(i,t){let e=gr(t,this.size,4);i.uniform4fv(this.addr,e)}function Ay(i,t){let e=gr(t,this.size,4);i.uniformMatrix2fv(this.addr,!1,e)}function Ty(i,t){let e=gr(t,this.size,9);i.uniformMatrix3fv(this.addr,!1,e)}function Ey(i,t){let e=gr(t,this.size,16);i.uniformMatrix4fv(this.addr,!1,e)}function Ry(i,t){i.uniform1iv(this.addr,t)}function Cy(i,t){i.uniform2iv(this.addr,t)}function Py(i,t){i.uniform3iv(this.addr,t)}function Iy(i,t){i.uniform4iv(this.addr,t)}function Ly(i,t){i.uniform1uiv(this.addr,t)}function Dy(i,t){i.uniform2uiv(this.addr,t)}function Ny(i,t){i.uniform3uiv(this.addr,t)}function Fy(i,t){i.uniform4uiv(this.addr,t)}function Uy(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);$e(n,r)||(i.uniform1iv(this.addr,r),Ze(n,r));let a;this.type===i.SAMPLER_2D_SHADOW?a=sc(cp):a=lp;for(let o=0;o!==s;++o)e.setTexture2D(t[o]||a,r[o])}function Oy(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);$e(n,r)||(i.uniform1iv(this.addr,r),Ze(n,r));for(let a=0;a!==s;++a)e.setTexture3D(t[a]||dp,r[a])}function ky(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);$e(n,r)||(i.uniform1iv(this.addr,r),Ze(n,r));let a;this.type===i.SAMPLER_CUBE_SHADOW?a=sc(hp):a=fp;for(let o=0;o!==s;++o)e.setTextureCube(t[o]||a,r[o])}function By(i,t,e){let n=this.cache,s=t.length,r=ic(e,s);$e(n,r)||(i.uniform1iv(this.addr,r),Ze(n,r));for(let a=0;a!==s;++a)e.setTexture2DArray(t[a]||up,r[a])}function zy(i){switch(i){case 5126:return by;case 35664:return My;case 35665:return Sy;case 35666:return wy;case 35674:return Ay;case 35675:return Ty;case 35676:return Ey;case 5124:case 35670:return Ry;case 35667:case 35671:return Cy;case 35668:case 35672:return Py;case 35669:case 35673:return Iy;case 5125:return Ly;case 36294:return Dy;case 36295:return Ny;case 36296:return Fy;case 35678:case 36198:case 36298:case 36306:case 35682:return Uy;case 35679:case 36299:case 36307:return Oy;case 35680:case 36300:case 36308:case 36293:return ky;case 36289:case 36303:case 36311:case 36292:return By}}var fu=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.setValue=_y(e.type)}},pu=class{constructor(t,e,n){this.id=t,this.addr=n,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=zy(e.type)}},mu=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,n){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(t,e[o.id],n)}}},hu=/(\w+)(\])?(\[|\.)?/g;function qf(i,t){i.seq.push(t),i.map[t.id]=t}function Vy(i,t,e){let n=i.name,s=n.length;for(hu.lastIndex=0;;){let r=hu.exec(n),a=hu.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){qf(e,c===void 0?new fu(o,i,t):new pu(o,i,t));break}else{let d=e.map[o];d===void 0&&(d=new mu(o),qf(e,d)),e=d}}}var pr=class{constructor(t,e){this.seq=[],this.map={};let n=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);Vy(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(t,e,n,s){let r=this.map[e];r!==void 0&&r.setValue(t,n,s)}setOptional(t,e,n){let s=e[n];s!==void 0&&this.setValue(t,n,s)}static upload(t,e,n,s){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,s)}}static seqWithValue(t,e){let n=[];for(let s=0,r=t.length;s!==r;++s){let a=t[s];a.id in e&&n.push(a)}return n}};function Yf(i,t,e){let n=i.createShader(t);return i.shaderSource(n,e),i.compileShader(n),n}var Gy=37297,Hy=0;function Wy(i,t){let e=i.split(`
`),n=[],s=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=s;a<r;a++){let o=a+1;n.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return n.join(`
`)}var $f=new Jt;function Xy(i){fe._getMatrix($f,fe.workingColorSpace,i);let t=`mat3( ${$f.elements.map(e=>e.toFixed(4))} )`;switch(fe.getTransfer(i)){case Wr:return[t,"LinearTransferOETF"];case be:return[t,"sRGBTransferOETF"];default:return Yt("WebGLProgram: Unsupported color space: ",i),[t,"LinearTransferOETF"]}}function Zf(i,t,e){let n=i.getShaderParameter(t,i.COMPILE_STATUS),r=(i.getShaderInfoLog(t)||"").trim();if(n&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+Wy(i.getShaderSource(t),o)}else return r}function qy(i,t){let e=Xy(t);return[`vec4 ${i}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var Yy={[Ih]:"Linear",[Lh]:"Reinhard",[Dh]:"Cineon",[Nh]:"ACESFilmic",[Uh]:"AgX",[Oh]:"Neutral",[Fh]:"Custom"};function $y(i,t){let e=Yy[t];return e===void 0?(Yt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var jl=new E;function Zy(){fe.getLuminanceCoefficients(jl);let i=jl.x.toFixed(4),t=jl.y.toFixed(4),e=jl.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Jy(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ta).join(`
`)}function Ky(i){let t=[];for(let e in i){let n=i[e];n!==!1&&t.push("#define "+e+" "+n)}return t.join(`
`)}function jy(i,t){let e={},n=i.getProgramParameter(t,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(t,s),a=r.name,o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:i.getAttribLocation(t,a),locationSize:o}}return e}function Ta(i){return i!==""}function Jf(i,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Kf(i,t){return i.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var Qy=/^[ \t]*#include +<([\w\d./]+)>/gm;function gu(i){return i.replace(Qy,t_)}function t_(i,t){let e=re[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return gu(e)}var e_=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function jf(i){return i.replace(e_,n_)}function n_(i,t,e,n){let s="";for(let r=parseInt(t);r<parseInt(e);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function Qf(i){let t=`precision ${i.precision} float;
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
#define LOW_PRECISION`),t}var i_={[_s]:"SHADOWMAP_TYPE_PCF",[hr]:"SHADOWMAP_TYPE_VSM"};function s_(i){return i_[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var r_={[is]:"ENVMAP_MODE_REFRACTION"};function a_(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":r_[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var o_={[hl]:"ENVMAP_BLENDING_MULTIPLY",[ff]:"ENVMAP_BLENDING_MIX",[pf]:"ENVMAP_BLENDING_ADD"};function l_(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":o_[i.combine]||"ENVMAP_BLENDING_NONE"}function c_(i,t,e,n){let s=i.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=s_(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=a_(e),d=l_(e),u=Jy(e),m=Ky(r),f=s.createProgram(),v,p,g=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(v=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m].filter(Ta).join(`
`),v.length>0&&(v+=`
`),p=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m].filter(Ta).join(`
`),p.length>0&&(p+=`
`)):(v=[Qf(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Ta).join(`
`),p=[Qf(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+d:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==Mi?"#define TONE_MAPPING":"",e.toneMapping!==Mi?re.tonemapping_pars_fragment:"",e.toneMapping!==Mi?$y("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",re.colorspace_pars_fragment,qy("linearToOutputTexel",e.outputColorSpace),Zy(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Ta).join(`
`)),a=gu(a),a=Jf(a,e),a=Kf(a,e),o=gu(o),o=Jf(o,e),o=Kf(o,e),a=jf(a),o=jf(o),e.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,v=[u,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+v,p=["#define varying in",e.glslVersion===Kh?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Kh?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let y=g+v+a,_=g+p+o,b=Yf(s,s.VERTEX_SHADER,y),T=Yf(s,s.FRAGMENT_SHADER,_);s.attachShader(f,b),s.attachShader(f,T),e.index0AttributeName!==void 0?s.bindAttribLocation(f,0,e.index0AttributeName):e.hasPositionAttribute===!0&&s.bindAttribLocation(f,0,"position"),s.linkProgram(f);function S(R){if(i.debug.checkShaderErrors){let C=s.getProgramInfoLog(f)||"",N=s.getShaderInfoLog(b)||"",L=s.getShaderInfoLog(T)||"",k=C.trim(),W=N.trim(),j=L.trim(),G=!0,it=!0;if(s.getProgramParameter(f,s.LINK_STATUS)===!1)if(G=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,f,b,T);else{let Z=Zf(s,b,"vertex"),B=Zf(s,T,"fragment");qt("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(f,s.VALIDATE_STATUS)+`

Material Name: `+R.name+`
Material Type: `+R.type+`

Program Info Log: `+k+`
`+Z+`
`+B)}else k!==""?Yt("WebGLProgram: Program Info Log:",k):(W===""||j==="")&&(it=!1);it&&(R.diagnostics={runnable:G,programLog:k,vertexShader:{log:W,prefix:v},fragmentShader:{log:j,prefix:p}})}s.deleteShader(b),s.deleteShader(T),x=new pr(s,f),M=jy(s,f)}let x;this.getUniforms=function(){return x===void 0&&S(this),x};let M;this.getAttributes=function(){return M===void 0&&S(this),M};let P=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return P===!1&&(P=s.getProgramParameter(f,Gy)),P},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(f),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=Hy++,this.cacheKey=t,this.usedTimes=1,this.program=f,this.vertexShader=b,this.fragmentShader=T,this}var h_=0,xu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,n){let s=this._getShaderCacheForMaterial(t);return s.has(e)===!1&&(s.add(e),e.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let n of e)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,n=e.get(t);return n===void 0&&(n=new Set,e.set(t,n)),n}_getShaderStage(t){let e=this.shaderCache,n=e.get(t);return n===void 0&&(n=new vu(t),e.set(t,n)),n}},vu=class{constructor(t){this.id=h_++,this.code=t,this.usedTimes=0}};function u_(i){return i===ss||i===Sa||i===wa}function d_(i,t,e,n,s,r){let a=new Xr,o=new xu,l=new Set,c=[],h=new Map,d=n.logarithmicDepthBuffer,u={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function m(x){return l.add(x),x===0?"uv":`uv${x}`}function f(x,M,P,R,C,N){let L=R.fog,k=C.geometry,W=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?R.environment:null,j=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap,G=t.get(x.envMap||W,j),it=u[x.type],Z=n.precision;x.precision!==null&&(Z=n.getMaxPrecision(x.precision),Z!==x.precision&&Yt("WebGLProgram.getParameters:",x.precision,"not supported, using",Z,"instead."));let B=k.morphAttributes.position||k.morphAttributes.normal||k.morphAttributes.color,O=B!==void 0?B.length:0,$=0;k.morphAttributes.position!==void 0&&($=1),k.morphAttributes.normal!==void 0&&($=2),k.morphAttributes.color!==void 0&&($=3);let rt,X,at,ut;if(it){let Mt=Ai[it];rt=Mt.vertexShader,X=Mt.fragmentShader}else{rt=x.vertexShader,X=x.fragmentShader;let Mt=o.getVertexShaderStage(x),ne=o.getFragmentShaderStage(x);o.update(x,Mt,ne),at=Mt.id,ut=ne.id}let ft=i.getRenderTarget(),ct=i.state.buffers.depth.getReversed(),kt=C.isInstancedMesh===!0,Me=C.isBatchedMesh===!0,Ht=!!x.map,xe=!!x.matcap,Se=!!G,ae=Se&&G.isPMREMTexture===!0,Fe=!!x.aoMap,oe=!!x.lightMap,qe=!!x.bumpMap&&x.wireframe===!1,we=!!x.normalMap,In=!!x.displacementMap,Re=!!x.emissiveMap,rn=!!x.metalnessMap,an=!!x.roughnessMap,An=x.anisotropy>0,F=x.clearcoat>0,wt=x.diffuseRoughness>0,te=x.dispersion>0,_e=x.retroreflectivity>0,xt=x.iridescence>0,Ne=x.sheen>0,zt=x.transmission>0,Xt=An&&!!x.anisotropyMap,I=F&&!!x.clearcoatMap,w=F&&!!x.clearcoatNormalMap,q=F&&!!x.clearcoatRoughnessMap,st=wt&&!!x.diffuseRoughnessMap,nt=xt&&!!x.iridescenceMap,pt=xt&&!!x.iridescenceThicknessMap,mt=Ne&&!!x.sheenColorMap,K=Ne&&!!x.sheenRoughnessMap,et=!!x.specularMap,gt=!!x.specularColorMap,Ct=!!x.specularIntensityMap,D=zt&&!!x.transmissionMap,Q=zt&&!!x.thicknessMap,ot=!!x.gradientMap,ht=!!x.alphaMap,vt=x.alphaTest>0,St=!!x.alphaHash,Wt=!!x.extensions,lt=Mi;x.toneMapped&&(ft===null||ft.isXRRenderTarget===!0)&&(lt=i.toneMapping);let ee=ae?G.isCompressedCubeTexture?G.image[0].mipmaps:G.mipmaps:null,Lt={shaderID:it,shaderType:x.type,shaderName:x.name,vertexShader:rt,fragmentShader:X,defines:x.defines,customVertexShaderID:at,customFragmentShaderID:ut,isRawShaderMaterial:x.isRawShaderMaterial===!0,glslVersion:x.glslVersion,precision:Z,batching:Me,batchingColor:Me&&C._colorsTexture!==null,instancing:kt,instancingColor:kt&&C.instanceColor!==null,instancingMorph:kt&&C.morphTexture!==null,outputColorSpace:ft===null?i.outputColorSpace:ft.isXRRenderTarget===!0?ft.texture.colorSpace:fe.workingColorSpace,alphaToCoverage:!!x.alphaToCoverage,map:Ht,matcap:xe,envMap:Se,envMapMode:Se&&G.mapping,envMapPMREM:ae,envMapMaxLod:ae?ee.length-1:null,envMapSize:ae?ee[0].width:null,aoMap:Fe,lightMap:oe,bumpMap:qe,normalMap:we,displacementMap:In,emissiveMap:Re,normalMapObjectSpace:we&&x.normalMapType===xf,normalMapTangentSpace:we&&x.normalMapType===Zl,packedNormalMap:we&&x.normalMapType===Zl&&u_(x.normalMap.format),metalnessMap:rn,roughnessMap:an,anisotropy:An,anisotropyMap:Xt,clearcoat:F,clearcoatMap:I,clearcoatNormalMap:w,clearcoatRoughnessMap:q,diffuseRoughness:wt,diffuseRoughnessMap:st,dispersion:te,retroreflection:_e,iridescence:xt,iridescenceMap:nt,iridescenceThicknessMap:pt,sheen:Ne,sheenColorMap:mt,sheenRoughnessMap:K,specularMap:et,specularColorMap:gt,specularIntensityMap:Ct,transmission:zt,transmissionMap:D,thicknessMap:Q,gradientMap:ot,opaque:x.transparent===!1&&x.blending===ur&&x.alphaToCoverage===!1,alphaMap:ht,alphaTest:vt,alphaHash:St,combine:x.combine,mapUv:Ht&&m(x.map.channel),aoMapUv:Fe&&m(x.aoMap.channel),lightMapUv:oe&&m(x.lightMap.channel),bumpMapUv:qe&&m(x.bumpMap.channel),normalMapUv:we&&m(x.normalMap.channel),displacementMapUv:In&&m(x.displacementMap.channel),emissiveMapUv:Re&&m(x.emissiveMap.channel),metalnessMapUv:rn&&m(x.metalnessMap.channel),roughnessMapUv:an&&m(x.roughnessMap.channel),anisotropyMapUv:Xt&&m(x.anisotropyMap.channel),clearcoatMapUv:I&&m(x.clearcoatMap.channel),clearcoatNormalMapUv:w&&m(x.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:q&&m(x.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:st&&m(x.diffuseRoughnessMap.channel),iridescenceMapUv:nt&&m(x.iridescenceMap.channel),iridescenceThicknessMapUv:pt&&m(x.iridescenceThicknessMap.channel),sheenColorMapUv:mt&&m(x.sheenColorMap.channel),sheenRoughnessMapUv:K&&m(x.sheenRoughnessMap.channel),specularMapUv:et&&m(x.specularMap.channel),specularColorMapUv:gt&&m(x.specularColorMap.channel),specularIntensityMapUv:Ct&&m(x.specularIntensityMap.channel),transmissionMapUv:D&&m(x.transmissionMap.channel),thicknessMapUv:Q&&m(x.thicknessMap.channel),alphaMapUv:ht&&m(x.alphaMap.channel),vertexTangents:!!k.attributes.tangent&&(we||An),vertexNormals:!!k.attributes.normal,vertexColors:x.vertexColors,vertexAlphas:x.vertexColors===!0&&!!k.attributes.color&&k.attributes.color.itemSize===4,pointsUvs:C.isPoints===!0&&!!k.attributes.uv&&(Ht||ht),fog:!!L,useFog:x.fog===!0,fogExp2:!!L&&L.isFogExp2,flatShading:x.wireframe===!1&&(x.flatShading===!0||k.attributes.normal===void 0&&we===!1&&(x.isMeshLambertMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isMeshPhysicalMaterial)),sizeAttenuation:x.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:ct,skinning:C.isSkinnedMesh===!0,hasPositionAttribute:k.attributes.position!==void 0,morphTargets:k.morphAttributes.position!==void 0,morphNormals:k.morphAttributes.normal!==void 0,morphColors:k.morphAttributes.color!==void 0,morphTargetsCount:O,morphTextureStride:$,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbeGrids:N.filter(Mt=>Mt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:x.dithering,shadowMapEnabled:i.shadowMap.enabled&&P.length>0,shadowMapType:i.shadowMap.type,toneMapping:lt,decodeVideoTexture:Ht&&x.map.isVideoTexture===!0&&fe.getTransfer(x.map.colorSpace)===be,decodeVideoTextureEmissive:Re&&x.emissiveMap.isVideoTexture===!0&&fe.getTransfer(x.emissiveMap.colorSpace)===be,premultipliedAlpha:x.premultipliedAlpha,doubleSided:x.side===Ee,flipSided:x.side===cn,useDepthPacking:x.depthPacking>=0,depthPacking:x.depthPacking||0,index0AttributeName:x.index0AttributeName,extensionClipCullDistance:Wt&&x.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Wt&&x.extensions.multiDraw===!0||Me)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:x.customProgramCacheKey()};return Lt.vertexUv1s=l.has(1),Lt.vertexUv2s=l.has(2),Lt.vertexUv3s=l.has(3),l.clear(),Lt}function v(x){let M=[];if(x.shaderID?M.push(x.shaderID):(M.push(x.customVertexShaderID),M.push(x.customFragmentShaderID)),x.defines!==void 0)for(let P in x.defines)M.push(P),M.push(x.defines[P]);return x.isRawShaderMaterial===!1&&(p(M,x),g(M,x)),M.push(x.customProgramCacheKey),M.join()}function p(x,M){x.push(M.precision),x.push(M.outputColorSpace),x.push(M.envMapMode),x.push(M.envMapPMREM),x.push(M.envMapMaxLod),x.push(M.envMapSize),x.push(M.mapUv),x.push(M.alphaMapUv),x.push(M.lightMapUv),x.push(M.aoMapUv),x.push(M.bumpMapUv),x.push(M.normalMapUv),x.push(M.displacementMapUv),x.push(M.emissiveMapUv),x.push(M.metalnessMapUv),x.push(M.roughnessMapUv),x.push(M.anisotropyMapUv),x.push(M.clearcoatMapUv),x.push(M.clearcoatNormalMapUv),x.push(M.clearcoatRoughnessMapUv),x.push(M.diffuseRoughnessMapUv),x.push(M.iridescenceMapUv),x.push(M.iridescenceThicknessMapUv),x.push(M.sheenColorMapUv),x.push(M.sheenRoughnessMapUv),x.push(M.specularMapUv),x.push(M.specularColorMapUv),x.push(M.specularIntensityMapUv),x.push(M.transmissionMapUv),x.push(M.thicknessMapUv),x.push(M.combine),x.push(M.fogExp2),x.push(M.sizeAttenuation),x.push(M.morphTargetsCount),x.push(M.numSunLights),x.push(M.numDirLights),x.push(M.numPointLights),x.push(M.numSpotLights),x.push(M.numSpotLightMaps),x.push(M.numHemiLights),x.push(M.numRectAreaLights),x.push(M.numSunLightShadows),x.push(M.numDirLightShadows),x.push(M.numPointLightShadows),x.push(M.numSpotLightShadows),x.push(M.numSpotLightShadowsWithMaps),x.push(M.numLightProbeGrids),x.push(M.shadowMapType),x.push(M.toneMapping),x.push(M.numClippingPlanes),x.push(M.numClipIntersection),x.push(M.depthPacking)}function g(x,M){a.disableAll(),M.instancing&&a.enable(0),M.instancingColor&&a.enable(1),M.instancingMorph&&a.enable(2),M.matcap&&a.enable(3),M.envMap&&a.enable(4),M.normalMapObjectSpace&&a.enable(5),M.normalMapTangentSpace&&a.enable(6),M.clearcoat&&a.enable(7),M.iridescence&&a.enable(8),M.alphaTest&&a.enable(9),M.vertexColors&&a.enable(10),M.vertexAlphas&&a.enable(11),M.vertexUv1s&&a.enable(12),M.vertexUv2s&&a.enable(13),M.vertexUv3s&&a.enable(14),M.vertexTangents&&a.enable(15),M.anisotropy&&a.enable(16),M.alphaHash&&a.enable(17),M.batching&&a.enable(18),M.dispersion&&a.enable(19),M.retroreflection&&a.enable(24),M.diffuseRoughness&&a.enable(25),M.batchingColor&&a.enable(20),M.gradientMap&&a.enable(21),M.packedNormalMap&&a.enable(22),M.vertexNormals&&a.enable(23),x.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reversedDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),M.numLightProbeGrids>0&&a.enable(22),M.hasPositionAttribute&&a.enable(23),x.push(a.mask)}function y(x){let M=u[x.type],P;if(M){let R=Ai[M];P=Nf.clone(R.uniforms)}else P=x.uniforms;return P}function _(x,M){let P=h.get(M);return P!==void 0?++P.usedTimes:(P=new c_(i,M,x,s),c.push(P),h.set(M,P)),P}function b(x){if(--x.usedTimes===0){let M=c.indexOf(x);c[M]=c[c.length-1],c.pop(),h.delete(x.cacheKey),x.destroy()}}function T(x){o.remove(x)}function S(){o.dispose()}return{getParameters:f,getProgramCacheKey:v,getUniforms:y,acquireProgram:_,releaseProgram:b,releaseShaderCache:T,programs:c,dispose:S}}function f_(){let i=new WeakMap;function t(a){return i.has(a)}function e(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,l){i.get(a)[o]=l}function r(){i=new WeakMap}return{has:t,get:e,remove:n,update:s,dispose:r}}function p_(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.material.id!==t.material.id?i.material.id-t.material.id:i.materialVariant!==t.materialVariant?i.materialVariant-t.materialVariant:i.z!==t.z?i.z-t.z:i.id-t.id}function tp(i,t){return i.groupOrder!==t.groupOrder?i.groupOrder-t.groupOrder:i.renderOrder!==t.renderOrder?i.renderOrder-t.renderOrder:i.z!==t.z?t.z-i.z:i.id-t.id}function ep(){let i=[],t=0,e=[],n=[],s=[];function r(){t=0,e.length=0,n.length=0,s.length=0}function a(u){let m=0;return u.isInstancedMesh&&(m+=2),u.isSkinnedMesh&&(m+=1),m}function o(u,m,f,v,p,g){let y=i[t];return y===void 0?(y={id:u.id,object:u,geometry:m,material:f,materialVariant:a(u),groupOrder:v,renderOrder:u.renderOrder,z:p,group:g},i[t]=y):(y.id=u.id,y.object=u,y.geometry=m,y.material=f,y.materialVariant=a(u),y.groupOrder=v,y.renderOrder=u.renderOrder,y.z=p,y.group=g),t++,y}function l(u,m,f,v,p,g,y){y.reversedDepth===!0&&(p=-p);let _=o(u,m,f,v,p,g);f.transmission>0?n.push(_):f.transparent===!0?s.push(_):e.push(_)}function c(u,m,f,v,p,g){let y=o(u,m,f,v,p,g);f.transmission>0?n.unshift(y):f.transparent===!0?s.unshift(y):e.unshift(y)}function h(u,m){e.length>1&&e.sort(u||p_),n.length>1&&n.sort(m||tp),s.length>1&&s.sort(m||tp)}function d(){for(let u=t,m=i.length;u<m;u++){let f=i[u];if(f.id===null)break;f.id=null,f.object=null,f.geometry=null,f.material=null,f.group=null}}return{opaque:e,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:d,sort:h}}function m_(){let i=new WeakMap;function t(n,s){let r=i.get(n),a;return r===void 0?(a=new ep,i.set(n,[a])):s>=r.length?(a=new ep,r.push(a)):a=r[s],a}function e(){i=new WeakMap}return{get:t,dispose:e}}function g_(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new E,color:new Gt};break;case"SpotLight":e={position:new E,direction:new E,color:new Gt,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new E,color:new Gt,distance:0,decay:0};break;case"HemisphereLight":e={direction:new E,skyColor:new Gt,groundColor:new Gt};break;case"RectAreaLight":e={color:new Gt,position:new E,halfWidth:new E,halfHeight:new E};break}return i[t.id]=e,e}}}function x_(){let i={};return{get:function(t){if(i[t.id]!==void 0)return i[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Rt};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Rt};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Rt,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[t.id]=e,e}}}var v_=0;function y_(i,t){return(t.castShadow?2:0)-(i.castShadow?2:0)+(t.map?1:0)-(i.map?1:0)}function __(i){let t=new g_,e=x_(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new E,r=new jt,a=new jt;function o(c){let h=0,d=0,u=0,m=0,f=0,v=0,p=0,g=0,y=0,_=0,b=0,T=0,S=0,x=0,M=0,P=0;c.sort(y_);for(let C=0,N=c.length;C<N;C++){let L=c[C],k=L.color,W=L.intensity,j=L.distance,G=null;if(L.shadow&&L.shadow.map&&(L.shadow.map.texture.format===ss?G=L.shadow.map.texture:G=L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)h+=k.r*W,d+=k.g*W,u+=k.b*W;else if(L.isSunLight){let it=t.get(L);if(it.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let Z=L.shadow,B=e.get(L);B.shadowIntensity=Z.intensity,B.shadowBias=Z.bias,B.shadowNormalBias=Z.normalBias,B.shadowRadius=Z.radius,B.shadowMapSize.copy(Z.mapSize).multiply(Z.getFrameExtents()),n.sunShadow[f]=B,n.sunShadowMap[f]=G;let O=Z.getViewportCount();for(let $=0;$<O;$++)n.sunShadowMatrix[v+$]=Z.getMatrix($),n.sunShadowCascade[v+$]=Z._cascadeData[$];v+=O,f++}n.sun[m]=it,m++}else if(L.isDirectionalLight){let it=t.get(L);if(it.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let Z=L.shadow,B=e.get(L);B.shadowIntensity=Z.intensity,B.shadowBias=Z.bias,B.shadowNormalBias=Z.normalBias,B.shadowRadius=Z.radius,B.shadowMapSize=Z.mapSize,n.directionalShadow[p]=B,n.directionalShadowMap[p]=G,n.directionalShadowMatrix[p]=L.shadow.matrix,T++}n.directional[p]=it,p++}else if(L.isSpotLight){let it=t.get(L);it.position.setFromMatrixPosition(L.matrixWorld),it.color.copy(k).multiplyScalar(W),it.distance=j,it.coneCos=Math.cos(L.angle),it.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),it.decay=L.decay,n.spot[y]=it;let Z=L.shadow;if(L.map&&(n.spotLightMap[M]=L.map,M++,Z.updateMatrices(L),L.castShadow&&P++),n.spotLightMatrix[y]=Z.matrix,L.castShadow){let B=e.get(L);B.shadowIntensity=Z.intensity,B.shadowBias=Z.bias,B.shadowNormalBias=Z.normalBias,B.shadowRadius=Z.radius,B.shadowMapSize=Z.mapSize,n.spotShadow[y]=B,n.spotShadowMap[y]=G,x++}y++}else if(L.isRectAreaLight){let it=t.get(L);it.color.copy(k).multiplyScalar(W),it.halfWidth.set(L.width*.5,0,0),it.halfHeight.set(0,L.height*.5,0),n.rectArea[_]=it,_++}else if(L.isPointLight){let it=t.get(L);if(it.color.copy(L.color).multiplyScalar(L.intensity),it.distance=L.distance,it.decay=L.decay,L.castShadow){let Z=L.shadow,B=e.get(L);B.shadowIntensity=Z.intensity,B.shadowBias=Z.bias,B.shadowNormalBias=Z.normalBias,B.shadowRadius=Z.radius,B.shadowMapSize=Z.mapSize,B.shadowCameraNear=Z.camera.near,B.shadowCameraFar=Z.camera.far,n.pointShadow[g]=B,n.pointShadowMap[g]=G,n.pointShadowMatrix[g]=L.shadow.matrix,S++}n.point[g]=it,g++}else if(L.isHemisphereLight){let it=t.get(L);it.skyColor.copy(L.color).multiplyScalar(W),it.groundColor.copy(L.groundColor).multiplyScalar(W),n.hemi[b]=it,b++}}_>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=At.LTC_FLOAT_1,n.rectAreaLTC2=At.LTC_FLOAT_2):(n.rectAreaLTC1=At.LTC_HALF_1,n.rectAreaLTC2=At.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=d,n.ambient[2]=u;let R=n.hash;(R.sunLength!==m||R.directionalLength!==p||R.pointLength!==g||R.spotLength!==y||R.rectAreaLength!==_||R.hemiLength!==b||R.numSunShadows!==f||R.numDirectionalShadows!==T||R.numPointShadows!==S||R.numSpotShadows!==x||R.numSpotMaps!==M)&&(n.sun.length=m,n.directional.length=p,n.spot.length=y,n.rectArea.length=_,n.point.length=g,n.hemi.length=b,n.sunShadow.length=f,n.sunShadowMap.length=f,n.sunShadowMatrix.length=v,n.sunShadowCascade.length=v,n.directionalShadow.length=T,n.directionalShadowMap.length=T,n.directionalShadowMatrix.length=T,n.pointShadow.length=S,n.pointShadowMap.length=S,n.pointShadowMatrix.length=S,n.spotShadow.length=x,n.spotShadowMap.length=x,n.spotLightMatrix.length=x+M-P,n.spotLightMap.length=M,n.numSpotLightShadowsWithMaps=P,R.sunLength=m,R.directionalLength=p,R.pointLength=g,R.spotLength=y,R.rectAreaLength=_,R.hemiLength=b,R.numSunShadows=f,R.numDirectionalShadows=T,R.numPointShadows=S,R.numSpotShadows=x,R.numSpotMaps=M,n.version=v_++)}function l(c,h){let d=0,u=0,m=0,f=0,v=0,p=0,g=h.matrixWorldInverse;for(let y=0,_=c.length;y<_;y++){let b=c[y];if(b.isSunLight){let T=n.sun[d];T.direction.setFromMatrixPosition(b.matrixWorld),T.direction.transformDirection(g),d++}else if(b.isDirectionalLight){let T=n.directional[u];T.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),u++}else if(b.isSpotLight){let T=n.spot[f];T.position.setFromMatrixPosition(b.matrixWorld),T.position.applyMatrix4(g),T.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),f++}else if(b.isRectAreaLight){let T=n.rectArea[v];T.position.setFromMatrixPosition(b.matrixWorld),T.position.applyMatrix4(g),a.identity(),r.copy(b.matrixWorld),r.premultiply(g),a.extractRotation(r),T.halfWidth.set(b.width*.5,0,0),T.halfHeight.set(0,b.height*.5,0),T.halfWidth.applyMatrix4(a),T.halfHeight.applyMatrix4(a),v++}else if(b.isPointLight){let T=n.point[m];T.position.setFromMatrixPosition(b.matrixWorld),T.position.applyMatrix4(g),m++}else if(b.isHemisphereLight){let T=n.hemi[p];T.direction.setFromMatrixPosition(b.matrixWorld),T.direction.transformDirection(g),p++}}}return{setup:o,setupView:l,state:n}}function np(i){let t=new __(i),e=[],n=[],s=[];function r(d){h.camera=d,e.length=0,n.length=0,s.length=0}function a(d){d.isLightProbeGrid?s.push(d):e.push(d)}function o(d){n.push(d)}function l(){t.setup(e),s.sort((d,u)=>d.priority-u.priority||d.id-u.id)}function c(d){t.setupView(e,d)}let h={lightsArray:e,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function b_(i){let t=new WeakMap;function e(s,r=0){let a=t.get(s),o;return a===void 0?(o=new np(i),t.set(s,[o])):r>=a.length?(o=new np(i),a.push(o)):o=a[r],o}function n(){t=new WeakMap}return{get:e,dispose:n}}var M_=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,S_=`uniform sampler2D shadow_pass;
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
}`,w_=[new E(1,0,0),new E(-1,0,0),new E(0,1,0),new E(0,-1,0),new E(0,0,1),new E(0,0,-1)],A_=[new E(0,-1,0),new E(0,-1,0),new E(0,0,1),new E(0,0,-1),new E(0,-1,0),new E(0,-1,0)],ip=new jt,Aa=new E,uu=new E;function T_(i,t,e){let n=new Ji,s=new Rt,r=new Rt,a=new Pe,o=new ar,l=new Jo,c={},h=e.maxTextureSize,d={[ns]:cn,[cn]:ns,[Ee]:Ee},u=new Ve({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Rt},radius:{value:4}},vertexShader:M_,fragmentShader:S_}),m=u.clone();m.defines.HORIZONTAL_PASS=1;let f=new pe;f.setAttribute("position",new Bt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let v=new se(f,u),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=_s;let g=this.type;this.render=function(S,x,M){if(p.enabled===!1||p.autoUpdate===!1&&p.needsUpdate===!1||S.length===0)return;this.type===Yd&&(Yt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=_s);let P=i.getRenderTarget(),R=i.getActiveCubeFace(),C=i.getActiveMipmapLevel(),N=i.state;N.setBlending(zi),N.buffers.depth.getReversed()===!0?N.buffers.color.setClear(0,0,0,0):N.buffers.color.setClear(1,1,1,1),N.buffers.depth.setTest(!0),N.setScissorTest(!1);let L=g!==this.type;L&&x.traverse(function(k){k.material&&(Array.isArray(k.material)?k.material.forEach(W=>W.needsUpdate=!0):k.material.needsUpdate=!0)});for(let k=0,W=S.length;k<W;k++){let j=S[k],G=j.shadow;if(G===void 0){Yt("WebGLShadowMap:",j,"has no shadow.");continue}if(G.autoUpdate===!1&&G.needsUpdate===!1)continue;s.copy(G.mapSize);let it=G.getFrameExtents();s.multiply(it),r.copy(G.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/it.x),s.x=r.x*it.x,G.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/it.y),s.y=r.y*it.y,G.mapSize.y=r.y));let Z=i.state.buffers.depth.getReversed();if(G.camera._reversedDepth=Z,G.map===null||L===!0){if(G.map!==null&&(G.map.depthTexture!==null&&(G.map.depthTexture.dispose(),G.map.depthTexture=null),G.map.dispose()),this.type===hr){if(j.isPointLight){Yt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}G.map=new bn(s.x,s.y,{format:ss,type:ri,minFilter:ze,magFilter:ze,generateMipmaps:!1}),G.map.texture.name=j.name+".shadowMap",G.map.depthTexture=new ki(s.x,s.y,Mn),G.map.depthTexture.name=j.name+".shadowMapDepth",G.map.depthTexture.format=vi,G.map.depthTexture.compareFunction=null,G.map.depthTexture.minFilter=De,G.map.depthTexture.magFilter=De}else j.isPointLight?(G.map=new Ea(s.x),G.map.depthTexture=new jr(s.x,si)):(G.map=new bn(s.x,s.y),G.map.depthTexture=new ki(s.x,s.y,si)),G.map.depthTexture.name=j.name+".shadowMap",G.map.depthTexture.format=vi,this.type===_s?(G.map.depthTexture.compareFunction=Z?$h:Yh,G.map.depthTexture.minFilter=ze,G.map.depthTexture.magFilter=ze):(G.map.depthTexture.compareFunction=null,G.map.depthTexture.minFilter=De,G.map.depthTexture.magFilter=De);G.camera.updateProjectionMatrix()}G.map.isWebGLCubeRenderTarget!==!0&&(G.map.width!==s.x||G.map.height!==s.y)&&G.map.setSize(s.x,s.y);let B=G.map.isWebGLCubeRenderTarget?6:G.getViewportCount();j.isPointLight!==!0&&G.updateMatrices(j,M);let O=(G.camera.layers.mask&4294967294)!==0?G.camera.layers:M.layers;for(let $=0;$<B;$++){let rt=G.getCamera($);if(j.isPointLight){let X=G.camera,at=G.matrix,ut=j.distance||X.far;ut!==X.far&&(X.far=ut,X.updateProjectionMatrix()),Aa.setFromMatrixPosition(j.matrixWorld),X.position.copy(Aa),uu.copy(X.position),uu.add(w_[$]),X.up.copy(A_[$]),X.lookAt(uu),X.updateMatrixWorld(),at.makeTranslation(-Aa.x,-Aa.y,-Aa.z),ip.multiplyMatrices(X.projectionMatrix,X.matrixWorldInverse),G._frustum.setFromProjectionMatrix(ip,X.coordinateSystem,X.reversedDepth)}if(G.map.isWebGLCubeRenderTarget)i.setRenderTarget(G.map,$),i.clear();else{$===0&&(i.setRenderTarget(G.map),i.clear());let X=G.getViewport($);a.set(r.x*X.x,r.y*X.y,r.x*X.z,r.y*X.w),N.viewport(a)}n=G.getFrustum($),b(x,M,rt,j,O,this.type)}G.isPointLightShadow!==!0&&this.type===hr&&y(G,M),G.needsUpdate=!1}g=this.type,p.needsUpdate=!1,i.setRenderTarget(P,R,C)};function y(S,x){let M=t.update(v);u.defines.VSM_SAMPLES!==S.blurSamples&&(u.defines.VSM_SAMPLES=S.blurSamples,m.defines.VSM_SAMPLES=S.blurSamples,u.needsUpdate=!0,m.needsUpdate=!0),S.mapPass===null?S.mapPass=new bn(s.x,s.y,{format:ss,type:ri}):(S.mapPass.width!==S.map.width||S.mapPass.height!==S.map.height)&&S.mapPass.setSize(S.map.width,S.map.height),u.uniforms.shadow_pass.value=S.map.depthTexture,u.uniforms.resolution.value.set(S.map.width,S.map.height),u.uniforms.radius.value=S.radius,i.setRenderTarget(S.mapPass),i.clear(),i.renderBufferDirect(x,null,M,u,v,null),m.uniforms.shadow_pass.value=S.mapPass.texture,m.uniforms.resolution.value.set(S.map.width,S.map.height),m.uniforms.radius.value=S.radius,i.setRenderTarget(S.map),i.clear(),i.renderBufferDirect(x,null,M,m,v,null)}function _(S,x,M,P){let R=null,C=M.isPointLight===!0?S.customDistanceMaterial:S.customDepthMaterial;if(C!==void 0)R=C;else if(R=M.isPointLight===!0?l:o,i.localClippingEnabled&&x.clipShadows===!0&&Array.isArray(x.clippingPlanes)&&x.clippingPlanes.length!==0||x.displacementMap&&x.displacementScale!==0||x.alphaMap&&x.alphaTest>0||x.map&&x.alphaTest>0||x.alphaToCoverage===!0){let N=R.uuid,L=x.uuid,k=c[N];k===void 0&&(k={},c[N]=k);let W=k[L];W===void 0&&(W=R.clone(),k[L]=W,x.addEventListener("dispose",T)),R=W}if(R.visible=x.visible,R.wireframe=x.wireframe,P===hr?R.side=x.shadowSide!==null?x.shadowSide:x.side:R.side=x.shadowSide!==null?x.shadowSide:d[x.side],R.alphaMap=x.alphaMap,R.alphaTest=x.alphaToCoverage===!0?.5:x.alphaTest,R.map=x.map,R.clipShadows=x.clipShadows,R.clippingPlanes=x.clippingPlanes,R.clipIntersection=x.clipIntersection,R.displacementMap=x.displacementMap,R.displacementScale=x.displacementScale,R.displacementBias=x.displacementBias,R.wireframeLinewidth=x.wireframeLinewidth,R.linewidth=x.linewidth,M.isPointLight===!0&&R.isMeshDistanceMaterial===!0){let N=i.properties.get(R);N.light=M}return R}function b(S,x,M,P,R,C){if(S.visible===!1)return;if(S.layers.test(R)&&(S.isMesh||S.isLine||S.isPoints)&&(S.castShadow||S.receiveShadow&&C===hr)&&(!S.frustumCulled||S.intersectsFrustum(n))){S.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,S.matrixWorld);let k=t.update(S),W=S.material;if(Array.isArray(W)){let j=k.groups;for(let G=0,it=j.length;G<it;G++){let Z=j[G],B=W[Z.materialIndex];if(B&&B.visible){let O=_(S,B,P,C);S.onBeforeShadow(i,S,x,M,k,O,Z),i.renderBufferDirect(M,null,k,O,S,Z),S.onAfterShadow(i,S,x,M,k,O,Z)}}}else if(W.visible){let j=_(S,W,P,C);S.onBeforeShadow(i,S,x,M,k,j,null),i.renderBufferDirect(M,null,k,j,S,null),S.onAfterShadow(i,S,x,M,k,j,null)}}let L=S.children;for(let k=0,W=L.length;k<W;k++)b(L[k],x,M,P,R,C)}function T(S){S.target.removeEventListener("dispose",T);for(let M in c){let P=c[M],R=S.target.uuid;R in P&&(P[R].dispose(),delete P[R])}}}function E_(i,t){function e(){let D=!1,Q=new Pe,ot=null,ht=new Pe(0,0,0,0);return{setMask:function(vt){ot!==vt&&!D&&(i.colorMask(vt,vt,vt,vt),ot=vt)},setLocked:function(vt){D=vt},setClear:function(vt,St,Wt,lt,ee){ee===!0&&(vt*=lt,St*=lt,Wt*=lt),Q.set(vt,St,Wt,lt),ht.equals(Q)===!1&&(i.clearColor(vt,St,Wt,lt),ht.copy(Q))},reset:function(){D=!1,ot=null,ht.set(-1,0,0,0)}}}function n(){let D=!1,Q=!1,ot=null,ht=null,vt=null;return{setReversed:function(St){if(Q!==St){let Wt=t.get("EXT_clip_control");St?Wt.clipControlEXT(Wt.LOWER_LEFT_EXT,Wt.ZERO_TO_ONE_EXT):Wt.clipControlEXT(Wt.LOWER_LEFT_EXT,Wt.NEGATIVE_ONE_TO_ONE_EXT),Q=St;let lt=vt;vt=null,this.setClear(lt)}},getReversed:function(){return Q},setTest:function(St){St?ct(i.DEPTH_TEST):kt(i.DEPTH_TEST)},setMask:function(St){ot!==St&&!D&&(i.depthMask(St),ot=St)},setFunc:function(St){if(Q&&(St=Rf[St]),ht!==St){switch(St){case Eo:i.depthFunc(i.NEVER);break;case Ro:i.depthFunc(i.ALWAYS);break;case Co:i.depthFunc(i.LESS);break;case Js:i.depthFunc(i.LEQUAL);break;case Po:i.depthFunc(i.EQUAL);break;case Io:i.depthFunc(i.GEQUAL);break;case Lo:i.depthFunc(i.GREATER);break;case Do:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}ht=St}},setLocked:function(St){D=St},setClear:function(St){vt!==St&&(vt=St,Q&&(St=1-St),i.clearDepth(St))},reset:function(){D=!1,ot=null,ht=null,vt=null,Q=!1}}}function s(){let D=!1,Q=null,ot=null,ht=null,vt=null,St=null,Wt=null,lt=null,ee=null;return{setTest:function(Lt){D||(Lt?ct(i.STENCIL_TEST):kt(i.STENCIL_TEST))},setMask:function(Lt){Q!==Lt&&!D&&(i.stencilMask(Lt),Q=Lt)},setFunc:function(Lt,Mt,ne){(ot!==Lt||ht!==Mt||vt!==ne)&&(i.stencilFunc(Lt,Mt,ne),ot=Lt,ht=Mt,vt=ne)},setOp:function(Lt,Mt,ne){(St!==Lt||Wt!==Mt||lt!==ne)&&(i.stencilOp(Lt,Mt,ne),St=Lt,Wt=Mt,lt=ne)},setLocked:function(Lt){D=Lt},setClear:function(Lt){ee!==Lt&&(i.clearStencil(Lt),ee=Lt)},reset:function(){D=!1,Q=null,ot=null,ht=null,vt=null,St=null,Wt=null,lt=null,ee=null}}}let r=new e,a=new n,o=new s,l={},c=new WeakMap,h={},d={},u={},m=new WeakMap,f=[],v=null,p=!1,g=null,y=null,_=null,b=null,T=null,S=null,x=null,M=new Gt(0,0,0),P=0,R=!1,C=null,N=null,L=null,k=null,W=null,j=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),G=!1,it=0,Z=i.getParameter(i.VERSION);Z.indexOf("WebGL")!==-1?(it=parseFloat(/^WebGL (\d)/.exec(Z)[1]),G=it>=1):Z.indexOf("OpenGL ES")!==-1&&(it=parseFloat(/^OpenGL ES (\d)/.exec(Z)[1]),G=it>=2);let B=null,O={},$=i.getParameter(i.SCISSOR_BOX),rt=i.getParameter(i.VIEWPORT),X=new Pe().fromArray($),at=new Pe().fromArray(rt);function ut(D,Q,ot,ht){let vt=new Uint8Array(4),St=i.createTexture();i.bindTexture(D,St),i.texParameteri(D,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(D,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let Wt=0;Wt<ot;Wt++)D===i.TEXTURE_3D||D===i.TEXTURE_2D_ARRAY?i.texImage3D(Q,0,i.RGBA,1,1,ht,0,i.RGBA,i.UNSIGNED_BYTE,vt):i.texImage2D(Q+Wt,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,vt);return St}let ft={};ft[i.TEXTURE_2D]=ut(i.TEXTURE_2D,i.TEXTURE_2D,1),ft[i.TEXTURE_CUBE_MAP]=ut(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),ft[i.TEXTURE_2D_ARRAY]=ut(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),ft[i.TEXTURE_3D]=ut(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),ct(i.DEPTH_TEST),a.setFunc(Js),we(!1),In(Th),ct(i.CULL_FACE),oe(zi);function ct(D){h[D]!==!0&&(i.enable(D),h[D]=!0)}function kt(D){h[D]!==!1&&(i.disable(D),h[D]=!1)}function Me(D,Q){return D===i.FRAMEBUFFER?u[i.DRAW_FRAMEBUFFER]===Q&&u[i.READ_FRAMEBUFFER]===Q?!1:(i.bindFramebuffer(i.FRAMEBUFFER,Q),u[i.DRAW_FRAMEBUFFER]=Q,u[i.READ_FRAMEBUFFER]=Q,!0):u[D]===Q?!1:(i.bindFramebuffer(D,Q),u[D]=Q,!0)}function Ht(D){return D===i.FRAMEBUFFER&&(D=i.DRAW_FRAMEBUFFER),u[D]||null}function xe(D,Q){let ot=f,ht=!1;if(D){ot=m.get(Q),ot===void 0&&(ot=[],m.set(Q,ot));let vt=D.textures;if(ot.length!==vt.length||ot[0]!==i.COLOR_ATTACHMENT0){for(let St=0,Wt=vt.length;St<Wt;St++)ot[St]=i.COLOR_ATTACHMENT0+St;ot.length=vt.length,ht=!0}}else ot[0]!==i.BACK&&(ot[0]=i.BACK,ht=!0);ht&&i.drawBuffers(ot)}function Se(D){return v!==D?(i.useProgram(D),v=D,!0):!1}let ae={[Ms]:i.FUNC_ADD,[Zd]:i.FUNC_SUBTRACT,[Jd]:i.FUNC_REVERSE_SUBTRACT};ae[Kd]=i.MIN,ae[jd]=i.MAX;let Fe={[Qd]:i.ZERO,[tf]:i.ONE,[ef]:i.SRC_COLOR,[Ch]:i.SRC_ALPHA,[lf]:i.SRC_ALPHA_SATURATE,[af]:i.DST_COLOR,[sf]:i.DST_ALPHA,[nf]:i.ONE_MINUS_SRC_COLOR,[Ph]:i.ONE_MINUS_SRC_ALPHA,[of]:i.ONE_MINUS_DST_COLOR,[rf]:i.ONE_MINUS_DST_ALPHA,[cf]:i.CONSTANT_COLOR,[hf]:i.ONE_MINUS_CONSTANT_COLOR,[uf]:i.CONSTANT_ALPHA,[df]:i.ONE_MINUS_CONSTANT_ALPHA};function oe(D,Q,ot,ht,vt,St,Wt,lt,ee,Lt){if(D===zi){p===!0&&(kt(i.BLEND),p=!1);return}if(p===!1&&(ct(i.BLEND),p=!0),D!==$d){if(D!==g||Lt!==R){if((y!==Ms||T!==Ms)&&(i.blendEquation(i.FUNC_ADD),y=Ms,T=Ms),Lt)switch(D){case ur:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case bs:i.blendFunc(i.ONE,i.ONE);break;case Eh:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case Rh:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:qt("WebGLState: Invalid blending: ",D);break}else switch(D){case ur:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case bs:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case Eh:qt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Rh:qt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:qt("WebGLState: Invalid blending: ",D);break}_=null,b=null,S=null,x=null,M.set(0,0,0),P=0,g=D,R=Lt}return}vt=vt||Q,St=St||ot,Wt=Wt||ht,(Q!==y||vt!==T)&&(i.blendEquationSeparate(ae[Q],ae[vt]),y=Q,T=vt),(ot!==_||ht!==b||St!==S||Wt!==x)&&(i.blendFuncSeparate(Fe[ot],Fe[ht],Fe[St],Fe[Wt]),_=ot,b=ht,S=St,x=Wt),(lt.equals(M)===!1||ee!==P)&&(i.blendColor(lt.r,lt.g,lt.b,ee),M.copy(lt),P=ee),g=D,R=!1}function qe(D,Q){D.side===Ee?kt(i.CULL_FACE):ct(i.CULL_FACE);let ot=D.side===cn;Q&&(ot=!ot),we(ot),D.blending===ur&&D.transparent===!1?oe(zi):oe(D.blending,D.blendEquation,D.blendSrc,D.blendDst,D.blendEquationAlpha,D.blendSrcAlpha,D.blendDstAlpha,D.blendColor,D.blendAlpha,D.premultipliedAlpha),a.setFunc(D.depthFunc),a.setTest(D.depthTest),a.setMask(D.depthWrite),r.setMask(D.colorWrite);let ht=D.stencilWrite;o.setTest(ht),ht&&(o.setMask(D.stencilWriteMask),o.setFunc(D.stencilFunc,D.stencilRef,D.stencilFuncMask),o.setOp(D.stencilFail,D.stencilZFail,D.stencilZPass)),rn(D.polygonOffset,D.polygonOffsetFactor,D.polygonOffsetUnits),D.alphaToCoverage===!0?ct(i.SAMPLE_ALPHA_TO_COVERAGE):kt(i.SAMPLE_ALPHA_TO_COVERAGE)}function we(D){C!==D&&(D?i.frontFace(i.CW):i.frontFace(i.CCW),C=D)}function In(D){D!==Xd?(ct(i.CULL_FACE),D!==N&&(D===Th?i.cullFace(i.BACK):D===qd?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):kt(i.CULL_FACE),N=D}function Re(D){D!==L&&(G&&i.lineWidth(D),L=D)}function rn(D,Q,ot){D?(ct(i.POLYGON_OFFSET_FILL),(k!==Q||W!==ot)&&(k=Q,W=ot,a.getReversed()&&(Q=-Q,ot=-ot),i.polygonOffset(Q,ot))):kt(i.POLYGON_OFFSET_FILL)}function an(D){D?ct(i.SCISSOR_TEST):kt(i.SCISSOR_TEST)}function An(D){D===void 0&&(D=i.TEXTURE0+j-1),B!==D&&(i.activeTexture(D),B=D)}function F(D,Q,ot){ot===void 0&&(B===null?ot=i.TEXTURE0+j-1:ot=B);let ht=O[ot];ht===void 0&&(ht={type:void 0,texture:void 0},O[ot]=ht),(ht.type!==D||ht.texture!==Q)&&(B!==ot&&(i.activeTexture(ot),B=ot),i.bindTexture(D,Q||ft[D]),ht.type=D,ht.texture=Q)}function wt(){let D=O[B];D!==void 0&&D.type!==void 0&&(i.bindTexture(D.type,null),D.type=void 0,D.texture=void 0)}function te(){try{i.compressedTexImage2D(...arguments)}catch(D){qt("WebGLState:",D)}}function _e(){try{i.compressedTexImage3D(...arguments)}catch(D){qt("WebGLState:",D)}}function xt(){try{i.texSubImage2D(...arguments)}catch(D){qt("WebGLState:",D)}}function Ne(){try{i.texSubImage3D(...arguments)}catch(D){qt("WebGLState:",D)}}function zt(){try{i.compressedTexSubImage2D(...arguments)}catch(D){qt("WebGLState:",D)}}function Xt(){try{i.compressedTexSubImage3D(...arguments)}catch(D){qt("WebGLState:",D)}}function I(){try{i.texStorage2D(...arguments)}catch(D){qt("WebGLState:",D)}}function w(){try{i.texStorage3D(...arguments)}catch(D){qt("WebGLState:",D)}}function q(){try{i.texImage2D(...arguments)}catch(D){qt("WebGLState:",D)}}function st(){try{i.texImage3D(...arguments)}catch(D){qt("WebGLState:",D)}}function nt(D){return d[D]!==void 0?d[D]:i.getParameter(D)}function pt(D,Q){d[D]!==Q&&(i.pixelStorei(D,Q),d[D]=Q)}function mt(D){X.equals(D)===!1&&(i.scissor(D.x,D.y,D.z,D.w),X.copy(D))}function K(D){at.equals(D)===!1&&(i.viewport(D.x,D.y,D.z,D.w),at.copy(D))}function et(D,Q){let ot=c.get(Q);ot===void 0&&(ot=new WeakMap,c.set(Q,ot));let ht=ot.get(D);ht===void 0&&(ht=i.getUniformBlockIndex(Q,D.name),i.uniformBlockBinding(Q,ht,ht),ot.set(D,ht))}function gt(D,Q,ot){let vt=c.get(Q).get(D);l[vt]!==ot&&(i.bindBufferBase(i.UNIFORM_BUFFER,vt,ot),l[vt]=ot)}function Ct(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},d={},B=null,O={},u={},l={},m=new WeakMap,f=[],v=null,p=!1,g=null,y=null,_=null,b=null,T=null,S=null,x=null,M=new Gt(0,0,0),P=0,R=!1,C=null,N=null,L=null,k=null,W=null,X.set(0,0,i.canvas.width,i.canvas.height),at.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:ct,disable:kt,bindFramebuffer:Me,getBoundFramebuffer:Ht,drawBuffers:xe,useProgram:Se,setBlending:oe,setMaterial:qe,setFlipSided:we,setCullFace:In,setLineWidth:Re,setPolygonOffset:rn,setScissorTest:an,activeTexture:An,bindTexture:F,unbindTexture:wt,compressedTexImage2D:te,compressedTexImage3D:_e,texImage2D:q,texImage3D:st,pixelStorei:pt,getParameter:nt,updateUBOMapping:et,uniformBlockBinding:gt,texStorage2D:I,texStorage3D:w,texSubImage2D:xt,texSubImage3D:Ne,compressedTexSubImage2D:zt,compressedTexSubImage3D:Xt,scissor:mt,viewport:K,reset:Ct}}function R_(i,t,e,n,s,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Rt,h=new WeakMap,d=new Set,u,m=new WeakMap,f=new Set,v=new FinalizationRegistry(I=>f.delete(I)),p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(I,w){return p?new OffscreenCanvas(I,w):js("canvas")}function y(I,w,q){let st=1,nt=Xt(I);if((nt.width>q||nt.height>q)&&(st=q/Math.max(nt.width,nt.height)),st<1)if(typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&I instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&I instanceof ImageBitmap||typeof VideoFrame<"u"&&I instanceof VideoFrame){let pt=Math.floor(st*nt.width),mt=Math.floor(st*nt.height);u===void 0&&(u=g(pt,mt));let K=w?g(pt,mt):u;return K.width=pt,K.height=mt,K.getContext("2d").drawImage(I,0,0,pt,mt),Yt("WebGLRenderer: Texture has been resized from ("+nt.width+"x"+nt.height+") to ("+pt+"x"+mt+")."),K}else return"data"in I&&Yt("WebGLRenderer: Image in DataTexture is too big ("+nt.width+"x"+nt.height+")."),I;return I}function _(I){return I.type===Mn&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1)?!1:I.generateMipmaps}function b(I){i.generateMipmap(I)}function T(I){return I.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:I.isWebGL3DRenderTarget?i.TEXTURE_3D:I.isWebGLArrayRenderTarget||I.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function S(I,w,q,st,nt,pt=!1){if(I!==null){if(i[I]!==void 0)return i[I];Yt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+I+"'")}let mt;st&&(mt=t.get("EXT_texture_norm16"),mt||Yt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let K=w;if(w===i.RED&&(q===i.FLOAT&&(K=i.R32F),q===i.HALF_FLOAT&&(K=i.R16F),q===i.UNSIGNED_BYTE&&(K=i.R8),q===i.UNSIGNED_SHORT&&mt&&(K=mt.R16_EXT),q===i.SHORT&&mt&&(K=mt.R16_SNORM_EXT)),w===i.RED_INTEGER&&(q===i.UNSIGNED_BYTE&&(K=i.R8UI),q===i.UNSIGNED_SHORT&&(K=i.R16UI),q===i.UNSIGNED_INT&&(K=i.R32UI),q===i.BYTE&&(K=i.R8I),q===i.SHORT&&(K=i.R16I),q===i.INT&&(K=i.R32I)),w===i.RG&&(q===i.FLOAT&&(K=i.RG32F),q===i.HALF_FLOAT&&(K=i.RG16F),q===i.UNSIGNED_BYTE&&(K=i.RG8),q===i.UNSIGNED_SHORT&&mt&&(K=mt.RG16_EXT),q===i.SHORT&&mt&&(K=mt.RG16_SNORM_EXT)),w===i.RG_INTEGER&&(q===i.UNSIGNED_BYTE&&(K=i.RG8UI),q===i.UNSIGNED_SHORT&&(K=i.RG16UI),q===i.UNSIGNED_INT&&(K=i.RG32UI),q===i.BYTE&&(K=i.RG8I),q===i.SHORT&&(K=i.RG16I),q===i.INT&&(K=i.RG32I)),w===i.RGB_INTEGER&&(q===i.UNSIGNED_BYTE&&(K=i.RGB8UI),q===i.UNSIGNED_SHORT&&(K=i.RGB16UI),q===i.UNSIGNED_INT&&(K=i.RGB32UI),q===i.BYTE&&(K=i.RGB8I),q===i.SHORT&&(K=i.RGB16I),q===i.INT&&(K=i.RGB32I)),w===i.RGBA_INTEGER&&(q===i.UNSIGNED_BYTE&&(K=i.RGBA8UI),q===i.UNSIGNED_SHORT&&(K=i.RGBA16UI),q===i.UNSIGNED_INT&&(K=i.RGBA32UI),q===i.BYTE&&(K=i.RGBA8I),q===i.SHORT&&(K=i.RGBA16I),q===i.INT&&(K=i.RGBA32I)),w===i.RGB&&(q===i.UNSIGNED_SHORT&&mt&&(K=mt.RGB16_EXT),q===i.SHORT&&mt&&(K=mt.RGB16_SNORM_EXT),q===i.UNSIGNED_INT_5_9_9_9_REV&&(K=i.RGB9_E5),q===i.UNSIGNED_INT_10F_11F_11F_REV&&(K=i.R11F_G11F_B10F)),w===i.RGBA){let et=pt?Wr:fe.getTransfer(nt);q===i.FLOAT&&(K=i.RGBA32F),q===i.HALF_FLOAT&&(K=i.RGBA16F),q===i.UNSIGNED_BYTE&&(K=et===be?i.SRGB8_ALPHA8:i.RGBA8),q===i.UNSIGNED_SHORT&&mt&&(K=mt.RGBA16_EXT),q===i.SHORT&&mt&&(K=mt.RGBA16_SNORM_EXT),q===i.UNSIGNED_SHORT_4_4_4_4&&(K=i.RGBA4),q===i.UNSIGNED_SHORT_5_5_5_1&&(K=i.RGB5_A1)}return(K===i.R16F||K===i.R32F||K===i.RG16F||K===i.RG32F||K===i.RGBA16F||K===i.RGBA32F)&&t.get("EXT_color_buffer_float"),K}function x(I,w){let q;return I?w===null||w===si||w===Ss?q=i.DEPTH24_STENCIL8:w===Mn?q=i.DEPTH32F_STENCIL8:w===dr&&(q=i.DEPTH24_STENCIL8,Yt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):w===null||w===si||w===Ss?q=i.DEPTH_COMPONENT24:w===Mn?q=i.DEPTH_COMPONENT32F:w===dr&&(q=i.DEPTH_COMPONENT16),q}function M(I,w){return _(I)===!0||I.isFramebufferTexture&&I.minFilter!==De&&I.minFilter!==ze?Math.log2(Math.max(w.width,w.height))+1:I.mipmaps.length>0?I.mipmaps.length:I.isCompressedTexture&&Array.isArray(I.image)?w.mipmaps.length:1}function P(I){let w=new WeakRef(I);n.get(I).__ref=w,f.add(w),v.register(I,w,w)}function R(I){let w=n.get(I).__ref;w!==void 0&&(f.delete(w),v.unregister(w))}function C(I){L(I.target)}function N(I){k(I.target)}function L(I){I.removeEventListener("dispose",C),R(I),j(I),I.isVideoTexture&&h.delete(I),I.isHTMLTexture&&d.delete(I)}function k(I){I.removeEventListener("dispose",N),R(I),it(I)}function W(){for(let I of f){let w=I.deref();w!==void 0&&(w.isRenderTarget===!0?k(w):L(w))}f.clear(),d.clear()}function j(I){let w=n.get(I);if(w.__webglInit===void 0)return;let q=I.source,st=m.get(q);if(st){let nt=st[w.__cacheKey];nt.usedTimes--,nt.usedTimes===0&&G(I),Object.keys(st).length===0&&m.delete(q)}n.remove(I)}function G(I){let w=n.get(I);i.deleteTexture(w.__webglTexture);let q=I.source,st=m.get(q);delete st[w.__cacheKey],a.memory.textures--}function it(I){let w=n.get(I);w.__depthDisposeCallback&&w.__depthDisposeCallback();let q=I.depthTexture;if(q&&q.renderTarget===I&&L(q),I.isWebGLCubeRenderTarget)for(let nt=0;nt<6;nt++){if(Array.isArray(w.__webglFramebuffer[nt]))for(let pt=0;pt<w.__webglFramebuffer[nt].length;pt++)i.deleteFramebuffer(w.__webglFramebuffer[nt][pt]);else i.deleteFramebuffer(w.__webglFramebuffer[nt]);w.__webglDepthbuffer&&i.deleteRenderbuffer(w.__webglDepthbuffer[nt])}else{if(Array.isArray(w.__webglFramebuffer))for(let nt=0;nt<w.__webglFramebuffer.length;nt++)i.deleteFramebuffer(w.__webglFramebuffer[nt]);else i.deleteFramebuffer(w.__webglFramebuffer);if(w.__webglDepthbuffer&&i.deleteRenderbuffer(w.__webglDepthbuffer),w.__webglMultisampledFramebuffer&&i.deleteFramebuffer(w.__webglMultisampledFramebuffer),w.__webglColorRenderbuffer)for(let nt=0;nt<w.__webglColorRenderbuffer.length;nt++)w.__webglColorRenderbuffer[nt]&&i.deleteRenderbuffer(w.__webglColorRenderbuffer[nt]);w.__webglDepthRenderbuffer&&i.deleteRenderbuffer(w.__webglDepthRenderbuffer)}let st=I.textures;for(let nt=0,pt=st.length;nt<pt;nt++){let mt=n.get(st[nt]);mt.__webglTexture&&(i.deleteTexture(mt.__webglTexture),a.memory.textures--),n.remove(st[nt])}n.remove(I)}let Z=0;function B(){Z=0}function O(){return Z}function $(I){Z=I}function rt(){let I=Z;return I>=s.maxTextures&&Yt("WebGLTextures: Trying to use "+(I+1)+" texture units while this GPU supports only "+s.maxTextures),Z+=1,I}function X(I){let w=[];return w.push(I.wrapS),w.push(I.wrapT),w.push(I.wrapR||0),w.push(I.magFilter),w.push(I.minFilter),w.push(I.anisotropy),w.push(I.internalFormat),w.push(I.format),w.push(I.type),w.push(I.generateMipmaps),w.push(I.mipmapsAutoUpdate),w.push(I.premultiplyAlpha),w.push(I.flipY),w.push(I.unpackAlignment),w.push(I.colorSpace),w.join()}function at(I,w){let q=n.get(I);if(I.isVideoTexture&&Ne(I),I.isRenderTargetTexture===!1&&I.isExternalTexture!==!0&&I.version>0&&q.__version!==I.version){let st=I.image;if(st===null)Yt("WebGLRenderer: Texture marked for update but no image data found.");else if(st.complete===!1)Yt("WebGLRenderer: Texture marked for update but image is incomplete");else{oe(q,I,w);return}}else I.isExternalTexture&&(q.__webglTexture=I.sourceTexture?I.sourceTexture:null);e.bindTexture(i.TEXTURE_2D,q.__webglTexture,i.TEXTURE0+w)}function ut(I,w){let q=n.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&q.__version!==I.version){oe(q,I,w);return}else I.isExternalTexture&&(q.__webglTexture=I.sourceTexture?I.sourceTexture:null);e.bindTexture(i.TEXTURE_2D_ARRAY,q.__webglTexture,i.TEXTURE0+w)}function ft(I,w){let q=n.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&q.__version!==I.version){oe(q,I,w);return}e.bindTexture(i.TEXTURE_3D,q.__webglTexture,i.TEXTURE0+w)}function ct(I,w){let q=n.get(I);if(I.version>0&&q.__version!==I.version){qe(q,I,w);return}e.bindTexture(i.TEXTURE_CUBE_MAP,q.__webglTexture,i.TEXTURE0+w)}let kt={[En]:i.REPEAT,[Hn]:i.CLAMP_TO_EDGE,[No]:i.MIRRORED_REPEAT},Me={[De]:i.NEAREST,[ul]:i.NEAREST_MIPMAP_NEAREST,[Bh]:i.NEAREST_MIPMAP_LINEAR,[ze]:i.LINEAR,[mf]:i.LINEAR_MIPMAP_NEAREST,[mn]:i.LINEAR_MIPMAP_LINEAR},Ht={[yf]:i.NEVER,[Zh]:i.ALWAYS,[_f]:i.LESS,[Yh]:i.LEQUAL,[bf]:i.EQUAL,[$h]:i.GEQUAL,[Mf]:i.GREATER,[Sf]:i.NOTEQUAL};function xe(I,w){let q=w.magFilter,st=w.minFilter;if(w.type===Mn&&w.format!==vi&&w.format!==Si&&t.has("OES_texture_float_linear")===!1&&((q!==De||st!==De&&st!==ul)&&xi("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),q=De,st=st!==De&&st!==ze&&w.mipmaps.length>0?ul:De),i.texParameteri(I,i.TEXTURE_WRAP_S,kt[w.wrapS]),i.texParameteri(I,i.TEXTURE_WRAP_T,kt[w.wrapT]),(I===i.TEXTURE_3D||I===i.TEXTURE_2D_ARRAY)&&i.texParameteri(I,i.TEXTURE_WRAP_R,kt[w.wrapR]),i.texParameteri(I,i.TEXTURE_MAG_FILTER,Me[q]),i.texParameteri(I,i.TEXTURE_MIN_FILTER,Me[st]),w.compareFunction&&(i.texParameteri(I,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(I,i.TEXTURE_COMPARE_FUNC,Ht[w.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(w.magFilter===De||w.minFilter!==Bh&&w.minFilter!==mn||w.type===Mn&&t.has("OES_texture_float_linear")===!1)return;if(w.anisotropy>1||n.get(w).__currentAnisotropy){let nt=t.get("EXT_texture_filter_anisotropic");i.texParameterf(I,nt.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(w.anisotropy,s.getMaxAnisotropy())),n.get(w).__currentAnisotropy=w.anisotropy}}}function Se(I,w){let q=!1;I.__webglInit===void 0&&(I.__webglInit=!0,w.addEventListener("dispose",C),P(w));let st=w.source,nt=m.get(st);nt===void 0&&(nt={},m.set(st,nt));let pt=X(w);if(pt!==I.__cacheKey){nt[pt]===void 0&&(nt[pt]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,q=!0),nt[pt].usedTimes++;let mt=nt[I.__cacheKey];mt!==void 0&&(nt[I.__cacheKey].usedTimes--,mt.usedTimes===0&&G(w)),I.__cacheKey=pt,I.__webglTexture=nt[pt].texture}return q}function ae(I,w,q){return Math.floor(Math.floor(I/q)/w)}function Fe(I,w,q,st){let pt=I.updateRanges;if(pt.length===0)e.texSubImage2D(i.TEXTURE_2D,0,0,0,w.width,w.height,q,st,w.data);else{pt.sort((Ct,D)=>Ct.start-D.start);let mt=0;for(let Ct=1;Ct<pt.length;Ct++){let D=pt[mt],Q=pt[Ct],ot=D.start+D.count,ht=ae(Q.start,w.width,4),vt=ae(D.start,w.width,4);Q.start<=ot+1&&ht===vt&&ae(Q.start+Q.count-1,w.width,4)===ht?D.count=Math.max(D.count,Q.start+Q.count-D.start):(++mt,pt[mt]=Q)}pt.length=mt+1;let K=e.getParameter(i.UNPACK_ROW_LENGTH),et=e.getParameter(i.UNPACK_SKIP_PIXELS),gt=e.getParameter(i.UNPACK_SKIP_ROWS);e.pixelStorei(i.UNPACK_ROW_LENGTH,w.width);for(let Ct=0,D=pt.length;Ct<D;Ct++){let Q=pt[Ct],ot=Math.floor(Q.start/4),ht=Math.ceil(Q.count/4),vt=ot%w.width,St=Math.floor(ot/w.width),Wt=ht,lt=1;e.pixelStorei(i.UNPACK_SKIP_PIXELS,vt),e.pixelStorei(i.UNPACK_SKIP_ROWS,St),e.texSubImage2D(i.TEXTURE_2D,0,vt,St,Wt,lt,q,st,w.data)}I.clearUpdateRanges(),e.pixelStorei(i.UNPACK_ROW_LENGTH,K),e.pixelStorei(i.UNPACK_SKIP_PIXELS,et),e.pixelStorei(i.UNPACK_SKIP_ROWS,gt)}}function oe(I,w,q){let st=i.TEXTURE_2D;(w.isDataArrayTexture||w.isCompressedArrayTexture)&&(st=i.TEXTURE_2D_ARRAY),w.isData3DTexture&&(st=i.TEXTURE_3D);let nt=Se(I,w),pt=w.source;e.bindTexture(st,I.__webglTexture,i.TEXTURE0+q);let mt=n.get(pt);if(pt.version!==mt.__version||nt===!0){if(e.activeTexture(i.TEXTURE0+q),(typeof ImageBitmap<"u"&&w.image instanceof ImageBitmap)===!1){let lt=fe.getPrimaries(fe.workingColorSpace),ee=w.colorSpace===ai?null:fe.getPrimaries(w.colorSpace),Lt=w.colorSpace===ai||lt===ee?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,w.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,Lt)}e.pixelStorei(i.UNPACK_ALIGNMENT,w.unpackAlignment);let et=y(w.image,!1,s.maxTextureSize);et=zt(w,et);let gt=r.convert(w.format,w.colorSpace),Ct=r.convert(w.type),D=S(w.internalFormat,gt,Ct,w.normalized,w.colorSpace,w.isVideoTexture);xe(st,w);let Q,ot=w.mipmaps,ht=w.isVideoTexture!==!0,vt=mt.__version===void 0||nt===!0,St=pt.dataReady,Wt=M(w,et);if(w.isDepthTexture)D=x(w.format===Si,w.type),vt&&(ht?e.texStorage2D(i.TEXTURE_2D,1,D,et.width,et.height):e.texImage2D(i.TEXTURE_2D,0,D,et.width,et.height,0,gt,Ct,null));else if(w.isDataTexture)if(ot.length>0){ht&&vt&&e.texStorage2D(i.TEXTURE_2D,Wt,D,ot[0].width,ot[0].height);for(let lt=0,ee=ot.length;lt<ee;lt++)Q=ot[lt],ht?St&&e.texSubImage2D(i.TEXTURE_2D,lt,0,0,Q.width,Q.height,gt,Ct,Q.data):e.texImage2D(i.TEXTURE_2D,lt,D,Q.width,Q.height,0,gt,Ct,Q.data);w.generateMipmaps=!1}else ht?(vt&&e.texStorage2D(i.TEXTURE_2D,Wt,D,et.width,et.height),St&&Fe(w,et,gt,Ct)):e.texImage2D(i.TEXTURE_2D,0,D,et.width,et.height,0,gt,Ct,et.data);else if(w.isCompressedTexture)if(w.isCompressedArrayTexture){ht&&vt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Wt,D,ot[0].width,ot[0].height,et.depth);for(let lt=0,ee=ot.length;lt<ee;lt++)if(Q=ot[lt],w.format!==Sn)if(gt!==null)if(ht){if(St)if(w.layerUpdates.size>0){let Lt=su(Q.width,Q.height,w.format,w.type);for(let Mt of w.layerUpdates){let ne=Q.data.subarray(Mt*Lt/Q.data.BYTES_PER_ELEMENT,(Mt+1)*Lt/Q.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,lt,0,0,Mt,Q.width,Q.height,1,gt,ne)}}else e.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,lt,0,0,0,Q.width,Q.height,et.depth,gt,Q.data)}else e.compressedTexImage3D(i.TEXTURE_2D_ARRAY,lt,D,Q.width,Q.height,et.depth,0,Q.data,0,0);else Yt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ht?St&&e.texSubImage3D(i.TEXTURE_2D_ARRAY,lt,0,0,0,Q.width,Q.height,et.depth,gt,Ct,Q.data):e.texImage3D(i.TEXTURE_2D_ARRAY,lt,D,Q.width,Q.height,et.depth,0,gt,Ct,Q.data);w.layerUpdates.size>0&&w.clearLayerUpdates()}else{ht&&vt&&e.texStorage2D(i.TEXTURE_2D,Wt,D,ot[0].width,ot[0].height);for(let lt=0,ee=ot.length;lt<ee;lt++)Q=ot[lt],w.format!==Sn?gt!==null?ht?St&&e.compressedTexSubImage2D(i.TEXTURE_2D,lt,0,0,Q.width,Q.height,gt,Q.data):e.compressedTexImage2D(i.TEXTURE_2D,lt,D,Q.width,Q.height,0,Q.data):Yt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ht?St&&e.texSubImage2D(i.TEXTURE_2D,lt,0,0,Q.width,Q.height,gt,Ct,Q.data):e.texImage2D(i.TEXTURE_2D,lt,D,Q.width,Q.height,0,gt,Ct,Q.data)}else if(w.isDataArrayTexture)if(ht){if(vt&&e.texStorage3D(i.TEXTURE_2D_ARRAY,Wt,D,et.width,et.height,et.depth),St)if(w.layerUpdates.size>0){let lt=su(et.width,et.height,w.format,w.type);for(let ee of w.layerUpdates){let Lt=et.data.subarray(ee*lt/et.data.BYTES_PER_ELEMENT,(ee+1)*lt/et.data.BYTES_PER_ELEMENT);e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,ee,et.width,et.height,1,gt,Ct,Lt)}w.clearLayerUpdates()}else e.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,et.width,et.height,et.depth,gt,Ct,et.data)}else e.texImage3D(i.TEXTURE_2D_ARRAY,0,D,et.width,et.height,et.depth,0,gt,Ct,et.data);else if(w.isData3DTexture)ht?(vt&&e.texStorage3D(i.TEXTURE_3D,Wt,D,et.width,et.height,et.depth),St&&e.texSubImage3D(i.TEXTURE_3D,0,0,0,0,et.width,et.height,et.depth,gt,Ct,et.data)):e.texImage3D(i.TEXTURE_3D,0,D,et.width,et.height,et.depth,0,gt,Ct,et.data);else if(w.isFramebufferTexture){if(vt)if(ht)e.texStorage2D(i.TEXTURE_2D,Wt,D,et.width,et.height);else{let lt=et.width,ee=et.height;for(let Lt=0;Lt<Wt;Lt++)e.texImage2D(i.TEXTURE_2D,Lt,D,lt,ee,0,gt,Ct,null),lt>>=1,ee>>=1}}else if(w.isHTMLTexture){if(typeof i.texElementSubImage2D=="function"){let lt=i.canvas;if(lt.getAttribute("content")!=="drawable"&&lt.setAttribute("content","drawable"),et.hasAttribute("drawable")||et.setAttribute("drawable",""),et.parentNode!==lt){lt.appendChild(et),d.add(w),lt.onpaint=ne=>{let Ue=ne.changedElements;for(let Tn of d)Ue.includes(Tn.image)&&(Tn.needsUpdate=!0)},lt.requestPaint();return}let ee;try{ee=lt.getElementImageDefaultSize(et)}catch(ne){if(ne.name!=="InvalidStateError")throw ne;lt.requestPaint();return}let Lt=Math.ceil(ee.width),Mt=Math.ceil(ee.height);if(Lt===0||Mt===0)return;(vt||I.__width!==Lt||I.__height!==Mt)&&(e.texImage2D(i.TEXTURE_2D,0,i.RGBA8,Lt,Mt,0,i.RGBA,i.UNSIGNED_BYTE,null),I.__width=Lt,I.__height=Mt),i.texElementSubImage2D(i.TEXTURE_2D,0,0,0,et,{width:Lt,height:Mt}),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(ot.length>0){if(ht&&vt){let lt=Xt(ot[0]);e.texStorage2D(i.TEXTURE_2D,Wt,D,lt.width,lt.height)}for(let lt=0,ee=ot.length;lt<ee;lt++)Q=ot[lt],ht?St&&e.texSubImage2D(i.TEXTURE_2D,lt,0,0,gt,Ct,Q):e.texImage2D(i.TEXTURE_2D,lt,D,gt,Ct,Q);w.generateMipmaps=!1}else if(ht){if(vt){let lt=Xt(et);e.texStorage2D(i.TEXTURE_2D,Wt,D,lt.width,lt.height)}St&&e.texSubImage2D(i.TEXTURE_2D,0,0,0,gt,Ct,et)}else e.texImage2D(i.TEXTURE_2D,0,D,gt,Ct,et);_(w)&&w.mipmapsAutoUpdate===!0&&b(st),mt.__version=pt.version,w.onUpdate&&w.onUpdate(w)}I.__version=w.version}function qe(I,w,q){if(w.image.length!==6)return;let st=Se(I,w),nt=w.source;e.bindTexture(i.TEXTURE_CUBE_MAP,I.__webglTexture,i.TEXTURE0+q);let pt=n.get(nt);if(nt.version!==pt.__version||st===!0){e.activeTexture(i.TEXTURE0+q);let mt=fe.getPrimaries(fe.workingColorSpace),K=w.colorSpace===ai?null:fe.getPrimaries(w.colorSpace),et=w.colorSpace===ai||mt===K?i.NONE:i.BROWSER_DEFAULT_WEBGL;e.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,w.flipY),e.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),e.pixelStorei(i.UNPACK_ALIGNMENT,w.unpackAlignment),e.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,et);let gt=w.isCompressedTexture||w.image[0].isCompressedTexture,Ct=w.image[0]&&w.image[0].isDataTexture,D=[];for(let Mt=0;Mt<6;Mt++)!gt&&!Ct?D[Mt]=y(w.image[Mt],!0,s.maxCubemapSize):D[Mt]=Ct?w.image[Mt].image:w.image[Mt],D[Mt]=zt(w,D[Mt]);let Q=D[0],ot=r.convert(w.format,w.colorSpace),ht=r.convert(w.type),vt=S(w.internalFormat,ot,ht,w.normalized,w.colorSpace),St=w.isVideoTexture!==!0,Wt=pt.__version===void 0||st===!0,lt=nt.dataReady,ee=M(w,Q);xe(i.TEXTURE_CUBE_MAP,w);let Lt;if(w.isDepthTexture){if(vt=x(w.format===Si,w.type),Wt)if(St)e.texStorage2D(i.TEXTURE_CUBE_MAP,1,vt,Q.width,Q.height);else for(let Mt=0;Mt<6;Mt++)e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,vt,Q.width,Q.height,0,ot,ht,null)}else if(gt){St&&Wt&&e.texStorage2D(i.TEXTURE_CUBE_MAP,ee,vt,Q.width,Q.height);for(let Mt=0;Mt<6;Mt++){Lt=D[Mt].mipmaps;for(let ne=0;ne<Lt.length;ne++){let Ue=Lt[ne];w.format!==Sn?ot!==null?St?lt&&e.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne,0,0,Ue.width,Ue.height,ot,Ue.data):e.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne,vt,Ue.width,Ue.height,0,Ue.data):Yt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne,0,0,Ue.width,Ue.height,ot,ht,Ue.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne,vt,Ue.width,Ue.height,0,ot,ht,Ue.data)}}}else{if(Lt=w.mipmaps,St&&Wt){Lt.length>0&&ee++;let Mt=Xt(D[0]);e.texStorage2D(i.TEXTURE_CUBE_MAP,ee,vt,Mt.width,Mt.height)}for(let Mt=0;Mt<6;Mt++)if(Ct){St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,D[Mt].width,D[Mt].height,ot,ht,D[Mt].data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,vt,D[Mt].width,D[Mt].height,0,ot,ht,D[Mt].data);for(let ne=0;ne<Lt.length;ne++){let Tn=Lt[ne].image[Mt].image;St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne+1,0,0,Tn.width,Tn.height,ot,ht,Tn.data):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne+1,vt,Tn.width,Tn.height,0,ot,ht,Tn.data)}}else{St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,0,0,ot,ht,D[Mt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,vt,ot,ht,D[Mt]);for(let ne=0;ne<Lt.length;ne++){let Ue=Lt[ne];St?lt&&e.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne+1,0,0,ot,ht,Ue.image[Mt]):e.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,ne+1,vt,ot,ht,Ue.image[Mt])}}}_(w)&&w.mipmapsAutoUpdate===!0&&b(i.TEXTURE_CUBE_MAP),pt.__version=nt.version,w.onUpdate&&w.onUpdate(w)}I.__version=w.version}function we(I,w,q,st,nt,pt){let mt=r.convert(q.format,q.colorSpace),K=r.convert(q.type),et=S(q.internalFormat,mt,K,q.normalized,q.colorSpace),gt=n.get(w),Ct=n.get(q);if(Ct.__renderTarget=w,!gt.__hasExternalTextures){let D=Math.max(1,w.width>>pt),Q=Math.max(1,w.height>>pt);nt===i.TEXTURE_3D||nt===i.TEXTURE_2D_ARRAY?e.texImage3D(nt,pt,et,D,Q,w.depth,0,mt,K,null):e.texImage2D(nt,pt,et,D,Q,0,mt,K,null)}e.bindFramebuffer(i.FRAMEBUFFER,I),xt(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,st,nt,Ct.__webglTexture,0,_e(w)):(nt===i.TEXTURE_2D||nt>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&nt<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,st,nt,Ct.__webglTexture,pt),e.bindFramebuffer(i.FRAMEBUFFER,null)}function In(I,w,q){if(i.bindRenderbuffer(i.RENDERBUFFER,I),w.depthBuffer){let st=w.depthTexture,nt=st&&st.isDepthTexture?st.type:null,pt=x(w.stencilBuffer,nt),mt=w.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;xt(w)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,_e(w),pt,w.width,w.height):q?i.renderbufferStorageMultisample(i.RENDERBUFFER,_e(w),pt,w.width,w.height):i.renderbufferStorage(i.RENDERBUFFER,pt,w.width,w.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,mt,i.RENDERBUFFER,I)}else{let st=w.textures;for(let nt=0;nt<st.length;nt++){let pt=st[nt],mt=r.convert(pt.format,pt.colorSpace),K=r.convert(pt.type),et=S(pt.internalFormat,mt,K,pt.normalized,pt.colorSpace);xt(w)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,_e(w),et,w.width,w.height):q?i.renderbufferStorageMultisample(i.RENDERBUFFER,_e(w),et,w.width,w.height):i.renderbufferStorage(i.RENDERBUFFER,et,w.width,w.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Re(I,w,q){let st=w.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(i.FRAMEBUFFER,I),!(w.depthTexture&&w.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let nt=n.get(w.depthTexture);nt.__renderTarget=w;let pt=st?w.depthTexture.image[0]:w.depthTexture.image;(!nt.__webglTexture||pt.width!==w.width||pt.height!==w.height)&&(pt.width=w.width,pt.height=w.height,w.depthTexture.needsUpdate=!0),st?ct(w.depthTexture,0):at(w.depthTexture,0);let mt=nt.__webglTexture,K=_e(w),et=st?i.TEXTURE_CUBE_MAP_POSITIVE_X+q:i.TEXTURE_2D,gt=w.depthTexture.format===Si?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(w.depthTexture.format===vi)xt(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,gt,et,mt,0,K):i.framebufferTexture2D(i.FRAMEBUFFER,gt,et,mt,0);else if(w.depthTexture.format===Si)xt(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,gt,et,mt,0,K):i.framebufferTexture2D(i.FRAMEBUFFER,gt,et,mt,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function rn(I){let w=n.get(I),q=I.isWebGLCubeRenderTarget===!0;if(w.__boundDepthTexture!==I.depthTexture){let st=I.depthTexture;if(w.__depthDisposeCallback&&w.__depthDisposeCallback(),st){let nt=()=>{delete w.__boundDepthTexture,delete w.__depthDisposeCallback,st.removeEventListener("dispose",nt)};st.addEventListener("dispose",nt),w.__depthDisposeCallback=nt}w.__boundDepthTexture=st}if(I.depthTexture&&!w.__autoAllocateDepthBuffer)if(q)for(let st=0;st<6;st++)Re(w.__webglFramebuffer[st],I,st);else I.texture.mipmaps.length>0?Re(w.__webglFramebuffer[0],I,0):Re(w.__webglFramebuffer,I,0);else if(q){w.__webglDepthbuffer=[];for(let st=0;st<6;st++)if(e.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer[st]),w.__webglDepthbuffer[st]===void 0)w.__webglDepthbuffer[st]=i.createRenderbuffer(),In(w.__webglDepthbuffer[st],I,!1);else{let nt=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,pt=w.__webglDepthbuffer[st];i.bindRenderbuffer(i.RENDERBUFFER,pt),i.framebufferRenderbuffer(i.FRAMEBUFFER,nt,i.RENDERBUFFER,pt)}}else if(I.texture.mipmaps.length>0?e.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer[0]):e.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer),w.__webglDepthbuffer===void 0)w.__webglDepthbuffer=i.createRenderbuffer(),In(w.__webglDepthbuffer,I,!1);else{let nt=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,pt=w.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,pt),i.framebufferRenderbuffer(i.FRAMEBUFFER,nt,i.RENDERBUFFER,pt)}e.bindFramebuffer(i.FRAMEBUFFER,null)}function an(I,w,q){let st=n.get(I);w!==void 0&&we(st.__webglFramebuffer,I,I.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),q!==void 0&&rn(I)}function An(I){let w=I.texture,q=n.get(I),st=n.get(w);I.addEventListener("dispose",N),P(I);let nt=I.textures,pt=I.isWebGLCubeRenderTarget===!0,mt=nt.length>1;if(mt||(st.__webglTexture===void 0&&(st.__webglTexture=i.createTexture()),st.__version=w.version,a.memory.textures++),pt){q.__webglFramebuffer=[];for(let K=0;K<6;K++)if(w.mipmaps.length>0){q.__webglFramebuffer[K]=[];for(let et=0;et<w.mipmaps.length;et++)q.__webglFramebuffer[K][et]=i.createFramebuffer()}else q.__webglFramebuffer[K]=i.createFramebuffer()}else{if(w.mipmaps.length>0){q.__webglFramebuffer=[];for(let K=0;K<w.mipmaps.length;K++)q.__webglFramebuffer[K]=i.createFramebuffer()}else q.__webglFramebuffer=i.createFramebuffer();if(mt)for(let K=0,et=nt.length;K<et;K++){let gt=n.get(nt[K]);gt.__webglTexture===void 0&&(gt.__webglTexture=i.createTexture(),a.memory.textures++)}if(I.samples>0&&xt(I)===!1){q.__webglMultisampledFramebuffer=i.createFramebuffer(),q.__webglColorRenderbuffer=[],e.bindFramebuffer(i.FRAMEBUFFER,q.__webglMultisampledFramebuffer);for(let K=0;K<nt.length;K++){let et=nt[K];q.__webglColorRenderbuffer[K]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,q.__webglColorRenderbuffer[K]);let gt=r.convert(et.format,et.colorSpace),Ct=r.convert(et.type),D=S(et.internalFormat,gt,Ct,et.normalized,et.colorSpace,I.isXRRenderTarget===!0),Q=_e(I);i.renderbufferStorageMultisample(i.RENDERBUFFER,Q,D,I.width,I.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+K,i.RENDERBUFFER,q.__webglColorRenderbuffer[K])}i.bindRenderbuffer(i.RENDERBUFFER,null),I.depthBuffer&&(q.__webglDepthRenderbuffer=i.createRenderbuffer(),In(q.__webglDepthRenderbuffer,I,!0)),e.bindFramebuffer(i.FRAMEBUFFER,null)}}if(pt){e.bindTexture(i.TEXTURE_CUBE_MAP,st.__webglTexture),xe(i.TEXTURE_CUBE_MAP,w);for(let K=0;K<6;K++)if(w.mipmaps.length>0)for(let et=0;et<w.mipmaps.length;et++)we(q.__webglFramebuffer[K][et],I,w,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+K,et);else we(q.__webglFramebuffer[K],I,w,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+K,0);_(w)?b(i.TEXTURE_CUBE_MAP):w.mipmaps.length>0&&i.texParameteri(i.TEXTURE_CUBE_MAP,i.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),e.unbindTexture()}else if(mt){for(let K=0,et=nt.length;K<et;K++){let gt=nt[K],Ct=n.get(gt),D=i.TEXTURE_2D;(I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)&&(D=I.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(D,Ct.__webglTexture),xe(D,gt),we(q.__webglFramebuffer,I,gt,i.COLOR_ATTACHMENT0+K,D,0),_(gt)&&b(D)}e.unbindTexture()}else{let K=i.TEXTURE_2D;if((I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)&&(K=I.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),e.bindTexture(K,st.__webglTexture),xe(K,w),w.mipmaps.length>0)for(let et=0;et<w.mipmaps.length;et++)we(q.__webglFramebuffer[et],I,w,i.COLOR_ATTACHMENT0,K,et);else we(q.__webglFramebuffer,I,w,i.COLOR_ATTACHMENT0,K,0);_(w)?b(K):w.mipmaps.length>0&&i.texParameteri(K,i.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),e.unbindTexture()}I.depthBuffer&&rn(I)}function F(I){let w=I.textures;for(let q=0,st=w.length;q<st;q++){let nt=w[q];if(_(nt)&&nt.mipmapsAutoUpdate===!0){let pt=T(I),mt=n.get(nt).__webglTexture;e.bindTexture(pt,mt),b(pt),e.unbindTexture()}}}let wt=[];function te(I){if(I.samples>0){if(xt(I)===!1){let w=I.textures,q=I.width,st=I.height,nt=i.COLOR_BUFFER_BIT,pt=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,mt=n.get(I),K=w.length>1;if(K)for(let gt=0;gt<w.length;gt++)e.bindFramebuffer(i.FRAMEBUFFER,mt.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.RENDERBUFFER,null),e.bindFramebuffer(i.FRAMEBUFFER,mt.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.TEXTURE_2D,null,0);e.bindFramebuffer(i.READ_FRAMEBUFFER,mt.__webglMultisampledFramebuffer),I.texture.mipmaps.length>0?e.bindFramebuffer(i.DRAW_FRAMEBUFFER,mt.__webglFramebuffer[0]):e.bindFramebuffer(i.DRAW_FRAMEBUFFER,mt.__webglFramebuffer);for(let gt=0;gt<w.length;gt++){if(I.resolveDepthBuffer&&(I.depthBuffer&&(nt|=i.DEPTH_BUFFER_BIT),I.stencilBuffer&&I.resolveStencilBuffer&&(nt|=i.STENCIL_BUFFER_BIT)),K){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,mt.__webglColorRenderbuffer[gt]);let Ct=n.get(w[gt]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,Ct,0)}i.blitFramebuffer(0,0,q,st,0,0,q,st,nt,i.NEAREST),l===!0&&(wt.length=0,wt.push(i.COLOR_ATTACHMENT0+gt),I.depthBuffer&&I.storeMultisampledDepthBuffer===!1&&wt.push(pt),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,wt))}if(e.bindFramebuffer(i.READ_FRAMEBUFFER,null),e.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),K)for(let gt=0;gt<w.length;gt++){e.bindFramebuffer(i.FRAMEBUFFER,mt.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.RENDERBUFFER,mt.__webglColorRenderbuffer[gt]);let Ct=n.get(w[gt]).__webglTexture;e.bindFramebuffer(i.FRAMEBUFFER,mt.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+gt,i.TEXTURE_2D,Ct,0)}e.bindFramebuffer(i.DRAW_FRAMEBUFFER,mt.__webglMultisampledFramebuffer)}else if(I.depthBuffer&&I.storeMultisampledDepthBuffer===!1&&l){let w=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[w])}}}function _e(I){return Math.min(s.maxSamples,I.samples)}function xt(I){let w=n.get(I);return I.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&w.__useRenderToTexture!==!1}function Ne(I){let w=a.render.frame;h.get(I)!==w&&(h.set(I,w),I.update())}function zt(I,w){let q=I.colorSpace,st=I.format,nt=I.type;return I.isCompressedTexture===!0||I.isVideoTexture===!0||q!==Hr&&q!==ai&&(fe.getTransfer(q)===be?(st!==Sn||nt!==gn)&&Yt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):qt("WebGLTextures: Unsupported texture color space:",q)),w}function Xt(I){return typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement?(c.width=I.naturalWidth||I.width,c.height=I.naturalHeight||I.height):typeof VideoFrame<"u"&&I instanceof VideoFrame?(c.width=I.displayWidth,c.height=I.displayHeight):(c.width=I.width,c.height=I.height),c}this.allocateTextureUnit=rt,this.resetTextureUnits=B,this.getTextureUnits=O,this.setTextureUnits=$,this.setTexture2D=at,this.setTexture2DArray=ut,this.setTexture3D=ft,this.setTextureCube=ct,this.rebindTextures=an,this.setupRenderTarget=An,this.updateRenderTargetMipmap=F,this.updateMultisampleRenderTarget=te,this.setupDepthRenderbuffer=rn,this.setupFrameBufferTexture=we,this.useMultisampledRTT=xt,this.dispose=W}function C_(i,t){function e(n,s=ai){let r,a=fe.getTransfer(s);if(n===gn)return i.UNSIGNED_BYTE;if(n===fl)return i.UNSIGNED_SHORT_4_4_4_4;if(n===pl)return i.UNSIGNED_SHORT_5_5_5_1;if(n===Gh)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===Hh)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===zh)return i.BYTE;if(n===Vh)return i.SHORT;if(n===dr)return i.UNSIGNED_SHORT;if(n===dl)return i.INT;if(n===si)return i.UNSIGNED_INT;if(n===Mn)return i.FLOAT;if(n===ri)return i.HALF_FLOAT;if(n===Wh)return i.ALPHA;if(n===Xh)return i.RGB;if(n===Sn)return i.RGBA;if(n===vi)return i.DEPTH_COMPONENT;if(n===Si)return i.DEPTH_STENCIL;if(n===ml)return i.RED;if(n===gl)return i.RED_INTEGER;if(n===ss)return i.RG;if(n===xl)return i.RG_INTEGER;if(n===vl)return i.RGBA_INTEGER;if(n===ya||n===_a||n===ba||n===Ma)if(a===be)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===ya)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===_a)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===ba)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Ma)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===ya)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===_a)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===ba)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Ma)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===yl||n===_l||n===bl||n===Ml)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===yl)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===_l)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===bl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Ml)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Sl||n===wl||n===Al||n===Tl||n===El||n===Sa||n===Rl)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Sl||n===wl)return a===be?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===Al)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===Tl)return r.COMPRESSED_R11_EAC;if(n===El)return r.COMPRESSED_SIGNED_R11_EAC;if(n===Sa)return r.COMPRESSED_RG11_EAC;if(n===Rl)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===Cl||n===Pl||n===Il||n===Ll||n===Dl||n===Nl||n===Fl||n===Ul||n===Ol||n===kl||n===Bl||n===zl||n===Vl||n===Gl)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(n===Cl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Pl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===Il)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===Ll)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===Dl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===Nl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===Fl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===Ul)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Ol)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===kl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Bl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===zl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===Vl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Gl)return a===be?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Hl||n===Wl||n===Xl)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(n===Hl)return a===be?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Wl)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Xl)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===ql||n===Yl||n===wa||n===$l)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(n===ql)return r.COMPRESSED_RED_RGTC1_EXT;if(n===Yl)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===wa)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===$l)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Ss?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:e}}var P_=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,I_=`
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

}`,yu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let n=new Qr(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=n}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,n=new Ve({vertexShader:P_,fragmentShader:I_,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new se(new We(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},_u=class extends yi{constructor(t,e){super();let n=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,d=null,u=null,m=null,f=null,v=typeof XRWebGLBinding<"u",p=new yu,g={},y=e.getContextAttributes(),_=null,b=null,T=[],S=[],x=new Rt,M=null,P=null,R=new ln;R.viewport=new Pe;let C=new ln;C.viewport=new Pe;let N=[R,C],L=new ll,k=null,W=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(X){let at=T[X];return at===void 0&&(at=new er,T[X]=at),at.getTargetRaySpace()},this.getControllerGrip=function(X){let at=T[X];return at===void 0&&(at=new er,T[X]=at),at.getGripSpace()},this.getHand=function(X){let at=T[X];return at===void 0&&(at=new er,T[X]=at),at.getHandSpace()};function j(X){let at=S.indexOf(X.inputSource);if(at===-1)return;let ut=T[at];ut!==void 0&&(ut.update(X.inputSource,X.frame,c||a),ut.dispatchEvent({type:X.type,data:X.inputSource}))}function G(){s.removeEventListener("select",j),s.removeEventListener("selectstart",j),s.removeEventListener("selectend",j),s.removeEventListener("squeeze",j),s.removeEventListener("squeezestart",j),s.removeEventListener("squeezeend",j),s.removeEventListener("end",G),s.removeEventListener("inputsourceschange",it);for(let X=0;X<T.length;X++){let at=S[X];at!==null&&(S[X]=null,T[X].disconnect(at))}k=null,W=null,p.reset();for(let X in g)delete g[X];if(t.setRenderTarget(_),m=null,u=null,d=null,s=null,b=null,rt.stop(),n.isPresenting=!1,t.setPixelRatio(M),t.setSize(x.width,x.height,!1),P!==null){let X=P.camera;X.fov=P.fov,X.zoom=P.zoom,X.updateProjectionMatrix(),P=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(X){r=X,n.isPresenting===!0&&Yt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(X){o=X,n.isPresenting===!0&&Yt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(X){c=X},this.getBaseLayer=function(){return u!==null?u:m},this.getBinding=function(){return d===null&&v&&(d=new XRWebGLBinding(s,e)),d},this.getFrame=function(){return f},this.getSession=function(){return s},this.setSession=async function(X){if(s=X,s!==null){if(_=t.getRenderTarget(),s.addEventListener("select",j),s.addEventListener("selectstart",j),s.addEventListener("selectend",j),s.addEventListener("squeeze",j),s.addEventListener("squeezestart",j),s.addEventListener("squeezeend",j),s.addEventListener("end",G),s.addEventListener("inputsourceschange",it),y.xrCompatible!==!0&&await e.makeXRCompatible(),M=t.getPixelRatio(),t.getSize(x),v&&"createProjectionLayer"in XRWebGLBinding.prototype){let ut=null,ft=null,ct=null;y.depth&&(ct=y.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,ut=y.stencil?Si:vi,ft=y.stencil?Ss:si);let kt={colorFormat:e.RGBA8,depthFormat:ct,scaleFactor:r};d=this.getBinding(),u=d.createProjectionLayer(kt),s.updateRenderState({layers:[u]}),t.setPixelRatio(1),t.setSize(u.textureWidth,u.textureHeight,!1),b=new bn(u.textureWidth,u.textureHeight,{format:Sn,type:gn,depthTexture:new ki(u.textureWidth,u.textureHeight,ft,void 0,void 0,void 0,void 0,void 0,void 0,ut),stencilBuffer:y.stencil,colorSpace:t.outputColorSpace,samples:y.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}else{let ut={antialias:y.antialias,alpha:!0,depth:y.depth,stencil:y.stencil,framebufferScaleFactor:r};m=new XRWebGLLayer(s,e,ut),s.updateRenderState({baseLayer:m}),t.setPixelRatio(1),t.setSize(m.framebufferWidth,m.framebufferHeight,!1),b=new bn(m.framebufferWidth,m.framebufferHeight,{format:Sn,type:gn,colorSpace:t.outputColorSpace,stencilBuffer:y.stencil,resolveDepthBuffer:m.ignoreDepthValues===!1,resolveStencilBuffer:m.ignoreDepthValues===!1,storeMultisampledDepthBuffer:m.ignoreDepthValues===!1,storeMultisampledStencilBuffer:m.ignoreDepthValues===!1})}b.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),rt.setContext(s),rt.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return p.getDepthTexture()};function it(X){for(let at=0;at<X.removed.length;at++){let ut=X.removed[at],ft=S.indexOf(ut);ft>=0&&(S[ft]=null,T[ft].disconnect(ut))}for(let at=0;at<X.added.length;at++){let ut=X.added[at],ft=S.indexOf(ut);if(ft===-1){for(let kt=0;kt<T.length;kt++)if(kt>=S.length){S.push(ut),ft=kt;break}else if(S[kt]===null){S[kt]=ut,ft=kt;break}if(ft===-1)break}let ct=T[ft];ct&&ct.connect(ut)}}function Z(X,at){at===null?X.matrixWorld.copy(X.matrix):X.matrixWorld.multiplyMatrices(at.matrixWorld,X.matrix),X.matrixWorldInverse.copy(X.matrixWorld).invert()}this.updateCamera=function(X){if(s===null)return;let at=X.near,ut=X.far;p.texture!==null&&(p.depthNear>0&&(at=p.depthNear),p.depthFar>0&&(ut=p.depthFar)),L.near=C.near=R.near=at,L.far=C.far=R.far=ut,(k!==L.near||W!==L.far)&&(s.updateRenderState({depthNear:L.near,depthFar:L.far}),k=L.near,W=L.far),L.layers.mask=X.layers.mask|6,R.layers.mask=L.layers.mask&-5,C.layers.mask=L.layers.mask&-3;let ft=X.parent,ct=L.cameras;Z(L,ft);for(let kt=0;kt<ct.length;kt++)Z(ct[kt],ft);L.projectionMatrix.copy(R.projectionMatrix),L.projectionMatrixInverse.copy(R.projectionMatrixInverse),P===null&&X.isPerspectiveCamera&&(P={camera:X,fov:X.fov,zoom:X.zoom}),B(X,L,ft)};function B(X,at,ut){ut===null?X.matrix.copy(at.matrixWorld):(X.matrix.copy(ut.matrixWorld),X.matrix.invert(),X.matrix.multiply(at.matrixWorld)),X.matrix.decompose(X.position,X.quaternion,X.scale),X.updateMatrixWorld(!0),X.projectionMatrix.copy(at.projectionMatrix),X.projectionMatrixInverse.copy(at.projectionMatrixInverse),X.isPerspectiveCamera&&(X.fov=Uo*2*Math.atan(1/X.projectionMatrix.elements[5]),X.zoom=1)}this.getCamera=function(){return L},this.getFoveation=function(){if(!(u===null&&m===null))return l},this.setFoveation=function(X){l=X,u!==null&&(u.fixedFoveation=X),m!==null&&m.fixedFoveation!==void 0&&(m.fixedFoveation=X)},this.hasDepthSensing=function(){return p.texture!==null},this.getDepthSensingMesh=function(){return p.getMesh(L)},this.getCameraTexture=function(X){return g[X]};let O=null;function $(X,at){if(h=at.getViewerPose(c||a),f=at,h!==null){let ut=h.views;m!==null&&(t.setRenderTargetFramebuffer(b,m.framebuffer),t.setRenderTarget(b));let ft=!1;ut.length!==L.cameras.length&&(L.cameras.length=0,ft=!0);for(let Ht=0;Ht<ut.length;Ht++){let xe=ut[Ht],Se=null;if(m!==null)Se=m.getViewport(xe);else{let Fe=d.getViewSubImage(u,xe);Se=Fe.viewport,Ht===0&&(t.setRenderTargetTextures(b,Fe.colorTexture,Fe.depthStencilTexture),t.setRenderTarget(b))}let ae=N[Ht];ae===void 0&&(ae=new ln,ae.layers.enable(Ht),ae.viewport=new Pe,N[Ht]=ae),ae.matrix.fromArray(xe.transform.matrix),ae.matrix.decompose(ae.position,ae.quaternion,ae.scale),ae.projectionMatrix.fromArray(xe.projectionMatrix),ae.projectionMatrixInverse.copy(ae.projectionMatrix).invert(),ae.viewport.set(Se.x,Se.y,Se.width,Se.height),Ht===0&&(L.matrix.copy(ae.matrix),L.matrix.decompose(L.position,L.quaternion,L.scale)),ft===!0&&L.cameras.push(ae)}let ct=s.enabledFeatures;if(ct&&ct.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&v){d=n.getBinding();let Ht=d.getDepthInformation(ut[0]);Ht&&Ht.isValid&&Ht.texture&&p.init(Ht,s.renderState)}if(ct&&ct.includes("camera-access")&&v){t.state.unbindTexture(),d=n.getBinding();for(let Ht=0;Ht<ut.length;Ht++){let xe=ut[Ht].camera;if(xe){let Se=g[xe];Se||(Se=new Qr,g[xe]=Se);let ae=d.getCameraImage(xe);Se.sourceTexture=ae}}}}for(let ut=0;ut<T.length;ut++){let ft=S[ut],ct=T[ut];ft!==null&&ct!==void 0&&ct.update(ft,at,c||a)}O&&O(X,at),at.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:at}),f=null}let rt=new sp;rt.setAnimationLoop($),this.setAnimationLoop=function(X){O=X},this.dispose=function(){}}},L_=new jt,pp=new Jt;pp.set(-1,0,0,0,1,0,0,0,1);function D_(i,t){function e(p,g){p.matrixAutoUpdate===!0&&p.updateMatrix(),g.value.copy(p.matrix)}function n(p,g){g.color.getRGB(p.fogColor.value,eu(i)),g.isFog?(p.fogNear.value=g.near,p.fogFar.value=g.far):g.isFogExp2&&(p.fogDensity.value=g.density)}function s(p,g,y,_,b){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(p,g):g.isMeshLambertMaterial?(r(p,g),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(p,g),d(p,g)):g.isMeshPhongMaterial?(r(p,g),h(p,g),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(p,g),u(p,g),g.isMeshPhysicalMaterial&&m(p,g,b)):g.isMeshMatcapMaterial?(r(p,g),f(p,g)):g.isMeshDepthMaterial?r(p,g):g.isMeshDistanceMaterial?(r(p,g),v(p,g)):g.isMeshNormalMaterial?r(p,g):g.isLineBasicMaterial?(a(p,g),g.isLineDashedMaterial&&o(p,g)):g.isPointsMaterial?l(p,g,y,_):g.isSpriteMaterial?c(p,g):g.isShadowMaterial?(p.color.value.copy(g.color),p.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(p,g){p.opacity.value=g.opacity,g.color&&p.diffuse.value.copy(g.color),g.emissive&&p.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(p.map.value=g.map,e(g.map,p.mapTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,e(g.alphaMap,p.alphaMapTransform)),g.bumpMap&&(p.bumpMap.value=g.bumpMap,e(g.bumpMap,p.bumpMapTransform),p.bumpScale.value=g.bumpScale,g.side===cn&&(p.bumpScale.value*=-1)),g.normalMap&&(p.normalMap.value=g.normalMap,e(g.normalMap,p.normalMapTransform),p.normalScale.value.copy(g.normalScale),g.side===cn&&p.normalScale.value.negate()),g.displacementMap&&(p.displacementMap.value=g.displacementMap,e(g.displacementMap,p.displacementMapTransform),p.displacementScale.value=g.displacementScale,p.displacementBias.value=g.displacementBias),g.emissiveMap&&(p.emissiveMap.value=g.emissiveMap,e(g.emissiveMap,p.emissiveMapTransform)),g.specularMap&&(p.specularMap.value=g.specularMap,e(g.specularMap,p.specularMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest);let y=t.get(g),_=y.envMap,b=y.envMapRotation;_&&(p.envMap.value=_,p.envMapRotation.value.setFromMatrix4(L_.makeRotationFromEuler(b)).transpose(),_.isCubeTexture&&_.isRenderTargetTexture===!1&&p.envMapRotation.value.premultiply(pp),p.reflectivity.value=g.reflectivity,p.ior.value=g.ior,p.refractionRatio.value=g.refractionRatio),g.lightMap&&(p.lightMap.value=g.lightMap,p.lightMapIntensity.value=g.lightMapIntensity,e(g.lightMap,p.lightMapTransform)),g.aoMap&&(p.aoMap.value=g.aoMap,p.aoMapIntensity.value=g.aoMapIntensity,e(g.aoMap,p.aoMapTransform))}function a(p,g){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,g.map&&(p.map.value=g.map,e(g.map,p.mapTransform))}function o(p,g){p.dashSize.value=g.dashSize,p.totalSize.value=g.dashSize+g.gapSize,p.scale.value=g.scale}function l(p,g,y,_){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.size.value=g.size*y,p.scale.value=_*.5,g.map&&(p.map.value=g.map,e(g.map,p.uvTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,e(g.alphaMap,p.alphaMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest)}function c(p,g){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.rotation.value=g.rotation,g.map&&(p.map.value=g.map,e(g.map,p.mapTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,e(g.alphaMap,p.alphaMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest)}function h(p,g){p.specular.value.copy(g.specular),p.shininess.value=Math.max(g.shininess,1e-4)}function d(p,g){g.gradientMap&&(p.gradientMap.value=g.gradientMap)}function u(p,g){p.metalness.value=g.metalness,g.metalnessMap&&(p.metalnessMap.value=g.metalnessMap,e(g.metalnessMap,p.metalnessMapTransform)),p.roughness.value=g.roughness,g.roughnessMap&&(p.roughnessMap.value=g.roughnessMap,e(g.roughnessMap,p.roughnessMapTransform)),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)}function m(p,g,y){p.ior.value=g.ior,g.diffuseRoughness>0&&(p.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(p.diffuseRoughnessMap.value=g.diffuseRoughnessMap,e(g.diffuseRoughnessMap,p.diffuseRoughnessMapTransform))),g.sheen>0&&(p.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),p.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(p.sheenColorMap.value=g.sheenColorMap,e(g.sheenColorMap,p.sheenColorMapTransform)),g.sheenRoughnessMap&&(p.sheenRoughnessMap.value=g.sheenRoughnessMap,e(g.sheenRoughnessMap,p.sheenRoughnessMapTransform))),g.clearcoat>0&&(p.clearcoat.value=g.clearcoat,p.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(p.clearcoatMap.value=g.clearcoatMap,e(g.clearcoatMap,p.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(p.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,e(g.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(p.clearcoatNormalMap.value=g.clearcoatNormalMap,e(g.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===cn&&p.clearcoatNormalScale.value.negate())),g.dispersion>0&&(p.dispersion.value=g.dispersion),g.retroreflectivity>0&&(p.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(p.iridescence.value=g.iridescence,p.iridescenceIOR.value=g.iridescenceIOR,p.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,p.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(p.iridescenceMap.value=g.iridescenceMap,e(g.iridescenceMap,p.iridescenceMapTransform)),g.iridescenceThicknessMap&&(p.iridescenceThicknessMap.value=g.iridescenceThicknessMap,e(g.iridescenceThicknessMap,p.iridescenceThicknessMapTransform))),g.transmission>0&&(p.transmission.value=g.transmission,p.transmissionSamplerMap.value=y.texture,p.transmissionSamplerSize.value.set(y.width,y.height),g.transmissionMap&&(p.transmissionMap.value=g.transmissionMap,e(g.transmissionMap,p.transmissionMapTransform)),p.thickness.value=g.thickness,g.thicknessMap&&(p.thicknessMap.value=g.thicknessMap,e(g.thicknessMap,p.thicknessMapTransform)),p.attenuationDistance.value=g.attenuationDistance,p.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(p.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(p.anisotropyMap.value=g.anisotropyMap,e(g.anisotropyMap,p.anisotropyMapTransform))),p.specularIntensity.value=g.specularIntensity,p.specularColor.value.copy(g.specularColor),g.specularColorMap&&(p.specularColorMap.value=g.specularColorMap,e(g.specularColorMap,p.specularColorMapTransform)),g.specularIntensityMap&&(p.specularIntensityMap.value=g.specularIntensityMap,e(g.specularIntensityMap,p.specularIntensityMapTransform))}function f(p,g){g.matcap&&(p.matcap.value=g.matcap)}function v(p,g){let y=t.get(g).light;p.referencePosition.value.setFromMatrixPosition(y.matrixWorld),p.nearDistance.value=y.shadow.camera.near,p.farDistance.value=y.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function N_(i,t,e,n){let s={},r={};function a(y,_){let b=_.program;n.uniformBlockBinding(y,b,s[y.id])}function o(y,_){let b=s[y.id];b===void 0&&(f(y),b=l(y),s[y.id]=b,y.addEventListener("dispose",p));let T=_.program;n.updateUBOMapping(y,T);let S=t.render.frame;r[y.id]!==S&&(c(y),r[y.id]=S)}function l(y){let _=i.createBuffer(),b=y.__size,T=y.usage;return i.bindBuffer(i.UNIFORM_BUFFER,_),i.bufferData(i.UNIFORM_BUFFER,b,T),i.bindBuffer(i.UNIFORM_BUFFER,null),_}function c(y){let _=s[y.id],b=y.uniforms,T=y.__cache;i.bindBuffer(i.UNIFORM_BUFFER,_);for(let S=0,x=b.length;S<x;S++){let M=b[S];if(Array.isArray(M))for(let P=0,R=M.length;P<R;P++)h(M[P],S,P,T);else h(M,S,0,T)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function h(y,_,b,T){if(u(y,_,b,T)===!0){let S=y.__offset,x=y.value;if(Array.isArray(x)){let M=0;for(let P=0;P<x.length;P++){let R=x[P],C=v(R,!0);d(R,y.__data,M),M+=C.storage/Float32Array.BYTES_PER_ELEMENT}}else d(x,y.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,S,y.__data)}}function d(y,_,b){typeof y=="number"||typeof y=="boolean"?_[b]=y:y.isMatrix3?(_[b]=y.elements[0],_[b+1]=y.elements[1],_[b+2]=y.elements[2],_[b+3]=0,_[b+4]=y.elements[3],_[b+5]=y.elements[4],_[b+6]=y.elements[5],_[b+7]=0,_[b+8]=y.elements[6],_[b+9]=y.elements[7],_[b+10]=y.elements[8],_[b+11]=0):ArrayBuffer.isView(y)?_.set(y.subarray(0,_.length-b),b):y.toArray(_,b)}function u(y,_,b,T){let S=y.value,x=_+"_"+b;if(Array.isArray(S)){T[x]===void 0&&(T[x]=[]);let M=T[x],P=!1;for(let R=0;R<S.length;R++)m(S[R],M,R)===!0&&(P=!0);return P}return m(S,T,x)}function m(y,_,b){if(_[b]===void 0)return typeof y=="number"||typeof y=="boolean"?_[b]=y:ArrayBuffer.isView(y)?_[b]=y.slice():_[b]=y.clone(),!0;{let T=_[b];if(typeof y=="number"||typeof y=="boolean"){if(T!==y)return _[b]=y,!0}else{if(ArrayBuffer.isView(y))return!0;if(T.equals(y)===!1)return T.copy(y),!0}}return!1}function f(y){let _=y.uniforms,b=0,T=16;for(let x=0,M=_.length;x<M;x++){let P=Array.isArray(_[x])?_[x]:[_[x]];for(let R=0,C=P.length;R<C;R++){let N=P[R],L=Array.isArray(N.value)?N.value:[N.value],k=Array.isArray(_[x])||Array.isArray(N.value),W=b;for(let G=0,it=L.length;G<it;G++){let Z=L[G],B=v(Z,k),O=b%T,$=O%B.boundary,rt=O+$;b+=$,rt!==0&&T-rt<B.storage&&(b+=T-rt),G===0&&(W=b),b+=B.storage}let j=N.type==="int"?Int32Array:N.type==="uint"?Uint32Array:Float32Array;N.__data=new j((b-W)/Float32Array.BYTES_PER_ELEMENT),N.__offset=W}}let S=b%T;return S>0&&(b+=T-S),y.__size=b,y.__cache={},this}function v(y,_){let b={boundary:0,storage:0};return typeof y=="number"||typeof y=="boolean"?(b.boundary=4,b.storage=4):y.isVector2?(b.boundary=8,b.storage=8):y.isVector3||y.isColor?(b.boundary=16,b.storage=12):y.isVector4?(b.boundary=16,b.storage=16):y.isMatrix3?(b.boundary=16,b.storage=48):y.isMatrix4?(b.boundary=16,b.storage=64):y.isTexture?Yt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(y)?(b.boundary=16,b.storage=y.byteLength):Yt("WebGLRenderer: Unsupported uniform value type.",y),_===!0&&(b.boundary=16,b.storage=Math.ceil(b.storage/16)*16),b}function p(y){let _=y.target;_.removeEventListener("dispose",p),i.deleteBuffer(s[_.id]),delete s[_.id],delete r[_.id]}function g(){for(let y in s)i.deleteBuffer(s[y]);s={},r={}}return{bind:a,update:o,dispose:g}}var F_=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),wi=null;function U_(){return wi===null&&(wi=new ms(F_,16,16,ss,ri),wi.name="DFG_LUT",wi.minFilter=ze,wi.magFilter=ze,wi.wrapS=Hn,wi.wrapT=Hn,wi.generateMipmaps=!1,wi.needsUpdate=!0),wi}var nc=class{constructor(t={}){let{canvas:e=Af(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:u=!1,outputBufferType:m=gn}=t;this.isWebGLRenderer=!0;let f;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");f=n.getContextAttributes().alpha}else f=a;let v=m,p=new Set([vl,xl,gl]),g=new Set([gn,si,dr,Ss,fl,pl]),y=new Uint32Array(4),_=new Int32Array(4),b={textures:[],min:[],max:[],resolution:[],intensity:[]},T=null,S=null,x=[],M=[],P=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Mi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let R=this,C=!1,N=null,L=null,k=null,W=null;this._outputColorSpace=on;let j=0,G=0,it=null,Z=-1,B=null,O=new Pe,$=new Pe,rt=null,X=new Gt(0),at=0,ut=e.width,ft=e.height,ct=1,kt=null,Me=null,Ht=new Pe(0,0,ut,ft),xe=new Pe(0,0,ut,ft),Se=!1,ae=new Ji,Fe=new zo,oe=!1,qe=!1,we=new jt,In=new E,Re=new Pe,rn={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},an=!1;function An(){return it===null?ct:1}let F=n;function wt(A,U){return e.getContext(A,U)}let te,_e,xt,Ne,zt,Xt,I,w,q,st,nt,pt,mt,K,et,gt,Ct,D,Q,ot,ht,vt,St;try{let A={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:d};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"188"}`),e.addEventListener("webglcontextlost",ee,!1),e.addEventListener("webglcontextrestored",Lt,!1),e.addEventListener("webglcontextcreationerror",Mt,!1),F===null){let U="webgl2";if(F=wt(U,A),F===null)throw wt(U)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Wt()}catch(A){throw e.removeEventListener("webglcontextlost",ee,!1),e.removeEventListener("webglcontextrestored",Lt,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),qt("WebGLRenderer: "+A.message),A}function Wt(){te=new Yv(F),te.init(),ht=new C_(F,te),_e=new Uv(F,te,t,ht),xt=new E_(F,te),_e.reversedDepthBuffer&&u&&xt.buffers.depth.setReversed(!0),L=F.createFramebuffer(),k=F.createFramebuffer(),W=F.createFramebuffer(),Ne=new Jv(F),zt=new f_,Xt=new R_(F,te,xt,zt,_e,ht,Ne),I=new qv(R),w=new Z0(F),vt=new Nv(F,w),q=new $v(F,w,Ne,vt),st=new jv(F,q,w,vt,Ne),D=new Kv(F,_e,Xt),et=new Ov(zt),nt=new d_(R,I,te,_e,vt,et),pt=new D_(R,zt),mt=new m_,K=new b_(te),Ct=new Dv(R,I,xt,st,f,l),gt=new T_(R,st,_e),St=new N_(F,Ne,_e,xt),Q=new Fv(F,te,Ne),ot=new Zv(F,te,Ne),Ne.programs=nt.programs,R.capabilities=_e,R.extensions=te,R.properties=zt,R.renderLists=mt,R.shadowMap=gt,R.state=xt,R.info=Ne}v!==gn&&(P=new ty(v,e.width,e.height,o,s,r));let lt=new _u(R,F);this.xr=lt,this.getContext=function(){return F},this.getContextAttributes=function(){return F.getContextAttributes()},this.forceContextLoss=function(){let A=te.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){let A=te.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return ct},this.setPixelRatio=function(A){A===void 0||A===ct||(ct=A,this.setSize(ut,ft,!1))},this.getSize=function(A){return A.set(ut,ft)},this.setSize=function(A,U,J=!0){if(lt.isPresenting){Yt("WebGLRenderer: Can't change size while VR device is presenting.");return}ut=A,ft=U,e.width=Math.floor(A*ct),e.height=Math.floor(U*ct),J===!0&&(e.style.width=A+"px",e.style.height=U+"px"),P!==null&&P.setSize(e.width,e.height),this.setViewport(0,0,A,U)},this.getDrawingBufferSize=function(A){return A.set(ut*ct,ft*ct).floor()},this.setDrawingBufferSize=function(A,U,J){ut=A,ft=U,ct=J,e.width=Math.floor(A*J),e.height=Math.floor(U*J),P!==null&&P.setSize(e.width,e.height),this.setViewport(0,0,A,U)},this.setEffects=function(A){if(v===gn){qt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(A){for(let U=0;U<A.length;U++)if(A[U].isOutputPass===!0){Yt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}P.setEffects(A||[])},this.getCurrentViewport=function(A){return A.copy(O)},this.getViewport=function(A){return A.copy(Ht)},this.setViewport=function(A,U,J,H){A.isVector4?Ht.set(A.x,A.y,A.z,A.w):Ht.set(A,U,J,H),xt.viewport(O.copy(Ht).multiplyScalar(An()).round())},this.getScissor=function(A){return A.copy(xe)},this.setScissor=function(A,U,J,H){A.isVector4?xe.set(A.x,A.y,A.z,A.w):xe.set(A,U,J,H),xt.scissor($.copy(xe).multiplyScalar(An()).round())},this.getScissorTest=function(){return Se},this.setScissorTest=function(A){xt.setScissorTest(Se=A)},this.setOpaqueSort=function(A){kt=A},this.setTransparentSort=function(A){Me=A},this.getClearColor=function(A){return A.copy(Ct.getClearColor())},this.setClearColor=function(){Ct.setClearColor(...arguments)},this.getClearAlpha=function(){return Ct.getClearAlpha()},this.setClearAlpha=function(){Ct.setClearAlpha(...arguments)},this.clear=function(A=!0,U=!0,J=!0){let H=0;if(A){let Y=!1;if(it!==null){let yt=it.texture.format;Y=p.has(yt)}if(Y){let yt=it.texture.type,Pt=g.has(yt),_t=Ct.getClearColor(),Tt=Ct.getClearAlpha(),Vt=_t.r,Zt=_t.g,de=_t.b;Pt?(y[0]=Vt,y[1]=Zt,y[2]=de,y[3]=Tt,F.clearBufferuiv(F.COLOR,0,y)):(_[0]=Vt,_[1]=Zt,_[2]=de,_[3]=Tt,F.clearBufferiv(F.COLOR,0,_))}else H|=F.COLOR_BUFFER_BIT}U&&(H|=F.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),J&&(H|=F.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),H!==0&&F.clear(H)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),N=A},this.dispose=function(){e.removeEventListener("webglcontextlost",ee,!1),e.removeEventListener("webglcontextrestored",Lt,!1),e.removeEventListener("webglcontextcreationerror",Mt,!1),P!==null&&P.dispose(),Ct.dispose(),mt.dispose(),K.dispose(),Xt.dispose(),zt.dispose(),I.dispose(),st.dispose(),q.dispose(),vt.dispose(),St.dispose(),nt.dispose(),lt.dispose(),lt.removeEventListener("sessionstart",Is),lt.removeEventListener("sessionend",Er),Ln.stop()};function ee(A){A.preventDefault(),jh("WebGLRenderer: Context Lost."),C=!0}function Lt(){jh("WebGLRenderer: Context Restored."),C=!1;let A=Ne.autoReset,U=gt.enabled,J=gt.autoUpdate,H=gt.needsUpdate,Y=gt.type;Wt(),Ne.autoReset=A,gt.enabled=U,gt.autoUpdate=J,gt.needsUpdate=H,gt.type=Y}function Mt(A){qt("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function ne(A){let U=A.target;U.removeEventListener("dispose",ne),Ue(U)}function Ue(A){Tn(A),zt.remove(A)}function Tn(A){let U=zt.get(A).programs;U!==void 0&&(U.forEach(function(J){nt.releaseProgram(J)}),(A.isShaderMaterial||A.isNodeMaterial)&&nt.releaseShaderCache(A))}this.renderBufferDirect=function(A,U,J,H,Y,yt){U===null&&(U=rn);let Pt=Y.isMesh&&Y.matrixWorld.determinantAffine()<0,_t=le(A,U,J,H,Y);xt.setMaterial(H,Pt);let Tt=J.index,Vt=1;if(H.wireframe===!0){if(Tt=q.getWireframeAttribute(J),Tt===void 0)return;Vt=2}let Zt=J.drawRange,de=J.attributes.position,Nt=Zt.start*Vt,ce=(Zt.start+Zt.count)*Vt;yt!==null&&(Nt=Math.max(Nt,yt.start*Vt),ce=Math.min(ce,(yt.start+yt.count)*Vt)),Tt!==null?(Nt=Math.max(Nt,0),ce=Math.min(ce,Tt.count)):de!=null&&(Nt=Math.max(Nt,0),ce=Math.min(ce,de.count));let ke=ce-Nt;if(ke<0||ke===1/0)return;vt.setup(Y,H,_t,J,Tt);let Ce,Ae=Q;if(Tt!==null&&(Ce=w.get(Tt),Ae=ot,Ae.setIndex(Ce)),Y.isMesh)H.wireframe===!0?(xt.setLineWidth(H.wireframeLinewidth*An()),Ae.setMode(F.LINES)):Ae.setMode(F.TRIANGLES);else if(Y.isLine){let un=H.linewidth;un===void 0&&(un=1),xt.setLineWidth(un*An()),Y.isLineSegments?Ae.setMode(F.LINES):Y.isLineLoop?Ae.setMode(F.LINE_LOOP):Ae.setMode(F.LINE_STRIP)}else Y.isPoints?Ae.setMode(F.POINTS):Y.isSprite&&Ae.setMode(F.TRIANGLES);if(Y.isBatchedMesh)if(te.get("WEBGL_multi_draw"))Ae.renderMultiDraw(Y._multiDrawStarts,Y._multiDrawCounts,Y._multiDrawCount);else{let un=Y._multiDrawStarts,It=Y._multiDrawCounts,yn=Y._multiDrawCount,ve=Tt?w.get(Tt).bytesPerElement:1,as=zt.get(H).currentProgram.getUniforms();for(let dn=0;dn<yn;dn++)as.setValue(F,"_gl_DrawID",dn),Ae.render(un[dn]/ve,It[dn])}else if(Y.isInstancedMesh)Ae.renderInstances(Nt,ke,Y.count);else if(J.isInstancedBufferGeometry){let un=J._maxInstanceCount!==void 0?J._maxInstanceCount:1/0,It=Math.min(J.instanceCount,un);Ae.renderInstances(Nt,ke,It)}else Ae.render(Nt,ke)};function zn(A,U,J,H){N!==null&&A.isNodeMaterial&&N.setObject(H,A),oe===!0&&et.setState(A,J,!1),A.transparent===!0&&A.side===Ee&&A.forceSinglePass===!1?(A.side=cn,A.needsUpdate=!0,tt(A,U,H),A.side=ns,A.needsUpdate=!0,tt(A,U,H),A.side=Ee):tt(A,U,H)}this.compile=function(A,U,J=null){J===null&&(J=A),N!==null&&N.renderStart(A,U,J),S=K.get(J),S.init(U),M.push(S),J.traverseVisible(function(Y){Y.isLight&&Y.layers.test(U.layers)&&(S.pushLight(Y),Y.castShadow&&S.pushShadow(Y))}),A!==J&&A.traverseVisible(function(Y){Y.isLight&&Y.layers.test(U.layers)&&(S.pushLight(Y),Y.castShadow&&S.pushShadow(Y))}),S.setupLights(),N!==null&&N.updateLights(S.state.lightsArray),qe=this.localClippingEnabled,oe=et.init(this.clippingPlanes,qe),oe===!0&&et.setGlobalState(this.clippingPlanes,U),N!==null&&gt.render(S.state.shadowsArray,J,U);let H=new Set;return A.traverse(function(Y){if(!(Y.isMesh||Y.isPoints||Y.isLine||Y.isSprite))return;let yt=Y.material;if(yt)if(Array.isArray(yt))for(let Pt=0;Pt<yt.length;Pt++){let _t=yt[Pt];zn(_t,J,U,Y),H.add(_t)}else zn(yt,J,U,Y),H.add(yt)}),S=M.pop(),N!==null&&N.renderEnd(),H},this.compileAsync=function(A,U,J=null){let H=this.compile(A,U,J);return new Promise(Y=>{function yt(){if(H.forEach(function(Pt){let Tt=zt.get(Pt).currentProgram;(Tt===void 0||Tt.isReady())&&H.delete(Pt)}),H.size===0){Y(A);return}setTimeout(yt,10)}te.get("KHR_parallel_shader_compile")!==null?yt():setTimeout(yt,10)})};let fi=null;function Wi(A){fi&&fi(A)}function Is(){Ln.stop()}function Er(){Ln.start()}let Ln=new sp;Ln.setAnimationLoop(Wi),typeof self<"u"&&Ln.setContext(self),this.setAnimationLoop=function(A){fi=A,lt.setAnimationLoop(A),A===null?Ln.stop():Ln.start()},lt.addEventListener("sessionstart",Is),lt.addEventListener("sessionend",Er),this.render=function(A,U){if(U!==void 0&&U.isCamera!==!0){qt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(C===!0)return;N!==null&&N.renderStart(A,U);let J=lt.enabled===!0&&lt.isPresenting===!0,H=P!==null&&(it===null||J)&&P.begin(R,it);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),U.parent===null&&U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),lt.enabled===!0&&lt.isPresenting===!0&&(P===null||P.isCompositing()===!1)&&(lt.cameraAutoUpdate===!0&&lt.updateCamera(U),U=lt.getCamera()),A.isScene===!0&&A.onBeforeRender(R,A,U,it),S=K.get(A,M.length),S.init(U),S.state.textureUnits=Xt.getTextureUnits(),M.push(S),we.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),U.isArrayCamera?Fe.setFromArrayCamera(U):ae.setFromProjectionMatrix(we,Wn,U.reversedDepth),qe=this.localClippingEnabled,oe=et.init(this.clippingPlanes,qe),T=mt.get(A,x.length),T.init(),x.push(T),this.info.render.frame++,lt.enabled===!0&&lt.isPresenting===!0){let Pt=R.xr.getDepthSensingMesh();Pt!==null&&Ls(Pt,U,-1/0,R.sortObjects)}Ls(A,U,0,R.sortObjects),T.finish(),N!==null&&N.updateLights(S.state.lightsArray),R.sortObjects===!0&&T.sort(kt,Me),an=lt.enabled===!1||lt.isPresenting===!1||lt.hasDepthSensing()===!1,an&&Ct.addToRenderList(T,A),this.info.autoReset===!0&&this.info.reset(),oe===!0&&et.beginShadows();let Y=S.state.shadowsArray;if(gt.render(Y,A,U),oe===!0&&et.endShadows(),(H&&P.hasRenderPass())===!1){let Pt=T.opaque,_t=T.transmissive;if(S.setupLights(),U.isArrayCamera){let Tt=U.cameras;if(_t.length>0)for(let Vt=0,Zt=Tt.length;Vt<Zt;Vt++){let de=Tt[Vt];Cr(Pt,_t,A,de)}an&&Ct.render(A);for(let Vt=0,Zt=Tt.length;Vt<Zt;Vt++){let de=Tt[Vt];Rr(T,A,de,de.viewport)}}else _t.length>0&&Cr(Pt,_t,A,U),an&&Ct.render(A),Rr(T,A,U)}it!==null&&G===0&&(Xt.updateMultisampleRenderTarget(it),Xt.updateRenderTargetMipmap(it)),H&&P.end(R),A.isScene===!0&&A.onAfterRender(R,A,U),vt.resetDefaultState(),Z=-1,B=null,M.pop(),M.length>0?(S=M[M.length-1],Xt.setTextureUnits(S.state.textureUnits),oe===!0&&et.setGlobalState(R.clippingPlanes,S.state.camera)):S=null,x.pop(),x.length>0?T=x[x.length-1]:T=null,N!==null&&N.renderEnd()};function Ls(A,U,J,H){if(A.visible===!1)return;if(A.layers.test(U.layers)){if(A.isGroup)J=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(U);else if(A.isLight)S.pushLight(A),A.castShadow&&S.pushShadow(A);else if(A.isSprite){let Pt=U.isArrayCamera?Fe:ae;if(!A.frustumCulled||A.intersectsFrustum(Pt)){H&&Re.setFromMatrixPosition(A.matrixWorld).applyMatrix4(we);let _t=st.update(A),Tt=A.material;Tt.visible&&T.push(A,_t,Tt,J,Re.z,null,U)}}else if(A.isMesh||A.isLine||A.isPoints){let Pt=U.isArrayCamera?Fe:ae;if(!A.frustumCulled||A.intersectsFrustum(Pt)){let _t=st.update(A),Tt=A.material;if(H&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),Re.copy(A.boundingSphere.center)):(_t.boundingSphere===null&&_t.computeBoundingSphere(),Re.copy(_t.boundingSphere.center)),Re.applyMatrix4(A.matrixWorld).applyMatrix4(we)),Array.isArray(Tt)){let Vt=_t.groups;for(let Zt=0,de=Vt.length;Zt<de;Zt++){let Nt=Vt[Zt],ce=Tt[Nt.materialIndex];ce&&ce.visible&&T.push(A,_t,ce,J,Re.z,Nt,U)}}else Tt.visible&&T.push(A,_t,Tt,J,Re.z,null,U)}}}let yt=A.children;for(let Pt=0,_t=yt.length;Pt<_t;Pt++)Ls(yt[Pt],U,J,H)}function Rr(A,U,J,H){let{opaque:Y,transmissive:yt,transparent:Pt}=A;S.setupLightsView(J),oe===!0&&et.setGlobalState(R.clippingPlanes,J),H&&xt.viewport(O.copy(H)),Y.length>0&&rs(Y,U,J),yt.length>0&&rs(yt,U,J),Pt.length>0&&rs(Pt,U,J),xt.buffers.depth.setTest(!0),xt.buffers.depth.setMask(!0),xt.buffers.color.setMask(!0),xt.setPolygonOffset(!1)}function Cr(A,U,J,H){if((J.isScene===!0?J.overrideMaterial:null)!==null)return;if(S.state.transmissionRenderTarget[H.id]===void 0){let Nt=te.has("EXT_color_buffer_half_float")||te.has("EXT_color_buffer_float");S.state.transmissionRenderTarget[H.id]=new bn(1,1,{generateMipmaps:!0,type:Nt?ri:gn,minFilter:mn,samples:Math.max(4,_e.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:fe.workingColorSpace})}let yt=S.state.transmissionRenderTarget[H.id],Pt=H.viewport||O;yt.setSize(Pt.z*R.transmissionResolutionScale,Pt.w*R.transmissionResolutionScale);let _t=R.getRenderTarget(),Tt=R.getActiveCubeFace(),Vt=R.getActiveMipmapLevel();R.setRenderTarget(yt),R.getClearColor(X),at=R.getClearAlpha(),at<1&&R.setClearColor(16777215,.5),R.clear(),an&&Ct.render(J);let Zt=R.toneMapping;R.toneMapping=Mi;let de=H.viewport;if(H.viewport!==void 0&&(H.viewport=void 0),S.setupLightsView(H),oe===!0&&et.setGlobalState(R.clippingPlanes,H),rs(A,J,H),Xt.updateMultisampleRenderTarget(yt),Xt.updateRenderTargetMipmap(yt),te.has("WEBGL_multisampled_render_to_texture")===!1){let Nt=!1;for(let ce=0,ke=U.length;ce<ke;ce++){let Ce=U[ce],{object:Ae,geometry:un,material:It,group:yn}=Ce;if(It.side===Ee&&Ae.layers.test(H.layers)){let ve=It.side;It.side=cn,It.needsUpdate=!0,Pr(Ae,J,H,un,It,yn),It.side=ve,It.needsUpdate=!0,Nt=!0}}Nt===!0&&(Xt.updateMultisampleRenderTarget(yt),Xt.updateRenderTargetMipmap(yt))}R.setRenderTarget(_t,Tt,Vt),R.setClearColor(X,at),de!==void 0&&(H.viewport=de),R.toneMapping=Zt}function rs(A,U,J){let H=U.isScene===!0?U.overrideMaterial:null;for(let Y=0,yt=A.length;Y<yt;Y++){let Pt=A[Y],{object:_t,geometry:Tt,group:Vt}=Pt,Zt=Pt.material;Zt.allowOverride===!0&&H!==null&&(Zt=H),_t.layers.test(J.layers)&&Pr(_t,U,J,Tt,Zt,Vt)}}function Pr(A,U,J,H,Y,yt){N!==null&&Y.isNodeMaterial&&N.setObject(A,Y),A.onBeforeRender(R,U,J,H,Y,yt),A.modelViewMatrix.multiplyMatrices(J.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),Y.onBeforeRender(R,U,J,H,A,yt),Y.transparent===!0&&Y.side===Ee&&Y.forceSinglePass===!1?(Y.side=cn,Y.needsUpdate=!0,R.renderBufferDirect(J,U,H,Y,A,yt),Y.side=ns,Y.needsUpdate=!0,R.renderBufferDirect(J,U,H,Y,A,yt),Y.side=Ee):R.renderBufferDirect(J,U,H,Y,A,yt),A.onAfterRender(R,U,J,H,Y,yt)}function V(A){let U=0;for(let J of A)J.texture!==null&&U++;return U}function tt(A,U,J){U.isScene!==!0&&(U=rn);let H=zt.get(A),Y=S.state.lights,yt=S.state.shadowsArray,Pt=Y.state.version,_t=nt.getParameters(A,Y.state,yt,U,J,S.state.lightProbeGridArray),Tt=nt.getProgramCacheKey(_t),Vt=H.programs;H.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?U.environment:null,H.fog=U.fog;let Zt=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;H.envMap=I.get(A.envMap||H.environment,Zt),H.envMapRotation=H.environment!==null&&A.envMap===null?U.environmentRotation:A.envMapRotation,Vt===void 0&&(A.addEventListener("dispose",ne),Vt=new Map,H.programs=Vt,H.programVariants=new Map);let de=Vt.get(Tt);if(de!==void 0){if(H.currentProgram===de&&H.lightsStateVersion===Pt)return Kt(A,_t),de}else _t.uniforms=nt.getUniforms(A),N!==null&&A.isNodeMaterial&&N.build(A,J,_t),A.onBeforeCompile(_t,R),de=nt.acquireProgram(_t,Tt),Vt.set(Tt,de),H.uniforms=_t.uniforms;let Nt=H.uniforms;return(!A.isShaderMaterial&&!A.isRawShaderMaterial||A.clipping===!0)&&(Nt.clippingPlanes=et.uniform),Kt(A,_t),H.needsLights=Jn(A),H.lightsStateVersion=Pt,H.needsLights&&(Nt.ambientLightColor.value=Y.state.ambient,Nt.sunLights.value=Y.state.sun,Nt.sunLightShadows.value=Y.state.sunShadow,Nt.directionalLights.value=Y.state.directional,Nt.directionalLightShadows.value=Y.state.directionalShadow,Nt.spotLights.value=Y.state.spot,Nt.spotLightShadows.value=Y.state.spotShadow,Nt.rectAreaLights.value=Y.state.rectArea,Nt.ltc_1.value=Y.state.rectAreaLTC1,Nt.ltc_2.value=Y.state.rectAreaLTC2,Nt.pointLights.value=Y.state.point,Nt.pointLightShadows.value=Y.state.pointShadow,Nt.hemisphereLights.value=Y.state.hemi,Nt.sunShadowMatrix.value=Y.state.sunShadowMatrix,Nt.sunShadowCascade.value=Y.state.sunShadowCascade,Nt.directionalShadowMatrix.value=Y.state.directionalShadowMatrix,Nt.spotLightMatrix.value=Y.state.spotLightMatrix,Nt.spotLightMap.value=Y.state.spotLightMap,Nt.pointShadowMatrix.value=Y.state.pointShadowMatrix),H.numLightProbeGrids=V(S.state.lightProbeGridArray),H.currentProgram=de,H.uniformsList=null,de}function dt(A,U,J,H,Y){let yt=zt.get(A),Pt=yt.currentProgram.id+","+H+","+Y,_t=yt.programVariants.get(Pt);return _t===void 0?(_t=tt(A,U,J),yt.programVariants.set(Pt,_t)):(yt.currentProgram=_t,yt.uniformsList=null,yt.outputColorSpace=H,yt.toneMapping=Y),_t}function Dt(A){if(A.uniformsList===null){let U=A.currentProgram.getUniforms();A.uniformsList=pr.seqWithValue(U.seq,A.uniforms)}return A.uniformsList}function Kt(A,U){let J=zt.get(A);J.outputColorSpace=U.outputColorSpace,J.batching=U.batching,J.batchingColor=U.batchingColor,J.instancing=U.instancing,J.instancingColor=U.instancingColor,J.instancingMorph=U.instancingMorph,J.skinning=U.skinning,J.morphTargets=U.morphTargets,J.morphNormals=U.morphNormals,J.morphColors=U.morphColors,J.morphTargetsCount=U.morphTargetsCount,J.numClippingPlanes=U.numClippingPlanes,J.numIntersection=U.numClipIntersection,J.vertexAlphas=U.vertexAlphas,J.vertexTangents=U.vertexTangents,J.toneMapping=U.toneMapping}function le(A,U,J,H,Y){U.isScene!==!0&&(U=rn),Xt.resetTextureUnits();let yt=U.fog,Pt=H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial?U.environment:null,_t=it===null?R.outputColorSpace:it.isXRRenderTarget===!0?it.texture.colorSpace:fe.workingColorSpace,Tt=H.isMeshStandardMaterial||H.isMeshLambertMaterial&&!H.envMap||H.isMeshPhongMaterial&&!H.envMap,Vt=I.get(H.envMap||Pt,Tt),Zt=H.vertexColors===!0&&!!J.attributes.color&&J.attributes.color.itemSize===4,de=!!J.attributes.tangent&&(!!H.normalMap||H.anisotropy>0),Nt=!!J.morphAttributes.position,ce=!!J.morphAttributes.normal,ke=!!J.morphAttributes.color,Ce=Mi;H.toneMapped&&(it===null||it.isXRRenderTarget===!0)&&(Ce=R.toneMapping);let Ae=J.morphAttributes.position||J.morphAttributes.normal||J.morphAttributes.color,un=Ae!==void 0?Ae.length:0,It=zt.get(H),yn=S.state.lights;if(oe===!0&&(qe===!0||A!==B)){let Ie=A===B&&H.id===Z;et.setState(H,A,Ie)}let ve=!1,as=!1;H.version===It.__version?It.needsLights&&It.lightsStateVersion!==yn.state.version||Y.isBatchedMesh&&It.batching===!1||!Y.isBatchedMesh&&It.batching===!0||Y.isBatchedMesh&&It.batchingColor===!0&&Y._colorsTexture===null||Y.isBatchedMesh&&It.batchingColor===!1&&Y._colorsTexture!==null||Y.isInstancedMesh&&It.instancing===!1||!Y.isInstancedMesh&&It.instancing===!0||Y.isSkinnedMesh&&It.skinning===!1||!Y.isSkinnedMesh&&It.skinning===!0||Y.isInstancedMesh&&It.instancingColor===!0&&Y.instanceColor===null||Y.isInstancedMesh&&It.instancingColor===!1&&Y.instanceColor!==null||Y.isInstancedMesh&&It.instancingMorph===!0&&Y.morphTexture===null||Y.isInstancedMesh&&It.instancingMorph===!1&&Y.morphTexture!==null||It.envMap!==Vt||H.fog===!0&&It.fog!==yt||It.numClippingPlanes!==void 0&&(It.numClippingPlanes!==et.numPlanes||It.numIntersection!==et.numIntersection)||It.vertexAlphas!==Zt||It.vertexTangents!==de||It.morphTargets!==Nt||It.morphNormals!==ce||It.morphColors!==ke||It.morphTargetsCount!==un||It.numLightProbeGrids!==V(S.state.lightProbeGridArray)?ve=!0:(It.outputColorSpace!==_t||It.toneMapping!==Ce)&&(as=!0):(ve=!0,It.__version=H.version);let dn=It.currentProgram;(ve===!0||as===!0)&&(dn=as===!0?dt(H,U,Y,_t,Ce):tt(H,U,Y),N&&H.isNodeMaterial&&N.onUpdateProgram(H,dn,It));let Wa=!1,Xi=!1,os=!1,me=dn.getUniforms(),je=It.uniforms;if(xt.useProgram(dn.program)&&(Wa=!0,Xi=!0,os=!0),H.id!==Z&&(Z=H.id,Xi=!0),Wa||B!==A){xt.buffers.depth.getReversed()&&A.reversedDepth!==!0&&(A._reversedDepth=!0,A.updateProjectionMatrix()),me.setValue(F,"projectionMatrix",A.projectionMatrix),me.setValue(F,"viewMatrix",A.matrixWorldInverse);let Ye=me.map.cameraPosition;Ye!==void 0&&Ye.setValue(F,In.setFromMatrixPosition(A.matrixWorld)),_e.logarithmicDepthBuffer&&me.setValue(F,"logDepthBufFC",2/(Math.log(A.far+1)/Math.LN2)),(H.isMeshPhongMaterial||H.isMeshToonMaterial||H.isMeshLambertMaterial||H.isMeshBasicMaterial||H.isMeshStandardMaterial||H.isShaderMaterial)&&me.setValue(F,"isOrthographic",A.isOrthographicCamera===!0),B!==A&&(B=A,Xi=!0,os=!0)}if(It.needsLights&&(yn.state.sunShadowMap.length>0&&me.setValue(F,"sunShadowMap",yn.state.sunShadowMap,Xt),yn.state.directionalShadowMap.length>0&&me.setValue(F,"directionalShadowMap",yn.state.directionalShadowMap,Xt),yn.state.spotShadowMap.length>0&&me.setValue(F,"spotShadowMap",yn.state.spotShadowMap,Xt),yn.state.pointShadowMap.length>0&&me.setValue(F,"pointShadowMap",yn.state.pointShadowMap,Xt)),Y.isSkinnedMesh){me.setOptional(F,Y,"bindMatrix"),me.setOptional(F,Y,"bindMatrixInverse");let Ie=Y.skeleton;Ie&&(Ie.boneTexture===null&&Ie.computeBoneTexture(),me.setValue(F,"boneTexture",Ie.boneTexture,Xt))}Y.isBatchedMesh&&(me.setOptional(F,Y,"batchingTexture"),me.setValue(F,"batchingTexture",Y._matricesTexture,Xt),me.setOptional(F,Y,"batchingIdTexture"),me.setValue(F,"batchingIdTexture",Y._indirectTexture,Xt),me.setOptional(F,Y,"batchingColorTexture"),Y._colorsTexture!==null&&me.setValue(F,"batchingColorTexture",Y._colorsTexture,Xt));let Kn=J.morphAttributes;if((Kn.position!==void 0||Kn.normal!==void 0||Kn.color!==void 0)&&D.update(Y,J,dn),(Xi||It.receiveShadow!==Y.receiveShadow)&&(It.receiveShadow=Y.receiveShadow,me.setValue(F,"receiveShadow",Y.receiveShadow)),(H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial)&&H.envMap===null&&U.environment!==null&&(je.envMapIntensity.value=U.environmentIntensity),je.dfgLUT!==void 0&&(je.dfgLUT.value=U_()),Xi){if(me.setValue(F,"toneMappingExposure",R.toneMappingExposure),It.needsLights&&Zn(je,os),yt&&H.fog===!0&&pt.refreshFogUniforms(je,yt),pt.refreshMaterialUniforms(je,H,ct,ft,S.state.transmissionRenderTarget[A.id]),It.needsLights&&It.numLightProbeGrids>0){let Ie=b,Ye=0;for(let pi of S.state.lightProbeGridArray)pi.texture!==null&&(Ie.textures[Ye]=pi.texture,Ie.min[Ye]=pi.boundingBox.min,Ie.max[Ye]=pi.boundingBox.max,Ie.resolution[Ye]=pi.resolution,Ie.intensity[Ye]=pi.intensity,Ye++);for(let pi in Ie)Ie[pi].length=Ye;je.probesSH.value=Ie.textures,je.probesMin.value=Ie.min,je.probesMax.value=Ie.max,je.probesResolution.value=Ie.resolution,je.probesIntensity.value=Ie.intensity}pr.upload(F,Dt(It),je,Xt)}if(H.isShaderMaterial&&H.uniformsNeedUpdate===!0&&(pr.upload(F,Dt(It),je,Xt),H.uniformsNeedUpdate=!1),H.isSpriteMaterial&&me.setValue(F,"center",Y.center),me.setValue(F,"modelViewMatrix",Y.modelViewMatrix),me.setValue(F,"normalMatrix",Y.normalMatrix),me.setValue(F,"modelMatrix",Y.matrixWorld),H.uniformsGroups!==void 0){let Ie=H.uniformsGroups;for(let Ye=0,pi=Ie.length;Ye<pi;Ye++){let Xu=Ie[Ye];St.update(Xu,dn),St.bind(Xu,dn)}}return dn}function Zn(A,U){A.ambientLightColor.needsUpdate=U,A.sunLights.needsUpdate=U,A.sunLightShadows.needsUpdate=U,A.directionalLights.needsUpdate=U,A.directionalLightShadows.needsUpdate=U,A.pointLights.needsUpdate=U,A.pointLightShadows.needsUpdate=U,A.spotLights.needsUpdate=U,A.spotLightShadows.needsUpdate=U,A.rectAreaLights.needsUpdate=U,A.hemisphereLights.needsUpdate=U}function Jn(A){return A.isMeshLambertMaterial||A.isMeshToonMaterial||A.isMeshPhongMaterial||A.isMeshStandardMaterial||A.isShadowMaterial||A.isShaderMaterial&&A.lights===!0}this.getActiveCubeFace=function(){return j},this.getActiveMipmapLevel=function(){return G},this.getRenderTarget=function(){return it},this.setRenderTargetTextures=function(A,U,J){let H=zt.get(A);H.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,H.__autoAllocateDepthBuffer===!1&&(H.__useRenderToTexture=!1),zt.get(A.texture).__webglTexture=U,zt.get(A.depthTexture).__webglTexture=H.__autoAllocateDepthBuffer?void 0:J,H.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,U){let J=zt.get(A);J.__webglFramebuffer=U,J.__useDefaultFramebuffer=U===void 0},this.setRenderTarget=function(A,U=0,J=0){it=A,j=U,G=J;let H=null,Y=!1,yt=!1;if(A){let _t=zt.get(A);if(_t.__useDefaultFramebuffer!==void 0){xt.bindFramebuffer(F.FRAMEBUFFER,_t.__webglFramebuffer),O.copy(A.viewport),$.copy(A.scissor),rt=A.scissorTest,xt.viewport(O),xt.scissor($),xt.setScissorTest(rt),Z=-1;return}else if(_t.__webglFramebuffer===void 0)Xt.setupRenderTarget(A);else if(_t.__hasExternalTextures)Xt.rebindTextures(A,zt.get(A.texture).__webglTexture,zt.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){let Zt=A.depthTexture;if(_t.__boundDepthTexture!==Zt){if(Zt!==null&&zt.has(Zt)&&(A.width!==Zt.image.width||A.height!==Zt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Xt.setupDepthRenderbuffer(A)}}let Tt=A.texture;(Tt.isData3DTexture||Tt.isDataArrayTexture||Tt.isCompressedArrayTexture)&&(yt=!0);let Vt=zt.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(Array.isArray(Vt[U])?H=Vt[U][J]:H=Vt[U],Y=!0):A.samples>0&&Xt.useMultisampledRTT(A)===!1?H=zt.get(A).__webglMultisampledFramebuffer:Array.isArray(Vt)?H=Vt[J]:H=Vt,O.copy(A.viewport),$.copy(A.scissor),rt=A.scissorTest}else O.copy(Ht).multiplyScalar(ct).round(),$.copy(xe).multiplyScalar(ct).round(),rt=Se;if(J!==0&&(H=L),xt.bindFramebuffer(F.FRAMEBUFFER,H)&&xt.drawBuffers(A,H),xt.viewport(O),xt.scissor($),xt.setScissorTest(rt),Y){let _t=zt.get(A.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_CUBE_MAP_POSITIVE_X+U,_t.__webglTexture,J)}else if(yt){let _t=U;for(let Tt=0;Tt<A.textures.length;Tt++){let Vt=zt.get(A.textures[Tt]);F.framebufferTextureLayer(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0+Tt,Vt.__webglTexture,J,_t)}}else if(A!==null&&J!==0){let _t=zt.get(A.texture);F.framebufferTexture2D(F.FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,_t.__webglTexture,J)}Z=-1};function Ir(A){let U=zt.get(A);return(U.__readFormat!==A.format||U.__readType!==A.type)&&(U.__readFormat=A.format,U.__readType=A.type,U.__formatReadable=_e.textureFormatReadable(A.format),U.__typeReadable=_e.textureTypeReadable(A.type)),U}this.readRenderTargetPixels=function(A,U,J,H,Y,yt,Pt,_t=0){if(!(A&&A.isWebGLRenderTarget)){qt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Tt=zt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&Pt!==void 0&&(Tt=Tt[Pt]),Array.isArray(Tt)&&(Tt=Tt[0]),Tt){let Vt=xt.getBoundFramebuffer(F.READ_FRAMEBUFFER);xt.bindFramebuffer(F.READ_FRAMEBUFFER,Tt);try{let Zt=A.textures[_t],de=Zt.format,Nt=Zt.type;A.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+_t);let ce=Ir(Zt);if(ce.__formatReadable===!1){qt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(ce.__typeReadable===!1){qt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}U>=0&&U<=A.width-H&&J>=0&&J<=A.height-Y&&F.readPixels(U,J,H,Y,ht.convert(de),ht.convert(Nt),yt)}finally{xt.bindFramebuffer(F.READ_FRAMEBUFFER,Vt)}}},this.readRenderTargetPixelsAsync=async function(A,U,J,H,Y,yt,Pt,_t=0){if(!(A&&A.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Tt=zt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&Pt!==void 0&&(Tt=Tt[Pt]),Array.isArray(Tt)&&(Tt=Tt[0]),Tt)if(U>=0&&U<=A.width-H&&J>=0&&J<=A.height-Y){let Vt=xt.getBoundFramebuffer(F.READ_FRAMEBUFFER);xt.bindFramebuffer(F.READ_FRAMEBUFFER,Tt);let Zt=A.textures[_t],de=Zt.format,Nt=Zt.type;A.textures.length>1&&F.readBuffer(F.COLOR_ATTACHMENT0+_t);let ce=Ir(Zt);if(ce.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(ce.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ke=F.createBuffer();F.bindBuffer(F.PIXEL_PACK_BUFFER,ke),F.bufferData(F.PIXEL_PACK_BUFFER,yt.byteLength,F.STREAM_READ),F.readPixels(U,J,H,Y,ht.convert(de),ht.convert(Nt),0),F.bindBuffer(F.PIXEL_PACK_BUFFER,null),xt.bindFramebuffer(F.READ_FRAMEBUFFER,Vt);let Ce=F.fenceSync(F.SYNC_GPU_COMMANDS_COMPLETE,0);return F.flush(),await Ef(F,Ce,4),F.bindBuffer(F.PIXEL_PACK_BUFFER,ke),F.getBufferSubData(F.PIXEL_PACK_BUFFER,0,yt),F.bindBuffer(F.PIXEL_PACK_BUFFER,null),F.deleteBuffer(ke),F.deleteSync(Ce),yt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(A,U=null,J=0){let H=Math.pow(2,-J),Y=Math.floor(A.image.width*H),yt=Math.floor(A.image.height*H),Pt=U!==null?U.x:0,_t=U!==null?U.y:0;Xt.setTexture2D(A,0),xt.activeTexture(F.TEXTURE0),F.copyTexSubImage2D(F.TEXTURE_2D,J,0,0,Pt,_t,Y,yt),xt.unbindTexture()},this.copyTextureToTexture=function(A,U,J=null,H=null,Y=0,yt=0){let Pt,_t,Tt,Vt,Zt,de,Nt,ce,ke,Ce=A.isCompressedTexture?A.mipmaps[yt]:A.image;if(J!==null)Pt=J.max.x-J.min.x,_t=J.max.y-J.min.y,Tt=J.isBox3?J.max.z-J.min.z:1,Vt=J.min.x,Zt=J.min.y,de=J.isBox3?J.min.z:0;else{let me=Math.pow(2,-Y);Pt=Math.floor(A.width*me),_t=Math.floor(A.height*me),A.isDataArrayTexture?Tt=Ce.depth:A.isData3DTexture?Tt=Math.floor(Ce.depth*me):Tt=1,Vt=0,Zt=0,de=0}H!==null?(Nt=H.x,ce=H.y,ke=H.z):(Nt=0,ce=0,ke=0);let Ae=ht.convert(U.format),un=ht.convert(U.type),It;U.isData3DTexture?(Xt.setTexture3D(U,0),It=F.TEXTURE_3D):U.isDataArrayTexture||U.isCompressedArrayTexture?(Xt.setTexture2DArray(U,0),It=F.TEXTURE_2D_ARRAY):(Xt.setTexture2D(U,0),It=F.TEXTURE_2D),xt.activeTexture(F.TEXTURE0),xt.pixelStorei(F.UNPACK_FLIP_Y_WEBGL,U.flipY),xt.pixelStorei(F.UNPACK_PREMULTIPLY_ALPHA_WEBGL,U.premultiplyAlpha),xt.pixelStorei(F.UNPACK_ALIGNMENT,U.unpackAlignment);let yn=xt.getParameter(F.UNPACK_ROW_LENGTH),ve=xt.getParameter(F.UNPACK_IMAGE_HEIGHT),as=xt.getParameter(F.UNPACK_SKIP_PIXELS),dn=xt.getParameter(F.UNPACK_SKIP_ROWS),Wa=xt.getParameter(F.UNPACK_SKIP_IMAGES);xt.pixelStorei(F.UNPACK_ROW_LENGTH,Ce.width),xt.pixelStorei(F.UNPACK_IMAGE_HEIGHT,Ce.height),xt.pixelStorei(F.UNPACK_SKIP_PIXELS,Vt),xt.pixelStorei(F.UNPACK_SKIP_ROWS,Zt),xt.pixelStorei(F.UNPACK_SKIP_IMAGES,de);let Xi=A.isDataArrayTexture||A.isData3DTexture,os=U.isDataArrayTexture||U.isData3DTexture;if(A.isDepthTexture){let me=zt.get(A),je=zt.get(U),Kn=zt.get(me.__renderTarget),Ie=zt.get(je.__renderTarget);xt.bindFramebuffer(F.READ_FRAMEBUFFER,Kn.__webglFramebuffer),xt.bindFramebuffer(F.DRAW_FRAMEBUFFER,Ie.__webglFramebuffer);for(let Ye=0;Ye<Tt;Ye++)Xi&&(F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,zt.get(A).__webglTexture,Y,de+Ye),F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,zt.get(U).__webglTexture,yt,ke+Ye)),F.blitFramebuffer(Vt,Zt,Vt+Pt,Zt+_t,Nt,ce,Nt+Pt,ce+_t,F.DEPTH_BUFFER_BIT,F.NEAREST);xt.bindFramebuffer(F.READ_FRAMEBUFFER,null),xt.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else if(Y!==0||A.isRenderTargetTexture||zt.has(A)){let me=zt.get(A),je=zt.get(U);xt.bindFramebuffer(F.READ_FRAMEBUFFER,k),xt.bindFramebuffer(F.DRAW_FRAMEBUFFER,W);for(let Kn=0;Kn<Tt;Kn++)Xi?F.framebufferTextureLayer(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,me.__webglTexture,Y,de+Kn):F.framebufferTexture2D(F.READ_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,me.__webglTexture,Y),os?F.framebufferTextureLayer(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,je.__webglTexture,yt,ke+Kn):F.framebufferTexture2D(F.DRAW_FRAMEBUFFER,F.COLOR_ATTACHMENT0,F.TEXTURE_2D,je.__webglTexture,yt),Y!==0?F.blitFramebuffer(Vt,Zt,Vt+Pt,Zt+_t,Nt,ce,Nt+Pt,ce+_t,F.COLOR_BUFFER_BIT,F.NEAREST):os?F.copyTexSubImage3D(It,yt,Nt,ce,ke+Kn,Vt,Zt,Pt,_t):F.copyTexSubImage2D(It,yt,Nt,ce,Vt,Zt,Pt,_t);xt.bindFramebuffer(F.READ_FRAMEBUFFER,null),xt.bindFramebuffer(F.DRAW_FRAMEBUFFER,null)}else os?A.isDataTexture||A.isData3DTexture?F.texSubImage3D(It,yt,Nt,ce,ke,Pt,_t,Tt,Ae,un,Ce.data):U.isCompressedArrayTexture?F.compressedTexSubImage3D(It,yt,Nt,ce,ke,Ce.width,Ce.height,Tt,Ae,Ce.data):F.texSubImage3D(It,yt,Nt,ce,ke,Pt,_t,Tt,Ae,un,Ce):A.isDataTexture?F.texSubImage2D(F.TEXTURE_2D,yt,Nt,ce,Pt,_t,Ae,un,Ce.data):A.isCompressedTexture?F.compressedTexSubImage2D(F.TEXTURE_2D,yt,Nt,ce,Ce.width,Ce.height,Ae,Ce.data):F.texSubImage2D(F.TEXTURE_2D,yt,Nt,ce,Pt,_t,Ae,un,Ce);xt.pixelStorei(F.UNPACK_ROW_LENGTH,yn),xt.pixelStorei(F.UNPACK_IMAGE_HEIGHT,ve),xt.pixelStorei(F.UNPACK_SKIP_PIXELS,as),xt.pixelStorei(F.UNPACK_SKIP_ROWS,dn),xt.pixelStorei(F.UNPACK_SKIP_IMAGES,Wa),yt===0&&U.generateMipmaps===!0&&U.mipmapsAutoUpdate===!0&&F.generateMipmap(It),xt.unbindTexture()},this.initRenderTarget=function(A){zt.get(A).__webglFramebuffer===void 0&&Xt.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?Xt.setTextureCube(A,0):A.isData3DTexture?Xt.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?Xt.setTexture2DArray(A,0):Xt.setTexture2D(A,0),xt.unbindTexture()},this.resetState=function(){j=0,G=0,it=null,xt.reset(),vt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Wn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=fe._getDrawingBufferColorSpace(t),e.unpackColorSpace=fe._getUnpackColorSpace()}};var bu=i=>i<=.04045?i/12.92:((i+.055)/1.055)**2.4,O_=i=>i<=.0031308?i*12.92:1.055*i**.4166666666666667-.055;function rc(i){let t=i.replace("#","");t.length<6&&(t=[...t.slice(0,3)].map(n=>n+n).join(""));let e=parseInt(t.slice(0,6),16);return Number.isNaN(e)?[.5,.5,.5]:[(e>>16&255)/255,(e>>8&255)/255,(e&255)/255]}function ac([i,t,e]){let n=bu(i),s=bu(t),r=bu(e),a=Math.cbrt(.4122214708*n+.5363325363*s+.0514459929*r),o=Math.cbrt(.2119034982*n+.6806995451*s+.1073969566*r),l=Math.cbrt(.0883024619*n+.2817188376*s+.6299787005*r);return[.2104542553*a+.793617785*o-.0040720468*l,1.9779984951*a-2.428592205*o+.4505937099*l,.0259040371*a+.7827717662*o-.808675766*l]}var mp=([i,t,e])=>{let n=(i+.3963377774*t+.2158037573*e)**3,s=(i-.1055613458*t-.0638541728*e)**3,r=(i-.0894841775*t-1.291485548*e)**3;return[4.0767416621*n-3.3077115913*s+.2309699292*r,-1.2684380046*n+2.6097574011*s-.3413193965*r,-.0041960863*n-.7034186147*s+1.707614701*r]};function bt(i,t,e){let n=e*Math.PI/180;for(let s=t;s>0;s-=.004){let r=[i,s*Math.cos(n),s*Math.sin(n)];if(mp(r).every(a=>a>=-5e-4&&a<=1.0005))return r}return[i,0,0]}var oc=i=>mp(i).map(t=>Math.min(1,Math.max(0,O_(Math.max(0,t))))),gp=i=>{let[,t,e]=ac(rc(i));return Math.hypot(t,e)<.02?270:(Math.atan2(e,t)*180/Math.PI+360)%360},xp=i=>{let[,t,e]=ac(rc(i));return Math.hypot(t,e)},$t=(i,t,e)=>[i[0]+(t[0]-i[0])*e,i[1]+(t[1]-i[1])*e,i[2]+(t[2]-i[2])*e],k_=(i,t=1)=>{let[e,n,s]=oc(i).map(r=>Math.round(r*255));return t===1?`rgb(${e},${n},${s})`:`rgba(${e},${n},${s},${t})`},vp=(i,t)=>{for(let[e,n]of Object.entries(t))i.setProperty(`--${e}`,k_(n)),i.setProperty(`--${e}-rgb`,oc(n).map(s=>Math.round(s*255)).join(" "))};var lc=class{constructor(t,e){z(this,"now",t);z(this,"least",e);z(this,"times",[]);z(this,"all",0);z(this,"slow",0);z(this,"rest",0);z(this,"from",null)}frame(t){this.times.push(t),this.all+=t;let e=this.times.length;if(e<45&&(e<9||this.all<2e3))return!1;let n=this.times.sort((r,a)=>r-a)[e>>1];this.times=[],this.all=0;let s=this.now;return this.look(n),this.now!==s}look(t){if(this.rest>0){this.rest--;return}if(this.from){if(t<=this.from.ms*.85)this.from=null;else if(this.from.tries>1||this.now<=this.least){this.now=this.from.now,this.from=null,this.rest=60;return}}this.slow=t>20.5?this.slow+1:0,t<=20.5&&(this.from=null),!(this.now<=this.least||!this.from&&this.slow<2||!this.slow)&&(this.from={now:this.from?.now??this.now,ms:this.from?.ms??t,tries:(this.from?.tries??0)+1},this.now=Math.max(this.least,this.now*.8))}};var B_=[{name:["Baliza aberta","Open goal"],hint:["Desenhe o caminho da bola at\xE9 \xE0 baliza","Draw the way of the ball into the goal"],ball:[.6,13],aims:["goal","first","corner"]},{name:["O mais novo \xE0 baliza","The youngest in goal"],hint:["Aponte para longe das m\xE3os","Aim away from the hands"],ball:[-1.2,15],keeper:.1,tall:.78,aims:["goal","first","corner"]},{name:["D\xE1 a volta","Around"],hint:["Desenhe uma curva: a bola vai por onde for o dedo","Draw a bend: the ball goes where the finger went"],ball:[.4,17],foes:[{at:[.1,9.2]}],keeper:.2,aims:["goal","bend","first"]},{name:["O pneu","The tyre"],hint:["Passe a bola por dentro do pneu","Put the ball through the tyre"],ball:[-.5,12],tyre:[.2,1.22],aims:["goal","tyre","first"]},{name:["D\xE1 e corre","Give and go"],hint:["Acabe o tra\xE7o em cima de quem est\xE1 sozinho","End your line on whoever is free"],ball:[-2.6,24],mates:[{at:[1.9,15],run:[1.5,11.5]}],foes:[{at:[-1.6,15.5]}],keeper:.3,aims:["goal","first","corner"]},{name:["O cabrito","The goat"],hint:["Espere que o cabrito passe","Let the goat go by"],ball:[.9,16],goats:[{at:[-2.6,8.6],walk:[2.8,8.2]}],keeper:.2,aims:["goal","first","corner"]},{name:["Barreira","The wall"],ball:[1.7,18.5],foes:[{at:[.35,9.6]},{at:[.95,9.55]},{at:[1.55,9.6]}],keeper:.42,aims:["goal","bend","corner"]},{name:["O vaiv\xE9m","Back and forth"],ball:[-1.4,19],foes:[{at:[-2.6,10],walk:[1.6,10]},{at:[2.2,6.4],walk:[-1.4,6.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["Tabela","One two"],ball:[2.4,27],mates:[{at:[-1.6,19],run:[-1.9,17]},{at:[2.5,14],run:[1.9,9.8]}],foes:[{at:[1.5,18.6]},{at:[-.8,10.2]}],keeper:.5,aims:["goal","first","corner"]},{name:["Do canto da \xE1rea","From the edge"],ball:[-5.4,13],foes:[{at:[-3.4,8.2]},{at:[-2.6,7.8]}],keeper:.62,aims:["goal","bend","corner"]},{name:["Pneu ao canto","Tyre in the corner"],ball:[-1.2,15],foes:[{at:[.2,7.6]}],tyre:[1.62,1.3],keeper:.3,aims:["goal","tyre","bend"]},{name:["De longe","From far"],ball:[.2,26],foes:[{at:[-.9,15.5],walk:[.9,15.5]},{at:[1.9,9]},{at:[-2.2,9]}],keeper:.55,aims:["goal","bend","first"]},{name:["O pastor","The shepherd"],ball:[-.6,20.5],goats:[{at:[-3,13.2],walk:[2.4,12.8]},{at:[3.1,7.6],walk:[-2.4,8]}],foes:[{at:[.5,10.4]}],keeper:.5,aims:["goal","first","bend"]},{name:["Tr\xEAs toques","Three touches"],ball:[-2.8,30],mates:[{at:[2.7,23],run:[2.9,20.5]},{at:[-2.4,15],run:[-1.5,11.5]}],foes:[{at:[-1.2,23]},{at:[1.5,14.6]},{at:[-.5,7]}],keeper:.55,aims:["goal","first","bend"]},{name:["Corredor","The corridor"],ball:[.3,21],foes:[{at:[-.85,13.4]},{at:[1.15,13.2]},{at:[.15,7.2]}],keeper:.55,aims:["goal","bend","corner"]},{name:["Quase sem \xE2ngulo","Hardly an angle"],ball:[-6.3,5.2],foes:[{at:[-4.3,3.1]}],keeper:.45,aims:["goal","bend","corner"]},{name:["Por cima da barreira","Over the wall"],ball:[-1.4,17.5],foes:[{at:[-.9,9.4]},{at:[-.3,9.35]},{at:[.3,9.4]}],tyre:[-1.55,1.3],keeper:.35,aims:["goal","bend","tyre"]},{name:["No poste e dentro","In off the post"],ball:[1.1,15.5],foes:[{at:[.2,8.4],walk:[1.6,8.4]}],keeper:.6,aims:["goal","first","post"]},{name:["A final","The final"],ball:[2.2,29],mates:[{at:[-2.4,21],run:[-2.6,18.5]},{at:[2.8,15.5],run:[2.4,11.5]}],foes:[{at:[.9,21.5],walk:[2.2,21]},{at:[-1.4,11.8],walk:[.6,11.8]},{at:[1.2,6.6],walk:[-.6,6.6]}],keeper:.8,aims:["goal","first","corner"]},{name:["O dono da rua","King of the street"],ball:[-1.5,28],mates:[{at:[2.3,21],run:[2.5,18]},{at:[-2.7,16],run:[-2.3,11.5]}],foes:[{at:[.4,20.5],walk:[-1.6,20.5]},{at:[.6,12.5],walk:[2.2,12.5]},{at:[-.8,6.8]}],goats:[{at:[3.4,9.4],walk:[-.4,9.2]}],keeper:.92,aims:["goal","bend","first"]},{name:["Os gigantes","The giants"],hint:["Por cima n\xE3o d\xE1: contorne-os","There is no way over them: go around"],ball:[.3,16.5],foes:[{at:[-.45,8.8],tall:1.36},{at:[.5,8.8],tall:1.36}],keeper:.25,aims:["goal","bend","first"]},{name:["O pneu passeia","The tyre goes for a walk"],hint:["Aponte para onde o pneu vai estar","Aim at where the tyre will be"],ball:[.4,12.5],tyre:[0,1.2],swing:1.1,keeper:.2,tall:.8,aims:["goal","tyre","first"]},{name:["A miudagem","The little ones"],hint:["S\xE3o baixinhos: passe-lhes por cima","They are small: go over them"],ball:[-1.1,17],foes:[{at:[-1.3,8.2],tall:.7},{at:[-.75,8.1],tall:.66},{at:[-.2,8.15],tall:.72},{at:[.35,8.2],tall:.66}],keeper:.4,aims:["goal","first","corner"]},{name:["Contra-ataque","On the break"],ball:[-3.2,29],mates:[{at:[2.8,18.5],run:[1.9,15]}],foes:[{at:[-1.5,19.5]},{at:[-.9,7.4],walk:[.9,7.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["O rebanho","The herd"],ball:[.8,18],goats:[{at:[-3,12],walk:[2.6,11.8]},{at:[2.9,9],walk:[-2.6,9.2]},{at:[-2.4,6],walk:[2.4,6.2]}],keeper:.3,aims:["goal","first","corner"]},{name:["M\xE3os compridas","Long arms"],hint:["Quem est\xE1 \xE0 baliza chega longe: s\xF3 o canto serve","This keeper reaches far: only the corner will do"],ball:[-.8,17],keeper:.34,tall:1.22,aims:["goal","corner","bend"]},{name:["Ziguezague","Zigzag"],ball:[-.4,22],foes:[{at:[-.9,15.5]},{at:[.7,11.8]},{at:[-.7,8.2]},{at:[.9,5]}],keeper:.35,aims:["goal","bend","first"]},{name:["Pneu fugitivo","Runaway tyre"],ball:[1.3,16],foes:[{at:[.4,8],walk:[-1,8]}],tyre:[.4,1.28],swing:1.3,keeper:.25,aims:["goal","tyre","bend"]},{name:["Do meio da rua","From halfway"],ball:[-.3,31],foes:[{at:[.4,17]},{at:[-1.6,10],walk:[1.4,10]}],keeper:.45,aims:["goal","bend","corner"]},{name:["A correr","On the run"],hint:["Estes correm: escolha bem o momento","These ones run: pick your moment"],ball:[.6,18.5],foes:[{at:[-2.8,11],walk:[2.8,11],quick:2.1},{at:[2.6,6.8],walk:[-2.6,6.8],quick:1.7}],keeper:.45,aims:["goal","first","bend"]},{name:["Todos \xE0 bola","After the ball"],hint:["Correm para a bola a cada toque: chame-os e passe","They run for the ball at each touch: draw them in and pass"],ball:[-2.4,25],mates:[{at:[2.7,20.5],run:[2.9,18]},{at:[-2.7,14],run:[-1.9,12.5]}],foes:[{at:[.4,13.2],hunts:!0},{at:[1.5,11.3],hunts:!0},{at:[.4,5.3],hunts:!0}],keeper:.45,aims:["goal","first","corner"]},{name:["M\xE3e e filhos","Mother and children"],ball:[1.6,18],foes:[{at:[.7,9],walk:[1.5,9],tall:1.34},{at:[0,8.4],tall:.66},{at:[-.7,8.4],tall:.7}],keeper:.5,aims:["goal","corner","bend"]},{name:["Tabela com pressa","One two in a hurry"],ball:[-2.2,28],mates:[{at:[1.9,20.5],run:[2.1,17]},{at:[-2.6,14],run:[-1.4,9.6]}],foes:[{at:[-.4,21],walk:[-1.8,21],quick:1.6},{at:[.9,10.8],quick:1.6,walk:[1.9,10.8]},{at:[.7,6.2]}],keeper:.55,aims:["goal","first","corner"]},{name:["Do outro canto","From the other corner"],ball:[6.2,6.4],foes:[{at:[4.1,4.1],tall:1.2}],goats:[{at:[2.6,3.2],walk:[-1.8,3.4]}],keeper:.45,aims:["goal","bend","corner"]},{name:["Hora do pasto","Grazing time"],ball:[-1.2,22],goats:[{at:[-3.2,14.6],walk:[2.2,14.2]},{at:[3,7],walk:[-2.2,7.2]}],foes:[{at:[.2,10.6],walk:[-1.4,10.6]},{at:[1.5,9.8],tall:.7}],keeper:.5,aims:["goal","first","bend"]},{name:["Beijo no poste","Kiss the post"],ball:[-1.4,17],foes:[{at:[-.7,9],tall:1.3},{at:[1.2,7.4],walk:[-.2,7.4]}],keeper:.55,aims:["goal","post","bend"]},{name:["Quatro toques","Four touches"],ball:[2.6,33],mates:[{at:[-2.2,27],run:[-2.4,24.5]},{at:[2.4,20],run:[2.5,17.5]},{at:[-2,13.5],run:[-1.2,10.5]}],foes:[{at:[.8,26.5]},{at:[-.7,18.8]},{at:[1.2,12]},{at:[.4,6.4],walk:[-.8,6.4]}],keeper:.55,aims:["goal","first","corner"]},{name:["A muralha","The rampart"],ball:[.2,19.5],foes:[{at:[-1.2,10],tall:1.36},{at:[-.4,9.9],tall:1.36},{at:[.4,9.9],tall:1.36},{at:[1.15,10],tall:.66}],keeper:.36,aims:["goal","bend","corner"]},{name:["Agulha no palheiro","Needle in a haystack"],ball:[-.9,20],foes:[{at:[-1.8,12],walk:[1.2,12],quick:1.4},{at:[.6,7.6],tall:.72}],goats:[{at:[2.8,9.8],walk:[-2.2,9.6]}],tyre:[-.3,1.34],swing:1.2,keeper:.4,aims:["goal","tyre","first"]},{name:["A desforra","The rematch"],ball:[-2.4,30],mates:[{at:[2.2,22],run:[2.6,19]},{at:[-2.6,15],run:[-2,11]}],foes:[{at:[0,22],walk:[-1.8,22],quick:1.4},{at:[1,12.4],walk:[-.6,12.4]},{at:[-1.1,7],tall:1.3},{at:[.5,5],walk:[-.3,5]}],keeper:.86,tall:1.14,aims:["goal","bend","corner"]},{name:["A lenda do bairro","Legend of the street"],ball:[1.8,32],mates:[{at:[-2.5,24.5],run:[-2.6,21.5]},{at:[2.7,18],run:[2.6,14.5]},{at:[-2.3,13.5],run:[-1.6,11.6]}],foes:[{at:[1.5,18.6],hunts:!0},{at:[-1,12.6],hunts:!0},{at:[.9,8.4],tall:1.34},{at:[-1,7.2],tall:1.3},{at:[-.4,4.4],walk:[.7,4.4],quick:1.5}],goats:[{at:[3.3,12.4],walk:[-.8,12.2]}],keeper:.92,tall:1.14,aims:["goal","first","bend"]},{name:["Futebol de fim de tarde","Late afternoon football"],ball:[-1.6,17.5],foes:[{at:[-.7,10],walk:[.9,10]},{at:[.9,6],tall:.7}],keeper:.4,aims:["goal","first","corner"]},{name:["O port\xE3o","The gate"],hint:["H\xE1 uma porta entre os dois gigantes","There is a door between the two giants"],ball:[.2,18],foes:[{at:[-1.15,9],tall:1.36},{at:[1,9],tall:1.36}],keeper:.42,aims:["goal","bend","corner"]},{name:["Cabrito na \xE1rea","A goat in the box"],ball:[2.6,26],mates:[{at:[-2,17],run:[-1.7,13.5]}],foes:[{at:[1.9,18.6]},{at:[-.4,6.8],walk:[-1.6,6.8]}],goats:[{at:[2.9,9.6],walk:[-2.4,9.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["Pneu e tabela","Tyre and one two"],ball:[-2.6,25],mates:[{at:[2.1,17],run:[1.7,13.5]}],foes:[{at:[-.8,17.4]},{at:[.6,7.6]}],tyre:[-.7,1.26],keeper:.35,aims:["goal","tyre","first"]},{name:["Escadinha","Little steps"],hint:["Do mais baixo ao mais alto: escolha o lado","From the shortest to the tallest: pick a side"],ball:[.5,18.5],foes:[{at:[-1.2,9.2],tall:.66},{at:[-.5,9.1],tall:.86},{at:[.2,9.1],tall:1.1},{at:[.95,9.2],tall:1.36}],keeper:.45,aims:["goal","bend","corner"]},{name:["Sem parar","Without a rest"],ball:[-.7,20],foes:[{at:[-2.4,12.6],walk:[2.2,12.6],quick:1.5},{at:[2.2,9],walk:[-2.2,9],quick:1.8},{at:[-1.4,5.6],walk:[1.4,5.6]}],keeper:.4,aims:["goal","first","bend"]},{name:["Livre \xE0 entrada","Free kick on the edge"],ball:[-2.6,16],foes:[{at:[-2.05,7.6],tall:1.1},{at:[-1.45,7.4]},{at:[-.85,7.3],tall:1.1}],keeper:.5,aims:["goal","bend","corner"]},{name:["Atr\xE1s de si","Right behind"],hint:["Passe antes que cheguem","Pass before they get there"],ball:[2.2,27],mates:[{at:[-2.4,21.5],run:[-2.6,19]},{at:[2.5,15],run:[1.8,12.5]}],foes:[{at:[-.3,14],hunts:!0},{at:[-1.4,11.5],hunts:!0},{at:[-.5,6],walk:[.8,6]}],keeper:.5,aims:["goal","first","corner"]},{name:["Linha de fundo","By the goal line"],ball:[-5.8,6.6],foes:[{at:[-3.8,4.4]},{at:[-1.7,3.4],walk:[.4,3.4],tall:.72}],keeper:.5,aims:["goal","bend","corner"]},{name:["A transum\xE2ncia","Moving the herd"],ball:[1,23],goats:[{at:[-3.2,15.4],walk:[2.6,15.2]},{at:[3.2,11.4],walk:[-2.6,11.6]},{at:[-3,7.6],walk:[2.6,7.4]}],foes:[{at:[.3,9.6],tall:1.2}],keeper:.45,aims:["goal","first","bend"]},{name:["Mira de el\xE1stico","Slingshot aim"],ball:[-1.8,18.5],foes:[{at:[-1.2,9.8],tall:1.3},{at:[.7,7.2],walk:[-.7,7.2]}],tyre:[.5,1.3],swing:1.25,keeper:.35,aims:["goal","tyre","bend"]},{name:["O gigante \xE0 baliza","The giant in goal"],hint:["Quase tapa a baliza: rente ao poste","Nearly fills the goal: close to the post"],ball:[.9,18],foes:[{at:[.4,9],tall:.7}],keeper:.38,tall:1.26,aims:["goal","corner","bend"]},{name:["Zigue, zague e golo","Zig, zag and goal"],ball:[-2.6,32],mates:[{at:[2.4,25.5],run:[2.6,23]},{at:[-2.4,19],run:[-2.5,16.5]},{at:[1.8,13.5],run:[1.2,11]}],foes:[{at:[-.8,25.5]},{at:[.6,18],quick:1.3,walk:[1.8,18]},{at:[-1,11.6]},{at:[.3,6.6],walk:[-.9,6.6]}],keeper:.6,aims:["goal","first","corner"]},{name:["A porta girat\xF3ria","The revolving door"],ball:[.3,20],foes:[{at:[-1.5,10],tall:1.34},{at:[1.4,10],tall:1.34},{at:[-1.1,8.4],walk:[1.1,8.4],quick:1.5}],keeper:.38,aims:["goal","first","bend"]},{name:["No ferro","Off the woodwork"],ball:[2,19],foes:[{at:[1.1,10.4]},{at:[.4,10.3],tall:1.2},{at:[-1,6.4],walk:[.4,6.4]}],keeper:.55,aims:["goal","post","bend"]},{name:["A festa do pasto","The pasture party"],ball:[2.4,29],mates:[{at:[-2.3,21.5],run:[-2.5,19]},{at:[2.5,15],run:[2,12.5]}],foes:[{at:[.4,21.8],quick:1.4,walk:[1.6,21.8]},{at:[-.8,7.6],tall:1.3}],goats:[{at:[3.2,9.8],walk:[-1.6,9.6]},{at:[-3.2,5.4],walk:[1.8,5.6]}],keeper:.6,aims:["goal","first","corner"]},{name:["Do lado de l\xE1","From the other side"],ball:[-.4,32],foes:[{at:[-1.4,18],walk:[.6,18]},{at:[1.3,11],tall:1.3},{at:[-.9,6.4],tall:.72}],keeper:.42,aims:["goal","bend","corner"]},{name:["A meia-final","The semi-final"],ball:[-2.2,31],mates:[{at:[2.5,23.5],run:[2.7,20.5]},{at:[-2.6,16],run:[-1.9,12]}],foes:[{at:[2.6,13.4],hunts:!0},{at:[1.7,10.6],hunts:!0},{at:[.8,7.4],tall:1.32},{at:[-.6,5],walk:[.5,5],quick:1.3}],keeper:.8,tall:1.1,aims:["goal","bend","corner"]},{name:["O trumuno da vida","The game of a lifetime"],ball:[-1.9,33],mates:[{at:[2.5,25.5],run:[2.7,22.5]},{at:[-2.7,19],run:[-2.6,15.5]},{at:[2.3,14],run:[1.6,11.8]}],foes:[{at:[-1.4,19],hunts:!0},{at:[1,13],hunts:!0},{at:[-.9,8.6],tall:1.36},{at:[1,7.4],tall:1.32},{at:[.5,4.6],walk:[-.8,4.6],quick:1.6}],goats:[{at:[-3.3,12.6],walk:[.8,12.4]},{at:[3.2,6],walk:[-1.4,6.2]}],keeper:.94,tall:1.16,aims:["goal","first","bend"]}],en=B_.map((i,t)=>({id:t+1,...i}));var Ut=(i,t,e)=>i+(t-i)*e,Ft=(i,t=0,e=1)=>Math.min(e,Math.max(t,i)),ue=(i,t,e)=>{let n=Ft((e-i)/(t-i));return n*n*(3-2*n)},kn=(i,t,e,n)=>Ut(i,t,1-Math.exp(-e*n));function oi(i){let t=i>>>0;return()=>{t=t+1831565813>>>0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Ti(i,t=!0){let e=0,n=i.map(d=>{let u=d.g.index?d.g.toNonIndexed():d.g.clone();return d.m&&u.applyMatrix4(d.m),e+=u.getAttribute("position").count,u}),s=new Float32Array(e*3),r=new Float32Array(e*3),a=new Float32Array(e*3),o=new E,l=new E,c=0;n.forEach((d,u)=>{let m=d.getAttribute("position"),f=d.getAttribute("normal"),v=i[u].c??new Gt(1,1,1),p=i[u].shade;s.set(m.array,c*3),r.set(f.array,c*3);for(let g=0;g<m.count;g++){let y=p?p(o.fromBufferAttribute(m,g),l.fromBufferAttribute(f,g)):1;a[(c+g)*3]=v.r*y,a[(c+g)*3+1]=v.g*y,a[(c+g)*3+2]=v.b*y}c+=m.count,d.dispose()});let h=new pe;return h.setAttribute("position",new Bt(s,3)),h.setAttribute("normal",new Bt(r,3)),t&&h.setAttribute("color",new Bt(a,3)),h}pe.prototype.computeOut=function(){let i=this.getAttribute("position"),t=this.getAttribute("normal"),e=0;for(let n=0;n<i.count;n++)e+=i.getX(n)*t.getX(n)+i.getZ(n)*t.getZ(n);if(e<0){for(let n=0;n<t.count;n++)t.setXYZ(n,-t.getX(n),-t.getY(n),-t.getZ(n));for(let n=0;n<i.count;n+=3){let s=[i.getX(n),i.getY(n),i.getZ(n)],r=[t.getX(n),t.getY(n),t.getZ(n)];i.setXYZ(n,i.getX(n+1),i.getY(n+1),i.getZ(n+1)),i.setXYZ(n+1,s[0],s[1],s[2]),t.setXYZ(n,t.getX(n+1),t.getY(n+1),t.getZ(n+1)),t.setXYZ(n+1,r[0],r[1],r[2])}}return this};var ge=.145,wn=32;function Ei(i,t,e,n,s,r=-1){let a=Math.max(.001,Math.hypot(t.x-i.x,t.z-i.z)),o=new Float32Array(wn+1),l=0;for(let d=0;d<=wn;d++)o[d]=Ft(e[d]??0,-.34*a,.34*a),Math.abs(o[d])>Math.abs(l)&&(l=o[d]);o[0]=o[wn]=0;let c=a*(1+1.6*(l/a)**2)/n,h=s==="ground"?0:s==="pass"?Math.min(.16,.16*a*.1):9.8*c*c/8;return{a:i.clone(),b:t.clone(),lat:o,h,T:c,kind:s,to:r,bend:l,speed:n}}function Je(i,t,e){let n=i.b.x-i.a.x,s=i.b.z-i.a.z,r=Math.hypot(n,s)||1,a=Ft(t)*wn,o=Math.min(wn-1,Math.floor(a)),l=Ut(i.lat[o],i.lat[o+1],a-o);return e.set(i.a.x+n*t-s/r*l,Math.max(ge,Ut(i.a.y,i.b.y,t)+4*i.h*t*(1-t)),i.a.z+s*t+n/r*l)}var yp=new E;function Ra(i,t,e){let s=Math.max(0,t-.02),r=Math.min(1,t+.02);return Je(i,r,e),Je(i,s,yp),e.sub(yp).divideScalar((r-s)*i.T)}var Ca=(i,t=0)=>Float32Array.from({length:wn+1},(e,n)=>{let s=n/wn;return i*4*s*(1-s)*(1+t*(s-.5))});var xr=1/120,Xe={w:5,h:2.1,d:1.7,r:.055},li={r:.5,t:.12},Mu={z:-4.45,h:1.3},Su={pace:3.7,run:.95,takes:.9},Ke={bend:2.25,across:1.5,run:.1,hop:.17,plant:.14,fly:.34,lift:.55,low:1.05,z:.22},Pa=.92,Yn=new E,nn=new E,z_=9.8,ci=class{constructor(t,e=()=>{},n=1){z(this,"level",t);z(this,"tell",e);z(this,"seed",n);z(this,"phase","aim");z(this,"t",0);z(this,"time",0);z(this,"ticks",0);z(this,"drawn",[]);z(this,"ball",{p:new E,v:new E,r:ge,mode:"still",roll:new E,was:new E});z(this,"bodies",[]);z(this,"me");z(this,"keeper",null);z(this,"goats",[]);z(this,"tyre",null);z(this,"path",null);z(this,"s",0);z(this,"passes",0);z(this,"scored",!1);z(this,"hitPost",!1);z(this,"shot",null);z(this,"script",null);z(this,"line",0);z(this,"left",0);z(this,"rnd",oi(1));z(this,"read",{at:9,done:!1});z(this,"spring",null);this.reset()}reset(t=this.level){this.level=t,this.phase="aim",this.t=this.time=this.left=this.ticks=this.line=0,this.drawn.length=0,this.passes=0,this.scored=this.hitPost=!1,this.path=this.shot=this.spring=null,this.rnd=oi(t.id*977+this.seed);let e=(s,r,[a,o],l)=>({kind:s,n:r,at:new E(a,0,o),yaw:0,home:new E(a,0,o),to:l?new E(l[0],0,l[1]):null,pace:0,state:s==="foe"||s==="keeper"?"ready":"stand",t:0,jump:null,dive:null,size:s==="keeper"?t.tall??1:s==="foe"?t.foes[r-1].tall??1:1,quick:s==="foe"?t.foes[r-1].quick??1:1,hunt:s==="foe"&&t.foes[r-1].hunts?0:null,seed:r*1.7+t.id,was:new E(a,0,o)});this.ball.p.set(t.ball[0],ge,t.ball[1]),this.ball.was.copy(this.ball.p),this.ball.v.set(0,0,0),this.ball.roll.set(0,0,0),this.ball.mode="still";let n=Yn.set(-t.ball[0],0,-t.ball[1]).normalize();this.me=e("me",0,[t.ball[0]-n.x*.95+n.z*.34,t.ball[1]-n.z*.95-n.x*.34]),this.keeper=t.keeper===void 0?null:e("keeper",9,[0,.5]),this.bodies=[this.me,...(t.mates??[]).map((s,r)=>e("mate",r+1,s.at,s.run)),...(t.foes??[]).map((s,r)=>e("foe",r+1,s.at,s.walk)),...this.keeper?[this.keeper]:[]],this.goats=(t.goats??[]).map((s,r)=>({at:new E(s.at[0],0,s.at[1]),was:new E(s.at[0],0,s.at[1]),home:new E(s.at[0],0,s.at[1]),to:new E(s.walk[0],0,s.walk[1]),yaw:Math.atan2(s.walk[0]-s.at[0],s.walk[1]-s.at[1]),speed:0,hop:0,seed:r*1.9})),this.tyre=t.tyre?{x:t.tyre[0],y:t.tyre[1],hits:0,push:0,through:!1}:null;for(let s of this.goats)this.graze(s,0),s.was.copy(s.at);for(let s of this.bodies)this.face(s,s===this.me?new E(0,0,0):this.ball.p,1)}face(t,e,n){let r=Math.atan2(e.x-t.at.x,e.z-t.at.z)-t.yaw;r-=Math.round(r/(Math.PI*2))*Math.PI*2,t.yaw+=r*n}set(t,e){t.state!==e&&(t.state=e,t.t=0)}get holder(){return this.me}mates(){return this.bodies.filter(t=>t.kind==="mate"&&t!==this.me)}soon(t,e,n){let s=t.to??t.home,r=Math.hypot(s.x-t.at.x,s.z-t.at.z),a=Math.max(0,e-.1)*5.4;return n.copy(t.at).lerp(s,r<.01?1:Ft(a/r))}play(t){this.phase==="aim"&&(this.path=t,this.phase="strike",this.t=0,this.s=0,this.set(this.me,"strike"),t.kind!=="pass"&&(this.shot=t),this.drawn.push({at:this.ticks,path:t}))}get between(){return this.left/xr}step(t){for(this.left+=t;this.left>=xr;)this.left-=xr,this.tick(xr)}tick(t){let e=this.script?.[this.line];e&&this.ticks>=e.at&&(this.line++,this.play(typeof e.path=="function"?e.path(this.ball.p):e.path)),this.time+=t,this.t+=t,this.ticks++,this.ball.was.copy(this.ball.p);for(let n of this.bodies)n.was.copy(n.at);for(let n of this.bodies)this.move(n,t);this.hang();for(let n of this.goats)n.was.copy(n.at),this.graze(n,t);if(this.phase==="strike"){let n=this.path,s=this.me,r=Ra(n,0,Yn).setY(0).normalize(),a=ue(0,.27,this.t);s.yaw=Ut(s.yaw,s.yaw+G_(s.yaw,Math.atan2(r.x,r.z)),1-Math.exp(-t*16)),nn.set(this.ball.p.x-r.x*.43+r.z*.1,0,this.ball.p.z-r.z*.43-r.x*.1),s.at.lerp(nn,Ft(a*.3+.02)),this.t>=.36&&(this.phase="fly",this.t=0,this.ball.mode="path",this.launch(),this.tell({kind:"strike"}))}else(this.phase==="fly"||this.phase==="after")&&this.fly(t)}hang(){this.tyre&&this.level.swing&&!this.tyre.hits&&this.phase!=="after"&&(this.tyre.x=this.level.tyre[0]+this.level.swing*Math.sin(this.time*1.15))}graze(t,e){t.hop>0&&(t.hop=Math.max(0,t.hop-e));let n=Yn.subVectors(t.to,t.home).length(),s=n/1.55,r=.9,a=2*(s+r),o=(this.time+.35*s+t.seed)%a,l=o>s+r,c=Ft((l?o-s-r:o)/s),h=c*c*(3-2*c);t.at.lerpVectors(l?t.to:t.home,l?t.home:t.to,h),t.speed=c<1?6*c*(1-c)*n/s:0,t.yaw=Math.atan2(t.to.x-t.home.x,t.to.z-t.home.z)+(l?Math.PI:0)}launch(){let t=this.path;for(let e of this.bodies){if(e.kind==="mate"&&e!==this.me&&e.to&&this.set(e,"run"),e.kind!=="foe")continue;e.hunt!==null&&(e.hunt=Su.run);let n=9,s=0;for(let o=2;o<=40;o++){Je(t,o/40,nn);let l=Math.hypot(nn.x-e.at.x,nn.z-e.at.z);l<n&&(n=l,s=o/40)}Je(t,s,nn);let r=s*t.T,a=Math.max(0,r-.24)*2.1;if(n<1.7&&r>.1){let o=Math.min(n,a,.62);e.to=e.at.clone().add(Yn.set(nn.x-e.at.x,0,nn.z-e.at.z).setLength(n>.05?o:0)),e.home.copy(e.at),nn.y>1.05*e.size&&nn.y<2.35*e.size&&(e.jump={t:0,at:r,h:.42*e.size}),nn.y<2.4*e.size&&(e.state="block",e.t=0)}}this.spring=this.keeper?V_(t):null,this.read={at:this.keeper?Ut(.3,.13,this.level.keeper):9,done:!1}}fly(t){let e=this.ball,n=Yn.copy(e.p);if(e.mode==="path"){let s=this.path;if(this.s+=t/s.T,this.s>=1){if(s.kind==="pass"){let r=this.bodies.find(a=>a.kind!=="foe"&&a.kind!=="keeper"&&a.n===s.to&&a!==this.me);if(r&&Math.hypot(r.at.x-s.b.x,r.at.z-s.b.z)<1.3){this.receive(r);return}}Je(s,1,e.p),Ra(s,1,e.v),e.mode="free"}else Je(s,this.s,e.p),e.v.subVectors(e.p,n).divideScalar(t)}else if(e.mode==="free"){if(e.v.y-=z_*t,e.v.multiplyScalar(1-.1*t),e.p.addScaledVector(e.v,t),e.p.y<ge)if(e.p.y=ge,e.v.y<-.7)this.tell({kind:"bounce",v:-e.v.y,x:e.p.x,z:e.p.z}),e.v.y*=-.52,e.v.x*=.82,e.v.z*=.82;else{e.v.y=0;let s=Math.exp(-t*.9);e.v.x*=s,e.v.z*=s}this.netting(t)}else if(e.mode==="held"&&this.keeper){let s=this.keeper.dive?.hands;s&&e.p.lerp(s,.5);return}e.roll.set(e.v.z,0,-e.v.x).multiplyScalar(1/ge),e.mode!=="held"&&this.meet(n),this.phase==="fly"&&this.judge(n)}meet(t){let e=this.ball,n=Xe;for(let s of[-n.w/2,n.w/2]){let r=e.p.x-s,a=e.p.z,o=Math.hypot(r,a),l=ge+n.r;o<l&&e.p.y<n.h+.05&&this.bump(r/o,0,a/o,l-o,.62,"post")}{let s=e.p.y-n.h,r=e.p.z,a=Math.hypot(s,r),o=ge+n.r;a<o&&Math.abs(e.p.x)<n.w/2+.1&&this.bump(0,s/a,r/a,o-a,.62,"post")}if(e.p.z<Mu.z+ge&&e.p.y<Mu.h&&this.bump(0,0,1,Mu.z+ge-e.p.z,.45,"wall"),this.tyre){let s=this.tyre,r=e.p.x-s.x,a=e.p.y-s.y,o=Math.hypot(r,a)||1e-6,l=r-r/o*li.r,c=a-a/o*li.r,h=Math.hypot(l,c,e.p.z)||1e-6,d=ge*.8+li.t;if(h<d){let u=e.v.z;this.bump(l/h,c/h,e.p.z/h,d-h,.45,"tyre"),u<-1&&(s.hits++,s.push=Ft(u*.13,-3.2,0),this.tell({kind:"tyre"}))}}for(let s of this.goats){let r=Math.sin(s.yaw),a=Math.cos(s.yaw),o=Ft((e.p.x-s.at.x)*r+(e.p.z-s.at.z)*a,-.3,.42),l=e.p.x-s.at.x-r*o,c=e.p.y-(o>.3?.78:.6),h=e.p.z-s.at.z-a*o,d=Math.hypot(l,c,h),u=ge+.17;d<u&&(this.bump(l/d,c/d,h/d,u-d,.4,"block"),s.hop||(s.hop=.62,this.tell({kind:"goat"})),this.lose("goat"))}for(let s of this.bodies){if(s.kind!=="foe"&&s.kind!=="keeper")continue;if(s.kind==="keeper"){this.phase==="fly"&&!this.scored&&this.save(s);continue}let r=e.p.x-s.at.x,a=e.p.z-s.at.z,o=Math.hypot(r,a),l=.21*s.size+ge,c=e.p.y-s.at.y;o<l&&c>0&&c<1.62*s.size&&(this.bump(r/(o||1),.12,a/(o||1),l-o,.34,"block"),this.phase==="fly"&&(this.tell({kind:"block",n:s.n}),this.lose("blocked")))}}bump(t,e,n,s,r,a){let o=this.ball,l=o.v.x*t+o.v.y*e+o.v.z*n;o.mode="free",o.p.x+=t*s,o.p.y+=e*s,o.p.z+=n*s,!(l>=0)&&(o.v.x-=(1+r)*l*t,o.v.y-=(1+r)*l*e,o.v.z-=(1+r)*l*n,a==="block"&&o.v.multiplyScalar(.72),a==="post"&&(this.hitPost=!0,this.tell({kind:"post"})))}netting(t){let e=this.ball,n=Xe;if(!this.scored||e.p.z>0)return;let s=(l,c,h,d)=>{if(d<=0)return;let u=e.v.x*l+e.v.y*c+e.v.z*h,m=620*d-30*u;e.v.x+=l*m*t,e.v.y+=c*m*t,e.v.z+=h*m*t;let f=Math.exp(-t*7);e.v.multiplyScalar(f)},r=Math.hypot(n.h,n.d),a=-n.d/r,o=n.h/r;s(0,a,o,-(e.p.z*o+(e.p.y-n.h)*a)+.04),s(-1,0,0,e.p.x+ge-n.w/2),s(1,0,0,-e.p.x+ge-n.w/2)}judge(t){let e=this.ball,n=Xe,s=Math.hypot(e.v.x,e.v.z);if(t.z>0&&e.p.z<=0){let r=t.z/(t.z-e.p.z),a=Ut(t.x,e.p.x,r),o=Ut(t.y,e.p.y,r);if(this.tyre&&Math.hypot(a-this.tyre.x,o-this.tyre.y)<li.r&&(this.tyre.through=!0),Math.abs(a)<n.w/2&&o<n.h){this.goal(a,o);return}this.lose(this.hitPost?"post":o>=n.h&&Math.abs(a)<n.w/2+.6?"over":"wide");return}e.mode==="free"&&this.t>.3&&(Math.abs(e.p.x)>13||e.p.z>36?this.lose(this.hitPost?"post":"lost"):s<.7&&e.p.y<.3?this.lose(this.hitPost?"post":"short"):this.t>5&&this.lose("lost"))}goal(t,e){this.scored=!0,this.phase="after",this.t=0;let n=this.shot??this.path,s={goal:!0,bend:Math.abs(n.bend)>1.05,corner:Math.abs(t)>Xe.w/2-.85&&e>Xe.h-.85,first:!0,post:this.hitPost,tyre:!!this.tyre?.through};this.ball.mode==="path"&&(Ra(this.path,Math.min(1,this.s),this.ball.v),this.ball.mode="free");for(let r of this.bodies)this.set(r,r.kind==="me"||r.kind==="mate"?"joy":r.dive?r.state:"sorry");this.tell({kind:"goal",caps:this.level.aims.map(r=>s[r])})}cheer(){this.scored=!0,this.phase="after",this.t=0;for(let t of this.bodies)this.set(t,t.kind==="me"||t.kind==="mate"?"joy":"sorry")}lose(t){if(!(this.phase!=="fly"&&!(t==="stolen"&&this.phase==="aim"))){this.phase="after",this.t=0,this.ball.mode==="path"&&(Ra(this.path,Math.min(1,this.s),this.ball.v),this.ball.mode="free"),this.set(this.me,"sorry");for(let e of this.mates())this.set(e,"sorry");this.tell({kind:"miss",why:t})}}receive(t){let e=this.ball,n=this.me;this.passes++,e.mode="still",e.v.set(0,0,0),this.path=null,this.phase="aim",this.t=0,n.kind="mate",n.to=null,n.home.copy(n.at),this.set(n,"stand");let s=n.n;t.kind="me",this.me=t,this.set(t,"stand"),t.to=null,e.p.set(t.at.x,ge,t.at.z);let r=Yn.set(-e.p.x,0,-e.p.z).normalize();e.p.addScaledVector(r,.72),e.p.x-=r.z*.12,e.p.z+=r.x*.12;for(let a of this.bodies)a.kind==="foe"&&(a.jump=null,a.state==="block"&&this.set(a,"ready"),a.to=null,a.home.copy(a.at));this.tell({kind:"received",n:t.n})}move(t,e){t.t+=e;let n=this.ball;if(t.jump){t.jump.t+=e;let s=(t.jump.t-(t.jump.at-.27))/.54;t.at.y=s>0&&s<1?t.jump.h*4*s*(1-s):0,s>=1&&(t.jump=null,t.at.y=0)}if(t.kind==="keeper"){this.keep(t,e);return}if(t.state==="run"&&t.to){let s=Yn.set(t.to.x-t.at.x,0,t.to.z-t.at.z),r=s.length();if(r>.08){t.pace=Ut(t.pace,5.4,1-Math.exp(-e*7));let a=Math.min(r,5.4*e);t.at.addScaledVector(s.normalize(),a),this.face(t,nn.copy(t.at).add(s),1-Math.exp(-e*12))}else t.pace*=Math.exp(-e*9),this.set(t,"stand");return}if(t.kind==="foe"&&t.hunt&&t.state!=="block"&&this.phase!=="after"){this.chase(t,e);return}if(t.kind==="foe"){if(this.face(t,n.p,1-Math.exp(-e*8)),t.state==="block"&&t.to){let s=Yn.set(t.to.x-t.at.x,0,t.to.z-t.at.z),r=s.length();t.t>.24&&r>.02&&t.at.addScaledVector(s.normalize(),Math.min(r,2.1*e))}else if(t.to&&t.state==="ready"&&this.phase!=="after"){let s=.5-.5*Math.cos(this.time*1.25*t.quick+t.seed);t.at.lerpVectors(t.home,t.to,s)}}else t.state==="stand"&&this.phase!=="strike"&&this.face(t,t===this.me?nn.set(0,0,0):n.p,1-Math.exp(-e*6))}chase(t,e){t.hunt=Math.max(0,t.hunt-e),t.to=null;let n=this.ball,s=this.path?.kind==="pass"&&this.phase==="fly"?this.path.b:n.p,r=(t.n%3-1)*.55,a=Yn.set(s.x+r-t.at.x,0,s.z-.5-t.at.z),o=a.length();if(this.phase==="aim"&&Math.hypot(n.p.x-t.at.x,n.p.z-t.at.z)<Su.takes){t.hunt=0,this.set(t,"ready"),n.mode="free",n.v.set((t.at.x-n.p.x)*2.4,1.1,5.2),this.lose("stolen");return}t.pace=Ut(t.pace,Su.pace,1-Math.exp(-e*7)),o>.05&&t.at.addScaledVector(a.normalize(),Math.min(o,t.pace*e)),this.face(t,s,1-Math.exp(-e*12)),!t.hunt||o<=.05?(t.pace=0,this.set(t,"ready")):this.set(t,"run"),t.home.copy(t.at)}keep(t,e){let n=this.ball,s=this.level.keeper;if(t.dive){this.dive(t,e);return}if(this.spring&&this.phase==="fly"&&n.mode==="path"){this.vault(t,e);return}if(this.phase==="aim"||this.phase==="strike"){let p=Ft(n.p.x*.13,-.8,.8);t.at.x=Ut(t.at.x,p,1-Math.exp(-e*3)),this.face(t,n.p,1-Math.exp(-e*6));return}if(this.phase!=="fly"||n.v.z>-1||!this.path||this.path.kind==="pass"){this.face(t,n.p,1-Math.exp(-e*6));return}if(this.t<this.read.at)return;let r=(n.p.z-t.at.z)/-n.v.z;if(r<0)return;let a=n.p.x+n.v.x*r,o=Ft(n.mode==="path"?Je(this.path,Ft(this.s+r/this.path.T),nn).y:n.p.y+n.v.y*r-4.9*r*r,.2,2.25);if(Math.abs(a)>Xe.w/2+.75)return;let l=Math.abs(a-t.at.x),c=Ut(2.2,5,s),h=Math.hypot(l,o-.75*t.size),d=Math.max(0,h-.95*t.size)/c+.2;if(r>d+.1&&l>.2){t.at.x+=Math.sign(a-t.at.x)*Math.min(l,2.5*e),this.set(t,"ready");return}if(r>d+.03)return;let u=new E(t.at.x,.72*t.size,t.at.z),m=new E(Ft(a,-Xe.w/2-.15,Xe.w/2+.15),o,t.at.z-.05),f=m.clone().sub(u),v=f.length();f.normalize(),t.dive={from:u,dir:f,far:Math.min(Math.max(0,v-Pa*t.size),Math.max(0,r-.08)*c+.15),t:0,T:Math.max(.2,r),side:Math.sign(f.x)||1,hands:u.clone()},this.set(t,"dive"),this.tell({kind:"dive"})}get springs(){return!!this.spring&&(this.phase==="after"||this.phase==="fly"&&this.t>this.spring.when-.78)}vault(t,e){let n=this.spring,s=Ke.hop+Ke.plant+Ke.fly,r=Math.min(1,(n.when-Ke.run)/(s+.24)),a=n.when-s*r,o=n.side*(Xe.w/2-.75);if(this.t<a){if(this.t<Ke.run)return;let u=Math.max(e,a-this.t);t.at.x+=(o-t.at.x)*e/u,t.at.z+=(Ke.z-t.at.z)*e/u,this.face(t,this.ball.p,1-Math.exp(-e*6)),this.set(t,"ready");return}let l=new E(n.side*(Xe.w/2-.5*t.size),.72*t.size+Ke.lift,Ke.z),c=new E(Ft(n.x,-Xe.w/2+.1,Xe.w/2-.1),Math.max(n.y,Ke.low),Ke.z),h=c.sub(l),d=h.length();h.normalize(),t.dive={from:l,dir:h,far:Math.max(0,d-Pa*t.size),t:-(Ke.hop+Ke.plant)*r,T:Ke.fly*r,side:-n.side,hands:l.clone(),post:{x:t.at.x,hop:Ke.hop*r,plant:Ke.plant*r,lift:Ke.lift}},this.set(t,"dive"),this.tell({kind:"dive"})}dive(t,e){let n=t.dive,s=n.t,r=n.post?.lift??0;if(n.t+=e,n.post&&n.t<0){let h=Ft((n.t+n.post.plant+n.post.hop)/n.post.hop);t.at.set(Ut(n.post.x,n.from.x,h),r*(h+.35*4*h*(1-h)),n.from.z),n.hands.copy(n.from).addScaledVector(n.dir,Pa*t.size*.45),s<-n.post.plant&&n.t>=-n.post.plant&&this.tell({kind:"spring"});return}let a=Ft(n.t/n.T),o=ue(0,.85,a),l=Pa*t.size*(.45+.55*o),c=n.far*(1-(1-a)**1.7);if(n.hands.copy(n.from).addScaledVector(n.dir,l+c),t.at.set(n.from.x+n.dir.x*c,Math.max(0,r+n.dir.y*c),n.from.z),n.t>n.T){let h=n.t-n.T,d=Math.max(r+n.dir.y*n.far,0)+.02;t.at.y=d-4.9*h*h;let u=-.52*t.size*Math.abs(n.dir.x)**2;t.at.y<u&&(t.at.y=u,s-n.T<Math.sqrt((d-u)/4.9)&&this.tell({kind:"land"})),t.at.x=n.from.x+n.dir.x*n.far+n.dir.x*.5*(1-Math.exp(-h*3.5)),n.hands.y=Math.max(.16,n.hands.y-4.9*h*h),n.hands.x=t.at.x+n.dir.x*Pa*t.size}}save(t){let e=this.ball,n=t.dive;if(Math.abs(e.p.z-t.at.z)>.42)return;let s=n?_p(e.p,nn.copy(n.hands),Yn.copy(n.hands).addScaledVector(n.dir,-.95*t.size)):_p(e.p,nn.set(t.at.x,.1,t.at.z),Yn.set(t.at.x,1.45*t.size,t.at.z)),r=n?e.p.distanceTo(n.hands):9;if(s>ge+.17&&r>ge+.19)return;let a=e.v.length(),o=r<ge+.1&&a<20&&this.rnd()<.55+.4*this.level.keeper;if(o&&n)e.mode="held",e.v.set(0,0,0),this.set(t,"hold");else{let l=Math.sign(e.p.x-t.at.x)||1;e.mode="free",e.v.set(l*(2.4+this.rnd()*2.6),Math.max(1.2,e.p.y*1.4+1.2*this.rnd()),Math.abs(e.v.z)*(.16+.1*this.rnd()))}this.tell({kind:"save",hold:o}),this.lose(n?.post?"spring":"saved")}};function V_(i){if(i.kind!=="shot"||Math.abs(i.bend)<Ke.bend||Math.abs(i.b.x)>Xe.w/2||i.b.y>Xe.h)return null;let t=Math.sign(Je(i,.55,Yn).x-Ut(i.a.x,i.b.x,.55))||1,e=1;for(;e>.5&&Je(i,e,nn).z<Ke.z;)e-=.004;let{x:n,y:s}=Je(i,e,nn);return Math.abs(t*Xe.w*.5-n)<Ke.across?null:{side:t,x:n,y:s,when:e*i.T}}var G_=(i,t)=>{let e=t-i;return e-Math.round(e/(Math.PI*2))*Math.PI*2};function _p(i,t,e){let n=e.clone().sub(t),s=Ft(i.clone().sub(t).dot(n)/(n.lengthSq()||1));return i.distanceTo(t.clone().addScaledVector(n,s))}var bp=12,vr=18,Mp=(i,t)=>({t:i,k:t.kind,to:t.to,b:[t.b.x,t.b.y,t.b.z].map(e=>Math.round(e*1e3)),s:Math.round(t.speed*100),l:btoa(Array.from(t.lat,e=>{let n=Math.round(Ft(e/bp*.5+.5)*65535);return String.fromCharCode(n>>8,n&255)}).join(""))});function Sp(i,t){let e="";try{e=atob(i.l)}catch{}let n=Array.from({length:wn+1},(s,r)=>2*r+1<e.length?((e.charCodeAt(2*r)<<8|e.charCodeAt(2*r+1))/65535-.5)*2*bp:0);return Ei(t,new E(i.b[0]/1e3,i.b[1]/1e3,i.b[2]/1e3),n,i.s/100,i.k,Number(i.to)||0)}var wp=i=>Array.isArray(i)&&i.length<=vr+1&&i.every(Cp)?i:null,Ap=["shot","pass","ground"],Tp=i=>[i.b.x,i.b.y,i.b.z,i.speed,Ap.indexOf(i.kind),...Array.from({length:9},(t,e)=>i.lat[e*4])].map(t=>Math.round(t*1e3)/1e3);function Ep(i,t){if(!Array.isArray(i)||i.length!==14||!i.every(c=>Number.isFinite(c)&&Math.abs(c)<100))return null;let[e,n,s,r,a,...o]=i,l=Array.from({length:wn+1},(c,h)=>{let d=Math.min(7,h>>2),u=h/4-d;return o[d]+(o[d+1]-o[d])*u});return Ei(t,new E(e,n,s),l,Ft(r,5,40),Ap[Math.round(a)]??"shot")}var Rp=i=>Sp(Mp(0,i),i.a),wu=(i,t,e)=>({v:1,play:i.id,caps:t,lines:e.map(n=>Mp(n.at,n.path))}),Cp=i=>!!i&&Number.isFinite(i.t)&&i.t>=0&&i.t<=72e3&&(i.k==="shot"||i.k==="pass"||i.k==="ground")&&Array.isArray(i.b)&&i.b.length===3&&i.b.every(t=>Number.isFinite(t)&&Math.abs(t)<6e4)&&i.s>=500&&i.s<=4e3&&typeof i.l=="string"&&i.l.length<=90;function Pp(i){let t=i,e=en.find(s=>s.id===t?.play);if(!t||t.v!==1||!e||!Array.isArray(t.lines)||!t.lines.length||t.lines.length>vr+1||!t.lines.every(Cp))return null;let n=H_(e,t.lines);return n===null?null:{level:e,caps:Ft(Math.floor(Number(t.caps)||0),0,n),lines:t.lines}}function H_(i,t){let e=null,n=new ci(i,r=>{r.kind==="goal"?e=r.caps.filter(Boolean).length:r.kind==="miss"&&(e??(e=1))});n.script=cc(t);let s=t[t.length-1].t+2400;for(;e===null&&n.ticks<s;)n.step(1/120);return Number.isFinite(n.ball.p.length()+n.me.yaw)?e:null}var cc=i=>i.map(t=>({at:t.t,path:e=>Sp(t,e)}));var Rn=new E,Cn=new E,Ip=new E,hc=new E,hi=new E,Lp={slow:19,quick:28},Ia=class{constructor(t){z(this,"cam",t);z(this,"pts",[]);z(this,"raw",[])}screen(t,e,n){return hc.copy(t).project(this.cam),{x:(hc.x*.5+.5)*e,y:(.5-hc.y*.5)*n}}ray(t,e,n,s){Rn.setFromMatrixPosition(this.cam.matrixWorld),Cn.set(t/n*2-1,1-e/s*2,.5).unproject(this.cam).sub(Rn).normalize()}begin(t,e,n){this.raw=[{x:t,y:e,t:n}],this.pts=[]}move(t,e,n){let s=this.raw[this.raw.length-1];Math.hypot(t-s.x,e-s.y)>=3&&this.raw.push({x:t,y:e,t:n})}hold(t,e,n){let s=this.screen(t.ball.p,e,n),r=this.raw[0];this.pts=this.raw.map(a=>({x:a.x-r.x+s.x,y:a.y-r.y+s.y,t:a.t}))}get length(){let t=0;for(let e=1;e<this.pts.length;e++)t+=Math.hypot(this.pts[e].x-this.pts[e-1].x,this.pts[e].y-this.pts[e-1].y);return t}path(t,e,n){this.hold(t,e,n);let s=this.pts.length;if(s<3||this.length<n*.045)return null;let r=this.pts[s-1],a=Math.max(60,r.t-this.pts[0].t),o=this.length/n/(a/1e3),l=Ut(Lp.slow,Lp.quick,ue(.35,2.3,o)),c="shot",h=-1,d=t.ball.p,u=Math.max(34,n*.05);for(let f of t.passes<vr?t.mates():[]){let v=1e9;for(let p of[.1,.8,1.4]){t.soon(f,.8,Ip);let g=this.screen(Ip.setY(p),e,n),y=this.screen(hc.clone().copy(f.at).setY(p),e,n);v=Math.min(v,Math.hypot(g.x-r.x,g.y-r.y),Math.hypot(y.x-r.x,y.y-r.y)*1.1)}v<u&&(u=v,h=f.n)}if(h>=0){c="pass",l=Ut(11.5,17,ue(.35,2.3,o));let f=t.mates().find(v=>v.n===h);hi.copy(f.at);for(let v=0;v<4;v++)t.soon(f,Math.hypot(hi.x-d.x,hi.z-d.z)/l,hi);hi.y=ge}else{this.ray(r.x,r.y,e,n);let f=-Rn.z/Cn.z,v=Rn.y+Cn.y*f;if(Cn.z<-.01&&v>=ge*.7)hi.set(Rn.x+Cn.x*f,Ft(v,ge,6),0);else{let p=(ge-Rn.y)/Cn.y;if(!(p>0)||(hi.copy(Rn).addScaledVector(Cn,p),c="ground",hi.z>d.z-.6&&Math.abs(hi.x-d.x)<.6))return null}}let m=this.sides(d,hi,l,c,e,n);return Ei(d,hi,m,l,c,h)}sides(t,e,n,s,r,a){let o=e.x-t.x,l=e.z-t.z,c=Math.hypot(o,l),h=o/c,d=l/c,u=c/n,m=s==="shot"?9.8*u*u/8:s==="pass"?Math.min(.16,.016*c):0,f=[[0,0]],v=y=>Ut(t.y,e.y,y)+4*m*y*(1-y);for(let y=1;y<this.pts.length-1;y++){let _=this.pts[y];this.ray(_.x,_.y,r,a);let b=0,T=0,S=Cn.x*h+Cn.z*d;if(S<=.02)continue;T=(c*1.02-((Rn.x-t.x)*h+(Rn.z-t.z)*d))/S;let x=C=>{let N=Rn.x+Cn.x*C-t.x,L=Rn.z+Cn.z*C-t.z;return Rn.y+Cn.y*C-v((N*h+L*d)/c)};if(T<=0||x(T)>0)continue;for(let C=0;C<22;C++){let N=(b+T)/2;x(N)>0?b=N:T=N}let M=Rn.x+Cn.x*T-t.x,P=Rn.z+Cn.z*T-t.z,R=(M*h+P*d)/c;R>f[f.length-1][0]+.004&&R<.995&&f.push([R,-M*d+P*h])}f.push([1,0]);let p=new Float32Array(wn+1),g=0;for(let y=0;y<=wn;y++){let _=y/wn;for(;g<f.length-2&&f[g+1][0]<_;)g++;let[b,T]=f[g],[S,x]=f[g+1];p[y]=Ut(T,x,Ft((_-b)/Math.max(1e-4,S-b)))}for(let y=0;y<7;y++){let _=p.slice();for(let b=1;b<wn;b++)_[b]=p[b-1]*.25+p[b]*.5+p[b+1]*.25;p=_}return p}};var W_=9/19.5,Dp={id:0,name:["",""],ball:[-.25,13.4],mates:[{at:[-2.45,9.2]}],foes:[{at:[-.95,6.6]},{at:[1,7.3]}],keeper:.5,aims:["goal","bend","corner"]};var As={pos:new E(-.9,6.1,32),look:new E(.1,.55,0),fov:29};function Np(i,t=26){let e=new ln(As.fov,W_,.1,100);e.position.copy(As.pos),e.lookAt(As.look),e.updateMatrixWorld();let n=new E(Dp.ball[0],i.a.y,Dp.ball[1]),s=Math.hypot(i.b.x-i.a.x,i.b.z-i.a.z)||1,r=Math.hypot(i.b.x-n.x,i.b.z-n.z),a=[];for(let o=1;o>=0;o-=.05){let l={...i,a:n,lat:i.lat.map(c=>c*r*o/s)};if(a=Array.from({length:t+1},(c,h)=>{let d=Je(l,h/t,new E).project(e);return[(d.x+1)/2,(1-d.y)/2]}),a.every(([c])=>c>.06&&c<.94))break}return a.map(o=>o.map(l=>Math.round(Ft(l)*1e3)))}var uc=(i,t=i.got.length)=>(t+i.k)%2,Ts=i=>i.got.length>=10,La=i=>Ts(i)?null:i.ids[uc(i)],Fp=i=>i.plays[Math.min(4,i.got.length>>1)],Au=(i,t)=>i.got.filter((e,n)=>uc(i,n)===t),yr=(i,t)=>Au(i,t).reduce((e,n)=>e+n,0),Tu=i=>{let[t,e]=[yr(i,0),yr(i,1)];return t===e?null:t>e?0:1},_r=i=>i.k*5*2+i.got.length,Up=i=>{let t=Math.ceil(30-i);return t>10?null:Math.max(0,t)};function X_(i){let t=Array.from({length:13},(e,n)=>2+n);return Array.from({length:5},()=>t.splice(Math.floor(i()*t.length),1)[0]).sort((e,n)=>e-n)}var Op=(i,t,e)=>({k:t,ids:i,plays:X_(e),got:[]}),Eu=(i,t)=>({...i,got:[...i.got,t]});function kp(i,t){let e=i.ids.findIndex(r=>!t.includes(r)),n=t.find(r=>!i.ids.includes(r));if(e<0||!n||Ts(i))return null;let s=[...i.ids];return s[e]=n,{...i,ids:s}}function Bp(i){let t=i,e=(n,s,r)=>Number.isInteger(n)&&n>=s&&n<=r;return!t||!e(t.k,0,1e6)||!Array.isArray(t.ids)||t.ids.length!==2||!t.ids.every(n=>typeof n=="string")||!Array.isArray(t.plays)||t.plays.length!==5||!t.plays.every(n=>e(n,2,14))||!Array.isArray(t.got)||t.got.length>10||!t.got.every(n=>e(n,0,3))?null:{k:t.k,ids:[...t.ids],plays:[...t.plays],got:[...t.got]}}var q_={T:["########","########","#..##..#","...##...","...##...","...##...","...##...","..####..","..####.."],R:["######..","#######.","##...##.","##...##.","######..","#####...","##.###..","##..###.","##...###"],U:["##...##","##...##","##...##","##...##","##...##","##...##","##...##","#######",".#####."],M:["##.....##","###...###","####.####","#########","##.###.##","##..#..##","##.....##","##.....##","##.....##"],N:["##...##","###..##","###..##","####.##","##.####","##..###","##..###","##...##","##...##"],O:["...###...","..#####..",".###.###.","###...###","##..#..##","###...###",".###.###.","..#####..","...###..."],o:["..#####..",".#######.","###...###","##.....##","##.....##","##.....##","###...###",".#######.","..#####.."],G:["..#####.",".#######","###...##","##......","##..####","##..####","###...##",".#######","..#####."],L:["##.....","##.....","##.....","##.....","##.....","##.....","##....#","#######","#######"],A:["...##...","..####..","..####..",".##..##.",".##..##.",".######.","########","##....##","##....##"]};function dc(i){let t=[],e=0;return[...i].forEach((n,s)=>{let r=q_[n];if(!r){e+=3;return}r.forEach((a,o)=>{for(let l=0;l<a.length;){if(a[l]!=="#"){l++;continue}let c=1;for(;a[l+c]==="#";)c++;t.push({x:e+l,y:o,w:c,n:s}),l+=c}}),e+=r[0].length+1}),{cells:t,w:e-1,h:9}}function br(i,t,e,n,s){let r=e*n,a=new Int32Array(r),o=1<<8*s;for(let l=0;l<n;l++){let c=0;for(let h=0;h<e;h++){let d=l*e+h,u=0;for(let m=0;m<s;m++)u|=i[t+m*r+d]<<8*m;c=c+(u&1?-(u+1>>1):u>>1)&o-1,a[h*n+l]=c}}return{got:a,at:t+r*s}}var Ri=(i,t)=>{let e=1<<8*t;for(let n=0;n<i.length;n++)i[n]>=e>>1&&(i[n]-=e);return i};var Da=["kiame","zeca","nayma","edson","beto","luena","nelo","tito","dito","manel"];function Y_(i){let t=new Uint32Array(i,0,1)[0],e=JSON.parse(new TextDecoder().decode(new Uint8Array(i,4,t))),n=4+t,s=new Uint8Array(i),r=(l,c,h)=>{let d=br(s,n,l,c,h);return n=d.at,d.got},a=([l,c,h])=>{let d=new pe,u=Ri(r(l,3,2),2),m=new Uint16Array(r(l,2,2)),f=new Uint16Array(r(c*3,1,2)),v=Ri(r(l,3,1),1),p=new Uint8Array(r(l,4,1)),g=new Uint8Array(r(l,4,1)),y=r(l,1,1),_=r(l,1,1),b=r(l,1,1),T=r(l,3,1),S=h?Array.from({length:4},()=>Ri(r(h,3,1),1)):[],x=new Float32Array(l*3),M=new Int8Array(l*4),P=new Uint8Array(l*4),R=new Uint8Array(l*4);for(let C=0;C<l;C++){for(let N=0;N<3;N++)[x[C*3+N],M[C*4+N]]=[u[C*3+N]/16e3,v[C*3+N]];P.set([y[C],_[C],b[C],0],C*4);for(let N=0;N<3;N++)R[C*4+N]=T[C*3+N]}return d.setAttribute("position",new Bt(x,3)),d.setAttribute("normal",new Bt(M,4,!0)),d.setAttribute("uv",new Bt(m,2,!0)),d.setAttribute("bone",new Bt(p,4)),d.setAttribute("weigh",new Bt(g,4,!0)),d.setAttribute("is",new Bt(P,4)),d.setAttribute("hem",new Bt(R,4,!0)),h&&S.forEach((C,N)=>{let L=new Int8Array(l*4);for(let k=0;k<h;k++)for(let W=0;W<3;W++)L[k*4+W]=C[k*3+W];d.setAttribute(`mood${N}`,new Bt(L,4,!0))}),d.setIndex(new Bt(f,1)),d},o=Object.fromEntries(Object.entries(e.sexes).map(([l,c])=>[l,{joints:c.joints,shapes:c.shapes.map(a)}]));return{bones:e.bones,sexes:o,heads:e.heads.map(l=>({...l,shapes:l.shapes.map(a)}))}}async function zp(i=()=>{}){let t=new vs,e=0,n=(o,l)=>o.then(c=>(i(e+=l),c)),[s,r,a]=await Promise.all([n(fetch("people.bin").then(o=>o.ok?o.arrayBuffer():Promise.reject(new Error(`people.bin: ${o.status}`))),.8),n(t.loadAsync("cloth.webp"),.1),n(t.loadAsync("face.webp"),.1)]);for(let o of[r,a])o.minFilter=mn,o.anisotropy=4;return{...Y_(s),cloth:r,face:a}}var $_=[0,2,4,7,9],Z_=392,fc=class{constructor(){z(this,"c",null);z(this,"out");z(this,"air");z(this,"room");z(this,"hiss");z(this,"fly");z(this,"off",!1);z(this,"k",1)}wake(){if(!this.off){if(this.c){let t=this.c;t.state==="suspended"&&t.resume();return}this.build(new AudioContext)}}build(t){this.c=t,this.out=t.createGain(),this.out.gain.value=.85;let e=t.createDynamicsCompressor();e.threshold.value=-12,e.ratio.value=6,e.attack.value=.002,e.release.value=.16,this.air=t.createBiquadFilter(),this.air.type="lowpass",this.air.frequency.value=19e3,this.air.Q.value=.4,this.out.connect(this.air).connect(e).connect(t.destination);let n=t.sampleRate*2;this.hiss=t.createBuffer(1,n,t.sampleRate);let s=this.hiss.getChannelData(0);for(let h=0;h<n;h++)s[h]=Math.random()*2-1;let r=t.createBuffer(2,t.sampleRate*.9,t.sampleRate);for(let h=0;h<2;h++){let d=r.getChannelData(h);for(let u=0;u<d.length;u++){let m=u/t.sampleRate;d[u]=(Math.random()*2-1)*Math.exp(-m*9)*.5+(Math.abs(m-.061-h*.009)<.0012?.8:0)+(Math.abs(m-.118+h*.007)<.0012?.45:0)}}let a=t.createConvolver();a.buffer=r,this.room=t.createGain(),this.room.gain.value=.16,this.room.connect(a).connect(this.air);let o=this.noise(0,1e6),l=t.createBiquadFilter(),c=t.createGain();l.type="bandpass",l.frequency.value=500,l.Q.value=.7,c.gain.value=0,o.connect(l).connect(c).connect(this.out),this.fly={g:c,f:l}}hush(t){let e=this.c;e&&(t?e.suspend():e.resume())}noise(t,e){let n=this.c.createBufferSource();return n.buffer=this.hiss,n.loop=!0,n.start(t,Math.random()),e<1e5&&n.stop(t+e),n}burst(t,e,n,s,r,a,o,l=!0){let c=this.c,h=c.createBiquadFilter(),d=c.createGain();h.type=n,h.frequency.setValueAtTime(s,t),o&&h.frequency.exponentialRampToValueAtTime(o,t+e),h.Q.value=r,d.gain.setValueAtTime(0,t),d.gain.linearRampToValueAtTime(a*this.k,t+.002),d.gain.exponentialRampToValueAtTime(4e-4,t+e),this.noise(t,e+.02).connect(h).connect(d),d.connect(this.out),l&&d.connect(this.room)}tone(t,e,n,s,r,a="sine",o=!1){let l=this.c,c=l.createOscillator(),h=l.createGain();c.type=a,c.frequency.setValueAtTime(n,t),r&&c.frequency.exponentialRampToValueAtTime(r,t+e*.7),h.gain.setValueAtTime(0,t),h.gain.linearRampToValueAtTime(s*this.k,t+.003),h.gain.exponentialRampToValueAtTime(4e-4,t+e),c.connect(h).connect(this.out),o&&h.connect(this.room),c.start(t),c.stop(t+e+.03)}get now(){return this.c.currentTime+.005}breath(t){this.c&&this.air.frequency.setTargetAtTime(t?620:19e3,this.c.currentTime,t?.05:.03)}wind(t){if(!this.c)return;let e=this.c.currentTime,n=Math.min(1,t/28);this.fly.g.gain.setTargetAtTime(n*n*.3,e,.04),this.fly.f.frequency.setTargetAtTime(360+900*n,e,.05)}kick(t){if(!this.c)return;this.k=3.2;let e=this.now;this.tone(e,.2,172+30*t,.85,52),this.burst(e,.05,"bandpass",900+500*t,.8,.8+.5*t),this.burst(e,.014,"highpass",2600,.5,.42),this.burst(e+.01,.16,"lowpass",520,.4,.3),this.k=1}touch(t=.5){if(!this.c)return;this.k=3;let e=this.now;this.tone(e,.11,150,.36*t+.12,70),this.burst(e,.035,"bandpass",760,.9,.5*t+.1),this.k=1}post(){if(!this.c)return;this.k=1.5;let t=this.now;for(let[e,n,s]of[[392,.42,1.1],[1046,.3,.75],[2060,.2,.5],[3390,.11,.3],[5170,.06,.16]])this.tone(t,s,e,n,void 0,"sine",!0);this.burst(t,.03,"bandpass",1700,.8,.7),this.k=1}net(){if(!this.c)return;this.k=2.6;let t=this.now;this.burst(t,.34,"bandpass",5200,.6,.55,1700),this.burst(t+.05,.42,"highpass",3800,.4,.2),this.tone(t,.16,110,.4,60),this.k=1}bleat(){if(!this.c)return;let t=this.c,e=this.now+.05,n=.78,s=t.createOscillator(),r=t.createGain(),a=t.createGain(),o=t.createOscillator(),l=t.createGain();s.type="sawtooth",s.frequency.setValueAtTime(390,e),s.frequency.linearRampToValueAtTime(470,e+.12),s.frequency.linearRampToValueAtTime(345,e+n),o.type="triangle",o.frequency.value=10.5,l.gain.value=.5,a.gain.value=.55,o.connect(l).connect(a.gain),r.gain.setValueAtTime(0,e),r.gain.linearRampToValueAtTime(1.5,e+.05),r.gain.setValueAtTime(1.3,e+n*.7),r.gain.linearRampToValueAtTime(0,e+n);for(let[c,h,d]of[[760,5,1],[1750,7,.75],[2900,8,.4]]){let u=t.createBiquadFilter(),m=t.createGain();u.type="bandpass",u.frequency.value=c,u.Q.value=h,m.gain.value=d,s.connect(u).connect(m).connect(a)}a.connect(r).connect(this.out),r.connect(this.room),s.start(e),o.start(e),s.stop(e+n+.05),o.stop(e+n+.05)}rubber(){if(!this.c)return;this.k=2.4;let t=this.now;this.tone(t,.26,118,.8,64),this.burst(t,.07,"bandpass",520,1.2,.7),this.k=1}slap(){if(!this.c)return;this.k=3.4;let t=this.now;this.burst(t,.06,"bandpass",1250,.7,.95),this.tone(t,.14,140,.5,62),this.k=1}fall(){if(!this.c)return;this.k=3.2;let t=this.now;this.tone(t,.16,92,.45,46),this.burst(t,.2,"lowpass",640,.3,.32),this.k=1}voices(t,e,n,s,r,a,o=.12){let l=this.c,c=this.now;for(let h=0;h<t;h++){let d=c+Math.random()*o,u=.82+Math.random()*.5,m=l.createOscillator(),f=l.createOscillator(),v=l.createGain(),p=l.createGain(),g=l.createGain(),y=e*(.75+Math.random()*.4);m.type="sawtooth",m.frequency.setValueAtTime(n*u,d),m.frequency.linearRampToValueAtTime(s*u,d+y*.35),m.frequency.linearRampToValueAtTime(s*u*.86,d+y),f.frequency.value=5+Math.random()*2,v.gain.value=7,f.connect(v).connect(m.frequency),p.gain.setValueAtTime(0,d),p.gain.linearRampToValueAtTime(a/t,d+.07),p.gain.setValueAtTime(a/t,d+y*.55),p.gain.linearRampToValueAtTime(0,d+y),r.forEach((S,x)=>{let M=l.createBiquadFilter();M.type="bandpass",M.frequency.value=S*(.94+Math.random()*.14),M.Q.value=5+x*2;let P=l.createGain();P.gain.value=[1,.62,.3][x],m.connect(M).connect(P).connect(g)});let _=l.createBiquadFilter();_.type="bandpass",_.frequency.value=2300,_.Q.value=.6;let b=l.createGain();b.gain.value=.05,this.noise(d,y).connect(_).connect(b).connect(g),g.connect(p);let T="createStereoPanner"in l?l.createStereoPanner():null;T?(T.pan.value=Math.random()*1.6-.8,p.connect(T).connect(this.out),T.connect(this.room)):p.connect(this.out),m.start(d),f.start(d),m.stop(d+y+.05),f.stop(d+y+.05)}}oh(){this.c&&this.voices(6,.95,400,268,[560,960,2700],2.1)}claps(t,e){for(let n=0;n<e*26;n++){let s=t+Math.random()*e;this.burst(s,.03+Math.random()*.02,"bandpass",1300+Math.random()*1400,1.4,.18*(1-(s-t)/e)+.03,void 0,!1)}}whistle(t){let e=this.c,n=e.createOscillator(),s=e.createGain();n.frequency.setValueAtTime(1750,t),n.frequency.linearRampToValueAtTime(2700,t+.16),n.frequency.linearRampToValueAtTime(2050,t+.3),n.frequency.linearRampToValueAtTime(3050,t+.62),s.gain.setValueAtTime(0,t),s.gain.linearRampToValueAtTime(.1,t+.05),s.gain.setValueAtTime(.1,t+.5),s.gain.linearRampToValueAtTime(0,t+.66),n.connect(s).connect(this.out),s.connect(this.room),n.start(t),n.stop(t+.7)}tine(t,e,n=1){for(let[s,r,a]of[[1,1,1.3],[2.02,.16,.45],[5.42,.22,.1],[8.9,.07,.05]])this.tone(e,a,t*s,.17*r*n)}note(t){return Z_*2**(Math.floor(t/5)+$_[(t%5+5)%5]/12)}drum(t,e,n=1){e==="low"?(this.tone(t,.24,132,.6*n,47),this.burst(t,.02,"lowpass",900,.4,.22*n,void 0,!1)):e==="mid"?(this.tone(t,.16,240,.32*n,150),this.burst(t,.03,"bandpass",1100,.8,.26*n,void 0,!1)):e==="rim"?this.burst(t,.035,"bandpass",2300,2.2,.36*n):this.burst(t,.04,"highpass",6800,.4,.09*n,void 0,!1)}goal(){if(!this.c)return;let t=this.now;this.voices(9,1.9,380,560,[620,1850,2900],2.4),this.whistle(t+.35),this.whistle(t+1.15),this.claps(t+.1,3);let e=60/138/4,n=[0,3,6,8,11,14],s=[4,7,10,12,15],r=[2,5,10,13];for(let a=0;a<3;a++)for(let o=0;o<16;o++){let l=t+.42+(a*16+o)*e,c=a===2?1-o/18:1;n.includes(o)&&this.drum(l,"low",c),s.includes(o)&&this.drum(l,"mid",c),r.includes(o)&&this.drum(l,"rim",c),this.drum(l,"shake",c*(o%2?.7:1.2))}[5,7,9,7,10,9,7,5,9,10,12,10,14,12,10,12].forEach((a,o)=>{let l=t+.42+o*3*e*(o%2,1);this.tine(this.note(a),l,.85),o%4===0&&this.tine(this.note(a-5),l,.5)})}cap(t,e){if(!this.c)return;let n=this.now;if(!e){this.burst(n,.05,"bandpass",900,1.2,.9),this.tone(n,.07,210,.16,150);return}this.k=1.9;for(let[s,r,a]of[[2140,.12,.3],[3480,.08,.2],[5390,.05,.13]])this.tone(n,a,s*(1+t*.05),r,void 0,"sine",!0);this.burst(n,.02,"highpass",4200,.6,.2),this.tine(this.note([5,7,10][t]),n,.9),this.k=1}tick(){this.c&&this.tine(this.note(5),this.now,.8)}};function Vp(i){let t=new Uint32Array(i,0,1)[0],e=JSON.parse(new TextDecoder().decode(new Uint8Array(i,4,t))),n=new Uint8Array(i),s=4+t,r=(a,o,l)=>{let c=br(n,s,a,o,l);return s=c.at,c.got};return Object.fromEntries(Object.entries(e).map(([a,[o,l]])=>{let c=new Uint16Array(r(l*3,1,2)),h=Ri(r(o,3,2),2),d=Ri(r(o,3,1),1),u=r(o,1,1),m=r(o,1,1),f=new Int8Array(o*4),v=new Uint8Array(o*4);for(let g=0;g<o;g++){for(let y=0;y<3;y++)f[g*4+y]=d[g*3+y];v.set([u[g],m[g]],g*4)}let p=new pe;return p.setAttribute("position",new Bt(Float32Array.from(h,g=>g/4e4),3)),p.setAttribute("normal",new Bt(f,4,!0)),p.setAttribute("kind",new Bt(v,4,!0)),p.setIndex(new Bt(c,1)),[a,p]}))}var Ot=i=>{let[t,e,n]=oc(i);return new Gt().setRGB(t,e,n,on)},Gi=i=>ac(rc(i));function Gp(i){let t=i.dark,e=gp(i.main),n=Math.min(1,Math.max(.12,xp(i.main)/.1)),s=(c,h,d)=>bt(c,h*n,d),r=n<.5||e>268&&e<302,a=(e+180)%360,o=r?Gi("#FFB90F"):bt(.84,.16,a),l=n<.3?t?bt(.95,.01,e):bt(.27,.01,e):s(t?.6:.5,.23,e);return{dark:t,hue:e,main:l,gold:o,ink:s(.2,.06,e),paper:Gi("#FFFCF6"),sky:t?{top:s(.12,.05,e),mid:s(.21,.095,e+4),low:s(.4,.14,e+34),under:s(.3,.1,e+20)}:{top:s(.56,.17,e),mid:s(.74,.125,e+16),low:$t(s(.88,.08,e+60),bt(.92,.085,72),.62),under:bt(.86,.08,62)},disc:t?s(.95,.03,e+30):bt(.985,.055,88),glow:t?s(.62,.12,e+10):bt(.88,.13,72),sun:t?bt(.95,.05,82):bt(.92,.1,68),sunPower:t?2.5:3.3,above:t?$t(s(.46,.13,e),bt(.44,.09,288),.35):$t(s(.74,.12,e+2),bt(.74,.08,292),.55),below:t?s(.22,.05,e+40):bt(.55,.11,42),airPower:t?1.35:1.6,fill:t?bt(.93,.05,84):$t(bt(.95,.05,70),s(.86,.09,e),.45),fillPower:t?1.35:1.15,wall:t?s(.34,.15,e):s(.44,.19,e),rim:t?s(.8,.09,e):bt(.94,.1,74),haze:t?s(.27,.1,e+14):$t(bt(.86,.085,58),s(.8,.1,e+20),.42),earth:t?[bt(.5,.09,42),bt(.42,.085,38),bt(.58,.085,50)]:[bt(.69,.13,50),bt(.6,.135,43),bt(.79,.11,64)],chalk:bt(.93,.02,80),foe:l[0]>.8?bt(.36,.03,40):t?bt(.9,.02,80):Gi("#FFFCF6"),foeTrim:s(.3,.09,e),keeper:o}}var Ru=[bt(.5,.075,48),bt(.44,.07,44),bt(.56,.082,53),bt(.39,.06,42),bt(.62,.085,57)],Hp=[bt(.2,.018,40),bt(.17,.01,300),bt(.24,.03,40)];var Bn={uSun:{value:new E(0,.3,-1)},uRim:{value:new Gt(1,1,1)},uHaze:{value:new Gt(1,1,1)},uHot:{value:new Gt(1,1,1)},uAir:{value:new E(14,95,.9)},uTime:{value:0},uLamps:{value:[new E(-4.85,6.3,-5.5),new E(5.15,6.3,-5.7),new E(-11.05,6.3,14.5),new E(11.15,6.3,15.2)]},uNight:{value:0}};function Wp(i,t){let e=i.clone(),n=i.onBeforeCompile;return e.onBeforeCompile=(s,r)=>{n.call(e,s,r),Object.assign(s.uniforms,t)},e.customProgramCacheKey=i.customProgramCacheKey,e}function sn(i,t={}){let e=new ua(i);return e.onBeforeCompile=n=>{Object.assign(n.uniforms,Bn,t.uniforms),n.vertexShader=`varying vec3 vAt;uniform float uTime;
${t.vertexHead??""}
${n.vertexShader}`.replace("#include <beginnormal_vertex>",`#include <beginnormal_vertex>
${t.before??""}`).replace("#include <begin_vertex>",`#include <begin_vertex>
${t.vertex??""}`).replace("#include <project_vertex>",`#include <project_vertex>
vec4 atW=vec4(transformed,1.);
#ifdef USE_INSTANCING
atW=instanceMatrix*atW;
#endif
vAt=(modelMatrix*atW).xyz;`),n.fragmentShader=`varying vec3 vAt;uniform vec3 uSun,uRim,uHaze,uHot,uAir,uLamps[4];uniform float uTime,uNight;
${t.head??""}
${n.fragmentShader}`.replace("#include <lights_fragment_begin>",t.sunlit||t.open?re.lights_fragment_begin.replace("getShadow( directionalShadowMap",`${t.sunlit??"1."}*getShadow( directionalShadowMap`).replace("getDirectionalLightInfo( directionalLight, directLight );",`getDirectionalLightInfo( directionalLight, directLight );
#if UNROLLED_LOOP_INDEX > 0
directLight.color*=${t.open??"1."};
#endif`):"#include <lights_fragment_begin>").replace("#include <aomap_fragment>",t.open?`reflectedLight.indirectDiffuse*=${t.open};`:"#include <aomap_fragment>").replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
${t.bend??""}`).replace("#include <color_fragment>",`#include <color_fragment>
${t.color??""}`).replace("#include <opaque_fragment>",`
        vec3 eye=normalize(vViewPosition);
        float edge=pow(1.-clamp(dot(normal,eye),0.,1.),2.4);
        vec3 sunV=normalize((viewMatrix*vec4(uSun,0.)).xyz);
        float back=clamp(dot(normal,sunV)*.5+.62,0.,1.)*clamp(.55-dot(eye,sunV)*.75,0.,1.);
        outgoingLight+=uRim*edge*back*${(t.rim??.5).toFixed(3)};
        if(uNight>0.){
          vec3 up_=normalize((vec4(normal,0.)*viewMatrix).xyz);float lamp=0.;
          for(int i=0;i<4;i++){vec3 d=uLamps[i]-vAt;float q=dot(d,d);lamp+=max(dot(up_,d)*inversesqrt(q)*.8+.2,0.)*smoothstep(260.,20.,q)/(1.+q*.035);}
          outgoingLight+=diffuseColor.rgb*vec3(1.,.62,.27)*lamp*uNight*${t.open?`mix(.35,1.,${t.open})`:"1."};
        }
        ${t.light??""}
        #include <opaque_fragment>
        ${t.haze===!1?"":`
        vec3 way=normalize(vAt-cameraPosition);float gone=distance(vAt,cameraPosition);
        float thick=(1.-exp(-max(gone-uAir.x,0.)/uAir.y))*uAir.z*mix(1.,.45,smoothstep(0.,16.,vAt.y));
        float toSun=pow(clamp(dot(way,uSun),0.,1.),7.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uHaze,uHot,toSun),clamp(thick+toSun*.11*smoothstep(4.,30.,gone),0.,1.));`}`)},e.customProgramCacheKey=()=>JSON.stringify([t.rim,t.haze,t.vertexHead,t.vertex,t.head,t.color,t.light,t.sunlit,t.before,t.bend,t.open]),e}var Pn={plaster:0,zinc:1,wood:2,block:3,bark:4,chip:5,leaf:6,none:7};function J_(i){let t=new Uint32Array(i,0,1)[0],e=JSON.parse(new TextDecoder().decode(new Uint8Array(i,4,t))),{points:n,triangles:s}=e,r=new Uint8Array(i),a=4+t,o=(_,b,T)=>{let S=br(r,a,_,b,T);return a=S.at,S.got},l=new Uint32Array(o(s*3,1,3)),c=Ri(o(n,3,2),2),h=o(n,2,2),d=new Uint16Array(o(n,2,2)),u=Ri(o(n,3,1),1),m=new Uint8Array(o(n,1,1)),f=new Uint8Array(o(n,1,1)),v=new Float32Array(n*3),p=new Float32Array(n*2),g=new Int8Array(n*4);for(let _=0;_<n;_++){for(let b=0;b<3;b++)[v[_*3+b],g[_*4+b]]=[c[_*3+b]/800,u[_*3+b]];for(let b=0;b<2;b++)p[_*2+b]=h[_*2+b]/2048}let y=new pe;return y.setAttribute("position",new Bt(v,3)),y.setAttribute("normal",new Bt(g,4,!0)),y.setAttribute("uv",new Bt(p,2)),y.setAttribute("lm",new Bt(d,2,!0)),y.setAttribute("stuff",new Bt(new Float32Array(m),1)),y.setIndex(new Bt(l,1)),{shape:y,tone:f,info:e}}function Xp(i){let t=i.width,e=i.height/t,n=document.createElement("canvas");n.width=t,n.height=i.height;let s=n.getContext("2d",{willReadFrequently:!0});s.drawImage(i,0,0);let r=new fs(new Uint8Array(s.getImageData(0,0,t,t*e).data.buffer),t,t,e);return r.format=Sn,r.type=gn,r.wrapS=r.wrapT=En,r.minFilter=mn,r.magFilter=ze,r.generateMipmaps=!0,r.anisotropy=4,r.colorSpace=ai,r.needsUpdate=!0,r}async function qp(i=()=>{}){let t=new vs,e=0,n=(p,g)=>p.then(y=>(i(e+=g),y)),s=(p,g)=>n(t.loadAsync(`${p}.webp`),g),r=(p,g)=>n(fetch(p).then(y=>y.ok?y.arrayBuffer():Promise.reject(new Error(`${p}: ${y.status}`))),g),[a,o,l,c,h,d,u,m]=await Promise.all([r("street.bin",.35),r("goat.bin",.05),s("stuff-c",.1),s("stuff-n",.1),s("street",.1),s("shade",.1),s("earth-c",.1),s("earth-n",.1)]);h.flipY=d.flipY=!1,h.generateMipmaps=!1,h.minFilter=ze;for(let p of[u,m])p.wrapS=p.wrapT=En,p.minFilter=mn,p.anisotropy=8;let f=Xp(l.image),v=Xp(c.image);return l.dispose(),c.dispose(),{...J_(a),stuff:f,relief:v,light:h,shade:d,earth:u,bumps:m,goat:Vp(o)}}function K_(i){let t=e=>i.dark?$t(e,bt(.2,.05,i.hue),.42):e;return{cream:t(bt(.86,.085,85)),sky:t(bt(.7,.11,232)),rose:t(bt(.73,.13,25)),mint:t(bt(.82,.06,160)),bone:t(bt(.9,.03,80)),lilac:t(bt(.74,.1,300)),wood:t(bt(.52,.07,52)),zinc:t(bt(.75,.016,250)),rust:t(bt(.56,.1,42)),dark:t(bt(.2,.03,i.hue)),pale:t(bt(.92,.02,80)),concrete:t(bt(.74,.02,70)),plinth:t($t(i.main,bt(.4,.08,40),.45)),gold:t(i.gold),main:t(i.main),wall:i.wall,wallfoot:$t(i.wall,i.ink,.45),tyreA:i.dark?$t(i.paper,i.ink,.3):i.paper,tyreB:i.dark?$t(i.gold,i.ink,.35):i.gold,blue:t(bt(.62,.14,240)),white:t(bt(.95,.01,90)),glass:t(bt(.3,.04,250)),black:t(bt(.24,.01,280)),red:t(bt(.58,.19,28)),bark:t(bt(.62,.045,45)),leafA:t(bt(.56,.14,128)),leafB:t(bt(.63,.15,121)),leafC:t(bt(.48,.12,134)),pole:t(bt(.56,.035,60)),wire:i.ink,bench:t($t(i.gold,bt(.5,.1,40),.35)),tankA:t(bt(.58,.14,245)),tankB:t(bt(.32,.02,260))}}var Yp=(i,t,e)=>{let n=i.getAttribute("position").count,s=i.getAttribute("position"),r=new Float32Array(n*2),a=new Uint16Array(n*2).fill(65535),o=new Float32Array(n*3),l=Ot(t);for(let c=0;c<n;c++)r.set([s.getX(c)*.42+40,s.getY(c)*.42+40],c*2),o.set([l.r,l.g,l.b],c*3);return i.setAttribute("uv",new Bt(r,2)),i.setAttribute("lm",new Bt(a,2,!0)),i.setAttribute("stuff",new Bt(new Float32Array(n).fill(e),1)),i.setAttribute("tint",new Bt(o,3)),i},j_=`float s2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(s2(i),s2(i+vec2(1,0)),f.x),mix(s2(i+vec2(0,1)),s2(i+vec2(1,1)),f.x),f.y);}`;function $p(i,t,e){return sn({color:16777215,side:Ee},{rim:.2,uniforms:{uStuff:{value:i.stuff},uRelief:{value:i.relief},uLit:{value:i.light},uOwn:{value:i.info.own.map(n=>new E(...n))},uTo:{value:e},uDust:{value:Ot($t(t.earth[1],t.earth[0],.4))},uSunny:{value:Ot(t.dark?$t(t.haze,Gi("#FFC861"),.4):t.glow)},uLeafy:{value:t.dark?.08:.26}},vertexHead:"attribute vec2 lm;attribute float stuff;attribute vec3 tint;varying vec2 vLm,vMap;varying vec3 vTint,vFlat;flat varying int vStuff;",before:"vLm=lm;vMap=uv;vTint=tint;vFlat=normal;vStuff=int(stuff+.5);",vertex:`if(vStuff==${Pn.leaf}){float k=sin(uTime*1.7+position.x*1.3+position.z*1.9);transformed.x+=k*.035;transformed.y+=.02*sin(uTime*2.3+position.x*3.);}`,head:`precision highp sampler2DArray;uniform sampler2DArray uStuff,uRelief;uniform sampler2D uLit;uniform vec3 uOwn[7];uniform vec3 uTo,uDust,uSunny;uniform float uLeafy;
        varying vec2 vLm,vMap;varying vec3 vTint,vFlat;flat varying int vStuff;float sky_=1.,sun_=1.;vec3 rel_=vec3(0.);${j_}`,color:`
        vec3 li=vLm.x>.995?vec3(.80,.0,.0):texture2D(uLit,vLm).rgb;
        if(vLm.x<=.995)li*=li;
        sky_=li.r*1.3;
        if(vLm.x>.995)sky_=vStuff==${Pn.leaf}?${t.dark?".5":".9"}:.80;
        sun_=vStuff==${Pn.leaf}?.55:clamp(${t.dark?"li.b":"li.g"}/max(dot(normalize(vFlat),uTo)*(gl_FrontFacing?1.:-1.),.06),0.,1.);
        vec3 c=vTint;
        if(vStuff<7){
          vec3 at=vec3(vMap,float(vStuff));
          vec3 e=texture(uStuff,at).rgb;e*=e*3.;
          vec3 r=texture(uRelief,at).rgb;
          float own=r.b;
          rel_=vec3(r.xy*2.-1.,1.);
          if(vStuff==${Pn.leaf}){if(own<.42)discard;c*=e*${t.dark?".62":"1.02"};rel_=vec3(0.);}
          else{
            if(vStuff==${Pn.zinc})own*=smoothstep(.42,.66,sn(vMap*1.1+3.)+.25*sn(vMap*5.));
            vec3 paint_=c*mix(vec3(dot(e,vec3(.3333))),e,.35);
            if(vStuff==${Pn.zinc})paint_=c*(.86+.28*sn(vec2(vMap.x*26.,vMap.y*1.2)))*(.9+.2*sn(vMap*2.3));
            c=mix(paint_,e*uOwn[vStuff],own);
            if(vStuff==${Pn.plaster}){
              // Low on the wall the rain and the ball have taken the plaster off.
              vec3 a2=vec3(vMap*1.25+.37,${Pn.chip}.);
              vec3 r2=texture(uRelief,a2).rgb;
              float worn=smoothstep(.54,.66,sn(vMap*1.7+9.)*.75+.42*smoothstep(1.5,.1,vAt.y));
              float k=r2.b*worn;
              vec3 e2=texture(uStuff,a2).rgb;e2*=e2*3.;
              c=mix(c,e2*uOwn[${Pn.chip}]*1.15,k);
              c*=1.-.35*worn*smoothstep(.0,.5,r2.b)*(1.-r2.b)*2.;
              rel_.xy=mix(rel_.xy*1.6,(r2.xy*2.-1.)*1.3,max(k,worn*.6));
              // Rain runs down from the eaves.
              float run=sn(vec2(vMap.x*17.,vMap.y*.7));
              c*=1.-.20*smoothstep(.55,.9,run)*smoothstep(1.2,3.,vAt.y);
            }
          }
        }else c*=.93+.12*sn(vMap*9.);
        // Red dust climbs up everything that stands here.
        if(vStuff!=${Pn.leaf})c=mix(c,uDust*.9,smoothstep(.75,.0,vAt.y+(sn(vAt.xz*2.+vAt.y*3.)-.5)*.5)*.5);
        diffuseColor.rgb=c;`,bend:`if(vStuff==${Pn.leaf})normal*=faceDirection;
        else if(rel_.z>0.){vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec2 s0=dFdx(vMap),s1=dFdy(vMap);vec3 a=cross(q1,normal),b=cross(normal,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));if(d>0.){float k=inversesqrt(d);normal=normalize(normal+(T*k*rel_.x+B*k*rel_.y)*-.9*(gl_FrontFacing?1.:-1.));}}`,sunlit:"sun_",open:"sky_",light:`if(vStuff==${Pn.leaf})outgoingLight+=diffuseColor.rgb*uSunny*uLeafy*pow(clamp(dot(-eye,sunV)*.5+.5,0.,1.),2.)*1.4;`})}function Zp(i,t,e){let n=new pe,s=K_(t),r=i.info.tones.map(l=>Ot(s[l]??t.paper)),a=new Float32Array(i.tone.length*3);for(let l=0;l<i.tone.length;l++){let c=r[i.tone[l]];a[l*3]=c.r,a[l*3+1]=c.g,a[l*3+2]=c.b}for(let[l,c]of Object.entries(i.shape.attributes))n.setAttribute(l,c);n.setAttribute("tint",new Bt(a,3)),n.setIndex(i.shape.index);let o=new se(n,e);return o.name="town",o.receiveShadow=!0,o.frustumCulled=!1,o}var Et={hy:0,hp:1,hr:2,ht:3,sp:4,sy:5,sr:6,np:7,ny:8,lap:9,lar:10,lae:11,lat:12,rap:13,rar:14,rae:15,rat:16,llp:17,llr:18,llk:19,lla:20,rlp:21,rlr:22,rlk:23,rla:24},Cu=()=>new Float32Array(25),hn=(i,t)=>{for(let e in t)i[Et[e]]=t[e]},Q_=(i,t)=>{for(let e in t)i[Et[e]]+=t[e]},{sin:ye,cos:Na,max:Hi,abs:Fa,PI:Es}=Math;function Mr(i,t,e){let n=ye(t*2.1+e),s=ye(t*.6+e*2.3);i.fill(0),hn(i,{hy:-.012+.006*n,hr:.035*s,sp:.03+.02*n,sr:-.05*s,ny:.12*ye(t*.43+e),np:.02,lap:.1+.03*n,rap:.06-.03*n,lar:.16,rar:.18,lae:.35,rae:.3,llp:.05,rlp:.02,llk:.07+.05*Hi(0,s),rlk:.07+.05*Hi(0,-s),llr:.07-.03*s,rlr:.07+.03*s,lla:-.02,rla:-.02})}function Ua(i,t,e,n=1){let s=ye(t*7.2+e),r=.5+.5*s;i.fill(0),hn(i,{hy:-.11*n-.03*r,hp:.32*n,sp:.16,np:-.34*n,sr:.05*ye(t*3.6+e),lap:.42,rap:.42,lar:.62+.06*s,rar:.62+.06*s,lae:.95,rae:.95,llp:.72*n+.06*r,rlp:.72*n+.06*r,llk:.86*n+.12*r,rlk:.86*n+.12*r,llr:.24,rlr:.24,lla:.18,rla:.18})}function Oa(i,t,e){let n=t*Es*2;i.fill(0);let s=u=>[.12+.2*e+ye(u)*(.42+.5*e),.14+.12*e+(.75+.95*e)*Hi(0,Na(u+.42))**1.35+.16*Hi(0,-Na(u)),-.06-(.24+.3*e)*Hi(0,-ye(u+.35))+.22*Hi(0,ye(u))],[r,a,o]=s(n),[l,c,h]=s(n+Es),d=.42+.62*e;hn(i,{hy:-.03-.045*e+(.018+.034*e)*Fa(Na(n)),hp:.05+.2*e,ht:-.16*ye(n)*(.5+.5*e),hr:.05*Na(n),sp:.05+.05*e,sy:.34*ye(n)*(.4+.6*e),np:-.06-.14*e,ny:-.14*ye(n)*e,lap:.05-ye(n)*d,rap:.05+ye(n)*d,lar:.16+.1*e,rar:.16+.1*e,lae:.5+1*e-.2*ye(n),rae:.5+1*e+.2*ye(n),llp:r,llk:a,lla:o,rlp:l,rlk:c,rla:h,llr:.03,rlr:.03})}function tb(i,t,e){let n=0;for(;n<e.length-2&&t>e[n+1][0];)n++;let[s,r]=e[n],[a,o]=e[n+1],l=ue(s,a,t);for(let c in{...r,...o}){let h=c;i[Et[h]]=Ut(r[h]??0,o[h]??0,l)}}var pc={from:-.36,to:.62};function Jp(i,t,e){i.fill(0);let n=.75+.35*e;tb(i,Ft(t,pc.from,pc.to),[[-.36,{hy:-.02,hp:.1,llp:.1,llk:.2,rlp:.05,rlk:.2,lar:.3,rar:.3,lae:.5,rae:.5,llr:.05,rlr:.05}],[-.2,{hy:-.05,hp:.02,ht:.25,sy:-.2,llp:.75,llk:.55,lla:.15,rlp:-.55,rlk:.9,rla:-.3,lap:1,lar:.8,lae:.5,rap:-.6,rar:.45,rae:.7,np:.2,rlr:.1}],[-.09,{hy:-.09,hp:-.06,ht:.42*n,sy:-.42*n,sr:.1,llp:.22,llk:.42,lla:.2,rlp:-.98*n,rlk:1.6*n,rla:-.45,lap:1.35*n,lar:.95,lae:.35,rap:-.95,rar:.6,rae:.55,np:.34,rlr:.24,llr:-.03}],[0,{hy:-.07,hp:-.12,ht:-.12,sy:.05,sr:.12,llp:-.02,llk:.32,lla:.28,rlp:.42,rlk:.34,rla:-.55,lap:.3,lar:1.15,lae:.4,rap:-.35,rar:.7,rae:.6,np:.42,rlr:.16}],[.13,{hy:.03,hp:-.2,ht:-.5*n,sy:.42*n,sr:.05,llp:-.22,llk:.12,lla:-.3,rlp:1.5*n,rlk:.34,rla:-.4,lap:-.75,lar:.95,lae:.5,rap:.75,rar:.7,rae:.6,np:.1,rlr:-.12}],[.34,{hy:-.03,hp:.05,ht:-.3,sy:.25,llp:-.1,llk:.25,rlp:.75,rlk:.75,rla:0,lap:-.25,lar:.6,lae:.6,rap:.35,rar:.5,rae:.6,np:-.05}],[.62,{hy:-.03,hp:.05,llp:.1,llk:.2,rlp:.12,rlk:.25,lar:.3,rar:.3,lae:.5,rae:.5,llr:.06,rlr:.06}]])}function Kp(i,t){let e=ue(-.3,0,t)*(1-ue(.12,.4,t));i.fill(0),hn(i,{hy:-.05,hp:.08,np:.4,llp:.1,llk:.28,rlp:.1+.5*e,rlk:.25+.2*e,rlr:.1+.25*e,rla:.25*e,lar:.45+.25*e,rar:.45,lae:.6,rae:.6,lap:.2,rap:-.1})}function jp(i,t,e,n){i.fill(0);let s=.6+2.35*t;hn(i,{hp:.05,sp:-.12*t,sr:.1*e*t,np:-.35*t,lap:s,rap:s,lar:.18,rar:.18,lae:.75*(1-t)+.08,rae:.75*(1-t)+.08});let r={p:.95*(1-.4*t),k:1.25*(1-.35*t)},a={p:-.25*t+.05*ye(n*20),k:.35};hn(i,e>0?{llp:r.p,llk:r.k,rlp:a.p,rlk:a.k,rlr:.12}:{rlp:r.p,rlk:r.k,llp:a.p,llk:a.k,llr:.12})}function Qp(i,t){i.fill(0),hn(i,{hy:0,hp:-.05,sp:.1,np:-.1,lap:.55,rap:.55,lar:.05,rar:.05,lae:1.9,rae:1.9,lat:.6,rat:.6,llp:.25*t,llk:.65*t,rlp:-.1*t,rlk:.8*t,lla:-.4*t,rla:-.4*t})}function tm(i,t,e){Oa(i,t,.75),hn(i,{lap:0,rap:0,lar:1.45-e*.5,rar:1.45+e*.5,lae:.12,rae:.12,sr:e*.4,np:-.3,sy:0})}function Pu(i,t,e){let n=(t*2.3+e)%1,s=Hi(0,ye(n*Es)),r=1-s;return i.fill(0),hn(i,{hy:-.13*r*r,hp:.08,np:-.4,lap:2.7+.25*ye(t*17),rap:2.7-.25*ye(t*17),lar:.35,rar:.35,lae:.35*r+.1,rae:.35*r+.1,llp:.62*r,llk:1.05*r+.3*s,rlp:.62*r,rlk:1.05*r+.55*s,lla:.3*r-.5*s,rla:.3*r-.5*s,llr:.12,rlr:.12}),s*.34}function Iu(i,t,e){let n=t*2.25+e,s=n%1,r=Math.floor(n)%2?1:-1,a=ye(s*Es),o=ue(0,.35,s)*(1-ue(.6,1,s));i.fill(0),hn(i,{hy:-.17+.07*a,hp:.22,ht:.32*r*o,hr:.16*r*o,sp:.1+.1*a,sy:-.5*r*o,sr:-.16*r*o,np:-.1+.2*a,ny:.3*r*o});let l={p:.85,k:.35,r:.6},c={p:.75,k:1.15,r:.12},h=r>0?l:c,d=r>0?c:l;hn(i,{llp:Ut(.75,h.p,o),llk:Ut(1.05,h.k,o),llr:Ut(.2,h.r,o),rlp:Ut(.75,d.p,o),rlk:Ut(1.05,d.k,o),rlr:Ut(.2,d.r,o),lla:.2,rla:.2,lap:.9+.7*r*o,rap:.9-.7*r*o,lar:.75+.35*a,rar:.75+.35*a,lae:1.35-.5*o,rae:1.35-.5*o})}function em(i,t){let e=ye(Ft(t)*Es);i.fill(0),hn(i,{hp:.1,sp:.35*e,np:.3*e,lap:Ut(2.6,.9,e),rap:Ut(2.6,.9,e),lar:.3,rar:.3,lae:.2+1.2*e,rae:.2+1.2*e,llp:.2+1.75*e,rlp:.2+1.75*e,llk:.4+1.8*e,rlk:.4+1.8*e})}function Lu(i,t){i.fill(0),hn(i,{hy:-.42,hp:-.18,sp:-.12,np:-.35,lap:1.3+.1*ye(t*9),rap:1.3-.1*ye(t*9),lar:1.15,rar:1.15,lae:.5,rae:.5,llp:.35,rlp:.35,llk:1.95,rlk:1.95,llr:.22,rlr:.22,lla:-.9,rla:-.9})}function nm(i,t,e){Mr(i,t,e),hn(i,{sp:.2,np:.42+.05*ye(t*1.4+e),hp:.06,lap:2.45,rap:2.45,lar:.42,rar:.42,lae:2.15,rae:2.15})}function mc(i,t,e){let n=ye(t*1.7+e),s=ye(t*1.9+e*2);i.fill(0),hn(i,{sp:.16+.02*n,np:-.12,ny:.25*ye(t*.37+e*3),sr:.05*ye(t*.7+e),llp:1.48,rlp:1.48,llk:1.42+.2*n,rlk:1.42-.2*s,llr:.14,rlr:.14,lap:.12,rap:.12,lar:.3,rar:.3,lae:.15,rae:.15})}function im(i,t,e){mc(i,t,e);let n=ye(t*11+e*5);hn(i,{sp:-.02+.06*n,np:-.25,lap:2.75+.25*n,rap:2.75-.25*n,lar:.4,rar:.4,lae:.3-.2*n,rae:.3+.2*n,llk:1.2+.35*n,rlk:1.2-.35*n})}function sm(i,t,e){Mr(i,t,e);let n=ye(t*6.4+e);hn(i,{rap:2.7+.2*n,rar:.26,rae:.3-.14*n,np:-.12,hy:-.03+.03*Fa(n),llk:.12+.1*Fa(n),rlk:.12+.1*Fa(n)})}function gc(i,t,e){let n=ye(t*Es*2),s=Na(t*Es*2);Q_(i,{llr:.17*n*e,rlr:-.17*n*e,llp:.1*s*e,rlp:-.1*s*e,llk:.34*Hi(0,s)*e,rlk:.34*Hi(0,-s)*e,hy:.025*Fa(n)*e,hr:.04*n*e})}var Rs=new E,nb=new E,Nu=Math.PI*2,Sr=(i,t)=>{let e=t-i;return e-Math.round(e/Nu)*Nu},Fu=3,Uu=5,am=Fu+1,om=am+Uu,Du=om+1,rm=i=>i.kind==="keeper"?om:i.kind==="foe"?am-1+i.n:i.n,xc=class{constructor(t,e){z(this,"cast",t);z(this,"seats",e);z(this,"joy",null);z(this,"ph",new Float32Array(16));z(this,"spot",Array.from({length:16},()=>new E));z(this,"onStep",()=>{});z(this,"ball",new E)}hero(){return this.joy?this.cast.all[this.joy.hero].at:null}clear(t){let e=this.hero();e&&t.bodies.forEach((n,s)=>{if(n.kind!=="foe")return;let r=s%2?1:-1;n.at.z>e.z-1.2&&(n.at.z=e.z-1.5-.5*s,n.at.x=Math.min(8,Math.max(-8,e.x+r*(1.3+.55*s))),n.was.copy(n.at),n.jump=null,n.at.y=0)})}place(t){this.joy=null;for(let e of t.bodies)this.spot[rm(e)].copy(e.at);for(let e=0;e<40;e++)this.tick(1/60,t,t.time+3);for(let e of this.cast.all)e.pose.set(e.want)}tick(t,e,n){let s=e.between,r=this.cast.all,a=new Set;this.ball.lerpVectors(e.ball.was,e.ball.p,s),e.scored&&!this.joy&&(this.joy={t:0,style:(e.level.id+e.passes)%3,hero:e.me.n,from:e.me.at.clone(),spin:e.ball.p.x>0?1:-1,fell:!1}),e.scored||(this.joy=null),this.joy&&(this.joy.t+=t);for(let o of e.bodies){let l=rm(o),c=r[l],h=c.want;if(a.add(l),c.mood="calm",c.quick=16,c.size=o.size,Rs.lerpVectors(o.was,o.at,s),this.joy&&o.state==="joy"){this.celebrate(c,l,t,n),this.watch(c,.2);continue}let d=Math.hypot(Rs.x-this.spot[l].x,Rs.z-this.spot[l].z),u=d<1?d/Math.max(t,1e-4):0;this.spot[l].copy(Rs),c.at.copy(Rs),c.yaw+=Sr(c.yaw,o.yaw)*(1-Math.exp(-t*22)),c.roll=kn(c.roll,0,9,t),c.flip=0;let m=this.ph[l];this.ph[l]+=Math.min(u,7)*t/Ut(1.05,2.15,Ft(u/5.5)),u>2&&Math.floor(this.ph[l]*2)!==Math.floor(m*2)&&this.onStep(c.foot,u/6),this.pose(o,c,h,e,n,u,l),o.state!=="strike"&&this.watch(c,o.kind==="keeper"?.8:1)}for(let o=0;o<Du;o++)a.has(o)||(r[o].at.y=-40);this.crowd(e,n)}pose(t,e,n,s,r,a,o){if(t.kind==="keeper"){if(t.dive){let l=t.dive,c=ue(0,.8,Ft((l.t+.01)/Math.min(l.T,.45))),h=Math.atan2(Math.abs(l.dir.x),Math.max(.12,l.dir.y+.1));if(jp(n,c,l.side,l.t),e.quick=26,e.roll=-l.side*h*c*(t.at.y<0?1.04:1),l.post){let d=ue(-l.post.plant-l.post.hop,-l.post.plant,l.t)*(1-ue(-.02,.13,l.t));e.roll=-l.side*1.42*ue(-l.post.plant-l.post.hop,-l.post.plant*.8,l.t),n[Et.llp]=Ut(n[Et.llp],1.5,d),n[Et.rlp]=Ut(n[Et.rlp],1.5,d),n[Et.llk]=Ut(n[Et.llk],1.75,d),n[Et.rlk]=Ut(n[Et.rlk],1.75,d),n[Et.llr]=n[Et.rlr]=.1,l.t>.05&&l.t<l.T&&(n[Et.llp]=n[Et.rlp]=n[Et.llk]=n[Et.rlk]=.06)}e.mood="shout",t.state==="hold"&&(n[Et.lae]=n[Et.rae]=.7,n[Et.lat]=n[Et.rat]=.5);return}Ua(n,r,t.seed,s.phase==="fly"?1.25:1.02),a>.15&&gc(n,this.ph[o]*1.6,Ft(a));return}switch(t.state){case"strike":case"follow":{let l=t.t-.36;l<pc.to?(Jp(n,l,s.path?Ft((s.path.speed-12)/14):.6),e.quick=46):(Ua(n,r,t.seed,.45),e.quick=9),e.mood=l>-.15&&l<.3?"shout":"calm";return}case"run":Oa(n,this.ph[o],Ft(a/5.4)),e.quick=24;return;case"ready":Ua(n,r,t.seed,.82),a>.15&&(gc(n,this.ph[o]*1.5,Ft(a)),e.quick=24);return;case"block":{let l=t.jump?ue(-.2,.14,t.jump.t-(t.jump.at-.27)):.25;Qp(n,l),e.quick=22,e.blink=Math.min(e.blink,t.t>.2&&t.t<1.4?-.02:e.blink),e.mood="sad",a>.3&&gc(n,this.ph[o]*1.5,1);return}case"sorry":nm(n,r,t.seed),e.quick=8,e.mood="sad";return;default:if(a>.5){Oa(n,this.ph[o],Ft(a/5.4)),e.quick=24;return}if(t.kind==="mate"&&s.phase==="aim"){sm(n,r,t.seed),e.mood="shout";return}if(t.kind==="me"&&s.passes&&s.t<.4&&s.phase==="aim"){Kp(n,s.t-.12),e.quick=24;return}if(t.kind==="me"){Ua(n,r*.62,t.seed,.34),n[Et.lar]=n[Et.rar]=.34,n[Et.lae]=n[Et.rae]=.62,n[Et.lap]=.16,n[Et.rap]=.24,n[Et.llp]+=.22,n[Et.llk]+=.12,n[Et.rlp]-=.2,e.mood="happy";return}Mr(n,r,t.seed)}}watch(t,e){let n=this.ball.x-t.at.x,s=this.ball.z-t.at.z,r=Math.hypot(n,s);if(r<.3)return;let a=Ft(Sr(t.yaw+t.want[Et.sy]+t.want[Et.ht],Math.atan2(n,s)),-1.05,1.05)*e,o=Ft(Math.atan2(t.at.y+1.35-this.ball.y,r),-.5,.62)*e;t.want[Et.ny]=a,t.want[Et.np]=Ut(t.want[Et.np],o-t.want[Et.sp]-t.want[Et.hp],.75*e)}crowd(t,e){let n=this.cast.all,s=t.phase==="fly"&&t.path?.kind!=="pass";this.seats.forEach((r,a)=>{let o=n[Du+a];o&&(o.at.set(r.x,r.y-this.cast.tall(Du+a)*o.size+.09,r.z),o.yaw=r.yaw,o.quick=12,t.scored?(im(o.want,e,a),o.mood="shout"):t.phase==="after"?(mc(o.want,e,a),a%2&&(o.want[Et.lap]=o.want[Et.rap]=2.4,o.want[Et.lae]=o.want[Et.rae]=2.1),o.mood="sad"):(mc(o.want,e,a),s?(o.want[Et.sp]=.42,o.mood="shout"):o.mood=a%3?"happy":"calm"),this.watch(o,.9))})}celebrate(t,e,n,s){let r=this.joy,a=t.want,o=e===r.hero;t.mood="shout",t.quick=18,t.roll=kn(t.roll,0,9,n);let l=this.cast.all[r.hero];if(!o){let d=e%2?1:-1,u=l.at.x+d*1.12,m=l.at.z-.28-.22*(e%3),f=u-t.at.x,v=m-t.at.z,p=Math.hypot(f,v);if(p>.35){let g=Math.min(6.2,2+p*2.6);t.at.x+=f/p*Math.min(p,g*n),t.at.z+=v/p*Math.min(p,g*n),t.at.y=0,t.yaw+=Sr(t.yaw,Math.atan2(f,v))*(1-Math.exp(-n*10)),this.ph[e]+=g*n/2.1,Oa(a,this.ph[e],Ft(g/6)),a[Et.lap]=a[Et.rap]=2.3,a[Et.lae]=a[Et.rae]=.4,t.quick=24}else t.at.y=Pu(a,s,e*.37),t.yaw+=Sr(t.yaw,Math.atan2(l.at.x-t.at.x,l.at.z+1.6-t.at.z))*(1-Math.exp(-n*6));return}let c=1.15,h=r.t-c;if(h<0){let d=Math.atan2(-r.from.x*.22+r.spin*1.1*Math.cos(r.t*2.1),3.4),u=5.4*ue(0,.35,r.t);t.yaw+=Sr(t.yaw,d)*(1-Math.exp(-n*7)),t.at.x+=Math.sin(t.yaw)*u*n,t.at.z+=Math.cos(t.yaw)*u*n,t.at.y=0;let m=this.ph[e];this.ph[e]+=u*n/2.1,Math.floor(this.ph[e]*2)!==Math.floor(m*2)&&this.onStep(t.foot,1);let f=Math.sin(r.t*4.2)*.8;tm(a,this.ph[e],f),t.roll=-f*.16,t.quick=24;return}if(t.yaw+=Sr(t.yaw,0)*(1-Math.exp(-n*5)),r.style===0){let d=5.2*Math.max(0,1-h/.85);t.at.x+=Math.sin(t.yaw)*d*n,t.at.z+=Math.cos(t.yaw)*d*n,d>.6&&this.onStep(Rs.copy(t.at).setY(.05),1.5*(d/5)),h<2.6?(Lu(a,s),t.at.y=0,t.quick=15):t.at.y=Pu(a,s,0)}else if(r.style===1){let u=Ft(h/.74);h<.74?(t.at.z+=Math.cos(t.yaw)*3.1*n,t.at.x+=Math.sin(t.yaw)*3.1*n,t.at.y=1.02*4*u*(1-u),t.flip=ue(.04,.96,u)*Nu,em(a,u),t.quick=26):(t.flip=0,r.fell||(r.fell=!0,this.onStep(Rs.copy(t.at).setY(.05),2.4)),h<1.3?(t.at.y=0,Lu(a,s),a[Et.hy]=-.16,a[Et.llp]=a[Et.rlp]=.75,a[Et.llk]=a[Et.rlk]=1.2,a[Et.lla]=a[Et.rla]=.35):(t.at.y=0,Iu(a,s,0)))}else t.at.y=0,Iu(a,s,0)}};var Cs={x:16,z0:-9,z:40},ib="varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",vc=class{constructor(t){z(this,"gl",t);z(this,"scene",new ps);z(this,"cam",new ys);z(this,"quad",new se(new We(2,2)));z(this,"made",[]);this.quad.frustumCulled=!1,this.scene.add(this.quad)}target(t,e,n=!1,s=0){let r=new bn(t,e,{depthBuffer:!1,samples:s,generateMipmaps:n,minFilter:n?mn:ze,magFilter:ze});return n&&(r.texture.anisotropy=Math.min(8,this.gl.capabilities.getMaxAnisotropy())),this.made.push(r),r}paint(t,e,n){let s=new Ve({vertexShader:ib,fragmentShader:e,uniforms:n,depthTest:!1,depthWrite:!1,blending:zi});this.quad.material=s,this.draw(t,this.scene),s.dispose()}draw(t,e){let n=this.gl,s=n.getRenderTarget();n.setRenderTarget(t),n.render(e,this.cam),n.setRenderTarget(s)}done(t){for(let e of this.made)t.includes(e)||e.dispose();this.quad.geometry.dispose()}};var ka=(i=0,t=0,e=0,n=0,s=1,r=1,a=1,o=0,l=0)=>new jt().compose(new E(i,t,e),new Be().setFromEuler(new He().rotation.set(o,n,l)),new E(s,r,a)),wr=`float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n2(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.1;a*=.5;}return r;}`,za={w:5,h:2.1,d:1.7,r:.055},Ou={w:21,l:34},yc={z:-4.6,h:1.25},_c=class{constructor(t,e){z(this,"street",e);z(this,"group",new Qe);z(this,"sun",new E);z(this,"light",new E);z(this,"seats",[]);z(this,"clouds",{value:null});z(this,"earth",{value:null});z(this,"kept",[]);this.sun.set(...t.dark?[.1,.335,-1]:[-.115,.185,-1]).normalize(),this.light.set(...t.dark?[.34,.8,-.5]:[-.3,.44,-.9]).normalize(),Bn.uSun.value.copy(this.sun),Bn.uAir.value.set(t.dark?26:27,t.dark?130:165,t.dark?.7:.78),Bn.uRim.value.copy(Ot(t.rim)),Bn.uHaze.value.copy(Ot(t.haze)),Bn.uHot.value.copy(Ot(t.dark?t.haze:t.glow)),Bn.uNight.value=t.dark?5:0,this.sky(t),this.ground(t),this.town(t,e),this.far(t),this.bits(t)}sky(t){let e=new Bi(400,32,24),n=t.sky,s=new Ve({side:cn,depthWrite:!1,fog:!1,uniforms:{...Bn,clouds:this.clouds,top:{value:Ot(n.top)},mid:{value:Ot(n.mid)},low:{value:Ot(n.low)},under:{value:Ot(n.under)},disc:{value:Ot(t.disc)},glow:{value:Ot(t.glow)},dark:{value:t.dark?1:0},sunAt:{value:this.sun},lit:{value:Ot(t.dark?$t(n.mid,n.low,.45):Gi("#FFF6EA"))},dim:{value:Ot(t.dark?$t(n.top,n.mid,.7):$t(n.mid,n.low,.35))}},vertexShader:"varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}",fragmentShader:`varying vec3 d;uniform vec3 top,mid,low,under,disc,glow,sunAt,lit,dim;uniform float dark,uTime;uniform sampler2D clouds;${wr}
        void main(){vec3 v=normalize(d);float h=v.y;vec3 c=mix(low,mid,smoothstep(.0,.24,h));c=mix(c,top,smoothstep(.16,.62,h));c=mix(c,under,smoothstep(.0,-.08,h));
        float s=max(dot(v,sunAt),0.);c+=glow*(pow(s,9.)*.24+pow(s,60.)*.34)*mix(1.,.55,dark);
        vec4 cl=texture2D(clouds,vec2(atan(v.x,-v.z)*.15915494+.5+uTime*.0004,sqrt(clamp(h,0.,.9)/.9)));float a=cl.r*step(0.,h);c=mix(c,mix(dim,lit,cl.g)+glow*pow(s,5.)*.30,a*mix(.82,.6,dark));
        if(dark>.5){vec2 g=vec2(atan(v.x,-v.z),v.y)*92.;vec2 i=floor(g);float r=h2(i);vec2 o=fract(g)-.5-(vec2(h2(i+3.),h2(i+7.))-.5)*.7;c+=step(r,.16)*exp(-dot(o,o)*110.)*(.35+.65*h2(i+5.))*(.75+.25*sin(uTime*2.+r*90.))*(1.-a)*smoothstep(.02,.3,h);}
        float r=mix(.052,.034,dark);float e=acos(clamp(dot(v,sunAt),-1.,1.));float mare=0.;if(dark>.5&&e<r+.004)mare=smoothstep(.45,.7,f2((v.xy-sunAt.xy)*64.+4.))*.16;c=mix(c,disc*(1.-mare),smoothstep(r+.0022,r-.0012,e)*(1.-a*.55));
        gl_FragColor=vec4(c,1.);#include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;}`.replace("#include",`
#include`)}),r=new se(e,s);if(r.frustumCulled=!1,r.renderOrder=1,this.group.add(r),!t.dark){let a=new se(new We(150,150),new Ve({transparent:!0,depthWrite:!1,depthTest:!1,blending:bs,uniforms:{c:{value:Ot(t.glow)}},vertexShader:"varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec2 u;uniform vec3 c;void main(){float r=length(u);float a=pow(max(1.-r,0.),2.8)*.27;gl_FragColor=vec4(c*a,a);}"}));a.position.copy(this.sun).multiplyScalar(170),a.lookAt(0,0,20),a.renderOrder=60,a.name="spill",this.group.add(a)}}ground(t){let e=new We(150,130,1,1).rotateX(-Math.PI/2).translate(0,0,10),n=sn({color:16777215},{rim:0,uniforms:{earth:this.earth,plain:{value:Ot($t(t.earth[0],t.earth[1],.4))},grain:{value:this.street.earth},bumps:{value:this.street.bumps}},sunlit:"still",head:`uniform sampler2D earth,grain,bumps;uniform vec3 plain;float still=1.;vec2 rise=vec2(0.);${wr}`,color:`vec2 p=vAt.xz;vec2 q=vec2(p.x/${(Cs.x*2).toFixed(1)}+.5,(p.y-(${Cs.z0.toFixed(1)}))/${Cs.z.toFixed(1)});vec4 e=texture2D(earth,q);vec2 o=abs(q-.5);float inn=smoothstep(.5,.47,max(o.x,o.y));
        float far0=clamp(distance(vAt,cameraPosition)/34.,0.,1.);
        still=mix(1.,1.-e.a,inn);
        vec2 p1=p*.29,p2=mat2(.8,.6,-.6,.8)*p*.117+.31;
        vec3 a=texture2D(grain,p1).rgb,b=texture2D(grain,p2).rgb;
        float beaten=a.r*a.r*b.r*b.r*9.,loose=mix(a.g*a.g,b.g*b.g,.4)*3.;
        float out0=smoothstep(8.6,12.4,abs(p.x)+n2(p*.7)*2.4)+smoothstep(-1.4,-3.4,p.y+n2(p*.9)*1.4);
        float rough=clamp(out0+smoothstep(.55,.75,n2(p*.31+4.)*.8+n2(p*1.9)*.25)*.55,0.,1.);
        float d=mix(beaten,loose,rough);
        diffuseColor.rgb=mix(plain,e.rgb*e.rgb,inn)*mix(1.,clamp(d,.25,2.2),.78-.30*far0)*(1.+(n2(p*23.)-.5)*.10*(1.-far0));
        vec3 r1=texture2D(bumps,p1).rgb*2.-1.,r2=texture2D(bumps,p2).rgb*2.-1.;
        rise=mix(r1.xy+r2.xy*.8,vec2(r1.z,r2.z)*1.1,rough)*(1.-far0*.6);`,bend:"normal=normalize((viewMatrix*vec4(normalize(vec3(rise.x*.75,1.,rise.y*.75)),0.)).xyz);"}),s=new se(e,n);s.receiveShadow=!0,s.name="ground",this.group.add(s)}bake(t,e){let n=new vc(t),[s,r,a]=e.earth.map(Ot),o=n.target(2048,512),l=this.light.y,c=n.target(2048,2048,!0);o.texture.wrapS=En,n.paint(o,`varying vec2 u;uniform vec3 sunAt;${wr}void main(){float h=.9*u.y*u.y,az=(u.x-.5)*6.2831853,c=sqrt(1.-h*h);vec3 v=vec3(sin(az)*c,h,-cos(az)*c);
      vec2 q=v.xz/max(h+.16,.05);float k=f2(q*vec2(.62,1.7)+vec2(0.,3.));float k2=f2(q*vec2(1.5,4.4)+vec2(0.,9.));float a=smoothstep(.50,.72,k*.74+k2*.30)*smoothstep(.03,.16,h)*(1.-smoothstep(.5,.85,h));
      float l=clamp((k-f2(q*vec2(.62,1.7)+vec2(0.,3.)+vec2(sunAt.x,-.6)*.17))*4.2+.55,0.,1.);gl_FragColor=vec4(a,l,0.,1.);}`,{sunAt:{value:this.sun}}),n.paint(c,`varying vec2 u;uniform vec3 ea,eb,ec,ch;uniform sampler2D dark;uniform float tall;${wr}
      float line(float d,float w,vec2 p){float e=.022;return smoothstep(w+e,w-e*.4,abs(d+(n2(p*3.1)-.5)*.05))*smoothstep(.18,.62,n2(p*1.7+5.)*.6+n2(p*9.)*.45);}
      void main(){vec2 p=vec2((u.x-.5)*${(Cs.x*2).toFixed(1)},${Cs.z0.toFixed(1)}+u.y*${Cs.z.toFixed(1)});float n=f2(p*.23+2.),n1=f2(p*1.3);
        vec3 e=mix(ea,eb,smoothstep(.38,.72,n));e=mix(e,ec,smoothstep(.46,.78,n1)*.62);
        // Worn pale where they run most: in front of the goal and down the middle.
        float worn=exp(-pow(p.x/5.5,2.))*exp(-pow((p.y-3.)/6.,2.))+.55*exp(-pow(p.x/7.,2.))*smoothstep(-2.,8.,p.y);e=mix(e,ec*1.05,worn*.42*(.55+.7*n1));
        // Marks of feet and of a bicycle that crossed it.
        float tr=min(abs(p.x-6.+sin(p.y*.21)*1.6),abs(p.x-6.55+sin(p.y*.21+.12)*1.6));e*=1.-.15*smoothstep(.07,.02,tr)*smoothstep(.3,.6,n2(vec2(p.y*7.,1.)));vec2 fp=floor(p*2.6);vec2 fo=fract(p*2.6)-.5-(vec2(h2(fp+1.),h2(fp+8.))-.5)*.6;float fa=h2(fp+4.)*6.28;fo=mat2(cos(fa),-sin(fa),sin(fa),cos(fa))*fo;e*=1.-.09*step(.72,h2(fp))*smoothstep(1.,.5,length(fo*vec2(9.,4.2)));
        float W=${(Ou.w/2).toFixed(1)},L=${Ou.l.toFixed(1)};float in0=step(abs(p.x),W+.06)*step(-.06,p.y);
        float k=line(p.y,.05,p)*step(abs(p.x),W);k=max(k,line(abs(p.x)-W,.05,p)*step(0.,p.y));
        float bx=max(abs(p.x)-5.6,p.y-5.4);k=max(k,line(bx,.05,p)*step(0.,p.y));k=max(k,line(length(p-vec2(0.,L*.62))-3.1,.05,p));k=max(k,line(p.y-L*.62,.05,p)*step(abs(p.x),W));k=max(k,smoothstep(.13,.08,length(p-vec2(0.,8.2)))*.8);
        vec3 li=texture2D(dark,u).rgb;li*=li;e=mix(e,ch,k*.74*in0);e*=mix(.5,1.,clamp(li.r*1.42,0.,1.));gl_FragColor=vec4(sqrt(clamp(e,0.,1.)),1.-clamp(${e.dark?"li.b":"li.g"}/tall,0.,1.));}`,{ea:{value:s},eb:{value:r},ec:{value:a},ch:{value:Ot(e.chalk)},dark:{value:this.street.shade},tall:{value:l}}),this.clouds.value=o.texture,this.earth.value=c.texture,this.kept=[o,c],n.done(this.kept)}gone(){for(let t of this.kept)t.dispose()}town(t,e){let n=$p(e,t,this.light);this.group.add(Zp(e,t,n));let s=[],r=.052,a=25,o=dc("TRUMUNO"),l=.074,c=-8.75,h=yc.z+.136;for(let u of o.cells)s.push({g:new We(u.w*l+.004,l+.004),m:ka(c+(u.x+u.w/2)*l,1-(u.y+.5)*l,h)});for(let u=0;u<36;u++)for(let m=-3;m<=3;m++){let f=3-Math.abs(m),v=-a/2+.5+u*.69+m*r;v>c-.45&&v<c+o.w*l+.4||s.push({g:new We(r*1.02,(2*f+1)*r),m:ka(v,.72,h)})}let d=new se(Yp(Ti(s,!1),t.gold,Pn.plaster),n);this.group.add(d);for(let[u,m]of[[-8.2,.12],[-7.35,-.1],[-5.3,.05],[5.1,-.12],[6,.06],[7.9,-.2]])this.seats.push({x:u,y:yc.h+.07,z:yc.z+.02,yaw:m});t.dark&&this.lamps(),this.washing(t,u=>Ot(t.dark?$t(u,bt(.2,.05,t.hue),.42):u))}lamps(){let t=oi(4);for(let[e,n,s,r,a]of[[-10.6,-10.6,7,4.6,.07],[-3.1,-11.7,6.6,4.6,-.03],[16.8,-12.8,7.2,5,-.12],[-15.6,1.5,7,4.6,1.52],[16.2,9.6,7.4,4.6,-1.55],[16.4,19.2,7.4,4.6,-1.6]]){let o=new se(new We(1.12,.96),new Xn({color:Ot($t(Gi("#FFC861"),Gi("#FF9D4D"),t()))}));o.applyMatrix4(ka(e,0,n,a).multiply(ka(s*.2,1.6,r/2-.17))),this.group.add(o)}for(let[e,n]of[[-6.1,-5.5],[6.4,-5.7],[-12.3,14.5],[12.4,15.2]]){let s=e<0?1:-1,r=new E(e+s*1.25,6.26,n),a=new se(new Bi(.15,14,10),new Xn({color:Ot(bt(.98,.06,88))}));a.position.copy(r),this.group.add(a);let o=new se(new ta(3.6,6.4,28,1,!0).translate(0,-3.2,0),new Ve({transparent:!0,depthWrite:!1,side:Ee,blending:bs,uniforms:{c:{value:Ot(bt(.9,.09,84))}},vertexShader:"varying float y;varying vec3 n,v;void main(){y=-position.y/6.4;vec4 e=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-e.xyz;gl_Position=projectionMatrix*e;}",fragmentShader:"varying float y;varying vec3 n,v;uniform vec3 c;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.6);float a=f*pow(1.-y,1.7)*.30;gl_FragColor=vec4(c*a,a);}"}));o.position.copy(r),o.renderOrder=40,this.group.add(o);let l=new se(new We(4.6,4.6),ab(Ot(bt(.92,.1,84)),.75));l.position.copy(r),l.name="halo",l.renderOrder=41,this.group.add(l)}}washing(t,e){let n=(s,r,a,o,l)=>{let c=[t.paper,t.gold,t.main,bt(.7,.13,25),bt(.75,.09,200)],h=oi(Math.round(s*7+r*3+50)),d=Math.hypot(a-s,o-r),u=[],m=[],f=Math.atan2(-(o-r),a-s),v=M=>l-.28*4*M*(1-M)*.6;for(let M=.4,P=0;M<d-.7;P++){let R=[0,2,0,1,2,0,1][(P+Math.round(Math.abs(s)))%7],C=[.74,.5,1.02][R],N=[.72,.5,.95][R],L=(M+C/2)/d,k=new We(C,N,14,12).translate(0,-N/2,0),W=k.getAttribute("position"),j=h()*6;for(let G=0;G<W.count;G++){let it=W.getX(G)/C,Z=-W.getY(G)/N;W.setZ(G,Math.sin(it*17+j)*.022*(.35+Z)+Math.sin(it*7+j*2+Z*2)*.03*Z),W.setY(G,W.getY(G)-Math.cos(it*Math.PI)*.035*(1-Z))}k.computeVertexNormals(),u.push({g:k,m:ka(Ut(s,a,L),v(L),Ut(r,o,L),f),c:e(c[Math.floor(h()*c.length)])}),m.push(...new Array(k.index?k.index.count:W.count).fill(R)),M+=C+.14}let p=Ti(u),g=p.getAttribute("position").count,y=new Float32Array(g*3),_=new We(1,1,14,12),b=_.toNonIndexed().getAttribute("uv");for(let M=0;M<g;M++)y.set([b.getX(M%b.count),b.getY(M%b.count),m[M]??0],M*3);p.setAttribute("cut",new Bt(y,3));let T=new se(p,sn({vertexColors:!0,side:Ee},{rim:.25,uniforms:{ink:{value:e(t.ink)},gold:{value:e(t.gold)},pale:{value:e(t.paper)}},vertexHead:"attribute vec3 cut;varying vec3 vCut;",vertex:`vCut=cut;float fall=max(0.,${l.toFixed(2)}-position.y);transformed.z+=sin(uTime*2.1+position.x*2.2)*.09*fall+.10*fall;transformed.x+=sin(uTime*1.7+position.z*2.2)*.06*fall;`,head:"varying vec3 vCut;uniform vec3 ink,gold,pale;",color:`vec2 u=vCut.xy;float a=abs(u.x-.5);
              if(vCut.z<.5){
                // Hung by its hem, as a shirt is: the sleeves are below.
                float v=1.-u.y;float body=step(a,.30);float arm=step(v,.98)*step(.62+max(0.,a-.30)*.25,v)*step(v,.95-max(0.,.0));
                float neck=step(length(vec2(a,(v-1.)*.8)),.12);
                if(max(body,arm*step(a,.5)*step(.60+(.5-a)*.6,v))<.5||neck>.5)discard;
                float rib=step(length(vec2(a,(v-1.)*.8)),.16)+step(.455,a);diffuseColor.rgb=mix(diffuseColor.rgb,ink,min(rib,1.)*.7);
              }else if(vCut.z<1.5){
                float v=1.-u.y;if(v>.42&&a<.02+(v-.42)*.10)discard;if(a>.40+v*.10)discard;
                diffuseColor.rgb=mix(diffuseColor.rgb,pale,step(.33+v*.10,a)*.85);diffuseColor.rgb*=1.-.25*step(v,.09);
              }else{
                // Printed cloth: a border, and rings that go round one another.
                float e=min(min(u.x,1.-u.x),min(u.y,1.-u.y));vec2 g2=fract(u*vec2(5.,4.7))-.5;float d=length(g2);
                vec3 c2=mix(diffuseColor.rgb,gold,step(d,.40)*step(.31,d));c2=mix(c2,ink,step(d,.22)*step(.12,d));c2=mix(c2,pale,step(d,.07));
                c2=mix(c2,ink,step(e,.075));c2=mix(c2,gold,step(e,.06)*step(.5,fract((u.x+u.y)*14.)));diffuseColor.rgb=c2;
              }`}));this.group.add(T);let S=12,x=[];for(let M=0;M<S;M++){let P=new E(Ut(s,a,M/S),v(M/S),Ut(r,o,M/S)),R=new E(Ut(s,a,(M+1)/S),v((M+1)/S),Ut(r,o,(M+1)/S)),C=R.clone().sub(P),N=C.length();x.push({g:new bi(.006,.006,N,3),m:new jt().compose(P.add(R).multiplyScalar(.5),new Be().setFromUnitVectors(new E(0,1,0),C.normalize()),new E(1,1,1)),c:e(t.paper)})}this.group.add(new se(Ti(x),sn({vertexColors:!0},{rim:.2})))};n(-12.1,5.4,-12.1,9.6,2.5),n(-7.4,-8.2,-.6,-8.4,2.55)}far(t){let e=oi(23);for(let[n,s,r,a]of[[-34,5.4,.42,0],[-62,9.5,.62,1],[-105,15,.8,2]]){let o=[],l=[],h=Ot($t(t.dark?$t(t.ink,t.main,.2):$t(t.main,bt(.45,.1,30),.45),t.haze,r)),d=(...y)=>{let _=o.length/3;o.push(...y),l.push(_,_+1,_+2)},u=(y,_,b,T)=>{d(y,_,0,y+b,_,0,y+b,_+T,0),d(y,_,0,y+b,_+T,0,y,_+T,0)};if(a===2)for(let y=-260/2;y<260/2;y+=3){let _=b=>s*(.45+.3*Math.sin(b/23+1)+.16*Math.sin(b/9));d(y,-4,0,y+3,-4,0,y+3,_(y+3),0),d(y,-4,0,y+3,_(y+3),0,y,_(y),0)}else for(let y=-260/2;y<260/2;){let _=3+e()*5,b=s*(.4+e()*.42);u(y,-3,_+.05,b+3);let T=e();if(T<.25)u(y+_*.3,b,.12,1.1),u(y+_*.3+1.1,b,.12,1.1),u(y+_*.3-.1,b+1.1,1.4,1.1);else if(T<.5){u(y+_*.5,b,.09,2.6);for(let S=0;S<4;S++)u(y+_*.5-.6+S*.1,b+2.5-S*.3,1.2-S*.2,.07)}y+=_}if(a===1)for(let y of[-52,-19,21,44]){let _=10+e()*5,b=(S,x,M,P)=>{for(let R=0;R<18;R++){let C=R/18*6.283,N=(R+1)/18*6.283;d(S,x,0,S+Math.cos(C)*M,x+Math.sin(C)*P,0,S+Math.cos(N)*M,x+Math.sin(N)*P,0)}},T=(S,x,M,P,R,C)=>{let N=Math.hypot(M-S,P-x),L=-(P-x)/N,k=(M-S)/N;d(S-L*R,x-k*R,0,S+L*R,x+k*R,0,M+L*C,P+k*C,0),d(S-L*R,x-k*R,0,M+L*C,P+k*C,0,M-L*C,P-k*C,0)};T(y,-2,y,_*.56,_*.15,_*.1);for(let S=0;S<7;S++){let x=.5+S/6*2.14,M=y+Math.cos(x)*_*.48,P=_*.56+Math.sin(x)*_*.3;T(y+Math.cos(x)*_*.05,_*.5,M,P,_*.045,_*.015),b(M,P+_*.02,_*(.13+e()*.05),_*(.05+e()*.025)),b(M+(e()-.5)*_*.16,P+_*.055,_*.1,_*.045)}}let m=new pe,f=Ot($t(t.haze,t.dark?t.main:t.glow,t.dark?.12:.1)),v=[],p=new Gt;for(let y=0;y<o.length;y+=3)p.copy(h).lerp(f,.62*Math.max(0,1-Math.max(0,o[y+1])/(s*.8))),v.push(p.r,p.g,p.b);m.setAttribute("position",Ba(o)),m.setAttribute("color",Ba(v)),m.setIndex(l);let g=new se(m,new Xn({vertexColors:!0,side:Ee}));g.position.z=n,this.group.add(g)}}bits(t){let e=oi(9),n=new He,s=new qn(rb(),sn({color:16777215},{rim:.12}),240),r=new qn(sb(),sn({color:16777215,vertexColors:!0,side:Ee},{rim:.1,vertex:"transformed.xz+=vec2(sin(uTime*2.+instanceMatrix[3].x*3.),cos(uTime*1.6+instanceMatrix[3].z*2.)*.6)*.16*position.y*position.y;"}),420);for(let a=0;a<240;a++){let o=(e()-.5)*26,l=-3.5+e()*34;n.position.set(o,.01,l),n.rotation.set(e()*6,e()*6,0),n.scale.setScalar(.3+e()*e()*1.5),n.updateMatrix(),s.setMatrixAt(a,n.matrix),s.setColorAt(a,Ot($t(t.earth[Math.floor(e()*3)],t.paper,e()*.25)))}for(let a=0;a<420;a++){let o=a%3,l=o<2?(o?1:-1)*(Ou.w/2+.6+e()*2.6):(e()-.5)*24,c=o<2?-3+e()*30:yc.z+.3+e()*.5;n.position.set(l,0,c),n.rotation.set(0,e()*6,0),n.scale.setScalar(.45+e()*e()*1.25),n.updateMatrix(),r.setMatrixAt(a,n.matrix),r.setColorAt(a,Ot($t(bt(t.dark?.34:.55,.095,105),bt(t.dark?.42:.68,.09,82),e())))}s.receiveShadow=r.receiveShadow=!0,this.group.add(s,r)}tick(t,e){Bn.uTime.value=t;for(let n of this.group.children)n.name==="halo"&&n.quaternion.copy(e.quaternion)}};function sb(){let i=oi(77),t=[],e=[],n=[];for(let r=0;r<11;r++){let a=i()*6.283,o=.16+i()*.26,l=.05+i()*.17,c=.006+i()*.006,h=Math.cos(a),d=Math.sin(a),u=h*i()*.05,m=d*i()*.05,f=(v,p)=>{let g=l*v*v,y=c*(1-v*v)*p;t.push(u+h*g-d*y,o*(v-.18*v*v*(l*5)),m+d*g+h*y);let _=.45+.65*v;e.push(_,_,_*(1-.1*v)),n.push(h*.5,.86,d*.5)};for(let v=0;v<3;v++){let[p,g]=[v/3,(v+1)/3];for(let[y,_]of[[p,-1],[p,1],[g,1],[p,-1],[g,1],[g,-1]])f(y,_)}}let s=new pe;return s.setAttribute("position",Ba(t)),s.setAttribute("color",Ba(e)),s.setAttribute("normal",Ba(n)),s}function rb(){let i=new ca(.05,1),t=i.getAttribute("position");for(let e=0;e<t.count;e++){let[n,s,r]=[t.getX(e)*20,t.getY(e)*20,t.getZ(e)*20],a=1+.16*Math.sin(n*2.1+1)*Math.cos(r*2.4)+.12*Math.sin(s*3.3+n*1.7);t.setXYZ(e,t.getX(e)*a,t.getY(e)*a*.66,t.getZ(e)*a*.86)}return i.computeVertexNormals(),i}var Ba=i=>new Bt(new Float32Array(i),3),ab=(i,t)=>new Ve({transparent:!0,depthWrite:!1,blending:bs,uniforms:{c:{value:i},a:{value:t}},vertexShader:"varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec2 u;uniform vec3 c;uniform float a;void main(){float r=length(u);float k=(pow(max(1.-r,0.),3.)*.7+exp(-r*r*26.)*.6)*a;gl_FragColor=vec4(c*k,k);}"});function Ar(i,t,e,n=!0){let s=document.createElement("canvas");s.width=i,s.height=t,e(s.getContext("2d"));let r=new Kr(s);return n&&(r.colorSpace=on),r.minFilter=mn,r.wrapS=r.wrapT=Hn,r.anisotropy=4,r}var ob=.77,ku=class{constructor(t,e){z(this,"n",t);z(this,"wear",e);z(this,"at",new E);z(this,"yaw",0);z(this,"roll",0);z(this,"flip",0);z(this,"pose",Cu());z(this,"want",Cu());z(this,"quick",16);z(this,"mood","calm");z(this,"hand",new E);z(this,"foot",new E);z(this,"head",new E);z(this,"chest",new E);z(this,"hips",new E);z(this,"blink",0);z(this,"size");z(this,"face",new Float32Array(4));this.size=e.size??1,Mr(this.pose,t,t),this.want.set(this.pose),this.blink=1+t*.37}tick(t){let e=1-Math.exp(-this.quick*t);for(let r=0;r<25;r++)this.pose[r]+=(this.want[r]-this.pose[r])*e;this.blink-=t,this.blink<-.12&&(this.blink=1.4+Math.random()*3);let n=this.mood,s=this.face;s[0]=kn(s[0],this.blink<0?1:n==="sad"?.3:n==="shout"?.05:.16,60,t),s[1]=kn(s[1],n==="happy"?.75:n==="calm"?.12:0,9,t),s[2]=kn(s[2],n==="shout"?1:0,11,t),s[3]=kn(s[3],n==="sad"?1:0,7,t)}},Ps=21,bc=Ps*3+10,lb=new Fn,Mc=new Be,$n=new E,cb=new E,Bu=new E(1,1,1),zu=new E(0,-1,0),cm=new Be,vn=(i,t,e,n,s="YXZ")=>i.setFromEuler(lb.set(t,e,n,s)),Sc=class{constructor(t,e){z(this,"at");z(this,"back");z(this,"long");z(this,"tall");z(this,"step");z(this,"id");let n=this.id=Object.fromEntries(t.map((o,l)=>[o,l]));this.at=t.map(o=>new E(...e[o]));let s=(o,l)=>this.at[n[o]].distanceTo(this.at[n[l]]);this.long={upper:s("upperL","foreL"),fore:s("foreL","handL"),thigh:s("thighL","shinL"),shin:s("shinL","footL")},this.tall=this.long.thigh+this.long.shin+e.footL[1]+e.hips[1]-e.thighL[1];let r={upper:"fore",fore:"hand",thigh:"shin",shin:"foot"};this.back=t.map((o,l)=>{let c=o.slice(-1),h=o.slice(0,-1),d=h==="hand"?"fore":h,u=r[d];return Mc.identity(),u&&"LR".includes(c)&&Mc.setFromUnitVectors(zu,$n.subVectors(this.at[n[u+c]],this.at[n[d+c]]).normalize()),h==="delt"&&Mc.setFromUnitVectors(zu,$n.subVectors(this.at[n["fore"+c]],this.at[l]).normalize()).slerp(cm,.5),new jt().compose(this.at[l],Mc,Bu).invert()});let a={belly:"hips",chest:"belly",neck:"chest",head:"neck",clavL:"chest",clavR:"chest",upperL:"clavL",upperR:"clavR",thighL:"hips",thighR:"hips"};this.step=t.map((o,l)=>a[o]?new E().subVectors(this.at[l],this.at[n[a[o]]]):new E)}},hb=`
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
  vec4 m=many(${Ps*3+7});
  p+=(mood0.xyz*m.x+mood1.xyz*m.y+mood2.xyz*m.z+mood3.xyz*m.w)*.05;
  #endif
  return p;
}
/** Of two things only one is worn: the other is nowhere. */
bool worn(){vec4 w=many(${Ps*3+8});int a=int(is.y+.5);return a==0||(a==1&&w.x<.5)||(a==2&&w.x>.5)||(a==3&&w.y<.5)||(a==4&&w.y>.5);}
`,ub=`
mat4 mine=boned();
vWho=int(who+.5);vIs=int(is.x+.5);vRest=position;vRn=normal;vOn=uv;vSky=is.z/255.;vHem=hem.xyz;
vT0=mine[0].xyz;vT1=mine[1].xyz;vT2=mine[2].xyz;
objectNormal=mat3(mine)*objectNormal;
`,lm="transformed=worn()?(mine*vec4(faced(position),1.)).xyz:vec3(0.,-60.,0.);",db=`
uniform highp sampler2D uMany;
uniform sampler2D uCloth,uFace,uDigits,uBand;
uniform vec3 uDust,uFill;
flat varying int vWho,vIs;
varying vec3 vRest,vRn;
varying vec2 vOn;
varying float vSky;
varying vec3 vHem;
varying vec3 vT0,vT1,vT2;
float gloss_;
vec3 bump_;
vec4 many(int x){return texelFetch(uMany,ivec2(${Ps*3}+x,vWho),0);}
float edge_(float d){float w=fwidth(d)+1e-5;return clamp(.5-d/w,0.,1.);}
float hash_(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
/** Curls: from -1 to 1, and nowhere twice the same. */
float grain_(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return 2.*mix(mix(mix(hash_(i),hash_(i+e.yxx),f.x),mix(hash_(i+e.xyx),hash_(i+e.yyx),f.x),f.y),mix(mix(hash_(i+e.xxy),hash_(i+e.yxy),f.x),mix(hash_(i+e.xyy),hash_(i+1.),f.x),f.y),f.z)-1.;
}
`,fb=`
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
  // Warm over the nose and the cheeks, cooler where the beard would be.
  c*=1.+.07*grain_(vRest*38.)+.05*grain_(vRest*130.);
  c*=mix(vec3(1.),vec3(1.07,.97,.95),smoothstep(.05,.0,abs(vRest.y-1.475))*smoothstep(.05,.10,vRest.z));
  gloss_=.55+.35*lip;
}else if(vIs==0){
  gloss_=.42;
  c*=1.+.08*grain_(vRest*24.)+.05*grain_(vRest*90.);
  // The palm of a hand and the sole of a foot are lighter, on everybody.
  float palm=smoothstep(.25,.75,-vRn.x*sign(vRest.x))*step(.36,abs(vRest.x))*step(.6,vRest.y);
  c=mix(c,c*vec3(1.55,1.38,1.28)+vec3(.045,.020,.012),palm*.8);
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
  c*=.95+.09*grain_(vRest*9.);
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
// They play on red earth, and it stays on them: most on the feet, and in stains on the shorts.
if(vIs==0||vIs==2||vIs==3||vIs==4){
  float low_=smoothstep(.42,.02,vRest.y),mud=.5+.5*grain_(vRest*vec3(17.,11.,17.)+float(vWho)*3.1);
  float take=low_*(.18+.55*smoothstep(.35,.85,mud))+(vIs==2?.30*smoothstep(.72,.95,.5+.5*grain_(vRest*7.+float(vWho)*5.3)):0.);
  c=mix(c,uDust*(.75+.4*mud),take);gloss_*=1.-take;
}
// The ends of the hair are loose.
if(vIs==6&&far_<9.){float t=dot(normalize(vNormal),normalize(vViewPosition));if(abs(t)<.34&&grain_(vRest*330.)>abs(t)*4.6-.55)discard;}
c*=mix(.36,1.,vSky);
diffuseColor.rgb=c;
`,pb=`
vec3 flat_=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
flat_*=sign(dot(flat_,vViewPosition));
if(dot(bump_,bump_)>.1)normal=normalize((viewMatrix*vec4(mat3(vT0,vT1,vT2)*bump_,0.)).xyz)*(gl_FrontFacing?1.:-1.);
// Where the cloth is pulled, its folds are not where they were.
if(vIs==1||vIs==2)normal=normalize(mix(flat_,normal,smoothstep(-.10,.30,dot(normal,flat_))));
if(vIs==6){vec3 r=vRest*190.+40.;normal=normalize(normal+.30*smoothstep(12.,3.,distance(vAt,cameraPosition))*vec3(grain_(r+7.),grain_(r+31.),grain_(r+53.)));}
if(vIs==0||vIs==11){float k=smoothstep(4.5,1.5,distance(vAt,cameraPosition));if(k>0.){vec3 r=vRest*620.;normal=normalize(normal+.075*k*vec3(grain_(r),grain_(r+17.),grain_(r+41.)));}}
`,mb=`
// The bright edge is where the body turns away, and not wherever a fold does.
if(vIs==1||vIs==2)outgoingLight-=uRim*back*RIM*max(0.,edge-pow(1.-clamp(dot(flat_,eye),0.,1.),2.4));
if(vIs==6)outgoingLight-=uRim*edge*back*.34;
if(vIs==11||vIs==0)outgoingLight-=uRim*edge*back*.20;
vec3 fillV=normalize((viewMatrix*vec4(6.,9.,20.,0.)).xyz);
if(vIs==0||vIs==11){
  // Light goes into skin and comes out red a little further on.
  float w=dot(normal,fillV);
  outgoingLight+=diffuseColor.rgb*uFill*vec3(.30,.07,.03)*smoothstep(-.45,.05,w)*smoothstep(.65,.05,w)*vSky;
  vec3 h=normalize(fillV+eye);float n_=clamp(dot(normal,h),0.,1.);
  outgoingLight+=uFill*gloss_*vSky*(pow(n_,14.)*.055+pow(n_,48.)*.055);
}else if(vIs==4||vIs==10){vec3 h=normalize(fillV+eye);outgoingLight+=uFill*gloss_*pow(clamp(dot(normal,h),0.,1.),40.)*.25;}
// A shirt with the sun behind it lets some of it through.
if(vIs==1||vIs==2)outgoingLight+=diffuseColor.rgb*uRim*.34*pow(clamp(-dot(flat_,sunV),0.,1.),1.5)*vSky;
if(gloss_>0.){
  vec3 h=normalize(sunV+eye);
  float open_=clamp(dot(normal,sunV)*3.,0.,1.)*vSky;
  outgoingLight+=uRim*gloss_*(pow(clamp(dot(normal,h),0.,1.),vIs==4||vIs==7?60.:18.)*open_*.55+pow(1.-clamp(dot(normal,eye),0.,1.),4.)*.10*vSky);
}`,gb=()=>Ar(256,128,i=>{let[t,e,n,s]=["#17110f","#b3261e","#f2b01e","#f4ead8"],r=(o,l,c,h,d)=>(i.fillStyle=o,i.fillRect(l,c,h,d)),a=(o,...l)=>{i.fillStyle=o,i.beginPath();for(let c=0;c<l.length;c+=2)i.lineTo(l[c],l[c+1]);i.fill()};r(t,0,0,256,128);for(let o of[0,120])r(n,0,o,256,8);for(let o of[10,114])r(s,0,o,256,4);for(let o of[0,128]){for(let[l,c]of[e,t,s,t,n].entries()){let h=46-l*10;a(c,o+64,64-h,o+64+h,64,o+64,64+h,o+64-h,64)}for(let l of[-1,1])a(n,o+64-64,64,o+64-64+0,64+l*46,o+64-40,64+l*46),a(e,o+128,64,o+128,64+l*46,o+128-24,64+l*46);for(let l=0;l<4;l++)r(s,o+4+l*0,34+l*17,6,6)}}),wc=class{constructor(t,e,n){z(this,"group",new Qe);z(this,"all",[]);z(this,"near",8.5);z(this,"frames");z(this,"sex",[]);z(this,"head",[]);z(this,"data");z(this,"many");z(this,"kinds",[]);z(this,"bodies");z(this,"heads",[]);z(this,"blob");z(this,"hidden",new jt().makeScale(0,0,0));z(this,"m",Array.from({length:Ps},()=>new jt));z(this,"q",Array.from({length:6},()=>new Be));z(this,"t",new jt);z(this,"u",new jt);z(this,"v",new E);let s=n.length;this.frames={m:new Sc(e.bones,e.sexes.m.joints),f:new Sc(e.bones,e.sexes.f.joints)},this.data=new Float32Array(bc*s*4),this.many=new ms(this.data,bc,s,Sn,Mn),this.many.minFilter=this.many.magFilter=De;let r=Ar(1024,256,f=>{f.fillStyle="#fff",f.textAlign="center",f.textBaseline="middle",f.font="900 104px system-ui, sans-serif";for(let v=0;v<12;v++)f.save(),f.translate(v%8*128+64,Math.floor(v/8)*128+68),f.scale(v>9?.78:1,1),f.fillText(String(v),0,0),f.restore()}),a=gb();a.wrapS=En;let o={uMany:{value:this.many},uCloth:{value:e.cloth},uFace:{value:e.face},uDigits:{value:r},uBand:{value:a},uDust:{value:Ot($t(t.earth[1],t.earth[2],.35))},uFill:{value:Ot(t.fill).multiplyScalar(t.fillPower)}},l=t.dark?.42:.55,c=f=>{let v=(f?`#define MOODS
`:"")+hb,p=sn({color:16777215,side:Ee},{rim:l,uniforms:o,vertexHead:v,before:ub,vertex:lm,head:db,color:fb,bend:pb,light:mb.replace("RIM",l.toFixed(3))}),g=new ar({depthPacking:qh,side:Ee});return g.onBeforeCompile=y=>{y.uniforms.uMany=o.uMany,y.vertexShader=`${v}
${y.vertexShader}`.replace("#include <begin_vertex>",`#include <begin_vertex>
mat4 mine=boned();${lm}`)},g.customProgramCacheKey=()=>`cast-${f}`,[p,g]},h=c(!1),d=c(!0),u=(f,v)=>{let p=new ga,[g,y]=f.getAttribute("mood0")?d:h,_=new gs(new Float32Array(Math.max(1,v)),1);_.setUsage(Jh);for(let[T,S]of Object.entries(f.attributes))p.setAttribute(T,S);p.setIndex(f.index),p.setAttribute("who",_);let b=new se(p,g);return b.customDepthMaterial=y,b.castShadow=b.receiveShadow=!0,b.frustumCulled=!1,this.group.add(b),this.kinds.push({mesh:b,who:_,n:0})-1},m=(f,v)=>f.map(p=>u(p,v))[0];this.head=n.map(f=>Da.indexOf(f.who)),this.sex=this.head.map(f=>e.heads[f].sex),this.bodies={m:m(e.sexes.m.shapes,s),f:m(e.sexes.f.shapes,s)},this.heads=e.heads.map((f,v)=>this.head.includes(v)?m(f.shapes,this.head.filter(p=>p===v).length):-1),this.blob=new qn(new We(1,1).rotateX(-Math.PI/2),new Xn({transparent:!0,depthWrite:!1,color:Ot($t(t.ink,t.earth[1],.25)),map:Ar(64,64,f=>{let v=f.createRadialGradient(32,32,2,32,32,31);v.addColorStop(0,"rgba(255,255,255,.62)"),v.addColorStop(.5,"rgba(255,255,255,.26)"),v.addColorStop(1,"rgba(255,255,255,0)"),f.fillStyle=v,f.fillRect(0,0,64,64)}),polygonOffset:!0,polygonOffsetFactor:-3}),s*2+1),this.blob.frustumCulled=!1,this.blob.renderOrder=2,this.group.add(this.blob),n.forEach((f,v)=>{this.all.push(new ku(v,f)),this.dress(v,f,e.heads[this.head[v]].hair)})}tall(t){return this.frames[this.sex[t]].tall}dress(t,e,n){let s=(t*bc+Ps*3)*4,r=(o,l,c=0)=>{let h=l instanceof Gt?l:Ot(l);this.data.set([h.r,h.g,h.b,c],s+o*4)},a=Ru[e.skin%Ru.length];r(0,a,this.sex[t]==="f"?1:0),r(1,e.shirt),r(2,e.shorts),r(3,e.trim),r(4,Hp[t*7%3],e.beard??0),r(5,e.digits,e.number?e.number+1:0),r(6,e.shoe??a,n==="bald"?.4:1),this.data.set([e.keeper?1:0,e.shoe?1:0,e.keeper?1:0,0],s+32)}hang(t,e,n,s){return this.m[t].multiplyMatrices(this.m[e],this.t.compose(n,s,Bu))}update(t,e=0,n){let{m:s,t:r,u:a,v:o}=this,[l,c]=this.q;for(let d of this.kinds)d.n=0;for(let d of this.all){let u=d.pose,m=d.n,f=d.size,v=this.frames[this.sex[m]],p=v.id,g=v.tall/ob,y=d.at.y>-30;a.compose($n.set(d.at.x,d.at.y+v.tall*f,d.at.z),vn(l,0,d.yaw,0),cb.set(f,f,f)),(d.roll||d.flip)&&a.multiply(r.makeRotationFromQuaternion(vn(l,d.flip,0,d.roll))),s[p.hips].multiplyMatrices(a,r.compose($n.set(0,u[Et.hy]*g,0),vn(l,u[Et.hp],u[Et.ht],u[Et.hr]),Bu)),d.hips.setFromMatrixPosition(s[p.hips]),this.hang(p.belly,p.hips,v.step[p.belly],vn(l,u[Et.sp]*.42,u[Et.sy]*.42,u[Et.sr]*.42)),this.hang(p.chest,p.belly,v.step[p.chest],vn(l,u[Et.sp]*.58,u[Et.sy]*.58,u[Et.sr]*.58)),d.chest.set(0,.06,0).applyMatrix4(s[p.chest]),this.hang(p.neck,p.chest,v.step[p.neck],vn(l,u[Et.np]*.4,u[Et.ny]*.42,0)),this.hang(p.head,p.neck,v.step[p.head],vn(l,u[Et.np]*.6,u[Et.ny]*.58,0));let _=1+Ft(1-f,0,.35)*.42;_>1&&s[p.head].scale($n.set(_,_,_)),d.head.set(0,.1,.02).applyMatrix4(s[p.head]);let b=9;for(let P of[0,1]){let R=P?-1:1,C=P?"R":"L",N=P?Et.rap:Et.lap,L=P?Et.rlp:Et.llp;vn(l,-u[N],0,R*(u[N+1]+.07),"XZY");let k=Math.acos(Ft($n.copy(zu).applyQuaternion(l).y*-1,-1,1)),W=.5*ue(1,2.9,k);this.hang(p["clav"+C],p.chest,v.step[p["clav"+C]],vn(c,0,0,R*W)),u[N+3]&&l.multiply(vn(c,0,-R*u[N+3],0)),o.copy(v.step[p["upper"+C]]).applyQuaternion(vn(c,0,0,R*W)).add(v.step[p["clav"+C]]),this.hang(p["delt"+C],p.chest,o,c.copy(l).slerp(cm,.5)),this.hang(p["upper"+C],p.chest,o,l),this.hang(p["fore"+C],p["upper"+C],o.set(0,-v.long.upper,0),vn(l,-u[N+2],0,0)),this.hang(p["hand"+C],p["fore"+C],o.set(0,-v.long.fore,0),vn(l,-.12,0,R*-.08)),P&&d.hand.set(0,-.07,0).applyMatrix4(s[p.handR]),this.hang(p["thigh"+C],p.hips,v.step[p["thigh"+C]],vn(l,-u[L],0,R*u[L+1],"XZY")),this.hang(p["shin"+C],p["thigh"+C],o.set(0,-v.long.thigh,0),vn(l,u[L+2],0,0)),this.hang(p["foot"+C],p["shin"+C],o.set(0,-v.long.shin,0),vn(l,-u[L+3],0,0));let j=-v.at[p["foot"+C]].y;for(let B of[-.04,.13])b=Math.min(b,$n.set(0,j,B).applyMatrix4(s[p["foot"+C]]).y);$n.set(R*.01,-.06,.05).applyMatrix4(s[p["foot"+C]]),P&&d.foot.copy($n);let G=Math.max(0,$n.y),it=.46*f*(1+G*.8),Z=it*Math.max(.1,1-G*.7);this.blob.setMatrixAt(m*2+P,d.at.y>.9||d.at.y<-2?this.hidden:r.makeScale(Z,1,Z).setPosition($n.x,.012+.001*P,$n.z))}if(!y)continue;if(b<0&&b>-.25){for(let P of s)P.elements[13]-=b;for(let P of[d.hips,d.chest,d.head,d.hand,d.foot])P.y-=b}let T=this.data,S=m*bc*4;for(let P=0;P<Ps;P++){let R=r.multiplyMatrices(s[P],v.back[P]).elements;for(let C=0;C<3;C++)for(let N=0;N<4;N++)T[S++]=R[N*4+C]}T.set(d.face,S+28);let x=n?n.distanceTo(d.head)/f:0,M=x>this.near?1:0;for(let P of[this.bodies[this.sex[m]]+M,this.heads[this.head[m]]+M]){let R=this.kinds[P];R.who.array[R.n++]=m}}for(let d of this.kinds)d.mesh.visible=d.n>0,d.mesh.geometry.instanceCount=d.n,d.who.needsUpdate=!0;this.many.needsUpdate=!0;let h=this.all.length*2;if(t){let d=Math.max(0,t.y-e),u=e*3.4*(1+d*.5)*Math.max(0,1-d*.35);this.blob.setMatrixAt(h,r.makeScale(u,1,u).setPosition(t.x,.015,t.z))}else this.blob.setMatrixAt(h,this.hidden);this.blob.instanceMatrix.needsUpdate=!0}tick(t){for(let e of this.all)e.tick(t)}gone(){this.many.dispose()}};var xb=new E,Vu=new E,Gu={least:5.1,most:15},Ac=.42,vb=.93;function hm(i,t,e={pos:new E,look:new E,fov:54}){let n=i.ball.p,s=xb.set(-n.x,0,-n.z).normalize(),r=Math.hypot(n.x,n.z),a=Ut(2.45,3.05,ue(12,26,r)),o=Ut(54,47,ue(17,30,r))+(t>.7?-6:0),l=Gu.least,c=0,h=i.mates().filter(v=>(v.at.x-n.x)*s.x+(v.at.z-n.z)*s.z>0);for(;;l+=.4){let v=Math.atan(Math.tan(o*Math.PI/360)*t*vb),p=0,g=0,y=(_,b,T)=>{let S=_-(n.x-s.x*l),x=b-(n.z-s.z*l),M=S*s.x+x*s.z,P=Math.atan2(S*-s.z+x*s.x,M),R=Math.atan2(T,M);p=Math.min(p,P-R),g=Math.max(g,P+R)};y(n.x,n.z,Ac),h.length&&y(i.me.at.x,i.me.at.z,Ac);for(let _ of h)y(_.at.x,_.at.z,Ac),i.soon(_,.8,Vu),y(Vu.x,Vu.z,Ac);if(c=Ft(0,g-v,Math.max(g-v,p+v)),g-p<=2*v||l>=Gu.most)break}a+=(l-Gu.least)*.16;let d=Math.cos(c),u=Math.sin(c),m=l+9;e.pos.set(n.x-s.x*l,a,n.z-s.z*l),e.look.set(e.pos.x+(s.x*d-s.z*u)*m,.8,e.pos.z+(s.z*d+s.x*u)*m);let f=Math.atan2(a,l-.2)-Math.atan2(a-.8,m);return o=Math.max(o,(f*180/Math.PI+1.5)*2),e.fov=o,e}var um=i=>i<.5?4*i*i*i:1-(-2*i+2)**3/2,ui=new E,Tc=new E,dm=new E,Ec=class{constructor(t,e){z(this,"cam",t);z(this,"act",e);z(this,"shot","open");z(this,"t",0);z(this,"time",1);z(this,"calm",!1);z(this,"pos",new E);z(this,"look",new E);z(this,"fov",54);z(this,"toPos",new E);z(this,"toLook",new E);z(this,"toFov",54);z(this,"from",{pos:new E,look:new E,fov:54,T:0});z(this,"shake",0);z(this,"clock",0);z(this,"cut",!0);z(this,"eye",{pos:new E,look:new E,fov:54})}go(t,e=0){this.from.pos.copy(this.pos),this.from.look.copy(this.look),this.from.fov=this.fov,this.from.T=this.calm?0:e,this.cut=!this.from.T&&t!=="follow",this.shot=t,this.t=0}as(t){for(let e of["pos","look","toPos","toLook"])this[e].copy(t[e]);this.from=t.from;for(let e of["fov","toFov","t","time","clock"])this[e]=t[e];this.shot=t.shot,this.calm=t.calm,this.cut=!1}get settled(){return this.shot!=="open"||this.t>3.8}bump(t){this.calm||(this.shake=Math.max(this.shake,t))}frame(t,e){let n=this.act.ball,s=this.toPos,r=this.toLook,a=this.cam.aspect;switch(this.toFov=54,this.shot){case"open":case"aim":{let{pos:o,look:l,fov:c}=hm(t,a,this.eye);if(s.copy(o),r.copy(l),this.toFov=c,e&&s.addScaledVector(ui.subVectors(r,s).setY(0).normalize(),.22),this.shot==="open"){let h=Ft((this.t-1.15)/2.6),d=um(h),u=Math.min(this.t,1.4);Tc.set(-6.05+u*.1,1.35,6.5-u*.25),s.lerpVectors(Tc,dm.copy(s),d),s.y+=Math.sin(d*Math.PI)*.8,Tc.set(-6.62+u*.04,1.85,-4.6),r.lerpVectors(Tc,dm.copy(r),ue(.04,.9,h)),this.toFov=Ut(52,this.toFov,d)}break}case"follow":{if(t.springs){s.set(0,1.7,9.4),r.set(0,1.12,0),this.toFov=Ft(Math.atan(3/9.4/a)*360/Math.PI,34,80);break}let o=t.ball.v,l=Math.hypot(o.x,o.z),c=t.path?.kind==="pass",h=t.path?.b??n;l>1&&ui.set(o.x/l,0,o.z/l);let d=Math.max(c?-99:7.2,n.z-ui.z*3.7),u=ue(13,5,n.z);s.set(Ut(n.x-ui.x*3.7,Ut(n.x,h.x,.6)*.5,c?0:u),1.5+.2*n.y,d);let m=0;for(let f of t.bodies)f.kind==="foe"&&(m=Math.max(m,ue(2.6,1,Math.hypot(f.at.x-s.x,f.at.z-s.z))));s.y+=m*1.05,r.set(c?n.x+ui.x*1.6:Ut(n.x,h.x,.45*u),Ut(.55,.95,u)+n.y*.3,Math.min(n.z,n.z+ui.z*2.4)),this.toFov=c?58:Ut(56,68,u);break}case"net":s.set(n.x*.62,.84+.16*this.t,-3.5),r.set(n.x*.86,Ut(1,n.y,.35),2.2),this.toFov=66-this.t*4;break;case"side":s.set(n.x>0?-4.6:4.6,1.15,Math.max(2.6,n.z*.62+2)),r.set(n.x*.75,.85+n.y*.3,n.z-.9),this.toFov=52;break;case"above":s.set(n.x*.4+2.4,5.4,n.z+4.4),r.set(n.x*.8,.4,n.z-2.6),this.toFov=50;break;case"cover":s.copy(As.pos),r.copy(As.look),this.toFov=As.fov;break;case"joy":{let o=this.act.joy,l=this.act.hero();if(!o||!l)break;let c=-o.spin*(.42-this.t*.11),h=3.9+.12*this.t;s.set(l.x+Math.sin(c)*h,.92+.05*this.t,l.z+Math.cos(c)*h),r.set(l.x,.98+.45*Math.max(0,l.y),l.z),this.toFov=50;break}case"sad":{let o=t.me.at;ui.set(-o.x,0,-o.z).normalize(),s.set(o.x+ui.x*2.6+ui.z*.9,1.35,o.z+ui.z*2.6-ui.x*.9),r.set(o.x,1.16,o.z),this.toFov=44;break}}}tick(t,e,n){this.t+=t,this.clock+=t,this.frame(e,n);let s=this.from,r=this.shot==="follow"?7.5:this.shot==="joy"?5:this.shot==="aim"?9:0;if(this.shot==="open"||this.cut||!r&&!s.T)this.cut=!1,this.pos.copy(this.toPos),this.look.copy(this.toLook),this.fov=this.toFov;else if(s.T&&this.t<s.T){let c=um(Ft(this.t/s.T));this.pos.lerpVectors(s.pos,this.toPos,c),this.look.lerpVectors(s.look,this.toLook,c),this.fov=Ut(s.fov,this.toFov,c)}else if(r){let c=1-Math.exp(-r*t);this.pos.lerp(this.toPos,c),this.look.lerp(this.toLook,1-Math.exp(-r*1.5*t)),this.fov=kn(this.fov,this.toFov,r*.7,t)}else this.pos.copy(this.toPos),this.look.copy(this.toLook),this.fov=this.toFov;this.shake*=Math.exp(-t*6.5);let a=this.shake,o=this.clock,l=this.calm?0:.012;this.cam.position.set(this.pos.x+Math.sin(o*61)*a*.07+Math.sin(o*.9)*l,this.pos.y+Math.sin(o*73+1)*a*.07+Math.sin(o*1.3)*l,this.pos.z),this.cam.lookAt(this.look.x+Math.sin(o*57)*a*.05,this.look.y+Math.sin(o*67)*a*.05,this.look.z),Math.abs(this.cam.fov-this.fov)>.01&&(this.cam.fov=this.fov,this.cam.updateProjectionMatrix()),this.cam.updateMatrixWorld(),this.time=kn(this.time,this.wish(e,n),13,t)}wish(t,e){if(t.phase==="aim")return e?.05:1;if(this.calm)return 1;let n=t.keeper?.dive?.post;return n&&t.phase==="fly"?t.keeper.dive.t>-n.plant-.03?.24:.7:t.phase==="fly"&&t.path&&t.path.kind!=="pass"&&t.ball.v.z<-2&&t.ball.p.z/-t.ball.v.z<.3?.27:this.shot==="net"?this.t<.75?.2:.75:1}};var Hu=`
#include <colorspace_fragment>
}`,Ci=new E,Tr=new E,di=new E,Va=class{constructor(t,e,n=!1){z(this,"n",t);z(this,"flat",n);z(this,"mesh");z(this,"p");z(this,"g",new pe);this.p=new Float32Array(t*6);let s=new Float32Array(t*4),r=[];for(let a=0;a<t;a++)s.set([a/(t-1),-1,a/(t-1),1],a*4),a+1<t&&r.push(a*2,a*2+1,a*2+2,a*2+1,a*2+3,a*2+2);this.g.setAttribute("position",new Bt(this.p,3)),this.g.setAttribute("uv",new Bt(s,2)),this.g.setIndex(r),this.mesh=new se(this.g,e),this.mesh.frustumCulled=!1}set(t,e,n){let s=this.n;for(let r=0;r<s;r++)t(r,Ci),t(Math.min(s-1,r+1),Tr),t(Math.max(0,r-1),di),Tr.sub(di),this.flat?di.set(-Tr.z,0,Tr.x):di.copy(Ci).sub(n).cross(Tr),di.setLength(e(r/(s-1))/2||1e-5),this.p[r*6]=Ci.x-di.x,this.p[r*6+1]=Ci.y-di.y,this.p[r*6+2]=Ci.z-di.z,this.p[r*6+3]=Ci.x+di.x,this.p[r*6+4]=Ci.y+di.y,this.p[r*6+5]=Ci.z+di.z;this.g.getAttribute("position").needsUpdate=!0}},Rc=(i,t,e=!1)=>new Ve({transparent:!0,depthWrite:!1,depthTest:e,side:Ee,uniforms:{...t,uTime:Bn.uTime},vertexShader:"varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec2 u;uniform float uTime;${i}${Hu}`}),Cc=class{constructor(t){z(this,"group",new Qe);z(this,"line");z(this,"under");z(this,"ring");z(this,"lineU");z(this,"ringU");z(this,"tail");z(this,"tailU",{c:{value:new Gt},d:{value:new Gt},a:{value:0}});z(this,"past",Array.from({length:26},()=>new E));z(this,"dust",[]);z(this,"dustG",new pe);z(this,"dustP",new Float32Array(420));z(this,"dustA",new Float32Array(280));z(this,"next",0);z(this,"bits");z(this,"paper",[]);z(this,"o",new He);z(this,"shown",0);z(this,"real",0);z(this,"clock",{value:0});z(this,"scale",{value:800});let e=Ot(t.paper),n=Ot(t.main),s=Ot(t.gold);this.lineU={c:{value:n},p:{value:e},g:{value:s},a:{value:0},len:{value:10},clock:this.clock},this.line=new Va(54,Rc("uniform vec3 c,p,g;uniform float a,len,clock;void main(){float s=abs(u.y);float w=fwidth(s)+.02;float out0=smoothstep(1.,1.-w*1.5,s);float in0=smoothstep(.62+w,.62-w,s);float k=fract(u.x*len*.62+s*.32-clock*1.7);float arrow=smoothstep(.0,.08,k)*smoothstep(.46,.38,k);vec3 col=mix(p,mix(c,p,arrow*.9),in0);float al=out0*a*smoothstep(0.,.09,u.x);gl_FragColor=vec4(col,al);",this.lineU)),this.line.mesh.renderOrder=70,this.under=new Va(54,Rc("uniform float a;void main(){float s=abs(u.y);gl_FragColor=vec4(.05,.02,.03,a*.26*smoothstep(1.,.3,s)*smoothstep(0.,.12,u.x));",{a:this.lineU.a},!0),!0),this.under.mesh.renderOrder=4,this.ringU={c:{value:n},p:{value:e},a:this.lineU.a,clock:this.clock},this.ring=new se(new We(1,1),Rc("uniform vec3 c,p;uniform float a,clock;void main(){vec2 q=u*2.-1.;float r=length(q);float w=fwidth(r)*1.4;float k=.62+.05*sin(clock*7.);float r1=smoothstep(.17+w,.17,abs(r-k));float r2=smoothstep(.085+w,.085,abs(r-k));float d=smoothstep(.2+w,.2,r);float d2=smoothstep(.12+w,.12,r);vec3 col=mix(p,c,max(r2,d2));gl_FragColor=vec4(col,max(r1,d)*a);",this.ringU)),this.ring.renderOrder=71,this.tailU.c.value.copy(e),this.tailU.d.value.copy(t.dark?s:n),this.tail=new Va(26,Rc("uniform vec3 c,d;uniform float a;void main(){float s=abs(u.y);float f=u.x*u.x;gl_FragColor=vec4(mix(d,c,smoothstep(.35,1.,u.x)*.85),a*f*smoothstep(1.,.25,s)*.82);",this.tailU,!0)),this.tail.mesh.renderOrder=30,this.dustG.setAttribute("position",new Bt(this.dustP,3)),this.dustG.setAttribute("of",new Bt(this.dustA,2));let r=new nr(this.dustG,new Ve({transparent:!0,depthWrite:!1,uniforms:{c:{value:Ot($t(t.earth[2],t.dark?t.haze:t.paper,t.dark?.15:.32))},scale:this.scale},vertexShader:"attribute vec2 of;varying float a;uniform float scale;void main(){a=of.y;vec4 e=modelViewMatrix*vec4(position,1.);gl_PointSize=min(of.x*scale/max(-e.z,.2),420.);gl_Position=projectionMatrix*e;}",fragmentShader:`varying float a;uniform vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);float k=smoothstep(1.,.1,r)*(.8+.2*sin(q.x*5.+a*30.)*sin(q.y*6.));gl_FragColor=vec4(c*(1.+.12*-q.y),k*a);${Hu}`}));r.frustumCulled=!1,r.renderOrder=28;for(let f=0;f<140;f++)this.dust.push({p:new E(0,-9,0),v:new E,t:9,T:1,s:0,grow:1,a:0});let a=new sr;a.moveTo(0,.062),a.lineTo(.042,0),a.lineTo(0,-.062),a.lineTo(-.042,0),this.bits=new qn(new ha(a),new Xn({side:Ee}),190),this.bits.frustumCulled=!1,this.bits.count=0;let o=[t.gold,t.main,t.paper,$t(t.gold,t.main,.5)];for(let f=0;f<190;f++)this.bits.setColorAt(f,Ot(o[f%4])),this.paper.push({p:new E(0,-9,0),v:new E,q:new E,w:new E,t:99,s:1});let l=oi(3),c=t.dark?46:90,h=new Float32Array(c*3),d=new Float32Array(c*2);for(let f=0;f<c;f++)h.set([(l()-.5)*13,.3+l()*l()*4.6,-1+l()*26],f*3),d.set([.4+l(),l()*40],f*2);let u=new pe;u.setAttribute("position",new Bt(h,3)),u.setAttribute("of",new Bt(d,2));let m=new nr(u,new Ve({transparent:!0,depthWrite:!1,uniforms:{c:{value:Ot(t.dark?t.gold:t.disc)},uTime:Bn.uTime,scale:this.scale},vertexShader:"attribute vec2 of;varying float a;uniform float uTime,scale;void main(){vec3 p=position;float t=uTime*.35+of.y;p+=vec3(sin(t*1.3)*.5,sin(t*.9+2.)*.3,cos(t*1.1)*.5);vec4 e=modelViewMatrix*vec4(p,1.);a=(.35+.65*pow(.5+.5*sin(t*3.),2.))*smoothstep(.6,2.2,-e.z)*smoothstep(24.,9.,-e.z);gl_PointSize=min(.032*of.x*scale/max(-e.z,.3),26.);gl_Position=projectionMatrix*e;}",fragmentShader:`varying float a;uniform vec3 c;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(c,smoothstep(1.,.0,r)*a*${t.dark?".8":".62"});${Hu}`}));m.frustumCulled=!1,m.renderOrder=50,this.group.add(this.under.mesh,this.line.mesh,this.ring,this.tail.mesh,r,this.bits,m)}size(t,e){this.scale.value=t/(2*Math.tan(e*Math.PI/360))}draw(t,e,n=1){if(this.shown=t?1:0,!t)return;let s=Ci.setFromMatrixPosition(e.matrixWorld).clone(),r=Math.hypot(t.b.x-t.a.x,t.b.z-t.a.z);this.lineU.len.value=r;let a=Math.min(n,1-(t.kind==="shot"?Math.min(.12,.2/r):0));this.line.set((l,c)=>Je(t,l/53*a,c),l=>(.052+.0175*Je(t,l,Tr).distanceTo(s))*Ut(1,.8,l),s),this.under.set((l,c)=>Je(t,l/53*n,c).setY(.03),()=>.2,s),this.ring.position.copy(t.b);let o=t.b.distanceTo(s);t.kind==="shot"?(this.ring.quaternion.copy(e.quaternion),this.ring.position.z+=.06,this.ring.scale.setScalar(.28+o*.021)):(this.ring.quaternion.setFromAxisAngle(Ci.set(1,0,0),-Math.PI/2),this.ring.position.y=.05,this.ring.scale.setScalar(t.kind==="pass"?1.7:.9)),this.ring.scale.multiplyScalar(Math.max(.001,ue(.86,1,n)))}puff(t,e,n,s){for(let r=0;r<e;r++){let a=this.dust[this.next++%this.dust.length],o=Math.random()*6.28,l=Math.random()*n;a.p.set(t.x+(Math.random()-.5)*.16,.05+Math.random()*.08,t.z+(Math.random()-.5)*.16),a.v.set(Math.cos(o)*l,.35+Math.random()*.8*n,Math.sin(o)*l),s&&a.v.addScaledVector(s,.6+Math.random()),a.t=0,a.T=.55+Math.random()*.75,a.s=.12+Math.random()*.2*n,a.grow=1.5+Math.random()*1.7,a.a=.32+Math.random()*.22}}party(t,e,n){this.paper.forEach((s,r)=>{let a=r%2?1:-1;s.p.set(t+a*(2.4+Math.random()*1.2),e+Math.random()*.6,n+(Math.random()-.5)*2.4),s.v.set(-a*(.6+Math.random()*2.6),3.4+Math.random()*4.2,(Math.random()-.3)*2.4),s.q.set(Math.random()*6,Math.random()*6,Math.random()*6),s.w.set(4+Math.random()*9,3+Math.random()*7,2+Math.random()*5),s.t=-Math.random()*.25,s.s=.75+Math.random()*.75}),this.bits.count=this.paper.length}clear(t){this.past.forEach(e=>e.copy(t)),this.tailU.a.value=0,this.dust.forEach(e=>{e.t=9}),this.bits.count=0}tick(t,e,n,s,r){this.real+=e,this.clock.value=this.real;let a=this.lineU.a;a.value+=(this.shown-a.value)*(1-Math.exp(-e*(this.shown?26:12))),this.line.mesh.visible=this.under.mesh.visible=this.ring.visible=a.value>.01;let o=this.past;if(n.distanceTo(o[25])>.001){o[25].copy(n);for(let h=24;h>=0;h--){let u=o[h].distanceTo(o[h+1]);u>.17&&o[h].lerp(o[h+1],1-.17/u)}}let l=this.tailU.a;l.value+=(ue(7,15,s)-l.value)*(1-Math.exp(-e*9)),this.tail.mesh.visible=l.value>.02,this.tail.mesh.visible&&this.tail.set((h,d)=>d.copy(o[h]),h=>.03+.2*h,r);let c=!1;if(this.dust.forEach((h,d)=>{h.t+=t;let u=h.t/h.T;u<1?(c=!0,h.v.multiplyScalar(Math.exp(-t*3.4)),h.p.addScaledVector(h.v,t),h.p.x+=.25*t,this.dustP.set([h.p.x,h.p.y,h.p.z],d*3),this.dustA[d*2]=h.s*(1+h.grow*Math.sqrt(u))*2,this.dustA[d*2+1]=h.a*ue(0,.08,u)*(1-u)**1.4):this.dustA[d*2+1]=0}),this.dustG.getAttribute("position").needsUpdate=this.dustG.getAttribute("of").needsUpdate=!0,this.bits.count){let h=0;this.paper.forEach((d,u)=>{if(d.t+=t,d.t>0&&d.p.y>.015){h++,d.v.y-=6.4*t;let f=Math.exp(-t*2.1);d.v.multiplyScalar(f),d.p.addScaledVector(d.v,t),d.p.x+=Math.sin(d.t*5+u)*.5*t,d.q.addScaledVector(d.w,t),d.p.y<=.015&&(d.p.y=.015,d.q.set(-Math.PI/2,0,d.q.z))}let m=this.o;m.position.copy(d.p),m.rotation.set(d.q.x,d.q.y,d.q.z),m.scale.setScalar(d.t>0?d.s:0),m.updateMatrix(),this.bits.setMatrixAt(u,m.matrix)}),this.bits.instanceMatrix.needsUpdate=!0}}};var Pc=class{constructor(t){z(this,"group",new Qe);z(this,"frame");z(this,"panels",[]);z(this,"stir",0);let e=Ot(t.dark?$t(t.paper,t.ink,.12):t.paper),{w:n,h:s,d:r,r:a}=za,o=[],l=(m,f,v)=>{let p=f.clone().sub(m),g=p.length(),y=new jt().makeTranslation(0,0,0),_=new bi(v,v,g,10);_.translate(0,g/2,0);let b=new E(0,1,0),T=p.normalize(),S=new E().crossVectors(b,T),x=Math.acos(b.dot(T));S.length()>1e-5&&y.makeRotationAxis(S.normalize(),x),y.setPosition(m),o.push({g:_,m:y,c:e})},c=n/2,h=Math.hypot(s,r);l(new E(-c,0,0),new E(-c-.015,s+a,0),a),l(new E(c,0,0),new E(c+.02,s+a,.01),a),l(new E(-c-.12,s,0),new E(c+.14,s+.02,.005),a*.96);for(let m of[-1,1])l(new E(m*c,s-.02,0),new E(m*c,.02,-r),a*.5),l(new E(m*c,.02,0),new E(m*c,.02,-r),a*.4);l(new E(-c,.02,-r),new E(c,.02,-r),a*.4),this.frame=new se(Ti(o),sn({vertexColors:!0},{rim:.4,uniforms:{rust:{value:Ot($t(t.earth[1],t.ink,.3))}},head:`uniform vec3 rust;${wr}`,color:"float w=n2(vec2(vAt.x*4.+vAt.z*3.,vAt.y*2.6))*.6+n2(vec2(vAt.x*17.+vAt.z*13.,vAt.y*11.))*.4;float m=smoothstep(.60,.70,w+.16*smoothstep(.7,.0,vAt.y));diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.2*w),rust*(.7+.6*n2(vAt.xy*40.)),m);diffuseColor.rgb=mix(diffuseColor.rgb,rust,smoothstep(.35,.0,vAt.y)*.45);"})),this.group.add(this.frame);let d=Ar(128,128,m=>{m.clearRect(0,0,128,128),m.strokeStyle="#fff",m.lineWidth=7,m.lineCap="round";for(let[f,v,p,g]of[[-8,-8,136,136],[136,-8,-8,136]])m.beginPath(),m.moveTo(f,v),m.lineTo(p,g),m.stroke();m.fillStyle="#fff",m.beginPath(),m.arc(64,64,8,0,7),m.fill()});d.wrapS=d.wrapT=En;let u=sn({map:d,transparent:!0,side:Ee,depthWrite:!1,color:Ot(t.paper),opacity:t.dark?.8:.92},{rim:.2});this.panels.push(this.panel(new E(0,r/h,-s/h),21,11,(m,f,v)=>v.set((m*2-1)*c,s*(1-f),-r*f),(m,f)=>f===0||f===10||m===0||m===20,n,Math.hypot(s,r)));for(let m of[-1,1])this.panels.push(this.panel(new E(m,0,0),8,11,(f,v,p)=>p.set(m*c,s*(1-v),-r*v*f),(f,v)=>f===0||v===0||v===10||f===7,r,s));for(let m of this.panels){let f=new se(m.g,u);f.renderOrder=20,f.frustumCulled=!1,this.group.add(f)}for(let m=0;m<90;m++)this.tick(1/60)}panel(t,e,n,s,r,a,o){let l=e*n,c=new Float32Array(l*3),h=new Float32Array(l*2),d=new Uint8Array(l),u=[],m=[],f=new E;for(let g=0;g<n;g++)for(let y=0;y<e;y++){let _=g*e+y;s(y/(e-1),g/(n-1),f).toArray(c,_*3),h[_*2]=y/(e-1)*a*5.6,h[_*2+1]=g/(n-1)*o*5.6,d[_]=r(y,g)?1:0,y+1<e&&g+1<n&&u.push(_,_+1,_+e,_+1,_+e+1,_+e)}let v=(g,y)=>m.push({a:g,b:y,l:Math.hypot(c[g*3]-c[y*3],c[g*3+1]-c[y*3+1],c[g*3+2]-c[y*3+2])*1.07});for(let g=0;g<n;g++)for(let y=0;y<e;y++){let _=g*e+y;y+1<e&&v(_,_+1),g+1<n&&v(_,_+e)}let p=new pe;return p.setAttribute("position",new Bt(c,3)),p.setAttribute("uv",new Bt(h,2)),p.setIndex(u),p.computeVertexNormals(),{out:t,cols:e,rows:n,p:c,old:c.slice(),pin:d,rest:m,g:p}}tick(t,e){let n=e&&e.p.z<.3&&e.p.z>-za.d-1.4&&Math.abs(e.p.x)<za.w/2+1.2&&e.p.y<za.h+.9;if(n&&(this.stir=2.6),this.stir-=t,this.stir<0&&!n)return;let s=Math.min(t,1/40)/2,r=e?e.r*1.35:0;for(let a=0;a<2;a++)for(let o of this.panels){let{p:l,old:c,pin:h,rest:d,out:u}=o,m=.965**(s*120);for(let f=0;f<h.length;f++){if(h[f])continue;let v=f*3;for(let p=0;p<3;p++){let g=(l[v+p]-c[v+p])*m;c[v+p]=l[v+p],l[v+p]+=g+(p===1?-4.5*s*s:0)}}if(n)for(let f=0;f<h.length;f++){if(h[f])continue;let v=f*3,p=l[v]-e.p.x,g=l[v+1]-e.p.y,y=l[v+2]-e.p.z,_=p*u.x+g*u.y+y*u.z,b=Math.hypot(p-_*u.x,g-_*u.y,y-_*u.z);if(b<r+.12){let T=Math.sqrt(Math.max(0,(r+.12)**2-b*b))*.9-.05-_;T>0&&(l[v]+=u.x*T,l[v+1]+=u.y*T,l[v+2]+=u.z*T)}}for(let f=0;f<4;f++)for(let{a:v,b:p,l:g}of d){let y=v*3,_=p*3,b=l[_]-l[y],T=l[_+1]-l[y+1],S=l[_+2]-l[y+2],x=Math.hypot(b,T,S);if(x<=g)continue;let M=(x-g)/x,P=h[v]?0:h[p]?1:.5,R=h[p]?0:h[v]?1:.5;l[y]+=b*M*P,l[y+1]+=T*M*P,l[y+2]+=S*M*P,l[_]-=b*M*R,l[_+1]-=T*M*R,l[_+2]-=S*M*R}for(let f=0;f<h.length;f++)l[f*3+1]<.02&&(l[f*3+1]=.02);o.g.getAttribute("position").needsUpdate=!0}for(let a of this.panels)a.g.computeVertexNormals()}};var yb=new Fn,_b=new Be,Nc=new E,bb=new E(1,1,1),fm=new jt,Ic=new jt,Lc=new jt,Wu=(i,t,e,n,s=0,r=0,a=0)=>i.compose(Nc.set(t,e,n),_b.setFromEuler(yb.set(s,r,a,"YXZ")),bb),Mb=[[-.095,.24],[.095,.24],[-.095,-.25],[.095,-.25]],Dc={x:.17,a:Math.asin(.17/(li.r+li.t))},Fc=class{constructor(t,e){z(this,"group",new Qe);z(this,"body");z(this,"head");z(this,"fore");z(this,"hind");z(this,"tyre",new Qe);z(this,"a",0);z(this,"v",0);z(this,"was",0);z(this,"ph",[0,0,0]);z(this,"yaw",[0,0,0]);z(this,"go",[0,0,0]);let n=p=>Ot(t.dark?$t(p,t.ink,.22):p),s=Ot(t.gold),r=sn({color:16777215,side:Ee},{rim:t.dark?.3:.5,uniforms:{uCoat:{value:n(bt(.9,.035,76))},uBrown:{value:n(bt(.42,.075,48))},uHorn:{value:n(bt(.5,.035,65))},uHoof:{value:n(bt(.26,.025,40))},uNose:{value:n(bt(.5,.07,28))},uTag:{value:s},uDust:{value:Ot($t(t.earth[1],t.earth[2],.35))}},vertexHead:"attribute vec2 kind;varying vec3 vRest;varying vec3 vN0;varying float vSky;flat varying int vKind;",vertex:"vRest=position;vN0=normal;vSky=kind.y;vKind=int(kind.x*255.+.5);",head:`varying vec3 vRest;varying vec3 vN0;varying float vSky;flat varying int vKind;uniform vec3 uCoat,uBrown,uHorn,uHoof,uNose,uTag,uDust;
            float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
            float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+1.),f.x),f.y),f.z);}
            float hair_=0.;uniform float uPiece;`,color:`vec3 c=uCoat;
            if(vKind==0||vKind==6){
              // Brown in patches, as if somebody had spilt coffee on it. Hair lies towards the tail and down.
              vec3 lay=vec3(vRest.x*190.,vRest.y*95.,vRest.z*42.);
              hair_=n3(lay)+.5*n3(lay*2.1+7.);
              float p=n3(vRest*vec3(6.5,5.,6.)+vec3(2.3,1.7,uPiece*4.1))+.13*(n3(vRest*46.)-.5);
              float spot=smoothstep(.55,.60,p);
              if(uPiece>.5&&uPiece<1.5)spot=max(smoothstep(.035,.055,abs(vRest.x)-.012+.01*n3(vRest*70.)),step(5.5,float(vKind)))*smoothstep(.235,.20,vRest.z);
              if(uPiece>1.5)spot=max(spot*step(-.12,vRest.y),smoothstep(-.215,-.245,vRest.y+.03*n3(vRest*60.)));
              if(uPiece<.5)spot=max(spot,smoothstep(.022,.012,abs(vRest.x))*step(.09,vRest.y)*.8);
              c=mix(uCoat,uBrown,spot);
              c*=.72+.40*hair_;
              if(uPiece>.5&&uPiece<1.5)c=mix(c,uNose,smoothstep(.232,.252,vRest.z-vRest.y*.1));
              if(vKind==6)c=mix(c,uNose*1.2,gl_FrontFacing?0.:.45);
            }else if(vKind==1){c=uHorn*(.72+.45*n3(vec3(length(vRest.yz)*170.,vRest.x*30.,1.)));}
            else if(vKind==2)c=uHoof;
            else if(vKind==4){
              // An eye like no other: gold, with a pupil that lies down.
              vec2 q=(vRest.zy-vec2(.066,.036));c=mix(vec3(.55,.33,.07),vec3(.10,.05,.02),smoothstep(.008,.0125,length(q)));
              c=mix(c,vec3(.006),smoothstep(1.,.7,length(q/vec2(.0080,.0030))));c=mix(c,vec3(1.),smoothstep(.0028,.0014,length(q-vec2(.004,.005))));
            }else if(vKind==5)c=uTag*(.8+.3*n3(vRest*90.));
            // Red earth on its legs.
            if(uPiece>1.5)c=mix(c,uDust,smoothstep(-.10,-.38,vRest.y)*.5*(.4+.8*n3(vRest*30.)));
            c*=mix(.38,1.,vSky);diffuseColor.rgb=c;`,bend:"if(vKind==0)normal=normalize(normal+.42*smoothstep(12.,3.,distance(vAt,cameraPosition))*(vec3(n3(vRest*vec3(190.,95.,42.)+3.),n3(vRest*vec3(190.,95.,42.)+19.),n3(vRest*vec3(190.,95.,42.)+31.))-.5));",open:"mix(.5,1.,vSky)",light:"if(vKind==4||vKind==2){vec3 h=normalize(normalize((viewMatrix*vec4(6.,9.,20.,0.)).xyz)+eye);outgoingLight+=vec3(.5)*pow(clamp(dot(normal,h),0.,1.),50.);}"}),a=(p,g)=>{let y=Wp(r,{uPiece:{value:["body","head","fore","hind"].indexOf(p)}}),_=new qn(e[p],y,g);return _.count=0,_.frustumCulled=!1,_.castShadow=_.receiveShadow=!0,this.group.add(_),_};this.body=a("body",3),this.head=a("head",3),this.fore=a("fore",6),this.hind=a("hind",6);let o=n(bt(.9,.055,88)),l=n(bt(.27,.015,280)),c=li.r,h=li.t,d=[],u=p=>new ji(p,.022,6,14).rotateY(Math.PI/2);for(let p of[-1,1])d.push({g:u(h+.012).translate(0,c,0).rotateZ(-p*Dc.a),c:o});for(let p=0;p<30;p++)d.push({g:new Ki(.035,.03,h*1.5).translate(0,c+h*.98,0).rotateZ(p/30*Math.PI*2),c:l});let m=new se(Ti([{g:new ji(c,h,12,36).scale(1,1,.92),c:l},{g:new ji(c,h*.62,10,36).translate(0,0,h*.5),c:s},{g:new ji(c,h*.24,6,36).translate(0,0,h*.98),c:Ot(t.paper)},...d]),sn({vertexColors:!0},{rim:.4}));m.castShadow=!0;let f=new se(Ti([-1,1].map(p=>({g:new bi(.022,.022,1,6).translate(p*Dc.x,-.5,0),c:o}))),m.material),v=new se(Ti([-1,1].map(p=>({g:u(Xe.r+.014).translate(p*Dc.x,0,0),c:o}))),m.material);f.castShadow=!0,this.tyre.add(m,f,v),this.tyre.visible=!1,this.group.add(this.tyre)}set(t){this.body.count=this.head.count=t.goats.length,this.fore.count=this.hind.count=t.goats.length*2,t.goats.forEach((n,s)=>{this.ph[s]=0,this.yaw[s]=n.yaw,this.go[s]=0}),this.a=this.v=this.was=0;let e=t.tyre;this.tyre.visible=!!e,e&&(this.tyre.position.set(e.x,Xe.h,0),this.tyre.children[0].position.set(0,e.y-Xe.h,0),this.tyre.children[1].scale.y=Xe.h-e.y-(li.r+li.t)*Math.cos(Dc.a)),this.tick(0,t)}tick(t,e){let n=e.tyre;n&&(n.hits!==this.was&&(this.was=n.hits,this.v+=n.push),this.v+=(-(9.8/.9)*Math.sin(this.a)-.5*this.v)*t,this.a+=this.v*t,this.tyre.rotation.x=this.a,this.tyre.position.x=n.x),e.goats.forEach((s,r)=>{Nc.lerpVectors(s.was,s.at,e.between);let a=Nc.x,o=Nc.z,l=s.speed,c=s.yaw-this.yaw[r];c-=Math.round(c/(Math.PI*2))*Math.PI*2,this.yaw[r]+=c*(1-Math.exp(-7*t)),this.ph[r]+=l*t*5.2,this.go[r]=kn(this.go[r],Math.min(1,l/1.1),8,t);let h=this.ph[r],d=this.go[r],u=s.hop>0?ue(0,.12,.62-s.hop)*4*(s.hop/.62)*(1-s.hop/.62):0,m=.6+Math.abs(Math.sin(h))*.018*d+u*.34,f=s.hop>0?1:0;Wu(Lc,a,m,o,u*-.22,this.yaw[r],Math.sin(h)*.02*d),this.body.setMatrixAt(r,Lc),Wu(Ic,0,.31,.47,f?-.35:.12*Math.sin(h*2)*d+(1-d)*(.05+.05*Math.sin(e.time*.9+r)),(1-d)*.35*Math.sin(e.time*.7+r*2)),this.head.setMatrixAt(r,fm.multiplyMatrices(Lc,Ic)),Mb.forEach(([v,p],g)=>{let y=Math.sin(h+(g===0||g===3?0:Math.PI));Wu(Ic,v,-.2,p,f?(p>0?-.5:.5)*u*2:y*.5*d,0,0),(g<2?this.fore:this.hind).setMatrixAt(r*2+(g&1),fm.multiplyMatrices(Lc,Ic))})}),this.body.instanceMatrix.needsUpdate=this.head.instanceMatrix.needsUpdate=this.fore.instanceMatrix.needsUpdate=this.hind.instanceMatrix.needsUpdate=!0}};var Sb=new Be,Ga=new E,Ha=class{constructor(t,e,n,s){z(this,"gl",t);z(this,"look");z(this,"cam",new ln(54,.46,.08,900));z(this,"scene",new ps);z(this,"film");z(this,"act");z(this,"fx");z(this,"cast");z(this,"world");z(this,"goal");z(this,"props");z(this,"ball");z(this,"sun");z(this,"t",0);z(this,"h",1);let r=this.look=Gp(e),a=this.scene;t.shadowMap.enabled=!0,t.shadowMap.type=_s,this.world=new _c(r,s),this.goal=new Pc(r),this.world.bake(t,r);let o=u=>({who:["kiame","nayma","zeca","edson"][u],skin:[0,2,1,3][u],shirt:r.main,shorts:r.paper,trim:r.gold,shoe:u===2?null:[r.gold,r.paper,null,r.ink][u],number:[10,7,9,8][u],digits:r.main[0]>.8?r.ink:r.paper,beard:u===3?.8:0}),l=u=>({who:["beto","luena","nelo","tito","dito"][u],skin:[1,4,3,2,0][u],shirt:r.foe,shorts:r.foeTrim,trim:$t(r.foeTrim,r.main,.25),shoe:u===1?null:[r.ink,null,r.gold,r.paper,r.foeTrim][u],number:3+u,digits:r.foeTrim,beard:u===3?.9:0}),c=u=>({who:Da[(u*3+2)%Da.length],skin:u*3%5,shirt:[r.gold,r.paper,r.main,$t(r.main,r.paper,.55)][u%4],shorts:r.foeTrim,trim:r.paper,shoe:null,number:0,digits:r.paper,size:.88+.03*(u%3)});this.cast=new wc(r,n,[...Array.from({length:Fu+1},(u,m)=>o(m)),...Array.from({length:Uu},(u,m)=>l(m)),{who:"manel",skin:0,shirt:r.gold,shorts:r.ink,trim:r.ink,shoe:r.paper,number:1,digits:r.ink,keeper:!0,beard:1},...this.world.seats.map((u,m)=>c(m))]),this.props=new Fc(r,s.goat),this.act=new xc(this.cast,this.world.seats),this.film=new Ec(this.cam,this.act),this.fx=new Cc(r),this.ball=new se(new Bi(ge,30,22),sn({color:Ot($t(r.paper,r.earth[2],.1))},{rim:.8,uniforms:{spot:{value:Ot(r.dark?$t(r.main,r.ink,.35):$t(r.main,r.ink,.45))}},vertexHead:"varying vec3 vOb;",vertex:"vOb=position;",head:"varying vec3 vOb;uniform vec3 spot;",color:"vec3 o=normalize(vOb);float a=0.,b=0.;vec3 k[6];k[0]=vec3(0.,.8507,.5257);k[1]=vec3(0.,.8507,-.5257);k[2]=vec3(.5257,0.,.8507);k[3]=vec3(-.5257,0.,.8507);k[4]=vec3(.8507,.5257,0.);k[5]=vec3(.8507,-.5257,0.);for(int i=0;i<6;i++){float d=abs(dot(o,k[i]));if(d>a){b=a;a=d;}else if(d>b)b=d;}float w=fwidth(a)+.002;diffuseColor.rgb=mix(diffuseColor.rgb,spot,smoothstep(.925-w,.925+w,a));float e=fwidth(a-b)+.004;diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.018+e,abs(a-b)))*(.93+.07*sin(o.x*9.+o.y*7.));"})),this.ball.castShadow=!0;let h=this.sun=new lr(Ot(r.sun),r.sunPower);h.castShadow=!0,h.shadow.mapSize.set(1536,1536),Object.assign(h.shadow.camera,{left:-8,right:8,top:13,bottom:-10,near:1,far:90}),h.shadow.bias=-7e-4,h.shadow.normalBias=.02;let d=new lr(Ot(r.fill),r.fillPower);d.position.set(6,9,20),a.add(this.world.group,this.goal.group,this.cast.group,this.props.group,this.ball,this.fx.group,h,h.target,d,new pa(Ot(r.above),Ot(r.below),r.airPower)),this.act.onStep=(u,m)=>this.fx.puff(u,m>1?4:2,.35*m)}size(t,e,n){this.h=e*n,this.cast.near=n>=1.4||n>=Math.min(devicePixelRatio||1,2)?8.5:4.5,this.gl.setPixelRatio(n),this.gl.setSize(t,e,!1),this.cam.aspect=t/e,this.cam.updateProjectionMatrix()}set(t){this.act.place(t),this.props.set(t),this.fx.clear(t.ball.p),this.ball.quaternion.identity(),this.fx.draw(null,this.cam)}aim(t,e=1){this.fx.draw(t,this.cam,e)}hear(t,e){let n=e.ball.p;t.kind==="strike"?(Ga.copy(e.ball.v).setLength(1.6),this.fx.puff(n,12,1,Ga),this.film.bump(.35)):t.kind==="bounce"?this.fx.puff(Ga.set(t.x,0,t.z),4,wb(t.v/5)*.8):t.kind==="post"?this.film.bump(1):t.kind==="save"||t.kind==="block"?this.film.bump(.6):t.kind==="goat"?(this.film.bump(.7),this.fx.puff(Ga.set(n.x,0,n.z),10,.8)):t.kind==="tyre"?this.film.bump(.8):t.kind==="land"&&e.keeper?this.fx.puff(e.keeper.at,16,1):t.kind==="goal"&&this.film.bump(.8)}tick(t,e,n,s){this.t+=t,this.act.tick(t,n,this.t),this.cast.tick(t);let r=this.act.ball,a=n.ball.roll,o=a.length();this.ball.position.copy(r),o>.01&&this.ball.quaternion.premultiply(Sb.setFromAxisAngle(Ga.copy(a).divideScalar(o),Math.min(o,26)*t)),this.cast.update(r,ge,this.cam.position),this.props.tick(t,n),this.goal.tick(t,n.scored?{p:r,r:ge}:void 0),this.film.tick(e,n,s),this.world.tick(this.t,this.cam),this.fx.size(this.h,this.cam.fov),this.fx.tick(t,e,r,n.phase==="aim"?0:n.ball.v.length(),this.cam.position);let l=Math.min(24,Math.max(2,this.cam.position.z-9));this.sun.target.position.set(0,0,l),this.sun.position.copy(this.world.light).multiplyScalar(42).add(this.sun.target.position)}draw(){this.gl.render(this.scene,this.cam)}gone(){this.world.gone(),this.cast.gone(),this.sun.shadow.map?.dispose(),this.scene.traverse(t=>{let e=t;e.geometry?.dispose();let n=e.material;if(n)for(let s of Array.isArray(n)?n:[n]){for(let r of Object.values(s))r instanceof tn&&r.dispose();s.dispose()}})}},wb=i=>Math.min(1,Math.max(0,i));var r2=new URLSearchParams(location.search),Qt=i=>document.getElementById(i),Eb={pt:{why:{saved:"Defesa",blocked:"Bloqueado",wide:"Ao lado",over:"Por cima",post:"No poste",lost:"Fora",short:"Faltou for\xE7a",goat:"No cabrito",stolen:"Roubaram a bola",spring:"Voou do poste!",late:"Passou o tempo"},aim:{goal:"Golo",bend:"Em arco",corner:"No canto",first:"\xC0 primeira",post:"No poste",tyre:"No pneu"},goal:"GoLo",next:"Pr\xF3xima",again:"Outra vez",send:"Enviar",sent:"Enviado",plays:"Jogadas",close:"Fechar",paused:"Em pausa",go:"Toque para continuar",from:i=>`${i} marcou assim`,yours:"A sua vez",more:i=>`Superou ${i}`,same:i=>`Igualou ${i}`,less:i=>`${i} fez melhor`,caps:i=>i===1?"1 rolha":`${i} rolhas`,has:i=>i?", ganha":", por ganhar",skip:"Passar \xE0 frente",duel:"Duelo",wait:"\xC0 espera de algu\xE9m",mine:"A sua vez",turn:i=>`Remata ${i}`,waits:i=>`\xC0 espera de ${i}`,won:"Vit\xF3ria",wonBy:i=>`Ganhou ${i}`,draw:"Empate",rematch:"Desforra",alone:"Jogar sozinho",left:i=>`${i} saiu`,kept:"Se voltar, continuam de onde estavam.",place:i=>`${i}.\xBA no quadro da conversa`,side:(i,t)=>`${i}, ${t===1?"1 rolha":`${t} rolhas`}`,none:"Este telem\xF3vel n\xE3o consegue abrir o jogo.",failed:"N\xE3o foi poss\xEDvel carregar o jogo. Verifique a liga\xE7\xE3o e abra-o de novo.",list:(i,t)=>`Jogadas, ${i} de ${t} rolhas`,play:i=>`Jogada ${i}`},en:{why:{saved:"Saved",blocked:"Blocked",wide:"Wide",over:"Over",post:"Off the post",lost:"Out",short:"Too soft",goat:"Hit the goat",stolen:"They took it",spring:"Off the post!",late:"Time is up"},aim:{goal:"Goal",bend:"Bent it",corner:"Top corner",first:"First try",post:"Off the post",tyre:"Through it"},goal:"GoAL",next:"Next",again:"Again",send:"Send",sent:"Sent",plays:"Plays",close:"Close",paused:"Paused",go:"Tap to go on",from:i=>`${i} scored like this`,yours:"Your turn",more:i=>`You did better than ${i}`,same:i=>`You matched ${i}`,less:i=>`${i} did better`,caps:i=>i===1?"1 cap":`${i} caps`,has:i=>i?", won":", not yet",skip:"Skip this one",duel:"Duel",wait:"Waiting for somebody",mine:"Your shot",turn:i=>`${i} shoots`,waits:i=>`Waiting for ${i}`,won:"You won",wonBy:i=>`${i} won`,draw:"A draw",rematch:"Rematch",alone:"Play alone",left:i=>`${i} left`,kept:"If they come back, you go on from where you were.",place:i=>`Number ${i} on the board of the chat`,side:(i,t)=>`${i}, ${t===1?"1 cap":`${t} caps`}`,none:"This phone cannot open the game.",failed:"The game could not be loaded. Check the connection and open it again.",list:(i,t)=>`Plays, ${i} of ${t} caps`,play:i=>`Play ${i}`}},Rb=i=>{let t="";for(let e=0;e<=126;e++){let n=e/126*Math.PI*2,s=i*(1+.045*Math.cos(n*21));t+=`${e?"L":"M"}${(s*Math.sin(n)).toFixed(2)} ${(-s*Math.cos(n)).toFixed(2)}`}return t+"Z"},Cb=Rb(28),Pb="M-2 -12h4v3h3v3h3v3h3v6h-3v3h-3v3h-3v3h-4v-3h-3v-3h-3v-3h-3v-6h3v-3h3v-3h3z",Uc=(i,t="")=>`<svg viewBox="-32 -32 64 64" class="cap${i?" on":""}" aria-hidden="true"><path class="rim" d="${Cb}"/>${i?'<circle class="lip" r="21.5"/><path class="shine" d="M-15.5 -11.5A19.5 19.5 0 0 1 6 -18.6"/>':""}${t||`<path class="dia" d="${Pb}"/>`}</svg>`;globalThis.FinalizationRegistry??(globalThis.FinalizationRegistry=class{register(){}unregister(){}});globalThis.WeakRef??(globalThis.WeakRef=class{constructor(i){z(this,"it",i)}deref(){return this.it}});async function Ib(){await ie.ready();let i=Eb[ie.pt?"pt":"en"],t=ie.pt?0:1,e=document.documentElement,n=Qt("street"),s=!1;e.lang=ie.pt?"pt":"en",Qt("send").hidden=!ie.can("share");let r;try{r=new nc({canvas:n,antialias:!0,powerPreference:"high-performance",preserveDrawingBuffer:s})}catch{Qt("word").textContent=i.none,e.dataset.at="none",ie.painted();return}let a,o;try{let V=[0,0],tt=dt=>Dt=>(V[dt]=Dt,ie.progress(V[0]*.55+V[1]*.45));[a,o]=await Promise.all([zp(tt(0)),qp(tt(1))])}catch(V){console.error(V),Qt("word").textContent=i.failed,e.dataset.at="none",ie.painted();return}let l=new fc;l.off=s||!1;let c=ie.storage.get("caps",{}),h=ie.storage.get("open",1);for(;h<en.length&&c[h];)h++;let d=()=>Object.values(c).reduce((V,tt)=>V+tt.filter(Boolean).length,0),u=Pp(ie.start?.data),m=ie.start?.from||(ie.pt?"Algu\xE9m":"Someone"),f=new Ha(r,ie.theme,a,o),v=new Ia(f.cam),p=new lc(Math.min(devicePixelRatio||1,2),.9);f.film.calm=ie.calm;let g=()=>f.size(innerWidth,innerHeight,p.now);g();let y=()=>{let V=f.look,tt=e.style,dt=ie.insets,[Dt,Kt]=[$t(V.gold,V.paper,.18),$t(V.gold,V.ink,.28)];vp(tt,{accent:V.gold,"accent-lit":Dt,"accent-deep":Kt,ink:V.ink,paper:V.paper,main:V.main}),tt.setProperty("--top",`${dt.top}px`),tt.setProperty("--bottom",`${dt.bottom}px`),e.dataset.dark=String(V.dark)};y();let _=u?.level??en[Ft(Number(h)-1,0,en.length-1)],b=0,T=!1,S=0,x=[],M=0,P=u?"friend":"play",R=0,C=new ci(_,V=>B(V)),N=C,L=(V,tt)=>{let dt=Qt(V);dt.textContent!==tt&&(dt.textContent=tt)},k=V=>{e.dataset.at=V},W=(V,tt=!1)=>{let dt=Qt("word");if(dt.className=tt?"woven":V?"said":"",dt.removeAttribute("aria-label"),!tt){dt.textContent=V;return}let Dt=dc(V);dt.setAttribute("aria-label",V.toUpperCase()),dt.innerHTML=`<svg viewBox="-1 -1 ${Dt.w+3} 12" aria-hidden="true">${[1,0].map(Kt=>Dt.cells.map(le=>`<rect class="${Kt?"back":"front"}" x="${le.x+Kt}" y="${le.y+Kt}" width="${le.w+.03}" height="1.03" style="--d:${le.n*60+le.y*14}ms"/>`).join("")).join("")}</svg>`},j=()=>{Qt("no").innerHTML=Uc(!0,`<text y="8" text-anchor="middle">${_.id}</text>`),L("name",_.name[t]),Qt("aims").innerHTML=_.aims.map((V,tt)=>`<span class="${c[_.id]?.[tt]?"on":""}"><u></u>${i.aim[V]}</span>`).join(""),Qt("all").innerHTML=`${Uc(!0)}<b>${d()}</b>`,Qt("all").setAttribute("aria-label",i.list(d(),en.length*3))},G=(V,tt)=>{delete e.dataset.again,_=V,P="play",C=N=new ci(V,dt=>B(dt)),f.set(C),f.film.go(tt==="open"?"open":"aim",tt==="fly"?.9:0),S=0,R=0,ct=0,W(""),j(),k("aim"),Qt("skip").hidden=M<4||_.id===en.length,e.toggleAttribute("data-first",tt==="open")},it=()=>{_=u.level,P="friend",C=N=new ci(_,tt=>B(tt)),C.script=cc(u.lines);let V=0;for(;C.ticks<u.lines[0].t-90&&V++<72e3;)C.step(1/120);f.set(C),f.film.go("aim"),S=0,R=0,j(),k("friend"),L("who",i.from(m))},Z=!1,B=V=>{P!=="again"&&!Z&&(V.kind==="strike"?(l.breath(!1),l.kick(Ft((C.path.speed-12)/16)),ie.haptic("firm")):V.kind==="received"?l.touch(.6):V.kind==="bounce"?l.touch(Ft(V.v/7)):V.kind==="post"?(l.post(),ie.haptic("firm")):V.kind==="save"||V.kind==="block"?(l.slap(),ie.haptic("light")):V.kind==="land"?l.fall():V.kind==="spring"?(l.post(),ie.haptic("firm")):V.kind==="goat"?(l.bleat(),ie.haptic("firm")):V.kind==="tyre"&&(l.rubber(),ie.haptic("light"))),f.hear(V,N),V.kind==="strike"?f.film.go(P==="again"&&O===1?"above":P==="again"&&O===0?"side":"follow"):V.kind==="received"?(f.film.go("aim",.5),(P==="play"||P==="mine")&&k("aim"),ct=0):V.kind==="goal"?(f.film.go("net"),S=0,R=0,P!=="again"&&(Z||(l.net(),l.goal(),P!=="theirs"&&ie.haptic("win")),x=V.caps.map((tt,dt)=>tt&&(_.aims[dt]!=="first"||b===0)),k("goal"),W(i.goal,!0))):V.kind==="miss"&&P==="friend"?(S=0,R=9,L("who",i.yours)):V.kind==="miss"&&P!=="again"&&(S=0,R=0,Z||l.oh(),wt||(b++,M++),k("miss"),W(i.why[V.why]))},O=0,$=()=>{let V=c[_.id]??[0,0,0],tt=_.aims.map((Kt,le)=>V[le]||(x[le]?1:0));c[_.id]=tt,ie.storage.set("caps",c),rt(),M=0;let dt=x.filter(Boolean).length;Qt("caps").innerHTML=_.aims.map((Kt,le)=>`<li${x[le]?"":' class="no"'} style="--i:${le}">${Uc(x[le])}<span>${i.aim[Kt]}<s>${i.has(x[le])}</s></span></li>`).join(""),L("versus",u&&_===u.level?dt>u.caps?i.more(m):dt===u.caps?i.same(m):i.less(m):""),L("sendit",i.send),Qt("send").disabled=!1;let Dt=_.id===en.length;L("next",Dt?i.plays:i.next),j(),k("end"),x.forEach((Kt,le)=>setTimeout(()=>{e.dataset.at==="end"&&l.cap(le,Kt)},320+le*190))},rt=()=>{_.id!==h||_.id===en.length||(h=_.id+1,ie.storage.set("open",h))},X=()=>{P="again",e.dataset.again="";let V=C.drawn[0]?.at??0,tt=new ci(_,dt=>B(dt));for(tt.script=C.drawn.slice();tt.ticks<V-45;)tt.step(1/120);N=tt,f.set(tt),f.film.go(O===1?"above":O===0?"side":"aim"),S=0,R=0};Qt("again").onclick=()=>{l.wake(),l.tick(),b=0,G(_,"cut")},Qt("next").onclick=()=>{l.wake(),l.tick(),b=0,_.id===en.length?at(!0):G(en[Math.min(_.id,h-1)],"cut")},Qt("skip").onclick=()=>{l.wake(),b=M=0,rt(),G(en[Math.min(_.id,h-1)],"cut")},Qt("send").onclick=async()=>{let V=Qt("send"),tt=x.filter(Boolean).length;V.disabled=!0,await ie.share({title:"Trumuno",text:`${_.name[t]} \xB7 ${i.caps(tt)}`,line:Np(C.shot),data:wu(_,tt,C.drawn)})?L("sendit",i.sent):V.disabled=!1};let at=V=>{if(e.toggleAttribute("data-list",V),Qt("list").toggleAttribute("inert",!V),!V){Qt("all").focus({preventScroll:!0});return}L("plays",i.plays),Qt("close").setAttribute("aria-label",i.close),Qt("grid").innerHTML=en.map(tt=>{let dt=c[tt.id]??[],Dt=tt.id>h&&!dt.length;return`<li><button data-n="${tt.id}" ${Dt?"disabled":""} ${tt===_?'aria-current="true"':""} aria-label="${i.play(tt.id)}: ${tt.name[t]}, ${i.caps(dt.filter(Boolean).length)}">${Uc(!Dt,`<text y="8" text-anchor="middle">${tt.id}</text>`)}<i>${[0,1,2].map(Kt=>`<u class="${dt[Kt]?"on":""}"></u>`).join("")}</i><span>${tt.name[t]}</span></button></li>`}).join(""),Qt("close").focus({preventScroll:!0})};Qt("all").onclick=()=>{l.wake(),l.tick(),at(!0)},Qt("close").onclick=()=>at(!1),Qt("grid").onclick=V=>{let tt=V.target.closest("button");tt&&(l.wake(),l.tick(),at(!1),b=M=0,G(en[Number(tt.dataset.n)-1],"cut"),n.focus({preventScroll:!0}))};let ut=-1,ft=null,ct=0,kt=()=>innerWidth,Me=()=>innerHeight,Ht=V=>{if(l.wake(),zn){Ln();return}if(!V.target.closest("button,#list")){if(e.dataset.at==="friend"&&S>.6){G(_,"cut");return}e.dataset.at==="miss"&&S>.35&&!wt&&G(_,"cut"),f.film.shot==="open"&&(f.film.settled||f.film.go("aim",.5)),!(e.dataset.at!=="aim"||C.phase!=="aim"||ut!==-1)&&(ut=V.pointerId,n.setPointerCapture?.(ut),v.begin(V.clientX,V.clientY,V.timeStamp),T=!0,ft=null,an(!1),l.breath(!0))}},xe=V=>{if(V.pointerId!==ut)return;for(let dt of V.getCoalescedEvents?.()??[V])v.move(dt.clientX,dt.clientY,dt.timeStamp||V.timeStamp);v.move(V.clientX,V.clientY,V.timeStamp);let tt=v.path(C,kt(),Me());tt&&tt.to!==ft?.to&&tt.kind==="pass"&&ie.haptic("light"),ft=tt,f.aim(tt)},Se=V=>{zn||l.wake(),V.pointerId===ut&&(ut=-1,T=!1,l.breath(!1),f.aim(null),V.type==="pointerup"&&ft&&ae(ft),ft=null,ct=0)},ae=V=>{C.phase==="aim"&&(C.play(Rp(V)),k("fly"),P==="mine"&&ht())};addEventListener("pointerdown",Ht),addEventListener("pointermove",xe),addEventListener("pointerup",Se),addEventListener("pointercancel",Se);let Fe=()=>{qe.clear(),ut!==-1&&(ut=-1,T=!1,ft=null,l.breath(!1),f.aim(null))};addEventListener("blur",Fe),addEventListener("contextmenu",V=>V.preventDefault());let oe={x:0,y:1.2,bend:0,on:!1},qe=new Set,we=()=>Ei(C.ball.p,new E(oe.x,oe.y,0),Ca(oe.bend),23,"shot");addEventListener("keydown",V=>{if(V.key==="Escape"){e.hasAttribute("data-list")&&at(!1);return}let tt=V.key===" "||V.key==="Enter";if(!(tt&&V.target.closest("button")||e.hasAttribute("data-list"))&&(qe.add(V.key.toLowerCase()),!V.repeat&&(tt&&(l.wake(),zn?Ln():e.dataset.at==="friend"?G(_,"cut"):e.dataset.at==="aim"?(f.film.shot==="open"&&f.film.go("aim",.4),f.aim(null),oe.on=!1,ae(we())):e.dataset.at==="miss"&&!wt&&G(_,"cut")),V.key.toLowerCase()==="p"&&e.dataset.at==="aim"))){let dt=C.passes<vr&&C.mates().sort((Dt,Kt)=>Dt.at.z-Kt.at.z)[0];if(dt){l.wake();let Dt=C.soon(dt,.7,new E).setY(ge);ae(Ei(C.ball.p,Dt,Ca(oe.bend),14,"pass",dt.n))}}}),addEventListener("keyup",V=>qe.delete(V.key.toLowerCase()));let In=V=>{let tt=(le,Zn)=>(qe.has(Zn)?1:0)-(qe.has(le)?1:0),dt=tt("arrowleft","arrowright"),Dt=tt("arrowdown","arrowup"),Kt=tt("a","d");!dt&&!Dt&&!Kt||(oe.on=!0,an(!1),oe.x=Ft(oe.x+dt*2.6*V,-3,3),oe.y=Ft(oe.y+Dt*1.6*V,.2,2.6),oe.bend=Ft(oe.bend+Kt*4*V,-5,5))},Re=null,rn=0,an=V=>{if(!V){Re&&f.aim(null),Re=null,Qt("tip").classList.remove("on"),e.removeAttribute("data-ghost");return}let tt=C.mates()[0];rn=0,Re=tt&&!C.passes?Ei(C.ball.p,C.soon(tt,.75,new E).setY(ge),Ca(.7),14,"pass",tt.n):Ei(C.ball.p,new E(C.tyre?.x??1.75,_.tyre?.[1]??1.5,0),Ca(_.foes?1.7:.55),21,"shot")},An=V=>{if(!(!!_.hint&&!c[_.id]&&e.dataset.at==="aim"&&!T&&!oe.on&&f.film.settled&&P==="play")){Re&&an(!1);return}if(ct+=V,!Re&&ct>.5&&(an(!0),L("tip",C.passes?en[0].hint[t]:_.hint[t]),Qt("tip").classList.add("on")),!Re)return;rn+=V;let dt=rn%3.1,Dt=ue(.1,1.25,dt),Kt=Qt("finger"),le=v.screen(Je(Re,Math.max(.001,Dt),new E),kt(),Me());f.aim(dt<1.9&&Dt>.08?Re:null,Dt),Kt.style.transform=`translate(${le.x}px,${le.y}px)`,e.toggleAttribute("data-ghost",dt<1.75)},F=null,wt=null,te=-1,_e=!0,xt=0,Ne=0,zt=0,Xt=0,I=0,w=-1,q=0,st=1e5,nt=V=>[...F?.players??[],...F?.watchers??[]].find(tt=>tt.id===V),pt=new Map,mt=V=>nt(V)?.name??pt.get(V)??m,K=(V,tt=0)=>{clearTimeout(q),V&&L("turn",V),Qt("turn").classList.toggle("on",!!V),tt&&(q=window.setTimeout(()=>Qt("turn").classList.remove("on"),tt))},et=()=>{if(e.toggleAttribute("data-room",!!F),e.toggleAttribute("data-duel",!!wt),!wt)return;let V=wt;document.querySelectorAll(".side").forEach((tt,dt)=>{let Dt=V.ids[dt],Kt=nt(Dt),le=mt(Dt),Zn=Au(V,dt);Kt&&pt.set(Dt,Kt.name),tt.className=`side${La(V)===Dt?" on":""}${!Kt||Kt.away?" off":""}`,tt.setAttribute("role","img"),tt.setAttribute("aria-label",i.side(le,yr(V,dt)));let Jn=document.createElement("span"),Ir=document.createElement("p"),A=document.createElement("b"),U=document.createElement("i"),J=document.createElement("strong");Jn.className="face",tt.style.setProperty("--seat",Kt&&!Kt.watching?Kt.color:dt?"#FE9E0E":"#7856E5"),Kt?.avatarUrl?Jn.style.backgroundImage=`url("${Kt.avatarUrl}")`:Jn.textContent=[...le][0]?.toUpperCase()??"",A.textContent=le;for(let H=0;H<5;H++){let Y=document.createElement("u");H<Zn.length&&(Y.className=`${Zn[H]?"goal":"miss"}${H===Zn.length-1&&uc(V,V.got.length-1)===dt?" new":""}`),U.append(Y)}J.textContent=String(yr(V,dt)),Ir.append(A,U),tt.replaceChildren(Jn,Ir,J)})},gt=(V,tt)=>{L("won",V),L("place",tt),L("alone",i.alone),e.dataset.over="",Qt("over").removeAttribute("inert"),K("")},Ct=()=>{delete e.dataset.over,Qt("over").setAttribute("inert","")},D=V=>{let tt=Qt("clock"),dt=V===null?"":String(V);dt&&tt.textContent!==dt&&(tt.textContent=dt,P==="mine"&&V<=3&&ie.haptic("light")),tt.classList.toggle("on",V!==null),tt.classList.toggle("last",V!==null&&V<=3)},Q=()=>{Fe(),D(null),S=0,R=1,l.oh(),k("miss"),W(i.why.late)},ot=()=>{let V=performance.now(),tt=Math.min(1e3,V-I)/1e3;if(I=V,!wt||_e||_r(wt)!==te){D(null);return}let dt=e.dataset.at,Dt=nt(La(wt));if(P==="mine"){dt==="aim"&&C.phase==="aim"&&(zt+=tt);let le=dt==="aim"?Up(zt):null;D(le),F.me.set("left",le),dt==="aim"&&zt>=30&&Q();return}let Kt=Dt?.get("left",null);D(dt==="watch"&&typeof Kt=="number"&&Kt>=0&&Kt<=30?Math.round(Kt):null),!(!Dt||Dt.away)&&(Xt+=tt,Xt>75&&!F.me.watching&&F.set("duel",Eu(wt,0)))},ht=()=>F?.me.set("try",{n:te,lines:wu(_,0,C.drawn).lines}),vt=()=>{let V=La(wt),tt=V===F.me.id&&!F.me.watching;te=_r(wt),zt=Xt=0,D(null),_e=!1,xt=0,b=0,Ct(),Fe(),G(en.find(dt=>dt.id===Fp(wt)),"cut"),P=tt?"mine":"theirs",tt?ht():k("watch"),K(tt?i.mine:i.turn(mt(V)),1900),tt&&ie.haptic("light")},St=()=>{_e=!0,W("");let V=e.dataset.at==="goal"?x.filter(Boolean).length:0;D(null),k("rest"),P==="mine"&&wt&&_r(wt)===te&&F.set("duel",Eu(wt,V))},Wt=()=>{te=-2;let V=Tu(wt),tt=wt.ids.indexOf(F.me.id),dt=V!==null&&V===tt;if(k("rest"),P="mine",C=N=new ci(_),C.cheer(),f.set(C),R=0,gt(V===null?i.draw:dt?i.won:i.wonBy(mt(wt.ids[V])),""),L("rematch",i.rematch),Qt("rematch").hidden=tt<0,Qt("rematch").disabled=!1,dt&&(l.goal(),ie.haptic("win")),tt<0||w===wt.k)return;w=wt.k;let{k:Dt}=wt,Kt=yr(wt,tt);!Kt||!ie.can("leaderboard")||ie.leaderboard.submit({board:"duel",score:Kt}).then(le=>{le?.rank&&te===-2&&wt?.k===Dt&&L("place",i.place(le.rank))})},lt=V=>{let tt=F.players.filter(Dt=>!Dt.away).map(Dt=>Dt.id);if(!wt||Ts(wt)&&F.players.length===2&&F.players.every(Dt=>Dt.get("again")===wt.k)){if(Ne=tt.length>1?Ne+V:0,Ne<1.4)return;Ne=0;let Dt=wt?wt.k+1:0,Kt=0;F.set("duel",Op(wt&&wt.ids.every(le=>tt.includes(le))?wt.ids:[tt[0],tt[1]],Dt,()=>F.random(`plays ${Dt} ${Kt++}`)));return}let dt=kp(wt,F.players.map(Dt=>Dt.id));dt&&F.set("duel",dt)},ee=V=>{let tt=nt(La(wt))??nt(wt.ids[te%2]),dt=tt?.get("try"),Dt=dt?.n===te?wp(dt.lines):null,Kt=tt?F.smooth(tt,"tick",-1):-1,le=Math.floor(Kt/st),Zn=le===te?Math.floor(Kt-le*st):C.ticks;if(!wt||_r(wt)!==te){N.step(V);return}let Jn=C.drawn.length;for(Dt&&(Dt.length<Jn||Dt[Jn]&&Dt[Jn].t<C.ticks||Zn<C.ticks-240)&&(C=N=new ci(_,B),f.set(C),k("watch")),Dt&&(C.script=cc(Dt)),Z=Zn-C.ticks>90;C.ticks<Zn&&C.ticks<72e3;)C.step(xr);Z=!1,C.phase==="aim"&&e.dataset.at==="watch"?f.aim(tt?Ep(F.smooth(tt,"line",[]),C.ball.p):null):Jn<C.drawn.length&&f.aim(null)},Lt=V=>{if(!F||(F.isHost&&lt(V),!wt))return;let tt=Ts(wt)?-2:_r(wt);if(tt===te){let dt=tt===-2&&R===0&&f.act.hero();dt&&(R=1,f.film.go("joy"),Tu(wt)!==null&&f.fx.party(dt.x,.4,dt.z+2.4));return}if(xt+=V,e.dataset.at==="watch"&&C.phase==="aim"&&wt.got[wt.got.length-1]===0){Q();return}(_e||te<0||xt>(e.dataset.at==="watch"?.7:5))&&(tt===-2?Wt():vt())},Mt=()=>{if(et(),!wt){K(F&&F.players.length<2?i.wait:"");return}if(Ts(wt))return;let V=wt.ids.find(dt=>!F.players.some(Dt=>Dt.id===dt)),tt=F.players.find(dt=>dt.away&&wt.ids.includes(dt.id));if(V){gt(i.left(mt(V)),F.me.watching?"":i.kept),Qt("rematch").hidden=!0;return}te>=0&&Ct(),tt?K(i.waits(tt.name)):Qt("turn").textContent?.startsWith(i.waits(""))&&K("")},ne=()=>{let V=wt;wt=Bp(F.get("duel")),!(wt&&V&&JSON.stringify(V)===JSON.stringify(wt))&&(wt&&V&&wt.ids.join()!==V.ids.join()&&(te=-1),wt&&!V&&K(""),Mt())},Ue=()=>{F=wt=null,te=-1,Ct(),K(""),D(null),et(),(P==="mine"||P==="theirs")&&G(en[h-1],"cut")},Tn=async()=>{let V=await ie.rooms.join();if(!(!V||V===F)){F=V,te=-1,at(!1);for(let tt of["join","leave","away","seat","host","back"])V.on(tt,Mt);V.on("state",ne),V.on("player",(tt,dt)=>{dt!=="again"||!wt||!Ts(wt)||tt.isMe||tt.get("again")!==wt.k||L("place",`${tt.name}: ${i.rematch}`)}),V.on("end",Ue),ne(),Mt(),zn&&Ln()}};Qt("with").onclick=()=>{l.wake(),l.tick(),Tn()},Qt("alone").onclick=()=>{l.wake(),l.tick(),F?.leave(),Ue()},Qt("rematch").onclick=()=>{l.wake(),l.tick(),!(!F||!wt)&&(F.me.set("again",wt.k),Qt("rematch").disabled=!0,L("rematch",i.waits(mt(wt.ids[wt.ids.indexOf(F.me.id)?0:1]))))},L("withit",i.duel),Qt("with").hidden=!ie.can("rooms");let zn=!1,fi=0,Wi=0,Is=0,Er=()=>{Fe(),cancelAnimationFrame(fi),fi=0,l.hush(!0),!(zn||e.dataset.at==="end")&&(zn=!0,e.dataset.paused="",L("paused",i.paused),L("goon",i.go))},Ln=()=>{zn=!1,delete e.dataset.paused,l.hush(!1),Ls()},Ls=()=>{fi||(Wi=0,fi=requestAnimationFrame(Pr))};ie.on("pause",Er),ie.on("resume",()=>{(!zn||F)&&Ln()}),document.addEventListener("visibilitychange",()=>document.hidden?Er():!zn&&Ln());let Rr=()=>{fi||(f.tick(1/60,1/60,N,!1),f.draw())};addEventListener("resize",()=>{g(),Rr()});let Cr=()=>{Fe();let{film:V}=f;f.gone(),f=new Ha(r,ie.theme,a,o),v=new Ia(f.cam),g(),y(),f.set(N),f.film.as(V),Rr()};ie.on("theme",Cr),ie.on("insets",y),n.addEventListener("webglcontextrestored",()=>setTimeout(Cr));let rs=V=>{S+=V;let tt=f.film.time*V;Lt(V),F&&ot(),P==="theirs"?ee(tt):N.step(tt),P==="mine"&&!_e&&(F.me.set("tick",te*st+C.ticks),F.me.set("line",T&&ft?Tp(ft):null)),In(V),An(V),oe.on&&e.dataset.at==="aim"&&f.aim(we()),T&&ft&&(ft=v.path(C,kt(),Me()),f.aim(ft)),f.tick(tt,V,N,T||oe.on&&qe.size>0),l.wind(N.phase==="fly"&&P!=="again"?N.ball.v.length()*f.film.time:0);let dt=e.dataset.at;if(dt==="goal"&&R===0&&S>1){R=1;let Dt=f.act.hero();f.act.clear(N),f.film.go("joy"),Dt&&f.fx.party(Dt.x,.4,Dt.z+2.4)}dt==="goal"&&R===1&&S>2.35&&(R=2,W(""),P==="friend"?(L("who",i.yours),k("friend"),R=9,S=0):wt?St():$()),dt==="friend"&&R===9&&S>1.1&&G(_,"cut"),dt==="end"&&(P==="play"&&S>6.2?(O=0,X()):P==="again"&&(N.scored&&S>1.7||S>14)&&(O=(O+1)%3,X())),dt==="miss"&&R===0&&S>.4&&(R=1,f.film.go("sad",.55)),dt==="miss"&&S>1.75&&(wt&&te>=0?St():G(_,"cut"))},Pr=V=>{fi=requestAnimationFrame(Pr);let tt=Wi?Math.min(.05,(V-Wi)/1e3):1/60,dt=Wi?V-Wi:16;Wi=V,p.frame(dt)&&g(),rs(tt),Is=e.hasAttribute("data-list")?Is+tt:0,Is<.7&&f.draw()};L("againit",i.again),Qt("again").setAttribute("aria-label",i.again),L("skip",i.skip),ie.start?.room&&Tn(),u?it():G(_,s||ie.calm?"cut":"open"),rs(1/60),f.draw(),s||Ls(),ie.painted(r.getContext())}Ib();})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/

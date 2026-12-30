"use strict";(()=>{var Qm=Object.create;var th=Object.defineProperty;var e0=Object.getOwnPropertyDescriptor;var t0=Object.getOwnPropertyNames;var n0=Object.getPrototypeOf,i0=Object.prototype.hasOwnProperty;var s0=(i,e,t)=>e in i?th(i,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):i[e]=t;var r0=(i=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(i,{get:(e,t)=>(typeof require<"u"?require:e)[t]}):i)(function(i){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+i+'" is not supported')});var a0=(i,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let s of t0(e))!i0.call(i,s)&&s!==t&&th(i,s,{get:()=>e[s],enumerable:!(n=e0(e,s))||n.enumerable});return i};var o0=(i,e,t)=>(t=i!=null?Qm(n0(i)):{},a0(e||!i||!i.__esModule?th(t,"default",{value:i,enumerable:!0}):t,i));var V=(i,e,t)=>s0(i,typeof e!="symbol"?e+"":e,t);var gd=["#7856E5","#FE9E0E","#599EFE","#F85102","#139987","#E864C5","#41CE84","#A3503A"],l0="#FFB90F",c0=[.41222,.53633,.05145,.2119,.6807,.1074,.0883,.28172,.62998],h0=[.21045,.79362,-.00407,1.978,-2.42859,.45059,.0259,.78277,-.80868],u0=[1,.39634,.2158,1,-.10556,-.06385,1,-.08948,-1.29149],d0=[4.07674,-3.30771,.23097,-1.26844,2.60976,-.34132,-.0042,-.70342,1.70761],Ja=(i,[e,t,n])=>[0,3,6].map(s=>i[s]*e+i[s+1]*t+i[s+2]*n),pd=[0,1,2];function f0(i){let e=i[0]==="#"?i.slice(1):"",t=e.length<6?e.replace(/./g,"$&$&"):e,n=e?pd.map(s=>parseInt(t.substr(s*2,2),16)):(i.match(/[\d.]+/g)??[]).map(Number);return pd.map(s=>{let r=(n[s]>=0?n[s]:128)/255;return r<.04045?r/12.92:((r+.055)/1.055)**2.4})}var nh=i=>Ja(h0,Ja(c0,f0(i)).map(Math.cbrt)),md=i=>Ja(d0,Ja(u0,i).map(e=>e**3));function ih([i,e,t]){let n=1;for(;n>.02&&md([i,e*n,t*n]).some(r=>r<-.001||r>1.001);)n-=.02;return`#${md([i,e*n,t*n]).map(r=>r<.0031308?r*12.92:1.055*r**(1/2.4)-.055).map(r=>Math.round(Math.min(1,Math.max(0,r))*255+256).toString(16).slice(1)).join("")}`}function xd(i,e,t){let[n,s]=[nh(i),nh(e)];return ih(n.map((r,a)=>r+(s[a]-r)*Math.min(1,Math.max(0,t))))}function vd(i,e){let[t,n,s]=nh(i),r=Math.atan2(s,n),a=Math.hypot(n,s)<.03,o=(l,c,h=r)=>ih(a?[l,0,0]:[l,c*Math.cos(h),c*Math.sin(h)]);return{dark:e,main:ih([t,n,s]),onMain:t<.58?o(.99,.005):o(.2,.035),pop:a||Math.abs(r+1.3)<.3?l0:o(e?.83:.79,.165,r+Math.PI),ground:e?o(.175,.018):o(.977,.008),card:e?o(.245,.028):o(.932,.022),ink:e?o(.955,.01):o(.215,.035),dim:e?o(.73,.025):o(.48,.035)}}function Ka(){let i={};return{on(e,t){let n=i[e]??(i[e]=new Set);return n.add(t),()=>n.delete(t)},tell(e,...t){return i[e]?.forEach(n=>{try{n(...t)}catch(s){setTimeout(()=>{throw s})}}),i[e]?.size}}}var Bn=()=>performance.now(),Zn=JSON.stringify,yd=new Set;function yn(i){yd.has(i)||console.warn(`[zwo] ${i}`),yd.add(i)}async function p0(){return location.protocol==="file:"?null:fetch("zwo-game.json").then(i=>i.json()).catch(()=>null)}async function _d(i,e,t){let n=(await p0())?.permissions;n&&!n.includes(e)?yn(`${i} takes the permission "${e}" in zwo-game.json.`):t||yn(`${i} is not in this app yet. Ask zwo.can first.`)}function Dr(i,e,t){let n="something that JSON cannot say";try{let s=Zn(i??null,(r,a)=>(typeof a=="number"&&!isFinite(a)&&yn(`${t} was given NaN or Infinity.`),a));if(s.length<=e)return s;n=`${s.length} characters, and ${e} is the most`}catch{}yn(`${t} did nothing: it was given ${n}.`)}function bd(i,e){for(let t=i.length-1;e[0]!=="msg"&&t>=0&&i[t][0]!=="msg";t--)if(i[t][0]===e[0]&&i[t][1]===e[1]){i[t]=e;return}i.push(e)}function sh(i,e,t){return typeof e=="number"?typeof i=="number"?i+(e-i)*t:e:typeof e!="object"||!e||typeof i!="object"||!i?e:Array.isArray(e)?e.map((n,s)=>sh(i[s],n,t)):Object.fromEntries(Object.entries(e).map(([n,s])=>[n,sh(i[n],s,t)]))}function Md(i,e){let t=[{t:e,value:i}],n=50,s=0,r=90,a=e;return{push(o,l){let c=t[t.length-1],h=l-c.t-n;h>n*2?t.push({t:l-n,value:c.value},{t:l,value:o}):(s=Math.max(s*.97,Math.abs(h)),n+=h*.01,t.push({t:c.t+Math.max(1,n+h*.15),value:o})),t.splice(0,t.length-12)},read(o){let l=(o-a)*.05;r+=Math.min(l,Math.max(-l,n*1.5+s+8-r)),a=o;let c=o-r,h=t.length-1;for(;h>0&&t[h].t>c;)h--;let[u,d]=[t[h],t[h+1]];return d&&c>u.t?sh(u.value,d.value,(c-u.t)/(d.t-u.t)):u.value}}}function Sd(i,e){let t=()=>i.get("turn")??{id:"",seat:-1,count:0},n=l=>i.players.find(c=>c.seat>l)??i.players[0]??null,s=()=>i.players.find(l=>l.id===t().id)??n(t().seat),r=(l,c)=>l&&i.set("turn",{id:l.id,seat:l.seat,count:c}),a=()=>`${s()?.id} ${t().count}`,o=a();return{get player(){return s()},get isMine(){return!!s()?.isMe},get count(){return t().count},next(l){let c=s();c?.isMe||i.isHost?r(l??n(c?.seat??-1),t().count+1):yn("turns.next did nothing: it is not your turn. See turns.isMine.")},peek(){let{id:l,count:c}=t();l&&i.isHost&&s()?.id!==l&&r(s(),c),a()!==o&&(o=a(),e(s()))}}}var rh=(i,e,t)=>t==null?i.delete(e):i.set(e,t);function m0(i){let e=2166136261;for(let t of i)e=Math.imul(e^t.charCodeAt(0),16777619);return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/2**32}function wd(i,e,t){let n=new Map,s=new Map,r=new Map,a=new Map,o=Ka(),l=[],c=[],h=[],u=[],d,f=null,m=!1,y=0,p=0,g=0,v=0,_,b=o.tell,T=()=>{let U=[...n.values()];h=U.filter(O=>!O.watching).sort((O,re)=>O.seat-re.seat),u=U.filter(O=>O.watching)},S=U=>{let O=new Map,re={id:U,own:O,tracks:new Map,get watching(){return re.seat===null},get color(){return re.watching?"#889":gd[re.seat%8]},get isMe(){return re===d},get isHost(){return re===f},get:((W,oe)=>O.get(W)??oe),set(W,oe){re===d?C("mine",W,oe):yn("Only room.me can be set.")}};return n.set(U,re),re},x=U=>{if(!m&&!d.watching)return!0;yn(`${U} did nothing: ${m?"this room is over":"you are watching"}.`)},M=()=>c.length&&e(c.splice(0)),I=U=>{c.length||queueMicrotask(M),bd(c,U)},C=(U,O,re)=>{let W=`room.${U==="set"?"":"me."}set("${O}", \u2026)`,oe=U==="set"?16384:8192-Zn([...d.own].filter(Ge=>Ge[0]!==O)).length-O.length,me=x(W)&&Dr(re,oe,W);if(!me||r.get(U+O)===me)return;r.set(U+O,me);let Te=JSON.parse(me),fe=U==="set"?s:d.own;rh(fe,O,Te),U==="set"&&a.set(O,[me,Bn()]),I(Te===null?[U,O]:[U,O,Te]),queueMicrotask(()=>{U==="set"?b("state",O,fe.get(O),d):b("player",d,O,fe.get(O)),_?.peek()})},N=U=>{let O=n.get(U)??null;O!==f&&(f=O,b("host",O))},k=({id:U,name:O,avatar:re,look:W,seat:oe})=>{let me=n.get(U),Te=me??S(U),{seat:fe,away:Ge}=Te,pt=Te.name!==O||Te.avatarUrl!==re||Te.look!==W;Object.assign(Te,{name:O,avatarUrl:re,look:W,seat:oe,away:!1}),T(),me?(fe!==oe&&b("seat",Te),pt&&b("person",Te)):b("join",Te),Ge&&b("away",Te)},L=(U,O)=>{let re=n.get(U);if(!(!re||re===d)){if(O){re.away=!0,b("away",re);return}n.delete(U),T(),b("leave",re),f===re&&N(h[0]?.id)}},z=(U,O,re)=>{let W=Zn(O??null),oe=r.get(`set${U}`),[me,Te]=a.get(U)??[];oe===W||re===d&&me!==W&&Bn()-Te<1e3||(r.set(`set${U}`,W),rh(s,U,O),b("state",U,s.get(U),re??null))},X=(U,O,re)=>{!U||U===d||(rh(U.own,O,re),U.own.has(O)?U.tracks.get(O)?.push(re,Bn()):U.tracks.delete(O),b("player",U,O,U.own.get(O)))},K=(U,O={},re)=>{for(let W of[...U.keys()])W in O||re(W,null);for(let W in O)Zn(U.get(W))!==Zn(O[W])&&re(W,O[W])},Y=({people:U,clock:O,state:re,mine:W,host:oe,me,seed:Te})=>{y=O-Bn(),p!==Te&&(g=0),p=Te;for(let fe of[...n.keys()])U.some(Ge=>Ge.id===fe)||L(fe);U.forEach(k);for(let fe of n.values())K(fe.own,W[fe.id],(Ge,pt)=>X(fe,Ge,pt));d=n.get(me)??d,K(s,re,z),N(oe)},ee=U=>{m||(m=!0,b("end",U))},j={here:Y,in:k,out:L,seat(U,O){let re=n.get(U);re&&k({...re,id:U,avatar:re.avatarUrl,seat:O})},host:N,msg(U,O){let re=n.get(U);re&&!b("message",re,O)&&l.length<256&&l.push([re,O])},clock(U){y=U-Bn()},set:(U,O,re)=>z(U,O,n.get(re)),mine:(U,O,re)=>X(n.get(U),O,re),back:U=>b("back",U),slow:()=>yn("Dropped: at most 60 messages a second. See room.me.set."),end:ee};Y(i);let F={get me(){return d},get players(){return h},get watchers(){return u},get host(){return f},get isHost(){return f===d},on(U,O){return U==="message"&&queueMicrotask(()=>l.splice(0).forEach(re=>b("message",...re))),o.on(U,O)},send(U,{to:O,fast:re}={}){let W=x("room.send")&&Dr(U,16384,"room.send"),oe=O&&[].concat(O).map(me=>me.id);W&&I(["msg",JSON.parse(W),{to:oe,fast:re}])},set:(U,O)=>C("set",U,O),get:((U,O)=>s.get(U)??O),all:()=>Object.fromEntries(s),smooth:((U,O,re)=>{let{own:W,tracks:oe}=U,me=W.get(O);if(U===d||me===void 0)return me??re;let Te=oe.get(O);return Te||oe.set(O,Te=Md(me,Bn())),Te.read(Bn())}),time:()=>g=Math.max(g,Bn()+y),random:U=>m0(`${p} ${U??`#${v++}`}`),turns:()=>_??(_=Sd(F,U=>b("turn",U))),leave(){m||(M(),ee("left"),t())}};return{room:F,over:()=>m,hear(U){for(let[O,...re]of U){let W=j[O];W&&!m&&W(...re)}m||_?.peek()}}}var Ad="1.0.0";var g0=1,x0=6e3;function Td(i,e){let t={theme:{dark:!1,main:"#5B3DF5"},insets:[0,0,0,0],name:"Player",lang:"en",calm:!1},n=!1,s,r,a=0,o=[],l=new Map,c=y=>{s=y,o.splice(0).forEach(y)},h=(y,p)=>{let g={type:y,...p};if(s)return s(g);o.push(g),m()},u=y=>{if(y.id!==void 0){l.get(y.id)?.(y),l.delete(y.id);return}y.hello&&(t={...t,...y.hello}),i(y)},d=async()=>{let y={hello:t,say:({type:p,id:g})=>p==="ask"&&u({id:g})};try{y=(await e()).standIn(p=>n||u(p))}catch{yn("For rooms and storage here, put zwo-alone.js beside zwo.js.")}n||(t=y.hello,c(y.say))},f=async()=>{let y=window,p=y.ReactNativeWebView;if(!p&&parent===window)return d();await new Promise(g=>{let v=setTimeout(()=>{d().then(g)},x0),_=(T,S)=>{T?.zwo==="hello"&&(clearTimeout(v),n=!0,c(x=>S(Zn(x))),u({say:"theme",hello:T.hello}),g())},b={zwo:"here",v:g0,sdk:Ad};if(p){y.zwoHear=T=>n?u(T):_(T,S=>p.postMessage(S)),p.postMessage(Zn(b));return}addEventListener("message",({source:T,ports:[S],data:x})=>{T!==parent||!S||n||(S.onmessage=M=>u(M.data),_(x,M=>S.postMessage(M)))}),parent.postMessage(b,"*")})},m=()=>r??(r=f());return{who:()=>t,inApp:()=>n,open:m,tell:h,async ask(y,p){await m();let g=++a,{value:v,error:_}=await new Promise(b=>{l.set(g,b),h(y==="share"&&!t.caps?y:"ask",{id:g,what:y,...p})});return _&&yn(`"${y}" did not work: ${_}.`),v}}}var Ed={player:["player","profile.basic"],rooms:["join","rooms"],invite:["invite","rooms"],leaderboard:["score","leaderboard"],share:["share","share"]},v0=/^[a-z][\w.-]{0,39}$/i;function Rd(i,e){let t=Ka(),n=!1,s,r="",a=!1,o=!1,l=1,c=0,h=Td(({say:F,room:U})=>{F==="theme"?v():F&&(F!=="look"&&(n=F==="pause")&&z(),t.tell(F)),U&&S(U)},i),{open:u,tell:d,ask:f,who:m}=h,y=()=>{let{dark:F,main:U}=m().theme,O=U+F+g();return s?.from!==O&&(s={from:O,theme:vd(U,F)}),s.theme},p=()=>{let[F,U,O,re]=m().insets;return{top:F,right:U,bottom:O,left:re}},g=()=>m().letters??1,v=()=>{let[F,U]=[s,r],O={...y(),...p(),letters:g()};r=m().insets.join();for(let[re,W]of Object.entries(O))document.documentElement.style.setProperty(`--zwo-${re.replace("M","-m")}`,re in p()?`${W}px`:`${W}`);a&&(s!==F&&t.tell("theme"),r!==U&&t.tell("insets"))},_,b=null,T=null,S=F=>{let U=F.findIndex(([O])=>O==="here");T&&U>=0&&(_=e(F[U][1],O=>d("room",{do:O}),()=>{f("leave")}),T(_.room),T=null,F=F.slice(U+1)),_?.hear(F)},x=async()=>{if(_&&!_.over())return _.room;let F=new Promise(U=>T=U);return!await j("rooms")||!await f("join")?null:(setTimeout(()=>T?.(null),3e4),F)},M=()=>{o||requestAnimationFrame(()=>d("painted")),o=!0},I=()=>a&&setTimeout(()=>l===1&&M(),1e3),C=new Set,N=(F,U)=>{C.size>=20||C.has(F)||(C.add(F),d("error",{message:F,stack:U?.stack?.slice(0,2e3)}))};if(typeof window<"u"){let{addEventListener:F}=window;F("error",({message:U,error:O})=>N(U,O)),F("unhandledrejection",({reason:U})=>N(String(U?.message??U),U)),F("pagehide",()=>z())}let k=new Set,L=()=>{var F;return(F=m()).store??(F.store={})},z=()=>{k.forEach(F=>d("store",{key:F,value:L()[F]})),k.clear()},X=(F,U)=>{L()[F]=U,U===void 0&&delete L()[F],k.size||setTimeout(z,250),k.add(F)},K=(F,U)=>{let O=`zwo.storage.set("${F}", \u2026)`,re=Dr(U,65536,O);if(!re)return!1;let W={...L(),[F]:JSON.parse(re)},oe=v0.test(F)&&Object.keys(W).length<=64&&Zn(W).length<=65536;return oe?X(F,W[F]??void 0):yn(`${O} did nothing: at most 64 names of 40 letters, and 64 KB.`),oe},Y=F=>{let{caps:U,share:O}=m();return U?U.includes(Ed[F][0]):F==="share"&&O!==!1},ee=new Set,j=async F=>(await u(),!ee.has(F)&&(!Y(F)||!h.inApp())&&_d(`zwo.${F}`,Ed[F][1],Y(F)),ee.add(F),Y(F));return{async ready(){await u(),!a&&(v(),a=!0,d("alive"),setInterval(d,1e3,"alive"),I())},get inApp(){return h.inApp()},get theme(){return y()},get insets(){return p()},get lang(){return m().lang},get pt(){return/^pt/i.test(m().lang)},get calm(){return m().calm},get letters(){return g()},get paused(){return n},get start(){return m().start},can:Y,async player(F){let U=await j("player")&&await f("player",F),{id:O,name:re=m().name,avatar:W,look:oe}=U||{};return{id:O??"me",name:re||"Player",avatarUrl:W,look:oe}},rooms:{join:()=>b??(b=x().finally(()=>b=T=null))},leaderboard:{submit:async F=>await j("leaderboard")&&await f("score",F)||null,top:async F=>await j("leaderboard")&&await f("scores",F)||[]},storage:{get:((F,U)=>(F in{}?null:L()[F])??U),set:K,remove:F=>X(F),keys:()=>Object.keys(L())},invite:async()=>await j("invite")&&await f("invite")===!0,share:async F=>await j("share")&&await f("share",{card:F})===!0,exit(){z(),d("exit")},haptic(F){Bn()<c||(c=Bn()+40,d("haptic",{kind:F}))},progress(F){let U=Math.min(1,Math.max(0,F||0));U===l||U<1&&Math.abs(U-l)<.01||(l=U,d("progress",{done:l}),I())},painted(F){o||F?.readPixels(0,0,1,1,F.RGBA,F.UNSIGNED_BYTE,new Uint8Array(4)),M()},on:t.on,mix:xd}}var Ze=Rd(()=>import("./alone.js"),wd);var pf=0,Wh=1,mf=2;var ys=1,gf=2,ur=3,ts=0,hn=1,St=2,Gi=0,dr=1,_s=2,Xh=3,qh=4,xf=5;var bs=100,vf=101,yf=102,_f=103,bf=104,Mf=200,Sf=201,wf=202,Af=203,Yh=204,$h=205,Tf=206,Ef=207,Rf=208,Cf=209,Pf=210,If=211,Lf=212,Df=213,Nf=214,Lo=0,Do=1,No=2,Ks=3,Fo=4,Uo=5,Oo=6,ko=7,ml=0,Ff=1,Uf=2,Mi=0,Zh=1,Jh=2,Kh=3,jh=4,Qh=5,eu=6,tu=7;var nu=300,Hi=301,ns=302,va=303,ya=304,Tn=1e3,Vn=1001,Bo=1002,Ct=1003,gl=1004;var iu=1005;var Ut=1006,Of=1007;var pn=1008;var mn=1009,su=1010,ru=1011,fr=1012,xl=1013,ti=1014,bn=1015,ni=1016,vl=1017,yl=1018,Ms=1020,au=35902,ou=35899,lu=1021,cu=1022,Mn=1023,vi=1026,Si=1027,_l=1028,bl=1029,is=1030,Ml=1031;var Sl=1033,_a=33776,ba=33777,Ma=33778,Sa=33779,wl=35840,Al=35841,Tl=35842,El=35843,Rl=36196,Cl=37492,Pl=37496,Il=37488,Ll=37489,wa=37490,Dl=37491,Nl=37808,Fl=37809,Ul=37810,Ol=37811,kl=37812,Bl=37813,zl=37814,Vl=37815,Gl=37816,Hl=37817,Wl=37818,Xl=37819,ql=37820,Yl=37821,$l=36492,Zl=36494,Jl=36495,Kl=36283,jl=36284,Aa=36285,Ql=36286;var Hr=2300,zo=2301,Co=2302,Dh=2303,Nh=2400,Fh=2401,Uh=2402;var kf=3200,hu=3201;var ec=0,Bf=1,ii="",ln="srgb",Wr="srgb-linear",Xr="linear",vt="srgb";var Po=7680;var zf=519,Vf=512,Gf=513,Hf=514,uu=515,Wf=516,Xf=517,du=518,fu=519,qf=35044,pu=35048;var mu="300 es",Gn=2e3,js=2001;function y0(i){for(let e=i.length-1;e>=0;--e)if(i[e]>=65535)return!0;return!1}var _0={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(_0.Float16Array=Float16Array);function b0(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function Qs(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Yf(){let i=Qs("canvas");return i.style.display="block",i}var Cd={},er=null;function gu(...i){let e="THREE."+i.shift();er?er("log",e,...i):console.log(e,...i)}function $f(i){let e=i[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=i[1];t&&t.isStackTrace?i[0]+=" "+t.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function je(...i){i=$f(i);let e="THREE."+i.shift();if(er)er("warn",e,...i);else{let t=i[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...i)}}function Ke(...i){i=$f(i);let e="THREE."+i.shift();if(er)er("error",e,...i);else{let t=i[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...i)}}function xi(...i){let e=i.join(" ");e in Cd||(Cd[e]=!0,je(...i))}function Zf(i,e,t){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(e,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}var Jf={[Lo]:Lo,[No]:Oo,[Fo]:Fo,[Ks]:Uo,[Do]:Do,[Oo]:No,[ko]:ko,[Uo]:Ks},yi=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n===void 0?!1:n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let s=n[e];if(s!==void 0){let r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,e);e.target=null}}},dn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var ah=Math.PI/180,Vo=180/Math.PI;function pr(){let i=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(dn[i&255]+dn[i>>8&255]+dn[i>>16&255]+dn[i>>24&255]+"-"+dn[e&255]+dn[e>>8&255]+"-"+dn[e>>16&15|64]+dn[e>>24&255]+"-"+dn[t&63|128]+dn[t>>8&255]+"-"+dn[t>>16&255]+dn[t>>24&255]+dn[n&255]+dn[n>>8&255]+dn[n>>16&255]+dn[n>>24&255]).toLowerCase()}function lt(i,e,t){return Math.max(e,Math.min(t,i))}function M0(i,e){return(i%e+e)%e}function oh(i,e,t){return(1-t)*i+t*e}function tc(i){return Math.pow(2,Math.floor(Math.log2(i)))}function xu(i){switch(i.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function S0(i,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return i;let t=xu(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(i/t,-1)}function w0(i,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return i;let t=xu(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(i*t)}var Su=class Su{constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6],this.y=s[1]*t+s[4]*n+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(lt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(lt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),s=Math.sin(t),r=this.x-e.x,a=this.y-e.y;return this.x=r*n-a*s+e.x,this.y=r*s+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Su.prototype.isVector2=!0;var Le=Su,Dt=class{constructor(e=0,t=0,n=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=s}static slerpFlat(e,t,n,s,r,a,o){let l=n[s+0],c=n[s+1],h=n[s+2],u=n[s+3],d=r[a+0],f=r[a+1],m=r[a+2],y=r[a+3];if(u!==y||l!==d||c!==f||h!==m){let p=l*d+c*f+h*m+u*y;p<0&&(d=-d,f=-f,m=-m,y=-y,p=-p);let g=1-o;if(p<.9995){let v=Math.acos(p),_=Math.sin(v);g=Math.sin(g*v)/_,o=Math.sin(o*v)/_,l=l*g+d*o,c=c*g+f*o,h=h*g+m*o,u=u*g+y*o}else{l=l*g+d*o,c=c*g+f*o,h=h*g+m*o,u=u*g+y*o;let v=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=v,c*=v,h*=v,u*=v}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,s,r,a){let o=n[s],l=n[s+1],c=n[s+2],h=n[s+3],u=r[a],d=r[a+1],f=r[a+2],m=r[a+3];return e[t]=o*m+h*u+l*f-c*d,e[t+1]=l*m+h*d+c*u-o*f,e[t+2]=c*m+h*f+o*d-l*u,e[t+3]=h*m-o*u-l*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,s){return this._x=e,this._y=t,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,s=e._y,r=e._z,a=e._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(s/2),u=o(r/2),d=l(n/2),f=l(s/2),m=l(r/2);switch(a){case"XYZ":this._x=d*h*u+c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u-d*f*m;break;case"YXZ":this._x=d*h*u+c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u+d*f*m;break;case"ZXY":this._x=d*h*u-c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u-d*f*m;break;case"ZYX":this._x=d*h*u-c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u+d*f*m;break;case"YZX":this._x=d*h*u+c*f*m,this._y=c*f*u+d*h*m,this._z=c*h*m-d*f*u,this._w=c*h*u-d*f*m;break;case"XZY":this._x=d*h*u-c*f*m,this._y=c*f*u-d*h*m,this._z=c*h*m+d*f*u,this._w=c*h*u+d*f*m;break;default:je("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,s=Math.sin(n);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],s=t[4],r=t[8],a=t[1],o=t[5],l=t[9],c=t[2],h=t[6],u=t[10],d=n+o+u;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(a-s)*f}else if(n>o&&n>u){let f=2*Math.sqrt(1+n-o-u);this._w=(h-l)/f,this._x=.25*f,this._y=(s+a)/f,this._z=(r+c)/f}else if(o>u){let f=2*Math.sqrt(1+o-n-u);this._w=(r-c)/f,this._x=(s+a)/f,this._y=.25*f,this._z=(l+h)/f}else{let f=2*Math.sqrt(1+u-n-o);this._w=(a-s)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(lt(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let s=Math.min(1,t/n);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,s=e._y,r=e._z,a=e._w,o=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-s*o,this._w=a*h-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,s=e._y,r=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,s=-s,r=-r,a=-a,o=-o);let l=1-t;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this._onChangeCallback()}else this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},wu=class wu{constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Pd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Pd.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*s,this.y=r[1]*t+r[4]*n+r[7]*s,this.z=r[2]*t+r[5]*n+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=e.elements,a=1/(r[3]*t+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*t+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*t+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,s=this.z,r=e.x,a=e.y,o=e.z,l=e.w,c=2*(a*s-o*n),h=2*(o*t-r*s),u=2*(r*n-a*t);return this.x=t+l*c+a*u-o*h,this.y=n+l*h+o*c-r*u,this.z=s+l*u+r*h-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*s,this.y=r[1]*t+r[5]*n+r[9]*s,this.z=r[2]*t+r[6]*n+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this.z=lt(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this.z=lt(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(lt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,s=e.y,r=e.z,a=t.x,o=t.y,l=t.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return lh.copy(this).projectOnVector(e),this.sub(lh)}reflect(e){return this.sub(lh.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(lt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,s=this.z-e.z;return t*t+n*n+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let s=Math.sin(t)*e;return this.x=s*Math.sin(n),this.y=Math.cos(t)*e,this.z=s*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};wu.prototype.isVector3=!0;var E=wu,lh=new E,Pd=new Dt,Au=class Au{constructor(e,t,n,s,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,a,o,l,c)}set(e,t,n,s,r,a,o,l,c){let h=this.elements;return h[0]=e,h[1]=s,h[2]=o,h[3]=t,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],u=n[7],d=n[2],f=n[5],m=n[8],y=s[0],p=s[3],g=s[6],v=s[1],_=s[4],b=s[7],T=s[2],S=s[5],x=s[8];return r[0]=a*y+o*v+l*T,r[3]=a*p+o*_+l*S,r[6]=a*g+o*b+l*x,r[1]=c*y+h*v+u*T,r[4]=c*p+h*_+u*S,r[7]=c*g+h*b+u*x,r[2]=d*y+f*v+m*T,r[5]=d*p+f*_+m*S,r[8]=d*g+f*b+m*x,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8];return t*a*h-t*o*c-n*r*h+n*o*l+s*r*c-s*a*l}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],u=h*a-o*c,d=o*l-h*r,f=c*r-a*l,m=t*u+n*d+s*f;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let y=1/m;return e[0]=u*y,e[1]=(s*c-h*n)*y,e[2]=(o*n-s*a)*y,e[3]=d*y,e[4]=(h*t-s*l)*y,e[5]=(s*r-o*t)*y,e[6]=f*y,e[7]=(n*l-c*t)*y,e[8]=(a*t-n*r)*y,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,s,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+e,-s*c,s*l,-s*(-c*a+l*o)+o+t,0,0,1),this}scale(e,t){return xi("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(ch.makeScale(e,t)),this}rotate(e){return xi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(ch.makeRotation(-e)),this}translate(e,t){return xi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(ch.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<9;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}};Au.prototype.isMatrix3=!0;var tt=Au,ch=new tt,Id=new tt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Ld=new tt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function A0(){let i={enabled:!0,workingColorSpace:Wr,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===vt&&(s.r=Oi(s.r),s.g=Oi(s.g),s.b=Oi(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===vt&&(s.r=Zs(s.r),s.g=Zs(s.g),s.b=Zs(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===ii?Xr:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[Wr]:{primaries:e,whitePoint:n,transfer:Xr,toXYZ:Id,fromXYZ:Ld,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:ln},outputColorSpaceConfig:{drawingBufferColorSpace:ln}},[ln]:{primaries:e,whitePoint:n,transfer:vt,toXYZ:Id,fromXYZ:Ld,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:ln}}}),i}var ct=A0();function Oi(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function Zs(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var Ns,Go=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Ns===void 0&&(Ns=Qs("canvas")),Ns.width=e.width,Ns.height=e.height;let s=Ns.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),n=Ns}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Qs("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let s=n.getImageData(0,0,e.width,e.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=Oi(r[a]/255)*255;return n.putImageData(s,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(Oi(t[n]/255)*255):t[n]=Oi(t[n]);return{data:t,width:e.width,height:e.height}}else return je("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},T0=0,tr=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:T0++}),this.uuid=pr(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(hh(s[a].image)):r.push(hh(s[a]))}else r=hh(s);n.url=r}return t||(e.images[this.uuid]=n),n}};function hh(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Go.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(je("Texture: Unable to serialize Texture."),{})}var E0=0,uh=new E,nn=class i extends yi{constructor(e=i.DEFAULT_IMAGE,t=i.DEFAULT_MAPPING,n=Vn,s=Vn,r=Ut,a=pn,o=Mn,l=mn,c=i.DEFAULT_ANISOTROPY,h=ii){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:E0++}),this.uuid=pr(),this.name="",this.source=new tr(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new Le(0,0),this.repeat=new Le(1,1),this.center=new Le(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new tt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(uh).x}get height(){return this.source.getSize(uh).y}get depth(){return this.source.getSize(uh).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){je(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){je(`Texture.setValues(): property '${t}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==nu)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Tn:e.x=e.x-Math.floor(e.x);break;case Vn:e.x=e.x<0?0:1;break;case Bo:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Tn:e.y=e.y-Math.floor(e.y);break;case Vn:e.y=e.y<0?0:1;break;case Bo:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};nn.DEFAULT_IMAGE=null;nn.DEFAULT_MAPPING=nu;nn.DEFAULT_ANISOTROPY=1;var Tu=class Tu{constructor(e=0,t=0,n=0,s=1){this.x=e,this.y=t,this.z=n,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,s){return this.x=e,this.y=t,this.z=n,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*t+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*t+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*t+a[7]*n+a[11]*s+a[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){let t=lt(e.w,-1,1);this.w=2*Math.acos(t);let n=Math.sqrt(1-t*t);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/n,this.y=e.y/n,this.z=e.z/n),this}setAxisAngleFromRotationMatrix(e){let t,n,s,r,l=e.elements,c=l[0],h=l[4],u=l[8],d=l[1],f=l[5],m=l[9],y=l[2],p=l[6],g=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-y)<.01&&Math.abs(m-p)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+y)<.1&&Math.abs(m+p)<.1&&Math.abs(c+f+g-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let _=(c+1)/2,b=(f+1)/2,T=(g+1)/2,S=(h+d)/4,x=(u+y)/4,M=(m+p)/4;return _>b&&_>T?_<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(_),s=S/n,r=x/n):b>T?b<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(b),n=S/s,r=M/s):T<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(T),n=x/r,s=M/r),this.set(n,s,r,t),this}let v=Math.sqrt((p-m)*(p-m)+(u-y)*(u-y)+(d-h)*(d-h));return Math.abs(v)<.001&&(v=1),this.x=(p-m)/v,this.y=(u-y)/v,this.z=(d-h)/v,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this.z=lt(this.z,e.z,t.z),this.w=lt(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this.z=lt(this.z,e,t),this.w=lt(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(lt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Tu.prototype.isVector4=!0;var _t=Tu,Ho=class extends yi{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Ut,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new _t(0,0,e,t),this.scissorTest=!1,this.viewport=new _t(0,0,e,t),this.textures=[];let s=n.count;for(let r=0;r<s;r++)this.textures[r]=new nn({width:e,height:t,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:Ut,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=e,l.height=t,l.depth=n,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=e,s.image.height=t,s.image.depth=n),this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let s=Object.assign({},e.textures[t].image);this.textures[t].source=new tr(s)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},_n=class extends Ho{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},ds=class extends nn{constructor(e=null,t=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Ct,this.minFilter=Ct,this.wrapR=Vn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var Wo=class extends nn{constructor(e=null,t=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Ct,this.minFilter=Ct,this.wrapR=Vn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var pl=class pl{constructor(e,t,n,s,r,a,o,l,c,h,u,d,f,m,y,p){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,a,o,l,c,h,u,d,f,m,y,p)}set(e,t,n,s,r,a,o,l,c,h,u,d,f,m,y,p){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=s,g[1]=r,g[5]=a,g[9]=o,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=d,g[3]=f,g[7]=m,g[11]=y,g[15]=p,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new pl().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,s=1/Fs.setFromMatrixColumn(e,0).length(),r=1/Fs.setFromMatrixColumn(e,1).length(),a=1/Fs.setFromMatrixColumn(e,2).length();return t[0]=n[0]*s,t[1]=n[1]*s,t[2]=n[2]*s,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,s=e.y,r=e.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),u=Math.sin(r);if(e.order==="XYZ"){let d=a*h,f=a*u,m=o*h,y=o*u;t[0]=l*h,t[4]=-l*u,t[8]=c,t[1]=f+m*c,t[5]=d-y*c,t[9]=-o*l,t[2]=y-d*c,t[6]=m+f*c,t[10]=a*l}else if(e.order==="YXZ"){let d=l*h,f=l*u,m=c*h,y=c*u;t[0]=d+y*o,t[4]=m*o-f,t[8]=a*c,t[1]=a*u,t[5]=a*h,t[9]=-o,t[2]=f*o-m,t[6]=y+d*o,t[10]=a*l}else if(e.order==="ZXY"){let d=l*h,f=l*u,m=c*h,y=c*u;t[0]=d-y*o,t[4]=-a*u,t[8]=m+f*o,t[1]=f+m*o,t[5]=a*h,t[9]=y-d*o,t[2]=-a*c,t[6]=o,t[10]=a*l}else if(e.order==="ZYX"){let d=a*h,f=a*u,m=o*h,y=o*u;t[0]=l*h,t[4]=m*c-f,t[8]=d*c+y,t[1]=l*u,t[5]=y*c+d,t[9]=f*c-m,t[2]=-c,t[6]=o*l,t[10]=a*l}else if(e.order==="YZX"){let d=a*l,f=a*c,m=o*l,y=o*c;t[0]=l*h,t[4]=y-d*u,t[8]=m*u+f,t[1]=u,t[5]=a*h,t[9]=-o*h,t[2]=-c*h,t[6]=f*u+m,t[10]=d-y*u}else if(e.order==="XZY"){let d=a*l,f=a*c,m=o*l,y=o*c;t[0]=l*h,t[4]=-u,t[8]=c*h,t[1]=d*u+y,t[5]=a*h,t[9]=f*u-m,t[2]=m*u-f,t[6]=o*h,t[10]=y*u+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(R0,e,C0)}lookAt(e,t,n){let s=this.elements;return Pn.subVectors(e,t),Pn.lengthSq()===0&&(Pn.z=1),Pn.normalize(),Xi.crossVectors(n,Pn),Xi.lengthSq()===0&&(Math.abs(n.z)===1?Pn.x+=1e-4:Pn.z+=1e-4,Pn.normalize(),Xi.crossVectors(n,Pn)),Xi.normalize(),ja.crossVectors(Pn,Xi),s[0]=Xi.x,s[4]=ja.x,s[8]=Pn.x,s[1]=Xi.y,s[5]=ja.y,s[9]=Pn.y,s[2]=Xi.z,s[6]=ja.z,s[10]=Pn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],u=n[5],d=n[9],f=n[13],m=n[2],y=n[6],p=n[10],g=n[14],v=n[3],_=n[7],b=n[11],T=n[15],S=s[0],x=s[4],M=s[8],I=s[12],C=s[1],N=s[5],k=s[9],L=s[13],z=s[2],X=s[6],K=s[10],Y=s[14],ee=s[3],j=s[7],F=s[11],U=s[15];return r[0]=a*S+o*C+l*z+c*ee,r[4]=a*x+o*N+l*X+c*j,r[8]=a*M+o*k+l*K+c*F,r[12]=a*I+o*L+l*Y+c*U,r[1]=h*S+u*C+d*z+f*ee,r[5]=h*x+u*N+d*X+f*j,r[9]=h*M+u*k+d*K+f*F,r[13]=h*I+u*L+d*Y+f*U,r[2]=m*S+y*C+p*z+g*ee,r[6]=m*x+y*N+p*X+g*j,r[10]=m*M+y*k+p*K+g*F,r[14]=m*I+y*L+p*Y+g*U,r[3]=v*S+_*C+b*z+T*ee,r[7]=v*x+_*N+b*X+T*j,r[11]=v*M+_*k+b*K+T*F,r[15]=v*I+_*L+b*Y+T*U,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[12],a=e[1],o=e[5],l=e[9],c=e[13],h=e[2],u=e[6],d=e[10],f=e[14],m=e[3],y=e[7],p=e[11],g=e[15],v=l*f-c*d,_=o*f-c*u,b=o*d-l*u,T=a*f-c*h,S=a*d-l*h,x=a*u-o*h;return t*(y*v-p*_+g*b)-n*(m*v-p*T+g*S)+s*(m*_-y*T+g*x)-r*(m*b-y*S+p*x)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[1],a=e[5],o=e[9],l=e[2],c=e[6],h=e[10];return t*(a*h-o*c)-n*(r*h-o*l)+s*(r*c-a*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],u=e[9],d=e[10],f=e[11],m=e[12],y=e[13],p=e[14],g=e[15],v=t*o-n*a,_=t*l-s*a,b=t*c-r*a,T=n*l-s*o,S=n*c-r*o,x=s*c-r*l,M=h*y-u*m,I=h*p-d*m,C=h*g-f*m,N=u*p-d*y,k=u*g-f*y,L=d*g-f*p,z=v*L-_*k+b*N+T*C-S*I+x*M;if(z===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let X=1/z;return e[0]=(o*L-l*k+c*N)*X,e[1]=(s*k-n*L-r*N)*X,e[2]=(y*x-p*S+g*T)*X,e[3]=(d*S-u*x-f*T)*X,e[4]=(l*C-a*L-c*I)*X,e[5]=(t*L-s*C+r*I)*X,e[6]=(p*b-m*x-g*_)*X,e[7]=(h*x-d*b+f*_)*X,e[8]=(a*k-o*C+c*M)*X,e[9]=(n*C-t*k-r*M)*X,e[10]=(m*S-y*b+g*v)*X,e[11]=(u*b-h*S-f*v)*X,e[12]=(o*I-a*N-l*M)*X,e[13]=(t*N-n*I+s*M)*X,e[14]=(y*_-m*T-p*v)*X,e[15]=(h*T-u*_+d*v)*X,this}scale(e){let t=this.elements,n=e.x,s=e.y,r=e.z;return t[0]*=n,t[4]*=s,t[8]*=r,t[1]*=n,t[5]*=s,t[9]*=r,t[2]*=n,t[6]*=s,t[10]*=r,t[3]*=n,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,s))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),s=Math.sin(t),r=1-n,a=e.x,o=e.y,l=e.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+n,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,s,r,a){return this.set(1,n,r,0,e,1,a,0,t,s,1,0,0,0,0,1),this}compose(e,t,n){let s=this.elements,r=t._x,a=t._y,o=t._z,l=t._w,c=r+r,h=a+a,u=o+o,d=r*c,f=r*h,m=r*u,y=a*h,p=a*u,g=o*u,v=l*c,_=l*h,b=l*u,T=n.x,S=n.y,x=n.z;return s[0]=(1-(y+g))*T,s[1]=(f+b)*T,s[2]=(m-_)*T,s[3]=0,s[4]=(f-b)*S,s[5]=(1-(d+g))*S,s[6]=(p+v)*S,s[7]=0,s[8]=(m+_)*x,s[9]=(p-v)*x,s[10]=(1-(d+y))*x,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,n){let s=this.elements;e.x=s[12],e.y=s[13],e.z=s[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),t.identity(),this;let a=Fs.set(s[0],s[1],s[2]).length(),o=Fs.set(s[4],s[5],s[6]).length(),l=Fs.set(s[8],s[9],s[10]).length();r<0&&(a=-a),Jn.copy(this);let c=1/a,h=1/o,u=1/l;return Jn.elements[0]*=c,Jn.elements[1]*=c,Jn.elements[2]*=c,Jn.elements[4]*=h,Jn.elements[5]*=h,Jn.elements[6]*=h,Jn.elements[8]*=u,Jn.elements[9]*=u,Jn.elements[10]*=u,t.setFromRotationMatrix(Jn),n.x=a,n.y=o,n.z=l,this}makePerspective(e,t,n,s,r,a,o=Gn,l=!1){let c=this.elements,h=2*r/(t-e),u=2*r/(n-s),d=(t+e)/(t-e),f=(n+s)/(n-s),m,y;if(l)m=r/(a-r),y=a*r/(a-r);else if(o===Gn)m=-(a+r)/(a-r),y=-2*a*r/(a-r);else if(o===js)m=-a/(a-r),y=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=m,c[14]=y,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,s,r,a,o=Gn,l=!1){let c=this.elements,h=2/(t-e),u=2/(n-s),d=-(t+e)/(t-e),f=-(n+s)/(n-s),m,y;if(l)m=1/(a-r),y=a/(a-r);else if(o===Gn)m=-2/(a-r),y=-(a+r)/(a-r);else if(o===js)m=-1/(a-r),y=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=m,c[14]=y,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<16;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}};pl.prototype.isMatrix4=!0;var nt=pl,Fs=new E,Jn=new nt,R0=new E(0,0,0),C0=new E(1,1,1),Xi=new E,ja=new E,Pn=new E,Dd=new nt,Nd=new Dt,Ln=class i{constructor(e=0,t=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,s=this._order){return this._x=e,this._y=t,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let s=e.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],u=s[2],d=s[6],f=s[10];switch(t){case"XYZ":this._y=Math.asin(lt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-lt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(lt(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-lt(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(lt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-lt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:je("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return Dd.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Dd,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Nd.setFromEuler(this),this.setFromQuaternion(Nd,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Ln.DEFAULT_ORDER="XYZ";var qr=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},P0=0,Fd=new E,Us=new Dt,Li=new nt,Qa=new E,Nr=new E,I0=new E,L0=new Dt,Ud=new E(1,0,0),Od=new E(0,1,0),kd=new E(0,0,1),Bd={type:"added"},D0={type:"removed"},Os={type:"childadded",child:null},dh={type:"childremoved",child:null},fh=!0,ph=!0,Vt=class i extends yi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:P0++}),this.uuid=pr(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let e=new E,t=new Ln,n=new Dt,s=new E(1,1,1);function r(){n.setFromEuler(t,!1)}function a(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new nt},normalMatrix:{value:new tt}}),this.matrix=new nt,this.matrixWorld=new nt,this.matrixAutoUpdate=fh,this.matrixWorldAutoUpdate=ph,this.matrixWorldNeedsUpdate=!1,this.layers=new qr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Us.setFromAxisAngle(e,t),this.quaternion.multiply(Us),this}rotateOnWorldAxis(e,t){return Us.setFromAxisAngle(e,t),this.quaternion.premultiply(Us),this}rotateX(e){return this.rotateOnAxis(Ud,e)}rotateY(e){return this.rotateOnAxis(Od,e)}rotateZ(e){return this.rotateOnAxis(kd,e)}translateOnAxis(e,t){return Fd.copy(e).applyQuaternion(this.quaternion),this.position.add(Fd.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Ud,e)}translateY(e){return this.translateOnAxis(Od,e)}translateZ(e){return this.translateOnAxis(kd,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Li.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Qa.copy(e):Qa.set(e,t,n);let s=this.parent;this.updateWorldMatrix(!0,!1),Nr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Li.lookAt(Nr,Qa,this.up):Li.lookAt(Qa,Nr,this.up),this.quaternion.setFromRotationMatrix(Li),s&&(Li.extractRotation(s.matrixWorld),Us.setFromRotationMatrix(Li),this.quaternion.premultiply(Us.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(Ke("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Bd),Os.child=e,this.dispatchEvent(Os),Os.child=null):Ke("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(D0),dh.child=e,this.dispatchEvent(dh),dh.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Li.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Li.multiply(e.parent.matrixWorld)),e.applyMatrix4(Li),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Bd),Os.child=e,this.dispatchEvent(Os),Os.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,s=this.children.length;n<s;n++){let a=this.children[n].getObjectByProperty(e,t);if(a!==void 0)return a}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Nr,e,I0),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Nr,L0,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,s=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*n-r[8]*s,r[13]+=n-r[1]*t-r[5]*n-r[9]*s,r[14]+=s-r[2]*t-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let s=this.parent;if(e===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,n)}return n}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(e))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(o=>({...o})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(e.shapes,u)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(e.materials,this.material[l]));s.material=o}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];s.animations.push(r(e.animations,l))}}if(t){let o=a(e.geometries),l=a(e.materials),c=a(e.textures),h=a(e.images),u=a(e.shapes),d=a(e.skeletons),f=a(e.animations),m=a(e.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),m.length>0&&(n.nodes=m)}return n.object=s,n;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let s=e.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return xi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),fh}static set DEFAULT_MATRIX_AUTO_UPDATE(e){xi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),fh=e}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return xi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),ph}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(e){xi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),ph=e}};Vt.DEFAULT_UP=new E(0,1,0);var tn=class extends Vt{constructor(){super(),this.isGroup=!0,this.type="Group"}},N0={type:"move"},nr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new tn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new tn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new E,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new E),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new tn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new E,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new E,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let s=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){a=!0;for(let y of e.hand.values()){let p=t.getJointPose(y,n),g=this._getHandJoint(c,y);p!==null&&(g.matrix.fromArray(p.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=p.radius),g.visible=p!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,m=.005;c.inputState.pinching&&d>f+m?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=f-m&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));o!==null&&(s=t.getPose(e.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(N0)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new tn;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},Kf={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Kn={h:0,s:0,l:0},os={h:0,s:0,l:0};function mh(i,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?i+(e-i)*6*t:t<1/2?e:t<2/3?i+(e-i)*6*(2/3-t):i}var We=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=ln){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,ct.colorSpaceToWorking(this,t),this}setRGB(e,t,n,s=ct.workingColorSpace){return this.r=e,this.g=t,this.b=n,ct.colorSpaceToWorking(this,s),this}setHSL(e,t,n,s=ct.workingColorSpace){if(e=M0(e,1),t=lt(t,0,1),n=lt(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,a=2*n-r;this.r=mh(a,r,e+1/3),this.g=mh(a,r,e),this.b=mh(a,r,e-1/3)}return ct.colorSpaceToWorking(this,s),this}setStyle(e,t=ln){function n(r){r!==void 0&&parseFloat(r)<1&&je("Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:je("Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(r,16),t);je("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=ln){let n=Kf[e.toLowerCase()];return n!==void 0?this.setHex(n,t):je("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Oi(e.r),this.g=Oi(e.g),this.b=Oi(e.b),this}copyLinearToSRGB(e){return this.r=Zs(e.r),this.g=Zs(e.g),this.b=Zs(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=ln){return ct.workingToColorSpace(fn.copy(this),e),Math.round(lt(fn.r*255,0,255))*65536+Math.round(lt(fn.g*255,0,255))*256+Math.round(lt(fn.b*255,0,255))}getHexString(e=ln){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=ct.workingColorSpace){ct.workingToColorSpace(fn.copy(this),t);let n=fn.r,s=fn.g,r=fn.b,a=Math.max(n,s,r),o=Math.min(n,s,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case n:l=(s-r)/u+(s<r?6:0);break;case s:l=(r-n)/u+2;break;case r:l=(n-s)/u+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=ct.workingColorSpace){return ct.workingToColorSpace(fn.copy(this),t),e.r=fn.r,e.g=fn.g,e.b=fn.b,e}getStyle(e=ln){ct.workingToColorSpace(fn.copy(this),e);let t=fn.r,n=fn.g,s=fn.b;return e!==ln?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(e,t,n){return this.getHSL(Kn),this.setHSL(Kn.h+e,Kn.s+t,Kn.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Kn),e.getHSL(os),Kn.s===0&&(Kn.h=os.h),os.s===0&&(os.h=Kn.h);let n=oh(Kn.h,os.h,t),s=oh(Kn.s,os.s,t),r=oh(Kn.l,os.l,t);return this.setHSL(n,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*s,this.g=r[1]*t+r[4]*n+r[7]*s,this.b=r[2]*t+r[5]*n+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},fn=new We;We.NAMES=Kf;var fs=class extends Vt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Ln,this.environmentIntensity=1,this.environmentRotation=new Ln,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},jn=new E,Di=new E,gh=new E,Ni=new E,ks=new E,Bs=new E,zd=new E,xh=new E,vh=new E,yh=new E,_h=new _t,bh=new _t,Mh=new _t,Yr=class i{constructor(e=new E,t=new E,n=new E){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,s){s.subVectors(n,t),jn.subVectors(e,t),s.cross(jn);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,n,s,r){jn.subVectors(s,t),Di.subVectors(n,t),gh.subVectors(e,t);let a=jn.dot(jn),o=jn.dot(Di),l=jn.dot(gh),c=Di.dot(Di),h=Di.dot(gh),u=a*c-o*o;if(u===0)return r.set(0,0,0),null;let d=1/u,f=(c*l-o*h)*d,m=(a*h-o*l)*d;return r.set(1-f-m,m,f)}static containsPoint(e,t,n,s){return this.getBarycoord(e,t,n,s,Ni)===null?!1:Ni.x>=0&&Ni.y>=0&&Ni.x+Ni.y<=1}static getInterpolation(e,t,n,s,r,a,o,l){return this.getBarycoord(e,t,n,s,Ni)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Ni.x),l.addScaledVector(a,Ni.y),l.addScaledVector(o,Ni.z),l)}static getInterpolatedAttribute(e,t,n,s,r,a){return _h.setScalar(0),bh.setScalar(0),Mh.setScalar(0),_h.fromBufferAttribute(e,t),bh.fromBufferAttribute(e,n),Mh.fromBufferAttribute(e,s),a.setScalar(0),a.addScaledVector(_h,r.x),a.addScaledVector(bh,r.y),a.addScaledVector(Mh,r.z),a}static isFrontFacing(e,t,n,s){return jn.subVectors(n,t),Di.subVectors(e,t),jn.cross(Di).dot(s)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,s){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,n,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return jn.subVectors(this.c,this.b),Di.subVectors(this.a,this.b),jn.cross(Di).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return i.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return i.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,s,r){return i.getInterpolation(e,this.a,this.b,this.c,t,n,s,r)}containsPoint(e){return i.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return i.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,s=this.b,r=this.c,a,o;ks.subVectors(s,n),Bs.subVectors(r,n),xh.subVectors(e,n);let l=ks.dot(xh),c=Bs.dot(xh);if(l<=0&&c<=0)return t.copy(n);vh.subVectors(e,s);let h=ks.dot(vh),u=Bs.dot(vh);if(h>=0&&u<=h)return t.copy(s);let d=l*u-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),t.copy(n).addScaledVector(ks,a);yh.subVectors(e,r);let f=ks.dot(yh),m=Bs.dot(yh);if(m>=0&&f<=m)return t.copy(r);let y=f*c-l*m;if(y<=0&&c>=0&&m<=0)return o=c/(c-m),t.copy(n).addScaledVector(Bs,o);let p=h*m-f*u;if(p<=0&&u-h>=0&&f-m>=0)return zd.subVectors(r,s),o=(u-h)/(u-h+(f-m)),t.copy(s).addScaledVector(zd,o);let g=1/(p+y+d);return a=y*g,o=d*g,t.copy(n).addScaledVector(ks,a).addScaledVector(Bs,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},_i=class{constructor(e=new E(1/0,1/0,1/0),t=new E(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(Qn.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(Qn.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=Qn.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)e.isMesh===!0?e.getVertexPosition(a,Qn):Qn.fromBufferAttribute(r,a),Qn.applyMatrix4(e.matrixWorld),this.expandByPoint(Qn);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),eo.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),eo.copy(n.boundingBox)),eo.applyMatrix4(e.matrixWorld),this.union(eo)}let s=e.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return e.isEmpty()?!1:(this.clampPoint(e.center,Qn),Qn.distanceToSquared(e.center)<=e.radius*e.radius)}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty()||(this.getCenter(Fr),to.subVectors(this.max,Fr),zs.subVectors(e.a,Fr),Vs.subVectors(e.b,Fr),Gs.subVectors(e.c,Fr),!Sh(F0,zs,Vs,Gs,to)))return!1;qi.subVectors(Vs,zs),Yi.subVectors(Gs,Vs),ls.subVectors(zs,Gs);let t=[0,-qi.z,qi.y,0,-Yi.z,Yi.y,0,-ls.z,ls.y,qi.z,0,-qi.x,Yi.z,0,-Yi.x,ls.z,0,-ls.x,-qi.y,qi.x,0,-Yi.y,Yi.x,0,-ls.y,ls.x,0];return Sh(t,zs,Vs,Gs,to)?(no.crossVectors(qi,Yi),t=[no.x,no.y,no.z],Sh(t,zs,Vs,Gs,to)):!1}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Qn).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Qn).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Fi[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Fi[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Fi[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Fi[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Fi[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Fi[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Fi[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Fi[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Fi),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},Fi=[new E,new E,new E,new E,new E,new E,new E,new E],Qn=new E,eo=new _i,zs=new E,Vs=new E,Gs=new E,qi=new E,Yi=new E,ls=new E,Fr=new E,to=new E,no=new E,cs=new E,F0=[1,0,0,0,1,0,0,0,1];function Sh(i,e,t,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){cs.fromArray(i,r);let o=s.x*Math.abs(cs.x)+s.y*Math.abs(cs.y)+s.z*Math.abs(cs.z),l=e.dot(cs),c=t.dot(cs),h=n.dot(cs);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var zt=new E,io=new Le,U0=0,Ve=class extends yi{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:U0++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=qf,this.updateRanges=[],this.gpuType=bn,this.version=0,this._normalizationScale=e!==void 0?xu(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[n+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)io.fromBufferAttribute(this,t),io.applyMatrix3(e),this.setXY(t,io.x,io.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)zt.fromBufferAttribute(this,t),zt.applyMatrix3(e),this.setXYZ(t,zt.x,zt.y,zt.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)zt.fromBufferAttribute(this,t),zt.applyMatrix4(e),this.setXYZ(t,zt.x,zt.y,zt.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)zt.fromBufferAttribute(this,t),zt.applyNormalMatrix(e),this.setXYZ(t,zt.x,zt.y,zt.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)zt.fromBufferAttribute(this,t),zt.transformDirection(e),this.setXYZ(t,zt.x,zt.y,zt.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,s){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),s=this._normalize(s)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this}setXYZW(e,t,n,s,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):S0(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):w0(e,this.array)}};var $r=class extends Ve{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var Zr=class extends Ve{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var Mt=class extends Ve{constructor(e,t,n){super(new Float32Array(e),t,n)}},O0=new _i,Ur=new E,wh=new E,ki=class{constructor(e=new E,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):O0.setFromPoints(e).getCenter(n);let s=0;for(let r=0,a=e.length;r<a;r++)s=Math.max(s,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return this.radius>=0&&e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){if(this.isEmpty()||e.isEmpty())return!1;let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Ur.subVectors(e,this.center);let t=Ur.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),s=(n-this.radius)*.5;this.center.addScaledVector(Ur,s/n),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(wh.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Ur.copy(e.center).add(wh)),this.expandByPoint(Ur.copy(e.center).sub(wh))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},k0=0,zn=new nt,Ah=new Vt,Hs=new E,In=new _i,Or=new _i,mi=new E,so=new E,ro=new E,ut=class i extends yi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:k0++}),this.uuid=pr(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(y0(e)?Zr:$r)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new tt().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return zn.makeRotationFromQuaternion(e),this.applyMatrix4(zn),this}rotateX(e){return zn.makeRotationX(e),this.applyMatrix4(zn),this}rotateY(e){return zn.makeRotationY(e),this.applyMatrix4(zn),this}rotateZ(e){return zn.makeRotationZ(e),this.applyMatrix4(zn),this}translate(e,t,n){return zn.makeTranslation(e,t,n),this.applyMatrix4(zn),this}scale(e,t,n){return zn.makeScale(e,t,n),this.applyMatrix4(zn),this}lookAt(e){return Ah.lookAt(e),Ah.updateMatrix(),this.applyMatrix4(Ah.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Hs).negate(),this.translate(Hs.x,Hs.y,Hs.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let s=0,r=e.length;s<r;s++){let a=e[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Mt(n,3))}else{let n=Math.min(e.length,t.count);for(let s=0;s<n;s++){let r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&je("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new _i);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Ke("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new E(-1/0,-1/0,-1/0),new E(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,s=t.length;n<s;n++){let r=t[n];In.setFromBufferAttribute(r),this.morphTargetsRelative?(so.addVectors(this.boundingBox.min,In.min),ro.addVectors(this.boundingBox.max,In.max),this.boundingBox.expandByPoint(so),this.boundingBox.expandByPoint(ro)):(this.boundingBox.expandByPoint(In.min),this.boundingBox.expandByPoint(In.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Ke('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ki);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Ke("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new E,1/0);return}if(e){let n=this.boundingSphere.center;if(In.setFromBufferAttribute(e),t)for(let r=0,a=t.length;r<a;r++){let o=t[r];Or.setFromBufferAttribute(o),this.morphTargetsRelative?(so.addVectors(In.min,Or.min),ro.addVectors(In.max,Or.max),In.expandByPoint(so),In.expandByPoint(ro)):(In.expandByPoint(Or.min),In.expandByPoint(Or.max))}In.getCenter(n);let s=0;for(let r=0,a=e.count;r<a;r++)mi.fromBufferAttribute(e,r),s=Math.max(s,n.distanceToSquared(mi));if(t)for(let r=0,a=t.length;r<a;r++){let o=t[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)mi.fromBufferAttribute(o,c),l&&(Hs.fromBufferAttribute(e,c),mi.add(Hs)),s=Math.max(s,n.distanceToSquared(mi))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&Ke('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){Ke("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,s=t.normal,r=t.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==n.count)&&(a=new Ve(new Float32Array(4*n.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(n.count);for(let I=0;I<n.count;I++)o[I]=new E,l[I]=new E;let h=new E,u=new E,d=new E,f=new Le,m=new Le,y=new Le,p=new E,g=new E;function v(I,C,N){c[I]=c[C]=c[N]=1,h.fromBufferAttribute(n,I),u.fromBufferAttribute(n,C),d.fromBufferAttribute(n,N),f.fromBufferAttribute(r,I),m.fromBufferAttribute(r,C),y.fromBufferAttribute(r,N),u.sub(h),d.sub(h),m.sub(f),y.sub(f);let k=1/(m.x*y.y-y.x*m.y);isFinite(k)&&(p.copy(u).multiplyScalar(y.y).addScaledVector(d,-m.y).multiplyScalar(k),g.copy(d).multiplyScalar(m.x).addScaledVector(u,-y.x).multiplyScalar(k),o[I].add(p),o[C].add(p),o[N].add(p),l[I].add(g),l[C].add(g),l[N].add(g))}let _=this.groups;_.length===0&&(_=[{start:0,count:e.count}]);for(let I=0,C=_.length;I<C;++I){let N=_[I],k=N.start,L=N.count;for(let z=k,X=Math.min(e.count,k+L);z<X;z+=3)v(e.getX(z+0),e.getX(z+1),e.getX(z+2))}let b=new E,T=new E,S=new E,x=new E;function M(I){S.fromBufferAttribute(s,I),x.copy(S);let C=o[I];b.copy(C),b.sub(S.multiplyScalar(S.dot(C))).normalize(),b.lengthSq()===0&&(Math.abs(x.x)<.9?b.set(1,0,0):b.set(0,1,0),b.crossVectors(x,b).normalize()),T.crossVectors(x,C);let k=T.dot(l[I])<0?-1:1;a.setXYZW(I,b.x,b.y,b.z,k)}for(let I=0,C=n.count;I<C;++I)c[I]&&M(I);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==t.count)n=new Ve(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let s=new E,r=new E,a=new E,o=new E,l=new E,c=new E,h=new E,u=new E;if(e)for(let d=0,f=e.count;d<f;d+=3){let m=e.getX(d+0),y=e.getX(d+1),p=e.getX(d+2);s.fromBufferAttribute(t,m),r.fromBufferAttribute(t,y),a.fromBufferAttribute(t,p),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),o.fromBufferAttribute(n,m),l.fromBufferAttribute(n,y),c.fromBufferAttribute(n,p),o.add(h),l.add(h),c.add(h),n.setXYZ(m,o.x,o.y,o.z),n.setXYZ(y,l.x,l.y,l.z),n.setXYZ(p,c.x,c.y,c.z)}else for(let d=0,f=t.count;d<f;d+=3)s.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),a.fromBufferAttribute(t,d+2),h.subVectors(a,r),u.subVectors(s,r),h.cross(u),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)mi.fromBufferAttribute(e,t),mi.normalize(),e.setXYZ(t,mi.x,mi.y,mi.z)}toNonIndexed(){function e(o,l){let c=o.array,h=o.itemSize,u=o.normalized,d=new c.constructor(l.length*h),f=0,m=0;for(let y=0,p=l.length;y<p;y++){o.isInterleavedBufferAttribute?f=l[y]*o.data.stride+o.offset:f=l[y]*h;for(let g=0;g<h;g++)d[m++]=c[f++]}return new Ve(d,h,u)}if(this.index===null)return je("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new i,n=this.index.array,s=this.attributes;for(let o in s){let l=s[o],c=e(l,n);t.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,u=c.length;h<u;h++){let d=c[h],f=e(d,n);l.push(f)}t.morphAttributes[o]=l}t.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let c=n[l];e.data.attributes[l]=c.toJSON(e.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){let f=c[u];h.push(f.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let s=e.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(t))}let r=e.morphAttributes;for(let c in r){let h=[],u=r[c];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var Th=new E,B0=new E,z0=new tt,ei=class{constructor(e=new E(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,s){return this.normal.set(e,t,n),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let s=Th.subVectors(n,t).cross(B0.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let s=e.delta(Th),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/r;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(s,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||z0.getNormalMatrix(e),s=this.coplanarPoint(Th).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},V0=0,Bi=class extends yi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:V0++}),this.uuid=pr(),this.name="",this.type="Material",this.blending=dr,this.side=ts,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Yh,this.blendDst=$h,this.blendEquation=bs,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new We(0,0,0),this.blendAlpha=0,this.depthFunc=Ks,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=zf,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Po,this.stencilZFail=Po,this.stencilZPass=Po,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){je(`Material: parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){je(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(t){let r=s(e.textures),a=s(e.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new We().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance===null?1/0:e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(n=>new ei().fromJSON(n))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let n=e.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new Le().fromArray(n)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Le().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let s=t.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var Ui=new E,Eh=new E,ao=new E,oo=new E,Jr=class{constructor(e=new E,t=new E(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Ui)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=Ui.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Ui.copy(this.origin).addScaledVector(this.direction,t),Ui.distanceToSquared(e))}distanceSqToSegment(e,t,n,s){Eh.copy(e).add(t).multiplyScalar(.5),ao.copy(t).sub(e).normalize(),oo.copy(this.origin).sub(Eh);let r=e.distanceTo(t)*.5,a=-this.direction.dot(ao),o=oo.dot(this.direction),l=-oo.dot(ao),c=oo.lengthSq(),h=Math.abs(1-a*a),u,d,f,m;if(h>0)if(u=a*l-o,d=a*o-l,m=r*h,u>=0)if(d>=-m)if(d<=m){let y=1/h;u*=y,d*=y,f=u*(u+a*d+2*o)+d*(a*u+d+2*l)+c}else d=r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;else d=-r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;else d<=-m?(u=Math.max(0,-(-a*r+o)),d=u>0?-r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c):d<=m?(u=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(u=Math.max(0,-(a*r+o)),d=u>0?r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c);else d=a>0?-r:r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),s&&s.copy(Eh).addScaledVector(ao,d),f}intersectSphere(e,t){if(e.radius<0)return null;Ui.subVectors(e.center,this.origin);let n=Ui.dot(this.direction),s=Ui.dot(Ui)-n*n,r=e.radius*e.radius;if(s>r)return null;let a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,s,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,s=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,s=(e.min.x-d.x)*c),h>=0?(r=(e.min.y-d.y)*h,a=(e.max.y-d.y)*h):(r=(e.max.y-d.y)*h,a=(e.min.y-d.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),u>=0?(o=(e.min.z-d.z)*u,l=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,l=(e.min.z-d.z)*u),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,t)}intersectsBox(e){return this.intersectBox(e,Ui)!==null}intersectTriangle(e,t,n,s,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,m=t.x-a.x,y=t.y-a.y,p=t.z-a.z,g=n.x-a.x,v=n.y-a.y,_=n.z-a.z,b=Math.abs(l),T=Math.abs(c),S=Math.abs(h),x,M,I,C,N,k,L,z,X,K,Y,ee;if(b>=T&&b>=S?(I=l,k=u,X=m,ee=g,l>=0?(x=c,M=h,C=d,N=f,L=y,z=p,K=v,Y=_):(x=h,M=c,C=f,N=d,L=p,z=y,K=_,Y=v)):T>=S?(I=c,k=d,X=y,ee=v,c>=0?(x=h,M=l,C=f,N=u,L=p,z=m,K=_,Y=g):(x=l,M=h,C=u,N=f,L=m,z=p,K=g,Y=_)):(I=h,k=f,X=p,ee=_,h>=0?(x=l,M=c,C=u,N=d,L=m,z=y,K=g,Y=v):(x=c,M=l,C=d,N=u,L=y,z=m,K=v,Y=g)),I===0)return null;let j=x/I,F=M/I,U=1/I,O=C-j*k,re=N-F*k,W=L-j*X,oe=z-F*X,me=K-j*ee,Te=Y-F*ee,fe=me*oe-Te*W,Ge=O*Te-re*me,pt=W*re-oe*O;if(s){if(fe<0||Ge<0||pt<0)return null}else if((fe<0||Ge<0||pt<0)&&(fe>0||Ge>0||pt>0))return null;let ze=fe+Ge+pt;if(ze===0)return null;let rt=U*(fe*k+Ge*X+pt*ee);return(ze>0?rt<0:rt>0)?null:this.at(rt/ze,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Hn=class extends Bi{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new We(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Ln,this.combine=ml,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},Vd=new nt,hs=new Jr,lo=new ki,Gd=new E,co=new E,ho=new E,uo=new E,Hd=new E,Wd=new E,Xd=new E,fo=new Le,po=new Le,mo=new Le,Rh=new _t,go=new _t,qd=new E,xo=new E,at=class extends Vt{constructor(e=new ut,t=new Hn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this.count=e.count,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(e,t){return this.getVertexAttribute("position",e,t)}getVertexAttribute(e,t,n){let s=this.geometry,r=s.attributes[e],a=s.morphAttributes[e],o=s.morphTargetsRelative;n.fromBufferAttribute(r,t);let l=this.morphTargetInfluences;if(a&&l){go.setScalar(0);for(let c=0,h=a.length;c<h;c++){let u=l[c];u!==0&&(Rh.fromBufferAttribute(a[c],t),o?go.addScaledVector(Rh,u):go.addScaledVector(Rh.sub(n),u))}n.add(go)}return n}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),lo.copy(n.boundingSphere),lo.applyMatrix4(r),hs.copy(e.ray).recast(e.near),!(lo.containsPoint(hs.origin)===!1&&(hs.intersectSphere(lo,Gd)===null||hs.origin.distanceToSquared(Gd)>(e.far-e.near)**2))&&(Vd.copy(r).invert(),hs.copy(e.ray).applyMatrix4(Vd),!(n.boundingBox!==null&&hs.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,hs)))}_computeIntersections(e,t,n){let s,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let m=0,y=d.length;m<y;m++){let p=d[m],g=a[p.materialIndex],v=Math.max(p.start,f.start),_=Math.min(o.count,Math.min(p.start+p.count,f.start+f.count));for(let b=v,T=_;b<T;b+=3){let S=o.getX(b),x=o.getX(b+1),M=o.getX(b+2);s=vo(this,g,e,n,c,h,u,S,x,M),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=p.materialIndex,t.push(s))}}else{let m=Math.max(0,f.start),y=Math.min(o.count,f.start+f.count);for(let p=m,g=y;p<g;p+=3){let v=o.getX(p),_=o.getX(p+1),b=o.getX(p+2);s=vo(this,a,e,n,c,h,u,v,_,b),s&&(s.faceIndex=Math.floor(p/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let m=0,y=d.length;m<y;m++){let p=d[m],g=a[p.materialIndex],v=Math.max(p.start,f.start),_=Math.min(l.count,Math.min(p.start+p.count,f.start+f.count));for(let b=v,T=_;b<T;b+=3){let S=b,x=b+1,M=b+2;s=vo(this,g,e,n,c,h,u,S,x,M),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=p.materialIndex,t.push(s))}}else{let m=Math.max(0,f.start),y=Math.min(l.count,f.start+f.count);for(let p=m,g=y;p<g;p+=3){let v=p,_=p+1,b=p+2;s=vo(this,a,e,n,c,h,u,v,_,b),s&&(s.faceIndex=Math.floor(p/3),t.push(s))}}}};function G0(i,e,t,n,s,r,a,o){let l;if(e.side===hn?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,e.side===ts,o),l===null)return null;xo.copy(o),xo.applyMatrix4(i.matrixWorld);let c=t.ray.origin.distanceTo(xo);return c<t.near||c>t.far?null:{distance:c,point:xo.clone(),object:i}}function vo(i,e,t,n,s,r,a,o,l,c){i.getVertexAttribute("position",o,co),i.getVertexAttribute("position",l,ho),i.getVertexAttribute("position",c,uo);let h=G0(i,e,t,n,co,ho,uo,qd);if(h){let u=new E;Yr.getBarycoord(qd,co,ho,uo,u),s&&(i.getVertexAttribute("uv",o,fo),i.getVertexAttribute("uv",l,po),i.getVertexAttribute("uv",c,mo),h.uv=new Le().addScaledVector(fo,u.x).addScaledVector(po,u.y).addScaledVector(mo,u.z)),r&&(i.getVertexAttribute("uv1",o,fo),i.getVertexAttribute("uv1",l,po),i.getVertexAttribute("uv1",c,mo),h.uv1=new Le().addScaledVector(fo,u.x).addScaledVector(po,u.y).addScaledVector(mo,u.z)),a&&(i.getVertexAttribute("normal",o,Hd),i.getVertexAttribute("normal",l,Wd),i.getVertexAttribute("normal",c,Xd),h.normal=new E().addScaledVector(Hd,u.x).addScaledVector(Wd,u.y).addScaledVector(Xd,u.z),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a:o,b:l,c,normal:new E,materialIndex:0};Yr.getNormal(co,ho,uo,d.normal),h.face=d,h.barycoord=u}return h}var ps=class extends nn{constructor(e=null,t=1,n=1,s,r,a,o,l,c=Ct,h=Ct,u,d){super(null,a,o,l,c,h,s,r,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var ms=class extends Ve{constructor(e,t,n,s=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Ws=new nt,Yd=new nt,yo=[],$d=new _i,H0=new nt,kr=new at,Br=new ki,Wn=class extends at{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new ms(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.previousMorphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<n;s++)this.setMatrixAt(s,H0)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new _i),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Ws),$d.copy(e.boundingBox).applyMatrix4(Ws),this.boundingBox.union($d)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new ki),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Ws),Br.copy(e.boundingSphere).applyMatrix4(Ws),this.boundingSphere.union(Br)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),this.morphTexture=e.morphTexture!==null?e.morphTexture.clone():null,this.instanceColor=e.instanceColor!==null?e.instanceColor.clone():null,this.count=e.count,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,s=this.morphTexture.source.data.data,r=n.length+1,a=e*r+1;for(let o=0;o<n.length;o++)n[o]=s[a+o]}raycast(e,t){let n=this.matrixWorld,s=this.count;if(kr.geometry=this.geometry,kr.material=this.material,kr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Br.copy(this.boundingSphere),Br.applyMatrix4(n),e.ray.intersectsSphere(Br)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Ws),Yd.multiplyMatrices(n,Ws),kr.matrixWorld=Yd,kr.raycast(e,yo);for(let a=0,o=yo.length;a<o;a++){let l=yo[a];l.instanceId=r,l.object=this,t.push(l)}yo.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new ms(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,s=n.length+1;this.morphTexture===null&&(this.morphTexture=new ps(new Float32Array(s*this.count),s,this.count,_l,bn));let r=this.morphTexture.source.data.data,a=0;for(let c=0;c<n.length;c++)a+=n[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=s*e;return r[l]=o,r.set(n,l+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null&&this.instanceColor.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this.previousMorphTexture!==null&&(this.previousMorphTexture.dispose(),this.previousMorphTexture=null)}},us=new ki,W0=new Le(.5,.5),_o=new E,Zi=class{constructor(e=new ei,t=new ei,n=new ei,s=new ei,r=new ei,a=new ei){this.planes=[e,t,n,s,r,a]}set(e,t,n,s,r,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=Gn,n=!1){let s=this.planes,r=e.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],u=r[5],d=r[6],f=r[7],m=r[8],y=r[9],p=r[10],g=r[11],v=r[12],_=r[13],b=r[14],T=r[15];if(s[0].setComponents(c-a,f-h,g-m,T-v).normalize(),s[1].setComponents(c+a,f+h,g+m,T+v).normalize(),s[2].setComponents(c+o,f+u,g+y,T+_).normalize(),s[3].setComponents(c-o,f-u,g-y,T-_).normalize(),n)s[4].setComponents(l,d,p,b).normalize(),s[5].setComponents(c-l,f-d,g-p,T-b).normalize();else if(s[4].setComponents(c-l,f-d,g-p,T-b).normalize(),t===Gn)s[5].setComponents(c+l,f+d,g+p,T+b).normalize();else if(t===js)s[5].setComponents(l,d,p,b).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),us.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),us.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(us)}intersectsSprite(e){us.center.set(0,0,0);let t=W0.distanceTo(e.center);return us.radius=.7071067811865476+t,us.applyMatrix4(e.matrixWorld),this.intersectsSphere(us)}intersectsSphere(e){let t=this.planes,n=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let s=t[n];if(_o.x=s.normal.x>0?e.max.x:e.min.x,_o.y=s.normal.y>0?e.max.y:e.min.y,_o.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(_o)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Zd=new nt,Xo=class i{constructor(){this.coordinateSystem=Gn,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let s=0;s<t.length;s++){let r=t[s];Zd.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[s]===void 0&&(n[s]=new Zi),n[s].setFromProjectionMatrix(Zd,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let s=0;s<e._count;s++)t[s]===void 0&&(t[s]=new Zi),t[s].copy(n[s]);return this._count=e._count,this}clone(){return new i().copy(this)}};var qo=class extends Bi{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new We(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Jd=new nt,Oh=new Jr,bo=new ki,Mo=new E,ir=class extends Vt{constructor(e=new ut,t=new qo){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,s=this.matrixWorld,r=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),bo.copy(n.boundingSphere),bo.applyMatrix4(s),bo.radius+=r,e.ray.intersectsSphere(bo)===!1)return;Jd.copy(s).invert(),Oh.copy(e.ray).applyMatrix4(Jd);let o=r/s.getMaxScaleOnAxis(),l=o*o,c=n.index,u=n.attributes.position;if(c!==null){let d=Math.max(0,a.start),f=Math.min(c.count,a.start+a.count);for(let m=d,y=f;m<y;m++){let p=c.getX(m);Mo.fromBufferAttribute(u,p),Kd(Mo,p,l,s,e,t,this)}}else{let d=Math.max(0,a.start),f=Math.min(u.count,a.start+a.count);for(let m=d,y=f;m<y;m++)Mo.fromBufferAttribute(u,m),Kd(Mo,m,l,s,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){let o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Kd(i,e,t,n,s,r,a){let o=Oh.distanceSqToPoint(i);if(o<t){let l=new E;Oh.closestPointToPoint(i,l),l.applyMatrix4(n);let c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:a})}}var Kr=class extends nn{constructor(e=[],t=Hi,n,s,r,a,o,l,c,h){super(e,t,n,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},jr=class extends nn{constructor(e,t,n,s,r,a,o,l,c){super(e,t,n,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var zi=class extends nn{constructor(e,t,n=ti,s,r,a,o=Ct,l=Ct,c,h=vi,u=1){if(h!==vi&&h!==Si)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:e,height:t,depth:u};super(d,s,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new tr(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Qr=class extends zi{constructor(e,t=ti,n=Hi,s,r,a=Ct,o=Ct,l,c=vi){let h={width:e,height:e,depth:1},u=[h,h,h,h,h,h];super(e,e,t,n,s,r,a,o,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},ea=class extends nn{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},Ji=class i extends ut{constructor(e=1,t=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};let o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],u=[],d=0,f=0;m("z","y","x",-1,-1,n,t,e,a,r,0),m("z","y","x",1,-1,n,t,-e,a,r,1),m("x","z","y",1,1,e,n,t,s,a,2),m("x","z","y",1,-1,e,n,-t,s,a,3),m("x","y","z",1,-1,e,t,n,s,r,4),m("x","y","z",-1,-1,e,t,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new Mt(c,3)),this.setAttribute("normal",new Mt(h,3)),this.setAttribute("uv",new Mt(u,2));function m(y,p,g,v,_,b,T,S,x,M,I){let C=b/x,N=T/M,k=b/2,L=T/2,z=S/2,X=x+1,K=M+1,Y=0,ee=0,j=new E;for(let F=0;F<K;F++){let U=F*N-L;for(let O=0;O<X;O++){let re=O*C-k;j[y]=re*v,j[p]=U*_,j[g]=z,c.push(j.x,j.y,j.z),j[y]=0,j[p]=0,j[g]=S>0?1:-1,h.push(j.x,j.y,j.z),u.push(O/x),u.push(1-F/M),Y+=1}}for(let F=0;F<M;F++)for(let U=0;U<x;U++){let O=d+U+X*F,re=d+U+X*(F+1),W=d+(U+1)+X*(F+1),oe=d+(U+1)+X*F;l.push(O,re,oe),l.push(re,W,oe),ee+=6}o.addGroup(f,ee,I),f+=ee,d+=Y}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};var bi=class i extends ut{constructor(e=1,t=1,n=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],u=[],d=[],f=[],m=0,y=[],p=n/2,g=0;v(),a===!1&&(e>0&&_(!0),t>0&&_(!1)),this.setIndex(h),this.setAttribute("position",new Mt(u,3)),this.setAttribute("normal",new Mt(d,3)),this.setAttribute("uv",new Mt(f,2));function v(){let b=new E,T=new E,S=0,x=(t-e)/n;for(let M=0;M<=r;M++){let I=[],C=M/r,N=C*(t-e)+e;for(let k=0;k<=s;k++){let L=k/s,z=L*l+o,X=Math.sin(z),K=Math.cos(z);T.x=N*X,T.y=-C*n+p,T.z=N*K,u.push(T.x,T.y,T.z),b.set(X,x,K).normalize(),d.push(b.x,b.y,b.z),f.push(L,1-C),I.push(m++)}y.push(I)}for(let M=0;M<s;M++)for(let I=0;I<r;I++){let C=y[I][M],N=y[I+1][M],k=y[I+1][M+1],L=y[I][M+1];(e>0||I!==0)&&(h.push(C,N,L),S+=3),(t>0||I!==r-1)&&(h.push(N,k,L),S+=3)}c.addGroup(g,S,0),g+=S}function _(b){let T=m,S=new Le,x=new E,M=0,I=b===!0?e:t,C=b===!0?1:-1;for(let k=1;k<=s;k++)u.push(0,p*C,0),d.push(0,C,0),f.push(.5,.5),m++;let N=m;for(let k=0;k<=s;k++){let z=k/s*l+o,X=Math.cos(z),K=Math.sin(z);x.x=I*K,x.y=p*C,x.z=I*X,u.push(x.x,x.y,x.z),d.push(0,C,0),S.x=X*.5+.5,S.y=K*.5*C+.5,f.push(S.x,S.y),m++}for(let k=0;k<s;k++){let L=T+k,z=N+k;b===!0?h.push(z,z+1,L):h.push(z+1,z,L),M+=3}c.addGroup(g,M,b===!0?1:2),g+=M}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},ta=class i extends bi{constructor(e=1,t=1,n=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,e,t,n,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(e){return new i(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Yo=class i extends ut{constructor(e=[],t=[],n=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:n,detail:s};let r=[],a=[];o(s),c(n),h(),this.setAttribute("position",new Mt(r,3)),this.setAttribute("normal",new Mt(r.slice(),3)),this.setAttribute("uv",new Mt(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(v){let _=new E,b=new E,T=new E;for(let S=0;S<t.length;S+=3)f(t[S+0],_),f(t[S+1],b),f(t[S+2],T),l(_,b,T,v)}function l(v,_,b,T){let S=T+1,x=[];for(let M=0;M<=S;M++){x[M]=[];let I=v.clone().lerp(b,M/S),C=_.clone().lerp(b,M/S),N=S-M;for(let k=0;k<=N;k++)k===0&&M===S?x[M][k]=I:x[M][k]=I.clone().lerp(C,k/N)}for(let M=0;M<S;M++)for(let I=0;I<2*(S-M)-1;I++){let C=Math.floor(I/2);I%2===0?(d(x[M][C+1]),d(x[M+1][C]),d(x[M][C])):(d(x[M][C+1]),d(x[M+1][C+1]),d(x[M+1][C]))}}function c(v){let _=new E;for(let b=0;b<r.length;b+=3)_.x=r[b+0],_.y=r[b+1],_.z=r[b+2],_.normalize().multiplyScalar(v),r[b+0]=_.x,r[b+1]=_.y,r[b+2]=_.z}function h(){let v=new E;for(let _=0;_<r.length;_+=3){v.x=r[_+0],v.y=r[_+1],v.z=r[_+2];let b=p(v)/2/Math.PI+.5,T=g(v)/Math.PI+.5;a.push(b,1-T)}m(),u()}function u(){for(let v=0;v<a.length;v+=6){let _=a[v+0],b=a[v+2],T=a[v+4],S=Math.max(_,b,T),x=Math.min(_,b,T);S>.9&&x<.1&&(_<.2&&(a[v+0]+=1),b<.2&&(a[v+2]+=1),T<.2&&(a[v+4]+=1))}}function d(v){r.push(v.x,v.y,v.z)}function f(v,_){let b=v*3;_.x=e[b+0],_.y=e[b+1],_.z=e[b+2]}function m(){let v=new E,_=new E,b=new E,T=new E,S=new Le,x=new Le,M=new Le;for(let I=0,C=0;I<r.length;I+=9,C+=6){v.set(r[I+0],r[I+1],r[I+2]),_.set(r[I+3],r[I+4],r[I+5]),b.set(r[I+6],r[I+7],r[I+8]),S.set(a[C+0],a[C+1]),x.set(a[C+2],a[C+3]),M.set(a[C+4],a[C+5]),T.copy(v).add(_).add(b).divideScalar(3);let N=p(T);y(S,C+0,v,N),y(x,C+2,_,N),y(M,C+4,b,N)}}function y(v,_,b,T){T<0&&v.x===1&&(a[_]=v.x-1),b.x===0&&b.z===0&&(a[_]=T/2/Math.PI+.5)}function p(v){return Math.atan2(v.z,-v.x)}function g(v){return Math.atan2(-v.y,Math.sqrt(v.x*v.x+v.z*v.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.vertices,e.indices,e.radius,e.detail)}};var Dn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){je("Curve: .getPoint() not implemented.")}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,s=this.getPoint(0),r=0;t.push(0);for(let a=1;a<=e;a++)n=this.getPoint(a/e),r+=n.distanceTo(s),t.push(r),s=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let n=this.getLengths(),s=0,r=n.length,a;t?a=t:a=e*n[r-1];let o=0,l=r-1,c;for(;o<=l;)if(s=Math.floor(o+(l-o)/2),c=n[s]-a,c<0)o=s+1;else if(c>0)l=s-1;else{l=s;break}if(s=l,n[s]===a)return s/(r-1);let h=n[s],d=n[s+1]-h,f=(a-h)/d;return(s+f)/(r-1)}getTangent(e,t){let s=e-1e-4,r=e+1e-4;s<0&&(s=0),r>1&&(r=1);let a=this.getPoint(s),o=this.getPoint(r),l=t||(a.isVector2?new Le:new E);return l.copy(o).sub(a).normalize(),l}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t=!1){let n=new E,s=[],r=[],a=[],o=new E,l=new nt;for(let f=0;f<=e;f++){let m=f/e;s[f]=this.getTangentAt(m,new E)}r[0]=new E,a[0]=new E;let c=Number.MAX_VALUE,h=Math.abs(s[0].x),u=Math.abs(s[0].y),d=Math.abs(s[0].z);h<=c&&(c=h,n.set(1,0,0)),u<=c&&(c=u,n.set(0,1,0)),d<=c&&n.set(0,0,1),o.crossVectors(s[0],n).normalize(),r[0].crossVectors(s[0],o),a[0].crossVectors(s[0],r[0]);for(let f=1;f<=e;f++){if(r[f]=r[f-1].clone(),a[f]=a[f-1].clone(),o.crossVectors(s[f-1],s[f]),o.length()>Number.EPSILON){o.normalize();let m=Math.acos(lt(s[f-1].dot(s[f]),-1,1));r[f].applyMatrix4(l.makeRotationAxis(o,m))}a[f].crossVectors(s[f],r[f])}if(t===!0){let f=Math.acos(lt(r[0].dot(r[e]),-1,1));f/=e,s[0].dot(o.crossVectors(r[0],r[e]))>0&&(f=-f);for(let m=1;m<=e;m++)r[m].applyMatrix4(l.makeRotationAxis(s[m],f*m)),a[m].crossVectors(s[m],r[m])}return{tangents:s,normals:r,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this.cacheArcLengths=null,this}},sr=class extends Dn{constructor(e=0,t=0,n=1,s=1,r=0,a=Math.PI*2,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=s,this.aStartAngle=r,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(e,t=new Le){let n=t,s=Math.PI*2,r=this.aEndAngle-this.aStartAngle,a=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=s;for(;r>s;)r-=s;r<Number.EPSILON&&(a?r=0:r=s),this.aClockwise===!0&&!a&&(r===s?r=-s:r=r-s);let o=this.aStartAngle+e*r,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),d=l-this.aX,f=c-this.aY;l=d*h-f*u+this.aX,c=d*u+f*h+this.aY}return n.set(l,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},$o=class extends sr{constructor(e,t,n,s,r,a){super(e,t,n,n,s,r,a),this.isArcCurve=!0,this.type="ArcCurve"}};function vu(){let i=0,e=0,t=0,n=0;function s(r,a,o,l){i=r,e=o,t=-3*r+3*a-2*o-l,n=2*r-2*a+o+l}return{initCatmullRom:function(r,a,o,l,c){s(a,o,c*(o-r),c*(l-a))},initNonuniformCatmullRom:function(r,a,o,l,c,h,u){let d=(a-r)/c-(o-r)/(c+h)+(o-a)/h,f=(o-a)/h-(l-a)/(h+u)+(l-o)/u;d*=h,f*=h,s(a,o,d,f)},calc:function(r){let a=r*r,o=a*r;return i+e*r+t*a+n*o}}}var jd=new E,Qd=new E,Ch=new vu,Ph=new vu,Ih=new vu,Zo=class extends Dn{constructor(e=[],t=!1,n="centripetal",s=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=n,this.tension=s}getPoint(e,t=new E){let n=t,s=this.points,r=s.length,a=(r-(this.closed?0:1))*e,o=Math.floor(a),l=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/r)+1)*r:l===0&&o===r-1&&(o=r-2,l=1);let c,h;this.closed||o>0?c=s[(o-1)%r]:(Qd.subVectors(s[0],s[1]).add(s[0]),c=Qd);let u=s[o%r],d=s[(o+1)%r];if(this.closed||o+2<r?h=s[(o+2)%r]:(jd.subVectors(s[r-1],s[r-2]).add(s[r-1]),h=jd),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,m=Math.pow(c.distanceToSquared(u),f),y=Math.pow(u.distanceToSquared(d),f),p=Math.pow(d.distanceToSquared(h),f);y<1e-4&&(y=1),m<1e-4&&(m=y),p<1e-4&&(p=y),Ch.initNonuniformCatmullRom(c.x,u.x,d.x,h.x,m,y,p),Ph.initNonuniformCatmullRom(c.y,u.y,d.y,h.y,m,y,p),Ih.initNonuniformCatmullRom(c.z,u.z,d.z,h.z,m,y,p)}else this.curveType==="catmullrom"&&(Ch.initCatmullRom(c.x,u.x,d.x,h.x,this.tension),Ph.initCatmullRom(c.y,u.y,d.y,h.y,this.tension),Ih.initCatmullRom(c.z,u.z,d.z,h.z,this.tension));return n.set(Ch.calc(l),Ph.calc(l),Ih.calc(l)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(s.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let s=this.points[t];e.points.push(s.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(new E().fromArray(s))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function ef(i,e,t,n,s){let r=(n-e)*.5,a=(s-t)*.5,o=i*i,l=i*o;return(2*t-2*n+r+a)*l+(-3*t+3*n-2*r-a)*o+r*i+t}function X0(i,e){let t=1-i;return t*t*e}function q0(i,e){return 2*(1-i)*i*e}function Y0(i,e){return i*i*e}function Vr(i,e,t,n){return X0(i,e)+q0(i,t)+Y0(i,n)}function $0(i,e){let t=1-i;return t*t*t*e}function Z0(i,e){let t=1-i;return 3*t*t*i*e}function J0(i,e){return 3*(1-i)*i*i*e}function K0(i,e){return i*i*i*e}function Gr(i,e,t,n,s){return $0(i,e)+Z0(i,t)+J0(i,n)+K0(i,s)}var na=class extends Dn{constructor(e=new Le,t=new Le,n=new Le,s=new Le){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=n,this.v3=s}getPoint(e,t=new Le){let n=t,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(Gr(e,s.x,r.x,a.x,o.x),Gr(e,s.y,r.y,a.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Jo=class extends Dn{constructor(e=new E,t=new E,n=new E,s=new E){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=n,this.v3=s}getPoint(e,t=new E){let n=t,s=this.v0,r=this.v1,a=this.v2,o=this.v3;return n.set(Gr(e,s.x,r.x,a.x,o.x),Gr(e,s.y,r.y,a.y,o.y),Gr(e,s.z,r.z,a.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},ia=class extends Dn{constructor(e=new Le,t=new Le){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new Le){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new Le){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ko=class extends Dn{constructor(e=new E,t=new E){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new E){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new E){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},sa=class extends Dn{constructor(e=new Le,t=new Le,n=new Le){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new Le){let n=t,s=this.v0,r=this.v1,a=this.v2;return n.set(Vr(e,s.x,r.x,a.x),Vr(e,s.y,r.y,a.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},jo=class extends Dn{constructor(e=new E,t=new E,n=new E){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new E){let n=t,s=this.v0,r=this.v1,a=this.v2;return n.set(Vr(e,s.x,r.x,a.x),Vr(e,s.y,r.y,a.y),Vr(e,s.z,r.z,a.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},ra=class extends Dn{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new Le){let n=t,s=this.points,r=(s.length-1)*e,a=Math.floor(r),o=r-a,l=s[a===0?a:a-1],c=s[a],h=s[a>s.length-2?s.length-1:a+1],u=s[a>s.length-3?s.length-1:a+2];return n.set(ef(o,l.x,c.x,h.x,u.x),ef(o,l.y,c.y,h.y,u.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let s=this.points[t];e.points.push(s.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let s=e.points[t];this.points.push(new Le().fromArray(s))}return this}},tf=Object.freeze({__proto__:null,ArcCurve:$o,CatmullRomCurve3:Zo,CubicBezierCurve:na,CubicBezierCurve3:Jo,EllipseCurve:sr,LineCurve:ia,LineCurve3:Ko,QuadraticBezierCurve:sa,QuadraticBezierCurve3:jo,SplineCurve:ra}),Qo=class extends Dn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1,this.cacheLengths=null}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new tf[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),s=this.getCurveLengths(),r=0;for(;r<s.length;){if(s[r]>=n){let a=s[r]-n,o=this.curves[r],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,t)}r++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,s=this.curves.length;n<s;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let s=0,r=this.curves;s<r.length;s++){let a=r[s],o=a.isEllipseCurve?e*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];n&&n.equals(h)||(t.push(h),n=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let s=e.curves[t];this.curves.push(s.clone())}return this.autoClose=e.autoClose,this.cacheLengths=null,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let s=this.curves[t];e.curves.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let s=e.curves[t];this.curves.push(new tf[s.type]().fromJSON(s))}return this.cacheLengths=null,this}},aa=class extends Qo{constructor(e){super(),this.type="Path",this.currentPoint=new Le,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new ia(this.currentPoint.clone(),new Le(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,s){let r=new sa(this.currentPoint.clone(),new Le(e,t),new Le(n,s));return this.curves.push(r),this.currentPoint.set(n,s),this}bezierCurveTo(e,t,n,s,r,a){let o=new na(this.currentPoint.clone(),new Le(e,t),new Le(n,s),new Le(r,a));return this.curves.push(o),this.currentPoint.set(r,a),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),n=new ra(t);return this.curves.push(n),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,s,r,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(e+o,t+l,n,s,r,a),this}absarc(e,t,n,s,r,a){return this.absellipse(e,t,n,n,s,r,a),this}ellipse(e,t,n,s,r,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+c,t+h,n,s,r,a,o,l),this}absellipse(e,t,n,s,r,a,o,l){let c=new sr(e,t,n,s,r,a,o,l);if(this.curves.length>0){let u=c.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},rr=class extends aa{constructor(e){super(e),this.uuid=pr(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let n=0,s=this.holes.length;n<s;n++)t[n]=this.holes[n].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let s=e.holes[t];this.holes.push(s.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,n=this.holes.length;t<n;t++){let s=this.holes[t];e.holes.push(s.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let s=e.holes[t];this.holes.push(new aa().fromJSON(s))}return this}};function j0(i,e,t=2){let n=e&&e.length,s=n?e[0]*t:i.length,r=jf(i,0,s,t,!0),a=[];if(!r||r.next===r.prev)return a;let o,l,c;if(n&&(r=ig(i,e,r,t)),i.length>80*t){o=i[0],l=i[1];let h=o,u=l;for(let d=t;d<s;d+=t){let f=i[d],m=i[d+1];f<o&&(o=f),m<l&&(l=m),f>h&&(h=f),m>u&&(u=m)}c=Math.max(h-o,u-l),c=c!==0?32767/c:0}return oa(r,a,t,o,l,c,0),a}function jf(i,e,t,n,s){let r;if(s===pg(i,e,t,n)>0)for(let a=e;a<t;a+=n)r=nf(a/n|0,i[a],i[a+1],r);else for(let a=t-n;a>=e;a-=n)r=nf(a/n|0,i[a],i[a+1],r);return r&&ar(r,r.next)&&(ca(r),r=r.next),r}function gs(i,e){if(!i)return i;e||(e=i);let t=i,n;do if(n=!1,!t.steiner&&(ar(t,t.next)||Lt(t.prev,t,t.next)===0)){if(ca(t),t=e=t.prev,t===t.next)break;n=!0}else t=t.next;while(n||t!==e);return e}function oa(i,e,t,n,s,r,a){if(!i)return;!a&&r&&lg(i,n,s,r);let o=i;for(;i.prev!==i.next;){let l=i.prev,c=i.next;if(r?eg(i,n,s,r):Q0(i)){e.push(l.i,i.i,c.i),ca(i),i=c.next,o=c.next;continue}if(i=c,i===o){a?a===1?(i=tg(gs(i),e),oa(i,e,t,n,s,r,2)):a===2&&ng(i,e,t,n,s,r):oa(gs(i),e,t,n,s,r,1);break}}}function Q0(i){let e=i.prev,t=i,n=i.next;if(Lt(e,t,n)>=0)return!1;let s=e.x,r=t.x,a=n.x,o=e.y,l=t.y,c=n.y,h=Math.min(s,r,a),u=Math.min(o,l,c),d=Math.max(s,r,a),f=Math.max(o,l,c),m=n.next;for(;m!==e;){if(m.x>=h&&m.x<=d&&m.y>=u&&m.y<=f&&zr(s,o,r,l,a,c,m.x,m.y)&&Lt(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function eg(i,e,t,n){let s=i.prev,r=i,a=i.next;if(Lt(s,r,a)>=0)return!1;let o=s.x,l=r.x,c=a.x,h=s.y,u=r.y,d=a.y,f=Math.min(o,l,c),m=Math.min(h,u,d),y=Math.max(o,l,c),p=Math.max(h,u,d),g=kh(f,m,e,t,n),v=kh(y,p,e,t,n),_=i.prevZ,b=i.nextZ;for(;_&&_.z>=g&&b&&b.z<=v;){if(_.x>=f&&_.x<=y&&_.y>=m&&_.y<=p&&_!==s&&_!==a&&zr(o,h,l,u,c,d,_.x,_.y)&&Lt(_.prev,_,_.next)>=0||(_=_.prevZ,b.x>=f&&b.x<=y&&b.y>=m&&b.y<=p&&b!==s&&b!==a&&zr(o,h,l,u,c,d,b.x,b.y)&&Lt(b.prev,b,b.next)>=0))return!1;b=b.nextZ}for(;_&&_.z>=g;){if(_.x>=f&&_.x<=y&&_.y>=m&&_.y<=p&&_!==s&&_!==a&&zr(o,h,l,u,c,d,_.x,_.y)&&Lt(_.prev,_,_.next)>=0)return!1;_=_.prevZ}for(;b&&b.z<=v;){if(b.x>=f&&b.x<=y&&b.y>=m&&b.y<=p&&b!==s&&b!==a&&zr(o,h,l,u,c,d,b.x,b.y)&&Lt(b.prev,b,b.next)>=0)return!1;b=b.nextZ}return!0}function tg(i,e){let t=i;do{let n=t.prev,s=t.next.next;!ar(n,s)&&ep(n,t,t.next,s)&&la(n,s)&&la(s,n)&&(e.push(n.i,t.i,s.i),ca(t),ca(t.next),t=i=s),t=t.next}while(t!==i);return gs(t)}function ng(i,e,t,n,s,r){let a=i;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&ug(a,o)){let l=tp(a,o);a=gs(a,a.next),l=gs(l,l.next),oa(a,e,t,n,s,r,0),oa(l,e,t,n,s,r,0);return}o=o.next}a=a.next}while(a!==i)}function ig(i,e,t,n){let s=[];for(let r=0,a=e.length;r<a;r++){let o=e[r]*n,l=r<a-1?e[r+1]*n:i.length,c=jf(i,o,l,n,!1);c===c.next&&(c.steiner=!0),s.push(hg(c))}s.sort(sg);for(let r=0;r<s.length;r++)t=rg(s[r],t);return t}function sg(i,e){let t=i.x-e.x;if(t===0&&(t=i.y-e.y,t===0)){let n=(i.next.y-i.y)/(i.next.x-i.x),s=(e.next.y-e.y)/(e.next.x-e.x);t=n-s}return t}function rg(i,e){let t=ag(i,e);if(!t)return e;let n=tp(t,i);return gs(n,n.next),gs(t,t.next)}function ag(i,e){let t=e,n=i.x,s=i.y,r=-1/0,a;if(ar(i,t))return t;do{if(ar(i,t.next))return t.next;if(s<=t.y&&s>=t.next.y&&t.next.y!==t.y){let u=t.x+(s-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(u<=n&&u>r&&(r=u,a=t.x<t.next.x?t:t.next,u===n))return a}t=t.next}while(t!==e);if(!a)return null;let o=a,l=a.x,c=a.y,h=1/0;t=a;do{if(n>=t.x&&t.x>=l&&n!==t.x&&Qf(s<c?n:r,s,l,c,s<c?r:n,s,t.x,t.y)){let u=Math.abs(s-t.y)/(n-t.x);la(t,i)&&(u<h||u===h&&(t.x>a.x||t.x===a.x&&og(a,t)))&&(a=t,h=u)}t=t.next}while(t!==o);return a}function og(i,e){return Lt(i.prev,i,e.prev)<0&&Lt(e.next,i,i.next)<0}function lg(i,e,t,n){let s=i;do s.z===0&&(s.z=kh(s.x,s.y,e,t,n)),s.prevZ=s.prev,s.nextZ=s.next,s=s.next;while(s!==i);s.prevZ.nextZ=null,s.prevZ=null,cg(s)}function cg(i){let e,t=1;do{let n=i,s;i=null;let r=null;for(e=0;n;){e++;let a=n,o=0;for(let c=0;c<t&&(o++,a=a.nextZ,!!a);c++);let l=t;for(;o>0||l>0&&a;)o!==0&&(l===0||!a||n.z<=a.z)?(s=n,n=n.nextZ,o--):(s=a,a=a.nextZ,l--),r?r.nextZ=s:i=s,s.prevZ=r,r=s;n=a}r.nextZ=null,t*=2}while(e>1);return i}function kh(i,e,t,n,s){return i=(i-t)*s|0,e=(e-n)*s|0,i=(i|i<<8)&16711935,i=(i|i<<4)&252645135,i=(i|i<<2)&858993459,i=(i|i<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,i|e<<1}function hg(i){let e=i,t=i;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==i);return t}function Qf(i,e,t,n,s,r,a,o){return(s-a)*(e-o)>=(i-a)*(r-o)&&(i-a)*(n-o)>=(t-a)*(e-o)&&(t-a)*(r-o)>=(s-a)*(n-o)}function zr(i,e,t,n,s,r,a,o){return!(i===a&&e===o)&&Qf(i,e,t,n,s,r,a,o)}function ug(i,e){return i.next.i!==e.i&&i.prev.i!==e.i&&!dg(i,e)&&(la(i,e)&&la(e,i)&&fg(i,e)&&(Lt(i.prev,i,e.prev)||Lt(i,e.prev,e))||ar(i,e)&&Lt(i.prev,i,i.next)>0&&Lt(e.prev,e,e.next)>0)}function Lt(i,e,t){return(e.y-i.y)*(t.x-e.x)-(e.x-i.x)*(t.y-e.y)}function ar(i,e){return i.x===e.x&&i.y===e.y}function ep(i,e,t,n){let s=wo(Lt(i,e,t)),r=wo(Lt(i,e,n)),a=wo(Lt(t,n,i)),o=wo(Lt(t,n,e));return!!(s!==r&&a!==o||s===0&&So(i,t,e)||r===0&&So(i,n,e)||a===0&&So(t,i,n)||o===0&&So(t,e,n))}function So(i,e,t){return e.x<=Math.max(i.x,t.x)&&e.x>=Math.min(i.x,t.x)&&e.y<=Math.max(i.y,t.y)&&e.y>=Math.min(i.y,t.y)}function wo(i){return i>0?1:i<0?-1:0}function dg(i,e){let t=i;do{if(t.i!==i.i&&t.next.i!==i.i&&t.i!==e.i&&t.next.i!==e.i&&ep(t,t.next,i,e))return!0;t=t.next}while(t!==i);return!1}function la(i,e){return Lt(i.prev,i,i.next)<0?Lt(i,e,i.next)>=0&&Lt(i,i.prev,e)>=0:Lt(i,e,i.prev)<0||Lt(i,i.next,e)<0}function fg(i,e){let t=i,n=!1,s=(i.x+e.x)/2,r=(i.y+e.y)/2;do t.y>r!=t.next.y>r&&t.next.y!==t.y&&s<(t.next.x-t.x)*(r-t.y)/(t.next.y-t.y)+t.x&&(n=!n),t=t.next;while(t!==i);return n}function tp(i,e){let t=Bh(i.i,i.x,i.y),n=Bh(e.i,e.x,e.y),s=i.next,r=e.prev;return i.next=e,e.prev=i,t.next=s,s.prev=t,n.next=t,t.prev=n,r.next=n,n.prev=r,n}function nf(i,e,t,n){let s=Bh(i,e,t);return n?(s.next=n.next,s.prev=n,n.next.prev=s,n.next=s):(s.prev=s,s.next=s),s}function ca(i){i.next.prev=i.prev,i.prev.next=i.next,i.prevZ&&(i.prevZ.nextZ=i.nextZ),i.nextZ&&(i.nextZ.prevZ=i.prevZ)}function Bh(i,e,t){return{i,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function pg(i,e,t,n){let s=0;for(let r=e,a=t-n;r<t;r+=n)s+=(i[a]-i[r])*(i[r+1]+i[a+1]),a=r;return s}var zh=class{static triangulate(e,t,n=2){return j0(e,t,n)}},Js=class i{static area(e){let t=e.length,n=0;for(let s=t-1,r=0;r<t;s=r++)n+=e[s].x*e[r].y-e[r].x*e[s].y;return n*.5}static isClockWise(e){return i.area(e)<0}static triangulateShape(e,t){let n=[],s=[],r=[];sf(e),rf(n,e);let a=e.length;t.forEach(sf);for(let l=0;l<t.length;l++)s.push(a),a+=t[l].length,rf(n,t[l]);let o=zh.triangulate(n,s);for(let l=0;l<o.length;l+=3)r.push(o.slice(l,l+3));return r}};function sf(i){let e=i.length;e>2&&i[e-1].equals(i[0])&&i.pop()}function rf(i,e){for(let t=0;t<e.length;t++)i.push(e[t].x),i.push(e[t].y)}var ha=class i extends Yo{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,s=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new i(e.radius,e.detail)}};var Gt=class i extends ut{constructor(e=1,t=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:s};let r=e/2,a=t/2,o=Math.floor(n),l=Math.floor(s),c=o+1,h=l+1,u=e/o,d=t/l,f=[],m=[],y=[],p=[];for(let g=0;g<h;g++){let v=g*d-a;for(let _=0;_<c;_++){let b=_*u-r;m.push(b,-v,0),y.push(0,0,1),p.push(_/o),p.push(1-g/l)}}for(let g=0;g<l;g++)for(let v=0;v<o;v++){let _=v+c*g,b=v+c*(g+1),T=v+1+c*(g+1),S=v+1+c*g;f.push(_,b,S),f.push(b,T,S)}this.setIndex(f),this.setAttribute("position",new Mt(m,3)),this.setAttribute("normal",new Mt(y,3)),this.setAttribute("uv",new Mt(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.widthSegments,e.heightSegments)}};var ua=class i extends ut{constructor(e=new rr([new Le(0,.5),new Le(-.5,-.5),new Le(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let n=[],s=[],r=[],a=[],o=0,l=0;if(Array.isArray(e)===!1)c(e);else for(let h=0;h<e.length;h++)c(e[h]),this.addGroup(o,l,h),o+=l,l=0;this.setIndex(n),this.setAttribute("position",new Mt(s,3)),this.setAttribute("normal",new Mt(r,3)),this.setAttribute("uv",new Mt(a,2));function c(h){let u=s.length/3,d=h.extractPoints(t),f=d.shape,m=d.holes;Js.isClockWise(f)===!1&&(f=f.reverse());for(let p=0,g=m.length;p<g;p++){let v=m[p];Js.isClockWise(v)===!0&&(m[p]=v.reverse())}let y=Js.triangulateShape(f,m);for(let p=0,g=m.length;p<g;p++){let v=m[p];f=f.concat(v)}for(let p=0,g=f.length;p<g;p++){let v=f[p];s.push(v.x,v.y,0),r.push(0,0,1),a.push(v.x,v.y)}for(let p=0,g=y.length;p<g;p++){let v=y[p],_=v[0]+u,b=v[1]+u,T=v[2]+u;n.push(_,b,T),l+=3}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes;return mg(t,e)}static fromJSON(e,t){let n=[];for(let s=0,r=e.shapes.length;s<r;s++){let a=t[e.shapes[s]];n.push(a)}return new i(n,e.curveSegments)}};function mg(i,e){if(e.shapes=[],Array.isArray(i))for(let t=0,n=i.length;t<n;t++){let s=i[t];e.shapes.push(s.uuid)}else e.shapes.push(i.uuid);return e}var Vi=class i extends ut{constructor(e=1,t=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let l=Math.min(a+o,Math.PI),c=0,h=[],u=new E,d=new E,f=[],m=[],y=[],p=[];for(let g=0;g<=n;g++){let v=[],_=g/n,b=a+_*o,T=e*Math.cos(b),S=Math.sqrt(e*e-T*T),x=0;g===0&&a===0?x=.5/t:g===n&&l===Math.PI&&(x=-.5/t);for(let M=0;M<=t;M++){let I=M/t,C=s+I*r;u.x=-S*Math.cos(C),u.y=T,u.z=S*Math.sin(C),m.push(u.x,u.y,u.z),d.copy(u).normalize(),y.push(d.x,d.y,d.z),p.push(I+x,1-_),v.push(c++)}h.push(v)}for(let g=0;g<n;g++)for(let v=0;v<t;v++){let _=h[g][v+1],b=h[g][v],T=h[g+1][v],S=h[g+1][v+1];(g!==0||a>0)&&f.push(_,b,S),(g!==n-1||l<Math.PI)&&f.push(b,T,S)}this.setIndex(f),this.setAttribute("position",new Mt(m,3)),this.setAttribute("normal",new Mt(y,3)),this.setAttribute("uv",new Mt(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var Ki=class i extends ut{constructor(e=1,t=.4,n=12,s=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:s,arc:r,thetaStart:a,thetaLength:o},n=Math.floor(n),s=Math.floor(s);let l=[],c=[],h=[],u=[],d=new E,f=new E,m=new E;for(let y=0;y<=n;y++){let p=a+y/n*o;for(let g=0;g<=s;g++){let v=g/s*r;f.x=(e+t*Math.cos(p))*Math.cos(v),f.y=(e+t*Math.cos(p))*Math.sin(v),f.z=t*Math.sin(p),c.push(f.x,f.y,f.z),d.x=e*Math.cos(v),d.y=e*Math.sin(v),m.subVectors(f,d).normalize(),h.push(m.x,m.y,m.z),u.push(g/s),u.push(y/n)}}for(let y=1;y<=n;y++)for(let p=1;p<=s;p++){let g=(s+1)*y+p-1,v=(s+1)*(y-1)+p-1,_=(s+1)*(y-1)+p,b=(s+1)*y+p;l.push(g,v,b),l.push(v,_,b)}this.setIndex(l),this.setAttribute("position",new Mt(c,3)),this.setAttribute("normal",new Mt(h,3)),this.setAttribute("uv",new Mt(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc,e.thetaStart,e.thetaLength)}};function Ss(i){let e={};for(let t in i){e[t]={};for(let n in i[t]){let s=i[t][n];if(af(s))s.isRenderTargetTexture?(je("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=s.clone();else if(Array.isArray(s))if(af(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();e[t][n]=r}else e[t][n]=s.slice();else e[t][n]=s}}return e}function gn(i){let e={};for(let t=0;t<i.length;t++){let n=Ss(i[t]);for(let s in n)e[s]=n[s]}return e}function af(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function gg(i){let e=[];for(let t=0;t<i.length;t++)e.push(i[t].clone());return e}function yu(i){let e=i.getRenderTarget();return e===null?i.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:ct.workingColorSpace}var np={clone:Ss,merge:gn},xg=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,vg=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Ot=class extends Bi{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=xg,this.fragmentShader=vg,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Ss(e.uniforms),this.uniformsGroups=gg(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.linewidth=e.linewidth,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let s in this.uniforms){let a=this.uniforms[s].value;a&&a.isTexture?t.uniforms[s]={type:"t",value:a.toJSON(e).uuid}:a&&a.isColor?t.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?t.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?t.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?t.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?t.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?t.uniforms[s]={type:"m4",value:a.toArray()}:t.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let s=e.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=t[s.value]||null;break;case"c":this.uniforms[n].value=new We().setHex(s.value);break;case"v2":this.uniforms[n].value=new Le().fromArray(s.value);break;case"v3":this.uniforms[n].value=new E().fromArray(s.value);break;case"v4":this.uniforms[n].value=new _t().fromArray(s.value);break;case"m3":this.uniforms[n].value=new tt().fromArray(s.value);break;case"m4":this.uniforms[n].value=new nt().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let n in e.extensions)this.extensions[n]=e.extensions[n];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},el=class extends Ot{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var da=class extends Bi{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new We(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new We(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=ec,this.normalScale=new Le(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Ln,this.combine=ml,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},or=class extends Bi{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=kf,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},tl=class extends Bi{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Xs(i,e){return!i||i.constructor===e?i:typeof e.BYTES_PER_ELEMENT=="number"?new e(i):Array.prototype.slice.call(i)}function Ao(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}var ji=class{constructor(e,t,n,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,s=t[n],r=t[n-1];n:{e:{let a;t:{i:if(!(e<s)){for(let o=n+2;;){if(s===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===o)break;if(r=s,s=t[++n],e<s)break e}a=t.length;break t}if(!(e>=r)){let o=t[1];e<o&&(n=2,r=o);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=t[--n-1],e>=r)break e}a=n,n=0;break t}break n}for(;n<a;){let o=n+a>>>1;e<t[o]?a=o:n=o+1}if(s=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=e*s;for(let a=0;a!==s;++a)t[a]=n[r+a];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},nl=class extends ji{constructor(e,t,n,s){super(e,t,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Nh,endingEnd:Nh}}intervalChanged_(e,t,n){let s=this.parameterPositions,r=e-2,a=e+1,o=s[r],l=s[a];if(o===void 0)switch(this.getSettings_().endingStart){case Fh:r=e,o=2*t-n;break;case Uh:r=s.length-2,o=t+s[r]-s[r+1];break;default:r=e,o=n}if(l===void 0)switch(this.getSettings_().endingEnd){case Fh:a=e,l=2*n-t;break;case Uh:a=1,l=n+s[1]-s[0];break;default:a=e-1,l=t}let c=(n-t)*.5,h=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,m=(n-t)/(s-t),y=m*m,p=y*m,g=-d*p+2*d*y-d*m,v=(1+d)*p+(-1.5-2*d)*y+(-.5+d)*m+1,_=(-1-f)*p+(1.5+f)*y+.5*m,b=f*p-f*y;for(let T=0;T!==o;++T)r[T]=g*a[h+T]+v*a[c+T]+_*a[l+T]+b*a[u+T];return r}},il=class extends ji{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=(n-t)/(s-t),u=1-h;for(let d=0;d!==o;++d)r[d]=a[c+d]*u+a[l+d]*h;return r}},sl=class extends ji{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e){return this.copySampleValue_(e-1)}},rl=class extends ji{interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this.inTangents,u=this.outTangents;if(!h||!u){let m=(n-t)/(s-t),y=1-m;for(let p=0;p!==o;++p)r[p]=a[c+p]*y+a[l+p]*m;return r}let d=o*2,f=e-1;for(let m=0;m!==o;++m){let y=a[c+m],p=a[l+m],g=f*d+m*2,v=u[g],_=u[g+1],b=e*d+m*2,T=h[b],S=h[b+1],x=_g(n,t,v,T,s);r[m]=ip(x,y,_,S,p)}return r}};function ip(i,e,t,n,s){let r=1-i;return r*r*r*e+3*r*r*i*t+3*r*i*i*n+i*i*i*s}function yg(i,e,t,n,s){let r=1-i;return 3*r*r*(t-e)+6*r*i*(n-t)+3*i*i*(s-n)}function _g(i,e,t,n,s){let r=(i-e)/(s-e);for(let a=0;a<8;a++){let o=ip(r,e,t,n,s)-i;if(Math.abs(o)<1e-10)break;let l=yg(r,e,t,n,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var Nn=class{constructor(e,t,n,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Xs(t,this.TimeBufferType),this.values=Xs(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Xs(e.times,Array),values:Xs(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(n.interpolation=s),Ao(e.settings)&&(n.settings={inTangents:Xs(e.settings.inTangents,Array),outTangents:Xs(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new sl(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new il(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new nl(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new rl(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Hr:t=this.InterpolantFactoryMethodDiscrete;break;case zo:t=this.InterpolantFactoryMethodLinear;break;case Co:t=this.InterpolantFactoryMethodSmooth;break;case Dh:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return je("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Hr;case this.InterpolantFactoryMethodLinear:return zo;case this.InterpolantFactoryMethodSmooth:return Co;case this.InterpolantFactoryMethodBezier:return Dh}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]+=e;Ao(this.settings)&&(of(this.settings.inTangents,e),of(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]*=e;Ao(this.settings)&&(lf(this.settings.inTangents,e),lf(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,s=n.length,r=0,a=s-1;for(;r!==s&&n[r]<e;)++r;for(;a!==-1&&n[a]>t;)--a;if(++a,r!==0||a!==s){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=n.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(Ke("KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,s=this.values,r=n.length;r===0&&(Ke("KeyframeTrack: Track is empty.",this),e=!1);let a=null;for(let o=0;o!==r;o++){let l=n[o];if(typeof l=="number"&&isNaN(l)){Ke("KeyframeTrack: Time is not a valid number.",this,o,l),e=!1;break}if(a!==null&&a>l){Ke("KeyframeTrack: Out of order keys.",this,o,l,a),e=!1;break}a=l}if(s!==void 0&&b0(s))for(let o=0,l=s.length;o!==l;++o){let c=s[o];if(isNaN(c)){Ke("KeyframeTrack: Value is not a valid number.",this,o,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===Co,r=e.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=e[o],h=e[o+1];if(c!==h&&(o!==1||c!==e[0]))if(s)l=!0;else{let u=o*n,d=u-n,f=u+n;for(let m=0;m!==n;++m){let y=t[u+m];if(y!==t[d+m]||y!==t[f+m]){l=!0;break}}}if(l){if(o!==a){e[a]=e[o];let u=o*n,d=a*n;for(let f=0;f!==n;++f)t[d+f]=t[u+f]}++a}}if(r>0){e[a]=e[r];for(let o=r*n,l=a*n,c=0;c!==n;++c)t[l+c]=t[o+c];++a}return a!==e.length?(this.times=e.slice(0,a),this.values=t.slice(0,a*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,s=new n(this.name,e,t);return s.createInterpolant=this.createInterpolant,Ao(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function of(i,e){for(let t=0,n=i.length;t!==n;t+=2)i[t]+=e}function lf(i,e){for(let t=0,n=i.length;t!==n;t+=2)i[t]*=e}Nn.prototype.ValueTypeName="";Nn.prototype.TimeBufferType=Float32Array;Nn.prototype.ValueBufferType=Float32Array;Nn.prototype.DefaultInterpolation=zo;var Qi=class extends Nn{constructor(e,t,n){super(e,t,n)}};Qi.prototype.ValueTypeName="bool";Qi.prototype.ValueBufferType=Array;Qi.prototype.DefaultInterpolation=Hr;Qi.prototype.InterpolantFactoryMethodLinear=void 0;Qi.prototype.InterpolantFactoryMethodSmooth=void 0;var al=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}};al.prototype.ValueTypeName="color";var ol=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}};ol.prototype.ValueTypeName="number";var ll=class extends ji{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(n-t)/(s-t),c=e*o;for(let h=c+o;c!==h;c+=4)Dt.slerpFlat(r,0,a,c-o,a,c,l);return r}},fa=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}InterpolantFactoryMethodLinear(e){return new ll(this.times,this.values,this.getValueSize(),e)}};fa.prototype.ValueTypeName="quaternion";fa.prototype.InterpolantFactoryMethodSmooth=void 0;var es=class extends Nn{constructor(e,t,n){super(e,t,n)}};es.prototype.ValueTypeName="string";es.prototype.ValueBufferType=Array;es.prototype.DefaultInterpolation=Hr;es.prototype.InterpolantFactoryMethodLinear=void 0;es.prototype.InterpolantFactoryMethodSmooth=void 0;var cl=class extends Nn{constructor(e,t,n,s){super(e,t,n,s)}};cl.prototype.ValueTypeName="vector";var Io={enabled:!1,files:{},add:function(i,e){this.enabled!==!1&&(cf(i)||(this.files[i]=e))},get:function(i){if(this.enabled!==!1&&!cf(i))return this.files[i]},remove:function(i){delete this.files[i]},clear:function(){this.files={}}};function cf(i){try{let e=i.slice(i.indexOf(":")+1);return new URL(e).protocol==="blob:"}catch{return!1}}var hl=class{constructor(e,t,n){let s=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(h){o++,r===!1&&s.onStart!==void 0&&s.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,s.onProgress!==void 0&&s.onProgress(h,a,o),a===o&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=c.length;u<d;u+=2){let f=c[u],m=c[u+1];if(f.global&&(f.lastIndex=0),f.test(h))return m}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},sp=new hl,lr=class{constructor(e){this.manager=e!==void 0?e:sp,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(s,r){n.load(e,s,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};lr.DEFAULT_MATERIAL_NAME="__DEFAULT";var qs=new WeakMap,ul=class extends lr{constructor(e){super(e)}load(e,t,n,s){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,a=Io.get(`image:${e}`);if(a!==void 0){if(a.complete===!0)r.manager.itemStart(e),setTimeout(function(){t&&t(a),r.manager.itemEnd(e)},0);else{let u=qs.get(a);u===void 0&&(u=[],qs.set(a,u)),u.push({onLoad:t,onError:s})}return a}let o=Qs("img");function l(){h(),t&&t(this);let u=qs.get(this)||[];for(let d=0;d<u.length;d++){let f=u[d];f.onLoad&&f.onLoad(this)}qs.delete(this),r.manager.itemEnd(e)}function c(u){h(),s&&s(u),Io.remove(`image:${e}`);let d=qs.get(this)||[];for(let f=0;f<d.length;f++){let m=d[f];m.onError&&m.onError(u)}qs.delete(this),r.manager.itemError(e),r.manager.itemEnd(e)}function h(){o.removeEventListener("load",l,!1),o.removeEventListener("error",c,!1)}return o.addEventListener("load",l,!1),o.addEventListener("error",c,!1),e.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),Io.add(`image:${e}`,o),r.manager.itemStart(e),o.fetchPriority=this.priority,o.src=e,o}};var xs=class extends lr{constructor(e){super(e)}load(e,t,n,s){let r=new nn,a=new ul(this.manager);return a.setPriority(this.priority),a.setCache(this.cache),a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(e,function(o){r.image=o,r.needsUpdate=!0,t!==void 0&&t(r)},n,s),r}},pa=class extends Vt{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new We(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},ma=class extends pa{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Vt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new We(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},Lh=new nt,hf=new E,uf=new E,dl=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Le(512,512),this.mapType=mn,this.map=null,this.mapPass=null,this.matrix=new nt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Zi,this._frameExtents=new Le(1,1),this._viewportCount=1,this._viewports=[new _t(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;hf.setFromMatrixPosition(e.matrixWorld),t.position.copy(hf),uf.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(uf),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,s){Lh.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(Lh,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,a=s?s.z/r.x:1,o=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;e.coordinateSystem===js||e.reversedDepth?t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(Lh)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this.filterNode=e.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.autoUpdate=this.autoUpdate,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},To=new E,Eo=new Dt,gi=new E,vs=class extends Vt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new nt,this.projectionMatrix=new nt,this.projectionMatrixInverse=new nt,this.coordinateSystem=Gn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(To,Eo,gi),gi.x===1&&gi.y===1&&gi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(To,Eo,gi.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){let s=super.updateWorldMatrix(e,t,n);return this.matrixWorld.decompose(To,Eo,gi),gi.x===1&&gi.y===1&&gi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(To,Eo,gi.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},$i=new E,df=new Le,ff=new Le,cn=class extends vs{constructor(e=50,t=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=Vo*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(ah*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return Vo*2*Math.atan(Math.tan(ah*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){$i.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set($i.x,$i.y).multiplyScalar(-e/$i.z),$i.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set($i.x,$i.y).multiplyScalar(-e/$i.z)}getViewSize(e,t){return this.getViewBounds(e,df,ff),t.subVectors(ff,df)}setViewOffset(e,t,n,s,r,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(ah*.5*this.fov)/this.zoom,n=2*t,s=this.aspect*n,r=-.5*s,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,t-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}let o=this.filmOffset;o!==0&&(r+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}};var ga=class extends vs{constructor(e=-1,t=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-e,a=n+e,o=s+t,l=s-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Vh=class extends dl{constructor(){super(new ga(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},cr=class extends pa{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Vt.DEFAULT_UP),this.updateMatrix(),this.target=new Vt,this.shadow=new Vh}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var xa=class extends ut{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}};var Ys=-90,$s=1,hr=class extends Vt{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new cn(Ys,$s,e,t);s.layers=this.layers,this.add(s);let r=new cn(Ys,$s,e,t);r.layers=this.layers,this.add(r);let a=new cn(Ys,$s,e,t);a.layers=this.layers,this.add(a);let o=new cn(Ys,$s,e,t);o.layers=this.layers,this.add(o);let l=new cn(Ys,$s,e,t);l.layers=this.layers,this.add(l);let c=new cn(Ys,$s,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,s,r,a,o,l]=t;for(let c of t)this.remove(c);if(e===Gn)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===js)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),m=e.xr.enabled;e.xr.enabled=!1;let y=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let p=!1;e.isWebGLRenderer===!0?p=e.state.buffers.depth.getReversed():p=e.reversedDepthBuffer,e.setRenderTarget(n,0,s),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(n,1,s),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,s),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,s),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(n,4,s),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=y,e.setRenderTarget(n,5,s),p&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(u,d,f),e.xr.enabled=m,n.texture.needsPMREMUpdate=!0}},fl=class extends cn{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}};var _u="\\[\\]\\.:\\/",bg=new RegExp("["+_u+"]","g"),bu="[^"+_u+"]",Mg="[^"+_u.replace("\\.","")+"]",Sg=/((?:WC+[\/:])*)/.source.replace("WC",bu),wg=/(WCOD+)?/.source.replace("WCOD",Mg),Ag=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",bu),Tg=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",bu),Eg=new RegExp("^"+Sg+wg+Ag+Tg+"$"),Rg=["material","materials","bones","map"],Ro=["__proto__","constructor","prototype"],Gh=class{constructor(e,t,n){let s=n||Rt.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,s)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},Rt=class i{constructor(e,t,n){this.path=t,this.parsedPath=n||i.parseTrackName(t),this.node=i.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new i.Composite(e,t,n):new i(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(bg,"")}static parseTrackName(e){let t=Eg.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);Rg.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===t||o.uuid===t)return o;let l=n(o.children);if(l)return l}return null},s=n(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)e[t++]=n[s]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,s=t.propertyName,r=t.propertyIndex;if(e||(e=i.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){je("PropertyBinding: No target node found for track: "+this.path+".");return}if(Ro.includes(n)||Ro.includes(t.objectIndex)||Ro.includes(s)||Ro.includes(r)){Ke("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let c=t.objectIndex;switch(n){case"materials":if(!e.material){Ke("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){Ke("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){Ke("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){Ke("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){Ke("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){Ke("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(c!==void 0){if(e[c]===void 0){Ke("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let a=e[s];if(a===void 0){let c=t.nodeName;Ke("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",e);return}let o=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?o=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){Ke("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){Ke("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}if(a[r]===void 0){Ke("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",e);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Rt.Composite=Gh;Rt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Rt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Rt.prototype.GetterByBindingType=[Rt.prototype._getValue_direct,Rt.prototype._getValue_array,Rt.prototype._getValue_arrayElement,Rt.prototype._getValue_toArray];Rt.prototype.SetterByBindingTypeAndVersioning=[[Rt.prototype._setValue_direct,Rt.prototype._setValue_direct_setNeedsUpdate,Rt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Rt.prototype._setValue_array,Rt.prototype._setValue_array_setNeedsUpdate,Rt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Rt.prototype._setValue_arrayElement,Rt.prototype._setValue_arrayElement_setNeedsUpdate,Rt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Rt.prototype._setValue_fromArray,Rt.prototype._setValue_fromArray_setNeedsUpdate,Rt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var hM=new Float32Array(1);var Eu=class Eu{constructor(e,t,n,s){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,s)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,s){let r=this.elements;return r[0]=e,r[2]=t,r[1]=n,r[3]=s,this}};Eu.prototype.isMatrix2=!0;var Hh=Eu;function Mu(i,e,t,n){let s=Cg(n);switch(t){case lu:return i*e;case _l:return i*e/s.components*s.byteLength;case bl:return i*e/s.components*s.byteLength;case is:return i*e*2/s.components*s.byteLength;case Ml:return i*e*2/s.components*s.byteLength;case cu:return i*e*3/s.components*s.byteLength;case Mn:return i*e*4/s.components*s.byteLength;case Sl:return i*e*4/s.components*s.byteLength;case _a:case ba:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case Ma:case Sa:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Al:case El:return Math.max(i,16)*Math.max(e,8)/4;case wl:case Tl:return Math.max(i,8)*Math.max(e,8)/2;case Rl:case Cl:case Il:case Ll:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case Pl:case wa:case Dl:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Nl:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Fl:return Math.floor((i+4)/5)*Math.floor((e+3)/4)*16;case Ul:return Math.floor((i+4)/5)*Math.floor((e+4)/5)*16;case Ol:return Math.floor((i+5)/6)*Math.floor((e+4)/5)*16;case kl:return Math.floor((i+5)/6)*Math.floor((e+5)/6)*16;case Bl:return Math.floor((i+7)/8)*Math.floor((e+4)/5)*16;case zl:return Math.floor((i+7)/8)*Math.floor((e+5)/6)*16;case Vl:return Math.floor((i+7)/8)*Math.floor((e+7)/8)*16;case Gl:return Math.floor((i+9)/10)*Math.floor((e+4)/5)*16;case Hl:return Math.floor((i+9)/10)*Math.floor((e+5)/6)*16;case Wl:return Math.floor((i+9)/10)*Math.floor((e+7)/8)*16;case Xl:return Math.floor((i+9)/10)*Math.floor((e+9)/10)*16;case ql:return Math.floor((i+11)/12)*Math.floor((e+9)/10)*16;case Yl:return Math.floor((i+11)/12)*Math.floor((e+11)/12)*16;case $l:case Zl:case Jl:return Math.ceil(i/4)*Math.ceil(e/4)*16;case Kl:case jl:return Math.ceil(i/4)*Math.ceil(e/4)*8;case Aa:case Ql:return Math.ceil(i/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function Cg(i){switch(i){case mn:case su:return{byteLength:1,components:1};case fr:case ru:case ni:return{byteLength:2,components:1};case vl:case yl:return{byteLength:2,components:4};case ti:case xl:case bn:return{byteLength:4,components:1};case au:case ou:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?je("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function Tp(){let i=null,e=!1,t=null,n=null;function s(r,a){n=i.requestAnimationFrame(s),t(r,a)}return{start:function(){e!==!0&&t!==null&&i!==null&&(n=i.requestAnimationFrame(s),e=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){i=r}}}function Dg(i){let e=new WeakMap;function t(l,c){let h=l.array,u=l.usage,d=h.byteLength,f=i.createBuffer();i.bindBuffer(c,f),i.bufferData(c,h,u),l.onUploadCallback();let m;if(h instanceof Float32Array)m=i.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)m=i.HALF_FLOAT;else if(h instanceof Uint16Array)m=i.UNSIGNED_SHORT;else if(h instanceof Int16Array)m=i.SHORT;else if(h instanceof Uint32Array)m=i.UNSIGNED_INT;else if(h instanceof Int32Array)m=i.INT;else if(h instanceof Int8Array)m=i.BYTE;else if(h instanceof Uint8Array)m=i.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)m=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:f,type:m,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:d}}function n(l,c,h){let u=c.array,d=c.updateRanges;if(i.bindBuffer(h,l),d.length===0)i.bufferSubData(h,0,u);else{d.sort(s);let f=0;for(let m=1;m<d.length;m++){let y=d[f],p=d[m];p.start<=y.start+y.count+1?y.count=Math.max(y.count,p.start+p.count-y.start):(++f,d[f]=p)}d.length=f+1;for(let m=0,y=d.length;m<y;m++){let p=d[m];i.bufferSubData(h,p.start*u.BYTES_PER_ELEMENT,u,p.start,p.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),e.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=e.get(l);c&&(i.deleteBuffer(c.buffer),e.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let u=e.get(l);(!u||u.version<l.version)&&e.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=e.get(l);if(h===void 0)e.set(l,t(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var Ng=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Fg=`#ifdef USE_ALPHAHASH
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
#endif`,Ug=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Og=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,kg=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Bg=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,zg=`#ifdef USE_AOMAP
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
#endif`,Vg=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Gg=`#ifdef USE_BATCHING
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
#endif`,Hg=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Wg=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Xg=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,qg=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,Yg=`#ifdef USE_IRIDESCENCE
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
#endif`,$g=`#ifdef USE_BUMPMAP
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
#endif`,Zg=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,Jg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Kg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,jg=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Qg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,ex=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,tx=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,nx=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,ix=`#define PI 3.141592653589793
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
} // validated`,sx=`vec3 transformedNormal = objectNormal;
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
#endif`,rx=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,ax=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,ox=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,lx=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,cx="gl_FragColor = linearToOutputTexel( gl_FragColor );",hx=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,ux=`#ifdef USE_ENVMAP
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
#endif`,dx=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,fx=`#ifdef USE_ENVMAP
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
#endif`,px=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,mx=`#ifdef USE_ENVMAP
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
#endif`,gx=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,xx=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,vx=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,yx=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,_x=`#ifdef USE_GRADIENTMAP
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
}`,bx=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Mx=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Sx=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,wx=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,Ax=`#ifdef USE_ANISOTROPY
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
#endif`,Tx=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Ex=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Rx=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Cx=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Px=`PhysicalMaterial material;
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
#endif`,Ix=`uniform sampler2D dfgLUT;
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
}`,Lx=`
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
#endif`,Dx=`#if defined( RE_IndirectDiffuse )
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
#endif`,Nx=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Fx=`#if NUM_LIGHT_PROBE_GRIDS > 0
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
#endif`,Ux=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Ox=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,kx=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Bx=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,zx=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Vx=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Gx=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,Hx=`#if defined( USE_POINTS_UV )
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
#endif`,Wx=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Xx=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,qx=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Yx=`#if defined( USE_MORPHCOLORS )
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
#endif`,$x=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Zx=`#ifdef USE_MORPHTARGETS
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
#endif`,Jx=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Kx=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,jx=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,Qx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,ev=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,tv=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,nv=`#ifdef USE_NORMALMAP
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
#endif`,iv=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,sv=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,rv=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,av=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,ov=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,lv=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,cv=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,hv=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,uv=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dv=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,fv=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,pv=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,mv=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,gv=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,xv=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,vv=`float getShadowMask() {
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
}`,yv=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,_v=`#ifdef USE_SKINNING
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
#endif`,bv=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Mv=`#ifdef USE_SKINNING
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
#endif`,Sv=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,wv=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Av=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Tv=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,Ev=`#ifdef USE_TRANSMISSION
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
#endif`,Rv=`#ifdef USE_TRANSMISSION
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
#endif`,Cv=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Pv=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Iv=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Lv=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Dv=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Nv=`uniform sampler2D t2D;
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
}`,Fv=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Uv=`uniform float backgroundBlurriness;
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
}`,Ov=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,kv=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Bv=`#include <common>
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
}`,zv=`#if DEPTH_PACKING == 3200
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
}`,Vv=`#define DISTANCE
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
}`,Gv=`#define DISTANCE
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
}`,Hv=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Wv=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Xv=`uniform float scale;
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
}`,qv=`uniform vec3 diffuse;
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
}`,Yv=`#include <common>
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
}`,$v=`uniform vec3 diffuse;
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
}`,Zv=`#define LAMBERT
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
}`,Jv=`#define LAMBERT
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
}`,Kv=`#define MATCAP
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
}`,jv=`#define MATCAP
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
}`,Qv=`#define NORMAL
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
}`,ey=`#define NORMAL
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
}`,ty=`#define PHONG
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
}`,ny=`#define PHONG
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
}`,iy=`#define STANDARD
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
}`,sy=`#define STANDARD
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
}`,ry=`#define TOON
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
}`,ay=`#define TOON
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
}`,oy=`uniform float size;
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
}`,ly=`uniform vec3 diffuse;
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
}`,cy=`#include <common>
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
}`,hy=`uniform vec3 color;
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
}`,uy=`uniform float rotation;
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
}`,dy=`uniform vec3 diffuse;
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
}`,ot={alphahash_fragment:Ng,alphahash_pars_fragment:Fg,alphamap_fragment:Ug,alphamap_pars_fragment:Og,alphatest_fragment:kg,alphatest_pars_fragment:Bg,aomap_fragment:zg,aomap_pars_fragment:Vg,batching_pars_vertex:Gg,batching_vertex:Hg,begin_vertex:Wg,beginnormal_vertex:Xg,bsdfs:qg,iridescence_fragment:Yg,bumpmap_pars_fragment:$g,clipping_planes_fragment:Zg,clipping_planes_pars_fragment:Jg,clipping_planes_pars_vertex:Kg,clipping_planes_vertex:jg,color_fragment:Qg,color_pars_fragment:ex,color_pars_vertex:tx,color_vertex:nx,common:ix,defaultnormal_vertex:sx,displacementmap_pars_vertex:rx,displacementmap_vertex:ax,emissivemap_fragment:ox,emissivemap_pars_fragment:lx,colorspace_fragment:cx,colorspace_pars_fragment:hx,envmap_fragment:ux,envmap_common_pars_fragment:dx,envmap_pars_fragment:fx,envmap_pars_vertex:px,envmap_physical_pars_fragment:Ax,envmap_vertex:mx,fog_vertex:gx,fog_pars_vertex:xx,fog_fragment:vx,fog_pars_fragment:yx,gradientmap_pars_fragment:_x,lightmap_pars_fragment:bx,lights_lambert_fragment:Mx,lights_lambert_pars_fragment:Sx,lights_pars_begin:wx,lights_toon_fragment:Tx,lights_toon_pars_fragment:Ex,lights_phong_fragment:Rx,lights_phong_pars_fragment:Cx,lights_physical_fragment:Px,lights_physical_pars_fragment:Ix,lights_fragment_begin:Lx,lights_fragment_maps:Dx,lights_fragment_end:Nx,lightprobes_pars_fragment:Fx,logdepthbuf_fragment:Ux,logdepthbuf_pars_fragment:Ox,logdepthbuf_pars_vertex:kx,logdepthbuf_vertex:Bx,map_fragment:zx,map_pars_fragment:Vx,map_particle_fragment:Gx,map_particle_pars_fragment:Hx,metalnessmap_fragment:Wx,metalnessmap_pars_fragment:Xx,morphinstance_vertex:qx,morphcolor_vertex:Yx,morphnormal_vertex:$x,morphtarget_pars_vertex:Zx,morphtarget_vertex:Jx,normal_fragment_begin:Kx,normal_fragment_maps:jx,normal_pars_fragment:Qx,normal_pars_vertex:ev,normal_vertex:tv,normalmap_pars_fragment:nv,clearcoat_normal_fragment_begin:iv,clearcoat_normal_fragment_maps:sv,clearcoat_pars_fragment:rv,iridescence_pars_fragment:av,opaque_fragment:ov,packing:lv,premultiplied_alpha_fragment:cv,project_vertex:hv,dithering_fragment:uv,dithering_pars_fragment:dv,roughnessmap_fragment:fv,roughnessmap_pars_fragment:pv,shadowmap_pars_fragment:mv,shadowmap_pars_vertex:gv,shadowmap_vertex:xv,shadowmask_pars_fragment:vv,skinbase_vertex:yv,skinning_pars_vertex:_v,skinning_vertex:bv,skinnormal_vertex:Mv,specularmap_fragment:Sv,specularmap_pars_fragment:wv,tonemapping_fragment:Av,tonemapping_pars_fragment:Tv,transmission_fragment:Ev,transmission_pars_fragment:Rv,uv_pars_fragment:Cv,uv_pars_vertex:Pv,uv_vertex:Iv,worldpos_vertex:Lv,background_vert:Dv,background_frag:Nv,backgroundCube_vert:Fv,backgroundCube_frag:Uv,cube_vert:Ov,cube_frag:kv,depth_vert:Bv,depth_frag:zv,distance_vert:Vv,distance_frag:Gv,equirect_vert:Hv,equirect_frag:Wv,linedashed_vert:Xv,linedashed_frag:qv,meshbasic_vert:Yv,meshbasic_frag:$v,meshlambert_vert:Zv,meshlambert_frag:Jv,meshmatcap_vert:Kv,meshmatcap_frag:jv,meshnormal_vert:Qv,meshnormal_frag:ey,meshphong_vert:ty,meshphong_frag:ny,meshphysical_vert:iy,meshphysical_frag:sy,meshtoon_vert:ry,meshtoon_frag:ay,points_vert:oy,points_frag:ly,shadow_vert:cy,shadow_frag:hy,sprite_vert:uy,sprite_frag:dy},Ra=class extends _n{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},s=[n,n,n,n,n,n];this.texture=new Kr(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},s=new Ji(5,5,5),r=new Ot({name:"CubemapFromEquirect",uniforms:Ss(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:hn,blending:Gi});r.uniforms.tEquirect.value=t;let a=new at(s,r),o=t.minFilter;return t.minFilter===pn&&(t.minFilter=Ut),new hr(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,n=!0,s=!0){let r=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,n,s);e.setRenderTarget(r)}},sc=class{constructor(e,t){this._renderer=e,this._name=t,this._cubeCamera=new hr(1,10,null),this._boxMesh=new at(new Ji(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(e,t){let n;return e.mapping===Hi||e.mapping===ns?(this._cubemapMaterial===null&&(this._cubemapMaterial=ap(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=rp(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=e,this.render(t,0,n),t}render(e,t,n){let s=this._boxMesh,r=this._cubeCamera;s.material=n,r.renderTarget=e,r.activeMipmapLevel=t;let a=e.width>>t;e.viewport.set(0,0,a,a),r.update(this._renderer,s),e.viewport.set(0,0,e.width,e.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=ap(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=rp(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function rc(i,e,t){return new Ra(i,{minFilter:pn,generateMipmaps:e,type:ni,colorSpace:Wr,depthBuffer:t})}function gr(i,e,t){return new Ot({name:i,uniforms:e,vertexShader:ot.cube_vert,fragmentShader:t,side:hn,blending:Gi,depthTest:!1,depthWrite:!1})}function rp(i){return gr(i+"EquirectangularToCubemap",{envMap:{value:null}},`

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
	`)}function ap(i){return gr(i+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var fy=256,op=256,py=512,Pu=class{constructor(e){this._cubeMapGenerator=new sc(e,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(e,t,n=null){let s=t*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,a=Math.min(Math.max(tc(6/r),16),fy),o=Math.min(2*a,op),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);n!==null&&n.width!==a&&(n.dispose(),n=null),n===null&&(n=rc(a,!1,!1),n.texture.minFilter=Ut);let u=this._getSourceTarget(e);this._blurMaterial===null&&(this._blurMaterial=my());let d=this._blurMaterial.uniforms;return d.envMap.value=u.texture,d.falloff.value=-.5/(h*h),d.level.value=Math.log2(u.width/o),d.sourceSize.value=o,d.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(e){let t=e.image,s=e.mapping===Hi||e.mapping===ns?t[0].width||t[0].image.width:t.width/8,r=Math.min(Math.max(tc(s),op),py);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=rc(r,!0,!1)),this._cubeMapGenerator.fromTexture(e,this._sourceTarget),this._sourceTarget}};function my(){return gr("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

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
	`)}var Ce={common:{diffuse:{value:new We(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new tt},alphaMap:{value:null},alphaMapTransform:{value:new tt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new tt}},envmap:{envMap:{value:null},envMapRotation:{value:new tt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new tt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new tt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new tt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new tt},normalScale:{value:new Le(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new tt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new tt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new tt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new tt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new We(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new We(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new tt},alphaTest:{value:0},uvTransform:{value:new tt}},sprite:{diffuse:{value:new We(16777215)},opacity:{value:1},center:{value:new Le(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new tt},alphaMap:{value:null},alphaMapTransform:{value:new tt},alphaTest:{value:0}}},Ai={basic:{uniforms:gn([Ce.common,Ce.specularmap,Ce.envmap,Ce.aomap,Ce.lightmap,Ce.fog]),vertexShader:ot.meshbasic_vert,fragmentShader:ot.meshbasic_frag},lambert:{uniforms:gn([Ce.common,Ce.specularmap,Ce.envmap,Ce.aomap,Ce.lightmap,Ce.emissivemap,Ce.bumpmap,Ce.normalmap,Ce.displacementmap,Ce.fog,Ce.lights,{emissive:{value:new We(0)},envMapIntensity:{value:1}}]),vertexShader:ot.meshlambert_vert,fragmentShader:ot.meshlambert_frag},phong:{uniforms:gn([Ce.common,Ce.specularmap,Ce.envmap,Ce.aomap,Ce.lightmap,Ce.emissivemap,Ce.bumpmap,Ce.normalmap,Ce.displacementmap,Ce.fog,Ce.lights,{emissive:{value:new We(0)},specular:{value:new We(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:ot.meshphong_vert,fragmentShader:ot.meshphong_frag},standard:{uniforms:gn([Ce.common,Ce.envmap,Ce.aomap,Ce.lightmap,Ce.emissivemap,Ce.bumpmap,Ce.normalmap,Ce.displacementmap,Ce.roughnessmap,Ce.metalnessmap,Ce.fog,Ce.lights,{emissive:{value:new We(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:ot.meshphysical_vert,fragmentShader:ot.meshphysical_frag},toon:{uniforms:gn([Ce.common,Ce.aomap,Ce.lightmap,Ce.emissivemap,Ce.bumpmap,Ce.normalmap,Ce.displacementmap,Ce.gradientmap,Ce.fog,Ce.lights,{emissive:{value:new We(0)}}]),vertexShader:ot.meshtoon_vert,fragmentShader:ot.meshtoon_frag},matcap:{uniforms:gn([Ce.common,Ce.bumpmap,Ce.normalmap,Ce.displacementmap,Ce.fog,{matcap:{value:null}}]),vertexShader:ot.meshmatcap_vert,fragmentShader:ot.meshmatcap_frag},points:{uniforms:gn([Ce.points,Ce.fog]),vertexShader:ot.points_vert,fragmentShader:ot.points_frag},dashed:{uniforms:gn([Ce.common,Ce.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:ot.linedashed_vert,fragmentShader:ot.linedashed_frag},depth:{uniforms:gn([Ce.common,Ce.displacementmap]),vertexShader:ot.depth_vert,fragmentShader:ot.depth_frag},normal:{uniforms:gn([Ce.common,Ce.bumpmap,Ce.normalmap,Ce.displacementmap,{opacity:{value:1}}]),vertexShader:ot.meshnormal_vert,fragmentShader:ot.meshnormal_frag},sprite:{uniforms:gn([Ce.sprite,Ce.fog]),vertexShader:ot.sprite_vert,fragmentShader:ot.sprite_frag},background:{uniforms:{uvTransform:{value:new tt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:ot.background_vert,fragmentShader:ot.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new tt}},vertexShader:ot.backgroundCube_vert,fragmentShader:ot.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:ot.cube_vert,fragmentShader:ot.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:ot.equirect_vert,fragmentShader:ot.equirect_frag},distance:{uniforms:gn([Ce.common,Ce.displacementmap,{referencePosition:{value:new E},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:ot.distance_vert,fragmentShader:ot.distance_frag},shadow:{uniforms:gn([Ce.lights,Ce.fog,{color:{value:new We(0)},opacity:{value:1}}]),vertexShader:ot.shadow_vert,fragmentShader:ot.shadow_frag}};Ai.physical={uniforms:gn([Ai.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new tt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new tt},clearcoatNormalScale:{value:new Le(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new tt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new tt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new tt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new tt},sheen:{value:0},sheenColor:{value:new We(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new tt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new tt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new tt},transmissionSamplerSize:{value:new Le},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new tt},attenuationDistance:{value:0},attenuationColor:{value:new We(0)},specularColor:{value:new We(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new tt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new tt},anisotropyVector:{value:new Le},anisotropyMap:{value:null},anisotropyMapTransform:{value:new tt}}]),vertexShader:ot.meshphysical_vert,fragmentShader:ot.meshphysical_frag};var nc={r:0,b:0,g:0},gy=new nt,Ep=new tt;Ep.set(-1,0,0,0,1,0,0,0,1);function xy(i,e,t,n,s,r){let a=new We(0),o=s===!0?0:1,l,c,h=null,u=0,d=null,f=new WeakMap,m=null;function y(T){let S=T.isScene===!0?T.background:null;if(S&&S.isTexture){let x=S.mapping;(x===Hi||x===ns||x===va||x===ya)&&T.backgroundBlurriness>0&&S.isPMREMTexture===!1?S=p(T):S=e.get(S)}return S}function p(T){let S=T.background,x=f.get(T);x===void 0&&(x={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){x.texture.removeEventListener("dispose",x.onTextureDispose),x.texture=null,x.renderTarget.dispose(),x.renderTarget=null}},f.set(T,x));let M=T.backgroundBlurriness;if(x.texture!==S||x.version!==S.pmremVersion||x.blurriness!==M){let I=S.image;if(!(I&&(S.isCubeTexture===!0?I.length===6&&I.includes(void 0)===!1:I.height>0)))return null;m===null&&(m=new Pu(i)),x.renderTarget=m.fromTexture(S,M,x.renderTarget),x.texture!==S&&(x.texture!==null&&x.texture.removeEventListener("dispose",x.onTextureDispose),S.addEventListener("dispose",x.onTextureDispose),x.texture=S),x.version=S.pmremVersion,x.blurriness=M}return x.renderTarget.texture}function g(T){let S=!1,x=y(T);x===null?_(a,o):x&&x.isColor&&(_(x,1),S=!0);let M=i.xr.getEnvironmentBlendMode();M==="additive"?t.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(i.autoClear||S)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function v(T,S){let x=y(S);x&&x.isCubeTexture?(c===void 0&&(c=new at(new Ji(1,1,1),new Ot({name:"BackgroundCubeMaterial",uniforms:Ss(Ai.backgroundCube.uniforms),vertexShader:Ai.backgroundCube.vertexShader,fragmentShader:Ai.backgroundCube.fragmentShader,side:hn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,I,C){this.matrixWorld.copyPosition(C.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=x,c.material.uniforms.backgroundBlurriness.value=S.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(gy.makeRotationFromEuler(S.backgroundRotation)).transpose(),x.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(Ep),c.material.toneMapped=ct.getTransfer(x.colorSpace)!==vt,(h!==x||u!==x.version||d!==i.toneMapping)&&(c.material.needsUpdate=!0,h=x,u=x.version,d=i.toneMapping),c.layers.enableAll(),T.unshift(c,c.geometry,c.material,0,0,null)):x&&x.isTexture&&(l===void 0&&(l=new at(new Gt(2,2),new Ot({name:"BackgroundMaterial",uniforms:Ss(Ai.background.uniforms),vertexShader:Ai.background.vertexShader,fragmentShader:Ai.background.fragmentShader,side:ts,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=x,l.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,l.material.toneMapped=ct.getTransfer(x.colorSpace)!==vt,x.matrixAutoUpdate===!0&&x.updateMatrix(),l.material.uniforms.uvTransform.value.copy(x.matrix),(h!==x||u!==x.version||d!==i.toneMapping)&&(l.material.needsUpdate=!0,h=x,u=x.version,d=i.toneMapping),l.layers.enableAll(),T.unshift(l,l.geometry,l.material,0,0,null))}function _(T,S){T.getRGB(nc,yu(i)),t.buffers.color.setClear(nc.r,nc.g,nc.b,S,r)}function b(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),f=new WeakMap,m!==null&&(m.dispose(),m=null)}return{getClearColor:function(){return a},setClearColor:function(T,S=1){a.set(T),o=S,_(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(T){o=T,_(a,o)},render:g,addToRenderList:v,dispose:b}}function vy(i,e){let t=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=d(null),r=s,a=!1;function o(N,k,L,z,X){let K=!1,Y=u(N,z,L,k);r!==Y&&(r=Y,c(r.object)),K=f(N,z,L,X),K&&m(N,z,L,X),X!==null&&e.update(X,i.ELEMENT_ARRAY_BUFFER),(K||a)&&(a=!1,b(N,k,L,z),X!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(X).buffer))}function l(){return i.createVertexArray()}function c(N){return i.bindVertexArray(N)}function h(N){return i.deleteVertexArray(N)}function u(N,k,L,z){let X=z.wireframe===!0,K=n[k.id];K===void 0&&(K={},n[k.id]=K);let Y=N.isInstancedMesh===!0?N.id:0,ee=K[Y];ee===void 0&&(ee={},K[Y]=ee);let j=ee[L.id];j===void 0&&(j={},ee[L.id]=j);let F=j[X];return F===void 0&&(F=d(l()),j[X]=F),F}function d(N){let k=[],L=[],z=[];for(let X=0;X<t;X++)k[X]=0,L[X]=0,z[X]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:k,enabledAttributes:L,attributeDivisors:z,object:N,attributes:{},index:null}}function f(N,k,L,z){let X=r.attributes,K=k.attributes,Y=0,ee=L.getAttributes();for(let j in ee)if(ee[j].location>=0){let U=X[j],O=K[j];if(O===void 0&&(j==="instanceMatrix"&&N.instanceMatrix&&(O=N.instanceMatrix),j==="instanceColor"&&N.instanceColor&&(O=N.instanceColor)),U===void 0||U.attribute!==O||O&&U.data!==O.data)return!0;Y++}return r.attributesNum!==Y||r.index!==z}function m(N,k,L,z){let X={},K=k.attributes,Y=0,ee=L.getAttributes();for(let j in ee)if(ee[j].location>=0){let U=K[j];U===void 0&&(j==="instanceMatrix"&&N.instanceMatrix&&(U=N.instanceMatrix),j==="instanceColor"&&N.instanceColor&&(U=N.instanceColor));let O={};O.attribute=U,U&&U.data&&(O.data=U.data),X[j]=O,Y++}r.attributes=X,r.attributesNum=Y,r.index=z}function y(){let N=r.newAttributes;for(let k=0,L=N.length;k<L;k++)N[k]=0}function p(N){g(N,0)}function g(N,k){let L=r.newAttributes,z=r.enabledAttributes,X=r.attributeDivisors;L[N]=1,z[N]===0&&(i.enableVertexAttribArray(N),z[N]=1),X[N]!==k&&(i.vertexAttribDivisor(N,k),X[N]=k)}function v(){let N=r.newAttributes,k=r.enabledAttributes;for(let L=0,z=k.length;L<z;L++)k[L]!==N[L]&&(i.disableVertexAttribArray(L),k[L]=0)}function _(N,k,L,z,X,K,Y){Y===!0?i.vertexAttribIPointer(N,k,L,X,K):i.vertexAttribPointer(N,k,L,z,X,K)}function b(N,k,L,z){y();let X=z.attributes,K=L.getAttributes(),Y=k.defaultAttributeValues;for(let ee in K){let j=K[ee];if(j.location>=0){let F=X[ee];if(F===void 0&&(ee==="instanceMatrix"&&N.instanceMatrix&&(F=N.instanceMatrix),ee==="instanceColor"&&N.instanceColor&&(F=N.instanceColor)),F!==void 0){let U=F.normalized,O=F.itemSize,re=e.get(F);if(re===void 0)continue;let W=re.buffer,oe=re.type,me=re.bytesPerElement,Te=oe===i.INT||oe===i.UNSIGNED_INT||F.gpuType===xl;if(F.isInterleavedBufferAttribute){let fe=F.data,Ge=fe.isInterleavedBuffer===!0?fe.stride:fe.itemSize,pt=F.offset;if(fe.isInstancedInterleavedBuffer||fe.isInstancedBufferAttribute){for(let ze=0;ze<j.locationSize;ze++)g(j.location+ze,fe.meshPerAttribute);N.isInstancedMesh!==!0&&z._maxInstanceCount===void 0&&(z._maxInstanceCount=fe.meshPerAttribute*fe.count)}else for(let ze=0;ze<j.locationSize;ze++)p(j.location+ze);i.bindBuffer(i.ARRAY_BUFFER,W);for(let ze=0;ze<j.locationSize;ze++)_(j.location+ze,O/j.locationSize,oe,U,Ge*me,(pt+O/j.locationSize*ze)*me,Te)}else{if(F.isInstancedBufferAttribute){for(let fe=0;fe<j.locationSize;fe++)g(j.location+fe,F.meshPerAttribute);N.isInstancedMesh!==!0&&z._maxInstanceCount===void 0&&(z._maxInstanceCount=F.meshPerAttribute*F.count)}else for(let fe=0;fe<j.locationSize;fe++)p(j.location+fe);i.bindBuffer(i.ARRAY_BUFFER,W);for(let fe=0;fe<j.locationSize;fe++)_(j.location+fe,O/j.locationSize,oe,U,O*me,O/j.locationSize*fe*me,Te)}}else if(Y!==void 0){let U=Y[ee];if(U!==void 0)switch(U.length){case 2:i.vertexAttrib2fv(j.location,U);break;case 3:i.vertexAttrib3fv(j.location,U);break;case 4:i.vertexAttrib4fv(j.location,U);break;default:i.vertexAttrib1fv(j.location,U)}}}}v()}function T(){I();for(let N in n){let k=n[N];for(let L in k){let z=k[L];for(let X in z){let K=z[X];for(let Y in K)h(K[Y].object),delete K[Y];delete z[X]}}delete n[N]}}function S(N){if(n[N.id]===void 0)return;let k=n[N.id];for(let L in k){let z=k[L];for(let X in z){let K=z[X];for(let Y in K)h(K[Y].object),delete K[Y];delete z[X]}}delete n[N.id]}function x(N){for(let k in n){let L=n[k];for(let z in L){let X=L[z];if(X[N.id]===void 0)continue;let K=X[N.id];for(let Y in K)h(K[Y].object),delete K[Y];delete X[N.id]}}}function M(N){for(let k in n){let L=n[k],z=N.isInstancedMesh===!0?N.id:0,X=L[z];if(X!==void 0){for(let K in X){let Y=X[K];for(let ee in Y)h(Y[ee].object),delete Y[ee];delete X[K]}delete L[z],Object.keys(L).length===0&&delete n[k]}}}function I(){C(),a=!0,r!==s&&(r=s,c(r.object))}function C(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:I,resetDefaultState:C,dispose:T,releaseStatesOfGeometry:S,releaseStatesOfObject:M,releaseStatesOfProgram:x,initAttributes:y,enableAttribute:p,disableUnusedAttributes:v}}function yy(i,e,t){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),t.update(c,n,1)}function a(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),t.update(c,n,h))}function o(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let d=0;for(let f=0;f<h;f++)d+=c[f];t.update(d,n,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function _y(i,e,t,n){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let x=e.get("EXT_texture_filter_anisotropic");s=i.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(x){return!(x!==Mn&&n.convert(x)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(x){let M=x===ni&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(x!==mn&&x!==bn&&!M&&n.convert(x)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(x){if(x==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";x="mediump"}return x==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(je("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),d=t.logarithmicDepthBuffer===!0&&u===!1;t.reversedDepthBuffer===!0&&u===!1&&je("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&u===!0&&je("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),m=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),y=i.getParameter(i.MAX_TEXTURE_SIZE),p=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),g=i.getParameter(i.MAX_VERTEX_ATTRIBS),v=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),_=i.getParameter(i.MAX_VARYING_VECTORS),b=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),T=i.getParameter(i.MAX_SAMPLES),S=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:u,maxTextures:f,maxVertexTextures:m,maxTextureSize:y,maxCubemapSize:p,maxAttributes:g,maxVertexUniforms:v,maxVaryings:_,maxFragmentUniforms:b,maxSamples:T,samples:S}}function by(i){let e=this,t=null,n=0,s=!1,r=!1,a=new ei,o=new tt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let f=u.length!==0||d||n!==0||s;return s=d,n=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){t=h(u,d,0)},this.setState=function(u,d,f){let m=u.clippingPlanes,y=u.clipIntersection,p=u.clipShadows,g=i.get(u);if(!s||m===null||m.length===0||r&&!p)r?h(null):c();else{let v=r?0:n,_=v*4,b=g.clippingState||null;l.value=b,b=h(m,d,_,f);for(let T=0;T!==_;++T)b[T]=t[T];g.clippingState=b,this.numIntersection=y?this.numPlanes:0,this.numPlanes+=v}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(u,d,f,m){let y=u!==null?u.length:0,p=null;if(y!==0){if(p=l.value,m!==!0||p===null){let g=f+y*4,v=d.matrixWorldInverse;o.getNormalMatrix(v),(p===null||p.length<g)&&(p=new Float32Array(g));for(let _=0,b=f;_!==y;++_,b+=4)a.copy(u[_]).applyMatrix4(v,o),a.normal.toArray(p,b),p[b+3]=a.constant}l.value=p,l.needsUpdate=!0}return e.numPlanes=y,e.numIntersection=0,p}}var lp=256,My=3,Sy=20,Rp=256,Cp=16,wy=3,Ay=new E,Ty=new We,ac=class i{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new sc(e,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,s=100,r={}){let{size:a=256,position:o=Ay}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);t>0&&(h.texture.mipmapsAutoUpdate=!1);let u=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,m=l.autoClearStencil,y=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,y===null&&(e.background=l.getClearColor(Ty));let p=new hr(n,s,h);return p.position.copy(o),p.update(l,e),l.autoClear=u,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=m,e.background=y,t>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(lp,tc(e))}_fromTexture(e,t){e.mapping===Hi||e.mapping===ns?this._setSize(e.image.length===0?lp:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._cubeMapGenerator.fromTexture(e,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=rc(e,!1,!1),n=Math.log2(e)-My;for(let s=0;s<=n;s++)t.texture.mipmaps.push({width:e>>s,height:e>>s});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=rc(t,!0,e)),this._sourceTarget}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=Ey(),this._integrationMaterial=Ry());let t=this._cubeSize,n=e.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/Cp);for(let a=0;a<=n;a++){let o=i.lodToRoughness(a,n);if(a>n-wy)r.roughness.value=o,this._cubeMapGenerator.render(e,a,this._integrationMaterial);else{let l=o>0?Math.log2(t)+.5*Math.log2(6/(Rp*Math.pow(o,4)))+.5:0;s.roughness.value=o,s.lodBias.value=l,this._cubeMapGenerator.render(e,a,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=Cy());let n=this._blurMaterial,s=n.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(e,0,n),s.envMap.value=e.texture,this._cubeMapGenerator.render(r,0,n)}};function Ey(){return gr("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Rp}u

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
	`)}function Ry(){return gr("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:Cp}},`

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
	`)}function Cy(){return gr("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Sy}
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
	`)}function Py(i){let e=new WeakMap,t=new WeakMap,n=null;function s(d,f=!1){return d==null?null:f?a(d):r(d)}function r(d){if(d&&d.isTexture){let f=d.mapping;if(f===va||f===ya)if(e.has(d)){let m=e.get(d).texture;return o(m,d.mapping)}else{let m=d.image;if(m&&m.height>0){let y=new Ra(m.height);return y.fromEquirectangularTexture(i,d),e.set(d,y),d.addEventListener("dispose",c),o(y.texture,d.mapping)}else return null}}return d}function a(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let f=d.mapping,m=f===va||f===ya,y=f===Hi||f===ns;if(m||y){let p=t.get(d),g=p!==void 0?p.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==g)return n===null&&(n=new ac(i)),p=m?n.fromEquirectangular(d,p):n.fromCubemap(d,p),p.texture.pmremVersion=d.pmremVersion,t.set(d,p),p.texture;if(p!==void 0)return p.texture;{let v=d.image;return m&&v&&v.height>0||y&&v&&l(v)?(n===null&&(n=new ac(i)),p=m?n.fromEquirectangular(d):n.fromCubemap(d),p.texture.pmremVersion=d.pmremVersion,t.set(d,p),d.addEventListener("dispose",h),p.texture):null}}}return d}function o(d,f){return f===va?d.mapping=Hi:f===ya&&(d.mapping=ns),d}function l(d){let f=0,m=6;for(let y=0;y<m;y++)d[y]!==void 0&&f++;return f===m}function c(d){let f=d.target;f.removeEventListener("dispose",c);let m=e.get(f);m!==void 0&&(e.delete(f),m.dispose())}function h(d){let f=d.target;f.removeEventListener("dispose",h);let m=t.get(f);m!==void 0&&(t.delete(f),m.dispose())}function u(){e=new WeakMap,t=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:u}}function Iy(i){let e={};function t(n){if(e[n]!==void 0)return e[n];let s=i.getExtension(n);return e[n]=s,s}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let s=t(n);return s===null&&xi("WebGLRenderer: "+n+" extension not supported."),s}}}function Ly(i,e,t,n){let s={},r=new WeakMap,a=new FinalizationRegistry(m=>delete s[m]);function o(m){l(m.target)}function l(m){m.index!==null&&e.remove(m.index);for(let p in m.attributes)e.remove(m.attributes[p]);m.removeEventListener("dispose",o),delete s[m.id],a.unregister(m);let y=r.get(m);y&&(e.remove(y),r.delete(m)),n.releaseStatesOfGeometry(m),m.isInstancedBufferGeometry===!0&&delete m._maxInstanceCount,t.memory.geometries--}function c(m,y){return s[y.id]!==void 0||(y.addEventListener("dispose",o),s[y.id]=new WeakRef(y),a.register(y,y.id,y),t.memory.geometries++),y}function h(m){let y=m.attributes;for(let p in y)e.update(y[p],i.ARRAY_BUFFER)}function u(m){let y=m.index,p=m.attributes.position,g=0;if(p===void 0)return;let v=y!==null?y.count:p.count-1,_=p.count>=65535?Zr:$r,b=new _(Math.ceil(v/3)*6,1),T=b.array;if(y!==null){let x=y.array;g=y.version;for(let M=0,I=0;M<v;M+=3){let C=x[M+0],N=x[M+1],k=x[M+2];T[I++]=C,T[I++]=N,T[I++]=N,T[I++]=k,T[I++]=k,T[I++]=C}}else{g=p.version;for(let x=0,M=0;x<v;x+=3){let I=x+0,C=x+1,N=x+2;T[M++]=I,T[M++]=C,T[M++]=C,T[M++]=N,T[M++]=N,T[M++]=I}}b.version=g;let S=r.get(m);S&&e.remove(S),r.set(m,b)}function d(m){let y=r.get(m);if(y){let p=m.index;p!==null&&y.version<p.version&&u(m)}else u(m);return r.get(m)}function f(){for(let m in s){let y=s[m].deref();y!==void 0&&l(y)}}return{get:c,update:h,getWireframeAttribute:d,dispose:f}}function Dy(i,e,t){let n;function s(u){n=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,d){i.drawElements(n,d,r,u*a),t.update(d,n,1)}function c(u,d,f){f!==0&&(i.drawElementsInstanced(n,d,r,u*a,f),t.update(d,n,f))}function h(u,d,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,d,0,r,u,0,f);let y=0;for(let p=0;p<f;p++)y+=d[p];t.update(y,n,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Ny(i){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(t.calls++,a){case i.TRIANGLES:t.triangles+=o*(r/3);break;case i.LINES:t.lines+=o*(r/2);break;case i.LINE_STRIP:t.lines+=o*(r-1);break;case i.LINE_LOOP:t.lines+=o*r;break;case i.POINTS:t.points+=o*r;break;default:Ke("WebGLInfo: Unknown draw mode:",a);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:n}}function Fy(i,e,t){let n=new WeakMap,s=new _t;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=h!==void 0?h.length:0,d=n.get(o);if(d===void 0||d.count!==u){let I=function(){x.dispose(),n.delete(o),o.removeEventListener("dispose",I)};d!==void 0&&d.texture.dispose();let f=o.morphAttributes.position!==void 0,m=o.morphAttributes.normal!==void 0,y=o.morphAttributes.color!==void 0,p=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],v=o.morphAttributes.color||[],_=0;f===!0&&(_=1),m===!0&&(_=2),y===!0&&(_=3);let b=o.attributes.position.count*_,T=1;b>e.maxTextureSize&&(T=Math.ceil(b/e.maxTextureSize),b=e.maxTextureSize);let S=new Float32Array(b*T*4*u),x=new ds(S,b,T,u);x.type=bn,x.needsUpdate=!0;let M=_*4;for(let C=0;C<u;C++){let N=p[C],k=g[C],L=v[C],z=b*T*4*C;for(let X=0;X<N.count;X++){let K=X*M;f===!0&&(s.fromBufferAttribute(N,X),S[z+K+0]=s.x,S[z+K+1]=s.y,S[z+K+2]=s.z,S[z+K+3]=0),m===!0&&(s.fromBufferAttribute(k,X),S[z+K+4]=s.x,S[z+K+5]=s.y,S[z+K+6]=s.z,S[z+K+7]=0),y===!0&&(s.fromBufferAttribute(L,X),S[z+K+8]=s.x,S[z+K+9]=s.y,S[z+K+10]=s.z,S[z+K+11]=L.itemSize===4?s.w:1)}}d={count:u,texture:x,size:new Le(b,T)},n.set(o,d),o.addEventListener("dispose",I)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",a.morphTexture,t);else{let f=0;for(let y=0;y<c.length;y++)f+=c[y];let m=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(i,"morphTargetBaseInfluence",m),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}return{update:r}}function Uy(i,e,t,n,s){let r=new WeakMap;function a(c){let h=s.render.frame,u=c.geometry,d=e.get(c,u);if(r.get(d)!==h&&(e.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return d}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:a,dispose:o}}var Oy={[Zh]:"LINEAR_TONE_MAPPING",[Jh]:"REINHARD_TONE_MAPPING",[Kh]:"CINEON_TONE_MAPPING",[jh]:"ACES_FILMIC_TONE_MAPPING",[eu]:"AGX_TONE_MAPPING",[tu]:"NEUTRAL_TONE_MAPPING",[Qh]:"CUSTOM_TONE_MAPPING"};function ky(i,e,t,n,s,r){let a=new _n(e,t,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new ut;h.setAttribute("position",new Mt([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new Mt([0,2,0,0,2,0],2));let u=new el({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),d=new at(h,u),f=new ga(-1,1,1,-1,0,1),m=null,y=null,p=!1,g,v=null,_=[],b=!1,T=performance.now();this.setSize=function(S,x){a.setSize(S,x),o!==null&&o.setSize(S,x),l!==null&&l.setSize(S,x);for(let M=0;M<_.length;M++){let I=_[M];I.setSize&&I.setSize(S,x)}},this.setEffects=function(S){_=S,b=_.length>0&&_[0].isRenderPass===!0;let x=a.width,M=a.height;_.length>0&&o===null&&(o=new _n(x,M,{type:ni,depthBuffer:!1,stencilBuffer:!1}),l=new _n(x,M,{type:ni,depthBuffer:!1,stencilBuffer:!1}));let I=s===!0&&_.some(C=>C.needsDepthTexture===!0);I!==(a.depthTexture!==null)&&(I===!0&&c===null&&(c=new zi(x,M),r===!0&&(c.format=Si,c.type=Ms)),a.dispose(),a.depthTexture=I?c:null,a.resolveDepthBuffer=I,a.storeMultisampledDepthBuffer=I);for(let C=0;C<_.length;C++){let N=_[C];N.setSize&&N.setSize(x,M),I&&N.needsDepthTexture===!0&&N.setDepthTexture&&N.setDepthTexture(c)}},this.begin=function(S,x){if(p||S.toneMapping===Mi&&_.length===0)return!1;if(v=x,x!==null){let M=x.width,I=x.height;(a.width!==M||a.height!==I)&&this.setSize(M,I)}return b===!1&&S.setRenderTarget(a),g=S.toneMapping,S.toneMapping=Mi,!0},this.hasRenderPass=function(){return b},this.end=function(S){S.toneMapping=g,p=!0;let x=performance.now(),M=(x-T)/1e3;T=x;let I=a,C=o;for(let N=0;N<_.length;N++){let k=_[N];k.enabled!==!1&&(k.render(S,C,I,M),k.needsSwap!==!1&&(I=C,C=C===o?l:o))}if(m!==S.outputColorSpace||y!==S.toneMapping){m=S.outputColorSpace,y=S.toneMapping,u.defines={},ct.getTransfer(m)===vt&&(u.defines.SRGB_TRANSFER="");let N=Oy[y];N&&(u.defines[N]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=I.texture,S.setRenderTarget(v),S.render(d,f),v=null,p=!1},this.isCompositing=function(){return p},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),u.dispose()}}var Pp=new nn,Ip=new zi(1,1),Lp=new Qr(1),Dp=new ds,Np=new Wo,Fp=new Kr,cp=[],hp=[],up=new Float32Array(16),dp=new Float32Array(9),fp=new Float32Array(4);function xr(i,e,t){let n=i[0];if(n<=0||n>0)return i;let s=e*t,r=cp[s];if(r===void 0&&(r=new Float32Array(s),cp[s]=r),e!==0){n.toArray(r,0);for(let a=1,o=0;a!==e;++a)o+=t,i[a].toArray(r,o)}return r}function Zt(i,e){if(i.length!==e.length)return!1;for(let t=0,n=i.length;t<n;t++)if(i[t]!==e[t])return!1;return!0}function Jt(i,e){for(let t=0,n=e.length;t<n;t++)i[t]=e[t]}function lc(i,e){let t=hp[e];t===void 0&&(t=new Int32Array(e),hp[e]=t);for(let n=0;n!==e;++n)t[n]=i.allocateTextureUnit();return t}function By(i,e){let t=this.cache;t[0]!==e&&(i.uniform1f(this.addr,e),t[0]=e)}function zy(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Zt(t,e))return;i.uniform2fv(this.addr,e),Jt(t,e)}}function Vy(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(i.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Zt(t,e))return;i.uniform3fv(this.addr,e),Jt(t,e)}}function Gy(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Zt(t,e))return;i.uniform4fv(this.addr,e),Jt(t,e)}}function Hy(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(Zt(t,e))return;i.uniformMatrix2fv(this.addr,!1,e),Jt(t,e)}else{if(Zt(t,n))return;fp.set(n),i.uniformMatrix2fv(this.addr,!1,fp),Jt(t,n)}}function Wy(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(Zt(t,e))return;i.uniformMatrix3fv(this.addr,!1,e),Jt(t,e)}else{if(Zt(t,n))return;dp.set(n),i.uniformMatrix3fv(this.addr,!1,dp),Jt(t,n)}}function Xy(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(Zt(t,e))return;i.uniformMatrix4fv(this.addr,!1,e),Jt(t,e)}else{if(Zt(t,n))return;up.set(n),i.uniformMatrix4fv(this.addr,!1,up),Jt(t,n)}}function qy(i,e){let t=this.cache;e=Number(e),t[0]!==e&&(i.uniform1i(this.addr,e),t[0]=e)}function Yy(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Zt(t,e))return;i.uniform2iv(this.addr,e),Jt(t,e)}}function $y(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Zt(t,e))return;i.uniform3iv(this.addr,e),Jt(t,e)}}function Zy(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Zt(t,e))return;i.uniform4iv(this.addr,e),Jt(t,e)}}function Jy(i,e){let t=this.cache;t[0]!==e&&(i.uniform1ui(this.addr,e),t[0]=e)}function Ky(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Zt(t,e))return;i.uniform2uiv(this.addr,e),Jt(t,e)}}function jy(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Zt(t,e))return;i.uniform3uiv(this.addr,e),Jt(t,e)}}function Qy(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Zt(t,e))return;i.uniform4uiv(this.addr,e),Jt(t,e)}}function cc(i){return i.version===0&&(i.compareFunction=fu,i.needsUpdate=!0),i}function e_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?r=cc(Ip):r=Pp,t.setTexture2D(e||r,s)}function t_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture3D(e||Np,s)}function n_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_CUBE_SHADOW?r=cc(Lp):r=Fp,t.setTextureCube(e||r,s)}function i_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture2DArray(e||Dp,s)}function s_(i){switch(i){case 5126:return By;case 35664:return zy;case 35665:return Vy;case 35666:return Gy;case 35674:return Hy;case 35675:return Wy;case 35676:return Xy;case 5124:case 35670:return qy;case 35667:case 35671:return Yy;case 35668:case 35672:return $y;case 35669:case 35673:return Zy;case 5125:return Jy;case 36294:return Ky;case 36295:return jy;case 36296:return Qy;case 35678:case 36198:case 36298:case 36306:case 35682:return e_;case 35679:case 36299:case 36307:return t_;case 35680:case 36300:case 36308:case 36293:return n_;case 36289:case 36303:case 36311:case 36292:return i_}}function r_(i,e){i.uniform1fv(this.addr,e)}function a_(i,e){let t=xr(e,this.size,2);i.uniform2fv(this.addr,t)}function o_(i,e){let t=xr(e,this.size,3);i.uniform3fv(this.addr,t)}function l_(i,e){let t=xr(e,this.size,4);i.uniform4fv(this.addr,t)}function c_(i,e){let t=xr(e,this.size,4);i.uniformMatrix2fv(this.addr,!1,t)}function h_(i,e){let t=xr(e,this.size,9);i.uniformMatrix3fv(this.addr,!1,t)}function u_(i,e){let t=xr(e,this.size,16);i.uniformMatrix4fv(this.addr,!1,t)}function d_(i,e){i.uniform1iv(this.addr,e)}function f_(i,e){i.uniform2iv(this.addr,e)}function p_(i,e){i.uniform3iv(this.addr,e)}function m_(i,e){i.uniform4iv(this.addr,e)}function g_(i,e){i.uniform1uiv(this.addr,e)}function x_(i,e){i.uniform2uiv(this.addr,e)}function v_(i,e){i.uniform3uiv(this.addr,e)}function y_(i,e){i.uniform4uiv(this.addr,e)}function __(i,e,t){let n=this.cache,s=e.length,r=lc(t,s);Zt(n,r)||(i.uniform1iv(this.addr,r),Jt(n,r));let a;this.type===i.SAMPLER_2D_SHADOW?a=cc(Ip):a=Pp;for(let o=0;o!==s;++o)t.setTexture2D(e[o]||a,r[o])}function b_(i,e,t){let n=this.cache,s=e.length,r=lc(t,s);Zt(n,r)||(i.uniform1iv(this.addr,r),Jt(n,r));for(let a=0;a!==s;++a)t.setTexture3D(e[a]||Np,r[a])}function M_(i,e,t){let n=this.cache,s=e.length,r=lc(t,s);Zt(n,r)||(i.uniform1iv(this.addr,r),Jt(n,r));let a;this.type===i.SAMPLER_CUBE_SHADOW?a=cc(Lp):a=Fp;for(let o=0;o!==s;++o)t.setTextureCube(e[o]||a,r[o])}function S_(i,e,t){let n=this.cache,s=e.length,r=lc(t,s);Zt(n,r)||(i.uniform1iv(this.addr,r),Jt(n,r));for(let a=0;a!==s;++a)t.setTexture2DArray(e[a]||Dp,r[a])}function w_(i){switch(i){case 5126:return r_;case 35664:return a_;case 35665:return o_;case 35666:return l_;case 35674:return c_;case 35675:return h_;case 35676:return u_;case 5124:case 35670:return d_;case 35667:case 35671:return f_;case 35668:case 35672:return p_;case 35669:case 35673:return m_;case 5125:return g_;case 36294:return x_;case 36295:return v_;case 36296:return y_;case 35678:case 36198:case 36298:case 36306:case 35682:return __;case 35679:case 36299:case 36307:return b_;case 35680:case 36300:case 36308:case 36293:return M_;case 36289:case 36303:case 36311:case 36292:return S_}}var Iu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=s_(t.type)}},Lu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=w_(t.type)}},Du=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let s=this.seq;for(let r=0,a=s.length;r!==a;++r){let o=s[r];o.setValue(e,t[o.id],n)}}},Ru=/(\w+)(\])?(\[|\.)?/g;function pp(i,e){i.seq.push(e),i.map[e.id]=e}function A_(i,e,t){let n=i.name,s=n.length;for(Ru.lastIndex=0;;){let r=Ru.exec(n),a=Ru.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){pp(t,c===void 0?new Iu(o,i,e):new Lu(o,i,e));break}else{let u=t.map[o];u===void 0&&(u=new Du(o),pp(t,u)),t=u}}}var mr=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let a=0;a<n;++a){let o=e.getActiveUniform(t,a),l=e.getUniformLocation(t,o.name);A_(o,l,this)}let s=[],r=[];for(let a of this.seq)a.type===e.SAMPLER_2D_SHADOW||a.type===e.SAMPLER_CUBE_SHADOW||a.type===e.SAMPLER_2D_ARRAY_SHADOW?s.push(a):r.push(a);s.length>0&&(this.seq=s.concat(r))}setValue(e,t,n,s){let r=this.map[t];r!==void 0&&r.setValue(e,n,s)}setOptional(e,t,n){let s=t[n];s!==void 0&&this.setValue(e,n,s)}static upload(e,t,n,s){for(let r=0,a=t.length;r!==a;++r){let o=t[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(e,l.value,s)}}static seqWithValue(e,t){let n=[];for(let s=0,r=e.length;s!==r;++s){let a=e[s];a.id in t&&n.push(a)}return n}};function mp(i,e,t){let n=i.createShader(e);return i.shaderSource(n,t),i.compileShader(n),n}var T_=37297,E_=0;function R_(i,e){let t=i.split(`
`),n=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let a=s;a<r;a++){let o=a+1;n.push(`${o===e?">":" "} ${o}: ${t[a]}`)}return n.join(`
`)}var gp=new tt;function C_(i){ct._getMatrix(gp,ct.workingColorSpace,i);let e=`mat3( ${gp.elements.map(t=>t.toFixed(4))} )`;switch(ct.getTransfer(i)){case Xr:return[e,"LinearTransferOETF"];case vt:return[e,"sRGBTransferOETF"];default:return je("WebGLProgram: Unsupported color space: ",i),[e,"LinearTransferOETF"]}}function xp(i,e,t){let n=i.getShaderParameter(e,i.COMPILE_STATUS),r=(i.getShaderInfoLog(e)||"").trim();if(n&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return t.toUpperCase()+`

`+r+`

`+R_(i.getShaderSource(e),o)}else return r}function P_(i,e){let t=C_(e);return[`vec4 ${i}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var I_={[Zh]:"Linear",[Jh]:"Reinhard",[Kh]:"Cineon",[jh]:"ACESFilmic",[eu]:"AgX",[tu]:"Neutral",[Qh]:"Custom"};function L_(i,e){let t=I_[e];return t===void 0?(je("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var ic=new E;function D_(){ct.getLuminanceCoefficients(ic);let i=ic.x.toFixed(4),e=ic.y.toFixed(4),t=ic.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function N_(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ea).join(`
`)}function F_(i){let e=[];for(let t in i){let n=i[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function U_(i,e){let t={},n=i.getProgramParameter(e,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(e,s),a=r.name,o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),t[a]={type:r.type,location:i.getAttribLocation(e,a),locationSize:o}}return t}function Ea(i){return i!==""}function vp(i,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function yp(i,e){return i.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var O_=/^[ \t]*#include +<([\w\d./]+)>/gm;function Nu(i){return i.replace(O_,k_)}function k_(i,e){let t=ot[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return Nu(t)}var B_=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function _p(i){return i.replace(B_,z_)}function z_(i,e,t,n){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function bp(i){let e=`precision ${i.precision} float;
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
	`;return i.precision==="highp"?e+=`
#define HIGH_PRECISION`:i.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}var V_={[ys]:"SHADOWMAP_TYPE_PCF",[ur]:"SHADOWMAP_TYPE_VSM"};function G_(i){return V_[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var H_={[ns]:"ENVMAP_MODE_REFRACTION"};function W_(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":H_[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var X_={[ml]:"ENVMAP_BLENDING_MULTIPLY",[Ff]:"ENVMAP_BLENDING_MIX",[Uf]:"ENVMAP_BLENDING_ADD"};function q_(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":X_[i.combine]||"ENVMAP_BLENDING_NONE"}function Y_(i,e,t,n){let s=i.getContext(),r=t.defines,a=t.vertexShader,o=t.fragmentShader,l=G_(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=W_(t),u=q_(t),d=N_(t),f=F_(r),m=s.createProgram(),y,p,g=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(y=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Ea).join(`
`),y.length>0&&(y+=`
`),p=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(Ea).join(`
`),p.length>0&&(p+=`
`)):(y=[bp(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Ea).join(`
`),p=[bp(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Mi?"#define TONE_MAPPING":"",t.toneMapping!==Mi?ot.tonemapping_pars_fragment:"",t.toneMapping!==Mi?L_("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",ot.colorspace_pars_fragment,P_("linearToOutputTexel",t.outputColorSpace),D_(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Ea).join(`
`)),a=Nu(a),a=vp(a,t),a=yp(a,t),o=Nu(o),o=vp(o,t),o=yp(o,t),a=_p(a),o=_p(o),t.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,y=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+y,p=["#define varying in",t.glslVersion===mu?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===mu?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let v=g+y+a,_=g+p+o,b=mp(s,s.VERTEX_SHADER,v),T=mp(s,s.FRAGMENT_SHADER,_);s.attachShader(m,b),s.attachShader(m,T),t.index0AttributeName!==void 0?s.bindAttribLocation(m,0,t.index0AttributeName):t.hasPositionAttribute===!0&&s.bindAttribLocation(m,0,"position"),s.linkProgram(m);function S(C){if(i.debug.checkShaderErrors){let N=s.getProgramInfoLog(m)||"",k=s.getShaderInfoLog(b)||"",L=s.getShaderInfoLog(T)||"",z=N.trim(),X=k.trim(),K=L.trim(),Y=!0,ee=!0;if(s.getProgramParameter(m,s.LINK_STATUS)===!1)if(Y=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,m,b,T);else{let j=xp(s,b,"vertex"),F=xp(s,T,"fragment");Ke("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(m,s.VALIDATE_STATUS)+`

Material Name: `+C.name+`
Material Type: `+C.type+`

Program Info Log: `+z+`
`+j+`
`+F)}else z!==""?je("WebGLProgram: Program Info Log:",z):(X===""||K==="")&&(ee=!1);ee&&(C.diagnostics={runnable:Y,programLog:z,vertexShader:{log:X,prefix:y},fragmentShader:{log:K,prefix:p}})}s.deleteShader(b),s.deleteShader(T),x=new mr(s,m),M=U_(s,m)}let x;this.getUniforms=function(){return x===void 0&&S(this),x};let M;this.getAttributes=function(){return M===void 0&&S(this),M};let I=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return I===!1&&(I=s.getProgramParameter(m,T_)),I},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(m),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=E_++,this.cacheKey=e,this.usedTimes=1,this.program=m,this.vertexShader=b,this.fragmentShader=T,this}var $_=0,Fu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let s=this._getShaderCacheForMaterial(e);return s.has(t)===!1&&(s.add(t),t.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new Uu(e),t.set(e,n)),n}},Uu=class{constructor(e){this.id=$_++,this.code=e,this.usedTimes=0}};function Z_(i){return i===is||i===wa||i===Aa}function J_(i,e,t,n,s,r){let a=new qr,o=new Fu,l=new Set,c=[],h=new Map,u=n.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(x){return l.add(x),x===0?"uv":`uv${x}`}function m(x,M,I,C,N,k){let L=C.fog,z=N.geometry,X=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?C.environment:null,K=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap,Y=e.get(x.envMap||X,K),ee=d[x.type],j=n.precision;x.precision!==null&&(j=n.getMaxPrecision(x.precision),j!==x.precision&&je("WebGLProgram.getParameters:",x.precision,"not supported, using",j,"instead."));let F=z.morphAttributes.position||z.morphAttributes.normal||z.morphAttributes.color,U=F!==void 0?F.length:0,O=0;z.morphAttributes.position!==void 0&&(O=1),z.morphAttributes.normal!==void 0&&(O=2),z.morphAttributes.color!==void 0&&(O=3);let re,W,oe,me;if(ee){let Se=Ai[ee];re=Se.vertexShader,W=Se.fragmentShader}else{re=x.vertexShader,W=x.fragmentShader;let Se=o.getVertexShaderStage(x),et=o.getFragmentShaderStage(x);o.update(x,Se,et),oe=Se.id,me=et.id}let Te=i.getRenderTarget(),fe=i.state.buffers.depth.getReversed(),Ge=N.isInstancedMesh===!0,pt=N.isBatchedMesh===!0,ze=!!x.map,rt=!!x.matcap,wt=!!Y,it=wt&&Y.isPMREMTexture===!0,Pt=!!x.aoMap,gt=!!x.lightMap,wn=!!x.bumpMap&&x.wireframe===!1,bt=!!x.normalMap,An=!!x.displacementMap,Xt=!!x.emissiveMap,Nt=!!x.metalnessMap,qt=!!x.roughnessMap,vn=x.anisotropy>0,H=x.clearcoat>0,Tt=x.diffuseRoughness>0,xt=x.dispersion>0,yt=x.retroreflectivity>0,xe=x.iridescence>0,Ft=x.sheen>0,Ye=x.transmission>0,Qe=vn&&!!x.anisotropyMap,P=H&&!!x.clearcoatMap,w=H&&!!x.clearcoatNormalMap,q=H&&!!x.clearcoatRoughnessMap,le=Tt&&!!x.diffuseRoughnessMap,se=xe&&!!x.iridescenceMap,ge=xe&&!!x.iridescenceThicknessMap,pe=Ft&&!!x.sheenColorMap,ne=Ft&&!!x.sheenRoughnessMap,ie=!!x.specularMap,ve=!!x.specularColorMap,ae=!!x.specularIntensityMap,R=Ye&&!!x.transmissionMap,J=Ye&&!!x.thicknessMap,ce=!!x.gradientMap,de=!!x.alphaMap,ye=x.alphaTest>0,Me=!!x.alphaHash,He=!!x.extensions,he=Mi;x.toneMapped&&(Te===null||Te.isXRRenderTarget===!0)&&(he=i.toneMapping);let st=it?Y.isCompressedCubeTexture?Y.image[0].mipmaps:Y.mipmaps:null,Oe={shaderID:ee,shaderType:x.type,shaderName:x.name,vertexShader:re,fragmentShader:W,defines:x.defines,customVertexShaderID:oe,customFragmentShaderID:me,isRawShaderMaterial:x.isRawShaderMaterial===!0,glslVersion:x.glslVersion,precision:j,batching:pt,batchingColor:pt&&N._colorsTexture!==null,instancing:Ge,instancingColor:Ge&&N.instanceColor!==null,instancingMorph:Ge&&N.morphTexture!==null,outputColorSpace:Te===null?i.outputColorSpace:Te.isXRRenderTarget===!0?Te.texture.colorSpace:ct.workingColorSpace,alphaToCoverage:!!x.alphaToCoverage,map:ze,matcap:rt,envMap:wt,envMapMode:wt&&Y.mapping,envMapPMREM:it,envMapMaxLod:it?st.length-1:null,envMapSize:it?st[0].width:null,aoMap:Pt,lightMap:gt,bumpMap:wn,normalMap:bt,displacementMap:An,emissiveMap:Xt,normalMapObjectSpace:bt&&x.normalMapType===Bf,normalMapTangentSpace:bt&&x.normalMapType===ec,packedNormalMap:bt&&x.normalMapType===ec&&Z_(x.normalMap.format),metalnessMap:Nt,roughnessMap:qt,anisotropy:vn,anisotropyMap:Qe,clearcoat:H,clearcoatMap:P,clearcoatNormalMap:w,clearcoatRoughnessMap:q,diffuseRoughness:Tt,diffuseRoughnessMap:le,dispersion:xt,retroreflection:yt,iridescence:xe,iridescenceMap:se,iridescenceThicknessMap:ge,sheen:Ft,sheenColorMap:pe,sheenRoughnessMap:ne,specularMap:ie,specularColorMap:ve,specularIntensityMap:ae,transmission:Ye,transmissionMap:R,thicknessMap:J,gradientMap:ce,opaque:x.transparent===!1&&x.blending===dr&&x.alphaToCoverage===!1,alphaMap:de,alphaTest:ye,alphaHash:Me,combine:x.combine,mapUv:ze&&f(x.map.channel),aoMapUv:Pt&&f(x.aoMap.channel),lightMapUv:gt&&f(x.lightMap.channel),bumpMapUv:wn&&f(x.bumpMap.channel),normalMapUv:bt&&f(x.normalMap.channel),displacementMapUv:An&&f(x.displacementMap.channel),emissiveMapUv:Xt&&f(x.emissiveMap.channel),metalnessMapUv:Nt&&f(x.metalnessMap.channel),roughnessMapUv:qt&&f(x.roughnessMap.channel),anisotropyMapUv:Qe&&f(x.anisotropyMap.channel),clearcoatMapUv:P&&f(x.clearcoatMap.channel),clearcoatNormalMapUv:w&&f(x.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:q&&f(x.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:le&&f(x.diffuseRoughnessMap.channel),iridescenceMapUv:se&&f(x.iridescenceMap.channel),iridescenceThicknessMapUv:ge&&f(x.iridescenceThicknessMap.channel),sheenColorMapUv:pe&&f(x.sheenColorMap.channel),sheenRoughnessMapUv:ne&&f(x.sheenRoughnessMap.channel),specularMapUv:ie&&f(x.specularMap.channel),specularColorMapUv:ve&&f(x.specularColorMap.channel),specularIntensityMapUv:ae&&f(x.specularIntensityMap.channel),transmissionMapUv:R&&f(x.transmissionMap.channel),thicknessMapUv:J&&f(x.thicknessMap.channel),alphaMapUv:de&&f(x.alphaMap.channel),vertexTangents:!!z.attributes.tangent&&(bt||vn),vertexNormals:!!z.attributes.normal,vertexColors:x.vertexColors,vertexAlphas:x.vertexColors===!0&&!!z.attributes.color&&z.attributes.color.itemSize===4,pointsUvs:N.isPoints===!0&&!!z.attributes.uv&&(ze||de),fog:!!L,useFog:x.fog===!0,fogExp2:!!L&&L.isFogExp2,flatShading:x.wireframe===!1&&(x.flatShading===!0||z.attributes.normal===void 0&&bt===!1&&(x.isMeshLambertMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isMeshPhysicalMaterial)),sizeAttenuation:x.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:fe,skinning:N.isSkinnedMesh===!0,hasPositionAttribute:z.attributes.position!==void 0,morphTargets:z.morphAttributes.position!==void 0,morphNormals:z.morphAttributes.normal!==void 0,morphColors:z.morphAttributes.color!==void 0,morphTargetsCount:U,morphTextureStride:O,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbeGrids:k.filter(Se=>Se.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:x.dithering,shadowMapEnabled:i.shadowMap.enabled&&I.length>0,shadowMapType:i.shadowMap.type,toneMapping:he,decodeVideoTexture:ze&&x.map.isVideoTexture===!0&&ct.getTransfer(x.map.colorSpace)===vt,decodeVideoTextureEmissive:Xt&&x.emissiveMap.isVideoTexture===!0&&ct.getTransfer(x.emissiveMap.colorSpace)===vt,premultipliedAlpha:x.premultipliedAlpha,doubleSided:x.side===St,flipSided:x.side===hn,useDepthPacking:x.depthPacking>=0,depthPacking:x.depthPacking||0,index0AttributeName:x.index0AttributeName,extensionClipCullDistance:He&&x.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(He&&x.extensions.multiDraw===!0||pt)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:x.customProgramCacheKey()};return Oe.vertexUv1s=l.has(1),Oe.vertexUv2s=l.has(2),Oe.vertexUv3s=l.has(3),l.clear(),Oe}function y(x){let M=[];if(x.shaderID?M.push(x.shaderID):(M.push(x.customVertexShaderID),M.push(x.customFragmentShaderID)),x.defines!==void 0)for(let I in x.defines)M.push(I),M.push(x.defines[I]);return x.isRawShaderMaterial===!1&&(p(M,x),g(M,x)),M.push(x.customProgramCacheKey),M.join()}function p(x,M){x.push(M.precision),x.push(M.outputColorSpace),x.push(M.envMapMode),x.push(M.envMapPMREM),x.push(M.envMapMaxLod),x.push(M.envMapSize),x.push(M.mapUv),x.push(M.alphaMapUv),x.push(M.lightMapUv),x.push(M.aoMapUv),x.push(M.bumpMapUv),x.push(M.normalMapUv),x.push(M.displacementMapUv),x.push(M.emissiveMapUv),x.push(M.metalnessMapUv),x.push(M.roughnessMapUv),x.push(M.anisotropyMapUv),x.push(M.clearcoatMapUv),x.push(M.clearcoatNormalMapUv),x.push(M.clearcoatRoughnessMapUv),x.push(M.diffuseRoughnessMapUv),x.push(M.iridescenceMapUv),x.push(M.iridescenceThicknessMapUv),x.push(M.sheenColorMapUv),x.push(M.sheenRoughnessMapUv),x.push(M.specularMapUv),x.push(M.specularColorMapUv),x.push(M.specularIntensityMapUv),x.push(M.transmissionMapUv),x.push(M.thicknessMapUv),x.push(M.combine),x.push(M.fogExp2),x.push(M.sizeAttenuation),x.push(M.morphTargetsCount),x.push(M.numSunLights),x.push(M.numDirLights),x.push(M.numPointLights),x.push(M.numSpotLights),x.push(M.numSpotLightMaps),x.push(M.numHemiLights),x.push(M.numRectAreaLights),x.push(M.numSunLightShadows),x.push(M.numDirLightShadows),x.push(M.numPointLightShadows),x.push(M.numSpotLightShadows),x.push(M.numSpotLightShadowsWithMaps),x.push(M.numLightProbeGrids),x.push(M.shadowMapType),x.push(M.toneMapping),x.push(M.numClippingPlanes),x.push(M.numClipIntersection),x.push(M.depthPacking)}function g(x,M){a.disableAll(),M.instancing&&a.enable(0),M.instancingColor&&a.enable(1),M.instancingMorph&&a.enable(2),M.matcap&&a.enable(3),M.envMap&&a.enable(4),M.normalMapObjectSpace&&a.enable(5),M.normalMapTangentSpace&&a.enable(6),M.clearcoat&&a.enable(7),M.iridescence&&a.enable(8),M.alphaTest&&a.enable(9),M.vertexColors&&a.enable(10),M.vertexAlphas&&a.enable(11),M.vertexUv1s&&a.enable(12),M.vertexUv2s&&a.enable(13),M.vertexUv3s&&a.enable(14),M.vertexTangents&&a.enable(15),M.anisotropy&&a.enable(16),M.alphaHash&&a.enable(17),M.batching&&a.enable(18),M.dispersion&&a.enable(19),M.retroreflection&&a.enable(24),M.diffuseRoughness&&a.enable(25),M.batchingColor&&a.enable(20),M.gradientMap&&a.enable(21),M.packedNormalMap&&a.enable(22),M.vertexNormals&&a.enable(23),x.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reversedDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),M.numLightProbeGrids>0&&a.enable(22),M.hasPositionAttribute&&a.enable(23),x.push(a.mask)}function v(x){let M=d[x.type],I;if(M){let C=Ai[M];I=np.clone(C.uniforms)}else I=x.uniforms;return I}function _(x,M){let I=h.get(M);return I!==void 0?++I.usedTimes:(I=new Y_(i,M,x,s),c.push(I),h.set(M,I)),I}function b(x){if(--x.usedTimes===0){let M=c.indexOf(x);c[M]=c[c.length-1],c.pop(),h.delete(x.cacheKey),x.destroy()}}function T(x){o.remove(x)}function S(){o.dispose()}return{getParameters:m,getProgramCacheKey:y,getUniforms:v,acquireProgram:_,releaseProgram:b,releaseShaderCache:T,programs:c,dispose:S}}function K_(){let i=new WeakMap;function e(a){return i.has(a)}function t(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,l){i.get(a)[o]=l}function r(){i=new WeakMap}return{has:e,get:t,remove:n,update:s,dispose:r}}function j_(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.material.id!==e.material.id?i.material.id-e.material.id:i.materialVariant!==e.materialVariant?i.materialVariant-e.materialVariant:i.z!==e.z?i.z-e.z:i.id-e.id}function Mp(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.z!==e.z?e.z-i.z:i.id-e.id}function Sp(){let i=[],e=0,t=[],n=[],s=[];function r(){e=0,t.length=0,n.length=0,s.length=0}function a(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function o(d,f,m,y,p,g){let v=i[e];return v===void 0?(v={id:d.id,object:d,geometry:f,material:m,materialVariant:a(d),groupOrder:y,renderOrder:d.renderOrder,z:p,group:g},i[e]=v):(v.id=d.id,v.object=d,v.geometry=f,v.material=m,v.materialVariant=a(d),v.groupOrder=y,v.renderOrder=d.renderOrder,v.z=p,v.group=g),e++,v}function l(d,f,m,y,p,g,v){v.reversedDepth===!0&&(p=-p);let _=o(d,f,m,y,p,g);m.transmission>0?n.push(_):m.transparent===!0?s.push(_):t.push(_)}function c(d,f,m,y,p,g){let v=o(d,f,m,y,p,g);m.transmission>0?n.unshift(v):m.transparent===!0?s.unshift(v):t.unshift(v)}function h(d,f){t.length>1&&t.sort(d||j_),n.length>1&&n.sort(f||Mp),s.length>1&&s.sort(f||Mp)}function u(){for(let d=e,f=i.length;d<f;d++){let m=i[d];if(m.id===null)break;m.id=null,m.object=null,m.geometry=null,m.material=null,m.group=null}}return{opaque:t,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:u,sort:h}}function Q_(){let i=new WeakMap;function e(n,s){let r=i.get(n),a;return r===void 0?(a=new Sp,i.set(n,[a])):s>=r.length?(a=new Sp,r.push(a)):a=r[s],a}function t(){i=new WeakMap}return{get:e,dispose:t}}function eb(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new E,color:new We};break;case"SpotLight":t={position:new E,direction:new E,color:new We,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new E,color:new We,distance:0,decay:0};break;case"HemisphereLight":t={direction:new E,skyColor:new We,groundColor:new We};break;case"RectAreaLight":t={color:new We,position:new E,halfWidth:new E,halfHeight:new E};break}return i[e.id]=t,t}}}function tb(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Le};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Le};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Le,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[e.id]=t,t}}}var nb=0;function ib(i,e){return(e.castShadow?2:0)-(i.castShadow?2:0)+(e.map?1:0)-(i.map?1:0)}function sb(i){let e=new eb,t=tb(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new E,r=new nt,a=new nt;function o(c){let h=0,u=0,d=0,f=0,m=0,y=0,p=0,g=0,v=0,_=0,b=0,T=0,S=0,x=0,M=0,I=0;c.sort(ib);for(let N=0,k=c.length;N<k;N++){let L=c[N],z=L.color,X=L.intensity,K=L.distance,Y=null;if(L.shadow&&L.shadow.map&&(L.shadow.map.texture.format===is?Y=L.shadow.map.texture:Y=L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)h+=z.r*X,u+=z.g*X,d+=z.b*X;else if(L.isSunLight){let ee=e.get(L);if(ee.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let j=L.shadow,F=t.get(L);F.shadowIntensity=j.intensity,F.shadowBias=j.bias,F.shadowNormalBias=j.normalBias,F.shadowRadius=j.radius,F.shadowMapSize.copy(j.mapSize).multiply(j.getFrameExtents()),n.sunShadow[m]=F,n.sunShadowMap[m]=Y;let U=j.getViewportCount();for(let O=0;O<U;O++)n.sunShadowMatrix[y+O]=j.getMatrix(O),n.sunShadowCascade[y+O]=j._cascadeData[O];y+=U,m++}n.sun[f]=ee,f++}else if(L.isDirectionalLight){let ee=e.get(L);if(ee.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let j=L.shadow,F=t.get(L);F.shadowIntensity=j.intensity,F.shadowBias=j.bias,F.shadowNormalBias=j.normalBias,F.shadowRadius=j.radius,F.shadowMapSize=j.mapSize,n.directionalShadow[p]=F,n.directionalShadowMap[p]=Y,n.directionalShadowMatrix[p]=L.shadow.matrix,T++}n.directional[p]=ee,p++}else if(L.isSpotLight){let ee=e.get(L);ee.position.setFromMatrixPosition(L.matrixWorld),ee.color.copy(z).multiplyScalar(X),ee.distance=K,ee.coneCos=Math.cos(L.angle),ee.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),ee.decay=L.decay,n.spot[v]=ee;let j=L.shadow;if(L.map&&(n.spotLightMap[M]=L.map,M++,j.updateMatrices(L),L.castShadow&&I++),n.spotLightMatrix[v]=j.matrix,L.castShadow){let F=t.get(L);F.shadowIntensity=j.intensity,F.shadowBias=j.bias,F.shadowNormalBias=j.normalBias,F.shadowRadius=j.radius,F.shadowMapSize=j.mapSize,n.spotShadow[v]=F,n.spotShadowMap[v]=Y,x++}v++}else if(L.isRectAreaLight){let ee=e.get(L);ee.color.copy(z).multiplyScalar(X),ee.halfWidth.set(L.width*.5,0,0),ee.halfHeight.set(0,L.height*.5,0),n.rectArea[_]=ee,_++}else if(L.isPointLight){let ee=e.get(L);if(ee.color.copy(L.color).multiplyScalar(L.intensity),ee.distance=L.distance,ee.decay=L.decay,L.castShadow){let j=L.shadow,F=t.get(L);F.shadowIntensity=j.intensity,F.shadowBias=j.bias,F.shadowNormalBias=j.normalBias,F.shadowRadius=j.radius,F.shadowMapSize=j.mapSize,F.shadowCameraNear=j.camera.near,F.shadowCameraFar=j.camera.far,n.pointShadow[g]=F,n.pointShadowMap[g]=Y,n.pointShadowMatrix[g]=L.shadow.matrix,S++}n.point[g]=ee,g++}else if(L.isHemisphereLight){let ee=e.get(L);ee.skyColor.copy(L.color).multiplyScalar(X),ee.groundColor.copy(L.groundColor).multiplyScalar(X),n.hemi[b]=ee,b++}}_>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=Ce.LTC_FLOAT_1,n.rectAreaLTC2=Ce.LTC_FLOAT_2):(n.rectAreaLTC1=Ce.LTC_HALF_1,n.rectAreaLTC2=Ce.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=u,n.ambient[2]=d;let C=n.hash;(C.sunLength!==f||C.directionalLength!==p||C.pointLength!==g||C.spotLength!==v||C.rectAreaLength!==_||C.hemiLength!==b||C.numSunShadows!==m||C.numDirectionalShadows!==T||C.numPointShadows!==S||C.numSpotShadows!==x||C.numSpotMaps!==M)&&(n.sun.length=f,n.directional.length=p,n.spot.length=v,n.rectArea.length=_,n.point.length=g,n.hemi.length=b,n.sunShadow.length=m,n.sunShadowMap.length=m,n.sunShadowMatrix.length=y,n.sunShadowCascade.length=y,n.directionalShadow.length=T,n.directionalShadowMap.length=T,n.directionalShadowMatrix.length=T,n.pointShadow.length=S,n.pointShadowMap.length=S,n.pointShadowMatrix.length=S,n.spotShadow.length=x,n.spotShadowMap.length=x,n.spotLightMatrix.length=x+M-I,n.spotLightMap.length=M,n.numSpotLightShadowsWithMaps=I,C.sunLength=f,C.directionalLength=p,C.pointLength=g,C.spotLength=v,C.rectAreaLength=_,C.hemiLength=b,C.numSunShadows=m,C.numDirectionalShadows=T,C.numPointShadows=S,C.numSpotShadows=x,C.numSpotMaps=M,n.version=nb++)}function l(c,h){let u=0,d=0,f=0,m=0,y=0,p=0,g=h.matrixWorldInverse;for(let v=0,_=c.length;v<_;v++){let b=c[v];if(b.isSunLight){let T=n.sun[u];T.direction.setFromMatrixPosition(b.matrixWorld),T.direction.transformDirection(g),u++}else if(b.isDirectionalLight){let T=n.directional[d];T.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),d++}else if(b.isSpotLight){let T=n.spot[m];T.position.setFromMatrixPosition(b.matrixWorld),T.position.applyMatrix4(g),T.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),m++}else if(b.isRectAreaLight){let T=n.rectArea[y];T.position.setFromMatrixPosition(b.matrixWorld),T.position.applyMatrix4(g),a.identity(),r.copy(b.matrixWorld),r.premultiply(g),a.extractRotation(r),T.halfWidth.set(b.width*.5,0,0),T.halfHeight.set(0,b.height*.5,0),T.halfWidth.applyMatrix4(a),T.halfHeight.applyMatrix4(a),y++}else if(b.isPointLight){let T=n.point[f];T.position.setFromMatrixPosition(b.matrixWorld),T.position.applyMatrix4(g),f++}else if(b.isHemisphereLight){let T=n.hemi[p];T.direction.setFromMatrixPosition(b.matrixWorld),T.direction.transformDirection(g),p++}}}return{setup:o,setupView:l,state:n}}function wp(i){let e=new sb(i),t=[],n=[],s=[];function r(u){h.camera=u,t.length=0,n.length=0,s.length=0}function a(u){u.isLightProbeGrid?s.push(u):t.push(u)}function o(u){n.push(u)}function l(){e.setup(t),s.sort((u,d)=>u.priority-d.priority||u.id-d.id)}function c(u){e.setupView(t,u)}let h={lightsArray:t,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function rb(i){let e=new WeakMap;function t(s,r=0){let a=e.get(s),o;return a===void 0?(o=new wp(i),e.set(s,[o])):r>=a.length?(o=new wp(i),a.push(o)):o=a[r],o}function n(){e=new WeakMap}return{get:t,dispose:n}}var ab=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,ob=`uniform sampler2D shadow_pass;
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
}`,lb=[new E(1,0,0),new E(-1,0,0),new E(0,1,0),new E(0,-1,0),new E(0,0,1),new E(0,0,-1)],cb=[new E(0,-1,0),new E(0,-1,0),new E(0,0,1),new E(0,0,-1),new E(0,-1,0),new E(0,-1,0)],Ap=new nt,Ta=new E,Cu=new E;function hb(i,e,t){let n=new Zi,s=new Le,r=new Le,a=new _t,o=new or,l=new tl,c={},h=t.maxTextureSize,u={[ts]:hn,[hn]:ts,[St]:St},d=new Ot({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Le},radius:{value:4}},vertexShader:ab,fragmentShader:ob}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let m=new ut;m.setAttribute("position",new Ve(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let y=new at(m,d),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ys;let g=this.type;this.render=function(S,x,M){if(p.enabled===!1||p.autoUpdate===!1&&p.needsUpdate===!1||S.length===0)return;this.type===gf&&(je("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ys);let I=i.getRenderTarget(),C=i.getActiveCubeFace(),N=i.getActiveMipmapLevel(),k=i.state;k.setBlending(Gi),k.buffers.depth.getReversed()===!0?k.buffers.color.setClear(0,0,0,0):k.buffers.color.setClear(1,1,1,1),k.buffers.depth.setTest(!0),k.setScissorTest(!1);let L=g!==this.type;L&&x.traverse(function(z){z.material&&(Array.isArray(z.material)?z.material.forEach(X=>X.needsUpdate=!0):z.material.needsUpdate=!0)});for(let z=0,X=S.length;z<X;z++){let K=S[z],Y=K.shadow;if(Y===void 0){je("WebGLShadowMap:",K,"has no shadow.");continue}if(Y.autoUpdate===!1&&Y.needsUpdate===!1)continue;s.copy(Y.mapSize);let ee=Y.getFrameExtents();s.multiply(ee),r.copy(Y.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/ee.x),s.x=r.x*ee.x,Y.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/ee.y),s.y=r.y*ee.y,Y.mapSize.y=r.y));let j=i.state.buffers.depth.getReversed();if(Y.camera._reversedDepth=j,Y.map===null||L===!0){if(Y.map!==null&&(Y.map.depthTexture!==null&&(Y.map.depthTexture.dispose(),Y.map.depthTexture=null),Y.map.dispose()),this.type===ur){if(K.isPointLight){je("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}Y.map=new _n(s.x,s.y,{format:is,type:ni,minFilter:Ut,magFilter:Ut,generateMipmaps:!1}),Y.map.texture.name=K.name+".shadowMap",Y.map.depthTexture=new zi(s.x,s.y,bn),Y.map.depthTexture.name=K.name+".shadowMapDepth",Y.map.depthTexture.format=vi,Y.map.depthTexture.compareFunction=null,Y.map.depthTexture.minFilter=Ct,Y.map.depthTexture.magFilter=Ct}else K.isPointLight?(Y.map=new Ra(s.x),Y.map.depthTexture=new Qr(s.x,ti)):(Y.map=new _n(s.x,s.y),Y.map.depthTexture=new zi(s.x,s.y,ti)),Y.map.depthTexture.name=K.name+".shadowMap",Y.map.depthTexture.format=vi,this.type===ys?(Y.map.depthTexture.compareFunction=j?du:uu,Y.map.depthTexture.minFilter=Ut,Y.map.depthTexture.magFilter=Ut):(Y.map.depthTexture.compareFunction=null,Y.map.depthTexture.minFilter=Ct,Y.map.depthTexture.magFilter=Ct);Y.camera.updateProjectionMatrix()}Y.map.isWebGLCubeRenderTarget!==!0&&(Y.map.width!==s.x||Y.map.height!==s.y)&&Y.map.setSize(s.x,s.y);let F=Y.map.isWebGLCubeRenderTarget?6:Y.getViewportCount();K.isPointLight!==!0&&Y.updateMatrices(K,M);let U=(Y.camera.layers.mask&4294967294)!==0?Y.camera.layers:M.layers;for(let O=0;O<F;O++){let re=Y.getCamera(O);if(K.isPointLight){let W=Y.camera,oe=Y.matrix,me=K.distance||W.far;me!==W.far&&(W.far=me,W.updateProjectionMatrix()),Ta.setFromMatrixPosition(K.matrixWorld),W.position.copy(Ta),Cu.copy(W.position),Cu.add(lb[O]),W.up.copy(cb[O]),W.lookAt(Cu),W.updateMatrixWorld(),oe.makeTranslation(-Ta.x,-Ta.y,-Ta.z),Ap.multiplyMatrices(W.projectionMatrix,W.matrixWorldInverse),Y._frustum.setFromProjectionMatrix(Ap,W.coordinateSystem,W.reversedDepth)}if(Y.map.isWebGLCubeRenderTarget)i.setRenderTarget(Y.map,O),i.clear();else{O===0&&(i.setRenderTarget(Y.map),i.clear());let W=Y.getViewport(O);a.set(r.x*W.x,r.y*W.y,r.x*W.z,r.y*W.w),k.viewport(a)}n=Y.getFrustum(O),b(x,M,re,K,U,this.type)}Y.isPointLightShadow!==!0&&this.type===ur&&v(Y,M),Y.needsUpdate=!1}g=this.type,p.needsUpdate=!1,i.setRenderTarget(I,C,N)};function v(S,x){let M=e.update(y);d.defines.VSM_SAMPLES!==S.blurSamples&&(d.defines.VSM_SAMPLES=S.blurSamples,f.defines.VSM_SAMPLES=S.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),S.mapPass===null?S.mapPass=new _n(s.x,s.y,{format:is,type:ni}):(S.mapPass.width!==S.map.width||S.mapPass.height!==S.map.height)&&S.mapPass.setSize(S.map.width,S.map.height),d.uniforms.shadow_pass.value=S.map.depthTexture,d.uniforms.resolution.value.set(S.map.width,S.map.height),d.uniforms.radius.value=S.radius,i.setRenderTarget(S.mapPass),i.clear(),i.renderBufferDirect(x,null,M,d,y,null),f.uniforms.shadow_pass.value=S.mapPass.texture,f.uniforms.resolution.value.set(S.map.width,S.map.height),f.uniforms.radius.value=S.radius,i.setRenderTarget(S.map),i.clear(),i.renderBufferDirect(x,null,M,f,y,null)}function _(S,x,M,I){let C=null,N=M.isPointLight===!0?S.customDistanceMaterial:S.customDepthMaterial;if(N!==void 0)C=N;else if(C=M.isPointLight===!0?l:o,i.localClippingEnabled&&x.clipShadows===!0&&Array.isArray(x.clippingPlanes)&&x.clippingPlanes.length!==0||x.displacementMap&&x.displacementScale!==0||x.alphaMap&&x.alphaTest>0||x.map&&x.alphaTest>0||x.alphaToCoverage===!0){let k=C.uuid,L=x.uuid,z=c[k];z===void 0&&(z={},c[k]=z);let X=z[L];X===void 0&&(X=C.clone(),z[L]=X,x.addEventListener("dispose",T)),C=X}if(C.visible=x.visible,C.wireframe=x.wireframe,I===ur?C.side=x.shadowSide!==null?x.shadowSide:x.side:C.side=x.shadowSide!==null?x.shadowSide:u[x.side],C.alphaMap=x.alphaMap,C.alphaTest=x.alphaToCoverage===!0?.5:x.alphaTest,C.map=x.map,C.clipShadows=x.clipShadows,C.clippingPlanes=x.clippingPlanes,C.clipIntersection=x.clipIntersection,C.displacementMap=x.displacementMap,C.displacementScale=x.displacementScale,C.displacementBias=x.displacementBias,C.wireframeLinewidth=x.wireframeLinewidth,C.linewidth=x.linewidth,M.isPointLight===!0&&C.isMeshDistanceMaterial===!0){let k=i.properties.get(C);k.light=M}return C}function b(S,x,M,I,C,N){if(S.visible===!1)return;if(S.layers.test(C)&&(S.isMesh||S.isLine||S.isPoints)&&(S.castShadow||S.receiveShadow&&N===ur)&&(!S.frustumCulled||S.intersectsFrustum(n))){S.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,S.matrixWorld);let z=e.update(S),X=S.material;if(Array.isArray(X)){let K=z.groups;for(let Y=0,ee=K.length;Y<ee;Y++){let j=K[Y],F=X[j.materialIndex];if(F&&F.visible){let U=_(S,F,I,N);S.onBeforeShadow(i,S,x,M,z,U,j),i.renderBufferDirect(M,null,z,U,S,j),S.onAfterShadow(i,S,x,M,z,U,j)}}}else if(X.visible){let K=_(S,X,I,N);S.onBeforeShadow(i,S,x,M,z,K,null),i.renderBufferDirect(M,null,z,K,S,null),S.onAfterShadow(i,S,x,M,z,K,null)}}let L=S.children;for(let z=0,X=L.length;z<X;z++)b(L[z],x,M,I,C,N)}function T(S){S.target.removeEventListener("dispose",T);for(let M in c){let I=c[M],C=S.target.uuid;C in I&&(I[C].dispose(),delete I[C])}}}function ub(i,e){function t(){let R=!1,J=new _t,ce=null,de=new _t(0,0,0,0);return{setMask:function(ye){ce!==ye&&!R&&(i.colorMask(ye,ye,ye,ye),ce=ye)},setLocked:function(ye){R=ye},setClear:function(ye,Me,He,he,st){st===!0&&(ye*=he,Me*=he,He*=he),J.set(ye,Me,He,he),de.equals(J)===!1&&(i.clearColor(ye,Me,He,he),de.copy(J))},reset:function(){R=!1,ce=null,de.set(-1,0,0,0)}}}function n(){let R=!1,J=!1,ce=null,de=null,ye=null;return{setReversed:function(Me){if(J!==Me){let He=e.get("EXT_clip_control");Me?He.clipControlEXT(He.LOWER_LEFT_EXT,He.ZERO_TO_ONE_EXT):He.clipControlEXT(He.LOWER_LEFT_EXT,He.NEGATIVE_ONE_TO_ONE_EXT),J=Me;let he=ye;ye=null,this.setClear(he)}},getReversed:function(){return J},setTest:function(Me){Me?fe(i.DEPTH_TEST):Ge(i.DEPTH_TEST)},setMask:function(Me){ce!==Me&&!R&&(i.depthMask(Me),ce=Me)},setFunc:function(Me){if(J&&(Me=Jf[Me]),de!==Me){switch(Me){case Lo:i.depthFunc(i.NEVER);break;case Do:i.depthFunc(i.ALWAYS);break;case No:i.depthFunc(i.LESS);break;case Ks:i.depthFunc(i.LEQUAL);break;case Fo:i.depthFunc(i.EQUAL);break;case Uo:i.depthFunc(i.GEQUAL);break;case Oo:i.depthFunc(i.GREATER);break;case ko:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}de=Me}},setLocked:function(Me){R=Me},setClear:function(Me){ye!==Me&&(ye=Me,J&&(Me=1-Me),i.clearDepth(Me))},reset:function(){R=!1,ce=null,de=null,ye=null,J=!1}}}function s(){let R=!1,J=null,ce=null,de=null,ye=null,Me=null,He=null,he=null,st=null;return{setTest:function(Oe){R||(Oe?fe(i.STENCIL_TEST):Ge(i.STENCIL_TEST))},setMask:function(Oe){J!==Oe&&!R&&(i.stencilMask(Oe),J=Oe)},setFunc:function(Oe,Se,et){(ce!==Oe||de!==Se||ye!==et)&&(i.stencilFunc(Oe,Se,et),ce=Oe,de=Se,ye=et)},setOp:function(Oe,Se,et){(Me!==Oe||He!==Se||he!==et)&&(i.stencilOp(Oe,Se,et),Me=Oe,He=Se,he=et)},setLocked:function(Oe){R=Oe},setClear:function(Oe){st!==Oe&&(i.clearStencil(Oe),st=Oe)},reset:function(){R=!1,J=null,ce=null,de=null,ye=null,Me=null,He=null,he=null,st=null}}}let r=new t,a=new n,o=new s,l={},c=new WeakMap,h={},u={},d={},f=new WeakMap,m=[],y=null,p=!1,g=null,v=null,_=null,b=null,T=null,S=null,x=null,M=new We(0,0,0),I=0,C=!1,N=null,k=null,L=null,z=null,X=null,K=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),Y=!1,ee=0,j=i.getParameter(i.VERSION);j.indexOf("WebGL")!==-1?(ee=parseFloat(/^WebGL (\d)/.exec(j)[1]),Y=ee>=1):j.indexOf("OpenGL ES")!==-1&&(ee=parseFloat(/^OpenGL ES (\d)/.exec(j)[1]),Y=ee>=2);let F=null,U={},O=i.getParameter(i.SCISSOR_BOX),re=i.getParameter(i.VIEWPORT),W=new _t().fromArray(O),oe=new _t().fromArray(re);function me(R,J,ce,de){let ye=new Uint8Array(4),Me=i.createTexture();i.bindTexture(R,Me),i.texParameteri(R,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(R,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let He=0;He<ce;He++)R===i.TEXTURE_3D||R===i.TEXTURE_2D_ARRAY?i.texImage3D(J,0,i.RGBA,1,1,de,0,i.RGBA,i.UNSIGNED_BYTE,ye):i.texImage2D(J+He,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,ye);return Me}let Te={};Te[i.TEXTURE_2D]=me(i.TEXTURE_2D,i.TEXTURE_2D,1),Te[i.TEXTURE_CUBE_MAP]=me(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),Te[i.TEXTURE_2D_ARRAY]=me(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),Te[i.TEXTURE_3D]=me(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),fe(i.DEPTH_TEST),a.setFunc(Ks),bt(!1),An(Wh),fe(i.CULL_FACE),gt(Gi);function fe(R){h[R]!==!0&&(i.enable(R),h[R]=!0)}function Ge(R){h[R]!==!1&&(i.disable(R),h[R]=!1)}function pt(R,J){return R===i.FRAMEBUFFER?d[i.DRAW_FRAMEBUFFER]===J&&d[i.READ_FRAMEBUFFER]===J?!1:(i.bindFramebuffer(i.FRAMEBUFFER,J),d[i.DRAW_FRAMEBUFFER]=J,d[i.READ_FRAMEBUFFER]=J,!0):d[R]===J?!1:(i.bindFramebuffer(R,J),d[R]=J,!0)}function ze(R){return R===i.FRAMEBUFFER&&(R=i.DRAW_FRAMEBUFFER),d[R]||null}function rt(R,J){let ce=m,de=!1;if(R){ce=f.get(J),ce===void 0&&(ce=[],f.set(J,ce));let ye=R.textures;if(ce.length!==ye.length||ce[0]!==i.COLOR_ATTACHMENT0){for(let Me=0,He=ye.length;Me<He;Me++)ce[Me]=i.COLOR_ATTACHMENT0+Me;ce.length=ye.length,de=!0}}else ce[0]!==i.BACK&&(ce[0]=i.BACK,de=!0);de&&i.drawBuffers(ce)}function wt(R){return y!==R?(i.useProgram(R),y=R,!0):!1}let it={[bs]:i.FUNC_ADD,[vf]:i.FUNC_SUBTRACT,[yf]:i.FUNC_REVERSE_SUBTRACT};it[_f]=i.MIN,it[bf]=i.MAX;let Pt={[Mf]:i.ZERO,[Sf]:i.ONE,[wf]:i.SRC_COLOR,[Yh]:i.SRC_ALPHA,[Pf]:i.SRC_ALPHA_SATURATE,[Rf]:i.DST_COLOR,[Tf]:i.DST_ALPHA,[Af]:i.ONE_MINUS_SRC_COLOR,[$h]:i.ONE_MINUS_SRC_ALPHA,[Cf]:i.ONE_MINUS_DST_COLOR,[Ef]:i.ONE_MINUS_DST_ALPHA,[If]:i.CONSTANT_COLOR,[Lf]:i.ONE_MINUS_CONSTANT_COLOR,[Df]:i.CONSTANT_ALPHA,[Nf]:i.ONE_MINUS_CONSTANT_ALPHA};function gt(R,J,ce,de,ye,Me,He,he,st,Oe){if(R===Gi){p===!0&&(Ge(i.BLEND),p=!1);return}if(p===!1&&(fe(i.BLEND),p=!0),R!==xf){if(R!==g||Oe!==C){if((v!==bs||T!==bs)&&(i.blendEquation(i.FUNC_ADD),v=bs,T=bs),Oe)switch(R){case dr:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case _s:i.blendFunc(i.ONE,i.ONE);break;case Xh:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case qh:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:Ke("WebGLState: Invalid blending: ",R);break}else switch(R){case dr:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case _s:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case Xh:Ke("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case qh:Ke("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Ke("WebGLState: Invalid blending: ",R);break}_=null,b=null,S=null,x=null,M.set(0,0,0),I=0,g=R,C=Oe}return}ye=ye||J,Me=Me||ce,He=He||de,(J!==v||ye!==T)&&(i.blendEquationSeparate(it[J],it[ye]),v=J,T=ye),(ce!==_||de!==b||Me!==S||He!==x)&&(i.blendFuncSeparate(Pt[ce],Pt[de],Pt[Me],Pt[He]),_=ce,b=de,S=Me,x=He),(he.equals(M)===!1||st!==I)&&(i.blendColor(he.r,he.g,he.b,st),M.copy(he),I=st),g=R,C=!1}function wn(R,J){R.side===St?Ge(i.CULL_FACE):fe(i.CULL_FACE);let ce=R.side===hn;J&&(ce=!ce),bt(ce),R.blending===dr&&R.transparent===!1?gt(Gi):gt(R.blending,R.blendEquation,R.blendSrc,R.blendDst,R.blendEquationAlpha,R.blendSrcAlpha,R.blendDstAlpha,R.blendColor,R.blendAlpha,R.premultipliedAlpha),a.setFunc(R.depthFunc),a.setTest(R.depthTest),a.setMask(R.depthWrite),r.setMask(R.colorWrite);let de=R.stencilWrite;o.setTest(de),de&&(o.setMask(R.stencilWriteMask),o.setFunc(R.stencilFunc,R.stencilRef,R.stencilFuncMask),o.setOp(R.stencilFail,R.stencilZFail,R.stencilZPass)),Nt(R.polygonOffset,R.polygonOffsetFactor,R.polygonOffsetUnits),R.alphaToCoverage===!0?fe(i.SAMPLE_ALPHA_TO_COVERAGE):Ge(i.SAMPLE_ALPHA_TO_COVERAGE)}function bt(R){N!==R&&(R?i.frontFace(i.CW):i.frontFace(i.CCW),N=R)}function An(R){R!==pf?(fe(i.CULL_FACE),R!==k&&(R===Wh?i.cullFace(i.BACK):R===mf?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):Ge(i.CULL_FACE),k=R}function Xt(R){R!==L&&(Y&&i.lineWidth(R),L=R)}function Nt(R,J,ce){R?(fe(i.POLYGON_OFFSET_FILL),(z!==J||X!==ce)&&(z=J,X=ce,a.getReversed()&&(J=-J,ce=-ce),i.polygonOffset(J,ce))):Ge(i.POLYGON_OFFSET_FILL)}function qt(R){R?fe(i.SCISSOR_TEST):Ge(i.SCISSOR_TEST)}function vn(R){R===void 0&&(R=i.TEXTURE0+K-1),F!==R&&(i.activeTexture(R),F=R)}function H(R,J,ce){ce===void 0&&(F===null?ce=i.TEXTURE0+K-1:ce=F);let de=U[ce];de===void 0&&(de={type:void 0,texture:void 0},U[ce]=de),(de.type!==R||de.texture!==J)&&(F!==ce&&(i.activeTexture(ce),F=ce),i.bindTexture(R,J||Te[R]),de.type=R,de.texture=J)}function Tt(){let R=U[F];R!==void 0&&R.type!==void 0&&(i.bindTexture(R.type,null),R.type=void 0,R.texture=void 0)}function xt(){try{i.compressedTexImage2D(...arguments)}catch(R){Ke("WebGLState:",R)}}function yt(){try{i.compressedTexImage3D(...arguments)}catch(R){Ke("WebGLState:",R)}}function xe(){try{i.texSubImage2D(...arguments)}catch(R){Ke("WebGLState:",R)}}function Ft(){try{i.texSubImage3D(...arguments)}catch(R){Ke("WebGLState:",R)}}function Ye(){try{i.compressedTexSubImage2D(...arguments)}catch(R){Ke("WebGLState:",R)}}function Qe(){try{i.compressedTexSubImage3D(...arguments)}catch(R){Ke("WebGLState:",R)}}function P(){try{i.texStorage2D(...arguments)}catch(R){Ke("WebGLState:",R)}}function w(){try{i.texStorage3D(...arguments)}catch(R){Ke("WebGLState:",R)}}function q(){try{i.texImage2D(...arguments)}catch(R){Ke("WebGLState:",R)}}function le(){try{i.texImage3D(...arguments)}catch(R){Ke("WebGLState:",R)}}function se(R){return u[R]!==void 0?u[R]:i.getParameter(R)}function ge(R,J){u[R]!==J&&(i.pixelStorei(R,J),u[R]=J)}function pe(R){W.equals(R)===!1&&(i.scissor(R.x,R.y,R.z,R.w),W.copy(R))}function ne(R){oe.equals(R)===!1&&(i.viewport(R.x,R.y,R.z,R.w),oe.copy(R))}function ie(R,J){let ce=c.get(J);ce===void 0&&(ce=new WeakMap,c.set(J,ce));let de=ce.get(R);de===void 0&&(de=i.getUniformBlockIndex(J,R.name),i.uniformBlockBinding(J,de,de),ce.set(R,de))}function ve(R,J,ce){let ye=c.get(J).get(R);l[ye]!==ce&&(i.bindBufferBase(i.UNIFORM_BUFFER,ye,ce),l[ye]=ce)}function ae(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},u={},F=null,U={},d={},l={},f=new WeakMap,m=[],y=null,p=!1,g=null,v=null,_=null,b=null,T=null,S=null,x=null,M=new We(0,0,0),I=0,C=!1,N=null,k=null,L=null,z=null,X=null,W.set(0,0,i.canvas.width,i.canvas.height),oe.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:fe,disable:Ge,bindFramebuffer:pt,getBoundFramebuffer:ze,drawBuffers:rt,useProgram:wt,setBlending:gt,setMaterial:wn,setFlipSided:bt,setCullFace:An,setLineWidth:Xt,setPolygonOffset:Nt,setScissorTest:qt,activeTexture:vn,bindTexture:H,unbindTexture:Tt,compressedTexImage2D:xt,compressedTexImage3D:yt,texImage2D:q,texImage3D:le,pixelStorei:ge,getParameter:se,updateUBOMapping:ie,uniformBlockBinding:ve,texStorage2D:P,texStorage3D:w,texSubImage2D:xe,texSubImage3D:Ft,compressedTexSubImage2D:Ye,compressedTexSubImage3D:Qe,scissor:pe,viewport:ne,reset:ae}}function db(i,e,t,n,s,r,a){let o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Le,h=new WeakMap,u=new Set,d,f=new WeakMap,m=new Set,y=new FinalizationRegistry(P=>m.delete(P)),p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(P,w){return p?new OffscreenCanvas(P,w):Qs("canvas")}function v(P,w,q){let le=1,se=Qe(P);if((se.width>q||se.height>q)&&(le=q/Math.max(se.width,se.height)),le<1)if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let ge=Math.floor(le*se.width),pe=Math.floor(le*se.height);d===void 0&&(d=g(ge,pe));let ne=w?g(ge,pe):d;return ne.width=ge,ne.height=pe,ne.getContext("2d").drawImage(P,0,0,ge,pe),je("WebGLRenderer: Texture has been resized from ("+se.width+"x"+se.height+") to ("+ge+"x"+pe+")."),ne}else return"data"in P&&je("WebGLRenderer: Image in DataTexture is too big ("+se.width+"x"+se.height+")."),P;return P}function _(P){return P.type===bn&&(e.has("OES_texture_float_linear")===!1||e.has("EXT_color_buffer_float")===!1)?!1:P.generateMipmaps}function b(P){i.generateMipmap(P)}function T(P){return P.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?i.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function S(P,w,q,le,se,ge=!1){if(P!==null){if(i[P]!==void 0)return i[P];je("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let pe;le&&(pe=e.get("EXT_texture_norm16"),pe||je("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let ne=w;if(w===i.RED&&(q===i.FLOAT&&(ne=i.R32F),q===i.HALF_FLOAT&&(ne=i.R16F),q===i.UNSIGNED_BYTE&&(ne=i.R8),q===i.UNSIGNED_SHORT&&pe&&(ne=pe.R16_EXT),q===i.SHORT&&pe&&(ne=pe.R16_SNORM_EXT)),w===i.RED_INTEGER&&(q===i.UNSIGNED_BYTE&&(ne=i.R8UI),q===i.UNSIGNED_SHORT&&(ne=i.R16UI),q===i.UNSIGNED_INT&&(ne=i.R32UI),q===i.BYTE&&(ne=i.R8I),q===i.SHORT&&(ne=i.R16I),q===i.INT&&(ne=i.R32I)),w===i.RG&&(q===i.FLOAT&&(ne=i.RG32F),q===i.HALF_FLOAT&&(ne=i.RG16F),q===i.UNSIGNED_BYTE&&(ne=i.RG8),q===i.UNSIGNED_SHORT&&pe&&(ne=pe.RG16_EXT),q===i.SHORT&&pe&&(ne=pe.RG16_SNORM_EXT)),w===i.RG_INTEGER&&(q===i.UNSIGNED_BYTE&&(ne=i.RG8UI),q===i.UNSIGNED_SHORT&&(ne=i.RG16UI),q===i.UNSIGNED_INT&&(ne=i.RG32UI),q===i.BYTE&&(ne=i.RG8I),q===i.SHORT&&(ne=i.RG16I),q===i.INT&&(ne=i.RG32I)),w===i.RGB_INTEGER&&(q===i.UNSIGNED_BYTE&&(ne=i.RGB8UI),q===i.UNSIGNED_SHORT&&(ne=i.RGB16UI),q===i.UNSIGNED_INT&&(ne=i.RGB32UI),q===i.BYTE&&(ne=i.RGB8I),q===i.SHORT&&(ne=i.RGB16I),q===i.INT&&(ne=i.RGB32I)),w===i.RGBA_INTEGER&&(q===i.UNSIGNED_BYTE&&(ne=i.RGBA8UI),q===i.UNSIGNED_SHORT&&(ne=i.RGBA16UI),q===i.UNSIGNED_INT&&(ne=i.RGBA32UI),q===i.BYTE&&(ne=i.RGBA8I),q===i.SHORT&&(ne=i.RGBA16I),q===i.INT&&(ne=i.RGBA32I)),w===i.RGB&&(q===i.UNSIGNED_SHORT&&pe&&(ne=pe.RGB16_EXT),q===i.SHORT&&pe&&(ne=pe.RGB16_SNORM_EXT),q===i.UNSIGNED_INT_5_9_9_9_REV&&(ne=i.RGB9_E5),q===i.UNSIGNED_INT_10F_11F_11F_REV&&(ne=i.R11F_G11F_B10F)),w===i.RGBA){let ie=ge?Xr:ct.getTransfer(se);q===i.FLOAT&&(ne=i.RGBA32F),q===i.HALF_FLOAT&&(ne=i.RGBA16F),q===i.UNSIGNED_BYTE&&(ne=ie===vt?i.SRGB8_ALPHA8:i.RGBA8),q===i.UNSIGNED_SHORT&&pe&&(ne=pe.RGBA16_EXT),q===i.SHORT&&pe&&(ne=pe.RGBA16_SNORM_EXT),q===i.UNSIGNED_SHORT_4_4_4_4&&(ne=i.RGBA4),q===i.UNSIGNED_SHORT_5_5_5_1&&(ne=i.RGB5_A1)}return(ne===i.R16F||ne===i.R32F||ne===i.RG16F||ne===i.RG32F||ne===i.RGBA16F||ne===i.RGBA32F)&&e.get("EXT_color_buffer_float"),ne}function x(P,w){let q;return P?w===null||w===ti||w===Ms?q=i.DEPTH24_STENCIL8:w===bn?q=i.DEPTH32F_STENCIL8:w===fr&&(q=i.DEPTH24_STENCIL8,je("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):w===null||w===ti||w===Ms?q=i.DEPTH_COMPONENT24:w===bn?q=i.DEPTH_COMPONENT32F:w===fr&&(q=i.DEPTH_COMPONENT16),q}function M(P,w){return _(P)===!0||P.isFramebufferTexture&&P.minFilter!==Ct&&P.minFilter!==Ut?Math.log2(Math.max(w.width,w.height))+1:P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?w.mipmaps.length:1}function I(P){let w=new WeakRef(P);n.get(P).__ref=w,m.add(w),y.register(P,w,w)}function C(P){let w=n.get(P).__ref;w!==void 0&&(m.delete(w),y.unregister(w))}function N(P){L(P.target)}function k(P){z(P.target)}function L(P){P.removeEventListener("dispose",N),C(P),K(P),P.isVideoTexture&&h.delete(P),P.isHTMLTexture&&u.delete(P)}function z(P){P.removeEventListener("dispose",k),C(P),ee(P)}function X(){for(let P of m){let w=P.deref();w!==void 0&&(w.isRenderTarget===!0?z(w):L(w))}m.clear(),u.clear()}function K(P){let w=n.get(P);if(w.__webglInit===void 0)return;let q=P.source,le=f.get(q);if(le){let se=le[w.__cacheKey];se.usedTimes--,se.usedTimes===0&&Y(P),Object.keys(le).length===0&&f.delete(q)}n.remove(P)}function Y(P){let w=n.get(P);i.deleteTexture(w.__webglTexture);let q=P.source,le=f.get(q);delete le[w.__cacheKey],a.memory.textures--}function ee(P){let w=n.get(P);w.__depthDisposeCallback&&w.__depthDisposeCallback();let q=P.depthTexture;if(q&&q.renderTarget===P&&L(q),P.isWebGLCubeRenderTarget)for(let se=0;se<6;se++){if(Array.isArray(w.__webglFramebuffer[se]))for(let ge=0;ge<w.__webglFramebuffer[se].length;ge++)i.deleteFramebuffer(w.__webglFramebuffer[se][ge]);else i.deleteFramebuffer(w.__webglFramebuffer[se]);w.__webglDepthbuffer&&i.deleteRenderbuffer(w.__webglDepthbuffer[se])}else{if(Array.isArray(w.__webglFramebuffer))for(let se=0;se<w.__webglFramebuffer.length;se++)i.deleteFramebuffer(w.__webglFramebuffer[se]);else i.deleteFramebuffer(w.__webglFramebuffer);if(w.__webglDepthbuffer&&i.deleteRenderbuffer(w.__webglDepthbuffer),w.__webglMultisampledFramebuffer&&i.deleteFramebuffer(w.__webglMultisampledFramebuffer),w.__webglColorRenderbuffer)for(let se=0;se<w.__webglColorRenderbuffer.length;se++)w.__webglColorRenderbuffer[se]&&i.deleteRenderbuffer(w.__webglColorRenderbuffer[se]);w.__webglDepthRenderbuffer&&i.deleteRenderbuffer(w.__webglDepthRenderbuffer)}let le=P.textures;for(let se=0,ge=le.length;se<ge;se++){let pe=n.get(le[se]);pe.__webglTexture&&(i.deleteTexture(pe.__webglTexture),a.memory.textures--),n.remove(le[se])}n.remove(P)}let j=0;function F(){j=0}function U(){return j}function O(P){j=P}function re(){let P=j;return P>=s.maxTextures&&je("WebGLTextures: Trying to use "+(P+1)+" texture units while this GPU supports only "+s.maxTextures),j+=1,P}function W(P){let w=[];return w.push(P.wrapS),w.push(P.wrapT),w.push(P.wrapR||0),w.push(P.magFilter),w.push(P.minFilter),w.push(P.anisotropy),w.push(P.internalFormat),w.push(P.format),w.push(P.type),w.push(P.generateMipmaps),w.push(P.mipmapsAutoUpdate),w.push(P.premultiplyAlpha),w.push(P.flipY),w.push(P.unpackAlignment),w.push(P.colorSpace),w.join()}function oe(P,w){let q=n.get(P);if(P.isVideoTexture&&Ft(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&q.__version!==P.version){let le=P.image;if(le===null)je("WebGLRenderer: Texture marked for update but no image data found.");else if(le.complete===!1)je("WebGLRenderer: Texture marked for update but image is incomplete");else{gt(q,P,w);return}}else P.isExternalTexture&&(q.__webglTexture=P.sourceTexture?P.sourceTexture:null);t.bindTexture(i.TEXTURE_2D,q.__webglTexture,i.TEXTURE0+w)}function me(P,w){let q=n.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&q.__version!==P.version){gt(q,P,w);return}else P.isExternalTexture&&(q.__webglTexture=P.sourceTexture?P.sourceTexture:null);t.bindTexture(i.TEXTURE_2D_ARRAY,q.__webglTexture,i.TEXTURE0+w)}function Te(P,w){let q=n.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&q.__version!==P.version){gt(q,P,w);return}t.bindTexture(i.TEXTURE_3D,q.__webglTexture,i.TEXTURE0+w)}function fe(P,w){let q=n.get(P);if(P.version>0&&q.__version!==P.version){wn(q,P,w);return}t.bindTexture(i.TEXTURE_CUBE_MAP,q.__webglTexture,i.TEXTURE0+w)}let Ge={[Tn]:i.REPEAT,[Vn]:i.CLAMP_TO_EDGE,[Bo]:i.MIRRORED_REPEAT},pt={[Ct]:i.NEAREST,[gl]:i.NEAREST_MIPMAP_NEAREST,[iu]:i.NEAREST_MIPMAP_LINEAR,[Ut]:i.LINEAR,[Of]:i.LINEAR_MIPMAP_NEAREST,[pn]:i.LINEAR_MIPMAP_LINEAR},ze={[Vf]:i.NEVER,[fu]:i.ALWAYS,[Gf]:i.LESS,[uu]:i.LEQUAL,[Hf]:i.EQUAL,[du]:i.GEQUAL,[Wf]:i.GREATER,[Xf]:i.NOTEQUAL};function rt(P,w){let q=w.magFilter,le=w.minFilter;if(w.type===bn&&w.format!==vi&&w.format!==Si&&e.has("OES_texture_float_linear")===!1&&((q!==Ct||le!==Ct&&le!==gl)&&xi("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),q=Ct,le=le!==Ct&&le!==Ut&&w.mipmaps.length>0?gl:Ct),i.texParameteri(P,i.TEXTURE_WRAP_S,Ge[w.wrapS]),i.texParameteri(P,i.TEXTURE_WRAP_T,Ge[w.wrapT]),(P===i.TEXTURE_3D||P===i.TEXTURE_2D_ARRAY)&&i.texParameteri(P,i.TEXTURE_WRAP_R,Ge[w.wrapR]),i.texParameteri(P,i.TEXTURE_MAG_FILTER,pt[q]),i.texParameteri(P,i.TEXTURE_MIN_FILTER,pt[le]),w.compareFunction&&(i.texParameteri(P,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(P,i.TEXTURE_COMPARE_FUNC,ze[w.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(w.magFilter===Ct||w.minFilter!==iu&&w.minFilter!==pn||w.type===bn&&e.has("OES_texture_float_linear")===!1)return;if(w.anisotropy>1||n.get(w).__currentAnisotropy){let se=e.get("EXT_texture_filter_anisotropic");i.texParameterf(P,se.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(w.anisotropy,s.getMaxAnisotropy())),n.get(w).__currentAnisotropy=w.anisotropy}}}function wt(P,w){let q=!1;P.__webglInit===void 0&&(P.__webglInit=!0,w.addEventListener("dispose",N),I(w));let le=w.source,se=f.get(le);se===void 0&&(se={},f.set(le,se));let ge=W(w);if(ge!==P.__cacheKey){se[ge]===void 0&&(se[ge]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,q=!0),se[ge].usedTimes++;let pe=se[P.__cacheKey];pe!==void 0&&(se[P.__cacheKey].usedTimes--,pe.usedTimes===0&&Y(w)),P.__cacheKey=ge,P.__webglTexture=se[ge].texture}return q}function it(P,w,q){return Math.floor(Math.floor(P/q)/w)}function Pt(P,w,q,le){let ge=P.updateRanges;if(ge.length===0)t.texSubImage2D(i.TEXTURE_2D,0,0,0,w.width,w.height,q,le,w.data);else{ge.sort((ae,R)=>ae.start-R.start);let pe=0;for(let ae=1;ae<ge.length;ae++){let R=ge[pe],J=ge[ae],ce=R.start+R.count,de=it(J.start,w.width,4),ye=it(R.start,w.width,4);J.start<=ce+1&&de===ye&&it(J.start+J.count-1,w.width,4)===de?R.count=Math.max(R.count,J.start+J.count-R.start):(++pe,ge[pe]=J)}ge.length=pe+1;let ne=t.getParameter(i.UNPACK_ROW_LENGTH),ie=t.getParameter(i.UNPACK_SKIP_PIXELS),ve=t.getParameter(i.UNPACK_SKIP_ROWS);t.pixelStorei(i.UNPACK_ROW_LENGTH,w.width);for(let ae=0,R=ge.length;ae<R;ae++){let J=ge[ae],ce=Math.floor(J.start/4),de=Math.ceil(J.count/4),ye=ce%w.width,Me=Math.floor(ce/w.width),He=de,he=1;t.pixelStorei(i.UNPACK_SKIP_PIXELS,ye),t.pixelStorei(i.UNPACK_SKIP_ROWS,Me),t.texSubImage2D(i.TEXTURE_2D,0,ye,Me,He,he,q,le,w.data)}P.clearUpdateRanges(),t.pixelStorei(i.UNPACK_ROW_LENGTH,ne),t.pixelStorei(i.UNPACK_SKIP_PIXELS,ie),t.pixelStorei(i.UNPACK_SKIP_ROWS,ve)}}function gt(P,w,q){let le=i.TEXTURE_2D;(w.isDataArrayTexture||w.isCompressedArrayTexture)&&(le=i.TEXTURE_2D_ARRAY),w.isData3DTexture&&(le=i.TEXTURE_3D);let se=wt(P,w),ge=w.source;t.bindTexture(le,P.__webglTexture,i.TEXTURE0+q);let pe=n.get(ge);if(ge.version!==pe.__version||se===!0){if(t.activeTexture(i.TEXTURE0+q),(typeof ImageBitmap<"u"&&w.image instanceof ImageBitmap)===!1){let he=ct.getPrimaries(ct.workingColorSpace),st=w.colorSpace===ii?null:ct.getPrimaries(w.colorSpace),Oe=w.colorSpace===ii||he===st?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,w.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,Oe)}t.pixelStorei(i.UNPACK_ALIGNMENT,w.unpackAlignment);let ie=v(w.image,!1,s.maxTextureSize);ie=Ye(w,ie);let ve=r.convert(w.format,w.colorSpace),ae=r.convert(w.type),R=S(w.internalFormat,ve,ae,w.normalized,w.colorSpace,w.isVideoTexture);rt(le,w);let J,ce=w.mipmaps,de=w.isVideoTexture!==!0,ye=pe.__version===void 0||se===!0,Me=ge.dataReady,He=M(w,ie);if(w.isDepthTexture)R=x(w.format===Si,w.type),ye&&(de?t.texStorage2D(i.TEXTURE_2D,1,R,ie.width,ie.height):t.texImage2D(i.TEXTURE_2D,0,R,ie.width,ie.height,0,ve,ae,null));else if(w.isDataTexture)if(ce.length>0){de&&ye&&t.texStorage2D(i.TEXTURE_2D,He,R,ce[0].width,ce[0].height);for(let he=0,st=ce.length;he<st;he++)J=ce[he],de?Me&&t.texSubImage2D(i.TEXTURE_2D,he,0,0,J.width,J.height,ve,ae,J.data):t.texImage2D(i.TEXTURE_2D,he,R,J.width,J.height,0,ve,ae,J.data);w.generateMipmaps=!1}else de?(ye&&t.texStorage2D(i.TEXTURE_2D,He,R,ie.width,ie.height),Me&&Pt(w,ie,ve,ae)):t.texImage2D(i.TEXTURE_2D,0,R,ie.width,ie.height,0,ve,ae,ie.data);else if(w.isCompressedTexture)if(w.isCompressedArrayTexture){de&&ye&&t.texStorage3D(i.TEXTURE_2D_ARRAY,He,R,ce[0].width,ce[0].height,ie.depth);for(let he=0,st=ce.length;he<st;he++)if(J=ce[he],w.format!==Mn)if(ve!==null)if(de){if(Me)if(w.layerUpdates.size>0){let Oe=Mu(J.width,J.height,w.format,w.type);for(let Se of w.layerUpdates){let et=J.data.subarray(Se*Oe/J.data.BYTES_PER_ELEMENT,(Se+1)*Oe/J.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,he,0,0,Se,J.width,J.height,1,ve,et)}}else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,he,0,0,0,J.width,J.height,ie.depth,ve,J.data)}else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY,he,R,J.width,J.height,ie.depth,0,J.data,0,0);else je("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else de?Me&&t.texSubImage3D(i.TEXTURE_2D_ARRAY,he,0,0,0,J.width,J.height,ie.depth,ve,ae,J.data):t.texImage3D(i.TEXTURE_2D_ARRAY,he,R,J.width,J.height,ie.depth,0,ve,ae,J.data);w.layerUpdates.size>0&&w.clearLayerUpdates()}else{de&&ye&&t.texStorage2D(i.TEXTURE_2D,He,R,ce[0].width,ce[0].height);for(let he=0,st=ce.length;he<st;he++)J=ce[he],w.format!==Mn?ve!==null?de?Me&&t.compressedTexSubImage2D(i.TEXTURE_2D,he,0,0,J.width,J.height,ve,J.data):t.compressedTexImage2D(i.TEXTURE_2D,he,R,J.width,J.height,0,J.data):je("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):de?Me&&t.texSubImage2D(i.TEXTURE_2D,he,0,0,J.width,J.height,ve,ae,J.data):t.texImage2D(i.TEXTURE_2D,he,R,J.width,J.height,0,ve,ae,J.data)}else if(w.isDataArrayTexture)if(de){if(ye&&t.texStorage3D(i.TEXTURE_2D_ARRAY,He,R,ie.width,ie.height,ie.depth),Me)if(w.layerUpdates.size>0){let he=Mu(ie.width,ie.height,w.format,w.type);for(let st of w.layerUpdates){let Oe=ie.data.subarray(st*he/ie.data.BYTES_PER_ELEMENT,(st+1)*he/ie.data.BYTES_PER_ELEMENT);t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,st,ie.width,ie.height,1,ve,ae,Oe)}w.clearLayerUpdates()}else t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,ie.width,ie.height,ie.depth,ve,ae,ie.data)}else t.texImage3D(i.TEXTURE_2D_ARRAY,0,R,ie.width,ie.height,ie.depth,0,ve,ae,ie.data);else if(w.isData3DTexture)de?(ye&&t.texStorage3D(i.TEXTURE_3D,He,R,ie.width,ie.height,ie.depth),Me&&t.texSubImage3D(i.TEXTURE_3D,0,0,0,0,ie.width,ie.height,ie.depth,ve,ae,ie.data)):t.texImage3D(i.TEXTURE_3D,0,R,ie.width,ie.height,ie.depth,0,ve,ae,ie.data);else if(w.isFramebufferTexture){if(ye)if(de)t.texStorage2D(i.TEXTURE_2D,He,R,ie.width,ie.height);else{let he=ie.width,st=ie.height;for(let Oe=0;Oe<He;Oe++)t.texImage2D(i.TEXTURE_2D,Oe,R,he,st,0,ve,ae,null),he>>=1,st>>=1}}else if(w.isHTMLTexture){if(typeof i.texElementSubImage2D=="function"){let he=i.canvas;if(he.getAttribute("content")!=="drawable"&&he.setAttribute("content","drawable"),ie.hasAttribute("drawable")||ie.setAttribute("drawable",""),ie.parentNode!==he){he.appendChild(ie),u.add(w),he.onpaint=et=>{let It=et.changedElements;for(let on of u)It.includes(on.image)&&(on.needsUpdate=!0)},he.requestPaint();return}let st;try{st=he.getElementImageDefaultSize(ie)}catch(et){if(et.name!=="InvalidStateError")throw et;he.requestPaint();return}let Oe=Math.ceil(st.width),Se=Math.ceil(st.height);if(Oe===0||Se===0)return;(ye||P.__width!==Oe||P.__height!==Se)&&(t.texImage2D(i.TEXTURE_2D,0,i.RGBA8,Oe,Se,0,i.RGBA,i.UNSIGNED_BYTE,null),P.__width=Oe,P.__height=Se),i.texElementSubImage2D(i.TEXTURE_2D,0,0,0,ie,{width:Oe,height:Se}),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(ce.length>0){if(de&&ye){let he=Qe(ce[0]);t.texStorage2D(i.TEXTURE_2D,He,R,he.width,he.height)}for(let he=0,st=ce.length;he<st;he++)J=ce[he],de?Me&&t.texSubImage2D(i.TEXTURE_2D,he,0,0,ve,ae,J):t.texImage2D(i.TEXTURE_2D,he,R,ve,ae,J);w.generateMipmaps=!1}else if(de){if(ye){let he=Qe(ie);t.texStorage2D(i.TEXTURE_2D,He,R,he.width,he.height)}Me&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,ve,ae,ie)}else t.texImage2D(i.TEXTURE_2D,0,R,ve,ae,ie);_(w)&&w.mipmapsAutoUpdate===!0&&b(le),pe.__version=ge.version,w.onUpdate&&w.onUpdate(w)}P.__version=w.version}function wn(P,w,q){if(w.image.length!==6)return;let le=wt(P,w),se=w.source;t.bindTexture(i.TEXTURE_CUBE_MAP,P.__webglTexture,i.TEXTURE0+q);let ge=n.get(se);if(se.version!==ge.__version||le===!0){t.activeTexture(i.TEXTURE0+q);let pe=ct.getPrimaries(ct.workingColorSpace),ne=w.colorSpace===ii?null:ct.getPrimaries(w.colorSpace),ie=w.colorSpace===ii||pe===ne?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,w.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),t.pixelStorei(i.UNPACK_ALIGNMENT,w.unpackAlignment),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,ie);let ve=w.isCompressedTexture||w.image[0].isCompressedTexture,ae=w.image[0]&&w.image[0].isDataTexture,R=[];for(let Se=0;Se<6;Se++)!ve&&!ae?R[Se]=v(w.image[Se],!0,s.maxCubemapSize):R[Se]=ae?w.image[Se].image:w.image[Se],R[Se]=Ye(w,R[Se]);let J=R[0],ce=r.convert(w.format,w.colorSpace),de=r.convert(w.type),ye=S(w.internalFormat,ce,de,w.normalized,w.colorSpace),Me=w.isVideoTexture!==!0,He=ge.__version===void 0||le===!0,he=se.dataReady,st=M(w,J);rt(i.TEXTURE_CUBE_MAP,w);let Oe;if(w.isDepthTexture){if(ye=x(w.format===Si,w.type),He)if(Me)t.texStorage2D(i.TEXTURE_CUBE_MAP,1,ye,J.width,J.height);else for(let Se=0;Se<6;Se++)t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,0,ye,J.width,J.height,0,ce,de,null)}else if(ve){Me&&He&&t.texStorage2D(i.TEXTURE_CUBE_MAP,st,ye,J.width,J.height);for(let Se=0;Se<6;Se++){Oe=R[Se].mipmaps;for(let et=0;et<Oe.length;et++){let It=Oe[et];w.format!==Mn?ce!==null?Me?he&&t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et,0,0,It.width,It.height,ce,It.data):t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et,ye,It.width,It.height,0,It.data):je("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Me?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et,0,0,It.width,It.height,ce,de,It.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et,ye,It.width,It.height,0,ce,de,It.data)}}}else{if(Oe=w.mipmaps,Me&&He){Oe.length>0&&st++;let Se=Qe(R[0]);t.texStorage2D(i.TEXTURE_CUBE_MAP,st,ye,Se.width,Se.height)}for(let Se=0;Se<6;Se++)if(ae){Me?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,0,0,0,R[Se].width,R[Se].height,ce,de,R[Se].data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,0,ye,R[Se].width,R[Se].height,0,ce,de,R[Se].data);for(let et=0;et<Oe.length;et++){let on=Oe[et].image[Se].image;Me?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et+1,0,0,on.width,on.height,ce,de,on.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et+1,ye,on.width,on.height,0,ce,de,on.data)}}else{Me?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,0,0,0,ce,de,R[Se]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,0,ye,ce,de,R[Se]);for(let et=0;et<Oe.length;et++){let It=Oe[et];Me?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et+1,0,0,ce,de,It.image[Se]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Se,et+1,ye,ce,de,It.image[Se])}}}_(w)&&w.mipmapsAutoUpdate===!0&&b(i.TEXTURE_CUBE_MAP),ge.__version=se.version,w.onUpdate&&w.onUpdate(w)}P.__version=w.version}function bt(P,w,q,le,se,ge){let pe=r.convert(q.format,q.colorSpace),ne=r.convert(q.type),ie=S(q.internalFormat,pe,ne,q.normalized,q.colorSpace),ve=n.get(w),ae=n.get(q);if(ae.__renderTarget=w,!ve.__hasExternalTextures){let R=Math.max(1,w.width>>ge),J=Math.max(1,w.height>>ge);se===i.TEXTURE_3D||se===i.TEXTURE_2D_ARRAY?t.texImage3D(se,ge,ie,R,J,w.depth,0,pe,ne,null):t.texImage2D(se,ge,ie,R,J,0,pe,ne,null)}t.bindFramebuffer(i.FRAMEBUFFER,P),xe(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,le,se,ae.__webglTexture,0,yt(w)):(se===i.TEXTURE_2D||se>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&se<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,le,se,ae.__webglTexture,ge),t.bindFramebuffer(i.FRAMEBUFFER,null)}function An(P,w,q){if(i.bindRenderbuffer(i.RENDERBUFFER,P),w.depthBuffer){let le=w.depthTexture,se=le&&le.isDepthTexture?le.type:null,ge=x(w.stencilBuffer,se),pe=w.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;xe(w)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,yt(w),ge,w.width,w.height):q?i.renderbufferStorageMultisample(i.RENDERBUFFER,yt(w),ge,w.width,w.height):i.renderbufferStorage(i.RENDERBUFFER,ge,w.width,w.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,pe,i.RENDERBUFFER,P)}else{let le=w.textures;for(let se=0;se<le.length;se++){let ge=le[se],pe=r.convert(ge.format,ge.colorSpace),ne=r.convert(ge.type),ie=S(ge.internalFormat,pe,ne,ge.normalized,ge.colorSpace);xe(w)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,yt(w),ie,w.width,w.height):q?i.renderbufferStorageMultisample(i.RENDERBUFFER,yt(w),ie,w.width,w.height):i.renderbufferStorage(i.RENDERBUFFER,ie,w.width,w.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Xt(P,w,q){let le=w.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(i.FRAMEBUFFER,P),!(w.depthTexture&&w.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let se=n.get(w.depthTexture);se.__renderTarget=w;let ge=le?w.depthTexture.image[0]:w.depthTexture.image;(!se.__webglTexture||ge.width!==w.width||ge.height!==w.height)&&(ge.width=w.width,ge.height=w.height,w.depthTexture.needsUpdate=!0),le?fe(w.depthTexture,0):oe(w.depthTexture,0);let pe=se.__webglTexture,ne=yt(w),ie=le?i.TEXTURE_CUBE_MAP_POSITIVE_X+q:i.TEXTURE_2D,ve=w.depthTexture.format===Si?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(w.depthTexture.format===vi)xe(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,ve,ie,pe,0,ne):i.framebufferTexture2D(i.FRAMEBUFFER,ve,ie,pe,0);else if(w.depthTexture.format===Si)xe(w)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,ve,ie,pe,0,ne):i.framebufferTexture2D(i.FRAMEBUFFER,ve,ie,pe,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Nt(P){let w=n.get(P),q=P.isWebGLCubeRenderTarget===!0;if(w.__boundDepthTexture!==P.depthTexture){let le=P.depthTexture;if(w.__depthDisposeCallback&&w.__depthDisposeCallback(),le){let se=()=>{delete w.__boundDepthTexture,delete w.__depthDisposeCallback,le.removeEventListener("dispose",se)};le.addEventListener("dispose",se),w.__depthDisposeCallback=se}w.__boundDepthTexture=le}if(P.depthTexture&&!w.__autoAllocateDepthBuffer)if(q)for(let le=0;le<6;le++)Xt(w.__webglFramebuffer[le],P,le);else P.texture.mipmaps.length>0?Xt(w.__webglFramebuffer[0],P,0):Xt(w.__webglFramebuffer,P,0);else if(q){w.__webglDepthbuffer=[];for(let le=0;le<6;le++)if(t.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer[le]),w.__webglDepthbuffer[le]===void 0)w.__webglDepthbuffer[le]=i.createRenderbuffer(),An(w.__webglDepthbuffer[le],P,!1);else{let se=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ge=w.__webglDepthbuffer[le];i.bindRenderbuffer(i.RENDERBUFFER,ge),i.framebufferRenderbuffer(i.FRAMEBUFFER,se,i.RENDERBUFFER,ge)}}else if(P.texture.mipmaps.length>0?t.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer[0]):t.bindFramebuffer(i.FRAMEBUFFER,w.__webglFramebuffer),w.__webglDepthbuffer===void 0)w.__webglDepthbuffer=i.createRenderbuffer(),An(w.__webglDepthbuffer,P,!1);else{let se=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ge=w.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,ge),i.framebufferRenderbuffer(i.FRAMEBUFFER,se,i.RENDERBUFFER,ge)}t.bindFramebuffer(i.FRAMEBUFFER,null)}function qt(P,w,q){let le=n.get(P);w!==void 0&&bt(le.__webglFramebuffer,P,P.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),q!==void 0&&Nt(P)}function vn(P){let w=P.texture,q=n.get(P),le=n.get(w);P.addEventListener("dispose",k),I(P);let se=P.textures,ge=P.isWebGLCubeRenderTarget===!0,pe=se.length>1;if(pe||(le.__webglTexture===void 0&&(le.__webglTexture=i.createTexture()),le.__version=w.version,a.memory.textures++),ge){q.__webglFramebuffer=[];for(let ne=0;ne<6;ne++)if(w.mipmaps.length>0){q.__webglFramebuffer[ne]=[];for(let ie=0;ie<w.mipmaps.length;ie++)q.__webglFramebuffer[ne][ie]=i.createFramebuffer()}else q.__webglFramebuffer[ne]=i.createFramebuffer()}else{if(w.mipmaps.length>0){q.__webglFramebuffer=[];for(let ne=0;ne<w.mipmaps.length;ne++)q.__webglFramebuffer[ne]=i.createFramebuffer()}else q.__webglFramebuffer=i.createFramebuffer();if(pe)for(let ne=0,ie=se.length;ne<ie;ne++){let ve=n.get(se[ne]);ve.__webglTexture===void 0&&(ve.__webglTexture=i.createTexture(),a.memory.textures++)}if(P.samples>0&&xe(P)===!1){q.__webglMultisampledFramebuffer=i.createFramebuffer(),q.__webglColorRenderbuffer=[],t.bindFramebuffer(i.FRAMEBUFFER,q.__webglMultisampledFramebuffer);for(let ne=0;ne<se.length;ne++){let ie=se[ne];q.__webglColorRenderbuffer[ne]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,q.__webglColorRenderbuffer[ne]);let ve=r.convert(ie.format,ie.colorSpace),ae=r.convert(ie.type),R=S(ie.internalFormat,ve,ae,ie.normalized,ie.colorSpace,P.isXRRenderTarget===!0),J=yt(P);i.renderbufferStorageMultisample(i.RENDERBUFFER,J,R,P.width,P.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ne,i.RENDERBUFFER,q.__webglColorRenderbuffer[ne])}i.bindRenderbuffer(i.RENDERBUFFER,null),P.depthBuffer&&(q.__webglDepthRenderbuffer=i.createRenderbuffer(),An(q.__webglDepthRenderbuffer,P,!0)),t.bindFramebuffer(i.FRAMEBUFFER,null)}}if(ge){t.bindTexture(i.TEXTURE_CUBE_MAP,le.__webglTexture),rt(i.TEXTURE_CUBE_MAP,w);for(let ne=0;ne<6;ne++)if(w.mipmaps.length>0)for(let ie=0;ie<w.mipmaps.length;ie++)bt(q.__webglFramebuffer[ne][ie],P,w,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+ne,ie);else bt(q.__webglFramebuffer[ne],P,w,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+ne,0);_(w)?b(i.TEXTURE_CUBE_MAP):w.mipmaps.length>0&&i.texParameteri(i.TEXTURE_CUBE_MAP,i.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),t.unbindTexture()}else if(pe){for(let ne=0,ie=se.length;ne<ie;ne++){let ve=se[ne],ae=n.get(ve),R=i.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(R=P.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(R,ae.__webglTexture),rt(R,ve),bt(q.__webglFramebuffer,P,ve,i.COLOR_ATTACHMENT0+ne,R,0),_(ve)&&b(R)}t.unbindTexture()}else{let ne=i.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(ne=P.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(ne,le.__webglTexture),rt(ne,w),w.mipmaps.length>0)for(let ie=0;ie<w.mipmaps.length;ie++)bt(q.__webglFramebuffer[ie],P,w,i.COLOR_ATTACHMENT0,ne,ie);else bt(q.__webglFramebuffer,P,w,i.COLOR_ATTACHMENT0,ne,0);_(w)?b(ne):w.mipmaps.length>0&&i.texParameteri(ne,i.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),t.unbindTexture()}P.depthBuffer&&Nt(P)}function H(P){let w=P.textures;for(let q=0,le=w.length;q<le;q++){let se=w[q];if(_(se)&&se.mipmapsAutoUpdate===!0){let ge=T(P),pe=n.get(se).__webglTexture;t.bindTexture(ge,pe),b(ge),t.unbindTexture()}}}let Tt=[];function xt(P){if(P.samples>0){if(xe(P)===!1){let w=P.textures,q=P.width,le=P.height,se=i.COLOR_BUFFER_BIT,ge=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,pe=n.get(P),ne=w.length>1;if(ne)for(let ve=0;ve<w.length;ve++)t.bindFramebuffer(i.FRAMEBUFFER,pe.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ve,i.RENDERBUFFER,null),t.bindFramebuffer(i.FRAMEBUFFER,pe.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ve,i.TEXTURE_2D,null,0);t.bindFramebuffer(i.READ_FRAMEBUFFER,pe.__webglMultisampledFramebuffer),P.texture.mipmaps.length>0?t.bindFramebuffer(i.DRAW_FRAMEBUFFER,pe.__webglFramebuffer[0]):t.bindFramebuffer(i.DRAW_FRAMEBUFFER,pe.__webglFramebuffer);for(let ve=0;ve<w.length;ve++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(se|=i.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(se|=i.STENCIL_BUFFER_BIT)),ne){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,pe.__webglColorRenderbuffer[ve]);let ae=n.get(w[ve]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,ae,0)}i.blitFramebuffer(0,0,q,le,0,0,q,le,se,i.NEAREST),l===!0&&(Tt.length=0,Tt.push(i.COLOR_ATTACHMENT0+ve),P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&Tt.push(ge),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,Tt))}if(t.bindFramebuffer(i.READ_FRAMEBUFFER,null),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),ne)for(let ve=0;ve<w.length;ve++){t.bindFramebuffer(i.FRAMEBUFFER,pe.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+ve,i.RENDERBUFFER,pe.__webglColorRenderbuffer[ve]);let ae=n.get(w[ve]).__webglTexture;t.bindFramebuffer(i.FRAMEBUFFER,pe.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+ve,i.TEXTURE_2D,ae,0)}t.bindFramebuffer(i.DRAW_FRAMEBUFFER,pe.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&l){let w=P.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[w])}}}function yt(P){return Math.min(s.maxSamples,P.samples)}function xe(P){let w=n.get(P);return P.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&w.__useRenderToTexture!==!1}function Ft(P){let w=a.render.frame;h.get(P)!==w&&(h.set(P,w),P.update())}function Ye(P,w){let q=P.colorSpace,le=P.format,se=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||q!==Wr&&q!==ii&&(ct.getTransfer(q)===vt?(le!==Mn||se!==mn)&&je("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Ke("WebGLTextures: Unsupported texture color space:",q)),w}function Qe(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=re,this.resetTextureUnits=F,this.getTextureUnits=U,this.setTextureUnits=O,this.setTexture2D=oe,this.setTexture2DArray=me,this.setTexture3D=Te,this.setTextureCube=fe,this.rebindTextures=qt,this.setupRenderTarget=vn,this.updateRenderTargetMipmap=H,this.updateMultisampleRenderTarget=xt,this.setupDepthRenderbuffer=Nt,this.setupFrameBufferTexture=bt,this.useMultisampledRTT=xe,this.dispose=X}function fb(i,e){function t(n,s=ii){let r,a=ct.getTransfer(s);if(n===mn)return i.UNSIGNED_BYTE;if(n===vl)return i.UNSIGNED_SHORT_4_4_4_4;if(n===yl)return i.UNSIGNED_SHORT_5_5_5_1;if(n===au)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===ou)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===su)return i.BYTE;if(n===ru)return i.SHORT;if(n===fr)return i.UNSIGNED_SHORT;if(n===xl)return i.INT;if(n===ti)return i.UNSIGNED_INT;if(n===bn)return i.FLOAT;if(n===ni)return i.HALF_FLOAT;if(n===lu)return i.ALPHA;if(n===cu)return i.RGB;if(n===Mn)return i.RGBA;if(n===vi)return i.DEPTH_COMPONENT;if(n===Si)return i.DEPTH_STENCIL;if(n===_l)return i.RED;if(n===bl)return i.RED_INTEGER;if(n===is)return i.RG;if(n===Ml)return i.RG_INTEGER;if(n===Sl)return i.RGBA_INTEGER;if(n===_a||n===ba||n===Ma||n===Sa)if(a===vt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===_a)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===ba)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===Ma)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Sa)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===_a)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===ba)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===Ma)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Sa)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===wl||n===Al||n===Tl||n===El)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===wl)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===Al)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===Tl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===El)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Rl||n===Cl||n===Pl||n===Il||n===Ll||n===wa||n===Dl)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Rl||n===Cl)return a===vt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===Pl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===Il)return r.COMPRESSED_R11_EAC;if(n===Ll)return r.COMPRESSED_SIGNED_R11_EAC;if(n===wa)return r.COMPRESSED_RG11_EAC;if(n===Dl)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===Nl||n===Fl||n===Ul||n===Ol||n===kl||n===Bl||n===zl||n===Vl||n===Gl||n===Hl||n===Wl||n===Xl||n===ql||n===Yl)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===Nl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Fl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===Ul)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===Ol)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===kl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===Bl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===zl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===Vl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Gl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===Hl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Wl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===Xl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===ql)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Yl)return a===vt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===$l||n===Zl||n===Jl)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===$l)return a===vt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===Zl)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Jl)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===Kl||n===jl||n===Aa||n===Ql)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===Kl)return r.COMPRESSED_RED_RGTC1_EXT;if(n===jl)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Aa)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Ql)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===Ms?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:t}}var pb=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,mb=`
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

}`,Ou=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new ea(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Ot({vertexShader:pb,fragmentShader:mb,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new at(new Gt(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},ku=class extends yi{constructor(e,t){super();let n=this,s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,d=null,f=null,m=null,y=typeof XRWebGLBinding<"u",p=new Ou,g={},v=t.getContextAttributes(),_=null,b=null,T=[],S=[],x=new Le,M=null,I=null,C=new cn;C.viewport=new _t;let N=new cn;N.viewport=new _t;let k=[C,N],L=new fl,z=null,X=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(W){let oe=T[W];return oe===void 0&&(oe=new nr,T[W]=oe),oe.getTargetRaySpace()},this.getControllerGrip=function(W){let oe=T[W];return oe===void 0&&(oe=new nr,T[W]=oe),oe.getGripSpace()},this.getHand=function(W){let oe=T[W];return oe===void 0&&(oe=new nr,T[W]=oe),oe.getHandSpace()};function K(W){let oe=S.indexOf(W.inputSource);if(oe===-1)return;let me=T[oe];me!==void 0&&(me.update(W.inputSource,W.frame,c||a),me.dispatchEvent({type:W.type,data:W.inputSource}))}function Y(){s.removeEventListener("select",K),s.removeEventListener("selectstart",K),s.removeEventListener("selectend",K),s.removeEventListener("squeeze",K),s.removeEventListener("squeezestart",K),s.removeEventListener("squeezeend",K),s.removeEventListener("end",Y),s.removeEventListener("inputsourceschange",ee);for(let W=0;W<T.length;W++){let oe=S[W];oe!==null&&(S[W]=null,T[W].disconnect(oe))}z=null,X=null,p.reset();for(let W in g)delete g[W];if(e.setRenderTarget(_),f=null,d=null,u=null,s=null,b=null,re.stop(),n.isPresenting=!1,e.setPixelRatio(M),e.setSize(x.width,x.height,!1),I!==null){let W=I.camera;W.fov=I.fov,W.zoom=I.zoom,W.updateProjectionMatrix(),I=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(W){r=W,n.isPresenting===!0&&je("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(W){o=W,n.isPresenting===!0&&je("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(W){c=W},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u===null&&y&&(u=new XRWebGLBinding(s,t)),u},this.getFrame=function(){return m},this.getSession=function(){return s},this.setSession=async function(W){if(s=W,s!==null){if(_=e.getRenderTarget(),s.addEventListener("select",K),s.addEventListener("selectstart",K),s.addEventListener("selectend",K),s.addEventListener("squeeze",K),s.addEventListener("squeezestart",K),s.addEventListener("squeezeend",K),s.addEventListener("end",Y),s.addEventListener("inputsourceschange",ee),v.xrCompatible!==!0&&await t.makeXRCompatible(),M=e.getPixelRatio(),e.getSize(x),y&&"createProjectionLayer"in XRWebGLBinding.prototype){let me=null,Te=null,fe=null;v.depth&&(fe=v.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,me=v.stencil?Si:vi,Te=v.stencil?Ms:ti);let Ge={colorFormat:t.RGBA8,depthFormat:fe,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(Ge),s.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),b=new _n(d.textureWidth,d.textureHeight,{format:Mn,type:mn,depthTexture:new zi(d.textureWidth,d.textureHeight,Te,void 0,void 0,void 0,void 0,void 0,void 0,me),stencilBuffer:v.stencil,colorSpace:e.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let me={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,t,me),s.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),b=new _n(f.framebufferWidth,f.framebufferHeight,{format:Mn,type:mn,colorSpace:e.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}b.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),re.setContext(s),re.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return p.getDepthTexture()};function ee(W){for(let oe=0;oe<W.removed.length;oe++){let me=W.removed[oe],Te=S.indexOf(me);Te>=0&&(S[Te]=null,T[Te].disconnect(me))}for(let oe=0;oe<W.added.length;oe++){let me=W.added[oe],Te=S.indexOf(me);if(Te===-1){for(let Ge=0;Ge<T.length;Ge++)if(Ge>=S.length){S.push(me),Te=Ge;break}else if(S[Ge]===null){S[Ge]=me,Te=Ge;break}if(Te===-1)break}let fe=T[Te];fe&&fe.connect(me)}}function j(W,oe){oe===null?W.matrixWorld.copy(W.matrix):W.matrixWorld.multiplyMatrices(oe.matrixWorld,W.matrix),W.matrixWorldInverse.copy(W.matrixWorld).invert()}this.updateCamera=function(W){if(s===null)return;let oe=W.near,me=W.far;p.texture!==null&&(p.depthNear>0&&(oe=p.depthNear),p.depthFar>0&&(me=p.depthFar)),L.near=N.near=C.near=oe,L.far=N.far=C.far=me,(z!==L.near||X!==L.far)&&(s.updateRenderState({depthNear:L.near,depthFar:L.far}),z=L.near,X=L.far),L.layers.mask=W.layers.mask|6,C.layers.mask=L.layers.mask&-5,N.layers.mask=L.layers.mask&-3;let Te=W.parent,fe=L.cameras;j(L,Te);for(let Ge=0;Ge<fe.length;Ge++)j(fe[Ge],Te);L.projectionMatrix.copy(C.projectionMatrix),L.projectionMatrixInverse.copy(C.projectionMatrixInverse),I===null&&W.isPerspectiveCamera&&(I={camera:W,fov:W.fov,zoom:W.zoom}),F(W,L,Te)};function F(W,oe,me){me===null?W.matrix.copy(oe.matrixWorld):(W.matrix.copy(me.matrixWorld),W.matrix.invert(),W.matrix.multiply(oe.matrixWorld)),W.matrix.decompose(W.position,W.quaternion,W.scale),W.updateMatrixWorld(!0),W.projectionMatrix.copy(oe.projectionMatrix),W.projectionMatrixInverse.copy(oe.projectionMatrixInverse),W.isPerspectiveCamera&&(W.fov=Vo*2*Math.atan(1/W.projectionMatrix.elements[5]),W.zoom=1)}this.getCamera=function(){return L},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(W){l=W,d!==null&&(d.fixedFoveation=W),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=W)},this.hasDepthSensing=function(){return p.texture!==null},this.getDepthSensingMesh=function(){return p.getMesh(L)},this.getCameraTexture=function(W){return g[W]};let U=null;function O(W,oe){if(h=oe.getViewerPose(c||a),m=oe,h!==null){let me=h.views;f!==null&&(e.setRenderTargetFramebuffer(b,f.framebuffer),e.setRenderTarget(b));let Te=!1;me.length!==L.cameras.length&&(L.cameras.length=0,Te=!0);for(let ze=0;ze<me.length;ze++){let rt=me[ze],wt=null;if(f!==null)wt=f.getViewport(rt);else{let Pt=u.getViewSubImage(d,rt);wt=Pt.viewport,ze===0&&(e.setRenderTargetTextures(b,Pt.colorTexture,Pt.depthStencilTexture),e.setRenderTarget(b))}let it=k[ze];it===void 0&&(it=new cn,it.layers.enable(ze),it.viewport=new _t,k[ze]=it),it.matrix.fromArray(rt.transform.matrix),it.matrix.decompose(it.position,it.quaternion,it.scale),it.projectionMatrix.fromArray(rt.projectionMatrix),it.projectionMatrixInverse.copy(it.projectionMatrix).invert(),it.viewport.set(wt.x,wt.y,wt.width,wt.height),ze===0&&(L.matrix.copy(it.matrix),L.matrix.decompose(L.position,L.quaternion,L.scale)),Te===!0&&L.cameras.push(it)}let fe=s.enabledFeatures;if(fe&&fe.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&y){u=n.getBinding();let ze=u.getDepthInformation(me[0]);ze&&ze.isValid&&ze.texture&&p.init(ze,s.renderState)}if(fe&&fe.includes("camera-access")&&y){e.state.unbindTexture(),u=n.getBinding();for(let ze=0;ze<me.length;ze++){let rt=me[ze].camera;if(rt){let wt=g[rt];wt||(wt=new ea,g[rt]=wt);let it=u.getCameraImage(rt);wt.sourceTexture=it}}}}for(let me=0;me<T.length;me++){let Te=S[me],fe=T[me];Te!==null&&fe!==void 0&&fe.update(Te,oe,c||a)}U&&U(W,oe),oe.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:oe}),m=null}let re=new Tp;re.setAnimationLoop(O),this.setAnimationLoop=function(W){U=W},this.dispose=function(){}}},gb=new nt,Up=new tt;Up.set(-1,0,0,0,1,0,0,0,1);function xb(i,e){function t(p,g){p.matrixAutoUpdate===!0&&p.updateMatrix(),g.value.copy(p.matrix)}function n(p,g){g.color.getRGB(p.fogColor.value,yu(i)),g.isFog?(p.fogNear.value=g.near,p.fogFar.value=g.far):g.isFogExp2&&(p.fogDensity.value=g.density)}function s(p,g,v,_,b){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(p,g):g.isMeshLambertMaterial?(r(p,g),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(p,g),u(p,g)):g.isMeshPhongMaterial?(r(p,g),h(p,g),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(p,g),d(p,g),g.isMeshPhysicalMaterial&&f(p,g,b)):g.isMeshMatcapMaterial?(r(p,g),m(p,g)):g.isMeshDepthMaterial?r(p,g):g.isMeshDistanceMaterial?(r(p,g),y(p,g)):g.isMeshNormalMaterial?r(p,g):g.isLineBasicMaterial?(a(p,g),g.isLineDashedMaterial&&o(p,g)):g.isPointsMaterial?l(p,g,v,_):g.isSpriteMaterial?c(p,g):g.isShadowMaterial?(p.color.value.copy(g.color),p.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(p,g){p.opacity.value=g.opacity,g.color&&p.diffuse.value.copy(g.color),g.emissive&&p.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(p.map.value=g.map,t(g.map,p.mapTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,t(g.alphaMap,p.alphaMapTransform)),g.bumpMap&&(p.bumpMap.value=g.bumpMap,t(g.bumpMap,p.bumpMapTransform),p.bumpScale.value=g.bumpScale,g.side===hn&&(p.bumpScale.value*=-1)),g.normalMap&&(p.normalMap.value=g.normalMap,t(g.normalMap,p.normalMapTransform),p.normalScale.value.copy(g.normalScale),g.side===hn&&p.normalScale.value.negate()),g.displacementMap&&(p.displacementMap.value=g.displacementMap,t(g.displacementMap,p.displacementMapTransform),p.displacementScale.value=g.displacementScale,p.displacementBias.value=g.displacementBias),g.emissiveMap&&(p.emissiveMap.value=g.emissiveMap,t(g.emissiveMap,p.emissiveMapTransform)),g.specularMap&&(p.specularMap.value=g.specularMap,t(g.specularMap,p.specularMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest);let v=e.get(g),_=v.envMap,b=v.envMapRotation;_&&(p.envMap.value=_,p.envMapRotation.value.setFromMatrix4(gb.makeRotationFromEuler(b)).transpose(),_.isCubeTexture&&_.isRenderTargetTexture===!1&&p.envMapRotation.value.premultiply(Up),p.reflectivity.value=g.reflectivity,p.ior.value=g.ior,p.refractionRatio.value=g.refractionRatio),g.lightMap&&(p.lightMap.value=g.lightMap,p.lightMapIntensity.value=g.lightMapIntensity,t(g.lightMap,p.lightMapTransform)),g.aoMap&&(p.aoMap.value=g.aoMap,p.aoMapIntensity.value=g.aoMapIntensity,t(g.aoMap,p.aoMapTransform))}function a(p,g){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,g.map&&(p.map.value=g.map,t(g.map,p.mapTransform))}function o(p,g){p.dashSize.value=g.dashSize,p.totalSize.value=g.dashSize+g.gapSize,p.scale.value=g.scale}function l(p,g,v,_){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.size.value=g.size*v,p.scale.value=_*.5,g.map&&(p.map.value=g.map,t(g.map,p.uvTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,t(g.alphaMap,p.alphaMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest)}function c(p,g){p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.rotation.value=g.rotation,g.map&&(p.map.value=g.map,t(g.map,p.mapTransform)),g.alphaMap&&(p.alphaMap.value=g.alphaMap,t(g.alphaMap,p.alphaMapTransform)),g.alphaTest>0&&(p.alphaTest.value=g.alphaTest)}function h(p,g){p.specular.value.copy(g.specular),p.shininess.value=Math.max(g.shininess,1e-4)}function u(p,g){g.gradientMap&&(p.gradientMap.value=g.gradientMap)}function d(p,g){p.metalness.value=g.metalness,g.metalnessMap&&(p.metalnessMap.value=g.metalnessMap,t(g.metalnessMap,p.metalnessMapTransform)),p.roughness.value=g.roughness,g.roughnessMap&&(p.roughnessMap.value=g.roughnessMap,t(g.roughnessMap,p.roughnessMapTransform)),g.envMap&&(p.envMapIntensity.value=g.envMapIntensity)}function f(p,g,v){p.ior.value=g.ior,g.diffuseRoughness>0&&(p.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(p.diffuseRoughnessMap.value=g.diffuseRoughnessMap,t(g.diffuseRoughnessMap,p.diffuseRoughnessMapTransform))),g.sheen>0&&(p.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),p.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(p.sheenColorMap.value=g.sheenColorMap,t(g.sheenColorMap,p.sheenColorMapTransform)),g.sheenRoughnessMap&&(p.sheenRoughnessMap.value=g.sheenRoughnessMap,t(g.sheenRoughnessMap,p.sheenRoughnessMapTransform))),g.clearcoat>0&&(p.clearcoat.value=g.clearcoat,p.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(p.clearcoatMap.value=g.clearcoatMap,t(g.clearcoatMap,p.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(p.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,t(g.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(p.clearcoatNormalMap.value=g.clearcoatNormalMap,t(g.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===hn&&p.clearcoatNormalScale.value.negate())),g.dispersion>0&&(p.dispersion.value=g.dispersion),g.retroreflectivity>0&&(p.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(p.iridescence.value=g.iridescence,p.iridescenceIOR.value=g.iridescenceIOR,p.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,p.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(p.iridescenceMap.value=g.iridescenceMap,t(g.iridescenceMap,p.iridescenceMapTransform)),g.iridescenceThicknessMap&&(p.iridescenceThicknessMap.value=g.iridescenceThicknessMap,t(g.iridescenceThicknessMap,p.iridescenceThicknessMapTransform))),g.transmission>0&&(p.transmission.value=g.transmission,p.transmissionSamplerMap.value=v.texture,p.transmissionSamplerSize.value.set(v.width,v.height),g.transmissionMap&&(p.transmissionMap.value=g.transmissionMap,t(g.transmissionMap,p.transmissionMapTransform)),p.thickness.value=g.thickness,g.thicknessMap&&(p.thicknessMap.value=g.thicknessMap,t(g.thicknessMap,p.thicknessMapTransform)),p.attenuationDistance.value=g.attenuationDistance,p.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(p.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(p.anisotropyMap.value=g.anisotropyMap,t(g.anisotropyMap,p.anisotropyMapTransform))),p.specularIntensity.value=g.specularIntensity,p.specularColor.value.copy(g.specularColor),g.specularColorMap&&(p.specularColorMap.value=g.specularColorMap,t(g.specularColorMap,p.specularColorMapTransform)),g.specularIntensityMap&&(p.specularIntensityMap.value=g.specularIntensityMap,t(g.specularIntensityMap,p.specularIntensityMapTransform))}function m(p,g){g.matcap&&(p.matcap.value=g.matcap)}function y(p,g){let v=e.get(g).light;p.referencePosition.value.setFromMatrixPosition(v.matrixWorld),p.nearDistance.value=v.shadow.camera.near,p.farDistance.value=v.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function vb(i,e,t,n){let s={},r={};function a(v,_){let b=_.program;n.uniformBlockBinding(v,b,s[v.id])}function o(v,_){let b=s[v.id];b===void 0&&(m(v),b=l(v),s[v.id]=b,v.addEventListener("dispose",p));let T=_.program;n.updateUBOMapping(v,T);let S=e.render.frame;r[v.id]!==S&&(c(v),r[v.id]=S)}function l(v){let _=i.createBuffer(),b=v.__size,T=v.usage;return i.bindBuffer(i.UNIFORM_BUFFER,_),i.bufferData(i.UNIFORM_BUFFER,b,T),i.bindBuffer(i.UNIFORM_BUFFER,null),_}function c(v){let _=s[v.id],b=v.uniforms,T=v.__cache;i.bindBuffer(i.UNIFORM_BUFFER,_);for(let S=0,x=b.length;S<x;S++){let M=b[S];if(Array.isArray(M))for(let I=0,C=M.length;I<C;I++)h(M[I],S,I,T);else h(M,S,0,T)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function h(v,_,b,T){if(d(v,_,b,T)===!0){let S=v.__offset,x=v.value;if(Array.isArray(x)){let M=0;for(let I=0;I<x.length;I++){let C=x[I],N=y(C,!0);u(C,v.__data,M),M+=N.storage/Float32Array.BYTES_PER_ELEMENT}}else u(x,v.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,S,v.__data)}}function u(v,_,b){typeof v=="number"||typeof v=="boolean"?_[b]=v:v.isMatrix3?(_[b]=v.elements[0],_[b+1]=v.elements[1],_[b+2]=v.elements[2],_[b+3]=0,_[b+4]=v.elements[3],_[b+5]=v.elements[4],_[b+6]=v.elements[5],_[b+7]=0,_[b+8]=v.elements[6],_[b+9]=v.elements[7],_[b+10]=v.elements[8],_[b+11]=0):ArrayBuffer.isView(v)?_.set(v.subarray(0,_.length-b),b):v.toArray(_,b)}function d(v,_,b,T){let S=v.value,x=_+"_"+b;if(Array.isArray(S)){T[x]===void 0&&(T[x]=[]);let M=T[x],I=!1;for(let C=0;C<S.length;C++)f(S[C],M,C)===!0&&(I=!0);return I}return f(S,T,x)}function f(v,_,b){if(_[b]===void 0)return typeof v=="number"||typeof v=="boolean"?_[b]=v:ArrayBuffer.isView(v)?_[b]=v.slice():_[b]=v.clone(),!0;{let T=_[b];if(typeof v=="number"||typeof v=="boolean"){if(T!==v)return _[b]=v,!0}else{if(ArrayBuffer.isView(v))return!0;if(T.equals(v)===!1)return T.copy(v),!0}}return!1}function m(v){let _=v.uniforms,b=0,T=16;for(let x=0,M=_.length;x<M;x++){let I=Array.isArray(_[x])?_[x]:[_[x]];for(let C=0,N=I.length;C<N;C++){let k=I[C],L=Array.isArray(k.value)?k.value:[k.value],z=Array.isArray(_[x])||Array.isArray(k.value),X=b;for(let Y=0,ee=L.length;Y<ee;Y++){let j=L[Y],F=y(j,z),U=b%T,O=U%F.boundary,re=U+O;b+=O,re!==0&&T-re<F.storage&&(b+=T-re),Y===0&&(X=b),b+=F.storage}let K=k.type==="int"?Int32Array:k.type==="uint"?Uint32Array:Float32Array;k.__data=new K((b-X)/Float32Array.BYTES_PER_ELEMENT),k.__offset=X}}let S=b%T;return S>0&&(b+=T-S),v.__size=b,v.__cache={},this}function y(v,_){let b={boundary:0,storage:0};return typeof v=="number"||typeof v=="boolean"?(b.boundary=4,b.storage=4):v.isVector2?(b.boundary=8,b.storage=8):v.isVector3||v.isColor?(b.boundary=16,b.storage=12):v.isVector4?(b.boundary=16,b.storage=16):v.isMatrix3?(b.boundary=16,b.storage=48):v.isMatrix4?(b.boundary=16,b.storage=64):v.isTexture?je("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(v)?(b.boundary=16,b.storage=v.byteLength):je("WebGLRenderer: Unsupported uniform value type.",v),_===!0&&(b.boundary=16,b.storage=Math.ceil(b.storage/16)*16),b}function p(v){let _=v.target;_.removeEventListener("dispose",p),i.deleteBuffer(s[_.id]),delete s[_.id],delete r[_.id]}function g(){for(let v in s)i.deleteBuffer(s[v]);s={},r={}}return{bind:a,update:o,dispose:g}}var yb=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),wi=null;function _b(){return wi===null&&(wi=new ps(yb,16,16,is,ni),wi.name="DFG_LUT",wi.minFilter=Ut,wi.magFilter=Ut,wi.wrapS=Vn,wi.wrapT=Vn,wi.generateMipmaps=!1,wi.needsUpdate=!0),wi}var oc=class{constructor(e={}){let{canvas:t=Yf(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=mn}=e;this.isWebGLRenderer=!0;let m;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=n.getContextAttributes().alpha}else m=a;let y=f,p=new Set([Sl,Ml,bl]),g=new Set([mn,ti,fr,Ms,vl,yl]),v=new Uint32Array(4),_=new Int32Array(4),b={textures:[],min:[],max:[],resolution:[],intensity:[]},T=null,S=null,x=[],M=[],I=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Mi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let C=this,N=!1,k=null,L=null,z=null,X=null;this._outputColorSpace=ln;let K=0,Y=0,ee=null,j=-1,F=null,U=new _t,O=new _t,re=null,W=new We(0),oe=0,me=t.width,Te=t.height,fe=1,Ge=null,pt=null,ze=new _t(0,0,me,Te),rt=new _t(0,0,me,Te),wt=!1,it=new Zi,Pt=new Xo,gt=!1,wn=!1,bt=new nt,An=new E,Xt=new _t,Nt={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},qt=!1;function vn(){return ee===null?fe:1}let H=n;function Tt(A,B){return t.getContext(A,B)}let xt,yt,xe,Ft,Ye,Qe,P,w,q,le,se,ge,pe,ne,ie,ve,ae,R,J,ce,de,ye,Me;try{let A={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"188"}`),t.addEventListener("webglcontextlost",st,!1),t.addEventListener("webglcontextrestored",Oe,!1),t.addEventListener("webglcontextcreationerror",Se,!1),H===null){let B="webgl2";if(H=Tt(B,A),H===null)throw Tt(B)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}He()}catch(A){throw t.removeEventListener("webglcontextlost",st,!1),t.removeEventListener("webglcontextrestored",Oe,!1),t.removeEventListener("webglcontextcreationerror",Se,!1),Ke("WebGLRenderer: "+A.message),A}function He(){xt=new Iy(H),xt.init(),de=new fb(H,xt),yt=new _y(H,xt,e,de),xe=new ub(H,xt),yt.reversedDepthBuffer&&d&&xe.buffers.depth.setReversed(!0),L=H.createFramebuffer(),z=H.createFramebuffer(),X=H.createFramebuffer(),Ft=new Ny(H),Ye=new K_,Qe=new db(H,xt,xe,Ye,yt,de,Ft),P=new Py(C),w=new Dg(H),ye=new vy(H,w),q=new Ly(H,w,Ft,ye),le=new Uy(H,q,w,ye,Ft),R=new Fy(H,yt,Qe),ie=new by(Ye),se=new J_(C,P,xt,yt,ye,ie),ge=new xb(C,Ye),pe=new Q_,ne=new rb(xt),ae=new xy(C,P,xe,le,m,l),ve=new hb(C,le,yt),Me=new vb(H,Ft,yt,xe),J=new yy(H,xt,Ft),ce=new Dy(H,xt,Ft),Ft.programs=se.programs,C.capabilities=yt,C.extensions=xt,C.properties=Ye,C.renderLists=pe,C.shadowMap=ve,C.state=xe,C.info=Ft}y!==mn&&(I=new ky(y,t.width,t.height,o,s,r));let he=new ku(C,H);this.xr=he,this.getContext=function(){return H},this.getContextAttributes=function(){return H.getContextAttributes()},this.forceContextLoss=function(){let A=xt.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){let A=xt.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return fe},this.setPixelRatio=function(A){A===void 0||A===fe||(fe=A,this.setSize(me,Te,!1))},this.getSize=function(A){return A.set(me,Te)},this.setSize=function(A,B,Q=!0){if(he.isPresenting){je("WebGLRenderer: Can't change size while VR device is presenting.");return}me=A,Te=B,t.width=Math.floor(A*fe),t.height=Math.floor(B*fe),Q===!0&&(t.style.width=A+"px",t.style.height=B+"px"),I!==null&&I.setSize(t.width,t.height),this.setViewport(0,0,A,B)},this.getDrawingBufferSize=function(A){return A.set(me*fe,Te*fe).floor()},this.setDrawingBufferSize=function(A,B,Q){me=A,Te=B,fe=Q,t.width=Math.floor(A*Q),t.height=Math.floor(B*Q),I!==null&&I.setSize(t.width,t.height),this.setViewport(0,0,A,B)},this.setEffects=function(A){if(y===mn){Ke("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(A){for(let B=0;B<A.length;B++)if(A[B].isOutputPass===!0){je("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}I.setEffects(A||[])},this.getCurrentViewport=function(A){return A.copy(U)},this.getViewport=function(A){return A.copy(ze)},this.setViewport=function(A,B,Q,$){A.isVector4?ze.set(A.x,A.y,A.z,A.w):ze.set(A,B,Q,$),xe.viewport(U.copy(ze).multiplyScalar(vn()).round())},this.getScissor=function(A){return A.copy(rt)},this.setScissor=function(A,B,Q,$){A.isVector4?rt.set(A.x,A.y,A.z,A.w):rt.set(A,B,Q,$),xe.scissor(O.copy(rt).multiplyScalar(vn()).round())},this.getScissorTest=function(){return wt},this.setScissorTest=function(A){xe.setScissorTest(wt=A)},this.setOpaqueSort=function(A){Ge=A},this.setTransparentSort=function(A){pt=A},this.getClearColor=function(A){return A.copy(ae.getClearColor())},this.setClearColor=function(){ae.setClearColor(...arguments)},this.getClearAlpha=function(){return ae.getClearAlpha()},this.setClearAlpha=function(){ae.setClearAlpha(...arguments)},this.clear=function(A=!0,B=!0,Q=!0){let $=0;if(A){let Z=!1;if(ee!==null){let _e=ee.texture.format;Z=p.has(_e)}if(Z){let _e=ee.texture.type,De=g.has(_e),be=ae.getClearColor(),Re=ae.getClearAlpha(),Be=be.r,$e=be.g,D=be.b;De?(v[0]=Be,v[1]=$e,v[2]=D,v[3]=Re,H.clearBufferuiv(H.COLOR,0,v)):(_[0]=Be,_[1]=$e,_[2]=D,_[3]=Re,H.clearBufferiv(H.COLOR,0,_))}else $|=H.COLOR_BUFFER_BIT}B&&($|=H.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),Q&&($|=H.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),$!==0&&H.clear($)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),k=A},this.dispose=function(){t.removeEventListener("webglcontextlost",st,!1),t.removeEventListener("webglcontextrestored",Oe,!1),t.removeEventListener("webglcontextcreationerror",Se,!1),I!==null&&I.dispose(),ae.dispose(),pe.dispose(),ne.dispose(),Qe.dispose(),Ye.dispose(),P.dispose(),le.dispose(),q.dispose(),ye.dispose(),Me.dispose(),se.dispose(),he.dispose(),he.removeEventListener("sessionstart",Is),he.removeEventListener("sessionend",hi),ui.stop()};function st(A){A.preventDefault(),gu("WebGLRenderer: Context Lost."),N=!0}function Oe(){gu("WebGLRenderer: Context Restored."),N=!1;let A=Ft.autoReset,B=ve.enabled,Q=ve.autoUpdate,$=ve.needsUpdate,Z=ve.type;He(),Ft.autoReset=A,ve.enabled=B,ve.autoUpdate=Q,ve.needsUpdate=$,ve.type=Z}function Se(A){Ke("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function et(A){let B=A.target;B.removeEventListener("dispose",et),It(B)}function It(A){on(A),Ye.remove(A)}function on(A){let B=Ye.get(A).programs;B!==void 0&&(B.forEach(function(Q){se.releaseProgram(Q)}),(A.isShaderMaterial||A.isNodeMaterial)&&se.releaseShaderCache(A))}this.renderBufferDirect=function(A,B,Q,$,Z,_e){B===null&&(B=Nt);let De=Z.isMesh&&Z.matrixWorld.determinantAffine()<0,be=Ya(A,B,Q,$,Z);xe.setMaterial($,De);let Re=Q.index,Be=1;if($.wireframe===!0){if(Re=q.getWireframeAttribute(Q),Re===void 0)return;Be=2}let $e=Q.drawRange,D=Q.attributes.position,G=$e.start*Be,te=($e.start+$e.count)*Be;_e!==null&&(G=Math.max(G,_e.start*Be),te=Math.min(te,(_e.start+_e.count)*Be)),Re!==null?(G=Math.max(G,0),te=Math.min(te,Re.count)):D!=null&&(G=Math.max(G,0),te=Math.min(te,D.count));let we=te-G;if(we<0||we===1/0)return;ye.setup(Z,$,be,Q,Re);let Ee,Fe=J;if(Re!==null&&(Ee=w.get(Re),Fe=ce,Fe.setIndex(Ee)),Z.isMesh)$.wireframe===!0?(xe.setLineWidth($.wireframeLinewidth*vn()),Fe.setMode(H.LINES)):Fe.setMode(H.TRIANGLES);else if(Z.isLine){let At=$.linewidth;At===void 0&&(At=1),xe.setLineWidth(At*vn()),Z.isLineSegments?Fe.setMode(H.LINES):Z.isLineLoop?Fe.setMode(H.LINE_LOOP):Fe.setMode(H.LINE_STRIP)}else Z.isPoints?Fe.setMode(H.POINTS):Z.isSprite&&Fe.setMode(H.TRIANGLES);if(Z.isBatchedMesh)if(xt.get("WEBGL_multi_draw"))Fe.renderMultiDraw(Z._multiDrawStarts,Z._multiDrawCounts,Z._multiDrawCount);else{let At=Z._multiDrawStarts,Pe=Z._multiDrawCounts,Qt=Z._multiDrawCount,ht=Re?w.get(Re).bytesPerElement:1,di=Ye.get($).currentProgram.getUniforms();for(let Yt=0;Yt<Qt;Yt++)di.setValue(H,"_gl_DrawID",Yt),Fe.render(At[Yt]/ht,Pe[Yt])}else if(Z.isInstancedMesh)Fe.renderInstances(G,we,Z.count);else if(Q.isInstancedBufferGeometry){let At=Q._maxInstanceCount!==void 0?Q._maxInstanceCount:1/0,Pe=Math.min(Q.instanceCount,At);Fe.renderInstances(G,we,Pe)}else Fe.render(G,we)};function ci(A,B,Q,$){k!==null&&A.isNodeMaterial&&k.setObject($,A),gt===!0&&ie.setState(A,Q,!1),A.transparent===!0&&A.side===St&&A.forceSinglePass===!1?(A.side=hn,A.needsUpdate=!0,rs(A,B,$),A.side=ts,A.needsUpdate=!0,rs(A,B,$),A.side=St):rs(A,B,$)}this.compile=function(A,B,Q=null){Q===null&&(Q=A),k!==null&&k.renderStart(A,B,Q),S=ne.get(Q),S.init(B),M.push(S),Q.traverseVisible(function(Z){Z.isLight&&Z.layers.test(B.layers)&&(S.pushLight(Z),Z.castShadow&&S.pushShadow(Z))}),A!==Q&&A.traverseVisible(function(Z){Z.isLight&&Z.layers.test(B.layers)&&(S.pushLight(Z),Z.castShadow&&S.pushShadow(Z))}),S.setupLights(),k!==null&&k.updateLights(S.state.lightsArray),wn=this.localClippingEnabled,gt=ie.init(this.clippingPlanes,wn),gt===!0&&ie.setGlobalState(this.clippingPlanes,B),k!==null&&ve.render(S.state.shadowsArray,Q,B);let $=new Set;return A.traverse(function(Z){if(!(Z.isMesh||Z.isPoints||Z.isLine||Z.isSprite))return;let _e=Z.material;if(_e)if(Array.isArray(_e))for(let De=0;De<_e.length;De++){let be=_e[De];ci(be,Q,B,Z),$.add(be)}else ci(_e,Q,B,Z),$.add(_e)}),S=M.pop(),k!==null&&k.renderEnd(),$},this.compileAsync=function(A,B,Q=null){let $=this.compile(A,B,Q);return new Promise(Z=>{function _e(){if($.forEach(function(De){let Re=Ye.get(De).currentProgram;(Re===void 0||Re.isReady())&&$.delete(De)}),$.size===0){Z(A);return}setTimeout(_e,10)}xt.get("KHR_parallel_shader_compile")!==null?_e():setTimeout(_e,10)})};let Ps=null;function Ha(A){Ps&&Ps(A)}function Is(){ui.stop()}function hi(){ui.start()}let ui=new Tp;ui.setAnimationLoop(Ha),typeof self<"u"&&ui.setContext(self),this.setAnimationLoop=function(A){Ps=A,he.setAnimationLoop(A),A===null?ui.stop():ui.start()},he.addEventListener("sessionstart",Is),he.addEventListener("sessionend",hi),this.render=function(A,B){if(B!==void 0&&B.isCamera!==!0){Ke("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(N===!0)return;k!==null&&k.renderStart(A,B);let Q=he.enabled===!0&&he.isPresenting===!0,$=I!==null&&(ee===null||Q)&&I.begin(C,ee);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),B.parent===null&&B.matrixWorldAutoUpdate===!0&&B.updateMatrixWorld(),he.enabled===!0&&he.isPresenting===!0&&(I===null||I.isCompositing()===!1)&&(he.cameraAutoUpdate===!0&&he.updateCamera(B),B=he.getCamera()),A.isScene===!0&&A.onBeforeRender(C,A,B,ee),S=ne.get(A,M.length),S.init(B),S.state.textureUnits=Qe.getTextureUnits(),M.push(S),bt.multiplyMatrices(B.projectionMatrix,B.matrixWorldInverse),B.isArrayCamera?Pt.setFromArrayCamera(B):it.setFromProjectionMatrix(bt,Gn,B.reversedDepth),wn=this.localClippingEnabled,gt=ie.init(this.clippingPlanes,wn),T=pe.get(A,x.length),T.init(),x.push(T),this.info.render.frame++,he.enabled===!0&&he.isPresenting===!0){let De=C.xr.getDepthSensingMesh();De!==null&&Pr(De,B,-1/0,C.sortObjects)}Pr(A,B,0,C.sortObjects),T.finish(),k!==null&&k.updateLights(S.state.lightsArray),C.sortObjects===!0&&T.sort(Ge,pt),qt=he.enabled===!1||he.isPresenting===!1||he.hasDepthSensing()===!1,qt&&ae.addToRenderList(T,A),this.info.autoReset===!0&&this.info.reset(),gt===!0&&ie.beginShadows();let Z=S.state.shadowsArray;if(ve.render(Z,A,B),gt===!0&&ie.endShadows(),($&&I.hasRenderPass())===!1){let De=T.opaque,be=T.transmissive;if(S.setupLights(),B.isArrayCamera){let Re=B.cameras;if(be.length>0)for(let Be=0,$e=Re.length;Be<$e;Be++){let D=Re[Be];Wa(De,be,A,D)}qt&&ae.render(A);for(let Be=0,$e=Re.length;Be<$e;Be++){let D=Re[Be];Ir(T,A,D,D.viewport)}}else be.length>0&&Wa(De,be,A,B),qt&&ae.render(A),Ir(T,A,B)}ee!==null&&Y===0&&(Qe.updateMultisampleRenderTarget(ee),Qe.updateRenderTargetMipmap(ee)),$&&I.end(C),A.isScene===!0&&A.onAfterRender(C,A,B),ye.resetDefaultState(),j=-1,F=null,M.pop(),M.length>0?(S=M[M.length-1],Qe.setTextureUnits(S.state.textureUnits),gt===!0&&ie.setGlobalState(C.clippingPlanes,S.state.camera)):S=null,x.pop(),x.length>0?T=x[x.length-1]:T=null,k!==null&&k.renderEnd()};function Pr(A,B,Q,$){if(A.visible===!1)return;if(A.layers.test(B.layers)){if(A.isGroup)Q=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(B);else if(A.isLight)S.pushLight(A),A.castShadow&&S.pushShadow(A);else if(A.isSprite){let De=B.isArrayCamera?Pt:it;if(!A.frustumCulled||A.intersectsFrustum(De)){$&&Xt.setFromMatrixPosition(A.matrixWorld).applyMatrix4(bt);let be=le.update(A),Re=A.material;Re.visible&&T.push(A,be,Re,Q,Xt.z,null,B)}}else if(A.isMesh||A.isLine||A.isPoints){let De=B.isArrayCamera?Pt:it;if(!A.frustumCulled||A.intersectsFrustum(De)){let be=le.update(A),Re=A.material;if($&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),Xt.copy(A.boundingSphere.center)):(be.boundingSphere===null&&be.computeBoundingSphere(),Xt.copy(be.boundingSphere.center)),Xt.applyMatrix4(A.matrixWorld).applyMatrix4(bt)),Array.isArray(Re)){let Be=be.groups;for(let $e=0,D=Be.length;$e<D;$e++){let G=Be[$e],te=Re[G.materialIndex];te&&te.visible&&T.push(A,be,te,Q,Xt.z,G,B)}}else Re.visible&&T.push(A,be,Re,Q,Xt.z,null,B)}}}let _e=A.children;for(let De=0,be=_e.length;De<be;De++)Pr(_e[De],B,Q,$)}function Ir(A,B,Q,$){let{opaque:Z,transmissive:_e,transparent:De}=A;S.setupLightsView(Q),gt===!0&&ie.setGlobalState(C.clippingPlanes,Q),$&&xe.viewport(U.copy($)),Z.length>0&&Ls(Z,B,Q),_e.length>0&&Ls(_e,B,Q),De.length>0&&Ls(De,B,Q),xe.buffers.depth.setTest(!0),xe.buffers.depth.setMask(!0),xe.buffers.color.setMask(!0),xe.setPolygonOffset(!1)}function Wa(A,B,Q,$){if((Q.isScene===!0?Q.overrideMaterial:null)!==null)return;if(S.state.transmissionRenderTarget[$.id]===void 0){let G=xt.has("EXT_color_buffer_half_float")||xt.has("EXT_color_buffer_float");S.state.transmissionRenderTarget[$.id]=new _n(1,1,{generateMipmaps:!0,type:G?ni:mn,minFilter:pn,samples:Math.max(4,yt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:ct.workingColorSpace})}let _e=S.state.transmissionRenderTarget[$.id],De=$.viewport||U;_e.setSize(De.z*C.transmissionResolutionScale,De.w*C.transmissionResolutionScale);let be=C.getRenderTarget(),Re=C.getActiveCubeFace(),Be=C.getActiveMipmapLevel();C.setRenderTarget(_e),C.getClearColor(W),oe=C.getClearAlpha(),oe<1&&C.setClearColor(16777215,.5),C.clear(),qt&&ae.render(Q);let $e=C.toneMapping;C.toneMapping=Mi;let D=$.viewport;if($.viewport!==void 0&&($.viewport=void 0),S.setupLightsView($),gt===!0&&ie.setGlobalState(C.clippingPlanes,$),Ls(A,Q,$),Qe.updateMultisampleRenderTarget(_e),Qe.updateRenderTargetMipmap(_e),xt.has("WEBGL_multisampled_render_to_texture")===!1){let G=!1;for(let te=0,we=B.length;te<we;te++){let Ee=B[te],{object:Fe,geometry:At,material:Pe,group:Qt}=Ee;if(Pe.side===St&&Fe.layers.test($.layers)){let ht=Pe.side;Pe.side=hn,Pe.needsUpdate=!0,Lr(Fe,Q,$,At,Pe,Qt),Pe.side=ht,Pe.needsUpdate=!0,G=!0}}G===!0&&(Qe.updateMultisampleRenderTarget(_e),Qe.updateRenderTargetMipmap(_e))}C.setRenderTarget(be,Re,Be),C.setClearColor(W,oe),D!==void 0&&($.viewport=D),C.toneMapping=$e}function Ls(A,B,Q){let $=B.isScene===!0?B.overrideMaterial:null;for(let Z=0,_e=A.length;Z<_e;Z++){let De=A[Z],{object:be,geometry:Re,group:Be}=De,$e=De.material;$e.allowOverride===!0&&$!==null&&($e=$),be.layers.test(Q.layers)&&Lr(be,B,Q,Re,$e,Be)}}function Lr(A,B,Q,$,Z,_e){k!==null&&Z.isNodeMaterial&&k.setObject(A,Z),A.onBeforeRender(C,B,Q,$,Z,_e),A.modelViewMatrix.multiplyMatrices(Q.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),Z.onBeforeRender(C,B,Q,$,A,_e),Z.transparent===!0&&Z.side===St&&Z.forceSinglePass===!1?(Z.side=hn,Z.needsUpdate=!0,C.renderBufferDirect(Q,B,$,Z,A,_e),Z.side=ts,Z.needsUpdate=!0,C.renderBufferDirect(Q,B,$,Z,A,_e),Z.side=St):C.renderBufferDirect(Q,B,$,Z,A,_e),A.onAfterRender(C,B,Q,$,Z,_e)}function Xa(A){let B=0;for(let Q of A)Q.texture!==null&&B++;return B}function rs(A,B,Q){B.isScene!==!0&&(B=Nt);let $=Ye.get(A),Z=S.state.lights,_e=S.state.shadowsArray,De=Z.state.version,be=se.getParameters(A,Z.state,_e,B,Q,S.state.lightProbeGridArray),Re=se.getProgramCacheKey(be),Be=$.programs;$.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?B.environment:null,$.fog=B.fog;let $e=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;$.envMap=P.get(A.envMap||$.environment,$e),$.envMapRotation=$.environment!==null&&A.envMap===null?B.environmentRotation:A.envMapRotation,Be===void 0&&(A.addEventListener("dispose",et),Be=new Map,$.programs=Be,$.programVariants=new Map);let D=Be.get(Re);if(D!==void 0){if($.currentProgram===D&&$.lightsStateVersion===De)return Ds(A,be),D}else be.uniforms=se.getUniforms(A),k!==null&&A.isNodeMaterial&&k.build(A,Q,be),A.onBeforeCompile(be,C),D=se.acquireProgram(be,Re),Be.set(Re,D),$.uniforms=be.uniforms;let G=$.uniforms;return(!A.isShaderMaterial&&!A.isRawShaderMaterial||A.clipping===!0)&&(G.clippingPlanes=ie.uniform),Ds(A,be),$.needsLights=Za(A),$.lightsStateVersion=De,$.needsLights&&(G.ambientLightColor.value=Z.state.ambient,G.sunLights.value=Z.state.sun,G.sunLightShadows.value=Z.state.sunShadow,G.directionalLights.value=Z.state.directional,G.directionalLightShadows.value=Z.state.directionalShadow,G.spotLights.value=Z.state.spot,G.spotLightShadows.value=Z.state.spotShadow,G.rectAreaLights.value=Z.state.rectArea,G.ltc_1.value=Z.state.rectAreaLTC1,G.ltc_2.value=Z.state.rectAreaLTC2,G.pointLights.value=Z.state.point,G.pointLightShadows.value=Z.state.pointShadow,G.hemisphereLights.value=Z.state.hemi,G.sunShadowMatrix.value=Z.state.sunShadowMatrix,G.sunShadowCascade.value=Z.state.sunShadowCascade,G.directionalShadowMatrix.value=Z.state.directionalShadowMatrix,G.spotLightMatrix.value=Z.state.spotLightMatrix,G.spotLightMap.value=Z.state.spotLightMap,G.pointShadowMatrix.value=Z.state.pointShadowMatrix),$.numLightProbeGrids=Xa(S.state.lightProbeGridArray),$.currentProgram=D,$.uniformsList=null,D}function eh(A,B,Q,$,Z){let _e=Ye.get(A),De=_e.currentProgram.id+","+$+","+Z,be=_e.programVariants.get(De);return be===void 0?(be=rs(A,B,Q),_e.programVariants.set(De,be)):(_e.currentProgram=be,_e.uniformsList=null,_e.outputColorSpace=$,_e.toneMapping=Z),be}function qa(A){if(A.uniformsList===null){let B=A.currentProgram.getUniforms();A.uniformsList=mr.seqWithValue(B.seq,A.uniforms)}return A.uniformsList}function Ds(A,B){let Q=Ye.get(A);Q.outputColorSpace=B.outputColorSpace,Q.batching=B.batching,Q.batchingColor=B.batchingColor,Q.instancing=B.instancing,Q.instancingColor=B.instancingColor,Q.instancingMorph=B.instancingMorph,Q.skinning=B.skinning,Q.morphTargets=B.morphTargets,Q.morphNormals=B.morphNormals,Q.morphColors=B.morphColors,Q.morphTargetsCount=B.morphTargetsCount,Q.numClippingPlanes=B.numClippingPlanes,Q.numIntersection=B.numClipIntersection,Q.vertexAlphas=B.vertexAlphas,Q.vertexTangents=B.vertexTangents,Q.toneMapping=B.toneMapping}function Ya(A,B,Q,$,Z){B.isScene!==!0&&(B=Nt),Qe.resetTextureUnits();let _e=B.fog,De=$.isMeshStandardMaterial||$.isMeshLambertMaterial||$.isMeshPhongMaterial?B.environment:null,be=ee===null?C.outputColorSpace:ee.isXRRenderTarget===!0?ee.texture.colorSpace:ct.workingColorSpace,Re=$.isMeshStandardMaterial||$.isMeshLambertMaterial&&!$.envMap||$.isMeshPhongMaterial&&!$.envMap,Be=P.get($.envMap||De,Re),$e=$.vertexColors===!0&&!!Q.attributes.color&&Q.attributes.color.itemSize===4,D=!!Q.attributes.tangent&&(!!$.normalMap||$.anisotropy>0),G=!!Q.morphAttributes.position,te=!!Q.morphAttributes.normal,we=!!Q.morphAttributes.color,Ee=Mi;$.toneMapped&&(ee===null||ee.isXRRenderTarget===!0)&&(Ee=C.toneMapping);let Fe=Q.morphAttributes.position||Q.morphAttributes.normal||Q.morphAttributes.color,At=Fe!==void 0?Fe.length:0,Pe=Ye.get($),Qt=S.state.lights;if(gt===!0&&(wn===!0||A!==F)){let Et=A===F&&$.id===j;ie.setState($,A,Et)}let ht=!1,di=!1;$.version===Pe.__version?Pe.needsLights&&Pe.lightsStateVersion!==Qt.state.version||Z.isBatchedMesh&&Pe.batching===!1||!Z.isBatchedMesh&&Pe.batching===!0||Z.isBatchedMesh&&Pe.batchingColor===!0&&Z._colorsTexture===null||Z.isBatchedMesh&&Pe.batchingColor===!1&&Z._colorsTexture!==null||Z.isInstancedMesh&&Pe.instancing===!1||!Z.isInstancedMesh&&Pe.instancing===!0||Z.isSkinnedMesh&&Pe.skinning===!1||!Z.isSkinnedMesh&&Pe.skinning===!0||Z.isInstancedMesh&&Pe.instancingColor===!0&&Z.instanceColor===null||Z.isInstancedMesh&&Pe.instancingColor===!1&&Z.instanceColor!==null||Z.isInstancedMesh&&Pe.instancingMorph===!0&&Z.morphTexture===null||Z.isInstancedMesh&&Pe.instancingMorph===!1&&Z.morphTexture!==null||Pe.envMap!==Be||$.fog===!0&&Pe.fog!==_e||Pe.numClippingPlanes!==void 0&&(Pe.numClippingPlanes!==ie.numPlanes||Pe.numIntersection!==ie.numIntersection)||Pe.vertexAlphas!==$e||Pe.vertexTangents!==D||Pe.morphTargets!==G||Pe.morphNormals!==te||Pe.morphColors!==we||Pe.morphTargetsCount!==At||Pe.numLightProbeGrids!==Xa(S.state.lightProbeGridArray)?ht=!0:(Pe.outputColorSpace!==be||Pe.toneMapping!==Ee)&&(di=!0):(ht=!0,Pe.__version=$.version);let Yt=Pe.currentProgram;(ht===!0||di===!0)&&(Yt=di===!0?eh($,B,Z,be,Ee):rs($,B,Z),k&&$.isNodeMaterial&&k.onUpdateProgram($,Yt,Pe));let fi=!1,Yn=!1,as=!1,dt=Yt.getUniforms(),en=Pe.uniforms;if(xe.useProgram(Yt.program)&&(fi=!0,Yn=!0,as=!0),$.id!==j&&(j=$.id,Yn=!0),fi||F!==A){xe.buffers.depth.getReversed()&&A.reversedDepth!==!0&&(A._reversedDepth=!0,A.updateProjectionMatrix()),dt.setValue(H,"projectionMatrix",A.projectionMatrix),dt.setValue(H,"viewMatrix",A.matrixWorldInverse);let $t=dt.map.cameraPosition;$t!==void 0&&$t.setValue(H,An.setFromMatrixPosition(A.matrixWorld)),yt.logarithmicDepthBuffer&&dt.setValue(H,"logDepthBufFC",2/(Math.log(A.far+1)/Math.LN2)),($.isMeshPhongMaterial||$.isMeshToonMaterial||$.isMeshLambertMaterial||$.isMeshBasicMaterial||$.isMeshStandardMaterial||$.isShaderMaterial)&&dt.setValue(H,"isOrthographic",A.isOrthographicCamera===!0),F!==A&&(F=A,Yn=!0,as=!0)}if(Pe.needsLights&&(Qt.state.sunShadowMap.length>0&&dt.setValue(H,"sunShadowMap",Qt.state.sunShadowMap,Qe),Qt.state.directionalShadowMap.length>0&&dt.setValue(H,"directionalShadowMap",Qt.state.directionalShadowMap,Qe),Qt.state.spotShadowMap.length>0&&dt.setValue(H,"spotShadowMap",Qt.state.spotShadowMap,Qe),Qt.state.pointShadowMap.length>0&&dt.setValue(H,"pointShadowMap",Qt.state.pointShadowMap,Qe)),Z.isSkinnedMesh){dt.setOptional(H,Z,"bindMatrix"),dt.setOptional(H,Z,"bindMatrixInverse");let Et=Z.skeleton;Et&&(Et.boneTexture===null&&Et.computeBoneTexture(),dt.setValue(H,"boneTexture",Et.boneTexture,Qe))}Z.isBatchedMesh&&(dt.setOptional(H,Z,"batchingTexture"),dt.setValue(H,"batchingTexture",Z._matricesTexture,Qe),dt.setOptional(H,Z,"batchingIdTexture"),dt.setValue(H,"batchingIdTexture",Z._indirectTexture,Qe),dt.setOptional(H,Z,"batchingColorTexture"),Z._colorsTexture!==null&&dt.setValue(H,"batchingColorTexture",Z._colorsTexture,Qe));let $n=Q.morphAttributes;if(($n.position!==void 0||$n.normal!==void 0||$n.color!==void 0)&&R.update(Z,Q,Yt),(Yn||Pe.receiveShadow!==Z.receiveShadow)&&(Pe.receiveShadow=Z.receiveShadow,dt.setValue(H,"receiveShadow",Z.receiveShadow)),($.isMeshStandardMaterial||$.isMeshLambertMaterial||$.isMeshPhongMaterial)&&$.envMap===null&&B.environment!==null&&(en.envMapIntensity.value=B.environmentIntensity),en.dfgLUT!==void 0&&(en.dfgLUT.value=_b()),Yn){if(dt.setValue(H,"toneMappingExposure",C.toneMappingExposure),Pe.needsLights&&$a(en,as),_e&&$.fog===!0&&ge.refreshFogUniforms(en,_e),ge.refreshMaterialUniforms(en,$,fe,Te,S.state.transmissionRenderTarget[A.id]),Pe.needsLights&&Pe.numLightProbeGrids>0){let Et=b,$t=0;for(let pi of S.state.lightProbeGridArray)pi.texture!==null&&(Et.textures[$t]=pi.texture,Et.min[$t]=pi.boundingBox.min,Et.max[$t]=pi.boundingBox.max,Et.resolution[$t]=pi.resolution,Et.intensity[$t]=pi.intensity,$t++);for(let pi in Et)Et[pi].length=$t;en.probesSH.value=Et.textures,en.probesMin.value=Et.min,en.probesMax.value=Et.max,en.probesResolution.value=Et.resolution,en.probesIntensity.value=Et.intensity}mr.upload(H,qa(Pe),en,Qe)}if($.isShaderMaterial&&$.uniformsNeedUpdate===!0&&(mr.upload(H,qa(Pe),en,Qe),$.uniformsNeedUpdate=!1),$.isSpriteMaterial&&dt.setValue(H,"center",Z.center),dt.setValue(H,"modelViewMatrix",Z.modelViewMatrix),dt.setValue(H,"normalMatrix",Z.normalMatrix),dt.setValue(H,"modelMatrix",Z.matrixWorld),$.uniformsGroups!==void 0){let Et=$.uniformsGroups;for(let $t=0,pi=Et.length;$t<pi;$t++){let fd=Et[$t];Me.update(fd,Yt),Me.bind(fd,Yt)}}return Yt}function $a(A,B){A.ambientLightColor.needsUpdate=B,A.sunLights.needsUpdate=B,A.sunLightShadows.needsUpdate=B,A.directionalLights.needsUpdate=B,A.directionalLightShadows.needsUpdate=B,A.pointLights.needsUpdate=B,A.pointLightShadows.needsUpdate=B,A.spotLights.needsUpdate=B,A.spotLightShadows.needsUpdate=B,A.rectAreaLights.needsUpdate=B,A.hemisphereLights.needsUpdate=B}function Za(A){return A.isMeshLambertMaterial||A.isMeshToonMaterial||A.isMeshPhongMaterial||A.isMeshStandardMaterial||A.isShadowMaterial||A.isShaderMaterial&&A.lights===!0}this.getActiveCubeFace=function(){return K},this.getActiveMipmapLevel=function(){return Y},this.getRenderTarget=function(){return ee},this.setRenderTargetTextures=function(A,B,Q){let $=Ye.get(A);$.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,$.__autoAllocateDepthBuffer===!1&&($.__useRenderToTexture=!1),Ye.get(A.texture).__webglTexture=B,Ye.get(A.depthTexture).__webglTexture=$.__autoAllocateDepthBuffer?void 0:Q,$.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,B){let Q=Ye.get(A);Q.__webglFramebuffer=B,Q.__useDefaultFramebuffer=B===void 0},this.setRenderTarget=function(A,B=0,Q=0){ee=A,K=B,Y=Q;let $=null,Z=!1,_e=!1;if(A){let be=Ye.get(A);if(be.__useDefaultFramebuffer!==void 0){xe.bindFramebuffer(H.FRAMEBUFFER,be.__webglFramebuffer),U.copy(A.viewport),O.copy(A.scissor),re=A.scissorTest,xe.viewport(U),xe.scissor(O),xe.setScissorTest(re),j=-1;return}else if(be.__webglFramebuffer===void 0)Qe.setupRenderTarget(A);else if(be.__hasExternalTextures)Qe.rebindTextures(A,Ye.get(A.texture).__webglTexture,Ye.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){let $e=A.depthTexture;if(be.__boundDepthTexture!==$e){if($e!==null&&Ye.has($e)&&(A.width!==$e.image.width||A.height!==$e.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Qe.setupDepthRenderbuffer(A)}}let Re=A.texture;(Re.isData3DTexture||Re.isDataArrayTexture||Re.isCompressedArrayTexture)&&(_e=!0);let Be=Ye.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(Array.isArray(Be[B])?$=Be[B][Q]:$=Be[B],Z=!0):A.samples>0&&Qe.useMultisampledRTT(A)===!1?$=Ye.get(A).__webglMultisampledFramebuffer:Array.isArray(Be)?$=Be[Q]:$=Be,U.copy(A.viewport),O.copy(A.scissor),re=A.scissorTest}else U.copy(ze).multiplyScalar(fe).round(),O.copy(rt).multiplyScalar(fe).round(),re=wt;if(Q!==0&&($=L),xe.bindFramebuffer(H.FRAMEBUFFER,$)&&xe.drawBuffers(A,$),xe.viewport(U),xe.scissor(O),xe.setScissorTest(re),Z){let be=Ye.get(A.texture);H.framebufferTexture2D(H.FRAMEBUFFER,H.COLOR_ATTACHMENT0,H.TEXTURE_CUBE_MAP_POSITIVE_X+B,be.__webglTexture,Q)}else if(_e){let be=B;for(let Re=0;Re<A.textures.length;Re++){let Be=Ye.get(A.textures[Re]);H.framebufferTextureLayer(H.FRAMEBUFFER,H.COLOR_ATTACHMENT0+Re,Be.__webglTexture,Q,be)}}else if(A!==null&&Q!==0){let be=Ye.get(A.texture);H.framebufferTexture2D(H.FRAMEBUFFER,H.COLOR_ATTACHMENT0,H.TEXTURE_2D,be.__webglTexture,Q)}j=-1};function kn(A){let B=Ye.get(A);return(B.__readFormat!==A.format||B.__readType!==A.type)&&(B.__readFormat=A.format,B.__readType=A.type,B.__formatReadable=yt.textureFormatReadable(A.format),B.__typeReadable=yt.textureTypeReadable(A.type)),B}this.readRenderTargetPixels=function(A,B,Q,$,Z,_e,De,be=0){if(!(A&&A.isWebGLRenderTarget)){Ke("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Re=Ye.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&De!==void 0&&(Re=Re[De]),Array.isArray(Re)&&(Re=Re[0]),Re){let Be=xe.getBoundFramebuffer(H.READ_FRAMEBUFFER);xe.bindFramebuffer(H.READ_FRAMEBUFFER,Re);try{let $e=A.textures[be],D=$e.format,G=$e.type;A.textures.length>1&&H.readBuffer(H.COLOR_ATTACHMENT0+be);let te=kn($e);if(te.__formatReadable===!1){Ke("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(te.__typeReadable===!1){Ke("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}B>=0&&B<=A.width-$&&Q>=0&&Q<=A.height-Z&&H.readPixels(B,Q,$,Z,de.convert(D),de.convert(G),_e)}finally{xe.bindFramebuffer(H.READ_FRAMEBUFFER,Be)}}},this.readRenderTargetPixelsAsync=async function(A,B,Q,$,Z,_e,De,be=0){if(!(A&&A.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Re=Ye.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&De!==void 0&&(Re=Re[De]),Array.isArray(Re)&&(Re=Re[0]),Re)if(B>=0&&B<=A.width-$&&Q>=0&&Q<=A.height-Z){let Be=xe.getBoundFramebuffer(H.READ_FRAMEBUFFER);xe.bindFramebuffer(H.READ_FRAMEBUFFER,Re);let $e=A.textures[be],D=$e.format,G=$e.type;A.textures.length>1&&H.readBuffer(H.COLOR_ATTACHMENT0+be);let te=kn($e);if(te.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(te.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let we=H.createBuffer();H.bindBuffer(H.PIXEL_PACK_BUFFER,we),H.bufferData(H.PIXEL_PACK_BUFFER,_e.byteLength,H.STREAM_READ),H.readPixels(B,Q,$,Z,de.convert(D),de.convert(G),0),H.bindBuffer(H.PIXEL_PACK_BUFFER,null),xe.bindFramebuffer(H.READ_FRAMEBUFFER,Be);let Ee=H.fenceSync(H.SYNC_GPU_COMMANDS_COMPLETE,0);return H.flush(),await Zf(H,Ee,4),H.bindBuffer(H.PIXEL_PACK_BUFFER,we),H.getBufferSubData(H.PIXEL_PACK_BUFFER,0,_e),H.bindBuffer(H.PIXEL_PACK_BUFFER,null),H.deleteBuffer(we),H.deleteSync(Ee),_e}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(A,B=null,Q=0){let $=Math.pow(2,-Q),Z=Math.floor(A.image.width*$),_e=Math.floor(A.image.height*$),De=B!==null?B.x:0,be=B!==null?B.y:0;Qe.setTexture2D(A,0),xe.activeTexture(H.TEXTURE0),H.copyTexSubImage2D(H.TEXTURE_2D,Q,0,0,De,be,Z,_e),xe.unbindTexture()},this.copyTextureToTexture=function(A,B,Q=null,$=null,Z=0,_e=0){let De,be,Re,Be,$e,D,G,te,we,Ee=A.isCompressedTexture?A.mipmaps[_e]:A.image;if(Q!==null)De=Q.max.x-Q.min.x,be=Q.max.y-Q.min.y,Re=Q.isBox3?Q.max.z-Q.min.z:1,Be=Q.min.x,$e=Q.min.y,D=Q.isBox3?Q.min.z:0;else{let dt=Math.pow(2,-Z);De=Math.floor(A.width*dt),be=Math.floor(A.height*dt),A.isDataArrayTexture?Re=Ee.depth:A.isData3DTexture?Re=Math.floor(Ee.depth*dt):Re=1,Be=0,$e=0,D=0}$!==null?(G=$.x,te=$.y,we=$.z):(G=0,te=0,we=0);let Fe=de.convert(B.format),At=de.convert(B.type),Pe;B.isData3DTexture?(Qe.setTexture3D(B,0),Pe=H.TEXTURE_3D):B.isDataArrayTexture||B.isCompressedArrayTexture?(Qe.setTexture2DArray(B,0),Pe=H.TEXTURE_2D_ARRAY):(Qe.setTexture2D(B,0),Pe=H.TEXTURE_2D),xe.activeTexture(H.TEXTURE0),xe.pixelStorei(H.UNPACK_FLIP_Y_WEBGL,B.flipY),xe.pixelStorei(H.UNPACK_PREMULTIPLY_ALPHA_WEBGL,B.premultiplyAlpha),xe.pixelStorei(H.UNPACK_ALIGNMENT,B.unpackAlignment);let Qt=xe.getParameter(H.UNPACK_ROW_LENGTH),ht=xe.getParameter(H.UNPACK_IMAGE_HEIGHT),di=xe.getParameter(H.UNPACK_SKIP_PIXELS),Yt=xe.getParameter(H.UNPACK_SKIP_ROWS),fi=xe.getParameter(H.UNPACK_SKIP_IMAGES);xe.pixelStorei(H.UNPACK_ROW_LENGTH,Ee.width),xe.pixelStorei(H.UNPACK_IMAGE_HEIGHT,Ee.height),xe.pixelStorei(H.UNPACK_SKIP_PIXELS,Be),xe.pixelStorei(H.UNPACK_SKIP_ROWS,$e),xe.pixelStorei(H.UNPACK_SKIP_IMAGES,D);let Yn=A.isDataArrayTexture||A.isData3DTexture,as=B.isDataArrayTexture||B.isData3DTexture;if(A.isDepthTexture){let dt=Ye.get(A),en=Ye.get(B),$n=Ye.get(dt.__renderTarget),Et=Ye.get(en.__renderTarget);xe.bindFramebuffer(H.READ_FRAMEBUFFER,$n.__webglFramebuffer),xe.bindFramebuffer(H.DRAW_FRAMEBUFFER,Et.__webglFramebuffer);for(let $t=0;$t<Re;$t++)Yn&&(H.framebufferTextureLayer(H.READ_FRAMEBUFFER,H.COLOR_ATTACHMENT0,Ye.get(A).__webglTexture,Z,D+$t),H.framebufferTextureLayer(H.DRAW_FRAMEBUFFER,H.COLOR_ATTACHMENT0,Ye.get(B).__webglTexture,_e,we+$t)),H.blitFramebuffer(Be,$e,Be+De,$e+be,G,te,G+De,te+be,H.DEPTH_BUFFER_BIT,H.NEAREST);xe.bindFramebuffer(H.READ_FRAMEBUFFER,null),xe.bindFramebuffer(H.DRAW_FRAMEBUFFER,null)}else if(Z!==0||A.isRenderTargetTexture||Ye.has(A)){let dt=Ye.get(A),en=Ye.get(B);xe.bindFramebuffer(H.READ_FRAMEBUFFER,z),xe.bindFramebuffer(H.DRAW_FRAMEBUFFER,X);for(let $n=0;$n<Re;$n++)Yn?H.framebufferTextureLayer(H.READ_FRAMEBUFFER,H.COLOR_ATTACHMENT0,dt.__webglTexture,Z,D+$n):H.framebufferTexture2D(H.READ_FRAMEBUFFER,H.COLOR_ATTACHMENT0,H.TEXTURE_2D,dt.__webglTexture,Z),as?H.framebufferTextureLayer(H.DRAW_FRAMEBUFFER,H.COLOR_ATTACHMENT0,en.__webglTexture,_e,we+$n):H.framebufferTexture2D(H.DRAW_FRAMEBUFFER,H.COLOR_ATTACHMENT0,H.TEXTURE_2D,en.__webglTexture,_e),Z!==0?H.blitFramebuffer(Be,$e,Be+De,$e+be,G,te,G+De,te+be,H.COLOR_BUFFER_BIT,H.NEAREST):as?H.copyTexSubImage3D(Pe,_e,G,te,we+$n,Be,$e,De,be):H.copyTexSubImage2D(Pe,_e,G,te,Be,$e,De,be);xe.bindFramebuffer(H.READ_FRAMEBUFFER,null),xe.bindFramebuffer(H.DRAW_FRAMEBUFFER,null)}else as?A.isDataTexture||A.isData3DTexture?H.texSubImage3D(Pe,_e,G,te,we,De,be,Re,Fe,At,Ee.data):B.isCompressedArrayTexture?H.compressedTexSubImage3D(Pe,_e,G,te,we,Ee.width,Ee.height,Re,Fe,Ee.data):H.texSubImage3D(Pe,_e,G,te,we,De,be,Re,Fe,At,Ee):A.isDataTexture?H.texSubImage2D(H.TEXTURE_2D,_e,G,te,De,be,Fe,At,Ee.data):A.isCompressedTexture?H.compressedTexSubImage2D(H.TEXTURE_2D,_e,G,te,Ee.width,Ee.height,Fe,Ee.data):H.texSubImage2D(H.TEXTURE_2D,_e,G,te,De,be,Fe,At,Ee);xe.pixelStorei(H.UNPACK_ROW_LENGTH,Qt),xe.pixelStorei(H.UNPACK_IMAGE_HEIGHT,ht),xe.pixelStorei(H.UNPACK_SKIP_PIXELS,di),xe.pixelStorei(H.UNPACK_SKIP_ROWS,Yt),xe.pixelStorei(H.UNPACK_SKIP_IMAGES,fi),_e===0&&B.generateMipmaps===!0&&B.mipmapsAutoUpdate===!0&&H.generateMipmap(Pe),xe.unbindTexture()},this.initRenderTarget=function(A){Ye.get(A).__webglFramebuffer===void 0&&Qe.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?Qe.setTextureCube(A,0):A.isData3DTexture?Qe.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?Qe.setTexture2DArray(A,0):Qe.setTexture2D(A,0),xe.unbindTexture()},this.resetState=function(){K=0,Y=0,ee=null,xe.reset(),ye.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Gn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=ct._getDrawingBufferColorSpace(e),t.unpackColorSpace=ct._getUnpackColorSpace()}};var Bu=i=>i<=.04045?i/12.92:((i+.055)/1.055)**2.4,bb=i=>i<=.0031308?i*12.92:1.055*i**.4166666666666667-.055;function hc(i){let e=i.replace("#","");e.length<6&&(e=[...e.slice(0,3)].map(n=>n+n).join(""));let t=parseInt(e.slice(0,6),16);return Number.isNaN(t)?[.5,.5,.5]:[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255]}function uc([i,e,t]){let n=Bu(i),s=Bu(e),r=Bu(t),a=Math.cbrt(.4122214708*n+.5363325363*s+.0514459929*r),o=Math.cbrt(.2119034982*n+.6806995451*s+.1073969566*r),l=Math.cbrt(.0883024619*n+.2817188376*s+.6299787005*r);return[.2104542553*a+.793617785*o-.0040720468*l,1.9779984951*a-2.428592205*o+.4505937099*l,.0259040371*a+.7827717662*o-.808675766*l]}var Op=([i,e,t])=>{let n=(i+.3963377774*e+.2158037573*t)**3,s=(i-.1055613458*e-.0638541728*t)**3,r=(i-.0894841775*e-1.291485548*t)**3;return[4.0767416621*n-3.3077115913*s+.2309699292*r,-1.2684380046*n+2.6097574011*s-.3413193965*r,-.0041960863*n-.7034186147*s+1.707614701*r]};function Ae(i,e,t){let n=t*Math.PI/180;for(let s=e;s>0;s-=.004){let r=[i,s*Math.cos(n),s*Math.sin(n)];if(Op(r).every(a=>a>=-5e-4&&a<=1.0005))return r}return[i,0,0]}var dc=i=>Op(i).map(e=>Math.min(1,Math.max(0,bb(Math.max(0,e))))),kp=i=>{let[,e,t]=uc(hc(i));return Math.hypot(e,t)<.02?270:(Math.atan2(t,e)*180/Math.PI+360)%360},Bp=i=>{let[,e,t]=uc(hc(i));return Math.hypot(e,t)},Je=(i,e,t)=>[i[0]+(e[0]-i[0])*t,i[1]+(e[1]-i[1])*t,i[2]+(e[2]-i[2])*t],Mb=(i,e=1)=>{let[t,n,s]=dc(i).map(r=>Math.round(r*255));return e===1?`rgb(${t},${n},${s})`:`rgba(${t},${n},${s},${e})`},zp=(i,e)=>{for(let[t,n]of Object.entries(e))i.setProperty(`--${t}`,Mb(n)),i.setProperty(`--${t}-rgb`,dc(n).map(s=>Math.round(s*255)).join(" "))};var fc=class{constructor(e,t,n=60){V(this,"now",e);V(this,"least",t);V(this,"fps",n);V(this,"times",[]);V(this,"all",0);V(this,"slow",0);V(this,"rest",0);V(this,"from",null)}frame(e){this.times.push(e),this.all+=e;let t=this.times.length;if(t<45&&(t<9||this.all<2e3))return!1;let n=this.times.sort((r,a)=>r-a)[t>>1];this.times=[],this.all=0;let s=this.now;return this.look(n),this.now!==s}look(e){let t=1e3/this.fps*1.23;if(this.rest>0){this.rest--;return}if(this.from){if(e<=this.from.ms*.85)this.from=null;else if(this.from.tries>1||this.now<=this.least){this.now=this.from.now,this.from=null,this.fps>30?this.fps=30:this.rest=60;return}}if(this.slow=e>t?this.slow+1:0,e<=t&&(this.from=null),!(!this.slow||!this.from&&this.slow<2)){if(this.now<=this.least){this.fps=30;return}this.from={now:this.from?.now??this.now,ms:this.from?.ms??e,tries:(this.from?.tries??0)+1},this.now=Math.max(this.least,this.now*.8)}}};var Vp={weak:{sharp:1,detail:0,fps:30,lite:!0},middle:{sharp:1.25,detail:1,fps:60,lite:!0},strong:{sharp:1.5,detail:2,fps:60,lite:!1},whole:{sharp:2,detail:3,fps:60,lite:!1}};function Sb(i){let e=s=>Number(s.exec(i)?.[1]??NaN),t=e(/Adreno\D*(\d{3})/i);if(t)return t<530||t===610||t===702?"weak":t<640||t===710?"middle":"strong";if(/Mali-[T4]|PowerVR|Vivante|VideoCore|SwiftShader|llvmpipe/i.test(i))return"weak";let n=e(/Mali-G(\d+)/i);return n?n<=52||n===310?"weak":n<=72?"middle":"strong":/Immortalis|Xclipse|Apple/i.test(i)?"strong":"middle"}function wb({gpu:i="",memory:e=8,touch:t=!1,tall:n=900}){if(!t)return e<=2?"middle":"whole";let s=Sb(i);return s==="weak"||e<=2?"weak":/Apple/i.test(i)&&n<=736||e<=3?"middle":s}function Gp(i){let e=i?.getExtension("WEBGL_debug_renderer_info");return wb({gpu:String(i&&(e?i.getParameter(e.UNMASKED_RENDERER_WEBGL):i.getParameter(i.RENDERER))||""),memory:globalThis.navigator?.deviceMemory,touch:(globalThis.navigator?.maxTouchPoints??0)>0&&globalThis.matchMedia?.("(pointer: coarse)").matches===!0,tall:globalThis.screen?Math.max(screen.width,screen.height):void 0})}var pc=class{constructor(e){this.fps=e;this.due=0}turn(e){let t=1e3/this.fps;return e<this.due-4&&e>this.due-1e3?!1:(this.due=Math.abs(e-this.due)>t?e+t:this.due+t,!0)}};var Ab=[{name:["Baliza aberta","Open goal"],hint:["Desenhe o caminho da bola at\xE9 \xE0 baliza","Draw the way of the ball into the goal"],ball:[.6,13],aims:["goal","first","corner"]},{name:["O mais novo \xE0 baliza","The youngest in goal"],hint:["Aponte para longe das m\xE3os","Aim away from the hands"],ball:[-1.2,15],keeper:.1,tall:.78,aims:["goal","first","corner"]},{name:["D\xE1 a volta","Around"],hint:["Desenhe uma curva: a bola vai por onde for o dedo","Draw a bend: the ball goes where the finger went"],ball:[.4,17],foes:[{at:[.1,9.2]}],keeper:.2,aims:["goal","bend","first"]},{name:["O pneu","The tyre"],hint:["Passe a bola por dentro do pneu","Put the ball through the tyre"],ball:[-.5,12],tyre:[.2,1.22],aims:["goal","tyre","first"]},{name:["D\xE1 e corre","Give and go"],hint:["Acabe o tra\xE7o em cima de quem est\xE1 sozinho","End your line on whoever is free"],ball:[-2.6,24],mates:[{at:[1.9,15],run:[1.5,11.5]}],foes:[{at:[-1.6,15.5]}],keeper:.3,aims:["goal","first","corner"]},{name:["O cabrito","The goat"],hint:["Espere que o cabrito passe","Let the goat go by"],ball:[.9,16],goats:[{at:[-2.6,8.6],walk:[2.8,8.2]}],keeper:.2,aims:["goal","first","corner"]},{name:["Barreira","The wall"],ball:[1.7,18.5],foes:[{at:[.35,9.6]},{at:[.95,9.55]},{at:[1.55,9.6]}],keeper:.42,aims:["goal","bend","corner"]},{name:["O vaiv\xE9m","Back and forth"],ball:[-1.4,19],foes:[{at:[-2.6,10],walk:[1.6,10]},{at:[2.2,6.4],walk:[-1.4,6.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["Tabela","One two"],ball:[2.4,27],mates:[{at:[-1.6,19],run:[-1.9,17]},{at:[2.5,14],run:[1.9,9.8]}],foes:[{at:[1.5,18.6]},{at:[-.8,10.2]}],keeper:.5,aims:["goal","first","corner"]},{name:["Do canto da \xE1rea","From the edge"],ball:[-5.4,13],foes:[{at:[-3.4,8.2]},{at:[-2.6,7.8]}],keeper:.62,aims:["goal","bend","corner"]},{name:["Pneu ao canto","Tyre in the corner"],ball:[-1.2,15],foes:[{at:[.2,7.6]}],tyre:[1.62,1.3],keeper:.3,aims:["goal","tyre","bend"]},{name:["De longe","From far"],ball:[.2,26],foes:[{at:[-.9,15.5],walk:[.9,15.5]},{at:[1.9,9]},{at:[-2.2,9]}],keeper:.55,aims:["goal","bend","first"]},{name:["O pastor","The shepherd"],ball:[-.6,20.5],goats:[{at:[-3,13.2],walk:[2.4,12.8]},{at:[3.1,7.6],walk:[-2.4,8]}],foes:[{at:[.5,10.4]}],keeper:.5,aims:["goal","first","bend"]},{name:["Tr\xEAs toques","Three touches"],ball:[-2.8,30],mates:[{at:[2.7,23],run:[2.9,20.5]},{at:[-2.4,15],run:[-1.5,11.5]}],foes:[{at:[-1.2,23]},{at:[1.5,14.6]},{at:[-.5,7]}],keeper:.55,aims:["goal","first","bend"]},{name:["Corredor","The corridor"],ball:[.3,21],foes:[{at:[-.85,13.4]},{at:[1.15,13.2]},{at:[.15,7.2]}],keeper:.55,aims:["goal","bend","corner"]},{name:["Quase sem \xE2ngulo","Hardly an angle"],ball:[-6.3,5.2],foes:[{at:[-4.3,3.1]}],keeper:.45,aims:["goal","bend","corner"]},{name:["Por cima da barreira","Over the wall"],ball:[-1.4,17.5],foes:[{at:[-.9,9.4]},{at:[-.3,9.35]},{at:[.3,9.4]}],tyre:[-1.55,1.3],keeper:.35,aims:["goal","bend","tyre"]},{name:["No poste e dentro","In off the post"],ball:[1.1,15.5],foes:[{at:[.2,8.4],walk:[1.6,8.4]}],keeper:.6,aims:["goal","first","post"]},{name:["A final","The final"],ball:[2.2,29],mates:[{at:[-2.4,21],run:[-2.6,18.5]},{at:[2.8,15.5],run:[2.4,11.5]}],foes:[{at:[.9,21.5],walk:[2.2,21]},{at:[-1.4,11.8],walk:[.6,11.8]},{at:[1.2,6.6],walk:[-.6,6.6]}],keeper:.8,aims:["goal","first","corner"]},{name:["O dono da rua","King of the street"],ball:[-1.5,28],mates:[{at:[2.3,21],run:[2.5,18]},{at:[-2.7,16],run:[-2.3,11.5]}],foes:[{at:[.4,20.5],walk:[-1.6,20.5]},{at:[.6,12.5],walk:[2.2,12.5]},{at:[-.8,6.8]}],goats:[{at:[3.4,9.4],walk:[-.4,9.2]}],keeper:.92,aims:["goal","bend","first"]},{name:["Os gigantes","The giants"],hint:["Por cima n\xE3o d\xE1: contorne-os","There is no way over them: go around"],ball:[.3,16.5],foes:[{at:[-.45,8.8],tall:1.36},{at:[.5,8.8],tall:1.36}],keeper:.25,aims:["goal","bend","first"]},{name:["O pneu passeia","The tyre goes for a walk"],hint:["Aponte para onde o pneu vai estar","Aim at where the tyre will be"],ball:[.4,12.5],tyre:[0,1.2],swing:1.1,keeper:.2,tall:.8,aims:["goal","tyre","first"]},{name:["A miudagem","The little ones"],hint:["S\xE3o baixinhos: passe-lhes por cima","They are small: go over them"],ball:[-1.1,17],foes:[{at:[-1.3,8.2],tall:.7},{at:[-.75,8.1],tall:.66},{at:[-.2,8.15],tall:.72},{at:[.35,8.2],tall:.66}],keeper:.4,aims:["goal","first","corner"]},{name:["Contra-ataque","On the break"],ball:[-3.2,29],mates:[{at:[2.8,18.5],run:[1.9,15]}],foes:[{at:[-1.5,19.5]},{at:[-.9,7.4],walk:[.9,7.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["O rebanho","The herd"],ball:[.8,18],goats:[{at:[-3,12],walk:[2.6,11.8]},{at:[2.9,9],walk:[-2.6,9.2]},{at:[-2.4,6],walk:[2.4,6.2]}],keeper:.3,aims:["goal","first","corner"]},{name:["M\xE3os compridas","Long arms"],hint:["Quem est\xE1 \xE0 baliza chega longe: s\xF3 o canto serve","This keeper reaches far: only the corner will do"],ball:[-.8,17],keeper:.34,tall:1.22,aims:["goal","corner","bend"]},{name:["Ziguezague","Zigzag"],ball:[-.4,22],foes:[{at:[-.9,15.5]},{at:[.7,11.8]},{at:[-.7,8.2]},{at:[.9,5]}],keeper:.35,aims:["goal","bend","first"]},{name:["Pneu fugitivo","Runaway tyre"],ball:[1.3,16],foes:[{at:[.4,8],walk:[-1,8]}],tyre:[.4,1.28],swing:1.3,keeper:.25,aims:["goal","tyre","bend"]},{name:["Do meio da rua","From halfway"],ball:[-.3,31],foes:[{at:[.4,17]},{at:[-1.6,10],walk:[1.4,10]}],keeper:.45,aims:["goal","bend","corner"]},{name:["A correr","On the run"],hint:["Estes correm: escolha bem o momento","These ones run: pick your moment"],ball:[.6,18.5],foes:[{at:[-2.8,11],walk:[2.8,11],quick:2.1},{at:[2.6,6.8],walk:[-2.6,6.8],quick:1.7}],keeper:.45,aims:["goal","first","bend"]},{name:["Todos \xE0 bola","After the ball"],hint:["Correm para a bola a cada toque: chame-os e passe","They run for the ball at each touch: draw them in and pass"],ball:[-2.4,25],mates:[{at:[2.7,20.5],run:[2.9,18]},{at:[-2.7,14],run:[-1.9,12.5]}],foes:[{at:[.4,13.2],hunts:!0},{at:[1.5,11.3],hunts:!0},{at:[.4,5.3],hunts:!0}],keeper:.45,aims:["goal","first","corner"]},{name:["M\xE3e e filhos","Mother and children"],ball:[1.6,18],foes:[{at:[.7,9],walk:[1.5,9],tall:1.34},{at:[0,8.4],tall:.66},{at:[-.7,8.4],tall:.7}],keeper:.5,aims:["goal","corner","bend"]},{name:["Tabela com pressa","One two in a hurry"],ball:[-2.2,28],mates:[{at:[1.9,20.5],run:[2.1,17]},{at:[-2.6,14],run:[-1.4,9.6]}],foes:[{at:[-.4,21],walk:[-1.8,21],quick:1.6},{at:[.9,10.8],quick:1.6,walk:[1.9,10.8]},{at:[.7,6.2]}],keeper:.55,aims:["goal","first","corner"]},{name:["Do outro canto","From the other corner"],ball:[6.2,6.4],foes:[{at:[4.1,4.1],tall:1.2}],goats:[{at:[2.6,3.2],walk:[-1.8,3.4]}],keeper:.45,aims:["goal","bend","corner"]},{name:["Hora do pasto","Grazing time"],ball:[-1.2,22],goats:[{at:[-3.2,14.6],walk:[2.2,14.2]},{at:[3,7],walk:[-2.2,7.2]}],foes:[{at:[.2,10.6],walk:[-1.4,10.6]},{at:[1.5,9.8],tall:.7}],keeper:.5,aims:["goal","first","bend"]},{name:["Beijo no poste","Kiss the post"],ball:[-1.4,17],foes:[{at:[-.7,9],tall:1.3},{at:[1.2,7.4],walk:[-.2,7.4]}],keeper:.55,aims:["goal","post","bend"]},{name:["Quatro toques","Four touches"],ball:[2.6,33],mates:[{at:[-2.2,27],run:[-2.4,24.5]},{at:[2.4,20],run:[2.5,17.5]},{at:[-2,13.5],run:[-1.2,10.5]}],foes:[{at:[.8,26.5]},{at:[-.7,18.8]},{at:[1.2,12]},{at:[.4,6.4],walk:[-.8,6.4]}],keeper:.55,aims:["goal","first","corner"]},{name:["A muralha","The rampart"],ball:[.2,19.5],foes:[{at:[-1.2,10],tall:1.36},{at:[-.4,9.9],tall:1.36},{at:[.4,9.9],tall:1.36},{at:[1.15,10],tall:.66}],keeper:.36,aims:["goal","bend","corner"]},{name:["Agulha no palheiro","Needle in a haystack"],ball:[-.9,20],foes:[{at:[-1.8,12],walk:[1.2,12],quick:1.4},{at:[.6,7.6],tall:.72}],goats:[{at:[2.8,9.8],walk:[-2.2,9.6]}],tyre:[-.3,1.34],swing:1.2,keeper:.4,aims:["goal","tyre","first"]},{name:["A desforra","The rematch"],ball:[-2.4,30],mates:[{at:[2.2,22],run:[2.6,19]},{at:[-2.6,15],run:[-2,11]}],foes:[{at:[0,22],walk:[-1.8,22],quick:1.4},{at:[1,12.4],walk:[-.6,12.4]},{at:[-1.1,7],tall:1.3},{at:[.5,5],walk:[-.3,5]}],keeper:.86,tall:1.14,aims:["goal","bend","corner"]},{name:["A lenda do bairro","Legend of the street"],ball:[1.8,32],mates:[{at:[-2.5,24.5],run:[-2.6,21.5]},{at:[2.7,18],run:[2.6,14.5]},{at:[-2.3,13.5],run:[-1.6,11.6]}],foes:[{at:[1.5,18.6],hunts:!0},{at:[-1,12.6],hunts:!0},{at:[.9,8.4],tall:1.34},{at:[-1,7.2],tall:1.3},{at:[-.4,4.4],walk:[.7,4.4],quick:1.5}],goats:[{at:[3.3,12.4],walk:[-.8,12.2]}],keeper:.92,tall:1.14,aims:["goal","first","bend"]},{name:["Futebol de fim de tarde","Late afternoon football"],ball:[-1.6,17.5],foes:[{at:[-.7,10],walk:[.9,10]},{at:[.9,6],tall:.7}],keeper:.4,aims:["goal","first","corner"]},{name:["O port\xE3o","The gate"],hint:["H\xE1 uma porta entre os dois gigantes","There is a door between the two giants"],ball:[.2,18],foes:[{at:[-1.15,9],tall:1.36},{at:[1,9],tall:1.36}],keeper:.42,aims:["goal","bend","corner"]},{name:["Cabrito na \xE1rea","A goat in the box"],ball:[2.6,26],mates:[{at:[-2,17],run:[-1.7,13.5]}],foes:[{at:[1.9,18.6]},{at:[-.4,6.8],walk:[-1.6,6.8]}],goats:[{at:[2.9,9.6],walk:[-2.4,9.4]}],keeper:.45,aims:["goal","first","corner"]},{name:["Pneu e tabela","Tyre and one two"],ball:[-2.6,25],mates:[{at:[2.1,17],run:[1.7,13.5]}],foes:[{at:[-.8,17.4]},{at:[.6,7.6]}],tyre:[-.7,1.26],keeper:.35,aims:["goal","tyre","first"]},{name:["Escadinha","Little steps"],hint:["Do mais baixo ao mais alto: escolha o lado","From the shortest to the tallest: pick a side"],ball:[.5,18.5],foes:[{at:[-1.2,9.2],tall:.66},{at:[-.5,9.1],tall:.86},{at:[.2,9.1],tall:1.1},{at:[.95,9.2],tall:1.36}],keeper:.45,aims:["goal","bend","corner"]},{name:["Sem parar","Without a rest"],ball:[-.7,20],foes:[{at:[-2.4,12.6],walk:[2.2,12.6],quick:1.5},{at:[2.2,9],walk:[-2.2,9],quick:1.8},{at:[-1.4,5.6],walk:[1.4,5.6]}],keeper:.4,aims:["goal","first","bend"]},{name:["Livre \xE0 entrada","Free kick on the edge"],ball:[-2.6,16],foes:[{at:[-2.05,7.6],tall:1.1},{at:[-1.45,7.4]},{at:[-.85,7.3],tall:1.1}],keeper:.5,aims:["goal","bend","corner"]},{name:["Atr\xE1s de si","Right behind"],hint:["Passe antes que cheguem","Pass before they get there"],ball:[2.2,27],mates:[{at:[-2.4,21.5],run:[-2.6,19]},{at:[2.5,15],run:[1.8,12.5]}],foes:[{at:[-.3,14],hunts:!0},{at:[-1.4,11.5],hunts:!0},{at:[-.5,6],walk:[.8,6]}],keeper:.5,aims:["goal","first","corner"]},{name:["Linha de fundo","By the goal line"],ball:[-5.8,6.6],foes:[{at:[-3.8,4.4]},{at:[-1.7,3.4],walk:[.4,3.4],tall:.72}],keeper:.5,aims:["goal","bend","corner"]},{name:["A transum\xE2ncia","Moving the herd"],ball:[1,23],goats:[{at:[-3.2,15.4],walk:[2.6,15.2]},{at:[3.2,11.4],walk:[-2.6,11.6]},{at:[-3,7.6],walk:[2.6,7.4]}],foes:[{at:[.3,9.6],tall:1.2}],keeper:.45,aims:["goal","first","bend"]},{name:["Mira de el\xE1stico","Slingshot aim"],ball:[-1.8,18.5],foes:[{at:[-1.2,9.8],tall:1.3},{at:[.7,7.2],walk:[-.7,7.2]}],tyre:[.5,1.3],swing:1.25,keeper:.35,aims:["goal","tyre","bend"]},{name:["O gigante \xE0 baliza","The giant in goal"],hint:["Quase tapa a baliza: rente ao poste","Nearly fills the goal: close to the post"],ball:[.9,18],foes:[{at:[.4,9],tall:.7}],keeper:.38,tall:1.26,aims:["goal","corner","bend"]},{name:["Zigue, zague e golo","Zig, zag and goal"],ball:[-2.6,32],mates:[{at:[2.4,25.5],run:[2.6,23]},{at:[-2.4,19],run:[-2.5,16.5]},{at:[1.8,13.5],run:[1.2,11]}],foes:[{at:[-.8,25.5]},{at:[.6,18],quick:1.3,walk:[1.8,18]},{at:[-1,11.6]},{at:[.3,6.6],walk:[-.9,6.6]}],keeper:.6,aims:["goal","first","corner"]},{name:["A porta girat\xF3ria","The revolving door"],ball:[.3,20],foes:[{at:[-1.5,10],tall:1.34},{at:[1.4,10],tall:1.34},{at:[-1.1,8.4],walk:[1.1,8.4],quick:1.5}],keeper:.38,aims:["goal","first","bend"]},{name:["No ferro","Off the woodwork"],ball:[2,19],foes:[{at:[1.1,10.4]},{at:[.4,10.3],tall:1.2},{at:[-1,6.4],walk:[.4,6.4]}],keeper:.55,aims:["goal","post","bend"]},{name:["A festa do pasto","The pasture party"],ball:[2.4,29],mates:[{at:[-2.3,21.5],run:[-2.5,19]},{at:[2.5,15],run:[2,12.5]}],foes:[{at:[.4,21.8],quick:1.4,walk:[1.6,21.8]},{at:[-.8,7.6],tall:1.3}],goats:[{at:[3.2,9.8],walk:[-1.6,9.6]},{at:[-3.2,5.4],walk:[1.8,5.6]}],keeper:.6,aims:["goal","first","corner"]},{name:["Do lado de l\xE1","From the other side"],ball:[-.4,32],foes:[{at:[-1.4,18],walk:[.6,18]},{at:[1.3,11],tall:1.3},{at:[-.9,6.4],tall:.72}],keeper:.42,aims:["goal","bend","corner"]},{name:["A meia-final","The semi-final"],ball:[-2.2,31],mates:[{at:[2.5,23.5],run:[2.7,20.5]},{at:[-2.6,16],run:[-1.9,12]}],foes:[{at:[2.6,13.4],hunts:!0},{at:[1.7,10.6],hunts:!0},{at:[.8,7.4],tall:1.32},{at:[-.6,5],walk:[.5,5],quick:1.3}],keeper:.8,tall:1.1,aims:["goal","bend","corner"]},{name:["O trumuno da vida","The game of a lifetime"],ball:[-1.9,33],mates:[{at:[2.5,25.5],run:[2.7,22.5]},{at:[-2.7,19],run:[-2.6,15.5]},{at:[2.3,14],run:[1.6,11.8]}],foes:[{at:[-1.4,19],hunts:!0},{at:[1,13],hunts:!0},{at:[-.9,8.6],tall:1.36},{at:[1,7.4],tall:1.32},{at:[.5,4.6],walk:[-.8,4.6],quick:1.6}],goats:[{at:[-3.3,12.6],walk:[.8,12.4]},{at:[3.2,6],walk:[-1.4,6.2]}],keeper:.94,tall:1.16,aims:["goal","first","bend"]}],sn=Ab.map((i,e)=>({id:e+1,...i}));var Ne=(i,e,t)=>i+(e-i)*t,Ue=(i,e=0,t=1)=>Math.min(t,Math.max(e,i)),Xe=(i,e,t)=>{let n=Ue((t-i)/(e-i));return n*n*(3-2*n)},Fn=(i,e,t,n)=>Ne(i,e,1-Math.exp(-t*n));function Un(i){let e=i>>>0;return()=>{e=e+1831565813>>>0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function Ti(i,e=!0){let t=0,n=i.map(u=>{let d=u.g.index?u.g.toNonIndexed():u.g.clone();return u.m&&d.applyMatrix4(u.m),t+=d.getAttribute("position").count,d}),s=new Float32Array(t*3),r=new Float32Array(t*3),a=new Float32Array(t*3),o=new E,l=new E,c=0;n.forEach((u,d)=>{let f=u.getAttribute("position"),m=u.getAttribute("normal"),y=i[d].c??new We(1,1,1),p=i[d].shade;s.set(f.array,c*3),r.set(m.array,c*3);for(let g=0;g<f.count;g++){let v=p?p(o.fromBufferAttribute(f,g),l.fromBufferAttribute(m,g)):1;a[(c+g)*3]=y.r*v,a[(c+g)*3+1]=y.g*v,a[(c+g)*3+2]=y.b*v}c+=f.count,u.dispose()});let h=new ut;return h.setAttribute("position",new Ve(s,3)),h.setAttribute("normal",new Ve(r,3)),e&&h.setAttribute("color",new Ve(a,3)),h}ut.prototype.computeOut=function(){let i=this.getAttribute("position"),e=this.getAttribute("normal"),t=0;for(let n=0;n<i.count;n++)t+=i.getX(n)*e.getX(n)+i.getZ(n)*e.getZ(n);if(t<0){for(let n=0;n<e.count;n++)e.setXYZ(n,-e.getX(n),-e.getY(n),-e.getZ(n));for(let n=0;n<i.count;n+=3){let s=[i.getX(n),i.getY(n),i.getZ(n)],r=[e.getX(n),e.getY(n),e.getZ(n)];i.setXYZ(n,i.getX(n+1),i.getY(n+1),i.getZ(n+1)),i.setXYZ(n+1,s[0],s[1],s[2]),e.setXYZ(n,e.getX(n+1),e.getY(n+1),e.getZ(n+1)),e.setXYZ(n+1,r[0],r[1],r[2])}}return this};var ft=.145,Sn=32;function Ei(i,e,t,n,s,r=-1){let a=Math.max(.001,Math.hypot(e.x-i.x,e.z-i.z)),o=new Float32Array(Sn+1),l=0;for(let u=0;u<=Sn;u++)o[u]=Ue(t[u]??0,-.34*a,.34*a),Math.abs(o[u])>Math.abs(l)&&(l=o[u]);o[0]=o[Sn]=0;let c=a*(1+1.6*(l/a)**2)/n,h=s==="ground"?0:s==="pass"?Math.min(.16,.16*a*.1):9.8*c*c/8;return{a:i.clone(),b:e.clone(),lat:o,h,T:c,kind:s,to:r,bend:l,speed:n}}function kt(i,e,t){let n=i.b.x-i.a.x,s=i.b.z-i.a.z,r=Math.hypot(n,s)||1,a=Ue(e)*Sn,o=Math.min(Sn-1,Math.floor(a)),l=Ne(i.lat[o],i.lat[o+1],a-o);return t.set(i.a.x+n*e-s/r*l,Math.max(ft,Ne(i.a.y,i.b.y,e)+4*i.h*e*(1-e)),i.a.z+s*e+n/r*l)}var Hp=new E;function Ca(i,e,t){let s=Math.max(0,e-.02),r=Math.min(1,e+.02);return kt(i,r,t),kt(i,s,Hp),t.sub(Hp).divideScalar((r-s)*i.T)}var Pa=(i,e=0)=>Float32Array.from({length:Sn+1},(t,n)=>{let s=n/Sn;return i*4*s*(1-s)*(1+e*(s-.5))});var Ri=1/120,Bt={w:5,h:2.1,d:1.7,r:.055},si={r:.5,t:.12},zu={z:-4.45,h:1.3},Vu={pace:3.7,run:.95,takes:.9},Kt={bend:2.25,across:1.5,run:.1,hop:.17,plant:.14,fly:.34,lift:.55,low:1.05,z:.22},un={low:.85,away:1.05,takes:.66,least:.44,after:.36,leg:.8,hips:.4,z:.3},Ia=.92;function Gu(i,e){let t=Ue(e/i.takes+1),n=Ue(e/un.after),s=.77*i.size,r=un.hips*i.size;if(n>0){let c=1-(1-n)**2;return{x:i.to,y:Ne(r,s,c*c),round:Ne(i.round,Math.PI*2,c),u:1,after:n}}let a=Xe(0,.24,t),o=Xe(.2,.62,t),l=Xe(.74,1,t);return{x:Ne(i.from,i.to,Xe(.1,.94,t)),y:Ne(Ne(Ne(s,.52*i.size,a),.84*i.size,o),r,l),round:i.round*Ne(Ue((t-.12)/.88),Xe(.08,1.12,t),.5),u:t,after:n}}var Xn=new E,Ht=new E,Tb=9.8,ri=class i{constructor(e,t=()=>{},n=1){V(this,"level",e);V(this,"tell",t);V(this,"seed",n);V(this,"phase","aim");V(this,"t",0);V(this,"time",0);V(this,"ticks",0);V(this,"drawn",[]);V(this,"ball",{p:new E,v:new E,r:ft,mode:"still",roll:new E,was:new E});V(this,"bodies",[]);V(this,"me");V(this,"keeper",null);V(this,"goats",[]);V(this,"tyre",null);V(this,"path",null);V(this,"s",0);V(this,"passes",0);V(this,"scored",!1);V(this,"hitPost",!1);V(this,"shot",null);V(this,"script",null);V(this,"line",0);V(this,"left",0);V(this,"rnd",Un(1));V(this,"read",{at:9,done:!1});V(this,"spring",null);V(this,"trick",!1);V(this,"wheel",null);this.reset()}reset(e=this.level){this.level=e,this.phase="aim",this.t=this.time=this.left=this.ticks=this.line=0,this.drawn.length=0,this.passes=0,this.scored=this.hitPost=!1,this.path=this.shot=this.spring=this.wheel=null,this.rnd=Un(e.id*977+this.seed);let t=(s,r,[a,o],l)=>({kind:s,n:r,at:new E(a,0,o),yaw:0,home:new E(a,0,o),to:l?new E(l[0],0,l[1]):null,pace:0,state:s==="foe"||s==="keeper"?"ready":"stand",t:0,jump:null,dive:null,size:s==="keeper"?e.tall??1:s==="foe"?e.foes[r-1].tall??1:1,quick:s==="foe"?e.foes[r-1].quick??1:1,hunt:s==="foe"&&e.foes[r-1].hunts?0:null,seed:r*1.7+e.id,was:new E(a,0,o)});this.ball.p.set(e.ball[0],ft,e.ball[1]),this.ball.was.copy(this.ball.p),this.ball.v.set(0,0,0),this.ball.roll.set(0,0,0),this.ball.mode="still";let n=Xn.set(-e.ball[0],0,-e.ball[1]).normalize();this.me=t("me",0,[e.ball[0]-n.x*.95+n.z*.34,e.ball[1]-n.z*.95-n.x*.34]),this.keeper=e.keeper===void 0?null:t("keeper",9,[0,.5]),this.bodies=[this.me,...(e.mates??[]).map((s,r)=>t("mate",r+1,s.at,s.run)),...(e.foes??[]).map((s,r)=>t("foe",r+1,s.at,s.walk)),...this.keeper?[this.keeper]:[]],this.goats=(e.goats??[]).map((s,r)=>({at:new E(s.at[0],0,s.at[1]),was:new E(s.at[0],0,s.at[1]),home:new E(s.at[0],0,s.at[1]),to:new E(s.walk[0],0,s.walk[1]),yaw:Math.atan2(s.walk[0]-s.at[0],s.walk[1]-s.at[1]),speed:0,hop:0,seed:r*1.9})),this.tyre=e.tyre?{x:e.tyre[0],y:e.tyre[1],hits:0,push:0,through:!1}:null;for(let s of this.goats)this.graze(s,0),s.was.copy(s.at);for(let s of this.bodies)this.face(s,s===this.me?new E(0,0,0):this.ball.p,1)}face(e,t,n){let r=Math.atan2(t.x-e.at.x,t.z-e.at.z)-e.yaw;r-=Math.round(r/(Math.PI*2))*Math.PI*2,e.yaw+=r*n}set(e,t){e.state!==t&&(e.state=t,e.t=0)}get holder(){return this.me}mates(){return this.bodies.filter(e=>e.kind==="mate"&&e!==this.me)}soon(e,t,n){let s=e.to??e.home,r=Math.hypot(s.x-e.at.x,s.z-e.at.z),a=Math.max(0,t-.1)*5.4;return n.copy(e.at).lerp(s,r<.01?1:Ue(a/r))}play(e){this.phase==="aim"&&(this.path=e,this.phase="strike",this.t=0,this.s=0,this.set(this.me,"strike"),e.kind!=="pass"&&(this.shot=e),this.drawn.push({at:this.ticks,path:e}))}get between(){return this.left/Ri}step(e){for(this.left+=e;this.left>=Ri;)this.left-=Ri,this.tick(Ri)}tick(e){let t=this.script?.[this.line];t&&this.ticks>=t.at&&(this.line++,this.play(typeof t.path=="function"?t.path(this.ball.p):t.path)),this.time+=e,this.t+=e,this.ticks++,this.ball.was.copy(this.ball.p);for(let n of this.bodies)n.was.copy(n.at);for(let n of this.bodies)this.move(n,e);this.hang();for(let n of this.goats)n.was.copy(n.at),this.graze(n,e);if(this.phase==="strike"){let n=this.path,s=this.me,r=Ca(n,0,Xn).setY(0).normalize(),a=Xe(0,.27,this.t);s.yaw=Ne(s.yaw,s.yaw+Cb(s.yaw,Math.atan2(r.x,r.z)),1-Math.exp(-e*16)),Ht.set(this.ball.p.x-r.x*.43+r.z*.1,0,this.ball.p.z-r.z*.43-r.x*.1),s.at.lerp(Ht,Ue(a*.3+.02)),this.t>=.36&&(this.phase="fly",this.t=0,this.ball.mode="path",this.launch(),this.tell({kind:"strike"}))}else(this.phase==="fly"||this.phase==="after")&&this.fly(e)}hang(){this.tyre&&this.level.swing&&!this.tyre.hits&&this.phase!=="after"&&(this.tyre.x=this.level.tyre[0]+this.level.swing*Math.sin(this.time*1.15))}graze(e,t){e.hop>0&&(e.hop=Math.max(0,e.hop-t));let n=Xn.subVectors(e.to,e.home).length(),s=n/1.55,r=.9,a=2*(s+r),o=(this.time+.35*s+e.seed)%a,l=o>s+r,c=Ue((l?o-s-r:o)/s),h=c*c*(3-2*c);e.at.lerpVectors(l?e.to:e.home,l?e.home:e.to,h),e.speed=c<1?6*c*(1-c)*n/s:0,e.yaw=Math.atan2(e.to.x-e.home.x,e.to.z-e.home.z)+(l?Math.PI:0)}launch(){let e=this.path;for(let n of this.bodies){if(n.kind==="mate"&&n!==this.me&&n.to&&this.set(n,"run"),n.kind!=="foe")continue;n.hunt!==null&&(n.hunt=Vu.run);let s=9,r=0;for(let l=2;l<=40;l++){kt(e,l/40,Ht);let c=Math.hypot(Ht.x-n.at.x,Ht.z-n.at.z);c<s&&(s=c,r=l/40)}kt(e,r,Ht);let a=r*e.T,o=Math.max(0,a-.24)*2.1;if(s<1.7&&a>.1){let l=Math.min(s,o,.62);n.to=n.at.clone().add(Xn.set(Ht.x-n.at.x,0,Ht.z-n.at.z).setLength(s>.05?l:0)),n.home.copy(n.at),Ht.y>1.05*n.size&&Ht.y<2.35*n.size&&(n.jump={t:0,at:a,h:.42*n.size}),Ht.y<2.4*n.size&&(n.state="block",n.t=0)}}this.wheel=null,this.spring=this.keeper?Eb(e):null,this.read={at:this.keeper?Ne(.3,.13,this.level.keeper):9,done:!1};let t=this.trick&&this.keeper?Rb(e,this.keeper.at.x):null;t&&this.scores()&&([this.wheel,this.spring]=[t,null])}scores(){let e=new i(this.level,()=>{},this.seed),t=n=>Object.fromEntries(Object.entries(n).map(([s,r])=>[s,r instanceof E?r.clone():r&&typeof r=="object"?t(r):r]));e.bodies=this.bodies.map(t),e.me=e.bodies[this.bodies.indexOf(this.me)],e.keeper=e.bodies[this.bodies.indexOf(this.keeper)],e.goats=this.goats.map(t),e.tyre=this.tyre&&t(this.tyre),Object.assign(e.ball,t(this.ball)),e.read={...this.read},[e.phase,e.t,e.time,e.path,e.shot,e.s,e.passes,e.spring]=["fly",this.t,this.time,this.path,this.shot,this.s,this.passes,this.spring];for(let n=0;n<480&&e.phase==="fly";n++)e.tick(Ri);return e.scored}fly(e){let t=this.ball,n=Xn.copy(t.p);if(t.mode==="path"){let s=this.path;if(this.s+=e/s.T,this.s>=1){if(s.kind==="pass"){let r=this.bodies.find(a=>a.kind!=="foe"&&a.kind!=="keeper"&&a.n===s.to&&a!==this.me);if(r&&Math.hypot(r.at.x-s.b.x,r.at.z-s.b.z)<1.3){this.receive(r);return}}kt(s,1,t.p),Ca(s,1,t.v),t.mode="free"}else kt(s,this.s,t.p),t.v.subVectors(t.p,n).divideScalar(e)}else if(t.mode==="free"){if(t.v.y-=Tb*e,t.v.multiplyScalar(1-.1*e),t.p.addScaledVector(t.v,e),t.p.y<ft)if(t.p.y=ft,t.v.y<-.7)this.tell({kind:"bounce",v:-t.v.y,x:t.p.x,z:t.p.z}),t.v.y*=-.52,t.v.x*=.82,t.v.z*=.82;else{t.v.y=0;let s=Math.exp(-e*.9);t.v.x*=s,t.v.z*=s}this.netting(e)}else if(t.mode==="held"&&this.keeper){let s=this.keeper.dive?.hands;s&&t.p.lerp(s,.5);return}t.roll.set(t.v.z,0,-t.v.x).multiplyScalar(1/ft),t.mode!=="held"&&this.meet(n),this.phase==="fly"&&this.judge(n)}meet(e){let t=this.ball,n=Bt;for(let s of[-n.w/2,n.w/2]){let r=t.p.x-s,a=t.p.z,o=Math.hypot(r,a),l=ft+n.r;o<l&&t.p.y<n.h+.05&&this.bump(r/o,0,a/o,l-o,.62,"post")}{let s=t.p.y-n.h,r=t.p.z,a=Math.hypot(s,r),o=ft+n.r;a<o&&Math.abs(t.p.x)<n.w/2+.1&&this.bump(0,s/a,r/a,o-a,.62,"post")}if(t.p.z<zu.z+ft&&t.p.y<zu.h&&this.bump(0,0,1,zu.z+ft-t.p.z,.45,"wall"),this.tyre){let s=this.tyre,r=t.p.x-s.x,a=t.p.y-s.y,o=Math.hypot(r,a)||1e-6,l=r-r/o*si.r,c=a-a/o*si.r,h=Math.hypot(l,c,t.p.z)||1e-6,u=ft*.8+si.t;if(h<u){let d=t.v.z;this.bump(l/h,c/h,t.p.z/h,u-h,.45,"tyre"),d<-1&&(s.hits++,s.push=Ue(d*.13,-3.2,0),this.tell({kind:"tyre"}))}}for(let s of this.goats){let r=Math.sin(s.yaw),a=Math.cos(s.yaw),o=Ue((t.p.x-s.at.x)*r+(t.p.z-s.at.z)*a,-.3,.42),l=t.p.x-s.at.x-r*o,c=t.p.y-(o>.3?.78:.6),h=t.p.z-s.at.z-a*o,u=Math.hypot(l,c,h),d=ft+.17;u<d&&(this.bump(l/u,c/u,h/u,d-u,.4,"block"),s.hop||(s.hop=.62,this.tell({kind:"goat"})),this.lose("goat"))}for(let s of this.bodies){if(s.kind!=="foe"&&s.kind!=="keeper")continue;if(s.kind==="keeper"){this.phase==="fly"&&!this.scored&&this.save(s);continue}let r=t.p.x-s.at.x,a=t.p.z-s.at.z,o=Math.hypot(r,a),l=.21*s.size+ft,c=t.p.y-s.at.y;o<l&&c>0&&c<1.62*s.size&&(this.bump(r/(o||1),.12,a/(o||1),l-o,.34,"block"),this.phase==="fly"&&(this.tell({kind:"block",n:s.n}),this.lose("blocked")))}}bump(e,t,n,s,r,a){let o=this.ball,l=o.v.x*e+o.v.y*t+o.v.z*n;o.mode="free",o.p.x+=e*s,o.p.y+=t*s,o.p.z+=n*s,!(l>=0)&&(o.v.x-=(1+r)*l*e,o.v.y-=(1+r)*l*t,o.v.z-=(1+r)*l*n,a==="block"&&o.v.multiplyScalar(.72),a==="post"&&(this.hitPost=!0,this.tell({kind:"post"})))}netting(e){let t=this.ball,n=Bt;if(!this.scored||t.p.z>0)return;let s=(l,c,h,u)=>{if(u<=0)return;let d=t.v.x*l+t.v.y*c+t.v.z*h,f=620*u-30*d;t.v.x+=l*f*e,t.v.y+=c*f*e,t.v.z+=h*f*e;let m=Math.exp(-e*7);t.v.multiplyScalar(m)},r=Math.hypot(n.h,n.d),a=-n.d/r,o=n.h/r;s(0,a,o,-(t.p.z*o+(t.p.y-n.h)*a)+.04),s(-1,0,0,t.p.x+ft-n.w/2),s(1,0,0,-t.p.x+ft-n.w/2)}judge(e){let t=this.ball,n=Bt,s=Math.hypot(t.v.x,t.v.z);if(e.z>0&&t.p.z<=0){let r=e.z/(e.z-t.p.z),a=Ne(e.x,t.p.x,r),o=Ne(e.y,t.p.y,r);if(this.tyre&&Math.hypot(a-this.tyre.x,o-this.tyre.y)<si.r&&(this.tyre.through=!0),Math.abs(a)<n.w/2&&o<n.h){this.goal(a,o);return}this.lose(this.hitPost?"post":o>=n.h&&Math.abs(a)<n.w/2+.6?"over":"wide");return}t.mode==="free"&&this.t>.3&&(Math.abs(t.p.x)>13||t.p.z>36?this.lose(this.hitPost?"post":"lost"):s<.7&&t.p.y<.3?this.lose(this.hitPost?"post":"short"):this.t>5&&this.lose("lost"))}goal(e,t){this.scored=!0,this.phase="after",this.t=0;let n=this.shot??this.path,s={goal:!0,bend:Math.abs(n.bend)>1.05,corner:Math.abs(e)>Bt.w/2-.85&&t>Bt.h-.85,first:!0,post:this.hitPost,tyre:!!this.tyre?.through};this.ball.mode==="path"&&(Ca(this.path,Math.min(1,this.s),this.ball.v),this.ball.mode="free");for(let r of this.bodies)this.set(r,r.kind==="me"||r.kind==="mate"?"joy":r.dive?r.state:"sorry");this.tell({kind:"goal",caps:this.level.aims.map(r=>s[r])})}cheer(){this.scored=!0,this.phase="after",this.t=0;for(let e of this.bodies)this.set(e,e.kind==="me"||e.kind==="mate"?"joy":"sorry")}lose(e){if(!(this.phase!=="fly"&&!(e==="stolen"&&this.phase==="aim"))){this.phase="after",this.t=0,this.ball.mode==="path"&&(Ca(this.path,Math.min(1,this.s),this.ball.v),this.ball.mode="free"),this.set(this.me,"sorry");for(let t of this.mates())this.set(t,"sorry");this.tell({kind:"miss",why:e})}}receive(e){let t=this.ball,n=this.me;this.passes++,t.mode="still",t.v.set(0,0,0),this.path=null,this.phase="aim",this.t=0,n.kind="mate",n.to=null,n.home.copy(n.at),this.set(n,"stand");let s=n.n;e.kind="me",this.me=e,this.set(e,"stand"),e.to=null,t.p.set(e.at.x,ft,e.at.z);let r=Xn.set(-t.p.x,0,-t.p.z).normalize();t.p.addScaledVector(r,.72),t.p.x-=r.z*.12,t.p.z+=r.x*.12;for(let a of this.bodies)a.kind==="foe"&&(a.jump=null,a.state==="block"&&this.set(a,"ready"),a.to=null,a.home.copy(a.at));this.tell({kind:"received",n:e.n})}move(e,t){e.t+=t;let n=this.ball;if(e.jump){e.jump.t+=t;let s=(e.jump.t-(e.jump.at-.27))/.54;e.at.y=s>0&&s<1?e.jump.h*4*s*(1-s):0,s>=1&&(e.jump=null,e.at.y=0)}if(e.kind==="keeper"){this.keep(e,t);return}if(e.state==="run"&&e.to){let s=Xn.set(e.to.x-e.at.x,0,e.to.z-e.at.z),r=s.length();if(r>.08){e.pace=Ne(e.pace,5.4,1-Math.exp(-t*7));let a=Math.min(r,5.4*t);e.at.addScaledVector(s.normalize(),a),this.face(e,Ht.copy(e.at).add(s),1-Math.exp(-t*12))}else e.pace*=Math.exp(-t*9),this.set(e,"stand");return}if(e.kind==="foe"&&e.hunt&&e.state!=="block"&&this.phase!=="after"){this.chase(e,t);return}if(e.kind==="foe"){if(this.face(e,n.p,1-Math.exp(-t*8)),e.state==="block"&&e.to){let s=Xn.set(e.to.x-e.at.x,0,e.to.z-e.at.z),r=s.length();e.t>.24&&r>.02&&e.at.addScaledVector(s.normalize(),Math.min(r,2.1*t))}else if(e.to&&e.state==="ready"&&this.phase!=="after"){let s=.5-.5*Math.cos(this.time*1.25*e.quick+e.seed);e.at.lerpVectors(e.home,e.to,s)}}else e.state==="stand"&&this.phase!=="strike"&&this.face(e,e===this.me?Ht.set(0,0,0):n.p,1-Math.exp(-t*6))}chase(e,t){e.hunt=Math.max(0,e.hunt-t),e.to=null;let n=this.ball,s=this.path?.kind==="pass"&&this.phase==="fly"?this.path.b:n.p,r=(e.n%3-1)*.55,a=Xn.set(s.x+r-e.at.x,0,s.z-.5-e.at.z),o=a.length();if(this.phase==="aim"&&Math.hypot(n.p.x-e.at.x,n.p.z-e.at.z)<Vu.takes){e.hunt=0,this.set(e,"ready"),n.mode="free",n.v.set((e.at.x-n.p.x)*2.4,1.1,5.2),this.lose("stolen");return}e.pace=Ne(e.pace,Vu.pace,1-Math.exp(-t*7)),o>.05&&e.at.addScaledVector(a.normalize(),Math.min(o,e.pace*t)),this.face(e,s,1-Math.exp(-t*12)),!e.hunt||o<=.05?(e.pace=0,this.set(e,"ready")):this.set(e,"run"),e.home.copy(e.at)}keep(e,t){let n=this.ball,s=this.level.keeper;if(e.dive){this.dive(e,t);return}if(this.wheel&&this.phase==="fly"&&n.mode==="path"){this.over(e);return}if(this.spring&&this.phase==="fly"&&n.mode==="path"){this.vault(e,t);return}if(this.phase==="aim"||this.phase==="strike"){let p=Ue(n.p.x*.13,-.8,.8);e.at.x=Ne(e.at.x,p,1-Math.exp(-t*3)),this.face(e,n.p,1-Math.exp(-t*6));return}if(this.phase!=="fly"||n.v.z>-1||!this.path||this.path.kind==="pass"){this.face(e,n.p,1-Math.exp(-t*6));return}if(this.t<this.read.at)return;let r=(n.p.z-e.at.z)/-n.v.z;if(r<0)return;let a=n.p.x+n.v.x*r,o=Ue(n.mode==="path"?kt(this.path,Ue(this.s+r/this.path.T),Ht).y:n.p.y+n.v.y*r-4.9*r*r,.2,2.25);if(Math.abs(a)>Bt.w/2+.75)return;let l=Math.abs(a-e.at.x),c=Ne(2.2,5,s),h=Math.hypot(l,o-.75*e.size),u=Math.max(0,h-.95*e.size)/c+.2;if(r>u+.1&&l>.2){e.at.x+=Math.sign(a-e.at.x)*Math.min(l,2.5*t),this.set(e,"ready");return}if(r>u+.03)return;let d=new E(e.at.x,.72*e.size,e.at.z),f=new E(Ue(a,-Bt.w/2-.15,Bt.w/2+.15),o,e.at.z-.05),m=f.clone().sub(d),y=m.length();m.normalize(),e.dive={from:d,dir:m,far:Math.min(Math.max(0,y-Ia*e.size),Math.max(0,r-.08)*c+.15),t:0,T:Math.max(.2,r),side:Math.sign(m.x)||1,hands:d.clone()},this.set(e,"dive"),this.tell({kind:"dive"})}get springs(){return!!this.spring&&(this.phase==="after"||this.phase==="fly"&&this.t>this.spring.when-.78)}get wheels(){return!!this.wheel&&(!!this.keeper?.dive?.wheel||this.phase==="fly"&&this.t>this.wheel.when-un.takes-.12)}over(e){let t=this.wheel,n=Math.min(un.takes,Math.max(un.least,t.when-.06));if(this.t<t.when-n)return;let s=Math.sign(t.x-e.at.x)||1,r=un.leg*e.size,a=Ue((un.hips*e.size-t.y)/r,-.7,.7),o=e.at.clone();e.yaw=0,e.dive={from:o,dir:new E(s,0,0),far:0,t:this.t-t.when,T:un.after,side:s,hands:o.clone(),wheel:{from:e.at.x,to:t.x-s*r*Math.sqrt(1-a*a),takes:n,round:Math.PI*2-Math.acos(a),size:e.size,z:e.at.z}},this.set(e,"dive"),this.tell({kind:"dive"})}roll(e,t){let n=e.dive,s=n.wheel,r=n.t,a=this.ball;n.t+=t;let{x:o,y:l,u:c}=Gu(s,n.t);e.at.set(o,l-.77*e.size,Ne(s.z,un.z-.06,c)),n.hands.set(o,.1,e.at.z);let h=-s.takes*.6;r<h&&n.t>=h&&this.tell({kind:"hands"}),r<un.after&&n.t>=un.after&&this.tell({kind:"land"}),r<0&&n.t>=0&&a.mode==="path"&&this.phase==="fly"&&(a.mode="free",a.v.set(-n.side*(.6+this.rnd()),3.7+.5*this.rnd(),7+this.rnd()),this.tell({kind:"save",hold:!1}),this.lose("wheel"))}vault(e,t){let n=this.spring,s=Kt.hop+Kt.plant+Kt.fly,r=Math.min(1,(n.when-Kt.run)/(s+.24)),a=n.when-s*r,o=n.side*(Bt.w/2-.75);if(this.t<a){if(this.t<Kt.run)return;let d=Math.max(t,a-this.t);e.at.x+=(o-e.at.x)*t/d,e.at.z+=(Kt.z-e.at.z)*t/d,this.face(e,this.ball.p,1-Math.exp(-t*6)),this.set(e,"ready");return}let l=new E(n.side*(Bt.w/2-.5*e.size),.72*e.size+Kt.lift,Kt.z),c=new E(Ue(n.x,-Bt.w/2+.1,Bt.w/2-.1),Math.max(n.y,Kt.low),Kt.z),h=c.sub(l),u=h.length();h.normalize(),e.dive={from:l,dir:h,far:Math.max(0,u-Ia*e.size),t:-(Kt.hop+Kt.plant)*r,T:Kt.fly*r,side:-n.side,hands:l.clone(),post:{x:e.at.x,hop:Kt.hop*r,plant:Kt.plant*r,lift:Kt.lift}},this.set(e,"dive"),this.tell({kind:"dive"})}dive(e,t){if(e.dive.wheel){this.roll(e,t);return}let n=e.dive,s=n.t,r=n.post?.lift??0;if(n.t+=t,n.post&&n.t<0){let h=Ue((n.t+n.post.plant+n.post.hop)/n.post.hop);e.at.set(Ne(n.post.x,n.from.x,h),r*(h+.35*4*h*(1-h)),n.from.z),n.hands.copy(n.from).addScaledVector(n.dir,Ia*e.size*.45),s<-n.post.plant&&n.t>=-n.post.plant&&this.tell({kind:"spring"});return}let a=Ue(n.t/n.T),o=Xe(0,.85,a),l=Ia*e.size*(.45+.55*o),c=n.far*(1-(1-a)**1.7);if(n.hands.copy(n.from).addScaledVector(n.dir,l+c),e.at.set(n.from.x+n.dir.x*c,Math.max(0,r+n.dir.y*c),n.from.z),n.t>n.T){let h=n.t-n.T,u=Math.max(r+n.dir.y*n.far,0)+.02;e.at.y=u-4.9*h*h;let d=-.52*e.size*Math.abs(n.dir.x)**2;e.at.y<d&&(e.at.y=d,s-n.T<Math.sqrt((u-d)/4.9)&&this.tell({kind:"land"})),e.at.x=n.from.x+n.dir.x*n.far+n.dir.x*.5*(1-Math.exp(-h*3.5)),n.hands.y=Math.max(.16,n.hands.y-4.9*h*h),n.hands.x=e.at.x+n.dir.x*Ia*e.size}}save(e){let t=this.ball,n=e.dive;if(n?.wheel||Math.abs(t.p.z-e.at.z)>.42)return;let s=n?Wp(t.p,Ht.copy(n.hands),Xn.copy(n.hands).addScaledVector(n.dir,-.95*e.size)):Wp(t.p,Ht.set(e.at.x,.1,e.at.z),Xn.set(e.at.x,1.45*e.size,e.at.z)),r=n?t.p.distanceTo(n.hands):9;if(s>ft+.17&&r>ft+.19)return;let a=t.v.length(),o=r<ft+.1&&a<20&&this.rnd()<.55+.4*this.level.keeper;if(o&&n)t.mode="held",t.v.set(0,0,0),this.set(e,"hold");else{let l=Math.sign(t.p.x-e.at.x)||1;t.mode="free",t.v.set(l*(2.4+this.rnd()*2.6),Math.max(1.2,t.p.y*1.4+1.2*this.rnd()),Math.abs(t.v.z)*(.16+.1*this.rnd()))}this.tell({kind:"save",hold:o}),this.lose(n?.post?"spring":"saved")}};function Eb(i){if(i.kind!=="shot"||Math.abs(i.bend)<Kt.bend||Math.abs(i.b.x)>Bt.w/2||i.b.y>Bt.h)return null;let e=Math.sign(kt(i,.55,Xn).x-Ne(i.a.x,i.b.x,.55))||1,t=1;for(;t>.5&&kt(i,t,Ht).z<Kt.z;)t-=.004;let{x:n,y:s}=kt(i,t,Ht);return Math.abs(e*Bt.w*.5-n)<Kt.across?null:{side:e,x:n,y:s,when:t*i.T}}function Rb(i,e){if(i.kind==="pass"||Math.abs(i.b.x)>Bt.w/2-.05||i.b.y>un.low)return null;let t=1;for(;t>.5&&kt(i,t,Ht).z<un.z;)t-=.004;let{x:n,y:s}=kt(i,t,Ht);return Math.abs(n-e)<un.away||Math.abs(n)<un.away||s>un.low+.1||t*i.T<un.least?null:{x:n,y:Math.max(s,ft),when:t*i.T}}var Cb=(i,e)=>{let t=e-i;return t-Math.round(t/(Math.PI*2))*Math.PI*2};function Wp(i,e,t){let n=t.clone().sub(e),s=Ue(i.clone().sub(e).dot(n)/(n.lengthSq()||1));return i.distanceTo(e.clone().addScaledVector(n,s))}var ue=(i,e)=>({pt:i,en:e}),vr=["#57382D","#6F4736","#88573E","#A16A49","#B77F58","#CD9A72","#DEB591","#EDCEB3"],ss=["#1D1713","#36241B","#543422","#7C452B","#B15D2D","#CF9E4C","#BEC5CC","#4963B3"],xc=[ue("Careca","Bald"),ue("Rente","Close crop"),ue("Degrad\xEA alto","High fade"),ue("Afro","Afro"),ue("Afro grande","Big afro"),ue("Dois puxos","Two puffs"),ue("Puxo alto","High puff"),ue("Tran\xE7as soltas","Box braids"),ue("Tran\xE7as nag\xF4","Cornrows"),ue("Tran\xE7as curtas com missangas","Short braids with beads"),ue("N\xF3s bantu","Bantu knots"),ue("Twists","Twists"),ue("Rastas","Locs"),ue("Len\xE7o","Head wrap"),ue("Liso comprido","Long and straight"),ue("Liso curto com franja","Bob with a fringe"),ue("Encaracolado","Curls"),ue("Risco ao lado","Side parting"),ue("Rabo de cavalo","Ponytail"),ue("Crista afro","Frohawk")],Yp=[ue("Olhos redondos","Round eyes"),ue("Pestanas","Lashes"),ue("Sardas","Freckles"),ue("Olhar calmo","Calm eyes"),ue("Sobrancelhas fortes","Strong brows"),ue("Sinal","Beauty mark"),ue("Bochechas","Rosy cheeks"),ue("Dentes separados","Gap teeth")],$p=[ue("T-shirt","T-shirt"),ue("Camisa de pano","Print shirt"),ue("Camisola com capuz","Hoodie"),ue("Camisola de futebol","Football shirt"),ue("Al\xE7as","Tank top"),ue("\xC0s riscas","Striped top"),ue("Jardineiras","Overalls"),ue("Vestido","Dress"),ue("Vestido de pano","Print dress"),ue("Casaco","Jacket"),ue("Camisola de l\xE3","Jumper"),ue("Bata","School coat"),ue("Imperme\xE1vel","Raincoat"),ue("T\xFAnica bordada","Embroidered tunic")],Zp=[ue("Cal\xE7\xF5es","Shorts"),ue("Cal\xE7\xF5es de futebol","Football shorts"),ue("Cal\xE7as de ganga","Jeans"),ue("Saia","Skirt"),ue("Pano \xE0 volta","Wrapped cloth"),ue("Leggings","Leggings"),ue("Cal\xE7as largas","Baggy trousers"),ue("Fato de treino","Tracksuit"),ue("Saia de pregas","Pleated skirt"),ue("Cal\xE7as de pano","Print trousers")],Jp=[ue("Descal\xE7o","Barefoot"),ue("T\xE9nis","Trainers"),ue("T\xE9nis de cano alto","High-tops"),ue("Botas","Boots"),ue("Chinelos","Flip-flops"),ue("Sapatos com meias","Shoes and socks"),ue("Sand\xE1lias","Sandals"),ue("Chuteiras","Football boots")],Hu=[ue("Nada","Nothing"),ue("Bon\xE9","Cap"),ue("Bon\xE9 para tr\xE1s","Cap, backwards"),ue("Chap\xE9u de palha","Straw hat"),ue("Gorro","Beanie"),ue("\xD3culos","Glasses"),ue("\xD3culos de sol","Sunglasses"),ue("Auscultadores","Headphones"),ue("Coroa","Crown"),ue("Flor","Flower"),ue("M\xE1scara de madeira","Wooden mask"),ue("Fita","Headband"),ue("\xD3culos de mergulho","Goggles"),ue("Orelhas de gato","Cat ears"),ue("Capacete","Helmet"),ue("La\xE7o","Bow"),ue("Chap\xE9u de festa","Party hat"),ue("Hijab","Hijab")],mc={5:1,6:2},Pb=[ue("Sem \xF3culos","No glasses"),ue("\xD3culos","Glasses"),ue("\xD3culos de sol","Sunglasses"),ue("\xD3culos quadrados","Square glasses")],Ib=[ue("Sem barba","No beard"),ue("Bigode","Moustache"),ue("Pera","Goatee"),ue("Barba rente","Stubble"),ue("Barba curta","Short beard"),ue("Barba cheia","Full beard")],Lb=[ue("Sem brincos","No earrings"),ue("Argolas","Hoops"),ue("Bolinhas","Studs"),ue("Brincos de missangas","Beaded earrings")],Wu=[ue("Como a ac\xE1cia","Like an acacia"),ue("Esguio como a palmeira","Slender as a palm"),ue("Redondo como o embondeiro","Round as a baobab"),ue("Largo como a mulemba","Broad as a fig tree")],Db=[ue("Sem resposta","Not answered"),ue("Homem","Man"),ue("Mulher","Woman"),ue("Prefiro n\xE3o dizer","I would rather not say")],gc=[["#6558E0","#FEBF32"],["#D9553F","#F1E7D2"],["#0587AC","#F6D56B"],["#47944C","#F4EEE0"],["#F8B734","#323866"],["#E98095","#723459"],["#2C6194","#EF774B"],["#67C9B1","#483E74"],["#E7DDC8","#C66846"],["#7A2B56","#F2C681"],["#DC7533","#21374E"],["#AC2F3B","#EBDDB9"],["#5AA8D4","#F4EEE0"],["#587339","#FBC959"],["#333961","#5FCEB3"],["#E8A7CB","#724AAB"],["#F1EEE7","#3F69D3"],["#BB6AB4","#EDE091"],["#128585","#FFE2CB"],["#F27636","#6A3F86"]],Nb=[["s","skin",vr.length],["h","hair",xc.length],["k","hairColor",ss.length],["f","face",Yp.length],["t","top",$p.length],["b","bottom",Zp.length],["o","shoes",Jp.length],["w","wear",Hu.length],["n","number",100],["e","glasses",Pb.length],["m","beard",Ib.length],["j","earrings",Lb.length],["c","build",Wu.length],["g","gender",Db.length]],Xp=["glasses","beard","earrings","build","gender"];var Fb=/^#?([0-9a-f]{6})$/i,qp=(i,e)=>{let t=Fb.exec(String(i??""));return t?`#${t[1].toUpperCase()}`:e},Ub={skin:2,hair:1,hairColor:0,face:0,top:0,bottom:0,shoes:1,wear:0,main:gc[0][0],other:gc[0][1]};var Kp=i=>typeof i=="string"&&i.length<=96&&/^1\.(?:[a-z]\d{1,3}){0,16}\.[0-9A-F]{6}\.[0-9A-F]{6}$/.test(i);function vc(i,e=Ub){if(typeof i!="string"||i.length>120)return{...e};let[t,n="",s,r]=i.split(".");if(t!=="1")return{...e};let a={...e,main:qp(s,e.main),other:qp(r,e.other)};for(let l of Xp)delete a[l];let o={};for(let[,l,c]of n.matchAll(/([a-z])(\d{1,3})/g)){let h=Nb.find(([d])=>d===l),u=Number(c);delete o[l],h?u<h[2]?a[h[1]]=u:o[l]={is:u,as:a[h[1]]}:o[l]={is:u}}a.wear in mc&&Object.assign(a,{glasses:a.glasses||mc[a.wear],wear:0});for(let l of Xp)a[l]||delete a[l];return Object.keys(o).length?a.newer=o:delete a.newer,a}function Ob(i){let e=o=>Math.min(o-1,Math.floor(i()*o)),[t,n]=gc[e(gc.length)],s=Math.min(7,Math.floor(i()**1.7*8)),r=i()<.72?e(3):e(ss.length),a={skin:s,hair:e(xc.length),hairColor:r,face:e(Yp.length),top:e($p.length),bottom:e(Zp.length),shoes:e(Jp.length),wear:i()<.6?0:1+e(16),number:1+e(23),main:t,other:n};return a.wear in mc&&Object.assign(a,{glasses:mc[a.wear],wear:0}),a}function jp(i){let e=2166136261;for(let t=0;t<i.length;t++)e=Math.imul(e^i.charCodeAt(t),16777619);return Ob(()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296})}var Ie={hy:0,hp:1,hr:2,ht:3,sp:4,sy:5,sr:6,np:7,ny:8,lap:9,lar:10,lae:11,lat:12,rap:13,rar:14,rae:15,rat:16,llp:17,llr:18,llk:19,lla:20,rlp:21,rlr:22,rlk:23,rla:24},Xu=()=>new Float32Array(25),jt=(i,e)=>{for(let t in e)i[Ie[t]]=e[t]},kb=(i,e)=>{for(let t in e)i[Ie[t]]+=e[t]},{sin:mt,cos:La,max:Wi,abs:Da,PI:ws}=Math;function As(i,e,t){let n=mt(e*2.1+t),s=mt(e*.6+t*2.3);i.fill(0),jt(i,{hy:-.012+.006*n,hr:.035*s,sp:.03+.02*n,sr:-.05*s,ny:.12*mt(e*.43+t),np:.02,lap:.1+.03*n,rap:.06-.03*n,lar:.16,rar:.18,lae:.35,rae:.3,llp:.05,rlp:.02,llk:.07+.05*Wi(0,s),rlk:.07+.05*Wi(0,-s),llr:.07-.03*s,rlr:.07+.03*s,lla:-.02,rla:-.02})}function Na(i,e,t,n=1){let s=mt(e*7.2+t),r=.5+.5*s;i.fill(0),jt(i,{hy:-.11*n-.03*r,hp:.32*n,sp:.16,np:-.34*n,sr:.05*mt(e*3.6+t),lap:.42,rap:.42,lar:.62+.06*s,rar:.62+.06*s,lae:.95,rae:.95,llp:.72*n+.06*r,rlp:.72*n+.06*r,llk:.86*n+.12*r,rlk:.86*n+.12*r,llr:.24,rlr:.24,lla:.18,rla:.18})}function Fa(i,e,t){let n=e*ws*2;i.fill(0);let s=d=>[.12+.2*t+mt(d)*(.42+.5*t),.14+.12*t+(.75+.95*t)*Wi(0,La(d+.42))**1.35+.16*Wi(0,-La(d)),-.06-(.24+.3*t)*Wi(0,-mt(d+.35))+.22*Wi(0,mt(d))],[r,a,o]=s(n),[l,c,h]=s(n+ws),u=.42+.62*t;jt(i,{hy:-.03-.045*t+(.018+.034*t)*Da(La(n)),hp:.05+.2*t,ht:-.16*mt(n)*(.5+.5*t),hr:.05*La(n),sp:.05+.05*t,sy:.34*mt(n)*(.4+.6*t),np:-.06-.14*t,ny:-.14*mt(n)*t,lap:.05-mt(n)*u,rap:.05+mt(n)*u,lar:.16+.1*t,rar:.16+.1*t,lae:.5+1*t-.2*mt(n),rae:.5+1*t+.2*mt(n),llp:r,llk:a,lla:o,rlp:l,rlk:c,rla:h,llr:.03,rlr:.03})}function Bb(i,e,t){let n=0;for(;n<t.length-2&&e>t[n+1][0];)n++;let[s,r]=t[n],[a,o]=t[n+1],l=Xe(s,a,e);for(let c in{...r,...o}){let h=c;i[Ie[h]]=Ne(r[h]??0,o[h]??0,l)}}var yc={from:-.36,to:.62};function Qp(i,e,t){i.fill(0);let n=.75+.35*t;Bb(i,Ue(e,yc.from,yc.to),[[-.36,{hy:-.02,hp:.1,llp:.1,llk:.2,rlp:.05,rlk:.2,lar:.3,rar:.3,lae:.5,rae:.5,llr:.05,rlr:.05}],[-.2,{hy:-.05,hp:.02,ht:.25,sy:-.2,llp:.75,llk:.55,lla:.15,rlp:-.55,rlk:.9,rla:-.3,lap:1,lar:.8,lae:.5,rap:-.6,rar:.45,rae:.7,np:.2,rlr:.1}],[-.09,{hy:-.09,hp:-.06,ht:.42*n,sy:-.42*n,sr:.1,llp:.22,llk:.42,lla:.2,rlp:-.98*n,rlk:1.6*n,rla:-.45,lap:1.35*n,lar:.95,lae:.35,rap:-.95,rar:.6,rae:.55,np:.34,rlr:.24,llr:-.03}],[0,{hy:-.07,hp:-.12,ht:-.12,sy:.05,sr:.12,llp:-.02,llk:.32,lla:.28,rlp:.42,rlk:.34,rla:-.55,lap:.3,lar:1.15,lae:.4,rap:-.35,rar:.7,rae:.6,np:.42,rlr:.16}],[.13,{hy:.03,hp:-.2,ht:-.5*n,sy:.42*n,sr:.05,llp:-.22,llk:.12,lla:-.3,rlp:1.5*n,rlk:.34,rla:-.4,lap:-.75,lar:.95,lae:.5,rap:.75,rar:.7,rae:.6,np:.1,rlr:-.12}],[.34,{hy:-.03,hp:.05,ht:-.3,sy:.25,llp:-.1,llk:.25,rlp:.75,rlk:.75,rla:0,lap:-.25,lar:.6,lae:.6,rap:.35,rar:.5,rae:.6,np:-.05}],[.62,{hy:-.03,hp:.05,llp:.1,llk:.2,rlp:.12,rlk:.25,lar:.3,rar:.3,lae:.5,rae:.5,llr:.06,rlr:.06}]])}function em(i,e){let t=Xe(-.3,0,e)*(1-Xe(.12,.4,e));i.fill(0),jt(i,{hy:-.05,hp:.08,np:.4,llp:.1,llk:.28,rlp:.1+.5*t,rlk:.25+.2*t,rlr:.1+.25*t,rla:.25*t,lar:.45+.25*t,rar:.45,lae:.6,rae:.6,lap:.2,rap:-.1})}function tm(i,e,t,n){i.fill(0);let s=.6+2.35*e;jt(i,{hp:.05,sp:-.12*e,sr:.1*t*e,np:-.35*e,lap:s,rap:s,lar:.18,rar:.18,lae:.75*(1-e)+.08,rae:.75*(1-e)+.08});let r={p:.95*(1-.4*e),k:1.25*(1-.35*e)},a={p:-.25*e+.05*mt(n*20),k:.35};jt(i,t>0?{llp:r.p,llk:r.k,rlp:a.p,rlk:a.k,rlr:.12}:{rlp:r.p,rlk:r.k,llp:a.p,llk:a.k,llr:.12})}function nm(i,e,t,n){i.fill(0);let s=Xe(0,.3,e)*(1-Xe(.2,.9,t)),r=Xe(0,.2,e)*(1-Xe(.24,.5,e))+Xe(.45,.8,t)*(1-Xe(.8,1,t)),a=Xe(.55,.92,e)*(1-Xe(.1,.7,t)),o=Xe(.2,.6,e)*(1-Xe(.1,.9,t));jt(i,{hp:.05,sp:.12*r,sr:n*.4*a,np:-.35*s,lap:2.95*s+.2,rap:2.95*s+.2,lar:.3,rar:.3,lae:.45+1.25*a,rae:.45+1.25*a});let l={p:.8*r+.05,k:1.2*r,r:.55*o*(1-a),a:-.35*a},c={p:.8*r+.1*o,k:1.2*r+.55*a,r:.6*o+.4*a,a:0},[h,u]=n>0?[c,l]:[l,c];jt(i,{llp:h.p,llk:h.k,llr:h.r+.04,lla:h.a,rlp:u.p,rlk:u.k,rlr:u.r+.04,rla:u.a})}function im(i,e){i.fill(0),jt(i,{hy:0,hp:-.05,sp:.1,np:-.1,lap:.55,rap:.55,lar:.05,rar:.05,lae:1.9,rae:1.9,lat:.6,rat:.6,llp:.25*e,llk:.65*e,rlp:-.1*e,rlk:.8*e,lla:-.4*e,rla:-.4*e})}function sm(i,e,t){Fa(i,e,.75),jt(i,{lap:0,rap:0,lar:1.45-t*.5,rar:1.45+t*.5,lae:.12,rae:.12,sr:t*.4,np:-.3,sy:0})}function _c(i,e,t){let n=(e*2.3+t)%1,s=Wi(0,mt(n*ws)),r=1-s;return i.fill(0),jt(i,{hy:-.13*r*r,hp:.08,np:-.4,lap:2.7+.25*mt(e*17),rap:2.7-.25*mt(e*17),lar:.35,rar:.35,lae:.35*r+.1,rae:.35*r+.1,llp:.62*r,llk:1.05*r+.3*s,rlp:.62*r,rlk:1.05*r+.55*s,lla:.3*r-.5*s,rla:.3*r-.5*s,llr:.12,rlr:.12}),s*.34}function qu(i,e,t){let n=e*2.25+t,s=n%1,r=Math.floor(n)%2?1:-1,a=mt(s*ws),o=Xe(0,.35,s)*(1-Xe(.6,1,s));i.fill(0),jt(i,{hy:-.17+.07*a,hp:.22,ht:.32*r*o,hr:.16*r*o,sp:.1+.1*a,sy:-.5*r*o,sr:-.16*r*o,np:-.1+.2*a,ny:.3*r*o});let l={p:.85,k:.35,r:.6},c={p:.75,k:1.15,r:.12},h=r>0?l:c,u=r>0?c:l;jt(i,{llp:Ne(.75,h.p,o),llk:Ne(1.05,h.k,o),llr:Ne(.2,h.r,o),rlp:Ne(.75,u.p,o),rlk:Ne(1.05,u.k,o),rlr:Ne(.2,u.r,o),lla:.2,rla:.2,lap:.9+.7*r*o,rap:.9-.7*r*o,lar:.75+.35*a,rar:.75+.35*a,lae:1.35-.5*o,rae:1.35-.5*o})}function rm(i,e){let t=mt(Ue(e)*ws);i.fill(0),jt(i,{hp:.1,sp:.35*t,np:.3*t,lap:Ne(2.6,.9,t),rap:Ne(2.6,.9,t),lar:.3,rar:.3,lae:.2+1.2*t,rae:.2+1.2*t,llp:.2+1.75*t,rlp:.2+1.75*t,llk:.4+1.8*t,rlk:.4+1.8*t})}function Yu(i,e){i.fill(0),jt(i,{hy:-.42,hp:-.18,sp:-.12,np:-.35,lap:1.3+.1*mt(e*9),rap:1.3-.1*mt(e*9),lar:1.15,rar:1.15,lae:.5,rae:.5,llp:.35,rlp:.35,llk:1.95,rlk:1.95,llr:.22,rlr:.22,lla:-.9,rla:-.9})}function am(i,e,t){As(i,e,t),jt(i,{sp:.2,np:.42+.05*mt(e*1.4+t),hp:.06,lap:2.45,rap:2.45,lar:.42,rar:.42,lae:2.15,rae:2.15})}function bc(i,e,t){let n=mt(e*1.7+t),s=mt(e*1.9+t*2);i.fill(0),jt(i,{sp:.16+.02*n,np:-.12,ny:.25*mt(e*.37+t*3),sr:.05*mt(e*.7+t),llp:1.48,rlp:1.48,llk:1.42+.2*n,rlk:1.42-.2*s,llr:.14,rlr:.14,lap:.12,rap:.12,lar:.3,rar:.3,lae:.15,rae:.15})}function om(i,e,t){bc(i,e,t);let n=mt(e*11+t*5);jt(i,{sp:-.02+.06*n,np:-.25,lap:2.75+.25*n,rap:2.75-.25*n,lar:.4,rar:.4,lae:.3-.2*n,rae:.3+.2*n,llk:1.2+.35*n,rlk:1.2-.35*n})}function lm(i,e,t){As(i,e,t);let n=mt(e*6.4+t);jt(i,{rap:2.7+.2*n,rar:.26,rae:.3-.14*n,np:-.12,hy:-.03+.03*Da(n),llk:.12+.1*Da(n),rlk:.12+.1*Da(n)})}function Mc(i,e,t){let n=mt(e*ws*2),s=La(e*ws*2);kb(i,{llr:.17*n*t,rlr:-.17*n*t,llp:.1*s*t,rlp:-.1*s*t,llk:.34*Wi(0,s)*t,rlk:.34*Wi(0,-s)*t,hy:.025*Da(n)*t,hr:.04*n*t})}var Ts=new E,Vb=new E,Zu=Math.PI*2,yr=(i,e)=>{let t=e-i;return t-Math.round(t/Zu)*Zu},Ju=3,Ku=5,hm=Ju+1,um=hm+Ku,$u=um+1,cm=i=>i.kind==="keeper"?um:i.kind==="foe"?hm-1+i.n:i.n,Sc=class{constructor(e,t){V(this,"cast",e);V(this,"seats",t);V(this,"joy",null);V(this,"ph",new Float32Array(16));V(this,"spot",Array.from({length:16},()=>new E));V(this,"onStep",()=>{});V(this,"ball",new E)}hero(){return this.joy?this.cast.all[this.joy.hero].at:null}clear(e){let t=this.hero();t&&e.bodies.forEach((n,s)=>{if(n.kind!=="foe")return;let r=s%2?1:-1;n.at.z>t.z-1.2&&(n.at.z=t.z-1.5-.5*s,n.at.x=Math.min(8,Math.max(-8,t.x+r*(1.3+.55*s))),n.was.copy(n.at),n.jump=null,n.at.y=0)})}place(e){this.joy=null;for(let t of e.bodies)this.spot[cm(t)].copy(t.at);for(let t=0;t<40;t++)this.tick(1/60,e,e.time+3);for(let t of this.cast.all)t.pose.set(t.want)}tick(e,t,n){let s=t.between,r=this.cast.all,a=new Set;this.ball.lerpVectors(t.ball.was,t.ball.p,s),t.scored&&!this.joy&&(this.joy={t:0,style:(t.level.id+t.passes)%3,hero:t.me.n,from:t.me.at.clone(),spin:t.ball.p.x>0?1:-1,fell:!1}),t.scored||(this.joy=null),this.joy&&(this.joy.t+=e);for(let o of t.bodies){let l=cm(o),c=r[l],h=c.want;if(a.add(l),c.mood="calm",c.quick=16,c.size=o.size*c.wear.size,Ts.lerpVectors(o.was,o.at,s),this.joy&&o.state==="joy"){this.celebrate(c,l,e,n),this.watch(c,.2);continue}let u=Math.hypot(Ts.x-this.spot[l].x,Ts.z-this.spot[l].z),d=u<1?u/Math.max(e,1e-4):0;this.spot[l].copy(Ts),c.at.copy(Ts),c.yaw+=yr(c.yaw,o.yaw)*(1-Math.exp(-e*22)),c.roll=Fn(c.roll,0,9,e),c.flip=0;let f=this.ph[l];this.ph[l]+=Math.min(d,7)*e/Ne(1.05,2.15,Ue(d/5.5)),d>2&&Math.floor(this.ph[l]*2)!==Math.floor(f*2)&&this.onStep(c.foot,d/6),this.pose(o,c,h,t,n,d,l),o.state!=="strike"&&this.watch(c,o.kind==="keeper"?.8:1)}for(let o=0;o<$u;o++)a.has(o)||(r[o].at.y=-40);this.crowd(t,n)}pose(e,t,n,s,r,a,o){if(e.kind==="keeper"){if(e.dive?.wheel){let l=e.dive,c=l.t-(1-s.between)*Ri,{u:h,after:u,round:d}=Gu(l.wheel,c);t.yaw=0,t.quick=40,u<1?(nm(n,h,u,l.side),t.roll=-l.side*d):(t.roll=0,t.quick=14,t.at.y=c<2.4?_c(n,c,0):0,c>=2.4&&As(n,r,e.seed)),t.mood=u>.5?"happy":"shout";return}if(e.dive){let l=e.dive,c=Xe(0,.8,Ue((l.t+.01)/Math.min(l.T,.45))),h=Math.atan2(Math.abs(l.dir.x),Math.max(.12,l.dir.y+.1));if(tm(n,c,l.side,l.t),t.quick=26,t.roll=-l.side*h*c*(e.at.y<0?1.04:1),l.post){let u=Xe(-l.post.plant-l.post.hop,-l.post.plant,l.t)*(1-Xe(-.02,.13,l.t));t.roll=-l.side*1.42*Xe(-l.post.plant-l.post.hop,-l.post.plant*.8,l.t),n[Ie.llp]=Ne(n[Ie.llp],1.5,u),n[Ie.rlp]=Ne(n[Ie.rlp],1.5,u),n[Ie.llk]=Ne(n[Ie.llk],1.75,u),n[Ie.rlk]=Ne(n[Ie.rlk],1.75,u),n[Ie.llr]=n[Ie.rlr]=.1,l.t>.05&&l.t<l.T&&(n[Ie.llp]=n[Ie.rlp]=n[Ie.llk]=n[Ie.rlk]=.06)}t.mood="shout",e.state==="hold"&&(n[Ie.lae]=n[Ie.rae]=.7,n[Ie.lat]=n[Ie.rat]=.5);return}Na(n,r,e.seed,s.phase==="fly"?1.25:1.02),a>.15&&Mc(n,this.ph[o]*1.6,Ue(a));return}switch(e.state){case"strike":case"follow":{let l=e.t-.36;l<yc.to?(Qp(n,l,s.path?Ue((s.path.speed-12)/14):.6),t.quick=46):(Na(n,r,e.seed,.45),t.quick=9),t.mood=l>-.15&&l<.3?"shout":"calm";return}case"run":Fa(n,this.ph[o],Ue(a/5.4)),t.quick=24;return;case"ready":Na(n,r,e.seed,.82),a>.15&&(Mc(n,this.ph[o]*1.5,Ue(a)),t.quick=24);return;case"block":{let l=e.jump?Xe(-.2,.14,e.jump.t-(e.jump.at-.27)):.25;im(n,l),t.quick=22,t.blink=Math.min(t.blink,e.t>.2&&e.t<1.4?-.02:t.blink),t.mood="sad",a>.3&&Mc(n,this.ph[o]*1.5,1);return}case"sorry":am(n,r,e.seed),t.quick=8,t.mood="sad";return;default:if(a>.5){Fa(n,this.ph[o],Ue(a/5.4)),t.quick=24;return}if(e.kind==="mate"&&s.phase==="aim"){lm(n,r,e.seed),t.mood="shout";return}if(e.kind==="me"&&s.passes&&s.t<.4&&s.phase==="aim"){em(n,s.t-.12),t.quick=24;return}if(e.kind==="me"){Na(n,r*.62,e.seed,.34),n[Ie.lar]=n[Ie.rar]=.34,n[Ie.lae]=n[Ie.rae]=.62,n[Ie.lap]=.16,n[Ie.rap]=.24,n[Ie.llp]+=.22,n[Ie.llk]+=.12,n[Ie.rlp]-=.2,t.mood="happy";return}As(n,r,e.seed)}}watch(e,t){let n=this.ball.x-e.at.x,s=this.ball.z-e.at.z,r=Math.hypot(n,s);if(r<.3)return;let a=Ue(yr(e.yaw+e.want[Ie.sy]+e.want[Ie.ht],Math.atan2(n,s)),-1.05,1.05)*t,o=Ue(Math.atan2(e.at.y+1.35-this.ball.y,r),-.5,.62)*t;e.want[Ie.ny]=a,e.want[Ie.np]=Ne(e.want[Ie.np],o-e.want[Ie.sp]-e.want[Ie.hp],.75*t)}crowd(e,t){let n=this.cast.all,s=e.phase==="fly"&&e.path?.kind!=="pass";this.seats.forEach((r,a)=>{let o=n[$u+a];o&&(o.size=o.wear.size,o.at.set(r.x,r.y-this.cast.tall($u+a)*o.size+.09,r.z),o.yaw=r.yaw,o.quick=12,e.scored?(om(o.want,t,a),o.mood="shout"):e.phase==="after"?(bc(o.want,t,a),a%2&&(o.want[Ie.lap]=o.want[Ie.rap]=2.4,o.want[Ie.lae]=o.want[Ie.rae]=2.1),o.mood="sad"):(bc(o.want,t,a),s?(o.want[Ie.sp]=.42,o.mood="shout"):o.mood=a%3?"happy":"calm"),this.watch(o,.9))})}celebrate(e,t,n,s){let r=this.joy,a=e.want,o=t===r.hero;e.mood="shout",e.quick=18,e.roll=Fn(e.roll,0,9,n);let l=this.cast.all[r.hero];if(!o){let u=t%2?1:-1,d=l.at.x+u*1.12,f=l.at.z-.28-.22*(t%3),m=d-e.at.x,y=f-e.at.z,p=Math.hypot(m,y);if(p>.35){let g=Math.min(6.2,2+p*2.6);e.at.x+=m/p*Math.min(p,g*n),e.at.z+=y/p*Math.min(p,g*n),e.at.y=0,e.yaw+=yr(e.yaw,Math.atan2(m,y))*(1-Math.exp(-n*10)),this.ph[t]+=g*n/2.1,Fa(a,this.ph[t],Ue(g/6)),a[Ie.lap]=a[Ie.rap]=2.3,a[Ie.lae]=a[Ie.rae]=.4,e.quick=24}else e.at.y=_c(a,s,t*.37),e.yaw+=yr(e.yaw,Math.atan2(l.at.x-e.at.x,l.at.z+1.6-e.at.z))*(1-Math.exp(-n*6));return}let c=1.15,h=r.t-c;if(h<0){let u=Math.atan2(-r.from.x*.22+r.spin*1.1*Math.cos(r.t*2.1),3.4),d=5.4*Xe(0,.35,r.t);e.yaw+=yr(e.yaw,u)*(1-Math.exp(-n*7)),e.at.x+=Math.sin(e.yaw)*d*n,e.at.z+=Math.cos(e.yaw)*d*n,e.at.y=0;let f=this.ph[t];this.ph[t]+=d*n/2.1,Math.floor(this.ph[t]*2)!==Math.floor(f*2)&&this.onStep(e.foot,1);let m=Math.sin(r.t*4.2)*.8;sm(a,this.ph[t],m),e.roll=-m*.16,e.quick=24;return}if(e.yaw+=yr(e.yaw,0)*(1-Math.exp(-n*5)),r.style===0){let u=5.2*Math.max(0,1-h/.85);e.at.x+=Math.sin(e.yaw)*u*n,e.at.z+=Math.cos(e.yaw)*u*n,u>.6&&this.onStep(Ts.copy(e.at).setY(.05),1.5*(u/5)),h<2.6?(Yu(a,s),e.at.y=0,e.quick=15):e.at.y=_c(a,s,0)}else if(r.style===1){let d=Ue(h/.74);h<.74?(e.at.z+=Math.cos(e.yaw)*3.1*n,e.at.x+=Math.sin(e.yaw)*3.1*n,e.at.y=1.02*4*d*(1-d),e.flip=Xe(.04,.96,d)*Zu,rm(a,d),e.quick=26):(e.flip=0,r.fell||(r.fell=!0,this.onStep(Ts.copy(e.at).setY(.05),2.4)),h<1.3?(e.at.y=0,Yu(a,s),a[Ie.hy]=-.16,a[Ie.llp]=a[Ie.rlp]=.75,a[Ie.llk]=a[Ie.rlk]=1.2,a[Ie.lla]=a[Ie.rla]=.35):(e.at.y=0,qu(a,s,0)))}else e.at.y=0,qu(a,s,0)}};var ke=i=>{let[e,t,n]=dc(i);return new We().setRGB(e,t,n,ln)},Wt=i=>uc(hc(i));function dm(i){let e=i.dark,t=kp(i.main),n=Math.min(1,Math.max(.12,Bp(i.main)/.1)),s=(c,h,u)=>Ae(c,h*n,u),r=n<.5||t>268&&t<302,a=(t+180)%360,o=r?Wt("#FFB90F"):Ae(.84,.16,a),l=n<.3?e?Ae(.95,.01,t):Ae(.27,.01,t):s(e?.6:.5,.23,t);return{dark:e,hue:t,main:l,gold:o,ink:s(.2,.06,t),paper:Wt("#FFFCF6"),sky:e?{top:s(.12,.05,t),mid:s(.21,.095,t+4),low:s(.4,.14,t+34),under:s(.3,.1,t+20)}:{top:s(.56,.17,t),mid:s(.74,.125,t+16),low:Je(s(.88,.08,t+60),Ae(.92,.085,72),.62),under:Ae(.86,.08,62)},disc:e?s(.95,.03,t+30):Ae(.985,.055,88),glow:e?s(.62,.12,t+10):Ae(.88,.13,72),sun:e?Ae(.95,.05,82):Ae(.92,.1,68),sunPower:e?2.5:3.3,above:e?Je(s(.46,.13,t),Ae(.44,.09,288),.35):Je(s(.74,.12,t+2),Ae(.74,.08,292),.55),below:e?s(.22,.05,t+40):Ae(.55,.11,42),airPower:e?1.35:1.6,fill:e?Ae(.93,.05,84):Je(Ae(.95,.05,70),s(.86,.09,t),.45),fillPower:e?1.35:1.15,wall:e?s(.34,.15,t):s(.44,.19,t),rim:e?s(.8,.09,t):Ae(.94,.1,74),haze:e?s(.27,.1,t+14):Je(Ae(.86,.085,58),s(.8,.1,t+20),.42),earth:e?[Ae(.5,.09,42),Ae(.42,.085,38),Ae(.58,.085,50)]:[Ae(.69,.13,50),Ae(.6,.135,43),Ae(.79,.11,64)],chalk:Ae(.93,.02,80),foe:l[0]>.8?Ae(.36,.03,40):e?Ae(.9,.02,80):Wt("#FFFCF6"),foeTrim:s(.3,.09,t),keeper:o}}var _r=[Ae(.5,.075,48),Ae(.44,.07,44),Ae(.56,.082,53),Ae(.39,.06,42),Ae(.62,.085,57)],wc=[Ae(.2,.018,40),Ae(.17,.01,300),Ae(.24,.03,40)];var mm=["kiame","zeca","edson","beto","nelo","tito","dito","rui"],Ac=["nayma","luena","ngueve","zola","mila","rosa","bela","teta"],gm=["bald","buzz","top","afro","cloud","puffs","puff","braids","rows","beads","knots","twists","locks","wrap","long","bob","curls","short","tail","hawk"],xm=[null,"cap","back","straw","beanie",null,null,"phones","crown","flower",null,"band","goggles","cat","helmet","bow","party","hijab"],Gb=[null,"round","sun","square"],Hb=[null,"hoops","studs","beads"];if(gm.length!==xc.length||xm.length!==Hu.length)throw new Error("There is something new to wear.");function Wb(i){let e=2166136261;for(let t=0;t<i.length;t++)e=Math.imul(e^i.charCodeAt(t),16777619);return(e>>>9&1)===0?1:2}var br=i=>i===1||i===2?i:void 0;function Tc(i,e,t){let n=e?vc(e):jp(i);return{look:n,body:br(n.gender)??t??Wb(i)}}var ju=i=>({ours:{shirt:i.main,shorts:i.paper,trim:i.gold,digits:i.main[0]>.8?i.ink:i.paper},theirs:{shirt:i.foe,shorts:i.foeTrim,trim:Je(i.foeTrim,i.main,.25),digits:i.foeTrim}});function vm(i,e){let{look:t,body:n}=i,s=xm[t.wear]??null,r=n===2?Ac:mm;return{face:r[t.face%r.length],hair:s==="hijab"?"bald":gm[t.hair]??"buzz",hairColor:Wt(ss[t.hairColor]??ss[0]),hat:s,glasses:Gb[t.glasses??0]??null,earrings:s==="hijab"||s==="helmet"?null:Hb[t.earrings??0]??null,beard:t.beard??0,skin:Wt(vr[t.skin]??vr[2]),main:Wt(t.main),other:Wt(t.other),...ju(e).ours,shoe:t.shoes===0?null:Wt(t.other),number:t.number??10,size:[1,1.03,.97,1][(t.build??0)%Wu.length]*(n===2?.975:1)}}var fm=["top","top","curls","curls","buzz","buzz","buzz","afro","rows","locks","twists","short","hawk","bald","knots"],pm=["braids","braids","beads","rows","puffs","puff","puff","afro","twists","knots","tail","long","bob","wrap","curls","locks","buzz"],Xb=["cap","cap","back","straw","beanie","phones","flower","hijab"];function Qu(i,e,t,n){let s=Un(i*7919+13),r=g=>g[Math.min(g.length-1,Math.floor(s()*g.length))],a=g=>{let v=[...g];for(let _=v.length-1;_>0;_--){let b=Math.floor(s()*(_+1));[v[_],v[b]]=[v[b],v[_]]}return v},o=ju(n),l=[..._r,_r[0],_r[1],Wt(vr[4]),Wt(vr[5])],c=a([...mm,...Ac]),h={m:a(fm),f:a(pm)},u=0,d=()=>{let g=c[u++%c.length];g===t.face&&(g=c[u++%c.length]);let v=Ac.includes(g),_=h[v?"f":"m"],b=_.splice(_.findIndex(T=>T!==t.hair),1)[0]??r(v?pm:fm);return{face:g,hair:b,hairColor:s()<.86?r(wc):r([Wt(ss[2]),Wt(ss[3]),Wt(ss[5])]),hat:null,glasses:null,earrings:v&&s()<.55?r(["hoops","studs","beads"]):null,beard:v||s()<.5?0:1+Math.floor(s()*5),skin:r(l),main:n.main,other:n.gold,size:.965+.06*s()-(v?.015:0)}},f=(g,v,_)=>({...d(),...o[g],hat:s()<.14?"band":null,main:o[g].trim,other:o[g].shirt,shoe:s()<.2?null:r(v),number:_}),m=g=>a([2,3,4,5,6,7,8,9,10,11]).filter(v=>v!==g),y=m(t.number),p=m(null);return[...Array.from({length:Ju},(g,v)=>f("ours",[n.gold,n.paper,n.ink],y[v])),...Array.from({length:Ku},(g,v)=>f("theirs",[n.ink,n.gold,n.paper,n.foeTrim],p[v])),qb(n),...Array.from({length:e},(g,v)=>{let _=d(),b=[n.gold,n.paper,n.main,Je(n.main,n.paper,.55)][Math.floor(s()*4)],T=s()<.42?r(Xb):null,S=Ac.includes(_.face);return{..._,hat:T==="flower"||T==="hijab"?S?T:null:T,hair:S&&T==="hijab"?"bald":_.hair,glasses:s()<.22?r(["round","sun","square"]):null,shirt:b,shorts:n.foeTrim,trim:n.paper,main:r([n.main,n.gold,n.foeTrim,n.wall]),other:r([n.paper,n.gold]),shoe:null,number:null,digits:n.paper,size:.88+.03*(v%3)+.02*s()}})]}var ym={hat:null,glasses:null,earrings:null,beard:0,size:1},qb=i=>({...ym,face:"manel",hair:"bald",hairColor:wc[0],beard:4,skin:_r[0],main:i.gold,other:i.ink,shirt:i.gold,shorts:i.ink,trim:i.ink,shoe:i.paper,number:1,digits:i.ink,keeper:!0}),ed=i=>({...ym,face:"kiame",hair:"top",hairColor:wc[0],skin:_r[0],main:i.main,other:i.gold,...ju(i).ours,shoe:i.gold,number:10});var Yb=4e3,_m=12,Mr=18,bm=(i,e)=>({t:i,k:e.kind,to:e.to,b:[e.b.x,e.b.y,e.b.z].map(t=>Math.round(t*1e3)),s:Math.round(e.speed*100),l:btoa(Array.from(e.lat,t=>{let n=Math.round(Ue(t/_m*.5+.5)*65535);return String.fromCharCode(n>>8,n&255)}).join(""))});function Mm(i,e){let t="";try{t=atob(i.l)}catch{}let n=Array.from({length:Sn+1},(s,r)=>2*r+1<t.length?((t.charCodeAt(2*r)<<8|t.charCodeAt(2*r+1))/65535-.5)*2*_m:0);return Ei(e,new E(i.b[0]/1e3,i.b[1]/1e3,i.b[2]/1e3),n,i.s/100,i.k,Number(i.to)||0)}var td=i=>Array.isArray(i)&&i.length<=Mr+1&&i.every(Em)?i:null,Sm=["shot","pass","ground"],wm=i=>[i.b.x,i.b.y,i.b.z,i.speed,Sm.indexOf(i.kind),...Array.from({length:9},(e,t)=>i.lat[t*4])].map(e=>Math.round(e*1e3)/1e3);function Am(i,e){if(!Array.isArray(i)||i.length!==14||!i.every(c=>Number.isFinite(c)&&Math.abs(c)<100))return null;let[t,n,s,r,a,...o]=i,l=Array.from({length:Sn+1},(c,h)=>{let u=Math.min(7,h>>2),d=h/4-u;return o[u]+(o[u+1]-o[u])*d});return Ei(e,new E(t,n,s),l,Ue(r,5,40),Sm[Math.round(a)]??"shot")}var Tm=i=>Mm(bm(0,i),i.a);function nd(i,e,t,n){let s={v:1,play:i.id,caps:e,lines:t.map(a=>bm(a.at,a.path))},r={...s,as:n};return n&&JSON.stringify(r).length<Yb?r:s}var Em=i=>!!i&&Number.isFinite(i.t)&&i.t>=0&&i.t<=72e3&&(i.k==="shot"||i.k==="pass"||i.k==="ground")&&Array.isArray(i.b)&&i.b.length===3&&i.b.every(e=>Number.isFinite(e)&&Math.abs(e)<6e4)&&i.s>=500&&i.s<=4e3&&typeof i.l=="string"&&i.l.length<=90;function Rm(i){let e=i,t=sn.find(r=>r.id===e?.play);if(!e||e.v!==1||!t||!Array.isArray(e.lines)||!e.lines.length||e.lines.length>Mr+1||!e.lines.every(Em))return null;let n=$b(t,e.lines);if(n===null)return null;let s=br(e.as?.body);return{level:t,as:s&&Kp(e.as?.look)?{look:e.as.look,body:s}:null,caps:Ue(Math.floor(Number(e.caps)||0),0,n),lines:e.lines}}function $b(i,e){let t=null,n=new ri(i,r=>{r.kind==="goal"?t=r.caps.filter(Boolean).length:r.kind==="miss"&&(t??(t=1))});n.script=Ua(e);let s=e[e.length-1].t+2400;for(;t===null&&n.ticks<s;)n.step(1/120);return Number.isFinite(n.ball.p.length()+n.me.yaw)?t:null}var Ua=i=>i.map(e=>({at:e.t,path:t=>Mm(e,t)}));var En=new E,Rn=new E,Cm=new E,Ec=new E,ai=new E,Pm={slow:19,quick:28},Oa=class{constructor(e){V(this,"cam",e);V(this,"pts",[]);V(this,"raw",[])}screen(e,t,n){return Ec.copy(e).project(this.cam),{x:(Ec.x*.5+.5)*t,y:(.5-Ec.y*.5)*n}}ray(e,t,n,s){En.setFromMatrixPosition(this.cam.matrixWorld),Rn.set(e/n*2-1,1-t/s*2,.5).unproject(this.cam).sub(En).normalize()}begin(e,t,n){this.raw=[{x:e,y:t,t:n}],this.pts=[]}move(e,t,n){let s=this.raw[this.raw.length-1];Math.hypot(e-s.x,t-s.y)>=3&&this.raw.push({x:e,y:t,t:n})}hold(e,t,n){let s=this.screen(e.ball.p,t,n),r=this.raw[0];this.pts=this.raw.map(a=>({x:a.x-r.x+s.x,y:a.y-r.y+s.y,t:a.t}))}get length(){let e=0;for(let t=1;t<this.pts.length;t++)e+=Math.hypot(this.pts[t].x-this.pts[t-1].x,this.pts[t].y-this.pts[t-1].y);return e}path(e,t,n){this.hold(e,t,n);let s=this.pts.length;if(s<3||this.length<n*.045)return null;let r=this.pts[s-1],a=Math.max(60,r.t-this.pts[0].t),o=this.length/n/(a/1e3),l=Ne(Pm.slow,Pm.quick,Xe(.35,2.3,o)),c="shot",h=-1,u=e.ball.p,d=Math.max(34,n*.05);for(let m of e.passes<Mr?e.mates():[]){let y=1e9;for(let p of[.1,.8,1.4]){e.soon(m,.8,Cm);let g=this.screen(Cm.setY(p),t,n),v=this.screen(Ec.clone().copy(m.at).setY(p),t,n);y=Math.min(y,Math.hypot(g.x-r.x,g.y-r.y),Math.hypot(v.x-r.x,v.y-r.y)*1.1)}y<d&&(d=y,h=m.n)}if(h>=0){c="pass",l=Ne(11.5,17,Xe(.35,2.3,o));let m=e.mates().find(y=>y.n===h);ai.copy(m.at);for(let y=0;y<4;y++)e.soon(m,Math.hypot(ai.x-u.x,ai.z-u.z)/l,ai);ai.y=ft}else{this.ray(r.x,r.y,t,n);let m=-En.z/Rn.z,y=En.y+Rn.y*m;if(Rn.z<-.01&&y>=ft*.7)ai.set(En.x+Rn.x*m,Ue(y,ft,6),0);else{let p=(ft-En.y)/Rn.y;if(!(p>0)||(ai.copy(En).addScaledVector(Rn,p),c="ground",ai.z>u.z-.6&&Math.abs(ai.x-u.x)<.6))return null}}let f=this.sides(u,ai,l,c,t,n);return Ei(u,ai,f,l,c,h)}sides(e,t,n,s,r,a){let o=t.x-e.x,l=t.z-e.z,c=Math.hypot(o,l),h=o/c,u=l/c,d=c/n,f=s==="shot"?9.8*d*d/8:s==="pass"?Math.min(.16,.016*c):0,m=[[0,0]],y=v=>Ne(e.y,t.y,v)+4*f*v*(1-v);for(let v=1;v<this.pts.length-1;v++){let _=this.pts[v];this.ray(_.x,_.y,r,a);let b=0,T=0,S=Rn.x*h+Rn.z*u;if(S<=.02)continue;T=(c*1.02-((En.x-e.x)*h+(En.z-e.z)*u))/S;let x=N=>{let k=En.x+Rn.x*N-e.x,L=En.z+Rn.z*N-e.z;return En.y+Rn.y*N-y((k*h+L*u)/c)};if(T<=0||x(T)>0)continue;for(let N=0;N<22;N++){let k=(b+T)/2;x(k)>0?b=k:T=k}let M=En.x+Rn.x*T-e.x,I=En.z+Rn.z*T-e.z,C=(M*h+I*u)/c;C>m[m.length-1][0]+.004&&C<.995&&m.push([C,-M*u+I*h])}m.push([1,0]);let p=new Float32Array(Sn+1),g=0;for(let v=0;v<=Sn;v++){let _=v/Sn;for(;g<m.length-2&&m[g+1][0]<_;)g++;let[b,T]=m[g],[S,x]=m[g+1];p[v]=Ne(T,x,Ue((_-b)/Math.max(1e-4,S-b)))}for(let v=0;v<7;v++){let _=p.slice();for(let b=1;b<Sn;b++)_[b]=p[b-1]*.25+p[b]*.5+p[b+1]*.25;p=_}return p}};var Zb=9/19.5,Im={id:0,name:["",""],ball:[-.25,13.4],mates:[{at:[-2.45,9.2]}],foes:[{at:[-.95,6.6]},{at:[1,7.3]}],keeper:.5,aims:["goal","bend","corner"]};var Es={pos:new E(-.9,6.1,32),look:new E(.1,.55,0),fov:29};function Lm(i,e=26){let t=new cn(Es.fov,Zb,.1,100);t.position.copy(Es.pos),t.lookAt(Es.look),t.updateMatrixWorld();let n=new E(Im.ball[0],i.a.y,Im.ball[1]),s=Math.hypot(i.b.x-i.a.x,i.b.z-i.a.z)||1,r=Math.hypot(i.b.x-n.x,i.b.z-n.z),a=[];for(let o=1;o>=0;o-=.05){let l={...i,a:n,lat:i.lat.map(c=>c*r*o/s)};if(a=Array.from({length:e+1},(c,h)=>{let u=kt(l,h/e,new E).project(t);return[(u.x+1)/2,(1-u.y)/2]}),a.every(([c])=>c>.06&&c<.94))break}return a.map(o=>o.map(l=>Math.round(Ue(l)*1e3)))}var Rc=(i,e=i.got.length)=>(e+i.k)%2,Ci=i=>i.got.length>=10,wr=i=>Ci(i)?null:i.ids[Rc(i)],Dm=i=>i.plays[Math.min(4,i.got.length>>1)],id=(i,e)=>i.got.filter((t,n)=>Rc(i,n)===e),Sr=(i,e)=>id(i,e).reduce((t,n)=>t+n,0),Cc=i=>{let[e,t]=[Sr(i,0),Sr(i,1)];return e===t?null:e>t?0:1},Ar=i=>i.k*5*2+i.got.length,Nm=i=>{let e=Math.ceil(30-i);return e>10?null:Math.max(0,e)};function Jb(i){let e=Array.from({length:13},(t,n)=>2+n);return Array.from({length:5},()=>e.splice(Math.floor(i()*e.length),1)[0]).sort((t,n)=>t-n)}var Fm=(i,e,t)=>({k:e,ids:i,plays:Jb(t),got:[]}),sd=(i,e)=>({...i,got:[...i.got,e]});function Um(i,e){let t=i.ids.findIndex(r=>!e.includes(r)),n=e.find(r=>!i.ids.includes(r));if(t<0||!n||Ci(i))return null;let s=[...i.ids];return s[t]=n,{...i,ids:s}}function Om(i){let e=i,t=(n,s,r)=>Number.isInteger(n)&&n>=s&&n<=r;return!e||!t(e.k,0,1e6)||!Array.isArray(e.ids)||e.ids.length!==2||!e.ids.every(n=>typeof n=="string")||!Array.isArray(e.plays)||e.plays.length!==5||!e.plays.every(n=>t(n,2,14))||!Array.isArray(e.got)||e.got.length>10||!e.got.every(n=>t(n,0,3))?null:{k:e.k,ids:[...e.ids],plays:[...e.plays],got:[...e.got]}}var Kb={T:["########","########","#..##..#","...##...","...##...","...##...","...##...","..####..","..####.."],R:["######..","#######.","##...##.","##...##.","######..","#####...","##.###..","##..###.","##...###"],U:["##...##","##...##","##...##","##...##","##...##","##...##","##...##","#######",".#####."],M:["##.....##","###...###","####.####","#########","##.###.##","##..#..##","##.....##","##.....##","##.....##"],N:["##...##","###..##","###..##","####.##","##.####","##..###","##..###","##...##","##...##"],O:["...###...","..#####..",".###.###.","###...###","##..#..##","###...###",".###.###.","..#####..","...###..."],o:["..#####..",".#######.","###...###","##.....##","##.....##","##.....##","###...###",".#######.","..#####.."],G:["..#####.",".#######","###...##","##......","##..####","##..####","###...##",".#######","..#####."],L:["##.....","##.....","##.....","##.....","##.....","##.....","##....#","#######","#######"],A:["...##...","..####..","..####..",".##..##.",".##..##.",".######.","########","##....##","##....##"]};function Pc(i){let e=[],t=0;return[...i].forEach((n,s)=>{let r=Kb[n];if(!r){t+=3;return}r.forEach((a,o)=>{for(let l=0;l<a.length;){if(a[l]!=="#"){l++;continue}let c=1;for(;a[l+c]==="#";)c++;e.push({x:t+l,y:o,w:c,n:s}),l+=c}}),t+=r[0].length+1}),{cells:e,w:t-1,h:9}}async function Ic(i,e,t){let n=await fetch(i);if(!n.ok)throw new Error(`${i}: ${n.status}`);let s=n.body?.getReader?.();if(!s)return n.arrayBuffer();let r=[],a=0;for(;;){let{done:c,value:h}=await s.read();if(c)break;r.push(h),a+=h.length,t(Math.min(.98,a/e))}let o=new Uint8Array(a),l=0;for(let c of r)o.set(c,l),l+=c.length;return o.buffer}function Lc(i){let e=[],t=()=>i(Math.min(1,e.reduce((n,s)=>n+s.weight*s.part,0)));return n=>{let s={weight:n,part:0};return e.push(s),r=>{s.part=Math.max(s.part,r),t()}}}function Tr(i,e,t,n,s){let r=t*n,a=new Int32Array(r),o=1<<8*s;for(let l=0;l<n;l++){let c=0;for(let h=0;h<t;h++){let u=l*t+h,d=0;for(let f=0;f<s;f++)d|=i[e+f*r+u]<<8*f;c=c+(d&1?-(d+1>>1):d>>1)&o-1,a[h*n+l]=c}}return{got:a,at:e+r*s}}var Pi=(i,e)=>{let t=1<<8*e;for(let n=0;n<i.length;n++)i[n]>=t>>1&&(i[n]-=t);return i};var jb=["hairs","wears","glasses","earrings"];var Qb={hairs:1,wears:2,glasses:3,earrings:4};function e1(i){let e=new Uint32Array(i,0,1)[0],t=JSON.parse(new TextDecoder().decode(new Uint8Array(i,4,e))),n=4+e,s=new Uint8Array(i),r=(h,u,d)=>{let f=Tr(s,n,h,u,d);return n=f.at,f.got},a=([h,u,d],f=0)=>{let m=new ut,y=Pi(r(h,3,2),2),p=f?new Uint16Array(h*2):new Uint16Array(r(h,2,2)),g=new Uint16Array(r(u*3,1,2)),v=Pi(r(h,3,1),1),_=f?new Uint8Array(h*4).fill(t.bones.indexOf("head")):new Uint8Array(r(h,4,1)),b=f?new Uint8Array(h*4).map((z,X)=>X%4?0:255):new Uint8Array(r(h,4,1)),T=r(h,1,1),S=f?T.map(()=>0):r(h,1,1),x=r(h,1,1),M=f?new Int32Array(h*3):r(h,3,1),I=d?Array.from({length:4},()=>Pi(r(d,3,1),1)):[],C=new Float32Array(h*3),N=new Int8Array(h*4),k=new Uint8Array(h*4),L=new Uint8Array(h*4);for(let z=0;z<h;z++){for(let X=0;X<3;X++)[C[z*3+X],N[z*4+X]]=[y[z*3+X]/16e3,v[z*3+X]];k.set([T[z],S[z],x[z],f],z*4);for(let X=0;X<3;X++)L[z*4+X]=M[z*3+X]}return m.setAttribute("position",new Ve(C,3)),m.setAttribute("normal",new Ve(N,4,!0)),m.setAttribute("uv",new Ve(p,2,!0)),m.setAttribute("bone",new Ve(_,4)),m.setAttribute("weigh",new Ve(b,4,!0)),m.setAttribute("is",new Ve(k,4)),m.setAttribute("hem",new Ve(L,4,!0)),d&&I.forEach((z,X)=>{let K=new Int8Array(h*4);for(let Y=0;Y<d;Y++)for(let ee=0;ee<3;ee++)K[Y*4+ee]=z[Y*3+ee];m.setAttribute(`mood${X}`,new Ve(K,4,!0))}),m.setIndex(new Ve(g,1)),m},o=Object.fromEntries(Object.entries(t.sexes).map(([h,u])=>[h,{joints:u.joints,shapes:u.shapes.map(d=>a(d))}])),l=t.heads.map(h=>({...h,shapes:h.shapes.map(u=>a(u))})),c=Object.fromEntries(jb.map(h=>[h,t[h].map(u=>({...u,shapes:u.shapes.map(d=>a(d,Qb[h]))}))]));return{bones:t.bones,sexes:o,heads:l,skull:t.skull,...c}}async function km(i=()=>{}){let e=new xs,t=Lc(i),n=(l,c,h=t(c))=>l.then(u=>(h(1),u)),s=t(.8),[r,a,o]=await Promise.all([n(Ic("people.bin",43e5,s),0,s),n(e.loadAsync("cloth.webp"),.1),n(e.loadAsync("face.webp"),.1)]);for(let l of[a,o])l.minFilter=pn,l.anisotropy=4;return{...e1(r),cloth:a,face:o}}var t1=[0,2,4,7,9],n1=392,Dc=class{constructor(){V(this,"c",null);V(this,"out");V(this,"air");V(this,"room");V(this,"hiss");V(this,"fly");V(this,"off",!1);V(this,"k",1)}wake(){if(!this.off){if(this.c){let e=this.c;e.state==="suspended"&&e.resume();return}this.build(new AudioContext)}}build(e){this.c=e,this.out=e.createGain(),this.out.gain.value=.85;let t=e.createDynamicsCompressor();t.threshold.value=-12,t.ratio.value=6,t.attack.value=.002,t.release.value=.16,this.air=e.createBiquadFilter(),this.air.type="lowpass",this.air.frequency.value=19e3,this.air.Q.value=.4,this.out.connect(this.air).connect(t).connect(e.destination);let n=e.sampleRate*2;this.hiss=e.createBuffer(1,n,e.sampleRate);let s=this.hiss.getChannelData(0);for(let h=0;h<n;h++)s[h]=Math.random()*2-1;let r=e.createBuffer(2,e.sampleRate*.9,e.sampleRate);for(let h=0;h<2;h++){let u=r.getChannelData(h);for(let d=0;d<u.length;d++){let f=d/e.sampleRate;u[d]=(Math.random()*2-1)*Math.exp(-f*9)*.5+(Math.abs(f-.061-h*.009)<.0012?.8:0)+(Math.abs(f-.118+h*.007)<.0012?.45:0)}}let a=e.createConvolver();a.buffer=r,this.room=e.createGain(),this.room.gain.value=.16,this.room.connect(a).connect(this.air);let o=this.noise(0,1e6),l=e.createBiquadFilter(),c=e.createGain();l.type="bandpass",l.frequency.value=500,l.Q.value=.7,c.gain.value=0,o.connect(l).connect(c).connect(this.out),this.fly={g:c,f:l}}hush(e){let t=this.c;t&&(e?t.suspend():t.resume())}noise(e,t){let n=this.c.createBufferSource();return n.buffer=this.hiss,n.loop=!0,n.start(e,Math.random()),t<1e5&&n.stop(e+t),n}burst(e,t,n,s,r,a,o,l=!0){let c=this.c,h=c.createBiquadFilter(),u=c.createGain();h.type=n,h.frequency.setValueAtTime(s,e),o&&h.frequency.exponentialRampToValueAtTime(o,e+t),h.Q.value=r,u.gain.setValueAtTime(0,e),u.gain.linearRampToValueAtTime(a*this.k,e+.002),u.gain.exponentialRampToValueAtTime(4e-4,e+t),this.noise(e,t+.02).connect(h).connect(u),u.connect(this.out),l&&u.connect(this.room)}tone(e,t,n,s,r,a="sine",o=!1){let l=this.c,c=l.createOscillator(),h=l.createGain();c.type=a,c.frequency.setValueAtTime(n,e),r&&c.frequency.exponentialRampToValueAtTime(r,e+t*.7),h.gain.setValueAtTime(0,e),h.gain.linearRampToValueAtTime(s*this.k,e+.003),h.gain.exponentialRampToValueAtTime(4e-4,e+t),c.connect(h).connect(this.out),o&&h.connect(this.room),c.start(e),c.stop(e+t+.03)}get now(){return this.c.currentTime+.005}breath(e){this.c&&this.air.frequency.setTargetAtTime(e?620:19e3,this.c.currentTime,e?.05:.03)}wind(e){if(!this.c)return;let t=this.c.currentTime,n=Math.min(1,e/28);this.fly.g.gain.setTargetAtTime(n*n*.3,t,.04),this.fly.f.frequency.setTargetAtTime(360+900*n,t,.05)}kick(e){if(!this.c)return;this.k=3.2;let t=this.now;this.tone(t,.2,172+30*e,.85,52),this.burst(t,.05,"bandpass",900+500*e,.8,.8+.5*e),this.burst(t,.014,"highpass",2600,.5,.42),this.burst(t+.01,.16,"lowpass",520,.4,.3),this.k=1}touch(e=.5){if(!this.c)return;this.k=3;let t=this.now;this.tone(t,.11,150,.36*e+.12,70),this.burst(t,.035,"bandpass",760,.9,.5*e+.1),this.k=1}post(){if(!this.c)return;this.k=1.5;let e=this.now;for(let[t,n,s]of[[392,.42,1.1],[1046,.3,.75],[2060,.2,.5],[3390,.11,.3],[5170,.06,.16]])this.tone(e,s,t,n,void 0,"sine",!0);this.burst(e,.03,"bandpass",1700,.8,.7),this.k=1}net(){if(!this.c)return;this.k=2.6;let e=this.now;this.burst(e,.34,"bandpass",5200,.6,.55,1700),this.burst(e+.05,.42,"highpass",3800,.4,.2),this.tone(e,.16,110,.4,60),this.k=1}bleat(){if(!this.c)return;let e=this.c,t=this.now+.05,n=.78,s=e.createOscillator(),r=e.createGain(),a=e.createGain(),o=e.createOscillator(),l=e.createGain();s.type="sawtooth",s.frequency.setValueAtTime(390,t),s.frequency.linearRampToValueAtTime(470,t+.12),s.frequency.linearRampToValueAtTime(345,t+n),o.type="triangle",o.frequency.value=10.5,l.gain.value=.5,a.gain.value=.55,o.connect(l).connect(a.gain),r.gain.setValueAtTime(0,t),r.gain.linearRampToValueAtTime(1.5,t+.05),r.gain.setValueAtTime(1.3,t+n*.7),r.gain.linearRampToValueAtTime(0,t+n);for(let[c,h,u]of[[760,5,1],[1750,7,.75],[2900,8,.4]]){let d=e.createBiquadFilter(),f=e.createGain();d.type="bandpass",d.frequency.value=c,d.Q.value=h,f.gain.value=u,s.connect(d).connect(f).connect(a)}a.connect(r).connect(this.out),r.connect(this.room),s.start(t),o.start(t),s.stop(t+n+.05),o.stop(t+n+.05)}rubber(){if(!this.c)return;this.k=2.4;let e=this.now;this.tone(e,.26,118,.8,64),this.burst(e,.07,"bandpass",520,1.2,.7),this.k=1}slap(){if(!this.c)return;this.k=3.4;let e=this.now;this.burst(e,.06,"bandpass",1250,.7,.95),this.tone(e,.14,140,.5,62),this.k=1}fall(){if(!this.c)return;this.k=3.2;let e=this.now;this.tone(e,.16,92,.45,46),this.burst(e,.2,"lowpass",640,.3,.32),this.k=1}voices(e,t,n,s,r,a,o=.12){let l=this.c,c=this.now;for(let h=0;h<e;h++){let u=c+Math.random()*o,d=.82+Math.random()*.5,f=l.createOscillator(),m=l.createOscillator(),y=l.createGain(),p=l.createGain(),g=l.createGain(),v=t*(.75+Math.random()*.4);f.type="sawtooth",f.frequency.setValueAtTime(n*d,u),f.frequency.linearRampToValueAtTime(s*d,u+v*.35),f.frequency.linearRampToValueAtTime(s*d*.86,u+v),m.frequency.value=5+Math.random()*2,y.gain.value=7,m.connect(y).connect(f.frequency),p.gain.setValueAtTime(0,u),p.gain.linearRampToValueAtTime(a/e,u+.07),p.gain.setValueAtTime(a/e,u+v*.55),p.gain.linearRampToValueAtTime(0,u+v),r.forEach((S,x)=>{let M=l.createBiquadFilter();M.type="bandpass",M.frequency.value=S*(.94+Math.random()*.14),M.Q.value=5+x*2;let I=l.createGain();I.gain.value=[1,.62,.3][x],f.connect(M).connect(I).connect(g)});let _=l.createBiquadFilter();_.type="bandpass",_.frequency.value=2300,_.Q.value=.6;let b=l.createGain();b.gain.value=.05,this.noise(u,v).connect(_).connect(b).connect(g),g.connect(p);let T="createStereoPanner"in l?l.createStereoPanner():null;T?(T.pan.value=Math.random()*1.6-.8,p.connect(T).connect(this.out),T.connect(this.room)):p.connect(this.out),f.start(u),m.start(u),f.stop(u+v+.05),m.stop(u+v+.05)}}oh(){this.c&&this.voices(6,.95,400,268,[560,960,2700],2.1)}claps(e,t){for(let n=0;n<t*26;n++){let s=e+Math.random()*t;this.burst(s,.03+Math.random()*.02,"bandpass",1300+Math.random()*1400,1.4,.18*(1-(s-e)/t)+.03,void 0,!1)}}whistle(e){let t=this.c,n=t.createOscillator(),s=t.createGain();n.frequency.setValueAtTime(1750,e),n.frequency.linearRampToValueAtTime(2700,e+.16),n.frequency.linearRampToValueAtTime(2050,e+.3),n.frequency.linearRampToValueAtTime(3050,e+.62),s.gain.setValueAtTime(0,e),s.gain.linearRampToValueAtTime(.1,e+.05),s.gain.setValueAtTime(.1,e+.5),s.gain.linearRampToValueAtTime(0,e+.66),n.connect(s).connect(this.out),s.connect(this.room),n.start(e),n.stop(e+.7)}tine(e,t,n=1){for(let[s,r,a]of[[1,1,1.3],[2.02,.16,.45],[5.42,.22,.1],[8.9,.07,.05]])this.tone(t,a,e*s,.17*r*n)}note(e){return n1*2**(Math.floor(e/5)+t1[(e%5+5)%5]/12)}drum(e,t,n=1){t==="low"?(this.tone(e,.24,132,.6*n,47),this.burst(e,.02,"lowpass",900,.4,.22*n,void 0,!1)):t==="mid"?(this.tone(e,.16,240,.32*n,150),this.burst(e,.03,"bandpass",1100,.8,.26*n,void 0,!1)):t==="rim"?this.burst(e,.035,"bandpass",2300,2.2,.36*n):this.burst(e,.04,"highpass",6800,.4,.09*n,void 0,!1)}goal(){if(!this.c)return;let e=this.now;this.voices(9,1.9,380,560,[620,1850,2900],2.4),this.whistle(e+.35),this.whistle(e+1.15),this.claps(e+.1,3);let t=60/138/4,n=[0,3,6,8,11,14],s=[4,7,10,12,15],r=[2,5,10,13];for(let a=0;a<3;a++)for(let o=0;o<16;o++){let l=e+.42+(a*16+o)*t,c=a===2?1-o/18:1;n.includes(o)&&this.drum(l,"low",c),s.includes(o)&&this.drum(l,"mid",c),r.includes(o)&&this.drum(l,"rim",c),this.drum(l,"shake",c*(o%2?.7:1.2))}[5,7,9,7,10,9,7,5,9,10,12,10,14,12,10,12].forEach((a,o)=>{let l=e+.42+o*3*t*(o%2,1);this.tine(this.note(a),l,.85),o%4===0&&this.tine(this.note(a-5),l,.5)})}cap(e,t){if(!this.c)return;let n=this.now;if(!t){this.burst(n,.05,"bandpass",900,1.2,.9),this.tone(n,.07,210,.16,150);return}this.k=1.9;for(let[s,r,a]of[[2140,.12,.3],[3480,.08,.2],[5390,.05,.13]])this.tone(n,a,s*(1+e*.05),r,void 0,"sine",!0);this.burst(n,.02,"highpass",4200,.6,.2),this.tine(this.note([5,7,10][e]),n,.9),this.k=1}tick(){this.c&&this.tine(this.note(5),this.now,.8)}};function Bm(i){let e=new Uint32Array(i,0,1)[0],t=JSON.parse(new TextDecoder().decode(new Uint8Array(i,4,e))),n=new Uint8Array(i),s=4+e,r=(a,o,l)=>{let c=Tr(n,s,a,o,l);return s=c.at,c.got};return Object.fromEntries(Object.entries(t).map(([a,[o,l]])=>{let c=new Uint16Array(r(l*3,1,2)),h=Pi(r(o,3,2),2),u=Pi(r(o,3,1),1),d=r(o,1,1),f=r(o,1,1),m=new Int8Array(o*4),y=new Uint8Array(o*4);for(let g=0;g<o;g++){for(let v=0;v<3;v++)m[g*4+v]=u[g*3+v];y.set([d[g],f[g]],g*4)}let p=new ut;return p.setAttribute("position",new Ve(Float32Array.from(h,g=>g/4e4),3)),p.setAttribute("normal",new Ve(m,4,!0)),p.setAttribute("kind",new Ve(y,4,!0)),p.setIndex(new Ve(c,1)),[a,p]}))}var On={uSun:{value:new E(0,.3,-1)},uRim:{value:new We(1,1,1)},uHaze:{value:new We(1,1,1)},uHot:{value:new We(1,1,1)},uAir:{value:new E(14,95,.9)},uTime:{value:0},uLamps:{value:[new E(-4.85,6.3,-5.5),new E(5.15,6.3,-5.7),new E(-11.05,6.3,14.5),new E(11.15,6.3,15.2)]},uNight:{value:0}};function zm(i,e){let t=i.clone(),n=i.onBeforeCompile;return t.onBeforeCompile=(s,r)=>{n.call(t,s,r),Object.assign(s.uniforms,e)},t.customProgramCacheKey=i.customProgramCacheKey,t}function rn(i,e={}){let t=new da(i);return t.onBeforeCompile=n=>{Object.assign(n.uniforms,On,e.uniforms),n.vertexShader=`varying vec3 vAt;uniform float uTime;
${e.vertexHead??""}
${n.vertexShader}`.replace("#include <beginnormal_vertex>",`#include <beginnormal_vertex>
${e.before??""}`).replace("#include <begin_vertex>",`#include <begin_vertex>
${e.vertex??""}`).replace("#include <project_vertex>",`#include <project_vertex>
vec4 atW=vec4(transformed,1.);
#ifdef USE_INSTANCING
atW=instanceMatrix*atW;
#endif
vAt=(modelMatrix*atW).xyz;`),n.fragmentShader=`varying vec3 vAt;uniform vec3 uSun,uRim,uHaze,uHot,uAir,uLamps[4];uniform float uTime,uNight;
${e.head??""}
${n.fragmentShader}`.replace("#include <lights_fragment_begin>",e.sunlit||e.open?ot.lights_fragment_begin.replace("getShadow( directionalShadowMap",`${e.sunlit??"1."}*getShadow( directionalShadowMap`).replace("getDirectionalLightInfo( directionalLight, directLight );",`getDirectionalLightInfo( directionalLight, directLight );
#if UNROLLED_LOOP_INDEX > 0
directLight.color*=${e.open??"1."};
#endif`):"#include <lights_fragment_begin>").replace("#include <aomap_fragment>",e.open?`reflectedLight.indirectDiffuse*=${e.open};`:"#include <aomap_fragment>").replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
${e.bend??""}`).replace("#include <color_fragment>",`#include <color_fragment>
${e.color??""}`).replace("#include <opaque_fragment>",`
        vec3 eye=normalize(vViewPosition);
        float edge=pow(1.-clamp(dot(normal,eye),0.,1.),2.4);
        vec3 sunV=normalize((viewMatrix*vec4(uSun,0.)).xyz);
        float back=clamp(dot(normal,sunV)*.5+.62,0.,1.)*clamp(.55-dot(eye,sunV)*.75,0.,1.);
        outgoingLight+=uRim*edge*back*${(e.rim??.5).toFixed(3)};
        if(uNight>0.){
          vec3 up_=normalize((vec4(normal,0.)*viewMatrix).xyz);float lamp=0.;
          for(int i=0;i<4;i++){vec3 d=uLamps[i]-vAt;float q=dot(d,d);lamp+=max(dot(up_,d)*inversesqrt(q)*.8+.2,0.)*smoothstep(260.,20.,q)/(1.+q*.035);}
          outgoingLight+=diffuseColor.rgb*vec3(1.,.62,.27)*lamp*uNight*${e.open?`mix(.35,1.,${e.open})`:"1."};
        }
        ${e.light??""}
        #include <opaque_fragment>
        ${e.haze===!1?"":`
        vec3 way=normalize(vAt-cameraPosition);float gone=distance(vAt,cameraPosition);
        float thick=(1.-exp(-max(gone-uAir.x,0.)/uAir.y))*uAir.z*mix(1.,.45,smoothstep(0.,16.,vAt.y));
        float toSun=pow(clamp(dot(way,uSun),0.,1.),7.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uHaze,uHot,toSun),clamp(thick+toSun*.11*smoothstep(4.,30.,gone),0.,1.));`}`)},t.customProgramCacheKey=()=>JSON.stringify([e.rim,e.haze,e.vertexHead,e.vertex,e.head,e.color,e.light,e.sunlit,e.before,e.bend,e.open]),t}var Cn={plaster:0,zinc:1,wood:2,block:3,bark:4,chip:5,leaf:6,none:7};function i1(i){let e=new Uint32Array(i,0,1)[0],t=JSON.parse(new TextDecoder().decode(new Uint8Array(i,4,e))),{points:n,triangles:s}=t,r=new Uint8Array(i),a=4+e,o=(_,b,T)=>{let S=Tr(r,a,_,b,T);return a=S.at,S.got},l=new Uint32Array(o(s*3,1,3)),c=Pi(o(n,3,2),2),h=o(n,2,2),u=new Uint16Array(o(n,2,2)),d=Pi(o(n,3,1),1),f=new Uint8Array(o(n,1,1)),m=new Uint8Array(o(n,1,1)),y=new Float32Array(n*3),p=new Float32Array(n*2),g=new Int8Array(n*4);for(let _=0;_<n;_++){for(let b=0;b<3;b++)[y[_*3+b],g[_*4+b]]=[c[_*3+b]/800,d[_*3+b]];for(let b=0;b<2;b++)p[_*2+b]=h[_*2+b]/2048}let v=new ut;return v.setAttribute("position",new Ve(y,3)),v.setAttribute("normal",new Ve(g,4,!0)),v.setAttribute("uv",new Ve(p,2)),v.setAttribute("lm",new Ve(u,2,!0)),v.setAttribute("stuff",new Ve(new Float32Array(f),1)),v.setIndex(new Ve(l,1)),{shape:v,tone:m,info:t}}function Vm(i){let e=i.width,t=i.height/e,n=document.createElement("canvas");n.width=e,n.height=i.height;let s=n.getContext("2d",{willReadFrequently:!0});s.drawImage(i,0,0);let r=new ds(new Uint8Array(s.getImageData(0,0,e,e*t).data.buffer),e,e,t);return r.format=Mn,r.type=mn,r.wrapS=r.wrapT=Tn,r.minFilter=pn,r.magFilter=Ut,r.generateMipmaps=!0,r.anisotropy=4,r.colorSpace=ii,r.needsUpdate=!0,r}async function Gm(i=()=>{}){let e=new xs,t=Lc(i),n=(p,g)=>p.then(v=>(g(1),v)),s=(p,g)=>n(e.loadAsync(`${p}.webp`),t(g)),r=(p,g,v)=>{let _=t(g);return n(Ic(p,v,_),_)},[a,o,l,c,h,u,d,f]=await Promise.all([r("street.bin",.35,252e4),r("goat.bin",.05,6e4),s("stuff-c",.1),s("stuff-n",.1),s("street",.1),s("shade",.1),s("earth-c",.1),s("earth-n",.1)]);h.flipY=u.flipY=!1,h.generateMipmaps=!1,h.minFilter=Ut;for(let p of[d,f])p.wrapS=p.wrapT=Tn,p.minFilter=pn,p.anisotropy=8;let m=Vm(l.image),y=Vm(c.image);return l.dispose(),c.dispose(),{...i1(a),stuff:m,relief:y,light:h,shade:u,earth:d,bumps:f,goat:Bm(o)}}function s1(i){let e=t=>i.dark?Je(t,Ae(.2,.05,i.hue),.42):t;return{cream:e(Ae(.86,.085,85)),sky:e(Ae(.7,.11,232)),rose:e(Ae(.73,.13,25)),mint:e(Ae(.82,.06,160)),bone:e(Ae(.9,.03,80)),lilac:e(Ae(.74,.1,300)),wood:e(Ae(.52,.07,52)),zinc:e(Ae(.75,.016,250)),rust:e(Ae(.56,.1,42)),dark:e(Ae(.2,.03,i.hue)),pale:e(Ae(.92,.02,80)),concrete:e(Ae(.74,.02,70)),plinth:e(Je(i.main,Ae(.4,.08,40),.45)),gold:e(i.gold),main:e(i.main),wall:i.wall,wallfoot:Je(i.wall,i.ink,.45),tyreA:i.dark?Je(i.paper,i.ink,.3):i.paper,tyreB:i.dark?Je(i.gold,i.ink,.35):i.gold,blue:e(Ae(.62,.14,240)),white:e(Ae(.95,.01,90)),glass:e(Ae(.3,.04,250)),black:e(Ae(.24,.01,280)),red:e(Ae(.58,.19,28)),bark:e(Ae(.62,.045,45)),leafA:e(Ae(.56,.14,128)),leafB:e(Ae(.63,.15,121)),leafC:e(Ae(.48,.12,134)),pole:e(Ae(.56,.035,60)),wire:i.ink,bench:e(Je(i.gold,Ae(.5,.1,40),.35)),tankA:e(Ae(.58,.14,245)),tankB:e(Ae(.32,.02,260))}}var Hm=(i,e,t)=>{let n=i.getAttribute("position").count,s=i.getAttribute("position"),r=new Float32Array(n*2),a=new Uint16Array(n*2).fill(65535),o=new Float32Array(n*3),l=ke(e);for(let c=0;c<n;c++)r.set([s.getX(c)*.42+40,s.getY(c)*.42+40],c*2),o.set([l.r,l.g,l.b],c*3);return i.setAttribute("uv",new Ve(r,2)),i.setAttribute("lm",new Ve(a,2,!0)),i.setAttribute("stuff",new Ve(new Float32Array(n).fill(t),1)),i.setAttribute("tint",new Ve(o,3)),i},r1=`float s2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(s2(i),s2(i+vec2(1,0)),f.x),mix(s2(i+vec2(0,1)),s2(i+vec2(1,1)),f.x),f.y);}`;function Wm(i,e,t){return rn({color:16777215,side:St},{rim:.2,uniforms:{uStuff:{value:i.stuff},uRelief:{value:i.relief},uLit:{value:i.light},uOwn:{value:i.info.own.map(n=>new E(...n))},uTo:{value:t},uDust:{value:ke(Je(e.earth[1],e.earth[0],.4))},uSunny:{value:ke(e.dark?Je(e.haze,Wt("#FFC861"),.4):e.glow)},uLeafy:{value:e.dark?.08:.26}},vertexHead:"attribute vec2 lm;attribute float stuff;attribute vec3 tint;varying vec2 vLm,vMap;varying vec3 vTint,vFlat;flat varying int vStuff;",before:"vLm=lm;vMap=uv;vTint=tint;vFlat=normal;vStuff=int(stuff+.5);",vertex:`if(vStuff==${Cn.leaf}){float k=sin(uTime*1.7+position.x*1.3+position.z*1.9);transformed.x+=k*.035;transformed.y+=.02*sin(uTime*2.3+position.x*3.);}`,head:`precision highp sampler2DArray;uniform sampler2DArray uStuff,uRelief;uniform sampler2D uLit;uniform vec3 uOwn[7];uniform vec3 uTo,uDust,uSunny;uniform float uLeafy;
        varying vec2 vLm,vMap;varying vec3 vTint,vFlat;flat varying int vStuff;float sky_=1.,sun_=1.;vec3 rel_=vec3(0.);${r1}`,color:`
        vec3 li=vLm.x>.995?vec3(.80,.0,.0):texture2D(uLit,vLm).rgb;
        if(vLm.x<=.995)li*=li;
        sky_=li.r*1.3;
        if(vLm.x>.995)sky_=vStuff==${Cn.leaf}?${e.dark?".5":".9"}:.80;
        sun_=vStuff==${Cn.leaf}?.55:clamp(${e.dark?"li.b":"li.g"}/max(dot(normalize(vFlat),uTo)*(gl_FrontFacing?1.:-1.),.06),0.,1.);
        vec3 c=vTint;
        if(vStuff<7){
          vec3 at=vec3(vMap,float(vStuff));
          vec3 e=texture(uStuff,at).rgb;e*=e*3.;
          vec3 r=texture(uRelief,at).rgb;
          float own=r.b;
          rel_=vec3(r.xy*2.-1.,1.);
          if(vStuff==${Cn.leaf}){if(own<.42)discard;c*=e*${e.dark?".62":"1.02"};rel_=vec3(0.);}
          else{
            if(vStuff==${Cn.zinc})own*=smoothstep(.42,.66,sn(vMap*1.1+3.)+.25*sn(vMap*5.));
            vec3 paint_=c*mix(vec3(dot(e,vec3(.3333))),e,.35);
            if(vStuff==${Cn.zinc})paint_=c*(.86+.28*sn(vec2(vMap.x*26.,vMap.y*1.2)))*(.9+.2*sn(vMap*2.3));
            c=mix(paint_,e*uOwn[vStuff],own);
            if(vStuff==${Cn.plaster}){
              // Low on the wall the rain and the ball have taken the plaster off.
              vec3 a2=vec3(vMap*1.25+.37,${Cn.chip}.);
              vec3 r2=texture(uRelief,a2).rgb;
              float worn=smoothstep(.54,.66,sn(vMap*1.7+9.)*.75+.42*smoothstep(1.5,.1,vAt.y));
              float k=r2.b*worn;
              vec3 e2=texture(uStuff,a2).rgb;e2*=e2*3.;
              c=mix(c,e2*uOwn[${Cn.chip}]*1.15,k);
              c*=1.-.35*worn*smoothstep(.0,.5,r2.b)*(1.-r2.b)*2.;
              rel_.xy=mix(rel_.xy*1.6,(r2.xy*2.-1.)*1.3,max(k,worn*.6));
              // Rain runs down from the eaves.
              float run=sn(vec2(vMap.x*17.,vMap.y*.7));
              c*=1.-.20*smoothstep(.55,.9,run)*smoothstep(1.2,3.,vAt.y);
            }
          }
        }else c*=.93+.12*sn(vMap*9.);
        // Red dust climbs up everything that stands here.
        if(vStuff!=${Cn.leaf})c=mix(c,uDust*.9,smoothstep(.75,.0,vAt.y+(sn(vAt.xz*2.+vAt.y*3.)-.5)*.5)*.5);
        diffuseColor.rgb=c;`,bend:`if(vStuff==${Cn.leaf})normal*=faceDirection;
        else if(rel_.z>0.){vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec2 s0=dFdx(vMap),s1=dFdy(vMap);vec3 a=cross(q1,normal),b=cross(normal,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));if(d>0.){float k=inversesqrt(d);normal=normalize(normal+(T*k*rel_.x+B*k*rel_.y)*-.9*(gl_FrontFacing?1.:-1.));}}`,sunlit:"sun_",open:"sky_",light:`if(vStuff==${Cn.leaf})outgoingLight+=diffuseColor.rgb*uSunny*uLeafy*pow(clamp(dot(-eye,sunV)*.5+.5,0.,1.),2.)*1.4;`})}function Xm(i,e,t){let n=new ut,s=s1(e),r=i.info.tones.map(l=>ke(s[l]??e.paper)),a=new Float32Array(i.tone.length*3);for(let l=0;l<i.tone.length;l++){let c=r[i.tone[l]];a[l*3]=c.r,a[l*3+1]=c.g,a[l*3+2]=c.b}for(let[l,c]of Object.entries(i.shape.attributes))n.setAttribute(l,c);n.setAttribute("tint",new Ve(a,3)),n.setIndex(i.shape.index);let o=new at(n,t);return o.name="town",o.receiveShadow=!0,o.frustumCulled=!1,o}var Rs={x:16,z0:-9,z:40},a1="varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",Nc=class{constructor(e){V(this,"gl",e);V(this,"scene",new fs);V(this,"cam",new vs);V(this,"quad",new at(new Gt(2,2)));V(this,"made",[]);this.quad.frustumCulled=!1,this.scene.add(this.quad)}target(e,t,n=!1,s=0){let r=new _n(e,t,{depthBuffer:!1,samples:s,generateMipmaps:n,minFilter:n?pn:Ut,magFilter:Ut});return n&&(r.texture.anisotropy=Math.min(8,this.gl.capabilities.getMaxAnisotropy())),this.made.push(r),r}paint(e,t,n){let s=new Ot({vertexShader:a1,fragmentShader:t,uniforms:n,depthTest:!1,depthWrite:!1,blending:Gi});this.quad.material=s,this.draw(e,this.scene),s.dispose()}draw(e,t){let n=this.gl,s=n.getRenderTarget();n.setRenderTarget(e),n.render(t,this.cam),n.setRenderTarget(s)}done(e){for(let t of this.made)e.includes(t)||t.dispose();this.quad.geometry.dispose()}};var ka=(i=0,e=0,t=0,n=0,s=1,r=1,a=1,o=0,l=0)=>new nt().compose(new E(i,e,t),new Dt().setFromEuler(new Vt().rotation.set(o,n,l)),new E(s,r,a)),Er=`float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n2(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.1;a*=.5;}return r;}`,za={w:5,h:2.1,d:1.7,r:.055},rd={w:21,l:34},Fc={z:-4.6,h:1.25},Uc=class{constructor(e,t,n=3){V(this,"street",t);V(this,"much",n);V(this,"group",new tn);V(this,"sun",new E);V(this,"light",new E);V(this,"seats",[]);V(this,"clouds",{value:null});V(this,"earth",{value:null});V(this,"kept",[]);this.sun.set(...e.dark?[.1,.335,-1]:[-.115,.185,-1]).normalize(),this.light.set(...e.dark?[.34,.8,-.5]:[-.3,.44,-.9]).normalize(),On.uSun.value.copy(this.sun),On.uAir.value.set(e.dark?26:27,e.dark?130:165,e.dark?.7:.78),On.uRim.value.copy(ke(e.rim)),On.uHaze.value.copy(ke(e.haze)),On.uHot.value.copy(ke(e.dark?e.haze:e.glow)),On.uNight.value=e.dark?5:0,this.sky(e),this.ground(e),this.town(e,t),this.far(e),this.bits(e)}sky(e){let t=new Vi(400,32,24),n=e.sky,s=new Ot({side:hn,depthWrite:!1,fog:!1,uniforms:{...On,clouds:this.clouds,top:{value:ke(n.top)},mid:{value:ke(n.mid)},low:{value:ke(n.low)},under:{value:ke(n.under)},disc:{value:ke(e.disc)},glow:{value:ke(e.glow)},dark:{value:e.dark?1:0},sunAt:{value:this.sun},lit:{value:ke(e.dark?Je(n.mid,n.low,.45):Wt("#FFF6EA"))},dim:{value:ke(e.dark?Je(n.top,n.mid,.7):Je(n.mid,n.low,.35))}},vertexShader:"varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}",fragmentShader:`varying vec3 d;uniform vec3 top,mid,low,under,disc,glow,sunAt,lit,dim;uniform float dark,uTime;uniform sampler2D clouds;${Er}
        void main(){vec3 v=normalize(d);float h=v.y;vec3 c=mix(low,mid,smoothstep(.0,.24,h));c=mix(c,top,smoothstep(.16,.62,h));c=mix(c,under,smoothstep(.0,-.08,h));
        float s=max(dot(v,sunAt),0.);c+=glow*(pow(s,9.)*.24+pow(s,60.)*.34)*mix(1.,.55,dark);
        vec4 cl=texture2D(clouds,vec2(atan(v.x,-v.z)*.15915494+.5+uTime*.0004,sqrt(clamp(h,0.,.9)/.9)));float a=cl.r*step(0.,h);c=mix(c,mix(dim,lit,cl.g)+glow*pow(s,5.)*.30,a*mix(.82,.6,dark));
        if(dark>.5){vec2 g=vec2(atan(v.x,-v.z),v.y)*92.;vec2 i=floor(g);float r=h2(i);vec2 o=fract(g)-.5-(vec2(h2(i+3.),h2(i+7.))-.5)*.7;c+=step(r,.16)*exp(-dot(o,o)*110.)*(.35+.65*h2(i+5.))*(.75+.25*sin(uTime*2.+r*90.))*(1.-a)*smoothstep(.02,.3,h);}
        float r=mix(.052,.034,dark);float e=acos(clamp(dot(v,sunAt),-1.,1.));float mare=0.;if(dark>.5&&e<r+.004)mare=smoothstep(.45,.7,f2((v.xy-sunAt.xy)*64.+4.))*.16;c=mix(c,disc*(1.-mare),smoothstep(r+.0022,r-.0012,e)*(1.-a*.55));
        gl_FragColor=vec4(c,1.);#include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;}`.replace("#include",`
#include`)}),r=new at(t,s);if(r.frustumCulled=!1,r.renderOrder=1,this.group.add(r),!e.dark){let a=new at(new Gt(150,150),new Ot({transparent:!0,depthWrite:!1,depthTest:!1,blending:_s,uniforms:{c:{value:ke(e.glow)}},vertexShader:"varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec2 u;uniform vec3 c;void main(){float r=length(u);float a=pow(max(1.-r,0.),2.8)*.27;gl_FragColor=vec4(c*a,a);}"}));a.position.copy(this.sun).multiplyScalar(170),a.lookAt(0,0,20),a.renderOrder=60,a.name="spill",this.group.add(a)}}ground(e){let t=new Gt(150,130,1,1).rotateX(-Math.PI/2).translate(0,0,10),n=rn({color:16777215},{rim:0,uniforms:{earth:this.earth,plain:{value:ke(Je(e.earth[0],e.earth[1],.4))},grain:{value:this.street.earth},bumps:{value:this.street.bumps}},sunlit:"still",head:`uniform sampler2D earth,grain,bumps;uniform vec3 plain;float still=1.;vec2 rise=vec2(0.);${Er}`,color:`vec2 p=vAt.xz;vec2 q=vec2(p.x/${(Rs.x*2).toFixed(1)}+.5,(p.y-(${Rs.z0.toFixed(1)}))/${Rs.z.toFixed(1)});vec4 e=texture2D(earth,q);vec2 o=abs(q-.5);float inn=smoothstep(.5,.47,max(o.x,o.y));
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
        rise=mix(r1.xy+r2.xy*.8,vec2(r1.z,r2.z)*1.1,rough)*(1.-far0*.6);`,bend:"normal=normalize((viewMatrix*vec4(normalize(vec3(rise.x*.75,1.,rise.y*.75)),0.)).xyz);"}),s=new at(t,n);s.receiveShadow=!0,s.name="ground",this.group.add(s)}bake(e,t){let n=new Nc(e),[s,r,a]=t.earth.map(ke),o=n.target(2048,512),l=this.light.y,c=this.much<2?1024:2048,h=n.target(c,c,!0);o.texture.wrapS=Tn,n.paint(o,`varying vec2 u;uniform vec3 sunAt;${Er}void main(){float h=.9*u.y*u.y,az=(u.x-.5)*6.2831853,c=sqrt(1.-h*h);vec3 v=vec3(sin(az)*c,h,-cos(az)*c);
      vec2 q=v.xz/max(h+.16,.05);float k=f2(q*vec2(.62,1.7)+vec2(0.,3.));float k2=f2(q*vec2(1.5,4.4)+vec2(0.,9.));float a=smoothstep(.50,.72,k*.74+k2*.30)*smoothstep(.03,.16,h)*(1.-smoothstep(.5,.85,h));
      float l=clamp((k-f2(q*vec2(.62,1.7)+vec2(0.,3.)+vec2(sunAt.x,-.6)*.17))*4.2+.55,0.,1.);gl_FragColor=vec4(a,l,0.,1.);}`,{sunAt:{value:this.sun}}),n.paint(h,`varying vec2 u;uniform vec3 ea,eb,ec,ch;uniform sampler2D dark;uniform float tall;${Er}
      float line(float d,float w,vec2 p){float e=.022;return smoothstep(w+e,w-e*.4,abs(d+(n2(p*3.1)-.5)*.05))*smoothstep(.18,.62,n2(p*1.7+5.)*.6+n2(p*9.)*.45);}
      void main(){vec2 p=vec2((u.x-.5)*${(Rs.x*2).toFixed(1)},${Rs.z0.toFixed(1)}+u.y*${Rs.z.toFixed(1)});float n=f2(p*.23+2.),n1=f2(p*1.3);
        vec3 e=mix(ea,eb,smoothstep(.38,.72,n));e=mix(e,ec,smoothstep(.46,.78,n1)*.62);
        // Worn pale where they run most: in front of the goal and down the middle.
        float worn=exp(-pow(p.x/5.5,2.))*exp(-pow((p.y-3.)/6.,2.))+.55*exp(-pow(p.x/7.,2.))*smoothstep(-2.,8.,p.y);e=mix(e,ec*1.05,worn*.42*(.55+.7*n1));
        // Marks of feet and of a bicycle that crossed it.
        float tr=min(abs(p.x-6.+sin(p.y*.21)*1.6),abs(p.x-6.55+sin(p.y*.21+.12)*1.6));e*=1.-.15*smoothstep(.07,.02,tr)*smoothstep(.3,.6,n2(vec2(p.y*7.,1.)));vec2 fp=floor(p*2.6);vec2 fo=fract(p*2.6)-.5-(vec2(h2(fp+1.),h2(fp+8.))-.5)*.6;float fa=h2(fp+4.)*6.28;fo=mat2(cos(fa),-sin(fa),sin(fa),cos(fa))*fo;e*=1.-.09*step(.72,h2(fp))*smoothstep(1.,.5,length(fo*vec2(9.,4.2)));
        float W=${(rd.w/2).toFixed(1)},L=${rd.l.toFixed(1)};float in0=step(abs(p.x),W+.06)*step(-.06,p.y);
        float k=line(p.y,.05,p)*step(abs(p.x),W);k=max(k,line(abs(p.x)-W,.05,p)*step(0.,p.y));
        float bx=max(abs(p.x)-5.6,p.y-5.4);k=max(k,line(bx,.05,p)*step(0.,p.y));k=max(k,line(length(p-vec2(0.,L*.62))-3.1,.05,p));k=max(k,line(p.y-L*.62,.05,p)*step(abs(p.x),W));k=max(k,smoothstep(.13,.08,length(p-vec2(0.,8.2)))*.8);
        vec3 li=texture2D(dark,u).rgb;li*=li;e=mix(e,ch,k*.74*in0);e*=mix(.5,1.,clamp(li.r*1.42,0.,1.));gl_FragColor=vec4(sqrt(clamp(e,0.,1.)),1.-clamp(${t.dark?"li.b":"li.g"}/tall,0.,1.));}`,{ea:{value:s},eb:{value:r},ec:{value:a},ch:{value:ke(t.chalk)},dark:{value:this.street.shade},tall:{value:l}}),this.clouds.value=o.texture,this.earth.value=h.texture,this.kept=[o,h],n.done(this.kept),this.street.shade.dispose()}gone(){for(let e of this.kept)e.dispose()}town(e,t){let n=Wm(t,e,this.light);this.group.add(Xm(t,e,n));let s=[],r=.052,a=25,o=Pc("TRUMUNO"),l=.074,c=-8.75,h=Fc.z+.136;for(let d of o.cells)s.push({g:new Gt(d.w*l+.004,l+.004),m:ka(c+(d.x+d.w/2)*l,1-(d.y+.5)*l,h)});for(let d=0;d<36;d++)for(let f=-3;f<=3;f++){let m=3-Math.abs(f),y=-a/2+.5+d*.69+f*r;y>c-.45&&y<c+o.w*l+.4||s.push({g:new Gt(r*1.02,(2*m+1)*r),m:ka(y,.72,h)})}let u=new at(Hm(Ti(s,!1),e.gold,Cn.plaster),n);this.group.add(u);for(let[d,f]of[[-8.2,.12],[-7.35,-.1],[-5.3,.05],[5.1,-.12],[6,.06],[7.9,-.2]])this.seats.push({x:d,y:Fc.h+.07,z:Fc.z+.02,yaw:f});e.dark&&this.lamps(),this.washing(e,d=>ke(e.dark?Je(d,Ae(.2,.05,e.hue),.42):d))}lamps(){let e=Un(4);for(let[t,n,s,r,a]of[[-10.6,-10.6,7,4.6,.07],[-3.1,-11.7,6.6,4.6,-.03],[16.8,-12.8,7.2,5,-.12],[-15.6,1.5,7,4.6,1.52],[16.2,9.6,7.4,4.6,-1.55],[16.4,19.2,7.4,4.6,-1.6]]){let o=new at(new Gt(1.12,.96),new Hn({color:ke(Je(Wt("#FFC861"),Wt("#FF9D4D"),e()))}));o.applyMatrix4(ka(t,0,n,a).multiply(ka(s*.2,1.6,r/2-.17))),this.group.add(o)}for(let[t,n]of[[-6.1,-5.5],[6.4,-5.7],[-12.3,14.5],[12.4,15.2]]){let s=t<0?1:-1,r=new E(t+s*1.25,6.26,n),a=new at(new Vi(.15,14,10),new Hn({color:ke(Ae(.98,.06,88))}));a.position.copy(r),this.group.add(a);let o=new at(new ta(3.6,6.4,28,1,!0).translate(0,-3.2,0),new Ot({transparent:!0,depthWrite:!1,side:St,blending:_s,uniforms:{c:{value:ke(Ae(.9,.09,84))}},vertexShader:"varying float y;varying vec3 n,v;void main(){y=-position.y/6.4;vec4 e=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-e.xyz;gl_Position=projectionMatrix*e;}",fragmentShader:"varying float y;varying vec3 n,v;uniform vec3 c;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.6);float a=f*pow(1.-y,1.7)*.30;gl_FragColor=vec4(c*a,a);}"}));o.position.copy(r),o.renderOrder=40,this.group.add(o);let l=new at(new Gt(4.6,4.6),c1(ke(Ae(.92,.1,84)),.75));l.position.copy(r),l.name="halo",l.renderOrder=41,this.group.add(l)}}washing(e,t){let n=(s,r,a,o,l)=>{let c=[e.paper,e.gold,e.main,Ae(.7,.13,25),Ae(.75,.09,200)],h=Un(Math.round(s*7+r*3+50)),u=Math.hypot(a-s,o-r),d=[],f=[],m=Math.atan2(-(o-r),a-s),y=M=>l-.28*4*M*(1-M)*.6;for(let M=.4,I=0;M<u-.7;I++){let C=[0,2,0,1,2,0,1][(I+Math.round(Math.abs(s)))%7],N=[.74,.5,1.02][C],k=[.72,.5,.95][C],L=(M+N/2)/u,z=new Gt(N,k,14,12).translate(0,-k/2,0),X=z.getAttribute("position"),K=h()*6;for(let Y=0;Y<X.count;Y++){let ee=X.getX(Y)/N,j=-X.getY(Y)/k;X.setZ(Y,Math.sin(ee*17+K)*.022*(.35+j)+Math.sin(ee*7+K*2+j*2)*.03*j),X.setY(Y,X.getY(Y)-Math.cos(ee*Math.PI)*.035*(1-j))}z.computeVertexNormals(),d.push({g:z,m:ka(Ne(s,a,L),y(L),Ne(r,o,L),m),c:t(c[Math.floor(h()*c.length)])}),f.push(...new Array(z.index?z.index.count:X.count).fill(C)),M+=N+.14}let p=Ti(d),g=p.getAttribute("position").count,v=new Float32Array(g*3),_=new Gt(1,1,14,12),b=_.toNonIndexed().getAttribute("uv");for(let M=0;M<g;M++)v.set([b.getX(M%b.count),b.getY(M%b.count),f[M]??0],M*3);p.setAttribute("cut",new Ve(v,3));let T=new at(p,rn({vertexColors:!0,side:St},{rim:.25,uniforms:{ink:{value:t(e.ink)},gold:{value:t(e.gold)},pale:{value:t(e.paper)}},vertexHead:"attribute vec3 cut;varying vec3 vCut;",vertex:`vCut=cut;float fall=max(0.,${l.toFixed(2)}-position.y);transformed.z+=sin(uTime*2.1+position.x*2.2)*.09*fall+.10*fall;transformed.x+=sin(uTime*1.7+position.z*2.2)*.06*fall;`,head:"varying vec3 vCut;uniform vec3 ink,gold,pale;",color:`vec2 u=vCut.xy;float a=abs(u.x-.5);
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
              }`}));this.group.add(T);let S=12,x=[];for(let M=0;M<S;M++){let I=new E(Ne(s,a,M/S),y(M/S),Ne(r,o,M/S)),C=new E(Ne(s,a,(M+1)/S),y((M+1)/S),Ne(r,o,(M+1)/S)),N=C.clone().sub(I),k=N.length();x.push({g:new bi(.006,.006,k,3),m:new nt().compose(I.add(C).multiplyScalar(.5),new Dt().setFromUnitVectors(new E(0,1,0),N.normalize()),new E(1,1,1)),c:t(e.paper)})}this.group.add(new at(Ti(x),rn({vertexColors:!0},{rim:.2})))};n(-12.1,5.4,-12.1,9.6,2.5),n(-7.4,-8.2,-.6,-8.4,2.55)}far(e){let t=Un(23);for(let[n,s,r,a]of[[-34,5.4,.42,0],[-62,9.5,.62,1],[-105,15,.8,2]]){let o=[],l=[],h=ke(Je(e.dark?Je(e.ink,e.main,.2):Je(e.main,Ae(.45,.1,30),.45),e.haze,r)),u=(...v)=>{let _=o.length/3;o.push(...v),l.push(_,_+1,_+2)},d=(v,_,b,T)=>{u(v,_,0,v+b,_,0,v+b,_+T,0),u(v,_,0,v+b,_+T,0,v,_+T,0)};if(a===2)for(let v=-260/2;v<260/2;v+=3){let _=b=>s*(.45+.3*Math.sin(b/23+1)+.16*Math.sin(b/9));u(v,-4,0,v+3,-4,0,v+3,_(v+3),0),u(v,-4,0,v+3,_(v+3),0,v,_(v),0)}else for(let v=-260/2;v<260/2;){let _=3+t()*5,b=s*(.4+t()*.42);d(v,-3,_+.05,b+3);let T=t();if(T<.25)d(v+_*.3,b,.12,1.1),d(v+_*.3+1.1,b,.12,1.1),d(v+_*.3-.1,b+1.1,1.4,1.1);else if(T<.5){d(v+_*.5,b,.09,2.6);for(let S=0;S<4;S++)d(v+_*.5-.6+S*.1,b+2.5-S*.3,1.2-S*.2,.07)}v+=_}if(a===1)for(let v of[-52,-19,21,44]){let _=10+t()*5,b=(S,x,M,I)=>{for(let C=0;C<18;C++){let N=C/18*6.283,k=(C+1)/18*6.283;u(S,x,0,S+Math.cos(N)*M,x+Math.sin(N)*I,0,S+Math.cos(k)*M,x+Math.sin(k)*I,0)}},T=(S,x,M,I,C,N)=>{let k=Math.hypot(M-S,I-x),L=-(I-x)/k,z=(M-S)/k;u(S-L*C,x-z*C,0,S+L*C,x+z*C,0,M+L*N,I+z*N,0),u(S-L*C,x-z*C,0,M+L*N,I+z*N,0,M-L*N,I-z*N,0)};T(v,-2,v,_*.56,_*.15,_*.1);for(let S=0;S<7;S++){let x=.5+S/6*2.14,M=v+Math.cos(x)*_*.48,I=_*.56+Math.sin(x)*_*.3;T(v+Math.cos(x)*_*.05,_*.5,M,I,_*.045,_*.015),b(M,I+_*.02,_*(.13+t()*.05),_*(.05+t()*.025)),b(M+(t()-.5)*_*.16,I+_*.055,_*.1,_*.045)}}let f=new ut,m=ke(Je(e.haze,e.dark?e.main:e.glow,e.dark?.12:.1)),y=[],p=new We;for(let v=0;v<o.length;v+=3)p.copy(h).lerp(m,.62*Math.max(0,1-Math.max(0,o[v+1])/(s*.8))),y.push(p.r,p.g,p.b);f.setAttribute("position",Ba(o)),f.setAttribute("color",Ba(y)),f.setIndex(l);let g=new at(f,new Hn({vertexColors:!0,side:St}));g.position.z=n,this.group.add(g)}}bits(e){let t=Un(9),n=new Vt,s=this.much<2,[r,a]=s?[150,230]:[240,420],o=new Wn(l1(s?0:1),rn({color:16777215},{rim:.12}),r),l=new Wn(o1(),rn({color:16777215,vertexColors:!0,side:St},{rim:.1,vertex:"transformed.xz+=vec2(sin(uTime*2.+instanceMatrix[3].x*3.),cos(uTime*1.6+instanceMatrix[3].z*2.)*.6)*.16*position.y*position.y;"}),a);for(let c=0;c<r;c++){let h=(t()-.5)*26,u=-3.5+t()*34;n.position.set(h,.01,u),n.rotation.set(t()*6,t()*6,0),n.scale.setScalar(.3+t()*t()*1.5),n.updateMatrix(),o.setMatrixAt(c,n.matrix),o.setColorAt(c,ke(Je(e.earth[Math.floor(t()*3)],e.paper,t()*.25)))}for(let c=0;c<a;c++){let h=c%3,u=h<2?(h?1:-1)*(rd.w/2+.6+t()*2.6):(t()-.5)*24,d=h<2?-3+t()*30:Fc.z+.3+t()*.5;n.position.set(u,0,d),n.rotation.set(0,t()*6,0),n.scale.setScalar(.45+t()*t()*1.25),n.updateMatrix(),l.setMatrixAt(c,n.matrix),l.setColorAt(c,ke(Je(Ae(e.dark?.34:.55,.095,105),Ae(e.dark?.42:.68,.09,82),t())))}o.receiveShadow=l.receiveShadow=!0,this.group.add(o,l)}tick(e,t){On.uTime.value=e;for(let n of this.group.children)n.name==="halo"&&n.quaternion.copy(t.quaternion)}};function o1(){let i=Un(77),e=[],t=[],n=[];for(let r=0;r<11;r++){let a=i()*6.283,o=.16+i()*.26,l=.05+i()*.17,c=.006+i()*.006,h=Math.cos(a),u=Math.sin(a),d=h*i()*.05,f=u*i()*.05,m=(y,p)=>{let g=l*y*y,v=c*(1-y*y)*p;e.push(d+h*g-u*v,o*(y-.18*y*y*(l*5)),f+u*g+h*v);let _=.45+.65*y;t.push(_,_,_*(1-.1*y)),n.push(h*.5,.86,u*.5)};for(let y=0;y<3;y++){let[p,g]=[y/3,(y+1)/3];for(let[v,_]of[[p,-1],[p,1],[g,1],[p,-1],[g,1],[g,-1]])m(v,_)}}let s=new ut;return s.setAttribute("position",Ba(e)),s.setAttribute("color",Ba(t)),s.setAttribute("normal",Ba(n)),s}function l1(i){let e=new ha(.05,i),t=e.getAttribute("position");for(let n=0;n<t.count;n++){let[s,r,a]=[t.getX(n)*20,t.getY(n)*20,t.getZ(n)*20],o=1+.16*Math.sin(s*2.1+1)*Math.cos(a*2.4)+.12*Math.sin(r*3.3+s*1.7);t.setXYZ(n,t.getX(n)*o,t.getY(n)*o*.66,t.getZ(n)*o*.86)}return e.computeVertexNormals(),e}var Ba=i=>new Ve(new Float32Array(i),3),c1=(i,e)=>new Ot({transparent:!0,depthWrite:!1,blending:_s,uniforms:{c:{value:i},a:{value:e}},vertexShader:"varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec2 u;uniform vec3 c;uniform float a;void main(){float r=length(u);float k=(pow(max(1.-r,0.),3.)*.7+exp(-r*r*26.)*.6)*a;gl_FragColor=vec4(c*k,k);}"});function Rr(i,e,t,n=!0){let s=document.createElement("canvas");s.width=i,s.height=e,t(s.getContext("2d"));let r=new jr(s);return n&&(r.colorSpace=ln),r.minFilter=pn,r.wrapS=r.wrapT=Vn,r.anisotropy=4,r}var h1=.77,ad=class{constructor(e,t){V(this,"n",e);V(this,"wear",t);V(this,"at",new E);V(this,"yaw",0);V(this,"roll",0);V(this,"flip",0);V(this,"pose",Xu());V(this,"want",Xu());V(this,"quick",16);V(this,"mood","calm");V(this,"hand",new E);V(this,"foot",new E);V(this,"head",new E);V(this,"chest",new E);V(this,"hips",new E);V(this,"blink",0);V(this,"size",1);V(this,"face",new Float32Array(4));As(this.pose,e,e),this.want.set(this.pose),this.blink=1+e*.37}tick(e){let t=1-Math.exp(-this.quick*e);for(let r=0;r<25;r++)this.pose[r]+=(this.want[r]-this.pose[r])*t;this.blink-=e,this.blink<-.12&&(this.blink=1.4+Math.random()*3);let n=this.mood,s=this.face;s[0]=Fn(s[0],this.blink<0?1:n==="sad"?.3:n==="shout"?.05:.16,60,e),s[1]=Fn(s[1],n==="happy"?.75:n==="calm"?.12:0,9,e),s[2]=Fn(s[2],n==="shout"?1:0,11,e),s[3]=Fn(s[3],n==="sad"?1:0,7,e)}},an=21,Oc=an*3+16,u1={cap:[1,27,2],back:[1,2,27],straw:[1,27,20],beanie:[1,24,-8],helmet:[1,24,-20],band:[2,24,-4],goggles:[2,33,2],phones:[3,0,0]},d1=["crown","party","bow","cat"],f1=new Ln,kc=new Dt,qn=new E,p1=new E,od=new E(1,1,1),ld=new E(0,-1,0),$m=new Dt,xn=(i,e,t,n,s="YXZ")=>i.setFromEuler(f1.set(e,t,n,s)),Bc=class{constructor(e,t){V(this,"at");V(this,"back");V(this,"long");V(this,"tall");V(this,"step");V(this,"id");let n=this.id=Object.fromEntries(e.map((o,l)=>[o,l]));this.at=e.map(o=>new E(...t[o]));let s=(o,l)=>this.at[n[o]].distanceTo(this.at[n[l]]);this.long={upper:s("upperL","foreL"),fore:s("foreL","handL"),thigh:s("thighL","shinL"),shin:s("shinL","footL")},this.tall=this.long.thigh+this.long.shin+t.footL[1]+t.hips[1]-t.thighL[1];let r={upper:"fore",fore:"hand",thigh:"shin",shin:"foot"};this.back=e.map((o,l)=>{let c=o.slice(-1),h=o.slice(0,-1),u=h==="hand"?"fore":h,d=r[u];return kc.identity(),d&&"LR".includes(c)&&kc.setFromUnitVectors(ld,qn.subVectors(this.at[n[d+c]],this.at[n[u+c]]).normalize()),h==="delt"&&kc.setFromUnitVectors(ld,qn.subVectors(this.at[n["fore"+c]],this.at[l]).normalize()).slerp($m,.5),new nt().compose(this.at[l],kc,od).invert()});let a={belly:"hips",chest:"belly",neck:"chest",head:"neck",clavL:"chest",clavR:"chest",upperL:"clavL",upperR:"clavR",thighL:"hips",thighR:"hips"};this.step=e.map((o,l)=>a[o]?new E().subVectors(this.at[l],this.at[n[a[o]]]):new E)}},m1=`
attribute vec4 bone,weigh,is,hem;
attribute float who;
#ifdef MOODS
attribute vec4 mood0,mood1,mood2,mood3;
#endif
uniform highp sampler2D uMany;
uniform vec4 uSkull;
#ifdef SEEN
uniform sampler2D uFace;
#endif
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
  vec4 m=many(${an*3+7});
  p+=(mood0.xyz*m.x+mood1.xyz*m.y+mood2.xyz*m.z+mood3.xyz*m.w)*.05;
  #endif
  return p;
}
/** Hair, where something lies on it: as near to the head as it takes. */
vec3 pressed(vec3 p){
  vec4 g=many(${an*3+15});
  if(g.x<.5)return p;
  vec3 d=p-uSkull.xyz;float r=length(d);d/=r;
  float to=(g.x<1.5?.84:.93)*uSkull.w*1.02/length(d/vec3(.0705,.112,d.z<0.?.103:.112))+.002,much;
  if(g.x>2.5)much=smoothstep(.062,.040,length(vec2(d.y*r+.030,d.z*r+.004)));
  else{
    float h=asin(clamp(d.y,-1.,1.))-radians(mix(g.z,g.y,.5+.5*d.z/max(length(d.xz),1e-4)));
    much=g.x<1.5?smoothstep(-.30,.02,h):smoothstep(.26,.10,abs(h));
  }
  return uSkull.xyz+d*mix(r,min(r,to),much);
}
/** What goes on a head was made for another one: hair, hats, glasses and earrings, each in its own way. */
vec3 placed(vec3 p){
  int k=int(is.w+.5);
  if(k==0){
    #ifdef SEEN
    // A beard is as thick as it is long.
    float b=many(${an*3+8}).w;
    if(int(is.x+.5)==11&&b>.5&&b!=3.)p+=normal*clamp(1.-2.*texture2D(uFace,uv).g,0.,1.)*(b>4.5?mix(.0045,.0135,smoothstep(-.070,-.092,p.y-many(${an*3+11}).w)):b>3.5?.0045:b<1.5&&p.y-many(${an*3+11}).w<-.07?0.:.0030);
    #endif
    return p;
  }
  if(k==3){vec4 e=many(${an*3+13});return vec3(p.x*e.w,p.yz+e.yz);}
  if(k==4){vec3 l=many(${an*3+14}).xyz;return p+vec3(p.x<0.?-l.x:l.x,l.yz);}
  if(k==1)p=pressed(p);
  else{
    float up=many(${an*3+9}).a,aside=many(${an*3+10}).a;
    // The bow of headphones is as wide as the hair that it goes over, and its ends stay on the ears.
    if(many(${an*3+15}).x>2.5){float h=p.y-uSkull.y;p.x*=1.+aside*14.*smoothstep(-.02,.05,h);p.y+=up*smoothstep(0.,.09,h);}
    else p+=vec3(aside,up,0.);
  }
  return p*many(${an*3+11}).xyz+many(${an*3+12}).xyz;
}
/** Of two things only one is worn: the other is nowhere. */
bool worn(){vec4 w=many(${an*3+8});int a=int(is.y+.5);return a==0||(a==1&&w.x<.5)||(a==2&&w.x>.5)||(a==3&&w.y<.5)||(a==4&&w.y>.5);}
`,g1=`
mat4 mine=boned();
vWho=int(who+.5);vIs=int(is.x+.5);vRest=position;vRn=normal;vOn=uv;vSky=is.z/255.;vHem=hem.xyz;
vT0=mine[0].xyz;vT1=mine[1].xyz;vT2=mine[2].xyz;
objectNormal=mat3(mine)*objectNormal;
`,qm="transformed=worn()?(mine*vec4(placed(faced(position)),1.)).xyz:vec3(0.,-60.,0.);",x1=`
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
vec4 many(int x){return texelFetch(uMany,ivec2(${an*3}+x,vWho),0);}
float edge_(float d){float w=fwidth(d)+1e-5;return clamp(.5-d/w,0.,1.);}
float hash_(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
/** Curls: from -1 to 1, and nowhere twice the same. */
float grain_(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return 2.*mix(mix(mix(hash_(i),hash_(i+e.yxx),f.x),mix(hash_(i+e.xyx),hash_(i+e.yyx),f.x),f.y),mix(mix(hash_(i+e.xxy),hash_(i+e.yxy),f.x),mix(hash_(i+e.xyy),hash_(i+1.),f.x),f.y),f.z)-1.;
}
`,v1=`
vec4 A=many(0),B=many(1),C=many(2),D=many(3),F=many(4),G=many(5),K=many(6),O=many(8),P1=many(9),P2=many(10);
bool hard_=vIs==4||vIs==10||(vIs>=19&&vIs<=23)||vIs>=25;
vec3 c=A.rgb;gloss_=0.;bump_=vec3(0.);
bool girl=A.a>.5;
float far_=distance(vAt,cameraPosition);
if(vIs==11){
  // The face: shade and lips, a beard for who has one, and hair cut close where it grows.
  vec4 t=texture2D(uFace,vOn);
  c*=t.r*2.;
  float lip=clamp(t.g*2.-1.,0.,1.);
  c=mix(c,c*vec3(1.28,.80,.84)+vec3(.030,.004,.006),lip);
  // Which of it grows: over the lip, round the mouth, or all of it.
  float up_=vRest.y-many(11).w,side_=abs(vRest.x),grows=O.w<.5?0.:O.w<1.5?smoothstep(-.072,-.066,up_)*smoothstep(.036,.030,side_):O.w<2.5?smoothstep(.040,.033,side_):1.;
  float beard=clamp(1.-t.g*2.,0.,1.)*grows*F.a;
  c=mix(c,F.rgb*1.1*(1.+.22*step(3.5,O.w)*grain_(vRest*210.)),clamp(max(t.b*K.a,beard),0.,1.)*.93);
  // Warm over the nose and the cheeks, cooler where the beard would be.
  c*=1.+.07*grain_(vRest*38.)+.05*grain_(vRest*130.);
  c*=mix(vec3(1.),vec3(1.07,.97,.95),smoothstep(.05,.0,abs(vRest.y-1.475))*smoothstep(.05,.10,vRest.z));
  gloss_=.55+.35*lip;
}else if(vIs==0){
  gloss_=.42;
  c*=1.+.08*grain_(vRest*24.)+.05*grain_(vRest*90.);
  // The palm of a hand and the sole of a foot are lighter, on everybody.
  float palm=smoothstep(.25,.75,-vRn.x*sign(vRest.x))*step(.36,abs(vRest.x))*step(.6,vRest.y);
  c=mix(c,min(c*vec3(1.55,1.38,1.28)+vec3(.045,.020,.012),max(c,vec3(.62,.42,.34))),palm*.8);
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
else if(vIs==9){c=D.rgb;c*=.94+.10*grain_(vRest*60.);}
else if(vIs==12){
  // Straight hair: each strand runs down, and shines across.
  vec3 q=vRest-vec3(0.,1.49,-.01);float a=atan(q.x,q.z),near_=smoothstep(12.,2.5,far_);
  float s=grain_(vec3(a*34.,vRest.y*5.,3.))+.6*grain_(vec3(a*90.,vRest.y*9.,7.));
  c=F.rgb*(1.+.34*s*near_);gloss_=.38;
  // Cut shorter and shorter towards the ears and the nape: more and more of the skin is seen through it.
  float cut_=many(14).w*smoothstep(1.575,1.450,vRest.y);
  c=mix(c,A.rgb*.8,cut_*(.55+.14*grain_(vRest*420.)*near_));gloss_*=1.-cut_;
}else if(vIs==13||vIs==14||vIs==24){
  c=vIs==13?P1.rgb:vIs==14?P2.rgb:vec3(.72,.36,.36);
  c*=(1.-smoothstep(4.,1.2,far_)*.09*(.5+.5*sin(vRest.y*2300.))*(.5+.5*sin(vRest.x*2300.)))*(.97+.07*grain_(vRest*40.));
}else if(vIs==15){
  float r=length(vRest.xz-vec2(0.,-.01));
  c=vec3(.66,.46,.20)*(.86+.16*sin(r*1500.)*smoothstep(7.,1.5,far_)+.10*sin(atan(vRest.x,vRest.z+.01)*64.)+.08*grain_(vRest*70.));
}else if(vIs==16||vIs==17){
  float a=atan(vRest.x,vRest.z+.01),n=smoothstep(9.,2.,far_);
  c=(vIs==16?P1.rgb:P2.rgb)*(1.-n*(.20*(.5+.5*sin(a*68.))+.12*(.5+.5*sin(vRest.y*1500.+3.*sin(a*68.)))));
}else if(vIs==18){c=P2.rgb*(.88+.30*grain_(vRest*260.));}
else if(vIs==19||vIs==25){c=P1.rgb;gloss_=.55;}
else if(vIs==20){c=P2.rgb;gloss_=.55;}
else if(vIs==21||vIs==26){c=vec3(.018,.017,.020);gloss_=vIs==26?1.:.25;}
else if(vIs==22){c=vec3(.78,.44,.06);gloss_=.9;}
else if(vIs==23){c=vec3(.06,.20,.27);gloss_=1.;}
else{c=vec3(.80,.46,.05);gloss_=.6;}
// They play on red earth, and it stays on them: most on the feet, and in stains on the shorts.
if(vIs==0||vIs==2||vIs==3||vIs==4){
  float low_=smoothstep(.42,.02,vRest.y),mud=.5+.5*grain_(vRest*vec3(17.,11.,17.)+float(vWho)*3.1);
  float take=low_*(.18+.55*smoothstep(.35,.85,mud))+(vIs==2?.30*smoothstep(.72,.95,.5+.5*grain_(vRest*7.+float(vWho)*5.3)):0.);
  c=mix(c,uDust*(.75+.4*mud),take);gloss_*=1.-take;
}
// The ends of the hair are loose.
if((vIs==6||vIs==18)&&far_<9.){float t=dot(normalize(vNormal),normalize(vViewPosition));if(abs(t)<.34&&grain_(vRest*330.)>abs(t)*4.6-.55)discard;}
c*=mix(.36,1.,vSky);
diffuseColor.rgb=c;
`,y1=`
vec3 flat_=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
flat_*=sign(dot(flat_,vViewPosition));
if(dot(bump_,bump_)>.1)normal=normalize((viewMatrix*vec4(mat3(vT0,vT1,vT2)*bump_,0.)).xyz)*(gl_FrontFacing?1.:-1.);
// Where the cloth is pulled, its folds are not where they were.
if(vIs==1||vIs==2)normal=normalize(mix(flat_,normal,smoothstep(-.10,.30,dot(normal,flat_))));
if(vIs==6){vec3 r=vRest*190.+40.;normal=normalize(normal+.30*smoothstep(12.,3.,distance(vAt,cameraPosition))*vec3(grain_(r+7.),grain_(r+31.),grain_(r+53.)));}
if(vIs==0||vIs==11){float k=smoothstep(4.5,1.5,distance(vAt,cameraPosition));if(k>0.){vec3 r=vRest*620.;normal=normalize(normal+.075*k*vec3(grain_(r),grain_(r+17.),grain_(r+41.)));}}
`,_1=`
// The bright edge is where the body turns away, and not wherever a fold does.
if(vIs==1||vIs==2)outgoingLight-=uRim*back*RIM*max(0.,edge-pow(1.-clamp(dot(flat_,eye),0.,1.),2.4));
if(vIs==6||vIs==12||vIs==18)outgoingLight-=uRim*edge*back*.34;
if(vIs==11||vIs==0)outgoingLight-=uRim*edge*back*.20;
vec3 fillV=normalize((viewMatrix*vec4(6.,9.,20.,0.)).xyz);
if(vIs==0||vIs==11){
  // Light goes into skin and comes out red a little further on.
  float w=dot(normal,fillV);
  outgoingLight+=diffuseColor.rgb*uFill*vec3(.30,.07,.03)*smoothstep(-.45,.05,w)*smoothstep(.65,.05,w)*vSky;
  vec3 h=normalize(fillV+eye);float n_=clamp(dot(normal,h),0.,1.);
  outgoingLight+=uFill*gloss_*vSky*(pow(n_,14.)*.055+pow(n_,48.)*.055);
}else if(hard_){vec3 h=normalize(fillV+eye);outgoingLight+=uFill*gloss_*pow(clamp(dot(normal,h),0.,1.),40.)*.25;}
// A shirt with the sun behind it lets some of it through.
if(vIs==1||vIs==2)outgoingLight+=diffuseColor.rgb*uRim*.34*pow(clamp(-dot(flat_,sunV),0.,1.),1.5)*vSky;
if(gloss_>0.){
  vec3 h=normalize(sunV+eye);
  float open_=clamp(dot(normal,sunV)*3.,0.,1.)*vSky;
  outgoingLight+=uRim*gloss_*(pow(clamp(dot(normal,h),0.,1.),hard_||vIs==7?60.:18.)*open_*.55+pow(1.-clamp(dot(normal,eye),0.,1.),4.)*.10*vSky);
}`,b1=()=>Rr(256,128,i=>{let[e,t,n,s]=["#17110f","#b3261e","#f2b01e","#f4ead8"],r=(o,l,c,h,u)=>(i.fillStyle=o,i.fillRect(l,c,h,u)),a=(o,...l)=>{i.fillStyle=o,i.beginPath();for(let c=0;c<l.length;c+=2)i.lineTo(l[c],l[c+1]);i.fill()};r(e,0,0,256,128);for(let o of[0,120])r(n,0,o,256,8);for(let o of[10,114])r(s,0,o,256,4);for(let o of[0,128]){for(let[l,c]of[t,e,s,e,n].entries()){let h=46-l*10;a(c,o+64,64-h,o+64+h,64,o+64,64+h,o+64-h,64)}for(let l of[-1,1])a(n,o+64-64,64,o+64-64+0,64+l*46,o+64-40,64+l*46),a(t,o+128,64,o+128,64+l*46,o+128-24,64+l*46);for(let l=0;l<4;l++)r(s,o+4+l*0,34+l*17,6,6)}}),Ym=(i,e,t)=>{i.fillStyle="#fff",i.textAlign="center",i.textBaseline="middle",i.font="900 104px system-ui, sans-serif",i.save(),i.translate(t%8*128+64,Math.floor(t/8)*128+68),i.scale(e>9?.78:1,1),i.fillText(String(e),0,0),i.restore()},zc=class{constructor(e,t,n){V(this,"people",t);V(this,"group",new tn);V(this,"all",[]);V(this,"near",8.5);V(this,"frames");V(this,"sex",[]);V(this,"drawn",[]);V(this,"data");V(this,"many");V(this,"kinds",[]);V(this,"shapes",new Map);V(this,"digits");V(this,"besides");V(this,"odd",-1);V(this,"blob");V(this,"hidden",new nt().makeScale(0,0,0));V(this,"m",Array.from({length:an},()=>new nt));V(this,"q",Array.from({length:6},()=>new Dt));V(this,"t",new nt);V(this,"u",new nt);V(this,"v",new E);let s=n.length;this.frames={m:new Bc(t.bones,t.sexes.m.joints),f:new Bc(t.bones,t.sexes.f.joints)},this.data=new Float32Array(Oc*s*4),this.many=new ps(this.data,Oc,s,Mn,bn),this.many.minFilter=this.many.magFilter=Ct;let r=this.digits=Rr(1024,256,m=>{for(let y=0;y<12;y++)Ym(m,y,y)}),a=b1();a.wrapS=Tn;let o={uMany:{value:this.many},uCloth:{value:t.cloth},uFace:{value:t.face},uSkull:{value:new _t(...t.skull.at,t.skull.k)},uDigits:{value:r},uBand:{value:a},uDust:{value:ke(Je(e.earth[1],e.earth[2],.35))},uFill:{value:ke(e.fill).multiplyScalar(e.fillPower)}},l=e.dark?.42:.55,c=m=>{let y=(m?`#define MOODS
`:"")+m1,p=`#define SEEN
${y}`,g=rn({color:16777215,side:St},{rim:l,uniforms:o,vertexHead:p,before:g1,vertex:qm,head:x1,color:v1,bend:y1,light:_1.replace("RIM",l.toFixed(3))}),v=new or({depthPacking:hu,side:St});return v.onBeforeCompile=_=>{_.uniforms.uMany=o.uMany,_.uniforms.uSkull=o.uSkull,_.vertexShader=`${y}
${_.vertexShader}`.replace("#include <begin_vertex>",`#include <begin_vertex>
mat4 mine=boned();${qm}`)},v.customProgramCacheKey=()=>`cast-${m}`,[g,v]},h=c(!1),u=c(!0);this.besides=[this.many,r,a,h[1],u[1]];let d=m=>{let y=new xa,[p,g]=m.getAttribute("mood0")?u:h,v=new ms(new Float32Array(s),1);v.setUsage(pu);for(let[b,T]of Object.entries(m.attributes))y.setAttribute(b,T);y.setIndex(m.index),y.setAttribute("who",v);let _=new at(y,p);return _.customDepthMaterial=g,_.castShadow=_.receiveShadow=!0,_.frustumCulled=_.visible=!1,this.group.add(_),this.kinds.push({mesh:_,who:v,n:0})-1},f=(m,y)=>this.shapes.set(m,y.map(d));for(let m of["m","f"])f(m,t.sexes[m].shapes);for(let m of t.heads)f(`face ${m.name}`,m.shapes);for(let m of t.hairs)f(`hair ${m.name}`,m.shapes);for(let m of t.wears)f(`hat ${m.name}`,m.shapes);for(let m of t.glasses)f(`glasses ${m.name}`,m.shapes);for(let m of t.earrings)f(`earrings ${m.name}`,m.shapes);this.blob=new Wn(new Gt(1,1).rotateX(-Math.PI/2),new Hn({transparent:!0,depthWrite:!1,color:ke(Je(e.ink,e.earth[1],.25)),map:Rr(64,64,m=>{let y=m.createRadialGradient(32,32,2,32,32,31);y.addColorStop(0,"rgba(255,255,255,.62)"),y.addColorStop(.5,"rgba(255,255,255,.26)"),y.addColorStop(1,"rgba(255,255,255,0)"),m.fillStyle=y,m.fillRect(0,0,64,64)}),polygonOffset:!0,polygonOffsetFactor:-3}),s*2+1),this.blob.frustumCulled=!1,this.blob.renderOrder=2,this.group.add(this.blob),n.forEach((m,y)=>{this.all.push(new ad(y,m)),this.dress(y,m)})}tall(e){return this.frames[this.sex[e]].tall}dress(e,t){let{people:n,data:s}=this,r=(e*Oc+an*3)*4,a=(f,m,y=0)=>{let p=m instanceof We?m:ke(m);s.set([p.r,p.g,p.b,y],r+f*4)},o=n.heads.find(f=>f.name===t.face),l=n.hairs.find(f=>f.name===t.hair),{skull:c}=n;this.all[e].wear=t,this.sex[e]=o.sex;let h=["near","far"].map((f,m)=>[o.sex,`face ${t.face}`,`hair ${t.hair}`,t.hat&&`hat ${t.hat}`,t.glasses&&`glasses ${t.glasses}`,t.earrings&&`earrings ${t.earrings}`].flatMap(y=>{let p=y?this.shapes.get(y)?.[m]:void 0;return p===void 0?[]:[p]}));this.drawn[e]=[h[0],h[1]];let u=t.number??-1;if(u>11){if(this.odd!==u){this.odd=u;let f=this.digits.image.getContext("2d");f.clearRect(512,128,128,128),Ym(f,u,12),this.digits.needsUpdate=!0}u=12}let d=ke(t.skin).multiplyScalar(1.22-.26*Xe(.55,.85,t.skin[0]));a(0,d,o.sex==="f"?1:0),a(1,t.shirt),a(2,t.shorts),a(3,t.trim),a(4,t.hairColor,[0,1,1,.42,.9,1][t.beard]??0),a(5,t.digits,u+1),a(6,t.shoe??d,t.hair==="bald"?.4:1),s.set([t.keeper?1:0,t.shoe?1:0,t.keeper?1:0,t.beard],r+32),a(9,t.main,t.hat&&(d1.includes(t.hat)||t.hat==="phones")?(l.up??0)*.9:t.hat==="flower"?.006:0),a(10,t.other,t.hat==="flower"?Math.max(.008,(l.side??0)*.94):t.hat==="phones"?l.side??0:0),s.set([...o.size,o.eye[1]],r+44),s.set([...o.move,0],r+48),s.set([0,o.eye[1]-c.eye[1],o.eye[2]-c.eye[2],o.eye[0]/c.eye[0]],r+52),s.set([...o.lobe,t.hair==="short"?1:0],r+56),s.set([...(t.hat&&u1[t.hat])??[0,0,0],0],r+60)}hang(e,t,n,s){return this.m[e].multiplyMatrices(this.m[t],this.t.compose(n,s,od))}update(e,t=0,n){let{m:s,t:r,u:a,v:o}=this,[l,c]=this.q;for(let u of this.kinds)u.n=0;for(let u of this.all){let d=u.pose,f=u.n,m=u.size,y=this.frames[this.sex[f]],p=y.id,g=y.tall/h1,v=u.at.y>-30;a.compose(qn.set(u.at.x,u.at.y+y.tall*m,u.at.z),xn(l,0,u.yaw,0),p1.set(m,m,m)),(u.roll||u.flip)&&a.multiply(r.makeRotationFromQuaternion(xn(l,u.flip,0,u.roll))),s[p.hips].multiplyMatrices(a,r.compose(qn.set(0,d[Ie.hy]*g,0),xn(l,d[Ie.hp],d[Ie.ht],d[Ie.hr]),od)),u.hips.setFromMatrixPosition(s[p.hips]),this.hang(p.belly,p.hips,y.step[p.belly],xn(l,d[Ie.sp]*.42,d[Ie.sy]*.42,d[Ie.sr]*.42)),this.hang(p.chest,p.belly,y.step[p.chest],xn(l,d[Ie.sp]*.58,d[Ie.sy]*.58,d[Ie.sr]*.58)),u.chest.set(0,.06,0).applyMatrix4(s[p.chest]),this.hang(p.neck,p.chest,y.step[p.neck],xn(l,d[Ie.np]*.4,d[Ie.ny]*.42,0)),this.hang(p.head,p.neck,y.step[p.head],xn(l,d[Ie.np]*.6,d[Ie.ny]*.58,0));let _=1+Ue(1-m,0,.35)*.42;_>1&&s[p.head].scale(qn.set(_,_,_)),u.head.set(0,.1,.02).applyMatrix4(s[p.head]);let b=9;for(let I of[0,1]){let C=I?-1:1,N=I?"R":"L",k=I?Ie.rap:Ie.lap,L=I?Ie.rlp:Ie.llp;xn(l,-d[k],0,C*(d[k+1]+.07),"XZY");let z=Math.acos(Ue(qn.copy(ld).applyQuaternion(l).y*-1,-1,1)),X=.5*Xe(1,2.9,z);this.hang(p["clav"+N],p.chest,y.step[p["clav"+N]],xn(c,0,0,C*X)),d[k+3]&&l.multiply(xn(c,0,-C*d[k+3],0)),o.copy(y.step[p["upper"+N]]).applyQuaternion(xn(c,0,0,C*X)).add(y.step[p["clav"+N]]),this.hang(p["delt"+N],p.chest,o,c.copy(l).slerp($m,.5)),this.hang(p["upper"+N],p.chest,o,l),this.hang(p["fore"+N],p["upper"+N],o.set(0,-y.long.upper,0),xn(l,-d[k+2],0,0)),this.hang(p["hand"+N],p["fore"+N],o.set(0,-y.long.fore,0),xn(l,-.12,0,C*-.08)),I&&u.hand.set(0,-.07,0).applyMatrix4(s[p.handR]),this.hang(p["thigh"+N],p.hips,y.step[p["thigh"+N]],xn(l,-d[L],0,C*d[L+1],"XZY")),this.hang(p["shin"+N],p["thigh"+N],o.set(0,-y.long.thigh,0),xn(l,d[L+2],0,0)),this.hang(p["foot"+N],p["shin"+N],o.set(0,-y.long.shin,0),xn(l,-d[L+3],0,0));let K=-y.at[p["foot"+N]].y;for(let F of[-.04,.13])b=Math.min(b,qn.set(0,K,F).applyMatrix4(s[p["foot"+N]]).y);qn.set(C*.01,-.06,.05).applyMatrix4(s[p["foot"+N]]),I&&u.foot.copy(qn);let Y=Math.max(0,qn.y),ee=.46*m*(1+Y*.8),j=ee*Math.max(.1,1-Y*.7);this.blob.setMatrixAt(f*2+I,u.at.y>.9||u.at.y<-2?this.hidden:r.makeScale(j,1,j).setPosition(qn.x,.012+.001*I,qn.z))}if(!v)continue;if(b<0&&b>-.25){for(let I of s)I.elements[13]-=b;for(let I of[u.hips,u.chest,u.head,u.hand,u.foot])I.y-=b}let T=this.data,S=f*Oc*4;for(let I=0;I<an;I++){let C=r.multiplyMatrices(s[I],y.back[I]).elements;for(let N=0;N<3;N++)for(let k=0;k<4;k++)T[S++]=C[k*4+N]}T.set(u.face,S+28);let x=n?n.distanceTo(u.head)/m:0,M=x>this.near?1:0;for(let I of this.drawn[f][M]){let C=this.kinds[I];C.who.array[C.n++]=f}}for(let u of this.kinds)u.mesh.visible=u.n>0,u.mesh.geometry.instanceCount=u.n,u.who.needsUpdate=!0;this.many.needsUpdate=!0;let h=this.all.length*2;if(e){let u=Math.max(0,e.y-t),d=t*3.4*(1+u*.5)*Math.max(0,1-u*.35);this.blob.setMatrixAt(h,r.makeScale(d,1,d).setPosition(e.x,.015,e.z))}else this.blob.setMatrixAt(h,this.hidden);this.blob.instanceMatrix.needsUpdate=!0}tick(e){for(let t of this.all)t.tick(e)}gone(){for(let e of this.besides)e.dispose()}};var M1=new E,cd=new E,hd={least:5.1,most:15},Vc=.42,S1=.93;function Zm(i,e,t={pos:new E,look:new E,fov:54}){let n=i.ball.p,s=M1.set(-n.x,0,-n.z).normalize(),r=Math.hypot(n.x,n.z),a=Ne(2.45,3.05,Xe(12,26,r)),o=Ne(54,47,Xe(17,30,r))+(e>.7?-6:0),l=hd.least,c=0,h=i.mates().filter(y=>(y.at.x-n.x)*s.x+(y.at.z-n.z)*s.z>0);for(;;l+=.4){let y=Math.atan(Math.tan(o*Math.PI/360)*e*S1),p=0,g=0,v=(_,b,T)=>{let S=_-(n.x-s.x*l),x=b-(n.z-s.z*l),M=S*s.x+x*s.z,I=Math.atan2(S*-s.z+x*s.x,M),C=Math.atan2(T,M);p=Math.min(p,I-C),g=Math.max(g,I+C)};v(n.x,n.z,Vc),h.length&&v(i.me.at.x,i.me.at.z,Vc);for(let _ of h)v(_.at.x,_.at.z,Vc),i.soon(_,.8,cd),v(cd.x,cd.z,Vc);if(c=Ue(0,g-y,Math.max(g-y,p+y)),g-p<=2*y||l>=hd.most)break}a+=(l-hd.least)*.16;let u=Math.cos(c),d=Math.sin(c),f=l+9;t.pos.set(n.x-s.x*l,a,n.z-s.z*l),t.look.set(t.pos.x+(s.x*u-s.z*d)*f,.8,t.pos.z+(s.z*u+s.x*d)*f);let m=Math.atan2(a,l-.2)-Math.atan2(a-.8,f);return o=Math.max(o,(m*180/Math.PI+1.5)*2),t.fov=o,t}var Jm=i=>i<.5?4*i*i*i:1-(-2*i+2)**3/2,oi=new E,Gc=new E,Km=new E,Hc=class{constructor(e,t){V(this,"cam",e);V(this,"act",t);V(this,"shot","open");V(this,"t",0);V(this,"time",1);V(this,"calm",!1);V(this,"pos",new E);V(this,"look",new E);V(this,"fov",54);V(this,"toPos",new E);V(this,"toLook",new E);V(this,"toFov",54);V(this,"from",{pos:new E,look:new E,fov:54,T:0});V(this,"shake",0);V(this,"clock",0);V(this,"cut",!0);V(this,"eye",{pos:new E,look:new E,fov:54})}go(e,t=0){this.from.pos.copy(this.pos),this.from.look.copy(this.look),this.from.fov=this.fov,this.from.T=this.calm?0:t,this.cut=!this.from.T&&e!=="follow",this.shot=e,this.t=0}as(e){for(let t of["pos","look","toPos","toLook"])this[t].copy(e[t]);this.from=e.from;for(let t of["fov","toFov","t","time","clock"])this[t]=e[t];this.shot=e.shot,this.calm=e.calm,this.cut=!1}get settled(){return this.shot!=="open"||this.t>3.8}bump(e){this.calm||(this.shake=Math.max(this.shake,e))}frame(e,t){let n=this.act.ball,s=this.toPos,r=this.toLook,a=this.cam.aspect;switch(this.toFov=54,this.shot){case"open":case"aim":{let{pos:o,look:l,fov:c}=Zm(e,a,this.eye);if(s.copy(o),r.copy(l),this.toFov=c,t&&s.addScaledVector(oi.subVectors(r,s).setY(0).normalize(),.22),this.shot==="open"){let h=Ue((this.t-1.15)/2.6),u=Jm(h),d=Math.min(this.t,1.4);Gc.set(-6.05+d*.1,1.35,6.5-d*.25),s.lerpVectors(Gc,Km.copy(s),u),s.y+=Math.sin(u*Math.PI)*.8,Gc.set(-6.62+d*.04,1.85,-4.6),r.lerpVectors(Gc,Km.copy(r),Xe(.04,.9,h)),this.toFov=Ne(52,this.toFov,u)}break}case"follow":{if(e.wheels){let m=e.wheel.x;s.set(m*.42,.95,6.4),r.set(m*.7,.74,0),this.toFov=Ue(Math.atan(2.15/6.4/a)*360/Math.PI,32,78);break}if(e.springs){s.set(0,1.7,9.4),r.set(0,1.12,0),this.toFov=Ue(Math.atan(3/9.4/a)*360/Math.PI,34,80);break}let o=e.ball.v,l=Math.hypot(o.x,o.z),c=e.path?.kind==="pass",h=e.path?.b??n;l>1&&oi.set(o.x/l,0,o.z/l);let u=Math.max(c?-99:7.2,n.z-oi.z*3.7),d=Xe(13,5,n.z);s.set(Ne(n.x-oi.x*3.7,Ne(n.x,h.x,.6)*.5,c?0:d),1.5+.2*n.y,u);let f=0;for(let m of e.bodies)m.kind==="foe"&&(f=Math.max(f,Xe(2.6,1,Math.hypot(m.at.x-s.x,m.at.z-s.z))));s.y+=f*1.05,r.set(c?n.x+oi.x*1.6:Ne(n.x,h.x,.45*d),Ne(.55,.95,d)+n.y*.3,Math.min(n.z,n.z+oi.z*2.4)),this.toFov=c?58:Ne(56,68,d);break}case"net":s.set(n.x*.62,.84+.16*this.t,-3.5),r.set(n.x*.86,Ne(1,n.y,.35),2.2),this.toFov=66-this.t*4;break;case"side":s.set(n.x>0?-4.6:4.6,1.15,Math.max(2.6,n.z*.62+2)),r.set(n.x*.75,.85+n.y*.3,n.z-.9),this.toFov=52;break;case"above":s.set(n.x*.4+2.4,5.4,n.z+4.4),r.set(n.x*.8,.4,n.z-2.6),this.toFov=50;break;case"cover":s.copy(Es.pos),r.copy(Es.look),this.toFov=Es.fov;break;case"joy":{let o=this.act.joy,l=this.act.hero();if(!o||!l)break;let c=-o.spin*(.42-this.t*.11),h=3.9+.12*this.t;s.set(l.x+Math.sin(c)*h,.92+.05*this.t,l.z+Math.cos(c)*h),r.set(l.x,.98+.45*Math.max(0,l.y),l.z),this.toFov=50;break}case"sad":{let o=e.me.at;oi.set(-o.x,0,-o.z).normalize(),s.set(o.x+oi.x*2.6+oi.z*.9,1.35,o.z+oi.z*2.6-oi.x*.9),r.set(o.x,1.16,o.z),this.toFov=44;break}}}tick(e,t,n){this.t+=e,this.clock+=e,this.frame(t,n);let s=this.from,r=this.shot==="follow"?7.5:this.shot==="joy"?5:this.shot==="aim"?9:0;if(this.shot==="open"||this.cut||!r&&!s.T)this.cut=!1,this.pos.copy(this.toPos),this.look.copy(this.toLook),this.fov=this.toFov;else if(s.T&&this.t<s.T){let c=Jm(Ue(this.t/s.T));this.pos.lerpVectors(s.pos,this.toPos,c),this.look.lerpVectors(s.look,this.toLook,c),this.fov=Ne(s.fov,this.toFov,c)}else if(r){let c=1-Math.exp(-r*e);this.pos.lerp(this.toPos,c),this.look.lerp(this.toLook,1-Math.exp(-r*1.5*e)),this.fov=Fn(this.fov,this.toFov,r*.7,e)}else this.pos.copy(this.toPos),this.look.copy(this.toLook),this.fov=this.toFov;this.shake*=Math.exp(-e*6.5);let a=this.shake,o=this.clock,l=this.calm?0:.012;this.cam.position.set(this.pos.x+Math.sin(o*61)*a*.07+Math.sin(o*.9)*l,this.pos.y+Math.sin(o*73+1)*a*.07+Math.sin(o*1.3)*l,this.pos.z),this.cam.lookAt(this.look.x+Math.sin(o*57)*a*.05,this.look.y+Math.sin(o*67)*a*.05,this.look.z),Math.abs(this.cam.fov-this.fov)>.01&&(this.cam.fov=this.fov,this.cam.updateProjectionMatrix()),this.cam.updateMatrixWorld(),this.time=Fn(this.time,this.wish(t,n),13,e)}wish(e,t){if(e.phase==="aim")return t?.05:1;if(this.calm)return 1;let n=e.keeper?.dive?.wheel&&e.keeper.dive.t;if(typeof n=="number"&&n<.3)return n>-.42?.26:.6;let s=e.keeper?.dive?.post;return s&&e.phase==="fly"?e.keeper.dive.t>-s.plant-.03?.24:.7:e.phase==="fly"&&e.path&&e.path.kind!=="pass"&&e.ball.v.z<-2&&e.ball.p.z/-e.ball.v.z<.3?.27:this.shot==="net"?this.t<.75?.2:.75:1}};var ud=`
#include <colorspace_fragment>
}`,Ii=new E,Cr=new E,li=new E,Va=class{constructor(e,t,n=!1){V(this,"n",e);V(this,"flat",n);V(this,"mesh");V(this,"p");V(this,"g",new ut);this.p=new Float32Array(e*6);let s=new Float32Array(e*4),r=[];for(let a=0;a<e;a++)s.set([a/(e-1),-1,a/(e-1),1],a*4),a+1<e&&r.push(a*2,a*2+1,a*2+2,a*2+1,a*2+3,a*2+2);this.g.setAttribute("position",new Ve(this.p,3)),this.g.setAttribute("uv",new Ve(s,2)),this.g.setIndex(r),this.mesh=new at(this.g,t),this.mesh.frustumCulled=!1}set(e,t,n){let s=this.n;for(let r=0;r<s;r++)e(r,Ii),e(Math.min(s-1,r+1),Cr),e(Math.max(0,r-1),li),Cr.sub(li),this.flat?li.set(-Cr.z,0,Cr.x):li.copy(Ii).sub(n).cross(Cr),li.setLength(t(r/(s-1))/2||1e-5),this.p[r*6]=Ii.x-li.x,this.p[r*6+1]=Ii.y-li.y,this.p[r*6+2]=Ii.z-li.z,this.p[r*6+3]=Ii.x+li.x,this.p[r*6+4]=Ii.y+li.y,this.p[r*6+5]=Ii.z+li.z;this.g.getAttribute("position").needsUpdate=!0}},Wc=(i,e,t=!1)=>new Ot({transparent:!0,depthWrite:!1,depthTest:t,side:St,uniforms:{...e,uTime:On.uTime},vertexShader:"varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec2 u;uniform float uTime;${i}${ud}`}),Xc=class{constructor(e){V(this,"group",new tn);V(this,"line");V(this,"under");V(this,"ring");V(this,"lineU");V(this,"ringU");V(this,"tail");V(this,"tailU",{c:{value:new We},d:{value:new We},a:{value:0}});V(this,"past",Array.from({length:26},()=>new E));V(this,"dust",[]);V(this,"dustG",new ut);V(this,"dustP",new Float32Array(420));V(this,"dustA",new Float32Array(280));V(this,"next",0);V(this,"bits");V(this,"paper",[]);V(this,"o",new Vt);V(this,"shown",0);V(this,"real",0);V(this,"clock",{value:0});V(this,"scale",{value:800});let t=ke(e.paper),n=ke(e.main),s=ke(e.gold);this.lineU={c:{value:n},p:{value:t},g:{value:s},a:{value:0},len:{value:10},clock:this.clock},this.line=new Va(54,Wc("uniform vec3 c,p,g;uniform float a,len,clock;void main(){float s=abs(u.y);float w=fwidth(s)+.02;float out0=smoothstep(1.,1.-w*1.5,s);float in0=smoothstep(.62+w,.62-w,s);float k=fract(u.x*len*.62+s*.32-clock*1.7);float arrow=smoothstep(.0,.08,k)*smoothstep(.46,.38,k);vec3 col=mix(p,mix(c,p,arrow*.9),in0);float al=out0*a*smoothstep(0.,.09,u.x);gl_FragColor=vec4(col,al);",this.lineU)),this.line.mesh.renderOrder=70,this.under=new Va(54,Wc("uniform float a;void main(){float s=abs(u.y);gl_FragColor=vec4(.05,.02,.03,a*.26*smoothstep(1.,.3,s)*smoothstep(0.,.12,u.x));",{a:this.lineU.a},!0),!0),this.under.mesh.renderOrder=4,this.ringU={c:{value:n},p:{value:t},a:this.lineU.a,clock:this.clock},this.ring=new at(new Gt(1,1),Wc("uniform vec3 c,p;uniform float a,clock;void main(){vec2 q=u*2.-1.;float r=length(q);float w=fwidth(r)*1.4;float k=.62+.05*sin(clock*7.);float r1=smoothstep(.17+w,.17,abs(r-k));float r2=smoothstep(.085+w,.085,abs(r-k));float d=smoothstep(.2+w,.2,r);float d2=smoothstep(.12+w,.12,r);vec3 col=mix(p,c,max(r2,d2));gl_FragColor=vec4(col,max(r1,d)*a);",this.ringU)),this.ring.renderOrder=71,this.tailU.c.value.copy(t),this.tailU.d.value.copy(e.dark?s:n),this.tail=new Va(26,Wc("uniform vec3 c,d;uniform float a;void main(){float s=abs(u.y);float f=u.x*u.x;gl_FragColor=vec4(mix(d,c,smoothstep(.35,1.,u.x)*.85),a*f*smoothstep(1.,.25,s)*.82);",this.tailU,!0)),this.tail.mesh.renderOrder=30,this.dustG.setAttribute("position",new Ve(this.dustP,3)),this.dustG.setAttribute("of",new Ve(this.dustA,2));let r=new ir(this.dustG,new Ot({transparent:!0,depthWrite:!1,uniforms:{c:{value:ke(Je(e.earth[2],e.dark?e.haze:e.paper,e.dark?.15:.32))},scale:this.scale},vertexShader:"attribute vec2 of;varying float a;uniform float scale;void main(){a=of.y;vec4 e=modelViewMatrix*vec4(position,1.);gl_PointSize=min(of.x*scale/max(-e.z,.2),420.);gl_Position=projectionMatrix*e;}",fragmentShader:`varying float a;uniform vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);float k=smoothstep(1.,.1,r)*(.8+.2*sin(q.x*5.+a*30.)*sin(q.y*6.));gl_FragColor=vec4(c*(1.+.12*-q.y),k*a);${ud}`}));r.frustumCulled=!1,r.renderOrder=28;for(let m=0;m<140;m++)this.dust.push({p:new E(0,-9,0),v:new E,t:9,T:1,s:0,grow:1,a:0});let a=new rr;a.moveTo(0,.062),a.lineTo(.042,0),a.lineTo(0,-.062),a.lineTo(-.042,0),this.bits=new Wn(new ua(a),new Hn({side:St}),190),this.bits.frustumCulled=!1,this.bits.count=0;let o=[e.gold,e.main,e.paper,Je(e.gold,e.main,.5)];for(let m=0;m<190;m++)this.bits.setColorAt(m,ke(o[m%4])),this.paper.push({p:new E(0,-9,0),v:new E,q:new E,w:new E,t:99,s:1});let l=Un(3),c=e.dark?46:90,h=new Float32Array(c*3),u=new Float32Array(c*2);for(let m=0;m<c;m++)h.set([(l()-.5)*13,.3+l()*l()*4.6,-1+l()*26],m*3),u.set([.4+l(),l()*40],m*2);let d=new ut;d.setAttribute("position",new Ve(h,3)),d.setAttribute("of",new Ve(u,2));let f=new ir(d,new Ot({transparent:!0,depthWrite:!1,uniforms:{c:{value:ke(e.dark?e.gold:e.disc)},uTime:On.uTime,scale:this.scale},vertexShader:"attribute vec2 of;varying float a;uniform float uTime,scale;void main(){vec3 p=position;float t=uTime*.35+of.y;p+=vec3(sin(t*1.3)*.5,sin(t*.9+2.)*.3,cos(t*1.1)*.5);vec4 e=modelViewMatrix*vec4(p,1.);a=(.35+.65*pow(.5+.5*sin(t*3.),2.))*smoothstep(.6,2.2,-e.z)*smoothstep(24.,9.,-e.z);gl_PointSize=min(.032*of.x*scale/max(-e.z,.3),26.);gl_Position=projectionMatrix*e;}",fragmentShader:`varying float a;uniform vec3 c;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(c,smoothstep(1.,.0,r)*a*${e.dark?".8":".62"});${ud}`}));f.frustumCulled=!1,f.renderOrder=50,this.group.add(this.under.mesh,this.line.mesh,this.ring,this.tail.mesh,r,this.bits,f)}size(e,t){this.scale.value=e/(2*Math.tan(t*Math.PI/360))}draw(e,t,n=1){if(this.shown=e?1:0,!e)return;let s=Ii.setFromMatrixPosition(t.matrixWorld).clone(),r=Math.hypot(e.b.x-e.a.x,e.b.z-e.a.z);this.lineU.len.value=r;let a=Math.min(n,1-(e.kind==="shot"?Math.min(.12,.2/r):0));this.line.set((l,c)=>kt(e,l/53*a,c),l=>(.052+.0175*kt(e,l,Cr).distanceTo(s))*Ne(1,.8,l),s),this.under.set((l,c)=>kt(e,l/53*n,c).setY(.03),()=>.2,s),this.ring.position.copy(e.b);let o=e.b.distanceTo(s);e.kind==="shot"?(this.ring.quaternion.copy(t.quaternion),this.ring.position.z+=.06,this.ring.scale.setScalar(.28+o*.021)):(this.ring.quaternion.setFromAxisAngle(Ii.set(1,0,0),-Math.PI/2),this.ring.position.y=.05,this.ring.scale.setScalar(e.kind==="pass"?1.7:.9)),this.ring.scale.multiplyScalar(Math.max(.001,Xe(.86,1,n)))}puff(e,t,n,s){for(let r=0;r<t;r++){let a=this.dust[this.next++%this.dust.length],o=Math.random()*6.28,l=Math.random()*n;a.p.set(e.x+(Math.random()-.5)*.16,.05+Math.random()*.08,e.z+(Math.random()-.5)*.16),a.v.set(Math.cos(o)*l,.35+Math.random()*.8*n,Math.sin(o)*l),s&&a.v.addScaledVector(s,.6+Math.random()),a.t=0,a.T=.55+Math.random()*.75,a.s=.12+Math.random()*.2*n,a.grow=1.5+Math.random()*1.7,a.a=.32+Math.random()*.22}}party(e,t,n){this.paper.forEach((s,r)=>{let a=r%2?1:-1;s.p.set(e+a*(2.4+Math.random()*1.2),t+Math.random()*.6,n+(Math.random()-.5)*2.4),s.v.set(-a*(.6+Math.random()*2.6),3.4+Math.random()*4.2,(Math.random()-.3)*2.4),s.q.set(Math.random()*6,Math.random()*6,Math.random()*6),s.w.set(4+Math.random()*9,3+Math.random()*7,2+Math.random()*5),s.t=-Math.random()*.25,s.s=.75+Math.random()*.75}),this.bits.count=this.paper.length}clear(e){this.past.forEach(t=>t.copy(e)),this.tailU.a.value=0,this.dust.forEach(t=>{t.t=9}),this.bits.count=0}tick(e,t,n,s,r){this.real+=t,this.clock.value=this.real;let a=this.lineU.a;a.value+=(this.shown-a.value)*(1-Math.exp(-t*(this.shown?26:12))),this.line.mesh.visible=this.under.mesh.visible=this.ring.visible=a.value>.01;let o=this.past;if(n.distanceTo(o[25])>.001){o[25].copy(n);for(let h=24;h>=0;h--){let d=o[h].distanceTo(o[h+1]);d>.17&&o[h].lerp(o[h+1],1-.17/d)}}let l=this.tailU.a;l.value+=(Xe(7,15,s)-l.value)*(1-Math.exp(-t*9)),this.tail.mesh.visible=l.value>.02,this.tail.mesh.visible&&this.tail.set((h,u)=>u.copy(o[h]),h=>.03+.2*h,r);let c=!1;if(this.dust.forEach((h,u)=>{h.t+=e;let d=h.t/h.T;d<1?(c=!0,h.v.multiplyScalar(Math.exp(-e*3.4)),h.p.addScaledVector(h.v,e),h.p.x+=.25*e,this.dustP.set([h.p.x,h.p.y,h.p.z],u*3),this.dustA[u*2]=h.s*(1+h.grow*Math.sqrt(d))*2,this.dustA[u*2+1]=h.a*Xe(0,.08,d)*(1-d)**1.4):this.dustA[u*2+1]=0}),this.dustG.getAttribute("position").needsUpdate=this.dustG.getAttribute("of").needsUpdate=!0,this.bits.count){let h=0;this.paper.forEach((u,d)=>{if(u.t+=e,u.t>0&&u.p.y>.015){h++,u.v.y-=6.4*e;let m=Math.exp(-e*2.1);u.v.multiplyScalar(m),u.p.addScaledVector(u.v,e),u.p.x+=Math.sin(u.t*5+d)*.5*e,u.q.addScaledVector(u.w,e),u.p.y<=.015&&(u.p.y=.015,u.q.set(-Math.PI/2,0,u.q.z))}let f=this.o;f.position.copy(u.p),f.rotation.set(u.q.x,u.q.y,u.q.z),f.scale.setScalar(u.t>0?u.s:0),f.updateMatrix(),this.bits.setMatrixAt(d,f.matrix)}),this.bits.instanceMatrix.needsUpdate=!0}}};var qc=class{constructor(e){V(this,"group",new tn);V(this,"frame");V(this,"panels",[]);V(this,"stir",0);let t=ke(e.dark?Je(e.paper,e.ink,.12):e.paper),{w:n,h:s,d:r,r:a}=za,o=[],l=(f,m,y)=>{let p=m.clone().sub(f),g=p.length(),v=new nt().makeTranslation(0,0,0),_=new bi(y,y,g,10);_.translate(0,g/2,0);let b=new E(0,1,0),T=p.normalize(),S=new E().crossVectors(b,T),x=Math.acos(b.dot(T));S.length()>1e-5&&v.makeRotationAxis(S.normalize(),x),v.setPosition(f),o.push({g:_,m:v,c:t})},c=n/2,h=Math.hypot(s,r);l(new E(-c,0,0),new E(-c-.015,s+a,0),a),l(new E(c,0,0),new E(c+.02,s+a,.01),a),l(new E(-c-.12,s,0),new E(c+.14,s+.02,.005),a*.96);for(let f of[-1,1])l(new E(f*c,s-.02,0),new E(f*c,.02,-r),a*.5),l(new E(f*c,.02,0),new E(f*c,.02,-r),a*.4);l(new E(-c,.02,-r),new E(c,.02,-r),a*.4),this.frame=new at(Ti(o),rn({vertexColors:!0},{rim:.4,uniforms:{rust:{value:ke(Je(e.earth[1],e.ink,.3))}},head:`uniform vec3 rust;${Er}`,color:"float w=n2(vec2(vAt.x*4.+vAt.z*3.,vAt.y*2.6))*.6+n2(vec2(vAt.x*17.+vAt.z*13.,vAt.y*11.))*.4;float m=smoothstep(.60,.70,w+.16*smoothstep(.7,.0,vAt.y));diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.2*w),rust*(.7+.6*n2(vAt.xy*40.)),m);diffuseColor.rgb=mix(diffuseColor.rgb,rust,smoothstep(.35,.0,vAt.y)*.45);"})),this.group.add(this.frame);let u=Rr(128,128,f=>{f.clearRect(0,0,128,128),f.strokeStyle="#fff",f.lineWidth=7,f.lineCap="round";for(let[m,y,p,g]of[[-8,-8,136,136],[136,-8,-8,136]])f.beginPath(),f.moveTo(m,y),f.lineTo(p,g),f.stroke();f.fillStyle="#fff",f.beginPath(),f.arc(64,64,8,0,7),f.fill()});u.wrapS=u.wrapT=Tn;let d=rn({map:u,transparent:!0,side:St,depthWrite:!1,color:ke(e.paper),opacity:e.dark?.8:.92},{rim:.2});this.panels.push(this.panel(new E(0,r/h,-s/h),21,11,(f,m,y)=>y.set((f*2-1)*c,s*(1-m),-r*m),(f,m)=>m===0||m===10||f===0||f===20,n,Math.hypot(s,r)));for(let f of[-1,1])this.panels.push(this.panel(new E(f,0,0),8,11,(m,y,p)=>p.set(f*c,s*(1-y),-r*y*m),(m,y)=>m===0||y===0||y===10||m===7,r,s));for(let f of this.panels){let m=new at(f.g,d);m.renderOrder=20,m.frustumCulled=!1,this.group.add(m)}for(let f=0;f<90;f++)this.tick(1/60)}panel(e,t,n,s,r,a,o){let l=t*n,c=new Float32Array(l*3),h=new Float32Array(l*2),u=new Uint8Array(l),d=[],f=[],m=new E;for(let g=0;g<n;g++)for(let v=0;v<t;v++){let _=g*t+v;s(v/(t-1),g/(n-1),m).toArray(c,_*3),h[_*2]=v/(t-1)*a*5.6,h[_*2+1]=g/(n-1)*o*5.6,u[_]=r(v,g)?1:0,v+1<t&&g+1<n&&d.push(_,_+1,_+t,_+1,_+t+1,_+t)}let y=(g,v)=>f.push({a:g,b:v,l:Math.hypot(c[g*3]-c[v*3],c[g*3+1]-c[v*3+1],c[g*3+2]-c[v*3+2])*1.07});for(let g=0;g<n;g++)for(let v=0;v<t;v++){let _=g*t+v;v+1<t&&y(_,_+1),g+1<n&&y(_,_+t)}let p=new ut;return p.setAttribute("position",new Ve(c,3)),p.setAttribute("uv",new Ve(h,2)),p.setIndex(d),p.computeVertexNormals(),{out:e,cols:t,rows:n,p:c,old:c.slice(),pin:u,rest:f,g:p}}tick(e,t){let n=t&&t.p.z<.3&&t.p.z>-za.d-1.4&&Math.abs(t.p.x)<za.w/2+1.2&&t.p.y<za.h+.9;if(n&&(this.stir=2.6),this.stir-=e,this.stir<0&&!n)return;let s=Math.min(e,1/20),r=Math.max(2,Math.ceil(s*120-1e-6)),a=s/r,o=t?t.r*1.35:0;for(let l=0;l<r;l++)for(let c of this.panels){let{p:h,old:u,pin:d,rest:f,out:m}=c,y=.965**(a*120);for(let p=0;p<d.length;p++){if(d[p])continue;let g=p*3;for(let v=0;v<3;v++){let _=(h[g+v]-u[g+v])*y;u[g+v]=h[g+v],h[g+v]+=_+(v===1?-4.5*a*a:0)}}if(n)for(let p=0;p<d.length;p++){if(d[p])continue;let g=p*3,v=h[g]-t.p.x,_=h[g+1]-t.p.y,b=h[g+2]-t.p.z,T=v*m.x+_*m.y+b*m.z,S=Math.hypot(v-T*m.x,_-T*m.y,b-T*m.z);if(S<o+.12){let x=Math.sqrt(Math.max(0,(o+.12)**2-S*S))*.9-.05-T;x>0&&(h[g]+=m.x*x,h[g+1]+=m.y*x,h[g+2]+=m.z*x)}}for(let p=0;p<4;p++)for(let{a:g,b:v,l:_}of f){let b=g*3,T=v*3,S=h[T]-h[b],x=h[T+1]-h[b+1],M=h[T+2]-h[b+2],I=Math.hypot(S,x,M);if(I<=_)continue;let C=(I-_)/I,N=d[g]?0:d[v]?1:.5,k=d[v]?0:d[g]?1:.5;h[b]+=S*C*N,h[b+1]+=x*C*N,h[b+2]+=M*C*N,h[T]-=S*C*k,h[T+1]-=x*C*k,h[T+2]-=M*C*k}for(let p=0;p<d.length;p++)h[p*3+1]<.02&&(h[p*3+1]=.02);c.g.getAttribute("position").needsUpdate=!0}for(let l of this.panels)l.g.computeVertexNormals()}};var w1=new Ln,A1=new Dt,Jc=new E,T1=new E(1,1,1),jm=new nt,Yc=new nt,$c=new nt,dd=(i,e,t,n,s=0,r=0,a=0)=>i.compose(Jc.set(e,t,n),A1.setFromEuler(w1.set(s,r,a,"YXZ")),T1),E1=[[-.095,.24],[.095,.24],[-.095,-.25],[.095,-.25]],Zc={x:.17,a:Math.asin(.17/(si.r+si.t))},Kc=class{constructor(e,t){V(this,"group",new tn);V(this,"body");V(this,"head");V(this,"fore");V(this,"hind");V(this,"tyre",new tn);V(this,"a",0);V(this,"v",0);V(this,"was",0);V(this,"ph",[0,0,0]);V(this,"yaw",[0,0,0]);V(this,"go",[0,0,0]);let n=p=>ke(e.dark?Je(p,e.ink,.22):p),s=ke(e.gold),r=rn({color:16777215,side:St},{rim:e.dark?.3:.5,uniforms:{uCoat:{value:n(Ae(.9,.035,76))},uBrown:{value:n(Ae(.42,.075,48))},uHorn:{value:n(Ae(.5,.035,65))},uHoof:{value:n(Ae(.26,.025,40))},uNose:{value:n(Ae(.5,.07,28))},uTag:{value:s},uDust:{value:ke(Je(e.earth[1],e.earth[2],.35))}},vertexHead:"attribute vec2 kind;varying vec3 vRest;varying vec3 vN0;varying float vSky;flat varying int vKind;",vertex:"vRest=position;vN0=normal;vSky=kind.y;vKind=int(kind.x*255.+.5);",head:`varying vec3 vRest;varying vec3 vN0;varying float vSky;flat varying int vKind;uniform vec3 uCoat,uBrown,uHorn,uHoof,uNose,uTag,uDust;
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
            c*=mix(.38,1.,vSky);diffuseColor.rgb=c;`,bend:"if(vKind==0)normal=normalize(normal+.42*smoothstep(12.,3.,distance(vAt,cameraPosition))*(vec3(n3(vRest*vec3(190.,95.,42.)+3.),n3(vRest*vec3(190.,95.,42.)+19.),n3(vRest*vec3(190.,95.,42.)+31.))-.5));",open:"mix(.5,1.,vSky)",light:"if(vKind==4||vKind==2){vec3 h=normalize(normalize((viewMatrix*vec4(6.,9.,20.,0.)).xyz)+eye);outgoingLight+=vec3(.5)*pow(clamp(dot(normal,h),0.,1.),50.);}"}),a=(p,g)=>{let v=zm(r,{uPiece:{value:["body","head","fore","hind"].indexOf(p)}}),_=new Wn(t[p],v,g);return _.count=0,_.frustumCulled=!1,_.castShadow=_.receiveShadow=!0,this.group.add(_),_};this.body=a("body",3),this.head=a("head",3),this.fore=a("fore",6),this.hind=a("hind",6);let o=n(Ae(.9,.055,88)),l=n(Ae(.27,.015,280)),c=si.r,h=si.t,u=[],d=p=>new Ki(p,.022,6,14).rotateY(Math.PI/2);for(let p of[-1,1])u.push({g:d(h+.012).translate(0,c,0).rotateZ(-p*Zc.a),c:o});for(let p=0;p<30;p++)u.push({g:new Ji(.035,.03,h*1.5).translate(0,c+h*.98,0).rotateZ(p/30*Math.PI*2),c:l});let f=new at(Ti([{g:new Ki(c,h,12,36).scale(1,1,.92),c:l},{g:new Ki(c,h*.62,10,36).translate(0,0,h*.5),c:s},{g:new Ki(c,h*.24,6,36).translate(0,0,h*.98),c:ke(e.paper)},...u]),rn({vertexColors:!0},{rim:.4}));f.castShadow=!0;let m=new at(Ti([-1,1].map(p=>({g:new bi(.022,.022,1,6).translate(p*Zc.x,-.5,0),c:o}))),f.material),y=new at(Ti([-1,1].map(p=>({g:d(Bt.r+.014).translate(p*Zc.x,0,0),c:o}))),f.material);m.castShadow=!0,this.tyre.add(f,m,y),this.tyre.visible=!1,this.group.add(this.tyre)}set(e){this.body.count=this.head.count=e.goats.length,this.fore.count=this.hind.count=e.goats.length*2,e.goats.forEach((n,s)=>{this.ph[s]=0,this.yaw[s]=n.yaw,this.go[s]=0}),this.a=this.v=this.was=0;let t=e.tyre;this.tyre.visible=!!t,t&&(this.tyre.position.set(t.x,Bt.h,0),this.tyre.children[0].position.set(0,t.y-Bt.h,0),this.tyre.children[1].scale.y=Bt.h-t.y-(si.r+si.t)*Math.cos(Zc.a)),this.tick(0,e)}tick(e,t){let n=t.tyre;n&&(n.hits!==this.was&&(this.was=n.hits,this.v+=n.push),this.v+=(-(9.8/.9)*Math.sin(this.a)-.5*this.v)*e,this.a+=this.v*e,this.tyre.rotation.x=this.a,this.tyre.position.x=n.x),t.goats.forEach((s,r)=>{Jc.lerpVectors(s.was,s.at,t.between);let a=Jc.x,o=Jc.z,l=s.speed,c=s.yaw-this.yaw[r];c-=Math.round(c/(Math.PI*2))*Math.PI*2,this.yaw[r]+=c*(1-Math.exp(-7*e)),this.ph[r]+=l*e*5.2,this.go[r]=Fn(this.go[r],Math.min(1,l/1.1),8,e);let h=this.ph[r],u=this.go[r],d=s.hop>0?Xe(0,.12,.62-s.hop)*4*(s.hop/.62)*(1-s.hop/.62):0,f=.6+Math.abs(Math.sin(h))*.018*u+d*.34,m=s.hop>0?1:0;dd($c,a,f,o,d*-.22,this.yaw[r],Math.sin(h)*.02*u),this.body.setMatrixAt(r,$c),dd(Yc,0,.31,.47,m?-.35:.12*Math.sin(h*2)*u+(1-u)*(.05+.05*Math.sin(t.time*.9+r)),(1-u)*.35*Math.sin(t.time*.7+r*2)),this.head.setMatrixAt(r,jm.multiplyMatrices($c,Yc)),E1.forEach(([y,p],g)=>{let v=Math.sin(h+(g===0||g===3?0:Math.PI));dd(Yc,y,-.2,p,m?(p>0?-.5:.5)*d*2:v*.5*u,0,0),(g<2?this.fore:this.hind).setMatrixAt(r*2+(g&1),jm.multiplyMatrices($c,Yc))})}),this.body.instanceMatrix.needsUpdate=this.head.instanceMatrix.needsUpdate=this.fore.instanceMatrix.needsUpdate=this.hind.instanceMatrix.needsUpdate=!0}};var R1=new Dt,Cs=new E,Ga=class{constructor(e,t,n,s,r=3){V(this,"gl",e);V(this,"much",r);V(this,"look");V(this,"cam",new cn(54,.46,.08,900));V(this,"scene",new fs);V(this,"film");V(this,"act");V(this,"fx");V(this,"cast");V(this,"world");V(this,"goal");V(this,"props");V(this,"ball");V(this,"sun");V(this,"t",0);V(this,"h",1);V(this,"hero",null);V(this,"worn","");let a=this.look=dm(t),o=this.scene;e.shadowMap.enabled=!0,e.shadowMap.type=ys,this.world=new Uc(a,s,r),this.goal=new qc(a),this.world.bake(e,a);let l=ed(a);this.cast=new zc(a,n,[l,...Qu(0,this.world.seats.length,l,a)]),this.props=new Kc(a,s.goat),this.act=new Sc(this.cast,this.world.seats),this.film=new Hc(this.cam,this.act),this.fx=new Xc(a),this.ball=new at(new Vi(ft,30,22),rn({color:ke(Je(a.paper,a.earth[2],.1))},{rim:.8,uniforms:{spot:{value:ke(a.dark?Je(a.main,a.ink,.35):Je(a.main,a.ink,.45))}},vertexHead:"varying vec3 vOb;",vertex:"vOb=position;",head:"varying vec3 vOb;uniform vec3 spot;",color:"vec3 o=normalize(vOb);float a=0.,b=0.;vec3 k[6];k[0]=vec3(0.,.8507,.5257);k[1]=vec3(0.,.8507,-.5257);k[2]=vec3(.5257,0.,.8507);k[3]=vec3(-.5257,0.,.8507);k[4]=vec3(.8507,.5257,0.);k[5]=vec3(.8507,-.5257,0.);for(int i=0;i<6;i++){float d=abs(dot(o,k[i]));if(d>a){b=a;a=d;}else if(d>b)b=d;}float w=fwidth(a)+.002;diffuseColor.rgb=mix(diffuseColor.rgb,spot,smoothstep(.925-w,.925+w,a));float e=fwidth(a-b)+.004;diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.018+e,abs(a-b)))*(.93+.07*sin(o.x*9.+o.y*7.));"})),this.ball.castShadow=!0;let c=this.sun=new cr(ke(a.sun),a.sunPower);c.castShadow=!0,c.shadow.mapSize.setScalar([768,1024,1024,1536][r]),Object.assign(c.shadow.camera,{left:-8,right:8,top:13,bottom:-10,near:1,far:90}),c.shadow.bias=-7e-4,c.shadow.normalBias=.02;let h=new cr(ke(a.fill),a.fillPower);h.position.set(6,9,20),o.add(this.world.group,this.goal.group,this.cast.group,this.props.group,this.ball,this.fx.group,c,c.target,h,new ma(ke(a.above),ke(a.below),a.airPower)),this.act.onStep=(u,d)=>this.fx.puff(u,d>1?4:2,.35*d)}size(e,t,n){this.h=t*n,this.cast.near=[3,4.5,8.5,8.5][this.much],this.gl.setPixelRatio(n),this.gl.setSize(e,t,!1),this.cam.aspect=e/t,this.cam.updateProjectionMatrix()}as(e,t){this.hero=e;let n=JSON.stringify([e,t]);if(n===this.worn)return;this.worn=n;let s=e?vm(e,this.look):ed(this.look);[s,...Qu(t,this.world.seats.length,s,this.look)].forEach((r,a)=>this.cast.dress(a,r))}set(e){this.as(this.hero,e.level.id),this.act.place(e),this.props.set(e),this.fx.clear(e.ball.p),this.ball.quaternion.identity(),this.fx.draw(null,this.cam)}aim(e,t=1){this.fx.draw(e,this.cam,t)}hear(e,t){let n=t.ball.p;e.kind==="strike"?(Cs.copy(t.ball.v).setLength(1.6),this.fx.puff(n,12,1,Cs),this.film.bump(.35)):e.kind==="bounce"?this.fx.puff(Cs.set(e.x,0,e.z),4,C1(e.v/5)*.8):e.kind==="post"?this.film.bump(1):e.kind==="save"||e.kind==="block"?this.film.bump(.6):e.kind==="goat"?(this.film.bump(.7),this.fx.puff(Cs.set(n.x,0,n.z),10,.8)):e.kind==="tyre"?this.film.bump(.8):e.kind==="land"&&t.keeper?this.fx.puff(Cs.copy(t.keeper.at).setY(0),16,1):e.kind==="hands"&&t.keeper?this.fx.puff(Cs.copy(t.keeper.dive.hands).setY(0),10,.8):e.kind==="goal"&&this.film.bump(.8)}tick(e,t,n,s){this.t+=e,this.act.tick(e,n,this.t),this.cast.tick(e);let r=this.act.ball,a=n.ball.roll,o=a.length();this.ball.position.copy(r),o>.01&&this.ball.quaternion.premultiply(R1.setFromAxisAngle(Cs.copy(a).divideScalar(o),Math.min(o,26)*e)),this.cast.update(r,ft,this.cam.position),this.props.tick(e,n),this.goal.tick(e,n.scored?{p:r,r:ft}:void 0),this.film.tick(t,n,s),this.world.tick(this.t,this.cam),this.fx.size(this.h,this.cam.fov),this.fx.tick(e,t,r,n.phase==="aim"?0:n.ball.v.length(),this.cam.position);let l=Math.round(Math.min(24,Math.max(2,this.cam.position.z-9))*2)/2;this.sun.target.position.set(0,0,l),this.sun.position.copy(this.world.light).multiplyScalar(42).add(this.sun.target.position)}draw(){this.gl.render(this.scene,this.cam)}gone(){this.world.gone(),this.cast.gone(),this.sun.shadow.map?.dispose(),this.scene.traverse(e=>{let t=e;t.geometry?.dispose();let n=t.material;if(n)for(let s of Array.isArray(n)?n:[n]){for(let r of Object.values(s))r instanceof nn&&r.dispose();s.dispose()}})}},C1=i=>Math.min(1,Math.max(0,i));var TE=new URLSearchParams(location.search),qe=i=>document.getElementById(i),L1={pt:{why:{saved:"Defesa",blocked:"Bloqueado",wide:"Ao lado",over:"Por cima",post:"No poste",lost:"Fora",short:"Faltou for\xE7a",goat:"No cabrito",stolen:"Roubaram a bola",spring:"Voou do poste!",wheel:"Com o p\xE9!",late:"Passou o tempo"},aim:{goal:"Golo",bend:"Em arco",corner:"No canto",first:"\xC0 primeira",post:"No poste",tyre:"No pneu"},goal:"GoLo",next:"Pr\xF3xima",again:"Outra vez",send:"Enviar",sent:"Enviado",plays:"Jogadas",close:"Fechar",paused:"Em pausa",go:"Toque para continuar",from:i=>`${i} marcou assim`,yours:"A sua vez",more:i=>`Superou ${i}`,same:i=>`Igualou ${i}`,less:i=>`${i} fez melhor`,caps:i=>i===1?"1 rolha":`${i} rolhas`,has:i=>i?", ganha":", por ganhar",skip:"Passar \xE0 frente",duel:"Duelo",wait:"\xC0 espera de algu\xE9m",mine:"A sua vez",turn:i=>`Remata ${i}`,waits:i=>`\xC0 espera de ${i}`,won:"Vit\xF3ria",wonBy:i=>`Ganhou ${i}`,draw:"Empate",rematch:"Desforra",alone:"Jogar sozinho",left:i=>`${i} saiu`,kept:"Se voltar, continuam de onde estavam.",place:i=>`${i}.\xBA no quadro da conversa`,side:(i,e)=>`${i}, ${e===1?"1 rolha":`${e} rolhas`}`,none:"Este telem\xF3vel n\xE3o consegue abrir o jogo.",failed:"N\xE3o foi poss\xEDvel carregar o jogo. Verifique a liga\xE7\xE3o e abra-o de novo.",list:(i,e)=>`Jogadas, ${i} de ${e} rolhas`,play:i=>`Jogada ${i}`,you:"O seu boneco",youNote:"Escolha com que corpo joga. Pode mudar depois, na lista de jogadas.",man:"Homem",woman:"Mulher"},en:{why:{saved:"Saved",blocked:"Blocked",wide:"Wide",over:"Over",post:"Off the post",lost:"Out",short:"Too soft",goat:"Hit the goat",stolen:"They took it",spring:"Off the post!",wheel:"With a foot!",late:"Time is up"},aim:{goal:"Goal",bend:"Bent it",corner:"Top corner",first:"First try",post:"Off the post",tyre:"Through it"},goal:"GoAL",next:"Next",again:"Again",send:"Send",sent:"Sent",plays:"Plays",close:"Close",paused:"Paused",go:"Tap to go on",from:i=>`${i} scored like this`,yours:"Your turn",more:i=>`You did better than ${i}`,same:i=>`You matched ${i}`,less:i=>`${i} did better`,caps:i=>i===1?"1 cap":`${i} caps`,has:i=>i?", won":", not yet",skip:"Skip this one",duel:"Duel",wait:"Waiting for somebody",mine:"Your shot",turn:i=>`${i} shoots`,waits:i=>`Waiting for ${i}`,won:"You won",wonBy:i=>`${i} won`,draw:"A draw",rematch:"Rematch",alone:"Play alone",left:i=>`${i} left`,kept:"If they come back, you go on from where you were.",place:i=>`Number ${i} on the board of the chat`,side:(i,e)=>`${i}, ${e===1?"1 cap":`${e} caps`}`,none:"This phone cannot open the game.",failed:"The game could not be loaded. Check the connection and open it again.",list:(i,e)=>`Plays, ${i} of ${e} caps`,play:i=>`Play ${i}`,you:"Your character",youNote:"Choose the body you play with. You can change it later, in the list of plays.",man:"Man",woman:"Woman"}},D1=i=>{let e="";for(let t=0;t<=126;t++){let n=t/126*Math.PI*2,s=i*(1+.045*Math.cos(n*21));e+=`${t?"L":"M"}${(s*Math.sin(n)).toFixed(2)} ${(-s*Math.cos(n)).toFixed(2)}`}return e+"Z"},N1=D1(28),F1="M-2 -12h4v3h3v3h3v3h3v6h-3v3h-3v3h-3v3h-4v-3h-3v-3h-3v-3h-3v-6h3v-3h3v-3h3z",Qc=(i,e="")=>`<svg viewBox="-32 -32 64 64" class="cap${i?" on":""}" aria-hidden="true"><path class="rim" d="${N1}"/>${i?'<circle class="lip" r="21.5"/><path class="shine" d="M-15.5 -11.5A19.5 19.5 0 0 1 6 -18.6"/>':""}${e||`<path class="dia" d="${F1}"/>`}</svg>`;globalThis.FinalizationRegistry??(globalThis.FinalizationRegistry=class{register(){}unregister(){}});globalThis.WeakRef??(globalThis.WeakRef=class{constructor(i){V(this,"it",i)}deref(){return this.it}});async function U1(){await Ze.ready();let i=L1[Ze.pt?"pt":"en"],e=Ze.pt?0:1,t=document.documentElement,n=qe("street"),s=!1;t.lang=Ze.pt?"pt":"en",qe("send").hidden=!Ze.can("share");let r="",a,o=br(Ze.storage.get("body",null)),l=s?Promise.resolve():Ze.player({look:!0}).then(D=>{[r,a]=[D.id,D.look]}).catch(()=>{}),c=()=>a?vc(a).gender??0:0,h;try{h=new oc({canvas:n,antialias:!0,powerPreference:"high-performance",preserveDrawingBuffer:s})}catch{qe("word").textContent=i.none,t.dataset.at="none",Ze.painted();return}Ze.progress(0);let u,d;try{let D=[0,0],G=te=>we=>(D[te]=we,Ze.progress(D[0]*.55+D[1]*.45));[u,d]=await Promise.all([km(G(0)),Gm(G(1))])}catch(D){console.error(D),qe("word").textContent=i.failed,t.dataset.at="none",Ze.painted();return}await Promise.race([l,new Promise(D=>setTimeout(D,1500))]);let f=new Dc;f.off=s||!1;let m=Ze.storage.get("caps",{}),y=Ze.storage.get("open",1);for(;y<sn.length&&m[y];)y++;let p=()=>Object.values(m).reduce((D,G)=>D+G.filter(Boolean).length,0),g=Rm(Ze.start?.data),v=Ze.start?.from||(Ze.pt?"Algu\xE9m":"Someone"),_=()=>r&&(a||ae)?Tc(ae?.me.id??r,a,o):null,b=D=>D?D.isMe?_():Tc(D.id,D.look,br(D.get("body"))):null,T=()=>!!a&&!c()&&!o,S=Vp[Gp(h.getContext())],x=new Ga(h,Ze.theme,u,d,S.detail),M=new Oa(x.cam),I=new fc(Math.min(devicePixelRatio||1,S.sharp),.8,S.fps),C=new pc(S.fps);x.film.calm=Ze.calm;let N=()=>x.size(innerWidth,innerHeight,I.now);N();let k=()=>{let D=x.look,G=t.style,te=Ze.insets,[we,Ee]=[Je(D.gold,D.paper,.18),Je(D.gold,D.ink,.28)];zp(G,{accent:D.gold,"accent-lit":we,"accent-deep":Ee,ink:D.ink,paper:D.paper,main:D.main}),G.setProperty("--top",`${te.top}px`),G.setProperty("--bottom",`${te.bottom}px`),t.dataset.dark=String(D.dark)};k();let L=g?.level??sn[Ue(Number(y)-1,0,sn.length-1)],z=0,X=!1,K=0,Y=[],ee=0,j=new Set,F=g?"friend":"play",U=0,O=new ri(L,D=>Pt(D)),re=O,W=(D,G)=>{let te=qe(D);te.textContent!==G&&(te.textContent=G)},oe=D=>{t.dataset.at=D},me=(D,G=!1)=>{let te=qe("word");if(te.className=G?"woven":D?"said":"",te.removeAttribute("aria-label"),!G){te.textContent=D;return}let we=Pc(D);te.setAttribute("aria-label",D.toUpperCase()),te.innerHTML=`<svg viewBox="-1 -1 ${we.w+3} 12" aria-hidden="true">${[1,0].map(Ee=>we.cells.map(Fe=>`<rect class="${Ee?"back":"front"}" x="${Fe.x+Ee}" y="${Fe.y+Ee}" width="${Fe.w+.03}" height="1.03" style="--d:${Fe.n*60+Fe.y*14}ms"/>`).join("")).join("")}</svg>`},Te=()=>{qe("no").innerHTML=Qc(!0,`<text y="8" text-anchor="middle">${L.id}</text>`),W("name",L.name[e]),qe("aims").innerHTML=L.aims.map((D,G)=>`<span class="${m[L.id]?.[G]?"on":""}"><u></u>${i.aim[D]}</span>`).join(""),qe("all").innerHTML=`${Qc(!0)}<b>${p()}</b>`,qe("all").setAttribute("aria-label",i.list(p(),sn.length*3))},fe=()=>{x.as(Ge(),re.level.id),De()},Ge=()=>{if(F==="friend")return g?.as?Tc(v,g.as.look,g.as.body):_();if(!R)return _();let D=Ci(R)?Cc(R):null,G=Ci(R)?D===null?ae.me.id:R.ids[D]:wr(R)??R.ids[0];return b(et(J>=0&&!Ci(R)?pt:G))??_()},pt=null,ze=D=>{x.as(Ge(),D.level.id),x.set(D)},rt=(D,G)=>{delete t.dataset.again,L=D,F="play",O=re=new ri(D,te=>Pt(te)),O.trick=!R&&D.id>2&&!j.has(D.id),ze(O),T()&&!(R&&pt!==ae?.me.id)&&qt(!0),x.film.go(G==="open"?"open":"aim",G==="fly"?.9:0),K=0,U=0,xt=0,me(""),Te(),oe("aim"),qe("skip").hidden=ee<4||L.id===sn.length,t.toggleAttribute("data-first",G==="open")},wt=()=>{L=g.level,F="friend",O=re=new ri(L,G=>Pt(G)),O.script=Ua(g.lines);let D=0;for(;O.ticks<g.lines[0].t-90&&D++<72e3;)O.step(1/120);ze(O),x.film.go("aim"),K=0,U=0,Te(),oe("friend"),W("who",i.from(v))},it=!1,Pt=D=>{F!=="again"&&!it&&(D.kind==="strike"?(f.breath(!1),f.kick(Ue((O.path.speed-12)/16)),Ze.haptic("firm")):D.kind==="received"?f.touch(.6):D.kind==="bounce"?f.touch(Ue(D.v/7)):D.kind==="post"?(f.post(),Ze.haptic("firm")):D.kind==="save"||D.kind==="block"?(f.slap(),Ze.haptic("light")):D.kind==="land"||D.kind==="hands"?f.fall():D.kind==="spring"?(f.post(),Ze.haptic("firm")):D.kind==="goat"?(f.bleat(),Ze.haptic("firm")):D.kind==="tyre"&&(f.rubber(),Ze.haptic("light"))),x.hear(D,re),D.kind==="strike"?x.film.go(F==="again"&&gt===1?"above":F==="again"&&gt===0?"side":"follow"):D.kind==="received"?(x.film.go("aim",.5),(F==="play"||F==="mine")&&oe("aim"),xt=0):D.kind==="goal"?(x.film.go("net"),K=0,U=0,F!=="again"&&(it||(f.net(),f.goal(),F!=="theirs"&&Ze.haptic("win")),Y=D.caps.map((G,te)=>G&&(L.aims[te]!=="first"||z===0)),oe("goal"),me(i.goal,!0))):D.kind==="miss"&&F==="friend"?(K=0,U=9,W("who",i.yours)):D.kind==="miss"&&F!=="again"&&(K=0,U=0,it||f.oh(),D.why==="wheel"?j.add(L.id):R||(z++,ee++),oe("miss"),me(i.why[D.why]))},gt=0,wn=()=>{let D=m[L.id]??[0,0,0],G=L.aims.map((Ee,Fe)=>D[Fe]||(Y[Fe]?1:0));m[L.id]=G,Ze.storage.set("caps",m),bt(),ee=0;let te=Y.filter(Boolean).length;qe("caps").innerHTML=L.aims.map((Ee,Fe)=>`<li${Y[Fe]?"":' class="no"'} style="--i:${Fe}">${Qc(Y[Fe])}<span>${i.aim[Ee]}<s>${i.has(Y[Fe])}</s></span></li>`).join(""),W("versus",g&&L===g.level?te>g.caps?i.more(v):te===g.caps?i.same(v):i.less(v):""),W("sendit",i.send),qe("send").disabled=!1;let we=L.id===sn.length;W("next",we?i.plays:i.next),Te(),oe("end"),Y.forEach((Ee,Fe)=>setTimeout(()=>{t.dataset.at==="end"&&f.cap(Fe,Ee)},320+Fe*190))},bt=()=>{L.id!==y||L.id===sn.length||(y=L.id+1,Ze.storage.set("open",y))},An=()=>{F="again",t.dataset.again="";let D=O.drawn[0]?.at??0,G=new ri(L,te=>Pt(te));for(G.script=O.drawn.slice();G.ticks<D-45;)G.step(1/120);re=G,ze(G),x.film.go(gt===1?"above":gt===0?"side":"aim"),K=0,U=0};qe("again").onclick=()=>{f.wake(),f.tick(),z=0,rt(L,"cut")},qe("next").onclick=()=>{f.wake(),f.tick(),z=0,L.id===sn.length?Nt(!0):rt(sn[Math.min(L.id,y-1)],"cut")},qe("skip").onclick=()=>{f.wake(),z=ee=0,bt(),rt(sn[Math.min(L.id,y-1)],"cut")};let Xt=()=>{let D=_();return D&&a?{look:a,body:D.body}:void 0};qe("send").onclick=async()=>{let D=qe("send"),G=Y.filter(Boolean).length;D.disabled=!0,await Ze.share({title:"Trumuno",text:`${L.name[e]} \xB7 ${i.caps(G)}`,line:Lm(O.shot),data:nd(L,G,O.drawn,Xt())})?W("sendit",i.sent):D.disabled=!1};let Nt=D=>{if(t.toggleAttribute("data-list",D),qe("list").toggleAttribute("inert",!D),!D){qe("all").focus({preventScroll:!0});return}W("plays",i.plays),qe("close").setAttribute("aria-label",i.close),qe("grid").innerHTML=sn.map(G=>{let te=m[G.id]??[],we=G.id>y&&!te.length;return`<li><button data-n="${G.id}" ${we?"disabled":""} ${G===L?'aria-current="true"':""} aria-label="${i.play(G.id)}: ${G.name[e]}, ${i.caps(te.filter(Boolean).length)}">${Qc(!we,`<text y="8" text-anchor="middle">${G.id}</text>`)}<i>${[0,1,2].map(Ee=>`<u class="${te[Ee]?"on":""}"></u>`).join("")}</i><span>${G.name[e]}</span></button></li>`}).join(""),qe("you").hidden=!a||c()===1||c()===2,W("youis",_()?.body===2?i.woman:i.man),qe("close").focus({preventScroll:!0})},qt=D=>{if(t.toggleAttribute("data-me",D),qe("me").toggleAttribute("inert",!D),!D)return;w();let G=o??0;qe("man").setAttribute("aria-pressed",String(G===1)),qe("woman").setAttribute("aria-pressed",String(G===2))},vn=D=>()=>{f.wake(),f.tick(),Ze.haptic("light"),o=D,Ze.storage.set("body",D),ae?.me.set("body",D),fe(),qt(!1),t.hasAttribute("data-list")?Nt(!0):n.focus({preventScroll:!0})};W("metitle",i.you),W("menote",i.youNote),W("man",i.man),W("woman",i.woman),W("youtitle",i.you),qe("man").onclick=vn(1),qe("woman").onclick=vn(2),qe("you").onclick=()=>{f.wake(),f.tick(),qt(!0),qe(o===2||_()?.body===2?"woman":"man").focus({preventScroll:!0})},qe("all").onclick=()=>{f.wake(),f.tick(),Nt(!0)},qe("close").onclick=()=>Nt(!1),qe("grid").onclick=D=>{let G=D.target.closest("button");G&&(f.wake(),f.tick(),Nt(!1),z=ee=0,rt(sn[Number(G.dataset.n)-1],"cut"),n.focus({preventScroll:!0}))};let H=-1,Tt=null,xt=0,yt=()=>innerWidth,xe=()=>innerHeight,Ft=D=>{if(f.wake(),kn){Z();return}if(!D.target.closest("button,#list,#me")){if(t.dataset.at==="friend"&&K>.6){rt(L,"cut");return}t.dataset.at==="miss"&&K>.35&&!R&&rt(L,"cut"),x.film.shot==="open"&&(x.film.settled||x.film.go("aim",.5)),!(t.dataset.at!=="aim"||O.phase!=="aim"||H!==-1)&&(H=D.pointerId,n.setPointerCapture?.(H),M.begin(D.clientX,D.clientY,D.timeStamp),X=!0,Tt=null,ie(!1),f.breath(!0))}},Ye=D=>{if(D.pointerId!==H)return;for(let te of D.getCoalescedEvents?.()??[D])M.move(te.clientX,te.clientY,te.timeStamp||D.timeStamp);M.move(D.clientX,D.clientY,D.timeStamp);let G=M.path(O,yt(),xe());G&&G.to!==Tt?.to&&G.kind==="pass"&&Ze.haptic("light"),Tt=G,x.aim(G)},Qe=D=>{kn||f.wake(),D.pointerId===H&&(H=-1,X=!1,f.breath(!1),x.aim(null),D.type==="pointerup"&&Tt&&P(Tt),Tt=null,xt=0)},P=D=>{O.phase==="aim"&&(O.play(Tm(D)),oe("fly"),F==="mine"&&Ir())};addEventListener("pointerdown",Ft),addEventListener("pointermove",Ye),addEventListener("pointerup",Qe),addEventListener("pointercancel",Qe);let w=()=>{le.clear(),H!==-1&&(H=-1,X=!1,Tt=null,f.breath(!1),x.aim(null))};addEventListener("blur",w),addEventListener("contextmenu",D=>D.preventDefault());let q={x:0,y:1.2,bend:0,on:!1},le=new Set,se=()=>Ei(O.ball.p,new E(q.x,q.y,0),Pa(q.bend),23,"shot");addEventListener("keydown",D=>{if(D.key==="Escape"){t.hasAttribute("data-me")?T()||qt(!1):t.hasAttribute("data-list")&&Nt(!1);return}let G=D.key===" "||D.key==="Enter";if(!(G&&D.target.closest("button")||t.hasAttribute("data-list")||t.hasAttribute("data-me"))&&(le.add(D.key.toLowerCase()),!D.repeat&&(G&&(f.wake(),kn?Z():t.dataset.at==="friend"?rt(L,"cut"):t.dataset.at==="aim"?(x.film.shot==="open"&&x.film.go("aim",.4),x.aim(null),q.on=!1,P(se())):t.dataset.at==="miss"&&!R&&rt(L,"cut")),D.key.toLowerCase()==="p"&&t.dataset.at==="aim"))){let te=O.passes<Mr&&O.mates().sort((we,Ee)=>we.at.z-Ee.at.z)[0];if(te){f.wake();let we=O.soon(te,.7,new E).setY(ft);P(Ei(O.ball.p,we,Pa(q.bend),14,"pass",te.n))}}}),addEventListener("keyup",D=>le.delete(D.key.toLowerCase()));let ge=D=>{let G=(Fe,At)=>(le.has(At)?1:0)-(le.has(Fe)?1:0),te=G("arrowleft","arrowright"),we=G("arrowdown","arrowup"),Ee=G("a","d");!te&&!we&&!Ee||(q.on=!0,ie(!1),q.x=Ue(q.x+te*2.6*D,-3,3),q.y=Ue(q.y+we*1.6*D,.2,2.6),q.bend=Ue(q.bend+Ee*4*D,-5,5))},pe=null,ne=0,ie=D=>{if(!D){pe&&x.aim(null),pe=null,qe("tip").classList.remove("on"),t.removeAttribute("data-ghost");return}let G=O.mates()[0];ne=0,pe=G&&!O.passes?Ei(O.ball.p,O.soon(G,.75,new E).setY(ft),Pa(.7),14,"pass",G.n):Ei(O.ball.p,new E(O.tyre?.x??1.75,L.tyre?.[1]??1.5,0),Pa(L.foes?1.7:.55),21,"shot")},ve=D=>{if(!(!!L.hint&&!m[L.id]&&t.dataset.at==="aim"&&!X&&!q.on&&x.film.settled&&F==="play"&&!t.hasAttribute("data-me"))){pe&&ie(!1);return}if(xt+=D,!pe&&xt>.5&&(ie(!0),W("tip",O.passes?sn[0].hint[e]:L.hint[e]),qe("tip").classList.add("on")),!pe)return;ne+=D;let te=ne%3.1,we=Xe(.1,1.25,te),Ee=qe("finger"),Fe=M.screen(kt(pe,Math.max(.001,we),new E),yt(),xe());x.aim(te<1.9&&we>.08?pe:null,we),Ee.style.transform=`translate(${Fe.x}px,${Fe.y}px)`,t.toggleAttribute("data-ghost",te<1.75)},ae=null,R=null,J=-1,ce=!0,de=0,ye=0,Me=0,He=0,he=0,st=-1,Oe=0,Se=1e5,et=D=>[...ae?.players??[],...ae?.watchers??[]].find(G=>G.id===D),It=new Map,on=D=>et(D)?.name??It.get(D)??v,ci=(D,G=0)=>{clearTimeout(Oe),D&&W("turn",D),qe("turn").classList.toggle("on",!!D),G&&(Oe=window.setTimeout(()=>qe("turn").classList.remove("on"),G))},Ps=()=>{if(t.toggleAttribute("data-room",!!ae),t.toggleAttribute("data-duel",!!R),!R)return;let D=R;document.querySelectorAll(".side").forEach((G,te)=>{let we=D.ids[te],Ee=et(we),Fe=on(we),At=id(D,te);Ee&&It.set(we,Ee.name),G.className=`side${wr(D)===we?" on":""}${!Ee||Ee.away?" off":""}`,G.setAttribute("role","img"),G.setAttribute("aria-label",i.side(Fe,Sr(D,te)));let Pe=document.createElement("span"),Qt=document.createElement("p"),ht=document.createElement("b"),di=document.createElement("i"),Yt=document.createElement("strong");Pe.className="face",G.style.setProperty("--seat",Ee&&!Ee.watching?Ee.color:te?"#FE9E0E":"#7856E5"),Ee?.avatarUrl?Pe.style.backgroundImage=`url("${Ee.avatarUrl}")`:Pe.textContent=[...Fe][0]?.toUpperCase()??"",ht.textContent=Fe;for(let fi=0;fi<5;fi++){let Yn=document.createElement("u");fi<At.length&&(Yn.className=`${At[fi]?"goal":"miss"}${fi===At.length-1&&Rc(D,D.got.length-1)===te?" new":""}`),di.append(Yn)}Yt.textContent=String(Sr(D,te)),Qt.append(ht,di),G.replaceChildren(Pe,Qt,Yt)})},Ha=(D,G)=>{W("won",D),W("place",G),W("alone",i.alone),t.dataset.over="",qe("over").removeAttribute("inert"),ci("")},Is=()=>{delete t.dataset.over,qe("over").setAttribute("inert","")},hi=D=>{let G=qe("clock"),te=D===null?"":String(D);te&&G.textContent!==te&&(G.textContent=te,F==="mine"&&D<=3&&Ze.haptic("light")),G.classList.toggle("on",D!==null),G.classList.toggle("last",D!==null&&D<=3)},ui=()=>{w(),hi(null),K=0,U=1,f.oh(),oe("miss"),me(i.why.late)},Pr=()=>{let D=performance.now(),G=Math.min(1e3,D-he)/1e3;if(he=D,!R||ce||Ar(R)!==J){hi(null);return}let te=t.dataset.at,we=et(wr(R));if(F==="mine"){te==="aim"&&O.phase==="aim"&&!t.hasAttribute("data-me")&&(Me+=G);let Fe=te==="aim"?Nm(Me):null;hi(Fe),ae.me.set("left",Fe),te==="aim"&&Me>=30&&ui();return}let Ee=we?.get("left",null);hi(te==="watch"&&typeof Ee=="number"&&Ee>=0&&Ee<=30?Math.round(Ee):null),!(!we||we.away)&&(He+=G,He>75&&!ae.me.watching&&ae.set("duel",sd(R,0)))},Ir=()=>ae?.me.set("try",{n:J,lines:nd(L,0,O.drawn).lines}),Wa=()=>{let D=ae.me.get("try"),G=D?.n===J?td(D.lines):null,te=ae.me.get("tick",-1),we=Math.floor(te/Se)===J?Math.floor(te-J*Se):G?.at(-1)?.t??0,Ee=ae.me.get("left",null);if(G&&(typeof Ee=="number"&&Ee>=0&&Ee<=30&&(Me=30-Ee),!!G.length)){for(O.script=Ua(G),it=!0;O.ticks<we&&O.ticks<72e3;)O.step(Ri);it=!1,t.dataset.at==="aim"&&O.phase!=="aim"&&oe("fly")}},Ls=()=>{let D=wr(R),G=D===ae.me.id&&!ae.me.watching;J=Ar(R),Me=He=0,hi(null),ce=!1,de=0,z=0,Is(),w(),pt=D,rt(sn.find(te=>te.id===Dm(R)),"cut"),F=G?"mine":"theirs",ae.me.watching&&qt(!1),G?(Wa(),Ir()):oe("watch"),ci(G?i.mine:i.turn(on(D)),1900),G&&Ze.haptic("light")},Lr=()=>{ce=!0,me("");let D=t.dataset.at==="goal"?Y.filter(Boolean).length:0;hi(null),oe("rest"),F==="mine"&&R&&Ar(R)===J&&ae.set("duel",sd(R,D))},Xa=()=>{J=-2;let D=Cc(R),G=R.ids.indexOf(ae.me.id),te=D!==null&&D===G;if(oe("rest"),F="mine",O=re=new ri(L),O.cheer(),ze(O),U=0,Ha(D===null?i.draw:te?i.won:i.wonBy(on(R.ids[D])),""),W("rematch",i.rematch),qe("rematch").hidden=G<0,qe("rematch").disabled=!1,te&&(f.goal(),Ze.haptic("win")),G<0||st===R.k)return;st=R.k;let{k:we}=R,Ee=Sr(R,G);!Ee||!Ze.can("leaderboard")||Ze.leaderboard.submit({board:"duel",score:Ee}).then(Fe=>{Fe?.rank&&J===-2&&R?.k===we&&W("place",i.place(Fe.rank))})},rs=D=>{let G=ae.players.filter(we=>!we.away).map(we=>we.id);if(!R||Ci(R)&&ae.players.length===2&&ae.players.every(we=>we.get("again")===R.k)){if(ye=G.length>1?ye+D:0,ye<1.4)return;ye=0;let we=R?R.k+1:0,Ee=0;ae.set("duel",Fm(R&&R.ids.every(Fe=>G.includes(Fe))?R.ids:[G[0],G[1]],we,()=>ae.random(`plays ${we} ${Ee++}`)));return}let te=Um(R,ae.players.map(we=>we.id));te&&ae.set("duel",te)},eh=D=>{let G=et(wr(R))??et(R.ids[J%2]),te=G?.get("try"),we=te?.n===J?td(te.lines):null,Ee=G?ae.smooth(G,"tick",-1):-1,Fe=Math.floor(Ee/Se),At=Fe===J?Math.floor(Ee-Fe*Se):O.ticks;if(!R||Ar(R)!==J){re.step(D);return}let Pe=O.drawn.length;for(we&&(we.length<Pe||we[Pe]&&we[Pe].t<O.ticks||At<O.ticks-240)&&(O=re=new ri(L,Pt),ze(O),oe("watch")),we&&(O.script=Ua(we)),it=At-O.ticks>90;O.ticks<At&&O.ticks<72e3;)O.step(Ri);it=!1,O.phase==="aim"&&t.dataset.at==="watch"?x.aim(G?Am(ae.smooth(G,"line",[]),O.ball.p):null):Pe<O.drawn.length&&x.aim(null)},qa=D=>{if(!ae||(ae.isHost&&rs(D),!R))return;let G=Ci(R)?-2:Ar(R);if(G===J){let te=G===-2&&U===0&&x.act.hero();te&&(U=1,x.film.go("joy"),Cc(R)!==null&&x.fx.party(te.x,.4,te.z+2.4));return}if(de+=D,t.dataset.at==="watch"&&O.phase==="aim"&&R.got[R.got.length-1]===0){ui();return}(ce||J<0||de>(t.dataset.at==="watch"?.7:5))&&(G===-2?Xa():Ls())},Ds=()=>{if(Ps(),!R){ci(ae&&ae.players.length<2?i.wait:"");return}if(Ci(R))return;let D=R.ids.find(te=>!ae.players.some(we=>we.id===te)),G=ae.players.find(te=>te.away&&R.ids.includes(te.id));if(D){Ha(i.left(on(D)),ae.me.watching?"":i.kept),qe("rematch").hidden=!0;return}J>=0&&Is(),G?ci(i.waits(G.name)):qe("turn").textContent?.startsWith(i.waits(""))&&ci("")},Ya=()=>{let D=R;R=Om(ae.get("duel")),!(R&&D&&JSON.stringify(D)===JSON.stringify(R))&&(R&&D&&R.ids.join()!==D.ids.join()&&(J=-1),R&&!D&&ci(""),Ds())},$a=()=>{ae=R=null,J=-1,pt=null,Is(),ci(""),hi(null),Ps(),(F==="mine"||F==="theirs")&&rt(sn[y-1],"cut")},Za=async()=>{let D=await Ze.rooms.join();if(!(!D||D===ae)){ae=D,J=-1,o&&D.me.set("body",o),D.on("person",G=>G.id===pt&&fe()),Nt(!1);for(let G of["join","leave","away","seat","host","back"])D.on(G,Ds);D.on("state",Ya),D.on("player",(G,te)=>{te==="body"&&G.id===pt&&fe(),!(te!=="again"||!R||!Ci(R)||G.isMe||G.get("again")!==R.k)&&W("place",`${G.name}: ${i.rematch}`)}),D.on("end",$a),Ya(),Ds(),kn&&Z()}};qe("with").onclick=()=>{f.wake(),f.tick(),Za()},qe("alone").onclick=()=>{f.wake(),f.tick(),ae?.leave(),$a()},qe("rematch").onclick=()=>{f.wake(),f.tick(),!(!ae||!R)&&(ae.me.set("again",R.k),qe("rematch").disabled=!0,W("rematch",i.waits(on(R.ids[R.ids.indexOf(ae.me.id)?0:1]))))},W("withit",i.duel),qe("with").hidden=!Ze.can("rooms");let kn=!1,A=0,B=0,Q=0,$=()=>{w(),cancelAnimationFrame(A),A=0,f.hush(!0),!(kn||t.dataset.at==="end")&&(kn=!0,t.dataset.paused="",W("paused",i.paused),W("goon",i.go))},Z=()=>{kn=!1,delete t.dataset.paused,f.hush(!1),_e()},_e=()=>{A||(B=0,A=requestAnimationFrame(Be))};Ze.on("pause",$),Ze.on("resume",()=>{(!kn||ae)&&Z()}),document.addEventListener("visibilitychange",()=>document.hidden?$():!kn&&Z());let De=()=>{A||(x.tick(1/60,1/60,re,!1),x.draw())};addEventListener("resize",()=>{N(),De()});let be=()=>{w();let{film:D}=x;x.gone(),x=new Ga(h,Ze.theme,u,d,S.detail),M=new Oa(x.cam),N(),k(),ze(re),x.film.as(D),De()};Ze.on("theme",be),Ze.on("insets",k),n.addEventListener("webglcontextrestored",()=>requestAnimationFrame(be));let Re=D=>{K+=D;let G=x.film.time*D;qa(D),ae&&Pr(),F==="theirs"?eh(G):re.step(G),F==="mine"&&!ce&&(ae.me.set("tick",J*Se+O.ticks),ae.me.set("line",X&&Tt?wm(Tt):null)),ge(D),ve(D),q.on&&t.dataset.at==="aim"&&x.aim(se()),X&&Tt&&(Tt=M.path(O,yt(),xe()),x.aim(Tt)),x.tick(G,D,re,X||q.on&&le.size>0),f.wind(re.phase==="fly"&&F!=="again"?re.ball.v.length()*x.film.time:0);let te=t.dataset.at;if(te==="goal"&&U===0&&K>1){U=1;let Ee=x.act.hero();x.act.clear(re),x.film.go("joy"),Ee&&x.fx.party(Ee.x,.4,Ee.z+2.4)}te==="goal"&&U===1&&K>2.35&&(U=2,me(""),F==="friend"?(W("who",i.yours),oe("friend"),U=9,K=0):R?Lr():wn()),te==="friend"&&U===9&&K>1.1&&rt(L,"cut"),te==="end"&&(F==="play"&&K>6.2?(gt=0,An()):F==="again"&&(re.scored&&K>1.7||K>14)&&(gt=(gt+1)%3,An()));let we=re.wheel?1.35:0;te==="miss"&&U===0&&K>.4+we&&(U=1,x.film.go("sad",.55)),te==="miss"&&K>1.75+we&&(R&&J>=0?Lr():rt(L,"cut"))},Be=D=>{if(A=requestAnimationFrame(Be),C.fps=I.fps,!C.turn(D))return;let G=B?Math.min(.05,(D-B)/1e3):1/60,te=B?D-B:16;B=D,I.frame(te)&&N(),Re(G),Q=t.hasAttribute("data-list")?Q+G:0,Q<.7&&x.draw()};W("againit",i.again),qe("again").setAttribute("aria-label",i.again),W("skip",i.skip);let $e=()=>{!T()&&t.hasAttribute("data-me")&&!t.hasAttribute("data-list")&&qt(!1),F!=="theirs"&&F!=="friend"&&fe()};r||l.then(()=>r&&$e()),Ze.on("look",()=>{Ze.player({look:!0}).then(D=>{[r,a]=[D.id,D.look],$e()})}),Ze.start?.room&&Za(),g?wt():rt(L,s||Ze.calm?"cut":"open"),Re(1/60),x.draw(),s||_e(),Ze.painted(h.getContext())}U1();})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/

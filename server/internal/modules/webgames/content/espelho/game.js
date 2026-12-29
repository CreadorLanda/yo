"use strict";(()=>{var gm=Object.create;var gh=Object.defineProperty;var xm=Object.getOwnPropertyDescriptor;var vm=Object.getOwnPropertyNames;var _m=Object.getPrototypeOf,ym=Object.prototype.hasOwnProperty;var bm=(i,e,t)=>e in i?gh(i,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):i[e]=t;var Mm=(i=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(i,{get:(e,t)=>(typeof require<"u"?require:e)[t]}):i)(function(i){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+i+'" is not supported')});var Sm=(i,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let s of vm(e))!ym.call(i,s)&&s!==t&&gh(i,s,{get:()=>e[s],enumerable:!(n=xm(e,s))||n.enumerable});return i};var wm=(i,e,t)=>(t=i!=null?gm(_m(i)):{},Sm(e||!i||!i.__esModule?gh(t,"default",{value:i,enumerable:!0}):t,i));var At=(i,e,t)=>bm(i,typeof e!="symbol"?e+"":e,t);var wr=globalThis;wr.FinalizationRegistry??(wr.FinalizationRegistry=class{register(){}unregister(){}});wr.WeakRef??(wr.WeakRef=class{constructor(i){this.it=i}deref(){return this.it}});var Fd=["#7856E5","#FE9E0E","#599EFE","#F85102","#139987","#E864C5","#41CE84","#A3503A"],Am="#FFB90F",Tm=[.41222,.53633,.05145,.2119,.6807,.1074,.0883,.28172,.62998],Em=[.21045,.79362,-.00407,1.978,-2.42859,.45059,.0259,.78277,-.80868],Cm=[1,.39634,.2158,1,-.10556,-.06385,1,-.08948,-1.29149],Rm=[4.07674,-3.30771,.23097,-1.26844,2.60976,-.34132,-.0042,-.70342,1.70761],Aa=(i,[e,t,n])=>[0,3,6].map(s=>i[s]*e+i[s+1]*t+i[s+2]*n),Dd=[0,1,2];function Pm(i){let e=i[0]==="#"?i.slice(1):"",t=e.length<6?e.replace(/./g,"$&$&"):e,n=e?Dd.map(s=>parseInt(t.substr(s*2,2),16)):(i.match(/[\d.]+/g)??[]).map(Number);return Dd.map(s=>{let r=(n[s]>=0?n[s]:128)/255;return r<.04045?r/12.92:((r+.055)/1.055)**2.4})}var xh=i=>Aa(Em,Aa(Tm,Pm(i)).map(Math.cbrt)),Nd=i=>Aa(Rm,Aa(Cm,i).map(e=>e**3));function vh([i,e,t]){let n=1;for(;n>.02&&Nd([i,e*n,t*n]).some(r=>r<-.001||r>1.001);)n-=.02;return`#${Nd([i,e*n,t*n]).map(r=>r<.0031308?r*12.92:1.055*r**(1/2.4)-.055).map(r=>Math.round(Math.min(1,Math.max(0,r))*255+256).toString(16).slice(1)).join("")}`}function Ud(i,e,t){let[n,s]=[xh(i),xh(e)];return vh(n.map((r,o)=>r+(s[o]-r)*Math.min(1,Math.max(0,t))))}function Od(i,e){let[t,n,s]=xh(i),r=Math.atan2(s,n),o=Math.hypot(n,s)<.03,a=(l,c,h=r)=>vh(o?[l,0,0]:[l,c*Math.cos(h),c*Math.sin(h)]);return{dark:e,main:vh([t,n,s]),onMain:t<.58?a(.99,.005):a(.2,.035),pop:o||Math.abs(r+1.3)<.3?Am:a(e?.83:.79,.165,r+Math.PI),ground:e?a(.175,.018):a(.977,.008),card:e?a(.245,.028):a(.932,.022),ink:e?a(.955,.01):a(.215,.035),dim:e?a(.73,.025):a(.48,.035)}}function Ta(){let i={};return{on(e,t){let n=i[e]??(i[e]=new Set);return n.add(t),()=>n.delete(t)},tell(e,...t){return i[e]?.forEach(n=>{try{n(...t)}catch(s){setTimeout(()=>{throw s})}}),i[e]?.size}}}var di=()=>performance.now(),wi=JSON.stringify,Bd=new Set;function On(i){Bd.has(i)||console.warn(`[zwo] ${i}`),Bd.add(i)}async function Im(){return location.protocol==="file:"?null:fetch("zwo-game.json").then(i=>i.json()).catch(()=>null)}async function kd(i,e,t){let n=(await Im())?.permissions;n&&!n.includes(e)?On(`${i} takes the permission "${e}" in zwo-game.json.`):t||On(`${i} is not in this app yet. Ask zwo.can first.`)}function mo(i,e,t){let n="something that JSON cannot say";try{let s=wi(i??null,(r,o)=>(typeof o=="number"&&!isFinite(o)&&On(`${t} was given NaN or Infinity.`),o));if(s.length<=e)return s;n=`${s.length} characters, and ${e} is the most`}catch{}On(`${t} did nothing: it was given ${n}.`)}function zd(i,e){for(let t=i.length-1;e[0]!=="msg"&&t>=0&&i[t][0]!=="msg";t--)if(i[t][0]===e[0]&&i[t][1]===e[1]){i[t]=e;return}i.push(e)}function _h(i,e,t){return typeof e=="number"?typeof i=="number"?i+(e-i)*t:e:typeof e!="object"||!e||typeof i!="object"||!i?e:Array.isArray(e)?e.map((n,s)=>_h(i[s],n,t)):Object.fromEntries(Object.entries(e).map(([n,s])=>[n,_h(i[n],s,t)]))}function Vd(i,e){let t=[{t:e,value:i}],n=50,s=0,r=90,o=e;return{push(a,l){let c=t[t.length-1],h=l-c.t-n;h>n*2?t.push({t:l-n,value:c.value},{t:l,value:a}):(s=Math.max(s*.97,Math.abs(h)),n+=h*.01,t.push({t:c.t+Math.max(1,n+h*.15),value:a})),t.splice(0,t.length-12)},read(a){let l=(a-o)*.05;r+=Math.min(l,Math.max(-l,n*1.5+s+8-r)),o=a;let c=a-r,h=t.length-1;for(;h>0&&t[h].t>c;)h--;let[p,d]=[t[h],t[h+1]];return d&&c>p.t?_h(p.value,d.value,(c-p.t)/(d.t-p.t)):p.value}}}function Gd(i,e){let t=()=>i.get("turn")??{id:"",seat:-1,count:0},n=l=>i.players.find(c=>c.seat>l)??i.players[0]??null,s=()=>i.players.find(l=>l.id===t().id)??n(t().seat),r=(l,c)=>l&&i.set("turn",{id:l.id,seat:l.seat,count:c}),o=()=>`${s()?.id} ${t().count}`,a=o();return{get player(){return s()},get isMine(){return!!s()?.isMe},get count(){return t().count},next(l){let c=s();c?.isMe||i.isHost?r(l??n(c?.seat??-1),t().count+1):On("turns.next did nothing: it is not your turn. See turns.isMine.")},peek(){let{id:l,count:c}=t();l&&i.isHost&&s()?.id!==l&&r(s(),c),o()!==a&&(a=o(),e(s()))}}}var yh=(i,e,t)=>t==null?i.delete(e):i.set(e,t);function Lm(i){let e=2166136261;for(let t of i)e=Math.imul(e^t.charCodeAt(0),16777619);return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/2**32}function Hd(i,e,t){let n=new Map,s=new Map,r=new Map,o=new Map,a=Ta(),l=[],c=[],h=[],p=[],d,u=null,g=!1,x=0,m=0,f=0,y=0,_,b=a.tell,S=()=>{let O=[...n.values()];h=O.filter(z=>!z.watching).sort((z,ee)=>z.seat-ee.seat),p=O.filter(z=>z.watching)},M=O=>{let z=new Map,ee={id:O,own:z,tracks:new Map,get watching(){return ee.seat===null},get color(){return ee.watching?"#889":Fd[ee.seat%8]},get isMe(){return ee===d},get isHost(){return ee===u},get:((U,q)=>z.get(U)??q),set(U,q){ee===d?C("mine",U,q):On("Only room.me can be set.")}};return n.set(O,ee),ee},v=O=>{if(!g&&!d.watching)return!0;On(`${O} did nothing: ${g?"this room is over":"you are watching"}.`)},w=()=>c.length&&e(c.splice(0)),E=O=>{c.length||queueMicrotask(w),zd(c,O)},C=(O,z,ee)=>{let U=`room.${O==="set"?"":"me."}set("${z}", \u2026)`,q=O==="set"?16384:8192-wi([...d.own].filter(xe=>xe[0]!==z)).length-z.length,te=v(U)&&mo(ee,q,U);if(!te||r.get(O+z)===te)return;r.set(O+z,te);let ae=JSON.parse(te),ie=O==="set"?s:d.own;yh(ie,z,ae),O==="set"&&o.set(z,[te,di()]),E(ae===null?[O,z]:[O,z,ae]),queueMicrotask(()=>{O==="set"?b("state",z,ie.get(z),d):b("player",d,z,ie.get(z)),_?.peek()})},R=O=>{let z=n.get(O)??null;z!==u&&(u=z,b("host",z))},I=({id:O,name:z,avatar:ee,look:U,seat:q})=>{let te=n.get(O),ae=te??M(O),{seat:ie,away:xe}=ae,Qe=ae.name!==z||ae.avatarUrl!==ee||ae.look!==U;Object.assign(ae,{name:z,avatarUrl:ee,look:U,seat:q,away:!1}),S(),te?(ie!==q&&b("seat",ae),Qe&&b("person",ae)):b("join",ae),xe&&b("away",ae)},P=(O,z)=>{let ee=n.get(O);if(!(!ee||ee===d)){if(z){ee.away=!0,b("away",ee);return}n.delete(O),S(),b("leave",ee),u===ee&&R(h[0]?.id)}},L=(O,z,ee)=>{let U=wi(z??null),q=r.get(`set${O}`),[te,ae]=o.get(O)??[];q===U||ee===d&&te!==U&&di()-ae<1e3||(r.set(`set${O}`,U),yh(s,O,z),b("state",O,s.get(O),ee??null))},F=(O,z,ee)=>{!O||O===d||(yh(O.own,z,ee),O.own.has(z)?O.tracks.get(z)?.push(ee,di()):O.tracks.delete(z),b("player",O,z,O.own.get(z)))},H=(O,z={},ee)=>{for(let U of[...O.keys()])U in z||ee(U,null);for(let U in z)wi(O.get(U))!==wi(z[U])&&ee(U,z[U])},B=({people:O,clock:z,state:ee,mine:U,host:q,me:te,seed:ae})=>{x=z-di(),m!==ae&&(f=0),m=ae;for(let ie of[...n.keys()])O.some(xe=>xe.id===ie)||P(ie);O.forEach(I);for(let ie of n.values())H(ie.own,U[ie.id],(xe,Qe)=>F(ie,xe,Qe));d=n.get(te)??d,H(s,ee,L),R(q)},Y=O=>{g||(g=!0,b("end",O))},G={here:B,in:I,out:P,seat(O,z){let ee=n.get(O);ee&&I({...ee,id:O,avatar:ee.avatarUrl,seat:z})},host:R,msg(O,z){let ee=n.get(O);ee&&!b("message",ee,z)&&l.length<256&&l.push([ee,z])},clock(O){x=O-di()},set:(O,z,ee)=>L(O,z,n.get(ee)),mine:(O,z,ee)=>F(n.get(O),z,ee),back:O=>b("back",O),slow:()=>On("Dropped: at most 60 messages a second. See room.me.set."),end:Y};B(i);let N={get me(){return d},get players(){return h},get watchers(){return p},get host(){return u},get isHost(){return u===d},on(O,z){return O==="message"&&queueMicrotask(()=>l.splice(0).forEach(ee=>b("message",...ee))),a.on(O,z)},send(O,{to:z,fast:ee}={}){let U=v("room.send")&&mo(O,16384,"room.send"),q=z&&[].concat(z).map(te=>te.id);U&&E(["msg",JSON.parse(U),{to:q,fast:ee}])},set:(O,z)=>C("set",O,z),get:((O,z)=>s.get(O)??z),all:()=>Object.fromEntries(s),smooth:((O,z,ee)=>{let{own:U,tracks:q}=O,te=U.get(z);if(O===d||te===void 0)return te??ee;let ae=q.get(z);return ae||q.set(z,ae=Vd(te,di())),ae.read(di())}),time:()=>f=Math.max(f,di()+x),random:O=>Lm(`${m} ${O??`#${y++}`}`),turns:()=>_??(_=Gd(N,O=>b("turn",O))),leave(){g||(w(),Y("left"),t())}};return{room:N,over:()=>g,hear(O){for(let[z,...ee]of O){let U=G[z];U&&!g&&U(...ee)}g||_?.peek()}}}var Wd="1.0.0";var Dm=1,Nm=6e3;function Xd(i,e){let t={theme:{dark:!1,main:"#5B3DF5"},insets:[0,0,0,0],name:"Player",lang:"en",calm:!1},n=!1,s,r,o=0,a=[],l=new Map,c=x=>{s=x,a.splice(0).forEach(x)},h=(x,m)=>{let f={type:x,...m};if(s)return s(f);a.push(f),g()},p=x=>{if(x.id!==void 0){l.get(x.id)?.(x),l.delete(x.id);return}x.hello&&(t={...t,...x.hello}),i(x)},d=async()=>{let x={hello:t,say:({type:m,id:f})=>m==="ask"&&p({id:f})};try{x=(await e()).standIn(m=>n||p(m))}catch{On("For rooms and storage here, put zwo-alone.js beside zwo.js.")}n||(t=x.hello,c(x.say))},u=async()=>{let x=window,m=x.ReactNativeWebView;if(!m&&parent===window)return d();await new Promise(f=>{let y=setTimeout(()=>{d().then(f)},Nm),_=(S,M)=>{S?.zwo==="hello"&&(clearTimeout(y),n=!0,c(v=>M(wi(v))),p({say:"theme",hello:S.hello}),f())},b={zwo:"here",v:Dm,sdk:Wd};if(m){x.zwoHear=S=>n?p(S):_(S,M=>m.postMessage(M)),m.postMessage(wi(b));return}addEventListener("message",({source:S,ports:[M],data:v})=>{S!==parent||!M||n||(M.onmessage=w=>p(w.data),_(v,w=>M.postMessage(w)))}),parent.postMessage(b,"*")})},g=()=>r??(r=u());return{who:()=>t,inApp:()=>n,open:g,tell:h,async ask(x,m){await g();let f=++o,{value:y,error:_}=await new Promise(b=>{l.set(f,b),h(x==="share"&&!t.caps?x:"ask",{id:f,what:x,...m})});return _&&On(`"${x}" did not work: ${_}.`),y}}}var qd={player:["player","profile.basic"],rooms:["join","rooms"],invite:["invite","rooms"],leaderboard:["score","leaderboard"],share:["share","share"]},Fm=/^[a-z][\w.-]{0,39}$/i;function Yd(i,e){let t=Ta(),n=!1,s,r="",o=!1,a=!1,l=1,c=0,h=Xd(({say:N,room:O})=>{N==="theme"?y():N&&(N!=="look"&&(n=N==="pause")&&L(),t.tell(N)),O&&M(O)},i),{open:p,tell:d,ask:u,who:g}=h,x=()=>{let{dark:N,main:O}=g().theme,z=O+N+f();return s?.from!==z&&(s={from:z,theme:Od(O,N)}),s.theme},m=()=>{let[N,O,z,ee]=g().insets;return{top:N,right:O,bottom:z,left:ee}},f=()=>g().letters??1,y=()=>{let[N,O]=[s,r],z={...x(),...m(),letters:f()};r=g().insets.join();for(let[ee,U]of Object.entries(z))document.documentElement.style.setProperty(`--zwo-${ee.replace("M","-m")}`,ee in m()?`${U}px`:`${U}`);o&&(s!==N&&t.tell("theme"),r!==O&&t.tell("insets"))},_,b=null,S=null,M=N=>{let O=N.findIndex(([z])=>z==="here");S&&O>=0&&(_=e(N[O][1],z=>d("room",{do:z}),()=>{u("leave")}),S(_.room),S=null,N=N.slice(O+1)),_?.hear(N)},v=async()=>{if(_&&!_.over())return _.room;let N=new Promise(O=>S=O);return!await G("rooms")||!await u("join")?null:(setTimeout(()=>S?.(null),3e4),N)},w=()=>{a||requestAnimationFrame(()=>d("painted")),a=!0},E=()=>o&&setTimeout(()=>l===1&&w(),1e3),C=new Set,R=(N,O)=>{C.size>=20||C.has(N)||(C.add(N),d("error",{message:N,stack:O?.stack?.slice(0,2e3)}))};if(typeof window<"u"){let{addEventListener:N}=window;N("error",({message:O,error:z})=>R(O,z)),N("unhandledrejection",({reason:O})=>R(String(O?.message??O),O)),N("pagehide",()=>L())}let I=new Set,P=()=>{var N;return(N=g()).store??(N.store={})},L=()=>{I.forEach(N=>d("store",{key:N,value:P()[N]})),I.clear()},F=(N,O)=>{P()[N]=O,O===void 0&&delete P()[N],I.size||setTimeout(L,250),I.add(N)},H=(N,O)=>{let z=`zwo.storage.set("${N}", \u2026)`,ee=mo(O,65536,z);if(!ee)return!1;let U={...P(),[N]:JSON.parse(ee)},q=Fm.test(N)&&Object.keys(U).length<=64&&wi(U).length<=65536;return q?F(N,U[N]??void 0):On(`${z} did nothing: at most 64 names of 40 letters, and 64 KB.`),q},B=N=>{let{caps:O,share:z}=g();return O?O.includes(qd[N][0]):N==="share"&&z!==!1},Y=new Set,G=async N=>(await p(),!Y.has(N)&&(!B(N)||!h.inApp())&&kd(`zwo.${N}`,qd[N][1],B(N)),Y.add(N),B(N));return{async ready(){await p(),!o&&(y(),o=!0,d("alive"),setInterval(d,1e3,"alive"),E())},get inApp(){return h.inApp()},get theme(){return x()},get insets(){return m()},get lang(){return g().lang},get pt(){return/^pt/i.test(g().lang)},get calm(){return g().calm},get letters(){return f()},get paused(){return n},get start(){return g().start},can:B,async player(N){let O=await G("player")&&await u("player",N),{id:z,name:ee=g().name,avatar:U,look:q}=O||{};return{id:z??"me",name:ee||"Player",avatarUrl:U,look:q}},rooms:{join:()=>b??(b=v().finally(()=>b=S=null))},leaderboard:{submit:async N=>await G("leaderboard")&&await u("score",N)||null,top:async N=>await G("leaderboard")&&await u("scores",N)||[]},storage:{get:((N,O)=>(N in{}?null:P()[N])??O),set:H,remove:N=>F(N),keys:()=>Object.keys(P())},invite:async()=>await G("invite")&&await u("invite")===!0,share:async N=>await G("share")&&await u("share",{card:N})===!0,exit(){L(),d("exit")},haptic(N){di()<c||(c=di()+40,d("haptic",{kind:N}))},progress(N){let O=Math.min(1,Math.max(0,N||0));O===l||O<1&&Math.abs(O-l)<.01||(l=O,d("progress",{done:l}),E())},painted(N){a||N?.readPixels(0,0,1,1,N.RGBA,N.UNSIGNED_BYTE,new Uint8Array(4)),w()},on:t.on,mix:Ud}}var Mt=Yd(()=>import("./alone.js"),Hd);var pe=(i,e)=>({pt:i,en:e}),Ar=["#57382D","#6F4736","#88573E","#A16A49","#B77F58","#CD9A72","#DEB591","#EDCEB3"],Ks=["#1D1713","#36241B","#543422","#7C452B","#B15D2D","#CF9E4C","#BEC5CC","#4963B3"],Ra=[pe("Careca","Bald"),pe("Rente","Close crop"),pe("Degrad\xEA alto","High fade"),pe("Afro","Afro"),pe("Afro grande","Big afro"),pe("Dois puxos","Two puffs"),pe("Puxo alto","High puff"),pe("Tran\xE7as soltas","Box braids"),pe("Tran\xE7as nag\xF4","Cornrows"),pe("Tran\xE7as curtas com missangas","Short braids with beads"),pe("N\xF3s bantu","Bantu knots"),pe("Twists","Twists"),pe("Rastas","Locs"),pe("Len\xE7o","Head wrap"),pe("Liso comprido","Long and straight"),pe("Liso curto com franja","Bob with a fringe"),pe("Encaracolado","Curls"),pe("Risco ao lado","Side parting"),pe("Rabo de cavalo","Ponytail"),pe("Crista afro","Frohawk")],Pa=[pe("Olhos redondos","Round eyes"),pe("Pestanas","Lashes"),pe("Sardas","Freckles"),pe("Olhar calmo","Calm eyes"),pe("Sobrancelhas fortes","Strong brows"),pe("Sinal","Beauty mark"),pe("Bochechas","Rosy cheeks"),pe("Dentes separados","Gap teeth")],Ia=[pe("T-shirt","T-shirt"),pe("Camisa de pano","Print shirt"),pe("Camisola com capuz","Hoodie"),pe("Camisola de futebol","Football shirt"),pe("Al\xE7as","Tank top"),pe("\xC0s riscas","Striped top"),pe("Jardineiras","Overalls"),pe("Vestido","Dress"),pe("Vestido de pano","Print dress"),pe("Casaco","Jacket"),pe("Camisola de l\xE3","Jumper"),pe("Bata","School coat"),pe("Imperme\xE1vel","Raincoat"),pe("T\xFAnica bordada","Embroidered tunic")],La=[pe("Cal\xE7\xF5es","Shorts"),pe("Cal\xE7\xF5es de futebol","Football shorts"),pe("Cal\xE7as de ganga","Jeans"),pe("Saia","Skirt"),pe("Pano \xE0 volta","Wrapped cloth"),pe("Leggings","Leggings"),pe("Cal\xE7as largas","Baggy trousers"),pe("Fato de treino","Tracksuit"),pe("Saia de pregas","Pleated skirt"),pe("Cal\xE7as de pano","Print trousers")],Da=[pe("Descal\xE7o","Barefoot"),pe("T\xE9nis","Trainers"),pe("T\xE9nis de cano alto","High-tops"),pe("Botas","Boots"),pe("Chinelos","Flip-flops"),pe("Sapatos com meias","Shoes and socks"),pe("Sand\xE1lias","Sandals"),pe("Chuteiras","Football boots")],Mh=[pe("Nada","Nothing"),pe("Bon\xE9","Cap"),pe("Bon\xE9 para tr\xE1s","Cap, backwards"),pe("Chap\xE9u de palha","Straw hat"),pe("Gorro","Beanie"),pe("\xD3culos","Glasses"),pe("\xD3culos de sol","Sunglasses"),pe("Auscultadores","Headphones"),pe("Coroa","Crown"),pe("Flor","Flower"),pe("M\xE1scara de madeira","Wooden mask"),pe("Fita","Headband"),pe("\xD3culos de mergulho","Goggles"),pe("Orelhas de gato","Cat ears"),pe("Capacete","Helmet"),pe("La\xE7o","Bow"),pe("Chap\xE9u de festa","Party hat"),pe("Hijab","Hijab")],Rs={5:1,6:2},Na=[pe("Sem \xF3culos","No glasses"),pe("\xD3culos","Glasses"),pe("\xD3culos de sol","Sunglasses"),pe("\xD3culos quadrados","Square glasses")],Fa=[pe("Sem barba","No beard"),pe("Bigode","Moustache"),pe("Pera","Goatee"),pe("Barba rente","Stubble"),pe("Barba curta","Short beard"),pe("Barba cheia","Full beard")],Ua=[pe("Sem brincos","No earrings"),pe("Argolas","Hoops"),pe("Bolinhas","Studs"),pe("Brincos de missangas","Beaded earrings")],Oa=[pe("Como a ac\xE1cia","Like an acacia"),pe("Esguio como a palmeira","Slender as a palm"),pe("Redondo como o embondeiro","Round as a baobab"),pe("Largo como a mulemba","Broad as a fig tree")],xo=[pe("Sem resposta","Not answered"),pe("Homem","Man"),pe("Mulher","Woman"),pe("Prefiro n\xE3o dizer","I would rather not say")],ss=[["#6558E0","#FEBF32"],["#D9553F","#F1E7D2"],["#0587AC","#F6D56B"],["#47944C","#F4EEE0"],["#F8B734","#323866"],["#E98095","#723459"],["#2C6194","#EF774B"],["#67C9B1","#483E74"],["#E7DDC8","#C66846"],["#7A2B56","#F2C681"],["#DC7533","#21374E"],["#AC2F3B","#EBDDB9"],["#5AA8D4","#F4EEE0"],["#587339","#FBC959"],["#333961","#5FCEB3"],["#E8A7CB","#724AAB"],["#F1EEE7","#3F69D3"],["#BB6AB4","#EDE091"],["#128585","#FFE2CB"],["#F27636","#6A3F86"]],go=[["s","skin",Ar.length],["h","hair",Ra.length],["k","hairColor",Ks.length],["f","face",Pa.length],["t","top",Ia.length],["b","bottom",La.length],["o","shoes",Da.length],["w","wear",Mh.length],["n","number",100],["e","glasses",Na.length],["m","beard",Fa.length],["j","earrings",Ua.length],["c","build",Oa.length],["g","gender",xo.length]],Ea=["glasses","beard","earrings","build","gender"],Um=i=>Ea.includes(i),Om=16,Bm=/^#?([0-9a-f]{6})$/i,Ca=(i,e)=>{let t=Bm.exec(String(i??""));return t?`#${t[1].toUpperCase()}`:e},bh={skin:2,hair:1,hairColor:0,face:0,top:0,bottom:0,shoes:1,wear:0,main:ss[0][0],other:ss[0][1]};function fi(i){let{newer:e={}}=i,t=go.map(([r,o])=>{let a=e[r]&&e[r].as===i[o]?e[r].is:i[o];return a===void 0||a===0&&Um(o)?"":`${r}${Math.max(0,Math.round(a))}`}),n=Object.keys(e).filter(r=>!go.some(([o])=>o===r)).slice(0,Om-go.length);return`1.${[...t,...n.map(r=>r+e[r].is)].join("")}.${Ca(i.main,bh.main).slice(1)}.${Ca(i.other,bh.other).slice(1)}`}var Ba=i=>typeof i=="string"&&i.length<=96&&/^1\.(?:[a-z]\d{1,3}){0,16}\.[0-9A-F]{6}\.[0-9A-F]{6}$/.test(i);function ka(i,e=bh){if(typeof i!="string"||i.length>120)return{...e};let[t,n="",s,r]=i.split(".");if(t!=="1")return{...e};let o={...e,main:Ca(s,e.main),other:Ca(r,e.other)};for(let l of Ea)delete o[l];let a={};for(let[,l,c]of n.matchAll(/([a-z])(\d{1,3})/g)){let h=go.find(([d])=>d===l),p=Number(c);delete a[l],h?p<h[2]?o[h[1]]=p:a[l]={is:p,as:o[h[1]]}:a[l]={is:p}}o.wear in Rs&&Object.assign(o,{glasses:o.glasses||Rs[o.wear],wear:0});for(let l of Ea)o[l]||delete o[l];return Object.keys(a).length?o.newer=a:delete o.newer,o}function js(i,e){let{newer:t,...n}=i,s=Object.entries(t??{}).filter(([r])=>!go.some(([o,a])=>o===r&&a in e));return{...n,...e,...s.length?{newer:Object.fromEntries(s)}:{}}}var km=[1,2,3,0,8,11,12,16,17,19],zm=[3,4,5,6,7,8,9,10,11,13,14,15,16,18],Vm={7:1,8:13},Gm={3:0,4:9,8:2};function Sh(i=Math.random,e=0){let t=$d(i);if(e===1||e===2){let r=e===1?km:zm;t.hair=r[Math.min(r.length-1,Math.floor(i()*r.length))],e===1&&([t.top,t.bottom,t.wear]=[Vm[t.top]??t.top,Gm[t.bottom]??t.bottom,t.wear===9||t.wear===15?0:t.wear])}let n=(r,o)=>i()<r?1+Math.min(o.length-2,Math.floor(i()*(o.length-1))):0,s={glasses:t.glasses||n(.14,Na),beard:n(e===1?.45:e===2?0:.2,Fa),earrings:n(e===1?.08:e===2?.55:.25,Ua),build:n(.55,Oa),gender:e};for(let r of Ea)s[r]&&(t[r]=s[r]);return t}function $d(i){let e=a=>Math.min(a-1,Math.floor(i()*a)),[t,n]=ss[e(ss.length)],s=Math.min(7,Math.floor(i()**1.7*8)),r=i()<.72?e(3):e(Ks.length),o={skin:s,hair:e(Ra.length),hairColor:r,face:e(Pa.length),top:e(Ia.length),bottom:e(La.length),shoes:e(Da.length),wear:i()<.6?0:1+e(16),number:1+e(23),main:t,other:n};return o.wear in Rs&&Object.assign(o,{glasses:Rs[o.wear],wear:0}),o}function Zd(i){let e=2166136261;for(let t=0;t<i.length;t++)e=Math.imul(e^i.charCodeAt(t),16777619);return $d(()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296})}var Ef=0,su=1,Cf=2;var or=1,Rf=2,Yr=3,xn=0,Gn=1,vn=2,ar=0,$r=1,Wo=2,ru=3,ou=4,Zr=5;var lr=100,Pf=101,If=102,Lf=103,Df=104,Xo=200,cr=201,Nf=202,Ff=203,au=204,qo=205,Uf=206,Of=207,Bf=208,kf=209,zf=210,Vf=211,Gf=212,Hf=213,Wf=214,ml=0,gl=1,xl=2,zr=3,vl=4,_l=5,yl=6,bl=7,ql=0,Xf=1,qf=2,Zi=0,lu=1,cu=2,hu=3,uu=4,du=5,fu=6,pu=7;var mu=300,gs=301,ks=302,Yo=303,$o=304,Ns=1e3,Gi=1001,Ml=1002,Ht=1003,Yl=1004;var gu=1005;var Wt=1006,Yf=1007;var Hn=1008;var Yn=1009,xu=1010,vu=1011,Jr=1012,$l=1013,xi=1014,Cn=1015,Pi=1016,Zl=1017,Jl=1018,hr=1020,_u=35902,yu=35899,bu=1021,Mu=1022,Jt=1023,Xi=1026,Ji=1027,Su=1028,Zo=1029,zs=1030,Kl=1031;var jl=1033,Jo=33776,Ko=33777,jo=33778,Qo=33779,Ql=35840,ec=35841,tc=35842,nc=35843,ic=36196,sc=37492,rc=37496,oc=37488,ac=37489,ea=37490,lc=37491,cc=37808,hc=37809,uc=37810,dc=37811,fc=37812,pc=37813,mc=37814,gc=37815,xc=37816,vc=37817,_c=37818,yc=37819,bc=37820,Mc=37821,Sc=36492,wc=36494,Ac=36495,Tc=36283,Ec=36284,ta=36285,Cc=36286;var Mo=2300,Sl=2301,fl=2302,Jh=2303,Kh=2400,jh=2401,Qh=2402;var $f=3200;var Rc=0,Zf=1,xs="",Bn="srgb",So="srgb-linear",wo="linear",Et="srgb";var pl=7680;var Jf=519,Kf=512,jf=513,Qf=514,wu=515,e0=516,t0=517,Au=518,Tu=519,n0=35044,vs=35048;var Eu="300 es",mi=2e3,Vr=2001;function Hm(i){for(let e=i.length-1;e>=0;--e)if(i[e]>=65535)return!0;return!1}function Jd(i,e){let t=i.length;for(i.push(e);t>0;){let n=t-1>>1;if(i[n]<=e)break;i[t]=i[n],t=n}i[t]=e}function Kd(i){let e=i[0],t=i.pop(),n=i.length;if(n===0)return e;let s=0,r;for(;(r=2*s+1)<n&&(r+1<n&&i[r+1]<i[r]&&r++,!(i[r]>=t));)i[s]=i[r],s=r;return i[s]=t,e}var Wm={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Wm.Float16Array=Float16Array);function Xm(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function Ao(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function i0(){let i=Ao("canvas");return i.style.display="block",i}var jd={},Gr=null;function Cu(...i){let e="THREE."+i.shift();Gr?Gr("log",e,...i):console.log(e,...i)}function s0(i){let e=i[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=i[1];t&&t.isStackTrace?i[0]+=" "+t.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function Je(...i){i=s0(i);let e="THREE."+i.shift();if(Gr)Gr("warn",e,...i);else{let t=i[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...i)}}function Ye(...i){i=s0(i);let e="THREE."+i.shift();if(Gr)Gr("error",e,...i);else{let t=i[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...i)}}function Hi(...i){let e=i.join(" ");e in jd||(jd[e]=!0,Je(...i))}function r0(i,e,t){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(e,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}var o0={[ml]:ml,[xl]:yl,[vl]:vl,[zr]:_l,[gl]:gl,[yl]:xl,[bl]:bl,[_l]:zr},qi=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n===void 0?!1:n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let s=n[e];if(s!==void 0){let r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let s=n.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,e);e.target=null}}},An=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var wh=Math.PI/180,wl=180/Math.PI;function na(){let i=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(An[i&255]+An[i>>8&255]+An[i>>16&255]+An[i>>24&255]+"-"+An[e&255]+An[e>>8&255]+"-"+An[e>>16&15|64]+An[e>>24&255]+"-"+An[t&63|128]+An[t>>8&255]+"-"+An[t>>16&255]+An[t>>24&255]+An[n&255]+An[n>>8&255]+An[n>>16&255]+An[n>>24&255]).toLowerCase()}function ft(i,e,t){return Math.max(e,Math.min(t,i))}function qm(i,e){return(i%e+e)%e}function Ah(i,e,t){return(1-t)*i+t*e}function Pc(i){return Math.pow(2,Math.floor(Math.log2(i)))}function Ru(i){switch(i.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Ym(i,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return i;let t=Ru(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(i/t,-1)}function $m(i,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return i;let t=Ru(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(i*t)}var Nu=class Nu{constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6],this.y=s[1]*t+s[4]*n+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=ft(this.x,e.x,t.x),this.y=ft(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=ft(this.x,e,t),this.y=ft(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ft(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(ft(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),s=Math.sin(t),r=this.x-e.x,o=this.y-e.y;return this.x=r*n-o*s+e.x,this.y=r*s+o*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Nu.prototype.isVector2=!0;var We=Nu,Yi=class{constructor(e=0,t=0,n=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=s}static slerpFlat(e,t,n,s,r,o,a){let l=n[s+0],c=n[s+1],h=n[s+2],p=n[s+3],d=r[o+0],u=r[o+1],g=r[o+2],x=r[o+3];if(p!==x||l!==d||c!==u||h!==g){let m=l*d+c*u+h*g+p*x;m<0&&(d=-d,u=-u,g=-g,x=-x,m=-m);let f=1-a;if(m<.9995){let y=Math.acos(m),_=Math.sin(y);f=Math.sin(f*y)/_,a=Math.sin(a*y)/_,l=l*f+d*a,c=c*f+u*a,h=h*f+g*a,p=p*f+x*a}else{l=l*f+d*a,c=c*f+u*a,h=h*f+g*a,p=p*f+x*a;let y=1/Math.sqrt(l*l+c*c+h*h+p*p);l*=y,c*=y,h*=y,p*=y}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=p}static multiplyQuaternionsFlat(e,t,n,s,r,o){let a=n[s],l=n[s+1],c=n[s+2],h=n[s+3],p=r[o],d=r[o+1],u=r[o+2],g=r[o+3];return e[t]=a*g+h*p+l*u-c*d,e[t+1]=l*g+h*d+c*p-a*u,e[t+2]=c*g+h*u+a*d-l*p,e[t+3]=h*g-a*p-l*d-c*u,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,s){return this._x=e,this._y=t,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,s=e._y,r=e._z,o=e._order,a=Math.cos,l=Math.sin,c=a(n/2),h=a(s/2),p=a(r/2),d=l(n/2),u=l(s/2),g=l(r/2);switch(o){case"XYZ":this._x=d*h*p+c*u*g,this._y=c*u*p-d*h*g,this._z=c*h*g+d*u*p,this._w=c*h*p-d*u*g;break;case"YXZ":this._x=d*h*p+c*u*g,this._y=c*u*p-d*h*g,this._z=c*h*g-d*u*p,this._w=c*h*p+d*u*g;break;case"ZXY":this._x=d*h*p-c*u*g,this._y=c*u*p+d*h*g,this._z=c*h*g+d*u*p,this._w=c*h*p-d*u*g;break;case"ZYX":this._x=d*h*p-c*u*g,this._y=c*u*p+d*h*g,this._z=c*h*g-d*u*p,this._w=c*h*p+d*u*g;break;case"YZX":this._x=d*h*p+c*u*g,this._y=c*u*p+d*h*g,this._z=c*h*g-d*u*p,this._w=c*h*p-d*u*g;break;case"XZY":this._x=d*h*p-c*u*g,this._y=c*u*p-d*h*g,this._z=c*h*g+d*u*p,this._w=c*h*p+d*u*g;break;default:Je("Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,s=Math.sin(n);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],s=t[4],r=t[8],o=t[1],a=t[5],l=t[9],c=t[2],h=t[6],p=t[10],d=n+a+p;if(d>0){let u=.5/Math.sqrt(d+1);this._w=.25/u,this._x=(h-l)*u,this._y=(r-c)*u,this._z=(o-s)*u}else if(n>a&&n>p){let u=2*Math.sqrt(1+n-a-p);this._w=(h-l)/u,this._x=.25*u,this._y=(s+o)/u,this._z=(r+c)/u}else if(a>p){let u=2*Math.sqrt(1+a-n-p);this._w=(r-c)/u,this._x=(s+o)/u,this._y=.25*u,this._z=(l+h)/u}else{let u=2*Math.sqrt(1+p-n-a);this._w=(o-s)/u,this._x=(r+c)/u,this._y=(l+h)/u,this._z=.25*u}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(ft(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let s=Math.min(1,t/n);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,s=e._y,r=e._z,o=e._w,a=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+o*a+s*c-r*l,this._y=s*h+o*l+r*a-n*c,this._z=r*h+o*c+n*l-s*a,this._w=o*h-n*a-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,s=e._y,r=e._z,o=e._w,a=this.dot(e);a<0&&(n=-n,s=-s,r=-r,o=-o,a=-a);let l=1-t;if(a<.9995){let c=Math.acos(a),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this._onChangeCallback()}else this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},Fu=class Fu{constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Qd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Qd.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*s,this.y=r[1]*t+r[4]*n+r[7]*s,this.z=r[2]*t+r[5]*n+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=e.elements,o=1/(r[3]*t+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*s+r[12])*o,this.y=(r[1]*t+r[5]*n+r[9]*s+r[13])*o,this.z=(r[2]*t+r[6]*n+r[10]*s+r[14])*o,this}applyQuaternion(e){let t=this.x,n=this.y,s=this.z,r=e.x,o=e.y,a=e.z,l=e.w,c=2*(o*s-a*n),h=2*(a*t-r*s),p=2*(r*n-o*t);return this.x=t+l*c+o*p-a*h,this.y=n+l*h+a*c-r*p,this.z=s+l*p+r*h-o*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*s,this.y=r[1]*t+r[5]*n+r[9]*s,this.z=r[2]*t+r[6]*n+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=ft(this.x,e.x,t.x),this.y=ft(this.y,e.y,t.y),this.z=ft(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=ft(this.x,e,t),this.y=ft(this.y,e,t),this.z=ft(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ft(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,s=e.y,r=e.z,o=t.x,a=t.y,l=t.z;return this.x=s*l-r*a,this.y=r*o-n*l,this.z=n*a-s*o,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return Th.copy(this).projectOnVector(e),this.sub(Th)}reflect(e){return this.sub(Th.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(ft(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,s=this.z-e.z;return t*t+n*n+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let s=Math.sin(t)*e;return this.x=s*Math.sin(n),this.y=Math.cos(t)*e,this.z=s*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};Fu.prototype.isVector3=!0;var X=Fu,Th=new X,Qd=new Yi,Uu=class Uu{constructor(e,t,n,s,r,o,a,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,o,a,l,c)}set(e,t,n,s,r,o,a,l,c){let h=this.elements;return h[0]=e,h[1]=s,h[2]=a,h[3]=t,h[4]=r,h[5]=l,h[6]=n,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,o=n[0],a=n[3],l=n[6],c=n[1],h=n[4],p=n[7],d=n[2],u=n[5],g=n[8],x=s[0],m=s[3],f=s[6],y=s[1],_=s[4],b=s[7],S=s[2],M=s[5],v=s[8];return r[0]=o*x+a*y+l*S,r[3]=o*m+a*_+l*M,r[6]=o*f+a*b+l*v,r[1]=c*x+h*y+p*S,r[4]=c*m+h*_+p*M,r[7]=c*f+h*b+p*v,r[2]=d*x+u*y+g*S,r[5]=d*m+u*_+g*M,r[8]=d*f+u*b+g*v,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8];return t*o*h-t*a*c-n*r*h+n*a*l+s*r*c-s*o*l}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],p=h*o-a*c,d=a*l-h*r,u=c*r-o*l,g=t*p+n*d+s*u;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return e[0]=p*x,e[1]=(s*c-h*n)*x,e[2]=(a*n-s*o)*x,e[3]=d*x,e[4]=(h*t-s*l)*x,e[5]=(s*r-a*t)*x,e[6]=u*x,e[7]=(n*l-c*t)*x,e[8]=(o*t-n*r)*x,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,s,r,o,a){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*o+c*a)+o+e,-s*c,s*l,-s*(-c*o+l*a)+a+t,0,0,1),this}scale(e,t){return Hi("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Eh.makeScale(e,t)),this}rotate(e){return Hi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Eh.makeRotation(-e)),this}translate(e,t){return Hi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Eh.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<9;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}};Uu.prototype.isMatrix3=!0;var Ke=Uu,Eh=new Ke,ef=new Ke().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),tf=new Ke().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Zm(){let i={enabled:!0,workingColorSpace:So,spaces:{},convert:function(s,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===Et&&(s.r=hs(s.r),s.g=hs(s.g),s.b=hs(s.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===Et&&(s.r=kr(s.r),s.g=kr(s.g),s.b=kr(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===xs?wo:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,o){return s.copy(this.spaces[o].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[So]:{primaries:e,whitePoint:n,transfer:wo,toXYZ:ef,fromXYZ:tf,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Bn},outputColorSpaceConfig:{drawingBufferColorSpace:Bn}},[Bn]:{primaries:e,whitePoint:n,transfer:Et,toXYZ:ef,fromXYZ:tf,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Bn}}}),i}var dt=Zm();function hs(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function kr(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var Tr,Al=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Tr===void 0&&(Tr=Ao("canvas")),Tr.width=e.width,Tr.height=e.height;let s=Tr.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),n=Tr}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Ao("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let s=n.getImageData(0,0,e.width,e.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=hs(r[o]/255)*255;return n.putImageData(s,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(hs(t[n]/255)*255):t[n]=hs(t[n]);return{data:t,width:e.width,height:e.height}}else return Je("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},Jm=0,Hr=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Jm++}),this.uuid=na(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push(Ch(s[o].image)):r.push(Ch(s[o]))}else r=Ch(s);n.url=r}return t||(e.images[this.uuid]=n),n}};function Ch(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Al.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(Je("Texture: Unable to serialize Texture."),{})}var Km=0,Rh=new X,Vn=class i extends qi{constructor(e=i.DEFAULT_IMAGE,t=i.DEFAULT_MAPPING,n=Gi,s=Gi,r=Wt,o=Hn,a=Jt,l=Yn,c=i.DEFAULT_ANISOTROPY,h=xs){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Km++}),this.uuid=na(),this.name="",this.source=new Hr(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new We(0,0),this.repeat=new We(1,1),this.center=new We(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ke,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Rh).x}get height(){return this.source.getSize(Rh).y}get depth(){return this.source.getSize(Rh).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){Je(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){Je(`Texture.setValues(): property '${t}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==mu)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Ns:e.x=e.x-Math.floor(e.x);break;case Gi:e.x=e.x<0?0:1;break;case Ml:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Ns:e.y=e.y-Math.floor(e.y);break;case Gi:e.y=e.y<0?0:1;break;case Ml:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Vn.DEFAULT_IMAGE=null;Vn.DEFAULT_MAPPING=mu;Vn.DEFAULT_ANISOTROPY=1;var Ou=class Ou{constructor(e=0,t=0,n=0,s=1){this.x=e,this.y=t,this.z=n,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,s){return this.x=e,this.y=t,this.z=n,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=this.w,o=e.elements;return this.x=o[0]*t+o[4]*n+o[8]*s+o[12]*r,this.y=o[1]*t+o[5]*n+o[9]*s+o[13]*r,this.z=o[2]*t+o[6]*n+o[10]*s+o[14]*r,this.w=o[3]*t+o[7]*n+o[11]*s+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){let t=ft(e.w,-1,1);this.w=2*Math.acos(t);let n=Math.sqrt(1-t*t);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/n,this.y=e.y/n,this.z=e.z/n),this}setAxisAngleFromRotationMatrix(e){let t,n,s,r,l=e.elements,c=l[0],h=l[4],p=l[8],d=l[1],u=l[5],g=l[9],x=l[2],m=l[6],f=l[10];if(Math.abs(h-d)<.01&&Math.abs(p-x)<.01&&Math.abs(g-m)<.01){if(Math.abs(h+d)<.1&&Math.abs(p+x)<.1&&Math.abs(g+m)<.1&&Math.abs(c+u+f-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let _=(c+1)/2,b=(u+1)/2,S=(f+1)/2,M=(h+d)/4,v=(p+x)/4,w=(g+m)/4;return _>b&&_>S?_<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(_),s=M/n,r=v/n):b>S?b<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(b),n=M/s,r=w/s):S<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(S),n=v/r,s=w/r),this.set(n,s,r,t),this}let y=Math.sqrt((m-g)*(m-g)+(p-x)*(p-x)+(d-h)*(d-h));return Math.abs(y)<.001&&(y=1),this.x=(m-g)/y,this.y=(p-x)/y,this.z=(d-h)/y,this.w=Math.acos((c+u+f-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=ft(this.x,e.x,t.x),this.y=ft(this.y,e.y,t.y),this.z=ft(this.z,e.z,t.z),this.w=ft(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=ft(this.x,e,t),this.y=ft(this.y,e,t),this.z=ft(this.z,e,t),this.w=ft(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ft(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Ou.prototype.isVector4=!0;var mt=Ou,Tl=class extends qi{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Wt,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new mt(0,0,e,t),this.scissorTest=!1,this.viewport=new mt(0,0,e,t),this.textures=[];let s=n.count;for(let r=0;r<s;r++)this.textures[r]=new Vn({width:e,height:t,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:Wt,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,o=this.textures.length;r<o;r++){let a=this.textures[r],l=a.images?a.images[0]:a.image;l.width=e,l.height=t,l.depth=n,a.isData3DTexture!==!0&&(a.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=e,s.image.height=t,s.image.depth=n),this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let s=Object.assign({},e.textures[t].image);this.textures[t].source=new Hr(s)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},ei=class extends Tl{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},sr=class extends Vn{constructor(e=null,t=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Ht,this.minFilter=Ht,this.wrapR=Gi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var El=class extends Vn{constructor(e=null,t=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Ht,this.minFilter=Ht,this.wrapR=Gi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var Xl=class Xl{constructor(e,t,n,s,r,o,a,l,c,h,p,d,u,g,x,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,o,a,l,c,h,p,d,u,g,x,m)}set(e,t,n,s,r,o,a,l,c,h,p,d,u,g,x,m){let f=this.elements;return f[0]=e,f[4]=t,f[8]=n,f[12]=s,f[1]=r,f[5]=o,f[9]=a,f[13]=l,f[2]=c,f[6]=h,f[10]=p,f[14]=d,f[3]=u,f[7]=g,f[11]=x,f[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new Xl().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,s=1/Er.setFromMatrixColumn(e,0).length(),r=1/Er.setFromMatrixColumn(e,1).length(),o=1/Er.setFromMatrixColumn(e,2).length();return t[0]=n[0]*s,t[1]=n[1]*s,t[2]=n[2]*s,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*o,t[9]=n[9]*o,t[10]=n[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,s=e.y,r=e.z,o=Math.cos(n),a=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),p=Math.sin(r);if(e.order==="XYZ"){let d=o*h,u=o*p,g=a*h,x=a*p;t[0]=l*h,t[4]=-l*p,t[8]=c,t[1]=u+g*c,t[5]=d-x*c,t[9]=-a*l,t[2]=x-d*c,t[6]=g+u*c,t[10]=o*l}else if(e.order==="YXZ"){let d=l*h,u=l*p,g=c*h,x=c*p;t[0]=d+x*a,t[4]=g*a-u,t[8]=o*c,t[1]=o*p,t[5]=o*h,t[9]=-a,t[2]=u*a-g,t[6]=x+d*a,t[10]=o*l}else if(e.order==="ZXY"){let d=l*h,u=l*p,g=c*h,x=c*p;t[0]=d-x*a,t[4]=-o*p,t[8]=g+u*a,t[1]=u+g*a,t[5]=o*h,t[9]=x-d*a,t[2]=-o*c,t[6]=a,t[10]=o*l}else if(e.order==="ZYX"){let d=o*h,u=o*p,g=a*h,x=a*p;t[0]=l*h,t[4]=g*c-u,t[8]=d*c+x,t[1]=l*p,t[5]=x*c+d,t[9]=u*c-g,t[2]=-c,t[6]=a*l,t[10]=o*l}else if(e.order==="YZX"){let d=o*l,u=o*c,g=a*l,x=a*c;t[0]=l*h,t[4]=x-d*p,t[8]=g*p+u,t[1]=p,t[5]=o*h,t[9]=-a*h,t[2]=-c*h,t[6]=u*p+g,t[10]=d-x*p}else if(e.order==="XZY"){let d=o*l,u=o*c,g=a*l,x=a*c;t[0]=l*h,t[4]=-p,t[8]=c*h,t[1]=d*p+x,t[5]=o*h,t[9]=u*p-g,t[2]=g*p-u,t[6]=a*h,t[10]=x*p+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(jm,e,Qm)}lookAt(e,t,n){let s=this.elements;return Kn.subVectors(e,t),Kn.lengthSq()===0&&(Kn.z=1),Kn.normalize(),Ps.crossVectors(n,Kn),Ps.lengthSq()===0&&(Math.abs(n.z)===1?Kn.x+=1e-4:Kn.z+=1e-4,Kn.normalize(),Ps.crossVectors(n,Kn)),Ps.normalize(),za.crossVectors(Kn,Ps),s[0]=Ps.x,s[4]=za.x,s[8]=Kn.x,s[1]=Ps.y,s[5]=za.y,s[9]=Kn.y,s[2]=Ps.z,s[6]=za.z,s[10]=Kn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,o=n[0],a=n[4],l=n[8],c=n[12],h=n[1],p=n[5],d=n[9],u=n[13],g=n[2],x=n[6],m=n[10],f=n[14],y=n[3],_=n[7],b=n[11],S=n[15],M=s[0],v=s[4],w=s[8],E=s[12],C=s[1],R=s[5],I=s[9],P=s[13],L=s[2],F=s[6],H=s[10],B=s[14],Y=s[3],G=s[7],N=s[11],O=s[15];return r[0]=o*M+a*C+l*L+c*Y,r[4]=o*v+a*R+l*F+c*G,r[8]=o*w+a*I+l*H+c*N,r[12]=o*E+a*P+l*B+c*O,r[1]=h*M+p*C+d*L+u*Y,r[5]=h*v+p*R+d*F+u*G,r[9]=h*w+p*I+d*H+u*N,r[13]=h*E+p*P+d*B+u*O,r[2]=g*M+x*C+m*L+f*Y,r[6]=g*v+x*R+m*F+f*G,r[10]=g*w+x*I+m*H+f*N,r[14]=g*E+x*P+m*B+f*O,r[3]=y*M+_*C+b*L+S*Y,r[7]=y*v+_*R+b*F+S*G,r[11]=y*w+_*I+b*H+S*N,r[15]=y*E+_*P+b*B+S*O,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[12],o=e[1],a=e[5],l=e[9],c=e[13],h=e[2],p=e[6],d=e[10],u=e[14],g=e[3],x=e[7],m=e[11],f=e[15],y=l*u-c*d,_=a*u-c*p,b=a*d-l*p,S=o*u-c*h,M=o*d-l*h,v=o*p-a*h;return t*(x*y-m*_+f*b)-n*(g*y-m*S+f*M)+s*(g*_-x*S+f*v)-r*(g*b-x*M+m*v)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[1],o=e[5],a=e[9],l=e[2],c=e[6],h=e[10];return t*(o*h-a*c)-n*(r*h-a*l)+s*(r*c-o*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],p=e[9],d=e[10],u=e[11],g=e[12],x=e[13],m=e[14],f=e[15],y=t*a-n*o,_=t*l-s*o,b=t*c-r*o,S=n*l-s*a,M=n*c-r*a,v=s*c-r*l,w=h*x-p*g,E=h*m-d*g,C=h*f-u*g,R=p*m-d*x,I=p*f-u*x,P=d*f-u*m,L=y*P-_*I+b*R+S*C-M*E+v*w;if(L===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let F=1/L;return e[0]=(a*P-l*I+c*R)*F,e[1]=(s*I-n*P-r*R)*F,e[2]=(x*v-m*M+f*S)*F,e[3]=(d*M-p*v-u*S)*F,e[4]=(l*C-o*P-c*E)*F,e[5]=(t*P-s*C+r*E)*F,e[6]=(m*b-g*v-f*_)*F,e[7]=(h*v-d*b+u*_)*F,e[8]=(o*I-a*C+c*w)*F,e[9]=(n*C-t*I-r*w)*F,e[10]=(g*M-x*b+f*y)*F,e[11]=(p*b-h*M-u*y)*F,e[12]=(a*E-o*R-l*w)*F,e[13]=(t*R-n*E+s*w)*F,e[14]=(x*_-g*S-m*y)*F,e[15]=(h*S-p*_+d*y)*F,this}scale(e){let t=this.elements,n=e.x,s=e.y,r=e.z;return t[0]*=n,t[4]*=s,t[8]*=r,t[1]*=n,t[5]*=s,t[9]*=r,t[2]*=n,t[6]*=s,t[10]*=r,t[3]*=n,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,s))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),s=Math.sin(t),r=1-n,o=e.x,a=e.y,l=e.z,c=r*o,h=r*a;return this.set(c*o+n,c*a-s*l,c*l+s*a,0,c*a+s*l,h*a+n,h*l-s*o,0,c*l-s*a,h*l+s*o,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,s,r,o){return this.set(1,n,r,0,e,1,o,0,t,s,1,0,0,0,0,1),this}compose(e,t,n){let s=this.elements,r=t._x,o=t._y,a=t._z,l=t._w,c=r+r,h=o+o,p=a+a,d=r*c,u=r*h,g=r*p,x=o*h,m=o*p,f=a*p,y=l*c,_=l*h,b=l*p,S=n.x,M=n.y,v=n.z;return s[0]=(1-(x+f))*S,s[1]=(u+b)*S,s[2]=(g-_)*S,s[3]=0,s[4]=(u-b)*M,s[5]=(1-(d+f))*M,s[6]=(m+y)*M,s[7]=0,s[8]=(g+_)*v,s[9]=(m-y)*v,s[10]=(1-(d+x))*v,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,n){let s=this.elements;e.x=s[12],e.y=s[13],e.z=s[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),t.identity(),this;let o=Er.set(s[0],s[1],s[2]).length(),a=Er.set(s[4],s[5],s[6]).length(),l=Er.set(s[8],s[9],s[10]).length();r<0&&(o=-o),Ai.copy(this);let c=1/o,h=1/a,p=1/l;return Ai.elements[0]*=c,Ai.elements[1]*=c,Ai.elements[2]*=c,Ai.elements[4]*=h,Ai.elements[5]*=h,Ai.elements[6]*=h,Ai.elements[8]*=p,Ai.elements[9]*=p,Ai.elements[10]*=p,t.setFromRotationMatrix(Ai),n.x=o,n.y=a,n.z=l,this}makePerspective(e,t,n,s,r,o,a=mi,l=!1){let c=this.elements,h=2*r/(t-e),p=2*r/(n-s),d=(t+e)/(t-e),u=(n+s)/(n-s),g,x;if(l)g=r/(o-r),x=o*r/(o-r);else if(a===mi)g=-(o+r)/(o-r),x=-2*o*r/(o-r);else if(a===Vr)g=-o/(o-r),x=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=p,c[9]=u,c[13]=0,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,s,r,o,a=mi,l=!1){let c=this.elements,h=2/(t-e),p=2/(n-s),d=-(t+e)/(t-e),u=-(n+s)/(n-s),g,x;if(l)g=1/(o-r),x=o/(o-r);else if(a===mi)g=-2/(o-r),x=-(o+r)/(o-r);else if(a===Vr)g=-1/(o-r),x=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=p,c[9]=0,c[13]=u,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<16;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}};Xl.prototype.isMatrix4=!0;var Tt=Xl,Er=new X,Ai=new Tt,jm=new X(0,0,0),Qm=new X(1,1,1),Ps=new X,za=new X,Kn=new X,nf=new Tt,sf=new Yi,us=class i{constructor(e=0,t=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,s=this._order){return this._x=e,this._y=t,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let s=e.elements,r=s[0],o=s[4],a=s[8],l=s[1],c=s[5],h=s[9],p=s[2],d=s[6],u=s[10];switch(t){case"XYZ":this._y=Math.asin(ft(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,u),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-ft(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,u),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-p,r),this._z=0);break;case"ZXY":this._x=Math.asin(ft(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-p,u),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-ft(p,-1,1)),Math.abs(p)<.9999999?(this._x=Math.atan2(d,u),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(ft(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-p,r)):(this._x=0,this._y=Math.atan2(a,u));break;case"XZY":this._z=Math.asin(-ft(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,u),this._y=0);break;default:Je("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return nf.makeRotationFromQuaternion(e),this.setFromRotationMatrix(nf,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return sf.setFromEuler(this),this.setFromQuaternion(sf,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};us.DEFAULT_ORDER="XYZ";var To=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},eg=0,rf=new X,Cr=new Yi,rs=new Tt,Va=new X,vo=new X,tg=new X,ng=new Yi,of=new X(1,0,0),af=new X(0,1,0),lf=new X(0,0,1),cf={type:"added"},ig={type:"removed"},Rr={type:"childadded",child:null},Ph={type:"childremoved",child:null},Ih=!0,Lh=!0,qn=class i extends qi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:eg++}),this.uuid=na(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let e=new X,t=new us,n=new Yi,s=new X(1,1,1);function r(){n.setFromEuler(t,!1)}function o(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new Tt},normalMatrix:{value:new Ke}}),this.matrix=new Tt,this.matrixWorld=new Tt,this.matrixAutoUpdate=Ih,this.matrixWorldAutoUpdate=Lh,this.matrixWorldNeedsUpdate=!1,this.layers=new To,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Cr.setFromAxisAngle(e,t),this.quaternion.multiply(Cr),this}rotateOnWorldAxis(e,t){return Cr.setFromAxisAngle(e,t),this.quaternion.premultiply(Cr),this}rotateX(e){return this.rotateOnAxis(of,e)}rotateY(e){return this.rotateOnAxis(af,e)}rotateZ(e){return this.rotateOnAxis(lf,e)}translateOnAxis(e,t){return rf.copy(e).applyQuaternion(this.quaternion),this.position.add(rf.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(of,e)}translateY(e){return this.translateOnAxis(af,e)}translateZ(e){return this.translateOnAxis(lf,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(rs.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Va.copy(e):Va.set(e,t,n);let s=this.parent;this.updateWorldMatrix(!0,!1),vo.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?rs.lookAt(vo,Va,this.up):rs.lookAt(Va,vo,this.up),this.quaternion.setFromRotationMatrix(rs),s&&(rs.extractRotation(s.matrixWorld),Cr.setFromRotationMatrix(rs),this.quaternion.premultiply(Cr.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(Ye("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(cf),Rr.child=e,this.dispatchEvent(Rr),Rr.child=null):Ye("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(ig),Ph.child=e,this.dispatchEvent(Ph),Ph.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),rs.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),rs.multiply(e.parent.matrixWorld)),e.applyMatrix4(rs),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(cf),Rr.child=e,this.dispatchEvent(Rr),Rr.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,s=this.children.length;n<s;n++){let o=this.children[n].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(vo,e,tg),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(vo,ng,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,s=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*n-r[8]*s,r[13]+=n-r[1]*t-r[5]*n-r[9]*s,r[14]+=s-r[2]*t-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let s=this.parent;if(e===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let r=this.children;for(let o=0,a=r.length;o<a;o++)r[o].updateWorldMatrix(!1,!0,n)}return n}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(e))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(a=>({...a})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let p=l[c];r(e.shapes,p)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(r(e.materials,this.material[l]));s.material=a}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){let l=this.animations[a];s.animations.push(r(e.animations,l))}}if(t){let a=o(e.geometries),l=o(e.materials),c=o(e.textures),h=o(e.images),p=o(e.shapes),d=o(e.skeletons),u=o(e.animations),g=o(e.nodes);a.length>0&&(n.geometries=a),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),p.length>0&&(n.shapes=p),d.length>0&&(n.skeletons=d),u.length>0&&(n.animations=u),g.length>0&&(n.nodes=g)}return n.object=s,n;function o(a){let l=[];for(let c in a){let h=a[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let s=e.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return Hi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Ih}static set DEFAULT_MATRIX_AUTO_UPDATE(e){Hi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Ih=e}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return Hi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Lh}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(e){Hi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Lh=e}};qn.DEFAULT_UP=new X(0,1,0);var Qn=class extends qn{constructor(){super(),this.isGroup=!0,this.type="Group"}},sg={type:"move"},Wr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Qn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Qn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new X,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new X),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Qn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new X,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new X,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let s=null,r=null,o=null,a=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){o=!0;for(let x of e.hand.values()){let m=t.getJointPose(x,n),f=this._getHandJoint(c,x);m!==null&&(f.matrix.fromArray(m.transform.matrix),f.matrix.decompose(f.position,f.quaternion,f.scale),f.matrixWorldNeedsUpdate=!0,f.jointRadius=m.radius),f.visible=m!==null}let h=c.joints["index-finger-tip"],p=c.joints["thumb-tip"],d=h.position.distanceTo(p.position),u=.02,g=.005;c.inputState.pinching&&d>u+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=u-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));a!==null&&(s=t.getPose(e.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(sg)))}return a!==null&&(a.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new Qn;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},a0={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ti={h:0,s:0,l:0},Qs={h:0,s:0,l:0};function Dh(i,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?i+(e-i)*6*t:t<1/2?e:t<2/3?i+(e-i)*6*(2/3-t):i}var it=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Bn){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,dt.colorSpaceToWorking(this,t),this}setRGB(e,t,n,s=dt.workingColorSpace){return this.r=e,this.g=t,this.b=n,dt.colorSpaceToWorking(this,s),this}setHSL(e,t,n,s=dt.workingColorSpace){if(e=qm(e,1),t=ft(t,0,1),n=ft(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,o=2*n-r;this.r=Dh(o,r,e+1/3),this.g=Dh(o,r,e),this.b=Dh(o,r,e-1/3)}return dt.colorSpaceToWorking(this,s),this}setStyle(e,t=Bn){function n(r){r!==void 0&&parseFloat(r)<1&&Je("Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:Je("Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(r,16),t);Je("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Bn){let n=a0[e.toLowerCase()];return n!==void 0?this.setHex(n,t):Je("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=hs(e.r),this.g=hs(e.g),this.b=hs(e.b),this}copyLinearToSRGB(e){return this.r=kr(e.r),this.g=kr(e.g),this.b=kr(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Bn){return dt.workingToColorSpace(Tn.copy(this),e),Math.round(ft(Tn.r*255,0,255))*65536+Math.round(ft(Tn.g*255,0,255))*256+Math.round(ft(Tn.b*255,0,255))}getHexString(e=Bn){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=dt.workingColorSpace){dt.workingToColorSpace(Tn.copy(this),t);let n=Tn.r,s=Tn.g,r=Tn.b,o=Math.max(n,s,r),a=Math.min(n,s,r),l,c,h=(a+o)/2;if(a===o)l=0,c=0;else{let p=o-a;switch(c=h<=.5?p/(o+a):p/(2-o-a),o){case n:l=(s-r)/p+(s<r?6:0);break;case s:l=(r-n)/p+2;break;case r:l=(n-s)/p+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=dt.workingColorSpace){return dt.workingToColorSpace(Tn.copy(this),t),e.r=Tn.r,e.g=Tn.g,e.b=Tn.b,e}getStyle(e=Bn){dt.workingToColorSpace(Tn.copy(this),e);let t=Tn.r,n=Tn.g,s=Tn.b;return e!==Bn?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(e,t,n){return this.getHSL(Ti),this.setHSL(Ti.h+e,Ti.s+t,Ti.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Ti),e.getHSL(Qs),Ti.s===0&&(Ti.h=Qs.h),Qs.s===0&&(Qs.h=Ti.h);let n=Ah(Ti.h,Qs.h,t),s=Ah(Ti.s,Qs.s,t),r=Ah(Ti.l,Qs.l,t);return this.setHSL(n,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*s,this.g=r[1]*t+r[4]*n+r[7]*s,this.b=r[2]*t+r[5]*n+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Tn=new it;it.NAMES=a0;var rr=class extends qn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new us,this.environmentIntensity=1,this.environmentRotation=new us,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},Ei=new X,os=new X,Nh=new X,as=new X,Pr=new X,Ir=new X,hf=new X,Fh=new X,Uh=new X,Oh=new X,Bh=new mt,kh=new mt,zh=new mt,Eo=class i{constructor(e=new X,t=new X,n=new X){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,s){s.subVectors(n,t),Ei.subVectors(e,t),s.cross(Ei);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,n,s,r){Ei.subVectors(s,t),os.subVectors(n,t),Nh.subVectors(e,t);let o=Ei.dot(Ei),a=Ei.dot(os),l=Ei.dot(Nh),c=os.dot(os),h=os.dot(Nh),p=o*c-a*a;if(p===0)return r.set(0,0,0),null;let d=1/p,u=(c*l-a*h)*d,g=(o*h-a*l)*d;return r.set(1-u-g,g,u)}static containsPoint(e,t,n,s){return this.getBarycoord(e,t,n,s,as)===null?!1:as.x>=0&&as.y>=0&&as.x+as.y<=1}static getInterpolation(e,t,n,s,r,o,a,l){return this.getBarycoord(e,t,n,s,as)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,as.x),l.addScaledVector(o,as.y),l.addScaledVector(a,as.z),l)}static getInterpolatedAttribute(e,t,n,s,r,o){return Bh.setScalar(0),kh.setScalar(0),zh.setScalar(0),Bh.fromBufferAttribute(e,t),kh.fromBufferAttribute(e,n),zh.fromBufferAttribute(e,s),o.setScalar(0),o.addScaledVector(Bh,r.x),o.addScaledVector(kh,r.y),o.addScaledVector(zh,r.z),o}static isFrontFacing(e,t,n,s){return Ei.subVectors(n,t),os.subVectors(e,t),Ei.cross(os).dot(s)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,s){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,n,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Ei.subVectors(this.c,this.b),os.subVectors(this.a,this.b),Ei.cross(os).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return i.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return i.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,s,r){return i.getInterpolation(e,this.a,this.b,this.c,t,n,s,r)}containsPoint(e){return i.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return i.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,s=this.b,r=this.c,o,a;Pr.subVectors(s,n),Ir.subVectors(r,n),Fh.subVectors(e,n);let l=Pr.dot(Fh),c=Ir.dot(Fh);if(l<=0&&c<=0)return t.copy(n);Uh.subVectors(e,s);let h=Pr.dot(Uh),p=Ir.dot(Uh);if(h>=0&&p<=h)return t.copy(s);let d=l*p-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return o=l/(l-h),t.copy(n).addScaledVector(Pr,o);Oh.subVectors(e,r);let u=Pr.dot(Oh),g=Ir.dot(Oh);if(g>=0&&u<=g)return t.copy(r);let x=u*c-l*g;if(x<=0&&c>=0&&g<=0)return a=c/(c-g),t.copy(n).addScaledVector(Ir,a);let m=h*g-u*p;if(m<=0&&p-h>=0&&u-g>=0)return hf.subVectors(r,s),a=(p-h)/(p-h+(u-g)),t.copy(s).addScaledVector(hf,a);let f=1/(m+x+d);return o=x*f,a=d*f,t.copy(n).addScaledVector(Pr,o).addScaledVector(Ir,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},gi=class{constructor(e=new X(1/0,1/0,1/0),t=new X(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(Ci.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(Ci.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=Ci.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,Ci):Ci.fromBufferAttribute(r,o),Ci.applyMatrix4(e.matrixWorld),this.expandByPoint(Ci);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Ga.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Ga.copy(n.boundingBox)),Ga.applyMatrix4(e.matrixWorld),this.union(Ga)}let s=e.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return e.isEmpty()?!1:(this.clampPoint(e.center,Ci),Ci.distanceToSquared(e.center)<=e.radius*e.radius)}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty()||(this.getCenter(_o),Ha.subVectors(this.max,_o),Lr.subVectors(e.a,_o),Dr.subVectors(e.b,_o),Nr.subVectors(e.c,_o),!Vh(rg,Lr,Dr,Nr,Ha)))return!1;Is.subVectors(Dr,Lr),Ls.subVectors(Nr,Dr),er.subVectors(Lr,Nr);let t=[0,-Is.z,Is.y,0,-Ls.z,Ls.y,0,-er.z,er.y,Is.z,0,-Is.x,Ls.z,0,-Ls.x,er.z,0,-er.x,-Is.y,Is.x,0,-Ls.y,Ls.x,0,-er.y,er.x,0];return Vh(t,Lr,Dr,Nr,Ha)?(Wa.crossVectors(Is,Ls),t=[Wa.x,Wa.y,Wa.z],Vh(t,Lr,Dr,Nr,Ha)):!1}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Ci).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Ci).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(ls[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),ls[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),ls[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),ls[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),ls[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),ls[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),ls[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),ls[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(ls),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},ls=[new X,new X,new X,new X,new X,new X,new X,new X],Ci=new X,Ga=new gi,Lr=new X,Dr=new X,Nr=new X,Is=new X,Ls=new X,er=new X,_o=new X,Ha=new X,Wa=new X,tr=new X,rg=[1,0,0,0,1,0,0,0,1];function Vh(i,e,t,n,s){for(let r=0,o=i.length-3;r<=o;r+=3){tr.fromArray(i,r);let a=s.x*Math.abs(tr.x)+s.y*Math.abs(tr.y)+s.z*Math.abs(tr.z),l=e.dot(tr),c=t.dot(tr),h=n.dot(tr);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}var rn=new X,Xa=new We,og=0,Ct=class extends qi{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:og++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=n0,this.updateRanges=[],this.gpuType=Cn,this.version=0,this._normalizationScale=e!==void 0?Ru(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[n+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)Xa.fromBufferAttribute(this,t),Xa.applyMatrix3(e),this.setXY(t,Xa.x,Xa.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)rn.fromBufferAttribute(this,t),rn.applyMatrix3(e),this.setXYZ(t,rn.x,rn.y,rn.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)rn.fromBufferAttribute(this,t),rn.applyMatrix4(e),this.setXYZ(t,rn.x,rn.y,rn.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)rn.fromBufferAttribute(this,t),rn.applyNormalMatrix(e),this.setXYZ(t,rn.x,rn.y,rn.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)rn.fromBufferAttribute(this,t),rn.transformDirection(e),this.setXYZ(t,rn.x,rn.y,rn.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,s){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),s=this._normalize(s)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this}setXYZW(e,t,n,s,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):Ym(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):$m(e,this.array)}};var Co=class extends Ct{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var Ro=class extends Ct{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var kn=class extends Ct{constructor(e,t,n){super(new Float32Array(e),t,n)}},ag=new gi,yo=new X,Gh=new X,Wi=class{constructor(e=new X,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):ag.setFromPoints(e).getCenter(n);let s=0;for(let r=0,o=e.length;r<o;r++)s=Math.max(s,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return this.radius>=0&&e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){if(this.isEmpty()||e.isEmpty())return!1;let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;yo.subVectors(e,this.center);let t=yo.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),s=(n-this.radius)*.5;this.center.addScaledVector(yo,s/n),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Gh.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(yo.copy(e.center).add(Gh)),this.expandByPoint(yo.copy(e.center).sub(Gh))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},lg=0,pi=new Tt,Hh=new qn,Fr=new X,jn=new gi,bo=new gi,Bi=new X,qa=new X,Ya=new X,pn=class i extends qi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:lg++}),this.uuid=na(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Hm(e)?Ro:Co)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Ke().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return pi.makeRotationFromQuaternion(e),this.applyMatrix4(pi),this}rotateX(e){return pi.makeRotationX(e),this.applyMatrix4(pi),this}rotateY(e){return pi.makeRotationY(e),this.applyMatrix4(pi),this}rotateZ(e){return pi.makeRotationZ(e),this.applyMatrix4(pi),this}translate(e,t,n){return pi.makeTranslation(e,t,n),this.applyMatrix4(pi),this}scale(e,t,n){return pi.makeScale(e,t,n),this.applyMatrix4(pi),this}lookAt(e){return Hh.lookAt(e),Hh.updateMatrix(),this.applyMatrix4(Hh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Fr).negate(),this.translate(Fr.x,Fr.y,Fr.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let s=0,r=e.length;s<r;s++){let o=e[s];n.push(o.x,o.y,o.z||0)}this.setAttribute("position",new kn(n,3))}else{let n=Math.min(e.length,t.count);for(let s=0;s<n;s++){let r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&Je("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new gi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Ye("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new X(-1/0,-1/0,-1/0),new X(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,s=t.length;n<s;n++){let r=t[n];jn.setFromBufferAttribute(r),this.morphTargetsRelative?(qa.addVectors(this.boundingBox.min,jn.min),Ya.addVectors(this.boundingBox.max,jn.max),this.boundingBox.expandByPoint(qa),this.boundingBox.expandByPoint(Ya)):(this.boundingBox.expandByPoint(jn.min),this.boundingBox.expandByPoint(jn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Ye('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Wi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Ye("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new X,1/0);return}if(e){let n=this.boundingSphere.center;if(jn.setFromBufferAttribute(e),t)for(let r=0,o=t.length;r<o;r++){let a=t[r];bo.setFromBufferAttribute(a),this.morphTargetsRelative?(qa.addVectors(jn.min,bo.min),Ya.addVectors(jn.max,bo.max),jn.expandByPoint(qa),jn.expandByPoint(Ya)):(jn.expandByPoint(bo.min),jn.expandByPoint(bo.max))}jn.getCenter(n);let s=0;for(let r=0,o=e.count;r<o;r++)Bi.fromBufferAttribute(e,r),s=Math.max(s,n.distanceToSquared(Bi));if(t)for(let r=0,o=t.length;r<o;r++){let a=t[r],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Bi.fromBufferAttribute(a,c),l&&(Fr.fromBufferAttribute(e,c),Bi.add(Fr)),s=Math.max(s,n.distanceToSquared(Bi))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&Ye('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){Ye("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,s=t.normal,r=t.uv,o=this.getAttribute("tangent");(o===void 0||o.count!==n.count)&&(o=new Ct(new Float32Array(4*n.count),4),this.setAttribute("tangent",o));let a=[],l=[],c=new Uint8Array(n.count);for(let E=0;E<n.count;E++)a[E]=new X,l[E]=new X;let h=new X,p=new X,d=new X,u=new We,g=new We,x=new We,m=new X,f=new X;function y(E,C,R){c[E]=c[C]=c[R]=1,h.fromBufferAttribute(n,E),p.fromBufferAttribute(n,C),d.fromBufferAttribute(n,R),u.fromBufferAttribute(r,E),g.fromBufferAttribute(r,C),x.fromBufferAttribute(r,R),p.sub(h),d.sub(h),g.sub(u),x.sub(u);let I=1/(g.x*x.y-x.x*g.y);isFinite(I)&&(m.copy(p).multiplyScalar(x.y).addScaledVector(d,-g.y).multiplyScalar(I),f.copy(d).multiplyScalar(g.x).addScaledVector(p,-x.x).multiplyScalar(I),a[E].add(m),a[C].add(m),a[R].add(m),l[E].add(f),l[C].add(f),l[R].add(f))}let _=this.groups;_.length===0&&(_=[{start:0,count:e.count}]);for(let E=0,C=_.length;E<C;++E){let R=_[E],I=R.start,P=R.count;for(let L=I,F=Math.min(e.count,I+P);L<F;L+=3)y(e.getX(L+0),e.getX(L+1),e.getX(L+2))}let b=new X,S=new X,M=new X,v=new X;function w(E){M.fromBufferAttribute(s,E),v.copy(M);let C=a[E];b.copy(C),b.sub(M.multiplyScalar(M.dot(C))).normalize(),b.lengthSq()===0&&(Math.abs(v.x)<.9?b.set(1,0,0):b.set(0,1,0),b.crossVectors(v,b).normalize()),S.crossVectors(v,C);let I=S.dot(l[E])<0?-1:1;o.setXYZW(E,b.x,b.y,b.z,I)}for(let E=0,C=n.count;E<C;++E)c[E]&&w(E);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==t.count)n=new Ct(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,u=n.count;d<u;d++)n.setXYZ(d,0,0,0);let s=new X,r=new X,o=new X,a=new X,l=new X,c=new X,h=new X,p=new X;if(e)for(let d=0,u=e.count;d<u;d+=3){let g=e.getX(d+0),x=e.getX(d+1),m=e.getX(d+2);s.fromBufferAttribute(t,g),r.fromBufferAttribute(t,x),o.fromBufferAttribute(t,m),h.subVectors(o,r),p.subVectors(s,r),h.cross(p),a.fromBufferAttribute(n,g),l.fromBufferAttribute(n,x),c.fromBufferAttribute(n,m),a.add(h),l.add(h),c.add(h),n.setXYZ(g,a.x,a.y,a.z),n.setXYZ(x,l.x,l.y,l.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let d=0,u=t.count;d<u;d+=3)s.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),o.fromBufferAttribute(t,d+2),h.subVectors(o,r),p.subVectors(s,r),h.cross(p),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Bi.fromBufferAttribute(e,t),Bi.normalize(),e.setXYZ(t,Bi.x,Bi.y,Bi.z)}toNonIndexed(){function e(a,l){let c=a.array,h=a.itemSize,p=a.normalized,d=new c.constructor(l.length*h),u=0,g=0;for(let x=0,m=l.length;x<m;x++){a.isInterleavedBufferAttribute?u=l[x]*a.data.stride+a.offset:u=l[x]*h;for(let f=0;f<h;f++)d[g++]=c[u++]}return new Ct(d,h,p)}if(this.index===null)return Je("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new i,n=this.index.array,s=this.attributes;for(let a in s){let l=s[a],c=e(l,n);t.setAttribute(a,c)}let r=this.morphAttributes;for(let a in r){let l=[],c=r[a];for(let h=0,p=c.length;h<p;h++){let d=c[h],u=e(d,n);l.push(u)}t.morphAttributes[a]=l}t.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,l=o.length;a<l;a++){let c=o[a];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let c=n[l];e.data.attributes[l]=c.toJSON(e.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let p=0,d=c.length;p<d;p++){let u=c[p];h.push(u.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere=a.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let s=e.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(t))}let r=e.morphAttributes;for(let c in r){let h=[],p=r[c];for(let d=0,u=p.length;d<u;d++)h.push(p[d].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let c=0,h=o.length;c<h;c++){let p=o[c];this.addGroup(p.start,p.count,p.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var Wh=new X,cg=new X,hg=new Ke,Ri=class{constructor(e=new X(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,s){return this.normal.set(e,t,n),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let s=Wh.subVectors(n,t).cross(cg.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let s=e.delta(Wh),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let o=-(e.start.dot(this.normal)+this.constant)/r;return n===!0&&(o<0||o>1)?null:t.copy(e.start).addScaledVector(s,o)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||hg.getNormalMatrix(e),s=this.coplanarPoint(Wh).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},ug=0,Fs=class extends qi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:ug++}),this.uuid=na(),this.name="",this.type="Material",this.blending=$r,this.side=xn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=au,this.blendDst=qo,this.blendEquation=lr,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new it(0,0,0),this.blendAlpha=0,this.depthFunc=zr,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Jf,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=pl,this.stencilZFail=pl,this.stencilZPass=pl,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){Je(`Material: parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){Je(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let o=[];for(let a in r){let l=r[a];delete l.metadata,o.push(l)}return o}if(t){let r=s(e.textures),o=s(e.images);r.length>0&&(n.textures=r),o.length>0&&(n.images=o)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new it().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance===null?1/0:e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(n=>new Ri().fromJSON(n))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let n=e.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new We().fromArray(n)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new We().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let s=t.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var cs=new X,Xh=new X,$a=new X,Za=new X,Cl=class{constructor(e=new X,t=new X(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,cs)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=cs.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(cs.copy(this.origin).addScaledVector(this.direction,t),cs.distanceToSquared(e))}distanceSqToSegment(e,t,n,s){Xh.copy(e).add(t).multiplyScalar(.5),$a.copy(t).sub(e).normalize(),Za.copy(this.origin).sub(Xh);let r=e.distanceTo(t)*.5,o=-this.direction.dot($a),a=Za.dot(this.direction),l=-Za.dot($a),c=Za.lengthSq(),h=Math.abs(1-o*o),p,d,u,g;if(h>0)if(p=o*l-a,d=o*a-l,g=r*h,p>=0)if(d>=-g)if(d<=g){let x=1/h;p*=x,d*=x,u=p*(p+o*d+2*a)+d*(o*p+d+2*l)+c}else d=r,p=Math.max(0,-(o*d+a)),u=-p*p+d*(d+2*l)+c;else d=-r,p=Math.max(0,-(o*d+a)),u=-p*p+d*(d+2*l)+c;else d<=-g?(p=Math.max(0,-(-o*r+a)),d=p>0?-r:Math.min(Math.max(-r,-l),r),u=-p*p+d*(d+2*l)+c):d<=g?(p=0,d=Math.min(Math.max(-r,-l),r),u=d*(d+2*l)+c):(p=Math.max(0,-(o*r+a)),d=p>0?r:Math.min(Math.max(-r,-l),r),u=-p*p+d*(d+2*l)+c);else d=o>0?-r:r,p=Math.max(0,-(o*d+a)),u=-p*p+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,p),s&&s.copy(Xh).addScaledVector($a,d),u}intersectSphere(e,t){if(e.radius<0)return null;cs.subVectors(e.center,this.origin);let n=cs.dot(this.direction),s=cs.dot(cs)-n*n,r=e.radius*e.radius;if(s>r)return null;let o=Math.sqrt(r-s),a=n-o,l=n+o;return l<0?null:a<0?this.at(l,t):this.at(a,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,s,r,o,a,l,c=1/this.direction.x,h=1/this.direction.y,p=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,s=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,s=(e.min.x-d.x)*c),h>=0?(r=(e.min.y-d.y)*h,o=(e.max.y-d.y)*h):(r=(e.max.y-d.y)*h,o=(e.min.y-d.y)*h),n>o||r>s||((r>n||isNaN(n))&&(n=r),(o<s||isNaN(s))&&(s=o),p>=0?(a=(e.min.z-d.z)*p,l=(e.max.z-d.z)*p):(a=(e.max.z-d.z)*p,l=(e.min.z-d.z)*p),n>l||a>s)||((a>n||n!==n)&&(n=a),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,t)}intersectsBox(e){return this.intersectBox(e,cs)!==null}intersectTriangle(e,t,n,s,r){let o=this.origin,a=this.direction,l=a.x,c=a.y,h=a.z,p=e.x-o.x,d=e.y-o.y,u=e.z-o.z,g=t.x-o.x,x=t.y-o.y,m=t.z-o.z,f=n.x-o.x,y=n.y-o.y,_=n.z-o.z,b=Math.abs(l),S=Math.abs(c),M=Math.abs(h),v,w,E,C,R,I,P,L,F,H,B,Y;if(b>=S&&b>=M?(E=l,I=p,F=g,Y=f,l>=0?(v=c,w=h,C=d,R=u,P=x,L=m,H=y,B=_):(v=h,w=c,C=u,R=d,P=m,L=x,H=_,B=y)):S>=M?(E=c,I=d,F=x,Y=y,c>=0?(v=h,w=l,C=u,R=p,P=m,L=g,H=_,B=f):(v=l,w=h,C=p,R=u,P=g,L=m,H=f,B=_)):(E=h,I=u,F=m,Y=_,h>=0?(v=l,w=c,C=p,R=d,P=g,L=x,H=f,B=y):(v=c,w=l,C=d,R=p,P=x,L=g,H=y,B=f)),E===0)return null;let G=v/E,N=w/E,O=1/E,z=C-G*I,ee=R-N*I,U=P-G*F,q=L-N*F,te=H-G*Y,ae=B-N*Y,ie=te*q-ae*U,xe=z*ae-ee*te,Qe=U*ee-q*z;if(s){if(ie<0||xe<0||Qe<0)return null}else if((ie<0||xe<0||Qe<0)&&(ie>0||xe>0||Qe>0))return null;let K=ie+xe+Qe;if(K===0)return null;let fe=O*(ie*I+xe*F+Qe*Y);return(K>0?fe<0:fe>0)?null:this.at(fe/K,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Rl=class extends Fs{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new it(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new us,this.combine=ql,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},uf=new Tt,nr=new Cl,Ja=new Wi,df=new X,Ka=new X,ja=new X,Qa=new X,ff=new X,pf=new X,mf=new X,el=new We,tl=new We,nl=new We,qh=new mt,il=new mt,gf=new X,sl=new X,Kt=class extends qn{constructor(e=new pn,t=new Rl){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this.count=e.count,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){let a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){return this.getVertexAttribute("position",e,t)}getVertexAttribute(e,t,n){let s=this.geometry,r=s.attributes[e],o=s.morphAttributes[e],a=s.morphTargetsRelative;n.fromBufferAttribute(r,t);let l=this.morphTargetInfluences;if(o&&l){il.setScalar(0);for(let c=0,h=o.length;c<h;c++){let p=l[c];p!==0&&(qh.fromBufferAttribute(o[c],t),a?il.addScaledVector(qh,p):il.addScaledVector(qh.sub(n),p))}n.add(il)}return n}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),Ja.copy(n.boundingSphere),Ja.applyMatrix4(r),nr.copy(e.ray).recast(e.near),!(Ja.containsPoint(nr.origin)===!1&&(nr.intersectSphere(Ja,df)===null||nr.origin.distanceToSquared(df)>(e.far-e.near)**2))&&(uf.copy(r).invert(),nr.copy(e.ray).applyMatrix4(uf),!(n.boundingBox!==null&&nr.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,nr)))}_computeIntersections(e,t,n){let s,r=this.geometry,o=this.material,a=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,p=r.attributes.normal,d=r.groups,u=r.drawRange;if(a!==null)if(Array.isArray(o))for(let g=0,x=d.length;g<x;g++){let m=d[g],f=o[m.materialIndex],y=Math.max(m.start,u.start),_=Math.min(a.count,Math.min(m.start+m.count,u.start+u.count));for(let b=y,S=_;b<S;b+=3){let M=a.getX(b),v=a.getX(b+1),w=a.getX(b+2);s=rl(this,f,e,n,c,h,p,M,v,w),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{let g=Math.max(0,u.start),x=Math.min(a.count,u.start+u.count);for(let m=g,f=x;m<f;m+=3){let y=a.getX(m),_=a.getX(m+1),b=a.getX(m+2);s=rl(this,o,e,n,c,h,p,y,_,b),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(o))for(let g=0,x=d.length;g<x;g++){let m=d[g],f=o[m.materialIndex],y=Math.max(m.start,u.start),_=Math.min(l.count,Math.min(m.start+m.count,u.start+u.count));for(let b=y,S=_;b<S;b+=3){let M=b,v=b+1,w=b+2;s=rl(this,f,e,n,c,h,p,M,v,w),s&&(s.faceIndex=Math.floor(b/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{let g=Math.max(0,u.start),x=Math.min(l.count,u.start+u.count);for(let m=g,f=x;m<f;m+=3){let y=m,_=m+1,b=m+2;s=rl(this,o,e,n,c,h,p,y,_,b),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}}};function dg(i,e,t,n,s,r,o,a){let l;if(e.side===Gn?l=n.intersectTriangle(o,r,s,!0,a):l=n.intersectTriangle(s,r,o,e.side===xn,a),l===null)return null;sl.copy(a),sl.applyMatrix4(i.matrixWorld);let c=t.ray.origin.distanceTo(sl);return c<t.near||c>t.far?null:{distance:c,point:sl.clone(),object:i}}function rl(i,e,t,n,s,r,o,a,l,c){i.getVertexAttribute("position",a,Ka),i.getVertexAttribute("position",l,ja),i.getVertexAttribute("position",c,Qa);let h=dg(i,e,t,n,Ka,ja,Qa,gf);if(h){let p=new X;Eo.getBarycoord(gf,Ka,ja,Qa,p),s&&(i.getVertexAttribute("uv",a,el),i.getVertexAttribute("uv",l,tl),i.getVertexAttribute("uv",c,nl),h.uv=new We().addScaledVector(el,p.x).addScaledVector(tl,p.y).addScaledVector(nl,p.z)),r&&(i.getVertexAttribute("uv1",a,el),i.getVertexAttribute("uv1",l,tl),i.getVertexAttribute("uv1",c,nl),h.uv1=new We().addScaledVector(el,p.x).addScaledVector(tl,p.y).addScaledVector(nl,p.z)),o&&(i.getVertexAttribute("normal",a,ff),i.getVertexAttribute("normal",l,pf),i.getVertexAttribute("normal",c,mf),h.normal=new X().addScaledVector(ff,p.x).addScaledVector(pf,p.y).addScaledVector(mf,p.z),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a,b:l,c,normal:new X,materialIndex:0};Eo.getNormal(Ka,ja,Qa,d.normal),h.face=d,h.barycoord=p}return h}var zn=class extends Vn{constructor(e=null,t=1,n=1,s,r,o,a,l,c=Ht,h=Ht,p,d){super(null,o,a,l,c,h,s,r,p,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var $i=class extends Ct{constructor(e,t,n,s=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}};var ir=new Wi,fg=new We(.5,.5),ol=new X,ds=class{constructor(e=new Ri,t=new Ri,n=new Ri,s=new Ri,r=new Ri,o=new Ri){this.planes=[e,t,n,s,r,o]}set(e,t,n,s,r,o){let a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(n),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=mi,n=!1){let s=this.planes,r=e.elements,o=r[0],a=r[1],l=r[2],c=r[3],h=r[4],p=r[5],d=r[6],u=r[7],g=r[8],x=r[9],m=r[10],f=r[11],y=r[12],_=r[13],b=r[14],S=r[15];if(s[0].setComponents(c-o,u-h,f-g,S-y).normalize(),s[1].setComponents(c+o,u+h,f+g,S+y).normalize(),s[2].setComponents(c+a,u+p,f+x,S+_).normalize(),s[3].setComponents(c-a,u-p,f-x,S-_).normalize(),n)s[4].setComponents(l,d,m,b).normalize(),s[5].setComponents(c-l,u-d,f-m,S-b).normalize();else if(s[4].setComponents(c-l,u-d,f-m,S-b).normalize(),t===mi)s[5].setComponents(c+l,u+d,f+m,S+b).normalize();else if(t===Vr)s[5].setComponents(l,d,m,b).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),ir.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),ir.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(ir)}intersectsSprite(e){ir.center.set(0,0,0);let t=fg.distanceTo(e.center);return ir.radius=.7071067811865476+t,ir.applyMatrix4(e.matrixWorld),this.intersectsSphere(ir)}intersectsSphere(e){let t=this.planes,n=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let s=t[n];if(ol.x=s.normal.x>0?e.max.x:e.min.x,ol.y=s.normal.y>0?e.max.y:e.min.y,ol.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(ol)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},xf=new Tt,Po=class i{constructor(){this.coordinateSystem=mi,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let s=0;s<t.length;s++){let r=t[s];xf.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[s]===void 0&&(n[s]=new ds),n[s].setFromProjectionMatrix(xf,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let s=0;s<e._count;s++)t[s]===void 0&&(t[s]=new ds),t[s].copy(n[s]);return this._count=e._count,this}clone(){return new i().copy(this)}};function pg(i,e){return i-e}function mg(i,e){return i.z-e.z}function gg(i,e){return e.z-i.z}var eu=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(e,t,n,s){let r=this.pool,o=this.list;this.index>=r.length&&r.push({start:-1,count:-1,z:-1,index:-1});let a=r[this.index];o.push(a),this.index++,a.start=e,a.count=t,a.z=n,a.index=s}reset(){this.list.length=0,this.index=0}},Xn=new Tt,xg=new it(1,1,1),vg=new ds,_g=new Po,al=new gi,ki=new Wi,Yh=new X,vf=new X,_f=new X,yg=new X,$h=new eu,En=new Kt,ll=[];function bg(i,e,t=0){let n=e.itemSize;if(i.isInterleavedBufferAttribute||i.array.constructor!==e.array.constructor){let s=i.count;for(let r=0;r<s;r++)for(let o=0;o<n;o++)e.setComponent(r+t,o,i.getComponent(r,o))}else e.array.set(i.array,t*n);e.needsUpdate=!0}function zi(i,e){if(i.constructor!==e.constructor){let t=Math.min(i.length,e.length);for(let n=0;n<t;n++)e[n]=i[n]}else{let t=Math.min(i.length,e.length);e.set(new i.constructor(i.buffer,0,t))}}var Io=class extends Kt{constructor(e,t,n=t*2,s){super(new pn,s),this.isBatchedMesh=!0,this.perObjectFrustumCulled=!0,this.sortObjects=!0,this.boundingBox=null,this.boundingSphere=null,this.customSort=null,this._instanceInfo=[],this._geometryInfo=[],this._availableInstanceIds=[],this._availableGeometryIds=[],this._nextIndexStart=0,this._nextVertexStart=0,this._geometryCount=0,this._visibilityChanged=!0,this._geometryInitialized=!1,this._maxInstanceCount=e,this._maxVertexCount=t,this._maxIndexCount=n,this._multiDrawCounts=new Int32Array(e),this._multiDrawStarts=new Int32Array(e),this._multiDrawCount=0,this._multiDrawBytesPerElement=1,this._mergedDrawCounts=new Int32Array(e),this._mergedDrawStarts=new Int32Array(e),this._mergedDrawInstanceCounts=new Int32Array(e),this._mergedDrawCount=0,this._matricesTexture=null,this._colorsTexture=null,this._indirectTexture=this._createIndirectTexture(),this._indirectTextures=[],this._previousMatricesTexture=null,this._initMatricesTexture()}get maxInstanceCount(){return this._maxInstanceCount}get instanceCount(){return this._instanceInfo.length-this._availableInstanceIds.length}get unusedVertexCount(){return this._maxVertexCount-this._nextVertexStart}get unusedIndexCount(){return this._maxIndexCount-this._nextIndexStart}_getIndirectTexture(e){if(e===0)return this._indirectTexture;let t=this._indirectTextures,n=t[e-1];return n===void 0&&(n=this._createIndirectTexture(),t[e-1]=n),n}_createIndirectTexture(){let e=Math.sqrt(this._maxInstanceCount);e=Math.ceil(e);let t=new Uint32Array(e*e);return new zn(t,e,e,Zo,xi)}_initMatricesTexture(){let e=Math.sqrt(this._maxInstanceCount*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4),n=new zn(t,e,e,Jt,Cn);this._matricesTexture=n}_initColorsTexture(){let e=Math.sqrt(this._maxInstanceCount);e=Math.ceil(e);let t=new Float32Array(e*e*4).fill(1),n=new zn(t,e,e,Jt,Cn);n.colorSpace=dt.workingColorSpace,this._colorsTexture=n}_initializeGeometry(e){let t=this.geometry,n=this._maxVertexCount,s=this._maxIndexCount;if(this._geometryInitialized===!1){for(let r in e.attributes){let o=e.getAttribute(r),{array:a,itemSize:l,normalized:c}=o,h=new a.constructor(n*l),p=new Ct(h,l,c);t.setAttribute(r,p)}if(e.getIndex()!==null){let r=n>65535?new Uint32Array(s):new Uint16Array(s);t.setIndex(new Ct(r,1))}this._geometryInitialized=!0}}_validateGeometry(e){let t=this.geometry;if(!!e.getIndex()!=!!t.getIndex())throw new Error('THREE.BatchedMesh: All geometries must consistently have "index".');for(let n in t.attributes){if(!e.hasAttribute(n))throw new Error(`THREE.BatchedMesh: Added geometry missing "${n}". All geometries must have consistent attributes.`);let s=e.getAttribute(n),r=t.getAttribute(n);if(s.itemSize!==r.itemSize||s.normalized!==r.normalized)throw new Error(`THREE.BatchedMesh: Added geometry attribute "${n}" has an inconsistent itemSize or normalized value.`)}}validateInstanceId(e){let t=this._instanceInfo;if(e<0||e>=t.length||t[e].active===!1)throw new Error(`THREE.BatchedMesh: Invalid instanceId ${e}. Instance is either out of range or has been deleted.`)}validateGeometryId(e){let t=this._geometryInfo;if(e<0||e>=t.length||t[e].active===!1)throw new Error(`THREE.BatchedMesh: Invalid geometryId ${e}. Geometry is either out of range or has been deleted.`)}setCustomSort(e){return this.customSort=e,this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new gi);let e=this.boundingBox,t=this._instanceInfo;e.makeEmpty();for(let n=0,s=t.length;n<s;n++){if(t[n].active===!1)continue;let r=t[n].geometryIndex;this.getMatrixAt(n,Xn),this.getBoundingBoxAt(r,al).applyMatrix4(Xn),e.union(al)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Wi);let e=this.boundingSphere,t=this._instanceInfo;e.makeEmpty();for(let n=0,s=t.length;n<s;n++){if(t[n].active===!1)continue;let r=t[n].geometryIndex;this.getMatrixAt(n,Xn),this.getBoundingSphereAt(r,ki).applyMatrix4(Xn),e.union(ki)}}addInstance(e){if(this._instanceInfo.length>=this.maxInstanceCount&&this._availableInstanceIds.length===0)throw new Error("THREE.BatchedMesh: Maximum item count reached.");let n={visible:!0,active:!0,geometryIndex:e},s=null;this._availableInstanceIds.length>0?(s=Kd(this._availableInstanceIds),this._instanceInfo[s]=n):(s=this._instanceInfo.length,this._instanceInfo.push(n));let r=this._matricesTexture;Xn.identity().toArray(r.image.data,s*16),r.needsUpdate=!0;let o=this._colorsTexture;return o&&(xg.toArray(o.image.data,s*4),o.needsUpdate=!0),this._visibilityChanged=!0,s}addGeometry(e,t=-1,n=-1){this._initializeGeometry(e),this._validateGeometry(e);let s={vertexStart:-1,vertexCount:-1,reservedVertexCount:-1,indexStart:-1,indexCount:-1,reservedIndexCount:-1,start:-1,count:-1,boundingBox:null,boundingSphere:null,active:!0},r=this._geometryInfo;s.vertexStart=this._nextVertexStart,s.reservedVertexCount=t===-1?e.getAttribute("position").count:t;let o=e.getIndex();if(o!==null&&(s.indexStart=this._nextIndexStart,s.reservedIndexCount=n===-1?o.count:n),s.indexStart!==-1&&s.indexStart+s.reservedIndexCount>this._maxIndexCount||s.vertexStart+s.reservedVertexCount>this._maxVertexCount)throw new Error("THREE.BatchedMesh: Reserved space request exceeds the maximum buffer size.");let l;return this._availableGeometryIds.length>0?(l=Kd(this._availableGeometryIds),r[l]=s):(l=this._geometryCount,this._geometryCount++,r.push(s)),this.setGeometryAt(l,e),this._nextIndexStart=s.indexStart+s.reservedIndexCount,this._nextVertexStart=s.vertexStart+s.reservedVertexCount,l}setGeometryAt(e,t){if(e>=this._geometryCount)throw new Error("THREE.BatchedMesh: Maximum geometry count reached.");this._validateGeometry(t);let n=this.geometry,s=n.getIndex()!==null,r=n.getIndex(),o=t.getIndex(),a=this._geometryInfo[e];if(s&&o.count>a.reservedIndexCount||t.attributes.position.count>a.reservedVertexCount)throw new Error("THREE.BatchedMesh: Reserved space not large enough for provided geometry.");let l=a.vertexStart,c=a.reservedVertexCount;a.vertexCount=t.getAttribute("position").count;for(let h in n.attributes){let p=t.getAttribute(h),d=n.getAttribute(h);bg(p,d,l);let u=p.itemSize;for(let g=p.count,x=c;g<x;g++){let m=l+g;for(let f=0;f<u;f++)d.setComponent(m,f,0)}d.needsUpdate=!0,d.addUpdateRange(l*u,c*u)}if(s){let h=a.indexStart,p=a.reservedIndexCount;a.indexCount=t.getIndex().count;for(let d=0;d<o.count;d++)r.setX(h+d,l+o.getX(d));for(let d=o.count,u=p;d<u;d++)r.setX(h+d,l);r.needsUpdate=!0,r.addUpdateRange(h,a.reservedIndexCount)}return a.start=s?a.indexStart:a.vertexStart,a.count=s?a.indexCount:a.vertexCount,a.boundingBox=null,t.boundingBox!==null&&(a.boundingBox=t.boundingBox.clone()),a.boundingSphere=null,t.boundingSphere!==null&&(a.boundingSphere=t.boundingSphere.clone()),this._visibilityChanged=!0,e}deleteGeometry(e){let t=this._geometryInfo;if(e>=t.length||t[e].active===!1)return this;let n=this._instanceInfo;for(let s=0,r=n.length;s<r;s++)n[s].active&&n[s].geometryIndex===e&&this.deleteInstance(s);return t[e].active=!1,Jd(this._availableGeometryIds,e),this._visibilityChanged=!0,this}deleteInstance(e){return this.validateInstanceId(e),this._instanceInfo[e].active=!1,Jd(this._availableInstanceIds,e),this._visibilityChanged=!0,this}optimize(){let e=0,t=0,n=this._geometryInfo,s=n.map((o,a)=>a).sort((o,a)=>n[o].vertexStart-n[a].vertexStart),r=this.geometry;for(let o=0,a=n.length;o<a;o++){let l=s[o],c=n[l];if(c.active!==!1){if(r.index!==null){if(c.indexStart!==t){let{indexStart:h,vertexStart:p,reservedIndexCount:d}=c,u=r.index,g=u.array,x=e-p;for(let m=h;m<h+d;m++)g[m]=g[m]+x;u.array.copyWithin(t,h,h+d),u.addUpdateRange(t,d),u.needsUpdate=!0,c.indexStart=t}t+=c.reservedIndexCount}if(c.vertexStart!==e){let{vertexStart:h,reservedVertexCount:p}=c,d=r.attributes;for(let u in d){let g=d[u],{array:x,itemSize:m}=g;x.copyWithin(e*m,h*m,(h+p)*m),g.addUpdateRange(e*m,p*m),g.needsUpdate=!0}c.vertexStart=e}e+=c.reservedVertexCount,c.start=r.index?c.indexStart:c.vertexStart}}return this._nextIndexStart=t,this._nextVertexStart=e,this._visibilityChanged=!0,this}getBoundingBoxAt(e,t){if(e>=this._geometryCount)return null;let n=this.geometry,s=this._geometryInfo[e];if(s.boundingBox===null){let r=new gi,o=n.index,a=n.attributes.position;for(let l=s.start,c=s.start+s.count;l<c;l++){let h=l;o&&(h=o.getX(h)),r.expandByPoint(Yh.fromBufferAttribute(a,h))}s.boundingBox=r}return t.copy(s.boundingBox),t}getBoundingSphereAt(e,t){if(e>=this._geometryCount)return null;let n=this.geometry,s=this._geometryInfo[e];if(s.boundingSphere===null){let r=new Wi;this.getBoundingBoxAt(e,al),al.getCenter(r.center);let o=n.index,a=n.attributes.position,l=0;for(let c=s.start,h=s.start+s.count;c<h;c++){let p=c;o&&(p=o.getX(p)),Yh.fromBufferAttribute(a,p),l=Math.max(l,r.center.distanceToSquared(Yh))}r.radius=Math.sqrt(l),s.boundingSphere=r}return t.copy(s.boundingSphere),t}setMatrixAt(e,t){this.validateInstanceId(e);let n=this._matricesTexture,s=this._matricesTexture.image.data;return t.toArray(s,e*16),n.needsUpdate=!0,this}getMatrixAt(e,t){return this.validateInstanceId(e),t.fromArray(this._matricesTexture.image.data,e*16)}setColorAt(e,t){return this.validateInstanceId(e),this._colorsTexture===null&&this._initColorsTexture(),t.toArray(this._colorsTexture.image.data,e*4),this._colorsTexture.needsUpdate=!0,this}getColorAt(e,t){return this.validateInstanceId(e),this._colorsTexture===null?t.isVector4?t.set(1,1,1,1):t.setRGB(1,1,1):t.fromArray(this._colorsTexture.image.data,e*4)}setVisibleAt(e,t){return this.validateInstanceId(e),this._instanceInfo[e].visible===t?this:(this._instanceInfo[e].visible=t,this._visibilityChanged=!0,this)}getVisibleAt(e){return this.validateInstanceId(e),this._instanceInfo[e].visible}setGeometryIdAt(e,t){return this.validateInstanceId(e),this.validateGeometryId(t),this._instanceInfo[e].geometryIndex=t,this._visibilityChanged=!0,this}getGeometryIdAt(e){return this.validateInstanceId(e),this._instanceInfo[e].geometryIndex}getGeometryRangeAt(e,t={}){this.validateGeometryId(e);let n=this._geometryInfo[e];return t.vertexStart=n.vertexStart,t.vertexCount=n.vertexCount,t.reservedVertexCount=n.reservedVertexCount,t.indexStart=n.indexStart,t.indexCount=n.indexCount,t.reservedIndexCount=n.reservedIndexCount,t.start=n.start,t.count=n.count,t}setInstanceCount(e){let t=this._availableInstanceIds,n=this._instanceInfo;for(t.sort(pg);t[t.length-1]===n.length-1;)n.pop(),t.pop();if(e<n.length)throw new Error(`THREE.BatchedMesh: Instance ids outside the range ${e} are being used. Cannot shrink instance count.`);let s=new Int32Array(e),r=new Int32Array(e);zi(this._multiDrawCounts,s),zi(this._multiDrawStarts,r),this._multiDrawCounts=s,this._multiDrawStarts=r;let o=new Int32Array(e),a=new Int32Array(e),l=new Int32Array(e);zi(this._mergedDrawCounts,o),zi(this._mergedDrawStarts,a),zi(this._mergedDrawInstanceCounts,l),this._mergedDrawCounts=o,this._mergedDrawStarts=a,this._mergedDrawInstanceCounts=l,this._maxInstanceCount=e;let c=this._indirectTexture,h=this._matricesTexture,p=this._colorsTexture;c.dispose(),this._indirectTexture=this._createIndirectTexture(),zi(c.image.data,this._indirectTexture.image.data),this._disposeIndirectTextures(),h.dispose(),this._initMatricesTexture(),zi(h.image.data,this._matricesTexture.image.data),p&&(p.dispose(),this._initColorsTexture(),zi(p.image.data,this._colorsTexture.image.data)),this._previousMatricesTexture!==null&&(this._previousMatricesTexture.dispose(),this._previousMatricesTexture=null)}setGeometrySize(e,t){let n=[...this._geometryInfo].filter(a=>a.active);if(Math.max(...n.map(a=>a.vertexStart+a.reservedVertexCount))>e)throw new Error(`THREE.BatchedMesh: Geometry vertex values are being used outside the range ${e}. Cannot shrink further.`);if(this.geometry.index&&Math.max(...n.map(l=>l.indexStart+l.reservedIndexCount))>t)throw new Error(`THREE.BatchedMesh: Geometry index values are being used outside the range ${t}. Cannot shrink further.`);let r=this.geometry;r.dispose(),this._maxVertexCount=e,this._maxIndexCount=t,this._geometryInitialized&&(this._geometryInitialized=!1,this.geometry=new pn,this._initializeGeometry(r));let o=this.geometry;r.index&&zi(r.index.array,o.index.array);for(let a in r.attributes)zi(r.attributes[a].array,o.attributes[a].array);this._visibilityChanged=!0}raycast(e,t){let n=this._instanceInfo,s=this._geometryInfo,r=this.matrixWorld,o=this.geometry;if(this.boundingSphere===null&&this.computeBoundingSphere(),ki.copy(this.boundingSphere),ki.applyMatrix4(r),e.ray.intersectsSphere(ki)!==!1){En.material=this.material,En.geometry.index=o.index,En.geometry.attributes=o.attributes,En.geometry.boundingBox===null&&(En.geometry.boundingBox=new gi),En.geometry.boundingSphere===null&&(En.geometry.boundingSphere=new Wi);for(let a=0,l=n.length;a<l;a++){if(!n[a].visible||!n[a].active)continue;let c=n[a].geometryIndex,h=s[c];En.geometry.setDrawRange(h.start,h.count),this.getMatrixAt(a,En.matrixWorld).premultiply(r),this.getBoundingBoxAt(c,En.geometry.boundingBox),this.getBoundingSphereAt(c,En.geometry.boundingSphere),En.raycast(e,ll);for(let p=0,d=ll.length;p<d;p++){let u=ll[p];u.object=this,u.batchId=a,t.push(u)}ll.length=0}En.material=null,En.geometry.index=null,En.geometry.attributes={},En.geometry.setDrawRange(0,1/0)}}copy(e,t){return super.copy(e,t),this.geometry=e.geometry.clone(),this.perObjectFrustumCulled=e.perObjectFrustumCulled,this.sortObjects=e.sortObjects,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this.customSort=e.customSort,this._geometryInfo=e._geometryInfo.map(n=>({...n,boundingBox:n.boundingBox!==null?n.boundingBox.clone():null,boundingSphere:n.boundingSphere!==null?n.boundingSphere.clone():null})),this._instanceInfo=e._instanceInfo.map(n=>({...n})),this._availableInstanceIds=e._availableInstanceIds.slice(),this._availableGeometryIds=e._availableGeometryIds.slice(),this._nextIndexStart=e._nextIndexStart,this._nextVertexStart=e._nextVertexStart,this._geometryCount=e._geometryCount,this._visibilityChanged=!0,this._maxInstanceCount=e._maxInstanceCount,this._maxVertexCount=e._maxVertexCount,this._maxIndexCount=e._maxIndexCount,this._geometryInitialized=e._geometryInitialized,this._multiDrawCounts=e._multiDrawCounts.slice(),this._multiDrawStarts=e._multiDrawStarts.slice(),this._multiDrawBytesPerElement=e._multiDrawBytesPerElement,this._mergedDrawCounts=e._mergedDrawCounts.slice(),this._mergedDrawStarts=e._mergedDrawStarts.slice(),this._mergedDrawInstanceCounts=e._mergedDrawInstanceCounts.slice(),this._multiDrawCount=e._multiDrawCount,this._mergedDrawCount=e._mergedDrawCount,this._indirectTexture=e._indirectTexture.clone(),this._indirectTexture.image.data=this._indirectTexture.image.data.slice(),this._matricesTexture=e._matricesTexture.clone(),this._matricesTexture.image.data=this._matricesTexture.image.data.slice(),e._colorsTexture!==null?(this._colorsTexture=e._colorsTexture.clone(),this._colorsTexture.image.data=this._colorsTexture.image.data.slice()):this._colorsTexture=null,this}dispose(){super.dispose(),this.geometry.dispose(),this._matricesTexture.dispose(),this._matricesTexture=null,this._indirectTexture.dispose(),this._indirectTexture=null,this._colorsTexture!==null&&(this._colorsTexture.dispose(),this._colorsTexture=null),this._previousMatricesTexture!==null&&(this._previousMatricesTexture.dispose(),this._previousMatricesTexture=null),this._disposeIndirectTextures()}_disposeIndirectTextures(){for(let e of this._indirectTextures)e!==void 0&&e.dispose();this._indirectTextures=[]}_updateDrawParameters(e,t,n,s="multiDraw",r=this._indirectTexture){if(!this._visibilityChanged&&!this.perObjectFrustumCulled&&!this.sortObjects)return;let o=t.getIndex(),a=o===null?1:o.array.BYTES_PER_ELEMENT,l=1;n.wireframe&&(l=2,a=t.attributes.position.count>65535?4:2);let c=this._instanceInfo,h=this._multiDrawStarts,p=this._multiDrawCounts,d=this._mergedDrawStarts,u=this._mergedDrawCounts,g=this._mergedDrawInstanceCounts,x=this._geometryInfo,m=this.perObjectFrustumCulled,f=r.image.data,y=e.isArrayCamera?_g:vg;m&&(e.isArrayCamera?y.setFromArrayCamera(e):(Xn.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse).multiply(this.matrixWorld),y.setFromProjectionMatrix(Xn,e.coordinateSystem,e.reversedDepth)));let _=0,b=0;if(this.sortObjects){Xn.copy(this.matrixWorld).invert(),vf.setFromMatrixPosition(e.matrixWorld).applyMatrix4(Xn),_f.set(0,0,-1).transformDirection(e.matrixWorld).transformDirection(Xn);for(let v=0,w=c.length;v<w;v++)if(c[v].visible&&c[v].active){let E=c[v].geometryIndex;this.getMatrixAt(v,Xn),this.getBoundingSphereAt(E,ki).applyMatrix4(Xn);let C=!1;if(m&&(C=!y.intersectsSphere(ki)),!C){let R=x[E],I=yg.subVectors(ki.center,vf).dot(_f);$h.push(R.start,R.count,I,v)}}let S=$h.list,M=this.customSort;M===null?S.sort(n.transparent?gg:mg):M.call(this,S,e);for(let v=0,w=S.length;v<w;v++){let E=S[v],C=E.start*a*l,R=E.count*l;s==="merged"?b>0&&d[b-1]===C&&u[b-1]===R?g[b-1]++:(d[b]=C,u[b]=R,g[b]=1,b++):(h[_]=C,p[_]=R),f[_]=E.index,_++}$h.reset()}else for(let S=0,M=c.length;S<M;S++)if(c[S].visible&&c[S].active){let v=c[S].geometryIndex,w=!1;if(m&&(this.getMatrixAt(S,Xn),this.getBoundingSphereAt(v,ki).applyMatrix4(Xn),w=!y.intersectsSphere(ki)),!w){let E=x[v],C=E.start*a*l,R=E.count*l;s==="merged"?b>0&&d[b-1]===C&&u[b-1]===R?g[b-1]++:(d[b]=C,u[b]=R,g[b]=1,b++):(h[_]=C,p[_]=R),f[_]=S,_++}}r.needsUpdate=!0,this._multiDrawCount=_,this._mergedDrawCount=b,this._multiDrawBytesPerElement=a,this._visibilityChanged=!1}onBeforeRender(e,t,n,s,r){e.isWebGPURenderer===!0?(this._visibilityChanged||this.perObjectFrustumCulled||this.sortObjects)&&(this._indirectTexture.needsUpdate=!0):this._updateDrawParameters(n,s,r)}onBeforeShadow(e,t,n,s,r,o){e.isWebGPURenderer!==!0&&this._updateDrawParameters(s,r,o)}};var Lo=class extends Vn{constructor(e=[],t=gs,n,s,r,o,a,l,c,h){super(e,t,n,s,r,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Do=class extends Vn{constructor(e,t,n,s,r,o,a,l,c){super(e,t,n,s,r,o,a,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var fs=class extends Vn{constructor(e,t,n=xi,s,r,o,a=Ht,l=Ht,c,h=Xi,p=1){if(h!==Xi&&h!==Ji)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:e,height:t,depth:p};super(d,s,r,o,a,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Hr(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},No=class extends fs{constructor(e,t=xi,n=gs,s,r,o=Ht,a=Ht,l,c=Xi){let h={width:e,height:e,depth:1},p=[h,h,h,h,h,h];super(e,e,t,n,s,r,o,a,l,c),this.image=p,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},Fo=class extends Vn{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},Xr=class i extends pn{constructor(e=1,t=1,n=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:s,heightSegments:r,depthSegments:o};let a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);let l=[],c=[],h=[],p=[],d=0,u=0;g("z","y","x",-1,-1,n,t,e,o,r,0),g("z","y","x",1,-1,n,t,-e,o,r,1),g("x","z","y",1,1,e,n,t,s,o,2),g("x","z","y",1,-1,e,n,-t,s,o,3),g("x","y","z",1,-1,e,t,n,s,r,4),g("x","y","z",-1,-1,e,t,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new kn(c,3)),this.setAttribute("normal",new kn(h,3)),this.setAttribute("uv",new kn(p,2));function g(x,m,f,y,_,b,S,M,v,w,E){let C=b/v,R=S/w,I=b/2,P=S/2,L=M/2,F=v+1,H=w+1,B=0,Y=0,G=new X;for(let N=0;N<H;N++){let O=N*R-P;for(let z=0;z<F;z++){let ee=z*C-I;G[x]=ee*y,G[m]=O*_,G[f]=L,c.push(G.x,G.y,G.z),G[x]=0,G[m]=0,G[f]=M>0?1:-1,h.push(G.x,G.y,G.z),p.push(z/v),p.push(1-N/w),B+=1}}for(let N=0;N<w;N++)for(let O=0;O<v;O++){let z=d+O+F*N,ee=d+O+F*(N+1),U=d+(O+1)+F*(N+1),q=d+(O+1)+F*N;l.push(z,ee,q),l.push(ee,U,q),Y+=6}a.addGroup(u,Y,E),u+=Y,d+=B}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};var Uo=class i extends pn{constructor(e=[new We(0,-.5),new We(.5,0),new We(0,.5)],t=12,n=0,s=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:n,phiLength:s},t=Math.floor(t),s=ft(s,0,Math.PI*2);let r=[],o=[],a=[],l=[],c=[],h=1/t,p=new X,d=new We,u=new X,g=new X,x=new X,m=0,f=0;for(let y=0;y<=e.length-1;y++)switch(y){case 0:m=e[y+1].x-e[y].x,f=e[y+1].y-e[y].y,u.x=f*1,u.y=-m,u.z=f*0,x.copy(u),u.normalize(),l.push(u.x,u.y,u.z);break;case e.length-1:x.normalize(),l.push(x.x,x.y,x.z);break;default:m=e[y+1].x-e[y].x,f=e[y+1].y-e[y].y,u.x=f*1,u.y=-m,u.z=f*0,g.copy(u),u.x+=x.x,u.y+=x.y,u.z+=x.z,u.normalize(),l.push(u.x,u.y,u.z),x.copy(g)}for(let y=0;y<=t;y++){let _=n+y*h*s,b=Math.sin(_),S=Math.cos(_);for(let M=0;M<=e.length-1;M++){p.x=e[M].x*b,p.y=e[M].y,p.z=e[M].x*S,o.push(p.x,p.y,p.z),d.x=y/t,d.y=M/(e.length-1),a.push(d.x,d.y);let v=l[3*M+0]*b,w=l[3*M+1],E=l[3*M+0]*S;c.push(v,w,E)}}for(let y=0;y<t;y++)for(let _=0;_<e.length-1;_++){let b=_+y*e.length,S=b,M=b+e.length,v=b+e.length+1,w=b+1;r.push(S,M,w),r.push(v,w,M)}this.setIndex(r),this.setAttribute("position",new kn(o,3)),this.setAttribute("uv",new kn(a,2)),this.setAttribute("normal",new kn(c,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.points,e.segments,e.phiStart,e.phiLength)}};var ps=class i extends pn{constructor(e=1,t=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:s};let r=e/2,o=t/2,a=Math.floor(n),l=Math.floor(s),c=a+1,h=l+1,p=e/a,d=t/l,u=[],g=[],x=[],m=[];for(let f=0;f<h;f++){let y=f*d-o;for(let _=0;_<c;_++){let b=_*p-r;g.push(b,-y,0),x.push(0,0,1),m.push(_/a),m.push(1-f/l)}}for(let f=0;f<l;f++)for(let y=0;y<a;y++){let _=y+c*f,b=y+c*(f+1),S=y+1+c*(f+1),M=y+1+c*f;u.push(_,b,M),u.push(b,S,M)}this.setIndex(u),this.setAttribute("position",new kn(g,3)),this.setAttribute("normal",new kn(x,3)),this.setAttribute("uv",new kn(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.widthSegments,e.heightSegments)}};function ur(i){let e={};for(let t in i){e[t]={};for(let n in i[t]){let s=i[t][n];if(yf(s))s.isRenderTargetTexture?(Je("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=s.clone();else if(Array.isArray(s))if(yf(s[0])){let r=[];for(let o=0,a=s.length;o<a;o++)r[o]=s[o].clone();e[t][n]=r}else e[t][n]=s.slice();else e[t][n]=s}}return e}function Rn(i){let e={};for(let t=0;t<i.length;t++){let n=ur(i[t]);for(let s in n)e[s]=n[s]}return e}function yf(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function Mg(i){let e=[];for(let t=0;t<i.length;t++)e.push(i[t].clone());return e}function Pu(i){let e=i.getRenderTarget();return e===null?i.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:dt.workingColorSpace}var l0={clone:ur,merge:Rn},Sg=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,wg=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,It=class extends Fs{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Sg,this.fragmentShader=wg,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=ur(e.uniforms),this.uniformsGroups=Mg(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.linewidth=e.linewidth,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let s in this.uniforms){let o=this.uniforms[s].value;o&&o.isTexture?t.uniforms[s]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[s]={type:"m4",value:o.toArray()}:t.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let s=e.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=t[s.value]||null;break;case"c":this.uniforms[n].value=new it().setHex(s.value);break;case"v2":this.uniforms[n].value=new We().fromArray(s.value);break;case"v3":this.uniforms[n].value=new X().fromArray(s.value);break;case"v4":this.uniforms[n].value=new mt().fromArray(s.value);break;case"m3":this.uniforms[n].value=new Ke().fromArray(s.value);break;case"m4":this.uniforms[n].value=new Tt().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let n in e.extensions)this.extensions[n]=e.extensions[n];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Pl=class extends It{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var Oo=class extends Fs{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new it(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new it(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Rc,this.normalScale=new We(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new us,this.combine=ql,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Il=class extends Fs{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=$f,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},Ll=class extends Fs{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Ur(i,e){return!i||i.constructor===e?i:typeof e.BYTES_PER_ELEMENT=="number"?new e(i):Array.prototype.slice.call(i)}function cl(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}var Us=class{constructor(e,t,n,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,s=t[n],r=t[n-1];n:{e:{let o;t:{i:if(!(e<s)){for(let a=n+2;;){if(s===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(r=s,s=t[++n],e<s)break e}o=t.length;break t}if(!(e>=r)){let a=t[1];e<a&&(n=2,r=a);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=t[--n-1],e>=r)break e}o=n,n=0;break t}break n}for(;n<o;){let a=n+o>>>1;e<t[a]?o=a:n=a+1}if(s=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=e*s;for(let o=0;o!==s;++o)t[o]=n[r+o];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Dl=class extends Us{constructor(e,t,n,s){super(e,t,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Kh,endingEnd:Kh}}intervalChanged_(e,t,n){let s=this.parameterPositions,r=e-2,o=e+1,a=s[r],l=s[o];if(a===void 0)switch(this.getSettings_().endingStart){case jh:r=e,a=2*t-n;break;case Qh:r=s.length-2,a=t+s[r]-s[r+1];break;default:r=e,a=n}if(l===void 0)switch(this.getSettings_().endingEnd){case jh:o=e,l=2*n-t;break;case Qh:o=1,l=n+s[1]-s[0];break;default:o=e-1,l=t}let c=(n-t)*.5,h=this.valueSize;this._weightPrev=c/(t-a),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=o*h}interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this._offsetPrev,p=this._offsetNext,d=this._weightPrev,u=this._weightNext,g=(n-t)/(s-t),x=g*g,m=x*g,f=-d*m+2*d*x-d*g,y=(1+d)*m+(-1.5-2*d)*x+(-.5+d)*g+1,_=(-1-u)*m+(1.5+u)*x+.5*g,b=u*m-u*x;for(let S=0;S!==a;++S)r[S]=f*o[h+S]+y*o[c+S]+_*o[l+S]+b*o[p+S];return r}},Nl=class extends Us{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=(n-t)/(s-t),p=1-h;for(let d=0;d!==a;++d)r[d]=o[c+d]*p+o[l+d]*h;return r}},Fl=class extends Us{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e){return this.copySampleValue_(e-1)}},Ul=class extends Us{interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this.inTangents,p=this.outTangents;if(!h||!p){let g=(n-t)/(s-t),x=1-g;for(let m=0;m!==a;++m)r[m]=o[c+m]*x+o[l+m]*g;return r}let d=a*2,u=e-1;for(let g=0;g!==a;++g){let x=o[c+g],m=o[l+g],f=u*d+g*2,y=p[f],_=p[f+1],b=e*d+g*2,S=h[b],M=h[b+1],v=Tg(n,t,y,S,s);r[g]=c0(v,x,_,M,m)}return r}};function c0(i,e,t,n,s){let r=1-i;return r*r*r*e+3*r*r*i*t+3*r*i*i*n+i*i*i*s}function Ag(i,e,t,n,s){let r=1-i;return 3*r*r*(t-e)+6*r*i*(n-t)+3*i*i*(s-n)}function Tg(i,e,t,n,s){let r=(i-e)/(s-e);for(let o=0;o<8;o++){let a=c0(r,e,t,n,s)-i;if(Math.abs(a)<1e-10)break;let l=Ag(r,e,t,n,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-a/l))}return r}var ti=class{constructor(e,t,n,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Ur(t,this.TimeBufferType),this.values=Ur(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Ur(e.times,Array),values:Ur(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(n.interpolation=s),cl(e.settings)&&(n.settings={inTangents:Ur(e.settings.inTangents,Array),outTangents:Ur(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Fl(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Nl(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Dl(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Ul(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Mo:t=this.InterpolantFactoryMethodDiscrete;break;case Sl:t=this.InterpolantFactoryMethodLinear;break;case fl:t=this.InterpolantFactoryMethodSmooth;break;case Jh:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Je("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Mo;case this.InterpolantFactoryMethodLinear:return Sl;case this.InterpolantFactoryMethodSmooth:return fl;case this.InterpolantFactoryMethodBezier:return Jh}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]+=e;cl(this.settings)&&(bf(this.settings.inTangents,e),bf(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]*=e;cl(this.settings)&&(Mf(this.settings.inTangents,e),Mf(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,s=n.length,r=0,o=s-1;for(;r!==s&&n[r]<e;)++r;for(;o!==-1&&n[o]>t;)--o;if(++o,r!==0||o!==s){r>=o&&(o=Math.max(o,1),r=o-1);let a=this.getValueSize();this.times=n.slice(r,o),this.values=this.values.slice(r*a,o*a)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(Ye("KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,s=this.values,r=n.length;r===0&&(Ye("KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==r;a++){let l=n[a];if(typeof l=="number"&&isNaN(l)){Ye("KeyframeTrack: Time is not a valid number.",this,a,l),e=!1;break}if(o!==null&&o>l){Ye("KeyframeTrack: Out of order keys.",this,a,l,o),e=!1;break}o=l}if(s!==void 0&&Xm(s))for(let a=0,l=s.length;a!==l;++a){let c=s[a];if(isNaN(c)){Ye("KeyframeTrack: Value is not a valid number.",this,a,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===fl,r=e.length-1,o=1;for(let a=1;a<r;++a){let l=!1,c=e[a],h=e[a+1];if(c!==h&&(a!==1||c!==e[0]))if(s)l=!0;else{let p=a*n,d=p-n,u=p+n;for(let g=0;g!==n;++g){let x=t[p+g];if(x!==t[d+g]||x!==t[u+g]){l=!0;break}}}if(l){if(a!==o){e[o]=e[a];let p=a*n,d=o*n;for(let u=0;u!==n;++u)t[d+u]=t[p+u]}++o}}if(r>0){e[o]=e[r];for(let a=r*n,l=o*n,c=0;c!==n;++c)t[l+c]=t[a+c];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=t.slice(0,o*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,s=new n(this.name,e,t);return s.createInterpolant=this.createInterpolant,cl(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function bf(i,e){for(let t=0,n=i.length;t!==n;t+=2)i[t]+=e}function Mf(i,e){for(let t=0,n=i.length;t!==n;t+=2)i[t]*=e}ti.prototype.ValueTypeName="";ti.prototype.TimeBufferType=Float32Array;ti.prototype.ValueBufferType=Float32Array;ti.prototype.DefaultInterpolation=Sl;var Os=class extends ti{constructor(e,t,n){super(e,t,n)}};Os.prototype.ValueTypeName="bool";Os.prototype.ValueBufferType=Array;Os.prototype.DefaultInterpolation=Mo;Os.prototype.InterpolantFactoryMethodLinear=void 0;Os.prototype.InterpolantFactoryMethodSmooth=void 0;var Ol=class extends ti{constructor(e,t,n,s){super(e,t,n,s)}};Ol.prototype.ValueTypeName="color";var Bl=class extends ti{constructor(e,t,n,s){super(e,t,n,s)}};Bl.prototype.ValueTypeName="number";var kl=class extends Us{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=(n-t)/(s-t),c=e*a;for(let h=c+a;c!==h;c+=4)Yi.slerpFlat(r,0,o,c-a,o,c,l);return r}},Bo=class extends ti{constructor(e,t,n,s){super(e,t,n,s)}InterpolantFactoryMethodLinear(e){return new kl(this.times,this.values,this.getValueSize(),e)}};Bo.prototype.ValueTypeName="quaternion";Bo.prototype.InterpolantFactoryMethodSmooth=void 0;var Bs=class extends ti{constructor(e,t,n){super(e,t,n)}};Bs.prototype.ValueTypeName="string";Bs.prototype.ValueBufferType=Array;Bs.prototype.DefaultInterpolation=Mo;Bs.prototype.InterpolantFactoryMethodLinear=void 0;Bs.prototype.InterpolantFactoryMethodSmooth=void 0;var zl=class extends ti{constructor(e,t,n,s){super(e,t,n,s)}};zl.prototype.ValueTypeName="vector";var Vl=class{constructor(e,t,n){let s=this,r=!1,o=0,a=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(h){a++,r===!1&&s.onStart!==void 0&&s.onStart(h,o,a),r=!0},this.itemEnd=function(h){o++,s.onProgress!==void 0&&s.onProgress(h,o,a),o===a&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,p){return c.push(h,p),this},this.removeHandler=function(h){let p=c.indexOf(h);return p!==-1&&c.splice(p,2),this},this.getHandler=function(h){for(let p=0,d=c.length;p<d;p+=2){let u=c[p],g=c[p+1];if(u.global&&(u.lastIndex=0),u.test(h))return g}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},h0=new Vl,Gl=class{constructor(e){this.manager=e!==void 0?e:h0,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(s,r){n.load(e,s,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};Gl.DEFAULT_MATERIAL_NAME="__DEFAULT";var ko=class extends qn{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new it(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},zo=class extends ko{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(qn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new it(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},Zh=new Tt,Sf=new X,wf=new X,Hl=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new We(512,512),this.mapType=Yn,this.map=null,this.mapPass=null,this.matrix=new Tt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new ds,this._frameExtents=new We(1,1),this._viewportCount=1,this._viewports=[new mt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;Sf.setFromMatrixPosition(e.matrixWorld),t.position.copy(Sf),wf.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(wf),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,s){Zh.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(Zh,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,o=s?s.z/r.x:1,a=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;e.coordinateSystem===Vr||e.reversedDepth?t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,1,0,0,0,0,1):t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,.5,.5,0,0,0,1),t.multiply(Zh)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this.filterNode=e.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.autoUpdate=this.autoUpdate,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},hl=new X,ul=new Yi,Vi=new X,Vo=class extends qn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Tt,this.projectionMatrix=new Tt,this.projectionMatrixInverse=new Tt,this.coordinateSystem=mi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(hl,ul,Vi),Vi.x===1&&Vi.y===1&&Vi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(hl,ul,Vi.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){let s=super.updateWorldMatrix(e,t,n);return this.matrixWorld.decompose(hl,ul,Vi),Vi.x===1&&Vi.y===1&&Vi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(hl,ul,Vi.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},Ds=new X,Af=new We,Tf=new We,gn=class extends Vo{constructor(e=50,t=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=wl*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(wh*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return wl*2*Math.atan(Math.tan(wh*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Ds.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Ds.x,Ds.y).multiplyScalar(-e/Ds.z),Ds.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Ds.x,Ds.y).multiplyScalar(-e/Ds.z)}getViewSize(e,t){return this.getViewBounds(e,Af,Tf),t.subVectors(Tf,Af)}setViewOffset(e,t,n,s,r,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(wh*.5*this.fov)/this.zoom,n=2*t,s=this.aspect*n,r=-.5*s,o=this.view;if(this.view!==null&&this.view.enabled){let l=o.fullWidth,c=o.fullHeight;r+=o.offsetX*s/l,t-=o.offsetY*n/c,s*=o.width/l,n*=o.height/c}let a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}};var Go=class extends Vo{constructor(e=-1,t=1,n=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-e,o=n+e,a=s+t,l=s-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,o=r+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},tu=class extends Hl{constructor(){super(new Go(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Ho=class extends ko{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(qn.DEFAULT_UP),this.updateMatrix(),this.target=new qn,this.shadow=new tu}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var ms=class extends pn{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}};var Or=-90,Br=1,qr=class extends qn{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new gn(Or,Br,e,t);s.layers=this.layers,this.add(s);let r=new gn(Or,Br,e,t);r.layers=this.layers,this.add(r);let o=new gn(Or,Br,e,t);o.layers=this.layers,this.add(o);let a=new gn(Or,Br,e,t);a.layers=this.layers,this.add(a);let l=new gn(Or,Br,e,t);l.layers=this.layers,this.add(l);let c=new gn(Or,Br,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,s,r,o,a,l]=t;for(let c of t)this.remove(c);if(e===mi)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===Vr)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,o,a,l,c,h]=this.children,p=e.getRenderTarget(),d=e.getActiveCubeFace(),u=e.getActiveMipmapLevel(),g=e.xr.enabled;e.xr.enabled=!1;let x=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let m=!1;e.isWebGLRenderer===!0?m=e.state.buffers.depth.getReversed():m=e.reversedDepthBuffer,e.setRenderTarget(n,0,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(n,1,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,2,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,3,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(n,4,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=x,e.setRenderTarget(n,5,s),m&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(p,d,u),e.xr.enabled=g,n.texture.needsPMREMUpdate=!0}},Wl=class extends gn{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}};var Iu="\\[\\]\\.:\\/",Eg=new RegExp("["+Iu+"]","g"),Lu="[^"+Iu+"]",Cg="[^"+Iu.replace("\\.","")+"]",Rg=/((?:WC+[\/:])*)/.source.replace("WC",Lu),Pg=/(WCOD+)?/.source.replace("WCOD",Cg),Ig=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Lu),Lg=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Lu),Dg=new RegExp("^"+Rg+Pg+Ig+Lg+"$"),Ng=["material","materials","bones","map"],dl=["__proto__","constructor","prototype"],nu=class{constructor(e,t,n){let s=n||Gt.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,s)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},Gt=class i{constructor(e,t,n){this.path=t,this.parsedPath=n||i.parseTrackName(t),this.node=i.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new i.Composite(e,t,n):new i(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Eg,"")}static parseTrackName(e){let t=Dg.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);Ng.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let o=0;o<r.length;o++){let a=r[o];if(a.name===t||a.uuid===t)return a;let l=n(a.children);if(l)return l}return null},s=n(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)e[t++]=n[s]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,s=t.propertyName,r=t.propertyIndex;if(e||(e=i.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){Je("PropertyBinding: No target node found for track: "+this.path+".");return}if(dl.includes(n)||dl.includes(t.objectIndex)||dl.includes(s)||dl.includes(r)){Ye("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let c=t.objectIndex;switch(n){case"materials":if(!e.material){Ye("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){Ye("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){Ye("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){Ye("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){Ye("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){Ye("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(c!==void 0){if(e[c]===void 0){Ye("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let o=e[s];if(o===void 0){let c=t.nodeName;Ye("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?a=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){Ye("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){Ye("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}if(o[r]===void 0){Ye("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",e);return}l=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=r}else o.fromArray!==void 0&&o.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(l=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Gt.Composite=nu;Gt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Gt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Gt.prototype.GetterByBindingType=[Gt.prototype._getValue_direct,Gt.prototype._getValue_array,Gt.prototype._getValue_arrayElement,Gt.prototype._getValue_toArray];Gt.prototype.SetterByBindingTypeAndVersioning=[[Gt.prototype._setValue_direct,Gt.prototype._setValue_direct_setNeedsUpdate,Gt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Gt.prototype._setValue_array,Gt.prototype._setValue_array_setNeedsUpdate,Gt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Gt.prototype._setValue_arrayElement,Gt.prototype._setValue_arrayElement_setNeedsUpdate,Gt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Gt.prototype._setValue_fromArray,Gt.prototype._setValue_fromArray_setNeedsUpdate,Gt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var BM=new Float32Array(1);var Bu=class Bu{constructor(e,t,n,s){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,s)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,s){let r=this.elements;return r[0]=e,r[2]=t,r[1]=n,r[3]=s,this}};Bu.prototype.isMatrix2=!0;var iu=Bu;function Du(i,e,t,n){let s=Fg(n);switch(t){case bu:return i*e;case Su:return i*e/s.components*s.byteLength;case Zo:return i*e/s.components*s.byteLength;case zs:return i*e*2/s.components*s.byteLength;case Kl:return i*e*2/s.components*s.byteLength;case Mu:return i*e*3/s.components*s.byteLength;case Jt:return i*e*4/s.components*s.byteLength;case jl:return i*e*4/s.components*s.byteLength;case Jo:case Ko:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case jo:case Qo:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case ec:case nc:return Math.max(i,16)*Math.max(e,8)/4;case Ql:case tc:return Math.max(i,8)*Math.max(e,8)/2;case ic:case sc:case oc:case ac:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case rc:case ea:case lc:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case cc:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case hc:return Math.floor((i+4)/5)*Math.floor((e+3)/4)*16;case uc:return Math.floor((i+4)/5)*Math.floor((e+4)/5)*16;case dc:return Math.floor((i+5)/6)*Math.floor((e+4)/5)*16;case fc:return Math.floor((i+5)/6)*Math.floor((e+5)/6)*16;case pc:return Math.floor((i+7)/8)*Math.floor((e+4)/5)*16;case mc:return Math.floor((i+7)/8)*Math.floor((e+5)/6)*16;case gc:return Math.floor((i+7)/8)*Math.floor((e+7)/8)*16;case xc:return Math.floor((i+9)/10)*Math.floor((e+4)/5)*16;case vc:return Math.floor((i+9)/10)*Math.floor((e+5)/6)*16;case _c:return Math.floor((i+9)/10)*Math.floor((e+7)/8)*16;case yc:return Math.floor((i+9)/10)*Math.floor((e+9)/10)*16;case bc:return Math.floor((i+11)/12)*Math.floor((e+9)/10)*16;case Mc:return Math.floor((i+11)/12)*Math.floor((e+11)/12)*16;case Sc:case wc:case Ac:return Math.ceil(i/4)*Math.ceil(e/4)*16;case Tc:case Ec:return Math.ceil(i/4)*Math.ceil(e/4)*8;case ta:case Cc:return Math.ceil(i/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function Fg(i){switch(i){case Yn:case xu:return{byteLength:1,components:1};case Jr:case vu:case Pi:return{byteLength:2,components:1};case Zl:case Jl:return{byteLength:2,components:4};case xi:case $l:case Cn:return{byteLength:4,components:1};case _u:case yu:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Je("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function L0(){let i=null,e=!1,t=null,n=null;function s(r,o){n=i.requestAnimationFrame(s),t(r,o)}return{start:function(){e!==!0&&t!==null&&i!==null&&(n=i.requestAnimationFrame(s),e=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){i=r}}}function Og(i){let e=new WeakMap;function t(l,c){let h=l.array,p=l.usage,d=h.byteLength,u=i.createBuffer();i.bindBuffer(c,u),i.bufferData(c,h,p),l.onUploadCallback();let g;if(h instanceof Float32Array)g=i.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)g=i.HALF_FLOAT;else if(h instanceof Uint16Array)g=i.UNSIGNED_SHORT;else if(h instanceof Int16Array)g=i.SHORT;else if(h instanceof Uint32Array)g=i.UNSIGNED_INT;else if(h instanceof Int32Array)g=i.INT;else if(h instanceof Int8Array)g=i.BYTE;else if(h instanceof Uint8Array)g=i.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)g=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:u,type:g,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:d}}function n(l,c,h){let p=c.array,d=c.updateRanges;if(i.bindBuffer(h,l),d.length===0)i.bufferSubData(h,0,p);else{d.sort(s);let u=0;for(let g=1;g<d.length;g++){let x=d[u],m=d[g];m.start<=x.start+x.count+1?x.count=Math.max(x.count,m.start+m.count-x.start):(++u,d[u]=m)}d.length=u+1;for(let g=0,x=d.length;g<x;g++){let m=d[g];i.bufferSubData(h,m.start*p.BYTES_PER_ELEMENT,p,m.start,m.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),e.get(l)}function o(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=e.get(l);c&&(i.deleteBuffer(c.buffer),e.delete(l))}function a(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let p=e.get(l);(!p||p.version<l.version)&&e.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=e.get(l);if(h===void 0)e.set(l,t(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(h.buffer,l,c),h.version=l.version}}return{get:r,remove:o,update:a}}var Bg=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,kg=`#ifdef USE_ALPHAHASH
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
#endif`,zg=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Vg=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Gg=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Hg=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Wg=`#ifdef USE_AOMAP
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
#endif`,Xg=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,qg=`#ifdef USE_BATCHING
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
#endif`,Yg=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,$g=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Zg=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Jg=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,Kg=`#ifdef USE_IRIDESCENCE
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
#endif`,jg=`#ifdef USE_BUMPMAP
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
#endif`,Qg=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,e1=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,t1=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,n1=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,i1=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,s1=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,r1=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,o1=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,a1=`#define PI 3.141592653589793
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
} // validated`,l1=`vec3 transformedNormal = objectNormal;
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
#endif`,c1=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,h1=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,u1=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,d1=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,f1="gl_FragColor = linearToOutputTexel( gl_FragColor );",p1=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,m1=`#ifdef USE_ENVMAP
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
#endif`,g1=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,x1=`#ifdef USE_ENVMAP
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
#endif`,v1=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,_1=`#ifdef USE_ENVMAP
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
#endif`,y1=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,b1=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,M1=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,S1=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,w1=`#ifdef USE_GRADIENTMAP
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
}`,A1=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,T1=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,E1=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,C1=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,R1=`#ifdef USE_ANISOTROPY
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
#endif`,P1=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,I1=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,L1=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,D1=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,N1=`PhysicalMaterial material;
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
#endif`,F1=`uniform sampler2D dfgLUT;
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
}`,U1=`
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
#endif`,O1=`#if defined( RE_IndirectDiffuse )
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
#endif`,B1=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,k1=`#if NUM_LIGHT_PROBE_GRIDS > 0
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
#endif`,z1=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,V1=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,G1=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,H1=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,W1=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,X1=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,q1=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,Y1=`#if defined( USE_POINTS_UV )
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
#endif`,$1=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Z1=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,J1=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,K1=`#if defined( USE_MORPHCOLORS )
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
#endif`,j1=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Q1=`#ifdef USE_MORPHTARGETS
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
#endif`,ex=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,tx=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,nx=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,ix=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,sx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,rx=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,ox=`#ifdef USE_NORMALMAP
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
#endif`,ax=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,lx=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,cx=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,hx=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,ux=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,dx=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,fx=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,px=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,mx=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,gx=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,xx=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,vx=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,_x=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,yx=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,bx=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,Mx=`float getShadowMask() {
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
}`,Sx=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,wx=`#ifdef USE_SKINNING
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
#endif`,Ax=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Tx=`#ifdef USE_SKINNING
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
#endif`,Ex=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Cx=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Rx=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Px=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,Ix=`#ifdef USE_TRANSMISSION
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
#endif`,Lx=`#ifdef USE_TRANSMISSION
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
#endif`,Dx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Nx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Fx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,Ux=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Ox=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Bx=`uniform sampler2D t2D;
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
}`,kx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,zx=`uniform float backgroundBlurriness;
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
}`,Vx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Gx=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Hx=`#include <common>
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
}`,Wx=`#if DEPTH_PACKING == 3200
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
}`,Xx=`#define DISTANCE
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
}`,qx=`#define DISTANCE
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
}`,Yx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,$x=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Zx=`uniform float scale;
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
}`,Jx=`uniform vec3 diffuse;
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
}`,Kx=`#include <common>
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
}`,jx=`uniform vec3 diffuse;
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
}`,Qx=`#define LAMBERT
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
}`,ev=`#define LAMBERT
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
}`,tv=`#define MATCAP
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
}`,nv=`#define MATCAP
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
}`,iv=`#define NORMAL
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
}`,sv=`#define NORMAL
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
}`,rv=`#define PHONG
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
}`,ov=`#define PHONG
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
}`,av=`#define STANDARD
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
}`,lv=`#define STANDARD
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
}`,cv=`#define TOON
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
}`,hv=`#define TOON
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
}`,uv=`uniform float size;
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
}`,dv=`uniform vec3 diffuse;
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
}`,fv=`#include <common>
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
}`,pv=`uniform vec3 color;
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
}`,mv=`uniform float rotation;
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
}`,gv=`uniform vec3 diffuse;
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
}`,at={alphahash_fragment:Bg,alphahash_pars_fragment:kg,alphamap_fragment:zg,alphamap_pars_fragment:Vg,alphatest_fragment:Gg,alphatest_pars_fragment:Hg,aomap_fragment:Wg,aomap_pars_fragment:Xg,batching_pars_vertex:qg,batching_vertex:Yg,begin_vertex:$g,beginnormal_vertex:Zg,bsdfs:Jg,iridescence_fragment:Kg,bumpmap_pars_fragment:jg,clipping_planes_fragment:Qg,clipping_planes_pars_fragment:e1,clipping_planes_pars_vertex:t1,clipping_planes_vertex:n1,color_fragment:i1,color_pars_fragment:s1,color_pars_vertex:r1,color_vertex:o1,common:a1,defaultnormal_vertex:l1,displacementmap_pars_vertex:c1,displacementmap_vertex:h1,emissivemap_fragment:u1,emissivemap_pars_fragment:d1,colorspace_fragment:f1,colorspace_pars_fragment:p1,envmap_fragment:m1,envmap_common_pars_fragment:g1,envmap_pars_fragment:x1,envmap_pars_vertex:v1,envmap_physical_pars_fragment:R1,envmap_vertex:_1,fog_vertex:y1,fog_pars_vertex:b1,fog_fragment:M1,fog_pars_fragment:S1,gradientmap_pars_fragment:w1,lightmap_pars_fragment:A1,lights_lambert_fragment:T1,lights_lambert_pars_fragment:E1,lights_pars_begin:C1,lights_toon_fragment:P1,lights_toon_pars_fragment:I1,lights_phong_fragment:L1,lights_phong_pars_fragment:D1,lights_physical_fragment:N1,lights_physical_pars_fragment:F1,lights_fragment_begin:U1,lights_fragment_maps:O1,lights_fragment_end:B1,lightprobes_pars_fragment:k1,logdepthbuf_fragment:z1,logdepthbuf_pars_fragment:V1,logdepthbuf_pars_vertex:G1,logdepthbuf_vertex:H1,map_fragment:W1,map_pars_fragment:X1,map_particle_fragment:q1,map_particle_pars_fragment:Y1,metalnessmap_fragment:$1,metalnessmap_pars_fragment:Z1,morphinstance_vertex:J1,morphcolor_vertex:K1,morphnormal_vertex:j1,morphtarget_pars_vertex:Q1,morphtarget_vertex:ex,normal_fragment_begin:tx,normal_fragment_maps:nx,normal_pars_fragment:ix,normal_pars_vertex:sx,normal_vertex:rx,normalmap_pars_fragment:ox,clearcoat_normal_fragment_begin:ax,clearcoat_normal_fragment_maps:lx,clearcoat_pars_fragment:cx,iridescence_pars_fragment:hx,opaque_fragment:ux,packing:dx,premultiplied_alpha_fragment:fx,project_vertex:px,dithering_fragment:mx,dithering_pars_fragment:gx,roughnessmap_fragment:xx,roughnessmap_pars_fragment:vx,shadowmap_pars_fragment:_x,shadowmap_pars_vertex:yx,shadowmap_vertex:bx,shadowmask_pars_fragment:Mx,skinbase_vertex:Sx,skinning_pars_vertex:wx,skinning_vertex:Ax,skinnormal_vertex:Tx,specularmap_fragment:Ex,specularmap_pars_fragment:Cx,tonemapping_fragment:Rx,tonemapping_pars_fragment:Px,transmission_fragment:Ix,transmission_pars_fragment:Lx,uv_pars_fragment:Dx,uv_pars_vertex:Nx,uv_vertex:Fx,worldpos_vertex:Ux,background_vert:Ox,background_frag:Bx,backgroundCube_vert:kx,backgroundCube_frag:zx,cube_vert:Vx,cube_frag:Gx,depth_vert:Hx,depth_frag:Wx,distance_vert:Xx,distance_frag:qx,equirect_vert:Yx,equirect_frag:$x,linedashed_vert:Zx,linedashed_frag:Jx,meshbasic_vert:Kx,meshbasic_frag:jx,meshlambert_vert:Qx,meshlambert_frag:ev,meshmatcap_vert:tv,meshmatcap_frag:nv,meshnormal_vert:iv,meshnormal_frag:sv,meshphong_vert:rv,meshphong_frag:ov,meshphysical_vert:av,meshphysical_frag:lv,meshtoon_vert:cv,meshtoon_frag:hv,points_vert:uv,points_frag:dv,shadow_vert:fv,shadow_frag:pv,sprite_vert:mv,sprite_frag:gv},ra=class extends ei{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},s=[n,n,n,n,n,n];this.texture=new Lo(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},s=new Xr(5,5,5),r=new It({name:"CubemapFromEquirect",uniforms:ur(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:Gn,blending:ar});r.uniforms.tEquirect.value=t;let o=new Kt(s,r),a=t.minFilter;return t.minFilter===Hn&&(t.minFilter=Wt),new qr(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,n=!0,s=!0){let r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,n,s);e.setRenderTarget(r)}},Dc=class{constructor(e,t){this._renderer=e,this._name=t,this._cubeCamera=new qr(1,10,null),this._boxMesh=new Kt(new Xr(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(e,t){let n;return e.mapping===gs||e.mapping===ks?(this._cubemapMaterial===null&&(this._cubemapMaterial=d0(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=u0(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=e,this.render(t,0,n),t}render(e,t,n){let s=this._boxMesh,r=this._cubeCamera;s.material=n,r.renderTarget=e,r.activeMipmapLevel=t;let o=e.width>>t;e.viewport.set(0,0,o,o),r.update(this._renderer,s),e.viewport.set(0,0,e.width,e.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=d0(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=u0(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function Nc(i,e,t){return new ra(i,{minFilter:Hn,generateMipmaps:e,type:Pi,colorSpace:So,depthBuffer:t})}function jr(i,e,t){return new It({name:i,uniforms:e,vertexShader:at.cube_vert,fragmentShader:t,side:Gn,blending:ar,depthTest:!1,depthWrite:!1})}function u0(i){return jr(i+"EquirectangularToCubemap",{envMap:{value:null}},`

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
	`)}function d0(i){return jr(i+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var xv=256,f0=256,vv=512,Vu=class{constructor(e){this._cubeMapGenerator=new Dc(e,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(e,t,n=null){let s=t*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,o=Math.min(Math.max(Pc(6/r),16),xv),a=Math.min(2*o,f0),l=2/a,c=2/o,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);n!==null&&n.width!==o&&(n.dispose(),n=null),n===null&&(n=Nc(o,!1,!1),n.texture.minFilter=Wt);let p=this._getSourceTarget(e);this._blurMaterial===null&&(this._blurMaterial=_v());let d=this._blurMaterial.uniforms;return d.envMap.value=p.texture,d.falloff.value=-.5/(h*h),d.level.value=Math.log2(p.width/a),d.sourceSize.value=a,d.radius.value=o>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(e){let t=e.image,s=e.mapping===gs||e.mapping===ks?t[0].width||t[0].image.width:t.width/8,r=Math.min(Math.max(Pc(s),f0),vv);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=Nc(r,!0,!1)),this._cubeMapGenerator.fromTexture(e,this._sourceTarget),this._sourceTarget}};function _v(){return jr("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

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
	`)}var Re={common:{diffuse:{value:new it(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ke},alphaMap:{value:null},alphaMapTransform:{value:new Ke},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ke}},envmap:{envMap:{value:null},envMapRotation:{value:new Ke},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ke}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ke}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ke},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ke},normalScale:{value:new We(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ke},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ke}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ke}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ke}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new it(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new it(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ke},alphaTest:{value:0},uvTransform:{value:new Ke}},sprite:{diffuse:{value:new it(16777215)},opacity:{value:1},center:{value:new We(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ke},alphaMap:{value:null},alphaMapTransform:{value:new Ke},alphaTest:{value:0}}},ji={basic:{uniforms:Rn([Re.common,Re.specularmap,Re.envmap,Re.aomap,Re.lightmap,Re.fog]),vertexShader:at.meshbasic_vert,fragmentShader:at.meshbasic_frag},lambert:{uniforms:Rn([Re.common,Re.specularmap,Re.envmap,Re.aomap,Re.lightmap,Re.emissivemap,Re.bumpmap,Re.normalmap,Re.displacementmap,Re.fog,Re.lights,{emissive:{value:new it(0)},envMapIntensity:{value:1}}]),vertexShader:at.meshlambert_vert,fragmentShader:at.meshlambert_frag},phong:{uniforms:Rn([Re.common,Re.specularmap,Re.envmap,Re.aomap,Re.lightmap,Re.emissivemap,Re.bumpmap,Re.normalmap,Re.displacementmap,Re.fog,Re.lights,{emissive:{value:new it(0)},specular:{value:new it(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:at.meshphong_vert,fragmentShader:at.meshphong_frag},standard:{uniforms:Rn([Re.common,Re.envmap,Re.aomap,Re.lightmap,Re.emissivemap,Re.bumpmap,Re.normalmap,Re.displacementmap,Re.roughnessmap,Re.metalnessmap,Re.fog,Re.lights,{emissive:{value:new it(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:at.meshphysical_vert,fragmentShader:at.meshphysical_frag},toon:{uniforms:Rn([Re.common,Re.aomap,Re.lightmap,Re.emissivemap,Re.bumpmap,Re.normalmap,Re.displacementmap,Re.gradientmap,Re.fog,Re.lights,{emissive:{value:new it(0)}}]),vertexShader:at.meshtoon_vert,fragmentShader:at.meshtoon_frag},matcap:{uniforms:Rn([Re.common,Re.bumpmap,Re.normalmap,Re.displacementmap,Re.fog,{matcap:{value:null}}]),vertexShader:at.meshmatcap_vert,fragmentShader:at.meshmatcap_frag},points:{uniforms:Rn([Re.points,Re.fog]),vertexShader:at.points_vert,fragmentShader:at.points_frag},dashed:{uniforms:Rn([Re.common,Re.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:at.linedashed_vert,fragmentShader:at.linedashed_frag},depth:{uniforms:Rn([Re.common,Re.displacementmap]),vertexShader:at.depth_vert,fragmentShader:at.depth_frag},normal:{uniforms:Rn([Re.common,Re.bumpmap,Re.normalmap,Re.displacementmap,{opacity:{value:1}}]),vertexShader:at.meshnormal_vert,fragmentShader:at.meshnormal_frag},sprite:{uniforms:Rn([Re.sprite,Re.fog]),vertexShader:at.sprite_vert,fragmentShader:at.sprite_frag},background:{uniforms:{uvTransform:{value:new Ke},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:at.background_vert,fragmentShader:at.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ke}},vertexShader:at.backgroundCube_vert,fragmentShader:at.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:at.cube_vert,fragmentShader:at.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:at.equirect_vert,fragmentShader:at.equirect_frag},distance:{uniforms:Rn([Re.common,Re.displacementmap,{referencePosition:{value:new X},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:at.distance_vert,fragmentShader:at.distance_frag},shadow:{uniforms:Rn([Re.lights,Re.fog,{color:{value:new it(0)},opacity:{value:1}}]),vertexShader:at.shadow_vert,fragmentShader:at.shadow_frag}};ji.physical={uniforms:Rn([ji.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ke},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ke},clearcoatNormalScale:{value:new We(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ke},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Ke},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ke},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ke},sheen:{value:0},sheenColor:{value:new it(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ke},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ke},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ke},transmissionSamplerSize:{value:new We},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ke},attenuationDistance:{value:0},attenuationColor:{value:new it(0)},specularColor:{value:new it(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ke},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ke},anisotropyVector:{value:new We},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ke}}]),vertexShader:at.meshphysical_vert,fragmentShader:at.meshphysical_frag};var Ic={r:0,b:0,g:0},yv=new Tt,D0=new Ke;D0.set(-1,0,0,0,1,0,0,0,1);function bv(i,e,t,n,s,r){let o=new it(0),a=s===!0?0:1,l,c,h=null,p=0,d=null,u=new WeakMap,g=null;function x(S){let M=S.isScene===!0?S.background:null;if(M&&M.isTexture){let v=M.mapping;(v===gs||v===ks||v===Yo||v===$o)&&S.backgroundBlurriness>0&&M.isPMREMTexture===!1?M=m(S):M=e.get(M)}return M}function m(S){let M=S.background,v=u.get(S);v===void 0&&(v={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){v.texture.removeEventListener("dispose",v.onTextureDispose),v.texture=null,v.renderTarget.dispose(),v.renderTarget=null}},u.set(S,v));let w=S.backgroundBlurriness;if(v.texture!==M||v.version!==M.pmremVersion||v.blurriness!==w){let E=M.image;if(!(E&&(M.isCubeTexture===!0?E.length===6&&E.includes(void 0)===!1:E.height>0)))return null;g===null&&(g=new Vu(i)),v.renderTarget=g.fromTexture(M,w,v.renderTarget),v.texture!==M&&(v.texture!==null&&v.texture.removeEventListener("dispose",v.onTextureDispose),M.addEventListener("dispose",v.onTextureDispose),v.texture=M),v.version=M.pmremVersion,v.blurriness=w}return v.renderTarget.texture}function f(S){let M=!1,v=x(S);v===null?_(o,a):v&&v.isColor&&(_(v,1),M=!0);let w=i.xr.getEnvironmentBlendMode();w==="additive"?t.buffers.color.setClear(0,0,0,1,r):w==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(i.autoClear||M)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function y(S,M){let v=x(M);v&&v.isCubeTexture?(c===void 0&&(c=new Kt(new Xr(1,1,1),new It({name:"BackgroundCubeMaterial",uniforms:ur(ji.backgroundCube.uniforms),vertexShader:ji.backgroundCube.vertexShader,fragmentShader:ji.backgroundCube.fragmentShader,side:Gn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(w,E,C){this.matrixWorld.copyPosition(C.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=v,c.material.uniforms.backgroundBlurriness.value=M.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(yv.makeRotationFromEuler(M.backgroundRotation)).transpose(),v.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(D0),c.material.toneMapped=dt.getTransfer(v.colorSpace)!==Et,(h!==v||p!==v.version||d!==i.toneMapping)&&(c.material.needsUpdate=!0,h=v,p=v.version,d=i.toneMapping),c.layers.enableAll(),S.unshift(c,c.geometry,c.material,0,0,null)):v&&v.isTexture&&(l===void 0&&(l=new Kt(new ps(2,2),new It({name:"BackgroundMaterial",uniforms:ur(ji.background.uniforms),vertexShader:ji.background.vertexShader,fragmentShader:ji.background.fragmentShader,side:xn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=v,l.material.uniforms.backgroundIntensity.value=M.backgroundIntensity,l.material.toneMapped=dt.getTransfer(v.colorSpace)!==Et,v.matrixAutoUpdate===!0&&v.updateMatrix(),l.material.uniforms.uvTransform.value.copy(v.matrix),(h!==v||p!==v.version||d!==i.toneMapping)&&(l.material.needsUpdate=!0,h=v,p=v.version,d=i.toneMapping),l.layers.enableAll(),S.unshift(l,l.geometry,l.material,0,0,null))}function _(S,M){S.getRGB(Ic,Pu(i)),t.buffers.color.setClear(Ic.r,Ic.g,Ic.b,M,r)}function b(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),u=new WeakMap,g!==null&&(g.dispose(),g=null)}return{getClearColor:function(){return o},setClearColor:function(S,M=1){o.set(S),a=M,_(o,a)},getClearAlpha:function(){return a},setClearAlpha:function(S){a=S,_(o,a)},render:f,addToRenderList:y,dispose:b}}function Mv(i,e){let t=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=d(null),r=s,o=!1;function a(R,I,P,L,F){let H=!1,B=p(R,L,P,I);r!==B&&(r=B,c(r.object)),H=u(R,L,P,F),H&&g(R,L,P,F),F!==null&&e.update(F,i.ELEMENT_ARRAY_BUFFER),(H||o)&&(o=!1,b(R,I,P,L),F!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(F).buffer))}function l(){return i.createVertexArray()}function c(R){return i.bindVertexArray(R)}function h(R){return i.deleteVertexArray(R)}function p(R,I,P,L){let F=L.wireframe===!0,H=n[I.id];H===void 0&&(H={},n[I.id]=H);let B=R.isInstancedMesh===!0?R.id:0,Y=H[B];Y===void 0&&(Y={},H[B]=Y);let G=Y[P.id];G===void 0&&(G={},Y[P.id]=G);let N=G[F];return N===void 0&&(N=d(l()),G[F]=N),N}function d(R){let I=[],P=[],L=[];for(let F=0;F<t;F++)I[F]=0,P[F]=0,L[F]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:I,enabledAttributes:P,attributeDivisors:L,object:R,attributes:{},index:null}}function u(R,I,P,L){let F=r.attributes,H=I.attributes,B=0,Y=P.getAttributes();for(let G in Y)if(Y[G].location>=0){let O=F[G],z=H[G];if(z===void 0&&(G==="instanceMatrix"&&R.instanceMatrix&&(z=R.instanceMatrix),G==="instanceColor"&&R.instanceColor&&(z=R.instanceColor)),O===void 0||O.attribute!==z||z&&O.data!==z.data)return!0;B++}return r.attributesNum!==B||r.index!==L}function g(R,I,P,L){let F={},H=I.attributes,B=0,Y=P.getAttributes();for(let G in Y)if(Y[G].location>=0){let O=H[G];O===void 0&&(G==="instanceMatrix"&&R.instanceMatrix&&(O=R.instanceMatrix),G==="instanceColor"&&R.instanceColor&&(O=R.instanceColor));let z={};z.attribute=O,O&&O.data&&(z.data=O.data),F[G]=z,B++}r.attributes=F,r.attributesNum=B,r.index=L}function x(){let R=r.newAttributes;for(let I=0,P=R.length;I<P;I++)R[I]=0}function m(R){f(R,0)}function f(R,I){let P=r.newAttributes,L=r.enabledAttributes,F=r.attributeDivisors;P[R]=1,L[R]===0&&(i.enableVertexAttribArray(R),L[R]=1),F[R]!==I&&(i.vertexAttribDivisor(R,I),F[R]=I)}function y(){let R=r.newAttributes,I=r.enabledAttributes;for(let P=0,L=I.length;P<L;P++)I[P]!==R[P]&&(i.disableVertexAttribArray(P),I[P]=0)}function _(R,I,P,L,F,H,B){B===!0?i.vertexAttribIPointer(R,I,P,F,H):i.vertexAttribPointer(R,I,P,L,F,H)}function b(R,I,P,L){x();let F=L.attributes,H=P.getAttributes(),B=I.defaultAttributeValues;for(let Y in H){let G=H[Y];if(G.location>=0){let N=F[Y];if(N===void 0&&(Y==="instanceMatrix"&&R.instanceMatrix&&(N=R.instanceMatrix),Y==="instanceColor"&&R.instanceColor&&(N=R.instanceColor)),N!==void 0){let O=N.normalized,z=N.itemSize,ee=e.get(N);if(ee===void 0)continue;let U=ee.buffer,q=ee.type,te=ee.bytesPerElement,ae=q===i.INT||q===i.UNSIGNED_INT||N.gpuType===$l;if(N.isInterleavedBufferAttribute){let ie=N.data,xe=ie.isInterleavedBuffer===!0?ie.stride:ie.itemSize,Qe=N.offset;if(ie.isInstancedInterleavedBuffer||ie.isInstancedBufferAttribute){for(let K=0;K<G.locationSize;K++)f(G.location+K,ie.meshPerAttribute);R.isInstancedMesh!==!0&&L._maxInstanceCount===void 0&&(L._maxInstanceCount=ie.meshPerAttribute*ie.count)}else for(let K=0;K<G.locationSize;K++)m(G.location+K);i.bindBuffer(i.ARRAY_BUFFER,U);for(let K=0;K<G.locationSize;K++)_(G.location+K,z/G.locationSize,q,O,xe*te,(Qe+z/G.locationSize*K)*te,ae)}else{if(N.isInstancedBufferAttribute){for(let ie=0;ie<G.locationSize;ie++)f(G.location+ie,N.meshPerAttribute);R.isInstancedMesh!==!0&&L._maxInstanceCount===void 0&&(L._maxInstanceCount=N.meshPerAttribute*N.count)}else for(let ie=0;ie<G.locationSize;ie++)m(G.location+ie);i.bindBuffer(i.ARRAY_BUFFER,U);for(let ie=0;ie<G.locationSize;ie++)_(G.location+ie,z/G.locationSize,q,O,z*te,z/G.locationSize*ie*te,ae)}}else if(B!==void 0){let O=B[Y];if(O!==void 0)switch(O.length){case 2:i.vertexAttrib2fv(G.location,O);break;case 3:i.vertexAttrib3fv(G.location,O);break;case 4:i.vertexAttrib4fv(G.location,O);break;default:i.vertexAttrib1fv(G.location,O)}}}}y()}function S(){E();for(let R in n){let I=n[R];for(let P in I){let L=I[P];for(let F in L){let H=L[F];for(let B in H)h(H[B].object),delete H[B];delete L[F]}}delete n[R]}}function M(R){if(n[R.id]===void 0)return;let I=n[R.id];for(let P in I){let L=I[P];for(let F in L){let H=L[F];for(let B in H)h(H[B].object),delete H[B];delete L[F]}}delete n[R.id]}function v(R){for(let I in n){let P=n[I];for(let L in P){let F=P[L];if(F[R.id]===void 0)continue;let H=F[R.id];for(let B in H)h(H[B].object),delete H[B];delete F[R.id]}}}function w(R){for(let I in n){let P=n[I],L=R.isInstancedMesh===!0?R.id:0,F=P[L];if(F!==void 0){for(let H in F){let B=F[H];for(let Y in B)h(B[Y].object),delete B[Y];delete F[H]}delete P[L],Object.keys(P).length===0&&delete n[I]}}}function E(){C(),o=!0,r!==s&&(r=s,c(r.object))}function C(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:E,resetDefaultState:C,dispose:S,releaseStatesOfGeometry:M,releaseStatesOfObject:w,releaseStatesOfProgram:v,initAttributes:x,enableAttribute:m,disableUnusedAttributes:y}}function Sv(i,e,t){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),t.update(c,n,1)}function o(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),t.update(c,n,h))}function a(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let d=0;for(let u=0;u<h;u++)d+=c[u];t.update(d,n,1)}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a}function wv(i,e,t,n){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let v=e.get("EXT_texture_filter_anisotropic");s=i.getParameter(v.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(v){return!(v!==Jt&&n.convert(v)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(v){let w=v===Pi&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(v!==Yn&&v!==Cn&&!w&&n.convert(v)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(v){if(v==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";v="mediump"}return v==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(Je("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let p=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),d=t.logarithmicDepthBuffer===!0&&p===!1;t.reversedDepthBuffer===!0&&p===!1&&Je("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&p===!0&&Je("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let u=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),g=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=i.getParameter(i.MAX_TEXTURE_SIZE),m=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),f=i.getParameter(i.MAX_VERTEX_ATTRIBS),y=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),_=i.getParameter(i.MAX_VARYING_VECTORS),b=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),S=i.getParameter(i.MAX_SAMPLES),M=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:p,maxTextures:u,maxVertexTextures:g,maxTextureSize:x,maxCubemapSize:m,maxAttributes:f,maxVertexUniforms:y,maxVaryings:_,maxFragmentUniforms:b,maxSamples:S,samples:M}}function Av(i){let e=this,t=null,n=0,s=!1,r=!1,o=new Ri,a=new Ke,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(p,d){let u=p.length!==0||d||n!==0||s;return s=d,n=p.length,u},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(p,d){t=h(p,d,0)},this.setState=function(p,d,u){let g=p.clippingPlanes,x=p.clipIntersection,m=p.clipShadows,f=i.get(p);if(!s||g===null||g.length===0||r&&!m)r?h(null):c();else{let y=r?0:n,_=y*4,b=f.clippingState||null;l.value=b,b=h(g,d,_,u);for(let S=0;S!==_;++S)b[S]=t[S];f.clippingState=b,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=y}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(p,d,u,g){let x=p!==null?p.length:0,m=null;if(x!==0){if(m=l.value,g!==!0||m===null){let f=u+x*4,y=d.matrixWorldInverse;a.getNormalMatrix(y),(m===null||m.length<f)&&(m=new Float32Array(f));for(let _=0,b=u;_!==x;++_,b+=4)o.copy(p[_]).applyMatrix4(y,a),o.normal.toArray(m,b),m[b+3]=o.constant}l.value=m,l.needsUpdate=!0}return e.numPlanes=x,e.numIntersection=0,m}}var p0=256,Tv=3,Ev=20,N0=256,F0=16,Cv=3,Rv=new X,Pv=new it,Fc=class i{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Dc(e,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,s=100,r={}){let{size:o=256,position:a=Rv}=r,l=this._renderer;this._setSize(o);let c=this._allocateTarget(),h=this._getSourceTarget(!0);t>0&&(h.texture.mipmapsAutoUpdate=!1);let p=l.autoClear,d=l.autoClearColor,u=l.autoClearDepth,g=l.autoClearStencil,x=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,x===null&&(e.background=l.getClearColor(Pv));let m=new qr(n,s,h);return m.position.copy(a),m.update(l,e),l.autoClear=p,l.autoClearColor=d,l.autoClearDepth=u,l.autoClearStencil=g,e.background=x,t>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(p0,Pc(e))}_fromTexture(e,t){e.mapping===gs||e.mapping===ks?this._setSize(e.image.length===0?p0:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._cubeMapGenerator.fromTexture(e,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=Nc(e,!1,!1),n=Math.log2(e)-Tv;for(let s=0;s<=n;s++)t.texture.mipmaps.push({width:e>>s,height:e>>s});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=Nc(t,!0,e)),this._sourceTarget}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=Iv(),this._integrationMaterial=Lv());let t=this._cubeSize,n=e.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/F0);for(let o=0;o<=n;o++){let a=i.lodToRoughness(o,n);if(o>n-Cv)r.roughness.value=a,this._cubeMapGenerator.render(e,o,this._integrationMaterial);else{let l=a>0?Math.log2(t)+.5*Math.log2(6/(N0*Math.pow(a,4)))+.5:0;s.roughness.value=a,s.lodBias.value=l,this._cubeMapGenerator.render(e,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=Dv());let n=this._blurMaterial,s=n.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(e,0,n),s.envMap.value=e.texture,this._cubeMapGenerator.render(r,0,n)}};function Iv(){return jr("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${N0}u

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
	`)}function Lv(){return jr("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:F0}},`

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
	`)}function Dv(){return jr("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Ev}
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
	`)}function Nv(i){let e=new WeakMap,t=new WeakMap,n=null;function s(d,u=!1){return d==null?null:u?o(d):r(d)}function r(d){if(d&&d.isTexture){let u=d.mapping;if(u===Yo||u===$o)if(e.has(d)){let g=e.get(d).texture;return a(g,d.mapping)}else{let g=d.image;if(g&&g.height>0){let x=new ra(g.height);return x.fromEquirectangularTexture(i,d),e.set(d,x),d.addEventListener("dispose",c),a(x.texture,d.mapping)}else return null}}return d}function o(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let u=d.mapping,g=u===Yo||u===$o,x=u===gs||u===ks;if(g||x){let m=t.get(d),f=m!==void 0?m.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==f)return n===null&&(n=new Fc(i)),m=g?n.fromEquirectangular(d,m):n.fromCubemap(d,m),m.texture.pmremVersion=d.pmremVersion,t.set(d,m),m.texture;if(m!==void 0)return m.texture;{let y=d.image;return g&&y&&y.height>0||x&&y&&l(y)?(n===null&&(n=new Fc(i)),m=g?n.fromEquirectangular(d):n.fromCubemap(d),m.texture.pmremVersion=d.pmremVersion,t.set(d,m),d.addEventListener("dispose",h),m.texture):null}}}return d}function a(d,u){return u===Yo?d.mapping=gs:u===$o&&(d.mapping=ks),d}function l(d){let u=0,g=6;for(let x=0;x<g;x++)d[x]!==void 0&&u++;return u===g}function c(d){let u=d.target;u.removeEventListener("dispose",c);let g=e.get(u);g!==void 0&&(e.delete(u),g.dispose())}function h(d){let u=d.target;u.removeEventListener("dispose",h);let g=t.get(u);g!==void 0&&(t.delete(u),g.dispose())}function p(){e=new WeakMap,t=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:p}}function Fv(i){let e={};function t(n){if(e[n]!==void 0)return e[n];let s=i.getExtension(n);return e[n]=s,s}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let s=t(n);return s===null&&Hi("WebGLRenderer: "+n+" extension not supported."),s}}}function Uv(i,e,t,n){let s={},r=new WeakMap,o=new FinalizationRegistry(g=>delete s[g]);function a(g){l(g.target)}function l(g){g.index!==null&&e.remove(g.index);for(let m in g.attributes)e.remove(g.attributes[m]);g.removeEventListener("dispose",a),delete s[g.id],o.unregister(g);let x=r.get(g);x&&(e.remove(x),r.delete(g)),n.releaseStatesOfGeometry(g),g.isInstancedBufferGeometry===!0&&delete g._maxInstanceCount,t.memory.geometries--}function c(g,x){return s[x.id]!==void 0||(x.addEventListener("dispose",a),s[x.id]=new WeakRef(x),o.register(x,x.id,x),t.memory.geometries++),x}function h(g){let x=g.attributes;for(let m in x)e.update(x[m],i.ARRAY_BUFFER)}function p(g){let x=g.index,m=g.attributes.position,f=0;if(m===void 0)return;let y=x!==null?x.count:m.count-1,_=m.count>=65535?Ro:Co,b=new _(Math.ceil(y/3)*6,1),S=b.array;if(x!==null){let v=x.array;f=x.version;for(let w=0,E=0;w<y;w+=3){let C=v[w+0],R=v[w+1],I=v[w+2];S[E++]=C,S[E++]=R,S[E++]=R,S[E++]=I,S[E++]=I,S[E++]=C}}else{f=m.version;for(let v=0,w=0;v<y;v+=3){let E=v+0,C=v+1,R=v+2;S[w++]=E,S[w++]=C,S[w++]=C,S[w++]=R,S[w++]=R,S[w++]=E}}b.version=f;let M=r.get(g);M&&e.remove(M),r.set(g,b)}function d(g){let x=r.get(g);if(x){let m=g.index;m!==null&&x.version<m.version&&p(g)}else p(g);return r.get(g)}function u(){for(let g in s){let x=s[g].deref();x!==void 0&&l(x)}}return{get:c,update:h,getWireframeAttribute:d,dispose:u}}function Ov(i,e,t){let n;function s(p){n=p}let r,o;function a(p){r=p.type,o=p.bytesPerElement}function l(p,d){i.drawElements(n,d,r,p*o),t.update(d,n,1)}function c(p,d,u){u!==0&&(i.drawElementsInstanced(n,d,r,p*o,u),t.update(d,n,u))}function h(p,d,u){if(u===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,d,0,r,p,0,u);let x=0;for(let m=0;m<u;m++)x+=d[m];t.update(x,n,1)}this.setMode=s,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Bv(i){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,o,a){switch(t.calls++,o){case i.TRIANGLES:t.triangles+=a*(r/3);break;case i.LINES:t.lines+=a*(r/2);break;case i.LINE_STRIP:t.lines+=a*(r-1);break;case i.LINE_LOOP:t.lines+=a*r;break;case i.POINTS:t.points+=a*r;break;default:Ye("WebGLInfo: Unknown draw mode:",o);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:n}}function kv(i,e,t){let n=new WeakMap,s=new mt;function r(o,a,l){let c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,p=h!==void 0?h.length:0,d=n.get(a);if(d===void 0||d.count!==p){let E=function(){v.dispose(),n.delete(a),a.removeEventListener("dispose",E)};d!==void 0&&d.texture.dispose();let u=a.morphAttributes.position!==void 0,g=a.morphAttributes.normal!==void 0,x=a.morphAttributes.color!==void 0,m=a.morphAttributes.position||[],f=a.morphAttributes.normal||[],y=a.morphAttributes.color||[],_=0;u===!0&&(_=1),g===!0&&(_=2),x===!0&&(_=3);let b=a.attributes.position.count*_,S=1;b>e.maxTextureSize&&(S=Math.ceil(b/e.maxTextureSize),b=e.maxTextureSize);let M=new Float32Array(b*S*4*p),v=new sr(M,b,S,p);v.type=Cn,v.needsUpdate=!0;let w=_*4;for(let C=0;C<p;C++){let R=m[C],I=f[C],P=y[C],L=b*S*4*C;for(let F=0;F<R.count;F++){let H=F*w;u===!0&&(s.fromBufferAttribute(R,F),M[L+H+0]=s.x,M[L+H+1]=s.y,M[L+H+2]=s.z,M[L+H+3]=0),g===!0&&(s.fromBufferAttribute(I,F),M[L+H+4]=s.x,M[L+H+5]=s.y,M[L+H+6]=s.z,M[L+H+7]=0),x===!0&&(s.fromBufferAttribute(P,F),M[L+H+8]=s.x,M[L+H+9]=s.y,M[L+H+10]=s.z,M[L+H+11]=P.itemSize===4?s.w:1)}}d={count:p,texture:v,size:new We(b,S)},n.set(a,d),a.addEventListener("dispose",E)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",o.morphTexture,t);else{let u=0;for(let x=0;x<c.length;x++)u+=c[x];let g=a.morphTargetsRelative?1:1-u;l.getUniforms().setValue(i,"morphTargetBaseInfluence",g),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}return{update:r}}function zv(i,e,t,n,s){let r=new WeakMap;function o(c){let h=s.render.frame,p=c.geometry,d=e.get(c,p);if(r.get(d)!==h&&(e.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let u=c.skeleton;r.get(u)!==h&&(u.update(),r.set(u,h))}return d}function a(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:o,dispose:a}}var Vv={[lu]:"LINEAR_TONE_MAPPING",[cu]:"REINHARD_TONE_MAPPING",[hu]:"CINEON_TONE_MAPPING",[uu]:"ACES_FILMIC_TONE_MAPPING",[fu]:"AGX_TONE_MAPPING",[pu]:"NEUTRAL_TONE_MAPPING",[du]:"CUSTOM_TONE_MAPPING"};function Gv(i,e,t,n,s,r){let o=new ei(e,t,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),a=null,l=null,c=null,h=new pn;h.setAttribute("position",new kn([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new kn([0,2,0,0,2,0],2));let p=new Pl({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),d=new Kt(h,p),u=new Go(-1,1,1,-1,0,1),g=null,x=null,m=!1,f,y=null,_=[],b=!1,S=performance.now();this.setSize=function(M,v){o.setSize(M,v),a!==null&&a.setSize(M,v),l!==null&&l.setSize(M,v);for(let w=0;w<_.length;w++){let E=_[w];E.setSize&&E.setSize(M,v)}},this.setEffects=function(M){_=M,b=_.length>0&&_[0].isRenderPass===!0;let v=o.width,w=o.height;_.length>0&&a===null&&(a=new ei(v,w,{type:Pi,depthBuffer:!1,stencilBuffer:!1}),l=new ei(v,w,{type:Pi,depthBuffer:!1,stencilBuffer:!1}));let E=s===!0&&_.some(C=>C.needsDepthTexture===!0);E!==(o.depthTexture!==null)&&(E===!0&&c===null&&(c=new fs(v,w),r===!0&&(c.format=Ji,c.type=hr)),o.dispose(),o.depthTexture=E?c:null,o.resolveDepthBuffer=E,o.storeMultisampledDepthBuffer=E);for(let C=0;C<_.length;C++){let R=_[C];R.setSize&&R.setSize(v,w),E&&R.needsDepthTexture===!0&&R.setDepthTexture&&R.setDepthTexture(c)}},this.begin=function(M,v){if(m||M.toneMapping===Zi&&_.length===0)return!1;if(y=v,v!==null){let w=v.width,E=v.height;(o.width!==w||o.height!==E)&&this.setSize(w,E)}return b===!1&&M.setRenderTarget(o),f=M.toneMapping,M.toneMapping=Zi,!0},this.hasRenderPass=function(){return b},this.end=function(M){M.toneMapping=f,m=!0;let v=performance.now(),w=(v-S)/1e3;S=v;let E=o,C=a;for(let R=0;R<_.length;R++){let I=_[R];I.enabled!==!1&&(I.render(M,C,E,w),I.needsSwap!==!1&&(E=C,C=C===a?l:a))}if(g!==M.outputColorSpace||x!==M.toneMapping){g=M.outputColorSpace,x=M.toneMapping,p.defines={},dt.getTransfer(g)===Et&&(p.defines.SRGB_TRANSFER="");let R=Vv[x];R&&(p.defines[R]=""),p.needsUpdate=!0}p.uniforms.tDiffuse.value=E.texture,M.setRenderTarget(y),M.render(d,u),y=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){o.dispose(),a!==null&&a.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),p.dispose()}}var U0=new Vn,O0=new fs(1,1),B0=new No(1),k0=new sr,z0=new El,V0=new Lo,m0=[],g0=[],x0=new Float32Array(16),v0=new Float32Array(9),_0=new Float32Array(4);function Qr(i,e,t){let n=i[0];if(n<=0||n>0)return i;let s=e*t,r=m0[s];if(r===void 0&&(r=new Float32Array(s),m0[s]=r),e!==0){n.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=t,i[o].toArray(r,a)}return r}function cn(i,e){if(i.length!==e.length)return!1;for(let t=0,n=i.length;t<n;t++)if(i[t]!==e[t])return!1;return!0}function hn(i,e){for(let t=0,n=e.length;t<n;t++)i[t]=e[t]}function Uc(i,e){let t=g0[e];t===void 0&&(t=new Int32Array(e),g0[e]=t);for(let n=0;n!==e;++n)t[n]=i.allocateTextureUnit();return t}function Hv(i,e){let t=this.cache;t[0]!==e&&(i.uniform1f(this.addr,e),t[0]=e)}function Wv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(cn(t,e))return;i.uniform2fv(this.addr,e),hn(t,e)}}function Xv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(i.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(cn(t,e))return;i.uniform3fv(this.addr,e),hn(t,e)}}function qv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(cn(t,e))return;i.uniform4fv(this.addr,e),hn(t,e)}}function Yv(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(cn(t,e))return;i.uniformMatrix2fv(this.addr,!1,e),hn(t,e)}else{if(cn(t,n))return;_0.set(n),i.uniformMatrix2fv(this.addr,!1,_0),hn(t,n)}}function $v(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(cn(t,e))return;i.uniformMatrix3fv(this.addr,!1,e),hn(t,e)}else{if(cn(t,n))return;v0.set(n),i.uniformMatrix3fv(this.addr,!1,v0),hn(t,n)}}function Zv(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(cn(t,e))return;i.uniformMatrix4fv(this.addr,!1,e),hn(t,e)}else{if(cn(t,n))return;x0.set(n),i.uniformMatrix4fv(this.addr,!1,x0),hn(t,n)}}function Jv(i,e){let t=this.cache;e=Number(e),t[0]!==e&&(i.uniform1i(this.addr,e),t[0]=e)}function Kv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(cn(t,e))return;i.uniform2iv(this.addr,e),hn(t,e)}}function jv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(cn(t,e))return;i.uniform3iv(this.addr,e),hn(t,e)}}function Qv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(cn(t,e))return;i.uniform4iv(this.addr,e),hn(t,e)}}function e_(i,e){let t=this.cache;t[0]!==e&&(i.uniform1ui(this.addr,e),t[0]=e)}function t_(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(cn(t,e))return;i.uniform2uiv(this.addr,e),hn(t,e)}}function n_(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(cn(t,e))return;i.uniform3uiv(this.addr,e),hn(t,e)}}function i_(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(cn(t,e))return;i.uniform4uiv(this.addr,e),hn(t,e)}}function Oc(i){return i.version===0&&(i.compareFunction=Tu,i.needsUpdate=!0),i}function s_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?r=Oc(O0):r=U0,t.setTexture2D(e||r,s)}function r_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture3D(e||z0,s)}function o_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_CUBE_SHADOW?r=Oc(B0):r=V0,t.setTextureCube(e||r,s)}function a_(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture2DArray(e||k0,s)}function l_(i){switch(i){case 5126:return Hv;case 35664:return Wv;case 35665:return Xv;case 35666:return qv;case 35674:return Yv;case 35675:return $v;case 35676:return Zv;case 5124:case 35670:return Jv;case 35667:case 35671:return Kv;case 35668:case 35672:return jv;case 35669:case 35673:return Qv;case 5125:return e_;case 36294:return t_;case 36295:return n_;case 36296:return i_;case 35678:case 36198:case 36298:case 36306:case 35682:return s_;case 35679:case 36299:case 36307:return r_;case 35680:case 36300:case 36308:case 36293:return o_;case 36289:case 36303:case 36311:case 36292:return a_}}function c_(i,e){i.uniform1fv(this.addr,e)}function h_(i,e){let t=Qr(e,this.size,2);i.uniform2fv(this.addr,t)}function u_(i,e){let t=Qr(e,this.size,3);i.uniform3fv(this.addr,t)}function d_(i,e){let t=Qr(e,this.size,4);i.uniform4fv(this.addr,t)}function f_(i,e){let t=Qr(e,this.size,4);i.uniformMatrix2fv(this.addr,!1,t)}function p_(i,e){let t=Qr(e,this.size,9);i.uniformMatrix3fv(this.addr,!1,t)}function m_(i,e){let t=Qr(e,this.size,16);i.uniformMatrix4fv(this.addr,!1,t)}function g_(i,e){i.uniform1iv(this.addr,e)}function x_(i,e){i.uniform2iv(this.addr,e)}function v_(i,e){i.uniform3iv(this.addr,e)}function __(i,e){i.uniform4iv(this.addr,e)}function y_(i,e){i.uniform1uiv(this.addr,e)}function b_(i,e){i.uniform2uiv(this.addr,e)}function M_(i,e){i.uniform3uiv(this.addr,e)}function S_(i,e){i.uniform4uiv(this.addr,e)}function w_(i,e,t){let n=this.cache,s=e.length,r=Uc(t,s);cn(n,r)||(i.uniform1iv(this.addr,r),hn(n,r));let o;this.type===i.SAMPLER_2D_SHADOW?o=Oc(O0):o=U0;for(let a=0;a!==s;++a)t.setTexture2D(e[a]||o,r[a])}function A_(i,e,t){let n=this.cache,s=e.length,r=Uc(t,s);cn(n,r)||(i.uniform1iv(this.addr,r),hn(n,r));for(let o=0;o!==s;++o)t.setTexture3D(e[o]||z0,r[o])}function T_(i,e,t){let n=this.cache,s=e.length,r=Uc(t,s);cn(n,r)||(i.uniform1iv(this.addr,r),hn(n,r));let o;this.type===i.SAMPLER_CUBE_SHADOW?o=Oc(B0):o=V0;for(let a=0;a!==s;++a)t.setTextureCube(e[a]||o,r[a])}function E_(i,e,t){let n=this.cache,s=e.length,r=Uc(t,s);cn(n,r)||(i.uniform1iv(this.addr,r),hn(n,r));for(let o=0;o!==s;++o)t.setTexture2DArray(e[o]||k0,r[o])}function C_(i){switch(i){case 5126:return c_;case 35664:return h_;case 35665:return u_;case 35666:return d_;case 35674:return f_;case 35675:return p_;case 35676:return m_;case 5124:case 35670:return g_;case 35667:case 35671:return x_;case 35668:case 35672:return v_;case 35669:case 35673:return __;case 5125:return y_;case 36294:return b_;case 36295:return M_;case 36296:return S_;case 35678:case 36198:case 36298:case 36306:case 35682:return w_;case 35679:case 36299:case 36307:return A_;case 35680:case 36300:case 36308:case 36293:return T_;case 36289:case 36303:case 36311:case 36292:return E_}}var Gu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=l_(t.type)}},Hu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=C_(t.type)}},Wu=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let s=this.seq;for(let r=0,o=s.length;r!==o;++r){let a=s[r];a.setValue(e,t[a.id],n)}}},ku=/(\w+)(\])?(\[|\.)?/g;function y0(i,e){i.seq.push(e),i.map[e.id]=e}function R_(i,e,t){let n=i.name,s=n.length;for(ku.lastIndex=0;;){let r=ku.exec(n),o=ku.lastIndex,a=r[1],l=r[2]==="]",c=r[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===s){y0(t,c===void 0?new Gu(a,i,e):new Hu(a,i,e));break}else{let p=t.map[a];p===void 0&&(p=new Wu(a),y0(t,p)),t=p}}}var Kr=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let o=0;o<n;++o){let a=e.getActiveUniform(t,o),l=e.getUniformLocation(t,a.name);R_(a,l,this)}let s=[],r=[];for(let o of this.seq)o.type===e.SAMPLER_2D_SHADOW||o.type===e.SAMPLER_CUBE_SHADOW||o.type===e.SAMPLER_2D_ARRAY_SHADOW?s.push(o):r.push(o);s.length>0&&(this.seq=s.concat(r))}setValue(e,t,n,s){let r=this.map[t];r!==void 0&&r.setValue(e,n,s)}setOptional(e,t,n){let s=t[n];s!==void 0&&this.setValue(e,n,s)}static upload(e,t,n,s){for(let r=0,o=t.length;r!==o;++r){let a=t[r],l=n[a.id];l.needsUpdate!==!1&&a.setValue(e,l.value,s)}}static seqWithValue(e,t){let n=[];for(let s=0,r=e.length;s!==r;++s){let o=e[s];o.id in t&&n.push(o)}return n}};function b0(i,e,t){let n=i.createShader(e);return i.shaderSource(n,t),i.compileShader(n),n}var P_=37297,I_=0;function L_(i,e){let t=i.split(`
`),n=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let o=s;o<r;o++){let a=o+1;n.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return n.join(`
`)}var M0=new Ke;function D_(i){dt._getMatrix(M0,dt.workingColorSpace,i);let e=`mat3( ${M0.elements.map(t=>t.toFixed(4))} )`;switch(dt.getTransfer(i)){case wo:return[e,"LinearTransferOETF"];case Et:return[e,"sRGBTransferOETF"];default:return Je("WebGLProgram: Unsupported color space: ",i),[e,"LinearTransferOETF"]}}function S0(i,e,t){let n=i.getShaderParameter(e,i.COMPILE_STATUS),r=(i.getShaderInfoLog(e)||"").trim();if(n&&r==="")return"";let o=/ERROR: 0:(\d+)/.exec(r);if(o){let a=parseInt(o[1]);return t.toUpperCase()+`

`+r+`

`+L_(i.getShaderSource(e),a)}else return r}function N_(i,e){let t=D_(e);return[`vec4 ${i}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var F_={[lu]:"Linear",[cu]:"Reinhard",[hu]:"Cineon",[uu]:"ACESFilmic",[fu]:"AgX",[pu]:"Neutral",[du]:"Custom"};function U_(i,e){let t=F_[e];return t===void 0?(Je("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var Lc=new X;function O_(){dt.getLuminanceCoefficients(Lc);let i=Lc.x.toFixed(4),e=Lc.y.toFixed(4),t=Lc.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function B_(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(sa).join(`
`)}function k_(i){let e=[];for(let t in i){let n=i[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function z_(i,e){let t={},n=i.getProgramParameter(e,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(e,s),o=r.name,a=1;r.type===i.FLOAT_MAT2&&(a=2),r.type===i.FLOAT_MAT3&&(a=3),r.type===i.FLOAT_MAT4&&(a=4),t[o]={type:r.type,location:i.getAttribLocation(e,o),locationSize:a}}return t}function sa(i){return i!==""}function w0(i,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function A0(i,e){return i.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var V_=/^[ \t]*#include +<([\w\d./]+)>/gm;function Xu(i){return i.replace(V_,G_)}function G_(i,e){let t=at[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return Xu(t)}var H_=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function T0(i){return i.replace(H_,W_)}function W_(i,e,t,n){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function E0(i){let e=`precision ${i.precision} float;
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
#define LOW_PRECISION`),e}var X_={[or]:"SHADOWMAP_TYPE_PCF",[Yr]:"SHADOWMAP_TYPE_VSM"};function q_(i){return X_[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var Y_={[ks]:"ENVMAP_MODE_REFRACTION"};function $_(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":Y_[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var Z_={[ql]:"ENVMAP_BLENDING_MULTIPLY",[Xf]:"ENVMAP_BLENDING_MIX",[qf]:"ENVMAP_BLENDING_ADD"};function J_(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":Z_[i.combine]||"ENVMAP_BLENDING_NONE"}function K_(i,e,t,n){let s=i.getContext(),r=t.defines,o=t.vertexShader,a=t.fragmentShader,l=q_(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=$_(t),p=J_(t),d=B_(t),u=k_(r),g=s.createProgram(),x,m,f=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(x=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u].filter(sa).join(`
`),x.length>0&&(x+=`
`),m=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u].filter(sa).join(`
`),m.length>0&&(m+=`
`)):(x=[E0(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(sa).join(`
`),m=[E0(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,u,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+p:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Zi?"#define TONE_MAPPING":"",t.toneMapping!==Zi?at.tonemapping_pars_fragment:"",t.toneMapping!==Zi?U_("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",at.colorspace_pars_fragment,N_("linearToOutputTexel",t.outputColorSpace),O_(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(sa).join(`
`)),o=Xu(o),o=w0(o,t),o=A0(o,t),a=Xu(a),a=w0(a,t),a=A0(a,t),o=T0(o),a=T0(a),t.isRawShaderMaterial!==!0&&(f=`#version 300 es
`,x=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,m=["#define varying in",t.glslVersion===Eu?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Eu?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let y=f+x+o,_=f+m+a,b=b0(s,s.VERTEX_SHADER,y),S=b0(s,s.FRAGMENT_SHADER,_);s.attachShader(g,b),s.attachShader(g,S),t.index0AttributeName!==void 0?s.bindAttribLocation(g,0,t.index0AttributeName):t.hasPositionAttribute===!0&&s.bindAttribLocation(g,0,"position"),s.linkProgram(g);function M(C){if(i.debug.checkShaderErrors){let R=s.getProgramInfoLog(g)||"",I=s.getShaderInfoLog(b)||"",P=s.getShaderInfoLog(S)||"",L=R.trim(),F=I.trim(),H=P.trim(),B=!0,Y=!0;if(s.getProgramParameter(g,s.LINK_STATUS)===!1)if(B=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,g,b,S);else{let G=S0(s,b,"vertex"),N=S0(s,S,"fragment");Ye("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(g,s.VALIDATE_STATUS)+`

Material Name: `+C.name+`
Material Type: `+C.type+`

Program Info Log: `+L+`
`+G+`
`+N)}else L!==""?Je("WebGLProgram: Program Info Log:",L):(F===""||H==="")&&(Y=!1);Y&&(C.diagnostics={runnable:B,programLog:L,vertexShader:{log:F,prefix:x},fragmentShader:{log:H,prefix:m}})}s.deleteShader(b),s.deleteShader(S),v=new Kr(s,g),w=z_(s,g)}let v;this.getUniforms=function(){return v===void 0&&M(this),v};let w;this.getAttributes=function(){return w===void 0&&M(this),w};let E=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return E===!1&&(E=s.getProgramParameter(g,P_)),E},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(g),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=I_++,this.cacheKey=e,this.usedTimes=1,this.program=g,this.vertexShader=b,this.fragmentShader=S,this}var j_=0,qu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let s=this._getShaderCacheForMaterial(e);return s.has(t)===!1&&(s.add(t),t.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new Yu(e),t.set(e,n)),n}},Yu=class{constructor(e){this.id=j_++,this.code=e,this.usedTimes=0}};function Q_(i){return i===zs||i===ea||i===ta}function ey(i,e,t,n,s,r){let o=new To,a=new qu,l=new Set,c=[],h=new Map,p=n.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function u(v){return l.add(v),v===0?"uv":`uv${v}`}function g(v,w,E,C,R,I){let P=C.fog,L=R.geometry,F=v.isMeshStandardMaterial||v.isMeshLambertMaterial||v.isMeshPhongMaterial?C.environment:null,H=v.isMeshStandardMaterial||v.isMeshLambertMaterial&&!v.envMap||v.isMeshPhongMaterial&&!v.envMap,B=e.get(v.envMap||F,H),Y=d[v.type],G=n.precision;v.precision!==null&&(G=n.getMaxPrecision(v.precision),G!==v.precision&&Je("WebGLProgram.getParameters:",v.precision,"not supported, using",G,"instead."));let N=L.morphAttributes.position||L.morphAttributes.normal||L.morphAttributes.color,O=N!==void 0?N.length:0,z=0;L.morphAttributes.position!==void 0&&(z=1),L.morphAttributes.normal!==void 0&&(z=2),L.morphAttributes.color!==void 0&&(z=3);let ee,U,q,te;if(Y){let Ce=ji[Y];ee=Ce.vertexShader,U=Ce.fragmentShader}else{ee=v.vertexShader,U=v.fragmentShader;let Ce=a.getVertexShaderStage(v),ot=a.getFragmentShaderStage(v);a.update(v,Ce,ot),q=Ce.id,te=ot.id}let ae=i.getRenderTarget(),ie=i.state.buffers.depth.getReversed(),xe=R.isInstancedMesh===!0,Qe=R.isBatchedMesh===!0,K=!!v.map,fe=!!v.matcap,ge=!!B,Pe=ge&&B.isPMREMTexture===!0,Rt=!!v.aoMap,gt=!!v.lightMap,Nn=!!v.bumpMap&&v.wireframe===!1,xt=!!v.normalMap,Fn=!!v.displacementMap,mn=!!v.emissiveMap,Jn=!!v.metalnessMap,ci=!!v.roughnessMap,hi=v.anisotropy>0,W=v.clearcoat>0,ui=v.diffuseRoughness>0,qt=v.dispersion>0,Yt=v.retroreflectivity>0,ye=v.iridescence>0,an=v.sheen>0,Xe=v.transmission>0,je=hi&&!!v.anisotropyMap,D=W&&!!v.clearcoatMap,A=W&&!!v.clearcoatNormalMap,$=W&&!!v.clearcoatRoughnessMap,he=ui&&!!v.diffuseRoughnessMap,oe=ye&&!!v.iridescenceMap,ve=ye&&!!v.iridescenceThicknessMap,be=an&&!!v.sheenColorMap,se=an&&!!v.sheenRoughnessMap,re=!!v.specularMap,_e=!!v.specularColorMap,De=!!v.specularIntensityMap,k=Xe&&!!v.transmissionMap,ne=Xe&&!!v.thicknessMap,ue=!!v.gradientMap,me=!!v.alphaMap,Ae=v.alphaTest>0,Ee=!!v.alphaHash,qe=!!v.extensions,de=Zi;v.toneMapped&&(ae===null||ae.isXRRenderTarget===!0)&&(de=i.toneMapping);let nt=Pe?B.isCompressedCubeTexture?B.image[0].mipmaps:B.mipmaps:null,ke={shaderID:Y,shaderType:v.type,shaderName:v.name,vertexShader:ee,fragmentShader:U,defines:v.defines,customVertexShaderID:q,customFragmentShaderID:te,isRawShaderMaterial:v.isRawShaderMaterial===!0,glslVersion:v.glslVersion,precision:G,batching:Qe,batchingColor:Qe&&R._colorsTexture!==null,instancing:xe,instancingColor:xe&&R.instanceColor!==null,instancingMorph:xe&&R.morphTexture!==null,outputColorSpace:ae===null?i.outputColorSpace:ae.isXRRenderTarget===!0?ae.texture.colorSpace:dt.workingColorSpace,alphaToCoverage:!!v.alphaToCoverage,map:K,matcap:fe,envMap:ge,envMapMode:ge&&B.mapping,envMapPMREM:Pe,envMapMaxLod:Pe?nt.length-1:null,envMapSize:Pe?nt[0].width:null,aoMap:Rt,lightMap:gt,bumpMap:Nn,normalMap:xt,displacementMap:Fn,emissiveMap:mn,normalMapObjectSpace:xt&&v.normalMapType===Zf,normalMapTangentSpace:xt&&v.normalMapType===Rc,packedNormalMap:xt&&v.normalMapType===Rc&&Q_(v.normalMap.format),metalnessMap:Jn,roughnessMap:ci,anisotropy:hi,anisotropyMap:je,clearcoat:W,clearcoatMap:D,clearcoatNormalMap:A,clearcoatRoughnessMap:$,diffuseRoughness:ui,diffuseRoughnessMap:he,dispersion:qt,retroreflection:Yt,iridescence:ye,iridescenceMap:oe,iridescenceThicknessMap:ve,sheen:an,sheenColorMap:be,sheenRoughnessMap:se,specularMap:re,specularColorMap:_e,specularIntensityMap:De,transmission:Xe,transmissionMap:k,thicknessMap:ne,gradientMap:ue,opaque:v.transparent===!1&&v.blending===$r&&v.alphaToCoverage===!1,alphaMap:me,alphaTest:Ae,alphaHash:Ee,combine:v.combine,mapUv:K&&u(v.map.channel),aoMapUv:Rt&&u(v.aoMap.channel),lightMapUv:gt&&u(v.lightMap.channel),bumpMapUv:Nn&&u(v.bumpMap.channel),normalMapUv:xt&&u(v.normalMap.channel),displacementMapUv:Fn&&u(v.displacementMap.channel),emissiveMapUv:mn&&u(v.emissiveMap.channel),metalnessMapUv:Jn&&u(v.metalnessMap.channel),roughnessMapUv:ci&&u(v.roughnessMap.channel),anisotropyMapUv:je&&u(v.anisotropyMap.channel),clearcoatMapUv:D&&u(v.clearcoatMap.channel),clearcoatNormalMapUv:A&&u(v.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:$&&u(v.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:he&&u(v.diffuseRoughnessMap.channel),iridescenceMapUv:oe&&u(v.iridescenceMap.channel),iridescenceThicknessMapUv:ve&&u(v.iridescenceThicknessMap.channel),sheenColorMapUv:be&&u(v.sheenColorMap.channel),sheenRoughnessMapUv:se&&u(v.sheenRoughnessMap.channel),specularMapUv:re&&u(v.specularMap.channel),specularColorMapUv:_e&&u(v.specularColorMap.channel),specularIntensityMapUv:De&&u(v.specularIntensityMap.channel),transmissionMapUv:k&&u(v.transmissionMap.channel),thicknessMapUv:ne&&u(v.thicknessMap.channel),alphaMapUv:me&&u(v.alphaMap.channel),vertexTangents:!!L.attributes.tangent&&(xt||hi),vertexNormals:!!L.attributes.normal,vertexColors:v.vertexColors,vertexAlphas:v.vertexColors===!0&&!!L.attributes.color&&L.attributes.color.itemSize===4,pointsUvs:R.isPoints===!0&&!!L.attributes.uv&&(K||me),fog:!!P,useFog:v.fog===!0,fogExp2:!!P&&P.isFogExp2,flatShading:v.wireframe===!1&&(v.flatShading===!0||L.attributes.normal===void 0&&xt===!1&&(v.isMeshLambertMaterial||v.isMeshPhongMaterial||v.isMeshStandardMaterial||v.isMeshPhysicalMaterial)),sizeAttenuation:v.sizeAttenuation===!0,logarithmicDepthBuffer:p,reversedDepthBuffer:ie,skinning:R.isSkinnedMesh===!0,hasPositionAttribute:L.attributes.position!==void 0,morphTargets:L.morphAttributes.position!==void 0,morphNormals:L.morphAttributes.normal!==void 0,morphColors:L.morphAttributes.color!==void 0,morphTargetsCount:O,morphTextureStride:z,numSunLights:w.sun.length,numDirLights:w.directional.length,numPointLights:w.point.length,numSpotLights:w.spot.length,numSpotLightMaps:w.spotLightMap.length,numRectAreaLights:w.rectArea.length,numHemiLights:w.hemi.length,numSunLightShadows:w.sunShadowMap.length,numDirLightShadows:w.directionalShadowMap.length,numPointLightShadows:w.pointShadowMap.length,numSpotLightShadows:w.spotShadowMap.length,numSpotLightShadowsWithMaps:w.numSpotLightShadowsWithMaps,numLightProbeGrids:I.filter(Ce=>Ce.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:v.dithering,shadowMapEnabled:i.shadowMap.enabled&&E.length>0,shadowMapType:i.shadowMap.type,toneMapping:de,decodeVideoTexture:K&&v.map.isVideoTexture===!0&&dt.getTransfer(v.map.colorSpace)===Et,decodeVideoTextureEmissive:mn&&v.emissiveMap.isVideoTexture===!0&&dt.getTransfer(v.emissiveMap.colorSpace)===Et,premultipliedAlpha:v.premultipliedAlpha,doubleSided:v.side===vn,flipSided:v.side===Gn,useDepthPacking:v.depthPacking>=0,depthPacking:v.depthPacking||0,index0AttributeName:v.index0AttributeName,extensionClipCullDistance:qe&&v.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(qe&&v.extensions.multiDraw===!0||Qe)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:v.customProgramCacheKey()};return ke.vertexUv1s=l.has(1),ke.vertexUv2s=l.has(2),ke.vertexUv3s=l.has(3),l.clear(),ke}function x(v){let w=[];if(v.shaderID?w.push(v.shaderID):(w.push(v.customVertexShaderID),w.push(v.customFragmentShaderID)),v.defines!==void 0)for(let E in v.defines)w.push(E),w.push(v.defines[E]);return v.isRawShaderMaterial===!1&&(m(w,v),f(w,v)),w.push(v.customProgramCacheKey),w.join()}function m(v,w){v.push(w.precision),v.push(w.outputColorSpace),v.push(w.envMapMode),v.push(w.envMapPMREM),v.push(w.envMapMaxLod),v.push(w.envMapSize),v.push(w.mapUv),v.push(w.alphaMapUv),v.push(w.lightMapUv),v.push(w.aoMapUv),v.push(w.bumpMapUv),v.push(w.normalMapUv),v.push(w.displacementMapUv),v.push(w.emissiveMapUv),v.push(w.metalnessMapUv),v.push(w.roughnessMapUv),v.push(w.anisotropyMapUv),v.push(w.clearcoatMapUv),v.push(w.clearcoatNormalMapUv),v.push(w.clearcoatRoughnessMapUv),v.push(w.diffuseRoughnessMapUv),v.push(w.iridescenceMapUv),v.push(w.iridescenceThicknessMapUv),v.push(w.sheenColorMapUv),v.push(w.sheenRoughnessMapUv),v.push(w.specularMapUv),v.push(w.specularColorMapUv),v.push(w.specularIntensityMapUv),v.push(w.transmissionMapUv),v.push(w.thicknessMapUv),v.push(w.combine),v.push(w.fogExp2),v.push(w.sizeAttenuation),v.push(w.morphTargetsCount),v.push(w.numSunLights),v.push(w.numDirLights),v.push(w.numPointLights),v.push(w.numSpotLights),v.push(w.numSpotLightMaps),v.push(w.numHemiLights),v.push(w.numRectAreaLights),v.push(w.numSunLightShadows),v.push(w.numDirLightShadows),v.push(w.numPointLightShadows),v.push(w.numSpotLightShadows),v.push(w.numSpotLightShadowsWithMaps),v.push(w.numLightProbeGrids),v.push(w.shadowMapType),v.push(w.toneMapping),v.push(w.numClippingPlanes),v.push(w.numClipIntersection),v.push(w.depthPacking)}function f(v,w){o.disableAll(),w.instancing&&o.enable(0),w.instancingColor&&o.enable(1),w.instancingMorph&&o.enable(2),w.matcap&&o.enable(3),w.envMap&&o.enable(4),w.normalMapObjectSpace&&o.enable(5),w.normalMapTangentSpace&&o.enable(6),w.clearcoat&&o.enable(7),w.iridescence&&o.enable(8),w.alphaTest&&o.enable(9),w.vertexColors&&o.enable(10),w.vertexAlphas&&o.enable(11),w.vertexUv1s&&o.enable(12),w.vertexUv2s&&o.enable(13),w.vertexUv3s&&o.enable(14),w.vertexTangents&&o.enable(15),w.anisotropy&&o.enable(16),w.alphaHash&&o.enable(17),w.batching&&o.enable(18),w.dispersion&&o.enable(19),w.retroreflection&&o.enable(24),w.diffuseRoughness&&o.enable(25),w.batchingColor&&o.enable(20),w.gradientMap&&o.enable(21),w.packedNormalMap&&o.enable(22),w.vertexNormals&&o.enable(23),v.push(o.mask),o.disableAll(),w.fog&&o.enable(0),w.useFog&&o.enable(1),w.flatShading&&o.enable(2),w.logarithmicDepthBuffer&&o.enable(3),w.reversedDepthBuffer&&o.enable(4),w.skinning&&o.enable(5),w.morphTargets&&o.enable(6),w.morphNormals&&o.enable(7),w.morphColors&&o.enable(8),w.premultipliedAlpha&&o.enable(9),w.shadowMapEnabled&&o.enable(10),w.doubleSided&&o.enable(11),w.flipSided&&o.enable(12),w.useDepthPacking&&o.enable(13),w.dithering&&o.enable(14),w.transmission&&o.enable(15),w.sheen&&o.enable(16),w.opaque&&o.enable(17),w.pointsUvs&&o.enable(18),w.decodeVideoTexture&&o.enable(19),w.decodeVideoTextureEmissive&&o.enable(20),w.alphaToCoverage&&o.enable(21),w.numLightProbeGrids>0&&o.enable(22),w.hasPositionAttribute&&o.enable(23),v.push(o.mask)}function y(v){let w=d[v.type],E;if(w){let C=ji[w];E=l0.clone(C.uniforms)}else E=v.uniforms;return E}function _(v,w){let E=h.get(w);return E!==void 0?++E.usedTimes:(E=new K_(i,w,v,s),c.push(E),h.set(w,E)),E}function b(v){if(--v.usedTimes===0){let w=c.indexOf(v);c[w]=c[c.length-1],c.pop(),h.delete(v.cacheKey),v.destroy()}}function S(v){a.remove(v)}function M(){a.dispose()}return{getParameters:g,getProgramCacheKey:x,getUniforms:y,acquireProgram:_,releaseProgram:b,releaseShaderCache:S,programs:c,dispose:M}}function ty(){let i=new WeakMap;function e(o){return i.has(o)}function t(o){let a=i.get(o);return a===void 0&&(a={},i.set(o,a)),a}function n(o){i.delete(o)}function s(o,a,l){i.get(o)[a]=l}function r(){i=new WeakMap}return{has:e,get:t,remove:n,update:s,dispose:r}}function ny(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.material.id!==e.material.id?i.material.id-e.material.id:i.materialVariant!==e.materialVariant?i.materialVariant-e.materialVariant:i.z!==e.z?i.z-e.z:i.id-e.id}function C0(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.z!==e.z?e.z-i.z:i.id-e.id}function R0(){let i=[],e=0,t=[],n=[],s=[];function r(){e=0,t.length=0,n.length=0,s.length=0}function o(d){let u=0;return d.isInstancedMesh&&(u+=2),d.isSkinnedMesh&&(u+=1),u}function a(d,u,g,x,m,f){let y=i[e];return y===void 0?(y={id:d.id,object:d,geometry:u,material:g,materialVariant:o(d),groupOrder:x,renderOrder:d.renderOrder,z:m,group:f},i[e]=y):(y.id=d.id,y.object=d,y.geometry=u,y.material=g,y.materialVariant=o(d),y.groupOrder=x,y.renderOrder=d.renderOrder,y.z=m,y.group=f),e++,y}function l(d,u,g,x,m,f,y){y.reversedDepth===!0&&(m=-m);let _=a(d,u,g,x,m,f);g.transmission>0?n.push(_):g.transparent===!0?s.push(_):t.push(_)}function c(d,u,g,x,m,f){let y=a(d,u,g,x,m,f);g.transmission>0?n.unshift(y):g.transparent===!0?s.unshift(y):t.unshift(y)}function h(d,u){t.length>1&&t.sort(d||ny),n.length>1&&n.sort(u||C0),s.length>1&&s.sort(u||C0)}function p(){for(let d=e,u=i.length;d<u;d++){let g=i[d];if(g.id===null)break;g.id=null,g.object=null,g.geometry=null,g.material=null,g.group=null}}return{opaque:t,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:p,sort:h}}function iy(){let i=new WeakMap;function e(n,s){let r=i.get(n),o;return r===void 0?(o=new R0,i.set(n,[o])):s>=r.length?(o=new R0,r.push(o)):o=r[s],o}function t(){i=new WeakMap}return{get:e,dispose:t}}function sy(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new X,color:new it};break;case"SpotLight":t={position:new X,direction:new X,color:new it,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new X,color:new it,distance:0,decay:0};break;case"HemisphereLight":t={direction:new X,skyColor:new it,groundColor:new it};break;case"RectAreaLight":t={color:new it,position:new X,halfWidth:new X,halfHeight:new X};break}return i[e.id]=t,t}}}function ry(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new We};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new We};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new We,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[e.id]=t,t}}}var oy=0;function ay(i,e){return(e.castShadow?2:0)-(i.castShadow?2:0)+(e.map?1:0)-(i.map?1:0)}function ly(i){let e=new sy,t=ry(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new X,r=new Tt,o=new Tt;function a(c){let h=0,p=0,d=0,u=0,g=0,x=0,m=0,f=0,y=0,_=0,b=0,S=0,M=0,v=0,w=0,E=0;c.sort(ay);for(let R=0,I=c.length;R<I;R++){let P=c[R],L=P.color,F=P.intensity,H=P.distance,B=null;if(P.shadow&&P.shadow.map&&(P.shadow.map.texture.format===zs?B=P.shadow.map.texture:B=P.shadow.map.depthTexture||P.shadow.map.texture),P.isAmbientLight)h+=L.r*F,p+=L.g*F,d+=L.b*F;else if(P.isSunLight){let Y=e.get(P);if(Y.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let G=P.shadow,N=t.get(P);N.shadowIntensity=G.intensity,N.shadowBias=G.bias,N.shadowNormalBias=G.normalBias,N.shadowRadius=G.radius,N.shadowMapSize.copy(G.mapSize).multiply(G.getFrameExtents()),n.sunShadow[g]=N,n.sunShadowMap[g]=B;let O=G.getViewportCount();for(let z=0;z<O;z++)n.sunShadowMatrix[x+z]=G.getMatrix(z),n.sunShadowCascade[x+z]=G._cascadeData[z];x+=O,g++}n.sun[u]=Y,u++}else if(P.isDirectionalLight){let Y=e.get(P);if(Y.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let G=P.shadow,N=t.get(P);N.shadowIntensity=G.intensity,N.shadowBias=G.bias,N.shadowNormalBias=G.normalBias,N.shadowRadius=G.radius,N.shadowMapSize=G.mapSize,n.directionalShadow[m]=N,n.directionalShadowMap[m]=B,n.directionalShadowMatrix[m]=P.shadow.matrix,S++}n.directional[m]=Y,m++}else if(P.isSpotLight){let Y=e.get(P);Y.position.setFromMatrixPosition(P.matrixWorld),Y.color.copy(L).multiplyScalar(F),Y.distance=H,Y.coneCos=Math.cos(P.angle),Y.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),Y.decay=P.decay,n.spot[y]=Y;let G=P.shadow;if(P.map&&(n.spotLightMap[w]=P.map,w++,G.updateMatrices(P),P.castShadow&&E++),n.spotLightMatrix[y]=G.matrix,P.castShadow){let N=t.get(P);N.shadowIntensity=G.intensity,N.shadowBias=G.bias,N.shadowNormalBias=G.normalBias,N.shadowRadius=G.radius,N.shadowMapSize=G.mapSize,n.spotShadow[y]=N,n.spotShadowMap[y]=B,v++}y++}else if(P.isRectAreaLight){let Y=e.get(P);Y.color.copy(L).multiplyScalar(F),Y.halfWidth.set(P.width*.5,0,0),Y.halfHeight.set(0,P.height*.5,0),n.rectArea[_]=Y,_++}else if(P.isPointLight){let Y=e.get(P);if(Y.color.copy(P.color).multiplyScalar(P.intensity),Y.distance=P.distance,Y.decay=P.decay,P.castShadow){let G=P.shadow,N=t.get(P);N.shadowIntensity=G.intensity,N.shadowBias=G.bias,N.shadowNormalBias=G.normalBias,N.shadowRadius=G.radius,N.shadowMapSize=G.mapSize,N.shadowCameraNear=G.camera.near,N.shadowCameraFar=G.camera.far,n.pointShadow[f]=N,n.pointShadowMap[f]=B,n.pointShadowMatrix[f]=P.shadow.matrix,M++}n.point[f]=Y,f++}else if(P.isHemisphereLight){let Y=e.get(P);Y.skyColor.copy(P.color).multiplyScalar(F),Y.groundColor.copy(P.groundColor).multiplyScalar(F),n.hemi[b]=Y,b++}}_>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=Re.LTC_FLOAT_1,n.rectAreaLTC2=Re.LTC_FLOAT_2):(n.rectAreaLTC1=Re.LTC_HALF_1,n.rectAreaLTC2=Re.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=p,n.ambient[2]=d;let C=n.hash;(C.sunLength!==u||C.directionalLength!==m||C.pointLength!==f||C.spotLength!==y||C.rectAreaLength!==_||C.hemiLength!==b||C.numSunShadows!==g||C.numDirectionalShadows!==S||C.numPointShadows!==M||C.numSpotShadows!==v||C.numSpotMaps!==w)&&(n.sun.length=u,n.directional.length=m,n.spot.length=y,n.rectArea.length=_,n.point.length=f,n.hemi.length=b,n.sunShadow.length=g,n.sunShadowMap.length=g,n.sunShadowMatrix.length=x,n.sunShadowCascade.length=x,n.directionalShadow.length=S,n.directionalShadowMap.length=S,n.directionalShadowMatrix.length=S,n.pointShadow.length=M,n.pointShadowMap.length=M,n.pointShadowMatrix.length=M,n.spotShadow.length=v,n.spotShadowMap.length=v,n.spotLightMatrix.length=v+w-E,n.spotLightMap.length=w,n.numSpotLightShadowsWithMaps=E,C.sunLength=u,C.directionalLength=m,C.pointLength=f,C.spotLength=y,C.rectAreaLength=_,C.hemiLength=b,C.numSunShadows=g,C.numDirectionalShadows=S,C.numPointShadows=M,C.numSpotShadows=v,C.numSpotMaps=w,n.version=oy++)}function l(c,h){let p=0,d=0,u=0,g=0,x=0,m=0,f=h.matrixWorldInverse;for(let y=0,_=c.length;y<_;y++){let b=c[y];if(b.isSunLight){let S=n.sun[p];S.direction.setFromMatrixPosition(b.matrixWorld),S.direction.transformDirection(f),p++}else if(b.isDirectionalLight){let S=n.directional[d];S.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(f),d++}else if(b.isSpotLight){let S=n.spot[g];S.position.setFromMatrixPosition(b.matrixWorld),S.position.applyMatrix4(f),S.direction.setFromMatrixPosition(b.matrixWorld),s.setFromMatrixPosition(b.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(f),g++}else if(b.isRectAreaLight){let S=n.rectArea[x];S.position.setFromMatrixPosition(b.matrixWorld),S.position.applyMatrix4(f),o.identity(),r.copy(b.matrixWorld),r.premultiply(f),o.extractRotation(r),S.halfWidth.set(b.width*.5,0,0),S.halfHeight.set(0,b.height*.5,0),S.halfWidth.applyMatrix4(o),S.halfHeight.applyMatrix4(o),x++}else if(b.isPointLight){let S=n.point[u];S.position.setFromMatrixPosition(b.matrixWorld),S.position.applyMatrix4(f),u++}else if(b.isHemisphereLight){let S=n.hemi[m];S.direction.setFromMatrixPosition(b.matrixWorld),S.direction.transformDirection(f),m++}}}return{setup:a,setupView:l,state:n}}function P0(i){let e=new ly(i),t=[],n=[],s=[];function r(p){h.camera=p,t.length=0,n.length=0,s.length=0}function o(p){p.isLightProbeGrid?s.push(p):t.push(p)}function a(p){n.push(p)}function l(){e.setup(t),s.sort((p,d)=>p.priority-d.priority||p.id-d.id)}function c(p){e.setupView(t,p)}let h={lightsArray:t,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:o,pushShadow:a}}function cy(i){let e=new WeakMap;function t(s,r=0){let o=e.get(s),a;return o===void 0?(a=new P0(i),e.set(s,[a])):r>=o.length?(a=new P0(i),o.push(a)):a=o[r],a}function n(){e=new WeakMap}return{get:t,dispose:n}}var hy=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,uy=`uniform sampler2D shadow_pass;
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
}`,dy=[new X(1,0,0),new X(-1,0,0),new X(0,1,0),new X(0,-1,0),new X(0,0,1),new X(0,0,-1)],fy=[new X(0,-1,0),new X(0,-1,0),new X(0,0,1),new X(0,0,-1),new X(0,-1,0),new X(0,-1,0)],I0=new Tt,ia=new X,zu=new X;function py(i,e,t){let n=new ds,s=new We,r=new We,o=new mt,a=new Il,l=new Ll,c={},h=t.maxTextureSize,p={[xn]:Gn,[Gn]:xn,[vn]:vn},d=new It({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new We},radius:{value:4}},vertexShader:hy,fragmentShader:uy}),u=d.clone();u.defines.HORIZONTAL_PASS=1;let g=new pn;g.setAttribute("position",new Ct(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new Kt(g,d),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=or;let f=this.type;this.render=function(M,v,w){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||M.length===0)return;this.type===Rf&&(Je("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=or);let E=i.getRenderTarget(),C=i.getActiveCubeFace(),R=i.getActiveMipmapLevel(),I=i.state;I.setBlending(ar),I.buffers.depth.getReversed()===!0?I.buffers.color.setClear(0,0,0,0):I.buffers.color.setClear(1,1,1,1),I.buffers.depth.setTest(!0),I.setScissorTest(!1);let P=f!==this.type;P&&v.traverse(function(L){L.material&&(Array.isArray(L.material)?L.material.forEach(F=>F.needsUpdate=!0):L.material.needsUpdate=!0)});for(let L=0,F=M.length;L<F;L++){let H=M[L],B=H.shadow;if(B===void 0){Je("WebGLShadowMap:",H,"has no shadow.");continue}if(B.autoUpdate===!1&&B.needsUpdate===!1)continue;s.copy(B.mapSize);let Y=B.getFrameExtents();s.multiply(Y),r.copy(B.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/Y.x),s.x=r.x*Y.x,B.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/Y.y),s.y=r.y*Y.y,B.mapSize.y=r.y));let G=i.state.buffers.depth.getReversed();if(B.camera._reversedDepth=G,B.map===null||P===!0){if(B.map!==null&&(B.map.depthTexture!==null&&(B.map.depthTexture.dispose(),B.map.depthTexture=null),B.map.dispose()),this.type===Yr){if(H.isPointLight){Je("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}B.map=new ei(s.x,s.y,{format:zs,type:Pi,minFilter:Wt,magFilter:Wt,generateMipmaps:!1}),B.map.texture.name=H.name+".shadowMap",B.map.depthTexture=new fs(s.x,s.y,Cn),B.map.depthTexture.name=H.name+".shadowMapDepth",B.map.depthTexture.format=Xi,B.map.depthTexture.compareFunction=null,B.map.depthTexture.minFilter=Ht,B.map.depthTexture.magFilter=Ht}else H.isPointLight?(B.map=new ra(s.x),B.map.depthTexture=new No(s.x,xi)):(B.map=new ei(s.x,s.y),B.map.depthTexture=new fs(s.x,s.y,xi)),B.map.depthTexture.name=H.name+".shadowMap",B.map.depthTexture.format=Xi,this.type===or?(B.map.depthTexture.compareFunction=G?Au:wu,B.map.depthTexture.minFilter=Wt,B.map.depthTexture.magFilter=Wt):(B.map.depthTexture.compareFunction=null,B.map.depthTexture.minFilter=Ht,B.map.depthTexture.magFilter=Ht);B.camera.updateProjectionMatrix()}B.map.isWebGLCubeRenderTarget!==!0&&(B.map.width!==s.x||B.map.height!==s.y)&&B.map.setSize(s.x,s.y);let N=B.map.isWebGLCubeRenderTarget?6:B.getViewportCount();H.isPointLight!==!0&&B.updateMatrices(H,w);let O=(B.camera.layers.mask&4294967294)!==0?B.camera.layers:w.layers;for(let z=0;z<N;z++){let ee=B.getCamera(z);if(H.isPointLight){let U=B.camera,q=B.matrix,te=H.distance||U.far;te!==U.far&&(U.far=te,U.updateProjectionMatrix()),ia.setFromMatrixPosition(H.matrixWorld),U.position.copy(ia),zu.copy(U.position),zu.add(dy[z]),U.up.copy(fy[z]),U.lookAt(zu),U.updateMatrixWorld(),q.makeTranslation(-ia.x,-ia.y,-ia.z),I0.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),B._frustum.setFromProjectionMatrix(I0,U.coordinateSystem,U.reversedDepth)}if(B.map.isWebGLCubeRenderTarget)i.setRenderTarget(B.map,z),i.clear();else{z===0&&(i.setRenderTarget(B.map),i.clear());let U=B.getViewport(z);o.set(r.x*U.x,r.y*U.y,r.x*U.z,r.y*U.w),I.viewport(o)}n=B.getFrustum(z),b(v,w,ee,H,O,this.type)}B.isPointLightShadow!==!0&&this.type===Yr&&y(B,w),B.needsUpdate=!1}f=this.type,m.needsUpdate=!1,i.setRenderTarget(E,C,R)};function y(M,v){let w=e.update(x);d.defines.VSM_SAMPLES!==M.blurSamples&&(d.defines.VSM_SAMPLES=M.blurSamples,u.defines.VSM_SAMPLES=M.blurSamples,d.needsUpdate=!0,u.needsUpdate=!0),M.mapPass===null?M.mapPass=new ei(s.x,s.y,{format:zs,type:Pi}):(M.mapPass.width!==M.map.width||M.mapPass.height!==M.map.height)&&M.mapPass.setSize(M.map.width,M.map.height),d.uniforms.shadow_pass.value=M.map.depthTexture,d.uniforms.resolution.value.set(M.map.width,M.map.height),d.uniforms.radius.value=M.radius,i.setRenderTarget(M.mapPass),i.clear(),i.renderBufferDirect(v,null,w,d,x,null),u.uniforms.shadow_pass.value=M.mapPass.texture,u.uniforms.resolution.value.set(M.map.width,M.map.height),u.uniforms.radius.value=M.radius,i.setRenderTarget(M.map),i.clear(),i.renderBufferDirect(v,null,w,u,x,null)}function _(M,v,w,E){let C=null,R=w.isPointLight===!0?M.customDistanceMaterial:M.customDepthMaterial;if(R!==void 0)C=R;else if(C=w.isPointLight===!0?l:a,i.localClippingEnabled&&v.clipShadows===!0&&Array.isArray(v.clippingPlanes)&&v.clippingPlanes.length!==0||v.displacementMap&&v.displacementScale!==0||v.alphaMap&&v.alphaTest>0||v.map&&v.alphaTest>0||v.alphaToCoverage===!0){let I=C.uuid,P=v.uuid,L=c[I];L===void 0&&(L={},c[I]=L);let F=L[P];F===void 0&&(F=C.clone(),L[P]=F,v.addEventListener("dispose",S)),C=F}if(C.visible=v.visible,C.wireframe=v.wireframe,E===Yr?C.side=v.shadowSide!==null?v.shadowSide:v.side:C.side=v.shadowSide!==null?v.shadowSide:p[v.side],C.alphaMap=v.alphaMap,C.alphaTest=v.alphaToCoverage===!0?.5:v.alphaTest,C.map=v.map,C.clipShadows=v.clipShadows,C.clippingPlanes=v.clippingPlanes,C.clipIntersection=v.clipIntersection,C.displacementMap=v.displacementMap,C.displacementScale=v.displacementScale,C.displacementBias=v.displacementBias,C.wireframeLinewidth=v.wireframeLinewidth,C.linewidth=v.linewidth,w.isPointLight===!0&&C.isMeshDistanceMaterial===!0){let I=i.properties.get(C);I.light=w}return C}function b(M,v,w,E,C,R){if(M.visible===!1)return;if(M.layers.test(C)&&(M.isMesh||M.isLine||M.isPoints)&&(M.castShadow||M.receiveShadow&&R===Yr)&&(!M.frustumCulled||M.intersectsFrustum(n))){M.modelViewMatrix.multiplyMatrices(w.matrixWorldInverse,M.matrixWorld);let L=e.update(M),F=M.material;if(Array.isArray(F)){let H=L.groups;for(let B=0,Y=H.length;B<Y;B++){let G=H[B],N=F[G.materialIndex];if(N&&N.visible){let O=_(M,N,E,R);M.onBeforeShadow(i,M,v,w,L,O,G),i.renderBufferDirect(w,null,L,O,M,G),M.onAfterShadow(i,M,v,w,L,O,G)}}}else if(F.visible){let H=_(M,F,E,R);M.onBeforeShadow(i,M,v,w,L,H,null),i.renderBufferDirect(w,null,L,H,M,null),M.onAfterShadow(i,M,v,w,L,H,null)}}let P=M.children;for(let L=0,F=P.length;L<F;L++)b(P[L],v,w,E,C,R)}function S(M){M.target.removeEventListener("dispose",S);for(let w in c){let E=c[w],C=M.target.uuid;C in E&&(E[C].dispose(),delete E[C])}}}function my(i,e){function t(){let k=!1,ne=new mt,ue=null,me=new mt(0,0,0,0);return{setMask:function(Ae){ue!==Ae&&!k&&(i.colorMask(Ae,Ae,Ae,Ae),ue=Ae)},setLocked:function(Ae){k=Ae},setClear:function(Ae,Ee,qe,de,nt){nt===!0&&(Ae*=de,Ee*=de,qe*=de),ne.set(Ae,Ee,qe,de),me.equals(ne)===!1&&(i.clearColor(Ae,Ee,qe,de),me.copy(ne))},reset:function(){k=!1,ue=null,me.set(-1,0,0,0)}}}function n(){let k=!1,ne=!1,ue=null,me=null,Ae=null;return{setReversed:function(Ee){if(ne!==Ee){let qe=e.get("EXT_clip_control");Ee?qe.clipControlEXT(qe.LOWER_LEFT_EXT,qe.ZERO_TO_ONE_EXT):qe.clipControlEXT(qe.LOWER_LEFT_EXT,qe.NEGATIVE_ONE_TO_ONE_EXT),ne=Ee;let de=Ae;Ae=null,this.setClear(de)}},getReversed:function(){return ne},setTest:function(Ee){Ee?ie(i.DEPTH_TEST):xe(i.DEPTH_TEST)},setMask:function(Ee){ue!==Ee&&!k&&(i.depthMask(Ee),ue=Ee)},setFunc:function(Ee){if(ne&&(Ee=o0[Ee]),me!==Ee){switch(Ee){case ml:i.depthFunc(i.NEVER);break;case gl:i.depthFunc(i.ALWAYS);break;case xl:i.depthFunc(i.LESS);break;case zr:i.depthFunc(i.LEQUAL);break;case vl:i.depthFunc(i.EQUAL);break;case _l:i.depthFunc(i.GEQUAL);break;case yl:i.depthFunc(i.GREATER);break;case bl:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}me=Ee}},setLocked:function(Ee){k=Ee},setClear:function(Ee){Ae!==Ee&&(Ae=Ee,ne&&(Ee=1-Ee),i.clearDepth(Ee))},reset:function(){k=!1,ue=null,me=null,Ae=null,ne=!1}}}function s(){let k=!1,ne=null,ue=null,me=null,Ae=null,Ee=null,qe=null,de=null,nt=null;return{setTest:function(ke){k||(ke?ie(i.STENCIL_TEST):xe(i.STENCIL_TEST))},setMask:function(ke){ne!==ke&&!k&&(i.stencilMask(ke),ne=ke)},setFunc:function(ke,Ce,ot){(ue!==ke||me!==Ce||Ae!==ot)&&(i.stencilFunc(ke,Ce,ot),ue=ke,me=Ce,Ae=ot)},setOp:function(ke,Ce,ot){(Ee!==ke||qe!==Ce||de!==ot)&&(i.stencilOp(ke,Ce,ot),Ee=ke,qe=Ce,de=ot)},setLocked:function(ke){k=ke},setClear:function(ke){nt!==ke&&(i.clearStencil(ke),nt=ke)},reset:function(){k=!1,ne=null,ue=null,me=null,Ae=null,Ee=null,qe=null,de=null,nt=null}}}let r=new t,o=new n,a=new s,l={},c=new WeakMap,h={},p={},d={},u=new WeakMap,g=[],x=null,m=!1,f=null,y=null,_=null,b=null,S=null,M=null,v=null,w=new it(0,0,0),E=0,C=!1,R=null,I=null,P=null,L=null,F=null,H=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),B=!1,Y=0,G=i.getParameter(i.VERSION);G.indexOf("WebGL")!==-1?(Y=parseFloat(/^WebGL (\d)/.exec(G)[1]),B=Y>=1):G.indexOf("OpenGL ES")!==-1&&(Y=parseFloat(/^OpenGL ES (\d)/.exec(G)[1]),B=Y>=2);let N=null,O={},z=i.getParameter(i.SCISSOR_BOX),ee=i.getParameter(i.VIEWPORT),U=new mt().fromArray(z),q=new mt().fromArray(ee);function te(k,ne,ue,me){let Ae=new Uint8Array(4),Ee=i.createTexture();i.bindTexture(k,Ee),i.texParameteri(k,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(k,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let qe=0;qe<ue;qe++)k===i.TEXTURE_3D||k===i.TEXTURE_2D_ARRAY?i.texImage3D(ne,0,i.RGBA,1,1,me,0,i.RGBA,i.UNSIGNED_BYTE,Ae):i.texImage2D(ne+qe,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,Ae);return Ee}let ae={};ae[i.TEXTURE_2D]=te(i.TEXTURE_2D,i.TEXTURE_2D,1),ae[i.TEXTURE_CUBE_MAP]=te(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),ae[i.TEXTURE_2D_ARRAY]=te(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),ae[i.TEXTURE_3D]=te(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),ie(i.DEPTH_TEST),o.setFunc(zr),xt(!1),Fn(su),ie(i.CULL_FACE),gt(ar);function ie(k){h[k]!==!0&&(i.enable(k),h[k]=!0)}function xe(k){h[k]!==!1&&(i.disable(k),h[k]=!1)}function Qe(k,ne){return k===i.FRAMEBUFFER?d[i.DRAW_FRAMEBUFFER]===ne&&d[i.READ_FRAMEBUFFER]===ne?!1:(i.bindFramebuffer(i.FRAMEBUFFER,ne),d[i.DRAW_FRAMEBUFFER]=ne,d[i.READ_FRAMEBUFFER]=ne,!0):d[k]===ne?!1:(i.bindFramebuffer(k,ne),d[k]=ne,!0)}function K(k){return k===i.FRAMEBUFFER&&(k=i.DRAW_FRAMEBUFFER),d[k]||null}function fe(k,ne){let ue=g,me=!1;if(k){ue=u.get(ne),ue===void 0&&(ue=[],u.set(ne,ue));let Ae=k.textures;if(ue.length!==Ae.length||ue[0]!==i.COLOR_ATTACHMENT0){for(let Ee=0,qe=Ae.length;Ee<qe;Ee++)ue[Ee]=i.COLOR_ATTACHMENT0+Ee;ue.length=Ae.length,me=!0}}else ue[0]!==i.BACK&&(ue[0]=i.BACK,me=!0);me&&i.drawBuffers(ue)}function ge(k){return x!==k?(i.useProgram(k),x=k,!0):!1}let Pe={[lr]:i.FUNC_ADD,[Pf]:i.FUNC_SUBTRACT,[If]:i.FUNC_REVERSE_SUBTRACT};Pe[Lf]=i.MIN,Pe[Df]=i.MAX;let Rt={[Xo]:i.ZERO,[cr]:i.ONE,[Nf]:i.SRC_COLOR,[au]:i.SRC_ALPHA,[zf]:i.SRC_ALPHA_SATURATE,[Bf]:i.DST_COLOR,[Uf]:i.DST_ALPHA,[Ff]:i.ONE_MINUS_SRC_COLOR,[qo]:i.ONE_MINUS_SRC_ALPHA,[kf]:i.ONE_MINUS_DST_COLOR,[Of]:i.ONE_MINUS_DST_ALPHA,[Vf]:i.CONSTANT_COLOR,[Gf]:i.ONE_MINUS_CONSTANT_COLOR,[Hf]:i.CONSTANT_ALPHA,[Wf]:i.ONE_MINUS_CONSTANT_ALPHA};function gt(k,ne,ue,me,Ae,Ee,qe,de,nt,ke){if(k===ar){m===!0&&(xe(i.BLEND),m=!1);return}if(m===!1&&(ie(i.BLEND),m=!0),k!==Zr){if(k!==f||ke!==C){if((y!==lr||S!==lr)&&(i.blendEquation(i.FUNC_ADD),y=lr,S=lr),ke)switch(k){case $r:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Wo:i.blendFunc(i.ONE,i.ONE);break;case ru:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case ou:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:Ye("WebGLState: Invalid blending: ",k);break}else switch(k){case $r:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Wo:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case ru:Ye("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case ou:Ye("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Ye("WebGLState: Invalid blending: ",k);break}_=null,b=null,M=null,v=null,w.set(0,0,0),E=0,f=k,C=ke}return}Ae=Ae||ne,Ee=Ee||ue,qe=qe||me,(ne!==y||Ae!==S)&&(i.blendEquationSeparate(Pe[ne],Pe[Ae]),y=ne,S=Ae),(ue!==_||me!==b||Ee!==M||qe!==v)&&(i.blendFuncSeparate(Rt[ue],Rt[me],Rt[Ee],Rt[qe]),_=ue,b=me,M=Ee,v=qe),(de.equals(w)===!1||nt!==E)&&(i.blendColor(de.r,de.g,de.b,nt),w.copy(de),E=nt),f=k,C=!1}function Nn(k,ne){k.side===vn?xe(i.CULL_FACE):ie(i.CULL_FACE);let ue=k.side===Gn;ne&&(ue=!ue),xt(ue),k.blending===$r&&k.transparent===!1?gt(ar):gt(k.blending,k.blendEquation,k.blendSrc,k.blendDst,k.blendEquationAlpha,k.blendSrcAlpha,k.blendDstAlpha,k.blendColor,k.blendAlpha,k.premultipliedAlpha),o.setFunc(k.depthFunc),o.setTest(k.depthTest),o.setMask(k.depthWrite),r.setMask(k.colorWrite);let me=k.stencilWrite;a.setTest(me),me&&(a.setMask(k.stencilWriteMask),a.setFunc(k.stencilFunc,k.stencilRef,k.stencilFuncMask),a.setOp(k.stencilFail,k.stencilZFail,k.stencilZPass)),Jn(k.polygonOffset,k.polygonOffsetFactor,k.polygonOffsetUnits),k.alphaToCoverage===!0?ie(i.SAMPLE_ALPHA_TO_COVERAGE):xe(i.SAMPLE_ALPHA_TO_COVERAGE)}function xt(k){R!==k&&(k?i.frontFace(i.CW):i.frontFace(i.CCW),R=k)}function Fn(k){k!==Ef?(ie(i.CULL_FACE),k!==I&&(k===su?i.cullFace(i.BACK):k===Cf?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):xe(i.CULL_FACE),I=k}function mn(k){k!==P&&(B&&i.lineWidth(k),P=k)}function Jn(k,ne,ue){k?(ie(i.POLYGON_OFFSET_FILL),(L!==ne||F!==ue)&&(L=ne,F=ue,o.getReversed()&&(ne=-ne,ue=-ue),i.polygonOffset(ne,ue))):xe(i.POLYGON_OFFSET_FILL)}function ci(k){k?ie(i.SCISSOR_TEST):xe(i.SCISSOR_TEST)}function hi(k){k===void 0&&(k=i.TEXTURE0+H-1),N!==k&&(i.activeTexture(k),N=k)}function W(k,ne,ue){ue===void 0&&(N===null?ue=i.TEXTURE0+H-1:ue=N);let me=O[ue];me===void 0&&(me={type:void 0,texture:void 0},O[ue]=me),(me.type!==k||me.texture!==ne)&&(N!==ue&&(i.activeTexture(ue),N=ue),i.bindTexture(k,ne||ae[k]),me.type=k,me.texture=ne)}function ui(){let k=O[N];k!==void 0&&k.type!==void 0&&(i.bindTexture(k.type,null),k.type=void 0,k.texture=void 0)}function qt(){try{i.compressedTexImage2D(...arguments)}catch(k){Ye("WebGLState:",k)}}function Yt(){try{i.compressedTexImage3D(...arguments)}catch(k){Ye("WebGLState:",k)}}function ye(){try{i.texSubImage2D(...arguments)}catch(k){Ye("WebGLState:",k)}}function an(){try{i.texSubImage3D(...arguments)}catch(k){Ye("WebGLState:",k)}}function Xe(){try{i.compressedTexSubImage2D(...arguments)}catch(k){Ye("WebGLState:",k)}}function je(){try{i.compressedTexSubImage3D(...arguments)}catch(k){Ye("WebGLState:",k)}}function D(){try{i.texStorage2D(...arguments)}catch(k){Ye("WebGLState:",k)}}function A(){try{i.texStorage3D(...arguments)}catch(k){Ye("WebGLState:",k)}}function $(){try{i.texImage2D(...arguments)}catch(k){Ye("WebGLState:",k)}}function he(){try{i.texImage3D(...arguments)}catch(k){Ye("WebGLState:",k)}}function oe(k){return p[k]!==void 0?p[k]:i.getParameter(k)}function ve(k,ne){p[k]!==ne&&(i.pixelStorei(k,ne),p[k]=ne)}function be(k){U.equals(k)===!1&&(i.scissor(k.x,k.y,k.z,k.w),U.copy(k))}function se(k){q.equals(k)===!1&&(i.viewport(k.x,k.y,k.z,k.w),q.copy(k))}function re(k,ne){let ue=c.get(ne);ue===void 0&&(ue=new WeakMap,c.set(ne,ue));let me=ue.get(k);me===void 0&&(me=i.getUniformBlockIndex(ne,k.name),i.uniformBlockBinding(ne,me,me),ue.set(k,me))}function _e(k,ne,ue){let Ae=c.get(ne).get(k);l[Ae]!==ue&&(i.bindBufferBase(i.UNIFORM_BUFFER,Ae,ue),l[Ae]=ue)}function De(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),o.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},p={},N=null,O={},d={},l={},u=new WeakMap,g=[],x=null,m=!1,f=null,y=null,_=null,b=null,S=null,M=null,v=null,w=new it(0,0,0),E=0,C=!1,R=null,I=null,P=null,L=null,F=null,U.set(0,0,i.canvas.width,i.canvas.height),q.set(0,0,i.canvas.width,i.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:ie,disable:xe,bindFramebuffer:Qe,getBoundFramebuffer:K,drawBuffers:fe,useProgram:ge,setBlending:gt,setMaterial:Nn,setFlipSided:xt,setCullFace:Fn,setLineWidth:mn,setPolygonOffset:Jn,setScissorTest:ci,activeTexture:hi,bindTexture:W,unbindTexture:ui,compressedTexImage2D:qt,compressedTexImage3D:Yt,texImage2D:$,texImage3D:he,pixelStorei:ve,getParameter:oe,updateUBOMapping:re,uniformBlockBinding:_e,texStorage2D:D,texStorage3D:A,texSubImage2D:ye,texSubImage3D:an,compressedTexSubImage2D:Xe,compressedTexSubImage3D:je,scissor:be,viewport:se,reset:De}}function gy(i,e,t,n,s,r,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new We,h=new WeakMap,p=new Set,d,u=new WeakMap,g=new Set,x=new FinalizationRegistry(D=>g.delete(D)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function f(D,A){return m?new OffscreenCanvas(D,A):Ao("canvas")}function y(D,A,$){let he=1,oe=je(D);if((oe.width>$||oe.height>$)&&(he=$/Math.max(oe.width,oe.height)),he<1)if(typeof HTMLImageElement<"u"&&D instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&D instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&D instanceof ImageBitmap||typeof VideoFrame<"u"&&D instanceof VideoFrame){let ve=Math.floor(he*oe.width),be=Math.floor(he*oe.height);d===void 0&&(d=f(ve,be));let se=A?f(ve,be):d;return se.width=ve,se.height=be,se.getContext("2d").drawImage(D,0,0,ve,be),Je("WebGLRenderer: Texture has been resized from ("+oe.width+"x"+oe.height+") to ("+ve+"x"+be+")."),se}else return"data"in D&&Je("WebGLRenderer: Image in DataTexture is too big ("+oe.width+"x"+oe.height+")."),D;return D}function _(D){return D.type===Cn&&(e.has("OES_texture_float_linear")===!1||e.has("EXT_color_buffer_float")===!1)?!1:D.generateMipmaps}function b(D){i.generateMipmap(D)}function S(D){return D.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:D.isWebGL3DRenderTarget?i.TEXTURE_3D:D.isWebGLArrayRenderTarget||D.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function M(D,A,$,he,oe,ve=!1){if(D!==null){if(i[D]!==void 0)return i[D];Je("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+D+"'")}let be;he&&(be=e.get("EXT_texture_norm16"),be||Je("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let se=A;if(A===i.RED&&($===i.FLOAT&&(se=i.R32F),$===i.HALF_FLOAT&&(se=i.R16F),$===i.UNSIGNED_BYTE&&(se=i.R8),$===i.UNSIGNED_SHORT&&be&&(se=be.R16_EXT),$===i.SHORT&&be&&(se=be.R16_SNORM_EXT)),A===i.RED_INTEGER&&($===i.UNSIGNED_BYTE&&(se=i.R8UI),$===i.UNSIGNED_SHORT&&(se=i.R16UI),$===i.UNSIGNED_INT&&(se=i.R32UI),$===i.BYTE&&(se=i.R8I),$===i.SHORT&&(se=i.R16I),$===i.INT&&(se=i.R32I)),A===i.RG&&($===i.FLOAT&&(se=i.RG32F),$===i.HALF_FLOAT&&(se=i.RG16F),$===i.UNSIGNED_BYTE&&(se=i.RG8),$===i.UNSIGNED_SHORT&&be&&(se=be.RG16_EXT),$===i.SHORT&&be&&(se=be.RG16_SNORM_EXT)),A===i.RG_INTEGER&&($===i.UNSIGNED_BYTE&&(se=i.RG8UI),$===i.UNSIGNED_SHORT&&(se=i.RG16UI),$===i.UNSIGNED_INT&&(se=i.RG32UI),$===i.BYTE&&(se=i.RG8I),$===i.SHORT&&(se=i.RG16I),$===i.INT&&(se=i.RG32I)),A===i.RGB_INTEGER&&($===i.UNSIGNED_BYTE&&(se=i.RGB8UI),$===i.UNSIGNED_SHORT&&(se=i.RGB16UI),$===i.UNSIGNED_INT&&(se=i.RGB32UI),$===i.BYTE&&(se=i.RGB8I),$===i.SHORT&&(se=i.RGB16I),$===i.INT&&(se=i.RGB32I)),A===i.RGBA_INTEGER&&($===i.UNSIGNED_BYTE&&(se=i.RGBA8UI),$===i.UNSIGNED_SHORT&&(se=i.RGBA16UI),$===i.UNSIGNED_INT&&(se=i.RGBA32UI),$===i.BYTE&&(se=i.RGBA8I),$===i.SHORT&&(se=i.RGBA16I),$===i.INT&&(se=i.RGBA32I)),A===i.RGB&&($===i.UNSIGNED_SHORT&&be&&(se=be.RGB16_EXT),$===i.SHORT&&be&&(se=be.RGB16_SNORM_EXT),$===i.UNSIGNED_INT_5_9_9_9_REV&&(se=i.RGB9_E5),$===i.UNSIGNED_INT_10F_11F_11F_REV&&(se=i.R11F_G11F_B10F)),A===i.RGBA){let re=ve?wo:dt.getTransfer(oe);$===i.FLOAT&&(se=i.RGBA32F),$===i.HALF_FLOAT&&(se=i.RGBA16F),$===i.UNSIGNED_BYTE&&(se=re===Et?i.SRGB8_ALPHA8:i.RGBA8),$===i.UNSIGNED_SHORT&&be&&(se=be.RGBA16_EXT),$===i.SHORT&&be&&(se=be.RGBA16_SNORM_EXT),$===i.UNSIGNED_SHORT_4_4_4_4&&(se=i.RGBA4),$===i.UNSIGNED_SHORT_5_5_5_1&&(se=i.RGB5_A1)}return(se===i.R16F||se===i.R32F||se===i.RG16F||se===i.RG32F||se===i.RGBA16F||se===i.RGBA32F)&&e.get("EXT_color_buffer_float"),se}function v(D,A){let $;return D?A===null||A===xi||A===hr?$=i.DEPTH24_STENCIL8:A===Cn?$=i.DEPTH32F_STENCIL8:A===Jr&&($=i.DEPTH24_STENCIL8,Je("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):A===null||A===xi||A===hr?$=i.DEPTH_COMPONENT24:A===Cn?$=i.DEPTH_COMPONENT32F:A===Jr&&($=i.DEPTH_COMPONENT16),$}function w(D,A){return _(D)===!0||D.isFramebufferTexture&&D.minFilter!==Ht&&D.minFilter!==Wt?Math.log2(Math.max(A.width,A.height))+1:D.mipmaps.length>0?D.mipmaps.length:D.isCompressedTexture&&Array.isArray(D.image)?A.mipmaps.length:1}function E(D){let A=new WeakRef(D);n.get(D).__ref=A,g.add(A),x.register(D,A,A)}function C(D){let A=n.get(D).__ref;A!==void 0&&(g.delete(A),x.unregister(A))}function R(D){P(D.target)}function I(D){L(D.target)}function P(D){D.removeEventListener("dispose",R),C(D),H(D),D.isVideoTexture&&h.delete(D),D.isHTMLTexture&&p.delete(D)}function L(D){D.removeEventListener("dispose",I),C(D),Y(D)}function F(){for(let D of g){let A=D.deref();A!==void 0&&(A.isRenderTarget===!0?L(A):P(A))}g.clear(),p.clear()}function H(D){let A=n.get(D);if(A.__webglInit===void 0)return;let $=D.source,he=u.get($);if(he){let oe=he[A.__cacheKey];oe.usedTimes--,oe.usedTimes===0&&B(D),Object.keys(he).length===0&&u.delete($)}n.remove(D)}function B(D){let A=n.get(D);i.deleteTexture(A.__webglTexture);let $=D.source,he=u.get($);delete he[A.__cacheKey],o.memory.textures--}function Y(D){let A=n.get(D);A.__depthDisposeCallback&&A.__depthDisposeCallback();let $=D.depthTexture;if($&&$.renderTarget===D&&P($),D.isWebGLCubeRenderTarget)for(let oe=0;oe<6;oe++){if(Array.isArray(A.__webglFramebuffer[oe]))for(let ve=0;ve<A.__webglFramebuffer[oe].length;ve++)i.deleteFramebuffer(A.__webglFramebuffer[oe][ve]);else i.deleteFramebuffer(A.__webglFramebuffer[oe]);A.__webglDepthbuffer&&i.deleteRenderbuffer(A.__webglDepthbuffer[oe])}else{if(Array.isArray(A.__webglFramebuffer))for(let oe=0;oe<A.__webglFramebuffer.length;oe++)i.deleteFramebuffer(A.__webglFramebuffer[oe]);else i.deleteFramebuffer(A.__webglFramebuffer);if(A.__webglDepthbuffer&&i.deleteRenderbuffer(A.__webglDepthbuffer),A.__webglMultisampledFramebuffer&&i.deleteFramebuffer(A.__webglMultisampledFramebuffer),A.__webglColorRenderbuffer)for(let oe=0;oe<A.__webglColorRenderbuffer.length;oe++)A.__webglColorRenderbuffer[oe]&&i.deleteRenderbuffer(A.__webglColorRenderbuffer[oe]);A.__webglDepthRenderbuffer&&i.deleteRenderbuffer(A.__webglDepthRenderbuffer)}let he=D.textures;for(let oe=0,ve=he.length;oe<ve;oe++){let be=n.get(he[oe]);be.__webglTexture&&(i.deleteTexture(be.__webglTexture),o.memory.textures--),n.remove(he[oe])}n.remove(D)}let G=0;function N(){G=0}function O(){return G}function z(D){G=D}function ee(){let D=G;return D>=s.maxTextures&&Je("WebGLTextures: Trying to use "+(D+1)+" texture units while this GPU supports only "+s.maxTextures),G+=1,D}function U(D){let A=[];return A.push(D.wrapS),A.push(D.wrapT),A.push(D.wrapR||0),A.push(D.magFilter),A.push(D.minFilter),A.push(D.anisotropy),A.push(D.internalFormat),A.push(D.format),A.push(D.type),A.push(D.generateMipmaps),A.push(D.mipmapsAutoUpdate),A.push(D.premultiplyAlpha),A.push(D.flipY),A.push(D.unpackAlignment),A.push(D.colorSpace),A.join()}function q(D,A){let $=n.get(D);if(D.isVideoTexture&&an(D),D.isRenderTargetTexture===!1&&D.isExternalTexture!==!0&&D.version>0&&$.__version!==D.version){let he=D.image;if(he===null)Je("WebGLRenderer: Texture marked for update but no image data found.");else if(he.complete===!1)Je("WebGLRenderer: Texture marked for update but image is incomplete");else{gt($,D,A);return}}else D.isExternalTexture&&($.__webglTexture=D.sourceTexture?D.sourceTexture:null);t.bindTexture(i.TEXTURE_2D,$.__webglTexture,i.TEXTURE0+A)}function te(D,A){let $=n.get(D);if(D.isRenderTargetTexture===!1&&D.version>0&&$.__version!==D.version){gt($,D,A);return}else D.isExternalTexture&&($.__webglTexture=D.sourceTexture?D.sourceTexture:null);t.bindTexture(i.TEXTURE_2D_ARRAY,$.__webglTexture,i.TEXTURE0+A)}function ae(D,A){let $=n.get(D);if(D.isRenderTargetTexture===!1&&D.version>0&&$.__version!==D.version){gt($,D,A);return}t.bindTexture(i.TEXTURE_3D,$.__webglTexture,i.TEXTURE0+A)}function ie(D,A){let $=n.get(D);if(D.version>0&&$.__version!==D.version){Nn($,D,A);return}t.bindTexture(i.TEXTURE_CUBE_MAP,$.__webglTexture,i.TEXTURE0+A)}let xe={[Ns]:i.REPEAT,[Gi]:i.CLAMP_TO_EDGE,[Ml]:i.MIRRORED_REPEAT},Qe={[Ht]:i.NEAREST,[Yl]:i.NEAREST_MIPMAP_NEAREST,[gu]:i.NEAREST_MIPMAP_LINEAR,[Wt]:i.LINEAR,[Yf]:i.LINEAR_MIPMAP_NEAREST,[Hn]:i.LINEAR_MIPMAP_LINEAR},K={[Kf]:i.NEVER,[Tu]:i.ALWAYS,[jf]:i.LESS,[wu]:i.LEQUAL,[Qf]:i.EQUAL,[Au]:i.GEQUAL,[e0]:i.GREATER,[t0]:i.NOTEQUAL};function fe(D,A){let $=A.magFilter,he=A.minFilter;if(A.type===Cn&&A.format!==Xi&&A.format!==Ji&&e.has("OES_texture_float_linear")===!1&&(($!==Ht||he!==Ht&&he!==Yl)&&Hi("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),$=Ht,he=he!==Ht&&he!==Wt&&A.mipmaps.length>0?Yl:Ht),i.texParameteri(D,i.TEXTURE_WRAP_S,xe[A.wrapS]),i.texParameteri(D,i.TEXTURE_WRAP_T,xe[A.wrapT]),(D===i.TEXTURE_3D||D===i.TEXTURE_2D_ARRAY)&&i.texParameteri(D,i.TEXTURE_WRAP_R,xe[A.wrapR]),i.texParameteri(D,i.TEXTURE_MAG_FILTER,Qe[$]),i.texParameteri(D,i.TEXTURE_MIN_FILTER,Qe[he]),A.compareFunction&&(i.texParameteri(D,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(D,i.TEXTURE_COMPARE_FUNC,K[A.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(A.magFilter===Ht||A.minFilter!==gu&&A.minFilter!==Hn||A.type===Cn&&e.has("OES_texture_float_linear")===!1)return;if(A.anisotropy>1||n.get(A).__currentAnisotropy){let oe=e.get("EXT_texture_filter_anisotropic");i.texParameterf(D,oe.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(A.anisotropy,s.getMaxAnisotropy())),n.get(A).__currentAnisotropy=A.anisotropy}}}function ge(D,A){let $=!1;D.__webglInit===void 0&&(D.__webglInit=!0,A.addEventListener("dispose",R),E(A));let he=A.source,oe=u.get(he);oe===void 0&&(oe={},u.set(he,oe));let ve=U(A);if(ve!==D.__cacheKey){oe[ve]===void 0&&(oe[ve]={texture:i.createTexture(),usedTimes:0},o.memory.textures++,$=!0),oe[ve].usedTimes++;let be=oe[D.__cacheKey];be!==void 0&&(oe[D.__cacheKey].usedTimes--,be.usedTimes===0&&B(A)),D.__cacheKey=ve,D.__webglTexture=oe[ve].texture}return $}function Pe(D,A,$){return Math.floor(Math.floor(D/$)/A)}function Rt(D,A,$,he){let ve=D.updateRanges;if(ve.length===0)t.texSubImage2D(i.TEXTURE_2D,0,0,0,A.width,A.height,$,he,A.data);else{ve.sort((De,k)=>De.start-k.start);let be=0;for(let De=1;De<ve.length;De++){let k=ve[be],ne=ve[De],ue=k.start+k.count,me=Pe(ne.start,A.width,4),Ae=Pe(k.start,A.width,4);ne.start<=ue+1&&me===Ae&&Pe(ne.start+ne.count-1,A.width,4)===me?k.count=Math.max(k.count,ne.start+ne.count-k.start):(++be,ve[be]=ne)}ve.length=be+1;let se=t.getParameter(i.UNPACK_ROW_LENGTH),re=t.getParameter(i.UNPACK_SKIP_PIXELS),_e=t.getParameter(i.UNPACK_SKIP_ROWS);t.pixelStorei(i.UNPACK_ROW_LENGTH,A.width);for(let De=0,k=ve.length;De<k;De++){let ne=ve[De],ue=Math.floor(ne.start/4),me=Math.ceil(ne.count/4),Ae=ue%A.width,Ee=Math.floor(ue/A.width),qe=me,de=1;t.pixelStorei(i.UNPACK_SKIP_PIXELS,Ae),t.pixelStorei(i.UNPACK_SKIP_ROWS,Ee),t.texSubImage2D(i.TEXTURE_2D,0,Ae,Ee,qe,de,$,he,A.data)}D.clearUpdateRanges(),t.pixelStorei(i.UNPACK_ROW_LENGTH,se),t.pixelStorei(i.UNPACK_SKIP_PIXELS,re),t.pixelStorei(i.UNPACK_SKIP_ROWS,_e)}}function gt(D,A,$){let he=i.TEXTURE_2D;(A.isDataArrayTexture||A.isCompressedArrayTexture)&&(he=i.TEXTURE_2D_ARRAY),A.isData3DTexture&&(he=i.TEXTURE_3D);let oe=ge(D,A),ve=A.source;t.bindTexture(he,D.__webglTexture,i.TEXTURE0+$);let be=n.get(ve);if(ve.version!==be.__version||oe===!0){if(t.activeTexture(i.TEXTURE0+$),(typeof ImageBitmap<"u"&&A.image instanceof ImageBitmap)===!1){let de=dt.getPrimaries(dt.workingColorSpace),nt=A.colorSpace===xs?null:dt.getPrimaries(A.colorSpace),ke=A.colorSpace===xs||de===nt?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,A.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,A.premultiplyAlpha),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,ke)}t.pixelStorei(i.UNPACK_ALIGNMENT,A.unpackAlignment);let re=y(A.image,!1,s.maxTextureSize);re=Xe(A,re);let _e=r.convert(A.format,A.colorSpace),De=r.convert(A.type),k=M(A.internalFormat,_e,De,A.normalized,A.colorSpace,A.isVideoTexture);fe(he,A);let ne,ue=A.mipmaps,me=A.isVideoTexture!==!0,Ae=be.__version===void 0||oe===!0,Ee=ve.dataReady,qe=w(A,re);if(A.isDepthTexture)k=v(A.format===Ji,A.type),Ae&&(me?t.texStorage2D(i.TEXTURE_2D,1,k,re.width,re.height):t.texImage2D(i.TEXTURE_2D,0,k,re.width,re.height,0,_e,De,null));else if(A.isDataTexture)if(ue.length>0){me&&Ae&&t.texStorage2D(i.TEXTURE_2D,qe,k,ue[0].width,ue[0].height);for(let de=0,nt=ue.length;de<nt;de++)ne=ue[de],me?Ee&&t.texSubImage2D(i.TEXTURE_2D,de,0,0,ne.width,ne.height,_e,De,ne.data):t.texImage2D(i.TEXTURE_2D,de,k,ne.width,ne.height,0,_e,De,ne.data);A.generateMipmaps=!1}else me?(Ae&&t.texStorage2D(i.TEXTURE_2D,qe,k,re.width,re.height),Ee&&Rt(A,re,_e,De)):t.texImage2D(i.TEXTURE_2D,0,k,re.width,re.height,0,_e,De,re.data);else if(A.isCompressedTexture)if(A.isCompressedArrayTexture){me&&Ae&&t.texStorage3D(i.TEXTURE_2D_ARRAY,qe,k,ue[0].width,ue[0].height,re.depth);for(let de=0,nt=ue.length;de<nt;de++)if(ne=ue[de],A.format!==Jt)if(_e!==null)if(me){if(Ee)if(A.layerUpdates.size>0){let ke=Du(ne.width,ne.height,A.format,A.type);for(let Ce of A.layerUpdates){let ot=ne.data.subarray(Ce*ke/ne.data.BYTES_PER_ELEMENT,(Ce+1)*ke/ne.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,de,0,0,Ce,ne.width,ne.height,1,_e,ot)}}else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,de,0,0,0,ne.width,ne.height,re.depth,_e,ne.data)}else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY,de,k,ne.width,ne.height,re.depth,0,ne.data,0,0);else Je("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else me?Ee&&t.texSubImage3D(i.TEXTURE_2D_ARRAY,de,0,0,0,ne.width,ne.height,re.depth,_e,De,ne.data):t.texImage3D(i.TEXTURE_2D_ARRAY,de,k,ne.width,ne.height,re.depth,0,_e,De,ne.data);A.layerUpdates.size>0&&A.clearLayerUpdates()}else{me&&Ae&&t.texStorage2D(i.TEXTURE_2D,qe,k,ue[0].width,ue[0].height);for(let de=0,nt=ue.length;de<nt;de++)ne=ue[de],A.format!==Jt?_e!==null?me?Ee&&t.compressedTexSubImage2D(i.TEXTURE_2D,de,0,0,ne.width,ne.height,_e,ne.data):t.compressedTexImage2D(i.TEXTURE_2D,de,k,ne.width,ne.height,0,ne.data):Je("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):me?Ee&&t.texSubImage2D(i.TEXTURE_2D,de,0,0,ne.width,ne.height,_e,De,ne.data):t.texImage2D(i.TEXTURE_2D,de,k,ne.width,ne.height,0,_e,De,ne.data)}else if(A.isDataArrayTexture)if(me){if(Ae&&t.texStorage3D(i.TEXTURE_2D_ARRAY,qe,k,re.width,re.height,re.depth),Ee)if(A.layerUpdates.size>0){let de=Du(re.width,re.height,A.format,A.type);for(let nt of A.layerUpdates){let ke=re.data.subarray(nt*de/re.data.BYTES_PER_ELEMENT,(nt+1)*de/re.data.BYTES_PER_ELEMENT);t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,nt,re.width,re.height,1,_e,De,ke)}A.clearLayerUpdates()}else t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,re.width,re.height,re.depth,_e,De,re.data)}else t.texImage3D(i.TEXTURE_2D_ARRAY,0,k,re.width,re.height,re.depth,0,_e,De,re.data);else if(A.isData3DTexture)me?(Ae&&t.texStorage3D(i.TEXTURE_3D,qe,k,re.width,re.height,re.depth),Ee&&t.texSubImage3D(i.TEXTURE_3D,0,0,0,0,re.width,re.height,re.depth,_e,De,re.data)):t.texImage3D(i.TEXTURE_3D,0,k,re.width,re.height,re.depth,0,_e,De,re.data);else if(A.isFramebufferTexture){if(Ae)if(me)t.texStorage2D(i.TEXTURE_2D,qe,k,re.width,re.height);else{let de=re.width,nt=re.height;for(let ke=0;ke<qe;ke++)t.texImage2D(i.TEXTURE_2D,ke,k,de,nt,0,_e,De,null),de>>=1,nt>>=1}}else if(A.isHTMLTexture){if(typeof i.texElementSubImage2D=="function"){let de=i.canvas;if(de.getAttribute("content")!=="drawable"&&de.setAttribute("content","drawable"),re.hasAttribute("drawable")||re.setAttribute("drawable",""),re.parentNode!==de){de.appendChild(re),p.add(A),de.onpaint=ot=>{let sn=ot.changedElements;for(let Mi of p)sn.includes(Mi.image)&&(Mi.needsUpdate=!0)},de.requestPaint();return}let nt;try{nt=de.getElementImageDefaultSize(re)}catch(ot){if(ot.name!=="InvalidStateError")throw ot;de.requestPaint();return}let ke=Math.ceil(nt.width),Ce=Math.ceil(nt.height);if(ke===0||Ce===0)return;(Ae||D.__width!==ke||D.__height!==Ce)&&(t.texImage2D(i.TEXTURE_2D,0,i.RGBA8,ke,Ce,0,i.RGBA,i.UNSIGNED_BYTE,null),D.__width=ke,D.__height=Ce),i.texElementSubImage2D(i.TEXTURE_2D,0,0,0,re,{width:ke,height:Ce}),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(ue.length>0){if(me&&Ae){let de=je(ue[0]);t.texStorage2D(i.TEXTURE_2D,qe,k,de.width,de.height)}for(let de=0,nt=ue.length;de<nt;de++)ne=ue[de],me?Ee&&t.texSubImage2D(i.TEXTURE_2D,de,0,0,_e,De,ne):t.texImage2D(i.TEXTURE_2D,de,k,_e,De,ne);A.generateMipmaps=!1}else if(me){if(Ae){let de=je(re);t.texStorage2D(i.TEXTURE_2D,qe,k,de.width,de.height)}Ee&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,_e,De,re)}else t.texImage2D(i.TEXTURE_2D,0,k,_e,De,re);_(A)&&A.mipmapsAutoUpdate===!0&&b(he),be.__version=ve.version,A.onUpdate&&A.onUpdate(A)}D.__version=A.version}function Nn(D,A,$){if(A.image.length!==6)return;let he=ge(D,A),oe=A.source;t.bindTexture(i.TEXTURE_CUBE_MAP,D.__webglTexture,i.TEXTURE0+$);let ve=n.get(oe);if(oe.version!==ve.__version||he===!0){t.activeTexture(i.TEXTURE0+$);let be=dt.getPrimaries(dt.workingColorSpace),se=A.colorSpace===xs?null:dt.getPrimaries(A.colorSpace),re=A.colorSpace===xs||be===se?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,A.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,A.premultiplyAlpha),t.pixelStorei(i.UNPACK_ALIGNMENT,A.unpackAlignment),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,re);let _e=A.isCompressedTexture||A.image[0].isCompressedTexture,De=A.image[0]&&A.image[0].isDataTexture,k=[];for(let Ce=0;Ce<6;Ce++)!_e&&!De?k[Ce]=y(A.image[Ce],!0,s.maxCubemapSize):k[Ce]=De?A.image[Ce].image:A.image[Ce],k[Ce]=Xe(A,k[Ce]);let ne=k[0],ue=r.convert(A.format,A.colorSpace),me=r.convert(A.type),Ae=M(A.internalFormat,ue,me,A.normalized,A.colorSpace),Ee=A.isVideoTexture!==!0,qe=ve.__version===void 0||he===!0,de=oe.dataReady,nt=w(A,ne);fe(i.TEXTURE_CUBE_MAP,A);let ke;if(A.isDepthTexture){if(Ae=v(A.format===Ji,A.type),qe)if(Ee)t.texStorage2D(i.TEXTURE_CUBE_MAP,1,Ae,ne.width,ne.height);else for(let Ce=0;Ce<6;Ce++)t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,0,Ae,ne.width,ne.height,0,ue,me,null)}else if(_e){Ee&&qe&&t.texStorage2D(i.TEXTURE_CUBE_MAP,nt,Ae,ne.width,ne.height);for(let Ce=0;Ce<6;Ce++){ke=k[Ce].mipmaps;for(let ot=0;ot<ke.length;ot++){let sn=ke[ot];A.format!==Jt?ue!==null?Ee?de&&t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot,0,0,sn.width,sn.height,ue,sn.data):t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot,Ae,sn.width,sn.height,0,sn.data):Je("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Ee?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot,0,0,sn.width,sn.height,ue,me,sn.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot,Ae,sn.width,sn.height,0,ue,me,sn.data)}}}else{if(ke=A.mipmaps,Ee&&qe){ke.length>0&&nt++;let Ce=je(k[0]);t.texStorage2D(i.TEXTURE_CUBE_MAP,nt,Ae,Ce.width,Ce.height)}for(let Ce=0;Ce<6;Ce++)if(De){Ee?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,0,0,0,k[Ce].width,k[Ce].height,ue,me,k[Ce].data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,0,Ae,k[Ce].width,k[Ce].height,0,ue,me,k[Ce].data);for(let ot=0;ot<ke.length;ot++){let Mi=ke[ot].image[Ce].image;Ee?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot+1,0,0,Mi.width,Mi.height,ue,me,Mi.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot+1,Ae,Mi.width,Mi.height,0,ue,me,Mi.data)}}else{Ee?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,0,0,0,ue,me,k[Ce]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,0,Ae,ue,me,k[Ce]);for(let ot=0;ot<ke.length;ot++){let sn=ke[ot];Ee?de&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot+1,0,0,ue,me,sn.image[Ce]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+Ce,ot+1,Ae,ue,me,sn.image[Ce])}}}_(A)&&A.mipmapsAutoUpdate===!0&&b(i.TEXTURE_CUBE_MAP),ve.__version=oe.version,A.onUpdate&&A.onUpdate(A)}D.__version=A.version}function xt(D,A,$,he,oe,ve){let be=r.convert($.format,$.colorSpace),se=r.convert($.type),re=M($.internalFormat,be,se,$.normalized,$.colorSpace),_e=n.get(A),De=n.get($);if(De.__renderTarget=A,!_e.__hasExternalTextures){let k=Math.max(1,A.width>>ve),ne=Math.max(1,A.height>>ve);oe===i.TEXTURE_3D||oe===i.TEXTURE_2D_ARRAY?t.texImage3D(oe,ve,re,k,ne,A.depth,0,be,se,null):t.texImage2D(oe,ve,re,k,ne,0,be,se,null)}t.bindFramebuffer(i.FRAMEBUFFER,D),ye(A)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,he,oe,De.__webglTexture,0,Yt(A)):(oe===i.TEXTURE_2D||oe>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&oe<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,he,oe,De.__webglTexture,ve),t.bindFramebuffer(i.FRAMEBUFFER,null)}function Fn(D,A,$){if(i.bindRenderbuffer(i.RENDERBUFFER,D),A.depthBuffer){let he=A.depthTexture,oe=he&&he.isDepthTexture?he.type:null,ve=v(A.stencilBuffer,oe),be=A.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;ye(A)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Yt(A),ve,A.width,A.height):$?i.renderbufferStorageMultisample(i.RENDERBUFFER,Yt(A),ve,A.width,A.height):i.renderbufferStorage(i.RENDERBUFFER,ve,A.width,A.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,be,i.RENDERBUFFER,D)}else{let he=A.textures;for(let oe=0;oe<he.length;oe++){let ve=he[oe],be=r.convert(ve.format,ve.colorSpace),se=r.convert(ve.type),re=M(ve.internalFormat,be,se,ve.normalized,ve.colorSpace);ye(A)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Yt(A),re,A.width,A.height):$?i.renderbufferStorageMultisample(i.RENDERBUFFER,Yt(A),re,A.width,A.height):i.renderbufferStorage(i.RENDERBUFFER,re,A.width,A.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function mn(D,A,$){let he=A.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(i.FRAMEBUFFER,D),!(A.depthTexture&&A.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let oe=n.get(A.depthTexture);oe.__renderTarget=A;let ve=he?A.depthTexture.image[0]:A.depthTexture.image;(!oe.__webglTexture||ve.width!==A.width||ve.height!==A.height)&&(ve.width=A.width,ve.height=A.height,A.depthTexture.needsUpdate=!0),he?ie(A.depthTexture,0):q(A.depthTexture,0);let be=oe.__webglTexture,se=Yt(A),re=he?i.TEXTURE_CUBE_MAP_POSITIVE_X+$:i.TEXTURE_2D,_e=A.depthTexture.format===Ji?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(A.depthTexture.format===Xi)ye(A)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,_e,re,be,0,se):i.framebufferTexture2D(i.FRAMEBUFFER,_e,re,be,0);else if(A.depthTexture.format===Ji)ye(A)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,_e,re,be,0,se):i.framebufferTexture2D(i.FRAMEBUFFER,_e,re,be,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Jn(D){let A=n.get(D),$=D.isWebGLCubeRenderTarget===!0;if(A.__boundDepthTexture!==D.depthTexture){let he=D.depthTexture;if(A.__depthDisposeCallback&&A.__depthDisposeCallback(),he){let oe=()=>{delete A.__boundDepthTexture,delete A.__depthDisposeCallback,he.removeEventListener("dispose",oe)};he.addEventListener("dispose",oe),A.__depthDisposeCallback=oe}A.__boundDepthTexture=he}if(D.depthTexture&&!A.__autoAllocateDepthBuffer)if($)for(let he=0;he<6;he++)mn(A.__webglFramebuffer[he],D,he);else D.texture.mipmaps.length>0?mn(A.__webglFramebuffer[0],D,0):mn(A.__webglFramebuffer,D,0);else if($){A.__webglDepthbuffer=[];for(let he=0;he<6;he++)if(t.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer[he]),A.__webglDepthbuffer[he]===void 0)A.__webglDepthbuffer[he]=i.createRenderbuffer(),Fn(A.__webglDepthbuffer[he],D,!1);else{let oe=D.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ve=A.__webglDepthbuffer[he];i.bindRenderbuffer(i.RENDERBUFFER,ve),i.framebufferRenderbuffer(i.FRAMEBUFFER,oe,i.RENDERBUFFER,ve)}}else if(D.texture.mipmaps.length>0?t.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer[0]):t.bindFramebuffer(i.FRAMEBUFFER,A.__webglFramebuffer),A.__webglDepthbuffer===void 0)A.__webglDepthbuffer=i.createRenderbuffer(),Fn(A.__webglDepthbuffer,D,!1);else{let oe=D.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ve=A.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,ve),i.framebufferRenderbuffer(i.FRAMEBUFFER,oe,i.RENDERBUFFER,ve)}t.bindFramebuffer(i.FRAMEBUFFER,null)}function ci(D,A,$){let he=n.get(D);A!==void 0&&xt(he.__webglFramebuffer,D,D.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),$!==void 0&&Jn(D)}function hi(D){let A=D.texture,$=n.get(D),he=n.get(A);D.addEventListener("dispose",I),E(D);let oe=D.textures,ve=D.isWebGLCubeRenderTarget===!0,be=oe.length>1;if(be||(he.__webglTexture===void 0&&(he.__webglTexture=i.createTexture()),he.__version=A.version,o.memory.textures++),ve){$.__webglFramebuffer=[];for(let se=0;se<6;se++)if(A.mipmaps.length>0){$.__webglFramebuffer[se]=[];for(let re=0;re<A.mipmaps.length;re++)$.__webglFramebuffer[se][re]=i.createFramebuffer()}else $.__webglFramebuffer[se]=i.createFramebuffer()}else{if(A.mipmaps.length>0){$.__webglFramebuffer=[];for(let se=0;se<A.mipmaps.length;se++)$.__webglFramebuffer[se]=i.createFramebuffer()}else $.__webglFramebuffer=i.createFramebuffer();if(be)for(let se=0,re=oe.length;se<re;se++){let _e=n.get(oe[se]);_e.__webglTexture===void 0&&(_e.__webglTexture=i.createTexture(),o.memory.textures++)}if(D.samples>0&&ye(D)===!1){$.__webglMultisampledFramebuffer=i.createFramebuffer(),$.__webglColorRenderbuffer=[],t.bindFramebuffer(i.FRAMEBUFFER,$.__webglMultisampledFramebuffer);for(let se=0;se<oe.length;se++){let re=oe[se];$.__webglColorRenderbuffer[se]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,$.__webglColorRenderbuffer[se]);let _e=r.convert(re.format,re.colorSpace),De=r.convert(re.type),k=M(re.internalFormat,_e,De,re.normalized,re.colorSpace,D.isXRRenderTarget===!0),ne=Yt(D);i.renderbufferStorageMultisample(i.RENDERBUFFER,ne,k,D.width,D.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+se,i.RENDERBUFFER,$.__webglColorRenderbuffer[se])}i.bindRenderbuffer(i.RENDERBUFFER,null),D.depthBuffer&&($.__webglDepthRenderbuffer=i.createRenderbuffer(),Fn($.__webglDepthRenderbuffer,D,!0)),t.bindFramebuffer(i.FRAMEBUFFER,null)}}if(ve){t.bindTexture(i.TEXTURE_CUBE_MAP,he.__webglTexture),fe(i.TEXTURE_CUBE_MAP,A);for(let se=0;se<6;se++)if(A.mipmaps.length>0)for(let re=0;re<A.mipmaps.length;re++)xt($.__webglFramebuffer[se][re],D,A,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+se,re);else xt($.__webglFramebuffer[se],D,A,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+se,0);_(A)?b(i.TEXTURE_CUBE_MAP):A.mipmaps.length>0&&i.texParameteri(i.TEXTURE_CUBE_MAP,i.TEXTURE_MAX_LEVEL,A.mipmaps.length-1),t.unbindTexture()}else if(be){for(let se=0,re=oe.length;se<re;se++){let _e=oe[se],De=n.get(_e),k=i.TEXTURE_2D;(D.isWebGL3DRenderTarget||D.isWebGLArrayRenderTarget)&&(k=D.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(k,De.__webglTexture),fe(k,_e),xt($.__webglFramebuffer,D,_e,i.COLOR_ATTACHMENT0+se,k,0),_(_e)&&b(k)}t.unbindTexture()}else{let se=i.TEXTURE_2D;if((D.isWebGL3DRenderTarget||D.isWebGLArrayRenderTarget)&&(se=D.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(se,he.__webglTexture),fe(se,A),A.mipmaps.length>0)for(let re=0;re<A.mipmaps.length;re++)xt($.__webglFramebuffer[re],D,A,i.COLOR_ATTACHMENT0,se,re);else xt($.__webglFramebuffer,D,A,i.COLOR_ATTACHMENT0,se,0);_(A)?b(se):A.mipmaps.length>0&&i.texParameteri(se,i.TEXTURE_MAX_LEVEL,A.mipmaps.length-1),t.unbindTexture()}D.depthBuffer&&Jn(D)}function W(D){let A=D.textures;for(let $=0,he=A.length;$<he;$++){let oe=A[$];if(_(oe)&&oe.mipmapsAutoUpdate===!0){let ve=S(D),be=n.get(oe).__webglTexture;t.bindTexture(ve,be),b(ve),t.unbindTexture()}}}let ui=[];function qt(D){if(D.samples>0){if(ye(D)===!1){let A=D.textures,$=D.width,he=D.height,oe=i.COLOR_BUFFER_BIT,ve=D.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,be=n.get(D),se=A.length>1;if(se)for(let _e=0;_e<A.length;_e++)t.bindFramebuffer(i.FRAMEBUFFER,be.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+_e,i.RENDERBUFFER,null),t.bindFramebuffer(i.FRAMEBUFFER,be.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+_e,i.TEXTURE_2D,null,0);t.bindFramebuffer(i.READ_FRAMEBUFFER,be.__webglMultisampledFramebuffer),D.texture.mipmaps.length>0?t.bindFramebuffer(i.DRAW_FRAMEBUFFER,be.__webglFramebuffer[0]):t.bindFramebuffer(i.DRAW_FRAMEBUFFER,be.__webglFramebuffer);for(let _e=0;_e<A.length;_e++){if(D.resolveDepthBuffer&&(D.depthBuffer&&(oe|=i.DEPTH_BUFFER_BIT),D.stencilBuffer&&D.resolveStencilBuffer&&(oe|=i.STENCIL_BUFFER_BIT)),se){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,be.__webglColorRenderbuffer[_e]);let De=n.get(A[_e]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,De,0)}i.blitFramebuffer(0,0,$,he,0,0,$,he,oe,i.NEAREST),l===!0&&(ui.length=0,ui.push(i.COLOR_ATTACHMENT0+_e),D.depthBuffer&&D.storeMultisampledDepthBuffer===!1&&ui.push(ve),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,ui))}if(t.bindFramebuffer(i.READ_FRAMEBUFFER,null),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),se)for(let _e=0;_e<A.length;_e++){t.bindFramebuffer(i.FRAMEBUFFER,be.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+_e,i.RENDERBUFFER,be.__webglColorRenderbuffer[_e]);let De=n.get(A[_e]).__webglTexture;t.bindFramebuffer(i.FRAMEBUFFER,be.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+_e,i.TEXTURE_2D,De,0)}t.bindFramebuffer(i.DRAW_FRAMEBUFFER,be.__webglMultisampledFramebuffer)}else if(D.depthBuffer&&D.storeMultisampledDepthBuffer===!1&&l){let A=D.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[A])}}}function Yt(D){return Math.min(s.maxSamples,D.samples)}function ye(D){let A=n.get(D);return D.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&A.__useRenderToTexture!==!1}function an(D){let A=o.render.frame;h.get(D)!==A&&(h.set(D,A),D.update())}function Xe(D,A){let $=D.colorSpace,he=D.format,oe=D.type;return D.isCompressedTexture===!0||D.isVideoTexture===!0||$!==So&&$!==xs&&(dt.getTransfer($)===Et?(he!==Jt||oe!==Yn)&&Je("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Ye("WebGLTextures: Unsupported texture color space:",$)),A}function je(D){return typeof HTMLImageElement<"u"&&D instanceof HTMLImageElement?(c.width=D.naturalWidth||D.width,c.height=D.naturalHeight||D.height):typeof VideoFrame<"u"&&D instanceof VideoFrame?(c.width=D.displayWidth,c.height=D.displayHeight):(c.width=D.width,c.height=D.height),c}this.allocateTextureUnit=ee,this.resetTextureUnits=N,this.getTextureUnits=O,this.setTextureUnits=z,this.setTexture2D=q,this.setTexture2DArray=te,this.setTexture3D=ae,this.setTextureCube=ie,this.rebindTextures=ci,this.setupRenderTarget=hi,this.updateRenderTargetMipmap=W,this.updateMultisampleRenderTarget=qt,this.setupDepthRenderbuffer=Jn,this.setupFrameBufferTexture=xt,this.useMultisampledRTT=ye,this.dispose=F}function xy(i,e){function t(n,s=xs){let r,o=dt.getTransfer(s);if(n===Yn)return i.UNSIGNED_BYTE;if(n===Zl)return i.UNSIGNED_SHORT_4_4_4_4;if(n===Jl)return i.UNSIGNED_SHORT_5_5_5_1;if(n===_u)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===yu)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===xu)return i.BYTE;if(n===vu)return i.SHORT;if(n===Jr)return i.UNSIGNED_SHORT;if(n===$l)return i.INT;if(n===xi)return i.UNSIGNED_INT;if(n===Cn)return i.FLOAT;if(n===Pi)return i.HALF_FLOAT;if(n===bu)return i.ALPHA;if(n===Mu)return i.RGB;if(n===Jt)return i.RGBA;if(n===Xi)return i.DEPTH_COMPONENT;if(n===Ji)return i.DEPTH_STENCIL;if(n===Su)return i.RED;if(n===Zo)return i.RED_INTEGER;if(n===zs)return i.RG;if(n===Kl)return i.RG_INTEGER;if(n===jl)return i.RGBA_INTEGER;if(n===Jo||n===Ko||n===jo||n===Qo)if(o===Et)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===Jo)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Ko)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===jo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Qo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===Jo)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Ko)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===jo)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Qo)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===Ql||n===ec||n===tc||n===nc)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===Ql)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===ec)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===tc)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===nc)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===ic||n===sc||n===rc||n===oc||n===ac||n===ea||n===lc)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===ic||n===sc)return o===Et?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===rc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===oc)return r.COMPRESSED_R11_EAC;if(n===ac)return r.COMPRESSED_SIGNED_R11_EAC;if(n===ea)return r.COMPRESSED_RG11_EAC;if(n===lc)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===cc||n===hc||n===uc||n===dc||n===fc||n===pc||n===mc||n===gc||n===xc||n===vc||n===_c||n===yc||n===bc||n===Mc)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===cc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===hc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===uc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===dc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===fc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===pc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===mc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===gc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===xc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===vc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===_c)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===yc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===bc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Mc)return o===Et?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Sc||n===wc||n===Ac)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===Sc)return o===Et?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===wc)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===Ac)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===Tc||n===Ec||n===ta||n===Cc)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===Tc)return r.COMPRESSED_RED_RGTC1_EXT;if(n===Ec)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===ta)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Cc)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===hr?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:t}}var vy=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,_y=`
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

}`,$u=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new Fo(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new It({vertexShader:vy,fragmentShader:_y,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Kt(new ps(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Zu=class extends qi{constructor(e,t){super();let n=this,s=null,r=1,o=null,a="local-floor",l=1,c=null,h=null,p=null,d=null,u=null,g=null,x=typeof XRWebGLBinding<"u",m=new $u,f={},y=t.getContextAttributes(),_=null,b=null,S=[],M=[],v=new We,w=null,E=null,C=new gn;C.viewport=new mt;let R=new gn;R.viewport=new mt;let I=[C,R],P=new Wl,L=null,F=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(U){let q=S[U];return q===void 0&&(q=new Wr,S[U]=q),q.getTargetRaySpace()},this.getControllerGrip=function(U){let q=S[U];return q===void 0&&(q=new Wr,S[U]=q),q.getGripSpace()},this.getHand=function(U){let q=S[U];return q===void 0&&(q=new Wr,S[U]=q),q.getHandSpace()};function H(U){let q=M.indexOf(U.inputSource);if(q===-1)return;let te=S[q];te!==void 0&&(te.update(U.inputSource,U.frame,c||o),te.dispatchEvent({type:U.type,data:U.inputSource}))}function B(){s.removeEventListener("select",H),s.removeEventListener("selectstart",H),s.removeEventListener("selectend",H),s.removeEventListener("squeeze",H),s.removeEventListener("squeezestart",H),s.removeEventListener("squeezeend",H),s.removeEventListener("end",B),s.removeEventListener("inputsourceschange",Y);for(let U=0;U<S.length;U++){let q=M[U];q!==null&&(M[U]=null,S[U].disconnect(q))}L=null,F=null,m.reset();for(let U in f)delete f[U];if(e.setRenderTarget(_),u=null,d=null,p=null,s=null,b=null,ee.stop(),n.isPresenting=!1,e.setPixelRatio(w),e.setSize(v.width,v.height,!1),E!==null){let U=E.camera;U.fov=E.fov,U.zoom=E.zoom,U.updateProjectionMatrix(),E=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(U){r=U,n.isPresenting===!0&&Je("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(U){a=U,n.isPresenting===!0&&Je("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(U){c=U},this.getBaseLayer=function(){return d!==null?d:u},this.getBinding=function(){return p===null&&x&&(p=new XRWebGLBinding(s,t)),p},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(U){if(s=U,s!==null){if(_=e.getRenderTarget(),s.addEventListener("select",H),s.addEventListener("selectstart",H),s.addEventListener("selectend",H),s.addEventListener("squeeze",H),s.addEventListener("squeezestart",H),s.addEventListener("squeezeend",H),s.addEventListener("end",B),s.addEventListener("inputsourceschange",Y),y.xrCompatible!==!0&&await t.makeXRCompatible(),w=e.getPixelRatio(),e.getSize(v),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let te=null,ae=null,ie=null;y.depth&&(ie=y.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,te=y.stencil?Ji:Xi,ae=y.stencil?hr:xi);let xe={colorFormat:t.RGBA8,depthFormat:ie,scaleFactor:r};p=this.getBinding(),d=p.createProjectionLayer(xe),s.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),b=new ei(d.textureWidth,d.textureHeight,{format:Jt,type:Yn,depthTexture:new fs(d.textureWidth,d.textureHeight,ae,void 0,void 0,void 0,void 0,void 0,void 0,te),stencilBuffer:y.stencil,colorSpace:e.outputColorSpace,samples:y.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let te={antialias:y.antialias,alpha:!0,depth:y.depth,stencil:y.stencil,framebufferScaleFactor:r};u=new XRWebGLLayer(s,t,te),s.updateRenderState({baseLayer:u}),e.setPixelRatio(1),e.setSize(u.framebufferWidth,u.framebufferHeight,!1),b=new ei(u.framebufferWidth,u.framebufferHeight,{format:Jt,type:Yn,colorSpace:e.outputColorSpace,stencilBuffer:y.stencil,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}b.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await s.requestReferenceSpace(a),ee.setContext(s),ee.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function Y(U){for(let q=0;q<U.removed.length;q++){let te=U.removed[q],ae=M.indexOf(te);ae>=0&&(M[ae]=null,S[ae].disconnect(te))}for(let q=0;q<U.added.length;q++){let te=U.added[q],ae=M.indexOf(te);if(ae===-1){for(let xe=0;xe<S.length;xe++)if(xe>=M.length){M.push(te),ae=xe;break}else if(M[xe]===null){M[xe]=te,ae=xe;break}if(ae===-1)break}let ie=S[ae];ie&&ie.connect(te)}}function G(U,q){q===null?U.matrixWorld.copy(U.matrix):U.matrixWorld.multiplyMatrices(q.matrixWorld,U.matrix),U.matrixWorldInverse.copy(U.matrixWorld).invert()}this.updateCamera=function(U){if(s===null)return;let q=U.near,te=U.far;m.texture!==null&&(m.depthNear>0&&(q=m.depthNear),m.depthFar>0&&(te=m.depthFar)),P.near=R.near=C.near=q,P.far=R.far=C.far=te,(L!==P.near||F!==P.far)&&(s.updateRenderState({depthNear:P.near,depthFar:P.far}),L=P.near,F=P.far),P.layers.mask=U.layers.mask|6,C.layers.mask=P.layers.mask&-5,R.layers.mask=P.layers.mask&-3;let ae=U.parent,ie=P.cameras;G(P,ae);for(let xe=0;xe<ie.length;xe++)G(ie[xe],ae);P.projectionMatrix.copy(C.projectionMatrix),P.projectionMatrixInverse.copy(C.projectionMatrixInverse),E===null&&U.isPerspectiveCamera&&(E={camera:U,fov:U.fov,zoom:U.zoom}),N(U,P,ae)};function N(U,q,te){te===null?U.matrix.copy(q.matrixWorld):(U.matrix.copy(te.matrixWorld),U.matrix.invert(),U.matrix.multiply(q.matrixWorld)),U.matrix.decompose(U.position,U.quaternion,U.scale),U.updateMatrixWorld(!0),U.projectionMatrix.copy(q.projectionMatrix),U.projectionMatrixInverse.copy(q.projectionMatrixInverse),U.isPerspectiveCamera&&(U.fov=wl*2*Math.atan(1/U.projectionMatrix.elements[5]),U.zoom=1)}this.getCamera=function(){return P},this.getFoveation=function(){if(!(d===null&&u===null))return l},this.setFoveation=function(U){l=U,d!==null&&(d.fixedFoveation=U),u!==null&&u.fixedFoveation!==void 0&&(u.fixedFoveation=U)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(P)},this.getCameraTexture=function(U){return f[U]};let O=null;function z(U,q){if(h=q.getViewerPose(c||o),g=q,h!==null){let te=h.views;u!==null&&(e.setRenderTargetFramebuffer(b,u.framebuffer),e.setRenderTarget(b));let ae=!1;te.length!==P.cameras.length&&(P.cameras.length=0,ae=!0);for(let K=0;K<te.length;K++){let fe=te[K],ge=null;if(u!==null)ge=u.getViewport(fe);else{let Rt=p.getViewSubImage(d,fe);ge=Rt.viewport,K===0&&(e.setRenderTargetTextures(b,Rt.colorTexture,Rt.depthStencilTexture),e.setRenderTarget(b))}let Pe=I[K];Pe===void 0&&(Pe=new gn,Pe.layers.enable(K),Pe.viewport=new mt,I[K]=Pe),Pe.matrix.fromArray(fe.transform.matrix),Pe.matrix.decompose(Pe.position,Pe.quaternion,Pe.scale),Pe.projectionMatrix.fromArray(fe.projectionMatrix),Pe.projectionMatrixInverse.copy(Pe.projectionMatrix).invert(),Pe.viewport.set(ge.x,ge.y,ge.width,ge.height),K===0&&(P.matrix.copy(Pe.matrix),P.matrix.decompose(P.position,P.quaternion,P.scale)),ae===!0&&P.cameras.push(Pe)}let ie=s.enabledFeatures;if(ie&&ie.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&x){p=n.getBinding();let K=p.getDepthInformation(te[0]);K&&K.isValid&&K.texture&&m.init(K,s.renderState)}if(ie&&ie.includes("camera-access")&&x){e.state.unbindTexture(),p=n.getBinding();for(let K=0;K<te.length;K++){let fe=te[K].camera;if(fe){let ge=f[fe];ge||(ge=new Fo,f[fe]=ge);let Pe=p.getCameraImage(fe);ge.sourceTexture=Pe}}}}for(let te=0;te<S.length;te++){let ae=M[te],ie=S[te];ae!==null&&ie!==void 0&&ie.update(ae,q,c||o)}O&&O(U,q),q.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:q}),g=null}let ee=new L0;ee.setAnimationLoop(z),this.setAnimationLoop=function(U){O=U},this.dispose=function(){}}},yy=new Tt,G0=new Ke;G0.set(-1,0,0,0,1,0,0,0,1);function by(i,e){function t(m,f){m.matrixAutoUpdate===!0&&m.updateMatrix(),f.value.copy(m.matrix)}function n(m,f){f.color.getRGB(m.fogColor.value,Pu(i)),f.isFog?(m.fogNear.value=f.near,m.fogFar.value=f.far):f.isFogExp2&&(m.fogDensity.value=f.density)}function s(m,f,y,_,b){f.isNodeMaterial?f.uniformsNeedUpdate=!1:f.isMeshBasicMaterial?r(m,f):f.isMeshLambertMaterial?(r(m,f),f.envMap&&(m.envMapIntensity.value=f.envMapIntensity)):f.isMeshToonMaterial?(r(m,f),p(m,f)):f.isMeshPhongMaterial?(r(m,f),h(m,f),f.envMap&&(m.envMapIntensity.value=f.envMapIntensity)):f.isMeshStandardMaterial?(r(m,f),d(m,f),f.isMeshPhysicalMaterial&&u(m,f,b)):f.isMeshMatcapMaterial?(r(m,f),g(m,f)):f.isMeshDepthMaterial?r(m,f):f.isMeshDistanceMaterial?(r(m,f),x(m,f)):f.isMeshNormalMaterial?r(m,f):f.isLineBasicMaterial?(o(m,f),f.isLineDashedMaterial&&a(m,f)):f.isPointsMaterial?l(m,f,y,_):f.isSpriteMaterial?c(m,f):f.isShadowMaterial?(m.color.value.copy(f.color),m.opacity.value=f.opacity):f.isShaderMaterial&&(f.uniformsNeedUpdate=!1)}function r(m,f){m.opacity.value=f.opacity,f.color&&m.diffuse.value.copy(f.color),f.emissive&&m.emissive.value.copy(f.emissive).multiplyScalar(f.emissiveIntensity),f.map&&(m.map.value=f.map,t(f.map,m.mapTransform)),f.alphaMap&&(m.alphaMap.value=f.alphaMap,t(f.alphaMap,m.alphaMapTransform)),f.bumpMap&&(m.bumpMap.value=f.bumpMap,t(f.bumpMap,m.bumpMapTransform),m.bumpScale.value=f.bumpScale,f.side===Gn&&(m.bumpScale.value*=-1)),f.normalMap&&(m.normalMap.value=f.normalMap,t(f.normalMap,m.normalMapTransform),m.normalScale.value.copy(f.normalScale),f.side===Gn&&m.normalScale.value.negate()),f.displacementMap&&(m.displacementMap.value=f.displacementMap,t(f.displacementMap,m.displacementMapTransform),m.displacementScale.value=f.displacementScale,m.displacementBias.value=f.displacementBias),f.emissiveMap&&(m.emissiveMap.value=f.emissiveMap,t(f.emissiveMap,m.emissiveMapTransform)),f.specularMap&&(m.specularMap.value=f.specularMap,t(f.specularMap,m.specularMapTransform)),f.alphaTest>0&&(m.alphaTest.value=f.alphaTest);let y=e.get(f),_=y.envMap,b=y.envMapRotation;_&&(m.envMap.value=_,m.envMapRotation.value.setFromMatrix4(yy.makeRotationFromEuler(b)).transpose(),_.isCubeTexture&&_.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(G0),m.reflectivity.value=f.reflectivity,m.ior.value=f.ior,m.refractionRatio.value=f.refractionRatio),f.lightMap&&(m.lightMap.value=f.lightMap,m.lightMapIntensity.value=f.lightMapIntensity,t(f.lightMap,m.lightMapTransform)),f.aoMap&&(m.aoMap.value=f.aoMap,m.aoMapIntensity.value=f.aoMapIntensity,t(f.aoMap,m.aoMapTransform))}function o(m,f){m.diffuse.value.copy(f.color),m.opacity.value=f.opacity,f.map&&(m.map.value=f.map,t(f.map,m.mapTransform))}function a(m,f){m.dashSize.value=f.dashSize,m.totalSize.value=f.dashSize+f.gapSize,m.scale.value=f.scale}function l(m,f,y,_){m.diffuse.value.copy(f.color),m.opacity.value=f.opacity,m.size.value=f.size*y,m.scale.value=_*.5,f.map&&(m.map.value=f.map,t(f.map,m.uvTransform)),f.alphaMap&&(m.alphaMap.value=f.alphaMap,t(f.alphaMap,m.alphaMapTransform)),f.alphaTest>0&&(m.alphaTest.value=f.alphaTest)}function c(m,f){m.diffuse.value.copy(f.color),m.opacity.value=f.opacity,m.rotation.value=f.rotation,f.map&&(m.map.value=f.map,t(f.map,m.mapTransform)),f.alphaMap&&(m.alphaMap.value=f.alphaMap,t(f.alphaMap,m.alphaMapTransform)),f.alphaTest>0&&(m.alphaTest.value=f.alphaTest)}function h(m,f){m.specular.value.copy(f.specular),m.shininess.value=Math.max(f.shininess,1e-4)}function p(m,f){f.gradientMap&&(m.gradientMap.value=f.gradientMap)}function d(m,f){m.metalness.value=f.metalness,f.metalnessMap&&(m.metalnessMap.value=f.metalnessMap,t(f.metalnessMap,m.metalnessMapTransform)),m.roughness.value=f.roughness,f.roughnessMap&&(m.roughnessMap.value=f.roughnessMap,t(f.roughnessMap,m.roughnessMapTransform)),f.envMap&&(m.envMapIntensity.value=f.envMapIntensity)}function u(m,f,y){m.ior.value=f.ior,f.diffuseRoughness>0&&(m.diffuseRoughness.value=f.diffuseRoughness,f.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=f.diffuseRoughnessMap,t(f.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),f.sheen>0&&(m.sheenColor.value.copy(f.sheenColor).multiplyScalar(f.sheen),m.sheenRoughness.value=f.sheenRoughness,f.sheenColorMap&&(m.sheenColorMap.value=f.sheenColorMap,t(f.sheenColorMap,m.sheenColorMapTransform)),f.sheenRoughnessMap&&(m.sheenRoughnessMap.value=f.sheenRoughnessMap,t(f.sheenRoughnessMap,m.sheenRoughnessMapTransform))),f.clearcoat>0&&(m.clearcoat.value=f.clearcoat,m.clearcoatRoughness.value=f.clearcoatRoughness,f.clearcoatMap&&(m.clearcoatMap.value=f.clearcoatMap,t(f.clearcoatMap,m.clearcoatMapTransform)),f.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=f.clearcoatRoughnessMap,t(f.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),f.clearcoatNormalMap&&(m.clearcoatNormalMap.value=f.clearcoatNormalMap,t(f.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(f.clearcoatNormalScale),f.side===Gn&&m.clearcoatNormalScale.value.negate())),f.dispersion>0&&(m.dispersion.value=f.dispersion),f.retroreflectivity>0&&(m.retroreflectivity.value=f.retroreflectivity),f.iridescence>0&&(m.iridescence.value=f.iridescence,m.iridescenceIOR.value=f.iridescenceIOR,m.iridescenceThicknessMinimum.value=f.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=f.iridescenceThicknessMaximum,f.iridescenceMap&&(m.iridescenceMap.value=f.iridescenceMap,t(f.iridescenceMap,m.iridescenceMapTransform)),f.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=f.iridescenceThicknessMap,t(f.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),f.transmission>0&&(m.transmission.value=f.transmission,m.transmissionSamplerMap.value=y.texture,m.transmissionSamplerSize.value.set(y.width,y.height),f.transmissionMap&&(m.transmissionMap.value=f.transmissionMap,t(f.transmissionMap,m.transmissionMapTransform)),m.thickness.value=f.thickness,f.thicknessMap&&(m.thicknessMap.value=f.thicknessMap,t(f.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=f.attenuationDistance,m.attenuationColor.value.copy(f.attenuationColor)),f.anisotropy>0&&(m.anisotropyVector.value.set(f.anisotropy*Math.cos(f.anisotropyRotation),f.anisotropy*Math.sin(f.anisotropyRotation)),f.anisotropyMap&&(m.anisotropyMap.value=f.anisotropyMap,t(f.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=f.specularIntensity,m.specularColor.value.copy(f.specularColor),f.specularColorMap&&(m.specularColorMap.value=f.specularColorMap,t(f.specularColorMap,m.specularColorMapTransform)),f.specularIntensityMap&&(m.specularIntensityMap.value=f.specularIntensityMap,t(f.specularIntensityMap,m.specularIntensityMapTransform))}function g(m,f){f.matcap&&(m.matcap.value=f.matcap)}function x(m,f){let y=e.get(f).light;m.referencePosition.value.setFromMatrixPosition(y.matrixWorld),m.nearDistance.value=y.shadow.camera.near,m.farDistance.value=y.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function My(i,e,t,n){let s={},r={};function o(y,_){let b=_.program;n.uniformBlockBinding(y,b,s[y.id])}function a(y,_){let b=s[y.id];b===void 0&&(g(y),b=l(y),s[y.id]=b,y.addEventListener("dispose",m));let S=_.program;n.updateUBOMapping(y,S);let M=e.render.frame;r[y.id]!==M&&(c(y),r[y.id]=M)}function l(y){let _=i.createBuffer(),b=y.__size,S=y.usage;return i.bindBuffer(i.UNIFORM_BUFFER,_),i.bufferData(i.UNIFORM_BUFFER,b,S),i.bindBuffer(i.UNIFORM_BUFFER,null),_}function c(y){let _=s[y.id],b=y.uniforms,S=y.__cache;i.bindBuffer(i.UNIFORM_BUFFER,_);for(let M=0,v=b.length;M<v;M++){let w=b[M];if(Array.isArray(w))for(let E=0,C=w.length;E<C;E++)h(w[E],M,E,S);else h(w,M,0,S)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function h(y,_,b,S){if(d(y,_,b,S)===!0){let M=y.__offset,v=y.value;if(Array.isArray(v)){let w=0;for(let E=0;E<v.length;E++){let C=v[E],R=x(C,!0);p(C,y.__data,w),w+=R.storage/Float32Array.BYTES_PER_ELEMENT}}else p(v,y.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,M,y.__data)}}function p(y,_,b){typeof y=="number"||typeof y=="boolean"?_[b]=y:y.isMatrix3?(_[b]=y.elements[0],_[b+1]=y.elements[1],_[b+2]=y.elements[2],_[b+3]=0,_[b+4]=y.elements[3],_[b+5]=y.elements[4],_[b+6]=y.elements[5],_[b+7]=0,_[b+8]=y.elements[6],_[b+9]=y.elements[7],_[b+10]=y.elements[8],_[b+11]=0):ArrayBuffer.isView(y)?_.set(y.subarray(0,_.length-b),b):y.toArray(_,b)}function d(y,_,b,S){let M=y.value,v=_+"_"+b;if(Array.isArray(M)){S[v]===void 0&&(S[v]=[]);let w=S[v],E=!1;for(let C=0;C<M.length;C++)u(M[C],w,C)===!0&&(E=!0);return E}return u(M,S,v)}function u(y,_,b){if(_[b]===void 0)return typeof y=="number"||typeof y=="boolean"?_[b]=y:ArrayBuffer.isView(y)?_[b]=y.slice():_[b]=y.clone(),!0;{let S=_[b];if(typeof y=="number"||typeof y=="boolean"){if(S!==y)return _[b]=y,!0}else{if(ArrayBuffer.isView(y))return!0;if(S.equals(y)===!1)return S.copy(y),!0}}return!1}function g(y){let _=y.uniforms,b=0,S=16;for(let v=0,w=_.length;v<w;v++){let E=Array.isArray(_[v])?_[v]:[_[v]];for(let C=0,R=E.length;C<R;C++){let I=E[C],P=Array.isArray(I.value)?I.value:[I.value],L=Array.isArray(_[v])||Array.isArray(I.value),F=b;for(let B=0,Y=P.length;B<Y;B++){let G=P[B],N=x(G,L),O=b%S,z=O%N.boundary,ee=O+z;b+=z,ee!==0&&S-ee<N.storage&&(b+=S-ee),B===0&&(F=b),b+=N.storage}let H=I.type==="int"?Int32Array:I.type==="uint"?Uint32Array:Float32Array;I.__data=new H((b-F)/Float32Array.BYTES_PER_ELEMENT),I.__offset=F}}let M=b%S;return M>0&&(b+=S-M),y.__size=b,y.__cache={},this}function x(y,_){let b={boundary:0,storage:0};return typeof y=="number"||typeof y=="boolean"?(b.boundary=4,b.storage=4):y.isVector2?(b.boundary=8,b.storage=8):y.isVector3||y.isColor?(b.boundary=16,b.storage=12):y.isVector4?(b.boundary=16,b.storage=16):y.isMatrix3?(b.boundary=16,b.storage=48):y.isMatrix4?(b.boundary=16,b.storage=64):y.isTexture?Je("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(y)?(b.boundary=16,b.storage=y.byteLength):Je("WebGLRenderer: Unsupported uniform value type.",y),_===!0&&(b.boundary=16,b.storage=Math.ceil(b.storage/16)*16),b}function m(y){let _=y.target;_.removeEventListener("dispose",m),i.deleteBuffer(s[_.id]),delete s[_.id],delete r[_.id]}function f(){for(let y in s)i.deleteBuffer(s[y]);s={},r={}}return{bind:o,update:a,dispose:f}}var Sy=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Ki=null;function wy(){return Ki===null&&(Ki=new zn(Sy,16,16,zs,Pi),Ki.name="DFG_LUT",Ki.minFilter=Wt,Ki.magFilter=Wt,Ki.wrapS=Gi,Ki.wrapT=Gi,Ki.generateMipmaps=!1,Ki.needsUpdate=!0),Ki}var oa=class{constructor(e={}){let{canvas:t=i0(),context:n=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:p=!1,reversedDepthBuffer:d=!1,outputBufferType:u=Yn}=e;this.isWebGLRenderer=!0;let g;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");g=n.getContextAttributes().alpha}else g=o;let x=u,m=new Set([jl,Kl,Zo]),f=new Set([Yn,xi,Jr,hr,Zl,Jl]),y=new Uint32Array(4),_=new Int32Array(4),b={textures:[],min:[],max:[],resolution:[],intensity:[]},S=null,M=null,v=[],w=[],E=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Zi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let C=this,R=!1,I=null,P=null,L=null,F=null;this._outputColorSpace=Bn;let H=0,B=0,Y=null,G=-1,N=null,O=new mt,z=new mt,ee=null,U=new it(0),q=0,te=t.width,ae=t.height,ie=1,xe=null,Qe=null,K=new mt(0,0,te,ae),fe=new mt(0,0,te,ae),ge=!1,Pe=new ds,Rt=new Po,gt=!1,Nn=!1,xt=new Tt,Fn=new X,mn=new mt,Jn={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},ci=!1;function hi(){return Y===null?ie:1}let W=n;function ui(T,V){return t.getContext(T,V)}let qt,Yt,ye,an,Xe,je,D,A,$,he,oe,ve,be,se,re,_e,De,k,ne,ue,me,Ae,Ee;try{let T={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:p};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"188"}`),t.addEventListener("webglcontextlost",nt,!1),t.addEventListener("webglcontextrestored",ke,!1),t.addEventListener("webglcontextcreationerror",Ce,!1),W===null){let V="webgl2";if(W=ui(V,T),W===null)throw ui(V)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}qe()}catch(T){throw t.removeEventListener("webglcontextlost",nt,!1),t.removeEventListener("webglcontextrestored",ke,!1),t.removeEventListener("webglcontextcreationerror",Ce,!1),Ye("WebGLRenderer: "+T.message),T}function qe(){qt=new Fv(W),qt.init(),me=new xy(W,qt),Yt=new wv(W,qt,e,me),ye=new my(W,qt),Yt.reversedDepthBuffer&&d&&ye.buffers.depth.setReversed(!0),P=W.createFramebuffer(),L=W.createFramebuffer(),F=W.createFramebuffer(),an=new Bv(W),Xe=new ty,je=new gy(W,qt,ye,Xe,Yt,me,an),D=new Nv(C),A=new Og(W),Ae=new Mv(W,A),$=new Uv(W,A,an,Ae),he=new zv(W,$,A,Ae,an),k=new kv(W,Yt,je),re=new Av(Xe),oe=new ey(C,D,qt,Yt,Ae,re),ve=new by(C,Xe),be=new iy,se=new cy(qt),De=new bv(C,D,ye,he,g,l),_e=new py(C,he,Yt),Ee=new My(W,an,Yt,ye),ne=new Sv(W,qt,an),ue=new Ov(W,qt,an),an.programs=oe.programs,C.capabilities=Yt,C.extensions=qt,C.properties=Xe,C.renderLists=be,C.shadowMap=_e,C.state=ye,C.info=an}x!==Yn&&(E=new Gv(x,t.width,t.height,a,s,r));let de=new Zu(C,W);this.xr=de,this.getContext=function(){return W},this.getContextAttributes=function(){return W.getContextAttributes()},this.forceContextLoss=function(){let T=qt.get("WEBGL_lose_context");T&&T.loseContext()},this.forceContextRestore=function(){let T=qt.get("WEBGL_lose_context");T&&T.restoreContext()},this.getPixelRatio=function(){return ie},this.setPixelRatio=function(T){T===void 0||T===ie||(ie=T,this.setSize(te,ae,!1))},this.getSize=function(T){return T.set(te,ae)},this.setSize=function(T,V,j=!0){if(de.isPresenting){Je("WebGLRenderer: Can't change size while VR device is presenting.");return}te=T,ae=V,t.width=Math.floor(T*ie),t.height=Math.floor(V*ie),j===!0&&(t.style.width=T+"px",t.style.height=V+"px"),E!==null&&E.setSize(t.width,t.height),this.setViewport(0,0,T,V)},this.getDrawingBufferSize=function(T){return T.set(te*ie,ae*ie).floor()},this.setDrawingBufferSize=function(T,V,j){te=T,ae=V,ie=j,t.width=Math.floor(T*j),t.height=Math.floor(V*j),E!==null&&E.setSize(t.width,t.height),this.setViewport(0,0,T,V)},this.setEffects=function(T){if(x===Yn){Ye("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(T){for(let V=0;V<T.length;V++)if(T[V].isOutputPass===!0){Je("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}E.setEffects(T||[])},this.getCurrentViewport=function(T){return T.copy(O)},this.getViewport=function(T){return T.copy(K)},this.setViewport=function(T,V,j,Z){T.isVector4?K.set(T.x,T.y,T.z,T.w):K.set(T,V,j,Z),ye.viewport(O.copy(K).multiplyScalar(hi()).round())},this.getScissor=function(T){return T.copy(fe)},this.setScissor=function(T,V,j,Z){T.isVector4?fe.set(T.x,T.y,T.z,T.w):fe.set(T,V,j,Z),ye.scissor(z.copy(fe).multiplyScalar(hi()).round())},this.getScissorTest=function(){return ge},this.setScissorTest=function(T){ye.setScissorTest(ge=T)},this.setOpaqueSort=function(T){xe=T},this.setTransparentSort=function(T){Qe=T},this.getClearColor=function(T){return T.copy(De.getClearColor())},this.setClearColor=function(){De.setClearColor(...arguments)},this.getClearAlpha=function(){return De.getClearAlpha()},this.setClearAlpha=function(){De.setClearAlpha(...arguments)},this.clear=function(T=!0,V=!0,j=!0){let Z=0;if(T){let J=!1;if(Y!==null){let Me=Y.texture.format;J=m.has(Me)}if(J){let Me=Y.texture.type,Ne=f.has(Me),Se=De.getClearColor(),Ie=De.getClearAlpha(),Ge=Se.r,Ze=Se.g,pt=Se.b;Ne?(y[0]=Ge,y[1]=Ze,y[2]=pt,y[3]=Ie,W.clearBufferuiv(W.COLOR,0,y)):(_[0]=Ge,_[1]=Ze,_[2]=pt,_[3]=Ie,W.clearBufferiv(W.COLOR,0,_))}else Z|=W.COLOR_BUFFER_BIT}V&&(Z|=W.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),j&&(Z|=W.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),Z!==0&&W.clear(Z)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(T){T.setRenderer(this),I=T},this.dispose=function(){t.removeEventListener("webglcontextlost",nt,!1),t.removeEventListener("webglcontextrestored",ke,!1),t.removeEventListener("webglcontextcreationerror",Ce,!1),E!==null&&E.dispose(),De.dispose(),be.dispose(),se.dispose(),je.dispose(),Xe.dispose(),D.dispose(),he.dispose(),$.dispose(),Ae.dispose(),Ee.dispose(),oe.dispose(),de.dispose(),de.removeEventListener("sessionstart",Sd),de.removeEventListener("sessionend",wd),$s.stop()};function nt(T){T.preventDefault(),Cu("WebGLRenderer: Context Lost."),R=!0}function ke(){Cu("WebGLRenderer: Context Restored."),R=!1;let T=an.autoReset,V=_e.enabled,j=_e.autoUpdate,Z=_e.needsUpdate,J=_e.type;qe(),an.autoReset=T,_e.enabled=V,_e.autoUpdate=j,_e.needsUpdate=Z,_e.type=J}function Ce(T){Ye("WebGLRenderer: A WebGL context could not be created. Reason: ",T.statusMessage)}function ot(T){let V=T.target;V.removeEventListener("dispose",ot),sn(V)}function sn(T){Mi(T),Xe.remove(T)}function Mi(T){let V=Xe.get(T).programs;V!==void 0&&(V.forEach(function(j){oe.releaseProgram(j)}),(T.isShaderMaterial||T.isNodeMaterial)&&oe.releaseShaderCache(T))}this.renderBufferDirect=function(T,V,j,Z,J,Me){V===null&&(V=Jn);let Ne=J.isMesh&&J.matrixWorld.determinantAffine()<0,Se=fm(T,V,j,Z,J);ye.setMaterial(Z,Ne);let Ie=j.index,Ge=1;if(Z.wireframe===!0){if(Ie=$.getWireframeAttribute(j),Ie===void 0)return;Ge=2}let Ze=j.drawRange,pt=j.attributes.position,Oe=Ze.start*Ge,ut=(Ze.start+Ze.count)*Ge;Me!==null&&(Oe=Math.max(Oe,Me.start*Ge),ut=Math.min(ut,(Me.start+Me.count)*Ge)),Ie!==null?(Oe=Math.max(Oe,0),ut=Math.min(ut,Ie.count)):pt!=null&&(Oe=Math.max(Oe,0),ut=Math.min(ut,pt.count));let tn=ut-Oe;if(tn<0||tn===1/0)return;Ae.setup(J,Z,Se,j,Ie);let Ot,Dt=ne;if(Ie!==null&&(Ot=A.get(Ie),Dt=ue,Dt.setIndex(Ot)),J.isMesh)Z.wireframe===!0?(ye.setLineWidth(Z.wireframeLinewidth*hi()),Dt.setMode(W.LINES)):Dt.setMode(W.TRIANGLES);else if(J.isLine){let Sn=Z.linewidth;Sn===void 0&&(Sn=1),ye.setLineWidth(Sn*hi()),J.isLineSegments?Dt.setMode(W.LINES):J.isLineLoop?Dt.setMode(W.LINE_LOOP):Dt.setMode(W.LINE_STRIP)}else J.isPoints?Dt.setMode(W.POINTS):J.isSprite&&Dt.setMode(W.TRIANGLES);if(J.isBatchedMesh)if(qt.get("WEBGL_multi_draw"))Dt.renderMultiDraw(J._multiDrawStarts,J._multiDrawCounts,J._multiDrawCount);else{let Sn=J._multiDrawStarts,Fe=J._multiDrawCounts,Un=J._multiDrawCount,wt=Ie?A.get(Ie).bytesPerElement:1,Zs=Xe.get(Z).currentProgram.getUniforms();for(let wn=0;wn<Un;wn++)Zs.setValue(W,"_gl_DrawID",wn),Dt.render(Sn[wn]/wt,Fe[wn])}else if(J.isInstancedMesh)Dt.renderInstances(Oe,tn,J.count);else if(j.isInstancedBufferGeometry){let Sn=j._maxInstanceCount!==void 0?j._maxInstanceCount:1/0,Fe=Math.min(j.instanceCount,Sn);Dt.renderInstances(Oe,tn,Fe)}else Dt.render(Oe,tn)};function Md(T,V,j,Z){I!==null&&T.isNodeMaterial&&I.setObject(Z,T),gt===!0&&re.setState(T,j,!1),T.transparent===!0&&T.side===vn&&T.forceSinglePass===!1?(T.side=Gn,T.needsUpdate=!0,po(T,V,Z),T.side=xn,T.needsUpdate=!0,po(T,V,Z),T.side=vn):po(T,V,Z)}this.compile=function(T,V,j=null){j===null&&(j=T),I!==null&&I.renderStart(T,V,j),M=se.get(j),M.init(V),w.push(M),j.traverseVisible(function(J){J.isLight&&J.layers.test(V.layers)&&(M.pushLight(J),J.castShadow&&M.pushShadow(J))}),T!==j&&T.traverseVisible(function(J){J.isLight&&J.layers.test(V.layers)&&(M.pushLight(J),J.castShadow&&M.pushShadow(J))}),M.setupLights(),I!==null&&I.updateLights(M.state.lightsArray),Nn=this.localClippingEnabled,gt=re.init(this.clippingPlanes,Nn),gt===!0&&re.setGlobalState(this.clippingPlanes,V),I!==null&&_e.render(M.state.shadowsArray,j,V);let Z=new Set;return T.traverse(function(J){if(!(J.isMesh||J.isPoints||J.isLine||J.isSprite))return;let Me=J.material;if(Me)if(Array.isArray(Me))for(let Ne=0;Ne<Me.length;Ne++){let Se=Me[Ne];Md(Se,j,V,J),Z.add(Se)}else Md(Me,j,V,J),Z.add(Me)}),M=w.pop(),I!==null&&I.renderEnd(),Z},this.compileAsync=function(T,V,j=null){let Z=this.compile(T,V,j);return new Promise(J=>{function Me(){if(Z.forEach(function(Ne){let Ie=Xe.get(Ne).currentProgram;(Ie===void 0||Ie.isReady())&&Z.delete(Ne)}),Z.size===0){J(T);return}setTimeout(Me,10)}qt.get("KHR_parallel_shader_compile")!==null?Me():setTimeout(Me,10)})};let ph=null;function um(T){ph&&ph(T)}function Sd(){$s.stop()}function wd(){$s.start()}let $s=new L0;$s.setAnimationLoop(um),typeof self<"u"&&$s.setContext(self),this.setAnimationLoop=function(T){ph=T,de.setAnimationLoop(T),T===null?$s.stop():$s.start()},de.addEventListener("sessionstart",Sd),de.addEventListener("sessionend",wd),this.render=function(T,V){if(V!==void 0&&V.isCamera!==!0){Ye("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(R===!0)return;I!==null&&I.renderStart(T,V);let j=de.enabled===!0&&de.isPresenting===!0,Z=E!==null&&(Y===null||j)&&E.begin(C,Y);if(T.matrixWorldAutoUpdate===!0&&T.updateMatrixWorld(),V.parent===null&&V.matrixWorldAutoUpdate===!0&&V.updateMatrixWorld(),de.enabled===!0&&de.isPresenting===!0&&(E===null||E.isCompositing()===!1)&&(de.cameraAutoUpdate===!0&&de.updateCamera(V),V=de.getCamera()),T.isScene===!0&&T.onBeforeRender(C,T,V,Y),M=se.get(T,w.length),M.init(V),M.state.textureUnits=je.getTextureUnits(),w.push(M),xt.multiplyMatrices(V.projectionMatrix,V.matrixWorldInverse),V.isArrayCamera?Rt.setFromArrayCamera(V):Pe.setFromProjectionMatrix(xt,mi,V.reversedDepth),Nn=this.localClippingEnabled,gt=re.init(this.clippingPlanes,Nn),S=be.get(T,v.length),S.init(),v.push(S),this.info.render.frame++,de.enabled===!0&&de.isPresenting===!0){let Ne=C.xr.getDepthSensingMesh();Ne!==null&&mh(Ne,V,-1/0,C.sortObjects)}mh(T,V,0,C.sortObjects),S.finish(),I!==null&&I.updateLights(M.state.lightsArray),C.sortObjects===!0&&S.sort(xe,Qe),ci=de.enabled===!1||de.isPresenting===!1||de.hasDepthSensing()===!1,ci&&De.addToRenderList(S,T),this.info.autoReset===!0&&this.info.reset(),gt===!0&&re.beginShadows();let J=M.state.shadowsArray;if(_e.render(J,T,V),gt===!0&&re.endShadows(),(Z&&E.hasRenderPass())===!1){let Ne=S.opaque,Se=S.transmissive;if(M.setupLights(),V.isArrayCamera){let Ie=V.cameras;if(Se.length>0)for(let Ge=0,Ze=Ie.length;Ge<Ze;Ge++){let pt=Ie[Ge];Td(Ne,Se,T,pt)}ci&&De.render(T);for(let Ge=0,Ze=Ie.length;Ge<Ze;Ge++){let pt=Ie[Ge];Ad(S,T,pt,pt.viewport)}}else Se.length>0&&Td(Ne,Se,T,V),ci&&De.render(T),Ad(S,T,V)}Y!==null&&B===0&&(je.updateMultisampleRenderTarget(Y),je.updateRenderTargetMipmap(Y)),Z&&E.end(C),T.isScene===!0&&T.onAfterRender(C,T,V),Ae.resetDefaultState(),G=-1,N=null,w.pop(),w.length>0?(M=w[w.length-1],je.setTextureUnits(M.state.textureUnits),gt===!0&&re.setGlobalState(C.clippingPlanes,M.state.camera)):M=null,v.pop(),v.length>0?S=v[v.length-1]:S=null,I!==null&&I.renderEnd()};function mh(T,V,j,Z){if(T.visible===!1)return;if(T.layers.test(V.layers)){if(T.isGroup)j=T.renderOrder;else if(T.isLOD)T.autoUpdate===!0&&T.update(V);else if(T.isLight)M.pushLight(T),T.castShadow&&M.pushShadow(T);else if(T.isSprite){let Ne=V.isArrayCamera?Rt:Pe;if(!T.frustumCulled||T.intersectsFrustum(Ne)){Z&&mn.setFromMatrixPosition(T.matrixWorld).applyMatrix4(xt);let Se=he.update(T),Ie=T.material;Ie.visible&&S.push(T,Se,Ie,j,mn.z,null,V)}}else if(T.isMesh||T.isLine||T.isPoints){let Ne=V.isArrayCamera?Rt:Pe;if(!T.frustumCulled||T.intersectsFrustum(Ne)){let Se=he.update(T),Ie=T.material;if(Z&&(T.boundingSphere!==void 0?(T.boundingSphere===null&&T.computeBoundingSphere(),mn.copy(T.boundingSphere.center)):(Se.boundingSphere===null&&Se.computeBoundingSphere(),mn.copy(Se.boundingSphere.center)),mn.applyMatrix4(T.matrixWorld).applyMatrix4(xt)),Array.isArray(Ie)){let Ge=Se.groups;for(let Ze=0,pt=Ge.length;Ze<pt;Ze++){let Oe=Ge[Ze],ut=Ie[Oe.materialIndex];ut&&ut.visible&&S.push(T,Se,ut,j,mn.z,Oe,V)}}else Ie.visible&&S.push(T,Se,Ie,j,mn.z,null,V)}}}let Me=T.children;for(let Ne=0,Se=Me.length;Ne<Se;Ne++)mh(Me[Ne],V,j,Z)}function Ad(T,V,j,Z){let{opaque:J,transmissive:Me,transparent:Ne}=T;M.setupLightsView(j),gt===!0&&re.setGlobalState(C.clippingPlanes,j),Z&&ye.viewport(O.copy(Z)),J.length>0&&Sa(J,V,j),Me.length>0&&Sa(Me,V,j),Ne.length>0&&Sa(Ne,V,j),ye.buffers.depth.setTest(!0),ye.buffers.depth.setMask(!0),ye.buffers.color.setMask(!0),ye.setPolygonOffset(!1)}function Td(T,V,j,Z){if((j.isScene===!0?j.overrideMaterial:null)!==null)return;if(M.state.transmissionRenderTarget[Z.id]===void 0){let Oe=qt.has("EXT_color_buffer_half_float")||qt.has("EXT_color_buffer_float");M.state.transmissionRenderTarget[Z.id]=new ei(1,1,{generateMipmaps:!0,type:Oe?Pi:Yn,minFilter:Hn,samples:Math.max(4,Yt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:dt.workingColorSpace})}let Me=M.state.transmissionRenderTarget[Z.id],Ne=Z.viewport||O;Me.setSize(Ne.z*C.transmissionResolutionScale,Ne.w*C.transmissionResolutionScale);let Se=C.getRenderTarget(),Ie=C.getActiveCubeFace(),Ge=C.getActiveMipmapLevel();C.setRenderTarget(Me),C.getClearColor(U),q=C.getClearAlpha(),q<1&&C.setClearColor(16777215,.5),C.clear(),ci&&De.render(j);let Ze=C.toneMapping;C.toneMapping=Zi;let pt=Z.viewport;if(Z.viewport!==void 0&&(Z.viewport=void 0),M.setupLightsView(Z),gt===!0&&re.setGlobalState(C.clippingPlanes,Z),Sa(T,j,Z),je.updateMultisampleRenderTarget(Me),je.updateRenderTargetMipmap(Me),qt.has("WEBGL_multisampled_render_to_texture")===!1){let Oe=!1;for(let ut=0,tn=V.length;ut<tn;ut++){let Ot=V[ut],{object:Dt,geometry:Sn,material:Fe,group:Un}=Ot;if(Fe.side===vn&&Dt.layers.test(Z.layers)){let wt=Fe.side;Fe.side=Gn,Fe.needsUpdate=!0,Ed(Dt,j,Z,Sn,Fe,Un),Fe.side=wt,Fe.needsUpdate=!0,Oe=!0}}Oe===!0&&(je.updateMultisampleRenderTarget(Me),je.updateRenderTargetMipmap(Me))}C.setRenderTarget(Se,Ie,Ge),C.setClearColor(U,q),pt!==void 0&&(Z.viewport=pt),C.toneMapping=Ze}function Sa(T,V,j){let Z=V.isScene===!0?V.overrideMaterial:null;for(let J=0,Me=T.length;J<Me;J++){let Ne=T[J],{object:Se,geometry:Ie,group:Ge}=Ne,Ze=Ne.material;Ze.allowOverride===!0&&Z!==null&&(Ze=Z),Se.layers.test(j.layers)&&Ed(Se,V,j,Ie,Ze,Ge)}}function Ed(T,V,j,Z,J,Me){I!==null&&J.isNodeMaterial&&I.setObject(T,J),T.onBeforeRender(C,V,j,Z,J,Me),T.modelViewMatrix.multiplyMatrices(j.matrixWorldInverse,T.matrixWorld),T.normalMatrix.getNormalMatrix(T.modelViewMatrix),J.onBeforeRender(C,V,j,Z,T,Me),J.transparent===!0&&J.side===vn&&J.forceSinglePass===!1?(J.side=Gn,J.needsUpdate=!0,C.renderBufferDirect(j,V,Z,J,T,Me),J.side=xn,J.needsUpdate=!0,C.renderBufferDirect(j,V,Z,J,T,Me),J.side=vn):C.renderBufferDirect(j,V,Z,J,T,Me),T.onAfterRender(C,V,j,Z,J,Me)}function Cd(T){let V=0;for(let j of T)j.texture!==null&&V++;return V}function po(T,V,j){V.isScene!==!0&&(V=Jn);let Z=Xe.get(T),J=M.state.lights,Me=M.state.shadowsArray,Ne=J.state.version,Se=oe.getParameters(T,J.state,Me,V,j,M.state.lightProbeGridArray),Ie=oe.getProgramCacheKey(Se),Ge=Z.programs;Z.environment=T.isMeshStandardMaterial||T.isMeshLambertMaterial||T.isMeshPhongMaterial?V.environment:null,Z.fog=V.fog;let Ze=T.isMeshStandardMaterial||T.isMeshLambertMaterial&&!T.envMap||T.isMeshPhongMaterial&&!T.envMap;Z.envMap=D.get(T.envMap||Z.environment,Ze),Z.envMapRotation=Z.environment!==null&&T.envMap===null?V.environmentRotation:T.envMapRotation,Ge===void 0&&(T.addEventListener("dispose",ot),Ge=new Map,Z.programs=Ge,Z.programVariants=new Map);let pt=Ge.get(Ie);if(pt!==void 0){if(Z.currentProgram===pt&&Z.lightsStateVersion===Ne)return Pd(T,Se),pt}else Se.uniforms=oe.getUniforms(T),I!==null&&T.isNodeMaterial&&I.build(T,j,Se),T.onBeforeCompile(Se,C),pt=oe.acquireProgram(Se,Ie),Ge.set(Ie,pt),Z.uniforms=Se.uniforms;let Oe=Z.uniforms;return(!T.isShaderMaterial&&!T.isRawShaderMaterial||T.clipping===!0)&&(Oe.clippingPlanes=re.uniform),Pd(T,Se),Z.needsLights=mm(T),Z.lightsStateVersion=Ne,Z.needsLights&&(Oe.ambientLightColor.value=J.state.ambient,Oe.sunLights.value=J.state.sun,Oe.sunLightShadows.value=J.state.sunShadow,Oe.directionalLights.value=J.state.directional,Oe.directionalLightShadows.value=J.state.directionalShadow,Oe.spotLights.value=J.state.spot,Oe.spotLightShadows.value=J.state.spotShadow,Oe.rectAreaLights.value=J.state.rectArea,Oe.ltc_1.value=J.state.rectAreaLTC1,Oe.ltc_2.value=J.state.rectAreaLTC2,Oe.pointLights.value=J.state.point,Oe.pointLightShadows.value=J.state.pointShadow,Oe.hemisphereLights.value=J.state.hemi,Oe.sunShadowMatrix.value=J.state.sunShadowMatrix,Oe.sunShadowCascade.value=J.state.sunShadowCascade,Oe.directionalShadowMatrix.value=J.state.directionalShadowMatrix,Oe.spotLightMatrix.value=J.state.spotLightMatrix,Oe.spotLightMap.value=J.state.spotLightMap,Oe.pointShadowMatrix.value=J.state.pointShadowMatrix),Z.numLightProbeGrids=Cd(M.state.lightProbeGridArray),Z.currentProgram=pt,Z.uniformsList=null,pt}function dm(T,V,j,Z,J){let Me=Xe.get(T),Ne=Me.currentProgram.id+","+Z+","+J,Se=Me.programVariants.get(Ne);return Se===void 0?(Se=po(T,V,j),Me.programVariants.set(Ne,Se)):(Me.currentProgram=Se,Me.uniformsList=null,Me.outputColorSpace=Z,Me.toneMapping=J),Se}function Rd(T){if(T.uniformsList===null){let V=T.currentProgram.getUniforms();T.uniformsList=Kr.seqWithValue(V.seq,T.uniforms)}return T.uniformsList}function Pd(T,V){let j=Xe.get(T);j.outputColorSpace=V.outputColorSpace,j.batching=V.batching,j.batchingColor=V.batchingColor,j.instancing=V.instancing,j.instancingColor=V.instancingColor,j.instancingMorph=V.instancingMorph,j.skinning=V.skinning,j.morphTargets=V.morphTargets,j.morphNormals=V.morphNormals,j.morphColors=V.morphColors,j.morphTargetsCount=V.morphTargetsCount,j.numClippingPlanes=V.numClippingPlanes,j.numIntersection=V.numClipIntersection,j.vertexAlphas=V.vertexAlphas,j.vertexTangents=V.vertexTangents,j.toneMapping=V.toneMapping}function fm(T,V,j,Z,J){V.isScene!==!0&&(V=Jn),je.resetTextureUnits();let Me=V.fog,Ne=Z.isMeshStandardMaterial||Z.isMeshLambertMaterial||Z.isMeshPhongMaterial?V.environment:null,Se=Y===null?C.outputColorSpace:Y.isXRRenderTarget===!0?Y.texture.colorSpace:dt.workingColorSpace,Ie=Z.isMeshStandardMaterial||Z.isMeshLambertMaterial&&!Z.envMap||Z.isMeshPhongMaterial&&!Z.envMap,Ge=D.get(Z.envMap||Ne,Ie),Ze=Z.vertexColors===!0&&!!j.attributes.color&&j.attributes.color.itemSize===4,pt=!!j.attributes.tangent&&(!!Z.normalMap||Z.anisotropy>0),Oe=!!j.morphAttributes.position,ut=!!j.morphAttributes.normal,tn=!!j.morphAttributes.color,Ot=Zi;Z.toneMapped&&(Y===null||Y.isXRRenderTarget===!0)&&(Ot=C.toneMapping);let Dt=j.morphAttributes.position||j.morphAttributes.normal||j.morphAttributes.color,Sn=Dt!==void 0?Dt.length:0,Fe=Xe.get(Z),Un=M.state.lights;if(gt===!0&&(Nn===!0||T!==N)){let Vt=T===N&&Z.id===G;re.setState(Z,T,Vt)}let wt=!1,Zs=!1;Z.version===Fe.__version?Fe.needsLights&&Fe.lightsStateVersion!==Un.state.version||J.isBatchedMesh&&Fe.batching===!1||!J.isBatchedMesh&&Fe.batching===!0||J.isBatchedMesh&&Fe.batchingColor===!0&&J._colorsTexture===null||J.isBatchedMesh&&Fe.batchingColor===!1&&J._colorsTexture!==null||J.isInstancedMesh&&Fe.instancing===!1||!J.isInstancedMesh&&Fe.instancing===!0||J.isSkinnedMesh&&Fe.skinning===!1||!J.isSkinnedMesh&&Fe.skinning===!0||J.isInstancedMesh&&Fe.instancingColor===!0&&J.instanceColor===null||J.isInstancedMesh&&Fe.instancingColor===!1&&J.instanceColor!==null||J.isInstancedMesh&&Fe.instancingMorph===!0&&J.morphTexture===null||J.isInstancedMesh&&Fe.instancingMorph===!1&&J.morphTexture!==null||Fe.envMap!==Ge||Z.fog===!0&&Fe.fog!==Me||Fe.numClippingPlanes!==void 0&&(Fe.numClippingPlanes!==re.numPlanes||Fe.numIntersection!==re.numIntersection)||Fe.vertexAlphas!==Ze||Fe.vertexTangents!==pt||Fe.morphTargets!==Oe||Fe.morphNormals!==ut||Fe.morphColors!==tn||Fe.morphTargetsCount!==Sn||Fe.numLightProbeGrids!==Cd(M.state.lightProbeGridArray)?wt=!0:(Fe.outputColorSpace!==Se||Fe.toneMapping!==Ot)&&(Zs=!0):(wt=!0,Fe.__version=Z.version);let wn=Fe.currentProgram;(wt===!0||Zs===!0)&&(wn=Zs===!0?dm(Z,V,J,Se,Ot):po(Z,V,J),I&&Z.isNodeMaterial&&I.onUpdateProgram(Z,wn,Fe));let wa=!1,Cs=!1,Js=!1,vt=wn.getUniforms(),fn=Fe.uniforms;if(ye.useProgram(wn.program)&&(wa=!0,Cs=!0,Js=!0),Z.id!==G&&(G=Z.id,Cs=!0),wa||N!==T){ye.buffers.depth.getReversed()&&T.reversedDepth!==!0&&(T._reversedDepth=!0,T.updateProjectionMatrix()),vt.setValue(W,"projectionMatrix",T.projectionMatrix),vt.setValue(W,"viewMatrix",T.matrixWorldInverse);let ln=vt.map.cameraPosition;ln!==void 0&&ln.setValue(W,Fn.setFromMatrixPosition(T.matrixWorld)),Yt.logarithmicDepthBuffer&&vt.setValue(W,"logDepthBufFC",2/(Math.log(T.far+1)/Math.LN2)),(Z.isMeshPhongMaterial||Z.isMeshToonMaterial||Z.isMeshLambertMaterial||Z.isMeshBasicMaterial||Z.isMeshStandardMaterial||Z.isShaderMaterial)&&vt.setValue(W,"isOrthographic",T.isOrthographicCamera===!0),N!==T&&(N=T,Cs=!0,Js=!0)}if(Fe.needsLights&&(Un.state.sunShadowMap.length>0&&vt.setValue(W,"sunShadowMap",Un.state.sunShadowMap,je),Un.state.directionalShadowMap.length>0&&vt.setValue(W,"directionalShadowMap",Un.state.directionalShadowMap,je),Un.state.spotShadowMap.length>0&&vt.setValue(W,"spotShadowMap",Un.state.spotShadowMap,je),Un.state.pointShadowMap.length>0&&vt.setValue(W,"pointShadowMap",Un.state.pointShadowMap,je)),J.isSkinnedMesh){vt.setOptional(W,J,"bindMatrix"),vt.setOptional(W,J,"bindMatrixInverse");let Vt=J.skeleton;Vt&&(Vt.boneTexture===null&&Vt.computeBoneTexture(),vt.setValue(W,"boneTexture",Vt.boneTexture,je))}J.isBatchedMesh&&(vt.setOptional(W,J,"batchingTexture"),vt.setValue(W,"batchingTexture",J._matricesTexture,je),vt.setOptional(W,J,"batchingIdTexture"),vt.setValue(W,"batchingIdTexture",J._indirectTexture,je),vt.setOptional(W,J,"batchingColorTexture"),J._colorsTexture!==null&&vt.setValue(W,"batchingColorTexture",J._colorsTexture,je));let Si=j.morphAttributes;if((Si.position!==void 0||Si.normal!==void 0||Si.color!==void 0)&&k.update(J,j,wn),(Cs||Fe.receiveShadow!==J.receiveShadow)&&(Fe.receiveShadow=J.receiveShadow,vt.setValue(W,"receiveShadow",J.receiveShadow)),(Z.isMeshStandardMaterial||Z.isMeshLambertMaterial||Z.isMeshPhongMaterial)&&Z.envMap===null&&V.environment!==null&&(fn.envMapIntensity.value=V.environmentIntensity),fn.dfgLUT!==void 0&&(fn.dfgLUT.value=wy()),Cs){if(vt.setValue(W,"toneMappingExposure",C.toneMappingExposure),Fe.needsLights&&pm(fn,Js),Me&&Z.fog===!0&&ve.refreshFogUniforms(fn,Me),ve.refreshMaterialUniforms(fn,Z,ie,ae,M.state.transmissionRenderTarget[T.id]),Fe.needsLights&&Fe.numLightProbeGrids>0){let Vt=b,ln=0;for(let Oi of M.state.lightProbeGridArray)Oi.texture!==null&&(Vt.textures[ln]=Oi.texture,Vt.min[ln]=Oi.boundingBox.min,Vt.max[ln]=Oi.boundingBox.max,Vt.resolution[ln]=Oi.resolution,Vt.intensity[ln]=Oi.intensity,ln++);for(let Oi in Vt)Vt[Oi].length=ln;fn.probesSH.value=Vt.textures,fn.probesMin.value=Vt.min,fn.probesMax.value=Vt.max,fn.probesResolution.value=Vt.resolution,fn.probesIntensity.value=Vt.intensity}Kr.upload(W,Rd(Fe),fn,je)}if(Z.isShaderMaterial&&Z.uniformsNeedUpdate===!0&&(Kr.upload(W,Rd(Fe),fn,je),Z.uniformsNeedUpdate=!1),Z.isSpriteMaterial&&vt.setValue(W,"center",J.center),vt.setValue(W,"modelViewMatrix",J.modelViewMatrix),vt.setValue(W,"normalMatrix",J.normalMatrix),vt.setValue(W,"modelMatrix",J.matrixWorld),Z.uniformsGroups!==void 0){let Vt=Z.uniformsGroups;for(let ln=0,Oi=Vt.length;ln<Oi;ln++){let Ld=Vt[ln];Ee.update(Ld,wn),Ee.bind(Ld,wn)}}return wn}function pm(T,V){T.ambientLightColor.needsUpdate=V,T.sunLights.needsUpdate=V,T.sunLightShadows.needsUpdate=V,T.directionalLights.needsUpdate=V,T.directionalLightShadows.needsUpdate=V,T.pointLights.needsUpdate=V,T.pointLightShadows.needsUpdate=V,T.spotLights.needsUpdate=V,T.spotLightShadows.needsUpdate=V,T.rectAreaLights.needsUpdate=V,T.hemisphereLights.needsUpdate=V}function mm(T){return T.isMeshLambertMaterial||T.isMeshToonMaterial||T.isMeshPhongMaterial||T.isMeshStandardMaterial||T.isShadowMaterial||T.isShaderMaterial&&T.lights===!0}this.getActiveCubeFace=function(){return H},this.getActiveMipmapLevel=function(){return B},this.getRenderTarget=function(){return Y},this.setRenderTargetTextures=function(T,V,j){let Z=Xe.get(T);Z.__autoAllocateDepthBuffer=T.resolveDepthBuffer===!1,Z.__autoAllocateDepthBuffer===!1&&(Z.__useRenderToTexture=!1),Xe.get(T.texture).__webglTexture=V,Xe.get(T.depthTexture).__webglTexture=Z.__autoAllocateDepthBuffer?void 0:j,Z.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(T,V){let j=Xe.get(T);j.__webglFramebuffer=V,j.__useDefaultFramebuffer=V===void 0},this.setRenderTarget=function(T,V=0,j=0){Y=T,H=V,B=j;let Z=null,J=!1,Me=!1;if(T){let Se=Xe.get(T);if(Se.__useDefaultFramebuffer!==void 0){ye.bindFramebuffer(W.FRAMEBUFFER,Se.__webglFramebuffer),O.copy(T.viewport),z.copy(T.scissor),ee=T.scissorTest,ye.viewport(O),ye.scissor(z),ye.setScissorTest(ee),G=-1;return}else if(Se.__webglFramebuffer===void 0)je.setupRenderTarget(T);else if(Se.__hasExternalTextures)je.rebindTextures(T,Xe.get(T.texture).__webglTexture,Xe.get(T.depthTexture).__webglTexture);else if(T.depthBuffer){let Ze=T.depthTexture;if(Se.__boundDepthTexture!==Ze){if(Ze!==null&&Xe.has(Ze)&&(T.width!==Ze.image.width||T.height!==Ze.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");je.setupDepthRenderbuffer(T)}}let Ie=T.texture;(Ie.isData3DTexture||Ie.isDataArrayTexture||Ie.isCompressedArrayTexture)&&(Me=!0);let Ge=Xe.get(T).__webglFramebuffer;T.isWebGLCubeRenderTarget?(Array.isArray(Ge[V])?Z=Ge[V][j]:Z=Ge[V],J=!0):T.samples>0&&je.useMultisampledRTT(T)===!1?Z=Xe.get(T).__webglMultisampledFramebuffer:Array.isArray(Ge)?Z=Ge[j]:Z=Ge,O.copy(T.viewport),z.copy(T.scissor),ee=T.scissorTest}else O.copy(K).multiplyScalar(ie).round(),z.copy(fe).multiplyScalar(ie).round(),ee=ge;if(j!==0&&(Z=P),ye.bindFramebuffer(W.FRAMEBUFFER,Z)&&ye.drawBuffers(T,Z),ye.viewport(O),ye.scissor(z),ye.setScissorTest(ee),J){let Se=Xe.get(T.texture);W.framebufferTexture2D(W.FRAMEBUFFER,W.COLOR_ATTACHMENT0,W.TEXTURE_CUBE_MAP_POSITIVE_X+V,Se.__webglTexture,j)}else if(Me){let Se=V;for(let Ie=0;Ie<T.textures.length;Ie++){let Ge=Xe.get(T.textures[Ie]);W.framebufferTextureLayer(W.FRAMEBUFFER,W.COLOR_ATTACHMENT0+Ie,Ge.__webglTexture,j,Se)}}else if(T!==null&&j!==0){let Se=Xe.get(T.texture);W.framebufferTexture2D(W.FRAMEBUFFER,W.COLOR_ATTACHMENT0,W.TEXTURE_2D,Se.__webglTexture,j)}G=-1};function Id(T){let V=Xe.get(T);return(V.__readFormat!==T.format||V.__readType!==T.type)&&(V.__readFormat=T.format,V.__readType=T.type,V.__formatReadable=Yt.textureFormatReadable(T.format),V.__typeReadable=Yt.textureTypeReadable(T.type)),V}this.readRenderTargetPixels=function(T,V,j,Z,J,Me,Ne,Se=0){if(!(T&&T.isWebGLRenderTarget)){Ye("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Ie=Xe.get(T).__webglFramebuffer;if(T.isWebGLCubeRenderTarget&&Ne!==void 0&&(Ie=Ie[Ne]),Array.isArray(Ie)&&(Ie=Ie[0]),Ie){let Ge=ye.getBoundFramebuffer(W.READ_FRAMEBUFFER);ye.bindFramebuffer(W.READ_FRAMEBUFFER,Ie);try{let Ze=T.textures[Se],pt=Ze.format,Oe=Ze.type;T.textures.length>1&&W.readBuffer(W.COLOR_ATTACHMENT0+Se);let ut=Id(Ze);if(ut.__formatReadable===!1){Ye("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(ut.__typeReadable===!1){Ye("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}V>=0&&V<=T.width-Z&&j>=0&&j<=T.height-J&&W.readPixels(V,j,Z,J,me.convert(pt),me.convert(Oe),Me)}finally{ye.bindFramebuffer(W.READ_FRAMEBUFFER,Ge)}}},this.readRenderTargetPixelsAsync=async function(T,V,j,Z,J,Me,Ne,Se=0){if(!(T&&T.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Ie=Xe.get(T).__webglFramebuffer;if(T.isWebGLCubeRenderTarget&&Ne!==void 0&&(Ie=Ie[Ne]),Array.isArray(Ie)&&(Ie=Ie[0]),Ie)if(V>=0&&V<=T.width-Z&&j>=0&&j<=T.height-J){let Ge=ye.getBoundFramebuffer(W.READ_FRAMEBUFFER);ye.bindFramebuffer(W.READ_FRAMEBUFFER,Ie);let Ze=T.textures[Se],pt=Ze.format,Oe=Ze.type;T.textures.length>1&&W.readBuffer(W.COLOR_ATTACHMENT0+Se);let ut=Id(Ze);if(ut.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(ut.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let tn=W.createBuffer();W.bindBuffer(W.PIXEL_PACK_BUFFER,tn),W.bufferData(W.PIXEL_PACK_BUFFER,Me.byteLength,W.STREAM_READ),W.readPixels(V,j,Z,J,me.convert(pt),me.convert(Oe),0),W.bindBuffer(W.PIXEL_PACK_BUFFER,null),ye.bindFramebuffer(W.READ_FRAMEBUFFER,Ge);let Ot=W.fenceSync(W.SYNC_GPU_COMMANDS_COMPLETE,0);return W.flush(),await r0(W,Ot,4),W.bindBuffer(W.PIXEL_PACK_BUFFER,tn),W.getBufferSubData(W.PIXEL_PACK_BUFFER,0,Me),W.bindBuffer(W.PIXEL_PACK_BUFFER,null),W.deleteBuffer(tn),W.deleteSync(Ot),Me}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(T,V=null,j=0){let Z=Math.pow(2,-j),J=Math.floor(T.image.width*Z),Me=Math.floor(T.image.height*Z),Ne=V!==null?V.x:0,Se=V!==null?V.y:0;je.setTexture2D(T,0),ye.activeTexture(W.TEXTURE0),W.copyTexSubImage2D(W.TEXTURE_2D,j,0,0,Ne,Se,J,Me),ye.unbindTexture()},this.copyTextureToTexture=function(T,V,j=null,Z=null,J=0,Me=0){let Ne,Se,Ie,Ge,Ze,pt,Oe,ut,tn,Ot=T.isCompressedTexture?T.mipmaps[Me]:T.image;if(j!==null)Ne=j.max.x-j.min.x,Se=j.max.y-j.min.y,Ie=j.isBox3?j.max.z-j.min.z:1,Ge=j.min.x,Ze=j.min.y,pt=j.isBox3?j.min.z:0;else{let vt=Math.pow(2,-J);Ne=Math.floor(T.width*vt),Se=Math.floor(T.height*vt),T.isDataArrayTexture?Ie=Ot.depth:T.isData3DTexture?Ie=Math.floor(Ot.depth*vt):Ie=1,Ge=0,Ze=0,pt=0}Z!==null?(Oe=Z.x,ut=Z.y,tn=Z.z):(Oe=0,ut=0,tn=0);let Dt=me.convert(V.format),Sn=me.convert(V.type),Fe;V.isData3DTexture?(je.setTexture3D(V,0),Fe=W.TEXTURE_3D):V.isDataArrayTexture||V.isCompressedArrayTexture?(je.setTexture2DArray(V,0),Fe=W.TEXTURE_2D_ARRAY):(je.setTexture2D(V,0),Fe=W.TEXTURE_2D),ye.activeTexture(W.TEXTURE0),ye.pixelStorei(W.UNPACK_FLIP_Y_WEBGL,V.flipY),ye.pixelStorei(W.UNPACK_PREMULTIPLY_ALPHA_WEBGL,V.premultiplyAlpha),ye.pixelStorei(W.UNPACK_ALIGNMENT,V.unpackAlignment);let Un=ye.getParameter(W.UNPACK_ROW_LENGTH),wt=ye.getParameter(W.UNPACK_IMAGE_HEIGHT),Zs=ye.getParameter(W.UNPACK_SKIP_PIXELS),wn=ye.getParameter(W.UNPACK_SKIP_ROWS),wa=ye.getParameter(W.UNPACK_SKIP_IMAGES);ye.pixelStorei(W.UNPACK_ROW_LENGTH,Ot.width),ye.pixelStorei(W.UNPACK_IMAGE_HEIGHT,Ot.height),ye.pixelStorei(W.UNPACK_SKIP_PIXELS,Ge),ye.pixelStorei(W.UNPACK_SKIP_ROWS,Ze),ye.pixelStorei(W.UNPACK_SKIP_IMAGES,pt);let Cs=T.isDataArrayTexture||T.isData3DTexture,Js=V.isDataArrayTexture||V.isData3DTexture;if(T.isDepthTexture){let vt=Xe.get(T),fn=Xe.get(V),Si=Xe.get(vt.__renderTarget),Vt=Xe.get(fn.__renderTarget);ye.bindFramebuffer(W.READ_FRAMEBUFFER,Si.__webglFramebuffer),ye.bindFramebuffer(W.DRAW_FRAMEBUFFER,Vt.__webglFramebuffer);for(let ln=0;ln<Ie;ln++)Cs&&(W.framebufferTextureLayer(W.READ_FRAMEBUFFER,W.COLOR_ATTACHMENT0,Xe.get(T).__webglTexture,J,pt+ln),W.framebufferTextureLayer(W.DRAW_FRAMEBUFFER,W.COLOR_ATTACHMENT0,Xe.get(V).__webglTexture,Me,tn+ln)),W.blitFramebuffer(Ge,Ze,Ge+Ne,Ze+Se,Oe,ut,Oe+Ne,ut+Se,W.DEPTH_BUFFER_BIT,W.NEAREST);ye.bindFramebuffer(W.READ_FRAMEBUFFER,null),ye.bindFramebuffer(W.DRAW_FRAMEBUFFER,null)}else if(J!==0||T.isRenderTargetTexture||Xe.has(T)){let vt=Xe.get(T),fn=Xe.get(V);ye.bindFramebuffer(W.READ_FRAMEBUFFER,L),ye.bindFramebuffer(W.DRAW_FRAMEBUFFER,F);for(let Si=0;Si<Ie;Si++)Cs?W.framebufferTextureLayer(W.READ_FRAMEBUFFER,W.COLOR_ATTACHMENT0,vt.__webglTexture,J,pt+Si):W.framebufferTexture2D(W.READ_FRAMEBUFFER,W.COLOR_ATTACHMENT0,W.TEXTURE_2D,vt.__webglTexture,J),Js?W.framebufferTextureLayer(W.DRAW_FRAMEBUFFER,W.COLOR_ATTACHMENT0,fn.__webglTexture,Me,tn+Si):W.framebufferTexture2D(W.DRAW_FRAMEBUFFER,W.COLOR_ATTACHMENT0,W.TEXTURE_2D,fn.__webglTexture,Me),J!==0?W.blitFramebuffer(Ge,Ze,Ge+Ne,Ze+Se,Oe,ut,Oe+Ne,ut+Se,W.COLOR_BUFFER_BIT,W.NEAREST):Js?W.copyTexSubImage3D(Fe,Me,Oe,ut,tn+Si,Ge,Ze,Ne,Se):W.copyTexSubImage2D(Fe,Me,Oe,ut,Ge,Ze,Ne,Se);ye.bindFramebuffer(W.READ_FRAMEBUFFER,null),ye.bindFramebuffer(W.DRAW_FRAMEBUFFER,null)}else Js?T.isDataTexture||T.isData3DTexture?W.texSubImage3D(Fe,Me,Oe,ut,tn,Ne,Se,Ie,Dt,Sn,Ot.data):V.isCompressedArrayTexture?W.compressedTexSubImage3D(Fe,Me,Oe,ut,tn,Ot.width,Ot.height,Ie,Dt,Ot.data):W.texSubImage3D(Fe,Me,Oe,ut,tn,Ne,Se,Ie,Dt,Sn,Ot):T.isDataTexture?W.texSubImage2D(W.TEXTURE_2D,Me,Oe,ut,Ne,Se,Dt,Sn,Ot.data):T.isCompressedTexture?W.compressedTexSubImage2D(W.TEXTURE_2D,Me,Oe,ut,Ot.width,Ot.height,Dt,Ot.data):W.texSubImage2D(W.TEXTURE_2D,Me,Oe,ut,Ne,Se,Dt,Sn,Ot);ye.pixelStorei(W.UNPACK_ROW_LENGTH,Un),ye.pixelStorei(W.UNPACK_IMAGE_HEIGHT,wt),ye.pixelStorei(W.UNPACK_SKIP_PIXELS,Zs),ye.pixelStorei(W.UNPACK_SKIP_ROWS,wn),ye.pixelStorei(W.UNPACK_SKIP_IMAGES,wa),Me===0&&V.generateMipmaps===!0&&V.mipmapsAutoUpdate===!0&&W.generateMipmap(Fe),ye.unbindTexture()},this.initRenderTarget=function(T){Xe.get(T).__webglFramebuffer===void 0&&je.setupRenderTarget(T)},this.initTexture=function(T){T.isCubeTexture?je.setTextureCube(T,0):T.isData3DTexture?je.setTexture3D(T,0):T.isDataArrayTexture||T.isCompressedArrayTexture?je.setTexture2DArray(T,0):je.setTexture2D(T,0),ye.unbindTexture()},this.resetState=function(){H=0,B=0,Y=null,ye.reset(),Ae.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return mi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=dt._getDrawingBufferColorSpace(e),t.unpackColorSpace=dt._getUnpackColorSpace()}};var Bc=`
uniform float uTime;
uniform vec4 uWind;
float gust(vec2 p){
  float a=dot(p,uWind.xy),b=dot(p,vec2(-uWind.y,uWind.x));
  return .55+.45*sin(a*.16-uTime*1.15+1.7*sin(b*.09+uTime*.21))*(.7+.3*sin(b*.27-uTime*.5));
}
/** How far the wind takes a point that gives in to it by k. */
vec3 blow(vec3 p,float k,float own){
  float g=gust(p.xz);
  float f=sin(uTime*(3.1+own*1.7)+p.x*1.9+p.z*2.3+p.y*1.1+own*40.);
  float q=sin(uTime*(7.3+own*3.)+p.x*7.1+p.z*6.3+p.y*5.);
  vec3 o=vec3(uWind.x*(g*.34+f*.09)+uWind.y*q*.022,-.05*g+f*.03+q*.02,uWind.y*(g*.34+f*.09)-uWind.x*q*.022);
  return o*k*uWind.z;
}`,Ii=`
uniform vec3 uTop,uMid,uLow,uUnder,uGlow,uDisc;
/** The colour of the air in a direction, with the light of the sun in it and without the sun itself. */
vec3 sky(vec3 v){
  float h=v.y;
  vec3 c=mix(uLow,uMid,smoothstep(-.02,.27,h));
  c=mix(c,uTop,smoothstep(.14,.72,h));
  c=mix(c,uUnder,smoothstep(-.01,-.2,h));
  float s=max(dot(v,uDisc),0.);
  float s2=s*s;float s8=s2*s2;s8*=s8;
  #ifdef LITE
  return c+uGlow*(s2*s2*.1+s8*.28);
  #else
  return c+uGlow*(s2*s2*.1+s8*.24+pow(s,70.)*.4);
  #endif
}`,vi=`
vec3 soften(vec3 c){
  float p=max(c.r,max(c.g,c.b));
  if(p<.72)return c;
  float d=.28;float q=1.-d*d/(p+d-.72);
  c*=q/p;
  return mix(c,vec3(q),1.-1./(.28*(p-q)+1.));
}
float grainy(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5;}`,Qi=`
uniform vec3 uSun,uSunCol,uAbove,uAround,uBelow,uRim;
/** From, over, most, and how much of it goes away higher up. */
uniform vec4 uHaze;
/** Dark or not, how much the lamps give, how strong a shadow is, how much goes through a leaf. */
uniform vec4 uMood;
uniform sampler2D uNoise;
uniform highp sampler2DShadow uNear,uFar;
uniform mat4 uNearAt,uFarAt;
/** One point of each shadow map, in metres and as a part of it. */
uniform vec4 uGrid;
uniform vec2 uShades;
uniform sampler2D uLampA,uLampB;
/** Where the field of the lamps is, and one over how wide. */
uniform vec3 uLampAt;

float four(highp sampler2DShadow m,vec3 q,float e){
  #ifdef LITE
  return texture(m,q);
  #endif
  return .25*(texture(m,q+vec3(-.62,-.94,0.)*e)+texture(m,q+vec3(.94,-.62,0.)*e)+texture(m,q+vec3(.62,.94,0.)*e)+texture(m,q+vec3(-.94,.62,0.)*e));
}
/** How much of the sun gets here: what moves has shadows made in each picture, and what stands still has them made once. */
float sunny(vec3 p,vec3 n){
  float s=1.;
  float slant=1.+2.2*(1.-clamp(dot(n,uSun),0.,1.));
  if(uShades.x>0.){
    vec3 q=(uNearAt*vec4(p+n*uGrid.x*slant,1.)).xyz;
    vec2 e=abs(q.xy-.5);float o=max(e.x,e.y);
    if(o<.5&&q.z<1.)s=mix(four(uNear,q,uGrid.y),1.,smoothstep(.4,.5,o));
  }
  if(uShades.y>0.){
    vec3 q=(uFarAt*vec4(p+n*uGrid.z*slant,1.)).xyz;
    vec2 e=abs(q.xy-.5);float o=max(e.x,e.y);
    if(o<.5&&q.z<1.)s=min(s,mix(four(uFar,q,uGrid.w),1.,smoothstep(.42,.5,o)));
  }
  return mix(1.,s,uMood.z);
}
/** The light of every lamp near here, as one: its colour, and from where it comes. */
vec3 lamps(vec3 p,vec3 n,float round0){
  vec2 u=(p.xz-uLampAt.xy)*uLampAt.z+.5;
  if(uMood.y<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec3(0.);
  vec4 a=texture(uLampA,u);
  if(a.a<.004)return vec3(0.);
  vec4 b=texture(uLampB,u);
  // Where they are: to which side, and how high.
  float high=b.z*64.-16.-p.y;
  vec3 l=normalize(vec3((b.x-.502)*2.,0.,(b.y-.502)*2.)*2.6+vec3(0.,clamp(high*.5,-1.6,1.6),0.));
  float d=clamp(dot(n,l)*(1.-round0)+round0,0.,1.);
  float away=smoothstep(7.5,.5,abs(high));
  return a.rgb*a.rgb*2.4*d*away*uMood.y;
}
/** Dark places keep their colour: light that bounces in a corner has the colour of the corner. */
vec3 corner(vec3 c,float o){
  vec3 a=2.0404*c-.3324,b=-4.7951*c+.6417,d=2.7552*c+.6903;
  return max(vec3(o),((o*a+b)*o+d)*o);
}
vec3 ambient(vec3 n){
  float u=n.y;
  vec3 a=mix(uBelow,uAround,smoothstep(-1.,.12,u));
  return mix(a,uAbove,smoothstep(-.12,1.,u));
}
/** Paint is never quite even. */
float brush(vec3 p,vec3 n){
  #ifdef LITE
  return 0.;
  #endif
  vec3 b=abs(n);
  vec2 g=b.y>b.x&&b.y>b.z?p.xz:(b.x>b.z?p.zy:p.xy);
  vec4 t=texture(uNoise,g*.09);
  return (t.r-.5)*.8+(texture(uNoise,g*.42+.3).g-.5)*.45;
}
vec3 air(vec3 c,vec3 p){
  vec3 w=p-cameraPosition;float gone=length(w);w/=gone;
  float thick=(1.-exp(-max(gone-uHaze.x,0.)/uHaze.y))*uHaze.z;
  // It lies low: a mountain and an island in the sky stand out of it.
  thick*=mix(1.,.55,smoothstep(2.,40.,p.y-uHaze.w)*smoothstep(260.,60.,gone));
  if(thick<=.002)return c;
  w.y=max(w.y,0.)*.6+.015;
  return mix(c,sky(normalize(w)),thick);
}`,dr=`
vec3 lit(vec3 alb,vec3 n,vec3 v,vec3 p,float ao,float gloss,float rim,out float s){
  float d=dot(n,uSun);
  s=d>-.25?sunny(p,n):0.;
  float metal=smoothstep(.72,.86,gloss);
  float day=clamp((d+.16)/1.16,0.,1.);
  day*=.89+.11*day;
  vec3 c=uSunCol*(day*s*mix(1.,ao,.35));
  c+=ambient(n)*corner(alb,ao);
  c+=lamps(p,n,.35)*mix(1.,ao,.5);
  c*=alb*(1.-.62*metal);
  float f=1.-clamp(dot(n,v),0.,1.);
  float f3=f*f*f;
  float back=clamp(.5-dot(v,uSun)*.8,0.,1.);
  c+=uRim*(f3*back*(.3+.7*s)*clamp(n.y*.6+.62,0.,1.)*rim*mix(.4,1.,ao));
  // A soft light on what is only smooth, and the whole sky in what is polished.
  vec3 own=mix(vec3(1.),alb*1.7+.1,metal);
  #ifndef LITE
  float e=max(dot(n,normalize(v+uSun)),0.);
  c+=uSunCol*own*(s*clamp(d*3.,0.,1.)*(pow(e,14.)*.035+pow(e,mix(24.,220.,gloss))*gloss*gloss*1.5));
  if(gloss>.04)
  #else
  if(gloss>.3)
  #endif
  {
    vec3 r=reflect(-v,n);
    c+=sky(r)*own*((mix(.05,.55,metal)+.9*f3*f*f)*gloss*ao*mix(.6,1.,s));
  }
  return c;
}`,kc=`
float bend(vec3 n,vec3 p){
  #ifdef LITE
  return 0.;
  #endif
  vec3 ax=dFdx(p),ay=dFdy(p);
  float k=dot(dFdx(n),ax)+dot(dFdy(n),ay);
  return k/(dot(ax,ax)+dot(ay,ay)+1e-7);
}`,_s=`
#include <colorspace_fragment>
gl_FragColor.rgb+=grainy(gl_FragCoord.xy)/255.;`;var eo=720,zc=10,Li=22,Vc=14,Gc=26,Ay={puff:0,drop:1,spark:2,paper:3,leaf:4,petal:5,ring:6,burst:7,bubble:8,bird:9,streak:10},Ty={dust:[{form:"puff",many:9,lasts:[.5,1.05],size:[.14,.3],out:[.6,2.2],up:[.25,.9],falls:.5,drag:4.2,grows:1.7,wide:.1,colors:[null]}],splash:[{form:"drop",many:17,lasts:[.4,.8],size:[.035,.08],out:[.5,2.1],up:[1.8,4.4],falls:9.8,drag:.6,grows:-.3,wide:.12,colors:[null]},{form:"puff",many:5,lasts:[.3,.6],size:[.1,.22],out:[.2,.9],up:[.4,1.4],falls:2,drag:3,grows:1.2,wide:.1,colors:["snow"]},{form:"ring",many:2,lasts:[.6,1],size:[.3,.5],out:[0,0],up:[0,0],falls:0,drag:0,grows:2.4,wide:0,colors:["snow"]}],sparkle:[{form:"spark",many:13,lasts:[.45,.95],size:[.08,.2],out:[.5,2.2],up:[.6,2.6],falls:1.8,drag:3.2,grows:-.6,wide:.18,colors:[null,null,"snow"],bright:1.5},{form:"ring",many:1,lasts:[.45,.45],size:[.35,.35],out:[0,0],up:[0,0],falls:0,drag:0,grows:2.2,wide:0,colors:[null],bright:1.2}],confetti:[{form:"paper",many:54,lasts:[2.2,4.2],size:[.05,.1],out:[.6,3.4],up:[3.4,7.2],falls:4.6,drag:1.9,grows:0,wide:.3,colors:["main","pop","bone","coral","mint","sun","rose"]}],smoke:[{form:"puff",many:6,lasts:[1.6,3],size:[.18,.34],out:[.1,.5],up:[.6,1.2],falls:-.35,drag:.8,grows:2.6,wide:.12,colors:[null]}],leaves:[{form:"leaf",many:14,lasts:[1.6,3],size:[.08,.15],out:[.5,1.9],up:[1,3],falls:2.2,drag:2.4,grows:0,wide:.4,colors:["leaf","olive","leaf",null]}],ring:[{form:"ring",many:1,lasts:[.55,.55],size:[.45,.45],out:[0,0],up:[0,0],falls:0,drag:0,grows:2.6,wide:0,colors:[null],bright:1.15}],hit:[{form:"burst",many:1,lasts:[.24,.24],size:[.7,.7],out:[0,0],up:[0,0],falls:0,drag:0,grows:.5,wide:0,colors:["snow"],bright:1.4},{form:"spark",many:7,lasts:[.25,.5],size:[.08,.16],out:[1.6,4],up:[.4,2.4],falls:3,drag:4,grows:-.7,wide:.05,colors:[null,"sun"],bright:1.5},{form:"puff",many:4,lasts:[.3,.55],size:[.14,.24],out:[.6,1.8],up:[.2,1],falls:0,drag:5,grows:1.4,wide:.05,colors:["bone"]}],petals:[{form:"petal",many:18,lasts:[2.4,4.4],size:[.055,.1],out:[.3,1.5],up:[.6,2.2],falls:1.3,drag:2.6,grows:0,wide:.6,colors:["rose","snow",null]}],wind:[{form:"streak",many:2,lasts:[.45,.8],size:[.035,.06],out:[0,.2],up:[-.1,.1],falls:0,drag:.6,grows:0,wide:.7,colors:[null]},{form:"leaf",many:1,lasts:[.7,1.2],size:[.05,.09],out:[0,.6],up:[0,.5],falls:.6,drag:.8,grows:0,wide:.7,colors:["leaf"]}],birds:[{form:"bird",many:9,lasts:[2.6,4.6],size:[.3,.46],out:[1.6,4.2],up:[2.6,5.2],falls:-2.2,drag:.5,grows:0,wide:1.1,colors:["snow","bone",null]}],bubbles:[{form:"bubble",many:12,lasts:[1.2,2.6],size:[.05,.15],out:[.3,1.1],up:[.4,1.1],falls:-.9,drag:1.6,grows:.15,wide:.3,colors:["snow"]}]},Ey={dust:"sand",splash:"sky",sparkle:"sun",confetti:"main",smoke:"bone",leaves:"sun",ring:"snow",hit:"sun",petals:"rose",bubbles:"snow",birds:"stone",wind:"snow"},Cy=new X,[Ju,H0,to]=[new X,new X,new X],Ku=class{constructor(e){this.light=e;this.node=new Qn;this.next=0;this.ends=0;this.t=0;this.tails=[];this.paper=null;this.pen=null;this.word=0;this.wants=0;let t=()=>{let d=new ms;return d.setAttribute("position",new Ct(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),d.setIndex([0,1,2,0,2,3]),d},n=(d,u,g,x)=>{let m=new $i(new Float32Array(x*g),g);return m.setUsage(vs),d.setAttribute(u,m),m},s=t();this.from=n(s,"from",4,eo),this.way=n(s,"way",4,eo),this.how=n(s,"how",4,eo),this.dye=n(s,"dye",4,eo),this.how.array.fill(0),s.instanceCount=eo;let r={transparent:!0,depthWrite:!1,blending:Zr,blendSrc:cr,blendDst:qo,side:vn};this.bits=new Kt(s,new It({...r,uniforms:{...e.shared},vertexShader:Iy,fragmentShader:Ly})),this.bits.frustumCulled=!1,this.bits.renderOrder=35,this.bits.visible=!1;let o=zc*Li*2,a=new pn;for(let[d,u]of[["position",3],["dye",4],["side",1]]){let g=new Ct(new Float32Array(o*u),u);g.setUsage(vs),a.setAttribute(d,g)}let l=[];for(let d=0;d<zc;d++)for(let u=0;u+1<Li;u++){let g=(d*Li+u)*2;l.push(g,g+1,g+2,g+1,g+3,g+2)}a.setIndex(l),this.tail=new Kt(a,new It({...r,vertexShader:"attribute vec4 dye;attribute float side;varying vec4 c;varying float s;void main(){c=dye;s=side;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",fragmentShader:`varying vec4 c;varying float s;${vi}void main(){float k=1.-s*s;float a=c.a*smoothstep(0.,.55,k);gl_FragColor=vec4(c.rgb*(.9+.5*k*c.a),1.);
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a*.8);}`})),this.tail.frustumCulled=!1,this.tail.renderOrder=34,this.tail.visible=!1;let c=t();n(c,"from",4,Vc),n(c,"how",4,Vc),c.instanceCount=Vc,this.said=new Kt(c,new It({...r,depthTest:!1,uniforms:{uTime:e.shared.uTime,map:{value:null}},vertexShader:`attribute vec4 from,how;uniform float uTime;varying vec2 u;varying float a;
          void main(){float t=(uTime-from.w)/1.25;a=t<0.||t>1.||how.x<=0.?0.:smoothstep(1.,.68,t);
          vec3 p=from.xyz;p.y+=.95*(1.-pow(1.-clamp(t,0.,1.),2.6));
          // It jumps out, a little too large, and settles.
          float s=t<0.?0.:1.-exp(-t*17.)*cos(t*24.);
          vec4 e=viewMatrix*vec4(p,1.);float d=max(-e.z,1.);
          e.xy+=position.xy*vec2(4.,1.)*how.x*s*(.13+.024*d);
          u=vec2((position.x*.5+.5)*.5+how.z,(position.y*.5+.5)/7.+how.w);gl_Position=a>0.?projectionMatrix*e:vec4(2.);}`,fragmentShader:`varying vec2 u;varying float a;uniform sampler2D map;void main(){vec4 c=texture2D(map,u);gl_FragColor=vec4(c.rgb*c.a,1.);
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,c.a*a);}`})),this.said.frustumCulled=!1,this.said.renderOrder=60,this.said.visible=!1;let h=t(),p=n(h,"drop",4,Gc);for(let d=0;d<Gc;d++)p.setXYZW(d,d*.618%1*2-1,(d*.3819+.13)%1*2-.7,.025+.06*(d*.271%1)**2,(d+.5)/Gc);h.instanceCount=Gc,this.glass=new Kt(h,new It({...r,depthTest:!1,uniforms:{...e.shared,uWet:{value:0},uAspect:{value:1}},vertexShader:Ry,fragmentShader:Py})),this.glass.frustumCulled=!1,this.glass.renderOrder=70,this.glass.visible=!1,this.node.add(this.bits,this.tail,this.said,this.glass)}puff(e,t,n={}){let s=Math.min(4,Math.max(.1,n.much??1)),r=n.color??Ey[e],{calm:o}=this.light,a=([l,c])=>l+(c-l)*Math.random();for(let l of Ty[e]){let c=l.form==="ring"||l.form==="burst",h=c?l.many:Math.max(1,Math.round(l.many*s*(o?.45:1))),p=Math.min(1.5,Math.sqrt(s));for(let d=0;d<h;d++){let u=this.next++%eo,g=Math.random()*Math.PI*2,[x,m]=[a(l.out)*p,a(l.up)*p],f=l.wide*Math.sqrt(Math.random())*p,y=a(l.lasts);this.from.setXYZW(u,t.x+Math.cos(g)*f,t.y+(c?.03:Math.random()*l.wide*.6),t.z+Math.sin(g)*f,this.t+(c?d*.16:Math.random()*.05)),this.way.setXYZW(u,Math.cos(g)*x+(n.way?.x??0)*(.5+Math.random()*.6),m+(n.way?.y??0)*.8,Math.sin(g)*x+(n.way?.z??0)*(.5+Math.random()*.6),y),this.how.setXYZW(u,a(l.size)*(c?p:1),l.grows,Ay[l.form]+Math.random()*.99,Math.round(l.falls*10)*10+Math.min(9.9,l.drag));let[_,b,S]=this.light.color(l.colors[d%l.colors.length]??r);this.dye.setXYZW(u,_,b,S,l.bright??0),this.ends=Math.max(this.ends,this.t+y+.4)}}for(let l of[this.from,this.way,this.how,this.dye])l.needsUpdate=!0}trail(e,t={}){let n=e.getWorldPosition(new X),s={of:e,color:this.light.color(t.color??"snow"),wide:t.wide??.16,lasts:t.lasts??.5,past:Array.from({length:Li},()=>n.clone()),age:Array(Li).fill(9),on:!0};return this.tails.length>=zc&&this.tails.shift(),this.tails.push(s),()=>{s.on=!1}}words(e,t,n={}){if(!this.pen){let m=document.createElement("canvas");m.width=1024,m.height=896,this.pen=m.getContext("2d");let f=this.paper=new Do(m);f.colorSpace=Bn,f.magFilter=Wt,f.minFilter=Hn,this.said.material.uniforms.map.value=f}let s=this.pen;if(!s||!this.paper)return;let r=this.word++%Vc,[o,a]=[r%2*512,Math.floor(r/2)*128],[l,c,h]=this.light.color(n.color??"snow").map(m=>Math.round(255*m**(1/2.2))),p=[...e].slice(0,24).join("");s.clearRect(o,a,512,128),s.save(),s.beginPath(),s.rect(o,a,512,128),s.clip(),s.font='800 88px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',s.textAlign="center",s.textBaseline="middle",s.lineJoin="round";let d=Math.min(1,460/Math.max(1,s.measureText(p).width));s.translate(o+256,a+66),s.scale(d,d),s.lineWidth=20,s.strokeStyle="rgba(24,16,34,.88)",s.strokeText(p,0,0),s.fillStyle=`rgb(${l},${c},${h})`,s.fillText(p,0,0),s.restore(),this.paper.needsUpdate=!0;let u=this.said.geometry,[g,x]=[u.getAttribute("from"),u.getAttribute("how")];g.setXYZW(r,t.x,t.y,t.z,this.t),x.setXYZW(r,n.big??1,0,r%2*.5,1-(Math.floor(r/2)+1)/7),g.needsUpdate=x.needsUpdate=!0,this.said.visible=!0,this.ends=Math.max(this.ends,this.t+1.4)}wet(e){this.wants=this.light.calm?0:Math.min(1,Math.max(0,e))}update(e,t,n){let{uWet:s,uAspect:r}=this.glass.material.uniforms;s.value+=(this.wants-s.value)*Math.min(1,t*(this.wants>s.value?2.5:.8)),r.value=n.aspect,this.glass.visible=s.value>.02,e<this.t-1&&this.how.array.fill(0),this.t=e;let o=e<this.ends;if(this.bits.visible=o,o||(this.said.visible=!1),this.tail.visible=this.tails.length>0,!this.tails.length)return;let a=this.tail.geometry,[l,c,h]=[a.getAttribute("position"),a.getAttribute("dye"),a.getAttribute("side")],p=Cy.setFromMatrixPosition(n.matrixWorld);for(let d=this.tails.length-1;d>=0;d--){let u=this.tails[d];for(let x=0;x<Li;x++)u.age[x]+=t;u.of.getWorldPosition(Ju);let g=u.lasts/Li;if(u.on)(u.age[1]-u.age[0]>g||u.age[0]>5)&&(u.past.unshift(u.past.pop().copy(Ju)),u.age.unshift(0),u.age.length=Li),u.past[0].copy(Ju),u.age[0]=0;else if(u.age[0]>u.lasts){this.tails.splice(d,1);continue}}for(let d=0;d<zc;d++){let u=this.tails[d];for(let g=0;g<Li;g++){let x=(d*Li+g)*2;if(!u){for(let _ of[0,1])l.setXYZ(x+_,0,-999,0),c.setXYZW(x+_,0,0,0,0);continue}let m=u.past[g],f=Math.max(0,1-u.age[g]/u.lasts);H0.subVectors(u.past[Math.max(0,g-1)],u.past[Math.min(Li-1,g+1)]),to.subVectors(p,m).cross(H0);let y=to.length();to.multiplyScalar(y>1e-6?u.wide*.5*Math.sqrt(f)/y:0);for(let _ of[0,1]){let b=_?1:-1;l.setXYZ(x+_,m.x+to.x*b,m.y+to.y*b,m.z+to.z*b),c.setXYZW(x+_,...u.color,f*f*.75),h.setX(x+_,b)}}}l.needsUpdate=c.needsUpdate=h.needsUpdate=!0}drop(){for(let e of[this.bits,this.tail,this.said,this.glass])e.geometry.dispose(),e.material.dispose();this.paper?.dispose(),this.tails.length=0,this.node.removeFromParent()}},Ry=`
attribute vec4 drop;
uniform float uTime,uWet,uAspect;
varying vec2 q;
varying float a;
void main(){
  float t=fract(uTime*(.16+.1*fract(drop.w*7.7))+drop.w*3.7),n=floor(uTime*(.16+.1*fract(drop.w*7.7))+drop.w*3.7);
  float there=step(fract(drop.w+n*.618),uWet*.9);
  q=position.xy;
  // It holds on for a while, and then it runs.
  vec2 p=vec2(fract(drop.x*.5+.5+n*.37)*2.-1.,drop.y+fract(n*.53)*.4-smoothstep(.45,1.,t)*(.25+drop.z*4.));
  a=there*smoothstep(0.,.05,t)*smoothstep(1.,.8,t);
  float s=drop.z*(.7+.3*smoothstep(0.,.1,t));
  gl_Position=a>0.?vec4(p+q*s*vec2(1./max(uAspect,.001),1.15)*min(1.,uAspect*1.4),0.,1.):vec4(2.);
}`,Py=`
varying vec2 q;
varying float a;
${Ii}${vi}
void main(){
  float r=length(q*vec2(1.,.92+.1*q.y));
  float k=smoothstep(1.,.86,r)*a;
  if(k<.01)discard;
  // In a drop the world is upside down: the sky is below, and it is dark above.
  vec3 c=mix(uTop*.35,uLow*1.05,smoothstep(.75,-.75,q.y));
  c+=vec3(1.)*smoothstep(.22,.05,length(q-vec2(-.32,.38)))*.9;
  float rim=smoothstep(.55,1.,r);
  k*=.2+.6*rim+.5*smoothstep(.25,.05,length(q-vec2(-.32,.38)));
  gl_FragColor=vec4(soften(c),1.);
#include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*k,k);
}`,Iy=`
attribute vec4 from,way,how,dye;
${Bc}
varying vec2 q;
varying vec4 c;
varying vec3 vAt,vN;
varying vec2 is;
varying float u;
void main(){
  float t=uTime-from.w;
  u=t/way.w;
  if(how.x<=0.||u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float form=floor(how.z),luck=fract(how.z);
  float falls=floor(how.w*.1);
  float drag=max(how.w-falls*10.,.01);
  falls*=.1;
  float k=(1.-exp(-drag*t))/drag;
  vec3 at=from.xyz+way.xyz*k;
  at.y-=falls*(t-k)/drag;
  if(form<.5||(form>2.5&&form<5.5)||form>7.5)at+=vec3(uWind.x,0.,uWind.y)*uWind.z*(t*t*.16+.02*t);
  float size=how.x*(1.+how.y*(1.-pow(1.-u,2.2)));
  q=position.xy;is=vec2(form,luck);c=dye;
  vec3 toEye=normalize(cameraPosition-at);
  vec3 side=normalize(cross(vec3(0.,1.,0.),toEye)),up=cross(toEye,side);
  vN=toEye;
  vec3 p=at;
  if(form>5.5&&form<6.5){
    // Rings lie on the ground.
    p+=vec3(position.x,.0,position.y)*size;
    vN=vec3(0.,1.,0.);
  }else if(form>2.5&&form<5.5){
    // Paper, leaves and petals turn over as they fall, each in its own way.
    float a=t*(4.+luck*7.)*(.35+.65*exp(-t*.6))+luck*40.,b=t*(2.6+luck*3.)+luck*17.;
    vec3 x=vec3(cos(b),0.,sin(b)),y=vec3(-sin(b)*sin(a),cos(a),cos(b)*sin(a));
    at.x+=sin(t*3.1+luck*30.)*.09*t;at.z+=cos(t*2.7+luck*50.)*.09*t;
    float bow=position.x*position.x*.35;
    vN=cross(x,y);
    p=at+(x*position.x*(form>4.5?.8:form>3.5?.55:.5+.5*luck)+y*position.y+vN*bow)*size;
  }else if((form>.5&&form<1.5)||form>9.5){
    // Drops are long the way they fly, and wind is nothing else.
    vec3 v=way.xyz*exp(-drag*t);v.y-=falls*(1.-exp(-drag*t))/drag;
    float fast=length(v);
    vec3 y=normalize(v+.001),x=normalize(cross(y,toEye));
    p=at+(x*position.x+y*position.y*(form>9.5?16.:1.+min(fast*.22,1.6)))*size;
  }else{
    float a=form<.5?luck*6.28+t*(luck-.5):form<2.5?luck*.8+t*1.5*(luck-.5):0.;
    float cs=cos(a),sn=sin(a);
    vec2 r=vec2(position.x*cs-position.y*sn,position.x*sn+position.y*cs);
    p=at+(side*r.x+up*r.y)*size;
  }
  vAt=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,Ly=`
uniform float uTime;
varying vec2 q;
varying vec4 c;
varying vec3 vAt,vN;
varying vec2 is;
varying float u;
${Ii}${vi}${Qi}
void main(){
  float form=is.x,luck=is.y,r=length(q),a=0.;
  vec3 col=c.rgb,n=normalize(vN);
  float add=0.;
  if(form>9.5){
    a=smoothstep(1.,.2,abs(q.x))*smoothstep(1.,.1,abs(q.y))*sin(3.1416*u)*.75;
    col*=ambient(vec3(0.,1.,0.))*1.1+uSunCol*.6;
  }else if(form<.5){
    // A small cloud: round, eaten away from its edge, with light from above.
    vec4 t=texture(uNoise,q*.11+luck*7.+u*.05);
    float d=r+(t.r-.5)*.75;
    a=smoothstep(.95,.35,d+u*.35)*(1.-u)*smoothstep(0.,.08,u)*.62;
    n=normalize(vec3(q.x*.7,.75+q.y*.7,.5));
    col*=ambient(n)*1.1+uSunCol*(.35+.4*clamp(q.y+.3,0.,1.));
  }else if(form<1.5){
    a=smoothstep(1.,.72,length(vec2(q.x*(1.35+.5*q.y),q.y)))*smoothstep(1.,.7,u);
    col=mix(col,vec3(1.),.35+.5*smoothstep(.35,.0,length(q-vec2(-.25,.3))))*(ambient(vec3(0.,1.,0.))+uSunCol*.5);
    a*=.85;
  }else if(form<2.5){
    // Four points of light, the upright ones longer.
    vec2 p=abs(q);
    float s=max(0.,1.-pow(pow(p.x*1.15,.52)+pow(p.y,.52),1.92));
    a=smoothstep(0.,.12,s)*(1.-u*u);add=1.;
    col=mix(col,vec3(1.),smoothstep(.25,.8,s)*.8)*c.a;
  }else if(form<3.5){
    // Rounds, petals and bows: nothing with corners.
    vec2 p=q;
    float d=luck<.4?length(p)-.82:luck<.72?length(vec2(p.x*1.25,p.y))-.92*(1.-.25*p.y):abs(p.x-.55*sin(p.y*3.))-.26+smoothstep(.75,1.,abs(p.y))*.4;
    float w=fwidth(d);
    a=clamp(.5-d/max(w,.001),0.,1.)*smoothstep(1.,.86,u);
    if(!gl_FrontFacing)col*=.72;
    col*=ambient(vec3(0.,1.,0.))*.9+uSunCol*(.35+.65*abs(dot(n,uSun)));
    col+=uSunCol*pow(abs(dot(reflect(-normalize(cameraPosition-vAt),n),uSun)),12.)*.4;
  }else if(form<4.5){
    float y=q.y*.5+.5;
    float d=abs(q.x)-sin(3.1416*pow(y,.85))*.92;
    float w=fwidth(d);
    a=clamp(.5-d/max(w,.001),0.,1.)*smoothstep(1.,.85,u);
    col*=(1.-.25*smoothstep(.09,.0,abs(q.x)))*(ambient(vec3(0.,1.,0.))+uSunCol*(.35+.65*abs(dot(n,uSun))));
  }else if(form<5.5){
    float y=q.y*.5+.5;
    float d=abs(q.x)-sin(3.1416*pow(y,.6))*.95+smoothstep(.86,1.,y)*(1.-smoothstep(.0,.35,abs(q.x)))*.5;
    float w=fwidth(d);
    a=clamp(.5-d/max(w,.001),0.,1.)*smoothstep(1.,.85,u);
    col*=(.86+.2*y)*(ambient(vec3(0.,1.,0.))+uSunCol*(.4+.6*abs(dot(n,uSun))));
  }else if(form<6.5){
    float w=.24*(1.-u)+.03;
    float d=abs(r-(1.-w-.02));
    a=smoothstep(w,.0,d)*(1.-u)*.9;
    if(c.a>.1){col*=c.a;add=.55;}else col*=ambient(vec3(0.,1.,0.))+uSunCol*.6;
  }else if(form>8.5){
    // Two wings that beat, and a body between them.
    float beat=sin(uTime*(17.+luck*6.)+luck*40.),x=abs(q.x);
    float wing=(x*(.55+.5*beat)-x*x*(.5+.45*beat))*1.1;
    float d=abs(q.y-wing+.08)-.13*(1.-x)*(1.-.3*x);
    d=min(d,length(q*vec2(1.,.8)+vec2(0.,.06))-.17);
    float w=max(fwidth(d),.01);
    a=clamp(.5-d/w,0.,1.)*smoothstep(1.,.8,x)*smoothstep(1.,.75,u)*smoothstep(0.,.05,u);
    col=mix(col,col*.25,smoothstep(.62,.8,x))*(ambient(vec3(0.,1.,0.))+uSunCol*.6);
  }else if(form<7.5){
    float an=atan(q.y,q.x);
    float k=.62+.3*sin(an*9.+luck*20.)+.12*sin(an*4.+luck*9.);
    a=smoothstep(k,k-.18,r*(.7+.5*u))*(1.-u);
    a*=smoothstep(.0,.35,r+.35-u*1.1);
    col*=c.a;add=.4;
  }else{
    float pop=smoothstep(.93,1.,u);
    a=smoothstep(1.,.93,r)*(.12+.75*smoothstep(.6,.97,r))*(1.-pop);
    a=max(a,smoothstep(.2,.1,length(q-vec2(-.4,.42)))*.95*(1.-pop));
    col=mix(col,sky(reflect(-normalize(cameraPosition-vAt),n)),.3);
  }
  // Nobody has their eyes in a cloud of dust, nor in a drop.
  float off=length(cameraPosition-vAt);
  a*=form<.5?smoothstep(1.6,4.5,off)*.8:smoothstep(.5,1.8,off);
  if(a<=.004)discard;
  col=air(col,vAt);
  gl_FragColor=vec4(soften(col),1.);
#include <colorspace_fragment>
  // What gives light is added to what is behind it, and what does not is in front of it.
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add*.85));
}`,W0=i=>new Ku(i);var ju=i=>i<=.04045?i/12.92:((i+.055)/1.055)**2.4,Dy=i=>i<=.0031308?i*12.92:1.055*i**.4166666666666667-.055;function ys(i){let e=i.replace("#","");e.length<6&&(e=[...e.slice(0,3)].map(c=>c+c).join(""));let t=parseInt(e.slice(0,6),16);if(Number.isNaN(t))return[.6,0,0];let[n,s,r]=[ju((t>>16&255)/255),ju((t>>8&255)/255),ju((t&255)/255)],o=Math.cbrt(.4122214708*n+.5363325363*s+.0514459929*r),a=Math.cbrt(.2119034982*n+.6806995451*s+.1073969566*r),l=Math.cbrt(.0883024619*n+.2817188376*s+.6299787005*r);return[.2104542553*o+.793617785*a-.0040720468*l,1.9779984951*o-2.428592205*a+.4505937099*l,.0259040371*o+.7827717662*a-.808675766*l]}var X0=([i,e,t])=>{let n=(i+.3963377774*e+.2158037573*t)**3,s=(i-.1055613458*e-.0638541728*t)**3,r=(i-.0894841775*e-1.291485548*t)**3;return[4.0767416621*n-3.3077115913*s+.2309699292*r,-1.2684380046*n+2.6097574011*s-.3413193965*r,-.0041960863*n-.7034186147*s+1.707614701*r]},Ny=i=>i.every(e=>e>=-5e-4&&e<=1.0005);function et(i,e,t){let n=t*Math.PI/180;for(let s=e;s>0;s-=.004){let r=[i,s*Math.cos(n),s*Math.sin(n)];if(Ny(X0(r)))return r}return[i,0,0]}var bs=i=>X0(i).map(e=>Math.min(1,Math.max(0,e))),Qu=i=>bs(i).map(Dy),q0=([,i,e])=>Math.hypot(i,e)<.02?270:(Math.atan2(e,i)*180/Math.PI+360)%360,ed=([,i,e])=>Math.hypot(i,e),on=(i,e,t)=>[i[0]+(e[0]-i[0])*t,i[1]+(e[1]-i[1])*t,i[2]+(e[2]-i[2])*t];function $e(i,e=0,t=1,n=0){return et(Math.min(1,Math.max(0,i[0]+e)),ed(i)*t,(Math.atan2(i[2],i[1])*180/Math.PI+360+n)%360)}var aa={clay:et(.61,.125,41),sand:et(.85,.068,82),sun:et(.835,.155,80),coral:et(.695,.158,31),rose:et(.77,.105,8),plum:et(.45,.115,345),night:et(.33,.075,276),sea:et(.57,.1,228),sky:et(.79,.085,226),mint:et(.83,.085,172),leaf:et(.6,.125,134),olive:et(.56,.085,113),wood:et(.575,.078,62),stone:et(.68,.018,74),bone:et(.91,.032,86),snow:et(.965,.008,240),ink:et(.27,.03,285)};function Fy(i){return(250+((i-250+540)%360-180)*.56+360)%360}function Y0(i,e,t){let n=ys(e.main),s=q0(n),r=Math.min(1,ed(n)/.11),o=r<.25?262:Fy(s),a=(g,x,m)=>et(g,x,(m+360)%360),l=(g,x,m,f=.35)=>on(g,a(x,m*(.35+.65*r),s),f*(.3+.7*r)),c={name:i,dark:!1,way:-74,high:30,from:40,disc:a(.99,.03,90),wide:2.3,glow:a(.9,.11,72),shine:.5,top:a(.63,.135,o),mid:a(.78,.095,o+6),low:l(a(.93,.062,66),.9,.07,.3),under:a(.86,.05,60),sun:a(.95,.075,76),power:1.12,shade:.94,above:on(a(.77,.075,o+4),a(.78,.045,262),.5),around:a(.86,.042,58),below:a(.7,.085,58),air:[.66,.5,.36],rim:a(.96,.085,78),edge:.85,haze:[34,250,.93],cloud:{lit:a(.985,.022,80),dim:on(a(.8,.065,o+20),a(.84,.05,40),.35),much:.45},water:{near:a(.82,.088,188),deep:on(a(.5,.1,228),a(.5,.1,o),.35),foam:a(.98,.012,100)},stars:0,lamps:.12,through:1},h={...c,dark:!0,way:21,high:17,from:44,disc:a(.965,.03,96),wide:3.1,glow:a(.66,.09,o+6),shine:.3,top:a(.17,.062,o+6),mid:a(.29,.092,o+4),low:l(a(.47,.1,o+16),.5,.11,.4),under:a(.26,.07,o+10),sun:a(.83,.062,252),power:.56,shade:.8,above:a(.55,.115,o+8),around:a(.5,.095,o+14),below:a(.42,.075,o+34),air:[.62,.55,.42],rim:a(.86,.07,240),edge:.72,haze:[26,170,.92],cloud:{lit:a(.6,.075,o+6),dim:a(.3,.075,o+2),much:.4},water:{near:a(.5,.085,205),deep:a(.25,.07,o-8),foam:a(.86,.035,225)},stars:1,lamps:1,through:.4},d={theme:()=>e.dark?h:c,morning:()=>({...c,way:38,high:11,from:25,glow:a(.92,.09,62),shine:.62,top:a(.7,.092,246),mid:a(.84,.056,236),low:l(a(.945,.058,48),.92,.05,.16),under:a(.88,.05,40),sun:a(.95,.075,68),power:.98,above:a(.8,.075,262),around:a(.87,.042,30),below:a(.74,.06,60),air:[.68,.5,.36],rim:a(.97,.07,70),edge:1,haze:[12,120,.95],cloud:{lit:a(.985,.03,58),dim:a(.85,.052,300),much:.4},water:{near:a(.86,.065,190),deep:a(.6,.082,232),foam:a(.985,.014,70)},lamps:.15}),noon:()=>({...c,way:-58,high:58,from:60,disc:a(1,0,0),wide:1.8,glow:a(.95,.04,95),shine:.38,top:a(.58,.142,251),mid:a(.76,.104,236),low:a(.925,.045,212),under:a(.85,.04,210),sun:a(.975,.042,92),power:1.1,shade:.96,above:a(.8,.088,238),around:a(.88,.03,214),below:a(.76,.05,88),air:[.66,.5,.4],rim:a(.98,.035,96),edge:.55,haze:[40,260,.9],cloud:{lit:a(.995,.005,90),dim:a(.84,.045,244),much:.5},water:{near:a(.85,.098,186),deep:a(.53,.118,236),foam:a(.99,.008,120)},lamps:0,through:.8}),sunset:()=>({...c,way:-14,high:5.6,from:17,disc:a(.95,.12,78),wide:3.4,glow:a(.8,.165,52),shine:.85,top:a(.43,.125,287),mid:a(.66,.145,6),low:a(.84,.148,63),under:a(.62,.13,30),sun:a(.86,.14,58),power:1.12,shade:.95,above:a(.6,.115,300),around:a(.7,.11,18),below:a(.55,.1,40),air:[.62,.52,.36],rim:a(.9,.15,60),edge:1.35,haze:[18,150,.95],cloud:{lit:a(.86,.13,40),dim:a(.55,.12,330),much:.5},water:{near:a(.72,.105,30),deep:a(.4,.105,312),foam:a(.94,.06,62)},stars:.18,lamps:.8,through:1.5}),night:()=>({...h,top:a(.155,.056,268),mid:a(.265,.082,264),low:a(.44,.086,226),under:a(.25,.06,250),glow:a(.7,.07,236),above:a(.55,.11,262),around:a(.5,.085,246),below:a(.4,.06,262),cloud:{lit:a(.62,.06,245),dim:a(.29,.065,264),much:.4},water:{near:a(.52,.09,200),deep:a(.24,.068,254),foam:a(.87,.035,220)}}),storm:()=>({...c,dark:e.dark,way:-30,high:30,from:58,disc:a(.8,.02,200),wide:0,glow:a(.82,.035,170),shine:.22,top:a(.34,.032,250),mid:a(.47,.034,232),low:a(.71,.045,178),under:a(.5,.035,200),sun:a(.88,.025,200),power:.42,shade:.6,above:a(.68,.035,222),around:a(.7,.038,188),below:a(.5,.035,120),air:[.72,.56,.34],rim:a(.88,.035,200),edge:.55,haze:[10,78,.95],cloud:{lit:a(.62,.03,220),dim:a(.33,.03,250),much:.95},water:{near:a(.58,.062,180),deep:a(.33,.05,215),foam:a(.9,.015,190)},lamps:.7,through:.35}),dream:()=>({...c,way:-26,high:13,from:38,disc:a(.985,.03,330),wide:6.5,glow:a(.88,.09,350),shine:.6,top:l(a(.6,.125,292),.6,.12,.35),mid:a(.77,.112,330),low:a(.925,.075,82),under:a(.8,.09,330),sun:a(.95,.055,40),power:.9,shade:.86,above:a(.76,.1,300),around:a(.84,.075,345),below:a(.76,.08,180),air:[.7,.56,.44],rim:a(.95,.075,170),edge:1.2,haze:[16,130,.94],cloud:{lit:a(.965,.045,20),dim:a(.74,.1,305),much:.5},water:{near:a(.86,.09,170),deep:a(.58,.12,290),foam:a(.99,.02,340)},stars:.55,lamps:.7,through:1.2})}[i](),u=Math.min(1,Math.max(0,t.haze));return d.haze=[d.haze[0]*(1.6-1.6*u+.12),d.haze[1]*(1.9*(1-u)**2+.12),d.haze[2]],d}function fr(i){let e=i>>>0;return()=>{e=e+1831565813>>>0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function td(i,e,t,n){let s=new Float32Array(i*i),r=fr(n),o=1;for(let a=0,l=e;a<t;a++,l*=2,o*=.5){let c=Float32Array.from({length:l*l*2},()=>0);for(let p=0;p<l*l;p++){let d=r()*Math.PI*2;c[p*2]=Math.cos(d),c[p*2+1]=Math.sin(d)}let h=i/l;for(let p=0;p<i;p++){let d=Math.floor(p/h),u=(p+.5)/h-d,g=u*u*u*(u*(u*6-15)+10);for(let x=0;x<i;x++){let m=Math.floor(x/h),f=(x+.5)/h-m,y=f*f*f*(f*(f*6-15)+10),_=(M,v)=>{let w=((d+v)%l*l+(m+M)%l)*2;return c[w]*(f-M)+c[w+1]*(u-v)},[b,S]=[_(0,0)+(_(1,0)-_(0,0))*y,_(0,1)+(_(1,1)-_(0,1))*y];s[p*i+x]+=(b+(S-b)*g)*o}}}return Uy(s)}function Uy(i){let e=0;for(let n of i)e+=n*n;let t=.21/(Math.sqrt(e/i.length)||1);for(let n=0;n<i.length;n++)i[n]=Math.min(1,Math.max(0,.5+i[n]*t));return i}function Oy(i,e,t){let n=fr(t),s=Float32Array.from({length:e*e*2},()=>.12+n()*.76),[r,o]=[new Float32Array(i*i),new Float32Array(i*i)];for(let a=0;a<i;a++)for(let l=0;l<i;l++){let[c,h]=[(l+.5)/i*e,(a+.5)/i*e],[p,d]=[Math.floor(c),Math.floor(h)],[u,g]=[9,9];for(let x=-1;x<=1;x++)for(let m=-1;m<=1;m++){let f=((d+x+e)%e*e+(p+m+e)%e)*2,y=Math.hypot(p+m+s[f]-c,d+x+s[f+1]-h);y<u?[u,g]=[y,u]:y<g&&(g=y)}r[a*i+l]=Math.min(1,u),o[a*i+l]=Math.min(1,(g-u)*1.6)}return[r,o]}function $0(i=256){let[e,t,n]=[td(i,4,5,11),td(i,32,3,23),td(i,5,4,37)],[,s]=Oy(i,16,5),r=new Uint8Array(i*i*4);for(let a=0;a<i*i;a++)r[a*4]=e[a]*255,r[a*4+1]=t[a]*255,r[a*4+2]=s[a]*255,r[a*4+3]=n[a]*255;let o=new zn(r,i,i,Jt);return o.wrapS=o.wrapT=Ns,o.magFilter=Wt,o.minFilter=Hn,o.generateMipmaps=!0,o.needsUpdate=!0,o}var By=["round","long","fine","needle","petal","fern","drop","grass"],Vs=128;function ky(i){let e=fr(i.length*977+i.charCodeAt(0)*31+i.charCodeAt(1)),t=[],n=(r,o,a,l,c,h=.5)=>t.push({x:r,y:o,a,long:l,wide:c,full:h,tone:e()}),s=Math.PI*2;if(i==="round")for(let[r,o,a,l]of[[11,.2,.27,.19],[8,.08,.26,.19],[5,0,.22,.17]])for(let c=0;c<r;c++){let h=c/r*s+e()*.5+r;n(.5+Math.cos(h)*o,.5+Math.sin(h)*o,h+(e()-.5)*.7,a*(.85+e()*.25),l*(.85+e()*.3),.56)}else if(i==="long")for(let r=0;r<17;r++){let o=r/17*s*1.618*3+e()*.4;n(.5+Math.cos(o)*.03,.5+Math.sin(o)*.03,o,.3+e()*.15,.085+e()*.02,.45)}else if(i==="fine")for(let r=0;r<170;r++){let[o,a]=[.44*Math.sqrt((r+.5)/170),r*2.399963];n(.5+Math.cos(a)*o+(e()-.5)*.03,.5+Math.sin(a)*o+(e()-.5)*.03,a+(e()-.5)*1.6,.075+e()*.025,.042,.55)}else if(i==="needle")for(let r=0;r<44;r++)n(.5+(e()-.5)*.06,.5+(e()-.5)*.06,r/44*s+e()*.12,.3+e()*.16,.03,.3);else if(i==="petal")for(let r=0;r<9;r++){let[o,a]=[r?.22+e()*.09:0,r*.79+e()*.3],[l,c,h]=[.5+Math.cos(a)*o,.5+Math.sin(a)*o,e()*s];for(let p=0;p<4;p++)n(l,c,h+p/4*s,.13,.105,.62)}else if(i==="fern")for(let r=0;r<15;r++){let o=.06+r*.057,a=Math.sin(Math.min(1,(r+2)/14)*Math.PI*.92)*.38+.06;for(let l of[-1,1])n(.5,o,Math.PI/2+l*(1.2-r*.035),a,.062,.4)}else if(i==="drop")n(.5,.04,Math.PI/2,.92,.62,.46);else for(let r=0;r<19;r++){let o=r*7%19/18;n(.1+.8*o,-.12,Math.PI/2-(o-.5)*.75+(e()-.5)*.3,(.72+.32*e())*(1-.7*(o-.5)**2),.072,.3)}return t}function Z0(){let[i,e]=[Vs*4,Vs*2],t=new Uint8Array(i*e*4);By.forEach((s,r)=>{let o=ky(s).map(c=>({...c,c:Math.cos(c.a),s:Math.sin(c.a),full:Math.log(.5)/Math.log(c.full)})),[a,l]=[r%4*Vs,Math.floor(r/4)*Vs];for(let c=0;c<Vs;c++)for(let h=0;h<Vs;h++){let p=(h+.5)/Vs,d=(c+.5)/Vs,u=-.08,g=.5,x=.5,m=0;for(let y of o){let _=p-y.x,b=d-y.y,S=(_*y.c+b*y.s)/y.long,M=-_*y.s+b*y.c,v=Math.max(0,-S,S-1)*y.long;if(y.wide/2-Math.abs(M)-v*1.5<=Math.min(u,-.004))continue;let w=Math.min(1,Math.max(0,S)),E=Math.sin(Math.PI*w**y.full)**.8,C=y.wide/2*E-Math.abs(M)-v*1.5;if(C>u&&(u=C),C>-.004){m=1;let R=Math.max(0,1-Math.abs(M)/(y.wide*.09));g=.34+.3*y.tone+.3*w+.1*(M>0?1:-1)-.16*R*(1-w),x=y.tone,g-=.24*Math.max(0,1-C/(y.wide*.14))}}m||(g=.45);let f=((l+c)*i+a+h)*4;t[f]=Math.min(255,Math.max(0,127.5+u*127.5*14)),t[f+1]=Math.min(1,Math.max(0,g))*255,t[f+2]=x*255,t[f+3]=255}});let n=new zn(t,i,e,Jt);return n.magFilter=Wt,n.minFilter=Hn,n.generateMipmaps=!0,n.needsUpdate=!0,n}var zy=(i,e,t)=>Math.round(Math.min(1,Math.max(0,i))*255)+Math.round(Math.min(60,Math.max(0,t))*16)*256+Math.min(1,Math.max(0,e))*.999,la=`
attribute vec4 color,more;
#ifdef SWAYS
  attribute vec4 cut;
  varying vec4 vCut;
#endif
uniform vec4 uOwn;
#include <batching_pars_vertex>
${Bc}
varying vec3 vAt,vN,vIn;
varying vec4 vC,vM,vOwn;
vec3 light(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
void main(){
  mat4 place=modelMatrix;
  vec4 mine=uOwn;
  #ifdef USE_BATCHING
    float id=getIndirectIndex(gl_DrawID);
    place=modelMatrix*getBatchingMatrix(id);
    #ifdef USE_BATCHING_COLOR
      mine=getBatchingColor(id);
    #endif
  #elif defined(USE_INSTANCING)
    place=modelMatrix*instanceMatrix;
    #ifdef USE_INSTANCING_COLOR
      mine.rgb=instanceColor;
    #endif
  #endif
  float whole=floor(mine.w);
  float luck=mod(whole,256.)/255.;
  mat3 m=mat3(place);
  vec3 big=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  vec4 at=place*vec4(position,1.);
  #ifdef SWAYS
    vCut=vec4(cut.xy,floor(cut.z*255.+.5),cut.w);
    if(more.y>0.)at.xyz+=blow(at.xyz,more.y*more.y*sqrt(big.y),luck);
  #endif
  gl_Position=projectionMatrix*viewMatrix*at;
  #ifndef DEPTH
    vAt=at.xyz;
    vN=m*(normal/big);
    vIn=position*sqrt(big)+luck*7.;
    vec3 c=light(color.rgb);
    vOwn=vec4(mine.rgb*1.08,more.x);
    #ifdef SWAYS
      // No two of them have the same green.
      float k=luck-.5;
      c*=1.+vec3(.3,.12,-.2)*k;
    #else
      c*=1.+(luck-.5)*.07;
    #endif
    float g=more.w*255.;
    float glow=g>127.5?(g-128.)/127.*GLOWS:g/127.;
    // Behind a dark window somebody lights a lamp, and not everybody does.
    if(g>127.5&&dot(c,vec3(.33))<.25){
      glow*=step(.22,fract(luck*7.3+dot(floor(position*.9),vec3(.37,.61,.23))));
      c=mix(c,vec3(1.,.6,.24),glow);
    }
    vC=vec4(c,color.a);
    vM=vec4(more.z,glow,floor(whole/256.)/16.,fract(mine.w)*1.002);
  #endif
}`,nd=`
varying vec3 vAt,vN,vIn;
varying vec4 vC,vM,vOwn;
/** The colour of the thing goes over its own up to a sharp line, wherever between two points that is. */
vec3 dyed(){
  float w=fwidth(vOwn.w)*.8+.002;
  return vC.rgb*mix(vec3(1.),vOwn.rgb,smoothstep(.5-w,.5+w,vOwn.w));
}
uniform float uEdge;
${Ii}${vi}${Qi}${dr}${kc}`,J0=`
${nd}
void main(){
  vec3 n=normalize(vN),v=cameraPosition-vAt;
  float far=length(v);v/=far;
  vec3 alb=dyed();
  float gloss=vM.x;
  alb*=1.+brush(vIn,n)*.2*(1.-gloss);
  // Edges that were touched for years, and dust in the corners.
  float k=bend(n,vAt)*smoothstep(46.,8.,far);
  alb*=1.+.2*smoothstep(4.,30.,k)*(1.-gloss)-.26*smoothstep(-3.,-24.,k);
  float s;
  vec3 c=lit(alb,n,v,vAt,vC.a,gloss,uEdge,s);
  c=mix(c,alb*2.1+.06,vM.y);
  c+=(alb+.12)*vM.z*(.35+.65*pow(1.-clamp(dot(n,v),0.,1.),2.));
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),FADES);
${_s}
}`,K0=`
varying vec4 vCut;
uniform sampler2D uLeaves;
vec4 bunch(out float a){
  float n=floor(vCut.z+.5);
  vec4 t=texture(uLeaves,(vec2(mod(n,4.),floor(n*.25+.01))+vCut.xy*.94+.03)*vec2(.25,.5));
  // From far away the thin parts would be lost, and the tree with them.
  float w=fwidth(t.r);
  float far=length(fwidth(vCut.xy))*128.;
  a=clamp((t.r-.5+.035*log2(max(far,1.)))/max(w,.02)+.5,0.,1.);
  return t;
}`,Vy=`
void partly(float much){
  if(much<.999&&much<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
}`,Gy=`
${K0}
${nd}
${Vy}
uniform vec4 uWho;
/** Leaves open around the line from the eye to whoever the picture is about, and right in front of the eye. */
float opens(){
  vec3 to=uWho.xyz-cameraPosition,at=vAt-cameraPosition;
  float t=dot(at,to)/max(dot(to,to),.01);
  float beside=length(at-to*clamp(t,0.,1.));
  float r=.35+.95*clamp(t,0.,1.);
  float hides=(1.-smoothstep(r*.9,r*1.14,beside))*(1.-smoothstep(.74,.92,t))*uWho.w;
  return min(1.-hides,smoothstep(.6,1.1,length(at)));
}
void main(){
  partly(opens());
  float there=1.;
  vec4 leaf=vec4(.5);
  if(vCut.w>.5){
    leaf=bunch(there);
    // A card that is seen from its side is only a line, so it is not seen at all.
    there*=smoothstep(.06,.3,abs(dot(normalize(cross(dFdx(vAt),dFdy(vAt))),normalize(cameraPosition-vAt))));
    if(there<ALONE)discard;
  }
  vec3 n=normalize(vN),v=cameraPosition-vAt;
  float far=length(v);v/=far;
  vec3 alb=dyed();
  if(vCut.w>.5){
    float near=smoothstep(60.,16.,far);
    alb*=1.+near*((leaf.g-.52)*1.25+(leaf.b-.5)*.26);
    alb.rb*=1.+(leaf.b-.5)*vec2(.22,-.1)*near;
  }else alb*=1.+brush(vIn,n)*mix(.14,.5,vM.x);
  float s;
  // The edge of a crown is lit from behind. A frond is nothing but edges, and would be white.
  vec3 c=lit(alb,n,v,vAt,vC.a,0.,uEdge*(vCut.w>.5?.55:.1),s);
  // Light that comes through from the other side is yellower and more of a green.
  float t=clamp(dot(-v,uSun),0.,1.);
  c+=alb*(alb*vec3(1.5,1.35,.5)+.05)*uSunCol*(uMood.w*(t*t*t*1.5+.3*clamp(-dot(n,uSun)+.25,0.,1.))*mix(.25,1.,s)*vC.a);
  c=mix(c,alb*2.1+.06,vM.y);
  c+=(alb+.12)*vM.z*.6;
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),there);
${_s}
}`,Hy=`
uniform float uTime;
${nd}
void main(){
  vec3 n=normalize(vN),v=cameraPosition-vAt;
  float far=length(v);v/=far;
  if(!gl_FrontFacing)n=-n;
  float f=1.-clamp(dot(n,v),0.,1.);
  float f4=f*f;f4*=f4;
  float s=sunny(vAt,n);
  vec3 r=reflect(-v,n);
  vec3 alb=dyed();
  float e=max(dot(n,normalize(v+uSun)),0.);
  vec3 c=alb*(ambient(n)+uSunCol*.35*s+lamps(vAt,n,.6))*.8;
  c=mix(c,sky(r),.12+.6*f4)+uSunCol*(pow(e,180.)*1.6*s);
  float a=clamp(.3+.6*f4+pow(e,180.)+vM.y,0.,1.);
  if(vM.y>.25&&vM.y<.45){
    // Water that falls is strands of light, and they go down.
    vec4 t=texture(uNoise,vec2((vIn.x+vIn.z)*.9,vIn.y*.09+uTime*.42)),q=texture(uNoise,vec2((vIn.x-vIn.z)*2.1+.3,vIn.y*.21+uTime*.8));
    float k=smoothstep(.34,.72,t.r*.6+q.g*.4);
    a=clamp(a*(.55+.95*k),0.,1.);alb*=.82+.4*k;
  }
  c=mix(c,alb*2.1+.06,vM.y);
  c+=alb*vM.z;
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),a*vM.w);
${_s}
}`,Wy=`
attribute vec4 color,more,cut;
uniform vec4 uOwn;
uniform float uTime,uFlood;
#include <batching_pars_vertex>
varying vec3 vAt,vN;
varying vec4 vC,vCut;
varying float vThere,vHigh;
void main(){
  mat4 place=modelMatrix;
  vec4 mine=uOwn;
  #ifdef USE_BATCHING
    float id=getIndirectIndex(gl_DrawID);
    place=modelMatrix*getBatchingMatrix(id);
    #ifdef USE_BATCHING_COLOR
      mine=getBatchingColor(id);
    #endif
  #endif
  mat3 m=mat3(place);
  float big=length(m[1]);
  vec4 at=place*vec4(position,1.);
  vCut=vec4(cut.xy,floor(cut.z*255.+.5),cut.w);
  vHigh=color.a*255.*big;
  vC.a=1.;
  if(cut.w>.75){
    // It floats over the water, also when that rises, goes up a little, and is there again.
    vec2 q=cut.xy-.5;
    float size=vCut.z*.25*big,own=fract(dot(floor(position*3.),vec3(.137,.371,.613)));
    float t=fract(uTime*(.05+.03*own)+own);
    at.y=max(at.y,uFlood+size*.2)+t*size*.35;
    at.x+=sin(uTime*.21+own*9.)*size*.1;
    size*=.75+.5*t;
    vC.a=sin(t*3.14159);
    vec3 v=normalize(cameraPosition-at.xyz),side=normalize(cross(vec3(0.,1.,0.),v)),up=cross(v,side);
    at.xyz+=(side*q.x+up*q.y)*size;
  }
  vAt=at.xyz;
  vN=normalize(m*normal);
  vC.rgb=color.rgb*color.rgb;
  vThere=fract(mine.w)*1.002;
  gl_Position=projectionMatrix*viewMatrix*at;
}`,Xy=`
varying vec3 vAt,vN;
varying vec4 vC,vCut;
varying float vThere,vHigh;
uniform float uTime,uFlood;
${Ii}${vi}${Qi}
void main(){
  vec3 v=cameraPosition-vAt;
  float far=length(v);v/=far;
  vec3 c;float a;
  if(vCut.w>.75){
    vec2 q=vCut.xy*2.-1.;
    vec4 t=texture(uNoise,vCut.xy*.23+vAt.xz*.002+vec2(uTime*.006,-uTime*.011));
    a=smoothstep(1.,.1,length(q)+(t.r-.5)*.7)*vC.a*.5;
    // Nobody has their eyes in it, and it does not end in a line where the water is.
    a*=smoothstep(2.,9.,far)*smoothstep(-.2,1.6,vAt.y-uFlood);
    c=mix(ambient(vec3(0.,1.,0.)),uSunCol,.42+.2*q.y)*.98;
    c=mix(c,uGlow,.3*pow(max(dot(-v,uSun),0.),6.));
  }else if(vCut.w>.25){
    // Red outside and violet inside, and each colour runs into the next.
    float h=vCut.y;
    c=clamp(1.6-abs(h*vec3(3.6)-vec3(2.75,1.75,.85)),0.,1.);
    c=c*c*1.05+vec3(.16,0.,.22)*smoothstep(.3,0.,h);
    a=smoothstep(0.,.22,h)*smoothstep(1.,.78,h)*smoothstep(0.,.2,vCut.x)*smoothstep(1.,.8,vCut.x);
    a*=mix(.5,.22,uMood.x)*clamp(dot(uSunCol,vec3(.4)),0.,1.)*smoothstep(-1.,5.,vAt.y-uFlood);
  }else{
    float s=vCut.x*vCut.z,down=vCut.y*vHigh;
    // The faster it falls the longer its strands are.
    float f=sqrt(down+.5)*1.35-uTime*1.5;
    vec4 t=texture(uNoise,vec2(s*.085,f*.16)),q=texture(uNoise,vec2(s*.31+.4,f*.43)),w=texture(uNoise,vec2(s*.026,f*.05+.3));
    float k=t.r*.45+q.g*.3+w.a*.35;
    float white=smoothstep(.36,.74,k+.16*smoothstep(0.,.35,vCut.y));
    a=mix(.55,1.,smoothstep(.3,.55,k+.1));
    // Torn at its sides, and lost in its own foam below.
    a*=smoothstep(0.,1.6,min(vCut.x,1.-vCut.x)*vCut.z+(t.g-.5)*2.4);
    float over=vAt.y-uFlood;
    float foam=smoothstep(5.,0.,over+(q.r-.5)*3.);
    white=max(white,foam);
    vec3 alb=mix(vC.rgb,vec3(.96,.98,1.),white);
    // Water in the air is drops: it is lit from all around, and a little more on the side of the sun.
    vec3 n=normalize(vN+vec3(0.,.001,0.));
    if(dot(n,v)<0.)n=-n;
    n=normalize(n*.6+vec3(q.r-.5,.75+(t.g-.5)*.5,q.b-.5));
    c=alb*(ambient(n)*1.05+uSunCol*clamp(dot(n,uSun)*.45+.45,0.,1.)*.8);
    c+=uSunCol*pow(clamp(dot(-v,uSun),0.,1.),5.)*.3*white*uMood.w;
    a=mix(a,a*.7,foam)*smoothstep(-.6,.1,over);
  }
  if(a*vThere<.004)discard;
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),a*vThere);
${_s}
}`,no=()=>({uOwn:{value:new mt(1,1,1,zy(.5,1,0))}}),Hc={GLOWS:"uMood.x"},Wc=i=>i.replace("uniform vec4 uOwn;","uniform vec4 uOwn,uMood;"),j0=i=>new It({uniforms:{...i,...no()},defines:{...Hc,FADES:"1."},vertexShader:Wc(la),fragmentShader:J0,side:xn,shadowSide:xn}),Q0=i=>new It({uniforms:{...i,...no()},defines:{...Hc,FADES:"vM.w",SWAYS:""},vertexShader:Wc(la),fragmentShader:J0,transparent:!0,side:xn}),qy={blending:Zr,blendSrc:cr,blendDst:Xo,blendSrcAlpha:Xo,blendDstAlpha:cr},ep=(i,e=!0)=>new It({uniforms:{...i,...no()},alphaToCoverage:e,...qy,defines:{...Hc,SWAYS:"",ALONE:e?".02":".5"},vertexShader:Wc(la),fragmentShader:Gy,side:vn,shadowSide:vn}),tp=i=>new It({uniforms:{...i,...no()},defines:{...Hc},vertexShader:Wc(la),fragmentShader:Hy,transparent:!0,depthWrite:!1,side:vn,forceSinglePass:!0}),np=i=>new It({uniforms:{...i,...no()},vertexShader:Wy,fragmentShader:Xy,transparent:!0,depthWrite:!1,side:vn,forceSinglePass:!0}),ip=(i,e)=>new It({uniforms:{...i,...no()},defines:{DEPTH:"",...e?{SWAYS:""}:{}},vertexShader:la,fragmentShader:e?`${K0}void main(){float a=1.;if(vCut.w>.5)bunch(a);if(a<.5)discard;gl_FragColor=vec4(1.);}`:"void main(){gl_FragColor=vec4(1.);}"});var sp=1,rp=2,Gs=112,ni=128,op=[{near:0,wide:16,far:1024},{near:512,wide:18,far:1024},{near:1024,wide:26,far:2048},{near:1024,wide:30,far:2048}],Xc=150,[ap,Yy,$y]=[new X,new X,new X(0,1,0)],id=class{constructor(e,t,n,s,r){this.gl=e;this.look=t;this.theme=n;this.node=new Qn;this.sun=new X;this.disc=new X;this.kinds={};this.dressed=[];this.lit=new Set;this.sum=new Float32Array(ni*ni*7);this.middle=new We(1e9,0);this.stale=!0;this.shown=new X(1e9,0,0);this.still=!0;this.wait=0;this.how=op[3];this.last=0;this.lite=!1;let o=this.is=Y0(t,n,s);this.calm=r,this.smooth=!!e.getContextAttributes().antialias,e.shadowMap.enabled=!0,e.shadowMap.type=or;let a=(u,g)=>{let[x,m]=[o.way*Math.PI/180,g*Math.PI/180];u.set(Math.sin(x)*Math.cos(m),Math.sin(m),-Math.cos(x)*Math.cos(m))};a(this.sun,o.from),a(this.disc,o.high);let l=(u,g=1)=>new it(...bs(u)).multiplyScalar(g),c=()=>{let u=new zn(new Uint8Array(ni*ni*4),ni,ni,Jt);return u.magFilter=u.minFilter=Wt,u.needsUpdate=!0,u};this.fields=[c(),c()];let h=.62;this.shared={uFlood:{value:-1e4},uTime:{value:0},uWho:{value:new mt},uWind:{value:new mt(Math.cos(h),Math.sin(h),.25+s.wind*1.9*(r?.45:1)+(t==="storm"?.7:0),0)},uTop:{value:l(o.top)},uMid:{value:l(o.mid)},uLow:{value:l(o.low)},uUnder:{value:l(o.under)},uGlow:{value:l(o.glow,o.shine)},uDisc:{value:this.disc},uSun:{value:this.sun},uSunCol:{value:l(o.sun,o.power)},uAbove:{value:l(o.above,o.air[0])},uAround:{value:l(o.around,o.air[1])},uBelow:{value:l(o.below,o.air[2])},uRim:{value:l(o.rim,1)},uEdge:{value:o.edge},uHaze:{value:new mt(...o.haze,0)},uMood:{value:new mt(o.dark||t==="sunset"||t==="storm"?1:0,o.lamps,o.shade,o.through)},uNoise:{value:$0()},uLeaves:{value:Z0()},uNear:{value:null},uFar:{value:null},uNearAt:{value:new Tt},uFarAt:{value:new Tt},uGrid:{value:new mt},uShades:{value:new We},uLampA:{value:this.fields[0]},uLampB:{value:this.fields[1]},uLampAt:{value:new X(0,0,1/Gs)}};let p=(u,g)=>{let x=new Ho(l(o.sun),0);return x.castShadow=!0,x.shadow.camera.layers.set(u),Object.assign(x.shadow.camera,{left:-g/2,right:g/2,top:g/2,bottom:-g/2,near:1,far:420}),x.shadow.camera.updateProjectionMatrix(),this.node.add(x,x.target),x};this.near=p(rp,this.how.wide),this.near.shadow.camera.layers.enable(0),this.near.intensity=o.power*Math.PI,this.far=p(sp,Xc),this.far.shadow.autoUpdate=!1;let d=new zo(l(o.above),l(o.below),o.air[0]*Math.PI);this.node.add(d),this.halos=new Kt(Zy(),Jy(this.shared)),this.halos.frustumCulled=!1,this.halos.renderOrder=41,this.halos.visible=o.lamps>0,this.node.add(this.halos),this.detail(3)}get dark(){return this.is.dark}lab(e){if(e==="main"||e==="pop"){let[t,n,s]=ys(this.theme[e]),r=Math.min(.88,Math.max(.4,t)),o=Math.min(1,.175/(Math.hypot(n,s)||1));return[r,n*o,s*o]}return e in aa?aa[e]:ys(e)}color(e){let t=this.lab(e);return bs(this.dark?on(t,this.is.above,.07):t)}surface(e){let t=e==="metal"||e==="glow"?"body":e,n=this.kinds[t];if(n)return n;let s=this.kinds[t]=t==="leaf"?ep(this.shared,this.smooth):(t==="falls"?np:t==="glass"?tp:t==="ghost"?Q0:j0)(this.shared);return this.shorter(s),s}shade(e){var n,s;let t=e==="leaf";return(n=this.kinds)[s=t?"swaying":"depth"]??(n[s]=ip(this.shared,t))}lamp(e,t,n){let s={at:new X(...e),color:new it(...this.color(t)),reach:n,much:1};return this.lit.add(s),this.stale=!0,{move:r=>{s.at.x===r[0]&&s.at.y===r[1]&&s.at.z===r[2]||(s.at.set(...r),this.stale=!0)},dim:r=>{Math.abs(s.much-r)<.02||(s.much=r,this.stale=!0)},drop:()=>{this.lit.delete(s),this.stale=!0}}}moved(){this.still=!0}short(e){if(e!==this.lite){this.lite=e;for(let t of[...Object.values(this.kinds),...this.dressed])this.shorter(t)}}shorter(e){let t=e.defines??(e.defines={});"LITE"in t!==this.lite&&(this.lite?t.LITE="":delete t.LITE,e.needsUpdate=!0)}shorten(e){e.traverse(t=>{let{material:n}=t;for(let s of Array.isArray(n)?n:n?[n]:[])s.isShaderMaterial&&this.shorter(s)})}detail(e){this.how=op[e];let{near:t,far:n,how:s}=this,[r,o]=[t.shadow,n.shadow];t.castShadow=s.near>0,s.near&&r.mapSize.x!==s.near&&r.mapSize.set(s.near,s.near),Object.assign(r.camera,{left:-s.wide/2,right:s.wide/2,top:s.wide/2,bottom:-s.wide/2}),r.camera.updateProjectionMatrix(),o.mapSize.x!==s.far&&(o.mapSize.set(s.far,s.far),this.still=!0);let[a,l]=[s.near?s.wide/s.near:0,Xc/s.far];this.shared.uGrid.value.set(a*1.1,s.near?1.15/s.near:0,l*.85,1/s.far)}stand(e,t,n){let[s,r]=[ap.crossVectors($y,this.sun).normalize(),Yy.crossVectors(this.sun,ap).normalize()],[o,a]=[t.dot(s),t.dot(r)];e.target.position.copy(t).addScaledVector(s,Math.round(o/n)*n-o).addScaledVector(r,Math.round(a/n)*n-a),e.position.copy(e.target.position).addScaledVector(this.sun,200),e.updateMatrixWorld(),e.target.updateMatrixWorld()}update(e,t,n,s=null){let{shared:r,near:o,far:a,how:l}=this,c=Math.min(.2,Math.max(0,e-this.last));this.last=e,r.uTime.value=e,s?r.uWho.value.set(s.x,s.y,s.z,1):r.uWho.value.w=0,n.layers.enable(sp),n.layers.enable(rp),l.near&&this.stand(o,t,l.wide/l.near),this.wait-=c;let h=Math.hypot(t.x-this.shown.x,t.z-this.shown.z)>Xc*.2;(this.still&&this.wait<=0||h)&&(this.still=!1,this.wait=.2,this.shown.copy(t),this.stand(a,t,Xc/l.far),a.shadow.needsUpdate=!0);let[p,d]=[o.shadow.map?.depthTexture??null,a.shadow.map?.depthTexture??null];r.uNear.value=p,r.uFar.value=d,r.uNearAt.value=o.shadow.matrix,r.uFarAt.value=a.shadow.matrix,r.uShades.value.set(p&&l.near?1:0,d?1:0),this.is.lamps>0&&this.glow(t,n)}glow(e,t){let{middle:n,sum:s,lit:r}=this;if(Math.hypot(e.x-n.x,e.z-n.y)>14){let h=Gs/ni;n.set(Math.round(e.x/h)*h,Math.round(e.z/h)*h),this.stale=!0}if(this.stale){this.stale=!1,s.fill(0);let h=Gs/ni,[p,d]=[n.x-Gs/2,n.y-Gs/2];for(let x of r){let m=x.reach;if(x.much<=0||Math.abs(x.at.x-n.x)>Gs/2+m||Math.abs(x.at.z-n.y)>Gs/2+m)continue;let[f,y]=[Math.max(0,Math.floor((x.at.x-m-p)/h)),Math.min(ni-1,Math.ceil((x.at.x+m-p)/h))],[_,b]=[Math.max(0,Math.floor((x.at.z-m-d)/h)),Math.min(ni-1,Math.ceil((x.at.z+m-d)/h))];for(let S=_;S<=b;S++)for(let M=f;M<=y;M++){let[v,w]=[x.at.x-(p+(M+.5)*h),x.at.z-(d+(S+.5)*h)],E=1-(v*v+w*w)/(m*m);if(E<=0)continue;let C=E*E*x.much,R=(S*ni+M)*7;s[R]+=x.color.r*C,s[R+1]+=x.color.g*C,s[R+2]+=x.color.b*C;let I=Math.hypot(v,w)+.7;s[R+3]+=v/I*C,s[R+4]+=w/I*C,s[R+5]+=x.at.y*C,s[R+6]+=C}}let[u,g]=this.fields.map(x=>x.image.data);for(let x=0;x<ni*ni;x++){let[m,f]=[x*7,x*4],y=s[m+6],_=b=>Math.min(255,Math.max(0,Math.round(b*255)));u[f]=_(Math.sqrt(s[m]/1.6)),u[f+1]=_(Math.sqrt(s[m+1]/1.6)),u[f+2]=_(Math.sqrt(s[m+2]/1.6)),u[f+3]=_(Math.min(1,y*6)),g[f]=_(.502+(y?s[m+3]/y:0)*.5),g[f+1]=_(.502+(y?s[m+4]/y:0)*.5),g[f+2]=_(((y?s[m+5]/y:0)+16)/64),g[f+3]=255}for(let x of this.fields)x.needsUpdate=!0;this.shared.uLampAt.value.set(n.x,n.y,1/Gs)}let o=this.halos.geometry,[a,l]=[o.getAttribute("at"),o.getAttribute("glow")],c=0;for(let h of r){if(c>=a.count)break;h.much<=0||h.at.distanceTo(t.position)>140||(a.setXYZW(c,h.at.x,h.at.y,h.at.z,h.reach),l.setXYZ(c++,h.color.r*h.much,h.color.g*h.much,h.color.b*h.much))}o.instanceCount=c,a.needsUpdate=l.needsUpdate=!0}dress(e){e.traverse(t=>{let n=t;if(!n.isMesh)return;let s=r=>{let o=Ky(r,this.shared);return this.dressed.push(o),o};n.material=Array.isArray(n.material)?n.material.map(s):s(n.material),n.castShadow=!0})}drop(){for(let e of[...Object.values(this.kinds),...this.dressed])e?.dispose();for(let e of["uNoise","uLeaves"])this.shared[e].value.dispose();for(let e of this.fields)e.dispose();for(let e of[this.near,this.far])e.shadow.dispose();this.halos.geometry.dispose(),this.halos.material.dispose(),this.node.removeFromParent()}};function Zy(){let i=new ms,e=new ps(2,2);i.index=e.index,i.setAttribute("position",e.getAttribute("position"));for(let[t,n]of[["at",4],["glow",3]]){let s=new $i(new Float32Array(96*n),n);s.setUsage(vs),i.setAttribute(t,s)}return i.instanceCount=0,i}var Jy=i=>new It({uniforms:{...i},transparent:!0,depthWrite:!1,blending:Wo,side:xn,vertexShader:`
      attribute vec4 at;attribute vec3 glow;varying vec2 q;varying vec3 c;uniform vec4 uHaze,uMood;
      void main(){q=position.xy;vec4 e=viewMatrix*vec4(at.xyz,1.);float d=-e.z;
      c=glow*uMood.y*exp(-max(d-uHaze.x,0.)/uHaze.y*.6)*smoothstep(.3,1.6,d);
      e.xyz*=1.-min(.45,d*.3)/max(d,.01);
      e.xy+=position.xy*(.32+at.w*.26);gl_Position=projectionMatrix*e;}`,fragmentShader:`
      varying vec2 q;varying vec3 c;
      void main(){float r=length(q);float k=max(1.-r,0.);gl_FragColor=vec4(c*(k*k*k*.34+exp(-r*r*46.)*.5),1.);}`});function Ky(i,e){let{map:t,vertexColors:n,transparent:s,opacity:r,alphaTest:o,side:a}=i,l=new Oo({map:t,vertexColors:n,transparent:s,opacity:r,alphaTest:o,side:a});i.color&&l.color.copy(i.color),i.emissive&&(l.emissive.copy(i.emissive),l.emissiveMap=i.emissiveMap,l.emissiveIntensity=i.emissiveIntensity);let c=Math.min(.7,Math.max(0,.75-(i.roughness??1)));return l.onBeforeCompile=h=>{Object.assign(h.uniforms,e),h.vertexShader=`varying vec3 vAt;
${h.vertexShader}`.replace("#include <project_vertex>",`#include <project_vertex>
      vec4 atW=vec4(transformed,1.);
      #ifdef USE_BATCHING
        atW=batchingMatrix*atW;
      #endif
      #ifdef USE_INSTANCING
        atW=instanceMatrix*atW;
      #endif
      vAt=(modelMatrix*atW).xyz;`),h.fragmentShader=`varying vec3 vAt;uniform float uEdge;
${h.fragmentShader}`.replace("#include <common>",`#include <common>
${Ii}${vi}${Qi}${dr}`).replace("#include <opaque_fragment>",`vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float got;
        outgoingLight=air(lit(diffuseColor.rgb,wn,normalize(cameraPosition-vAt),vAt,1.,${c.toFixed(2)},uEdge,got)+totalEmissiveRadiance,vAt);
        #include <opaque_fragment>
        gl_FragColor.rgb=soften(gl_FragColor.rgb);`)},l.customProgramCacheKey=()=>`zwo-guest-${c.toFixed(2)}`,l}var sd=(i,e,t,n,s)=>new id(i,e,t,n,s);var{PI:qc,abs:_t,atan2:Bt,cos:Nt,floor:ii,hypot:Ft,max:Pt,min:un,pow:_n,round:Ms,sign:H3,sin:Ve,sqrt:ca}=Math,Yc=qc*2,yn=(i,e=0,t=1)=>un(t,Pt(e,i)),Te=(i,e,t)=>i+(e-i)*t,le=(i,e,t)=>{let n=yn((t-i)/(e-i));return n*n*(3-2*n)},$c=i=>i*qc/180;function rd(i,e,t,n=0){let[s,r,o]=[ii(i),ii(e),ii(t)],a=d=>d*d*(3-2*d),[l,c,h]=[a(i-s),a(e-r),a(t-o)],p=0;for(let d=0;d<8;d++){let[u,g,x]=[d&1,d>>1&1,d>>2],m=Math.imul(s+u+311,668265263)^Math.imul(r+g+577,374761393)^Math.imul(o+x+911,1274126177)^Math.imul(n+5,2147483647);m=Math.imul(m^m>>>13,1274126177),m=(m^m>>>16)>>>0,p+=(m/2147483648-1)*(u?l:1-l)*(g?c:1-c)*(x?h:1-h)}return p}var Wn=class i{constructor(e,t,n=null,s=null){this.p=e;this.i=t;this.n=n;this.cut=s}get count(){return this.p.length/3}each(e){let{p:t}=this;for(let n=0;n<t.length;n+=3)[t[n],t[n+1],t[n+2]]=e(t[n],t[n+1],t[n+2],n/3);return this}at(e,t,n){return this.each((s,r,o)=>[s+e,r+t,o+n])}size(e,t=e,n=e){return this.n&&(this.n=this.n.map((s,r)=>s/[e,t,n][r%3])),e*t*n<0&&this.flip(),this.each((s,r,o)=>[s*e,r*t,o*n])}spin(e,t,n){let[s,r]=[Nt($c(n)),Ve($c(n))];for(let o of this.n?[this.p,this.n]:[this.p])for(let a=0;a<o.length;a+=3){let[l,c]=[o[a+e],o[a+t]];o[a+e]=l*s-c*r,o[a+t]=l*r+c*s}return this}turn(e){return this.spin(2,0,e)}tip(e){return this.spin(1,2,e)}lean(e){return this.spin(0,1,e)}from(e,t){let n=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],s=Ft(n[0],n[2]);return this.tip(Bt(s,n[1])*180/qc).turn(Bt(n[0],n[2])*180/qc).at(...e)}rough(e,t=1,n=1){return this.each((s,r,o)=>[s+rd(s/t,r/t,o/t,n)*e,r+rd(s/t,r/t,o/t,n+31)*e,o+rd(s/t,r/t,o/t,n+67)*e])}flip(){for(let e=0;e<this.i.length;e+=3)[this.i[e],this.i[e+1]]=[this.i[e+1],this.i[e]];return this}copy(){return new i(this.p.slice(),this.i.slice(),this.n?.slice()??null,this.cut?.slice()??null)}with(...e){for(let t of e){let n=this.count;this.p=this.p.concat(t.p),this.i=this.i.concat(t.i.map(s=>s+n))}return this}normals(){if(this.n){let s=new Float32Array(this.n);for(let r=0;r<s.length;r+=3){let o=Ft(s[r],s[r+1],s[r+2])||1;s[r]/=o,s[r+1]/=o,s[r+2]/=o}return s}let{p:e,i:t}=this,n=new Float32Array(e.length);for(let s=0;s<t.length;s+=3){let r=t[s]*3,o=t[s+1]*3,a=t[s+2]*3,l=e[o]-e[r],c=e[o+1]-e[r+1],h=e[o+2]-e[r+2],p=e[a]-e[r],d=e[a+1]-e[r+1],u=e[a+2]-e[r+2],g=c*u-h*d,x=h*p-l*u,m=l*d-c*p;for(let f=0;f<3;f++){let y=t[s+f]*3;n[y]+=g,n[y+1]+=x,n[y+2]+=m}}for(let s=0;s<n.length;s+=3){let r=Ft(n[s],n[s+1],n[s+2])||1;n[s]/=r,n[s+1]/=r,n[s+2]/=r}return n}};function jt(i,e){let t=i.length-1;return Array.from({length:e+1},(n,s)=>{let r=s/e*t,o=un(t-1,ii(r)),a=r-o,[l,c,h,p]=[i[Pt(0,o-1)],i[o],i[o+1],i[un(t,o+2)]];return c.map((d,u)=>{let[g,x,m,f]=[l[u],c[u],h[u],p[u]];return x+.5*a*(m-g+a*(2*g-5*x+4*m-f+a*(3*(x-m)+f-g)))})})}function yt(i,e,t=7,{flat:n=1,open:s=!1,twist:r=0,round:o=!0}={}){let a=i.length-1,l=[],c=[],h=_=>typeof e=="number"?e:e(_),p=[0,1,0],d=_=>{let b=Ft(..._)||1;return[_[0]/b,_[1]/b,_[2]/b]},u=(_,b)=>[_[1]*b[2]-_[2]*b[1],_[2]*b[0]-_[0]*b[2],_[0]*b[1]-_[1]*b[0]],g=_=>{let[b,S]=[i[Pt(0,_-1)],i[un(a,_+1)]];return d([S[0]-b[0],S[1]-b[1],S[2]-b[2]])},x=g(0);_t(x[1])>.9&&(p=[0,0,_t(x[1])>.9?1:0]);let m=[],f=(_,b,S,M,v,w)=>{m.push(l.length/3);for(let E=0;E<t;E++){let C=E/t*Yc+w,[R,I]=[Nt(C)*M,Ve(C)*v];l.push(_[0]+b[0]*R+S[0]*I,_[1]+b[1]*R+S[1]*I,_[2]+b[2]*R+S[2]*I)}},y=[0,0];for(let _=0;_<=a;_++){let b=g(_),S=d(u(p,b)),M=d(u(b,S));p=M;let v=Pt(1e-4,h(_/a)),w=i[_],E=$c(r)*(_/a),C=I=>{let P=v*.62*I;f([w[0]+b[0]*P,w[1]+b[1]*P,w[2]+b[2]*P],S,M,v*.72,v*.72*n,E)},R=I=>{let P=v*(o?.92:0)*I;y[I<0?0:1]=l.length/3,l.push(w[0]+b[0]*P,w[1]+b[1]*P,w[2]+b[2]*P)};_===0&&!s&&(R(-1),o&&C(-1)),f(w,S,M,v,v*n,E),_===a&&!s&&(o&&C(1),R(1))}for(let _=0;_+1<m.length;_++)for(let b=0;b<t;b++){let[S,M]=[m[_]+b,m[_]+(b+1)%t],[v,w]=[m[_+1]+b,m[_+1]+(b+1)%t];c.push(S,M,v,M,w,v)}if(!s){let[_,b]=[m[0],m[m.length-1]];for(let S=0;S<t;S++)c.push(y[0],_+(S+1)%t,_+S,y[1],b+S,b+(S+1)%t)}return new Wn(l,c)}var lp=new Map;function ht(i,e=3){let t=lp.get(e)??jy(e);lp.set(e,t);let[n,s,r]=typeof i=="number"?[i,i,i]:i;return new Wn(t.p.map((o,a)=>o*(a%3===0?n:a%3===1?s:r)),t.i.slice())}function jy(i){let e=(1+ca(5))/2,t=[[-1,e,0],[1,e,0],[-1,-e,0],[1,-e,0],[0,-1,e],[0,1,e],[0,-1,-e],[0,1,-e],[e,0,-1],[e,0,1],[-e,0,-1],[-e,0,1]],n=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],s=[],r=[],o=new Map,a=(l,c,h)=>{let p=Ft(l,c,h),d=`${(l/p).toFixed(4)},${(c/p).toFixed(4)},${(h/p).toFixed(4)}`,u=o.get(d);return u===void 0&&(u=s.length/3,s.push(l/p,c/p,h/p),o.set(d,u)),u};for(let l=0;l<n.length;l+=3){let[c,h,p]=[t[n[l]],t[n[l+1]],t[n[l+2]]],d=(u,g)=>{let[x,m]=[u/i,g/i],f=[0,1,2].map(y=>c[y]*(1-x-m)+h[y]*x+p[y]*m);return a(f[0],f[1],f[2])};for(let u=0;u<i;u++)for(let g=0;g<i-u;g++)r.push(d(u,g),d(u+1,g),d(u,g+1)),g+u+1<i&&r.push(d(u+1,g),d(u+1,g+1),d(u,g+1))}return{p:s,i:r}}function Di(i,e,t=20,n=7,s=[0,360]){let r=s[1]-s[0]>=360,o=Array.from({length:t+1},(c,h)=>{let p=$c(Te(s[0],s[1],h/t));return[Ve(p)*i,0,Nt(p)*i]});if(!r)return yt(o,e,n);let a=[],l=[];for(let c=0;c<t;c++){let h=c/t*Yc;for(let p=0;p<n;p++){let d=p/n*Yc,u=i+Nt(d)*e;a.push(Ve(h)*u,Ve(d)*e,Nt(h)*u);let[g,x]=[(c+1)%t*n,(p+1)%n];l.push(c*n+p,g+p,c*n+x,g+p,g+x,c*n+x)}}return new Wn(a,l)}function Zc(i,e,t=e*.4,n=[0,0],s=0){let r=i.length,o=[],a=[],l=i.map(([u,g],x)=>{let[m,f]=[i[(x+r-1)%r],i[(x+1)%r]],[y,_]=[f[0]-m[0],f[1]-m[1]],b=Ft(y,_)||1;return[u+_/b*-t,g-y/b*-t]}),c=e/2;for(let[u,g]of[[l,-c],[i,-c+t],[i,c-t],[l,c]])for(let[x,m]of u)o.push(x,g,m);for(let u=0;u<3;u++)for(let g=0;g<r;g++){let x=(g+1)%r;a.push(u*r+g,u*r+x,(u+1)*r+g,u*r+x,(u+1)*r+x,(u+1)*r+g)}let h=s?[.78,.52,.26]:[];for(let[u,g]of[[-1,0],[1,3*r]]){let x=g;for(let f of h){let y=o.length/3;for(let[_,b]of l)o.push(n[0]+(_-n[0])*f,u*(c+s*(1-f*f)),n[1]+(b-n[1])*f);for(let _=0;_<r;_++){let b=(_+1)%r;a.push(...u>0?[x+_,x+b,y+_,x+b,y+b,y+_]:[x+b,x+_,y+_,x+b,y+_,y+b])}x=y}let m=o.length/3;o.push(n[0],u*(c+s),n[1]);for(let f=0;f<r;f++)a.push(m,...u>0?[x+f,x+(f+1)%r]:[x+(f+1)%r,x+f])}let p=new Wn(o,a),d=0;for(let u=0;u<r;u++)d+=i[u][0]*i[(u+1)%r][1]-i[(u+1)%r][0]*i[u][1];return d>0?p.flip():p}function Qy(i,e=2,t=.25){let n=i.map(([s,r])=>[s,r]);for(let s=0;s<e;s++)n=n.flatMap((r,o)=>{let a=n[(o+1)%n.length];return[[Te(r[0],a[0],t),Te(r[1],a[1],t)],[Te(r[0],a[0],1-t),Te(r[1],a[1],1-t)]]});return n}var cp=(i,e,t=5,n=2)=>Qy(Array.from({length:t*2},(s,r)=>{let o=r/(t*2)*Yc,a=r%2?e*.97:i*1.12;return[Ve(o)*a,Nt(o)*a]}),un(n,3),.23);function hp(i,e,t,n=0){let s=[],r=[];for(let u=0;u<=t;u++)for(let g=0;g<=e;g++)s.push(...i(g/e,u/t));let o=e+1;for(let u=0;u<t;u++)for(let g=0;g<e;g++){let x=u*o+g;r.push(x,x+1,x+o,x+1,x+o+1,x+o)}let a=new Wn(s,r);if(!n)return a;let l=a.normals(),c=new Wn(s.map((u,g)=>u-l[g]*n),r.slice()).flip(),h=a.count,p=a.with(c),d=[];for(let u=0;u<e;u++)d.push(u);for(let u=0;u<t;u++)d.push(u*o+e);for(let u=e;u>0;u--)d.push(t*o+u);for(let u=t;u>0;u--)d.push(u*o);for(let u=0;u<d.length;u++){let[g,x]=[d[u],d[(u+1)%d.length]];p.i.push(x,g,g+h,x,g+h,x+h)}return p}var eb=Array.from({length:22},(e,t)=>{let n=1-2*(t+.5)/22,s=ca(1-n*n),r=t*2.399963;return[Nt(r)*s,n,Ve(r)*s]});function up(i,e,t){let n=[1e9,1e9,1e9],s=[-1e9,-1e9,-1e9];for(let{p:h}of i)for(let p=0;p<h.length;p++)n[p%3]=un(n[p%3],h[p]),s[p%3]=Pt(s[p%3],h[p]);let r=Pt(s[0]-n[0],s[1]-n[1],s[2]-n[2],.01)/e,o=e+3,a=new Uint8Array(o*o*o),l=(h,p,d)=>{let u=ii((h-n[0])/r)+1,g=ii((p-n[1])/r)+1,x=ii((d-n[2])/r)+1;return u<0||g<0||x<0||u>=o||g>=o||x>=o?-1:(x*o+g)*o+u};for(let{p:h,i:p}of i)for(let d=0;d<p.length;d+=3){let u=p[d]*3,g=p[d+1]*3,x=p[d+2]*3,[m,f,y]=[h[u],h[u+1],h[u+2]],[_,b,S]=[h[g]-m,h[g+1]-f,h[g+2]-y],[M,v,w]=[h[x]-m,h[x+1]-f,h[x+2]-y],E=Pt(Ft(m-h[g],f-h[g+1],y-h[g+2]),Ft(h[g]-h[x],h[g+1]-h[x+1],h[g+2]-h[x+2]),Ft(h[x]-m,h[x+1]-f,h[x+2]-y)),C=un(24,Pt(1,Math.ceil(E/r*1.3)));for(let R=0;R<=C;R++)for(let I=0;I<=C-R;I++){let P=R/C,L=I/C,F=l(m+_*P+M*L,f+b*P+v*L,y+S*P+w*L);F>=0&&(a[F]=1)}}let c=[1.5,2.6,4,6,9].map(h=>h*r);return(h,p)=>{let d=0,u=0,[g,x,m]=p,f=h[0]+g*r*1.05,y=h[1]+x*r*1.05,_=h[2]+m*r*1.05;for(let b of eb){let S=b[0]*g+b[1]*x+b[2]*m;if(S<.1)continue;u+=S;let M=1;for(let v=0;v<c.length;v++){let w=y+b[1]*c[v];if(t&&w<0){M=un(M,.45+.13*v);break}let E=l(f+b[0]*c[v],w,_+b[2]*c[v]);if(E>=0&&a[E]){M=.1+.15*v;break}}d+=S*M}return u?d/u:1}}function dp(i,e,t){let{p:n,i:s,count:r}=i,o=new Float32Array(r);for(let c=0;c<r;c++)o[c]=t([n[c*3],n[c*3+1],n[c*3+2]],[e[c*3],e[c*3+1],e[c*3+2]]);let[a,l]=[Float32Array.from(o,c=>c*2),new Float32Array(r).fill(2)];for(let c=0;c<s.length;c+=3)for(let h=0;h<3;h++){let p=s[c+h],d=s[c+(h+1)%3];a[p]+=o[d],a[d]+=o[p],l[p]++,l[d]++}return a.map((c,h)=>c/l[h])}var lt=Math.PI,Q={root:0,spine:1,chest:2,head:3,upper:4,fore:5,hand:6,fingers:7,tips:8,index:9,indexTip:10,thumb:11,thigh:20,shin:21,foot:22,toe:23,hairBack:28,hairLeft:29,hairRight:30,hairTop:31,skirtFront:32,skirtBack:33,skirtLeft:34,skirtRight:35},Xs=36,Ws=8,gr=4,qs={root:.6,spine:.69,chest:.81,neck:1.055,head:1.308,shoulderX:.146,shoulderY:.962,upper:.205,fore:.19,hipX:.074,hipY:.565,thigh:.25,shin:.232,ankle:.083,toeZ:.078},we=qs,od=i=>{let e=new Float32Array(Xs*3),t=(n,s,r,o=0)=>e.set([s,r,o],n*3);t(Q.root,0,i.root),t(Q.spine,0,i.spine),t(Q.chest,0,i.chest),t(Q.head,0,i.neck);for(let n of[0,1]){let[s,r,o]=[n?-1:1,n*Ws,n*gr],a=i.shoulderY-i.upper-i.fore;t(Q.upper+r,s*i.shoulderX,i.shoulderY),t(Q.fore+r,s*i.shoulderX,i.shoulderY-i.upper),t(Q.hand+r,s*i.shoulderX,a),t(Q.fingers+r,s*(i.shoulderX-.002),a-.068),t(Q.tips+r,s*(i.shoulderX-.002),a-.097),t(Q.index+r,s*(i.shoulderX-.002),a-.068,.027),t(Q.indexTip+r,s*(i.shoulderX-.002),a-.097,.027),t(Q.thumb+r,s*(i.shoulderX-.008),a-.022,.026),t(Q.thigh+o,s*i.hipX,i.hipY),t(Q.shin+o,s*i.hipX,i.hipY-i.thigh),t(Q.foot+o,s*i.hipX,i.ankle),t(Q.toe+o,s*i.hipX,.02,i.toeZ)}return t(Q.hairBack,0,i.head-.02,-.17),t(Q.hairLeft,.19,i.head+.02,-.03),t(Q.hairRight,-.19,i.head+.02,-.03),t(Q.hairTop,0,i.head+.17,-.03),t(Q.skirtFront,0,.66,.1),t(Q.skirtBack,0,.66,-.1),t(Q.skirtLeft,.13,.66,0),t(Q.skirtRight,-.13,.66,0),e},pp=od(qs),Be={skin:0,cloth:1,print:2,hair:3,face:4,hard:5},$t={samakaka:0,rounds:1,waves:2,stripes:3,dots:4,zigzag:5,knit:6,denim:7,number:8},bt={sleek:0,curl:1,braid:2},dn=(i,e,t)=>t<=0?[[i,1]]:t>=1?[[e,1]]:[[i,1-t],[e,t]],kt=([,i])=>{let e=Q;return i<.755?dn(e.root,e.spine,le(.6,.745,i)):i<1?dn(e.spine,e.chest,le(.77,.9,i)):dn(e.chest,e.head,le(1.03,1.12,i))},mp=i=>([,e])=>{let t=i*Ws,n=we.shoulderY-e;return n<we.upper+.06?dn(Q.upper+t,Q.fore+t,le(we.upper-.05,we.upper+.05,n)):dn(Q.fore+t,Q.hand+t,le(we.upper+we.fore-.02,we.upper+we.fore+.018,n))},gp=new Set,tb=[0,1].map(i=>{let e=([,t])=>{let n=i*gr;if(t>we.hipY-.12)return dn(Q.thigh+n,Q.root,le(we.hipY-.01,we.hipY+.06,t));let s=we.hipY-t;return s<we.thigh+.07?dn(Q.thigh+n,Q.shin+n,le(we.thigh-.055,we.thigh+.055,s)):dn(Q.shin+n,Q.foot+n,le(we.hipY-we.ankle-.03,we.hipY-we.ankle+.02,s))};return gp.add(e),e}),ha=i=>tb[i],nb=i=>([,e,t])=>{let n=i*gr;return e>we.ankle+.02?dn(Q.foot+n,Q.shin+n,le(we.ankle+.01,we.ankle+.07,e)):dn(Q.foot+n,Q.toe+n,le(we.toeZ-.025,we.toeZ+.03,t))},Qc=(i,e)=>([t,n,s])=>{let r=le(i,e,n),o=Ft(t,s)||1,[a,l]=[t/o,s/o],c=[[Q.root,1-r]],h=a*a;return c.push([l>0?Q.skirtFront:Q.skirtBack,r*(1-h)],[a>0?Q.skirtLeft:Q.skirtRight,r*h]),c},Jc=[[.48,.1,.09,-.004],[.53,.134,.114,-.008],[.59,.147,.124,-.009],[.65,.143,.119,0],[.72,.135,.113,.008],[.79,.136,.11,.007],[.86,.143,.109,.002],[.92,.144,.104,-.003],[.97,.13,.093,-.008],[1.003,.1,.078,-.01],[1.026,.072,.066,-.009],[1.045,.061,.06,-.006],[1.12,.058,.058,0]];function Ut(i){let e=0;for(;e<Jc.length-2&&i>Jc[e+1][0];)e++;let[t,n]=[Jc[e],Jc[e+1]],s=le(t[0],n[0],i)*.5+yn((i-t[0])/(n[0]-t[0]))*.5;return[Te(t[1],n[1],s),Te(t[2],n[2],s),Te(t[3],n[3],s)]}function bn(i,e,t=.88,n=[!1,!1]){let s=[],r=[],o=a=>Math.sign(a)*_t(a)**t;for(let[a,l,c,h=0,p=0]of i)for(let d=0;d<e;d++){let u=d/e*lt*2;s.push(o(Ve(u))*l+p,a,o(Nt(u))*c+h)}for(let a=0;a+1<i.length;a++)for(let l=0;l<e;l++){let[c,h]=[a*e+l,a*e+(l+1)%e],[p,d]=[c+e,h+e];(i[a+1][0]>=i[a][0]||i[a+1][1]!==i[a][1])&&r.push(c,h,p,h,d,p)}return n.forEach((a,l)=>{if(!a)return;let c=l?i.length-1:0,h=s.length/3;s.push(i[c][4]??0,i[c][0],i[c][3]??0);for(let p=0;p<e;p++){let[d,u]=[c*e+p,c*e+(p+1)%e];r.push(h,...l?[d,u]:[u,d])}}),new Wn(s,r)}var ad=(i,e)=>[...i,...e.flatMap(t=>[t-6e-4,t+6e-4])].sort((t,n)=>t-n);function si(i,e,t,n,s,r=[]){let o=[],a=(l,c)=>{let[h,p,d]=Ut(l);return[l,h+c,p+c,d]};o.push(a(i+.012,t(i,0)-.016),a(i,t(i,0)-.004));for(let l of ad(Array.from({length:s+1},(c,h)=>Te(i+.008,e,h/s)),r.filter(c=>c>i+.01)))o.push(a(l,t(l,(l-i)/(e-i))));return o.push(a(e+.004,t(e,1)-.006),a(e-.012,t(e,1)-.012)),bn(o,n)}function ib(i,e,t,n,s,r,o=0,a=[]){let l=(i?-1:1)*we.shoulderX,c=[],h=(d,u,g=1)=>[we.shoulderY-d,u*g,u,-.002,l];c.push(h(e-.012,n-.012),h(e,n-.004));for(let d of ad(Array.from({length:r+1},(u,g)=>Te(.02,e-.006,g/r)),a).reverse()){let u=d/e,g=Te(t,n,le(0,1,u))+(o&&u>.9?o:0);c.push(h(d,g))}let p=i?-1:1;for(let[d,u,g]of[[-.006,.93,.004],[-.024,.74,.017],[-.036,.42,.034]])c.push([we.shoulderY-d,t*u,t*u*1.02,-.002,l-p*g]);return bn(c,s,1,[!1,!0])}function sb(i,e,t,n,s){let r=(i?-1:1)*we.hipX,o=[],a=(l,c)=>{let[h,p]=es(l),d=le(.38,.53,l);return[l,h+c,Te(h,.112,d)+c,Te(p,-.006,d),r]};o.push(a(e+.014,t(e)-.014),a(e,t(e)-.004));for(let l=0;l<=s;l++){let c=Te(e+.008,.6,l/s);o.push(a(c,t(c)))}return bn(o,n,1,[!1,!0])}var Kc=[[.05,.036,-.006],[.1,.037,-.006],[.16,.044,-.01],[.23,.05,-.008],[.29,.047,.002],[.33,.051,.004],[.42,.061,0],[.52,.071,-.004],[.6,.066,-.006]];function es(i){let e=0;for(;e<Kc.length-2&&i>Kc[e+1][0];)e++;let[t,n]=[Kc[e],Kc[e+1]],s=yn((i-t[0])/(n[0]-t[0]));return[Te(t[1],n[1],s),Te(t[2],n[2],s)]}var st=we.head;function ld(i,e,t,n=0){let s=le(.05,-1,e),r=_n(Pt(0,1-_t(e+.34)/.6),2)*(t>-.2?1:.4),o=1+.13*le(-.15,-.72,e)*(1-le(-.8,-1,e)),a=.216*(1-.1*s*s)*o+.009*r+n,l=(t>0?.206*(1-.04*s)*(1+(o-1)*.7)+.004*r:.212)+n,c=(e>0?.24:.232)+n;return[i*a,st+e*c,t*l]}var He=(i,e,t=0)=>{let[n,s]=[i*lt/180,e*lt/180];return ld(Ve(n)*Nt(s),Ve(s),Nt(n)*Nt(s),t)},pr=[[0,35],[28,34],[50,27],[66,13],[78,2],[92,0],[106,-10],[126,-26],[152,-35],[180,-36]];function $n(i){let e=_t(((i+180)%360+360)%360-180),t=0;for(;t<pr.length-2&&e>pr[t+1][0];)t++;let n=yn((e-pr[t][0])/(pr[t+1][0]-pr[t][0]));return Te(pr[t][1],pr[t+1][1],n*n*(3-2*n))}var Hs=i=>_t(((i+180)%360+360)%360-180),rb={3:i=>Hs(i)<60?$n(i)+2:Te($n(60),-24,le(60,104,Hs(i))),13:i=>Pt($n(i),-8-10*le(110,180,Hs(i)))-1,16:i=>$n(i)-6*le(60,100,Hs(i))},eh=i=>rb[i===4?3:i]??$n;function ob(i){if(!i)return t=>t;let e=eh(i);return([t,n,s])=>{let o=Bt(n-st,Ft(t,s))*180/lt-e(Bt(t,s)*180/lt),a=1-(.018*le(-4,5,o)+.038*le(5,32,o))/.21;return[t*a,st+(n-st)*a,s*a]}}function Pn(i,e,t,n=$n){let s=[0,.035,...Array.from({length:t},(a,l)=>.035+.965*((l+1)/t)**.9)],r=[],o=[];s.forEach((a,l)=>{if(l===s.length-1){r.push(...He(0,90,i(0,1)));return}for(let c=0;c<e;c++){let h=c/e*360,p=i(h,a);r.push(...He(h,Te(n(h),90,a),l===0?-.006:l===1?p*.72:p))}});for(let a=0;a+1<s.length;a++)for(let l=0;l<e;l++){let[c,h]=[a*e+l,a*e+(l+1)%e];a+2===s.length?o.push(c,h,(a+1)*e):o.push(c,h,c+e,h,h+e,c+e)}return new Wn(r,o)}function ab(i,e,t){let{p:n,i:s}=i,r=Array.from({length:i.count},(a,l)=>e([n[l*3],n[l*3+1],n[l*3+2]])),o=new Map;if(i.n)return r;for(let a=0;a<s.length;a+=3){let l=[0,1,2].map(h=>r[s[a+h]][0]),c=Pt(...l);if(!(c-un(...l)<t/2))for(let h=0;h<3;h++){if(c-l[h]<t/2)continue;let p=s[a+h],d=o.get(p);d===void 0&&(d=r.length,o.set(p,d),n.push(n[p*3],n[p*3+1],n[p*3+2]),r.push([r[p][0]+t,r[p][1]])),s[a+h]=d}}if(o.size){let a=i.normals();for(let[l,c]of o)for(let h=0;h<3;h++){let p=a[l*3+h]+a[c*3+h];a[l*3+h]=a[c*3+h]=p}i.n=Array.from(a)}return r}var ih=class{constructor(e,t=1){this.near=e;this.fine=t;this.all=[]}n(e,t=Pt(3,Ms(e*.5))){return this.near?Ms(Te(t,e,this.fine)):t}add(e,t){return this.all.push({shape:e,wear:t}),this}press(e,t,n){for(let{shape:s,wear:r}of this.all.slice(e))r.below||s.each((o,a,l)=>{let c=t([o,a,l]);if(c<=-1)return[o,a,l];let[h,p,d]=[o/.216,(a-st)/.24,l/.21],u=Ft(h,p,d)||1,g=c>=1?n:Te(n,.16,_n((1-c)/2,1.6));return(u-1)*.215<=g?[o,a,l]:ld(h/u,p/u,d/u,g)})}get size(){return this.all.length}shape({chest:e,waist:t,hips:n,limbs:s}){for(let{shape:r,wear:o}of this.all){if(o.bones===Q.head)continue;let a=gp.has(o.bones);r.each((l,c,h)=>{let p=Te(c<.72?Te(n,t,le(.58,.72,c)):Te(t,e,le(.72,.92,c)),1,le(.985,1.045,c));if(o.free){let x=Math.sign(l)*we.shoulderX,m=Te(1,s,le(we.shoulderY-we.upper-we.fore,we.shoulderY-we.upper-we.fore+.08,c));return[x*(1+(e-1)*.55)+(l-x)*m,c,h*m]}if(!a)return[l*p,c,h*p];let d=Math.sign(l)*we.hipX,u=Te(1,s,le(.09,.2,c)),g=le(.42,.56,c);return[Te(d+(l-d)*u,l*p,g),c,h*Te(u,p,g)]})}}done(){let e=this.all.map(({shape:m,wear:f})=>f.uv&&f.turn?ab(m,f.uv,f.turn):null),t=this.all.reduce((m,f)=>m+f.shape.count,0),n=this.all.reduce((m,f)=>m+f.shape.i.length,0),s=up(this.all.filter(m=>!m.wear.free).map(m=>m.shape),this.near?34:18,!1),[r,o,a,l,c,h,p]=[new Float32Array(t*3),new Int8Array(t*4),new Uint8Array(t*4),new Uint8Array(t*4),new Uint8Array(t*4),new Uint8Array(t*4),new Float32Array(t*2)],d=new Uint16Array(n),[u,g]=[0,0];for(let[m,{shape:f,wear:y}]of this.all.entries()){let{p:_,i:b}=f,S=f.normals();r.set(_,u*3);for(let v=0;v<b.length;v++)d[g+v]=b[v]+u;let M=y.open===void 0?dp(f,S,s):null;for(let v=0;v<f.count;v++){let w=[_[v*3],_[v*3+1],_[v*3+2]],E=[S[v*3],S[v*3+1],S[v*3+2]],C=(u+v)*4;o[C]=Ms(E[0]*127),o[C+1]=Ms(E[1]*127),o[C+2]=Ms(E[2]*127);let R=Qu(typeof y.color=="function"?y.color(w,E):y.color);for(let F=0;F<3;F++)a[C+F]=Ms(R[F]*255);a[C+3]=Ms(yn(M?.3+.8*_n(M[v],1.1):y.open??1)*255),l[C]=y.is??Be.skin,l[C+1]=y.of??0;let I=e[m]?.[v]??y.uv?.(w);I&&p.set(I,(u+v)*2);let P=typeof y.bones=="number"?[[y.bones,1]]:y.bones(w),L=255;P.slice(0,4).forEach(([F,H],B)=>{let Y=B===un(3,P.length-1)?L:Ms(yn(H)*255);c[C+B]=F,h[C+B]=Y,L-=Y})}u+=f.count,g+=b.length}let x=new pn;return x.setAttribute("position",new Ct(r,3)),x.setAttribute("normal",new Ct(o,4,!0)),x.setAttribute("color",new Ct(a,4,!0)),x.setAttribute("more",new Ct(l,4,!1)),x.setAttribute("bone",new Ct(c,4,!1)),x.setAttribute("weigh",new Ct(h,4,!0)),x.setAttribute("uv",new Ct(p,2)),x.setIndex(new Ct(d,1)),x}},th=([i,e,t])=>[Bt(i,-t)*.13,e],Xt=lt*2,lb=i=>([e,t,n])=>[Bt(e-(i?-1:1)*we.hipX,n)*.06,t],cb=i=>([e,t,n])=>[Bt(e-(i?-1:1)*we.shoulderX,n)*.05,t];function cd(i){let e=t=>{let[n,s,r]=ys(t),o=un(1,.185/(Ft(s,r)||1));return[yn(n,.26,.95),s*o,r*o]};return{skin:ys(Ar[i.skin]??Ar[2]),hair:ys(Ks[i.hairColor]??Ks[0]),main:e(i.main),other:e(i.other)}}var In=et(.945,.018,88),io=et(.29,.02,280),hb=[void 0,{chest:.93,waist:.88,hips:.91,limbs:.87},{chest:1.08,waist:1.2,hips:1.13,limbs:1.13},{chest:1.14,waist:1.06,hips:1.04,limbs:1.12}];function xr(i,e,t=1,n){let s=new ih(e===1,t),r=cd(i);ub(s,i,r),n||bb(s,i,r,yb(s,i,r)),Mb(s,i,r);let o=hb[i.build??0];return o&&s.shape(o),s.done()}function ub(i,e,t){let n=Q.head,s=t.skin,r=ob(e.wear===17?0:e.hair),o=p=>$e(s,-.05*p,1+.35*p,-8*p);i.add(ht(1,i.n(6,4)).each((p,d,u)=>r(ld(p,d,u))),{color:s,is:Be.face,bones:n,uv:([p,d])=>[p,d-st]});let a=ht([.036,.021,.027],i.n(3,1)).at(0,st-.056,.191),l=a.normals();a.n=Array.from(l,(p,d)=>p*.5+(d%3===2?.55:0)),i.add(a,{color:([,p,d])=>on(s,o(.9),.75*le(st-.05,st-.072,p)+.2*le(.2,.216,d)),bones:n,open:.97});for(let p of[-1,1]){let d=ht([.021,.041,.03],i.n(2,1)).each((u,g,x)=>[u+(Ft(g,x)<.022?-.012*Math.sign(u||1)*(u>0?1:0):0),g,x]);i.add(d.turn(20).size(p,1,1).at(p*.216,st-.018,-.006),{color:([u,g,x])=>Ft(g-st+.018,x)<.02&&_t(u)>.215?o(1.3):o(.25),bones:n})}i.add(bn([1,1.03,1.06,1.1,1.14].map(p=>[p,Ut(p)[0]*.96,Ut(p)[1]*.96,-.006]),i.n(12,7),1),{color:s,bones:kt});let c=i.size,h=e.wear===17;h?mb(i,t):vb(i,e,t,xb(i,e,t),c),fb(i,e,t),db(i,e,t),!h&&e.wear!==14&&pb(i,e,t)}var jc=(i,e,t)=>{let n=Math.asin(yn(e/.232,-1,1));return He(Math.asin(yn(i/(.216*Nt(n)),-1,1))*180/lt,n*180/lt,t)};function db(i,e,t){let n=e.glasses||Rs[e.wear];if(!n)return;let s=n===2,r=s?io:t.main,o=(c,h)=>({color:c,is:Be.hard,of:h,bones:Q.head}),[a,l]=[.086,st-.012];for(let c of[-1,1]){let h=(d,u)=>1+.17*_n(_t(Ve(2*Bt(u,d))),2),p=s?ht([.068,.05,.014],i.n(4,2)).each((d,u,g)=>[d,u*(u>0?.86:1),g-d*d*1.6]):Di(.06,.0085,i.n(20,12),i.n(6,4)).tip(90).each((d,u,g)=>n===3?[d*h(d,u),u*h(d,u)*.8,g-d*d*1.2]:[d,u,g-d*d*1.2]);i.add(p.turn(c*15).at(c*a,l,.217),o(r,s?170:120)),i.add(yt(jt([[c*.142,l+.012,.188],[c*.212,l+.016,.1],[c*.23,l+.013,0],[c*.214,l-.012,-.045],[c*.19,l-.04,-.07]],i.n(6,3)),.0075,i.n(5,4)),o(r,120))}i.add(yt([[-.03,l+.006,.226],[0,l+.014,.23],[.03,l+.006,.226]],.0075,i.n(5,4)),o(r,120))}function fb(i,e,t){let n=e.beard??0;if(!n)return;let s={is:Be.hair,of:bt.curl,bones:Q.head,uv:([x,m])=>[x,m]},r=n===3,o=r?on(t.skin,t.hair,.5):t.hair;if(n!==2)for(let x of[-1,1])i.add(yt(jt([jc(x*.002,-.09,.004),jc(x*.024,-.09,.006),jc(x*.044,-.1,.004),jc(x*.056,-.116,0)],i.n(6,4)),m=>(r?.006:.0105)*Ve(lt*(.3+.62*m)),i.n(7,5),{flat:r?.5:.8}),{...s,color:o});if(n===1)return;let a=n===2,l=a?24:97,c=a?[[0,-47],[14,-47],[24,-60]]:[[0,-45],[15,-44],[27,-31],[48,-22],[72,-9],[97,4]],h=a?[[0,-84],[14,-80],[24,-66]]:[[0,-86],[40,-74],[70,-52],[97,-26]],p=(x,m)=>{let f=0;for(;f<x.length-2&&m>x[f+1][0];)f++;return Te(x[f][1],x[f+1][1],yn((m-x[f][0])/(x[f+1][0]-x[f][0])))},d=[0,0,.03,.005,.017,.034][n],[u,g]=[i.n(a?10:30,a?6:16),i.n(7,4)];i.add(hp((x,m)=>{let f=Te(l,-l,x),y=Te(p(c,_t(f)),p(h,_t(f)),m),_=un(le(0,.22,m),le(0,.22,1-m),le(0,.1,x),le(0,.1,1-x)),b=r?1:Te(.55,1,le(75,15,_t(f)))*(n===5?1+.9*le(.35,.8,m)*le(50,10,_t(f)):1);return He(f,y,Te(-.006,d*b,_))},u,g),{...s,color:o})}function pb(i,e,t){let n={color:et(.84,.14,86),is:Be.hard,of:225,bones:Q.head};for(let s of[-1,1]){let r=[s*.219,st-.056,.004];if(e.earrings===1)i.add(Di(.026,.0055,i.n(16,9),i.n(5,4)).tip(90).turn(90-s*14).at(r[0]+s*.006,r[1]-.022,r[2]),n);else if(e.earrings===2)i.add(ht(.0115,i.n(3,1)).at(r[0]+s*.004,r[1]+.004,r[2]),n);else if(e.earrings===3)for(let[o,a]of[t.main,t.other,t.main].entries())i.add(ht([.011+o*.002,.0095+o*.002,.011+o*.002],i.n(2,1)).at(r[0]+s*(.006+o*.002),r[1]-.006-o*.022,r[2]),{color:a,is:Be.hard,of:120,bones:Q.head})}}function mb(i,e){let t=(a,l=Q.head)=>({color:a,is:Be.cloth,bones:l,uv:([c,h,p])=>[Bt(c,p)*.2,h],turn:Xt*.2}),n=[[0,34],[20,33],[36,26],[48,12],[56,-8],[63,-34],[70,-66]],s=a=>{let l=Hs(a),c=0;for(;c<n.length-2&&l>n[c+1][0];)c++;return Te(n[c][1],n[c+1][1],yn((l-n[c][0])/(n[c+1][0]-n[c][0])))};i.add(Pn(a=>Hs(a)<44?.013:.001,i.n(44,22),i.n(8,4),a=>s(a)+Te(-5,7,le(36,48,Hs(a)))),t(e.other)),i.add(Pn((a,l)=>.021+.012*le(.5,1,l)*le(90,180,Hs(a)),i.n(44,22),i.n(10,5),s),t(e.main));let o=bn([[.93,.176,.142,.008],[.925,.185,.15,.008],[.95,.184,.149,.006],[.985,.168,.138,.004],[1.02,.138,.126,.006],[1.048,.126,.114,.004],[1.075,.133,.11,0],[1.1,.134,.104,-.01],[1.14,.124,.088,-.022]],i.n(30,16),1).each((a,l,c)=>{let h=1+.02*le(1.05,.95,l)*Ve(Bt(a,c)*7+l*40);return[a*h,l-.05*le(1,.92,l)*le(-.05,.12,c),c*h]});i.add(o,t($e(e.main,-.015),a=>dn(Q.chest,Q.head,le(1,1.1,a[1]))))}var gb=new Set([1,2,3,4,14]);function xb(i,e,t){let n=Q.head,s=t.hair,r=fr(e.hair*77+5),o=(m=0)=>$e(s,m),a=m=>({is:Be.hair,of:m}),l=([m,f,y])=>[Bt(m,y)*.2,f],c=i.n(26,14),h=gb.has(e.wear),p=(m,f=bt.curl)=>i.add(Pn(()=>m,c,i.n(7,4)),{color:o(),...a(f),bones:n,uv:l,turn:Xt*.2}),d=(m,f,y)=>_=>dn(n,m,.85*le(0,y,Ft(_[0]-f[0],_[1]-f[1],_[2]-f[2]))),u=m=>([f,y,_])=>{let b=le(m+.02,m-.3,y),S=Ft(f,_)||1,M=yn(f/S*(f/S)*(_>-.03?1.2:.7));return[[n,1-b],[f>0?Q.hairLeft:Q.hairRight,b*M],[Q.hairBack,b*(1-M)]]},g=(m,f,y,_,b,S=.75)=>i.add(yt(jt(m,i.n(6,3)),M=>f*Te(1,S,M),i.n(6,4)),{color:b,...a(y),bones:_,uv:([M,v,w])=>[Bt(M-m[0][0],w-m[0][2])*f,v]}),x=(m,f,y,_)=>{for(let b=0;b<m;b++)i.add(ht(f*(.85+r()*.3),i.n(2,1)).at(...y(b)),{color:o((r()-.5)*.05),...a(bt.curl),bones:_,uv:l,turn:Xt*.2,open:.72+r()*.28})};switch(e.hair){case 0:return{top:0,side:0};case 1:return p(.011),{top:.011,side:.011};case 2:return i.add(Pn((m,f)=>{let y=Te($n(m),90,f),_=le(22,52,y),b=.36/Pt(.35,Ve(y*lt/180))-.24;return .005+_*yn(b,0,.115)},c,i.n(10,5)),{color:([,m])=>on(on(t.skin,s,.55),s,le(st-.02,st+.1,m)),...a(bt.curl),bones:n,uv:l,turn:Xt*.2}),{top:.11,side:.01};case 3:case 4:{let m=e.hair===3?.283:.345,f=[0,st+(e.hair===3?.045:.075),-.045],y=Pn(()=>0,i.n(30,16),i.n(11,6),eh(3)),_=i.n(30,16);return y.each((b,S,M,v)=>{let w=ii(v/_),E=[b-f[0],S-f[1],M-f[2]],C=Ft(...E)||1,R=[E[0]/C,E[1]/C,E[2]/C],I=m*(1+.035*Ve(R[0]*11+1)*Ve(R[1]*12+2)*Ve(R[2]*11)),P=w===0?0:w===1?.3:w===2?.82:1;return[Te(b,f[0]+R[0]*I,P),Te(S,f[1]+R[1]*I*.97,P),Te(M,f[2]+R[2]*I,P)]}),i.add(y,{color:([,b])=>$e(s,Te(-.025,.04,le(st-.05,st+.32,b))),...a(bt.curl),bones:d(Q.hairTop,[0,st,0],.62),uv:l,turn:Xt*.2}),{top:m-.195,side:m-.24}}case 5:{p(.012);for(let m of[-1,1]){let[f,y]=h?[122,-14]:[112,47],_=He(m*f,y,.075),b=He(m*f,y,.012);i.add(Di(.042,.013,i.n(12,7),i.n(5,4)).from(b,_),{color:t.main,is:Be.cloth,bones:n,below:h}),i.add(ht(.098,i.n(5,2)).rough(.016,.05,3).at(..._),{color:([,S])=>$e(s,Te(-.02,.03,le(_[1]-.08,_[1]+.09,S))),...a(bt.curl),bones:d(m>0?Q.hairLeft:Q.hairRight,b,.2),uv:l,turn:Xt*.2,below:h})}return{top:.014,side:.014}}case 6:{p(.011,bt.sleek);let[m,f]=h?[He(180,-18,.01),He(180,-22,.075)]:[He(180,74,.01),He(180,80,.085)];return i.add(Di(.055,.015,i.n(14,8),i.n(6,4)).from(m,f),{color:t.other,is:Be.cloth,bones:n,below:h}),i.add(ht([.128,.112,.124],i.n(6,3)).rough(.02,.06,8).at(f[0],f[1]+.03,f[2]),{color:([,y])=>$e(s,Te(-.02,.035,le(f[1]-.06,f[1]+.14,y))),...a(bt.curl),bones:d(h?Q.hairBack:Q.hairTop,m,.24),uv:l,turn:Xt*.2,below:h}),{top:.02,side:.012}}case 7:{p(.013,bt.braid);let m=i.n(23,11);for(let f=0;f<m;f++){let y=Te(-116,116,f/(m-1))+180,_=$n(y)+14,[b,S]=[He(y,_,.012),He(y,_-26,.028)],M=.33+.05*Ve(f*2.4),v=[S[0]*1.02,b[1]-M*.55,S[2]*1.02-.01],w=[S[0]*.98,b[1]-M,S[2]*.95-.012];g([b,S,v,w],i.near?.0165:.03,bt.braid,u(b[1]),o((r()-.5)*.03)),i.near&&f%3===1&&i.add(ht([.017,.013,.017],2).at(w[0],w[1]-.004,w[2]),{color:f%2?t.main:t.other,is:Be.hard,of:90,bones:u(b[1])})}return{top:.015,side:.03}}case 8:{i.add(Pn((f,y)=>{let[_]=He(f,Te($n(f),90,y)),b=_t(Ve(_/.44*lt*11));return .001+.0135*_n(b,.7)},i.n(56,26),i.n(9,4)),{color:([f])=>on(on(t.skin,s,.45),s,le(.25,.6,_t(Ve(f/.44*lt*11)))),...a(bt.braid),bones:n,uv:([f,y,_])=>[f,Bt(y-st,_)*.22]});for(let f=0;f<i.n(7,4);f++){let y=180+(f-(i.n(7,4)-1)/2)*i.n(15,26),_=He(y,-30,.008);g([_,[_[0]*1.02,_[1]-.07,_[2]-.022],[_[0]*1,_[1]-.14,_[2]-.012]],.014,bt.braid,u(_[1]),s),i.add(ht([.016,.014,.016],i.n(2,1)).at(_[0],_[1]-.146,_[2]-.012),{color:f%2?t.main:t.other,is:Be.hard,of:90,bones:u(_[1])})}return{top:.014,side:.014}}case 9:{p(.013,bt.braid);let m=i.n(24,12);for(let f=0;f<m;f++){let y=f/m*360+7,_=_t((y+180)%360-180)<38,b=_?62:$n(y)+16,[S,M]=[He(y,b,.012),He(y,_?44:b-24,.026)],v=_?He(y,24,.022):[M[0]*1.03,st-.17+.012*Ve(f*3),M[2]*1.03];g([S,M,v],i.near?.017:.03,bt.braid,_?n:u(S[1]),o((r()-.5)*.03)),i.near&&i.add(ht([.018,.014,.018],2).at(...v),{color:[t.main,t.other,In][f%3],is:Be.hard,of:90,bones:_?n:u(S[1])})}return{top:.015,side:.03}}case 10:{p(.008);let m=[[0,80],[0,50],[62,48],[-62,48],[118,50],[-118,50],[180,48],[90,16],[-90,16],[146,12],[-146,12]];h&&m.push([112,-12],[-112,-12],[142,-22],[-142,-22],[180,-22]);for(let[f,y]of m){let[_,b]=[He(f,y,0),He(f,y,.058)],S=yt(Array.from({length:i.n(18,8)},(M,v)=>{let w=v/(i.n(18,8)-1),E=.029*(1-w*.75);return[Nt(w*15)*E,w*.052,Ve(w*15)*E]}),M=>.0155*(1-.3*M),i.n(6,4)).from(_,b);i.add(S,{color:s,...a(bt.braid),bones:n,uv:l,turn:Xt*.2,below:h&&y<0})}return{top:.05,side:.03}}case 11:{p(.02);let m=i.n(40,20);for(let f=0;f<m;f++){let y=1-(f+.5)/m,_=f*137.5%360,b=Te($n(_)+12,88,y),S=He(_,b,.008),M=He(_+8*Ve(f),b-2,.05),v=He(_+12*Ve(f*2),b-17,.05);g([S,M,v],i.near?.0175:.03,bt.braid,d(Q.hairTop,[0,st,0],.6),o((r()-.5)*.05),.85)}return{top:.055,side:.05}}case 12:{p(.02,bt.braid);let m=i.n(17,9);for(let y=0;y<m;y++){let _=Te(-120,120,y/(m-1))+180,b=$n(_)+22,[S,M]=[He(_,b,.012),He(_,b-28,.044)],v=.36+.07*Ve(y*1.9);g([S,M,[M[0]*1.06,S[1]-v*.6,M[2]*1.06-.012],[M[0]*1,S[1]-v,M[2]*.98-.016]],i.near?.0235:.04,bt.curl,u(S[1]),o((r()-.5)*.06),.72)}let f=He(180,48,.055);return i.add(ht([.075,.06,.06],i.n(4,2)).rough(.02,.03,4).at(...f),{color:s,...a(bt.curl),bones:n,uv:l,turn:Xt*.2}),{top:.025,side:.045}}case 13:{if(i.add(Pn((f,y)=>.026+.05*le(.2,.8,y)+.007*Ve(y*26+f*.035),i.n(34,16),i.n(13,6),eh(13)),{color:t.main,is:Be.print,of:$t.samakaka,bones:n,uv:([f,y,_])=>[Bt(f,_)*.23+y*.5,y],turn:Xt*.23}),h||e.wear===8||e.wear===16)return{top:.07,side:.03};let m=He(12,66,.095);i.add(ht([.082,.06,.066],i.n(5,2)).rough(.03,.045,6).at(...m),{color:t.main,is:Be.print,of:$t.samakaka,bones:n,uv:([f,y,_])=>[f+_,y]});for(let f of[-1,1]){let y=yt(jt([[m[0],m[1],m[2]],[m[0]+f*.09,m[1]+.055,m[2]-.01],[m[0]+f*.155,m[1]+.035,m[2]-.02]],i.n(6,3)),_=>.048*Ve(lt*(.18+.72*_)),i.n(7,5),{flat:.42});i.add(y,{color:t.main,is:Be.print,of:$t.samakaka,bones:d(f>0?Q.hairLeft:Q.hairRight,m,.3),uv:([_,b,S])=>[_+S,b]})}return{top:.08,side:.03}}case 14:case 15:{let m=e.hair===14;p(.021,bt.sleek);let[f,y]=[i.n(24,12),i.n(8,4)],_=m?.36:.2,b=[],S=[];for(let R=0;R<=y;R++)for(let I=0;I<=f;I++){let P=Te(76,284,I/f),L=R/y,F=$n(P)+18,B=He(P,F,.022)[1]-(_+(m?.03*Nt((P-180)*lt/180):0))*L,Y=He(P,un(F,Pt(-12,F-60*L)),.026+.018*Ve(lt*L)+.004*Ve(P*.5)),G=m?1-.1*L:1+.05*Ve(lt*L)-.05*L;b.push(Y[0]*G,B,Y[2]*G)}for(let R=0;R<y;R++)for(let I=0;I<f;I++){let P=R*(f+1)+I;S.push(P,P+f+1,P+1,P+1,P+f+1,P+f+2)}let M=new Wn(b,S),v=M.normals(),w=new Wn(b.map((R,I)=>R-v[I]*.016),S.slice()).flip(),E=M.count,C=M.with(w);for(let R=0;R<f;R++){let I=y*(f+1)+R;C.i.push(I,I+E,I+1,I+1,I+E,I+E+1)}for(let R=0;R<y;R++)for(let[I,P]of[[0,1],[f,0]]){let[L,F]=[R*(f+1)+I,(R+1)*(f+1)+I];C.i.push(...P?[L,L+E,F,F,L+E,F+E]:[L,F,L+E,F,F+E,L+E])}if(i.add(C,{color:o(),...a(bt.sleek),bones:u(st+.02),uv:l,turn:Xt*.2}),m)for(let R of[-1,1])i.add(yt(jt([He(R*3,74,.012),He(R*40,50,.022),He(R*70,22,.026),He(R*82,-14,.03),He(R*88,-44,.036)],i.n(9,5)),I=>.046*Ve(lt*(.22+.6*I)),i.n(7,4),{flat:.36}),{color:o(.01),...a(bt.sleek),bones:n,uv:l,turn:Xt*.2});else for(let R=0;R<i.n(9,5);R++){let I=Te(-46,46,R/(i.n(9,5)-1));i.add(yt(jt([He(I*.7,66,.012),He(I,42,.024),He(I*1.08,21,.014)],i.n(5,3)),P=>.04*(1-.3*P),i.n(6,4),{flat:.34}),{color:o(),...a(bt.sleek),bones:n,uv:l,turn:Xt*.2})}return{top:.024,side:.035}}case 16:{let m=Array.from({length:60},(_,b)=>{let S=1-2*(b+.5)/60,M=ca(1-S*S);return[Nt(b*2.399963)*M,S,Ve(b*2.399963)*M]}),f=(_,b)=>{let[S,M]=[_*lt/180,b*lt/180],v=[Ve(S)*Nt(M),Ve(M),Nt(S)*Nt(M)],w=9;for(let E of m)w=un(w,Ft(v[0]-E[0],v[1]-E[1],v[2]-E[2]));return ca(Pt(0,1-_n(w/.29,2)))},y=eh(16);return i.add(Pn((_,b)=>.024+(.03+.052*f(_,Te(y(_),90,b)))*le(0,.12,b),i.n(54,24),i.n(17,8),y),{color:([,_])=>$e(s,Te(-.02,.03,le(st,st+.28,_))),...a(bt.curl),bones:d(Q.hairTop,[0,st,0],.6),uv:l,turn:Xt*.2}),{top:.085,side:.075}}case 17:{i.add(Pn((m,f)=>{let y=Te($n(m),90,f),[_]=He(m,y),b=le(.1,-.12,_);return .012+le(20,60,y)*(.02+.045*b)*(_>.1?.35:1)},i.n(34,16),i.n(10,5)),{color:o(),...a(bt.sleek),bones:n,uv:([m,,f])=>[f,m]});for(let m=0;m<i.n(5,3);m++){let f=m/(i.n(5,3)-1);i.add(yt(jt([He(32-6*f,60-14*f,.018),He(-4-14*f,62-16*f,.05),He(-42-12*f,46-14*f,.034)],i.n(6,3)),y=>.036*Ve(lt*(.2+.68*y)),i.n(6,4),{flat:.55}),{color:o(.012),...a(bt.sleek),bones:n,uv:l,turn:Xt*.2})}return{top:.05,side:.02}}case 18:{p(.016,bt.sleek);let m=He(180,44,.012),f=He(180,46,.06);return i.add(Di(.034,.013,i.n(12,7),i.n(6,4)).from(m,f),{color:t.main,is:Be.cloth,bones:n}),i.add(yt(jt([f,[0,f[1]+.012,f[2]-.07],[0,f[1]-.09,f[2]-.12],[0,f[1]-.24,f[2]-.085],[0,f[1]-.34,f[2]-.05]],i.n(12,6)),y=>.012+.052*_n(Ve(lt*un(1,.12+y*.88)),.8),i.n(9,5)),{color:([,y])=>$e(s,Te(.02,-.02,le(f[1]-.3,f[1],y))),...a(bt.sleek),bones:([,y,_])=>dn(n,Q.hairBack,le(f[2]-0,f[2]-.05,_)*(.55+.45*le(f[1],f[1]-.2,y))),uv:([y,_])=>[y,_]}),{top:.018,side:.018}}default:{i.add(Pn(()=>.005,c,i.n(7,4)),{color:on(t.skin,s,.5),...a(bt.curl),bones:n,uv:l,turn:Xt*.2});let m=i.n(30,14);return x(m,i.near?.05:.07,f=>{let y=ii(f/3)/ii((m-1)/3),_=Te(44,168,y),b=(f%3-1)*.05,S=He(0,_,.052-_t(b)*.35+.02*Ve(lt*y));return[S[0]+b,S[1],S[2]]},d(Q.hairTop,[0,st+.1,0],.45)),{top:.1,side:.008}}}}function vb(i,e,t,n,s){let r=Q.head,o=(h,p=70)=>({color:h,is:Be.hard,of:p,bones:r}),a=h=>({color:h,is:Be.cloth,bones:r,uv:([p,d,u])=>[Bt(p,u)*.2,d],turn:Xt*.2}),l=(h,p)=>{let d=u=>Te(p,h,.5+.5*Nt(u*lt/180));return i.press(s,([u,g,x])=>{let m=Bt(u,x)*180/lt,f=Bt(g-st,Ft(u,x))*180/lt;return yn((f-d(m))/(n.side>.04?17:34)+1,-1,1)},.012),d},c=(h,p,d,u,g=11)=>{i.press(s,([y,_,b])=>1-_t(Bt(_-st,Ft(y,b))*180/lt-h(Bt(y,b)*180/lt))/(p+g*(b>.05?1:.5)),d-.002);let x=i.n(30,16),m=[],f=[];for(let y=0;y<x;y++){let _=y/x*360,[b,S]=[He(_,h(_)-p,d),He(_,h(_)+p,d)],M=Ft(b[0],b[2])||1,v=[b[0]/M,b[2]/M];for(let[w,E]of[[b,-.012],[b,.006],[S,.006],[S,-.012]])m.push(w[0]+v[0]*E,w[1],w[2]+v[1]*E)}for(let y=0;y<x;y++)for(let _=0;_<3;_++){let[b,S]=[y*4+_,(y+1)%x*4+_];f.push(b,S,b+1,S,S+1,b+1)}i.add(new Wn(m,f),u)};switch(e.wear){case 1:case 2:{let h=e.wear===2,p=l(h?22:30,h?14:6);i.add(Pn((x,m)=>.024+.022*le(0,.5,m),i.n(26,14),i.n(7,4),p),a(t.main));let d=Zc(Array.from({length:i.n(18,9)},(x,m)=>{let f=m/(i.n(18,9)-1)*lt-lt/2;return[Ve(f)*.172,Nt(f)*.17]}),.014,.005,[0,.03]).each((x,m,f)=>[x,m-x*x*1.5-f*f*.6,f]),u=He(0,h?24:30,0);d.tip(h?14:9).at(0,u[1]+.012,u[2]-.035),h&&d.turn(180).at(0,-.055,0),i.add(d,a($e(t.main,-.05))),i.add(ht([.018,.012,.018],2).at(0,st+.285,0),a($e(t.main,-.05)));let g=He(0,50,.05);h||i.add(ht([.036,.034,.012],i.n(3,1)).tip(-38).at(g[0],g[1],g[2]),a(t.other));return}case 3:{let h=l(34,26),p=et(.85,.085,86),d=([m,,f])=>$e(p,.03*Ve(Ft(m,f)*260)+.02*Ve(Bt(m,f)*60)-.02);i.add(Pn((m,f)=>.02+.05*le(.1,.9,f)*(1-.35*f),i.n(28,14),i.n(8,4),h),{...a(d)});let u=He(0,30,0)[1]+.004,g=[];for(let[m,f]of[[.19,.012],[.25,.008],[.31,.002],[.355,.012],[.362,.017],[.355,.004],[.31,-.009],[.25,-.004],[.18,-.002]])g.push([u+f,m,m]);let x=bn(g.reverse(),i.n(34,16),1).each((m,f,y)=>[m,f+.02*Ve(Bt(m,y)*2+1)*le(.2,.36,Ft(m,y))-m*m*.1,y]);i.add(x,a(d)),i.add(Di(.2,.015,i.n(28,14),i.n(5,4)).size(1,1.6,.96).at(0,u+.03,0),a(t.main));return}case 4:{let h=l(24,2);i.add(Pn((p,d)=>.024+.05*le(.3,1,d)+.0025*Ve(p*.7),i.n(40,18),i.n(8,4),h),{...a(t.main),is:Be.print,of:$t.knit}),i.add(Pn((p,d)=>.036*(1-le(.16,.24,d))+.003*Ve(p*.7),i.n(40,18),i.n(9,5),h),{...a(t.other),is:Be.print,of:$t.knit}),i.add(ht(.052,i.n(4,2)).rough(.014,.02,5).at(0,st+.33,-.01),{color:t.other,is:Be.hair,of:bt.curl,bones:p=>dn(r,Q.hairTop,.7*le(st+.28,st+.36,p[1]))});return}case 7:{let h=[3,4,11,16,19].includes(e.hair),p=h?un(.075,n.top*.55):Pt(.02,n.top*.8);h&&(i.press(s,([,u,g])=>u>st+.06?1.5-_t(g+.012)/.035:-1,.022+p),i.press(s,([,u,g])=>1.6-Pt(0,Ft(u-st+.015,g+.008)-.05)/.03,.016));let d=Array.from({length:i.n(17,9)},(u,g)=>{let x=Te(6,174,g/(i.n(17,9)-1)),m=He(90,x,(h?.032:.022)+p*Ve(x*lt/180));return[m[0],m[1],-.012]});i.add(yt(d,.015,i.n(6,4),{flat:1.5}),o(t.other,110));for(let u of[-1,1])i.add(ht([.03,.062,.056],i.n(4,2)).at(u*.236,st-.015,-.008),o($e(t.main,-.12),40)),i.add(ht([.024,.048,.044],i.n(4,2)).at(u*.262,st-.015,-.008),o(t.main,120));return}case 8:{let h=et(.84,.14,86),p=n.top>.05?.125:.15,d=st+.24+n.top-(n.top>.05?.03:.055),u=i.n(40,20),g=[],x=[];for(let m=0;m<u;m++){let f=m/u*lt*2,y=.052+.056*_n(_t(Nt(f*6/2)),1.5);for(let[_,b]of[[p,0],[p*1.02,.012],[p*1,.03],[p*1.09,y],[p*1.05,y+.004],[p*.95,.03],[p*.95,0]])g.push(Ve(f)*_,d+b,Nt(f)*_)}for(let m=0;m<u;m++)for(let f=0;f<6;f++){let[y,_]=[m*7+f,(m+1)%u*7+f];x.push(y,_,y+1,_,_+1,y+1)}i.add(new Wn(g,x),o(h,225));for(let m=0;m<6;m++){let f=(m+0)/6*lt*2;i.add(ht(.0145,i.n(2,1)).at(Ve(f)*p*1.1,d+.114,Nt(f)*p*1.1),o(m%2?t.main:t.other,200))}return}case 9:{let h=He(68,24,n.side+.02),p=6;for(let d=0;d<p;d++){let u=d/p*lt*2;i.add(ht([.032,.046,.011],i.n(3,1)).each((g,x,m)=>[g,x+.042,m+x*x*5]).lean(u*180/lt).turn(58).tip(0).at(...h),{color:([g,x,m])=>on($e(t.main,-.04),$e(t.main,.1),le(.01,.07,Ft(g-h[0],x-h[1],m-h[2]))),is:Be.cloth,bones:r,open:.9})}i.add(ht(.024,i.n(3,1)).at(h[0]+.012,h[1],h[2]+.008),{color:et(.84,.15,84),is:Be.cloth,bones:r});return}case 10:{let h=et(.44,.075,50),p=new ih(i.near),d=ht([.105,.14,.05],i.n(5,3)).each((u,g,x)=>[u*(1-.25*le(0,-.14,g)),g,Pt(x,-.012)]);p.add(d,o(([u,g])=>_t(_t(u)-.062)<.012&&g<0&&g>-.06?In:$e(h,g*.35),50)),p.add(yt(jt([[0,.055,.052],[0,0,.07],[0,-.03,.062]],4),u=>.012+.008*u,i.n(6,4)),o(h,60));for(let u of[-1,1])p.add(ht([.03,.014,.012],i.n(3,1)).at(u*.045,.022,.043),o(io,30)),p.add(yt(jt([[u*.016,.062,.048],[u*.05,.07,.044],[u*.084,.05,.026]],4),.009,i.n(5,4)),o($e(h,-.06),60));p.add(ht([.028,.016,.014],i.n(3,1)).at(0,-.075,.04),o(t.main,50));for(let{shape:u,wear:g}of p.all){let x=g.color;if(typeof x=="function"){let m=Array.from({length:u.count},(y,_)=>x([u.p[_*3],u.p[_*3+1],u.p[_*3+2]],[0,0,1])),f=0;g.color=()=>m[f++]}i.add(u.lean(-14).tip(-52).turn(38).at(...He(36,58,n.top*.8+.022)),g)}return}case 11:c(h=>Te(13,32,.5+.5*Nt(h*lt/180)),6,.014,{...a(t.main),is:Be.print,of:$t.zigzag},14);return;case 12:{let[h,p]=[st+.15,.208];for(let d of[-1,1])i.add(Di(.056,.015,i.n(18,10),i.n(6,4)).tip(66).turn(d*18).at(d*.068,h,p),o(t.main,80)),i.add(ht([.054,.054,.014],i.n(4,2)).tip(-24).turn(d*18).at(d*.068,h,p),o(et(.62,.09,215),200));c(d=>Te(16,30,.5+.5*Nt(d*lt/180)),4,.013,o(io,30),24);return}case 13:{let h=n.top*.75,p=Array.from({length:i.n(13,7)},(d,u)=>{let g=Te(6,174,u/(i.n(13,7)-1)),x=He(90,g,.012+h*Ve(g*lt/180));return[x[0],x[1],.03]});i.add(yt(p,.009,i.n(5,4)),a(t.main));for(let d of[-1,1]){let u=He(d*74,50,h+.005),g=(x,m)=>ht([.056*x,.082*x,.026],i.n(4,2)).each((f,y,_)=>[f*(1-le(-.02,.085,y)*.8),y+.05,_+m]);i.add(g(1,0).lean(d*-22).at(u[0],u[1],.03),{...a(t.main),is:Be.hair,of:bt.curl}),i.add(g(.68,.016).lean(d*-22).at(u[0],u[1]+.004,.03),a(et(.8,.08,10)))}return}case 14:{let h=l(28,-14);i.add(Pn((d,u)=>.05+.012*le(0,.6,u),i.n(30,16),i.n(9,5),h),o(([d])=>_t(d)<.035?t.other:t.main,190));let p=Pn(()=>.076,i.n(30,16),4,d=>_t((d+180)%360-180)<70?27:60);p.i=p.i.filter((d,u,g)=>{let x=ii(u/3)*3;return[0,1,2].every(m=>p.p[g[x+m]*3+2]>.06&&p.p[g[x+m]*3+1]<st+.245)}),i.add(p,o(et(.32,.04,250),215));return}case 15:{let h=He(38,60,n.top*.9+.022);for(let p of[-1,1])i.add(ht([.056,.04,.024],i.n(4,2)).each((d,u,g)=>[d+p*.052,u*(.55+.75*le(0,.09,_t(d+p*.052))),g]).lean(-12).turn(26).at(...h),{...a(t.main),is:Be.print,of:$t.dots}),i.add(yt(jt([h,[h[0]+p*.03,h[1]-.05,h[2]+.035],[h[0]+p*.045,h[1]-.1,h[2]+.03]],4),.014,i.n(5,4),{flat:.4}),a(t.main));i.add(ht([.022,.026,.024],i.n(3,1)).at(h[0],h[1],h[2]+.01),a($e(t.main,-.07)));return}case 16:{let h=st+.225+n.top*.92,p=bn([[h-.004,.09,.09],[h,.098,.098],[h+.02,.092,.092],[h+.13,.046,.046],[h+.225,.008,.008]],i.n(18,10),1);i.add(p.at(0,-h,0).lean(-9).at(.02,h,.01),{color:t.main,is:Be.print,of:$t.stripes,bones:r,uv:([d,u])=>[d,u*1.7]});for(let d=0;d<i.n(9,5);d++){let u=d/i.n(9,5)*lt*2;i.add(ht(.023,i.n(2,1)).at(Ve(u)*.096+.02,h+.004+Ve(u)*-.014,Nt(u)*.096+.01),a(t.other))}i.add(ht(.036,i.n(3,1)).rough(.012,.014,3).at(.055,h+.23,.01),{color:t.other,is:Be.hair,of:bt.curl,bones:r})}}}var _b={11:.4,12:.5,13:.46},mr=i=>i.bottom===3||i.bottom===8?.012:0;function yb(i,e,t){let n=e.top===7||e.top===8,s=e.top===6,r=s?$e(nh(t.main),0):t.other,o=e.bottom,[a,l]=[i.n(12,7),i.n(20,11)],c=(u,g,x,m=.668)=>{let f=e.shoes===3?.166:e.shoes===2?.13:0,y=u<.2?Pt(u,f):u,_=y===u?g:b=>un(g(b),Te(.001,.05,le(f+.012,f+.11,b)));i.add(bn([[.47,.03,.05,-.006],[.478,.08,.075,-.006],[.5,.118+_(.5)*.7,.096+_(.5)*.6,-.006],...[.54,.58,.62,m-.012,m].map(b=>{let[S,M,v]=Ut(b),w=_(.56)*.75;return[b,S+w,M+w,v]}),[m+.006,Ut(m)[0]-.004,Ut(m)[1]-.004,Ut(m)[2]]],l,.9,[!0,!1]),{...x,bones:kt,uv:th,turn:Xt*.13});for(let b of[0,1])i.add(sb(b,y,_,a,i.n(9,5)),{...x,bones:ha(b),uv:lb(b),turn:Xt*.06})},h=(u,g,x,m=0,f=.012)=>{let[y,_]=[i.n(m?44:28,m?22:14),i.n(7,4)],b=[],[S,M,v]=Ut(.67),w=_b[e.top],E=I=>w===void 0?1:le(w+.012,w-.075,I),C=(I,P)=>{let L=(.67-I)/(.67-u);if(E(I)<1){let[F,H]=Ut(Pt(.6,I)),B=E(I);return[I,Te(F+.005,S+.018+g*_n(Pt(0,L),.8),B)+P,Te(H+.005,M+.018+g*1.05*_n(Pt(0,L),.8),B)+P,v*(1-L)]}return[I,S+.018+g*_n(L,.8)+P,M+.018+g*1.05*_n(L,.8)+P,v*(1-L)]};b.push(C(u+.02,-.014),C(u,-.004));for(let I=0;I<=_;I++)b.push(C(Te(u+.007,.67,I/_),0));w===void 0&&b.push([.682,S+.021,M+.021,v],[.69,S+.017,M+.017,v],[.688,S+.002,M+.002,v]);let R=bn(b,y,.96).each((I,P,L)=>{let F=le(.66,u,P)*E(P),H=Bt(I,L),B=1+(m?f*6*F*Ve(H*m):.045*F*Ve(H*5+1));return[I*B,P+(m?0:.012*F*Ve(H*3)),L*B]});i.add(R,{...x,bones:Qc(.66,u),uv:([I,P,L])=>[Bt(I,L)*.17,P],turn:Xt*.17}),c(.44,()=>.004,{color:$e(r,-.2),is:Be.cloth})},p=u=>{for(let g of[0,1])i.add(bn([.06,.1,.16,.23,.275,.315,.355,.42,.5].filter(x=>x<=u+.03).map(x=>[x,es(x)[0],es(x)[0],es(x)[1],(g?-1:1)*we.hipX]),a,1),{color:([,x])=>$e(t.skin,.02*le(.36,.31,x)*le(.27,.31,x)),bones:ha(g)})};if(n&&[0,1,3,4,8].includes(o))return c(.44,()=>.004,{color:$e(t.other,-.12),is:Be.cloth}),p(.45),{to:0};let d={color:r,is:Be.cloth};switch(o){case 0:return c(.335,u=>.012+.016*le(.5,.34,u),d),p(.36),{to:0};case 1:return c(.372,u=>.012+.028*le(.52,.37,u),{color:([u,,g])=>_t(g)<.03&&_t(u)>.12&&!s?t.main:r,is:Be.cloth}),p(.4),{to:0};case 2:if(c(.088,u=>.008+.006*le(.3,.1,u),{color:s?r:nh(t.other),is:Be.print,of:$t.denim}),i.near&&e.shoes!==2&&e.shoes!==3)for(let u of[0,1])i.add(Di(.05,.009,14,5).size(1,1.7,1).at((u?-1:1)*we.hipX,.097,-.006),{color:$e(nh(t.other),.12),is:Be.cloth,bones:ha(u)});return{to:.1};case 3:return h(.355,.072,d),p(.45),{to:0};case 4:return h(.17,.03,{color:t.other,is:Be.print,of:$t.rounds}),p(.3),{to:0};case 5:return c(.105,()=>.0035,{color:$e(r,-.03),is:Be.cloth}),{to:.1};case 6:if(c(.092,u=>.016+.022*le(.5,.25,u)-.02*le(.14,.09,u),d),i.near)for(let u of[-1,1])i.add(ht([.018,.045,.04],3).at(u*.146,.375,0),{color:$e(r,-.04),is:Be.cloth,bones:ha(u>0?0:1)});return{to:.1};case 7:return c(.094,u=>.012+.01*le(.5,.25,u)-.012*le(.15,.1,u),{color:([u,g,x])=>g<.52&&_t(x+.004)<.018&&_t(u)>.1?t.main:r,is:Be.cloth}),{to:.1};case 8:return h(.375,.07,d,11,.014),p(.45),{to:0};default:return c(.098,u=>.012+.014*le(.5,.25,u)-.01*le(.14,.09,u),{color:t.other,is:Be.print,of:$t.waves}),{to:.1}}}var nh=i=>on(et(yn(i[0]*.45+.22,.36,.56),.07,255),i,.18);function bb(i,e,t,n){let s=i.n(14,8);for(let r of[0,1]){let o=(r?-1:1)*we.hipX,a=r?-1:1,l=nb(r),c=(g,x=.8,m=[!0,!0])=>bn(g,s,x,m).each((f,y,_)=>[f+a*(_>.03?(_-.03)*.1:0)+o,y,_]),h=()=>{if(i.add(c([[0,.03,.075,.03],[.006,.042,.098,.036],[.026,.045,.098,.034],[.045,.041,.075,.018],[.066,.037,.05,.002],[.092,.036,.04,-.006]],.96,[!0,!1]),{color:([,g])=>$e(t.skin,g<.008?.05:0),bones:l}),i.near)for(let g=0;g<5;g++){let x=g?.0125-g*8e-4:.0185,m=a*(.028-(g?.012+g*.0158:0))*-1;i.add(ht([x,x*.86,x*1.25],2).at(o+m,x*.86,.138-g*g*.0021-g*.002),{color:$e(t.skin,.015),bones:l})}},p=(g,x)=>i.add(bn([.05,.09,.14,.2,.26,.3].filter(m=>m<g).concat(g).map(m=>[m,es(m)[0]+.005,es(m)[0]+.005,es(m)[1],o]).concat([[g+.004,es(g)[0]-.002,es(g)[0]-.002,es(g)[1],o]]),i.n(12,7),1),{color:([,m])=>m>g-.03&&i.near?$e(x,-.05):x,is:Be.cloth,bones:ha(r)}),d=(g,x)=>{if(i.near)for(let m=0;m<3;m++)i.add(yt([[o-.024,g+m*.012-.002,.088-m*.02],[o,g+.007+m*.012,.092-m*.02],[o+.024,g+m*.012-.002,.088-m*.02]],.0055,5),{color:x,is:Be.cloth,bones:l})},u=(g,x,m,f)=>i.add(c([[0,.044,.102,.034],[.004,.053,.114,.036],[.0236,.055,.117,.036],[.0248,.052,.113,.036],[.046,.052,.107,.031],[.065,.048,.086,.014],[.082,.045,.061,-.004],[Pt(.096,g-.012),.045,.052,-.007],[Pt(.102,g),.043,.05,-.007],[Pt(.1,g-.004),.034,.038,-.007]]),{color:([,y,_])=>y<.0242?m:_>.112&&y<.05?f:x,is:Be.cloth,bones:l});switch(e.shoes){case 0:h();break;case 1:n.to||p(.128,In),u(.1,t.main,In,$e(t.main,-.08)),d(.055,In);break;case 2:u(.138,t.other,In,In),d(.058,In);break;case 3:i.add(c([[0,.046,.104,.034],[.006,.055,.12,.036],[.026,.056,.121,.036],[.03,.052,.115,.036],[.055,.052,.103,.026],[.08,.05,.072,.004],[.11,.051,.058,-.004],[.16,.054,.058,-.006],[.178,.056,.06,-.006],[.184,.052,.056,-.006],[.178,.042,.045,-.006]]),{color:([,g])=>g<.028?io:g>.166?$e(et(.5,.08,55),.1):et(.5,.08,55),is:Be.hard,of:36,bones:l});break;case 4:h(),i.add(c([[-.014,.04,.106,.034],[-.011,.05,.12,.038],[.002,.05,.12,.038],[.005,.045,.114,.038]]),{color:([,g])=>g<-.004?t.other:t.main,is:Be.cloth,bones:l});for(let g of[-1,1])i.add(yt(jt([[o+.006*a,.022,.108],[o+g*.026,.05,.07],[o+g*.044,.03,.014]],i.n(6,3)),.0085,i.n(5,4),{flat:.8}),{color:t.other,is:Be.cloth,bones:l});break;case 5:p(.17,In),i.add(c([[0,.042,.1,.034],[.005,.049,.112,.036],[.018,.05,.114,.036],[.022,.047,.11,.036],[.044,.046,.1,.03],[.056,.04,.09,.022],[.054,.03,.07,.01]]),{color:et(.33,.045,35),is:Be.hard,of:120,bones:l}),i.add(yt(jt([[o-.046,.05,.03],[o,.082,.042],[o+.046,.05,.03]],i.n(6,3)),.0095,i.n(5,4),{flat:.6}),{color:et(.33,.045,35),is:Be.hard,of:120,bones:l});break;case 6:h(),i.add(c([[-.012,.04,.1,.034],[-.009,.048,.114,.036],[.003,.048,.114,.036],[.006,.043,.108,.036]]),{color:et(.52,.08,58),is:Be.cloth,bones:l});for(let[g,x,m]of[[.085,.043,.014],[.03,.062,.012]])i.add(yt(jt([[o-.047,.012,g],[o,x,g+.004],[o+.047,.012,g]],i.n(6,3)),m,i.n(5,4),{flat:.5}),{color:et(.46,.08,52),is:Be.cloth,bones:l});break;default:if(p(n.to?.13:.285,t.main),u(.092,$e(t.other,0),io,t.other),d(.052,t.main),i.near)for(let[g,x]of[[-.03,.11],[.03,.11],[-.03,.06],[.03,.06],[-.028,-.05],[.028,-.05]])i.add(ht([.009,.01,.009],1).at(o+g,-.003,x),{color:io,is:Be.hard,of:40,bones:l})}}}function ri(i,e,t){let n=we.upper+we.fore,s=e.skin,r=$e(on(s,et(.8,.07,45),yn(.75-s[0])*1.2+.08),.01);for(let o of[0,1]){let a=o?-1:1,l=a*we.shoulderX,c=[[n+.004,.0275,.0285],[n-.03,.0275,.0295],[n-.08,.0325,.034],[n-.13,.037,.038],[we.upper+.02,.0365,.037],[we.upper-.02,.037,.0375],[we.upper-.07,.041,.042],[.06,.0445,.046],[0,.047,.048],[-.034,.034,.036],[-.046,.014,.015]].filter(([x])=>x>=t-.05).map(([x,m,f])=>[we.shoulderY-x,m,f,0,l]);i.add(bn(c,i.n(10,6),1,[!1,!0]),{color:s,bones:mp(o),free:!0});let h=we.shoulderY-n,p=Q.hand+o*Ws,d=([x,,m])=>{let f=le(.004,-.014,(x-l)*a);return on(s,r,f*(_t(m)<.05?1:.4))};i.add(bn([[h-.082,.009,.03,0,l],[h-.076,.0155,.0385,0,l],[h-.055,.02,.041,0,l],[h-.03,.0215,.037,.001,l],[h-.008,.023,.03,0,l],[h+.012,.025,.0285,0,l]],i.n(12,6),.92,[!0,!1]),{color:d,bones:x=>dn(p,Q.fore+o*Ws,le(h-.004,h+.016,x[1])),free:!0});let u=(x,m,f,y,_)=>{let b=h-.068,S=[[l,b+.012,x],[l,b-m*.34,x*1.06],[l-a*.002,b-m*.7,x*1.09],[l-a*.004,b-m,x*1.08]];i.add(yt(i.near?jt(S,4):S,M=>f*Te(1.02,.86,M),i.n(6,4)),{color:d,bones:([,M])=>M>b-.014?dn(p,y,le(b+.012,b-.008,M)):dn(y,_,le(b-m*.34,b-m*.62,M)),free:!0,open:.93})},g=o*Ws;i.near?(u(.0285,.056,.0117,Q.index+g,Q.indexTip+g),u(.0098,.061,.012,Q.fingers+g,Q.tips+g),u(-.0092,.057,.0116,Q.fingers+g,Q.tips+g),u(-.027,.045,.0106,Q.fingers+g,Q.tips+g)):(u(.024,.056,.0155,Q.index+g,Q.indexTip+g),u(-.013,.056,.0225,Q.fingers+g,Q.tips+g)),i.add(yt([[l-a*.004,h-.022,.024],[l-a*.01,h-.042,.045],[l-a*.012,h-.066,.052]],x=>Te(.0155,.0122,x),i.n(7,4)),{color:d,bones:x=>dn(p,Q.thumb+g,le(.024,.036,x[2])),free:!0,open:.93})}}function fp(i,e,t){let[n,s,r]=Ut(i),o=un(.98,_n(_t(e)/(n+t),1/.88));return _n(1-o*o,.44)*(s+t)+r}function Mb(i,e,t){let[n,s]=[i.n(22,12),i.n(10,6)],r=[0,1],o={bones:kt,uv:th,turn:Xt*.13},a=f=>({color:f,is:Be.cloth}),l=(f,y)=>({color:f,is:Be.print,of:y}),c=[3,4,8].includes(e.bottom)&&![7,8,11,12,13].includes(e.top),h=(f,y=.01)=>_=>(c?le(.692,.79,_):1)*Te(f+y,.006,le(.6,1.02,_))+.004,p=f=>c?Pt(f,.664):f,d=(f,y,_,b,S=0,M)=>{for(let v of r)i.add(ib(v,f,y,_,i.n(12,7),i.n(f>.2?8:4,3),S,M===void 0?[]:[M]),{...b,bones:mp(v),uv:cb(v),turn:Xt*.05,free:!0})},u=(f,y=.0125,_=1.034)=>i.add(Di(.064,y,i.n(20,10),i.n(6,4)).size(1.06,1,.96).tip(6).at(0,_,-.004),{...a(f),bones:kt}),g=(f,y,_,b=0)=>{if(i.near)for(let S of y)i.add(ht([.0085,.0085,.005],1).at(b,S,Ut(S)[1]+Ut(S)[2]+_),{color:f,is:Be.hard,of:90,bones:kt})},x=(f,y,_,b,S,M)=>{i.near&&i.add(ht([b,S,.009],3).each((v,w,E)=>[y+v,_+w,E+fp(_+w,y+v,M-.004)]),{...a(f),bones:kt})},m=(f,y=.042)=>{for(let _ of[-1,1])i.add(yt(jt([[_*.012,1,.083],[_*.052,1.022,.062],[_*.076,1.034,.006],[_*.045,1.042,-.062],[0,1.044,-.071]],i.n(8,4)),b=>y*.42*(1-.3*b),i.n(6,4),{flat:.4}),{...a(f),bones:kt})};switch(e.top){case 0:i.add(si(p(.578),1.03,h(.018),n,s),{...a(t.main),...o}),d(.135,.058,.064,a(t.main)),u($e(t.main,-.05)),ri(i,t,.1);return;case 1:i.add(si(p(.565),1.028,h(.022,.014),n,s),{...l(t.main,$t.samakaka),...o}),d(.15,.06,.071,l(t.main,$t.samakaka)),m($e(t.main,-.04)),g(In,[.66,.74,.82,.9].filter(f=>!c||f>.72),.026),ri(i,t,.12);return;case 2:{let[f,y]=[$e(t.main,-.05),.02];if(i.add(si(p(.572),1.03,_=>h(.026)(_)-.012*le(.62,.575,_),n,s),{...a(t.main),...o}),d(we.upper+we.fore-.012,.062,.043,a(t.main),.004),i.add(yt(jt([[.052,1,.082],[.094,1.035,.03],[.1,1.048,-.05],[0,1.03,-.12],[-.1,1.048,-.05],[-.094,1.035,.03],[-.052,1,.082]],i.n(18,9)),_=>.021+.03*_n(Ve(lt*_),2),i.n(8,5),{flat:.85}),{...a(f),bones:kt}),x(f,0,c?.745:.665,.085,.05,y+.004),i.near)for(let _ of[-1,1])i.add(yt(jt([[_*.03,1,.093],[_*.034,.95,.112],[_*.031,.9,.118]],5),b=>b>.86?.0075:.005,5),{...a(In),bones:kt});ri(i,t,we.upper+we.fore-.06);return}case 3:i.add(si(p(.57),1.03,h(.018),n,s),{...l(t.main,$t.number),...o}),d(.15,.058,.066,a(([,f])=>f<we.shoulderY-.122?t.other:t.main),0,.122),u(t.other,.0135),ri(i,t,.12);return;case 4:i.add(si(p(.578),.955,h(.013),n,s,[.6,.94]),{...a(([,f])=>f<.6||f>.94?$e(t.main,-.05):t.main),...o}),i.add(bn([.93,.97,1,1.02,1.05].map(f=>[f,Ut(f)[0],Ut(f)[1],Ut(f)[2]]),n,.88),{color:t.skin,bones:kt});for(let f of[-1,1])i.add(yt(jt([[f*.075,.935,.108],[f*.082,.985,.075],[f*.084,1.006,0],[f*.08,.98,-.085],[f*.072,.93,-.112]],i.n(9,5)),.0175,i.n(6,4),{flat:.42}),{...a($e(t.main,-.05)),bones:kt});ri(i,t,-.05);return;case 5:i.add(si(p(.575),1.03,h(.014),n,s),{...l(t.main,$t.stripes),...o}),d(we.upper+we.fore-.01,.055,.037,l(t.main,$t.stripes)),u(t.main),ri(i,t,we.upper+we.fore-.06);return;case 6:{i.add(si(p(.6),1.03,h(.012),n,s),{...a(In),...o}),d(.135,.057,.062,a(In)),u($e(In,-.05));let f=nh(t.main);i.add(si(p(.6),.745,()=>.033,n,i.n(4,2)),{...l(f,$t.denim),...o});let y=Zc([[-.1,-.1],[.1,-.1],[.08,.088],[-.08,.088]].flatMap(([_,b],S,M)=>{let[v,w]=M[(S+1)%4];return[.12,.5,.88].map(E=>[Te(_,v,E),Te(b,w,E)])}),.012).tip(-90).each((_,b,S)=>{let M=.805+b;return[_,M,fp(M,_,.026)+S]});i.add(y,{...l(f,$t.denim),bones:kt,uv:([_,b])=>[_,b]}),x($e(f,-.05),0,.81,.046,.036,.031);for(let _ of[-1,1])i.add(yt(jt([[_*.068,.885,.128],[_*.076,.965,.108],[_*.078,1.022,.004],[_*.062,.965,-.107],[_*.04,.85,-.126],[_*.035,.73,-.128]],i.n(14,7)),.0165,i.n(6,4),{flat:.42}),{...l(f,$t.denim),bones:kt}),i.add(ht([.014,.014,.007],i.n(2,1)).at(_*.066,.872,.137),{color:et(.84,.13,85),is:Be.hard,of:220,bones:kt});ri(i,t,.1);return}case 7:case 8:{let f=e.top===8,y=f?l(t.main,$t.rounds):a(t.main),_=f?.29:.335,[b,S]=[i.n(30,15),i.n(13,7)],M=[],v=(R,I)=>{let P=le(.7,_,R),[L,F,H]=Ut(Pt(.6,R)),B=.075*P+.012;return[R,L+B+I,F+B*1.05+I,H*(1-P)]};M.push(v(_+.02,-.014),v(_,-.004));for(let R of ad(Array.from({length:S+1},(I,P)=>Te(_+.007,1.026,P/S)),f?[]:[_+.03]))M.push(v(R,-.004*le(.95,1.026,R)));let w=bn(M,b,.93).each((R,I,P)=>{let L=1+.045*le(.66,_,I)*Ve(Bt(R,P)*6+1);return[R*L,I,P*L]}),E=Qc(.66,_),C=f?null:t.other;if(i.add(w,{...y,color:([,R])=>C&&R<_+.03?C:t.main,bones:R=>R[1]<.66?E(R):kt(R),uv:([R,I,P])=>[Bt(R,P)*.16,I],turn:Xt*.16}),i.add(Di(.149,.013,i.n(26,13),i.n(5,4)).size(.97,1.4,.83).at(0,.715,.008),{...a(t.other),bones:kt}),d(.1,.066,.056,y,.002),!f)for(let R of[-1,1])i.add(ht([.032,.02,.012],i.n(3,1)).at(R*.03,.728,.142),{...a(t.other),bones:kt});u(t.other,.0115),ri(i,t,.06);return}case 9:{i.add(si(p(.6),1,y=>h(.003)(y)-.012*le(.8,.95,y),n,s),{...a(In),...o}),u($e(In,-.05),.009,1.046);let f=si(p(.57),1.02,h(.03,.006),i.n(30,16),s,[.6]);f.i=f.i.filter((y,_,b)=>{let S=ii(_/6)*6,M=[0,1,2,3,4,5].filter(E=>S+E<b.length),v=M.reduce((E,C)=>E+f.p[b[S+C]*3],0)/M.length;return!(M.reduce((E,C)=>E+f.p[b[S+C]*3+2],0)/M.length>.02&&_t(v)<.045)}),i.add(f,{...a(([y,_,b])=>_<.6?t.other:b>.05&&_t(y)<.066?$e(t.main,-.06):t.main),...o});for(let y of[-1,1])i.add(yt(Array.from({length:i.n(9,5)},(_,b)=>{let S=Te(p(.572),1,b/(i.n(9,5)-1));return[y*(i.near?.052:.061),S,Ut(S)[1]+Ut(S)[2]+h(.03,.006)(S)-.006]}),.0095,i.n(5,4)),{...a($e(t.main,-.08)),bones:kt});d(we.upper+we.fore-.012,.064,.044,a(([,y])=>y<we.shoulderY-we.upper-we.fore+.045?t.other:t.main),.003,we.upper+we.fore-.045),i.add(yt(jt([[.05,1,.082],[.075,1.036,.02],[.06,1.05,-.055],[0,1.052,-.08],[-.06,1.05,-.055],[-.075,1.036,.02],[-.05,1,.082]],i.n(14,7)),.019,i.n(6,4),{flat:1.35}),{...a(t.other),bones:kt}),ri(i,t,we.upper+we.fore-.06);return}case 10:i.add(si(p(.582),1.034,f=>h(.03)(f)+.002-.014*le(.625,.585,f),n,s),{...l(t.main,$t.knit),...o}),d(we.upper+we.fore-.006,.066,.046,l(t.main,$t.knit),-.004),u($e(t.main,.04),.02,1.04),ri(i,t,we.upper+we.fore-.06);return;case 11:{let f=et(.955,.012,95),y=.4,[_,b]=[i.n(26,14),i.n(12,6)],S=[],M=(w,E)=>{let C=le(.7,y,w),[R,I,P]=Ut(Pt(.6,w)),L=.022+(.03+mr(e))*C;return[w,R+L+E,I+L+E,P*(1-C)]};S.push(M(y+.02,-.014),M(y,-.004));for(let w=0;w<=b;w++)S.push(M(Te(y+.007,1.026,w/b),-.013*le(.85,1,w/b)));let v=Qc(.66,y);i.add(bn(S,_,.92),{...a(f),bones:w=>w[1]<.66?v(w):kt(w),uv:th,turn:Xt*.13}),d(we.upper+we.fore-.02,.061,.047,a(f)),m(f,.046),g($e(t.main,0),[.56,.64,.72,.8,.88],.028);for(let w of[-1,1])x($e(f,-.03),w*.082,.61,.036,.04,.03);x(t.main,.066,.885,.024,.022,.023),ri(i,t,we.upper+we.fore-.07);return}case 12:{let f={is:Be.hard,of:60},y=i.n(26,14);if(i.add(si(.5,1.03,_=>Te(.05+mr(e),.008,le(.5,1.02,_)),y,s),{color:t.main,...f,...o,bones:_=>_[1]<.62?dn(Q.root,Q.spine,0):kt(_)}),d(we.upper+we.fore-.012,.066,.056,{color:t.main,...f}),i.add(yt(jt([[.05,1,.084],[.096,1.035,.03],[.1,1.048,-.05],[0,1.03,-.125],[-.1,1.048,-.05],[-.096,1.035,.03],[-.05,1,.084]],i.n(18,9)),_=>.022+.034*_n(Ve(lt*_),2),i.n(8,5),{flat:.85}),{color:$e(t.main,-.05),...f,bones:kt}),i.near)for(let _ of[.62,.72,.82,.92])i.add(yt([[-.024,_,Ut(_)[1]+Ut(_)[2]+Te(.05+mr(e),.008,le(.5,1.02,_))+.005],[.024,_,Ut(_)[1]+Ut(_)[2]+Te(.05+mr(e),.008,le(.5,1.02,_))+.005]],.0085,6),{color:t.other,is:Be.hard,of:90,bones:kt});ri(i,t,we.upper+we.fore-.06);return}default:{i.add(si(.46,1.028,_=>Te(.052+mr(e),.008,le(.46,.98,_)),i.n(26,14),i.n(12,6),[.46+.026]),{color:([,_])=>_<.46+.026?t.other:t.main,is:Be.cloth,uv:th,turn:Xt*.13,bones:_=>_[1]<.62?Qc(.66,.46)(_):kt(_)}),d(.24,.066,.086,a(([,_])=>_<we.shoulderY-.215?t.other:t.main),0,.215),u(t.other,.0135);let y=Array.from({length:i.n(9,5)},(_,b)=>{let S=Te(.79,1,b/(i.n(9,5)-1));return[0,S,Ut(S)[1]+Ut(S)[2]+Te(.052+mr(e),.008,le(.46,.98,S))+.002]});if(i.add(yt(y,.022,i.n(6,4),{flat:.32}),{...l(t.other,$t.zigzag),bones:kt,uv:([_,b])=>[_,b]}),i.near)for(let _=0;_<5;_++){let b=.815+_*.042;i.add(Zc(cp(.011,.007,4,2),.006).tip(-90).at(0,b,Ut(b)[1]+Ut(b)[2]+Te(.052+mr(e),.008,le(.46,.98,b))+.01),{...a(t.main),bones:kt})}ri(i,t,.2)}}}var Ni=128,Ss=[.17,.15,.16,.078,.066,.075,.03,.022],{abs:oi,atan2:Sb,cos:vp,floor:_p,hypot:ua,max:rh,min:pa,PI:da,sin:fa}=Math,zt=(i,e=.012)=>pa(1,rh(0,.5-i/e)),vr=i=>i-_p(i),Qt=(i,e,t)=>[i[0]*(1-e)+t[0]*e,i[1]*(1-e)+t[1]*e,i[2]*(1-e)+t[2]*e,i[3]],Ys=[1,0,0],so=[0,1,0],_r=[0,0,1],xp=[0,0,0],sh=[(i,e)=>{let t=[0,0,0,1],n=vr(e*2),s=oi(vr(i*2+_p(e*2)%2*.5)-.5),r=oi(n-.5);if(n>.24){let o=oi((n-.62)/.76),a=s+o;t=Qt(t,zt(a-.47),_r),t=Qt(t,zt(a-.38),Ys),t=Qt(t,zt(a-.25),so),t=Qt(t,zt(a-.16),_r),t=Qt(t,zt(a-.08),Ys)}else{let o=vr(i*8);t=Qt(t,1,_r),t=Qt(t,zt(n-.03-oi(o-.5)*.34,.03),so),t=Qt(t,zt(.2-n+0,.02),Ys)}return Qt(t,r>2?1:0,xp)},(i,e)=>{let t=[0,0,0,1];for(let[n,s,r]of[[.5,.5,.36],[0,0,.27],[1,0,.27],[0,1,.27],[1,1,.27]]){let[o,a]=[i-n,e-s],l=ua(o,a),c=vp(Sb(a,o)*14);t=Qt(t,zt(l-r-.035*c),Ys),t=Qt(t,zt(l-r*.82),_r),t=Qt(t,zt(l-r*.7),so),t=Qt(t,zt(l-r*.52-.016*c),Ys),t=Qt(t,zt(l-r*.24),_r)}for(let[n,s]of[[.5,0],[0,.5],[.5,1],[1,.5]])t=Qt(t,zt(ua(i-n,e-s)-.055),so);return t},(i,e)=>{let t=[0,0,0,1];for(let n of[3,2,1,0,-1]){let s=e*2-n,r=vr(i*2+oi(n)%2*.5)-.5,o=ua(r,s*.94);if(s<-.6||o>.6)continue;let a=zt(o-.575,.03);t=Qt(t,a,_r),t=Qt(t,zt(o-.52,.03),xp),t=Qt(t,zt(oi(o-.36)-.055,.03),Ys),t=Qt(t,zt(oi(o-.21)-.03,.03),so),t=Qt(t,zt(o-.105,.03),Ys)}return t},(i,e)=>[zt(oi(e-.5)-.24,.03),0,0,1],(i,e)=>[rh(zt(ua(i-.25,e-.25)-.13),zt(ua(i-.75,e-.75)-.13)),0,0,1],(i,e)=>{let t=vr(e+oi(vr(i)-.5)*.9),n=[0,0,0,1];return n=Qt(n,zt(oi(t-.3)-.14),Ys),n=Qt(n,zt(oi(t-.3)-.05),_r),Qt(n,zt(oi(t-.76)-.05),so)},(i,e)=>{let t=oi(i-.5)*2,n=vr(e*2-t*.75);return[0,0,0,.62+.5*fa(da*n)*(1-.35*zt(.12-t,.2))*(.55+.45*fa(da*pa(1,t)))]},(i,e)=>[0,0,0,.86+.13*fa((i+e)*da*8)+.05*fa(i*da*16)]],Fi=(i,e,t,n,s,r,o=12)=>Array.from({length:o+1},(a,l)=>{let c=(s+(r-s)*l/o)*da/180;return[i+vp(c)*t,e+fa(c)*n]}),wb=[[Fi(.5,.5,.21,.32,0,360,24)],[[[.36,.7],[.53,.82],[.53,.18]]],[[...Fi(.5,.62,.2,.2,165,-30),[.3,.18],[.71,.18]]],[Fi(.48,.665,.19,.155,150,-80),Fi(.48,.345,.215,.165,85,-155)],[[[.56,.82],[.28,.38],[.75,.38]],[[.6,.55],[.6,.18]]],[[[.68,.82],[.35,.82],[.33,.52],...Fi(.48,.38,.21,.2,130,-150)]],[[[.62,.83],...Fi(.55,.42,.25,.36,130,190,6)],Fi(.5,.37,.2,.19,0,360,20)],[[[.29,.82],[.71,.82],[.44,.18]]],[Fi(.5,.67,.165,.15,0,360,18),Fi(.5,.34,.205,.165,0,360,20)],[Fi(.5,.63,.2,.19,0,360,20),[...Fi(.45,.58,.25,.36,10,-50,6),[.38,.17]]]],Ab=wb.map(i=>i.flatMap(e=>e.slice(1).map(([t,n],s)=>{let[r,o]=e[s],[a,l]=[t-r,n-o];return{ax:r,ay:o,dx:a,dy:l,one:1/(a*a+l*l||1)}})));function Tb(i,e,t){let n=81;for(let{ax:s,ay:r,dx:o,dy:a,one:l}of Ab[i]){let c=e-s,h=t-r,p=pa(1,rh(0,(c*o+h*a)*l)),d=c-o*p,u=h-a*p;n=pa(n,d*d+u*u)}return zt(Math.sqrt(n)-.078,.025)}function yp(){let i=sh.length+10,e=new Uint8Array(Ni*Ni*4*i);for(let n=0;n<i;n++)for(let s=0;s<Ni;s++)for(let r=0;r<Ni;r++){let[o,a]=[(r+.5)/Ni,(s+.5)/Ni],l=n<sh.length?sh[n](o,a):[Tb(n-sh.length,o,a),0,0,1],c=(n*Ni*Ni+s*Ni+r)*4;for(let h=0;h<4;h++)e[c+h]=pa(1,rh(0,l[h]*(h===3?.75:1)))*255}let t=new sr(e,Ni,Ni,i);return t.format=Jt,t.wrapS=t.wrapT=Ns,t.magFilter=Wt,t.minFilter=Hn,t.generateMipmaps=!0,t.needsUpdate=!0,t}function oh(i,e,t=.62){let[n,s]=[i.getAttribute("position"),i.getIndex()],r=i.getAttribute("cut"),o=n.count,a=n.array,l=Uint32Array.from({length:o},(E,C)=>C),c=E=>{for(;l[E]!==E;)E=l[E]=l[l[E]];return E},h=new Map;for(let E=0;E<o;E++){if(r&&r.getW(E)>.5)continue;let C=`${Math.round(a[E*3]*2e3)},${Math.round(a[E*3+1]*2e3)},${Math.round(a[E*3+2]*2e3)}`,R=h.get(C);R===void 0?h.set(C,E):l[c(E)]=c(R)}for(let E=0;E<s.count;E+=3){let C=c(s.getX(E));l[c(s.getX(E+1))]=C,l[c(s.getX(E+2))]=C}let p=new Map;for(let E=0;E<s.count;E+=3){let C=c(s.getX(E)),R=p.get(C);R?R.push(E):p.set(C,[E])}let d=[],u=[],g=[],x=new Map,m=new Map,f=i.getAttribute("normal"),y=E=>f.getY(E)>.25?0:f.getY(E)<-.25?1:2,_=i.getAttribute("uv"),b=(E,C,R)=>C.find(I=>y(I)===y(E)&&(!_||Math.hypot(_.getX(I)-_.getX(E),_.getY(I)-_.getY(E))<Math.min(.17,Math.max(.05,R*2.5)))),S=(E,C,R,I)=>(d.push(E),g.push(C,R,I),d.length-1),M=(E,C,R)=>{let[I,P,L]=[a[C*3]-a[E*3],a[C*3+1]-a[E*3+1],a[C*3+2]-a[E*3+2]],[F,H,B]=[a[R*3]-a[E*3],a[R*3+1]-a[E*3+1],a[R*3+2]-a[E*3+2]];return Math.hypot(P*B-L*H,L*F-I*B,I*H-P*F)},v=0;for(let E of p.values()){let C=s.getX(E[0]);if(r&&r.getW(C)>.5){if(v++%2)continue;let N=new Set;for(let U of E)for(let q=0;q<3;q++)N.add(s.getX(U+q));let[O,z,ee]=[0,0,0];for(let U of N)[O,z,ee]=[O+a[U*3],z+a[U*3+1],ee+a[U*3+2]];[O,z,ee]=[O/N.size,z/N.size,ee/N.size],x.clear();for(let U of N)x.set(U,S(U,O+(a[U*3]-O)*1.38,z+(a[U*3+1]-z)*1.38,ee+(a[U*3+2]-ee)*1.38));for(let U of E)for(let q=0;q<3;q++)u.push(x.get(s.getX(U+q)));continue}let[R,I,P,L,F,H,B]=[0,1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let N of E){R+=M(s.getX(N),s.getX(N+1),s.getX(N+2));for(let O=0;O<3;O++){let z=s.getX(N+O)*3;[I,P,L,F,H,B]=[Math.min(I,a[z]),Math.min(P,a[z+1]),Math.min(L,a[z+2]),Math.max(F,a[z]),Math.max(H,a[z+1]),Math.max(B,a[z+2])]}}if(Math.hypot(F-I,H-P,B-L)<e)continue;let Y=typeof t=="number"?t:t(C),G=null;for(let N=e;N>e/12&&!G;N*=.6){let O=new Map,z=new Map;for(let te of E)for(let ae=0;ae<3;ae++){let ie=s.getX(te+ae);if(z.has(ie))continue;let[xe,Qe,K]=[a[ie*3],a[ie*3+1],a[ie*3+2]],fe=`${Math.floor((xe-I)/N+.25)},${Math.floor((Qe-P)/N+.25)},${Math.floor((K-L)/N+.25)}`;z.set(ie,fe);let ge=O.get(fe);ge?(ge.x+=xe,ge.y+=Qe,ge.z+=K,ge.many++):O.set(fe,{x:xe,y:Qe,z:K,many:1,best:ie,d:1e9,sides:[]})}for(let[te,ae]of z){let ie=O.get(ae),xe=Math.hypot(a[te*3]-ie.x/ie.many,a[te*3+1]-ie.y/ie.many,a[te*3+2]-ie.z/ie.many);xe<ie.d&&([ie.d,ie.best]=[xe,te]),b(te,ie.sides,N)===void 0&&ie.sides.push(te)}let ee=[],U=new Set;m.clear();let q=0;for(let te of E){let ae=[0,1,2].map(Pe=>s.getX(te+Pe)),ie=ae.map(Pe=>O.get(z.get(Pe))),[xe,Qe,K]=ie.map(Pe=>Pe.best);if(xe===Qe||Qe===K||xe===K)continue;let ge=(xe<Qe&&xe<K?[xe,Qe,K]:Qe<K?[Qe,K,xe]:[K,xe,Qe]).join();U.has(ge)||(U.add(ge),q+=M(xe,Qe,K),ie.forEach((Pe,Rt)=>{let gt=b(ae[Rt],Pe.sides,N);ee.push(gt),m.set(gt,Pe.best)}))}q>R*Y&&(G=ee)}G||(m.clear(),G=E.flatMap(N=>[s.getX(N),s.getX(N+1),s.getX(N+2)])),x.clear();for(let N of G){let O=x.get(N),z=(m.get(N)??N)*3;O===void 0&&x.set(N,O=S(N,a[z],a[z+1],a[z+2])),u.push(O)}}let w=new pn;for(let[E,C]of Object.entries(i.attributes)){let R=C.array.constructor,I=E==="position"?new R(g):new R(d.length*C.itemSize);E!=="position"&&d.forEach((P,L)=>I.set(C.array.subarray(P*C.itemSize,(P+1)*C.itemSize),L*C.itemSize)),w.setAttribute(E,new Ct(I,C.itemSize,C.normalized))}return w.setIndex(u),w}var bp=["hx","hy","hz","hp","ht","hr","sp","st","sr","np","nt","nr","lap","lar","lat","lae","lhb","lhw","lfg","lix","lth","las","lsh","rap","rar","rat","rae","rhb","rhw","rfg","rix","rth","ras","rsh","lfx","lfy","lfz","lfp","lkn","rfx","rfy","rfz","rfp","rkn","over","side"],ct=Object.fromEntries(bp.map((i,e)=>[i,e])),ga=bp.length,yr=()=>new Float32Array(ga),tt=(i,e)=>{for(let t in e)i[ct[t]]=e[t]},Eb=(i,e)=>{for(let t in e)i[ct[t]]+=e[t]},Zt=(i,e)=>{for(let t in e)i[ct[`l${t}`]]=i[ct[`r${t}`]]=e[t]},{sin:Le,cos:li,PI:ro,max:nn,min:Mp,abs:ah,floor:lh,pow:hd}=Math,ai=ro*2,rt=(i,e=0,t=1)=>Mp(t,nn(e,i)),ce=(i,e,t)=>i+(e-i)*t,ze=(i,e,t)=>{let n=rt((t-i)/(e-i));return n*n*(3-2*n)},ma=i=>i-lh(i),oo=i=>Le(rt(i)*ro),Cb=i=>i<=0?0:1-Math.exp(-6*i)*li(i*9),ao=.088;function Sp(i,e,t,n=0){let s=1+n*1.6,r=Le(e*1.9*s+t*5),o=ze(-.5,.5,Le(e*.42+t*9))*2-1,a=Le(e*.7+t*3);if(i.fill(0),tt(i,{hx:.02*o,hy:-.014+.003*r-.006*ah(o),hr:.055*o,ht:.05*o,hp:-.03,sp:.05+.022*r,sr:-.075*o,st:-.04*o,np:-.03-.012*r,nr:.03*o+.02*a,lap:.06+.03*a,rap:.04-.03*a,lar:.17+.014*r+.03*nn(0,o),rar:.17+.014*r+.03*nn(0,-o),lae:.34,rae:.3,lat:.18,rat:.18,lsh:.006*r,rsh:.006*r,lfx:ao,rfx:-ao,lfz:.012,rfz:-.012,lkn:.24,rkn:.24}),Zt(i,{fg:.42,ix:.3,th:.2,hb:.08}),n>.02){let l=ze(.15,.8,n),c=yr();c.set(i),tt(c,{hy:-.075,hp:.5,sp:.42+.09*r,np:-.52+.05*r,hx:0,hr:0,sr:0}),Zt(c,{ap:.62,ar:.06,ae:.32,at:.1,fg:.7,ix:.7,hb:.3,sh:.012*r}),lo(i,c,l)}}var lo=(i,e,t,n)=>{if(n)for(let s of n)i[s]+=(e[s]-i[s])*t;else for(let s=0;s<ga;s++)i[s]+=(e[s]-i[s])*t};function wp(i,e,t){let n=Le(e*17);i.fill(0),tt(i,{over:1.42,hy:t?-.42:-.12,np:-.55,sp:t?-.16:-.08,lfx:.1,rfx:-.1,lfy:.05,rfy:.05,lfz:-.05,rfz:-.05,lkn:.2,rkn:.2}),Zt(i,{ap:2.85,ar:.22,ae:.12,at:.1,fg:.05,ix:.05,fp:-.9}),i[ct.lfz]+=.05*n,i[ct.rfz]-=.05*n}function Ap(i,e,t,n,s,r){let o=Le(e*9+t),a=Le(e*11.3+t*2);i.fill(0),tt(i,{over:n,hy:s,side:.22*o*r,hp:.1,sp:.12+.3*r,np:-.1+.4*a*r,nr:.35*o*r,lap:.9+1.1*o*r,rap:.9+1.1*a*r,lar:.75+.35*a*r,rar:.75+.35*o*r,lae:.35+.35*r,rae:.35+.35*r,lfx:.13,rfx:-.13,lfy:.06+.16*r*(.5+.5*o),rfy:.06+.16*r*(.5-.5*o),lfz:.12*r*a,rfz:-.12*r*o,lkn:.4,rkn:.4}),Zt(i,{fg:.2,ix:.2,fp:-.5})}var Tp=["stretch","scratch","tap","hop","look"],Ep=[2.6,2,2.4,1,2.8];function Cp(i,e,t,n){let s=ze(0,.22,t)*(1-ze(.78,1,t)),r=yr();if(r.set(i),e===0){let o=ze(.15,.5,t)*(1-ze(.7,.9,t));tt(r,{hy:.004*o,sp:-.2*o,np:-.35*o,sr:.12*Le(t*9)*o}),Zt(r,{ap:2.95,ar:.1,ae:.5-.4*o,at:.4,fg:.1,as:.16*o,fp:-.3*o,sh:.02*o})}else if(e===1)tt(r,{rap:2.35,rar:.62,rae:2.15+.12*Le(n*19),rat:.5,rfg:.75+.3*Le(n*19),nr:-.16,np:.1,sr:-.05});else if(e===2)tt(r,{rfp:.42*nn(0,Le(n*9)),hx:.03,hr:.08,sr:-.1}),Zt(r,{ap:-.24,ar:.62,ae:1.52,at:-.85,hb:.5,fg:.9});else if(e===3){let o=ma(t*2);tt(r,{hy:-.05*(1-oo(o))+.05*oo(o)}),Zt(r,{fy:.07*oo(o),fp:-.5*oo(o),ar:.45,ap:.3,ae:.8})}else tt(r,{nt:.85*Le(t*ai),st:.2*Le(t*ai),np:-.05}),t>.5&&tt(r,{rap:1.9,rar:.35,rae:1.95,rat:.75,rfg:.1,rhb:.3,rhw:.9});lo(i,r,s)}var xa=i=>i<1.5?ce(1,1.7,rt(i/1.5)):i<2.6?ce(1.7,2.15,(i-1.5)/1.1):ce(2.15,2.62,rt((i-2.6)/3.6))+nn(0,i-6.2)*.12,ud=i=>Mp(.56,.7*i/xa(i));function Rp(i,e,t){let n=ze(1.4,6,t),s=ze(0,1.4,t),r=e*ai,o=ud(t)*xa(t)/nn(t,.01),a=-li((e-o/2)*ai*2),l=li(r-.35);i.fill(0),tt(i,{hy:ce(-.018,-.05,n)+a*ce(.012,.034,n)*s,hx:.016*Le(r)*(1-.6*n)*s,hp:ce(0,.13,n),ht:-.2*l*s,hr:.07*Le(r)*s,sp:ce(.05,.15,n),st:(.2+.2)*l*s*ce(.8,1.15,n),sr:-.075*Le(r)*s,np:ce(-.04,-.16,n)-a*.03,nr:.045*Le(r)*(1-n)*s,lar:ce(.18,.24,n),rar:ce(.18,.24,n),lat:ce(.2,.42,n),rat:ce(.2,.42,n),lap:ce(.04,0,n)-l*ce(.5,.98,n)*s,rap:ce(.04,0,n)+l*ce(.5,.98,n)*s,lae:ce(.42,1.48,n)-l*ce(.16,.3,n),rae:ce(.42,1.48,n)+l*ce(.16,.3,n),lfx:ce(.07,.05,n),rfx:-ce(.07,.05,n),lkn:.08,rkn:.08}),Zt(i,{fg:ce(.45,1.15,n),ix:ce(.35,1.05,n),th:ce(.2,.7,n),hb:.08,sh:.008*n})}function Pp(i,e,t,n,s){let r=ze(.6,5,e),o=ze(-1,-5.5,e),a=ze(-7.5,-11,e),l=1-nn(r,o),c=Le(t*13+n);if(i.fill(0),tt(i,{hp:ce(.06,.2,o)+.08*s-.1*r,sp:.02+.2*l-.12*r,np:-.12*r+.24*o-.05,lfx:.082,rfx:-.082,lfy:.1+.2*l+.05*o-.09*r,rfy:.1+.11*l+.03*o-.1*r,lfz:ce(.1,.18,s)*(1-r*1.4)+.05*o,rfz:ce(-.08,-.2,s)*(1-.3*o)-.05*r,lfp:ce(-.35,.12,o)-.45*r,rfp:ce(-.6,.05,o)-.35*r,lkn:.2,rkn:.2,lap:ce(.95,1.5,r)+.2*o+.12*c*a,rap:ce(.45,2.35,r)+.45*o-.12*c*a,lar:ce(.95,.55,r)+.6*o,rar:ce(1.05,.4,r)+.6*o,lae:ce(.65,.28,r),rae:ce(.75,.22,r),lat:.2,rat:.2}),Zt(i,{fg:ce(.45,.12,nn(r,o)),ix:.15,th:.05,hb:-.2*o}),a>0){let h=t*11;Eb(i,{lap:(1.2*Le(h)-.2)*a,rap:(1.2*Le(h+2.2)-.2)*a,lfz:.12*Le(h*.8)*a,rfz:-.12*Le(h*.8)*a,lfy:.05*li(h*.8)*a,rfy:-.05*li(h*.8)*a})}}function Ip(i,e,t){let n=ze(.25,1.6,t),s=e*ce(.75,1.05,n),r=s*ai;i.fill(0);let o=c=>{let h=ma(s+c);return h<.55?ce(2.95,.15,ze(0,.55,h)):ce(.15,2.95-ai,ze(.55,1,h))},[a,l]=[o(0),o(.5)];tt(i,{over:1.22*n,hy:ce(.03+.03*Le(r),.3+.025*Le(r*2),n),st:.42*Le(r)*n,side:.26*Le(r)*n,sp:ce(.08,-.12,n),np:ce(-.05,-.85,n),lap:ce(.95+.25*Le(r*2),a,n),rap:ce(.95-.25*Le(r*2),l,n),lar:ce(.75+.3*li(r*2),.16,n),rar:ce(.75+.3*li(r*2),.16,n),lae:ce(.55,.3+.7*nn(0,Le(r)),n),rae:ce(.55,.3+.7*nn(0,-Le(r)),n),lfx:.09,rfx:-.09,lfy:ce(.1+.07*Le(r*2),.02,n),rfy:ce(.1-.07*Le(r*2),.02,n),lfz:ce(.1*li(r*2),.11*Le(r*5),n),rfz:ce(-.1*li(r*2),-.11*Le(r*5),n),lfp:-.8,rfp:-.8,lkn:.35,rkn:.35}),Zt(i,{fg:.12,ix:.12,th:.35})}function Lp(i,e){let t=Le(e*ai),[n,s]=[.5+.5*t,.5-.5*t];i.fill(0),tt(i,{hz:.02,hy:-.05,hr:.09*t,hx:.02*t,sr:-.13*t,sp:.04,np:-.3,lap:ce(1.45,2.65,n),rap:ce(1.45,2.65,s),lae:ce(1.35,.42,n),rae:ce(1.35,.42,s),lfx:.1,rfx:-.1,lfy:ce(.04,.26,s),rfy:ce(.04,.26,n),lfz:.17,rfz:.17,lfp:.1,rfp:.1,lkn:.5,rkn:.5}),Zt(i,{ar:.14,at:.12,fg:1.35,ix:1.35,th:.9})}function Dp(i,e,t){let n=Le(e*3.1+t),s=Le(e*4.7+t*2);i.fill(0),tt(i,{hz:.05,hr:.07*n,sr:-.05*n,sp:-.06,np:-.42,lap:2.86,rap:2.86,lae:.16+.05*s,rae:.16-.05*s,lfx:.07,rfx:-.07,lfy:.05+.07*nn(0,s),rfy:.05+.07*nn(0,-s),lfz:.03+.12*s,rfz:.03-.12*s,lfp:-.5,rfp:-.5,lkn:.4,rkn:.4}),Zt(i,{ar:.1,at:.06,fg:1.3,ix:1.3,th:.9})}function dd(i,e,t,n){let s=Le(e*1.5+t);i.fill(0);let r=nn(n,-.36),o=ze(-.3,-.42,n);tt(i,{hp:-.06,sp:.12+.02*s,np:-.05,sr:.03*Le(e*.6+t),lap:.62,rap:.62,lar:.1,rar:.1,lae:.55,rae:.55,lat:.25,rat:.25,lfx:.1,rfx:-.1,lfy:r+.03*o*nn(0,s),rfy:r+.03*o*nn(0,-s),lfz:.32+.09*s*o,rfz:.32-.09*s*o,lfp:-.15*o+.1*s*o,rfp:-.15*o-.1*s*o,lkn:.12,rkn:.12}),Zt(i,{fg:.5,ix:.4,th:.3,hb:.25,hw:.9})}function Np(i,e,t,n,s){dd(i,e,t,n),tt(i,{sp:.16,sr:-.16*s,lap:1.12+.3*s,rap:1.12-.3*s,lae:.62,rae:.62,nt:.35*s}),Zt(i,{ar:.12,at:.12,fg:1.3,ix:1.25,th:.8,hw:.2,hb:0})}function Fp(i,e,t){let n=Le(e*1.6+t*4);i.fill(0),tt(i,{hy:.1+.05*n,sp:.16,np:-.08,lfx:-.1,rfx:.1,lfy:.36+.05*n,rfy:.33+.05*n,lfz:.2,rfz:.24,lfp:-.3,rfp:-.3,lkn:.95,rkn:.95}),Zt(i,{ap:.55,ar:.35,ae:.95,at:.1,fg:.3,hw:.9})}function Up(i,e,t){let n=yr();n.set(i),e==="front"?(tt(n,{sp:i[ct.sp]-.06}),Zt(n,{ap:1.02,ar:.02,ae:.62,at:-.22,fg:.5,ix:.45,th:-.1,hb:.12,hw:-.3})):(tt(n,{np:i[ct.np]-.08}),Zt(n,{ap:2.92,ar:.05,ae:.36,at:-.1,fg:.35,ix:.3,th:-.1,hb:-.75,as:.22,sh:.028})),lo(i,n,t)}var fd={wave:{lasts:2.3,mood:"happy",arms:!0,act(i,e){let t=Le(e*11);tt(i,{rap:2.72,rar:.5+.14*t,rae:.55-.42*t,rat:-.1,rfg:.02,rix:.02,rth:-.25,rhb:-.2*t,ras:.06,rsh:.02,hr:-.05,sr:.12+.03*t,nr:.12,hx:.018})}},cheer:{lasts:2.6,mood:"shout",arms:!1,act(i,e){let t=ma(e*1.95),n=hd(oo(t),.8),s=Le(e*15);tt(i,{hy:-.085*(1-n)+.14*n,sp:-.06-.06*n,np:-.24,hr:.05*Le(e*6),sr:.06*Le(e*6)}),tt(i,{lap:2.75+.18*s,rap:2.75-.18*s,lfy:.17*n,rfy:.17*n,lfz:-.02-.05*n,rfz:-.02-.09*n,lfp:-.65*n,rfp:-.65*n,lfx:ao+.012,rfx:-ao-.012}),Zt(i,{ar:.52,ae:.42-.3*n,at:.1,fg:1.35,ix:1.35,th:.9,as:.14*n,sh:.025})},mouth:i=>.75+.25*Le(i*13)},dance:{lasts:0,mood:"happy",arms:!1,act(i,e,t,n){let s=e*2.12,r=(lh(s/8)+lh(n*7))%4,o=ma(s),a=lh(s),l=a%2?1:-1,c=hd(oo(o),.7),h=ze(0,.32,o)*(1-ze(.68,1,o));if(i.fill(0),Zt(i,{fg:.6,ix:.5,th:.3,kn:.4}),r===0){let p={x:.2,z:.1};tt(i,{hy:-.115+.05*c,hx:-.045*l*h,hp:.2,sp:.18,st:-.42*l*h,sr:.16*l*h,hr:-.1*l*h,np:-.2+.1*c,nt:.3*l*h}),tt(i,l>0?{lfx:ce(.1,p.x,h),lfz:ce(.02,p.z,h),lfy:.05*h,lfp:.35*h,rfx:-.12}:{rfx:-ce(.1,p.x,h),rfz:ce(.02,p.z,h),rfy:.05*h,rfp:.35*h,lfx:.12}),tt(i,{lap:.85+.75*l*h,rap:.85-.75*l*h,lar:.55+.3*c,rar:.55+.3*c,lae:1.35-.6*h,rae:1.35-.6*h})}else if(r===1){let p=s*ro;tt(i,{hy:-.075-.03*li(s*ai),ht:.26*Le(p),st:-.3*Le(p),hx:.04*Le(p),sp:.1,np:-.05-.09*li(s*ai),nr:.1*Le(p),lfx:.125,rfx:-.125}),tt(i,{lkn:.35+.55*nn(0,Le(p)),rkn:.35+.55*nn(0,-Le(p)),lfp:-.35*nn(0,Le(p)),rfp:-.35*nn(0,-Le(p))}),tt(i,{lap:1.15+.4*Le(s*ai),rap:1.15+.4*Le(s*ai+ro),lar:.42,rar:.42,lae:1.5+.35*li(s*ai),rae:1.5+.35*li(s*ai+ro),lat:.5,rat:.5,lfg:1.3,rfg:1.3,lix:1.3,rix:1.3})}else if(r===2){let p=Le(s*ro/2);tt(i,{hx:.07*p,hy:-.045+.035*c,hr:.12*p,sr:-.16*p,st:.12*p,np:-.12,nr:-.08*p,lfx:.12,rfx:-.12,lfy:.045*c*(p<0?1:0),rfy:.045*c*(p>0?1:0),lfp:p<0?-.4*c:0,rfp:p>0?-.4*c:0}),tt(i,{rap:2.7+.2*c,rar:.42,rae:.55-.3*c,rfg:.05,rix:.02,lap:.45,lar:.62,lae:1.35,lat:-.6,lhb:.4,lfg:.8})}else tt(i,{hy:-.055+.028*c,hx:.025*l,hr:.07*l*h,sp:.12+.12*c,st:.34*l*h,np:-.12-.12*c,nt:a%4===3?.55*h:-.1*l,lfx:.115,rfx:-.115,lsh:.045*nn(0,l)*h,rsh:.045*nn(0,-l)*h,lfp:.3*c*(l>0?1:0),rfp:.3*c*(l<0?1:0)}),tt(i,{lap:.5+.35*l*h,rap:.5-.35*l*h,lar:.6,rar:.6,lae:1.5,rae:1.5,lat:.1,rat:.1,lfg:1.2,rfg:1.2,lix:1.2,rix:1.2})},mouth:i=>.25+.2*Le(i*6.6)},clap:{lasts:2.2,mood:"happy",arms:!0,act(i,e){let t=ah(Le(e*10.5));tt(i,{sp:.05,np:-.1,nr:.06*Le(e*5)}),Zt(i,{ap:1.12,ar:ce(-.1,.24,t),ae:1.05,at:ce(.72,.32,t),fg:.08,ix:.06,th:.1,hb:-.08,hw:-.15,sh:.012})}},point:{lasts:1.8,mood:"calm",arms:!0,act(i,e,t){let n=Cb(t*3.4);tt(i,{rap:1.5*n,rar:.04,rae:.7*(1-n)+.03,rat:0,rfg:1.45,rix:0,rth:.75,rhw:1.1,ras:.12*n,st:.22*n,sp:.02,lap:-.12})}},laugh:{lasts:2.6,mood:"happy",arms:!0,act(i,e,t){let n=ah(Le(e*12)),s=ze(.35,.6,t);tt(i,{hy:-.035-.012*n,hp:ce(.26,-.06,s),sp:ce(.36,-.2,s)+.05*n,np:ce(.12,-.42,s)+.05*n,nr:.08*Le(e*4)}),Zt(i,{ap:.62,ar:.1,ae:1.65,at:.75,fg:.6,ix:.5,hb:.3,sh:.02*n})},mouth:i=>.6+.4*ah(Le(i*12))},cry:{lasts:3.4,mood:"sad",arms:!0,act(i,e){let t=hd(nn(0,Le(e*5.2)),3);tt(i,{hy:-.03,sp:.32+.05*t,np:.34-.09*t,nr:.05*Le(e*1.4)}),Zt(i,{ap:1.78,ar:.16,ae:2.18,at:.42,fg:.75,ix:.75,th:.4,hb:.25,hw:.8,sh:.02+.025*t})}},bow:{lasts:1.9,mood:"calm",arms:!1,act(i,e,t){let n=ze(0,.3,t)*(1-ze(.62,.95,t));tt(i,{hy:-.03*n,hz:-.05*n,hp:.62*n,sp:.5*n,np:.18*n,rfz:-.13*n-.012,lfz:.05*n,rfp:-.35*n,lap:ce(.06,-.55,n),lar:ce(.17,.75,n),lae:.3,rap:ce(.05,.75,n),rar:.12,rae:ce(.3,1.85,n),rat:ce(.18,.95,n),rfg:.1,lfg:.1,lix:.1,rix:.1})}},sleep:{lasts:0,mood:"calm",arms:!1,act(i,e){let t=Le(e*1.15),n=ze(0,1,ma(e*.11))*.16;i.fill(0),tt(i,{hy:-.475,hp:-.12,sp:.4+.045*t,np:.42+n,nr:.16,lfx:.085,rfx:-.085,lfz:.25,rfz:.27,lkn:.18,rkn:.18}),Zt(i,{ap:1.18,ar:.14,ae:1,at:.62,fg:.8,ix:.8,hb:.3,sh:.012*t})}},throw:{lasts:.85,mood:"calm",arms:!0,act(i,e,t){let n=ze(0,.3,t)*(1-ze(.32,.46,t)),s=ze(.32,.48,t),r=1-ze(.62,1,t);tt(i,{st:-.62*n+.62*s*r,ht:-.2*n+.2*s*r,sp:-.12*n+.3*s*r,rap:ce(ce(.3,2.5,n),ce(.3,1,r),s),rar:ce(.75,.05,s),rae:ce(ce(.4,1.75,n),.12+.3*(1-r),s),rfg:ce(1.1,.05,s),rix:ce(1,0,s),ras:.16*s*r,lap:.95*n,lar:.45,np:-.08})}},kick:{lasts:.72,mood:"calm",arms:!1,act(i,e,t){let n=ze(0,.24,t)*(1-ze(.26,.42,t)),s=ze(.26,.42,t),r=1-ze(.6,.98,t),o=s*r;tt(i,{hy:-.03-.02*n,hp:.1*n-.22*o,ht:-.22*n+.3*o,st:.3*n-.42*o,sp:.12*n-.05*o,np:.14,rfx:-.07+.03*o,rfz:-.27*n+.4*o,rfy:.17*n+.27*o,rfp:-.95*n-.35*o,rkn:.1,lfz:.02,lap:.75*n-.62*o,lar:.55,rap:-.62*n+.62*o,rar:.5,lae:.45,rae:.45})}},push:{lasts:.7,mood:"calm",arms:!0,act(i,e,t){let n=ze(.12,.34,t)*(1-ze(.6,1,t)),s=ze(0,.12,t)*(1-ze(.12,.3,t));tt(i,{hz:.05*n,sp:.24*n-.08*s,np:-.18*n}),Zt(i,{ap:ce(.8,1.42,n),ar:.05,ae:ce(1.85,.12,n),at:.1,hb:-1.05,hw:1.35,fg:.02,ix:.02,as:.12*n})}}},pd={calm:{open:.93,squint:0,brow:0,tilt:0,round:0,mouth:0,wide:.035,curve:.62,teeth:0,tongue:0,blush:0},happy:{open:.96,squint:.42,brow:.45,tilt:.05,round:.3,mouth:.5,wide:.043,curve:1,teeth:1,tongue:.7,blush:.5},shout:{open:1.04,squint:.12,brow:.9,tilt:0,round:.4,mouth:1,wide:.046,curve:.75,teeth:1,tongue:1,blush:.35},sad:{open:.76,squint:.05,brow:.3,tilt:1,round:-.3,mouth:.05,wide:.027,curve:-1,teeth:0,tongue:0,blush:.1},wow:{open:1.16,squint:0,brow:1.15,tilt:.1,round:.6,mouth:.62,wide:.022,curve:.05,teeth:0,tongue:.45,blush:.15}};var{sin:en,cos:Zn,sqrt:ns,atan2:co,acos:Rb,max:Lt,min:ws,abs:As,floor:Op,hypot:Ts,exp:_i,PI:Es,sign:Bp}=Math,Ui=Es*2,Pb=Es/180;var Ib=new Float64Array(9),iA=new Float64Array(9),St=(i,e,t)=>{if(!t)return i;let[n,s]=[Zn(t),en(t)],[r,o]=[(e+1)%3*3,(e+2)%3*3];for(let a=0;a<3;a++){let[l,c]=[i[r+a],i[o+a]];i[r+a]=l*n+c*s,i[o+a]=c*n-l*s}return i},ts=(i,e,t,n)=>[i[0]*e+i[3]*t+i[6]*n,i[1]*e+i[4]*t+i[7]*n,i[2]*e+i[5]*t+i[8]*n],kp=new Float64Array([1,0,0,0,1,0,0,0,1]),Ln=class{constructor(e=0,t=20,n=.5){this.x=e;this.w=t;this.z=n;this.v=0}go(e,t){let{w:n,z:s}=this,r=n*ns(1-s*s),o=_i(-s*n*t),[a,l]=[Zn(r*t),en(r*t)],c=this.x-e,h=(this.v+s*n*c)/r;return this.x=e+o*(c*a+h*l),this.v=o*((h*r-s*n*c)*a-(c*r+s*n*h)*l),this.x}},zp=()=>({x:0,y:0,z:0,yaw:0,down:!1,from:[0,0,0],step:1,at:[0,0,0],pitch:0}),Vp=[...["lap","rap"].map(i=>[i,25,.58]),...["lar","rar"].map(i=>[i,21,.55]),...["lae","rae"].map(i=>[i,23,.6]),...["lat","rat","lhb","rhb","lhw","rhw"].map(i=>[i,19,.7]),...["lfg","rfg","lix","rix","lth","rth","las","ras","lsh","rsh"].map(i=>[i,24,.85]),...["hx","hy","hz","hp","ht","hr"].map(i=>[i,38,.85]),...["sp","st","sr"].map(i=>[i,27,.68]),...["np","nt","nr"].map(i=>[i,18,.72])],Lb=["hx","hy","hz","hp","ht","hr","lfx","lfy","lfz","lfp","lkn","rfx","rfy","rfz","rfp","rkn","over","side"].map(i=>ct[i]),Db=Array.from({length:ga},(i,e)=>e).filter(i=>!Lb.includes(i)),sA=["lfx","lfy","lfz","lfp","lkn","rfx","rfy","rfz","rfp","rkn"].map(i=>ct[i]),Gp=["ground","air","swim","climb","sit","ride","out","hang","dive","tumble"],Hp={ground:17,air:15,swim:6,climb:9,sit:8,ride:9,out:5,hang:14,dive:16,tumble:22},is=class{constructor(e,t){this.x=new Ln(0,11,.24);this.z=new Ln(0,11,.24);this.x=new Ln(0,e,t),this.z=new Ln(0,e,t)}},ch=class{constructor(e,t,n){this.seed=e;this.face={...pd.calm};this.blink=1;this.look=[0,0];this.talk=0;this.tears=0;this.hands=[0,.8,.2];this.top=[0,1.7,0];this.onStep=null;this.pose=yr();this.want=yr();this.part=yr();this.springs=Vp.map(([,e,t])=>new Ln(0,e,t));this.ways={ground:1,air:0,swim:0,climb:0,sit:0,ride:0,out:0,hang:0,dive:0,tumble:0};this.feet=[zp(),zp()];this.was=[0,0,0];this.yaw=0;this.begun=!1;this.ph=0;this.up=0;this.speed=0;this.lean=new Ln(0,9,.75);this.bank=new Ln(0,9,.75);this.tall=new Ln(1,23,.33);this.dip=new Ln(0,21,.5);this.drop=new Ln(0,24,.95);this.move=null;this.little=null;this.mood="calm";this.tired=0;this.ran=0;this.hold=0;this.holds="front";this.nextBlink=1.4;this.gaze=[0,0,0];this.eyes=[new Ln(0,26,.9),new Ln(0,26,.9)];this.turned=[new Ln(0,10,.85),new Ln(0,10,.85)];this.swings={[Q.hairBack]:new is(10.5,.17),[Q.hairLeft]:new is(12,.17),[Q.hairRight]:new is(12,.17),[Q.hairTop]:new is(19,.16),[Q.skirtFront]:new is(15,.3),[Q.skirtBack]:new is(13.5,.27),[Q.skirtLeft]:new is(14,.28),[Q.skirtRight]:new is(14,.28)};this.headWas=[0,0,0];this.headRan=[0,0,0];this.shake=[0,0,0];this.doing="stand";this.t=0;this.aired=0;this.roll=0;this.stood=NaN;this.shown=[[0,0,0],[0,0,0]];this.pitch=[0,0];this.soles=[[0,0,0],[0,0,0]];this.right=[0,0,0];this.headNow=[0,0,0];this.frames=Object.fromEntries(Array.from({length:Xs},(e,t)=>[t,{m:new Float64Array(9),o:[0,0,0],s:[1,1,1]}]));let s=this.S=n?.bones??qs;this.J=n?od(s):pp,this.leg_=(s.thigh+s.shin)/(qs.thigh+qs.shin),this.high=s.root/qs.root,this.far=s.hipX/qs.hipX,this.stride=n?.stride??1,this.own=Object.entries(n?.pose??{}).map(([r,o])=>[ct[r],o]).filter(([r])=>r!==void 0),this.out=t??new Float32Array(Xs*12),this.rng=Op(e*4294967295)||1,this.wait=5+e*6,this.ph=e}luck(){return this.rng=Math.imul(this.rng,1664525)+1013904223>>>0,this.rng/4294967296}play(e){if(!e){this.move&&(this.move.over=!0);return}this.move={is:e,t:0,k:this.move?.k??0,over:!1},this.little=null,this.wait=6}feel(e){this.mood=e}speak(e){this.talk=e}land(e){let t=rt(ns(Lt(0,e))*.62,.15,1.5);this.tall.v-=5.2*t,this.dip.v-=2.3*t,this.aired=0}update(e,t,n=!0){e=ws(e,.1),this.t+=e;let s=this.t,r=t.size??1,o=t.turn*Pb,a=[t.at.x,t.at.y,t.at.z];this.begun||(this.begun=!0,this.was.splice(0,3,...a),this.yaw=o,this.plant(a,o,t,r));let[l,c]=[a[0]-this.was[0],a[2]-this.was[2]],h=Ts(l,c),p=h>1.6*r||As(a[1]-this.was[1])>4;p&&(h=0,this.plant(a,o,t,r));let d=a[1]-this.was[1];this.was.splice(0,3,...a);let u=o-this.yaw;u-=Math.round(u/Ui)*Ui,p&&(u=0),this.yaw=o;let g=t.doing==="jump"||t.doing==="fall"?"air":t.doing==="swim"||t.doing==="climb"||t.doing==="sit"||t.doing==="ride"||t.doing==="dive"||t.doing==="tumble"||t.doing==="out"||t.doing==="hang"?t.doing:"ground",x=this.doing==="jump"||this.doing==="fall",m=g==="air";if(m&&!x){t.rise>1.5&&(this.tall.v+=2.1+ws(3,t.rise*.22));for(let U of this.feet)U.down=!1}m?this.aired+=e:x&&g==="ground"&&(this.plant(a,o,t,r),this.aired=0),this.doing=t.doing;let f=0,y=this.ways.dive+this.ways.tumble,_=g==="ground"?ce(Hp.ground,6.5,ze(.05,.4,y)):Hp[g];for(let U of Gp){let q=this.ways[U];this.ways[U]=U===g?q+(1-q)*(1-_i(-_*e)):q*_i(-_*e),f+=this.ways[U]}for(let U of Gp)this.ways[U]/=f;let b=Lt(0,t.speed)/r,S=this.speed;this.speed+=(b-this.speed)*(1-_i(-14*e));let M=this.speed;this.ran=rt(this.ran+(M>4.6&&g==="ground"?e/14:-e/5),0,1),this.tired=Lt(this.tired-e/4.5,M>4.6?ze(.55,1,this.ran):0);let{want:v,part:w,ways:E}=this;v.fill(0);let C=U=>{for(let q=0;q<ga;q++)v[q]+=w[q]*U},R=ze(.12,.7,M);E.ground>.003&&(R<1&&(Sp(w,s,this.seed*10,M<.4?this.tired:0),C(E.ground*(1-R))),R>0&&(this.ph=(this.ph+h/r/Lt(.35*this.stride,M/xa(M)*this.stride))%1,Rp(w,this.ph,M),C(E.ground*R))),E.air>.003&&(Pp(w,t.rise,s,this.seed*10,ze(2,5.5,M)),C(E.air)),E.swim>.003&&(Ip(w,s+this.seed*3,M),C(E.swim)),E.climb>.003&&(this.up=(this.up+d/r/.62+10)%1,Lp(w,this.up),C(E.climb));let I=((t.floor??a[1]-9)-a[1])/r,P=rt(u/Lt(e,.004)/2.4,-1,1);if(E.sit>.003&&(dd(w,s,this.seed*10,I),C(E.sit)),E.ride>.003&&(Np(w,s,this.seed*10,I,this.bank.x*3),C(E.ride)),E.hang>.003&&(Dp(w,s,this.seed*10),C(E.hang)),E.dive>.003&&(wp(w,s,I>-.25),C(E.dive)),E.tumble>.003||g==="tumble"){let U=Lt(M,As(t.rise)*.5);g==="tumble"&&U>1.4?this.roll+=(h/r+As(t.rise)*e*.4)/(.4*this.high):this.roll+=(Bp(this.roll||1)*(Es/2)-this.roll)*(1-_i(-9*e)),this.roll-=Math.round(this.roll/Ui)*Ui;let{S:q}=this,te=q.head-q.neck,ae=Lt(.19*this.high+.06,te+.06-(q.head-q.root)*Zn(this.roll)*.97,q.root*.8*Zn(this.roll)),ie=ce(-.1,(ae-q.root)/this.high,ze(-.6,-.1,I));Ap(w,s,this.seed*10,this.roll,ie,ze(1,5,U)),C(E.tumble)}else this.roll=0;E.out>.003&&(Fp(w,s,this.seed*10),C(E.out));for(let[U,q]of this.own)v[U]+=q;let L=g==="ground"&&M<.4,F=this.mood,H=0,B=1-E.ground;if(this.move){let U=this.move,q=fd[U.is];if(U.t+=e,q.lasts&&U.t>q.lasts&&(U.over=!0),!q.arms&&!L&&U.t>.25&&(U.over=!0),U.k=rt(U.k+(U.over?-e/.22:e/.16)),U.over&&U.k<=0)this.move=null;else{let te=ze(0,1,U.k);w.set(v),q.act(w,U.t,q.lasts?rt(U.t/q.lasts):0,this.seed),L||!q.arms?(lo(v,w,te),q.arms||(B=Lt(B,te))):lo(v,w,te,Db),U.over||(F=q.mood),H=(q.mouth?.(U.t)??0)*te}}else if(L&&this.tired<.1&&!t.holds&&n){if(this.wait-=e,this.wait<0&&!this.little&&(this.little={is:Op(this.luck()*Tp.length),t:0}),this.little){let U=this.little;U.t+=e;let q=U.t/Ep[U.is];q>=1?(this.little=null,this.wait=6+this.luck()*9):Cp(v,U.is,q,s),(U.is===3||U.is===2)&&(B=Lt(B,ze(0,.2,q)*(1-ze(.8,1,q))))}}else this.little=null,this.wait=Lt(this.wait,3);let Y=t.holds?1:0;t.holds&&(this.holds=t.holds),this.hold+=(Y-this.hold)*(1-_i(-13*e)),this.hold>.01&&Up(v,this.holds,this.hold);let G=(M-S)/Lt(e,.004),N=this.lean.go(g==="ground"?rt(G*.021,-.3,.28):0,e),O=this.bank.go(g==="ground"||g==="ride"?rt(P*.2*ze(.6,5,M),-.24,.24):0,e);v[ct.sp]+=N*.6,v[ct.hp]+=N*.55,v[ct.st]+=P*.12*R;let{pose:z,springs:ee}=this;z.set(v),Vp.forEach(([U],q)=>{let te=ee[q],ae=ct[U],ie=v[ae]-te.x;As(ie)>Es&&(U==="lap"||U==="rap")&&(te.x+=Bp(ie)*Ui),z[ae]=n?te.go(v[ae],e):te.x=v[ae]}),this.watch(e,t,a,o,r,M,P,n),this.legs(e,t,a,o,r,M,R,B,g),this.solve(e,t,a,o,r,O,g),this.mimic(e,F,H,g,t)}plant(e,t,n,s){this.feet.forEach((r,o)=>{let a=o?-1:1,c=this.speed>1?o?-.1:.12:a*.012;this.setDown(r,[a*ao*this.far,0,c*this.leg_],e,t,n,s),r.step=1})}setDown(e,t,n,s,r,o){let[a,l]=[Zn(s),en(s)];e.x=n[0]+(t[0]*a+t[2]*l)*o,e.z=n[2]+(t[2]*a-t[0]*l)*o,e.y=n[1]+this.slope(r,e.x-n[0],e.z-n[2]),e.yaw=s,e.down=!0,e.at=[t[0],(e.y-n[1])/o,t[2]]}slope(e,t,n){let s=e.slope;return!s||s.y<.3?0:rt(-(s.x*t+s.z*n)/s.y,-.4,.4)}legs(e,t,n,s,r,o,a,l,c){let{pose:h,feet:p}=this,[d,u]=[Zn(s),en(s)],g=(M,v,w)=>{let[E,C]=[(M-n[0])/r,(w-n[2])/r];return[E*d-C*u,(v-n[1])/r,E*u+C*d]},x=isFinite(this.stood)?n[1]-this.stood:0;this.stood=n[1];let m=a>.35,f=ud(o)*this.stride,y=xa(o)/this.stride,_=o/y,b=rt(f*y/Lt(o,.01),.12,.72),S=ze(2.2,5.8,o);p.forEach((M,v)=>{let w=v?-1:1,E=v?"r":"l",C=[h[ct[`${E}fx`]]*this.far,0,h[ct[`${E}fz`]]*this.leg_];if(c==="ground")if(m){let R=(this.ph+(v?.5:0))%1;if(R<b){let I=R/b,P=[C[0],0,f*(.5-I)+.02];M.down||(this.setDown(M,P,n,s,t,r),this.onStep?.(M.x,M.y,M.z,ce(.35,1,S))),M.step=1;let L=g(M.x,M.y,M.z),F=Ts(L[0]-P[0],L[2]-P[2]),H=ze(.1,.34,F)*(1-_i(-16*e));H>0&&(M.x+=((P[0]-L[0])*d+(P[2]-L[2])*u)*r*H,M.z+=((P[2]-L[2])*d-(P[0]-L[0])*u)*r*H);let B=n[1]+this.slope(t,M.x-n[0],M.z-n[2]);M.y+=(B-M.y)*Lt(H,ze(.09,.2,As(B-M.y))),M.at=g(M.x,M.y,M.z),M.pitch=.3*(1-S*.6)*(1-ze(0,.22,I))-ce(.62,.85,S)*ze(.58,1,I)}else{let I=(R-b)/(1-b);M.down&&(M.down=!1,M.from=[...M.at]);let P=ze(0,1,I),L=-(1-b)*_*.9,[F,H]=[I*I,I*I*I],B=(2*H-3*F+1)*M.from[2]+(H-2*F+I)*L+(3*F-2*H)*(f/2+.02)+(H-F)*L,Y=ce(.075,.24,S)*this.leg_*ze(0,.42,I)*(1-ze(.42,1,I))+.02*en(I*Es),[G,N]=[C[0]*d+B*u,B*d-C[0]*u];M.at=[ce(M.from[0],C[0],P),Y+this.slope(t,G*r,N*r)/r,B],M.pitch=ce(-ce(.62,.85,S)-.5*S*en(Es*ws(1,I*1.6)),.3*(1-S*.6),ze(.15,.92,I))}}else{!M.down&&M.step>=1&&(M.from=[...M.at],M.step=0);let R=p[1-v];if(M.down){let L=n[1]+this.slope(t,M.x-n[0],M.z-n[2]);M.y+=x+(L-M.y-x)*(1-_i(-10*e))}let I=g(M.x,M.y,M.z),P=s-M.yaw;if(P-=Math.round(P/Ui)*Ui,M.down&&R.step>=1&&(Ts(I[0]-C[0],I[2]-C[2])>.075||As(P)>.45)&&(M.down=!1,M.step=0,M.from=[...M.at]),M.down)M.at=I,M.pitch*=_i(-12*e);else{M.step=ws(1,M.step+e/.19);let L=ze(0,1,M.step);M.at=[ce(M.from[0],C[0],L),ce(M.from[1],0,L)+.055*en(Es*M.step),ce(M.from[2],C[2],L)],M.pitch=-.4*en(Es*M.step),M.step>=1&&(this.setDown(M,C,n,s,t,r),this.onStep?.(M.x,M.y,M.z,.2))}}else M.down=!1;if(l>.001){let R=ws(1,l),I=[C[0],h[ct[`${E}fy`]]*this.leg_,C[2]];c!=="ground"&&!M.down&&(M.at=M.at.map((L,F)=>L+(I[F]-L)*(1-_i(-18*e))));let P=[ce(M.at[0],I[0],R),ce(M.at[1],I[1]+(c==="ground"?M.at[1]:0),R),ce(M.at[2],I[2],R)];this.shown[v]=P,this.pitch[v]=ce(M.pitch,h[ct[`${E}fp`]],R),c!=="ground"&&(M.pitch=this.pitch[v])}else this.shown[v]=M.at,this.pitch[v]=M.pitch})}feetAt(e){return this.soles[e]}watch(e,t,n,s,r,o,a,l){let{pose:c}=this,[h,p]=[0,0];if(t.eyes){let[m,f,y]=[t.eyes.x-n[0],t.eyes.y-n[1]-1.33*r,t.eyes.z-n[2]],_=co(m,y)-s;_-=Math.round(_/Ui)*Ui;let b=ze(2.5,2,As(_));h=rt(_,-1.25,1.25)*b,p=rt(co(f,Lt(.2,Ts(m,y))),-.8,.8)*b}else{if(this.gaze[2]-=e,this.gaze[2]<0){this.gaze[2]=.7+this.luck()*2.6;let m=o>.6?.18:.55;this.gaze[0]=this.luck()<.4?0:(this.luck()-.5)*2*m,this.gaze[1]=(this.luck()-.55)*.3}h=this.gaze[0]+a*.5*ze(.5,3,o),p=this.gaze[1]}if(!l)return;let d=c[ct.ht]+c[ct.st],[u,g]=[this.turned[0].go(h*.72,e),this.turned[1].go(p*.62,e)],x=this.move&&!fd[this.move.is].arms?.15:1;c[ct.nt]=c[ct.nt]*(1-.8*x)+(u-d*.85)*x,c[ct.np]+=-g*x-(c[ct.sp]+c[ct.hp])*.45,this.look[0]=rt(this.eyes[0].go((h-u)*1.6+h*.15,e),-1,1),this.look[1]=rt(this.eyes[1].go((p-g)*1.8+p*.2,e),-1,1)}solve(e,t,n,s,r,o,a){let{pose:l,shown:c}=this,h=L=>l[ct[L]],p=rt(this.tall.go(1+(a==="air"?rt(As(t.rise)*.011,0,.09):0),e),.62,1.32),d=1/ns(p),u=this.dip.go(0,e),g=this.ways.sit+this.ways.ride,x=ce(0,.115-this.S.root,g),m=0;if(a==="ground")for(let L=0;L<2;L++){let F=c[L],H=(L?-1:1)*this.S.hipX+h("hx"),B=Lt(0,-this.pitch[L])*.085,Y=Ts(F[0]-H,F[2]-h("hz")),G=(this.S.thigh+this.S.shin)*1.045,N=ns(Lt(.02,G*G-Y*Y))+this.S.ankle+B+F[1];m=ws(m,N-this.S.hipY-h("hy")*this.high)}let f=this.drop.go(Lt(m,-.22),e),y=[en(o)*.55,0,0],_=[h("hx")+y[0],this.S.root+x+h("hy")*this.high+f+rt(u,-.2,.05),h("hz")],b=this.frames,S=b[Q.root];S.m.set(kp),St(S.m,1,h("ht")),St(S.m,0,h("over")+h("hp")),St(S.m,2,o*-1+h("hr")+h("side")),S.o=_;let M=(L,F,H,B=[0,0,0])=>{let Y=b[L],G=b[F],N=z=>this.J[L*3+z]-this.J[F*3+z]+B[z],O=ts(G.m,N(0),N(1),N(2));return Y.o=[G.o[0]+O[0],G.o[1]+O[1],G.o[2]+O[2]],Y.m.set(G.m),H(Y.m),Y};M(Q.spine,Q.root,L=>{St(L,1,h("st")*.4),St(L,0,h("sp")*.5),St(L,2,h("sr")*.5)}),M(Q.chest,Q.spine,L=>{St(L,1,h("st")*.6),St(L,0,h("sp")*.5),St(L,2,h("sr")*.5)});let v=M(Q.head,Q.chest,L=>{St(L,1,h("nt")),St(L,0,h("np")),St(L,2,h("nr"))});for(let L of[0,1]){let[F,H]=[L?"r":"l",L?-1:1],B=L*Ws,Y=z=>l[ct[`${F}${z}`]],G=1+rt(Y("as"),-.2,.5),N=M(Q.upper+B,Q.chest,z=>{St(z,0,-Y("ap")),St(z,2,H*Y("ar")),St(z,1,-H*Y("at"))},[0,Y("sh")+.022*ze(1.6,3,Y("ap"))*(1-As(Zn(Y("ar")))*.2),0]);N.s=[1/ns(G),G,1/ns(G)];let O=M(Q.fore+B,Q.upper+B,z=>St(z,0,-rt(Y("ae"),-.05,2.5)),[0,-this.S.upper*(G-1),0]);O.s=N.s,M(Q.hand+B,Q.fore+B,z=>{St(z,1,-H*Y("hw")),St(z,2,-H*Y("hb"))},[0,-this.S.fore*(G-1),0]);for(let[z,ee,U]of[[Q.fingers,Q.tips,"fg"],[Q.index,Q.indexTip,"ix"]])M(z+B,Q.hand+B,q=>St(q,2,-H*Y(U)*.95)),M(ee+B,z+B,q=>St(q,2,-H*Y(U)*1.1));M(Q.thumb+B,Q.hand+B,z=>{St(z,0,.35*Y("th")),St(z,2,-H*Y("th")*.8)})}for(let L of[0,1])this.leg(L,h(L?"rkn":"lkn"),t,s);this.sway(e,t,s,n,r);let[w,E]=[Zn(s)*r,en(s)*r],{out:C}=this;for(let L=0;L<Xs;L++){let{m:F,o:H,s:B}=b[L],[Y,G,N]=[this.J[L*3],this.J[L*3+1],this.J[L*3+2]],O=q=>{let[te,ae,ie]=[F[q]*B[0],F[3+q]*B[1],F[6+q]*B[2]];return[te,ae,ie,H[q]-te*Y-ae*G-ie*N]},[z,ee,U]=[O(0),O(1),O(2)];for(let q=0;q<4;q++){let[te,ae,ie]=[z[q]*d,ee[q]*p,U[q]*d];C[L*12+q]=te*w+ie*E+(q===3?n[0]:0),C[L*12+4+q]=ae*r+(q===3?n[1]:0),C[L*12+8+q]=ie*w-te*E+(q===3?n[2]:0)}}let R=(L,F,H,B)=>{let Y=b[L],G=ts(Y.m,F,H,B),[N,O,z]=[(Y.o[0]+G[0])*d,(Y.o[1]+G[1])*p,(Y.o[2]+G[2])*d];return[n[0]+N*w+z*E,n[1]+O*r,n[2]+z*w-N*E]},[I,P]=[R(Q.hand,0,-.06,0),R(Q.hand+Ws,0,-.06,0)];this.hands.splice(0,3,(I[0]+P[0])/2,(I[1]+P[1])/2,(I[2]+P[2])/2),this.right.splice(0,3,...P),this.top.splice(0,3,...R(Q.head,0,.62,0)),this.headNow.splice(0,3,...R(Q.head,0,.26,0));for(let L of[0,1])this.soles[L].splice(0,3,...R(Q.foot+L*gr,0,-this.S.ankle,.04))}leg(e,t,n,s){let r=this.frames,o=e*gr,a=e?-1:1,l=r[Q.root],c=ts(l.m,a*this.S.hipX,this.S.hipY-this.S.root,0),h=[l.o[0]+c[0],l.o[1]+c[1],l.o[2]+c[2]],p=this.shown[e],d=this.pitch[e],u=this.frames[Q.foot+o];u.m.set(kp);let g=ws(1,this.ways.swim+this.ways.dive+this.ways.tumble);if(g>.01&&St(u.m,0,(this.pose[ct.over]+this.pose[ct.hp])*g),St(u.m,1,a*.16+(this.feet[e].down?rt(this.turnOf(e,s),-.7,.7):0)),n.slope&&n.slope.y>.3&&this.ways.ground>.5){let[ee,U]=[Zn(s),en(s)],[q,te]=[n.slope.x*ee-n.slope.z*U,n.slope.x*U+n.slope.z*ee],ae=this.feet[e].down?1:.5;St(u.m,0,co(te,n.slope.y)*ae),St(u.m,2,-co(q,n.slope.y)*ae)}let x=Ib;x.set(u.m),St(u.m,0,-d);let m=d<0?this.S.toeZ+.012:-.045,f=ts(x,0,0,m),y=ts(u.m,0,this.S.ankle,-m),_=[p[0]+f[0]+y[0],p[1]+f[1]+y[1],p[2]+f[2]+y[2]];if(g>.01){let ee=ts(l.m,p[0],p[1]-this.S.root+this.S.ankle,p[2]);_=[ce(_[0],l.o[0]+ee[0],g),ce(_[1],l.o[1]+ee[1],g),ce(_[2],l.o[2]+ee[2],g)]}let b=[_[0]-h[0],_[1]-h[1],_[2]-h[2]],S=Ts(...b)||1e-4,M=this.S.thigh+this.S.shin,v=rt(S/(M*.998),1,1.12),w=M*.998*v;S>w&&(b=[b[0]*w/S,b[1]*w/S,b[2]*w/S],_=[h[0]+b[0],h[1]+b[1],h[2]+b[2]],S=w);let E=Lt(S,.12),[C,R]=[this.S.thigh*v,this.S.shin*v],I=Rb(rt((C*C+E*E-R*R)/(2*C*E),-1,1)),P=[b[0]/S,b[1]/S,b[2]/S],L=ts(l.m,en(a*t),0,Zn(a*t)),F=[L[0],L[1]+.25*Lt(0,P[2]),L[2]],H=F[0]*P[0]+F[1]*P[1]+F[2]*P[2],B=[F[0]-P[0]*H,F[1]-P[1]*H,F[2]-P[2]*H],Y=Ts(...B)||1;B=[B[0]/Y,B[1]/Y,B[2]/Y];let G=[h[0]+(P[0]*Zn(I)+B[0]*en(I))*C,h[1]+(P[1]*Zn(I)+B[1]*en(I))*C,h[2]+(P[2]*Zn(I)+B[2]*en(I))*C],N=(ee,U,q)=>{let te=[U[0]-q[0],U[1]-q[1],U[2]-q[2]],ae=Ts(...te)||1;te[0]/=ae,te[1]/=ae,te[2]/=ae;let ie=B[0]*te[0]+B[1]*te[1]+B[2]*te[2],xe=[B[0]-te[0]*ie,B[1]-te[1]*ie,B[2]-te[2]*ie],Qe=Ts(...xe)||1;xe=[xe[0]/Qe,xe[1]/Qe,xe[2]/Qe],ee.m.set([te[1]*xe[2]-te[2]*xe[1],te[2]*xe[0]-te[0]*xe[2],te[0]*xe[1]-te[1]*xe[0],...te,...xe]),ee.o=U,ee.s=[1/ns(v),v,1/ns(v)]};N(r[Q.thigh+o],h,G),N(r[Q.shin+o],G,_),u.o=_;let O=r[Q.toe+o],z=ts(u.m,0,.02-this.S.ankle,this.S.toeZ);O.o=[_[0]+z[0],_[1]+z[1],_[2]+z[2]],O.m.set(u.m),St(O.m,0,d<0?Lt(d,-.95)*(this.feet[e].down||this.ways.ground<.5?.95:.5):0)}turnOf(e,t){let n=this.feet[e].yaw-t;return n-Math.round(n/Ui)*Ui}sway(e,t,n,s,r){let o=this.frames,{shake:a,headWas:l,headRan:c,swings:h,pose:p}=this,d=o[Q.head],[u,g]=[Zn(n),en(n)],x=[s[0]/r+d.o[0]*u+d.o[2]*g,s[1]/r+d.o[1],s[2]/r+d.o[2]*u-d.o[0]*g],m=Lt(e,.008),f=[0,1,2].map(F=>rt((x[F]-l[F])/m,-14,14));for(let F=0;F<3;F++){let H=rt((f[F]-c[F])/m,-60,60);a[F]+=(H-a[F])*(1-_i(-20*e)),c[F]=f[F],l[F]=x[F]}let y=.55,[_,b,S]=[a[0]*u-a[2]*g+(f[0]*u-f[2]*g)*y,a[1]+f[1]*.75,a[0]*g+a[2]*u+(f[0]*g+f[2]*u)*y],M=p[ct.np]+p[ct.sp]+p[ct.hp]+p[ct.over],v=p[ct.nr]+p[ct.sr]+p[ct.hr],w=en(this.t*1.7+this.seed*9)*.025;for(let F of[Q.hairBack,Q.hairLeft,Q.hairRight,Q.hairTop]){let H=h[F],B=F===Q.hairTop,Y=B?.007:.036,G=H.x.go(B?-S*Y:rt(S*Y-M*.75,F===Q.hairBack?-.35:-.9,1.25)+w,e),N=B?0:rt(-b*.016,0,.9),O=H.z.go(B?_*Y:rt(-_*Y*.8-v*.7,-.8,.8)+(F===Q.hairLeft?N:F===Q.hairRight?-N:0),e),z=o[F],ee=ts(d.m,this.J[F*3],this.J[F*3+1]-this.S.neck,this.J[F*3+2]);if(z.o=[d.o[0]+ee[0],d.o[1]+ee[1],d.o[2]+ee[2]],z.m.set(d.m),St(z.m,0,G+(F===Q.hairBack?N:0)),St(z.m,2,O),B){let U=rt(1+H.x.v*.01-b*.0016,.86,1.16);z.s=[1/ns(U),U,1/ns(U)]}}let E=o[Q.root],C=F=>{let H=o[Q.thigh+F*gr].m;return[co(-H[5],Lt(.05,H[4])),co(-H[3],Lt(.05,H[4]))]},[R,I]=[C(0),C(1)],P=p[ct.hp]+p[ct.over],L=rt(-b*.018,-.05,.75);for(let[F,H,B]of[[Q.skirtFront,-Lt(.02,Lt(R[0],I[0])*.86+P*.4)-L*.8,0],[Q.skirtBack,Lt(.02,-ws(R[0],I[0])*.8-P*.2)+L*.8+rt(S*.012,0,.35),0],[Q.skirtLeft,-((R[0]+I[0])/2)*.35+rt(S*.01,-.2,.3),Lt(0,R[1])*.7+L*.8-rt(_*.01,-.2,.2)],[Q.skirtRight,-((R[0]+I[0])/2)*.35+rt(S*.01,-.2,.3),ws(0,I[1])*.7-L*.8-rt(_*.01,-.2,.2)]]){let Y=h[F],G=o[F],N=ts(E.m,this.J[F*3],this.J[F*3+1]-this.S.root,this.J[F*3+2]);G.o=[E.o[0]+N[0],E.o[1]+N[1],E.o[2]+N[2]],G.m.set(E.m),St(G.m,0,rt(Y.x.go(H,e),-1.75,1.3)),St(G.m,2,rt(Y.z.go(B,e),-1,1))}}mimic(e,t,n,s,r){let{face:o}=this;(s==="tumble"||s==="dive")&&(t=s==="dive"?"shout":"wow"),s==="air"&&r.rise<-6.5&&this.aired>.7&&(t="wow");let a={...pd[t]};this.speed>4.8&&s==="ground"&&t==="calm"&&Object.assign(a,{mouth:.16+.12*this.ran,wide:.032,teeth:.8,brow:.2,curve:.55}),this.tired>.25&&t==="calm"&&Object.assign(a,{mouth:.42+.2*en(this.t*6),wide:.026,open:.7,tilt:.45,curve:.1});let l=this.move?.is==="sleep"&&!this.move.over,c=this.move?.is==="cry"&&!this.move.over;if((l||c)&&(a.open=0),this.move?.is==="laugh"&&!this.move.over&&Object.assign(a,{open:.08,squint:1,mouth:1}),n&&(a.mouth=Lt(a.mouth*.4,n)),this.talk>0){this.talk-=e;let h=this.t;a.mouth=rt(.42+.4*en(h*21)*en(h*13.3+1)+.25*en(h*33),.02,.9),a.wide+=.007*en(h*17),a.teeth=.7}for(let h in o){let p=h;o[p]+=(a[p]-o[p])*(1-_i(-(p==="mouth"?26:13)*e))}this.tears=c?(this.tears+e*.9)%1||.001:0,this.nextBlink-=e,this.nextBlink<-.13&&(this.nextBlink=this.luck()<.18?.12:1.6+this.luck()*3.4),this.blink=this.nextBlink<0?1-en(-this.nextBlink/.13*Es)**.7:1}};var ho=128,yi=Xs*3;var Wp=`
attribute vec4 color,more,bone,weigh;
#include <batching_pars_vertex>
uniform highp sampler2D uPeople;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
flat varying vec2 vIs;
#ifdef CAST
varying vec4 vMore;
#endif
flat varying int vWho;
vec3 light(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
void main(){
  int who=int(getIndirectIndex(gl_DrawID)+.5);
  vec4 X=vec4(0.),Y=vec4(0.),Z=vec4(0.);
  for(int i=0;i<4;i++){
    float w=weigh[i];
    if(w<=0.)continue;
    int b=int(bone[i]+.5)*3;
    X+=w*texelFetch(uPeople,ivec2(b,who),0);
    Y+=w*texelFetch(uPeople,ivec2(b+1,who),0);
    Z+=w*texelFetch(uPeople,ivec2(b+2,who),0);
  }
  vec4 p=vec4(position,1.);
  vec3 at=vec3(dot(X,p),dot(Y,p),dot(Z,p));
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  #ifndef DEPTH
    vAt=at;
    vN=vec3(dot(X.xyz,normal),dot(Y.xyz,normal),dot(Z.xyz,normal));
    vRest=position;
    vC=vec4(light(color.rgb),color.a);
    vUv=uv;
    vIs=more.xy;
    #ifdef CAST
    vMore=more;
    #endif
    vWho=who;
  #endif
}`,Nb=`
float mark(float d,float w){return clamp(.5-d/w,0.,1.);}
vec3 face(vec3 skin,vec2 p,float w,out float wet){
  wet=0.;
  #define OWN(n) texelFetch(uPeople,ivec2(${yi}+n,vWho),0)
  vec4 e=OWN(2),b=OWN(3),m=OWN(4),t=OWN(5),k=OWN(6),g=OWN(7);
  vec3 hair=OWN(9).rgb;
  vec3 c=skin;
  float dark=clamp(1.-dot(skin,vec3(.6)),0.,1.);
  vec3 blood=mix(vec3(.80,.18,.14),vec3(.42,.055,.045),dark);
  float side=p.x<0.?-1.:1.,a=abs(p.x);
  // The cheeks, and what is on them.
  vec2 q=vec2(a-.128,p.y+.075);
  c=mix(c,blood,(.13+.3*t.z)*exp(-dot(q,q)*620.));
  if(g.x>.01){
    vec2 u=vec2(p.x,p.y)/.0165;vec2 i=floor(u);
    vec2 h=fract(sin(vec2(dot(i,vec2(12.7,41.3)),dot(i,vec2(69.5,18.1))))*437.5);
    float d=length(fract(u)-.5-(h-.5)*.6)*.0165-.0021*(.6+.7*h.x);
    float where=smoothstep(.155,.12,a)*smoothstep(-.115,-.085,p.y)*smoothstep(-.02,-.045,p.y)*step(.28,h.y);
    c=mix(c,skin*vec3(.52,.4,.34),g.x*.62*where*mark(d,w));
  }
  if(g.y>.01)c=mix(c,skin*.22,mark(length(p-vec2(.062,-.098))-.0052,w));

  // ---- the eyes
  float open=(side>0.?e.x:e.y);
  vec2 big=k.xy;
  q=vec2(a-.086,p.y+.012);
  q.y+=q.x*.1*k.z;
  float squint=g.w;
  float x2=q.x*q.x/(big.x*big.x);
  float up=mix(-.5*big.y,1.12*big.y,open)-x2*big.y*.42*(1.-.3*open);
  float low=mix(-1.1,-.18,squint)*big.y-x2*big.y*(.1+.34*squint);
  float round0=(length(q/big)-1.)*min(big.x,big.y);
  float eye=max(round0,max(q.y-up,low-q.y));
  if(open>.13){
    float in0=mark(eye,w);
    vec3 white=vec3(1.3,1.27,1.22);
    // Under the lid it is darker.
    white*=mix(.62,1.,smoothstep(.0,-.022,q.y-up));
    vec2 o=vec2(q.x*side,q.y)-vec2(e.z*.0135-side*.0035,e.w*.0125-.003);
    float r=big.x*.84;
    float d=length(o)-r;
    vec3 iris=mix(vec3(.045,.018,.009),vec3(.27,.115,.045)*(.7+g.z*1.6),smoothstep(.25,-.95,o.y/r)*.9);
    iris=mix(iris,vec3(.012,.006,.005),mark(length(o)-r*.55,w+.003));
    iris=mix(iris,vec3(.02,.008,.006),smoothstep(-.0065,-.001,d));
    vec3 col=mix(white,iris,mark(d,w));
    col=mix(col,vec3(1.7),mark(length(o-vec2(-.0095,.0135))-.0088,w));
    col=mix(col,vec3(1.),.72*mark(length(o-vec2(.011,-.0125))-.0042,w));
    c=mix(c,col,in0);
    wet=in0;
  }
  // The line of the lashes, thicker to the outside; and the line of an eye that is shut.
  float thick=.0042+.0024*k.z+.0025*smoothstep(-.6,1.,q.x/big.x);
  float shut=1.-smoothstep(.1,.3,open);
  float lid=mix(abs(eye),abs(q.y-(mix(-.34,.02,squint)*big.y+mix(1.,-1.,squint)*(x2-.5)*big.y*.36)),shut);
  float along=mix(smoothstep(-.1*big.y,.45*big.y,q.y),smoothstep(1.06,.98,abs(q.x)/big.x),shut);
  c=mix(c,vec3(.028,.012,.01),along*mark(lid-thick*mix(1.,.86,shut),w));
  if(k.z>.4){
    float s=1.;
    for(int i=0;i<3;i++){
      float n=float(i);
      vec2 r0=vec2(big.x*(.62+.17*n),big.y*mix(mix(.86,.62,n*.5)-.16*n,-.3-.06*n,shut));
      vec2 dir=normalize(vec2(.55+.38*n,mix(.95-.36*n,-.35,shut)));
      vec2 z=q-r0;float h=clamp(dot(z,dir),0.,.0165-.002*n);
      s=min(s,length(z-dir*h)-.0028*(1.-h/.02));
    }
    c=mix(c,vec3(.028,.012,.01),mark(s,w));
  }

  // ---- the brows
  float lift=side>0.?b.x:b.y;
  float s=(a-.089)/.037;
  float yb=-.012+big.y+.031+lift*.021+.0085*(1.-s*s)*(1.+b.w)-b.z*s*.0135;
  float fat=k.w*(1.-.5*smoothstep(-.1,1.05,s))*smoothstep(-1.16,-.9,s);
  c=mix(c,hair*.55+vec3(.006),step(abs(s),1.2)*.94*mark(max(abs(p.y-yb)-fat,(abs(s)-1.06)*.037),w));

  // ---- the mouth
  float W=m.y;
  float mx=p.x-m.w*.004;
  float r2=clamp(mx*mx/(W*W),0.,1.);
  float yc=-.121+m.z*.0165*(r2-.42);
  float o=m.x*.06;
  float top=yc+o*mix(.52,.16,smoothstep(.024,.036,W))*(1.-r2),bot=yc-o*pow(max(1.-r2,0.),.62);
  float gap=max(max(p.y-top,bot-p.y),abs(mx)-W);
  vec3 lip=mix(skin*vec3(.62,.42,.4),blood,.32);
  float line0=max(abs(p.y-yc)-.0043*(1.-.5*r2),abs(mx)-W);
  c=mix(c,skin*vec3(.3,.17,.15),mark(line0,w)*smoothstep(.12,.02,m.x));
  if(m.x>.015){
    c=mix(c,lip,mark(gap-.0052,w));
    vec3 in1=vec3(.115,.014,.018);
    in1=mix(in1,vec3(.62,.13,.12),t.y*mark(length(vec2(mx*.82,p.y-bot+.009))-.0235,w+.003));
    float teeth=max(top-.0125*(.6+.4*(1.-r2))-p.y,p.y-top);
    vec3 bite=vec3(1.3,1.27,1.2);
    if(t.w>.5)bite=mix(bite,vec3(.115,.014,.018),mark(abs(mx)-.0019,w));
    in1=mix(in1,bite,t.x*mark(teeth,w));
    c=mix(c,in1,mark(gap,w));
  }
  // The little hollow under the lip, and tears that run.
  c*=1.-.13*exp(-pow((p.y-yc+o+.021)*70.,2.)-mx*mx*2200.);
  if(t.w<0.){
    float u=-t.w;
    for(int i=0;i<2;i++){
      float v=fract(u+float(i)*.5);
      vec2 z=vec2(a-.098-.012*v,p.y+.058+.12*v*v);
      float d=length(vec2(z.x,z.y-.004))-.0075*smoothstep(0.,.2,v)*(1.-.4*v);
      float in2=mark(d,w)*smoothstep(1.,.85,v);
      c=mix(c,vec3(.62,.82,.98),in2*.75);
      wet=max(wet,in2);
    }
  }
  return c;
}`,Fb=`
uniform highp sampler2D uPeople;
uniform highp sampler2DArray uCloth;
uniform vec3 uWhite,uInk;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
flat varying vec2 vIs;
flat varying int vWho;
uniform float uEdge;
${Ii}${vi}${Qi}${dr}${kc}${Nb}
float tile(float n){return n<.5?${Ss[0]}:n<1.5?${Ss[1]}:n<2.5?${Ss[2]}:n<3.5?${Ss[3]}:n<4.5?${Ss[4]}:n<5.5?${Ss[5]}:n<6.5?${Ss[6]}:${Ss[7]};}
void main(){
  vec4 mine=texelFetch(uPeople,ivec2(${yi},vWho),0),other=texelFetch(uPeople,ivec2(${yi+1},vWho),0);
  vec3 v=cameraPosition-vAt;
  float far=length(v);v/=far;
  // Somebody whose network fell is there and not there, and so is whoever stands in the lens.
  float there=min(1.-other.a*.72,smoothstep(.42,.95,far));
  if(there<.99&&grainy(gl_FragCoord.xy)+.5>there)discard;
  vec3 n=normalize(vN);
  vec3 alb=vC.rgb;
  float ao=vC.a,gloss=0.,rim=uEdge,is=vIs.x,of=vIs.y;
  float skin=0.,soft=0.;
  vec3 more=vec3(0.);
  if(is<.5||(is>3.5&&is<4.5)){
    skin=1.;
    if(is>1.&&vRest.z>.03){
      float wet;
      float w=max(length(fwidth(vUv))*.75,.0006);
      alb=face(alb,vUv,w,wet);
      gloss=wet*.35;
      skin=1.-wet;
    }
  }else if(is<1.5){
    soft=1.;
  }else if(is<2.5){
    soft=1.;
    if(of<7.5){
      vec4 t=texture(uCloth,vec3(vUv/tile(of),of));
      vec3 two=of>5.5?alb:other.rgb;
      alb=alb*clamp(1.-t.r-t.g-t.b,0.,1.)+two*t.r+uWhite*t.g+uInk*t.b;
      alb*=mix(1.,t.a*1.33,smoothstep(14.,4.,far));
    }else{
      // The number: large on the back, and small on the heart.
      bool behind=abs(vUv.x)<.2;
      vec2 q=behind?vec2(-vUv.x,vUv.y-.835)/.17:vec2((vUv.x>0.?.408-vUv.x:-.408-vUv.x)-.052,vUv.y-.9)/.062;
      float n0=floor(mine.a+.5),two=n0>9.5?1.:0.;
      q.x/=.86;
      float at=q.x+(two>.5?.62:.5);
      float which=two>.5?(at<.62?floor(n0/10.):mod(n0,10.)):n0;
      vec2 u=vec2(two>.5?(at<.62?at+.19:at-.43):at,q.y+.5);
      if(u.x>.02&&u.x<.98&&u.y>.02&&u.y<.98&&at>-.2&&at<1.45)alb=mix(alb,other.rgb,textureGrad(uCloth,vec3(u,8.+which),dFdx(vUv)*6.,dFdy(vUv)*6.).r);
      alb*=mix(1.,.93+.07*sin(vUv.y*900.),smoothstep(5.,2.,far));
    }
  }else if(is<3.5){
    // Hair: many thin things that shine along their length, or curl.
    float close=smoothstep(12.,3.,far);
    if(of>1.5){
      float y=vUv.y/.024,x=fract(vUv.x*22.);
      float z=abs(fract(y+abs(x-.5)*.7)-.5)*2.;
      alb*=1.+close*(.55*z-.32);
      ao*=mix(1.,.62+.38*z,close);
      n=normalize(n+vec3(0.,(fract(y+abs(x-.5)*.7)-.5)*.9*close,0.));
    }else if(of>.5){
      // From the side that it is seen from, so that no curl is drawn out into a line.
      vec3 b=abs(cross(dFdx(vRest),dFdy(vRest)));b/=b.x+b.y+b.z+1e-9;b=smoothstep(.2,.55,b);b/=b.x+b.y+b.z+1e-5;
      vec4 t=texture(uNoise,vRest.zy*4.)*b.x+texture(uNoise,vRest.xz*4.)*b.y+texture(uNoise,vRest.xy*4.)*b.z;
      alb*=1.+close*((t.b-.4)*.55+(t.g-.5)*.4);
      n=normalize(n+vec3(t.g-.5,t.b-.42,t.r-.5)*.6*close);
      ao*=mix(1.,.72+.45*t.b,close);
    }else{
      float s=texture(uNoise,vec2(vUv.x*4.6,vUv.y*.34)).g;
      alb*=1.+(s-.5)*1.1*close;
      vec3 T=normalize(vec3(0.,-1.,0.)+n*dot(n,vec3(0.,1.,0.))+vec3(.001));
      float h=dot(T,normalize(v+uSun));
      more=(alb*2.4+.07)*pow(max(1.-h*h,0.),20.)*(.4+1.1*s)*.8;
      alb*=1.15;
    }
    rim*=1.25;
  }else gloss=of/255.;
  if(soft>.5){
    // Cloth is never quite smooth.
    vec4 t=texture(uNoise,vRest.xy*1.3+vRest.z*.7);
    n=normalize(n+vec3(t.r-.5,t.a-.5,t.r-t.a)*.3);
    alb*=1.+(t.a-.5)*.13;
  }
  float s;
  vec3 c=lit(alb,n,v,vAt,ao,gloss,rim,s);
  float d=dot(n,uSun),edge=1.-clamp(dot(n,v),0.,1.);
  if(skin>.01){
    // Blood under the skin where the light ends, and the shine of its surface.
    c+=skin*alb*vec3(.95,.24,.1)*uSunCol*(smoothstep(-.35,.1,d)*smoothstep(.55,.08,d)*.42*mix(.35,1.,s));
    float e=max(dot(n,normalize(v+uSun)),0.);
    c+=skin*uSunCol*(pow(e,26.)*.105*s*smoothstep(0.,.3,d));
    c+=skin*ambient(reflect(-v,n))*(edge*edge*.16+.012)*ao;
  }
  c+=soft*alb*ambient(n)*edge*edge*.32;
  // A little light from where they are looked at, or a face against the sun would be lost.
  c+=alb*uAround*((.2+.16*skin)*max(dot(n,v),0.)*ao);
  c+=more*uSunCol*(s*.8+.2)*mix(.3,1.,smoothstep(-.2,.5,d));
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),1.);
${_s}
}`,Ub=i=>`
uniform highp sampler2D uPeople;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
varying vec4 vMore;
flat varying int vWho;
uniform float uEdge;
${Ii}${vi}${Qi}${dr}
#define ROW(n) texelFetch(uPeople,ivec2(n,vWho),0)
#define MINE(n) ROW(${yi+10}+n)
#define EYES ROW(${yi+2})
#define BROWS ROW(${yi+3})
#define MOUTH ROW(${yi+4})
#define CHEEKS ROW(${yi+5})
#define SQUINT ROW(${yi+7}).w
${i}
void main(){
  vec3 v=cameraPosition-vAt;
  float far=length(v);v/=far;
  // Who stands between the lens and the others is seen through, for they are large.
  float there=min(1.-ROW(${yi+1}).a*.72,smoothstep(.7,2.,far));
  if(there<.99&&grainy(gl_FragCoord.xy)+.5>there)discard;
  vec3 n=normalize(vN),alb=vC.rgb;
  float ao=vC.a,gloss=0.,soft=1.,skin=0.,s;
  paint(vMore,vUv,vRest,far,alb,n,ao,gloss,soft,skin);
  vec3 c=lit(alb,n,v,vAt,ao,gloss,uEdge,s);
  float d=dot(n,uSun),edge=1.-clamp(dot(n,v),0.,1.);
  c+=skin*alb*vec3(.95,.24,.1)*uSunCol*(smoothstep(-.35,.1,d)*smoothstep(.55,.08,d)*.3*mix(.35,1.,s));
  // Fine hairs stand out of cloth, and take the light at its edge.
  c+=soft*alb*ambient(n)*edge*edge*.45;
  c+=alb*uAround*((.2+.1*skin)*max(dot(n,v),0.)*ao);
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),1.);
${_s}
}`,Ob=[4.5,7,9,11],Bb=[1,1,2,2],Xp={far:4.6,most:4},kb=[[5,10],[6,14],[7.5,19],[8,22]],Dn={points:4200,corners:16500,farPoints:3600,farCorners:18600,midPoints:1900,midCorners:9600,smallPoints:1200,smallCorners:6e3},br={points:10400,corners:58500};function va(i,e,t,n){let s=i;for(let r=0;s.getAttribute("position").count>e||s.getIndex().count>t;r++)s=oh(i,n*1.4**r,Math.max(0,.62-.06*r));return s}var zb=5200;function Vb(i){let e=xr(i,1,.55);for(let t of[.38,.22])e.getIndex().count>zb*3&&(e=xr(i,1,t));return e}var qp=(i,e)=>t=>i.getAttribute("more").getX(t)===Be.hair?.8:e;function Gb(i){let[e,t]=[Vb(i),xr(i,0)];return[va(e,Dn.points,Dn.corners,.012),va(t,Dn.farPoints,Dn.farCorners,.02),va(oh(t,.034,qp(t,.62)),Dn.midPoints,Dn.midCorners,.05),va(oh(t,.1,qp(t,.5)),Dn.smallPoints,Dn.smallCorners,.14)]}var hh=[[.0385,.0495,0,.0062,0,0,0,.35,0],[.0395,.0505,1,.0048,0,0,0,.4,.15],[.038,.048,0,.0056,1,0,0,.75,.1],[.041,.043,.3,.0058,0,0,0,.3,0],[.0375,.0475,0,.0092,0,0,0,.2,0],[.039,.0485,.6,.005,0,1,0,.35,.05],[.0375,.051,.1,.0055,0,0,0,.5,.75],[.0385,.049,0,.0058,0,0,1,.45,.2]],md=class extends Io{constructor(){super(...arguments);this.plain=[];this.near=[]}onBeforeShadow(...t){this.plain.forEach((n,s)=>n!==void 0&&this.setGeometryIdAt(s,n)),super.onBeforeShadow(...t),this.near.forEach((n,s)=>n!==void 0&&this.setGeometryIdAt(s,n))}},gd=class{constructor(e,t,n){this.home=e;this.row=t;this.hands=new X;this.top=new X;this.now={at:new X,turn:0,doing:"stand",speed:0,rise:0};this.level=0;this.ids=[-1,-1,-1,-1];this.worn="";this.since=-9;let s=[...JSON.stringify(n)].reduce((r,o)=>(Math.imul(r,33)^o.charCodeAt(0))>>>0,5381)/4294967296;this.rig=new ch(s,e.rows(t),e.cast),this.rig.onStep=(r,o,a,l)=>e.step?.(this,Hb.set(r,o,a),l),this.dress(n)}dress(e){this.look=e,this.home.only!==null?this.puts():this.changes()}changes(){return this.home.time-this.since<1||fi(this.look)===this.worn?!1:(this.puts(),!0)}puts(){this.worn=fi(this.look),this.since=this.home.time,this.home.wear(this)}show(e){let t=this.now;t.at.copy(e.at),Object.assign(t,{turn:e.turn,doing:e.doing,speed:e.speed,rise:e.rise,slope:e.slope,floor:e.floor,eyes:e.eyes,holds:e.holds,size:e.size,gone:e.gone})}play(e){this.rig.play(e)}mood(e){this.rig.feel(e)}talk(e){this.rig.speak(e)}land(e){this.rig.land(e)}},Hb=new X,Wb=new Tt,Yp=new Tt().makeScale(0,0,0),_a=class{constructor(e,t,n=null,s=null){this.most=t;this.only=n;this.cast=s;this.node=new Qn;this.step=null;this.all=[];this.free=[];this.how=3;this.places={};this.first=[];this.room=1;this.time=0;this.data=new Float32Array(ho*t*4);let r=this.rowsOf=new zn(this.data,ho,t,Jt,Cn);r.magFilter=r.minFilter=Ht,r.needsUpdate=!0;let o={uPeople:{value:r},uCloth:{value:yp()},uWhite:{value:new X(...e.color("bone"))},uInk:{value:new X(...e.color("ink")).multiplyScalar(.6)}},a=new It({uniforms:{...e.shared,...o,...s?.uniforms},defines:s?{CAST:""}:{},vertexShader:Wp,fragmentShader:s?Ub(s.paint):Fb,side:xn,shadowSide:xn});this.depth=new It({uniforms:{...o},defines:{DEPTH:""},vertexShader:Wp,fragmentShader:"void main(){gl_FragColor=vec4(1.);}"}),this.mesh=new md(t,8,24,a),this.mesh.sortObjects=!1,this.mesh.frustumCulled=!1,this.mesh.castShadow=!0,this.mesh.customDepthMaterial=this.depth,this.mesh.layers.set(2),this.mesh.renderOrder=-3;for(let d=t-1;d>=0;d--)this.free.push(d);let l=new ms,c=new ps(2,2).rotateX(-Math.PI/2);l.index=c.index,l.setAttribute("position",c.getAttribute("position"));let h=new $i(new Float32Array(t*3*4),4),p=new $i(new Float32Array(t*3*4),4);h.setUsage(vs),p.setUsage(vs),l.setAttribute("at",h),l.setAttribute("how",p),l.instanceCount=0,this.blobs=new Kt(l,Xb(e.shared)),this.blobs.frustumCulled=!1,this.blobs.renderOrder=3,this.blobs.layers.set(2),this.node.add(this.mesh,this.blobs)}rows(e){return this.data.subarray(e*ho*4,e*ho*4+Xs*12)}join(e){let t=this.free.pop();if(t===void 0)throw new Error(`There is room for ${this.most} people here, and no more.`);let n=new gd(this,t,e);return this.all.push(n),n}leave(e){let t=e,n=this.all.indexOf(t);n<0||(this.all.splice(n,1),this.mesh.setVisibleAt(t.row,!1),this.free.push(t.row))}wear(e){let{mesh:t}=this;if(this.cast&&this.only!==null){let[o,...a]=this.cast.shapes(e.look);return a.forEach(l=>l.dispose()),this.wearOne(e,o)}if(this.only!==null)return this.wearOne(e,va(xr(e.look,this.only,1,this.part),br.points,br.corners,.012));let n=this.cast?this.cast.shapes(e.look):Gb(e.look),s=this.cast?.room??[[Dn.points,Dn.corners],[Dn.farPoints,Dn.farCorners],[Dn.midPoints,Dn.midCorners],[Dn.smallPoints,Dn.smallCorners]],{ids:r}=e;if(r[0]<0){let o=this.places[e.row];if(o)o.forEach((a,l)=>r[l]=a);else{let[a,l]=[0,1].map(c=>s.reduce((h,p)=>h+p[c],0));for((t.unusedVertexCount<a||t.unusedIndexCount<l)&&(this.room=Math.min(this.most,Math.max(2,this.room*2)),t.setGeometrySize(a*this.room+8,l*this.room+24)),n.forEach((c,h)=>r[h]=t.addGeometry(c,s[h][0],s[h][1])),this.places[e.row]=[...r];t.instanceCount<=e.row;){let c=t.addInstance(r[0]);t.setMatrixAt(c,Yp),t.setVisibleAt(c,!1)}}}for(let[o,a]of n.entries())t.setGeometryAt(r[o],a),a.dispose();this.shape(e),this.color(e)}wearOne(e,t){let{mesh:n}=this;if(e.ids[0]<0){let s=this.places[e.row];for(!s&&n.unusedVertexCount<br.points&&n.setGeometrySize(br.points*this.most+8,br.corners*this.most+24),e.ids.fill(s?s[0]:n.addGeometry(t,br.points,br.corners)),this.places[e.row]=[...e.ids];n.instanceCount<=e.row;)n.setMatrixAt(n.addInstance(e.ids[0]),Yp)}n.setGeometryAt(e.ids[0],t),t.dispose(),this.shape(e),this.color(e)}color(e){let{mesh:t,data:n}=this;t.setVisibleAt(e.row,!0);let s=cd(e.look),r=hh[e.look.face]??hh[0],o=(e.row*ho+yi)*4;n.set([...bs(s.main),e.look.number??10],o),n.set([...bs(s.other),0],o+4),n.set([r[0],r[1],r[2],r[3]],o+24),n.set([r[4],r[5],r[7],0],o+28),n.set([...bs(s.skin),0],o+32),n.set([...bs($e(s.hair,s.hair[0]>.6?-.12:0)),0],o+36),this.cast?.rows?.(e.look).slice(0,8).forEach((a,l)=>n.set(a,o+40+l*4)),this.rowsOf.needsUpdate=!0}put(e){for(let t of this.all)t.level=e,this.shape(t)}shape(e){let t=e.ids[e.level];this.mesh.near[e.row]=t,this.mesh.plain[e.row]=e.ids[3],this.mesh.setGeometryIdAt(e.row,t)}update(e,t,n){let{data:s,mesh:r}=this;this.time+=t,this.all.some(u=>u.changes());let o=this.blobs.geometry,[a,l]=[o.getAttribute("at"),o.getAttribute("how")],c=0,h=Math.tan(n.fov*Math.PI/360)/.55,{first:p}=this;p.length=0;for(let u of this.all){let g=n.position.distanceTo(u.now.at)*h/(u.now.size??1);g<Ob[this.how]*(u.level?1:1.1)&&p.push({it:u,far:u.level?g:g*.9})}p.sort((u,g)=>u.far-g.far);let d=this.how>1?p.filter(u=>u.far<Xp.far).length:0;p.length=Math.min(p.length,Math.max(Bb[this.how],Math.min(Xp.most,d)));for(let u of this.all){let{rig:g,now:x}=u,m=x.size??1,f=n.position.distanceTo(x.at)*h/m,[y,_]=kb[this.how],b=p.some(G=>G.it===u)?0:f<y*(u.level>1?.93:1)?1:f<_*(u.level>2?.93:1)?2:3;b!==u.level&&(u.level=b,this.shape(u)),g.update(t,x,f<45),u.hands.set(...g.hands),u.top.set(...g.top),r.setMatrixAt(u.row,Wb.makeScale(m*1.25,m*1.25,m*1.25).setPosition(x.at.x,x.at.y-.12*m,x.at.z));let S=(u.row*ho+yi)*4,{face:M,look:v}=g,w=hh[u.look.face]??hh[0],E=M.open*g.blink;s[S+7]=x.gone??0,s.set([E,E,v[0],v[1]],S+8),s.set([M.brow,M.brow,M.tilt,M.round],S+12),s.set([M.mouth,M.wide,M.curve,0],S+16),s.set([M.teeth,M.tongue,M.blush+w[8]*.6,g.tears?-g.tears:w[6]],S+20),s[S+31]=M.squint;let C=1-(x.gone??0)*.7,R=x.floor??x.at.y,I=Math.max(0,x.at.y-R),P=x.doing==="jump"||x.doing==="fall"||I>.12,L=x.slope,[F,H]=L&&L.y>.3&&!P?[-L.x/L.y,-L.z/L.y]:[0,0];if(x.doing==="swim"||x.floor===null)continue;let B=this.how===0&&this.only===null,Y=P?m*.36:m*(B?.62:.4);if(a.setXYZW(c,x.at.x,R+.022,x.at.z,Y*(P?Math.max(.55,1-I*.05):1)),l.setXYZW(c++,F,H,C*(P?.62*Math.max(.35,1-I*.06):B?.66:.42),0),!P)for(let G of[0,1]){let N=g.feetAt(G),O=Math.max(0,N[1]-R-(F*(N[0]-x.at.x)+H*(N[2]-x.at.z)));O>.3*m||(a.setXYZW(c,N[0],N[1]-O+.026,N[2],.15*m*(1+O*1.6)),l.setXYZW(c++,F,H,C*.66*(1-O/(.3*m)),0))}}o.instanceCount=c,a.needsUpdate=l.needsUpdate=!0,this.rowsOf.needsUpdate=!0,r.visible=this.all.length>0}detail(e){this.how=e}drop(){this.mesh.material.uniforms.uCloth.value.dispose(),this.rowsOf.dispose(),this.mesh.material.dispose(),this.depth.dispose(),this.mesh.dispose(),this.blobs.geometry.dispose(),this.blobs.material.dispose(),this.node.removeFromParent()}},Xb=i=>new It({uniforms:{...i},transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-8,vertexShader:`
      attribute vec4 at,how;varying vec2 q;varying float k;
      void main(){q=position.xz;vec3 p=at.xyz+vec3(position.x*at.w,0.,position.z*at.w);p.y+=how.x*position.x*at.w+how.y*position.z*at.w;
      vec4 e=viewMatrix*vec4(p,1.);k=how.z*smoothstep(60.,30.,-e.z);gl_Position=projectionMatrix*e;}`,fragmentShader:`
      varying vec2 q;varying float k;uniform vec3 uBelow;
      void main(){float r=dot(q,q);float a=max(1.-r,0.);gl_FragColor=vec4(uBelow*.12,a*a*k);}`}),$p=(i,e,t=null,n=null)=>new _a(i,e,t,n);var Zp=new Map;function Jp(i){let e=`${i.hair} ${i.wear}`,t=Zp.get(e);if(t===void 0){let n=xr(i,0);n.computeBoundingBox(),Zp.set(e,t=n.boundingBox.max.y),n.dispose()}return t}var Mn={face:{high:1.31,tall:.68,from:10,up:.03,only:"head"},head:{high:1.35,tall:.92,from:20,up:.05,only:"head"},top:{high:.82,tall:.98,from:20,up:.08},bottom:{high:.44,tall:1,from:20,up:.12},shoes:{high:.13,tall:.52,from:24,up:.42},whole:{high:.85,tall:1.95,from:16,up:.08}},xd=i=>Math.atan2(i.sun.x,i.sun.z)*180/Math.PI-38,uo=class{constructor(e,t=0,n=null){this.light=e;this.scene=new rr;this.camera=new gn(22,1,.1,40);this.body=null;this.t=1;this.now={at:new X,turn:0,doing:"stand",speed:0,rise:0,floor:0,eyes:new X};this.crowd=new _a(e,1,t,n),this.scene.add(this.crowd.node)}draw(e,t,n,s="happy"){let{crowd:r,camera:o,light:a,now:l}=this,{gl:c}=a;this.body&&r.leave(this.body),r.part=t.only,this.body=r.join(e),this.body.mood(s),l.turn=xd(a);let h=l.turn*Math.PI/180;l.eyes.set(Math.sin(h+.12)*3,1.32,Math.cos(h+.12)*3),this.body.show(l);for(let _=0;_<8;_++)r.update(this.t+=.05,.05,o);let p=(l.turn+(t.from??0))*Math.PI/180,d=t.tall/2/Math.tan(o.fov*Math.PI/360);o.aspect=n.width/n.height,o.position.set(Math.sin(p)*d,t.high+d*(t.up??0),Math.cos(p)*d),o.lookAt(0,t.high,0),o.updateProjectionMatrix(),o.updateMatrixWorld(),r.update(this.t,1e-5,o),a.update(this.t,l.at,o),a.shared.uShades.value.set(0,0);let[u,g,x,m]=[c.getViewport(new mt),c.shadowMap.autoUpdate,c.autoClear,c.getClearAlpha()],f=c.getPixelRatio();c.shadowMap.autoUpdate=!1,c.setViewport(0,0,n.width/f,n.height/f),c.setClearAlpha(0),c.autoClear=!0,c.render(this.scene,o);let y=n.getContext("2d");y.clearRect(0,0,n.width,n.height),y.drawImage(c.domElement,0,c.domElement.height-n.height,n.width,n.height,0,0,n.width,n.height),c.setViewport(u),c.setClearAlpha(m),c.shadowMap.autoUpdate=g,c.autoClear=x}drop(){this.crowd.drop()}};var{sin:fo,cos:ba,tan:qb,min:vd,max:Mr,abs:Kp,exp:Yb,PI:Ma}=Math,ya=(i,e,t,n)=>e+(i-e)*Yb(-t*n),$b=.95,jp=26,Zb=.07,Jb=1.6,Kb=80,Qp=.7,uh=class{constructor(e,t,n,s){At(this,"canvas",e);At(this,"colors",t);At(this,"calm",n);At(this,"look",s);At(this,"gl");At(this,"scene",new rr);At(this,"camera",new gn(jp,1,.1,60));At(this,"eye",{high:.78,tall:2.05});At(this,"near",{high:.78,tall:2.05});At(this,"light");At(this,"people");At(this,"body");At(this,"effects");At(this,"small");At(this,"whole",null);At(this,"stand");At(this,"now",{at:new X,turn:0,doing:"stand",speed:0,rise:0,floor:0,eyes:null});At(this,"t",0);At(this,"glance",0);At(this,"spun",1);At(this,"turned",0);At(this,"pace",0);At(this,"held",!1);At(this,"front",0);At(this,"wide",1);At(this,"top",0);At(this,"rests",0);At(this,"high",1);At(this,"sharp",vd(2,globalThis.devicePixelRatio||1));At(this,"slow",0);this.gl=new oa({canvas:e,antialias:!0,alpha:!0,powerPreference:"high-performance",stencil:!1}),this.gl.setPixelRatio(this.sharp),this.gl.setClearColor(0,0),this.make()}make(){let{gl:e,scene:t,colors:n,calm:s}=this;this.light=sd(e,"noon",n,{look:"theme",clouds:0,haze:0,wind:0},s),this.people=$p(this.light,1,1),this.effects=W0(this.light),this.small=new uo(this.light),this.front=xd(this.light),this.stand=Qb(this.light,n.main),this.body=this.people.join(this.look),t.add(this.light.node,this.people.node,this.effects.node,this.stand)}wear(e){this.colors=e,this.unmake(),this.make(),this.size(this.wide,this.high)}unmake(){this.small.drop(),this.whole?.drop(),this.whole=null,this.people.drop(),this.effects.drop(),this.stand.geometry.dispose(),this.stand.removeFromParent(),this.light.node.removeFromParent(),this.light.drop()}size(e,t,n=0){[this.wide,this.high]=[Mr(1,e),Mr(1,t)],this.top=vd(.4,n/this.high),this.gl.setSize(this.wide,this.high,!1),this.camera.aspect=this.wide/this.high}paced(e){this.slow=e>Kb?this.slow+1:0,!(this.slow<4||this.sharp<=Qp)&&(this.slow=0,this.sharp=Mr(Qp,this.sharp*.65),this.gl.setPixelRatio(this.sharp),this.gl.setSize(this.wide,this.high,!1))}dress(e,t){this.look=e,this.near=t.near,this.body.dress(e),this.body.mood(t.mood??"happy"),this.glance=.45,!this.calm&&(this.rests=this.t+Jb,t.move&&this.body.play(t.move),t.spins&&this.spun>=1&&(this.spun=0),this.effects.puff("sparkle",new X(fo(this.front*Ma/180)*.3,t.near.high,ba(this.front*Ma/180)*.3),{color:"pop",much:.5}))}get still(){return this.t>=this.rests&&!this.held&&Kp(this.pace)<14}closer(e){this.near=e}cheer(){this.near={high:.78,tall:2.05},this.body.mood("shout"),this.body.play("cheer"),!this.calm&&this.effects.puff("confetti",new X(0,1.9,0),{much:1})}hello(){this.calm||this.body.play("wave")}hold(){this.held=!0,this.pace=0}drag(e,t){let n=e*.62;this.turned+=n,this.pace=ya(this.pace,n/Mr(.008,t),12,t)}let(){this.held=!1}turn(e){this.pace=e*5}frame(e){this.t+=e;let{camera:t,eye:n,now:s,light:r,t:o}=this,a=this.calm?40:5.5,l=this.near.high-this.near.tall/2,h=(Mr(this.near.high+this.near.tall/2,Jp(this.look)+Zb)-l)/(1-this.top);n.high=ya(n.high,l+h/2,a,e),n.tall=ya(n.tall,h,a,e),this.held||(this.turned+=this.pace*e,this.pace=ya(this.pace,0,3.2,e),Kp(this.pace)<14&&(this.turned=ya(this.turned,Math.round(this.turned/360)*360,1.5,e))),this.spun=vd(1,this.spun+e/$b);let p=this.spun<.5?4*this.spun**3:1-(-2*this.spun+2)**3/2;s.turn=this.front+this.turned+(this.spun<1?p*360:0),this.glance=Mr(0,this.glance-e);let d=this.front*Ma/180,[u,g]=this.glance>0?[0,2.2]:[fo(o*.4)*.12,4];s.eyes=jb.set(fo(d)*g+ba(d)*u,this.glance>0?.3:n.high+.18,ba(d)*g-fo(d)*u),this.body.show(s);let m=Mr(n.tall,n.tall*.62/t.aspect)/2/qb(jp*Ma/360)+.3;t.position.set(fo(d)*m,n.high+m*.13,ba(d)*m),t.lookAt(0,n.high,0),t.updateProjectionMatrix(),t.updateMatrixWorld(),this.people.update(o,e,t),this.effects.update(o,e,t),r.update(o,s.at,t),this.gl.setViewport(0,0,this.wide,this.high),this.gl.render(this.scene,t)}picture(e,t,n){this.small.draw(e,t,n)}face(e,t){let n=document.createElement("canvas");return n.width=n.height=t,this.whole??(this.whole=new uo(this.light,1)),this.whole.draw(e,Mn.face,n),em(n)}},em=i=>{let e=i.toDataURL("image/webp",.86);return e.startsWith("data:image/webp")?e:i.toDataURL("image/png")};function tm(i,e,t){let n=new oa({antialias:!0,alpha:!0,stencil:!1});n.setClearColor(0,0),n.setSize(e*2,e*2,!1);let s=sd(n,"noon",t,{look:"theme",clouds:0,haze:0,wind:0},!0),[r,o]=[document.createElement("canvas"),document.createElement("canvas")];r.width=r.height=e*2,o.width=o.height=e,new uo(s,1).draw(i,Mn.face,r);let a=o.getContext("2d");return a.imageSmoothingQuality="high",a.drawImage(r,0,0,e,e),em(o)}var jb=new X;function Qb(i,e){let t=[new We(0,0)],[n,s,r]=[.6,.1,.05];for(let d=0;d<=8;d++){let u=d/8*(Ma/2);t.push(new We(n-r+fo(u)*r,-r+ba(u)*r))}t.push(new We(n-.05,-s),new We(0,-s));let o=new Uo(t.reverse(),72),a=o.getAttribute("position").count,l=parseInt(e.slice(1),16),[c,h]=[new Uint8Array(a*4),new Uint8Array(a*4)];for(let d=0;d<a;d++)c.set([l>>16&255,l>>8&255,l&255,255],d*4);o.setAttribute("color",new Ct(c,4,!0)),o.setAttribute("more",new Ct(h,4,!0)),o.deleteAttribute("uv");let p=new Kt(o,i.surface("body"));return p.layers.set(2),p.receiveShadow=!0,p}var Ue=(i,e)=>({pt:i,en:e}),sm=[Ue("muito escura","very dark"),Ue("escura","dark"),Ue("castanha-escura","dark brown"),Ue("castanha","brown"),Ue("castanha-clara","light brown"),Ue("morena clara","tan"),Ue("clara","light"),Ue("muito clara","very light")],rm=[Ue("preto","black"),Ue("castanho muito escuro","very dark brown"),Ue("castanho","brown"),Ue("castanho avermelhado","reddish brown"),Ue("ruivo","red"),Ue("louro","blond"),Ue("grisalho","grey"),Ue("azul","blue")],om=[Ue("violeta e dourado","violet and gold"),Ue("coral e creme","coral and cream"),Ue("azul-mar e amarelo","sea blue and yellow"),Ue("verde e branco","green and white"),Ue("amarelo e azul-noite","yellow and night blue"),Ue("rosa e ameixa","pink and plum"),Ue("azul e laranja","blue and orange"),Ue("menta e roxo","mint and purple"),Ue("creme e barro","cream and clay"),Ue("vinho e p\xEAssego","wine and peach"),Ue("laranja e azul-escuro","orange and dark blue"),Ue("vermelho e areia","red and sand"),Ue("azul-c\xE9u e branco","sky blue and white"),Ue("azeitona e amarelo","olive and yellow"),Ue("anil e verde-\xE1gua","indigo and aqua"),Ue("lil\xE1s e roxo","lilac and purple"),Ue("branco e azul","white and blue"),Ue("orqu\xEDdea e lima","orchid and lime"),Ue("petr\xF3leo e pele de p\xEAssego","teal and pale peach"),Ue("tangerina e roxo","tangerine and purple")],Sr=[{id:"body",name:Ue("Corpo","Body"),near:{high:.78,tall:2.05},glad:["wave","laugh"],mood:"happy",lists:[{id:"gender",name:Ue("G\xE9nero","Gender"),names:xo,gone:{0:!0},cut:Mn.face,words:!0},{id:"skin",name:Ue("Pele","Skin"),names:sm,cut:Mn.face,row:!0},{id:"build",name:Ue("Corpo","Body"),names:Oa,cut:{high:.7,tall:1.5,from:16,up:.08}}]},{id:"hair",name:Ue("Cabelo","Hair"),near:{high:1.16,tall:1.1},glad:["laugh","cheer"],mood:"happy",spins:!0,lists:[{id:"hairColor",name:Ue("Cor do cabelo","Hair colour"),names:rm,cut:Mn.face,row:!0},{id:"hair",name:Ue("Cabelo","Hair"),names:Ra,cut:Mn.head,others:{18:{...Mn.head,from:145}}}]},{id:"face",name:Ue("Cara","Face"),lists:[{id:"face",name:Ue("Cara","Face"),names:Pa,cut:Mn.face}],near:{high:1.2,tall:.95},glad:["laugh"],mood:"happy"},{id:"beard",name:Ue("Barba","Beard"),lists:[{id:"beard",name:Ue("Barba","Beard"),names:Fa,cut:Mn.face}],near:{high:1.2,tall:.95},glad:["laugh"],mood:"happy"},{id:"glasses",name:Ue("\xD3culos","Glasses"),lists:[{id:"glasses",name:Ue("\xD3culos","Glasses"),names:Na,cut:Mn.face}],near:{high:1.2,tall:.95},glad:["laugh","wave"],mood:"wow"},{id:"earrings",name:Ue("Brincos","Earrings"),lists:[{id:"earrings",name:Ue("Brincos","Earrings"),names:Ua,cut:{...Mn.face,from:40}}],near:{high:1.2,tall:.95},glad:["laugh"],mood:"happy",spins:!0},{id:"wear",name:Ue("Na cabe\xE7a","On the head"),lists:[{id:"wear",name:Ue("Na cabe\xE7a","On the head"),names:Mh,gone:Rs,cut:Mn.head}],near:{high:1.16,tall:1.1},glad:["wave","bow"],mood:"wow"},{id:"top",name:Ue("De cima","Top"),lists:[{id:"top",name:Ue("De cima","Top"),names:Ia,cut:Mn.top}],near:{high:.9,tall:1.5},glad:["clap","cheer"],mood:"happy",spins:!0},{id:"bottom",name:Ue("De baixo","Bottom"),lists:[{id:"bottom",name:Ue("De baixo","Bottom"),names:La,cut:Mn.bottom}],near:{high:.72,tall:1.6},glad:["dance"],mood:"happy",spins:!0},{id:"shoes",name:Ue("Sapatos","Shoes"),lists:[{id:"shoes",name:Ue("Sapatos","Shoes"),names:Da,cut:Mn.shoes}],near:{high:.62,tall:1.55},glad:["kick"],mood:"happy"},{id:"colors",name:Ue("Cores","Colours"),lists:[{id:"colors",name:Ue("Cores","Colours"),names:om,cut:{high:.86,tall:1.42,from:16,up:.05}}],near:{high:.78,tall:2.05},glad:["cheer","clap"],mood:"happy",spins:!0}],dh=(i,e)=>e.id==="colors"?ss.findIndex(([t,n])=>t===i.main&&n===i.other):i[e.id]??0,fh=i=>i.names.map((e,t)=>t).filter(e=>!(i.gone&&e in i.gone)),am=i=>js(i,{glasses:0,earrings:0,...Sh(Math.random,i.gender),gender:i.gender??0,skin:i.skin,build:i.build??0,beard:i.beard??0,number:i.number??10});function lm(i,e,t){if(!t||e===3)return js(i,{gender:e});let n=i.hair*7919+i.top*104729+i.bottom*1299709+(i.number??0)*15485863+e,s=()=>(n=Math.imul(n^n>>>15,2246822519)+1831565813|0,((n^n>>>13)>>>0)/4294967296),{hair:r,top:o,bottom:a,wear:l,earrings:c=0}=Sh(s,e);return js(i,{gender:e,hair:r,top:o,bottom:a,wear:l,earrings:c})}function _d(i,e,t){return e.id==="colors"?js(i,{main:ss[t][0],other:ss[t][1]}):e.id==="bottom"&&tM.includes(t)&&eM.includes(i.top)?js(i,{bottom:t,top:0}):js(i,{[e.id]:t})}var eM=[7,8],tM=[0,1,3,4,8],nm=[1,2,3,4,14,17],im=[10,12,14];function yd(i,e,t){let n=_d(i,e,t);return delete n.gender,(e.id==="hair"||e.id==="hairColor")&&nm.includes(n.wear)&&(n.wear=0),(e.id==="beard"||e.id==="glasses"||e.id==="face")&&im.includes(n.wear)&&(n.wear=0),e.id==="earrings"&&[...nm,...im].includes(n.wear)&&(n.wear=0),e.id==="hairColor"&&(n.hair===0||n.hair===13)&&(n.hair=3),n}if(sm.length!==Ar.length||rm.length!==Ks.length||om.length!==ss.length)throw new Error("A colour has no name.");var cm=(i,e)=>i.others?.[e]??i.cut,bd=(i,e,t)=>fi(yd(i,e,t));var bi=i=>document.getElementById(i),nM={pt:{done:"Est\xE1 bom",undo:"Voltar atr\xE1s",die:"Outro \xE0 sorte",body:"O seu boneco. Arraste para o rodar.",parts:"O que mudar",of:(i,e,t,n)=>`${i}: ${e}, ${t} de ${n}`,die_said:"Outro boneco",ask:"Quem \xE9 o seu boneco?",why:"\xC9 s\xF3 o ponto de partida: todas as roupas e penteados continuam dispon\xEDveis. Pode mudar a resposta em Corpo. S\xF3 os jogos do Zwo a recebem, nunca os de outros criadores.",undone:"Como estava antes",sorry:"Este telem\xF3vel n\xE3o consegue desenhar o seu boneco."},en:{done:"Looks good",undo:"Undo",die:"Surprise me",body:"Your character. Drag to turn them around.",parts:"What to change",of:(i,e,t,n)=>`${i}: ${e}, ${t} of ${n}`,die_said:"Another one",ask:"Who is your character?",why:"It is only where you begin: all clothes and hair stay available. You can change the answer in Body. Only the games of Zwo receive it, and never those of other creators.",undone:"As it was",sorry:"This phone cannot draw your character."}},iM=250,sM=1.5,hm=128,rM=40,oM=900;async function aM(){await Mt.ready();let i=Mt.pt?"pt":"en",e=nM[i];document.documentElement.lang=i,Mt.calm&&document.body.classList.add("calm");let t=Mt.start?.data,n=()=>({dark:Mt.theme.dark,main:Mt.theme.main,pop:Mt.theme.pop});if(t?.face===!0){try{Mt.storage.set("face",tm(ka(t.look),hm,n()))}catch(K){console.warn(K)}Mt.exit();return}let s=Ba(t?.look)?t.look:(await Mt.player({look:!0})).look,r=Ba(s)?ka(s):Zd((await Mt.player()).id),{canvas:o,stage:a,tabs:l,choices:c,done:h,undo:p,die:d,told:u}={canvas:bi("body"),stage:bi("stage"),tabs:bi("tabs"),choices:bi("choices"),done:bi("done"),undo:bi("undo"),die:bi("die"),told:bi("told")};h.textContent=e.done,p.setAttribute("aria-label",e.undo),d.setAttribute("aria-label",e.die),o.setAttribute("aria-label",e.body),l.setAttribute("aria-label",e.parts);let g=()=>document.documentElement.style.setProperty("--glow",Mt.mix(Mt.theme.ground,Mt.theme.main,Mt.theme.dark?.34:.2));g();let x;try{x=new uh(o,n(),Mt.calm,r)}catch(K){console.warn(K);let fe=document.createElement("p");fe.id="sorry",fe.textContent=e.sorry,a.append(fe),document.body.classList.add("none"),Mt.painted();return}let m=[],f=()=>{if(document.body.classList.contains("asks"))return;let K=c.getBoundingClientRect(),fe;for(let ge of m){if(!ge.picture||ge.of===bd(r,ge.list,ge.n)||ge.of&&!x.still)continue;let Pe=ge.el.getBoundingClientRect();if(Pe.bottom>K.top&&Pe.top<K.bottom&&Pe.right>0&&Pe.left<innerWidth)return ge;fe??(fe=ge)}return fe},y=K=>{if(!K.picture)return;let fe=bd(r,K.list,K.n),ge=Math.min(320,Math.round((K.el.clientWidth||100)*Math.min(2,devicePixelRatio||1)));K.picture.width!==ge&&(K.picture.width=K.picture.height=ge),x.picture(yd(r,K.list,K.n),cm(K.list,K.n),K.picture),K.of=fe,K.picture.classList.add("there")},_=!t||typeof t.fresh=="boolean",b=_?Sr:Sr.map(K=>({...K,lists:K.lists.filter(fe=>fe.id!=="gender")})),S=b[0],M=()=>{for(let K of m){let fe=dh(r,K.list)===K.n;K.el.setAttribute("aria-checked",String(fe));let ge=m.filter(Pe=>Pe.list===K.list);K.el.tabIndex=fe||K.n===0&&!ge.some(Pe=>dh(r,Pe.list)===Pe.n)?0:-1}},v=K=>{S=K;for(let fe of l.children){let ge=fe.dataset.id===S.id;fe.setAttribute("aria-selected",String(ge)),fe.tabIndex=ge?0:-1,ge&&(l.scrollLeft=fe.offsetLeft-(l.clientWidth-fe.offsetWidth)/2)}c.textContent="",c.setAttribute("aria-label",S.name[i]),m=[];for(let fe of S.lists){let ge=document.createElement("div");ge.className=fe.words?"words":fe.row?"row":"grid",ge.setAttribute("role","radiogroup"),ge.setAttribute("aria-label",fe.name[i]);let Pe=fh(fe);Pe.forEach((Rt,gt)=>{let Nn=fe.names[Rt],xt=document.createElement("button");xt.type="button",xt.className="pick",xt.setAttribute("role","radio"),xt.setAttribute("aria-label",e.of(fe.name[i],Nn[i],gt+1,Pe.length));let Fn=fe.words?null:document.createElement("canvas");Fn?.setAttribute("aria-hidden","true"),xt.append(Fn??Nn[i]),xt.onclick=()=>H(fe,Rt),ge.append(xt),m.push({list:fe,n:Rt,el:xt,picture:Fn,of:""})}),c.append(ge)}M(),c.scrollTop=0;for(let fe of S.lists.some(ge=>ge.words)?S.lists.filter(ge=>ge.row):S.lists){let ge=m.find(Pe=>Pe.list===fe&&dh(r,fe)===Pe.n)?.el;ge&&(fe.row?ge.parentElement.scrollLeft=ge.offsetLeft-ge.parentElement.clientWidth/2+ge.offsetWidth/2:ge.offsetTop+ge.offsetHeight>c.scrollTop+c.clientHeight-20&&(c.scrollTop=ge.offsetTop-c.clientHeight/2+ge.offsetHeight/2))}x.closer(S.near)};b.forEach((K,fe)=>{let ge=document.createElement("button");ge.type="button",ge.dataset.id=K.id,ge.textContent=K.name[i],ge.setAttribute("role","tab"),ge.setAttribute("aria-controls","choices"),ge.onclick=()=>v(K),ge.onkeydown=Pe=>{let Rt={ArrowRight:1,ArrowLeft:-1}[Pe.key];if(!Rt)return;Pe.preventDefault();let gt=(fe+Rt+b.length)%b.length;v(b[gt]),l.children[gt].focus()},l.append(ge)});let w=[],E=Ba(s)?s:fi(r),C=()=>fi(r)===fi(ka(E))?E:fi(r),R=()=>Mt.storage.set("made",{steps:w.length,changed:C()!==E}),I=0,P=(K,fe,ge=!0)=>fi(K)===fi(r)?!1:(ge&&(w.push(r),w.length>rM&&w.shift()),r=K,p.hidden=!w.length,F(),x.dress(r,{near:fe.near,move:fe.glad[I++%fe.glad.length],mood:fe.mood,spins:fe.spins}),M(),R(),Mt.haptic("light"),!0),L=bi("ask");bi("asked").textContent=e.ask,bi("why").textContent=e.why;let F=()=>{let K=_&&!r.gender;document.body.classList.toggle("asks",K),L.hidden=!K};fh(Sr[0].lists[0]).forEach(K=>{let fe=document.createElement("button");fe.type="button",fe.textContent=xo[K][i],fe.onclick=()=>{P(lm(r,K,t?.fresh===!0),Sr[0]),v(b[0]),l.querySelector("[aria-selected=true]")?.focus({preventScroll:!0})},bi("answers").append(fe)});let H=(K,fe)=>{P(_d(r,K,fe),S)};c.onkeydown=K=>{let fe=m.find(gt=>gt.el===document.activeElement),ge={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[K.key];if(!fe||!ge)return;K.preventDefault();let Pe=fh(fe.list),Rt=Pe[(Pe.indexOf(fe.n)+ge+Pe.length)%Pe.length];H(fe.list,Rt),m.find(gt=>gt.list===fe.list&&gt.n===Rt)?.el.focus()};let B={...Sr[Sr.length-1],glad:["cheer","laugh","clap","dance"]},Y=0;d.onclick=()=>{P(am(r),B)&&(u.textContent=e.die_said),Mt.calm||(d.firstElementChild.style.transform=`rotate(${++Y*180}deg)`)};let G=()=>{let K=w.pop();K&&P(K,B,!1)&&(u.textContent=e.undone),p.hidden=!w.length};p.onclick=G,Mt.on("back",G);let N=null;o.onpointerdown=K=>{N={id:K.pointerId,x:K.clientX,at:performance.now()},o.setPointerCapture(K.pointerId),x.hold()},o.onpointermove=K=>{if(N?.id!==K.pointerId)return;let fe=performance.now();x.drag(K.clientX-N.x,(fe-N.at)/1e3),[N.x,N.at]=[K.clientX,fe]};let O=K=>{N?.id===K.pointerId&&(N=null,x.let())};o.onpointerup=o.onpointercancel=O,o.onkeydown=K=>{let fe={ArrowRight:45,ArrowLeft:-45}[K.key];fe&&x.turn(fe)};let z=!1;h.onclick=()=>{if(!z){z=!0;try{Mt.storage.set("face",x.face(r,hm))}catch(K){console.error(K)}Mt.storage.set("look",C()),x.cheer(),Mt.haptic("win"),setTimeout(()=>{Mt.exit(),z=!1},Mt.calm?0:oM)}};let ee=()=>{let K=a.getBoundingClientRect();x.size(K.width,K.height,Mt.insets.top)};addEventListener("resize",ee),Mt.on("insets",ee),Mt.on("theme",()=>{g(),x.wear(n());for(let K of m)K.of="";ee()}),F(),ee(),v(b[Math.max(0,b.findIndex(K=>K.id===!1))]),w.length||x.closer(B.near);let U=performance.now(),q=0,te=0,ae=0,ie=!1,xe=!1;o.addEventListener("webglcontextlost",K=>{K.preventDefault(),xe=!0}),o.addEventListener("webglcontextrestored",()=>{xe=!1,x.wear(n());for(let K of m)K.of=""});let Qe=K=>{if(requestAnimationFrame(Qe),K<ae)return;let fe=K-U,ge=Math.min(.1,Math.max(.001,fe/1e3));if(U=K,Mt.paused||xe||(q>3&&!ie&&!ae&&x.paced(fe),ae=!ae&&q>1&&fe>iM?performance.now()+Math.min(1e3,fe):0,ae))return;let Pe=q>1&&K>=te?f():void 0;ie=!!Pe,Pe&&(y(Pe),te=performance.now()+(performance.now()-K)*sM),x.frame(ge),++q===1&&(Mt.painted(x.gl.getContext()),x.hello())};requestAnimationFrame(Qe)}aM();})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/

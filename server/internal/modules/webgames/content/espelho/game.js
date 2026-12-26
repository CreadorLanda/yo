"use strict";(()=>{var Wp=Object.create;var oh=Object.defineProperty;var Xp=Object.getOwnPropertyDescriptor;var qp=Object.getOwnPropertyNames;var Yp=Object.getPrototypeOf,$p=Object.prototype.hasOwnProperty;var Zp=(i,e,t)=>e in i?oh(i,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):i[e]=t;var Jp=(i=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(i,{get:(e,t)=>(typeof require<"u"?require:e)[t]}):i)(function(i){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+i+'" is not supported')});var Kp=(i,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let s of qp(e))!$p.call(i,s)&&s!==t&&oh(i,s,{get:()=>e[s],enumerable:!(n=Xp(e,s))||n.enumerable});return i};var jp=(i,e,t)=>(t=i!=null?Wp(Yp(i)):{},Kp(e||!i||!i.__esModule?oh(t,"default",{value:i,enumerable:!0}):t,i));var At=(i,e,t)=>Zp(i,typeof e!="symbol"?e+"":e,t);var vr=globalThis;vr.FinalizationRegistry??(vr.FinalizationRegistry=class{register(){}unregister(){}});vr.WeakRef??(vr.WeakRef=class{constructor(i){this.it=i}deref(){return this.it}});var Sd=["#7856E5","#FE9E0E","#599EFE","#F85102","#139987","#E864C5","#41CE84","#A3503A"],Qp="#FFB90F",em=[.41222,.53633,.05145,.2119,.6807,.1074,.0883,.28172,.62998],tm=[.21045,.79362,-.00407,1.978,-2.42859,.45059,.0259,.78277,-.80868],nm=[1,.39634,.2158,1,-.10556,-.06385,1,-.08948,-1.29149],im=[4.07674,-3.30771,.23097,-1.26844,2.60976,-.34132,-.0042,-.70342,1.70761],Ma=(i,[e,t,n])=>[0,3,6].map(s=>i[s]*e+i[s+1]*t+i[s+2]*n),bd=[0,1,2];function sm(i){let e=i[0]==="#"?i.slice(1):"",t=e.length<6?e.replace(/./g,"$&$&"):e,n=e?bd.map(s=>parseInt(t.substr(s*2,2),16)):(i.match(/[\d.]+/g)??[]).map(Number);return bd.map(s=>{let r=(n[s]>=0?n[s]:128)/255;return r<.04045?r/12.92:((r+.055)/1.055)**2.4})}var ah=i=>Ma(tm,Ma(em,sm(i)).map(Math.cbrt)),Md=i=>Ma(im,Ma(nm,i).map(e=>e**3));function lh([i,e,t]){let n=1;for(;n>.02&&Md([i,e*n,t*n]).some(r=>r<-.001||r>1.001);)n-=.02;return`#${Md([i,e*n,t*n]).map(r=>r<.0031308?r*12.92:1.055*r**(1/2.4)-.055).map(r=>Math.round(Math.min(1,Math.max(0,r))*255+256).toString(16).slice(1)).join("")}`}function wd(i,e,t){let[n,s]=[ah(i),ah(e)];return lh(n.map((r,o)=>r+(s[o]-r)*Math.min(1,Math.max(0,t))))}function Ad(i,e){let[t,n,s]=ah(i),r=Math.atan2(s,n),o=Math.hypot(n,s)<.03,a=(l,c,h=r)=>lh(o?[l,0,0]:[l,c*Math.cos(h),c*Math.sin(h)]);return{dark:e,main:lh([t,n,s]),onMain:t<.58?a(.99,.005):a(.2,.035),pop:o||Math.abs(r+1.3)<.3?Qp:a(e?.83:.79,.165,r+Math.PI),ground:e?a(.175,.018):a(.977,.008),card:e?a(.245,.028):a(.932,.022),ink:e?a(.955,.01):a(.215,.035),dim:e?a(.73,.025):a(.48,.035)}}function Sa(){let i={};return{on(e,t){let n=i[e]??(i[e]=new Set);return n.add(t),()=>n.delete(t)},tell(e,...t){return i[e]?.forEach(n=>{try{n(...t)}catch(s){setTimeout(()=>{throw s})}}),i[e]?.size}}}var ui=()=>performance.now(),bi=JSON.stringify,Td=new Set;function Ln(i){Td.has(i)||console.warn(`[zwo] ${i}`),Td.add(i)}async function rm(){return location.protocol==="file:"?null:fetch("zwo-game.json").then(i=>i.json()).catch(()=>null)}async function Ed(i,e,t){let n=(await rm())?.permissions;n&&!n.includes(e)?Ln(`${i} takes the permission "${e}" in zwo-game.json.`):t||Ln(`${i} is not in this app yet. Ask zwo.can first.`)}function uo(i,e,t){let n="something that JSON cannot say";try{let s=bi(i??null,(r,o)=>(typeof o=="number"&&!isFinite(o)&&Ln(`${t} was given NaN or Infinity.`),o));if(s.length<=e)return s;n=`${s.length} characters, and ${e} is the most`}catch{}Ln(`${t} did nothing: it was given ${n}.`)}function Cd(i,e){for(let t=i.length-1;e[0]!=="msg"&&t>=0&&i[t][0]!=="msg";t--)if(i[t][0]===e[0]&&i[t][1]===e[1]){i[t]=e;return}i.push(e)}function ch(i,e,t){return typeof e=="number"?typeof i=="number"?i+(e-i)*t:e:typeof e!="object"||!e||typeof i!="object"||!i?e:Array.isArray(e)?e.map((n,s)=>ch(i[s],n,t)):Object.fromEntries(Object.entries(e).map(([n,s])=>[n,ch(i[n],s,t)]))}function Rd(i,e){let t=[{t:e,value:i}],n=50,s=0,r=90,o=e;return{push(a,l){let c=t[t.length-1],h=l-c.t-n;h>n*2?t.push({t:l-n,value:c.value},{t:l,value:a}):(s=Math.max(s*.97,Math.abs(h)),n+=h*.01,t.push({t:c.t+Math.max(1,n+h*.15),value:a})),t.splice(0,t.length-12)},read(a){let l=(a-o)*.05;r+=Math.min(l,Math.max(-l,n*1.5+s+8-r)),o=a;let c=a-r,h=t.length-1;for(;h>0&&t[h].t>c;)h--;let[p,d]=[t[h],t[h+1]];return d&&c>p.t?ch(p.value,d.value,(c-p.t)/(d.t-p.t)):p.value}}}function Pd(i,e){let t=()=>i.get("turn")??{id:"",seat:-1,count:0},n=l=>i.players.find(c=>c.seat>l)??i.players[0]??null,s=()=>i.players.find(l=>l.id===t().id)??n(t().seat),r=(l,c)=>l&&i.set("turn",{id:l.id,seat:l.seat,count:c}),o=()=>`${s()?.id} ${t().count}`,a=o();return{get player(){return s()},get isMine(){return!!s()?.isMe},get count(){return t().count},next(l){let c=s();c?.isMe||i.isHost?r(l??n(c?.seat??-1),t().count+1):Ln("turns.next did nothing: it is not your turn. See turns.isMine.")},peek(){let{id:l,count:c}=t();l&&i.isHost&&s()?.id!==l&&r(s(),c),o()!==a&&(a=o(),e(s()))}}}var hh=(i,e,t)=>t==null?i.delete(e):i.set(e,t);function om(i){let e=2166136261;for(let t of i)e=Math.imul(e^t.charCodeAt(0),16777619);return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/2**32}function Id(i,e,t){let n=new Map,s=new Map,r=new Map,o=new Map,a=Sa(),l=[],c=[],h=[],p=[],d,f=null,g=!1,x=0,u=0,m=0,_=0,M,y=a.tell,S=()=>{let U=[...n.values()];h=U.filter(F=>!F.watching).sort((F,Z)=>F.seat-Z.seat),p=U.filter(F=>F.watching)},b=U=>{let F=new Map,Z={id:U,own:F,tracks:new Map,get watching(){return Z.seat===null},get color(){return Z.watching?"#889":Sd[Z.seat%8]},get isMe(){return Z===d},get isHost(){return Z===f},get:((H,V)=>F.get(H)??V),set(H,V){Z===d?A("mine",H,V):Ln("Only room.me can be set.")}};return n.set(U,Z),Z},v=U=>{if(!g&&!d.watching)return!0;Ln(`${U} did nothing: ${g?"this room is over":"you are watching"}.`)},w=()=>c.length&&e(c.splice(0)),C=U=>{c.length||queueMicrotask(w),Cd(c,U)},A=(U,F,Z)=>{let H=`room.${U==="set"?"":"me."}set("${F}", \u2026)`,V=U==="set"?16384:8192-bi([...d.own].filter(de=>de[0]!==F)).length-F.length,$=v(H)&&uo(Z,V,H);if(!$||r.get(U+F)===$)return;r.set(U+F,$);let j=JSON.parse($),te=U==="set"?s:d.own;hh(te,F,j),U==="set"&&o.set(F,[$,ui()]),C(j===null?[U,F]:[U,F,j]),queueMicrotask(()=>{U==="set"?y("state",F,te.get(F),d):y("player",d,F,te.get(F)),M?.peek()})},R=U=>{let F=n.get(U)??null;F!==f&&(f=F,y("host",F))},L=({id:U,name:F,avatar:Z,look:H,seat:V})=>{let $=n.get(U),j=$??b(U),{seat:te,away:de}=j,Be=j.name!==F||j.avatarUrl!==Z||j.look!==H;Object.assign(j,{name:F,avatarUrl:Z,look:H,seat:V,away:!1}),S(),$?(te!==V&&y("seat",j),Be&&y("person",j)):y("join",j),de&&y("away",j)},P=(U,F)=>{let Z=n.get(U);if(!(!Z||Z===d)){if(F){Z.away=!0,y("away",Z);return}n.delete(U),S(),y("leave",Z),f===Z&&R(h[0]?.id)}},D=(U,F,Z)=>{let H=bi(F??null),V=r.get(`set${U}`),[$,j]=o.get(U)??[];V===H||Z===d&&$!==H&&ui()-j<1e3||(r.set(`set${U}`,H),hh(s,U,F),y("state",U,s.get(U),Z??null))},O=(U,F,Z)=>{!U||U===d||(hh(U.own,F,Z),U.own.has(F)?U.tracks.get(F)?.push(Z,ui()):U.tracks.delete(F),y("player",U,F,U.own.get(F)))},W=(U,F={},Z)=>{for(let H of[...U.keys()])H in F||Z(H,null);for(let H in F)bi(U.get(H))!==bi(F[H])&&Z(H,F[H])},k=({people:U,clock:F,state:Z,mine:H,host:V,me:$,seed:j})=>{x=F-ui(),u!==j&&(m=0),u=j;for(let te of[...n.keys()])U.some(de=>de.id===te)||P(te);U.forEach(L);for(let te of n.values())W(te.own,H[te.id],(de,Be)=>O(te,de,Be));d=n.get($)??d,W(s,Z,D),R(V)},q=U=>{g||(g=!0,y("end",U))},z={here:k,in:L,out:P,seat(U,F){let Z=n.get(U);Z&&L({...Z,id:U,avatar:Z.avatarUrl,seat:F})},host:R,msg(U,F){let Z=n.get(U);Z&&!y("message",Z,F)&&l.length<256&&l.push([Z,F])},clock(U){x=U-ui()},set:(U,F,Z)=>D(U,F,n.get(Z)),mine:(U,F,Z)=>O(n.get(U),F,Z),back:U=>y("back",U),slow:()=>Ln("Dropped: at most 60 messages a second. See room.me.set."),end:q};k(i);let N={get me(){return d},get players(){return h},get watchers(){return p},get host(){return f},get isHost(){return f===d},on(U,F){return U==="message"&&queueMicrotask(()=>l.splice(0).forEach(Z=>y("message",...Z))),a.on(U,F)},send(U,{to:F,fast:Z}={}){let H=v("room.send")&&uo(U,16384,"room.send"),V=F&&[].concat(F).map($=>$.id);H&&C(["msg",JSON.parse(H),{to:V,fast:Z}])},set:(U,F)=>A("set",U,F),get:((U,F)=>s.get(U)??F),all:()=>Object.fromEntries(s),smooth:((U,F,Z)=>{let{own:H,tracks:V}=U,$=H.get(F);if(U===d||$===void 0)return $??Z;let j=V.get(F);return j||V.set(F,j=Rd($,ui())),j.read(ui())}),time:()=>m=Math.max(m,ui()+x),random:U=>om(`${u} ${U??`#${_++}`}`),turns:()=>M??(M=Pd(N,U=>y("turn",U))),leave(){g||(w(),q("left"),t())}};return{room:N,over:()=>g,hear(U){for(let[F,...Z]of U){let H=z[F];H&&!g&&H(...Z)}g||M?.peek()}}}var Ld="1.0.0";var am=1,lm=6e3;function Dd(i,e){let t={theme:{dark:!1,main:"#5B3DF5"},insets:[0,0,0,0],name:"Player",lang:"en",calm:!1},n=!1,s,r,o=0,a=[],l=new Map,c=x=>{s=x,a.splice(0).forEach(x)},h=(x,u)=>{let m={type:x,...u};if(s)return s(m);a.push(m),g()},p=x=>{if(x.id!==void 0){l.get(x.id)?.(x),l.delete(x.id);return}x.hello&&(t={...t,...x.hello}),i(x)},d=async()=>{let x={hello:t,say:({type:u,id:m})=>u==="ask"&&p({id:m})};try{x=(await e()).standIn(u=>n||p(u))}catch{Ln("For rooms and storage here, put zwo-alone.js beside zwo.js.")}n||(t=x.hello,c(x.say))},f=async()=>{let x=window,u=x.ReactNativeWebView;if(!u&&parent===window)return d();await new Promise(m=>{let _=setTimeout(()=>{d().then(m)},lm),M=(S,b)=>{S?.zwo==="hello"&&(clearTimeout(_),n=!0,c(v=>b(bi(v))),p({say:"theme",hello:S.hello}),m())},y={zwo:"here",v:am,sdk:Ld};if(u){x.zwoHear=S=>n?p(S):M(S,b=>u.postMessage(b)),u.postMessage(bi(y));return}addEventListener("message",({source:S,ports:[b],data:v})=>{S!==parent||!b||n||(b.onmessage=w=>p(w.data),M(v,w=>b.postMessage(w)))}),parent.postMessage(y,"*")})},g=()=>r??(r=f());return{who:()=>t,inApp:()=>n,open:g,tell:h,async ask(x,u){await g();let m=++o,{value:_,error:M}=await new Promise(y=>{l.set(m,y),h(x==="share"&&!t.caps?x:"ask",{id:m,what:x,...u})});return M&&Ln(`"${x}" did not work: ${M}.`),_}}}var Nd={player:["player","profile.basic"],rooms:["join","rooms"],invite:["invite","rooms"],leaderboard:["score","leaderboard"],share:["share","share"]},cm=/^[a-z][\w.-]{0,39}$/i;function Fd(i,e){let t=Sa(),n=!1,s,r="",o=!1,a=!1,l=1,c=0,h=Dd(({say:N,room:U})=>{N==="theme"?_():N&&(N!=="look"&&(n=N==="pause")&&D(),t.tell(N)),U&&b(U)},i),{open:p,tell:d,ask:f,who:g}=h,x=()=>{let{dark:N,main:U}=g().theme,F=U+N+m();return s?.from!==F&&(s={from:F,theme:Ad(U,N)}),s.theme},u=()=>{let[N,U,F,Z]=g().insets;return{top:N,right:U,bottom:F,left:Z}},m=()=>g().letters??1,_=()=>{let[N,U]=[s,r],F={...x(),...u(),letters:m()};r=g().insets.join();for(let[Z,H]of Object.entries(F))document.documentElement.style.setProperty(`--zwo-${Z.replace("M","-m")}`,Z in u()?`${H}px`:`${H}`);o&&(s!==N&&t.tell("theme"),r!==U&&t.tell("insets"))},M,y=null,S=null,b=N=>{let U=N.findIndex(([F])=>F==="here");S&&U>=0&&(M=e(N[U][1],F=>d("room",{do:F}),()=>{f("leave")}),S(M.room),S=null,N=N.slice(U+1)),M?.hear(N)},v=async()=>{if(M&&!M.over())return M.room;let N=new Promise(U=>S=U);return!await z("rooms")||!await f("join")?null:(setTimeout(()=>S?.(null),3e4),N)},w=()=>{a||requestAnimationFrame(()=>d("painted")),a=!0},C=()=>o&&setTimeout(()=>l===1&&w(),1e3),A=new Set,R=(N,U)=>{A.size>=20||A.has(N)||(A.add(N),d("error",{message:N,stack:U?.stack?.slice(0,2e3)}))};if(typeof window<"u"){let{addEventListener:N}=window;N("error",({message:U,error:F})=>R(U,F)),N("unhandledrejection",({reason:U})=>R(String(U?.message??U),U)),N("pagehide",()=>D())}let L=new Set,P=()=>{var N;return(N=g()).store??(N.store={})},D=()=>{L.forEach(N=>d("store",{key:N,value:P()[N]})),L.clear()},O=(N,U)=>{P()[N]=U,U===void 0&&delete P()[N],L.size||setTimeout(D,250),L.add(N)},W=(N,U)=>{let F=`zwo.storage.set("${N}", \u2026)`,Z=uo(U,65536,F);if(!Z)return!1;let H={...P(),[N]:JSON.parse(Z)},V=cm.test(N)&&Object.keys(H).length<=64&&bi(H).length<=65536;return V?O(N,H[N]??void 0):Ln(`${F} did nothing: at most 64 names of 40 letters, and 64 KB.`),V},k=N=>{let{caps:U,share:F}=g();return U?U.includes(Nd[N][0]):N==="share"&&F!==!1},q=new Set,z=async N=>(await p(),!q.has(N)&&(!k(N)||!h.inApp())&&Ed(`zwo.${N}`,Nd[N][1],k(N)),q.add(N),k(N));return{async ready(){await p(),!o&&(_(),o=!0,d("alive"),setInterval(d,1e3,"alive"),C())},get inApp(){return h.inApp()},get theme(){return x()},get insets(){return u()},get lang(){return g().lang},get pt(){return/^pt/i.test(g().lang)},get calm(){return g().calm},get letters(){return m()},get paused(){return n},get start(){return g().start},can:k,async player(N){let U=await z("player")&&await f("player",N),{id:F,name:Z=g().name,avatar:H,look:V}=U||{};return{id:F??"me",name:Z||"Player",avatarUrl:H,look:V}},rooms:{join:()=>y??(y=v().finally(()=>y=S=null))},leaderboard:{submit:async N=>await z("leaderboard")&&await f("score",N)||null,top:async N=>await z("leaderboard")&&await f("scores",N)||[]},storage:{get:((N,U)=>(N in{}?null:P()[N])??U),set:W,remove:N=>O(N),keys:()=>Object.keys(P())},invite:async()=>await z("invite")&&await f("invite")===!0,share:async N=>await z("share")&&await f("share",{card:N})===!0,exit(){D(),d("exit")},haptic(N){ui()<c||(c=ui()+40,d("haptic",{kind:N}))},progress(N){let U=Math.min(1,Math.max(0,N||0));U===l||U<1&&Math.abs(U-l)<.01||(l=U,d("progress",{done:l}),C())},painted(N){a||N?.readPixels(0,0,1,1,N.RGBA,N.UNSIGNED_BYTE,new Uint8Array(4)),w()},on:t.on,mix:wd}}var vt=Fd(()=>import("./alone.js"),Id);var Me=(i,e)=>({pt:i,en:e}),_r=["#57382D","#6F4736","#88573E","#A16A49","#B77F58","#CD9A72","#DEB591","#EDCEB3"],$s=["#1D1713","#36241B","#543422","#7C452B","#B15D2D","#CF9E4C","#BEC5CC","#4963B3"],Aa=[Me("Careca","Bald"),Me("Rente","Close crop"),Me("Degrad\xEA alto","High fade"),Me("Afro","Afro"),Me("Afro grande","Big afro"),Me("Dois puxos","Two puffs"),Me("Puxo alto","High puff"),Me("Tran\xE7as soltas","Box braids"),Me("Tran\xE7as nag\xF4","Cornrows"),Me("Tran\xE7as curtas com missangas","Short braids with beads"),Me("N\xF3s bantu","Bantu knots"),Me("Twists","Twists"),Me("Rastas","Locs"),Me("Len\xE7o","Head wrap"),Me("Liso comprido","Long and straight"),Me("Liso curto com franja","Bob with a fringe"),Me("Encaracolado","Curls"),Me("Risco ao lado","Side parting"),Me("Rabo de cavalo","Ponytail"),Me("Crista afro","Frohawk")],Ta=[Me("Olhos redondos","Round eyes"),Me("Pestanas","Lashes"),Me("Sardas","Freckles"),Me("Olhar calmo","Calm eyes"),Me("Sobrancelhas fortes","Strong brows"),Me("Sinal","Beauty mark"),Me("Bochechas","Rosy cheeks"),Me("Dentes separados","Gap teeth")],Ea=[Me("T-shirt","T-shirt"),Me("Camisa de pano","Print shirt"),Me("Camisola com capuz","Hoodie"),Me("Camisola de futebol","Football shirt"),Me("Al\xE7as","Tank top"),Me("\xC0s riscas","Striped top"),Me("Jardineiras","Overalls"),Me("Vestido","Dress"),Me("Vestido de pano","Print dress"),Me("Casaco","Jacket"),Me("Camisola de l\xE3","Jumper"),Me("Bata","School coat"),Me("Imperme\xE1vel","Raincoat"),Me("T\xFAnica bordada","Embroidered tunic")],Ca=[Me("Cal\xE7\xF5es","Shorts"),Me("Cal\xE7\xF5es de futebol","Football shorts"),Me("Cal\xE7as de ganga","Jeans"),Me("Saia","Skirt"),Me("Pano \xE0 volta","Wrapped cloth"),Me("Leggings","Leggings"),Me("Cal\xE7as largas","Baggy trousers"),Me("Fato de treino","Tracksuit"),Me("Saia de pregas","Pleated skirt"),Me("Cal\xE7as de pano","Print trousers")],Ra=[Me("Descal\xE7o","Barefoot"),Me("T\xE9nis","Trainers"),Me("T\xE9nis de cano alto","High-tops"),Me("Botas","Boots"),Me("Chinelos","Flip-flops"),Me("Sapatos com meias","Shoes and socks"),Me("Sand\xE1lias","Sandals"),Me("Chuteiras","Football boots")],Pa=[Me("Nada","Nothing"),Me("Bon\xE9","Cap"),Me("Bon\xE9 para tr\xE1s","Cap, backwards"),Me("Chap\xE9u de palha","Straw hat"),Me("Gorro","Beanie"),Me("\xD3culos","Glasses"),Me("\xD3culos de sol","Sunglasses"),Me("Auscultadores","Headphones"),Me("Coroa","Crown"),Me("Flor","Flower"),Me("M\xE1scara de madeira","Wooden mask"),Me("Fita","Headband"),Me("\xD3culos de mergulho","Goggles"),Me("Orelhas de gato","Cat ears"),Me("Capacete","Helmet"),Me("La\xE7o","Bow"),Me("Chap\xE9u de festa","Party hat")],ns=[["#6558E0","#FEBF32"],["#D9553F","#F1E7D2"],["#0587AC","#F6D56B"],["#47944C","#F4EEE0"],["#F8B734","#323866"],["#E98095","#723459"],["#2C6194","#EF774B"],["#67C9B1","#483E74"],["#E7DDC8","#C66846"],["#7A2B56","#F2C681"],["#DC7533","#21374E"],["#AC2F3B","#EBDDB9"],["#5AA8D4","#F4EEE0"],["#587339","#FBC959"],["#333961","#5FCEB3"],["#E8A7CB","#724AAB"],["#F1EEE7","#3F69D3"],["#BB6AB4","#EDE091"],["#128585","#FFE2CB"],["#F27636","#6A3F86"]],fo=[["s","skin",_r.length],["h","hair",Aa.length],["k","hairColor",$s.length],["f","face",Ta.length],["t","top",Ea.length],["b","bottom",Ca.length],["o","shoes",Ra.length],["w","wear",Pa.length],["n","number",100]],hm=16,um=/^#?([0-9a-f]{6})$/i,wa=(i,e)=>{let t=um.exec(String(i??""));return t?`#${t[1].toUpperCase()}`:e},uh={skin:2,hair:1,hairColor:0,face:0,top:0,bottom:0,shoes:1,wear:0,main:ns[0][0],other:ns[0][1]};function Zs(i){let{newer:e={}}=i,t=fo.map(([r,o])=>{let a=e[r]&&e[r].as===i[o]?e[r].is:i[o];return a===void 0?"":`${r}${Math.max(0,Math.round(a))}`}),n=Object.keys(e).filter(r=>!fo.some(([o])=>o===r)).slice(0,hm-fo.length);return`1.${[...t,...n.map(r=>r+e[r].is)].join("")}.${wa(i.main,uh.main).slice(1)}.${wa(i.other,uh.other).slice(1)}`}var Ia=i=>typeof i=="string"&&i.length<=96&&/^1\.(?:[a-z]\d{1,3}){0,16}\.[0-9A-F]{6}\.[0-9A-F]{6}$/.test(i);function La(i,e=uh){if(typeof i!="string"||i.length>120)return{...e};let[t,n="",s,r]=i.split(".");if(t!=="1")return{...e};let o={...e,main:wa(s,e.main),other:wa(r,e.other)},a={};for(let[,l,c]of n.matchAll(/([a-z])(\d{1,3})/g)){let h=fo.find(([d])=>d===l),p=Number(c);delete a[l],h?p<h[2]?o[h[1]]=p:a[l]={is:p,as:o[h[1]]}:a[l]={is:p}}return Object.keys(a).length?o.newer=a:delete o.newer,o}function yr(i,e){let{newer:t,...n}=i,s=Object.entries(t??{}).filter(([r])=>!fo.some(([o,a])=>o===r&&a in e));return{...n,...e,...s.length?{newer:Object.fromEntries(s)}:{}}}function dh(i=Math.random){let e=o=>Math.min(o-1,Math.floor(i()*o)),[t,n]=ns[e(ns.length)],s=Math.min(7,Math.floor(i()**1.7*8)),r=i()<.72?e(3):e($s.length);return{skin:s,hair:e(Aa.length),hairColor:r,face:e(Ta.length),top:e(Ea.length),bottom:e(Ca.length),shoes:e(Ra.length),wear:i()<.6?0:1+e(Pa.length-1),number:1+e(23),main:t,other:n}}function Ud(i){let e=2166136261;for(let t=0;t<i.length;t++)e=Math.imul(e^i.charCodeAt(t),16777619);return dh(()=>{e=e+1831565813|0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296})}var pf=0,Yh=1,mf=2;var ir=1,gf=2,Gr=3,vn=0,On=1,_n=2,sr=0,Hr=1,zo=2,$h=3,Zh=4,Wr=5;var rr=100,xf=101,vf=102,_f=103,yf=104,Vo=200,or=201,bf=202,Mf=203,Jh=204,Go=205,Sf=206,wf=207,Af=208,Tf=209,Ef=210,Cf=211,Rf=212,Pf=213,If=214,ll=0,cl=1,hl=2,Fr=3,ul=4,dl=5,fl=6,pl=7,kl=0,Lf=1,Df=2,Xi=0,Kh=1,jh=2,Qh=3,eu=4,tu=5,nu=6,iu=7;var su=300,ps=301,Ns=302,Ho=303,Wo=304,Rs=1e3,Bi=1001,ml=1002,Ot=1003,zl=1004;var ru=1005;var Bt=1006,Nf=1007;var Bn=1008;var Vn=1009,ou=1010,au=1011,Xr=1012,Vl=1013,mi=1014,Tn=1015,Ei=1016,Gl=1017,Hl=1018,ar=1020,lu=35902,cu=35899,hu=1021,uu=1022,qt=1023,Vi=1026,qi=1027,du=1028,Xo=1029,Fs=1030,Wl=1031;var Xl=1033,qo=33776,Yo=33777,$o=33778,Zo=33779,ql=35840,Yl=35841,$l=35842,Zl=35843,Jl=36196,Kl=37492,jl=37496,Ql=37488,ec=37489,Jo=37490,tc=37491,nc=37808,ic=37809,sc=37810,rc=37811,oc=37812,ac=37813,lc=37814,cc=37815,hc=37816,uc=37817,dc=37818,fc=37819,pc=37820,mc=37821,gc=36492,xc=36494,vc=36495,_c=36283,yc=36284,Ko=36285,bc=36286;var vo=2300,gl=2301,ol=2302,kh=2303,zh=2400,Vh=2401,Gh=2402;var Ff=3200;var Mc=0,Uf=1,ms="",Dn="srgb",_o="srgb-linear",yo="linear",St="srgb";var al=7680;var Of=519,Bf=512,kf=513,zf=514,fu=515,Vf=516,Gf=517,pu=518,mu=519,Hf=35044,gs=35048;var gu="300 es",fi=2e3,Ur=2001;function dm(i){for(let e=i.length-1;e>=0;--e)if(i[e]>=65535)return!0;return!1}function Od(i,e){let t=i.length;for(i.push(e);t>0;){let n=t-1>>1;if(i[n]<=e)break;i[t]=i[n],t=n}i[t]=e}function Bd(i){let e=i[0],t=i.pop(),n=i.length;if(n===0)return e;let s=0,r;for(;(r=2*s+1)<n&&(r+1<n&&i[r+1]<i[r]&&r++,!(i[r]>=t));)i[s]=i[r],s=r;return i[s]=t,e}var fm={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(fm.Float16Array=Float16Array);function pm(i){return ArrayBuffer.isView(i)&&!(i instanceof DataView)}function bo(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Wf(){let i=bo("canvas");return i.style.display="block",i}var kd={},Or=null;function xu(...i){let e="THREE."+i.shift();Or?Or("log",e,...i):console.log(e,...i)}function Xf(i){let e=i[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=i[1];t&&t.isStackTrace?i[0]+=" "+t.getLocation():i[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return i}function Ye(...i){i=Xf(i);let e="THREE."+i.shift();if(Or)Or("warn",e,...i);else{let t=i[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...i)}}function Xe(...i){i=Xf(i);let e="THREE."+i.shift();if(Or)Or("error",e,...i);else{let t=i[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...i)}}function ki(...i){let e=i.join(" ");e in kd||(kd[e]=!0,Ye(...i))}function qf(i,e,t){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(e,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}var Yf={[ll]:ll,[hl]:fl,[ul]:ul,[Fr]:dl,[cl]:cl,[fl]:hl,[pl]:pl,[dl]:Fr},Gi=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n===void 0?!1:n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let s=n[e];if(s!==void 0){let r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let s=n.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,e);e.target=null}}},Sn=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var fh=Math.PI/180,xl=180/Math.PI;function jo(){let i=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Sn[i&255]+Sn[i>>8&255]+Sn[i>>16&255]+Sn[i>>24&255]+"-"+Sn[e&255]+Sn[e>>8&255]+"-"+Sn[e>>16&15|64]+Sn[e>>24&255]+"-"+Sn[t&63|128]+Sn[t>>8&255]+"-"+Sn[t>>16&255]+Sn[t>>24&255]+Sn[n&255]+Sn[n>>8&255]+Sn[n>>16&255]+Sn[n>>24&255]).toLowerCase()}function lt(i,e,t){return Math.max(e,Math.min(t,i))}function mm(i,e){return(i%e+e)%e}function ph(i,e,t){return(1-t)*i+t*e}function Sc(i){return Math.pow(2,Math.floor(Math.log2(i)))}function vu(i){switch(i.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function gm(i,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return i;let t=vu(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(i/t,-1)}function xm(i,e){if(e.constructor===Float32Array||typeof Float16Array<"u"&&e.constructor===Float16Array)return i;let t=vu(e);if(t===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(i*t)}var Su=class Su{constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6],this.y=s[1]*t+s[4]*n+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(lt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(lt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),s=Math.sin(t),r=this.x-e.x,o=this.y-e.y;return this.x=r*n-o*s+e.x,this.y=r*s+o*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Su.prototype.isVector2=!0;var Ve=Su,Hi=class{constructor(e=0,t=0,n=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=s}static slerpFlat(e,t,n,s,r,o,a){let l=n[s+0],c=n[s+1],h=n[s+2],p=n[s+3],d=r[o+0],f=r[o+1],g=r[o+2],x=r[o+3];if(p!==x||l!==d||c!==f||h!==g){let u=l*d+c*f+h*g+p*x;u<0&&(d=-d,f=-f,g=-g,x=-x,u=-u);let m=1-a;if(u<.9995){let _=Math.acos(u),M=Math.sin(_);m=Math.sin(m*_)/M,a=Math.sin(a*_)/M,l=l*m+d*a,c=c*m+f*a,h=h*m+g*a,p=p*m+x*a}else{l=l*m+d*a,c=c*m+f*a,h=h*m+g*a,p=p*m+x*a;let _=1/Math.sqrt(l*l+c*c+h*h+p*p);l*=_,c*=_,h*=_,p*=_}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=p}static multiplyQuaternionsFlat(e,t,n,s,r,o){let a=n[s],l=n[s+1],c=n[s+2],h=n[s+3],p=r[o],d=r[o+1],f=r[o+2],g=r[o+3];return e[t]=a*g+h*p+l*f-c*d,e[t+1]=l*g+h*d+c*p-a*f,e[t+2]=c*g+h*f+a*d-l*p,e[t+3]=h*g-a*p-l*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,s){return this._x=e,this._y=t,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,s=e._y,r=e._z,o=e._order,a=Math.cos,l=Math.sin,c=a(n/2),h=a(s/2),p=a(r/2),d=l(n/2),f=l(s/2),g=l(r/2);switch(o){case"XYZ":this._x=d*h*p+c*f*g,this._y=c*f*p-d*h*g,this._z=c*h*g+d*f*p,this._w=c*h*p-d*f*g;break;case"YXZ":this._x=d*h*p+c*f*g,this._y=c*f*p-d*h*g,this._z=c*h*g-d*f*p,this._w=c*h*p+d*f*g;break;case"ZXY":this._x=d*h*p-c*f*g,this._y=c*f*p+d*h*g,this._z=c*h*g+d*f*p,this._w=c*h*p-d*f*g;break;case"ZYX":this._x=d*h*p-c*f*g,this._y=c*f*p+d*h*g,this._z=c*h*g-d*f*p,this._w=c*h*p+d*f*g;break;case"YZX":this._x=d*h*p+c*f*g,this._y=c*f*p+d*h*g,this._z=c*h*g-d*f*p,this._w=c*h*p-d*f*g;break;case"XZY":this._x=d*h*p-c*f*g,this._y=c*f*p-d*h*g,this._z=c*h*g+d*f*p,this._w=c*h*p+d*f*g;break;default:Ye("Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,s=Math.sin(n);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],s=t[4],r=t[8],o=t[1],a=t[5],l=t[9],c=t[2],h=t[6],p=t[10],d=n+a+p;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(o-s)*f}else if(n>a&&n>p){let f=2*Math.sqrt(1+n-a-p);this._w=(h-l)/f,this._x=.25*f,this._y=(s+o)/f,this._z=(r+c)/f}else if(a>p){let f=2*Math.sqrt(1+a-n-p);this._w=(r-c)/f,this._x=(s+o)/f,this._y=.25*f,this._z=(l+h)/f}else{let f=2*Math.sqrt(1+p-n-a);this._w=(o-s)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(lt(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let s=Math.min(1,t/n);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,s=e._y,r=e._z,o=e._w,a=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+o*a+s*c-r*l,this._y=s*h+o*l+r*a-n*c,this._z=r*h+o*c+n*l-s*a,this._w=o*h-n*a-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,s=e._y,r=e._z,o=e._w,a=this.dot(e);a<0&&(n=-n,s=-s,r=-r,o=-o,a=-a);let l=1-t;if(a<.9995){let c=Math.acos(a),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this._onChangeCallback()}else this._x=this._x*l+n*t,this._y=this._y*l+s*t,this._z=this._z*l+r*t,this._w=this._w*l+o*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},wu=class wu{constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(zd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(zd.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*s,this.y=r[1]*t+r[4]*n+r[7]*s,this.z=r[2]*t+r[5]*n+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=e.elements,o=1/(r[3]*t+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*s+r[12])*o,this.y=(r[1]*t+r[5]*n+r[9]*s+r[13])*o,this.z=(r[2]*t+r[6]*n+r[10]*s+r[14])*o,this}applyQuaternion(e){let t=this.x,n=this.y,s=this.z,r=e.x,o=e.y,a=e.z,l=e.w,c=2*(o*s-a*n),h=2*(a*t-r*s),p=2*(r*n-o*t);return this.x=t+l*c+o*p-a*h,this.y=n+l*h+a*c-r*p,this.z=s+l*p+r*h-o*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*s,this.y=r[1]*t+r[5]*n+r[9]*s,this.z=r[2]*t+r[6]*n+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this.z=lt(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this.z=lt(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(lt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,s=e.y,r=e.z,o=t.x,a=t.y,l=t.z;return this.x=s*l-r*a,this.y=r*o-n*l,this.z=n*a-s*o,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return mh.copy(this).projectOnVector(e),this.sub(mh)}reflect(e){return this.sub(mh.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(lt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,s=this.z-e.z;return t*t+n*n+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let s=Math.sin(t)*e;return this.x=s*Math.sin(n),this.y=Math.cos(t)*e,this.z=s*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};wu.prototype.isVector3=!0;var Y=wu,mh=new Y,zd=new Hi,Au=class Au{constructor(e,t,n,s,r,o,a,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,o,a,l,c)}set(e,t,n,s,r,o,a,l,c){let h=this.elements;return h[0]=e,h[1]=s,h[2]=a,h[3]=t,h[4]=r,h[5]=l,h[6]=n,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,o=n[0],a=n[3],l=n[6],c=n[1],h=n[4],p=n[7],d=n[2],f=n[5],g=n[8],x=s[0],u=s[3],m=s[6],_=s[1],M=s[4],y=s[7],S=s[2],b=s[5],v=s[8];return r[0]=o*x+a*_+l*S,r[3]=o*u+a*M+l*b,r[6]=o*m+a*y+l*v,r[1]=c*x+h*_+p*S,r[4]=c*u+h*M+p*b,r[7]=c*m+h*y+p*v,r[2]=d*x+f*_+g*S,r[5]=d*u+f*M+g*b,r[8]=d*m+f*y+g*v,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8];return t*o*h-t*a*c-n*r*h+n*a*l+s*r*c-s*o*l}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],p=h*o-a*c,d=a*l-h*r,f=c*r-o*l,g=t*p+n*d+s*f;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return e[0]=p*x,e[1]=(s*c-h*n)*x,e[2]=(a*n-s*o)*x,e[3]=d*x,e[4]=(h*t-s*l)*x,e[5]=(s*r-a*t)*x,e[6]=f*x,e[7]=(n*l-c*t)*x,e[8]=(o*t-n*r)*x,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,s,r,o,a){let l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*o+c*a)+o+e,-s*c,s*l,-s*(-c*o+l*a)+a+t,0,0,1),this}scale(e,t){return ki("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(gh.makeScale(e,t)),this}rotate(e){return ki("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(gh.makeRotation(-e)),this}translate(e,t){return ki("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(gh.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<9;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}};Au.prototype.isMatrix3=!0;var Ze=Au,gh=new Ze,Vd=new Ze().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Gd=new Ze().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function vm(){let i={enabled:!0,workingColorSpace:_o,spaces:{},convert:function(s,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===St&&(s.r=ls(s.r),s.g=ls(s.g),s.b=ls(s.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===St&&(s.r=Nr(s.r),s.g=Nr(s.g),s.b=Nr(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===ms?yo:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,o){return s.copy(this.spaces[o].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[_o]:{primaries:e,whitePoint:n,transfer:yo,toXYZ:Vd,fromXYZ:Gd,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Dn},outputColorSpaceConfig:{drawingBufferColorSpace:Dn}},[Dn]:{primaries:e,whitePoint:n,transfer:St,toXYZ:Vd,fromXYZ:Gd,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Dn}}}),i}var at=vm();function ls(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function Nr(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}var br,vl=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{br===void 0&&(br=bo("canvas")),br.width=e.width,br.height=e.height;let s=br.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),n=br}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=bo("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let s=n.getImageData(0,0,e.width,e.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=ls(r[o]/255)*255;return n.putImageData(s,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(ls(t[n]/255)*255):t[n]=ls(t[n]);return{data:t,width:e.width,height:e.height}}else return Ye("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},_m=0,Br=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:_m++}),this.uuid=jo(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width||0,t.height||0,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push(xh(s[o].image)):r.push(xh(s[o]))}else r=xh(s);n.url=r}return t||(e.images[this.uuid]=n),n}};function xh(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?vl.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(Ye("Texture: Unable to serialize Texture."),{})}var ym=0,vh=new Y,Un=class i extends Gi{constructor(e=i.DEFAULT_IMAGE,t=i.DEFAULT_MAPPING,n=Bi,s=Bi,r=Bt,o=Bn,a=qt,l=Vn,c=i.DEFAULT_ANISOTROPY,h=ms){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:ym++}),this.uuid=jo(),this.name="",this.source=new Br(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new Ve(0,0),this.repeat=new Ve(1,1),this.center=new Ve(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ze,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(vh).x}get height(){return this.source.getSize(vh).y}get depth(){return this.source.getSize(vh).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){Ye(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){Ye(`Texture.setValues(): property '${t}' does not exist.`);continue}s&&n&&s.isVector2&&n.isVector2||s&&n&&s.isVector3&&n.isVector3||s&&n&&s.isMatrix3&&n.isMatrix3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==su)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Rs:e.x=e.x-Math.floor(e.x);break;case Bi:e.x=e.x<0?0:1;break;case ml:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Rs:e.y=e.y-Math.floor(e.y);break;case Bi:e.y=e.y<0?0:1;break;case ml:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Un.DEFAULT_IMAGE=null;Un.DEFAULT_MAPPING=su;Un.DEFAULT_ANISOTROPY=1;var Tu=class Tu{constructor(e=0,t=0,n=0,s=1){this.x=e,this.y=t,this.z=n,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,s){return this.x=e,this.y=t,this.z=n,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,s=this.z,r=this.w,o=e.elements;return this.x=o[0]*t+o[4]*n+o[8]*s+o[12]*r,this.y=o[1]*t+o[5]*n+o[9]*s+o[13]*r,this.z=o[2]*t+o[6]*n+o[10]*s+o[14]*r,this.w=o[3]*t+o[7]*n+o[11]*s+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){let t=lt(e.w,-1,1);this.w=2*Math.acos(t);let n=Math.sqrt(1-t*t);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/n,this.y=e.y/n,this.z=e.z/n),this}setAxisAngleFromRotationMatrix(e){let t,n,s,r,l=e.elements,c=l[0],h=l[4],p=l[8],d=l[1],f=l[5],g=l[9],x=l[2],u=l[6],m=l[10];if(Math.abs(h-d)<.01&&Math.abs(p-x)<.01&&Math.abs(g-u)<.01){if(Math.abs(h+d)<.1&&Math.abs(p+x)<.1&&Math.abs(g+u)<.1&&Math.abs(c+f+m-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let M=(c+1)/2,y=(f+1)/2,S=(m+1)/2,b=(h+d)/4,v=(p+x)/4,w=(g+u)/4;return M>y&&M>S?M<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(M),s=b/n,r=v/n):y>S?y<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),n=b/s,r=w/s):S<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(S),n=v/r,s=w/r),this.set(n,s,r,t),this}let _=Math.sqrt((u-g)*(u-g)+(p-x)*(p-x)+(d-h)*(d-h));return Math.abs(_)<.001&&(_=1),this.x=(u-g)/_,this.y=(p-x)/_,this.z=(d-h)/_,this.w=Math.acos((c+f+m-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=lt(this.x,e.x,t.x),this.y=lt(this.y,e.y,t.y),this.z=lt(this.z,e.z,t.z),this.w=lt(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=lt(this.x,e,t),this.y=lt(this.y,e,t),this.z=lt(this.z,e,t),this.w=lt(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(lt(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Tu.prototype.isVector4=!0;var dt=Tu,_l=class extends Gi{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Bt,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new dt(0,0,e,t),this.scissorTest=!1,this.viewport=new dt(0,0,e,t),this.textures=[];let s=n.count;for(let r=0;r<s;r++)this.textures[r]=new Un({width:e,height:t,depth:n.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:Bt,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.mipmapsAutoUpdate!==void 0&&(t.mipmapsAutoUpdate=e.mipmapsAutoUpdate),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,o=this.textures.length;r<o;r++){let a=this.textures[r],l=a.images?a.images[0]:a.image;l.width=e,l.height=t,l.depth=n,a.isData3DTexture!==!0&&(a.isArrayTexture=l.depth>1)}let s=this._depthTexture;this.textures.length===0&&s!==null&&s.renderTarget===this&&(s.image.width=e,s.image.height=t,s.image.depth=n),this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let s=Object.assign({},e.textures[t].image);this.textures[t].source=new Br(s)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},$n=class extends _l{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},tr=class extends Un{constructor(e=null,t=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Ot,this.minFilter=Ot,this.wrapR=Bi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var yl=class extends Un{constructor(e=null,t=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=Ot,this.minFilter=Ot,this.wrapR=Bi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}};var Bl=class Bl{constructor(e,t,n,s,r,o,a,l,c,h,p,d,f,g,x,u){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,o,a,l,c,h,p,d,f,g,x,u)}set(e,t,n,s,r,o,a,l,c,h,p,d,f,g,x,u){let m=this.elements;return m[0]=e,m[4]=t,m[8]=n,m[12]=s,m[1]=r,m[5]=o,m[9]=a,m[13]=l,m[2]=c,m[6]=h,m[10]=p,m[14]=d,m[3]=f,m[7]=g,m[11]=x,m[15]=u,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new Bl().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,s=1/Mr.setFromMatrixColumn(e,0).length(),r=1/Mr.setFromMatrixColumn(e,1).length(),o=1/Mr.setFromMatrixColumn(e,2).length();return t[0]=n[0]*s,t[1]=n[1]*s,t[2]=n[2]*s,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*o,t[9]=n[9]*o,t[10]=n[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,s=e.y,r=e.z,o=Math.cos(n),a=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),p=Math.sin(r);if(e.order==="XYZ"){let d=o*h,f=o*p,g=a*h,x=a*p;t[0]=l*h,t[4]=-l*p,t[8]=c,t[1]=f+g*c,t[5]=d-x*c,t[9]=-a*l,t[2]=x-d*c,t[6]=g+f*c,t[10]=o*l}else if(e.order==="YXZ"){let d=l*h,f=l*p,g=c*h,x=c*p;t[0]=d+x*a,t[4]=g*a-f,t[8]=o*c,t[1]=o*p,t[5]=o*h,t[9]=-a,t[2]=f*a-g,t[6]=x+d*a,t[10]=o*l}else if(e.order==="ZXY"){let d=l*h,f=l*p,g=c*h,x=c*p;t[0]=d-x*a,t[4]=-o*p,t[8]=g+f*a,t[1]=f+g*a,t[5]=o*h,t[9]=x-d*a,t[2]=-o*c,t[6]=a,t[10]=o*l}else if(e.order==="ZYX"){let d=o*h,f=o*p,g=a*h,x=a*p;t[0]=l*h,t[4]=g*c-f,t[8]=d*c+x,t[1]=l*p,t[5]=x*c+d,t[9]=f*c-g,t[2]=-c,t[6]=a*l,t[10]=o*l}else if(e.order==="YZX"){let d=o*l,f=o*c,g=a*l,x=a*c;t[0]=l*h,t[4]=x-d*p,t[8]=g*p+f,t[1]=p,t[5]=o*h,t[9]=-a*h,t[2]=-c*h,t[6]=f*p+g,t[10]=d-x*p}else if(e.order==="XZY"){let d=o*l,f=o*c,g=a*l,x=a*c;t[0]=l*h,t[4]=-p,t[8]=c*h,t[1]=d*p+x,t[5]=o*h,t[9]=f*p-g,t[2]=g*p-f,t[6]=a*h,t[10]=x*p+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(bm,e,Mm)}lookAt(e,t,n){let s=this.elements;return Xn.subVectors(e,t),Xn.lengthSq()===0&&(Xn.z=1),Xn.normalize(),As.crossVectors(n,Xn),As.lengthSq()===0&&(Math.abs(n.z)===1?Xn.x+=1e-4:Xn.z+=1e-4,Xn.normalize(),As.crossVectors(n,Xn)),As.normalize(),Da.crossVectors(Xn,As),s[0]=As.x,s[4]=Da.x,s[8]=Xn.x,s[1]=As.y,s[5]=Da.y,s[9]=Xn.y,s[2]=As.z,s[6]=Da.z,s[10]=Xn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,s=t.elements,r=this.elements,o=n[0],a=n[4],l=n[8],c=n[12],h=n[1],p=n[5],d=n[9],f=n[13],g=n[2],x=n[6],u=n[10],m=n[14],_=n[3],M=n[7],y=n[11],S=n[15],b=s[0],v=s[4],w=s[8],C=s[12],A=s[1],R=s[5],L=s[9],P=s[13],D=s[2],O=s[6],W=s[10],k=s[14],q=s[3],z=s[7],N=s[11],U=s[15];return r[0]=o*b+a*A+l*D+c*q,r[4]=o*v+a*R+l*O+c*z,r[8]=o*w+a*L+l*W+c*N,r[12]=o*C+a*P+l*k+c*U,r[1]=h*b+p*A+d*D+f*q,r[5]=h*v+p*R+d*O+f*z,r[9]=h*w+p*L+d*W+f*N,r[13]=h*C+p*P+d*k+f*U,r[2]=g*b+x*A+u*D+m*q,r[6]=g*v+x*R+u*O+m*z,r[10]=g*w+x*L+u*W+m*N,r[14]=g*C+x*P+u*k+m*U,r[3]=_*b+M*A+y*D+S*q,r[7]=_*v+M*R+y*O+S*z,r[11]=_*w+M*L+y*W+S*N,r[15]=_*C+M*P+y*k+S*U,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[12],o=e[1],a=e[5],l=e[9],c=e[13],h=e[2],p=e[6],d=e[10],f=e[14],g=e[3],x=e[7],u=e[11],m=e[15],_=l*f-c*d,M=a*f-c*p,y=a*d-l*p,S=o*f-c*h,b=o*d-l*h,v=o*p-a*h;return t*(x*_-u*M+m*y)-n*(g*_-u*S+m*b)+s*(g*M-x*S+m*v)-r*(g*y-x*b+u*v)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],s=e[8],r=e[1],o=e[5],a=e[9],l=e[2],c=e[6],h=e[10];return t*(o*h-a*c)-n*(r*h-a*l)+s*(r*c-o*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],p=e[9],d=e[10],f=e[11],g=e[12],x=e[13],u=e[14],m=e[15],_=t*a-n*o,M=t*l-s*o,y=t*c-r*o,S=n*l-s*a,b=n*c-r*a,v=s*c-r*l,w=h*x-p*g,C=h*u-d*g,A=h*m-f*g,R=p*u-d*x,L=p*m-f*x,P=d*m-f*u,D=_*P-M*L+y*R+S*A-b*C+v*w;if(D===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let O=1/D;return e[0]=(a*P-l*L+c*R)*O,e[1]=(s*L-n*P-r*R)*O,e[2]=(x*v-u*b+m*S)*O,e[3]=(d*b-p*v-f*S)*O,e[4]=(l*A-o*P-c*C)*O,e[5]=(t*P-s*A+r*C)*O,e[6]=(u*y-g*v-m*M)*O,e[7]=(h*v-d*y+f*M)*O,e[8]=(o*L-a*A+c*w)*O,e[9]=(n*A-t*L-r*w)*O,e[10]=(g*b-x*y+m*_)*O,e[11]=(p*y-h*b-f*_)*O,e[12]=(a*C-o*R-l*w)*O,e[13]=(t*R-n*C+s*w)*O,e[14]=(x*M-g*S-u*_)*O,e[15]=(h*S-p*M+d*_)*O,this}scale(e){let t=this.elements,n=e.x,s=e.y,r=e.z;return t[0]*=n,t[4]*=s,t[8]*=r,t[1]*=n,t[5]*=s,t[9]*=r,t[2]*=n,t[6]*=s,t[10]*=r,t[3]*=n,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,s))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),s=Math.sin(t),r=1-n,o=e.x,a=e.y,l=e.z,c=r*o,h=r*a;return this.set(c*o+n,c*a-s*l,c*l+s*a,0,c*a+s*l,h*a+n,h*l-s*o,0,c*l-s*a,h*l+s*o,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,s,r,o){return this.set(1,n,r,0,e,1,o,0,t,s,1,0,0,0,0,1),this}compose(e,t,n){let s=this.elements,r=t._x,o=t._y,a=t._z,l=t._w,c=r+r,h=o+o,p=a+a,d=r*c,f=r*h,g=r*p,x=o*h,u=o*p,m=a*p,_=l*c,M=l*h,y=l*p,S=n.x,b=n.y,v=n.z;return s[0]=(1-(x+m))*S,s[1]=(f+y)*S,s[2]=(g-M)*S,s[3]=0,s[4]=(f-y)*b,s[5]=(1-(d+m))*b,s[6]=(u+_)*b,s[7]=0,s[8]=(g+M)*v,s[9]=(u-_)*v,s[10]=(1-(d+x))*v,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,n){let s=this.elements;e.x=s[12],e.y=s[13],e.z=s[14];let r=this.determinantAffine();if(r===0)return n.set(1,1,1),t.identity(),this;let o=Mr.set(s[0],s[1],s[2]).length(),a=Mr.set(s[4],s[5],s[6]).length(),l=Mr.set(s[8],s[9],s[10]).length();r<0&&(o=-o),Mi.copy(this);let c=1/o,h=1/a,p=1/l;return Mi.elements[0]*=c,Mi.elements[1]*=c,Mi.elements[2]*=c,Mi.elements[4]*=h,Mi.elements[5]*=h,Mi.elements[6]*=h,Mi.elements[8]*=p,Mi.elements[9]*=p,Mi.elements[10]*=p,t.setFromRotationMatrix(Mi),n.x=o,n.y=a,n.z=l,this}makePerspective(e,t,n,s,r,o,a=fi,l=!1){let c=this.elements,h=2*r/(t-e),p=2*r/(n-s),d=(t+e)/(t-e),f=(n+s)/(n-s),g,x;if(l)g=r/(o-r),x=o*r/(o-r);else if(a===fi)g=-(o+r)/(o-r),x=-2*o*r/(o-r);else if(a===Ur)g=-o/(o-r),x=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=p,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,s,r,o,a=fi,l=!1){let c=this.elements,h=2/(t-e),p=2/(n-s),d=-(t+e)/(t-e),f=-(n+s)/(n-s),g,x;if(l)g=1/(o-r),x=o/(o-r);else if(a===fi)g=-2/(o-r),x=-(o+r)/(o-r);else if(a===Ur)g=-1/(o-r),x=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=p,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let s=0;s<16;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}};Bl.prototype.isMatrix4=!0;var Mt=Bl,Mr=new Y,Mi=new Mt,bm=new Y(0,0,0),Mm=new Y(1,1,1),As=new Y,Da=new Y,Xn=new Y,Hd=new Mt,Wd=new Hi,cs=class i{constructor(e=0,t=0,n=0,s=i.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,s=this._order){return this._x=e,this._y=t,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let s=e.elements,r=s[0],o=s[4],a=s[8],l=s[1],c=s[5],h=s[9],p=s[2],d=s[6],f=s[10];switch(t){case"XYZ":this._y=Math.asin(lt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-lt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-p,r),this._z=0);break;case"ZXY":this._x=Math.asin(lt(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-p,f),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-lt(p,-1,1)),Math.abs(p)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(lt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-p,r)):(this._x=0,this._y=Math.atan2(a,f));break;case"XZY":this._z=Math.asin(-lt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:Ye("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return Hd.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Hd,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Wd.setFromEuler(this),this.setFromQuaternion(Wd,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};cs.DEFAULT_ORDER="XYZ";var Mo=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},Sm=0,Xd=new Y,Sr=new Hi,is=new Mt,Na=new Y,po=new Y,wm=new Y,Am=new Hi,qd=new Y(1,0,0),Yd=new Y(0,1,0),$d=new Y(0,0,1),Zd={type:"added"},Tm={type:"removed"},wr={type:"childadded",child:null},_h={type:"childremoved",child:null},yh=!0,bh=!0,zn=class i extends Gi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Sm++}),this.uuid=jo(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=i.DEFAULT_UP.clone();let e=new Y,t=new cs,n=new Hi,s=new Y(1,1,1);function r(){n.setFromEuler(t,!1)}function o(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new Mt},normalMatrix:{value:new Ze}}),this.matrix=new Mt,this.matrixWorld=new Mt,this.matrixAutoUpdate=yh,this.matrixWorldAutoUpdate=bh,this.matrixWorldNeedsUpdate=!1,this.layers=new Mo,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Sr.setFromAxisAngle(e,t),this.quaternion.multiply(Sr),this}rotateOnWorldAxis(e,t){return Sr.setFromAxisAngle(e,t),this.quaternion.premultiply(Sr),this}rotateX(e){return this.rotateOnAxis(qd,e)}rotateY(e){return this.rotateOnAxis(Yd,e)}rotateZ(e){return this.rotateOnAxis($d,e)}translateOnAxis(e,t){return Xd.copy(e).applyQuaternion(this.quaternion),this.position.add(Xd.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(qd,e)}translateY(e){return this.translateOnAxis(Yd,e)}translateZ(e){return this.translateOnAxis($d,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(is.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Na.copy(e):Na.set(e,t,n);let s=this.parent;this.updateWorldMatrix(!0,!1),po.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?is.lookAt(po,Na,this.up):is.lookAt(Na,po,this.up),this.quaternion.setFromRotationMatrix(is),s&&(is.extractRotation(s.matrixWorld),Sr.setFromRotationMatrix(is),this.quaternion.premultiply(Sr.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(Xe("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Zd),wr.child=e,this.dispatchEvent(wr),wr.child=null):Xe("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Tm),_h.child=e,this.dispatchEvent(_h),_h.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),is.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),is.multiply(e.parent.matrixWorld)),e.applyMatrix4(is),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Zd),wr.child=e,this.dispatchEvent(wr),wr.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,s=this.children.length;n<s;n++){let o=this.children[n].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(po,e,wm),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(po,Am,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,s=e.z,r=this.matrix.elements;r[12]+=t-r[0]*t-r[4]*n-r[8]*s,r[13]+=n-r[1]*t-r[5]*n-r[9]*s,r[14]+=s-r[2]*t-r[6]*n-r[10]*s}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let s=this.parent;if(e===!0&&s!==null&&s.updateWorldMatrix(!0,!1)===!0&&(n=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let r=this.children;for(let o=0,a=r.length;o<a;o++)r[o].updateWorldMatrix(!1,!0,n)}return n}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,s.name=this.name,s.castShadow=this.castShadow,s.receiveShadow=this.receiveShadow,s.visible=this.visible,s.frustumCulled=this.frustumCulled,s.renderOrder=this.renderOrder,s.static=this.static,s.matrixAutoUpdate=this.matrixAutoUpdate,s.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.pivot!==null&&(s.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(s.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(s.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(s.count=this.count),this.isInstancedMesh&&(s.type="InstancedMesh",s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(s.morphTexture=this.morphTexture.toJSON(e))),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(a=>({...a})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let p=l[c];r(e.shapes,p)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(r(e.materials,this.material[l]));s.material=a}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){let l=this.animations[a];s.animations.push(r(e.animations,l))}}if(t){let a=o(e.geometries),l=o(e.materials),c=o(e.textures),h=o(e.images),p=o(e.shapes),d=o(e.skeletons),f=o(e.animations),g=o(e.nodes);a.length>0&&(n.geometries=a),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),p.length>0&&(n.shapes=p),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),g.length>0&&(n.nodes=g)}return n.object=s,n;function o(a){let l=[];for(let c in a){let h=a[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let s=e.children[n];this.add(s.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return ki('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),yh}static set DEFAULT_MATRIX_AUTO_UPDATE(e){ki('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),yh=e}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return ki('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),bh}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(e){ki('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),bh=e}};zn.DEFAULT_UP=new Y(0,1,0);var Yn=class extends zn{constructor(){super(),this.isGroup=!0,this.type="Group"}},Em={type:"move"},kr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Yn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Yn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new Y,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new Y),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Yn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new Y,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new Y,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let s=null,r=null,o=null,a=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){o=!0;for(let x of e.hand.values()){let u=t.getJointPose(x,n),m=this._getHandJoint(c,x);u!==null&&(m.matrix.fromArray(u.transform.matrix),m.matrix.decompose(m.position,m.quaternion,m.scale),m.matrixWorldNeedsUpdate=!0,m.jointRadius=u.radius),m.visible=u!==null}let h=c.joints["index-finger-tip"],p=c.joints["thumb-tip"],d=h.position.distanceTo(p.position),f=.02,g=.005;c.inputState.pinching&&d>f+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&d<=f-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));a!==null&&(s=t.getPose(e.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(Em)))}return a!==null&&(a.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new Yn;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},$f={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Si={h:0,s:0,l:0},Js={h:0,s:0,l:0};function Mh(i,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?i+(e-i)*6*t:t<1/2?e:t<2/3?i+(e-i)*6*(2/3-t):i}var je=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Dn){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,at.colorSpaceToWorking(this,t),this}setRGB(e,t,n,s=at.workingColorSpace){return this.r=e,this.g=t,this.b=n,at.colorSpaceToWorking(this,s),this}setHSL(e,t,n,s=at.workingColorSpace){if(e=mm(e,1),t=lt(t,0,1),n=lt(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,o=2*n-r;this.r=Mh(o,r,e+1/3),this.g=Mh(o,r,e),this.b=Mh(o,r,e-1/3)}return at.colorSpaceToWorking(this,s),this}setStyle(e,t=Dn){function n(r){r!==void 0&&parseFloat(r)<1&&Ye("Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,t);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:Ye("Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(r,16),t);Ye("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Dn){let n=$f[e.toLowerCase()];return n!==void 0?this.setHex(n,t):Ye("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=ls(e.r),this.g=ls(e.g),this.b=ls(e.b),this}copyLinearToSRGB(e){return this.r=Nr(e.r),this.g=Nr(e.g),this.b=Nr(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Dn){return at.workingToColorSpace(wn.copy(this),e),Math.round(lt(wn.r*255,0,255))*65536+Math.round(lt(wn.g*255,0,255))*256+Math.round(lt(wn.b*255,0,255))}getHexString(e=Dn){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=at.workingColorSpace){at.workingToColorSpace(wn.copy(this),t);let n=wn.r,s=wn.g,r=wn.b,o=Math.max(n,s,r),a=Math.min(n,s,r),l,c,h=(a+o)/2;if(a===o)l=0,c=0;else{let p=o-a;switch(c=h<=.5?p/(o+a):p/(2-o-a),o){case n:l=(s-r)/p+(s<r?6:0);break;case s:l=(r-n)/p+2;break;case r:l=(n-s)/p+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=at.workingColorSpace){return at.workingToColorSpace(wn.copy(this),t),e.r=wn.r,e.g=wn.g,e.b=wn.b,e}getStyle(e=Dn){at.workingToColorSpace(wn.copy(this),e);let t=wn.r,n=wn.g,s=wn.b;return e!==Dn?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(e,t,n){return this.getHSL(Si),this.setHSL(Si.h+e,Si.s+t,Si.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Si),e.getHSL(Js),Si.s===0&&(Si.h=Js.h),Js.s===0&&(Js.h=Si.h);let n=ph(Si.h,Js.h,t),s=ph(Si.s,Js.s,t),r=ph(Si.l,Js.l,t);return this.setHSL(n,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*s,this.g=r[1]*t+r[4]*n+r[7]*s,this.b=r[2]*t+r[5]*n+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},wn=new je;je.NAMES=$f;var nr=class extends zn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new cs,this.environmentIntensity=1,this.environmentRotation=new cs,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},wi=new Y,ss=new Y,Sh=new Y,rs=new Y,Ar=new Y,Tr=new Y,Jd=new Y,wh=new Y,Ah=new Y,Th=new Y,Eh=new dt,Ch=new dt,Rh=new dt,So=class i{constructor(e=new Y,t=new Y,n=new Y){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,s){s.subVectors(n,t),wi.subVectors(e,t),s.cross(wi);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,n,s,r){wi.subVectors(s,t),ss.subVectors(n,t),Sh.subVectors(e,t);let o=wi.dot(wi),a=wi.dot(ss),l=wi.dot(Sh),c=ss.dot(ss),h=ss.dot(Sh),p=o*c-a*a;if(p===0)return r.set(0,0,0),null;let d=1/p,f=(c*l-a*h)*d,g=(o*h-a*l)*d;return r.set(1-f-g,g,f)}static containsPoint(e,t,n,s){return this.getBarycoord(e,t,n,s,rs)===null?!1:rs.x>=0&&rs.y>=0&&rs.x+rs.y<=1}static getInterpolation(e,t,n,s,r,o,a,l){return this.getBarycoord(e,t,n,s,rs)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,rs.x),l.addScaledVector(o,rs.y),l.addScaledVector(a,rs.z),l)}static getInterpolatedAttribute(e,t,n,s,r,o){return Eh.setScalar(0),Ch.setScalar(0),Rh.setScalar(0),Eh.fromBufferAttribute(e,t),Ch.fromBufferAttribute(e,n),Rh.fromBufferAttribute(e,s),o.setScalar(0),o.addScaledVector(Eh,r.x),o.addScaledVector(Ch,r.y),o.addScaledVector(Rh,r.z),o}static isFrontFacing(e,t,n,s){return wi.subVectors(n,t),ss.subVectors(e,t),wi.cross(ss).dot(s)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,s){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,n,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return wi.subVectors(this.c,this.b),ss.subVectors(this.a,this.b),wi.cross(ss).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return i.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return i.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,s,r){return i.getInterpolation(e,this.a,this.b,this.c,t,n,s,r)}containsPoint(e){return i.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return i.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,s=this.b,r=this.c,o,a;Ar.subVectors(s,n),Tr.subVectors(r,n),wh.subVectors(e,n);let l=Ar.dot(wh),c=Tr.dot(wh);if(l<=0&&c<=0)return t.copy(n);Ah.subVectors(e,s);let h=Ar.dot(Ah),p=Tr.dot(Ah);if(h>=0&&p<=h)return t.copy(s);let d=l*p-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return o=l/(l-h),t.copy(n).addScaledVector(Ar,o);Th.subVectors(e,r);let f=Ar.dot(Th),g=Tr.dot(Th);if(g>=0&&f<=g)return t.copy(r);let x=f*c-l*g;if(x<=0&&c>=0&&g<=0)return a=c/(c-g),t.copy(n).addScaledVector(Tr,a);let u=h*g-f*p;if(u<=0&&p-h>=0&&f-g>=0)return Jd.subVectors(r,s),a=(p-h)/(p-h+(f-g)),t.copy(s).addScaledVector(Jd,a);let m=1/(u+x+d);return o=x*m,a=d*m,t.copy(n).addScaledVector(Ar,o).addScaledVector(Tr,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},pi=class{constructor(e=new Y(1/0,1/0,1/0),t=new Y(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(Ai.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(Ai.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=Ai.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,Ai):Ai.fromBufferAttribute(r,o),Ai.applyMatrix4(e.matrixWorld),this.expandByPoint(Ai);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Fa.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Fa.copy(n.boundingBox)),Fa.applyMatrix4(e.matrixWorld),this.union(Fa)}let s=e.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return e.isEmpty()?!1:(this.clampPoint(e.center,Ai),Ai.distanceToSquared(e.center)<=e.radius*e.radius)}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty()||(this.getCenter(mo),Ua.subVectors(this.max,mo),Er.subVectors(e.a,mo),Cr.subVectors(e.b,mo),Rr.subVectors(e.c,mo),!Ph(Cm,Er,Cr,Rr,Ua)))return!1;Ts.subVectors(Cr,Er),Es.subVectors(Rr,Cr),Ks.subVectors(Er,Rr);let t=[0,-Ts.z,Ts.y,0,-Es.z,Es.y,0,-Ks.z,Ks.y,Ts.z,0,-Ts.x,Es.z,0,-Es.x,Ks.z,0,-Ks.x,-Ts.y,Ts.x,0,-Es.y,Es.x,0,-Ks.y,Ks.x,0];return Ph(t,Er,Cr,Rr,Ua)?(Oa.crossVectors(Ts,Es),t=[Oa.x,Oa.y,Oa.z],Ph(t,Er,Cr,Rr,Ua)):!1}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Ai).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Ai).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(os[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),os[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),os[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),os[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),os[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),os[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),os[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),os[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(os),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},os=[new Y,new Y,new Y,new Y,new Y,new Y,new Y,new Y],Ai=new Y,Fa=new pi,Er=new Y,Cr=new Y,Rr=new Y,Ts=new Y,Es=new Y,Ks=new Y,mo=new Y,Ua=new Y,Oa=new Y,js=new Y,Cm=[1,0,0,0,1,0,0,0,1];function Ph(i,e,t,n,s){for(let r=0,o=i.length-3;r<=o;r+=3){js.fromArray(i,r);let a=s.x*Math.abs(js.x)+s.y*Math.abs(js.y)+s.z*Math.abs(js.z),l=e.dot(js),c=t.dot(js),h=n.dot(js);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}var an=new Y,Ba=new Ve,Rm=0,wt=class extends Gi{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Rm++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=Hf,this.updateRanges=[],this.gpuType=Tn,this.version=0,this._normalizationScale=e!==void 0?vu(e):void 0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[n+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)Ba.fromBufferAttribute(this,t),Ba.applyMatrix3(e),this.setXY(t,Ba.x,Ba.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)an.fromBufferAttribute(this,t),an.applyMatrix3(e),this.setXYZ(t,an.x,an.y,an.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)an.fromBufferAttribute(this,t),an.applyMatrix4(e),this.setXYZ(t,an.x,an.y,an.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)an.fromBufferAttribute(this,t),an.applyNormalMatrix(e),this.setXYZ(t,an.x,an.y,an.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)an.fromBufferAttribute(this,t),an.transformDirection(e),this.setXYZ(t,an.x,an.y,an.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=this._denormalize(n)),n}setComponent(e,t,n){return this.normalized&&(n=this._normalize(n)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=this._denormalize(t)),t}setX(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=this._denormalize(t)),t}setY(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=this._denormalize(t)),t}setZ(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=this._denormalize(t)),t}setW(e,t){return this.normalized&&(t=this._normalize(t)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,s){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),s=this._normalize(s)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this}setXYZW(e,t,n,s,r){return e*=this.itemSize,this.normalized&&(t=this._normalize(t),n=this._normalize(n),s=this._normalize(s),r=this._normalize(r)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):gm(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):xm(e,this.array)}};var wo=class extends wt{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var Ao=class extends wt{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var Nn=class extends wt{constructor(e,t,n){super(new Float32Array(e),t,n)}},Pm=new pi,go=new Y,Ih=new Y,zi=class{constructor(e=new Y,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):Pm.setFromPoints(e).getCenter(n);let s=0;for(let r=0,o=e.length;r<o;r++)s=Math.max(s,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return this.radius>=0&&e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){if(this.isEmpty()||e.isEmpty())return!1;let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;go.subVectors(e,this.center);let t=go.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),s=(n-this.radius)*.5;this.center.addScaledVector(go,s/n),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Ih.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(go.copy(e.center).add(Ih)),this.expandByPoint(go.copy(e.center).sub(Ih))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},Im=0,di=new Mt,Lh=new zn,Pr=new Y,qn=new pi,xo=new pi,Ni=new Y,ka=new Y,za=new Y,pn=class i extends Gi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Im++}),this.uuid=jo(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(dm(e)?Ao:wo)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Ze().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return di.makeRotationFromQuaternion(e),this.applyMatrix4(di),this}rotateX(e){return di.makeRotationX(e),this.applyMatrix4(di),this}rotateY(e){return di.makeRotationY(e),this.applyMatrix4(di),this}rotateZ(e){return di.makeRotationZ(e),this.applyMatrix4(di),this}translate(e,t,n){return di.makeTranslation(e,t,n),this.applyMatrix4(di),this}scale(e,t,n){return di.makeScale(e,t,n),this.applyMatrix4(di),this}lookAt(e){return Lh.lookAt(e),Lh.updateMatrix(),this.applyMatrix4(Lh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Pr).negate(),this.translate(Pr.x,Pr.y,Pr.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let s=0,r=e.length;s<r;s++){let o=e[s];n.push(o.x,o.y,o.z||0)}this.setAttribute("position",new Nn(n,3))}else{let n=Math.min(e.length,t.count);for(let s=0;s<n;s++){let r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&Ye("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new pi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Xe("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new Y(-1/0,-1/0,-1/0),new Y(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,s=t.length;n<s;n++){let r=t[n];qn.setFromBufferAttribute(r),this.morphTargetsRelative?(ka.addVectors(this.boundingBox.min,qn.min),za.addVectors(this.boundingBox.max,qn.max),this.boundingBox.expandByPoint(ka),this.boundingBox.expandByPoint(za)):(this.boundingBox.expandByPoint(qn.min),this.boundingBox.expandByPoint(qn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Xe('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new zi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Xe("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new Y,1/0);return}if(e){let n=this.boundingSphere.center;if(qn.setFromBufferAttribute(e),t)for(let r=0,o=t.length;r<o;r++){let a=t[r];xo.setFromBufferAttribute(a),this.morphTargetsRelative?(ka.addVectors(qn.min,xo.min),za.addVectors(qn.max,xo.max),qn.expandByPoint(ka),qn.expandByPoint(za)):(qn.expandByPoint(xo.min),qn.expandByPoint(xo.max))}qn.getCenter(n);let s=0;for(let r=0,o=e.count;r<o;r++)Ni.fromBufferAttribute(e,r),s=Math.max(s,n.distanceToSquared(Ni));if(t)for(let r=0,o=t.length;r<o;r++){let a=t[r],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)Ni.fromBufferAttribute(a,c),l&&(Pr.fromBufferAttribute(e,c),Ni.add(Pr)),s=Math.max(s,n.distanceToSquared(Ni))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&Xe('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){Xe("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,s=t.normal,r=t.uv,o=this.getAttribute("tangent");(o===void 0||o.count!==n.count)&&(o=new wt(new Float32Array(4*n.count),4),this.setAttribute("tangent",o));let a=[],l=[],c=new Uint8Array(n.count);for(let C=0;C<n.count;C++)a[C]=new Y,l[C]=new Y;let h=new Y,p=new Y,d=new Y,f=new Ve,g=new Ve,x=new Ve,u=new Y,m=new Y;function _(C,A,R){c[C]=c[A]=c[R]=1,h.fromBufferAttribute(n,C),p.fromBufferAttribute(n,A),d.fromBufferAttribute(n,R),f.fromBufferAttribute(r,C),g.fromBufferAttribute(r,A),x.fromBufferAttribute(r,R),p.sub(h),d.sub(h),g.sub(f),x.sub(f);let L=1/(g.x*x.y-x.x*g.y);isFinite(L)&&(u.copy(p).multiplyScalar(x.y).addScaledVector(d,-g.y).multiplyScalar(L),m.copy(d).multiplyScalar(g.x).addScaledVector(p,-x.x).multiplyScalar(L),a[C].add(u),a[A].add(u),a[R].add(u),l[C].add(m),l[A].add(m),l[R].add(m))}let M=this.groups;M.length===0&&(M=[{start:0,count:e.count}]);for(let C=0,A=M.length;C<A;++C){let R=M[C],L=R.start,P=R.count;for(let D=L,O=Math.min(e.count,L+P);D<O;D+=3)_(e.getX(D+0),e.getX(D+1),e.getX(D+2))}let y=new Y,S=new Y,b=new Y,v=new Y;function w(C){b.fromBufferAttribute(s,C),v.copy(b);let A=a[C];y.copy(A),y.sub(b.multiplyScalar(b.dot(A))).normalize(),y.lengthSq()===0&&(Math.abs(v.x)<.9?y.set(1,0,0):y.set(0,1,0),y.crossVectors(v,y).normalize()),S.crossVectors(v,A);let L=S.dot(l[C])<0?-1:1;o.setXYZW(C,y.x,y.y,y.z,L)}for(let C=0,A=n.count;C<A;++C)c[C]&&w(C);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==t.count)n=new wt(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let s=new Y,r=new Y,o=new Y,a=new Y,l=new Y,c=new Y,h=new Y,p=new Y;if(e)for(let d=0,f=e.count;d<f;d+=3){let g=e.getX(d+0),x=e.getX(d+1),u=e.getX(d+2);s.fromBufferAttribute(t,g),r.fromBufferAttribute(t,x),o.fromBufferAttribute(t,u),h.subVectors(o,r),p.subVectors(s,r),h.cross(p),a.fromBufferAttribute(n,g),l.fromBufferAttribute(n,x),c.fromBufferAttribute(n,u),a.add(h),l.add(h),c.add(h),n.setXYZ(g,a.x,a.y,a.z),n.setXYZ(x,l.x,l.y,l.z),n.setXYZ(u,c.x,c.y,c.z)}else for(let d=0,f=t.count;d<f;d+=3)s.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),o.fromBufferAttribute(t,d+2),h.subVectors(o,r),p.subVectors(s,r),h.cross(p),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Ni.fromBufferAttribute(e,t),Ni.normalize(),e.setXYZ(t,Ni.x,Ni.y,Ni.z)}toNonIndexed(){function e(a,l){let c=a.array,h=a.itemSize,p=a.normalized,d=new c.constructor(l.length*h),f=0,g=0;for(let x=0,u=l.length;x<u;x++){a.isInterleavedBufferAttribute?f=l[x]*a.data.stride+a.offset:f=l[x]*h;for(let m=0;m<h;m++)d[g++]=c[f++]}return new wt(d,h,p)}if(this.index===null)return Ye("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new i,n=this.index.array,s=this.attributes;for(let a in s){let l=s[a],c=e(l,n);t.setAttribute(a,c)}let r=this.morphAttributes;for(let a in r){let l=[],c=r[a];for(let h=0,p=c.length;h<p;h++){let d=c[h],f=e(d,n);l.push(f)}t.morphAttributes[a]=l}t.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,l=o.length;a<l;a++){let c=o[a];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let c=n[l];e.data.attributes[l]=c.toJSON(e.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let p=0,d=c.length;p<d;p++){let f=c[p];h.push(f.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere=a.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let s=e.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(t))}let r=e.morphAttributes;for(let c in r){let h=[],p=r[c];for(let d=0,f=p.length;d<f;d++)h.push(p[d].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let c=0,h=o.length;c<h;c++){let p=o[c];this.addGroup(p.start,p.count,p.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}};var Dh=new Y,Lm=new Y,Dm=new Ze,Ti=class{constructor(e=new Y(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,s){return this.normal.set(e,t,n),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let s=Dh.subVectors(n,t).cross(Lm.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let s=e.delta(Dh),r=this.normal.dot(s);if(r===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let o=-(e.start.dot(this.normal)+this.constant)/r;return n===!0&&(o<0||o>1)?null:t.copy(e.start).addScaledVector(s,o)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Dm.getNormalMatrix(e),s=this.coplanarPoint(Dh).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},Nm=0,Ps=class extends Gi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Nm++}),this.uuid=jo(),this.name="",this.type="Material",this.blending=Hr,this.side=vn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Jh,this.blendDst=Go,this.blendEquation=rr,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new je(0,0,0),this.blendAlpha=0,this.depthFunc=Fr,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Of,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=al,this.stencilZFail=al,this.stencilZPass=al,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){Ye(`Material: parameter '${t}' has value of undefined.`);continue}let s=this[t];if(s===void 0){Ye(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector2&&n&&n.isVector2||s&&s.isEuler&&n&&n.isEuler||s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(n.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){let o=[];for(let a in r){let l=r[a];delete l.metadata,o.push(l)}return o}if(t){let r=s(e.textures),o=s(e.images);r.length>0&&(n.textures=r),o.length>0&&(n.images=o)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new je().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.diffuseRoughness!==void 0&&(this.diffuseRoughness=e.diffuseRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum),e.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1]),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance===null?1/0:e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(n=>new Ti().fromJSON(n))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let n=e.normalScale;Array.isArray(n)===!1&&(n=[n,n]),this.normalScale=new Ve().fromArray(n)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Ve().fromArray(e.clearcoatNormalScale)),e.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let s=t.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var as=new Y,Nh=new Y,Va=new Y,Ga=new Y,bl=class{constructor(e=new Y,t=new Y(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,as)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=as.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(as.copy(this.origin).addScaledVector(this.direction,t),as.distanceToSquared(e))}distanceSqToSegment(e,t,n,s){Nh.copy(e).add(t).multiplyScalar(.5),Va.copy(t).sub(e).normalize(),Ga.copy(this.origin).sub(Nh);let r=e.distanceTo(t)*.5,o=-this.direction.dot(Va),a=Ga.dot(this.direction),l=-Ga.dot(Va),c=Ga.lengthSq(),h=Math.abs(1-o*o),p,d,f,g;if(h>0)if(p=o*l-a,d=o*a-l,g=r*h,p>=0)if(d>=-g)if(d<=g){let x=1/h;p*=x,d*=x,f=p*(p+o*d+2*a)+d*(o*p+d+2*l)+c}else d=r,p=Math.max(0,-(o*d+a)),f=-p*p+d*(d+2*l)+c;else d=-r,p=Math.max(0,-(o*d+a)),f=-p*p+d*(d+2*l)+c;else d<=-g?(p=Math.max(0,-(-o*r+a)),d=p>0?-r:Math.min(Math.max(-r,-l),r),f=-p*p+d*(d+2*l)+c):d<=g?(p=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(p=Math.max(0,-(o*r+a)),d=p>0?r:Math.min(Math.max(-r,-l),r),f=-p*p+d*(d+2*l)+c);else d=o>0?-r:r,p=Math.max(0,-(o*d+a)),f=-p*p+d*(d+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,p),s&&s.copy(Nh).addScaledVector(Va,d),f}intersectSphere(e,t){if(e.radius<0)return null;as.subVectors(e.center,this.origin);let n=as.dot(this.direction),s=as.dot(as)-n*n,r=e.radius*e.radius;if(s>r)return null;let o=Math.sqrt(r-s),a=n-o,l=n+o;return l<0?null:a<0?this.at(l,t):this.at(a,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,s,r,o,a,l,c=1/this.direction.x,h=1/this.direction.y,p=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,s=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,s=(e.min.x-d.x)*c),h>=0?(r=(e.min.y-d.y)*h,o=(e.max.y-d.y)*h):(r=(e.max.y-d.y)*h,o=(e.min.y-d.y)*h),n>o||r>s||((r>n||isNaN(n))&&(n=r),(o<s||isNaN(s))&&(s=o),p>=0?(a=(e.min.z-d.z)*p,l=(e.max.z-d.z)*p):(a=(e.max.z-d.z)*p,l=(e.min.z-d.z)*p),n>l||a>s)||((a>n||n!==n)&&(n=a),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,t)}intersectsBox(e){return this.intersectBox(e,as)!==null}intersectTriangle(e,t,n,s,r){let o=this.origin,a=this.direction,l=a.x,c=a.y,h=a.z,p=e.x-o.x,d=e.y-o.y,f=e.z-o.z,g=t.x-o.x,x=t.y-o.y,u=t.z-o.z,m=n.x-o.x,_=n.y-o.y,M=n.z-o.z,y=Math.abs(l),S=Math.abs(c),b=Math.abs(h),v,w,C,A,R,L,P,D,O,W,k,q;if(y>=S&&y>=b?(C=l,L=p,O=g,q=m,l>=0?(v=c,w=h,A=d,R=f,P=x,D=u,W=_,k=M):(v=h,w=c,A=f,R=d,P=u,D=x,W=M,k=_)):S>=b?(C=c,L=d,O=x,q=_,c>=0?(v=h,w=l,A=f,R=p,P=u,D=g,W=M,k=m):(v=l,w=h,A=p,R=f,P=g,D=u,W=m,k=M)):(C=h,L=f,O=u,q=M,h>=0?(v=l,w=c,A=p,R=d,P=g,D=x,W=m,k=_):(v=c,w=l,A=d,R=p,P=x,D=g,W=_,k=m)),C===0)return null;let z=v/C,N=w/C,U=1/C,F=A-z*L,Z=R-N*L,H=P-z*O,V=D-N*O,$=W-z*q,j=k-N*q,te=$*V-j*H,de=F*j-Z*$,Be=H*Z-V*F;if(s){if(te<0||de<0||Be<0)return null}else if((te<0||de<0||Be<0)&&(te>0||de>0||Be>0))return null;let Ne=te+de+Be;if(Ne===0)return null;let st=U*(te*L+de*O+Be*q);return(Ne>0?st<0:st>0)?null:this.at(st/Ne,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ml=class extends Ps{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new je(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new cs,this.combine=kl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},Kd=new Mt,Qs=new bl,Ha=new zi,jd=new Y,Wa=new Y,Xa=new Y,qa=new Y,Qd=new Y,ef=new Y,tf=new Y,Ya=new Ve,$a=new Ve,Za=new Ve,Fh=new dt,Ja=new dt,nf=new Y,Ka=new Y,Yt=class extends zn{constructor(e=new pn,t=new Ml){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0?this.morphTargetInfluences=e.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,e.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this.count=e.count,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){let a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){return this.getVertexAttribute("position",e,t)}getVertexAttribute(e,t,n){let s=this.geometry,r=s.attributes[e],o=s.morphAttributes[e],a=s.morphTargetsRelative;n.fromBufferAttribute(r,t);let l=this.morphTargetInfluences;if(o&&l){Ja.setScalar(0);for(let c=0,h=o.length;c<h;c++){let p=l[c];p!==0&&(Fh.fromBufferAttribute(o[c],t),a?Ja.addScaledVector(Fh,p):Ja.addScaledVector(Fh.sub(n),p))}n.add(Ja)}return n}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),Ha.copy(n.boundingSphere),Ha.applyMatrix4(r),Qs.copy(e.ray).recast(e.near),!(Ha.containsPoint(Qs.origin)===!1&&(Qs.intersectSphere(Ha,jd)===null||Qs.origin.distanceToSquared(jd)>(e.far-e.near)**2))&&(Kd.copy(r).invert(),Qs.copy(e.ray).applyMatrix4(Kd),!(n.boundingBox!==null&&Qs.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,Qs)))}_computeIntersections(e,t,n){let s,r=this.geometry,o=this.material,a=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,p=r.attributes.normal,d=r.groups,f=r.drawRange;if(a!==null)if(Array.isArray(o))for(let g=0,x=d.length;g<x;g++){let u=d[g],m=o[u.materialIndex],_=Math.max(u.start,f.start),M=Math.min(a.count,Math.min(u.start+u.count,f.start+f.count));for(let y=_,S=M;y<S;y+=3){let b=a.getX(y),v=a.getX(y+1),w=a.getX(y+2);s=ja(this,m,e,n,c,h,p,b,v,w),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=u.materialIndex,t.push(s))}}else{let g=Math.max(0,f.start),x=Math.min(a.count,f.start+f.count);for(let u=g,m=x;u<m;u+=3){let _=a.getX(u),M=a.getX(u+1),y=a.getX(u+2);s=ja(this,o,e,n,c,h,p,_,M,y),s&&(s.faceIndex=Math.floor(u/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(o))for(let g=0,x=d.length;g<x;g++){let u=d[g],m=o[u.materialIndex],_=Math.max(u.start,f.start),M=Math.min(l.count,Math.min(u.start+u.count,f.start+f.count));for(let y=_,S=M;y<S;y+=3){let b=y,v=y+1,w=y+2;s=ja(this,m,e,n,c,h,p,b,v,w),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=u.materialIndex,t.push(s))}}else{let g=Math.max(0,f.start),x=Math.min(l.count,f.start+f.count);for(let u=g,m=x;u<m;u+=3){let _=u,M=u+1,y=u+2;s=ja(this,o,e,n,c,h,p,_,M,y),s&&(s.faceIndex=Math.floor(u/3),t.push(s))}}}};function Fm(i,e,t,n,s,r,o,a){let l;if(e.side===On?l=n.intersectTriangle(o,r,s,!0,a):l=n.intersectTriangle(s,r,o,e.side===vn,a),l===null)return null;Ka.copy(a),Ka.applyMatrix4(i.matrixWorld);let c=t.ray.origin.distanceTo(Ka);return c<t.near||c>t.far?null:{distance:c,point:Ka.clone(),object:i}}function ja(i,e,t,n,s,r,o,a,l,c){i.getVertexAttribute("position",a,Wa),i.getVertexAttribute("position",l,Xa),i.getVertexAttribute("position",c,qa);let h=Fm(i,e,t,n,Wa,Xa,qa,nf);if(h){let p=new Y;So.getBarycoord(nf,Wa,Xa,qa,p),s&&(i.getVertexAttribute("uv",a,Ya),i.getVertexAttribute("uv",l,$a),i.getVertexAttribute("uv",c,Za),h.uv=new Ve().addScaledVector(Ya,p.x).addScaledVector($a,p.y).addScaledVector(Za,p.z)),r&&(i.getVertexAttribute("uv1",a,Ya),i.getVertexAttribute("uv1",l,$a),i.getVertexAttribute("uv1",c,Za),h.uv1=new Ve().addScaledVector(Ya,p.x).addScaledVector($a,p.y).addScaledVector(Za,p.z)),o&&(i.getVertexAttribute("normal",a,Qd),i.getVertexAttribute("normal",l,ef),i.getVertexAttribute("normal",c,tf),h.normal=new Y().addScaledVector(Qd,p.x).addScaledVector(ef,p.y).addScaledVector(tf,p.z),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a,b:l,c,normal:new Y,materialIndex:0};So.getNormal(Wa,Xa,qa,d.normal),h.face=d,h.barycoord=p}return h}var Fn=class extends Un{constructor(e=null,t=1,n=1,s,r,o,a,l,c=Ot,h=Ot,p,d){super(null,o,a,l,c,h,s,r,p,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Wi=class extends wt{constructor(e,t,n,s=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}};var er=new zi,Um=new Ve(.5,.5),Qa=new Y,hs=class{constructor(e=new Ti,t=new Ti,n=new Ti,s=new Ti,r=new Ti,o=new Ti){this.planes=[e,t,n,s,r,o]}set(e,t,n,s,r,o){let a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(n),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=fi,n=!1){let s=this.planes,r=e.elements,o=r[0],a=r[1],l=r[2],c=r[3],h=r[4],p=r[5],d=r[6],f=r[7],g=r[8],x=r[9],u=r[10],m=r[11],_=r[12],M=r[13],y=r[14],S=r[15];if(s[0].setComponents(c-o,f-h,m-g,S-_).normalize(),s[1].setComponents(c+o,f+h,m+g,S+_).normalize(),s[2].setComponents(c+a,f+p,m+x,S+M).normalize(),s[3].setComponents(c-a,f-p,m-x,S-M).normalize(),n)s[4].setComponents(l,d,u,y).normalize(),s[5].setComponents(c-l,f-d,m-u,S-y).normalize();else if(s[4].setComponents(c-l,f-d,m-u,S-y).normalize(),t===fi)s[5].setComponents(c+l,f+d,m+u,S+y).normalize();else if(t===Ur)s[5].setComponents(l,d,u,y).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),er.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),er.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(er)}intersectsSprite(e){er.center.set(0,0,0);let t=Um.distanceTo(e.center);return er.radius=.7071067811865476+t,er.applyMatrix4(e.matrixWorld),this.intersectsSphere(er)}intersectsSphere(e){let t=this.planes,n=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let s=t[n];if(Qa.x=s.normal.x>0?e.max.x:e.min.x,Qa.y=s.normal.y>0?e.max.y:e.min.y,Qa.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(Qa)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},sf=new Mt,To=class i{constructor(){this.coordinateSystem=fi,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let s=0;s<t.length;s++){let r=t[s];sf.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),n[s]===void 0&&(n[s]=new hs),n[s].setFromProjectionMatrix(sf,r.coordinateSystem,r.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let s=0;s<e._count;s++)t[s]===void 0&&(t[s]=new hs),t[s].copy(n[s]);return this._count=e._count,this}clone(){return new i().copy(this)}};function Om(i,e){return i-e}function Bm(i,e){return i.z-e.z}function km(i,e){return e.z-i.z}var Hh=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(e,t,n,s){let r=this.pool,o=this.list;this.index>=r.length&&r.push({start:-1,count:-1,z:-1,index:-1});let a=r[this.index];o.push(a),this.index++,a.start=e,a.count=t,a.z=n,a.index=s}reset(){this.list.length=0,this.index=0}},kn=new Mt,zm=new je(1,1,1),Vm=new hs,Gm=new To,el=new pi,Fi=new zi,Uh=new Y,rf=new Y,of=new Y,Hm=new Y,Oh=new Hh,An=new Yt,tl=[];function Wm(i,e,t=0){let n=e.itemSize;if(i.isInterleavedBufferAttribute||i.array.constructor!==e.array.constructor){let s=i.count;for(let r=0;r<s;r++)for(let o=0;o<n;o++)e.setComponent(r+t,o,i.getComponent(r,o))}else e.array.set(i.array,t*n);e.needsUpdate=!0}function Ui(i,e){if(i.constructor!==e.constructor){let t=Math.min(i.length,e.length);for(let n=0;n<t;n++)e[n]=i[n]}else{let t=Math.min(i.length,e.length);e.set(new i.constructor(i.buffer,0,t))}}var Eo=class extends Yt{constructor(e,t,n=t*2,s){super(new pn,s),this.isBatchedMesh=!0,this.perObjectFrustumCulled=!0,this.sortObjects=!0,this.boundingBox=null,this.boundingSphere=null,this.customSort=null,this._instanceInfo=[],this._geometryInfo=[],this._availableInstanceIds=[],this._availableGeometryIds=[],this._nextIndexStart=0,this._nextVertexStart=0,this._geometryCount=0,this._visibilityChanged=!0,this._geometryInitialized=!1,this._maxInstanceCount=e,this._maxVertexCount=t,this._maxIndexCount=n,this._multiDrawCounts=new Int32Array(e),this._multiDrawStarts=new Int32Array(e),this._multiDrawCount=0,this._multiDrawBytesPerElement=1,this._mergedDrawCounts=new Int32Array(e),this._mergedDrawStarts=new Int32Array(e),this._mergedDrawInstanceCounts=new Int32Array(e),this._mergedDrawCount=0,this._matricesTexture=null,this._colorsTexture=null,this._indirectTexture=this._createIndirectTexture(),this._indirectTextures=[],this._previousMatricesTexture=null,this._initMatricesTexture()}get maxInstanceCount(){return this._maxInstanceCount}get instanceCount(){return this._instanceInfo.length-this._availableInstanceIds.length}get unusedVertexCount(){return this._maxVertexCount-this._nextVertexStart}get unusedIndexCount(){return this._maxIndexCount-this._nextIndexStart}_getIndirectTexture(e){if(e===0)return this._indirectTexture;let t=this._indirectTextures,n=t[e-1];return n===void 0&&(n=this._createIndirectTexture(),t[e-1]=n),n}_createIndirectTexture(){let e=Math.sqrt(this._maxInstanceCount);e=Math.ceil(e);let t=new Uint32Array(e*e);return new Fn(t,e,e,Xo,mi)}_initMatricesTexture(){let e=Math.sqrt(this._maxInstanceCount*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4),n=new Fn(t,e,e,qt,Tn);this._matricesTexture=n}_initColorsTexture(){let e=Math.sqrt(this._maxInstanceCount);e=Math.ceil(e);let t=new Float32Array(e*e*4).fill(1),n=new Fn(t,e,e,qt,Tn);n.colorSpace=at.workingColorSpace,this._colorsTexture=n}_initializeGeometry(e){let t=this.geometry,n=this._maxVertexCount,s=this._maxIndexCount;if(this._geometryInitialized===!1){for(let r in e.attributes){let o=e.getAttribute(r),{array:a,itemSize:l,normalized:c}=o,h=new a.constructor(n*l),p=new wt(h,l,c);t.setAttribute(r,p)}if(e.getIndex()!==null){let r=n>65535?new Uint32Array(s):new Uint16Array(s);t.setIndex(new wt(r,1))}this._geometryInitialized=!0}}_validateGeometry(e){let t=this.geometry;if(!!e.getIndex()!=!!t.getIndex())throw new Error('THREE.BatchedMesh: All geometries must consistently have "index".');for(let n in t.attributes){if(!e.hasAttribute(n))throw new Error(`THREE.BatchedMesh: Added geometry missing "${n}". All geometries must have consistent attributes.`);let s=e.getAttribute(n),r=t.getAttribute(n);if(s.itemSize!==r.itemSize||s.normalized!==r.normalized)throw new Error(`THREE.BatchedMesh: Added geometry attribute "${n}" has an inconsistent itemSize or normalized value.`)}}validateInstanceId(e){let t=this._instanceInfo;if(e<0||e>=t.length||t[e].active===!1)throw new Error(`THREE.BatchedMesh: Invalid instanceId ${e}. Instance is either out of range or has been deleted.`)}validateGeometryId(e){let t=this._geometryInfo;if(e<0||e>=t.length||t[e].active===!1)throw new Error(`THREE.BatchedMesh: Invalid geometryId ${e}. Geometry is either out of range or has been deleted.`)}setCustomSort(e){return this.customSort=e,this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new pi);let e=this.boundingBox,t=this._instanceInfo;e.makeEmpty();for(let n=0,s=t.length;n<s;n++){if(t[n].active===!1)continue;let r=t[n].geometryIndex;this.getMatrixAt(n,kn),this.getBoundingBoxAt(r,el).applyMatrix4(kn),e.union(el)}}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new zi);let e=this.boundingSphere,t=this._instanceInfo;e.makeEmpty();for(let n=0,s=t.length;n<s;n++){if(t[n].active===!1)continue;let r=t[n].geometryIndex;this.getMatrixAt(n,kn),this.getBoundingSphereAt(r,Fi).applyMatrix4(kn),e.union(Fi)}}addInstance(e){if(this._instanceInfo.length>=this.maxInstanceCount&&this._availableInstanceIds.length===0)throw new Error("THREE.BatchedMesh: Maximum item count reached.");let n={visible:!0,active:!0,geometryIndex:e},s=null;this._availableInstanceIds.length>0?(s=Bd(this._availableInstanceIds),this._instanceInfo[s]=n):(s=this._instanceInfo.length,this._instanceInfo.push(n));let r=this._matricesTexture;kn.identity().toArray(r.image.data,s*16),r.needsUpdate=!0;let o=this._colorsTexture;return o&&(zm.toArray(o.image.data,s*4),o.needsUpdate=!0),this._visibilityChanged=!0,s}addGeometry(e,t=-1,n=-1){this._initializeGeometry(e),this._validateGeometry(e);let s={vertexStart:-1,vertexCount:-1,reservedVertexCount:-1,indexStart:-1,indexCount:-1,reservedIndexCount:-1,start:-1,count:-1,boundingBox:null,boundingSphere:null,active:!0},r=this._geometryInfo;s.vertexStart=this._nextVertexStart,s.reservedVertexCount=t===-1?e.getAttribute("position").count:t;let o=e.getIndex();if(o!==null&&(s.indexStart=this._nextIndexStart,s.reservedIndexCount=n===-1?o.count:n),s.indexStart!==-1&&s.indexStart+s.reservedIndexCount>this._maxIndexCount||s.vertexStart+s.reservedVertexCount>this._maxVertexCount)throw new Error("THREE.BatchedMesh: Reserved space request exceeds the maximum buffer size.");let l;return this._availableGeometryIds.length>0?(l=Bd(this._availableGeometryIds),r[l]=s):(l=this._geometryCount,this._geometryCount++,r.push(s)),this.setGeometryAt(l,e),this._nextIndexStart=s.indexStart+s.reservedIndexCount,this._nextVertexStart=s.vertexStart+s.reservedVertexCount,l}setGeometryAt(e,t){if(e>=this._geometryCount)throw new Error("THREE.BatchedMesh: Maximum geometry count reached.");this._validateGeometry(t);let n=this.geometry,s=n.getIndex()!==null,r=n.getIndex(),o=t.getIndex(),a=this._geometryInfo[e];if(s&&o.count>a.reservedIndexCount||t.attributes.position.count>a.reservedVertexCount)throw new Error("THREE.BatchedMesh: Reserved space not large enough for provided geometry.");let l=a.vertexStart,c=a.reservedVertexCount;a.vertexCount=t.getAttribute("position").count;for(let h in n.attributes){let p=t.getAttribute(h),d=n.getAttribute(h);Wm(p,d,l);let f=p.itemSize;for(let g=p.count,x=c;g<x;g++){let u=l+g;for(let m=0;m<f;m++)d.setComponent(u,m,0)}d.needsUpdate=!0,d.addUpdateRange(l*f,c*f)}if(s){let h=a.indexStart,p=a.reservedIndexCount;a.indexCount=t.getIndex().count;for(let d=0;d<o.count;d++)r.setX(h+d,l+o.getX(d));for(let d=o.count,f=p;d<f;d++)r.setX(h+d,l);r.needsUpdate=!0,r.addUpdateRange(h,a.reservedIndexCount)}return a.start=s?a.indexStart:a.vertexStart,a.count=s?a.indexCount:a.vertexCount,a.boundingBox=null,t.boundingBox!==null&&(a.boundingBox=t.boundingBox.clone()),a.boundingSphere=null,t.boundingSphere!==null&&(a.boundingSphere=t.boundingSphere.clone()),this._visibilityChanged=!0,e}deleteGeometry(e){let t=this._geometryInfo;if(e>=t.length||t[e].active===!1)return this;let n=this._instanceInfo;for(let s=0,r=n.length;s<r;s++)n[s].active&&n[s].geometryIndex===e&&this.deleteInstance(s);return t[e].active=!1,Od(this._availableGeometryIds,e),this._visibilityChanged=!0,this}deleteInstance(e){return this.validateInstanceId(e),this._instanceInfo[e].active=!1,Od(this._availableInstanceIds,e),this._visibilityChanged=!0,this}optimize(){let e=0,t=0,n=this._geometryInfo,s=n.map((o,a)=>a).sort((o,a)=>n[o].vertexStart-n[a].vertexStart),r=this.geometry;for(let o=0,a=n.length;o<a;o++){let l=s[o],c=n[l];if(c.active!==!1){if(r.index!==null){if(c.indexStart!==t){let{indexStart:h,vertexStart:p,reservedIndexCount:d}=c,f=r.index,g=f.array,x=e-p;for(let u=h;u<h+d;u++)g[u]=g[u]+x;f.array.copyWithin(t,h,h+d),f.addUpdateRange(t,d),f.needsUpdate=!0,c.indexStart=t}t+=c.reservedIndexCount}if(c.vertexStart!==e){let{vertexStart:h,reservedVertexCount:p}=c,d=r.attributes;for(let f in d){let g=d[f],{array:x,itemSize:u}=g;x.copyWithin(e*u,h*u,(h+p)*u),g.addUpdateRange(e*u,p*u),g.needsUpdate=!0}c.vertexStart=e}e+=c.reservedVertexCount,c.start=r.index?c.indexStart:c.vertexStart}}return this._nextIndexStart=t,this._nextVertexStart=e,this._visibilityChanged=!0,this}getBoundingBoxAt(e,t){if(e>=this._geometryCount)return null;let n=this.geometry,s=this._geometryInfo[e];if(s.boundingBox===null){let r=new pi,o=n.index,a=n.attributes.position;for(let l=s.start,c=s.start+s.count;l<c;l++){let h=l;o&&(h=o.getX(h)),r.expandByPoint(Uh.fromBufferAttribute(a,h))}s.boundingBox=r}return t.copy(s.boundingBox),t}getBoundingSphereAt(e,t){if(e>=this._geometryCount)return null;let n=this.geometry,s=this._geometryInfo[e];if(s.boundingSphere===null){let r=new zi;this.getBoundingBoxAt(e,el),el.getCenter(r.center);let o=n.index,a=n.attributes.position,l=0;for(let c=s.start,h=s.start+s.count;c<h;c++){let p=c;o&&(p=o.getX(p)),Uh.fromBufferAttribute(a,p),l=Math.max(l,r.center.distanceToSquared(Uh))}r.radius=Math.sqrt(l),s.boundingSphere=r}return t.copy(s.boundingSphere),t}setMatrixAt(e,t){this.validateInstanceId(e);let n=this._matricesTexture,s=this._matricesTexture.image.data;return t.toArray(s,e*16),n.needsUpdate=!0,this}getMatrixAt(e,t){return this.validateInstanceId(e),t.fromArray(this._matricesTexture.image.data,e*16)}setColorAt(e,t){return this.validateInstanceId(e),this._colorsTexture===null&&this._initColorsTexture(),t.toArray(this._colorsTexture.image.data,e*4),this._colorsTexture.needsUpdate=!0,this}getColorAt(e,t){return this.validateInstanceId(e),this._colorsTexture===null?t.isVector4?t.set(1,1,1,1):t.setRGB(1,1,1):t.fromArray(this._colorsTexture.image.data,e*4)}setVisibleAt(e,t){return this.validateInstanceId(e),this._instanceInfo[e].visible===t?this:(this._instanceInfo[e].visible=t,this._visibilityChanged=!0,this)}getVisibleAt(e){return this.validateInstanceId(e),this._instanceInfo[e].visible}setGeometryIdAt(e,t){return this.validateInstanceId(e),this.validateGeometryId(t),this._instanceInfo[e].geometryIndex=t,this._visibilityChanged=!0,this}getGeometryIdAt(e){return this.validateInstanceId(e),this._instanceInfo[e].geometryIndex}getGeometryRangeAt(e,t={}){this.validateGeometryId(e);let n=this._geometryInfo[e];return t.vertexStart=n.vertexStart,t.vertexCount=n.vertexCount,t.reservedVertexCount=n.reservedVertexCount,t.indexStart=n.indexStart,t.indexCount=n.indexCount,t.reservedIndexCount=n.reservedIndexCount,t.start=n.start,t.count=n.count,t}setInstanceCount(e){let t=this._availableInstanceIds,n=this._instanceInfo;for(t.sort(Om);t[t.length-1]===n.length-1;)n.pop(),t.pop();if(e<n.length)throw new Error(`THREE.BatchedMesh: Instance ids outside the range ${e} are being used. Cannot shrink instance count.`);let s=new Int32Array(e),r=new Int32Array(e);Ui(this._multiDrawCounts,s),Ui(this._multiDrawStarts,r),this._multiDrawCounts=s,this._multiDrawStarts=r;let o=new Int32Array(e),a=new Int32Array(e),l=new Int32Array(e);Ui(this._mergedDrawCounts,o),Ui(this._mergedDrawStarts,a),Ui(this._mergedDrawInstanceCounts,l),this._mergedDrawCounts=o,this._mergedDrawStarts=a,this._mergedDrawInstanceCounts=l,this._maxInstanceCount=e;let c=this._indirectTexture,h=this._matricesTexture,p=this._colorsTexture;c.dispose(),this._indirectTexture=this._createIndirectTexture(),Ui(c.image.data,this._indirectTexture.image.data),this._disposeIndirectTextures(),h.dispose(),this._initMatricesTexture(),Ui(h.image.data,this._matricesTexture.image.data),p&&(p.dispose(),this._initColorsTexture(),Ui(p.image.data,this._colorsTexture.image.data)),this._previousMatricesTexture!==null&&(this._previousMatricesTexture.dispose(),this._previousMatricesTexture=null)}setGeometrySize(e,t){let n=[...this._geometryInfo].filter(a=>a.active);if(Math.max(...n.map(a=>a.vertexStart+a.reservedVertexCount))>e)throw new Error(`THREE.BatchedMesh: Geometry vertex values are being used outside the range ${e}. Cannot shrink further.`);if(this.geometry.index&&Math.max(...n.map(l=>l.indexStart+l.reservedIndexCount))>t)throw new Error(`THREE.BatchedMesh: Geometry index values are being used outside the range ${t}. Cannot shrink further.`);let r=this.geometry;r.dispose(),this._maxVertexCount=e,this._maxIndexCount=t,this._geometryInitialized&&(this._geometryInitialized=!1,this.geometry=new pn,this._initializeGeometry(r));let o=this.geometry;r.index&&Ui(r.index.array,o.index.array);for(let a in r.attributes)Ui(r.attributes[a].array,o.attributes[a].array);this._visibilityChanged=!0}raycast(e,t){let n=this._instanceInfo,s=this._geometryInfo,r=this.matrixWorld,o=this.geometry;if(this.boundingSphere===null&&this.computeBoundingSphere(),Fi.copy(this.boundingSphere),Fi.applyMatrix4(r),e.ray.intersectsSphere(Fi)!==!1){An.material=this.material,An.geometry.index=o.index,An.geometry.attributes=o.attributes,An.geometry.boundingBox===null&&(An.geometry.boundingBox=new pi),An.geometry.boundingSphere===null&&(An.geometry.boundingSphere=new zi);for(let a=0,l=n.length;a<l;a++){if(!n[a].visible||!n[a].active)continue;let c=n[a].geometryIndex,h=s[c];An.geometry.setDrawRange(h.start,h.count),this.getMatrixAt(a,An.matrixWorld).premultiply(r),this.getBoundingBoxAt(c,An.geometry.boundingBox),this.getBoundingSphereAt(c,An.geometry.boundingSphere),An.raycast(e,tl);for(let p=0,d=tl.length;p<d;p++){let f=tl[p];f.object=this,f.batchId=a,t.push(f)}tl.length=0}An.material=null,An.geometry.index=null,An.geometry.attributes={},An.geometry.setDrawRange(0,1/0)}}copy(e,t){return super.copy(e,t),this.geometry=e.geometry.clone(),this.perObjectFrustumCulled=e.perObjectFrustumCulled,this.sortObjects=e.sortObjects,this.boundingBox=e.boundingBox!==null?e.boundingBox.clone():null,this.boundingSphere=e.boundingSphere!==null?e.boundingSphere.clone():null,this.customSort=e.customSort,this._geometryInfo=e._geometryInfo.map(n=>({...n,boundingBox:n.boundingBox!==null?n.boundingBox.clone():null,boundingSphere:n.boundingSphere!==null?n.boundingSphere.clone():null})),this._instanceInfo=e._instanceInfo.map(n=>({...n})),this._availableInstanceIds=e._availableInstanceIds.slice(),this._availableGeometryIds=e._availableGeometryIds.slice(),this._nextIndexStart=e._nextIndexStart,this._nextVertexStart=e._nextVertexStart,this._geometryCount=e._geometryCount,this._visibilityChanged=!0,this._maxInstanceCount=e._maxInstanceCount,this._maxVertexCount=e._maxVertexCount,this._maxIndexCount=e._maxIndexCount,this._geometryInitialized=e._geometryInitialized,this._multiDrawCounts=e._multiDrawCounts.slice(),this._multiDrawStarts=e._multiDrawStarts.slice(),this._multiDrawBytesPerElement=e._multiDrawBytesPerElement,this._mergedDrawCounts=e._mergedDrawCounts.slice(),this._mergedDrawStarts=e._mergedDrawStarts.slice(),this._mergedDrawInstanceCounts=e._mergedDrawInstanceCounts.slice(),this._multiDrawCount=e._multiDrawCount,this._mergedDrawCount=e._mergedDrawCount,this._indirectTexture=e._indirectTexture.clone(),this._indirectTexture.image.data=this._indirectTexture.image.data.slice(),this._matricesTexture=e._matricesTexture.clone(),this._matricesTexture.image.data=this._matricesTexture.image.data.slice(),e._colorsTexture!==null?(this._colorsTexture=e._colorsTexture.clone(),this._colorsTexture.image.data=this._colorsTexture.image.data.slice()):this._colorsTexture=null,this}dispose(){super.dispose(),this.geometry.dispose(),this._matricesTexture.dispose(),this._matricesTexture=null,this._indirectTexture.dispose(),this._indirectTexture=null,this._colorsTexture!==null&&(this._colorsTexture.dispose(),this._colorsTexture=null),this._previousMatricesTexture!==null&&(this._previousMatricesTexture.dispose(),this._previousMatricesTexture=null),this._disposeIndirectTextures()}_disposeIndirectTextures(){for(let e of this._indirectTextures)e!==void 0&&e.dispose();this._indirectTextures=[]}_updateDrawParameters(e,t,n,s="multiDraw",r=this._indirectTexture){if(!this._visibilityChanged&&!this.perObjectFrustumCulled&&!this.sortObjects)return;let o=t.getIndex(),a=o===null?1:o.array.BYTES_PER_ELEMENT,l=1;n.wireframe&&(l=2,a=t.attributes.position.count>65535?4:2);let c=this._instanceInfo,h=this._multiDrawStarts,p=this._multiDrawCounts,d=this._mergedDrawStarts,f=this._mergedDrawCounts,g=this._mergedDrawInstanceCounts,x=this._geometryInfo,u=this.perObjectFrustumCulled,m=r.image.data,_=e.isArrayCamera?Gm:Vm;u&&(e.isArrayCamera?_.setFromArrayCamera(e):(kn.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse).multiply(this.matrixWorld),_.setFromProjectionMatrix(kn,e.coordinateSystem,e.reversedDepth)));let M=0,y=0;if(this.sortObjects){kn.copy(this.matrixWorld).invert(),rf.setFromMatrixPosition(e.matrixWorld).applyMatrix4(kn),of.set(0,0,-1).transformDirection(e.matrixWorld).transformDirection(kn);for(let v=0,w=c.length;v<w;v++)if(c[v].visible&&c[v].active){let C=c[v].geometryIndex;this.getMatrixAt(v,kn),this.getBoundingSphereAt(C,Fi).applyMatrix4(kn);let A=!1;if(u&&(A=!_.intersectsSphere(Fi)),!A){let R=x[C],L=Hm.subVectors(Fi.center,rf).dot(of);Oh.push(R.start,R.count,L,v)}}let S=Oh.list,b=this.customSort;b===null?S.sort(n.transparent?km:Bm):b.call(this,S,e);for(let v=0,w=S.length;v<w;v++){let C=S[v],A=C.start*a*l,R=C.count*l;s==="merged"?y>0&&d[y-1]===A&&f[y-1]===R?g[y-1]++:(d[y]=A,f[y]=R,g[y]=1,y++):(h[M]=A,p[M]=R),m[M]=C.index,M++}Oh.reset()}else for(let S=0,b=c.length;S<b;S++)if(c[S].visible&&c[S].active){let v=c[S].geometryIndex,w=!1;if(u&&(this.getMatrixAt(S,kn),this.getBoundingSphereAt(v,Fi).applyMatrix4(kn),w=!_.intersectsSphere(Fi)),!w){let C=x[v],A=C.start*a*l,R=C.count*l;s==="merged"?y>0&&d[y-1]===A&&f[y-1]===R?g[y-1]++:(d[y]=A,f[y]=R,g[y]=1,y++):(h[M]=A,p[M]=R),m[M]=S,M++}}r.needsUpdate=!0,this._multiDrawCount=M,this._mergedDrawCount=y,this._multiDrawBytesPerElement=a,this._visibilityChanged=!1}onBeforeRender(e,t,n,s,r){e.isWebGPURenderer===!0?(this._visibilityChanged||this.perObjectFrustumCulled||this.sortObjects)&&(this._indirectTexture.needsUpdate=!0):this._updateDrawParameters(n,s,r)}onBeforeShadow(e,t,n,s,r,o){e.isWebGPURenderer!==!0&&this._updateDrawParameters(s,r,o)}};var Co=class extends Un{constructor(e=[],t=ps,n,s,r,o,a,l,c,h){super(e,t,n,s,r,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Ro=class extends Un{constructor(e,t,n,s,r,o,a,l,c){super(e,t,n,s,r,o,a,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var us=class extends Un{constructor(e,t,n=mi,s,r,o,a=Ot,l=Ot,c,h=Vi,p=1){if(h!==Vi&&h!==qi)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:e,height:t,depth:p};super(d,s,r,o,a,l,h,n,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Br(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},Po=class extends us{constructor(e,t=mi,n=ps,s,r,o=Ot,a=Ot,l,c=Vi){let h={width:e,height:e,depth:1},p=[h,h,h,h,h,h];super(e,e,t,n,s,r,o,a,l,c),this.image=p,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},Io=class extends Un{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},zr=class i extends pn{constructor(e=1,t=1,n=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:s,heightSegments:r,depthSegments:o};let a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);let l=[],c=[],h=[],p=[],d=0,f=0;g("z","y","x",-1,-1,n,t,e,o,r,0),g("z","y","x",1,-1,n,t,-e,o,r,1),g("x","z","y",1,1,e,n,t,s,o,2),g("x","z","y",1,-1,e,n,-t,s,o,3),g("x","y","z",1,-1,e,t,n,s,r,4),g("x","y","z",-1,-1,e,t,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new Nn(c,3)),this.setAttribute("normal",new Nn(h,3)),this.setAttribute("uv",new Nn(p,2));function g(x,u,m,_,M,y,S,b,v,w,C){let A=y/v,R=S/w,L=y/2,P=S/2,D=b/2,O=v+1,W=w+1,k=0,q=0,z=new Y;for(let N=0;N<W;N++){let U=N*R-P;for(let F=0;F<O;F++){let Z=F*A-L;z[x]=Z*_,z[u]=U*M,z[m]=D,c.push(z.x,z.y,z.z),z[x]=0,z[u]=0,z[m]=b>0?1:-1,h.push(z.x,z.y,z.z),p.push(F/v),p.push(1-N/w),k+=1}}for(let N=0;N<w;N++)for(let U=0;U<v;U++){let F=d+U+O*N,Z=d+U+O*(N+1),H=d+(U+1)+O*(N+1),V=d+(U+1)+O*N;l.push(F,Z,V),l.push(Z,H,V),q+=6}a.addGroup(f,q,C),f+=q,d+=k}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};var Lo=class i extends pn{constructor(e=[new Ve(0,-.5),new Ve(.5,0),new Ve(0,.5)],t=12,n=0,s=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:n,phiLength:s},t=Math.floor(t),s=lt(s,0,Math.PI*2);let r=[],o=[],a=[],l=[],c=[],h=1/t,p=new Y,d=new Ve,f=new Y,g=new Y,x=new Y,u=0,m=0;for(let _=0;_<=e.length-1;_++)switch(_){case 0:u=e[_+1].x-e[_].x,m=e[_+1].y-e[_].y,f.x=m*1,f.y=-u,f.z=m*0,x.copy(f),f.normalize(),l.push(f.x,f.y,f.z);break;case e.length-1:x.normalize(),l.push(x.x,x.y,x.z);break;default:u=e[_+1].x-e[_].x,m=e[_+1].y-e[_].y,f.x=m*1,f.y=-u,f.z=m*0,g.copy(f),f.x+=x.x,f.y+=x.y,f.z+=x.z,f.normalize(),l.push(f.x,f.y,f.z),x.copy(g)}for(let _=0;_<=t;_++){let M=n+_*h*s,y=Math.sin(M),S=Math.cos(M);for(let b=0;b<=e.length-1;b++){p.x=e[b].x*y,p.y=e[b].y,p.z=e[b].x*S,o.push(p.x,p.y,p.z),d.x=_/t,d.y=b/(e.length-1),a.push(d.x,d.y);let v=l[3*b+0]*y,w=l[3*b+1],C=l[3*b+0]*S;c.push(v,w,C)}}for(let _=0;_<t;_++)for(let M=0;M<e.length-1;M++){let y=M+_*e.length,S=y,b=y+e.length,v=y+e.length+1,w=y+1;r.push(S,b,w),r.push(v,w,b)}this.setIndex(r),this.setAttribute("position",new Nn(o,3)),this.setAttribute("uv",new Nn(a,2)),this.setAttribute("normal",new Nn(c,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.points,e.segments,e.phiStart,e.phiLength)}};var ds=class i extends pn{constructor(e=1,t=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:s};let r=e/2,o=t/2,a=Math.floor(n),l=Math.floor(s),c=a+1,h=l+1,p=e/a,d=t/l,f=[],g=[],x=[],u=[];for(let m=0;m<h;m++){let _=m*d-o;for(let M=0;M<c;M++){let y=M*p-r;g.push(y,-_,0),x.push(0,0,1),u.push(M/a),u.push(1-m/l)}}for(let m=0;m<l;m++)for(let _=0;_<a;_++){let M=_+c*m,y=_+c*(m+1),S=_+1+c*(m+1),b=_+1+c*m;f.push(M,y,b),f.push(y,S,b)}this.setIndex(f),this.setAttribute("position",new Nn(g,3)),this.setAttribute("normal",new Nn(x,3)),this.setAttribute("uv",new Nn(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new i(e.width,e.height,e.widthSegments,e.heightSegments)}};function lr(i){let e={};for(let t in i){e[t]={};for(let n in i[t]){let s=i[t][n];if(af(s))s.isRenderTargetTexture?(Ye("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=s.clone();else if(Array.isArray(s))if(af(s[0])){let r=[];for(let o=0,a=s.length;o<a;o++)r[o]=s[o].clone();e[t][n]=r}else e[t][n]=s.slice();else e[t][n]=s}}return e}function En(i){let e={};for(let t=0;t<i.length;t++){let n=lr(i[t]);for(let s in n)e[s]=n[s]}return e}function af(i){return i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)}function Xm(i){let e=[];for(let t=0;t<i.length;t++)e.push(i[t].clone());return e}function _u(i){let e=i.getRenderTarget();return e===null?i.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:at.workingColorSpace}var Zf={clone:lr,merge:En},qm=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Ym=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Et=class extends Ps{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=qm,this.fragmentShader=Ym,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=lr(e.uniforms),this.uniformsGroups=Xm(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.linewidth=e.linewidth,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let s in this.uniforms){let o=this.uniforms[s].value;o&&o.isTexture?t.uniforms[s]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[s]={type:"m4",value:o.toArray()}:t.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let s=e.uniforms[n];switch(this.uniforms[n]={},s.type){case"t":this.uniforms[n].value=t[s.value]||null;break;case"c":this.uniforms[n].value=new je().setHex(s.value);break;case"v2":this.uniforms[n].value=new Ve().fromArray(s.value);break;case"v3":this.uniforms[n].value=new Y().fromArray(s.value);break;case"v4":this.uniforms[n].value=new dt().fromArray(s.value);break;case"m3":this.uniforms[n].value=new Ze().fromArray(s.value);break;case"m4":this.uniforms[n].value=new Mt().fromArray(s.value);break;default:this.uniforms[n].value=s.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let n in e.extensions)this.extensions[n]=e.extensions[n];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Sl=class extends Et{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var Do=class extends Ps{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new je(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new je(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Mc,this.normalScale=new Ve(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new cs,this.combine=kl,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},wl=class extends Ps{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Ff,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},Al=class extends Ps{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Ir(i,e){return!i||i.constructor===e?i:typeof e.BYTES_PER_ELEMENT=="number"?new e(i):Array.prototype.slice.call(i)}function nl(i){return i!==void 0&&i.inTangents!==void 0&&i.outTangents!==void 0}var Is=class{constructor(e,t,n,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,s=t[n],r=t[n-1];n:{e:{let o;t:{i:if(!(e<s)){for(let a=n+2;;){if(s===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(r=s,s=t[++n],e<s)break e}o=t.length;break t}if(!(e>=r)){let a=t[1];e<a&&(n=2,r=a);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(s=r,r=t[--n-1],e>=r)break e}o=n,n=0;break t}break n}for(;n<o;){let a=n+o>>>1;e<t[a]?o=a:n=a+1}if(s=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,s)}return this.interpolate_(n,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,s=this.valueSize,r=e*s;for(let o=0;o!==s;++o)t[o]=n[r+o];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Tl=class extends Is{constructor(e,t,n,s){super(e,t,n,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:zh,endingEnd:zh}}intervalChanged_(e,t,n){let s=this.parameterPositions,r=e-2,o=e+1,a=s[r],l=s[o];if(a===void 0)switch(this.getSettings_().endingStart){case Vh:r=e,a=2*t-n;break;case Gh:r=s.length-2,a=t+s[r]-s[r+1];break;default:r=e,a=n}if(l===void 0)switch(this.getSettings_().endingEnd){case Vh:o=e,l=2*n-t;break;case Gh:o=1,l=n+s[1]-s[0];break;default:o=e-1,l=t}let c=(n-t)*.5,h=this.valueSize;this._weightPrev=c/(t-a),this._weightNext=c/(l-n),this._offsetPrev=r*h,this._offsetNext=o*h}interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this._offsetPrev,p=this._offsetNext,d=this._weightPrev,f=this._weightNext,g=(n-t)/(s-t),x=g*g,u=x*g,m=-d*u+2*d*x-d*g,_=(1+d)*u+(-1.5-2*d)*x+(-.5+d)*g+1,M=(-1-f)*u+(1.5+f)*x+.5*g,y=f*u-f*x;for(let S=0;S!==a;++S)r[S]=m*o[h+S]+_*o[c+S]+M*o[l+S]+y*o[p+S];return r}},El=class extends Is{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=(n-t)/(s-t),p=1-h;for(let d=0;d!==a;++d)r[d]=o[c+d]*p+o[l+d]*h;return r}},Cl=class extends Is{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e){return this.copySampleValue_(e-1)}},Rl=class extends Is{interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this.inTangents,p=this.outTangents;if(!h||!p){let g=(n-t)/(s-t),x=1-g;for(let u=0;u!==a;++u)r[u]=o[c+u]*x+o[l+u]*g;return r}let d=a*2,f=e-1;for(let g=0;g!==a;++g){let x=o[c+g],u=o[l+g],m=f*d+g*2,_=p[m],M=p[m+1],y=e*d+g*2,S=h[y],b=h[y+1],v=Zm(n,t,_,S,s);r[g]=Jf(v,x,M,b,u)}return r}};function Jf(i,e,t,n,s){let r=1-i;return r*r*r*e+3*r*r*i*t+3*r*i*i*n+i*i*i*s}function $m(i,e,t,n,s){let r=1-i;return 3*r*r*(t-e)+6*r*i*(n-t)+3*i*i*(s-n)}function Zm(i,e,t,n,s){let r=(i-e)/(s-e);for(let o=0;o<8;o++){let a=Jf(r,e,t,n,s)-i;if(Math.abs(a)<1e-10)break;let l=$m(r,e,t,n,s);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-a/l))}return r}var Zn=class{constructor(e,t,n,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Ir(t,this.TimeBufferType),this.values=Ir(n,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Ir(e.times,Array),values:Ir(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(n.interpolation=s),nl(e.settings)&&(n.settings={inTangents:Ir(e.settings.inTangents,Array),outTangents:Ir(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Cl(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new El(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Tl(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Rl(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case vo:t=this.InterpolantFactoryMethodDiscrete;break;case gl:t=this.InterpolantFactoryMethodLinear;break;case ol:t=this.InterpolantFactoryMethodSmooth;break;case kh:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return Ye("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return vo;case this.InterpolantFactoryMethodLinear:return gl;case this.InterpolantFactoryMethodSmooth:return ol;case this.InterpolantFactoryMethodBezier:return kh}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]+=e;nl(this.settings)&&(lf(this.settings.inTangents,e),lf(this.settings.outTangents,e))}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,s=t.length;n!==s;++n)t[n]*=e;nl(this.settings)&&(cf(this.settings.inTangents,e),cf(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,s=n.length,r=0,o=s-1;for(;r!==s&&n[r]<e;)++r;for(;o!==-1&&n[o]>t;)--o;if(++o,r!==0||o!==s){r>=o&&(o=Math.max(o,1),r=o-1);let a=this.getValueSize();this.times=n.slice(r,o),this.values=this.values.slice(r*a,o*a)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(Xe("KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,s=this.values,r=n.length;r===0&&(Xe("KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==r;a++){let l=n[a];if(typeof l=="number"&&isNaN(l)){Xe("KeyframeTrack: Time is not a valid number.",this,a,l),e=!1;break}if(o!==null&&o>l){Xe("KeyframeTrack: Out of order keys.",this,a,l,o),e=!1;break}o=l}if(s!==void 0&&pm(s))for(let a=0,l=s.length;a!==l;++a){let c=s[a];if(isNaN(c)){Xe("KeyframeTrack: Value is not a valid number.",this,a,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),s=this.getInterpolation()===ol,r=e.length-1,o=1;for(let a=1;a<r;++a){let l=!1,c=e[a],h=e[a+1];if(c!==h&&(a!==1||c!==e[0]))if(s)l=!0;else{let p=a*n,d=p-n,f=p+n;for(let g=0;g!==n;++g){let x=t[p+g];if(x!==t[d+g]||x!==t[f+g]){l=!0;break}}}if(l){if(a!==o){e[o]=e[a];let p=a*n,d=o*n;for(let f=0;f!==n;++f)t[d+f]=t[p+f]}++o}}if(r>0){e[o]=e[r];for(let a=r*n,l=o*n,c=0;c!==n;++c)t[l+c]=t[a+c];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=t.slice(0,o*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,s=new n(this.name,e,t);return s.createInterpolant=this.createInterpolant,nl(this.settings)&&(s.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),s}};function lf(i,e){for(let t=0,n=i.length;t!==n;t+=2)i[t]+=e}function cf(i,e){for(let t=0,n=i.length;t!==n;t+=2)i[t]*=e}Zn.prototype.ValueTypeName="";Zn.prototype.TimeBufferType=Float32Array;Zn.prototype.ValueBufferType=Float32Array;Zn.prototype.DefaultInterpolation=gl;var Ls=class extends Zn{constructor(e,t,n){super(e,t,n)}};Ls.prototype.ValueTypeName="bool";Ls.prototype.ValueBufferType=Array;Ls.prototype.DefaultInterpolation=vo;Ls.prototype.InterpolantFactoryMethodLinear=void 0;Ls.prototype.InterpolantFactoryMethodSmooth=void 0;var Pl=class extends Zn{constructor(e,t,n,s){super(e,t,n,s)}};Pl.prototype.ValueTypeName="color";var Il=class extends Zn{constructor(e,t,n,s){super(e,t,n,s)}};Il.prototype.ValueTypeName="number";var Ll=class extends Is{constructor(e,t,n,s){super(e,t,n,s)}interpolate_(e,t,n,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=(n-t)/(s-t),c=e*a;for(let h=c+a;c!==h;c+=4)Hi.slerpFlat(r,0,o,c-a,o,c,l);return r}},No=class extends Zn{constructor(e,t,n,s){super(e,t,n,s)}InterpolantFactoryMethodLinear(e){return new Ll(this.times,this.values,this.getValueSize(),e)}};No.prototype.ValueTypeName="quaternion";No.prototype.InterpolantFactoryMethodSmooth=void 0;var Ds=class extends Zn{constructor(e,t,n){super(e,t,n)}};Ds.prototype.ValueTypeName="string";Ds.prototype.ValueBufferType=Array;Ds.prototype.DefaultInterpolation=vo;Ds.prototype.InterpolantFactoryMethodLinear=void 0;Ds.prototype.InterpolantFactoryMethodSmooth=void 0;var Dl=class extends Zn{constructor(e,t,n,s){super(e,t,n,s)}};Dl.prototype.ValueTypeName="vector";var Nl=class{constructor(e,t,n){let s=this,r=!1,o=0,a=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(h){a++,r===!1&&s.onStart!==void 0&&s.onStart(h,o,a),r=!0},this.itemEnd=function(h){o++,s.onProgress!==void 0&&s.onProgress(h,o,a),o===a&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,p){return c.push(h,p),this},this.removeHandler=function(h){let p=c.indexOf(h);return p!==-1&&c.splice(p,2),this},this.getHandler=function(h){for(let p=0,d=c.length;p<d;p+=2){let f=c[p],g=c[p+1];if(f.global&&(f.lastIndex=0),f.test(h))return g}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Kf=new Nl,Fl=class{constructor(e){this.manager=e!==void 0?e:Kf,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(s,r){n.load(e,s,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}};Fl.DEFAULT_MATERIAL_NAME="__DEFAULT";var Fo=class extends zn{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new je(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},Uo=class extends Fo{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(zn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new je(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},Bh=new Mt,hf=new Y,uf=new Y,Ul=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ve(512,512),this.mapType=Vn,this.map=null,this.mapPass=null,this.matrix=new Mt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new hs,this._frameExtents=new Ve(1,1),this._viewportCount=1,this._viewports=[new dt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;hf.setFromMatrixPosition(e.matrixWorld),t.position.copy(hf),uf.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(uf),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,s){Bh.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(Bh,e.coordinateSystem,e.reversedDepth);let r=this._frameExtents,o=s?s.z/r.x:1,a=s?s.w/r.y:1,l=s?s.x/r.x:0,c=s?s.y/r.y:0;e.coordinateSystem===Ur||e.reversedDepth?t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,1,0,0,0,0,1):t.set(.5*o,0,0,.5*o+l,0,.5*a,0,.5*a+c,0,0,.5,.5,0,0,0,1),t.multiply(Bh)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this.filterNode=e.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.autoUpdate=this.autoUpdate,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},il=new Y,sl=new Hi,Oi=new Y,Oo=class extends zn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Mt,this.projectionMatrix=new Mt,this.projectionMatrixInverse=new Mt,this.coordinateSystem=fi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(il,sl,Oi),Oi.x===1&&Oi.y===1&&Oi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(il,sl,Oi.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){let s=super.updateWorldMatrix(e,t,n);return this.matrixWorld.decompose(il,sl,Oi),Oi.x===1&&Oi.y===1&&Oi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(il,sl,Oi.set(1,1,1)).invert(),s}clone(){return new this.constructor().copy(this)}},Cs=new Y,df=new Ve,ff=new Ve,xn=class extends Oo{constructor(e=50,t=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=xl*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(fh*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return xl*2*Math.atan(Math.tan(fh*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Cs.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Cs.x,Cs.y).multiplyScalar(-e/Cs.z),Cs.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Cs.x,Cs.y).multiplyScalar(-e/Cs.z)}getViewSize(e,t){return this.getViewBounds(e,df,ff),t.subVectors(ff,df)}setViewOffset(e,t,n,s,r,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(fh*.5*this.fov)/this.zoom,n=2*t,s=this.aspect*n,r=-.5*s,o=this.view;if(this.view!==null&&this.view.enabled){let l=o.fullWidth,c=o.fullHeight;r+=o.offsetX*s/l,t-=o.offsetY*n/c,s*=o.width/l,n*=o.height/c}let a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}};var Bo=class extends Oo{constructor(e=-1,t=1,n=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=n-e,o=n+e,a=s+t,l=s-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,o=r+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},Wh=class extends Ul{constructor(){super(new Bo(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},ko=class extends Fo{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(zn.DEFAULT_UP),this.updateMatrix(),this.target=new zn,this.shadow=new Wh}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var fs=class extends pn{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}};var Lr=-90,Dr=1,Vr=class extends zn{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new xn(Lr,Dr,e,t);s.layers=this.layers,this.add(s);let r=new xn(Lr,Dr,e,t);r.layers=this.layers,this.add(r);let o=new xn(Lr,Dr,e,t);o.layers=this.layers,this.add(o);let a=new xn(Lr,Dr,e,t);a.layers=this.layers,this.add(a);let l=new xn(Lr,Dr,e,t);l.layers=this.layers,this.add(l);let c=new xn(Lr,Dr,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,s,r,o,a,l]=t;for(let c of t)this.remove(c);if(e===fi)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===Ur)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,o,a,l,c,h]=this.children,p=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),g=e.xr.enabled;e.xr.enabled=!1;let x=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let u=!1;e.isWebGLRenderer===!0?u=e.state.buffers.depth.getReversed():u=e.reversedDepthBuffer,e.setRenderTarget(n,0,s),u&&e.autoClear===!1&&e.clearDepth(),e.render(t,r),e.setRenderTarget(n,1,s),u&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,2,s),u&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,3,s),u&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(n,4,s),u&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.mipmapsAutoUpdate=x,e.setRenderTarget(n,5,s),u&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(p,d,f),e.xr.enabled=g,n.texture.needsPMREMUpdate=!0}},Ol=class extends xn{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}};var yu="\\[\\]\\.:\\/",Jm=new RegExp("["+yu+"]","g"),bu="[^"+yu+"]",Km="[^"+yu.replace("\\.","")+"]",jm=/((?:WC+[\/:])*)/.source.replace("WC",bu),Qm=/(WCOD+)?/.source.replace("WCOD",Km),eg=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",bu),tg=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",bu),ng=new RegExp("^"+jm+Qm+eg+tg+"$"),ig=["material","materials","bones","map"],rl=["__proto__","constructor","prototype"],Xh=class{constructor(e,t,n){let s=n||Ut.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,s)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,s=this._bindings[n];s!==void 0&&s.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=n.length;s!==r;++s)n[s].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},Ut=class i{constructor(e,t,n){this.path=t,this.parsedPath=n||i.parseTrackName(t),this.node=i.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new i.Composite(e,t,n):new i(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Jm,"")}static parseTrackName(e){let t=ng.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},s=n.nodeName&&n.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=n.nodeName.substring(s+1);ig.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,s),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let o=0;o<r.length;o++){let a=r[o];if(a.name===t||a.uuid===t)return a;let l=n(a.children);if(l)return l}return null},s=n(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)e[t++]=n[s]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let s=0,r=n.length;s!==r;++s)n[s]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,s=t.propertyName,r=t.propertyIndex;if(e||(e=i.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){Ye("PropertyBinding: No target node found for track: "+this.path+".");return}if(rl.includes(n)||rl.includes(t.objectIndex)||rl.includes(s)||rl.includes(r)){Xe("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let c=t.objectIndex;switch(n){case"materials":if(!e.material){Xe("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){Xe("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){Xe("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){Xe("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){Xe("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){Xe("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(c!==void 0){if(e[c]===void 0){Xe("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let o=e[s];if(o===void 0){let c=t.nodeName;Xe("PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?a=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){Xe("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){Xe("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}if(o[r]===void 0){Xe("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",e);return}l=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=r}else o.fromArray!==void 0&&o.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(l=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Ut.Composite=Xh;Ut.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Ut.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Ut.prototype.GetterByBindingType=[Ut.prototype._getValue_direct,Ut.prototype._getValue_array,Ut.prototype._getValue_arrayElement,Ut.prototype._getValue_toArray];Ut.prototype.SetterByBindingTypeAndVersioning=[[Ut.prototype._setValue_direct,Ut.prototype._setValue_direct_setNeedsUpdate,Ut.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Ut.prototype._setValue_array,Ut.prototype._setValue_array_setNeedsUpdate,Ut.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Ut.prototype._setValue_arrayElement,Ut.prototype._setValue_arrayElement_setNeedsUpdate,Ut.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Ut.prototype._setValue_fromArray,Ut.prototype._setValue_fromArray_setNeedsUpdate,Ut.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Zb=new Float32Array(1);var Eu=class Eu{constructor(e,t,n,s){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,s)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,s){let r=this.elements;return r[0]=e,r[2]=t,r[1]=n,r[3]=s,this}};Eu.prototype.isMatrix2=!0;var qh=Eu;function Mu(i,e,t,n){let s=sg(n);switch(t){case hu:return i*e;case du:return i*e/s.components*s.byteLength;case Xo:return i*e/s.components*s.byteLength;case Fs:return i*e*2/s.components*s.byteLength;case Wl:return i*e*2/s.components*s.byteLength;case uu:return i*e*3/s.components*s.byteLength;case qt:return i*e*4/s.components*s.byteLength;case Xl:return i*e*4/s.components*s.byteLength;case qo:case Yo:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case $o:case Zo:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case Yl:case Zl:return Math.max(i,16)*Math.max(e,8)/4;case ql:case $l:return Math.max(i,8)*Math.max(e,8)/2;case Jl:case Kl:case Ql:case ec:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case jl:case Jo:case tc:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case nc:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case ic:return Math.floor((i+4)/5)*Math.floor((e+3)/4)*16;case sc:return Math.floor((i+4)/5)*Math.floor((e+4)/5)*16;case rc:return Math.floor((i+5)/6)*Math.floor((e+4)/5)*16;case oc:return Math.floor((i+5)/6)*Math.floor((e+5)/6)*16;case ac:return Math.floor((i+7)/8)*Math.floor((e+4)/5)*16;case lc:return Math.floor((i+7)/8)*Math.floor((e+5)/6)*16;case cc:return Math.floor((i+7)/8)*Math.floor((e+7)/8)*16;case hc:return Math.floor((i+9)/10)*Math.floor((e+4)/5)*16;case uc:return Math.floor((i+9)/10)*Math.floor((e+5)/6)*16;case dc:return Math.floor((i+9)/10)*Math.floor((e+7)/8)*16;case fc:return Math.floor((i+9)/10)*Math.floor((e+9)/10)*16;case pc:return Math.floor((i+11)/12)*Math.floor((e+9)/10)*16;case mc:return Math.floor((i+11)/12)*Math.floor((e+11)/12)*16;case gc:case xc:case vc:return Math.ceil(i/4)*Math.ceil(e/4)*16;case _c:case yc:return Math.ceil(i/4)*Math.ceil(e/4)*8;case Ko:case bc:return Math.ceil(i/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function sg(i){switch(i){case Vn:case ou:return{byteLength:1,components:1};case Xr:case au:case Ei:return{byteLength:2,components:1};case Gl:case Hl:return{byteLength:2,components:4};case mi:case Vl:case Tn:return{byteLength:4,components:1};case lu:case cu:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Ye("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function _0(){let i=null,e=!1,t=null,n=null;function s(r,o){n=i.requestAnimationFrame(s),t(r,o)}return{start:function(){e!==!0&&t!==null&&i!==null&&(n=i.requestAnimationFrame(s),e=!0)},stop:function(){i!==null&&i.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){i=r}}}function og(i){let e=new WeakMap;function t(l,c){let h=l.array,p=l.usage,d=h.byteLength,f=i.createBuffer();i.bindBuffer(c,f),i.bufferData(c,h,p),l.onUploadCallback();let g;if(h instanceof Float32Array)g=i.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)g=i.HALF_FLOAT;else if(h instanceof Uint16Array)g=i.UNSIGNED_SHORT;else if(h instanceof Int16Array)g=i.SHORT;else if(h instanceof Uint32Array)g=i.UNSIGNED_INT;else if(h instanceof Int32Array)g=i.INT;else if(h instanceof Int8Array)g=i.BYTE;else if(h instanceof Uint8Array)g=i.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)g=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:f,type:g,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:d}}function n(l,c,h){let p=c.array,d=c.updateRanges;if(i.bindBuffer(h,l),d.length===0)i.bufferSubData(h,0,p);else{d.sort(s);let f=0;for(let g=1;g<d.length;g++){let x=d[f],u=d[g];u.start<=x.start+x.count+1?x.count=Math.max(x.count,u.start+u.count-x.start):(++f,d[f]=u)}d.length=f+1;for(let g=0,x=d.length;g<x;g++){let u=d[g];i.bufferSubData(h,u.start*p.BYTES_PER_ELEMENT,p,u.start,u.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),e.get(l)}function o(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=e.get(l);c&&(i.deleteBuffer(c.buffer),e.delete(l))}function a(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let p=e.get(l);(!p||p.version<l.version)&&e.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=e.get(l);if(h===void 0)e.set(l,t(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(h.buffer,l,c),h.version=l.version}}return{get:r,remove:o,update:a}}var ag=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,lg=`#ifdef USE_ALPHAHASH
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
#endif`,cg=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,hg=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,ug=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,dg=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,fg=`#ifdef USE_AOMAP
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
#endif`,pg=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,mg=`#ifdef USE_BATCHING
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
#endif`,gg=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,xg=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,vg=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,_g=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,yg=`#ifdef USE_IRIDESCENCE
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
#endif`,bg=`#ifdef USE_BUMPMAP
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
#endif`,Mg=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,Sg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,wg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Ag=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Tg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,Eg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,Cg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,Rg=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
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
#endif`,Pg=`#define PI 3.141592653589793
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
} // validated`,Ig=`vec3 transformedNormal = objectNormal;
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
#endif`,Lg=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Dg=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Ng=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Fg=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Ug="gl_FragColor = linearToOutputTexel( gl_FragColor );",Og=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Bg=`#ifdef USE_ENVMAP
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
#endif`,kg=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,zg=`#ifdef USE_ENVMAP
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
#endif`,Vg=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Gg=`#ifdef USE_ENVMAP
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
#endif`,Hg=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Wg=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Xg=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,qg=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Yg=`#ifdef USE_GRADIENTMAP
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
}`,$g=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Zg=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Jg=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Kg=`uniform bool receiveShadow;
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
#include <lightprobes_pars_fragment>`,jg=`#ifdef USE_ANISOTROPY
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
#endif`,Qg=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,e1=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,t1=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,n1=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,i1=`PhysicalMaterial material;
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
#endif`,s1=`uniform sampler2D dfgLUT;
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
}`,r1=`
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
#endif`,o1=`#if defined( RE_IndirectDiffuse )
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
#endif`,a1=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,l1=`#if NUM_LIGHT_PROBE_GRIDS > 0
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
#endif`,c1=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,h1=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,u1=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,d1=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,f1=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,p1=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,m1=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,g1=`#if defined( USE_POINTS_UV )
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
#endif`,x1=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,v1=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,_1=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,y1=`#if defined( USE_MORPHCOLORS )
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
#endif`,b1=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,M1=`#ifdef USE_MORPHTARGETS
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
#endif`,S1=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,w1=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,A1=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,T1=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,E1=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,C1=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,R1=`#ifdef USE_NORMALMAP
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
#endif`,P1=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,I1=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,L1=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,D1=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,N1=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,F1=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,U1=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,O1=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,B1=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,k1=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,z1=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,V1=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,G1=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,H1=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,W1=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,X1=`float getShadowMask() {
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
}`,q1=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Y1=`#ifdef USE_SKINNING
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
#endif`,$1=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Z1=`#ifdef USE_SKINNING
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
#endif`,J1=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,K1=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,j1=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Q1=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,ex=`#ifdef USE_TRANSMISSION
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
#endif`,tx=`#ifdef USE_TRANSMISSION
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
#endif`,nx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,ix=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,sx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,rx=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,ox=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,ax=`uniform sampler2D t2D;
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
}`,lx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cx=`uniform float backgroundBlurriness;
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
}`,hx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,ux=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,dx=`#include <common>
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
}`,fx=`#if DEPTH_PACKING == 3200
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
}`,px=`#define DISTANCE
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
}`,mx=`#define DISTANCE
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
}`,gx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,xx=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,vx=`uniform float scale;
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
}`,_x=`uniform vec3 diffuse;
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
}`,yx=`#include <common>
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
}`,bx=`uniform vec3 diffuse;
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
}`,Mx=`#define LAMBERT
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
}`,Sx=`#define LAMBERT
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
}`,wx=`#define MATCAP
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
}`,Ax=`#define MATCAP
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
}`,Tx=`#define NORMAL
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
}`,Ex=`#define NORMAL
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
}`,Cx=`#define PHONG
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
}`,Rx=`#define PHONG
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
}`,Px=`#define STANDARD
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
}`,Ix=`#define STANDARD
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
}`,Lx=`#define TOON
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
}`,Dx=`#define TOON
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
}`,Nx=`uniform float size;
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
}`,Fx=`uniform vec3 diffuse;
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
}`,Ux=`#include <common>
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
}`,Ox=`uniform vec3 color;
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
}`,Bx=`uniform float rotation;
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
}`,kx=`uniform vec3 diffuse;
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
}`,nt={alphahash_fragment:ag,alphahash_pars_fragment:lg,alphamap_fragment:cg,alphamap_pars_fragment:hg,alphatest_fragment:ug,alphatest_pars_fragment:dg,aomap_fragment:fg,aomap_pars_fragment:pg,batching_pars_vertex:mg,batching_vertex:gg,begin_vertex:xg,beginnormal_vertex:vg,bsdfs:_g,iridescence_fragment:yg,bumpmap_pars_fragment:bg,clipping_planes_fragment:Mg,clipping_planes_pars_fragment:Sg,clipping_planes_pars_vertex:wg,clipping_planes_vertex:Ag,color_fragment:Tg,color_pars_fragment:Eg,color_pars_vertex:Cg,color_vertex:Rg,common:Pg,defaultnormal_vertex:Ig,displacementmap_pars_vertex:Lg,displacementmap_vertex:Dg,emissivemap_fragment:Ng,emissivemap_pars_fragment:Fg,colorspace_fragment:Ug,colorspace_pars_fragment:Og,envmap_fragment:Bg,envmap_common_pars_fragment:kg,envmap_pars_fragment:zg,envmap_pars_vertex:Vg,envmap_physical_pars_fragment:jg,envmap_vertex:Gg,fog_vertex:Hg,fog_pars_vertex:Wg,fog_fragment:Xg,fog_pars_fragment:qg,gradientmap_pars_fragment:Yg,lightmap_pars_fragment:$g,lights_lambert_fragment:Zg,lights_lambert_pars_fragment:Jg,lights_pars_begin:Kg,lights_toon_fragment:Qg,lights_toon_pars_fragment:e1,lights_phong_fragment:t1,lights_phong_pars_fragment:n1,lights_physical_fragment:i1,lights_physical_pars_fragment:s1,lights_fragment_begin:r1,lights_fragment_maps:o1,lights_fragment_end:a1,lightprobes_pars_fragment:l1,logdepthbuf_fragment:c1,logdepthbuf_pars_fragment:h1,logdepthbuf_pars_vertex:u1,logdepthbuf_vertex:d1,map_fragment:f1,map_pars_fragment:p1,map_particle_fragment:m1,map_particle_pars_fragment:g1,metalnessmap_fragment:x1,metalnessmap_pars_fragment:v1,morphinstance_vertex:_1,morphcolor_vertex:y1,morphnormal_vertex:b1,morphtarget_pars_vertex:M1,morphtarget_vertex:S1,normal_fragment_begin:w1,normal_fragment_maps:A1,normal_pars_fragment:T1,normal_pars_vertex:E1,normal_vertex:C1,normalmap_pars_fragment:R1,clearcoat_normal_fragment_begin:P1,clearcoat_normal_fragment_maps:I1,clearcoat_pars_fragment:L1,iridescence_pars_fragment:D1,opaque_fragment:N1,packing:F1,premultiplied_alpha_fragment:U1,project_vertex:O1,dithering_fragment:B1,dithering_pars_fragment:k1,roughnessmap_fragment:z1,roughnessmap_pars_fragment:V1,shadowmap_pars_fragment:G1,shadowmap_pars_vertex:H1,shadowmap_vertex:W1,shadowmask_pars_fragment:X1,skinbase_vertex:q1,skinning_pars_vertex:Y1,skinning_vertex:$1,skinnormal_vertex:Z1,specularmap_fragment:J1,specularmap_pars_fragment:K1,tonemapping_fragment:j1,tonemapping_pars_fragment:Q1,transmission_fragment:ex,transmission_pars_fragment:tx,uv_pars_fragment:nx,uv_pars_vertex:ix,uv_vertex:sx,worldpos_vertex:rx,background_vert:ox,background_frag:ax,backgroundCube_vert:lx,backgroundCube_frag:cx,cube_vert:hx,cube_frag:ux,depth_vert:dx,depth_frag:fx,distance_vert:px,distance_frag:mx,equirect_vert:gx,equirect_frag:xx,linedashed_vert:vx,linedashed_frag:_x,meshbasic_vert:yx,meshbasic_frag:bx,meshlambert_vert:Mx,meshlambert_frag:Sx,meshmatcap_vert:wx,meshmatcap_frag:Ax,meshnormal_vert:Tx,meshnormal_frag:Ex,meshphong_vert:Cx,meshphong_frag:Rx,meshphysical_vert:Px,meshphysical_frag:Ix,meshtoon_vert:Lx,meshtoon_frag:Dx,points_vert:Nx,points_frag:Fx,shadow_vert:Ux,shadow_frag:Ox,sprite_vert:Bx,sprite_frag:kx},ta=class extends $n{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},s=[n,n,n,n,n,n];this.texture=new Co(s),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},s=new zr(5,5,5),r=new Et({name:"CubemapFromEquirect",uniforms:lr(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:On,blending:sr});r.uniforms.tEquirect.value=t;let o=new Yt(s,r),a=t.minFilter;return t.minFilter===Bn&&(t.minFilter=Bt),new Vr(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,n=!0,s=!0){let r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,n,s);e.setRenderTarget(r)}},Tc=class{constructor(e,t){this._renderer=e,this._name=t,this._cubeCamera=new Vr(1,10,null),this._boxMesh=new Yt(new zr(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(e,t){let n;return e.mapping===ps||e.mapping===Ns?(this._cubemapMaterial===null&&(this._cubemapMaterial=Qf(this._name)),n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=jf(this._name)),n=this._equirectMaterial),n.uniforms.envMap.value=e,this.render(t,0,n),t}render(e,t,n){let s=this._boxMesh,r=this._cubeCamera;s.material=n,r.renderTarget=e,r.activeMipmapLevel=t;let o=e.width>>t;e.viewport.set(0,0,o,o),r.update(this._renderer,s),e.viewport.set(0,0,e.width,e.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Qf(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=jf(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function Ec(i,e,t){return new ta(i,{minFilter:Bn,generateMipmaps:e,type:Ei,colorSpace:_o,depthBuffer:t})}function Yr(i,e,t){return new Et({name:i,uniforms:e,vertexShader:nt.cube_vert,fragmentShader:t,side:On,blending:sr,depthTest:!1,depthWrite:!1})}function jf(i){return Yr(i+"EquirectangularToCubemap",{envMap:{value:null}},`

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
	`)}function Qf(i){return Yr(i+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var zx=256,e0=256,Vx=512,Pu=class{constructor(e){this._cubeMapGenerator=new Tc(e,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(e,t,n=null){let s=t*9-1,r=(s<0?Math.max(s+1,0):Math.pow(2,s))/64,o=Math.min(Math.max(Sc(6/r),16),zx),a=Math.min(2*o,e0),l=2/a,c=2/o,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);n!==null&&n.width!==o&&(n.dispose(),n=null),n===null&&(n=Ec(o,!1,!1),n.texture.minFilter=Bt);let p=this._getSourceTarget(e);this._blurMaterial===null&&(this._blurMaterial=Gx());let d=this._blurMaterial.uniforms;return d.envMap.value=p.texture,d.falloff.value=-.5/(h*h),d.level.value=Math.log2(p.width/a),d.sourceSize.value=a,d.radius.value=o>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(e){let t=e.image,s=e.mapping===ps||e.mapping===Ns?t[0].width||t[0].image.width:t.width/8,r=Math.min(Math.max(Sc(s),e0),Vx);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=Ec(r,!0,!1)),this._cubeMapGenerator.fromTexture(e,this._sourceTarget),this._sourceTarget}};function Gx(){return Yr("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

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
	`)}var Ae={common:{diffuse:{value:new je(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ze},alphaMap:{value:null},alphaMapTransform:{value:new Ze},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ze}},envmap:{envMap:{value:null},envMapRotation:{value:new Ze},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ze}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ze}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ze},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ze},normalScale:{value:new Ve(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ze},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ze}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ze}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ze}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new je(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new je(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ze},alphaTest:{value:0},uvTransform:{value:new Ze}},sprite:{diffuse:{value:new je(16777215)},opacity:{value:1},center:{value:new Ve(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ze},alphaMap:{value:null},alphaMapTransform:{value:new Ze},alphaTest:{value:0}}},$i={basic:{uniforms:En([Ae.common,Ae.specularmap,Ae.envmap,Ae.aomap,Ae.lightmap,Ae.fog]),vertexShader:nt.meshbasic_vert,fragmentShader:nt.meshbasic_frag},lambert:{uniforms:En([Ae.common,Ae.specularmap,Ae.envmap,Ae.aomap,Ae.lightmap,Ae.emissivemap,Ae.bumpmap,Ae.normalmap,Ae.displacementmap,Ae.fog,Ae.lights,{emissive:{value:new je(0)},envMapIntensity:{value:1}}]),vertexShader:nt.meshlambert_vert,fragmentShader:nt.meshlambert_frag},phong:{uniforms:En([Ae.common,Ae.specularmap,Ae.envmap,Ae.aomap,Ae.lightmap,Ae.emissivemap,Ae.bumpmap,Ae.normalmap,Ae.displacementmap,Ae.fog,Ae.lights,{emissive:{value:new je(0)},specular:{value:new je(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:nt.meshphong_vert,fragmentShader:nt.meshphong_frag},standard:{uniforms:En([Ae.common,Ae.envmap,Ae.aomap,Ae.lightmap,Ae.emissivemap,Ae.bumpmap,Ae.normalmap,Ae.displacementmap,Ae.roughnessmap,Ae.metalnessmap,Ae.fog,Ae.lights,{emissive:{value:new je(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:nt.meshphysical_vert,fragmentShader:nt.meshphysical_frag},toon:{uniforms:En([Ae.common,Ae.aomap,Ae.lightmap,Ae.emissivemap,Ae.bumpmap,Ae.normalmap,Ae.displacementmap,Ae.gradientmap,Ae.fog,Ae.lights,{emissive:{value:new je(0)}}]),vertexShader:nt.meshtoon_vert,fragmentShader:nt.meshtoon_frag},matcap:{uniforms:En([Ae.common,Ae.bumpmap,Ae.normalmap,Ae.displacementmap,Ae.fog,{matcap:{value:null}}]),vertexShader:nt.meshmatcap_vert,fragmentShader:nt.meshmatcap_frag},points:{uniforms:En([Ae.points,Ae.fog]),vertexShader:nt.points_vert,fragmentShader:nt.points_frag},dashed:{uniforms:En([Ae.common,Ae.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:nt.linedashed_vert,fragmentShader:nt.linedashed_frag},depth:{uniforms:En([Ae.common,Ae.displacementmap]),vertexShader:nt.depth_vert,fragmentShader:nt.depth_frag},normal:{uniforms:En([Ae.common,Ae.bumpmap,Ae.normalmap,Ae.displacementmap,{opacity:{value:1}}]),vertexShader:nt.meshnormal_vert,fragmentShader:nt.meshnormal_frag},sprite:{uniforms:En([Ae.sprite,Ae.fog]),vertexShader:nt.sprite_vert,fragmentShader:nt.sprite_frag},background:{uniforms:{uvTransform:{value:new Ze},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:nt.background_vert,fragmentShader:nt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ze}},vertexShader:nt.backgroundCube_vert,fragmentShader:nt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:nt.cube_vert,fragmentShader:nt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:nt.equirect_vert,fragmentShader:nt.equirect_frag},distance:{uniforms:En([Ae.common,Ae.displacementmap,{referencePosition:{value:new Y},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:nt.distance_vert,fragmentShader:nt.distance_frag},shadow:{uniforms:En([Ae.lights,Ae.fog,{color:{value:new je(0)},opacity:{value:1}}]),vertexShader:nt.shadow_vert,fragmentShader:nt.shadow_frag}};$i.physical={uniforms:En([$i.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ze},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ze},clearcoatNormalScale:{value:new Ve(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ze},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Ze},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ze},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ze},sheen:{value:0},sheenColor:{value:new je(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ze},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ze},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ze},transmissionSamplerSize:{value:new Ve},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ze},attenuationDistance:{value:0},attenuationColor:{value:new je(0)},specularColor:{value:new je(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ze},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ze},anisotropyVector:{value:new Ve},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ze}}]),vertexShader:nt.meshphysical_vert,fragmentShader:nt.meshphysical_frag};var wc={r:0,b:0,g:0},Hx=new Mt,y0=new Ze;y0.set(-1,0,0,0,1,0,0,0,1);function Wx(i,e,t,n,s,r){let o=new je(0),a=s===!0?0:1,l,c,h=null,p=0,d=null,f=new WeakMap,g=null;function x(S){let b=S.isScene===!0?S.background:null;if(b&&b.isTexture){let v=b.mapping;(v===ps||v===Ns||v===Ho||v===Wo)&&S.backgroundBlurriness>0&&b.isPMREMTexture===!1?b=u(S):b=e.get(b)}return b}function u(S){let b=S.background,v=f.get(S);v===void 0&&(v={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){v.texture.removeEventListener("dispose",v.onTextureDispose),v.texture=null,v.renderTarget.dispose(),v.renderTarget=null}},f.set(S,v));let w=S.backgroundBlurriness;if(v.texture!==b||v.version!==b.pmremVersion||v.blurriness!==w){let C=b.image;if(!(C&&(b.isCubeTexture===!0?C.length===6&&C.includes(void 0)===!1:C.height>0)))return null;g===null&&(g=new Pu(i)),v.renderTarget=g.fromTexture(b,w,v.renderTarget),v.texture!==b&&(v.texture!==null&&v.texture.removeEventListener("dispose",v.onTextureDispose),b.addEventListener("dispose",v.onTextureDispose),v.texture=b),v.version=b.pmremVersion,v.blurriness=w}return v.renderTarget.texture}function m(S){let b=!1,v=x(S);v===null?M(o,a):v&&v.isColor&&(M(v,1),b=!0);let w=i.xr.getEnvironmentBlendMode();w==="additive"?t.buffers.color.setClear(0,0,0,1,r):w==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,r),(i.autoClear||b)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function _(S,b){let v=x(b);v&&v.isCubeTexture?(c===void 0&&(c=new Yt(new zr(1,1,1),new Et({name:"BackgroundCubeMaterial",uniforms:lr($i.backgroundCube.uniforms),vertexShader:$i.backgroundCube.vertexShader,fragmentShader:$i.backgroundCube.fragmentShader,side:On,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(w,C,A){this.matrixWorld.copyPosition(A.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),n.update(c)),c.material.uniforms.envMap.value=v,c.material.uniforms.backgroundBlurriness.value=b.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(Hx.makeRotationFromEuler(b.backgroundRotation)).transpose(),v.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(y0),c.material.toneMapped=at.getTransfer(v.colorSpace)!==St,(h!==v||p!==v.version||d!==i.toneMapping)&&(c.material.needsUpdate=!0,h=v,p=v.version,d=i.toneMapping),c.layers.enableAll(),S.unshift(c,c.geometry,c.material,0,0,null)):v&&v.isTexture&&(l===void 0&&(l=new Yt(new ds(2,2),new Et({name:"BackgroundMaterial",uniforms:lr($i.background.uniforms),vertexShader:$i.background.vertexShader,fragmentShader:$i.background.fragmentShader,side:vn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),n.update(l)),l.material.uniforms.t2D.value=v,l.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,l.material.toneMapped=at.getTransfer(v.colorSpace)!==St,v.matrixAutoUpdate===!0&&v.updateMatrix(),l.material.uniforms.uvTransform.value.copy(v.matrix),(h!==v||p!==v.version||d!==i.toneMapping)&&(l.material.needsUpdate=!0,h=v,p=v.version,d=i.toneMapping),l.layers.enableAll(),S.unshift(l,l.geometry,l.material,0,0,null))}function M(S,b){S.getRGB(wc,_u(i)),t.buffers.color.setClear(wc.r,wc.g,wc.b,b,r)}function y(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),f=new WeakMap,g!==null&&(g.dispose(),g=null)}return{getClearColor:function(){return o},setClearColor:function(S,b=1){o.set(S),a=b,M(o,a)},getClearAlpha:function(){return a},setClearAlpha:function(S){a=S,M(o,a)},render:m,addToRenderList:_,dispose:y}}function Xx(i,e){let t=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=d(null),r=s,o=!1;function a(R,L,P,D,O){let W=!1,k=p(R,D,P,L);r!==k&&(r=k,c(r.object)),W=f(R,D,P,O),W&&g(R,D,P,O),O!==null&&e.update(O,i.ELEMENT_ARRAY_BUFFER),(W||o)&&(o=!1,y(R,L,P,D),O!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(O).buffer))}function l(){return i.createVertexArray()}function c(R){return i.bindVertexArray(R)}function h(R){return i.deleteVertexArray(R)}function p(R,L,P,D){let O=D.wireframe===!0,W=n[L.id];W===void 0&&(W={},n[L.id]=W);let k=R.isInstancedMesh===!0?R.id:0,q=W[k];q===void 0&&(q={},W[k]=q);let z=q[P.id];z===void 0&&(z={},q[P.id]=z);let N=z[O];return N===void 0&&(N=d(l()),z[O]=N),N}function d(R){let L=[],P=[],D=[];for(let O=0;O<t;O++)L[O]=0,P[O]=0,D[O]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:L,enabledAttributes:P,attributeDivisors:D,object:R,attributes:{},index:null}}function f(R,L,P,D){let O=r.attributes,W=L.attributes,k=0,q=P.getAttributes();for(let z in q)if(q[z].location>=0){let U=O[z],F=W[z];if(F===void 0&&(z==="instanceMatrix"&&R.instanceMatrix&&(F=R.instanceMatrix),z==="instanceColor"&&R.instanceColor&&(F=R.instanceColor)),U===void 0||U.attribute!==F||F&&U.data!==F.data)return!0;k++}return r.attributesNum!==k||r.index!==D}function g(R,L,P,D){let O={},W=L.attributes,k=0,q=P.getAttributes();for(let z in q)if(q[z].location>=0){let U=W[z];U===void 0&&(z==="instanceMatrix"&&R.instanceMatrix&&(U=R.instanceMatrix),z==="instanceColor"&&R.instanceColor&&(U=R.instanceColor));let F={};F.attribute=U,U&&U.data&&(F.data=U.data),O[z]=F,k++}r.attributes=O,r.attributesNum=k,r.index=D}function x(){let R=r.newAttributes;for(let L=0,P=R.length;L<P;L++)R[L]=0}function u(R){m(R,0)}function m(R,L){let P=r.newAttributes,D=r.enabledAttributes,O=r.attributeDivisors;P[R]=1,D[R]===0&&(i.enableVertexAttribArray(R),D[R]=1),O[R]!==L&&(i.vertexAttribDivisor(R,L),O[R]=L)}function _(){let R=r.newAttributes,L=r.enabledAttributes;for(let P=0,D=L.length;P<D;P++)L[P]!==R[P]&&(i.disableVertexAttribArray(P),L[P]=0)}function M(R,L,P,D,O,W,k){k===!0?i.vertexAttribIPointer(R,L,P,O,W):i.vertexAttribPointer(R,L,P,D,O,W)}function y(R,L,P,D){x();let O=D.attributes,W=P.getAttributes(),k=L.defaultAttributeValues;for(let q in W){let z=W[q];if(z.location>=0){let N=O[q];if(N===void 0&&(q==="instanceMatrix"&&R.instanceMatrix&&(N=R.instanceMatrix),q==="instanceColor"&&R.instanceColor&&(N=R.instanceColor)),N!==void 0){let U=N.normalized,F=N.itemSize,Z=e.get(N);if(Z===void 0)continue;let H=Z.buffer,V=Z.type,$=Z.bytesPerElement,j=V===i.INT||V===i.UNSIGNED_INT||N.gpuType===Vl;if(N.isInterleavedBufferAttribute){let te=N.data,de=te.isInterleavedBuffer===!0?te.stride:te.itemSize,Be=N.offset;if(te.isInstancedInterleavedBuffer||te.isInstancedBufferAttribute){for(let Ne=0;Ne<z.locationSize;Ne++)m(z.location+Ne,te.meshPerAttribute);R.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=te.meshPerAttribute*te.count)}else for(let Ne=0;Ne<z.locationSize;Ne++)u(z.location+Ne);i.bindBuffer(i.ARRAY_BUFFER,H);for(let Ne=0;Ne<z.locationSize;Ne++)M(z.location+Ne,F/z.locationSize,V,U,de*$,(Be+F/z.locationSize*Ne)*$,j)}else{if(N.isInstancedBufferAttribute){for(let te=0;te<z.locationSize;te++)m(z.location+te,N.meshPerAttribute);R.isInstancedMesh!==!0&&D._maxInstanceCount===void 0&&(D._maxInstanceCount=N.meshPerAttribute*N.count)}else for(let te=0;te<z.locationSize;te++)u(z.location+te);i.bindBuffer(i.ARRAY_BUFFER,H);for(let te=0;te<z.locationSize;te++)M(z.location+te,F/z.locationSize,V,U,F*$,F/z.locationSize*te*$,j)}}else if(k!==void 0){let U=k[q];if(U!==void 0)switch(U.length){case 2:i.vertexAttrib2fv(z.location,U);break;case 3:i.vertexAttrib3fv(z.location,U);break;case 4:i.vertexAttrib4fv(z.location,U);break;default:i.vertexAttrib1fv(z.location,U)}}}}_()}function S(){C();for(let R in n){let L=n[R];for(let P in L){let D=L[P];for(let O in D){let W=D[O];for(let k in W)h(W[k].object),delete W[k];delete D[O]}}delete n[R]}}function b(R){if(n[R.id]===void 0)return;let L=n[R.id];for(let P in L){let D=L[P];for(let O in D){let W=D[O];for(let k in W)h(W[k].object),delete W[k];delete D[O]}}delete n[R.id]}function v(R){for(let L in n){let P=n[L];for(let D in P){let O=P[D];if(O[R.id]===void 0)continue;let W=O[R.id];for(let k in W)h(W[k].object),delete W[k];delete O[R.id]}}}function w(R){for(let L in n){let P=n[L],D=R.isInstancedMesh===!0?R.id:0,O=P[D];if(O!==void 0){for(let W in O){let k=O[W];for(let q in k)h(k[q].object),delete k[q];delete O[W]}delete P[D],Object.keys(P).length===0&&delete n[L]}}}function C(){A(),o=!0,r!==s&&(r=s,c(r.object))}function A(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:C,resetDefaultState:A,dispose:S,releaseStatesOfGeometry:b,releaseStatesOfObject:w,releaseStatesOfProgram:v,initAttributes:x,enableAttribute:u,disableUnusedAttributes:_}}function qx(i,e,t){let n;function s(l){n=l}function r(l,c){i.drawArrays(n,l,c),t.update(c,n,1)}function o(l,c,h){h!==0&&(i.drawArraysInstanced(n,l,c,h),t.update(c,n,h))}function a(l,c,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,c,0,h);let d=0;for(let f=0;f<h;f++)d+=c[f];t.update(d,n,1)}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a}function Yx(i,e,t,n){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let v=e.get("EXT_texture_filter_anisotropic");s=i.getParameter(v.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(v){return!(v!==qt&&n.convert(v)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(v){let w=v===Ei&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(v!==Vn&&v!==Tn&&!w&&n.convert(v)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE))}function l(v){if(v==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";v="mediump"}return v==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",h=l(c);h!==c&&(Ye("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let p=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),d=t.logarithmicDepthBuffer===!0&&p===!1;t.reversedDepthBuffer===!0&&p===!1&&Ye("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),t.logarithmicDepthBuffer===!0&&p===!0&&Ye("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),g=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=i.getParameter(i.MAX_TEXTURE_SIZE),u=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),m=i.getParameter(i.MAX_VERTEX_ATTRIBS),_=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),M=i.getParameter(i.MAX_VARYING_VECTORS),y=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),S=i.getParameter(i.MAX_SAMPLES),b=i.getParameter(i.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:p,maxTextures:f,maxVertexTextures:g,maxTextureSize:x,maxCubemapSize:u,maxAttributes:m,maxVertexUniforms:_,maxVaryings:M,maxFragmentUniforms:y,maxSamples:S,samples:b}}function $x(i){let e=this,t=null,n=0,s=!1,r=!1,o=new Ti,a=new Ze,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(p,d){let f=p.length!==0||d||n!==0||s;return s=d,n=p.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(p,d){t=h(p,d,0)},this.setState=function(p,d,f){let g=p.clippingPlanes,x=p.clipIntersection,u=p.clipShadows,m=i.get(p);if(!s||g===null||g.length===0||r&&!u)r?h(null):c();else{let _=r?0:n,M=_*4,y=m.clippingState||null;l.value=y,y=h(g,d,M,f);for(let S=0;S!==M;++S)y[S]=t[S];m.clippingState=y,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=_}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(p,d,f,g){let x=p!==null?p.length:0,u=null;if(x!==0){if(u=l.value,g!==!0||u===null){let m=f+x*4,_=d.matrixWorldInverse;a.getNormalMatrix(_),(u===null||u.length<m)&&(u=new Float32Array(m));for(let M=0,y=f;M!==x;++M,y+=4)o.copy(p[M]).applyMatrix4(_,a),o.normal.toArray(u,y),u[y+3]=o.constant}l.value=u,l.needsUpdate=!0}return e.numPlanes=x,e.numIntersection=0,u}}var t0=256,Zx=3,Jx=20,b0=256,M0=16,Kx=3,jx=new Y,Qx=new je,Cc=class i{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Tc(e,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=.1,s=100,r={}){let{size:o=256,position:a=jx}=r,l=this._renderer;this._setSize(o);let c=this._allocateTarget(),h=this._getSourceTarget(!0);t>0&&(h.texture.mipmapsAutoUpdate=!1);let p=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,g=l.autoClearStencil,x=e.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,x===null&&(e.background=l.getClearColor(Qx));let u=new Vr(n,s,h);return u.position.copy(a),u.update(l,e),l.autoClear=p,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=g,e.background=x,t>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,t)),this._applyPMREM(c),c}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(t0,Sc(e))}_fromTexture(e,t){e.mapping===ps||e.mapping===Ns?this._setSize(e.image.length===0?t0:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._cubeMapGenerator.fromTexture(e,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=Ec(e,!1,!1),n=Math.log2(e)-Zx;for(let s=0;s<=n;s++)t.texture.mipmaps.push({width:e>>s,height:e>>s});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;return(n===null||n.width!==t||e&&n.depthBuffer===!1)&&(n!==null&&n.dispose(),this._sourceTarget=Ec(t,!0,e)),this._sourceTarget}_applyPMREM(e){this._ggxMaterial===null&&(this._ggxMaterial=ev(),this._integrationMaterial=tv());let t=this._cubeSize,n=e.texture.mipmaps.length-1,s=this._ggxMaterial.uniforms;s.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(t/M0);for(let o=0;o<=n;o++){let a=i.lodToRoughness(o,n);if(o>n-Kx)r.roughness.value=a,this._cubeMapGenerator.render(e,o,this._integrationMaterial);else{let l=a>0?Math.log2(t)+.5*Math.log2(6/(b0*Math.pow(a,4)))+.5:0;s.roughness.value=a,s.lodBias.value=l,this._cubeMapGenerator.render(e,o,this._ggxMaterial)}}}_blur(e,t){this._blurMaterial===null&&(this._blurMaterial=nv());let n=this._blurMaterial,s=n.uniforms,r=this._sourceTarget;s.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,s.envMap.value=r.texture,this._cubeMapGenerator.render(e,0,n),s.envMap.value=e.texture,this._cubeMapGenerator.render(r,0,n)}};function ev(){return Yr("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${b0}u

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
	`)}function tv(){return Yr("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:M0}},`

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
	`)}function nv(){return Yr("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Jx}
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
	`)}function iv(i){let e=new WeakMap,t=new WeakMap,n=null;function s(d,f=!1){return d==null?null:f?o(d):r(d)}function r(d){if(d&&d.isTexture){let f=d.mapping;if(f===Ho||f===Wo)if(e.has(d)){let g=e.get(d).texture;return a(g,d.mapping)}else{let g=d.image;if(g&&g.height>0){let x=new ta(g.height);return x.fromEquirectangularTexture(i,d),e.set(d,x),d.addEventListener("dispose",c),a(x.texture,d.mapping)}else return null}}return d}function o(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let f=d.mapping,g=f===Ho||f===Wo,x=f===ps||f===Ns;if(g||x){let u=t.get(d),m=u!==void 0?u.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==m)return n===null&&(n=new Cc(i)),u=g?n.fromEquirectangular(d,u):n.fromCubemap(d,u),u.texture.pmremVersion=d.pmremVersion,t.set(d,u),u.texture;if(u!==void 0)return u.texture;{let _=d.image;return g&&_&&_.height>0||x&&_&&l(_)?(n===null&&(n=new Cc(i)),u=g?n.fromEquirectangular(d):n.fromCubemap(d),u.texture.pmremVersion=d.pmremVersion,t.set(d,u),d.addEventListener("dispose",h),u.texture):null}}}return d}function a(d,f){return f===Ho?d.mapping=ps:f===Wo&&(d.mapping=Ns),d}function l(d){let f=0,g=6;for(let x=0;x<g;x++)d[x]!==void 0&&f++;return f===g}function c(d){let f=d.target;f.removeEventListener("dispose",c);let g=e.get(f);g!==void 0&&(e.delete(f),g.dispose())}function h(d){let f=d.target;f.removeEventListener("dispose",h);let g=t.get(f);g!==void 0&&(t.delete(f),g.dispose())}function p(){e=new WeakMap,t=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:s,dispose:p}}function sv(i){let e={};function t(n){if(e[n]!==void 0)return e[n];let s=i.getExtension(n);return e[n]=s,s}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let s=t(n);return s===null&&ki("WebGLRenderer: "+n+" extension not supported."),s}}}function rv(i,e,t,n){let s={},r=new WeakMap,o=new FinalizationRegistry(g=>delete s[g]);function a(g){l(g.target)}function l(g){g.index!==null&&e.remove(g.index);for(let u in g.attributes)e.remove(g.attributes[u]);g.removeEventListener("dispose",a),delete s[g.id],o.unregister(g);let x=r.get(g);x&&(e.remove(x),r.delete(g)),n.releaseStatesOfGeometry(g),g.isInstancedBufferGeometry===!0&&delete g._maxInstanceCount,t.memory.geometries--}function c(g,x){return s[x.id]!==void 0||(x.addEventListener("dispose",a),s[x.id]=new WeakRef(x),o.register(x,x.id,x),t.memory.geometries++),x}function h(g){let x=g.attributes;for(let u in x)e.update(x[u],i.ARRAY_BUFFER)}function p(g){let x=g.index,u=g.attributes.position,m=0;if(u===void 0)return;let _=x!==null?x.count:u.count-1,M=u.count>=65535?Ao:wo,y=new M(Math.ceil(_/3)*6,1),S=y.array;if(x!==null){let v=x.array;m=x.version;for(let w=0,C=0;w<_;w+=3){let A=v[w+0],R=v[w+1],L=v[w+2];S[C++]=A,S[C++]=R,S[C++]=R,S[C++]=L,S[C++]=L,S[C++]=A}}else{m=u.version;for(let v=0,w=0;v<_;v+=3){let C=v+0,A=v+1,R=v+2;S[w++]=C,S[w++]=A,S[w++]=A,S[w++]=R,S[w++]=R,S[w++]=C}}y.version=m;let b=r.get(g);b&&e.remove(b),r.set(g,y)}function d(g){let x=r.get(g);if(x){let u=g.index;u!==null&&x.version<u.version&&p(g)}else p(g);return r.get(g)}function f(){for(let g in s){let x=s[g].deref();x!==void 0&&l(x)}}return{get:c,update:h,getWireframeAttribute:d,dispose:f}}function ov(i,e,t){let n;function s(p){n=p}let r,o;function a(p){r=p.type,o=p.bytesPerElement}function l(p,d){i.drawElements(n,d,r,p*o),t.update(d,n,1)}function c(p,d,f){f!==0&&(i.drawElementsInstanced(n,d,r,p*o,f),t.update(d,n,f))}function h(p,d,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,d,0,r,p,0,f);let x=0;for(let u=0;u<f;u++)x+=d[u];t.update(x,n,1)}this.setMode=s,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function av(i){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,o,a){switch(t.calls++,o){case i.TRIANGLES:t.triangles+=a*(r/3);break;case i.LINES:t.lines+=a*(r/2);break;case i.LINE_STRIP:t.lines+=a*(r-1);break;case i.LINE_LOOP:t.lines+=a*r;break;case i.POINTS:t.points+=a*r;break;default:Xe("WebGLInfo: Unknown draw mode:",o);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:n}}function lv(i,e,t){let n=new WeakMap,s=new dt;function r(o,a,l){let c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,p=h!==void 0?h.length:0,d=n.get(a);if(d===void 0||d.count!==p){let C=function(){v.dispose(),n.delete(a),a.removeEventListener("dispose",C)};d!==void 0&&d.texture.dispose();let f=a.morphAttributes.position!==void 0,g=a.morphAttributes.normal!==void 0,x=a.morphAttributes.color!==void 0,u=a.morphAttributes.position||[],m=a.morphAttributes.normal||[],_=a.morphAttributes.color||[],M=0;f===!0&&(M=1),g===!0&&(M=2),x===!0&&(M=3);let y=a.attributes.position.count*M,S=1;y>e.maxTextureSize&&(S=Math.ceil(y/e.maxTextureSize),y=e.maxTextureSize);let b=new Float32Array(y*S*4*p),v=new tr(b,y,S,p);v.type=Tn,v.needsUpdate=!0;let w=M*4;for(let A=0;A<p;A++){let R=u[A],L=m[A],P=_[A],D=y*S*4*A;for(let O=0;O<R.count;O++){let W=O*w;f===!0&&(s.fromBufferAttribute(R,O),b[D+W+0]=s.x,b[D+W+1]=s.y,b[D+W+2]=s.z,b[D+W+3]=0),g===!0&&(s.fromBufferAttribute(L,O),b[D+W+4]=s.x,b[D+W+5]=s.y,b[D+W+6]=s.z,b[D+W+7]=0),x===!0&&(s.fromBufferAttribute(P,O),b[D+W+8]=s.x,b[D+W+9]=s.y,b[D+W+10]=s.z,b[D+W+11]=P.itemSize===4?s.w:1)}}d={count:p,texture:v,size:new Ve(y,S)},n.set(a,d),a.addEventListener("dispose",C)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",o.morphTexture,t);else{let f=0;for(let x=0;x<c.length;x++)f+=c[x];let g=a.morphTargetsRelative?1:1-f;l.getUniforms().setValue(i,"morphTargetBaseInfluence",g),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",d.texture,t),l.getUniforms().setValue(i,"morphTargetsTextureSize",d.size)}return{update:r}}function cv(i,e,t,n,s){let r=new WeakMap;function o(c){let h=s.render.frame,p=c.geometry,d=e.get(c,p);if(r.get(d)!==h&&(e.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(t.update(c.instanceMatrix,i.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,i.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return d}function a(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),n.releaseStatesOfObject(h),t.remove(h.instanceMatrix),h.instanceColor!==null&&t.remove(h.instanceColor)}return{update:o,dispose:a}}var hv={[Kh]:"LINEAR_TONE_MAPPING",[jh]:"REINHARD_TONE_MAPPING",[Qh]:"CINEON_TONE_MAPPING",[eu]:"ACES_FILMIC_TONE_MAPPING",[nu]:"AGX_TONE_MAPPING",[iu]:"NEUTRAL_TONE_MAPPING",[tu]:"CUSTOM_TONE_MAPPING"};function uv(i,e,t,n,s,r){let o=new $n(e,t,{type:i,depthBuffer:s,stencilBuffer:r,samples:n?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),a=null,l=null,c=null,h=new pn;h.setAttribute("position",new Nn([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new Nn([0,2,0,0,2,0],2));let p=new Sl({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),d=new Yt(h,p),f=new Bo(-1,1,1,-1,0,1),g=null,x=null,u=!1,m,_=null,M=[],y=!1,S=performance.now();this.setSize=function(b,v){o.setSize(b,v),a!==null&&a.setSize(b,v),l!==null&&l.setSize(b,v);for(let w=0;w<M.length;w++){let C=M[w];C.setSize&&C.setSize(b,v)}},this.setEffects=function(b){M=b,y=M.length>0&&M[0].isRenderPass===!0;let v=o.width,w=o.height;M.length>0&&a===null&&(a=new $n(v,w,{type:Ei,depthBuffer:!1,stencilBuffer:!1}),l=new $n(v,w,{type:Ei,depthBuffer:!1,stencilBuffer:!1}));let C=s===!0&&M.some(A=>A.needsDepthTexture===!0);C!==(o.depthTexture!==null)&&(C===!0&&c===null&&(c=new us(v,w),r===!0&&(c.format=qi,c.type=ar)),o.dispose(),o.depthTexture=C?c:null,o.resolveDepthBuffer=C,o.storeMultisampledDepthBuffer=C);for(let A=0;A<M.length;A++){let R=M[A];R.setSize&&R.setSize(v,w),C&&R.needsDepthTexture===!0&&R.setDepthTexture&&R.setDepthTexture(c)}},this.begin=function(b,v){if(u||b.toneMapping===Xi&&M.length===0)return!1;if(_=v,v!==null){let w=v.width,C=v.height;(o.width!==w||o.height!==C)&&this.setSize(w,C)}return y===!1&&b.setRenderTarget(o),m=b.toneMapping,b.toneMapping=Xi,!0},this.hasRenderPass=function(){return y},this.end=function(b){b.toneMapping=m,u=!0;let v=performance.now(),w=(v-S)/1e3;S=v;let C=o,A=a;for(let R=0;R<M.length;R++){let L=M[R];L.enabled!==!1&&(L.render(b,A,C,w),L.needsSwap!==!1&&(C=A,A=A===a?l:a))}if(g!==b.outputColorSpace||x!==b.toneMapping){g=b.outputColorSpace,x=b.toneMapping,p.defines={},at.getTransfer(g)===St&&(p.defines.SRGB_TRANSFER="");let R=hv[x];R&&(p.defines[R]=""),p.needsUpdate=!0}p.uniforms.tDiffuse.value=C.texture,b.setRenderTarget(_),b.render(d,f),_=null,u=!1},this.isCompositing=function(){return u},this.dispose=function(){o.dispose(),a!==null&&a.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),p.dispose()}}var S0=new Un,w0=new us(1,1),A0=new Po(1),T0=new tr,E0=new yl,C0=new Co,n0=[],i0=[],s0=new Float32Array(16),r0=new Float32Array(9),o0=new Float32Array(4);function $r(i,e,t){let n=i[0];if(n<=0||n>0)return i;let s=e*t,r=n0[s];if(r===void 0&&(r=new Float32Array(s),n0[s]=r),e!==0){n.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=t,i[o].toArray(r,a)}return r}function hn(i,e){if(i.length!==e.length)return!1;for(let t=0,n=i.length;t<n;t++)if(i[t]!==e[t])return!1;return!0}function un(i,e){for(let t=0,n=e.length;t<n;t++)i[t]=e[t]}function Rc(i,e){let t=i0[e];t===void 0&&(t=new Int32Array(e),i0[e]=t);for(let n=0;n!==e;++n)t[n]=i.allocateTextureUnit();return t}function dv(i,e){let t=this.cache;t[0]!==e&&(i.uniform1f(this.addr,e),t[0]=e)}function fv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(hn(t,e))return;i.uniform2fv(this.addr,e),un(t,e)}}function pv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(i.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(hn(t,e))return;i.uniform3fv(this.addr,e),un(t,e)}}function mv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(hn(t,e))return;i.uniform4fv(this.addr,e),un(t,e)}}function gv(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(hn(t,e))return;i.uniformMatrix2fv(this.addr,!1,e),un(t,e)}else{if(hn(t,n))return;o0.set(n),i.uniformMatrix2fv(this.addr,!1,o0),un(t,n)}}function xv(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(hn(t,e))return;i.uniformMatrix3fv(this.addr,!1,e),un(t,e)}else{if(hn(t,n))return;r0.set(n),i.uniformMatrix3fv(this.addr,!1,r0),un(t,n)}}function vv(i,e){let t=this.cache,n=e.elements;if(n===void 0){if(hn(t,e))return;i.uniformMatrix4fv(this.addr,!1,e),un(t,e)}else{if(hn(t,n))return;s0.set(n),i.uniformMatrix4fv(this.addr,!1,s0),un(t,n)}}function _v(i,e){let t=this.cache;e=Number(e),t[0]!==e&&(i.uniform1i(this.addr,e),t[0]=e)}function yv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(hn(t,e))return;i.uniform2iv(this.addr,e),un(t,e)}}function bv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(hn(t,e))return;i.uniform3iv(this.addr,e),un(t,e)}}function Mv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(hn(t,e))return;i.uniform4iv(this.addr,e),un(t,e)}}function Sv(i,e){let t=this.cache;t[0]!==e&&(i.uniform1ui(this.addr,e),t[0]=e)}function wv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(hn(t,e))return;i.uniform2uiv(this.addr,e),un(t,e)}}function Av(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(hn(t,e))return;i.uniform3uiv(this.addr,e),un(t,e)}}function Tv(i,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(hn(t,e))return;i.uniform4uiv(this.addr,e),un(t,e)}}function Pc(i){return i.version===0&&(i.compareFunction=mu,i.needsUpdate=!0),i}function Ev(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?r=Pc(w0):r=S0,t.setTexture2D(e||r,s)}function Cv(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture3D(e||E0,s)}function Rv(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_CUBE_SHADOW?r=Pc(A0):r=C0,t.setTextureCube(e||r,s)}function Pv(i,e,t){let n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture2DArray(e||T0,s)}function Iv(i){switch(i){case 5126:return dv;case 35664:return fv;case 35665:return pv;case 35666:return mv;case 35674:return gv;case 35675:return xv;case 35676:return vv;case 5124:case 35670:return _v;case 35667:case 35671:return yv;case 35668:case 35672:return bv;case 35669:case 35673:return Mv;case 5125:return Sv;case 36294:return wv;case 36295:return Av;case 36296:return Tv;case 35678:case 36198:case 36298:case 36306:case 35682:return Ev;case 35679:case 36299:case 36307:return Cv;case 35680:case 36300:case 36308:case 36293:return Rv;case 36289:case 36303:case 36311:case 36292:return Pv}}function Lv(i,e){i.uniform1fv(this.addr,e)}function Dv(i,e){let t=$r(e,this.size,2);i.uniform2fv(this.addr,t)}function Nv(i,e){let t=$r(e,this.size,3);i.uniform3fv(this.addr,t)}function Fv(i,e){let t=$r(e,this.size,4);i.uniform4fv(this.addr,t)}function Uv(i,e){let t=$r(e,this.size,4);i.uniformMatrix2fv(this.addr,!1,t)}function Ov(i,e){let t=$r(e,this.size,9);i.uniformMatrix3fv(this.addr,!1,t)}function Bv(i,e){let t=$r(e,this.size,16);i.uniformMatrix4fv(this.addr,!1,t)}function kv(i,e){i.uniform1iv(this.addr,e)}function zv(i,e){i.uniform2iv(this.addr,e)}function Vv(i,e){i.uniform3iv(this.addr,e)}function Gv(i,e){i.uniform4iv(this.addr,e)}function Hv(i,e){i.uniform1uiv(this.addr,e)}function Wv(i,e){i.uniform2uiv(this.addr,e)}function Xv(i,e){i.uniform3uiv(this.addr,e)}function qv(i,e){i.uniform4uiv(this.addr,e)}function Yv(i,e,t){let n=this.cache,s=e.length,r=Rc(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));let o;this.type===i.SAMPLER_2D_SHADOW?o=Pc(w0):o=S0;for(let a=0;a!==s;++a)t.setTexture2D(e[a]||o,r[a])}function $v(i,e,t){let n=this.cache,s=e.length,r=Rc(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));for(let o=0;o!==s;++o)t.setTexture3D(e[o]||E0,r[o])}function Zv(i,e,t){let n=this.cache,s=e.length,r=Rc(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));let o;this.type===i.SAMPLER_CUBE_SHADOW?o=Pc(A0):o=C0;for(let a=0;a!==s;++a)t.setTextureCube(e[a]||o,r[a])}function Jv(i,e,t){let n=this.cache,s=e.length,r=Rc(t,s);hn(n,r)||(i.uniform1iv(this.addr,r),un(n,r));for(let o=0;o!==s;++o)t.setTexture2DArray(e[o]||T0,r[o])}function Kv(i){switch(i){case 5126:return Lv;case 35664:return Dv;case 35665:return Nv;case 35666:return Fv;case 35674:return Uv;case 35675:return Ov;case 35676:return Bv;case 5124:case 35670:return kv;case 35667:case 35671:return zv;case 35668:case 35672:return Vv;case 35669:case 35673:return Gv;case 5125:return Hv;case 36294:return Wv;case 36295:return Xv;case 36296:return qv;case 35678:case 36198:case 36298:case 36306:case 35682:return Yv;case 35679:case 36299:case 36307:return $v;case 35680:case 36300:case 36308:case 36293:return Zv;case 36289:case 36303:case 36311:case 36292:return Jv}}var Iu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=Iv(t.type)}},Lu=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=Kv(t.type)}},Du=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let s=this.seq;for(let r=0,o=s.length;r!==o;++r){let a=s[r];a.setValue(e,t[a.id],n)}}},Cu=/(\w+)(\])?(\[|\.)?/g;function a0(i,e){i.seq.push(e),i.map[e.id]=e}function jv(i,e,t){let n=i.name,s=n.length;for(Cu.lastIndex=0;;){let r=Cu.exec(n),o=Cu.lastIndex,a=r[1],l=r[2]==="]",c=r[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===s){a0(t,c===void 0?new Iu(a,i,e):new Lu(a,i,e));break}else{let p=t.map[a];p===void 0&&(p=new Du(a),a0(t,p)),t=p}}}var qr=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let o=0;o<n;++o){let a=e.getActiveUniform(t,o),l=e.getUniformLocation(t,a.name);jv(a,l,this)}let s=[],r=[];for(let o of this.seq)o.type===e.SAMPLER_2D_SHADOW||o.type===e.SAMPLER_CUBE_SHADOW||o.type===e.SAMPLER_2D_ARRAY_SHADOW?s.push(o):r.push(o);s.length>0&&(this.seq=s.concat(r))}setValue(e,t,n,s){let r=this.map[t];r!==void 0&&r.setValue(e,n,s)}setOptional(e,t,n){let s=t[n];s!==void 0&&this.setValue(e,n,s)}static upload(e,t,n,s){for(let r=0,o=t.length;r!==o;++r){let a=t[r],l=n[a.id];l.needsUpdate!==!1&&a.setValue(e,l.value,s)}}static seqWithValue(e,t){let n=[];for(let s=0,r=e.length;s!==r;++s){let o=e[s];o.id in t&&n.push(o)}return n}};function l0(i,e,t){let n=i.createShader(e);return i.shaderSource(n,t),i.compileShader(n),n}var Qv=37297,e_=0;function t_(i,e){let t=i.split(`
`),n=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let o=s;o<r;o++){let a=o+1;n.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return n.join(`
`)}var c0=new Ze;function n_(i){at._getMatrix(c0,at.workingColorSpace,i);let e=`mat3( ${c0.elements.map(t=>t.toFixed(4))} )`;switch(at.getTransfer(i)){case yo:return[e,"LinearTransferOETF"];case St:return[e,"sRGBTransferOETF"];default:return Ye("WebGLProgram: Unsupported color space: ",i),[e,"LinearTransferOETF"]}}function h0(i,e,t){let n=i.getShaderParameter(e,i.COMPILE_STATUS),r=(i.getShaderInfoLog(e)||"").trim();if(n&&r==="")return"";let o=/ERROR: 0:(\d+)/.exec(r);if(o){let a=parseInt(o[1]);return t.toUpperCase()+`

`+r+`

`+t_(i.getShaderSource(e),a)}else return r}function i_(i,e){let t=n_(e);return[`vec4 ${i}( vec4 value ) {`,`	return ${t[1]}( vec4( ${t[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var s_={[Kh]:"Linear",[jh]:"Reinhard",[Qh]:"Cineon",[eu]:"ACESFilmic",[nu]:"AgX",[iu]:"Neutral",[tu]:"Custom"};function r_(i,e){let t=s_[e];return t===void 0?(Ye("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+i+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+i+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var Ac=new Y;function o_(){at.getLuminanceCoefficients(Ac);let i=Ac.x.toFixed(4),e=Ac.y.toFixed(4),t=Ac.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function a_(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(ea).join(`
`)}function l_(i){let e=[];for(let t in i){let n=i[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function c_(i,e){let t={},n=i.getProgramParameter(e,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){let r=i.getActiveAttrib(e,s),o=r.name,a=1;r.type===i.FLOAT_MAT2&&(a=2),r.type===i.FLOAT_MAT3&&(a=3),r.type===i.FLOAT_MAT4&&(a=4),t[o]={type:r.type,location:i.getAttribLocation(e,o),locationSize:a}}return t}function ea(i){return i!==""}function u0(i,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return i.replace(/NUM_SUN_LIGHTS/g,e.numSunLights).replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,e.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,e.numLightProbeGrids)}function d0(i,e){return i.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var h_=/^[ \t]*#include +<([\w\d./]+)>/gm;function Nu(i){return i.replace(h_,u_)}function u_(i,e){let t=nt[e];if(t===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");return Nu(t)}var d_=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function f0(i){return i.replace(d_,f_)}function f_(i,e,t,n){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function p0(i){let e=`precision ${i.precision} float;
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
#define LOW_PRECISION`),e}var p_={[ir]:"SHADOWMAP_TYPE_PCF",[Gr]:"SHADOWMAP_TYPE_VSM"};function m_(i){return p_[i.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var g_={[Ns]:"ENVMAP_MODE_REFRACTION"};function x_(i){return i.envMap===!1?"ENVMAP_MODE_REFLECTION":g_[i.envMapMode]||"ENVMAP_MODE_REFLECTION"}var v_={[kl]:"ENVMAP_BLENDING_MULTIPLY",[Lf]:"ENVMAP_BLENDING_MIX",[Df]:"ENVMAP_BLENDING_ADD"};function __(i){return i.envMap===!1?"ENVMAP_BLENDING_NONE":v_[i.combine]||"ENVMAP_BLENDING_NONE"}function y_(i,e,t,n){let s=i.getContext(),r=t.defines,o=t.vertexShader,a=t.fragmentShader,l=m_(t),c=t.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=x_(t),p=__(t),d=a_(t),f=l_(r),g=s.createProgram(),x,u,m=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(x=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(ea).join(`
`),x.length>0&&(x+=`
`),u=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(ea).join(`
`),u.length>0&&(u+=`
`)):(x=[p0(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+t.diffuseRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(ea).join(`
`),u=[p0(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+p:"",t.envMapPMREM?"#define ENVMAP_MAX_LOD "+t.envMapMaxLod+".0":"",t.envMapPMREM?"#define ENVMAP_SIZE "+t.envMapSize+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",t.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.retroreflection?"#define USE_RETROREFLECTION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Xi?"#define TONE_MAPPING":"",t.toneMapping!==Xi?nt.tonemapping_pars_fragment:"",t.toneMapping!==Xi?r_("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",nt.colorspace_pars_fragment,i_("linearToOutputTexel",t.outputColorSpace),o_(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(ea).join(`
`)),o=Nu(o),o=u0(o,t),o=d0(o,t),a=Nu(a),a=u0(a,t),a=d0(a,t),o=f0(o),a=f0(a),t.isRawShaderMaterial!==!0&&(m=`#version 300 es
`,x=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,u=["#define varying in",t.glslVersion===gu?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===gu?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+u);let _=m+x+o,M=m+u+a,y=l0(s,s.VERTEX_SHADER,_),S=l0(s,s.FRAGMENT_SHADER,M);s.attachShader(g,y),s.attachShader(g,S),t.index0AttributeName!==void 0?s.bindAttribLocation(g,0,t.index0AttributeName):t.hasPositionAttribute===!0&&s.bindAttribLocation(g,0,"position"),s.linkProgram(g);function b(A){if(i.debug.checkShaderErrors){let R=s.getProgramInfoLog(g)||"",L=s.getShaderInfoLog(y)||"",P=s.getShaderInfoLog(S)||"",D=R.trim(),O=L.trim(),W=P.trim(),k=!0,q=!0;if(s.getProgramParameter(g,s.LINK_STATUS)===!1)if(k=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,g,y,S);else{let z=h0(s,y,"vertex"),N=h0(s,S,"fragment");Xe("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(g,s.VALIDATE_STATUS)+`

Material Name: `+A.name+`
Material Type: `+A.type+`

Program Info Log: `+D+`
`+z+`
`+N)}else D!==""?Ye("WebGLProgram: Program Info Log:",D):(O===""||W==="")&&(q=!1);q&&(A.diagnostics={runnable:k,programLog:D,vertexShader:{log:O,prefix:x},fragmentShader:{log:W,prefix:u}})}s.deleteShader(y),s.deleteShader(S),v=new qr(s,g),w=c_(s,g)}let v;this.getUniforms=function(){return v===void 0&&b(this),v};let w;this.getAttributes=function(){return w===void 0&&b(this),w};let C=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return C===!1&&(C=s.getProgramParameter(g,Qv)),C},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(g),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=e_++,this.cacheKey=e,this.usedTimes=1,this.program=g,this.vertexShader=y,this.fragmentShader=S,this}var b_=0,Fu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let s=this._getShaderCacheForMaterial(e);return s.has(t)===!1&&(s.add(t),t.usedTimes++),s.has(n)===!1&&(s.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new Uu(e),t.set(e,n)),n}},Uu=class{constructor(e){this.id=b_++,this.code=e,this.usedTimes=0}};function M_(i){return i===Fs||i===Jo||i===Ko}function S_(i,e,t,n,s,r){let o=new Mo,a=new Fu,l=new Set,c=[],h=new Map,p=n.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(v){return l.add(v),v===0?"uv":`uv${v}`}function g(v,w,C,A,R,L){let P=A.fog,D=R.geometry,O=v.isMeshStandardMaterial||v.isMeshLambertMaterial||v.isMeshPhongMaterial?A.environment:null,W=v.isMeshStandardMaterial||v.isMeshLambertMaterial&&!v.envMap||v.isMeshPhongMaterial&&!v.envMap,k=e.get(v.envMap||O,W),q=d[v.type],z=n.precision;v.precision!==null&&(z=n.getMaxPrecision(v.precision),z!==v.precision&&Ye("WebGLProgram.getParameters:",v.precision,"not supported, using",z,"instead."));let N=D.morphAttributes.position||D.morphAttributes.normal||D.morphAttributes.color,U=N!==void 0?N.length:0,F=0;D.morphAttributes.position!==void 0&&(F=1),D.morphAttributes.normal!==void 0&&(F=2),D.morphAttributes.color!==void 0&&(F=3);let Z,H,V,$;if(q){let we=$i[q];Z=we.vertexShader,H=we.fragmentShader}else{Z=v.vertexShader,H=v.fragmentShader;let we=a.getVertexShaderStage(v),tt=a.getFragmentShaderStage(v);a.update(v,we,tt),V=we.id,$=tt.id}let j=i.getRenderTarget(),te=i.state.buffers.depth.getReversed(),de=R.isInstancedMesh===!0,Be=R.isBatchedMesh===!0,Ne=!!v.map,st=!!v.matcap,mt=!!k,rt=mt&&k.isPMREMTexture===!0,rn=!!v.aoMap,jt=!!v.lightMap,ai=!!v.bumpMap&&v.wireframe===!1,zt=!!v.normalMap,vi=!!v.displacementMap,gn=!!v.emissiveMap,Wn=!!v.metalnessMap,li=!!v.roughnessMap,ci=v.anisotropy>0,X=v.clearcoat>0,hi=v.diffuseRoughness>0,Vt=v.dispersion>0,Gt=v.retroreflectivity>0,xe=v.iridescence>0,ln=v.sheen>0,He=v.transmission>0,Je=ci&&!!v.anisotropyMap,I=X&&!!v.clearcoatMap,T=X&&!!v.clearcoatNormalMap,J=X&&!!v.clearcoatRoughnessMap,le=hi&&!!v.diffuseRoughnessMap,oe=xe&&!!v.iridescenceMap,pe=xe&&!!v.iridescenceThicknessMap,ve=ln&&!!v.sheenColorMap,se=ln&&!!v.sheenRoughnessMap,re=!!v.specularMap,me=!!v.specularColorMap,Ee=!!v.specularIntensityMap,B=He&&!!v.transmissionMap,ie=He&&!!v.thicknessMap,ce=!!v.gradientMap,fe=!!v.alphaMap,be=v.alphaTest>0,Se=!!v.alphaHash,We=!!v.extensions,he=Xi;v.toneMapped&&(j===null||j.isXRRenderTarget===!0)&&(he=i.toneMapping);let Ke=rt?k.isCompressedCubeTexture?k.image[0].mipmaps:k.mipmaps:null,De={shaderID:q,shaderType:v.type,shaderName:v.name,vertexShader:Z,fragmentShader:H,defines:v.defines,customVertexShaderID:V,customFragmentShaderID:$,isRawShaderMaterial:v.isRawShaderMaterial===!0,glslVersion:v.glslVersion,precision:z,batching:Be,batchingColor:Be&&R._colorsTexture!==null,instancing:de,instancingColor:de&&R.instanceColor!==null,instancingMorph:de&&R.morphTexture!==null,outputColorSpace:j===null?i.outputColorSpace:j.isXRRenderTarget===!0?j.texture.colorSpace:at.workingColorSpace,alphaToCoverage:!!v.alphaToCoverage,map:Ne,matcap:st,envMap:mt,envMapMode:mt&&k.mapping,envMapPMREM:rt,envMapMaxLod:rt?Ke.length-1:null,envMapSize:rt?Ke[0].width:null,aoMap:rn,lightMap:jt,bumpMap:ai,normalMap:zt,displacementMap:vi,emissiveMap:gn,normalMapObjectSpace:zt&&v.normalMapType===Uf,normalMapTangentSpace:zt&&v.normalMapType===Mc,packedNormalMap:zt&&v.normalMapType===Mc&&M_(v.normalMap.format),metalnessMap:Wn,roughnessMap:li,anisotropy:ci,anisotropyMap:Je,clearcoat:X,clearcoatMap:I,clearcoatNormalMap:T,clearcoatRoughnessMap:J,diffuseRoughness:hi,diffuseRoughnessMap:le,dispersion:Vt,retroreflection:Gt,iridescence:xe,iridescenceMap:oe,iridescenceThicknessMap:pe,sheen:ln,sheenColorMap:ve,sheenRoughnessMap:se,specularMap:re,specularColorMap:me,specularIntensityMap:Ee,transmission:He,transmissionMap:B,thicknessMap:ie,gradientMap:ce,opaque:v.transparent===!1&&v.blending===Hr&&v.alphaToCoverage===!1,alphaMap:fe,alphaTest:be,alphaHash:Se,combine:v.combine,mapUv:Ne&&f(v.map.channel),aoMapUv:rn&&f(v.aoMap.channel),lightMapUv:jt&&f(v.lightMap.channel),bumpMapUv:ai&&f(v.bumpMap.channel),normalMapUv:zt&&f(v.normalMap.channel),displacementMapUv:vi&&f(v.displacementMap.channel),emissiveMapUv:gn&&f(v.emissiveMap.channel),metalnessMapUv:Wn&&f(v.metalnessMap.channel),roughnessMapUv:li&&f(v.roughnessMap.channel),anisotropyMapUv:Je&&f(v.anisotropyMap.channel),clearcoatMapUv:I&&f(v.clearcoatMap.channel),clearcoatNormalMapUv:T&&f(v.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:J&&f(v.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:le&&f(v.diffuseRoughnessMap.channel),iridescenceMapUv:oe&&f(v.iridescenceMap.channel),iridescenceThicknessMapUv:pe&&f(v.iridescenceThicknessMap.channel),sheenColorMapUv:ve&&f(v.sheenColorMap.channel),sheenRoughnessMapUv:se&&f(v.sheenRoughnessMap.channel),specularMapUv:re&&f(v.specularMap.channel),specularColorMapUv:me&&f(v.specularColorMap.channel),specularIntensityMapUv:Ee&&f(v.specularIntensityMap.channel),transmissionMapUv:B&&f(v.transmissionMap.channel),thicknessMapUv:ie&&f(v.thicknessMap.channel),alphaMapUv:fe&&f(v.alphaMap.channel),vertexTangents:!!D.attributes.tangent&&(zt||ci),vertexNormals:!!D.attributes.normal,vertexColors:v.vertexColors,vertexAlphas:v.vertexColors===!0&&!!D.attributes.color&&D.attributes.color.itemSize===4,pointsUvs:R.isPoints===!0&&!!D.attributes.uv&&(Ne||fe),fog:!!P,useFog:v.fog===!0,fogExp2:!!P&&P.isFogExp2,flatShading:v.wireframe===!1&&(v.flatShading===!0||D.attributes.normal===void 0&&zt===!1&&(v.isMeshLambertMaterial||v.isMeshPhongMaterial||v.isMeshStandardMaterial||v.isMeshPhysicalMaterial)),sizeAttenuation:v.sizeAttenuation===!0,logarithmicDepthBuffer:p,reversedDepthBuffer:te,skinning:R.isSkinnedMesh===!0,hasPositionAttribute:D.attributes.position!==void 0,morphTargets:D.morphAttributes.position!==void 0,morphNormals:D.morphAttributes.normal!==void 0,morphColors:D.morphAttributes.color!==void 0,morphTargetsCount:U,morphTextureStride:F,numSunLights:w.sun.length,numDirLights:w.directional.length,numPointLights:w.point.length,numSpotLights:w.spot.length,numSpotLightMaps:w.spotLightMap.length,numRectAreaLights:w.rectArea.length,numHemiLights:w.hemi.length,numSunLightShadows:w.sunShadowMap.length,numDirLightShadows:w.directionalShadowMap.length,numPointLightShadows:w.pointShadowMap.length,numSpotLightShadows:w.spotShadowMap.length,numSpotLightShadowsWithMaps:w.numSpotLightShadowsWithMaps,numLightProbeGrids:L.filter(we=>we.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:v.dithering,shadowMapEnabled:i.shadowMap.enabled&&C.length>0,shadowMapType:i.shadowMap.type,toneMapping:he,decodeVideoTexture:Ne&&v.map.isVideoTexture===!0&&at.getTransfer(v.map.colorSpace)===St,decodeVideoTextureEmissive:gn&&v.emissiveMap.isVideoTexture===!0&&at.getTransfer(v.emissiveMap.colorSpace)===St,premultipliedAlpha:v.premultipliedAlpha,doubleSided:v.side===_n,flipSided:v.side===On,useDepthPacking:v.depthPacking>=0,depthPacking:v.depthPacking||0,index0AttributeName:v.index0AttributeName,extensionClipCullDistance:We&&v.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(We&&v.extensions.multiDraw===!0||Be)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:v.customProgramCacheKey()};return De.vertexUv1s=l.has(1),De.vertexUv2s=l.has(2),De.vertexUv3s=l.has(3),l.clear(),De}function x(v){let w=[];if(v.shaderID?w.push(v.shaderID):(w.push(v.customVertexShaderID),w.push(v.customFragmentShaderID)),v.defines!==void 0)for(let C in v.defines)w.push(C),w.push(v.defines[C]);return v.isRawShaderMaterial===!1&&(u(w,v),m(w,v)),w.push(v.customProgramCacheKey),w.join()}function u(v,w){v.push(w.precision),v.push(w.outputColorSpace),v.push(w.envMapMode),v.push(w.envMapPMREM),v.push(w.envMapMaxLod),v.push(w.envMapSize),v.push(w.mapUv),v.push(w.alphaMapUv),v.push(w.lightMapUv),v.push(w.aoMapUv),v.push(w.bumpMapUv),v.push(w.normalMapUv),v.push(w.displacementMapUv),v.push(w.emissiveMapUv),v.push(w.metalnessMapUv),v.push(w.roughnessMapUv),v.push(w.anisotropyMapUv),v.push(w.clearcoatMapUv),v.push(w.clearcoatNormalMapUv),v.push(w.clearcoatRoughnessMapUv),v.push(w.diffuseRoughnessMapUv),v.push(w.iridescenceMapUv),v.push(w.iridescenceThicknessMapUv),v.push(w.sheenColorMapUv),v.push(w.sheenRoughnessMapUv),v.push(w.specularMapUv),v.push(w.specularColorMapUv),v.push(w.specularIntensityMapUv),v.push(w.transmissionMapUv),v.push(w.thicknessMapUv),v.push(w.combine),v.push(w.fogExp2),v.push(w.sizeAttenuation),v.push(w.morphTargetsCount),v.push(w.numSunLights),v.push(w.numDirLights),v.push(w.numPointLights),v.push(w.numSpotLights),v.push(w.numSpotLightMaps),v.push(w.numHemiLights),v.push(w.numRectAreaLights),v.push(w.numSunLightShadows),v.push(w.numDirLightShadows),v.push(w.numPointLightShadows),v.push(w.numSpotLightShadows),v.push(w.numSpotLightShadowsWithMaps),v.push(w.numLightProbeGrids),v.push(w.shadowMapType),v.push(w.toneMapping),v.push(w.numClippingPlanes),v.push(w.numClipIntersection),v.push(w.depthPacking)}function m(v,w){o.disableAll(),w.instancing&&o.enable(0),w.instancingColor&&o.enable(1),w.instancingMorph&&o.enable(2),w.matcap&&o.enable(3),w.envMap&&o.enable(4),w.normalMapObjectSpace&&o.enable(5),w.normalMapTangentSpace&&o.enable(6),w.clearcoat&&o.enable(7),w.iridescence&&o.enable(8),w.alphaTest&&o.enable(9),w.vertexColors&&o.enable(10),w.vertexAlphas&&o.enable(11),w.vertexUv1s&&o.enable(12),w.vertexUv2s&&o.enable(13),w.vertexUv3s&&o.enable(14),w.vertexTangents&&o.enable(15),w.anisotropy&&o.enable(16),w.alphaHash&&o.enable(17),w.batching&&o.enable(18),w.dispersion&&o.enable(19),w.retroreflection&&o.enable(24),w.diffuseRoughness&&o.enable(25),w.batchingColor&&o.enable(20),w.gradientMap&&o.enable(21),w.packedNormalMap&&o.enable(22),w.vertexNormals&&o.enable(23),v.push(o.mask),o.disableAll(),w.fog&&o.enable(0),w.useFog&&o.enable(1),w.flatShading&&o.enable(2),w.logarithmicDepthBuffer&&o.enable(3),w.reversedDepthBuffer&&o.enable(4),w.skinning&&o.enable(5),w.morphTargets&&o.enable(6),w.morphNormals&&o.enable(7),w.morphColors&&o.enable(8),w.premultipliedAlpha&&o.enable(9),w.shadowMapEnabled&&o.enable(10),w.doubleSided&&o.enable(11),w.flipSided&&o.enable(12),w.useDepthPacking&&o.enable(13),w.dithering&&o.enable(14),w.transmission&&o.enable(15),w.sheen&&o.enable(16),w.opaque&&o.enable(17),w.pointsUvs&&o.enable(18),w.decodeVideoTexture&&o.enable(19),w.decodeVideoTextureEmissive&&o.enable(20),w.alphaToCoverage&&o.enable(21),w.numLightProbeGrids>0&&o.enable(22),w.hasPositionAttribute&&o.enable(23),v.push(o.mask)}function _(v){let w=d[v.type],C;if(w){let A=$i[w];C=Zf.clone(A.uniforms)}else C=v.uniforms;return C}function M(v,w){let C=h.get(w);return C!==void 0?++C.usedTimes:(C=new y_(i,w,v,s),c.push(C),h.set(w,C)),C}function y(v){if(--v.usedTimes===0){let w=c.indexOf(v);c[w]=c[c.length-1],c.pop(),h.delete(v.cacheKey),v.destroy()}}function S(v){a.remove(v)}function b(){a.dispose()}return{getParameters:g,getProgramCacheKey:x,getUniforms:_,acquireProgram:M,releaseProgram:y,releaseShaderCache:S,programs:c,dispose:b}}function w_(){let i=new WeakMap;function e(o){return i.has(o)}function t(o){let a=i.get(o);return a===void 0&&(a={},i.set(o,a)),a}function n(o){i.delete(o)}function s(o,a,l){i.get(o)[a]=l}function r(){i=new WeakMap}return{has:e,get:t,remove:n,update:s,dispose:r}}function A_(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.material.id!==e.material.id?i.material.id-e.material.id:i.materialVariant!==e.materialVariant?i.materialVariant-e.materialVariant:i.z!==e.z?i.z-e.z:i.id-e.id}function m0(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.z!==e.z?e.z-i.z:i.id-e.id}function g0(){let i=[],e=0,t=[],n=[],s=[];function r(){e=0,t.length=0,n.length=0,s.length=0}function o(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function a(d,f,g,x,u,m){let _=i[e];return _===void 0?(_={id:d.id,object:d,geometry:f,material:g,materialVariant:o(d),groupOrder:x,renderOrder:d.renderOrder,z:u,group:m},i[e]=_):(_.id=d.id,_.object=d,_.geometry=f,_.material=g,_.materialVariant=o(d),_.groupOrder=x,_.renderOrder=d.renderOrder,_.z=u,_.group=m),e++,_}function l(d,f,g,x,u,m,_){_.reversedDepth===!0&&(u=-u);let M=a(d,f,g,x,u,m);g.transmission>0?n.push(M):g.transparent===!0?s.push(M):t.push(M)}function c(d,f,g,x,u,m){let _=a(d,f,g,x,u,m);g.transmission>0?n.unshift(_):g.transparent===!0?s.unshift(_):t.unshift(_)}function h(d,f){t.length>1&&t.sort(d||A_),n.length>1&&n.sort(f||m0),s.length>1&&s.sort(f||m0)}function p(){for(let d=e,f=i.length;d<f;d++){let g=i[d];if(g.id===null)break;g.id=null,g.object=null,g.geometry=null,g.material=null,g.group=null}}return{opaque:t,transmissive:n,transparent:s,init:r,push:l,unshift:c,finish:p,sort:h}}function T_(){let i=new WeakMap;function e(n,s){let r=i.get(n),o;return r===void 0?(o=new g0,i.set(n,[o])):s>=r.length?(o=new g0,r.push(o)):o=r[s],o}function t(){i=new WeakMap}return{get:e,dispose:t}}function E_(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={direction:new Y,color:new je};break;case"SpotLight":t={position:new Y,direction:new Y,color:new je,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new Y,color:new je,distance:0,decay:0};break;case"HemisphereLight":t={direction:new Y,skyColor:new je,groundColor:new je};break;case"RectAreaLight":t={color:new je,position:new Y,halfWidth:new Y,halfHeight:new Y};break}return i[e.id]=t,t}}}function C_(){let i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"SunLight":case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[e.id]=t,t}}}var R_=0;function P_(i,e){return(e.castShadow?2:0)-(i.castShadow?2:0)+(e.map?1:0)-(i.map?1:0)}function I_(i){let e=new E_,t=C_(),n={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new Y,r=new Mt,o=new Mt;function a(c){let h=0,p=0,d=0,f=0,g=0,x=0,u=0,m=0,_=0,M=0,y=0,S=0,b=0,v=0,w=0,C=0;c.sort(P_);for(let R=0,L=c.length;R<L;R++){let P=c[R],D=P.color,O=P.intensity,W=P.distance,k=null;if(P.shadow&&P.shadow.map&&(P.shadow.map.texture.format===Fs?k=P.shadow.map.texture:k=P.shadow.map.depthTexture||P.shadow.map.texture),P.isAmbientLight)h+=D.r*O,p+=D.g*O,d+=D.b*O;else if(P.isSunLight){let q=e.get(P);if(q.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let z=P.shadow,N=t.get(P);N.shadowIntensity=z.intensity,N.shadowBias=z.bias,N.shadowNormalBias=z.normalBias,N.shadowRadius=z.radius,N.shadowMapSize.copy(z.mapSize).multiply(z.getFrameExtents()),n.sunShadow[g]=N,n.sunShadowMap[g]=k;let U=z.getViewportCount();for(let F=0;F<U;F++)n.sunShadowMatrix[x+F]=z.getMatrix(F),n.sunShadowCascade[x+F]=z._cascadeData[F];x+=U,g++}n.sun[f]=q,f++}else if(P.isDirectionalLight){let q=e.get(P);if(q.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let z=P.shadow,N=t.get(P);N.shadowIntensity=z.intensity,N.shadowBias=z.bias,N.shadowNormalBias=z.normalBias,N.shadowRadius=z.radius,N.shadowMapSize=z.mapSize,n.directionalShadow[u]=N,n.directionalShadowMap[u]=k,n.directionalShadowMatrix[u]=P.shadow.matrix,S++}n.directional[u]=q,u++}else if(P.isSpotLight){let q=e.get(P);q.position.setFromMatrixPosition(P.matrixWorld),q.color.copy(D).multiplyScalar(O),q.distance=W,q.coneCos=Math.cos(P.angle),q.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),q.decay=P.decay,n.spot[_]=q;let z=P.shadow;if(P.map&&(n.spotLightMap[w]=P.map,w++,z.updateMatrices(P),P.castShadow&&C++),n.spotLightMatrix[_]=z.matrix,P.castShadow){let N=t.get(P);N.shadowIntensity=z.intensity,N.shadowBias=z.bias,N.shadowNormalBias=z.normalBias,N.shadowRadius=z.radius,N.shadowMapSize=z.mapSize,n.spotShadow[_]=N,n.spotShadowMap[_]=k,v++}_++}else if(P.isRectAreaLight){let q=e.get(P);q.color.copy(D).multiplyScalar(O),q.halfWidth.set(P.width*.5,0,0),q.halfHeight.set(0,P.height*.5,0),n.rectArea[M]=q,M++}else if(P.isPointLight){let q=e.get(P);if(q.color.copy(P.color).multiplyScalar(P.intensity),q.distance=P.distance,q.decay=P.decay,P.castShadow){let z=P.shadow,N=t.get(P);N.shadowIntensity=z.intensity,N.shadowBias=z.bias,N.shadowNormalBias=z.normalBias,N.shadowRadius=z.radius,N.shadowMapSize=z.mapSize,N.shadowCameraNear=z.camera.near,N.shadowCameraFar=z.camera.far,n.pointShadow[m]=N,n.pointShadowMap[m]=k,n.pointShadowMatrix[m]=P.shadow.matrix,b++}n.point[m]=q,m++}else if(P.isHemisphereLight){let q=e.get(P);q.skyColor.copy(P.color).multiplyScalar(O),q.groundColor.copy(P.groundColor).multiplyScalar(O),n.hemi[y]=q,y++}}M>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=Ae.LTC_FLOAT_1,n.rectAreaLTC2=Ae.LTC_FLOAT_2):(n.rectAreaLTC1=Ae.LTC_HALF_1,n.rectAreaLTC2=Ae.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=p,n.ambient[2]=d;let A=n.hash;(A.sunLength!==f||A.directionalLength!==u||A.pointLength!==m||A.spotLength!==_||A.rectAreaLength!==M||A.hemiLength!==y||A.numSunShadows!==g||A.numDirectionalShadows!==S||A.numPointShadows!==b||A.numSpotShadows!==v||A.numSpotMaps!==w)&&(n.sun.length=f,n.directional.length=u,n.spot.length=_,n.rectArea.length=M,n.point.length=m,n.hemi.length=y,n.sunShadow.length=g,n.sunShadowMap.length=g,n.sunShadowMatrix.length=x,n.sunShadowCascade.length=x,n.directionalShadow.length=S,n.directionalShadowMap.length=S,n.directionalShadowMatrix.length=S,n.pointShadow.length=b,n.pointShadowMap.length=b,n.pointShadowMatrix.length=b,n.spotShadow.length=v,n.spotShadowMap.length=v,n.spotLightMatrix.length=v+w-C,n.spotLightMap.length=w,n.numSpotLightShadowsWithMaps=C,A.sunLength=f,A.directionalLength=u,A.pointLength=m,A.spotLength=_,A.rectAreaLength=M,A.hemiLength=y,A.numSunShadows=g,A.numDirectionalShadows=S,A.numPointShadows=b,A.numSpotShadows=v,A.numSpotMaps=w,n.version=R_++)}function l(c,h){let p=0,d=0,f=0,g=0,x=0,u=0,m=h.matrixWorldInverse;for(let _=0,M=c.length;_<M;_++){let y=c[_];if(y.isSunLight){let S=n.sun[p];S.direction.setFromMatrixPosition(y.matrixWorld),S.direction.transformDirection(m),p++}else if(y.isDirectionalLight){let S=n.directional[d];S.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(m),d++}else if(y.isSpotLight){let S=n.spot[g];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(m),S.direction.setFromMatrixPosition(y.matrixWorld),s.setFromMatrixPosition(y.target.matrixWorld),S.direction.sub(s),S.direction.transformDirection(m),g++}else if(y.isRectAreaLight){let S=n.rectArea[x];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(m),o.identity(),r.copy(y.matrixWorld),r.premultiply(m),o.extractRotation(r),S.halfWidth.set(y.width*.5,0,0),S.halfHeight.set(0,y.height*.5,0),S.halfWidth.applyMatrix4(o),S.halfHeight.applyMatrix4(o),x++}else if(y.isPointLight){let S=n.point[f];S.position.setFromMatrixPosition(y.matrixWorld),S.position.applyMatrix4(m),f++}else if(y.isHemisphereLight){let S=n.hemi[u];S.direction.setFromMatrixPosition(y.matrixWorld),S.direction.transformDirection(m),u++}}}return{setup:a,setupView:l,state:n}}function x0(i){let e=new I_(i),t=[],n=[],s=[];function r(p){h.camera=p,t.length=0,n.length=0,s.length=0}function o(p){p.isLightProbeGrid?s.push(p):t.push(p)}function a(p){n.push(p)}function l(){e.setup(t),s.sort((p,d)=>p.priority-d.priority||p.id-d.id)}function c(p){e.setupView(t,p)}let h={lightsArray:t,shadowsArray:n,lightProbeGridArray:s,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:o,pushShadow:a}}function L_(i){let e=new WeakMap;function t(s,r=0){let o=e.get(s),a;return o===void 0?(a=new x0(i),e.set(s,[a])):r>=o.length?(a=new x0(i),o.push(a)):a=o[r],a}function n(){e=new WeakMap}return{get:t,dispose:n}}var D_=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,N_=`uniform sampler2D shadow_pass;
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
}`,F_=[new Y(1,0,0),new Y(-1,0,0),new Y(0,1,0),new Y(0,-1,0),new Y(0,0,1),new Y(0,0,-1)],U_=[new Y(0,-1,0),new Y(0,-1,0),new Y(0,0,1),new Y(0,0,-1),new Y(0,-1,0),new Y(0,-1,0)],v0=new Mt,Qo=new Y,Ru=new Y;function O_(i,e,t){let n=new hs,s=new Ve,r=new Ve,o=new dt,a=new wl,l=new Al,c={},h=t.maxTextureSize,p={[vn]:On,[On]:vn,[_n]:_n},d=new Et({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ve},radius:{value:4}},vertexShader:D_,fragmentShader:N_}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let g=new pn;g.setAttribute("position",new wt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new Yt(g,d),u=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ir;let m=this.type;this.render=function(b,v,w){if(u.enabled===!1||u.autoUpdate===!1&&u.needsUpdate===!1||b.length===0)return;this.type===gf&&(Ye("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ir);let C=i.getRenderTarget(),A=i.getActiveCubeFace(),R=i.getActiveMipmapLevel(),L=i.state;L.setBlending(sr),L.buffers.depth.getReversed()===!0?L.buffers.color.setClear(0,0,0,0):L.buffers.color.setClear(1,1,1,1),L.buffers.depth.setTest(!0),L.setScissorTest(!1);let P=m!==this.type;P&&v.traverse(function(D){D.material&&(Array.isArray(D.material)?D.material.forEach(O=>O.needsUpdate=!0):D.material.needsUpdate=!0)});for(let D=0,O=b.length;D<O;D++){let W=b[D],k=W.shadow;if(k===void 0){Ye("WebGLShadowMap:",W,"has no shadow.");continue}if(k.autoUpdate===!1&&k.needsUpdate===!1)continue;s.copy(k.mapSize);let q=k.getFrameExtents();s.multiply(q),r.copy(k.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/q.x),s.x=r.x*q.x,k.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/q.y),s.y=r.y*q.y,k.mapSize.y=r.y));let z=i.state.buffers.depth.getReversed();if(k.camera._reversedDepth=z,k.map===null||P===!0){if(k.map!==null&&(k.map.depthTexture!==null&&(k.map.depthTexture.dispose(),k.map.depthTexture=null),k.map.dispose()),this.type===Gr){if(W.isPointLight){Ye("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}k.map=new $n(s.x,s.y,{format:Fs,type:Ei,minFilter:Bt,magFilter:Bt,generateMipmaps:!1}),k.map.texture.name=W.name+".shadowMap",k.map.depthTexture=new us(s.x,s.y,Tn),k.map.depthTexture.name=W.name+".shadowMapDepth",k.map.depthTexture.format=Vi,k.map.depthTexture.compareFunction=null,k.map.depthTexture.minFilter=Ot,k.map.depthTexture.magFilter=Ot}else W.isPointLight?(k.map=new ta(s.x),k.map.depthTexture=new Po(s.x,mi)):(k.map=new $n(s.x,s.y),k.map.depthTexture=new us(s.x,s.y,mi)),k.map.depthTexture.name=W.name+".shadowMap",k.map.depthTexture.format=Vi,this.type===ir?(k.map.depthTexture.compareFunction=z?pu:fu,k.map.depthTexture.minFilter=Bt,k.map.depthTexture.magFilter=Bt):(k.map.depthTexture.compareFunction=null,k.map.depthTexture.minFilter=Ot,k.map.depthTexture.magFilter=Ot);k.camera.updateProjectionMatrix()}k.map.isWebGLCubeRenderTarget!==!0&&(k.map.width!==s.x||k.map.height!==s.y)&&k.map.setSize(s.x,s.y);let N=k.map.isWebGLCubeRenderTarget?6:k.getViewportCount();W.isPointLight!==!0&&k.updateMatrices(W,w);let U=(k.camera.layers.mask&4294967294)!==0?k.camera.layers:w.layers;for(let F=0;F<N;F++){let Z=k.getCamera(F);if(W.isPointLight){let H=k.camera,V=k.matrix,$=W.distance||H.far;$!==H.far&&(H.far=$,H.updateProjectionMatrix()),Qo.setFromMatrixPosition(W.matrixWorld),H.position.copy(Qo),Ru.copy(H.position),Ru.add(F_[F]),H.up.copy(U_[F]),H.lookAt(Ru),H.updateMatrixWorld(),V.makeTranslation(-Qo.x,-Qo.y,-Qo.z),v0.multiplyMatrices(H.projectionMatrix,H.matrixWorldInverse),k._frustum.setFromProjectionMatrix(v0,H.coordinateSystem,H.reversedDepth)}if(k.map.isWebGLCubeRenderTarget)i.setRenderTarget(k.map,F),i.clear();else{F===0&&(i.setRenderTarget(k.map),i.clear());let H=k.getViewport(F);o.set(r.x*H.x,r.y*H.y,r.x*H.z,r.y*H.w),L.viewport(o)}n=k.getFrustum(F),y(v,w,Z,W,U,this.type)}k.isPointLightShadow!==!0&&this.type===Gr&&_(k,w),k.needsUpdate=!1}m=this.type,u.needsUpdate=!1,i.setRenderTarget(C,A,R)};function _(b,v){let w=e.update(x);d.defines.VSM_SAMPLES!==b.blurSamples&&(d.defines.VSM_SAMPLES=b.blurSamples,f.defines.VSM_SAMPLES=b.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),b.mapPass===null?b.mapPass=new $n(s.x,s.y,{format:Fs,type:Ei}):(b.mapPass.width!==b.map.width||b.mapPass.height!==b.map.height)&&b.mapPass.setSize(b.map.width,b.map.height),d.uniforms.shadow_pass.value=b.map.depthTexture,d.uniforms.resolution.value.set(b.map.width,b.map.height),d.uniforms.radius.value=b.radius,i.setRenderTarget(b.mapPass),i.clear(),i.renderBufferDirect(v,null,w,d,x,null),f.uniforms.shadow_pass.value=b.mapPass.texture,f.uniforms.resolution.value.set(b.map.width,b.map.height),f.uniforms.radius.value=b.radius,i.setRenderTarget(b.map),i.clear(),i.renderBufferDirect(v,null,w,f,x,null)}function M(b,v,w,C){let A=null,R=w.isPointLight===!0?b.customDistanceMaterial:b.customDepthMaterial;if(R!==void 0)A=R;else if(A=w.isPointLight===!0?l:a,i.localClippingEnabled&&v.clipShadows===!0&&Array.isArray(v.clippingPlanes)&&v.clippingPlanes.length!==0||v.displacementMap&&v.displacementScale!==0||v.alphaMap&&v.alphaTest>0||v.map&&v.alphaTest>0||v.alphaToCoverage===!0){let L=A.uuid,P=v.uuid,D=c[L];D===void 0&&(D={},c[L]=D);let O=D[P];O===void 0&&(O=A.clone(),D[P]=O,v.addEventListener("dispose",S)),A=O}if(A.visible=v.visible,A.wireframe=v.wireframe,C===Gr?A.side=v.shadowSide!==null?v.shadowSide:v.side:A.side=v.shadowSide!==null?v.shadowSide:p[v.side],A.alphaMap=v.alphaMap,A.alphaTest=v.alphaToCoverage===!0?.5:v.alphaTest,A.map=v.map,A.clipShadows=v.clipShadows,A.clippingPlanes=v.clippingPlanes,A.clipIntersection=v.clipIntersection,A.displacementMap=v.displacementMap,A.displacementScale=v.displacementScale,A.displacementBias=v.displacementBias,A.wireframeLinewidth=v.wireframeLinewidth,A.linewidth=v.linewidth,w.isPointLight===!0&&A.isMeshDistanceMaterial===!0){let L=i.properties.get(A);L.light=w}return A}function y(b,v,w,C,A,R){if(b.visible===!1)return;if(b.layers.test(A)&&(b.isMesh||b.isLine||b.isPoints)&&(b.castShadow||b.receiveShadow&&R===Gr)&&(!b.frustumCulled||b.intersectsFrustum(n))){b.modelViewMatrix.multiplyMatrices(w.matrixWorldInverse,b.matrixWorld);let D=e.update(b),O=b.material;if(Array.isArray(O)){let W=D.groups;for(let k=0,q=W.length;k<q;k++){let z=W[k],N=O[z.materialIndex];if(N&&N.visible){let U=M(b,N,C,R);b.onBeforeShadow(i,b,v,w,D,U,z),i.renderBufferDirect(w,null,D,U,b,z),b.onAfterShadow(i,b,v,w,D,U,z)}}}else if(O.visible){let W=M(b,O,C,R);b.onBeforeShadow(i,b,v,w,D,W,null),i.renderBufferDirect(w,null,D,W,b,null),b.onAfterShadow(i,b,v,w,D,W,null)}}let P=b.children;for(let D=0,O=P.length;D<O;D++)y(P[D],v,w,C,A,R)}function S(b){b.target.removeEventListener("dispose",S);for(let w in c){let C=c[w],A=b.target.uuid;A in C&&(C[A].dispose(),delete C[A])}}}function B_(i,e){function t(){let B=!1,ie=new dt,ce=null,fe=new dt(0,0,0,0);return{setMask:function(be){ce!==be&&!B&&(i.colorMask(be,be,be,be),ce=be)},setLocked:function(be){B=be},setClear:function(be,Se,We,he,Ke){Ke===!0&&(be*=he,Se*=he,We*=he),ie.set(be,Se,We,he),fe.equals(ie)===!1&&(i.clearColor(be,Se,We,he),fe.copy(ie))},reset:function(){B=!1,ce=null,fe.set(-1,0,0,0)}}}function n(){let B=!1,ie=!1,ce=null,fe=null,be=null;return{setReversed:function(Se){if(ie!==Se){let We=e.get("EXT_clip_control");Se?We.clipControlEXT(We.LOWER_LEFT_EXT,We.ZERO_TO_ONE_EXT):We.clipControlEXT(We.LOWER_LEFT_EXT,We.NEGATIVE_ONE_TO_ONE_EXT),ie=Se;let he=be;be=null,this.setClear(he)}},getReversed:function(){return ie},setTest:function(Se){Se?te(i.DEPTH_TEST):de(i.DEPTH_TEST)},setMask:function(Se){ce!==Se&&!B&&(i.depthMask(Se),ce=Se)},setFunc:function(Se){if(ie&&(Se=Yf[Se]),fe!==Se){switch(Se){case ll:i.depthFunc(i.NEVER);break;case cl:i.depthFunc(i.ALWAYS);break;case hl:i.depthFunc(i.LESS);break;case Fr:i.depthFunc(i.LEQUAL);break;case ul:i.depthFunc(i.EQUAL);break;case dl:i.depthFunc(i.GEQUAL);break;case fl:i.depthFunc(i.GREATER);break;case pl:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}fe=Se}},setLocked:function(Se){B=Se},setClear:function(Se){be!==Se&&(be=Se,ie&&(Se=1-Se),i.clearDepth(Se))},reset:function(){B=!1,ce=null,fe=null,be=null,ie=!1}}}function s(){let B=!1,ie=null,ce=null,fe=null,be=null,Se=null,We=null,he=null,Ke=null;return{setTest:function(De){B||(De?te(i.STENCIL_TEST):de(i.STENCIL_TEST))},setMask:function(De){ie!==De&&!B&&(i.stencilMask(De),ie=De)},setFunc:function(De,we,tt){(ce!==De||fe!==we||be!==tt)&&(i.stencilFunc(De,we,tt),ce=De,fe=we,be=tt)},setOp:function(De,we,tt){(Se!==De||We!==we||he!==tt)&&(i.stencilOp(De,we,tt),Se=De,We=we,he=tt)},setLocked:function(De){B=De},setClear:function(De){Ke!==De&&(i.clearStencil(De),Ke=De)},reset:function(){B=!1,ie=null,ce=null,fe=null,be=null,Se=null,We=null,he=null,Ke=null}}}let r=new t,o=new n,a=new s,l={},c=new WeakMap,h={},p={},d={},f=new WeakMap,g=[],x=null,u=!1,m=null,_=null,M=null,y=null,S=null,b=null,v=null,w=new je(0,0,0),C=0,A=!1,R=null,L=null,P=null,D=null,O=null,W=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS),k=!1,q=0,z=i.getParameter(i.VERSION);z.indexOf("WebGL")!==-1?(q=parseFloat(/^WebGL (\d)/.exec(z)[1]),k=q>=1):z.indexOf("OpenGL ES")!==-1&&(q=parseFloat(/^OpenGL ES (\d)/.exec(z)[1]),k=q>=2);let N=null,U={},F=i.getParameter(i.SCISSOR_BOX),Z=i.getParameter(i.VIEWPORT),H=new dt().fromArray(F),V=new dt().fromArray(Z);function $(B,ie,ce,fe){let be=new Uint8Array(4),Se=i.createTexture();i.bindTexture(B,Se),i.texParameteri(B,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(B,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let We=0;We<ce;We++)B===i.TEXTURE_3D||B===i.TEXTURE_2D_ARRAY?i.texImage3D(ie,0,i.RGBA,1,1,fe,0,i.RGBA,i.UNSIGNED_BYTE,be):i.texImage2D(ie+We,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,be);return Se}let j={};j[i.TEXTURE_2D]=$(i.TEXTURE_2D,i.TEXTURE_2D,1),j[i.TEXTURE_CUBE_MAP]=$(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),j[i.TEXTURE_2D_ARRAY]=$(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),j[i.TEXTURE_3D]=$(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),te(i.DEPTH_TEST),o.setFunc(Fr),zt(!1),vi(Yh),te(i.CULL_FACE),jt(sr);function te(B){h[B]!==!0&&(i.enable(B),h[B]=!0)}function de(B){h[B]!==!1&&(i.disable(B),h[B]=!1)}function Be(B,ie){return B===i.FRAMEBUFFER?d[i.DRAW_FRAMEBUFFER]===ie&&d[i.READ_FRAMEBUFFER]===ie?!1:(i.bindFramebuffer(i.FRAMEBUFFER,ie),d[i.DRAW_FRAMEBUFFER]=ie,d[i.READ_FRAMEBUFFER]=ie,!0):d[B]===ie?!1:(i.bindFramebuffer(B,ie),d[B]=ie,!0)}function Ne(B){return B===i.FRAMEBUFFER&&(B=i.DRAW_FRAMEBUFFER),d[B]||null}function st(B,ie){let ce=g,fe=!1;if(B){ce=f.get(ie),ce===void 0&&(ce=[],f.set(ie,ce));let be=B.textures;if(ce.length!==be.length||ce[0]!==i.COLOR_ATTACHMENT0){for(let Se=0,We=be.length;Se<We;Se++)ce[Se]=i.COLOR_ATTACHMENT0+Se;ce.length=be.length,fe=!0}}else ce[0]!==i.BACK&&(ce[0]=i.BACK,fe=!0);fe&&i.drawBuffers(ce)}function mt(B){return x!==B?(i.useProgram(B),x=B,!0):!1}let rt={[rr]:i.FUNC_ADD,[xf]:i.FUNC_SUBTRACT,[vf]:i.FUNC_REVERSE_SUBTRACT};rt[_f]=i.MIN,rt[yf]=i.MAX;let rn={[Vo]:i.ZERO,[or]:i.ONE,[bf]:i.SRC_COLOR,[Jh]:i.SRC_ALPHA,[Ef]:i.SRC_ALPHA_SATURATE,[Af]:i.DST_COLOR,[Sf]:i.DST_ALPHA,[Mf]:i.ONE_MINUS_SRC_COLOR,[Go]:i.ONE_MINUS_SRC_ALPHA,[Tf]:i.ONE_MINUS_DST_COLOR,[wf]:i.ONE_MINUS_DST_ALPHA,[Cf]:i.CONSTANT_COLOR,[Rf]:i.ONE_MINUS_CONSTANT_COLOR,[Pf]:i.CONSTANT_ALPHA,[If]:i.ONE_MINUS_CONSTANT_ALPHA};function jt(B,ie,ce,fe,be,Se,We,he,Ke,De){if(B===sr){u===!0&&(de(i.BLEND),u=!1);return}if(u===!1&&(te(i.BLEND),u=!0),B!==Wr){if(B!==m||De!==A){if((_!==rr||S!==rr)&&(i.blendEquation(i.FUNC_ADD),_=rr,S=rr),De)switch(B){case Hr:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case zo:i.blendFunc(i.ONE,i.ONE);break;case $h:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case Zh:i.blendFuncSeparate(i.DST_COLOR,i.ONE_MINUS_SRC_ALPHA,i.ZERO,i.ONE);break;default:Xe("WebGLState: Invalid blending: ",B);break}else switch(B){case Hr:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case zo:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE,i.ONE,i.ONE);break;case $h:Xe("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Zh:Xe("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Xe("WebGLState: Invalid blending: ",B);break}M=null,y=null,b=null,v=null,w.set(0,0,0),C=0,m=B,A=De}return}be=be||ie,Se=Se||ce,We=We||fe,(ie!==_||be!==S)&&(i.blendEquationSeparate(rt[ie],rt[be]),_=ie,S=be),(ce!==M||fe!==y||Se!==b||We!==v)&&(i.blendFuncSeparate(rn[ce],rn[fe],rn[Se],rn[We]),M=ce,y=fe,b=Se,v=We),(he.equals(w)===!1||Ke!==C)&&(i.blendColor(he.r,he.g,he.b,Ke),w.copy(he),C=Ke),m=B,A=!1}function ai(B,ie){B.side===_n?de(i.CULL_FACE):te(i.CULL_FACE);let ce=B.side===On;ie&&(ce=!ce),zt(ce),B.blending===Hr&&B.transparent===!1?jt(sr):jt(B.blending,B.blendEquation,B.blendSrc,B.blendDst,B.blendEquationAlpha,B.blendSrcAlpha,B.blendDstAlpha,B.blendColor,B.blendAlpha,B.premultipliedAlpha),o.setFunc(B.depthFunc),o.setTest(B.depthTest),o.setMask(B.depthWrite),r.setMask(B.colorWrite);let fe=B.stencilWrite;a.setTest(fe),fe&&(a.setMask(B.stencilWriteMask),a.setFunc(B.stencilFunc,B.stencilRef,B.stencilFuncMask),a.setOp(B.stencilFail,B.stencilZFail,B.stencilZPass)),Wn(B.polygonOffset,B.polygonOffsetFactor,B.polygonOffsetUnits),B.alphaToCoverage===!0?te(i.SAMPLE_ALPHA_TO_COVERAGE):de(i.SAMPLE_ALPHA_TO_COVERAGE)}function zt(B){R!==B&&(B?i.frontFace(i.CW):i.frontFace(i.CCW),R=B)}function vi(B){B!==pf?(te(i.CULL_FACE),B!==L&&(B===Yh?i.cullFace(i.BACK):B===mf?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):de(i.CULL_FACE),L=B}function gn(B){B!==P&&(k&&i.lineWidth(B),P=B)}function Wn(B,ie,ce){B?(te(i.POLYGON_OFFSET_FILL),(D!==ie||O!==ce)&&(D=ie,O=ce,o.getReversed()&&(ie=-ie,ce=-ce),i.polygonOffset(ie,ce))):de(i.POLYGON_OFFSET_FILL)}function li(B){B?te(i.SCISSOR_TEST):de(i.SCISSOR_TEST)}function ci(B){B===void 0&&(B=i.TEXTURE0+W-1),N!==B&&(i.activeTexture(B),N=B)}function X(B,ie,ce){ce===void 0&&(N===null?ce=i.TEXTURE0+W-1:ce=N);let fe=U[ce];fe===void 0&&(fe={type:void 0,texture:void 0},U[ce]=fe),(fe.type!==B||fe.texture!==ie)&&(N!==ce&&(i.activeTexture(ce),N=ce),i.bindTexture(B,ie||j[B]),fe.type=B,fe.texture=ie)}function hi(){let B=U[N];B!==void 0&&B.type!==void 0&&(i.bindTexture(B.type,null),B.type=void 0,B.texture=void 0)}function Vt(){try{i.compressedTexImage2D(...arguments)}catch(B){Xe("WebGLState:",B)}}function Gt(){try{i.compressedTexImage3D(...arguments)}catch(B){Xe("WebGLState:",B)}}function xe(){try{i.texSubImage2D(...arguments)}catch(B){Xe("WebGLState:",B)}}function ln(){try{i.texSubImage3D(...arguments)}catch(B){Xe("WebGLState:",B)}}function He(){try{i.compressedTexSubImage2D(...arguments)}catch(B){Xe("WebGLState:",B)}}function Je(){try{i.compressedTexSubImage3D(...arguments)}catch(B){Xe("WebGLState:",B)}}function I(){try{i.texStorage2D(...arguments)}catch(B){Xe("WebGLState:",B)}}function T(){try{i.texStorage3D(...arguments)}catch(B){Xe("WebGLState:",B)}}function J(){try{i.texImage2D(...arguments)}catch(B){Xe("WebGLState:",B)}}function le(){try{i.texImage3D(...arguments)}catch(B){Xe("WebGLState:",B)}}function oe(B){return p[B]!==void 0?p[B]:i.getParameter(B)}function pe(B,ie){p[B]!==ie&&(i.pixelStorei(B,ie),p[B]=ie)}function ve(B){H.equals(B)===!1&&(i.scissor(B.x,B.y,B.z,B.w),H.copy(B))}function se(B){V.equals(B)===!1&&(i.viewport(B.x,B.y,B.z,B.w),V.copy(B))}function re(B,ie){let ce=c.get(ie);ce===void 0&&(ce=new WeakMap,c.set(ie,ce));let fe=ce.get(B);fe===void 0&&(fe=i.getUniformBlockIndex(ie,B.name),i.uniformBlockBinding(ie,fe,fe),ce.set(B,fe))}function me(B,ie,ce){let be=c.get(ie).get(B);l[be]!==ce&&(i.bindBufferBase(i.UNIFORM_BUFFER,be,ce),l[be]=ce)}function Ee(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),o.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),i.pixelStorei(i.PACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_ALIGNMENT,4),i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,!1),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,i.BROWSER_DEFAULT_WEBGL),i.pixelStorei(i.PACK_ROW_LENGTH,0),i.pixelStorei(i.PACK_SKIP_PIXELS,0),i.pixelStorei(i.PACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_ROW_LENGTH,0),i.pixelStorei(i.UNPACK_IMAGE_HEIGHT,0),i.pixelStorei(i.UNPACK_SKIP_PIXELS,0),i.pixelStorei(i.UNPACK_SKIP_ROWS,0),i.pixelStorei(i.UNPACK_SKIP_IMAGES,0),h={},p={},N=null,U={},d={},l={},f=new WeakMap,g=[],x=null,u=!1,m=null,_=null,M=null,y=null,S=null,b=null,v=null,w=new je(0,0,0),C=0,A=!1,R=null,L=null,P=null,D=null,O=null,H.set(0,0,i.canvas.width,i.canvas.height),V.set(0,0,i.canvas.width,i.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:te,disable:de,bindFramebuffer:Be,getBoundFramebuffer:Ne,drawBuffers:st,useProgram:mt,setBlending:jt,setMaterial:ai,setFlipSided:zt,setCullFace:vi,setLineWidth:gn,setPolygonOffset:Wn,setScissorTest:li,activeTexture:ci,bindTexture:X,unbindTexture:hi,compressedTexImage2D:Vt,compressedTexImage3D:Gt,texImage2D:J,texImage3D:le,pixelStorei:pe,getParameter:oe,updateUBOMapping:re,uniformBlockBinding:me,texStorage2D:I,texStorage3D:T,texSubImage2D:xe,texSubImage3D:ln,compressedTexSubImage2D:He,compressedTexSubImage3D:Je,scissor:ve,viewport:se,reset:Ee}}function k_(i,e,t,n,s,r,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Ve,h=new WeakMap,p=new Set,d,f=new WeakMap,g=new Set,x=new FinalizationRegistry(I=>g.delete(I)),u=!1;try{u=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function m(I,T){return u?new OffscreenCanvas(I,T):bo("canvas")}function _(I,T,J){let le=1,oe=Je(I);if((oe.width>J||oe.height>J)&&(le=J/Math.max(oe.width,oe.height)),le<1)if(typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&I instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&I instanceof ImageBitmap||typeof VideoFrame<"u"&&I instanceof VideoFrame){let pe=Math.floor(le*oe.width),ve=Math.floor(le*oe.height);d===void 0&&(d=m(pe,ve));let se=T?m(pe,ve):d;return se.width=pe,se.height=ve,se.getContext("2d").drawImage(I,0,0,pe,ve),Ye("WebGLRenderer: Texture has been resized from ("+oe.width+"x"+oe.height+") to ("+pe+"x"+ve+")."),se}else return"data"in I&&Ye("WebGLRenderer: Image in DataTexture is too big ("+oe.width+"x"+oe.height+")."),I;return I}function M(I){return I.type===Tn&&(e.has("OES_texture_float_linear")===!1||e.has("EXT_color_buffer_float")===!1)?!1:I.generateMipmaps}function y(I){i.generateMipmap(I)}function S(I){return I.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:I.isWebGL3DRenderTarget?i.TEXTURE_3D:I.isWebGLArrayRenderTarget||I.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function b(I,T,J,le,oe,pe=!1){if(I!==null){if(i[I]!==void 0)return i[I];Ye("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+I+"'")}let ve;le&&(ve=e.get("EXT_texture_norm16"),ve||Ye("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let se=T;if(T===i.RED&&(J===i.FLOAT&&(se=i.R32F),J===i.HALF_FLOAT&&(se=i.R16F),J===i.UNSIGNED_BYTE&&(se=i.R8),J===i.UNSIGNED_SHORT&&ve&&(se=ve.R16_EXT),J===i.SHORT&&ve&&(se=ve.R16_SNORM_EXT)),T===i.RED_INTEGER&&(J===i.UNSIGNED_BYTE&&(se=i.R8UI),J===i.UNSIGNED_SHORT&&(se=i.R16UI),J===i.UNSIGNED_INT&&(se=i.R32UI),J===i.BYTE&&(se=i.R8I),J===i.SHORT&&(se=i.R16I),J===i.INT&&(se=i.R32I)),T===i.RG&&(J===i.FLOAT&&(se=i.RG32F),J===i.HALF_FLOAT&&(se=i.RG16F),J===i.UNSIGNED_BYTE&&(se=i.RG8),J===i.UNSIGNED_SHORT&&ve&&(se=ve.RG16_EXT),J===i.SHORT&&ve&&(se=ve.RG16_SNORM_EXT)),T===i.RG_INTEGER&&(J===i.UNSIGNED_BYTE&&(se=i.RG8UI),J===i.UNSIGNED_SHORT&&(se=i.RG16UI),J===i.UNSIGNED_INT&&(se=i.RG32UI),J===i.BYTE&&(se=i.RG8I),J===i.SHORT&&(se=i.RG16I),J===i.INT&&(se=i.RG32I)),T===i.RGB_INTEGER&&(J===i.UNSIGNED_BYTE&&(se=i.RGB8UI),J===i.UNSIGNED_SHORT&&(se=i.RGB16UI),J===i.UNSIGNED_INT&&(se=i.RGB32UI),J===i.BYTE&&(se=i.RGB8I),J===i.SHORT&&(se=i.RGB16I),J===i.INT&&(se=i.RGB32I)),T===i.RGBA_INTEGER&&(J===i.UNSIGNED_BYTE&&(se=i.RGBA8UI),J===i.UNSIGNED_SHORT&&(se=i.RGBA16UI),J===i.UNSIGNED_INT&&(se=i.RGBA32UI),J===i.BYTE&&(se=i.RGBA8I),J===i.SHORT&&(se=i.RGBA16I),J===i.INT&&(se=i.RGBA32I)),T===i.RGB&&(J===i.UNSIGNED_SHORT&&ve&&(se=ve.RGB16_EXT),J===i.SHORT&&ve&&(se=ve.RGB16_SNORM_EXT),J===i.UNSIGNED_INT_5_9_9_9_REV&&(se=i.RGB9_E5),J===i.UNSIGNED_INT_10F_11F_11F_REV&&(se=i.R11F_G11F_B10F)),T===i.RGBA){let re=pe?yo:at.getTransfer(oe);J===i.FLOAT&&(se=i.RGBA32F),J===i.HALF_FLOAT&&(se=i.RGBA16F),J===i.UNSIGNED_BYTE&&(se=re===St?i.SRGB8_ALPHA8:i.RGBA8),J===i.UNSIGNED_SHORT&&ve&&(se=ve.RGBA16_EXT),J===i.SHORT&&ve&&(se=ve.RGBA16_SNORM_EXT),J===i.UNSIGNED_SHORT_4_4_4_4&&(se=i.RGBA4),J===i.UNSIGNED_SHORT_5_5_5_1&&(se=i.RGB5_A1)}return(se===i.R16F||se===i.R32F||se===i.RG16F||se===i.RG32F||se===i.RGBA16F||se===i.RGBA32F)&&e.get("EXT_color_buffer_float"),se}function v(I,T){let J;return I?T===null||T===mi||T===ar?J=i.DEPTH24_STENCIL8:T===Tn?J=i.DEPTH32F_STENCIL8:T===Xr&&(J=i.DEPTH24_STENCIL8,Ye("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):T===null||T===mi||T===ar?J=i.DEPTH_COMPONENT24:T===Tn?J=i.DEPTH_COMPONENT32F:T===Xr&&(J=i.DEPTH_COMPONENT16),J}function w(I,T){return M(I)===!0||I.isFramebufferTexture&&I.minFilter!==Ot&&I.minFilter!==Bt?Math.log2(Math.max(T.width,T.height))+1:I.mipmaps.length>0?I.mipmaps.length:I.isCompressedTexture&&Array.isArray(I.image)?T.mipmaps.length:1}function C(I){let T=new WeakRef(I);n.get(I).__ref=T,g.add(T),x.register(I,T,T)}function A(I){let T=n.get(I).__ref;T!==void 0&&(g.delete(T),x.unregister(T))}function R(I){P(I.target)}function L(I){D(I.target)}function P(I){I.removeEventListener("dispose",R),A(I),W(I),I.isVideoTexture&&h.delete(I),I.isHTMLTexture&&p.delete(I)}function D(I){I.removeEventListener("dispose",L),A(I),q(I)}function O(){for(let I of g){let T=I.deref();T!==void 0&&(T.isRenderTarget===!0?D(T):P(T))}g.clear(),p.clear()}function W(I){let T=n.get(I);if(T.__webglInit===void 0)return;let J=I.source,le=f.get(J);if(le){let oe=le[T.__cacheKey];oe.usedTimes--,oe.usedTimes===0&&k(I),Object.keys(le).length===0&&f.delete(J)}n.remove(I)}function k(I){let T=n.get(I);i.deleteTexture(T.__webglTexture);let J=I.source,le=f.get(J);delete le[T.__cacheKey],o.memory.textures--}function q(I){let T=n.get(I);T.__depthDisposeCallback&&T.__depthDisposeCallback();let J=I.depthTexture;if(J&&J.renderTarget===I&&P(J),I.isWebGLCubeRenderTarget)for(let oe=0;oe<6;oe++){if(Array.isArray(T.__webglFramebuffer[oe]))for(let pe=0;pe<T.__webglFramebuffer[oe].length;pe++)i.deleteFramebuffer(T.__webglFramebuffer[oe][pe]);else i.deleteFramebuffer(T.__webglFramebuffer[oe]);T.__webglDepthbuffer&&i.deleteRenderbuffer(T.__webglDepthbuffer[oe])}else{if(Array.isArray(T.__webglFramebuffer))for(let oe=0;oe<T.__webglFramebuffer.length;oe++)i.deleteFramebuffer(T.__webglFramebuffer[oe]);else i.deleteFramebuffer(T.__webglFramebuffer);if(T.__webglDepthbuffer&&i.deleteRenderbuffer(T.__webglDepthbuffer),T.__webglMultisampledFramebuffer&&i.deleteFramebuffer(T.__webglMultisampledFramebuffer),T.__webglColorRenderbuffer)for(let oe=0;oe<T.__webglColorRenderbuffer.length;oe++)T.__webglColorRenderbuffer[oe]&&i.deleteRenderbuffer(T.__webglColorRenderbuffer[oe]);T.__webglDepthRenderbuffer&&i.deleteRenderbuffer(T.__webglDepthRenderbuffer)}let le=I.textures;for(let oe=0,pe=le.length;oe<pe;oe++){let ve=n.get(le[oe]);ve.__webglTexture&&(i.deleteTexture(ve.__webglTexture),o.memory.textures--),n.remove(le[oe])}n.remove(I)}let z=0;function N(){z=0}function U(){return z}function F(I){z=I}function Z(){let I=z;return I>=s.maxTextures&&Ye("WebGLTextures: Trying to use "+(I+1)+" texture units while this GPU supports only "+s.maxTextures),z+=1,I}function H(I){let T=[];return T.push(I.wrapS),T.push(I.wrapT),T.push(I.wrapR||0),T.push(I.magFilter),T.push(I.minFilter),T.push(I.anisotropy),T.push(I.internalFormat),T.push(I.format),T.push(I.type),T.push(I.generateMipmaps),T.push(I.mipmapsAutoUpdate),T.push(I.premultiplyAlpha),T.push(I.flipY),T.push(I.unpackAlignment),T.push(I.colorSpace),T.join()}function V(I,T){let J=n.get(I);if(I.isVideoTexture&&ln(I),I.isRenderTargetTexture===!1&&I.isExternalTexture!==!0&&I.version>0&&J.__version!==I.version){let le=I.image;if(le===null)Ye("WebGLRenderer: Texture marked for update but no image data found.");else if(le.complete===!1)Ye("WebGLRenderer: Texture marked for update but image is incomplete");else{jt(J,I,T);return}}else I.isExternalTexture&&(J.__webglTexture=I.sourceTexture?I.sourceTexture:null);t.bindTexture(i.TEXTURE_2D,J.__webglTexture,i.TEXTURE0+T)}function $(I,T){let J=n.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&J.__version!==I.version){jt(J,I,T);return}else I.isExternalTexture&&(J.__webglTexture=I.sourceTexture?I.sourceTexture:null);t.bindTexture(i.TEXTURE_2D_ARRAY,J.__webglTexture,i.TEXTURE0+T)}function j(I,T){let J=n.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&J.__version!==I.version){jt(J,I,T);return}t.bindTexture(i.TEXTURE_3D,J.__webglTexture,i.TEXTURE0+T)}function te(I,T){let J=n.get(I);if(I.version>0&&J.__version!==I.version){ai(J,I,T);return}t.bindTexture(i.TEXTURE_CUBE_MAP,J.__webglTexture,i.TEXTURE0+T)}let de={[Rs]:i.REPEAT,[Bi]:i.CLAMP_TO_EDGE,[ml]:i.MIRRORED_REPEAT},Be={[Ot]:i.NEAREST,[zl]:i.NEAREST_MIPMAP_NEAREST,[ru]:i.NEAREST_MIPMAP_LINEAR,[Bt]:i.LINEAR,[Nf]:i.LINEAR_MIPMAP_NEAREST,[Bn]:i.LINEAR_MIPMAP_LINEAR},Ne={[Bf]:i.NEVER,[mu]:i.ALWAYS,[kf]:i.LESS,[fu]:i.LEQUAL,[zf]:i.EQUAL,[pu]:i.GEQUAL,[Vf]:i.GREATER,[Gf]:i.NOTEQUAL};function st(I,T){let J=T.magFilter,le=T.minFilter;if(T.type===Tn&&T.format!==Vi&&T.format!==qi&&e.has("OES_texture_float_linear")===!1&&((J!==Ot||le!==Ot&&le!==zl)&&ki("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),J=Ot,le=le!==Ot&&le!==Bt&&T.mipmaps.length>0?zl:Ot),i.texParameteri(I,i.TEXTURE_WRAP_S,de[T.wrapS]),i.texParameteri(I,i.TEXTURE_WRAP_T,de[T.wrapT]),(I===i.TEXTURE_3D||I===i.TEXTURE_2D_ARRAY)&&i.texParameteri(I,i.TEXTURE_WRAP_R,de[T.wrapR]),i.texParameteri(I,i.TEXTURE_MAG_FILTER,Be[J]),i.texParameteri(I,i.TEXTURE_MIN_FILTER,Be[le]),T.compareFunction&&(i.texParameteri(I,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(I,i.TEXTURE_COMPARE_FUNC,Ne[T.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(T.magFilter===Ot||T.minFilter!==ru&&T.minFilter!==Bn||T.type===Tn&&e.has("OES_texture_float_linear")===!1)return;if(T.anisotropy>1||n.get(T).__currentAnisotropy){let oe=e.get("EXT_texture_filter_anisotropic");i.texParameterf(I,oe.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(T.anisotropy,s.getMaxAnisotropy())),n.get(T).__currentAnisotropy=T.anisotropy}}}function mt(I,T){let J=!1;I.__webglInit===void 0&&(I.__webglInit=!0,T.addEventListener("dispose",R),C(T));let le=T.source,oe=f.get(le);oe===void 0&&(oe={},f.set(le,oe));let pe=H(T);if(pe!==I.__cacheKey){oe[pe]===void 0&&(oe[pe]={texture:i.createTexture(),usedTimes:0},o.memory.textures++,J=!0),oe[pe].usedTimes++;let ve=oe[I.__cacheKey];ve!==void 0&&(oe[I.__cacheKey].usedTimes--,ve.usedTimes===0&&k(T)),I.__cacheKey=pe,I.__webglTexture=oe[pe].texture}return J}function rt(I,T,J){return Math.floor(Math.floor(I/J)/T)}function rn(I,T,J,le){let pe=I.updateRanges;if(pe.length===0)t.texSubImage2D(i.TEXTURE_2D,0,0,0,T.width,T.height,J,le,T.data);else{pe.sort((Ee,B)=>Ee.start-B.start);let ve=0;for(let Ee=1;Ee<pe.length;Ee++){let B=pe[ve],ie=pe[Ee],ce=B.start+B.count,fe=rt(ie.start,T.width,4),be=rt(B.start,T.width,4);ie.start<=ce+1&&fe===be&&rt(ie.start+ie.count-1,T.width,4)===fe?B.count=Math.max(B.count,ie.start+ie.count-B.start):(++ve,pe[ve]=ie)}pe.length=ve+1;let se=t.getParameter(i.UNPACK_ROW_LENGTH),re=t.getParameter(i.UNPACK_SKIP_PIXELS),me=t.getParameter(i.UNPACK_SKIP_ROWS);t.pixelStorei(i.UNPACK_ROW_LENGTH,T.width);for(let Ee=0,B=pe.length;Ee<B;Ee++){let ie=pe[Ee],ce=Math.floor(ie.start/4),fe=Math.ceil(ie.count/4),be=ce%T.width,Se=Math.floor(ce/T.width),We=fe,he=1;t.pixelStorei(i.UNPACK_SKIP_PIXELS,be),t.pixelStorei(i.UNPACK_SKIP_ROWS,Se),t.texSubImage2D(i.TEXTURE_2D,0,be,Se,We,he,J,le,T.data)}I.clearUpdateRanges(),t.pixelStorei(i.UNPACK_ROW_LENGTH,se),t.pixelStorei(i.UNPACK_SKIP_PIXELS,re),t.pixelStorei(i.UNPACK_SKIP_ROWS,me)}}function jt(I,T,J){let le=i.TEXTURE_2D;(T.isDataArrayTexture||T.isCompressedArrayTexture)&&(le=i.TEXTURE_2D_ARRAY),T.isData3DTexture&&(le=i.TEXTURE_3D);let oe=mt(I,T),pe=T.source;t.bindTexture(le,I.__webglTexture,i.TEXTURE0+J);let ve=n.get(pe);if(pe.version!==ve.__version||oe===!0){if(t.activeTexture(i.TEXTURE0+J),(typeof ImageBitmap<"u"&&T.image instanceof ImageBitmap)===!1){let he=at.getPrimaries(at.workingColorSpace),Ke=T.colorSpace===ms?null:at.getPrimaries(T.colorSpace),De=T.colorSpace===ms||he===Ke?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,T.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,T.premultiplyAlpha),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,De)}t.pixelStorei(i.UNPACK_ALIGNMENT,T.unpackAlignment);let re=_(T.image,!1,s.maxTextureSize);re=He(T,re);let me=r.convert(T.format,T.colorSpace),Ee=r.convert(T.type),B=b(T.internalFormat,me,Ee,T.normalized,T.colorSpace,T.isVideoTexture);st(le,T);let ie,ce=T.mipmaps,fe=T.isVideoTexture!==!0,be=ve.__version===void 0||oe===!0,Se=pe.dataReady,We=w(T,re);if(T.isDepthTexture)B=v(T.format===qi,T.type),be&&(fe?t.texStorage2D(i.TEXTURE_2D,1,B,re.width,re.height):t.texImage2D(i.TEXTURE_2D,0,B,re.width,re.height,0,me,Ee,null));else if(T.isDataTexture)if(ce.length>0){fe&&be&&t.texStorage2D(i.TEXTURE_2D,We,B,ce[0].width,ce[0].height);for(let he=0,Ke=ce.length;he<Ke;he++)ie=ce[he],fe?Se&&t.texSubImage2D(i.TEXTURE_2D,he,0,0,ie.width,ie.height,me,Ee,ie.data):t.texImage2D(i.TEXTURE_2D,he,B,ie.width,ie.height,0,me,Ee,ie.data);T.generateMipmaps=!1}else fe?(be&&t.texStorage2D(i.TEXTURE_2D,We,B,re.width,re.height),Se&&rn(T,re,me,Ee)):t.texImage2D(i.TEXTURE_2D,0,B,re.width,re.height,0,me,Ee,re.data);else if(T.isCompressedTexture)if(T.isCompressedArrayTexture){fe&&be&&t.texStorage3D(i.TEXTURE_2D_ARRAY,We,B,ce[0].width,ce[0].height,re.depth);for(let he=0,Ke=ce.length;he<Ke;he++)if(ie=ce[he],T.format!==qt)if(me!==null)if(fe){if(Se)if(T.layerUpdates.size>0){let De=Mu(ie.width,ie.height,T.format,T.type);for(let we of T.layerUpdates){let tt=ie.data.subarray(we*De/ie.data.BYTES_PER_ELEMENT,(we+1)*De/ie.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,he,0,0,we,ie.width,ie.height,1,me,tt)}}else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,he,0,0,0,ie.width,ie.height,re.depth,me,ie.data)}else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY,he,B,ie.width,ie.height,re.depth,0,ie.data,0,0);else Ye("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else fe?Se&&t.texSubImage3D(i.TEXTURE_2D_ARRAY,he,0,0,0,ie.width,ie.height,re.depth,me,Ee,ie.data):t.texImage3D(i.TEXTURE_2D_ARRAY,he,B,ie.width,ie.height,re.depth,0,me,Ee,ie.data);T.layerUpdates.size>0&&T.clearLayerUpdates()}else{fe&&be&&t.texStorage2D(i.TEXTURE_2D,We,B,ce[0].width,ce[0].height);for(let he=0,Ke=ce.length;he<Ke;he++)ie=ce[he],T.format!==qt?me!==null?fe?Se&&t.compressedTexSubImage2D(i.TEXTURE_2D,he,0,0,ie.width,ie.height,me,ie.data):t.compressedTexImage2D(i.TEXTURE_2D,he,B,ie.width,ie.height,0,ie.data):Ye("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):fe?Se&&t.texSubImage2D(i.TEXTURE_2D,he,0,0,ie.width,ie.height,me,Ee,ie.data):t.texImage2D(i.TEXTURE_2D,he,B,ie.width,ie.height,0,me,Ee,ie.data)}else if(T.isDataArrayTexture)if(fe){if(be&&t.texStorage3D(i.TEXTURE_2D_ARRAY,We,B,re.width,re.height,re.depth),Se)if(T.layerUpdates.size>0){let he=Mu(re.width,re.height,T.format,T.type);for(let Ke of T.layerUpdates){let De=re.data.subarray(Ke*he/re.data.BYTES_PER_ELEMENT,(Ke+1)*he/re.data.BYTES_PER_ELEMENT);t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,Ke,re.width,re.height,1,me,Ee,De)}T.clearLayerUpdates()}else t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,re.width,re.height,re.depth,me,Ee,re.data)}else t.texImage3D(i.TEXTURE_2D_ARRAY,0,B,re.width,re.height,re.depth,0,me,Ee,re.data);else if(T.isData3DTexture)fe?(be&&t.texStorage3D(i.TEXTURE_3D,We,B,re.width,re.height,re.depth),Se&&t.texSubImage3D(i.TEXTURE_3D,0,0,0,0,re.width,re.height,re.depth,me,Ee,re.data)):t.texImage3D(i.TEXTURE_3D,0,B,re.width,re.height,re.depth,0,me,Ee,re.data);else if(T.isFramebufferTexture){if(be)if(fe)t.texStorage2D(i.TEXTURE_2D,We,B,re.width,re.height);else{let he=re.width,Ke=re.height;for(let De=0;De<We;De++)t.texImage2D(i.TEXTURE_2D,De,B,he,Ke,0,me,Ee,null),he>>=1,Ke>>=1}}else if(T.isHTMLTexture){if(typeof i.texElementSubImage2D=="function"){let he=i.canvas;if(he.getAttribute("content")!=="drawable"&&he.setAttribute("content","drawable"),re.hasAttribute("drawable")||re.setAttribute("drawable",""),re.parentNode!==he){he.appendChild(re),p.add(T),he.onpaint=tt=>{let on=tt.changedElements;for(let _i of p)on.includes(_i.image)&&(_i.needsUpdate=!0)},he.requestPaint();return}let Ke;try{Ke=he.getElementImageDefaultSize(re)}catch(tt){if(tt.name!=="InvalidStateError")throw tt;he.requestPaint();return}let De=Math.ceil(Ke.width),we=Math.ceil(Ke.height);if(De===0||we===0)return;(be||I.__width!==De||I.__height!==we)&&(t.texImage2D(i.TEXTURE_2D,0,i.RGBA8,De,we,0,i.RGBA,i.UNSIGNED_BYTE,null),I.__width=De,I.__height=we),i.texElementSubImage2D(i.TEXTURE_2D,0,0,0,re,{width:De,height:we}),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE)}}else if(ce.length>0){if(fe&&be){let he=Je(ce[0]);t.texStorage2D(i.TEXTURE_2D,We,B,he.width,he.height)}for(let he=0,Ke=ce.length;he<Ke;he++)ie=ce[he],fe?Se&&t.texSubImage2D(i.TEXTURE_2D,he,0,0,me,Ee,ie):t.texImage2D(i.TEXTURE_2D,he,B,me,Ee,ie);T.generateMipmaps=!1}else if(fe){if(be){let he=Je(re);t.texStorage2D(i.TEXTURE_2D,We,B,he.width,he.height)}Se&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,me,Ee,re)}else t.texImage2D(i.TEXTURE_2D,0,B,me,Ee,re);M(T)&&T.mipmapsAutoUpdate===!0&&y(le),ve.__version=pe.version,T.onUpdate&&T.onUpdate(T)}I.__version=T.version}function ai(I,T,J){if(T.image.length!==6)return;let le=mt(I,T),oe=T.source;t.bindTexture(i.TEXTURE_CUBE_MAP,I.__webglTexture,i.TEXTURE0+J);let pe=n.get(oe);if(oe.version!==pe.__version||le===!0){t.activeTexture(i.TEXTURE0+J);let ve=at.getPrimaries(at.workingColorSpace),se=T.colorSpace===ms?null:at.getPrimaries(T.colorSpace),re=T.colorSpace===ms||ve===se?i.NONE:i.BROWSER_DEFAULT_WEBGL;t.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,T.flipY),t.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,T.premultiplyAlpha),t.pixelStorei(i.UNPACK_ALIGNMENT,T.unpackAlignment),t.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,re);let me=T.isCompressedTexture||T.image[0].isCompressedTexture,Ee=T.image[0]&&T.image[0].isDataTexture,B=[];for(let we=0;we<6;we++)!me&&!Ee?B[we]=_(T.image[we],!0,s.maxCubemapSize):B[we]=Ee?T.image[we].image:T.image[we],B[we]=He(T,B[we]);let ie=B[0],ce=r.convert(T.format,T.colorSpace),fe=r.convert(T.type),be=b(T.internalFormat,ce,fe,T.normalized,T.colorSpace),Se=T.isVideoTexture!==!0,We=pe.__version===void 0||le===!0,he=oe.dataReady,Ke=w(T,ie);st(i.TEXTURE_CUBE_MAP,T);let De;if(T.isDepthTexture){if(be=v(T.format===qi,T.type),We)if(Se)t.texStorage2D(i.TEXTURE_CUBE_MAP,1,be,ie.width,ie.height);else for(let we=0;we<6;we++)t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,0,be,ie.width,ie.height,0,ce,fe,null)}else if(me){Se&&We&&t.texStorage2D(i.TEXTURE_CUBE_MAP,Ke,be,ie.width,ie.height);for(let we=0;we<6;we++){De=B[we].mipmaps;for(let tt=0;tt<De.length;tt++){let on=De[tt];T.format!==qt?ce!==null?Se?he&&t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt,0,0,on.width,on.height,ce,on.data):t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt,be,on.width,on.height,0,on.data):Ye("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Se?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt,0,0,on.width,on.height,ce,fe,on.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt,be,on.width,on.height,0,ce,fe,on.data)}}}else{if(De=T.mipmaps,Se&&We){De.length>0&&Ke++;let we=Je(B[0]);t.texStorage2D(i.TEXTURE_CUBE_MAP,Ke,be,we.width,we.height)}for(let we=0;we<6;we++)if(Ee){Se?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,0,0,0,B[we].width,B[we].height,ce,fe,B[we].data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,0,be,B[we].width,B[we].height,0,ce,fe,B[we].data);for(let tt=0;tt<De.length;tt++){let _i=De[tt].image[we].image;Se?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt+1,0,0,_i.width,_i.height,ce,fe,_i.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt+1,be,_i.width,_i.height,0,ce,fe,_i.data)}}else{Se?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,0,0,0,ce,fe,B[we]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,0,be,ce,fe,B[we]);for(let tt=0;tt<De.length;tt++){let on=De[tt];Se?he&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt+1,0,0,ce,fe,on.image[we]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+we,tt+1,be,ce,fe,on.image[we])}}}M(T)&&T.mipmapsAutoUpdate===!0&&y(i.TEXTURE_CUBE_MAP),pe.__version=oe.version,T.onUpdate&&T.onUpdate(T)}I.__version=T.version}function zt(I,T,J,le,oe,pe){let ve=r.convert(J.format,J.colorSpace),se=r.convert(J.type),re=b(J.internalFormat,ve,se,J.normalized,J.colorSpace),me=n.get(T),Ee=n.get(J);if(Ee.__renderTarget=T,!me.__hasExternalTextures){let B=Math.max(1,T.width>>pe),ie=Math.max(1,T.height>>pe);oe===i.TEXTURE_3D||oe===i.TEXTURE_2D_ARRAY?t.texImage3D(oe,pe,re,B,ie,T.depth,0,ve,se,null):t.texImage2D(oe,pe,re,B,ie,0,ve,se,null)}t.bindFramebuffer(i.FRAMEBUFFER,I),xe(T)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,le,oe,Ee.__webglTexture,0,Gt(T)):(oe===i.TEXTURE_2D||oe>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&oe<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,le,oe,Ee.__webglTexture,pe),t.bindFramebuffer(i.FRAMEBUFFER,null)}function vi(I,T,J){if(i.bindRenderbuffer(i.RENDERBUFFER,I),T.depthBuffer){let le=T.depthTexture,oe=le&&le.isDepthTexture?le.type:null,pe=v(T.stencilBuffer,oe),ve=T.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;xe(T)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Gt(T),pe,T.width,T.height):J?i.renderbufferStorageMultisample(i.RENDERBUFFER,Gt(T),pe,T.width,T.height):i.renderbufferStorage(i.RENDERBUFFER,pe,T.width,T.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,ve,i.RENDERBUFFER,I)}else{let le=T.textures;for(let oe=0;oe<le.length;oe++){let pe=le[oe],ve=r.convert(pe.format,pe.colorSpace),se=r.convert(pe.type),re=b(pe.internalFormat,ve,se,pe.normalized,pe.colorSpace);xe(T)?a.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,Gt(T),re,T.width,T.height):J?i.renderbufferStorageMultisample(i.RENDERBUFFER,Gt(T),re,T.width,T.height):i.renderbufferStorage(i.RENDERBUFFER,re,T.width,T.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function gn(I,T,J){let le=T.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(i.FRAMEBUFFER,I),!(T.depthTexture&&T.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let oe=n.get(T.depthTexture);oe.__renderTarget=T;let pe=le?T.depthTexture.image[0]:T.depthTexture.image;(!oe.__webglTexture||pe.width!==T.width||pe.height!==T.height)&&(pe.width=T.width,pe.height=T.height,T.depthTexture.needsUpdate=!0),le?te(T.depthTexture,0):V(T.depthTexture,0);let ve=oe.__webglTexture,se=Gt(T),re=le?i.TEXTURE_CUBE_MAP_POSITIVE_X+J:i.TEXTURE_2D,me=T.depthTexture.format===qi?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;if(T.depthTexture.format===Vi)xe(T)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,me,re,ve,0,se):i.framebufferTexture2D(i.FRAMEBUFFER,me,re,ve,0);else if(T.depthTexture.format===qi)xe(T)?a.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,me,re,ve,0,se):i.framebufferTexture2D(i.FRAMEBUFFER,me,re,ve,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Wn(I){let T=n.get(I),J=I.isWebGLCubeRenderTarget===!0;if(T.__boundDepthTexture!==I.depthTexture){let le=I.depthTexture;if(T.__depthDisposeCallback&&T.__depthDisposeCallback(),le){let oe=()=>{delete T.__boundDepthTexture,delete T.__depthDisposeCallback,le.removeEventListener("dispose",oe)};le.addEventListener("dispose",oe),T.__depthDisposeCallback=oe}T.__boundDepthTexture=le}if(I.depthTexture&&!T.__autoAllocateDepthBuffer)if(J)for(let le=0;le<6;le++)gn(T.__webglFramebuffer[le],I,le);else I.texture.mipmaps.length>0?gn(T.__webglFramebuffer[0],I,0):gn(T.__webglFramebuffer,I,0);else if(J){T.__webglDepthbuffer=[];for(let le=0;le<6;le++)if(t.bindFramebuffer(i.FRAMEBUFFER,T.__webglFramebuffer[le]),T.__webglDepthbuffer[le]===void 0)T.__webglDepthbuffer[le]=i.createRenderbuffer(),vi(T.__webglDepthbuffer[le],I,!1);else{let oe=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,pe=T.__webglDepthbuffer[le];i.bindRenderbuffer(i.RENDERBUFFER,pe),i.framebufferRenderbuffer(i.FRAMEBUFFER,oe,i.RENDERBUFFER,pe)}}else if(I.texture.mipmaps.length>0?t.bindFramebuffer(i.FRAMEBUFFER,T.__webglFramebuffer[0]):t.bindFramebuffer(i.FRAMEBUFFER,T.__webglFramebuffer),T.__webglDepthbuffer===void 0)T.__webglDepthbuffer=i.createRenderbuffer(),vi(T.__webglDepthbuffer,I,!1);else{let oe=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,pe=T.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,pe),i.framebufferRenderbuffer(i.FRAMEBUFFER,oe,i.RENDERBUFFER,pe)}t.bindFramebuffer(i.FRAMEBUFFER,null)}function li(I,T,J){let le=n.get(I);T!==void 0&&zt(le.__webglFramebuffer,I,I.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),J!==void 0&&Wn(I)}function ci(I){let T=I.texture,J=n.get(I),le=n.get(T);I.addEventListener("dispose",L),C(I);let oe=I.textures,pe=I.isWebGLCubeRenderTarget===!0,ve=oe.length>1;if(ve||(le.__webglTexture===void 0&&(le.__webglTexture=i.createTexture()),le.__version=T.version,o.memory.textures++),pe){J.__webglFramebuffer=[];for(let se=0;se<6;se++)if(T.mipmaps.length>0){J.__webglFramebuffer[se]=[];for(let re=0;re<T.mipmaps.length;re++)J.__webglFramebuffer[se][re]=i.createFramebuffer()}else J.__webglFramebuffer[se]=i.createFramebuffer()}else{if(T.mipmaps.length>0){J.__webglFramebuffer=[];for(let se=0;se<T.mipmaps.length;se++)J.__webglFramebuffer[se]=i.createFramebuffer()}else J.__webglFramebuffer=i.createFramebuffer();if(ve)for(let se=0,re=oe.length;se<re;se++){let me=n.get(oe[se]);me.__webglTexture===void 0&&(me.__webglTexture=i.createTexture(),o.memory.textures++)}if(I.samples>0&&xe(I)===!1){J.__webglMultisampledFramebuffer=i.createFramebuffer(),J.__webglColorRenderbuffer=[],t.bindFramebuffer(i.FRAMEBUFFER,J.__webglMultisampledFramebuffer);for(let se=0;se<oe.length;se++){let re=oe[se];J.__webglColorRenderbuffer[se]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,J.__webglColorRenderbuffer[se]);let me=r.convert(re.format,re.colorSpace),Ee=r.convert(re.type),B=b(re.internalFormat,me,Ee,re.normalized,re.colorSpace,I.isXRRenderTarget===!0),ie=Gt(I);i.renderbufferStorageMultisample(i.RENDERBUFFER,ie,B,I.width,I.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+se,i.RENDERBUFFER,J.__webglColorRenderbuffer[se])}i.bindRenderbuffer(i.RENDERBUFFER,null),I.depthBuffer&&(J.__webglDepthRenderbuffer=i.createRenderbuffer(),vi(J.__webglDepthRenderbuffer,I,!0)),t.bindFramebuffer(i.FRAMEBUFFER,null)}}if(pe){t.bindTexture(i.TEXTURE_CUBE_MAP,le.__webglTexture),st(i.TEXTURE_CUBE_MAP,T);for(let se=0;se<6;se++)if(T.mipmaps.length>0)for(let re=0;re<T.mipmaps.length;re++)zt(J.__webglFramebuffer[se][re],I,T,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+se,re);else zt(J.__webglFramebuffer[se],I,T,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+se,0);M(T)?y(i.TEXTURE_CUBE_MAP):T.mipmaps.length>0&&i.texParameteri(i.TEXTURE_CUBE_MAP,i.TEXTURE_MAX_LEVEL,T.mipmaps.length-1),t.unbindTexture()}else if(ve){for(let se=0,re=oe.length;se<re;se++){let me=oe[se],Ee=n.get(me),B=i.TEXTURE_2D;(I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)&&(B=I.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(B,Ee.__webglTexture),st(B,me),zt(J.__webglFramebuffer,I,me,i.COLOR_ATTACHMENT0+se,B,0),M(me)&&y(B)}t.unbindTexture()}else{let se=i.TEXTURE_2D;if((I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)&&(se=I.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(se,le.__webglTexture),st(se,T),T.mipmaps.length>0)for(let re=0;re<T.mipmaps.length;re++)zt(J.__webglFramebuffer[re],I,T,i.COLOR_ATTACHMENT0,se,re);else zt(J.__webglFramebuffer,I,T,i.COLOR_ATTACHMENT0,se,0);M(T)?y(se):T.mipmaps.length>0&&i.texParameteri(se,i.TEXTURE_MAX_LEVEL,T.mipmaps.length-1),t.unbindTexture()}I.depthBuffer&&Wn(I)}function X(I){let T=I.textures;for(let J=0,le=T.length;J<le;J++){let oe=T[J];if(M(oe)&&oe.mipmapsAutoUpdate===!0){let pe=S(I),ve=n.get(oe).__webglTexture;t.bindTexture(pe,ve),y(pe),t.unbindTexture()}}}let hi=[];function Vt(I){if(I.samples>0){if(xe(I)===!1){let T=I.textures,J=I.width,le=I.height,oe=i.COLOR_BUFFER_BIT,pe=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,ve=n.get(I),se=T.length>1;if(se)for(let me=0;me<T.length;me++)t.bindFramebuffer(i.FRAMEBUFFER,ve.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+me,i.RENDERBUFFER,null),t.bindFramebuffer(i.FRAMEBUFFER,ve.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+me,i.TEXTURE_2D,null,0);t.bindFramebuffer(i.READ_FRAMEBUFFER,ve.__webglMultisampledFramebuffer),I.texture.mipmaps.length>0?t.bindFramebuffer(i.DRAW_FRAMEBUFFER,ve.__webglFramebuffer[0]):t.bindFramebuffer(i.DRAW_FRAMEBUFFER,ve.__webglFramebuffer);for(let me=0;me<T.length;me++){if(I.resolveDepthBuffer&&(I.depthBuffer&&(oe|=i.DEPTH_BUFFER_BIT),I.stencilBuffer&&I.resolveStencilBuffer&&(oe|=i.STENCIL_BUFFER_BIT)),se){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,ve.__webglColorRenderbuffer[me]);let Ee=n.get(T[me]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,Ee,0)}i.blitFramebuffer(0,0,J,le,0,0,J,le,oe,i.NEAREST),l===!0&&(hi.length=0,hi.push(i.COLOR_ATTACHMENT0+me),I.depthBuffer&&I.storeMultisampledDepthBuffer===!1&&hi.push(pe),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,hi))}if(t.bindFramebuffer(i.READ_FRAMEBUFFER,null),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),se)for(let me=0;me<T.length;me++){t.bindFramebuffer(i.FRAMEBUFFER,ve.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+me,i.RENDERBUFFER,ve.__webglColorRenderbuffer[me]);let Ee=n.get(T[me]).__webglTexture;t.bindFramebuffer(i.FRAMEBUFFER,ve.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+me,i.TEXTURE_2D,Ee,0)}t.bindFramebuffer(i.DRAW_FRAMEBUFFER,ve.__webglMultisampledFramebuffer)}else if(I.depthBuffer&&I.storeMultisampledDepthBuffer===!1&&l){let T=I.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[T])}}}function Gt(I){return Math.min(s.maxSamples,I.samples)}function xe(I){let T=n.get(I);return I.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&T.__useRenderToTexture!==!1}function ln(I){let T=o.render.frame;h.get(I)!==T&&(h.set(I,T),I.update())}function He(I,T){let J=I.colorSpace,le=I.format,oe=I.type;return I.isCompressedTexture===!0||I.isVideoTexture===!0||J!==_o&&J!==ms&&(at.getTransfer(J)===St?(le!==qt||oe!==Vn)&&Ye("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Xe("WebGLTextures: Unsupported texture color space:",J)),T}function Je(I){return typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement?(c.width=I.naturalWidth||I.width,c.height=I.naturalHeight||I.height):typeof VideoFrame<"u"&&I instanceof VideoFrame?(c.width=I.displayWidth,c.height=I.displayHeight):(c.width=I.width,c.height=I.height),c}this.allocateTextureUnit=Z,this.resetTextureUnits=N,this.getTextureUnits=U,this.setTextureUnits=F,this.setTexture2D=V,this.setTexture2DArray=$,this.setTexture3D=j,this.setTextureCube=te,this.rebindTextures=li,this.setupRenderTarget=ci,this.updateRenderTargetMipmap=X,this.updateMultisampleRenderTarget=Vt,this.setupDepthRenderbuffer=Wn,this.setupFrameBufferTexture=zt,this.useMultisampledRTT=xe,this.dispose=O}function z_(i,e){function t(n,s=ms){let r,o=at.getTransfer(s);if(n===Vn)return i.UNSIGNED_BYTE;if(n===Gl)return i.UNSIGNED_SHORT_4_4_4_4;if(n===Hl)return i.UNSIGNED_SHORT_5_5_5_1;if(n===lu)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===cu)return i.UNSIGNED_INT_10F_11F_11F_REV;if(n===ou)return i.BYTE;if(n===au)return i.SHORT;if(n===Xr)return i.UNSIGNED_SHORT;if(n===Vl)return i.INT;if(n===mi)return i.UNSIGNED_INT;if(n===Tn)return i.FLOAT;if(n===Ei)return i.HALF_FLOAT;if(n===hu)return i.ALPHA;if(n===uu)return i.RGB;if(n===qt)return i.RGBA;if(n===Vi)return i.DEPTH_COMPONENT;if(n===qi)return i.DEPTH_STENCIL;if(n===du)return i.RED;if(n===Xo)return i.RED_INTEGER;if(n===Fs)return i.RG;if(n===Wl)return i.RG_INTEGER;if(n===Xl)return i.RGBA_INTEGER;if(n===qo||n===Yo||n===$o||n===Zo)if(o===St)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===qo)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Yo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===$o)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Zo)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===qo)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Yo)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===$o)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Zo)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===ql||n===Yl||n===$l||n===Zl)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===ql)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===Yl)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===$l)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===Zl)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===Jl||n===Kl||n===jl||n===Ql||n===ec||n===Jo||n===tc)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===Jl||n===Kl)return o===St?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===jl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(n===Ql)return r.COMPRESSED_R11_EAC;if(n===ec)return r.COMPRESSED_SIGNED_R11_EAC;if(n===Jo)return r.COMPRESSED_RG11_EAC;if(n===tc)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===nc||n===ic||n===sc||n===rc||n===oc||n===ac||n===lc||n===cc||n===hc||n===uc||n===dc||n===fc||n===pc||n===mc)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===nc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===ic)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===sc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===rc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===oc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===ac)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===lc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===cc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===hc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===uc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===dc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===fc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===pc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===mc)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===gc||n===xc||n===vc)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===gc)return o===St?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===xc)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===vc)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===_c||n===yc||n===Ko||n===bc)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===_c)return r.COMPRESSED_RED_RGTC1_EXT;if(n===yc)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Ko)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===bc)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===ar?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:t}}var V_=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,G_=`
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

}`,Ou=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new Io(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Et({vertexShader:V_,fragmentShader:G_,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Yt(new ds(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Bu=class extends Gi{constructor(e,t){super();let n=this,s=null,r=1,o=null,a="local-floor",l=1,c=null,h=null,p=null,d=null,f=null,g=null,x=typeof XRWebGLBinding<"u",u=new Ou,m={},_=t.getContextAttributes(),M=null,y=null,S=[],b=[],v=new Ve,w=null,C=null,A=new xn;A.viewport=new dt;let R=new xn;R.viewport=new dt;let L=[A,R],P=new Ol,D=null,O=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(H){let V=S[H];return V===void 0&&(V=new kr,S[H]=V),V.getTargetRaySpace()},this.getControllerGrip=function(H){let V=S[H];return V===void 0&&(V=new kr,S[H]=V),V.getGripSpace()},this.getHand=function(H){let V=S[H];return V===void 0&&(V=new kr,S[H]=V),V.getHandSpace()};function W(H){let V=b.indexOf(H.inputSource);if(V===-1)return;let $=S[V];$!==void 0&&($.update(H.inputSource,H.frame,c||o),$.dispatchEvent({type:H.type,data:H.inputSource}))}function k(){s.removeEventListener("select",W),s.removeEventListener("selectstart",W),s.removeEventListener("selectend",W),s.removeEventListener("squeeze",W),s.removeEventListener("squeezestart",W),s.removeEventListener("squeezeend",W),s.removeEventListener("end",k),s.removeEventListener("inputsourceschange",q);for(let H=0;H<S.length;H++){let V=b[H];V!==null&&(b[H]=null,S[H].disconnect(V))}D=null,O=null,u.reset();for(let H in m)delete m[H];if(e.setRenderTarget(M),f=null,d=null,p=null,s=null,y=null,Z.stop(),n.isPresenting=!1,e.setPixelRatio(w),e.setSize(v.width,v.height,!1),C!==null){let H=C.camera;H.fov=C.fov,H.zoom=C.zoom,H.updateProjectionMatrix(),C=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(H){r=H,n.isPresenting===!0&&Ye("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(H){a=H,n.isPresenting===!0&&Ye("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(H){c=H},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return p===null&&x&&(p=new XRWebGLBinding(s,t)),p},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(H){if(s=H,s!==null){if(M=e.getRenderTarget(),s.addEventListener("select",W),s.addEventListener("selectstart",W),s.addEventListener("selectend",W),s.addEventListener("squeeze",W),s.addEventListener("squeezestart",W),s.addEventListener("squeezeend",W),s.addEventListener("end",k),s.addEventListener("inputsourceschange",q),_.xrCompatible!==!0&&await t.makeXRCompatible(),w=e.getPixelRatio(),e.getSize(v),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let $=null,j=null,te=null;_.depth&&(te=_.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,$=_.stencil?qi:Vi,j=_.stencil?ar:mi);let de={colorFormat:t.RGBA8,depthFormat:te,scaleFactor:r};p=this.getBinding(),d=p.createProjectionLayer(de),s.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),y=new $n(d.textureWidth,d.textureHeight,{format:qt,type:Vn,depthTexture:new us(d.textureWidth,d.textureHeight,j,void 0,void 0,void 0,void 0,void 0,void 0,$),stencilBuffer:_.stencil,colorSpace:e.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let $={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(s,t,$),s.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),y=new $n(f.framebufferWidth,f.framebufferHeight,{format:qt,type:Vn,colorSpace:e.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}y.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await s.requestReferenceSpace(a),Z.setContext(s),Z.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return u.getDepthTexture()};function q(H){for(let V=0;V<H.removed.length;V++){let $=H.removed[V],j=b.indexOf($);j>=0&&(b[j]=null,S[j].disconnect($))}for(let V=0;V<H.added.length;V++){let $=H.added[V],j=b.indexOf($);if(j===-1){for(let de=0;de<S.length;de++)if(de>=b.length){b.push($),j=de;break}else if(b[de]===null){b[de]=$,j=de;break}if(j===-1)break}let te=S[j];te&&te.connect($)}}function z(H,V){V===null?H.matrixWorld.copy(H.matrix):H.matrixWorld.multiplyMatrices(V.matrixWorld,H.matrix),H.matrixWorldInverse.copy(H.matrixWorld).invert()}this.updateCamera=function(H){if(s===null)return;let V=H.near,$=H.far;u.texture!==null&&(u.depthNear>0&&(V=u.depthNear),u.depthFar>0&&($=u.depthFar)),P.near=R.near=A.near=V,P.far=R.far=A.far=$,(D!==P.near||O!==P.far)&&(s.updateRenderState({depthNear:P.near,depthFar:P.far}),D=P.near,O=P.far),P.layers.mask=H.layers.mask|6,A.layers.mask=P.layers.mask&-5,R.layers.mask=P.layers.mask&-3;let j=H.parent,te=P.cameras;z(P,j);for(let de=0;de<te.length;de++)z(te[de],j);P.projectionMatrix.copy(A.projectionMatrix),P.projectionMatrixInverse.copy(A.projectionMatrixInverse),C===null&&H.isPerspectiveCamera&&(C={camera:H,fov:H.fov,zoom:H.zoom}),N(H,P,j)};function N(H,V,$){$===null?H.matrix.copy(V.matrixWorld):(H.matrix.copy($.matrixWorld),H.matrix.invert(),H.matrix.multiply(V.matrixWorld)),H.matrix.decompose(H.position,H.quaternion,H.scale),H.updateMatrixWorld(!0),H.projectionMatrix.copy(V.projectionMatrix),H.projectionMatrixInverse.copy(V.projectionMatrixInverse),H.isPerspectiveCamera&&(H.fov=xl*2*Math.atan(1/H.projectionMatrix.elements[5]),H.zoom=1)}this.getCamera=function(){return P},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(H){l=H,d!==null&&(d.fixedFoveation=H),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=H)},this.hasDepthSensing=function(){return u.texture!==null},this.getDepthSensingMesh=function(){return u.getMesh(P)},this.getCameraTexture=function(H){return m[H]};let U=null;function F(H,V){if(h=V.getViewerPose(c||o),g=V,h!==null){let $=h.views;f!==null&&(e.setRenderTargetFramebuffer(y,f.framebuffer),e.setRenderTarget(y));let j=!1;$.length!==P.cameras.length&&(P.cameras.length=0,j=!0);for(let Ne=0;Ne<$.length;Ne++){let st=$[Ne],mt=null;if(f!==null)mt=f.getViewport(st);else{let rn=p.getViewSubImage(d,st);mt=rn.viewport,Ne===0&&(e.setRenderTargetTextures(y,rn.colorTexture,rn.depthStencilTexture),e.setRenderTarget(y))}let rt=L[Ne];rt===void 0&&(rt=new xn,rt.layers.enable(Ne),rt.viewport=new dt,L[Ne]=rt),rt.matrix.fromArray(st.transform.matrix),rt.matrix.decompose(rt.position,rt.quaternion,rt.scale),rt.projectionMatrix.fromArray(st.projectionMatrix),rt.projectionMatrixInverse.copy(rt.projectionMatrix).invert(),rt.viewport.set(mt.x,mt.y,mt.width,mt.height),Ne===0&&(P.matrix.copy(rt.matrix),P.matrix.decompose(P.position,P.quaternion,P.scale)),j===!0&&P.cameras.push(rt)}let te=s.enabledFeatures;if(te&&te.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&x){p=n.getBinding();let Ne=p.getDepthInformation($[0]);Ne&&Ne.isValid&&Ne.texture&&u.init(Ne,s.renderState)}if(te&&te.includes("camera-access")&&x){e.state.unbindTexture(),p=n.getBinding();for(let Ne=0;Ne<$.length;Ne++){let st=$[Ne].camera;if(st){let mt=m[st];mt||(mt=new Io,m[st]=mt);let rt=p.getCameraImage(st);mt.sourceTexture=rt}}}}for(let $=0;$<S.length;$++){let j=b[$],te=S[$];j!==null&&te!==void 0&&te.update(j,V,c||o)}U&&U(H,V),V.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:V}),g=null}let Z=new _0;Z.setAnimationLoop(F),this.setAnimationLoop=function(H){U=H},this.dispose=function(){}}},H_=new Mt,R0=new Ze;R0.set(-1,0,0,0,1,0,0,0,1);function W_(i,e){function t(u,m){u.matrixAutoUpdate===!0&&u.updateMatrix(),m.value.copy(u.matrix)}function n(u,m){m.color.getRGB(u.fogColor.value,_u(i)),m.isFog?(u.fogNear.value=m.near,u.fogFar.value=m.far):m.isFogExp2&&(u.fogDensity.value=m.density)}function s(u,m,_,M,y){m.isNodeMaterial?m.uniformsNeedUpdate=!1:m.isMeshBasicMaterial?r(u,m):m.isMeshLambertMaterial?(r(u,m),m.envMap&&(u.envMapIntensity.value=m.envMapIntensity)):m.isMeshToonMaterial?(r(u,m),p(u,m)):m.isMeshPhongMaterial?(r(u,m),h(u,m),m.envMap&&(u.envMapIntensity.value=m.envMapIntensity)):m.isMeshStandardMaterial?(r(u,m),d(u,m),m.isMeshPhysicalMaterial&&f(u,m,y)):m.isMeshMatcapMaterial?(r(u,m),g(u,m)):m.isMeshDepthMaterial?r(u,m):m.isMeshDistanceMaterial?(r(u,m),x(u,m)):m.isMeshNormalMaterial?r(u,m):m.isLineBasicMaterial?(o(u,m),m.isLineDashedMaterial&&a(u,m)):m.isPointsMaterial?l(u,m,_,M):m.isSpriteMaterial?c(u,m):m.isShadowMaterial?(u.color.value.copy(m.color),u.opacity.value=m.opacity):m.isShaderMaterial&&(m.uniformsNeedUpdate=!1)}function r(u,m){u.opacity.value=m.opacity,m.color&&u.diffuse.value.copy(m.color),m.emissive&&u.emissive.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity),m.map&&(u.map.value=m.map,t(m.map,u.mapTransform)),m.alphaMap&&(u.alphaMap.value=m.alphaMap,t(m.alphaMap,u.alphaMapTransform)),m.bumpMap&&(u.bumpMap.value=m.bumpMap,t(m.bumpMap,u.bumpMapTransform),u.bumpScale.value=m.bumpScale,m.side===On&&(u.bumpScale.value*=-1)),m.normalMap&&(u.normalMap.value=m.normalMap,t(m.normalMap,u.normalMapTransform),u.normalScale.value.copy(m.normalScale),m.side===On&&u.normalScale.value.negate()),m.displacementMap&&(u.displacementMap.value=m.displacementMap,t(m.displacementMap,u.displacementMapTransform),u.displacementScale.value=m.displacementScale,u.displacementBias.value=m.displacementBias),m.emissiveMap&&(u.emissiveMap.value=m.emissiveMap,t(m.emissiveMap,u.emissiveMapTransform)),m.specularMap&&(u.specularMap.value=m.specularMap,t(m.specularMap,u.specularMapTransform)),m.alphaTest>0&&(u.alphaTest.value=m.alphaTest);let _=e.get(m),M=_.envMap,y=_.envMapRotation;M&&(u.envMap.value=M,u.envMapRotation.value.setFromMatrix4(H_.makeRotationFromEuler(y)).transpose(),M.isCubeTexture&&M.isRenderTargetTexture===!1&&u.envMapRotation.value.premultiply(R0),u.reflectivity.value=m.reflectivity,u.ior.value=m.ior,u.refractionRatio.value=m.refractionRatio),m.lightMap&&(u.lightMap.value=m.lightMap,u.lightMapIntensity.value=m.lightMapIntensity,t(m.lightMap,u.lightMapTransform)),m.aoMap&&(u.aoMap.value=m.aoMap,u.aoMapIntensity.value=m.aoMapIntensity,t(m.aoMap,u.aoMapTransform))}function o(u,m){u.diffuse.value.copy(m.color),u.opacity.value=m.opacity,m.map&&(u.map.value=m.map,t(m.map,u.mapTransform))}function a(u,m){u.dashSize.value=m.dashSize,u.totalSize.value=m.dashSize+m.gapSize,u.scale.value=m.scale}function l(u,m,_,M){u.diffuse.value.copy(m.color),u.opacity.value=m.opacity,u.size.value=m.size*_,u.scale.value=M*.5,m.map&&(u.map.value=m.map,t(m.map,u.uvTransform)),m.alphaMap&&(u.alphaMap.value=m.alphaMap,t(m.alphaMap,u.alphaMapTransform)),m.alphaTest>0&&(u.alphaTest.value=m.alphaTest)}function c(u,m){u.diffuse.value.copy(m.color),u.opacity.value=m.opacity,u.rotation.value=m.rotation,m.map&&(u.map.value=m.map,t(m.map,u.mapTransform)),m.alphaMap&&(u.alphaMap.value=m.alphaMap,t(m.alphaMap,u.alphaMapTransform)),m.alphaTest>0&&(u.alphaTest.value=m.alphaTest)}function h(u,m){u.specular.value.copy(m.specular),u.shininess.value=Math.max(m.shininess,1e-4)}function p(u,m){m.gradientMap&&(u.gradientMap.value=m.gradientMap)}function d(u,m){u.metalness.value=m.metalness,m.metalnessMap&&(u.metalnessMap.value=m.metalnessMap,t(m.metalnessMap,u.metalnessMapTransform)),u.roughness.value=m.roughness,m.roughnessMap&&(u.roughnessMap.value=m.roughnessMap,t(m.roughnessMap,u.roughnessMapTransform)),m.envMap&&(u.envMapIntensity.value=m.envMapIntensity)}function f(u,m,_){u.ior.value=m.ior,m.diffuseRoughness>0&&(u.diffuseRoughness.value=m.diffuseRoughness,m.diffuseRoughnessMap&&(u.diffuseRoughnessMap.value=m.diffuseRoughnessMap,t(m.diffuseRoughnessMap,u.diffuseRoughnessMapTransform))),m.sheen>0&&(u.sheenColor.value.copy(m.sheenColor).multiplyScalar(m.sheen),u.sheenRoughness.value=m.sheenRoughness,m.sheenColorMap&&(u.sheenColorMap.value=m.sheenColorMap,t(m.sheenColorMap,u.sheenColorMapTransform)),m.sheenRoughnessMap&&(u.sheenRoughnessMap.value=m.sheenRoughnessMap,t(m.sheenRoughnessMap,u.sheenRoughnessMapTransform))),m.clearcoat>0&&(u.clearcoat.value=m.clearcoat,u.clearcoatRoughness.value=m.clearcoatRoughness,m.clearcoatMap&&(u.clearcoatMap.value=m.clearcoatMap,t(m.clearcoatMap,u.clearcoatMapTransform)),m.clearcoatRoughnessMap&&(u.clearcoatRoughnessMap.value=m.clearcoatRoughnessMap,t(m.clearcoatRoughnessMap,u.clearcoatRoughnessMapTransform)),m.clearcoatNormalMap&&(u.clearcoatNormalMap.value=m.clearcoatNormalMap,t(m.clearcoatNormalMap,u.clearcoatNormalMapTransform),u.clearcoatNormalScale.value.copy(m.clearcoatNormalScale),m.side===On&&u.clearcoatNormalScale.value.negate())),m.dispersion>0&&(u.dispersion.value=m.dispersion),m.retroreflectivity>0&&(u.retroreflectivity.value=m.retroreflectivity),m.iridescence>0&&(u.iridescence.value=m.iridescence,u.iridescenceIOR.value=m.iridescenceIOR,u.iridescenceThicknessMinimum.value=m.iridescenceThicknessMinimum,u.iridescenceThicknessMaximum.value=m.iridescenceThicknessMaximum,m.iridescenceMap&&(u.iridescenceMap.value=m.iridescenceMap,t(m.iridescenceMap,u.iridescenceMapTransform)),m.iridescenceThicknessMap&&(u.iridescenceThicknessMap.value=m.iridescenceThicknessMap,t(m.iridescenceThicknessMap,u.iridescenceThicknessMapTransform))),m.transmission>0&&(u.transmission.value=m.transmission,u.transmissionSamplerMap.value=_.texture,u.transmissionSamplerSize.value.set(_.width,_.height),m.transmissionMap&&(u.transmissionMap.value=m.transmissionMap,t(m.transmissionMap,u.transmissionMapTransform)),u.thickness.value=m.thickness,m.thicknessMap&&(u.thicknessMap.value=m.thicknessMap,t(m.thicknessMap,u.thicknessMapTransform)),u.attenuationDistance.value=m.attenuationDistance,u.attenuationColor.value.copy(m.attenuationColor)),m.anisotropy>0&&(u.anisotropyVector.value.set(m.anisotropy*Math.cos(m.anisotropyRotation),m.anisotropy*Math.sin(m.anisotropyRotation)),m.anisotropyMap&&(u.anisotropyMap.value=m.anisotropyMap,t(m.anisotropyMap,u.anisotropyMapTransform))),u.specularIntensity.value=m.specularIntensity,u.specularColor.value.copy(m.specularColor),m.specularColorMap&&(u.specularColorMap.value=m.specularColorMap,t(m.specularColorMap,u.specularColorMapTransform)),m.specularIntensityMap&&(u.specularIntensityMap.value=m.specularIntensityMap,t(m.specularIntensityMap,u.specularIntensityMapTransform))}function g(u,m){m.matcap&&(u.matcap.value=m.matcap)}function x(u,m){let _=e.get(m).light;u.referencePosition.value.setFromMatrixPosition(_.matrixWorld),u.nearDistance.value=_.shadow.camera.near,u.farDistance.value=_.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function X_(i,e,t,n){let s={},r={};function o(_,M){let y=M.program;n.uniformBlockBinding(_,y,s[_.id])}function a(_,M){let y=s[_.id];y===void 0&&(g(_),y=l(_),s[_.id]=y,_.addEventListener("dispose",u));let S=M.program;n.updateUBOMapping(_,S);let b=e.render.frame;r[_.id]!==b&&(c(_),r[_.id]=b)}function l(_){let M=i.createBuffer(),y=_.__size,S=_.usage;return i.bindBuffer(i.UNIFORM_BUFFER,M),i.bufferData(i.UNIFORM_BUFFER,y,S),i.bindBuffer(i.UNIFORM_BUFFER,null),M}function c(_){let M=s[_.id],y=_.uniforms,S=_.__cache;i.bindBuffer(i.UNIFORM_BUFFER,M);for(let b=0,v=y.length;b<v;b++){let w=y[b];if(Array.isArray(w))for(let C=0,A=w.length;C<A;C++)h(w[C],b,C,S);else h(w,b,0,S)}i.bindBuffer(i.UNIFORM_BUFFER,null)}function h(_,M,y,S){if(d(_,M,y,S)===!0){let b=_.__offset,v=_.value;if(Array.isArray(v)){let w=0;for(let C=0;C<v.length;C++){let A=v[C],R=x(A,!0);p(A,_.__data,w),w+=R.storage/Float32Array.BYTES_PER_ELEMENT}}else p(v,_.__data,0);i.bufferSubData(i.UNIFORM_BUFFER,b,_.__data)}}function p(_,M,y){typeof _=="number"||typeof _=="boolean"?M[y]=_:_.isMatrix3?(M[y]=_.elements[0],M[y+1]=_.elements[1],M[y+2]=_.elements[2],M[y+3]=0,M[y+4]=_.elements[3],M[y+5]=_.elements[4],M[y+6]=_.elements[5],M[y+7]=0,M[y+8]=_.elements[6],M[y+9]=_.elements[7],M[y+10]=_.elements[8],M[y+11]=0):ArrayBuffer.isView(_)?M.set(_.subarray(0,M.length-y),y):_.toArray(M,y)}function d(_,M,y,S){let b=_.value,v=M+"_"+y;if(Array.isArray(b)){S[v]===void 0&&(S[v]=[]);let w=S[v],C=!1;for(let A=0;A<b.length;A++)f(b[A],w,A)===!0&&(C=!0);return C}return f(b,S,v)}function f(_,M,y){if(M[y]===void 0)return typeof _=="number"||typeof _=="boolean"?M[y]=_:ArrayBuffer.isView(_)?M[y]=_.slice():M[y]=_.clone(),!0;{let S=M[y];if(typeof _=="number"||typeof _=="boolean"){if(S!==_)return M[y]=_,!0}else{if(ArrayBuffer.isView(_))return!0;if(S.equals(_)===!1)return S.copy(_),!0}}return!1}function g(_){let M=_.uniforms,y=0,S=16;for(let v=0,w=M.length;v<w;v++){let C=Array.isArray(M[v])?M[v]:[M[v]];for(let A=0,R=C.length;A<R;A++){let L=C[A],P=Array.isArray(L.value)?L.value:[L.value],D=Array.isArray(M[v])||Array.isArray(L.value),O=y;for(let k=0,q=P.length;k<q;k++){let z=P[k],N=x(z,D),U=y%S,F=U%N.boundary,Z=U+F;y+=F,Z!==0&&S-Z<N.storage&&(y+=S-Z),k===0&&(O=y),y+=N.storage}let W=L.type==="int"?Int32Array:L.type==="uint"?Uint32Array:Float32Array;L.__data=new W((y-O)/Float32Array.BYTES_PER_ELEMENT),L.__offset=O}}let b=y%S;return b>0&&(y+=S-b),_.__size=y,_.__cache={},this}function x(_,M){let y={boundary:0,storage:0};return typeof _=="number"||typeof _=="boolean"?(y.boundary=4,y.storage=4):_.isVector2?(y.boundary=8,y.storage=8):_.isVector3||_.isColor?(y.boundary=16,y.storage=12):_.isVector4?(y.boundary=16,y.storage=16):_.isMatrix3?(y.boundary=16,y.storage=48):_.isMatrix4?(y.boundary=16,y.storage=64):_.isTexture?Ye("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(_)?(y.boundary=16,y.storage=_.byteLength):Ye("WebGLRenderer: Unsupported uniform value type.",_),M===!0&&(y.boundary=16,y.storage=Math.ceil(y.storage/16)*16),y}function u(_){let M=_.target;M.removeEventListener("dispose",u),i.deleteBuffer(s[M.id]),delete s[M.id],delete r[M.id]}function m(){for(let _ in s)i.deleteBuffer(s[_]);s={},r={}}return{bind:o,update:a,dispose:m}}var q_=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Yi=null;function Y_(){return Yi===null&&(Yi=new Fn(q_,16,16,Fs,Ei),Yi.name="DFG_LUT",Yi.minFilter=Bt,Yi.magFilter=Bt,Yi.wrapS=Bi,Yi.wrapT=Bi,Yi.generateMipmaps=!1,Yi.needsUpdate=!0),Yi}var na=class{constructor(e={}){let{canvas:t=Wf(),context:n=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:p=!1,reversedDepthBuffer:d=!1,outputBufferType:f=Vn}=e;this.isWebGLRenderer=!0;let g;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");g=n.getContextAttributes().alpha}else g=o;let x=f,u=new Set([Xl,Wl,Xo]),m=new Set([Vn,mi,Xr,ar,Gl,Hl]),_=new Uint32Array(4),M=new Int32Array(4),y={textures:[],min:[],max:[],resolution:[],intensity:[]},S=null,b=null,v=[],w=[],C=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Xi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let A=this,R=!1,L=null,P=null,D=null,O=null;this._outputColorSpace=Dn;let W=0,k=0,q=null,z=-1,N=null,U=new dt,F=new dt,Z=null,H=new je(0),V=0,$=t.width,j=t.height,te=1,de=null,Be=null,Ne=new dt(0,0,$,j),st=new dt(0,0,$,j),mt=!1,rt=new hs,rn=new To,jt=!1,ai=!1,zt=new Mt,vi=new Y,gn=new dt,Wn={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},li=!1;function ci(){return q===null?te:1}let X=n;function hi(E,G){return t.getContext(E,G)}let Vt,Gt,xe,ln,He,Je,I,T,J,le,oe,pe,ve,se,re,me,Ee,B,ie,ce,fe,be,Se;try{let E={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:p};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"188"}`),t.addEventListener("webglcontextlost",Ke,!1),t.addEventListener("webglcontextrestored",De,!1),t.addEventListener("webglcontextcreationerror",we,!1),X===null){let G="webgl2";if(X=hi(G,E),X===null)throw hi(G)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}We()}catch(E){throw t.removeEventListener("webglcontextlost",Ke,!1),t.removeEventListener("webglcontextrestored",De,!1),t.removeEventListener("webglcontextcreationerror",we,!1),Xe("WebGLRenderer: "+E.message),E}function We(){Vt=new sv(X),Vt.init(),fe=new z_(X,Vt),Gt=new Yx(X,Vt,e,fe),xe=new B_(X,Vt),Gt.reversedDepthBuffer&&d&&xe.buffers.depth.setReversed(!0),P=X.createFramebuffer(),D=X.createFramebuffer(),O=X.createFramebuffer(),ln=new av(X),He=new w_,Je=new k_(X,Vt,xe,He,Gt,fe,ln),I=new iv(A),T=new og(X),be=new Xx(X,T),J=new rv(X,T,ln,be),le=new cv(X,J,T,be,ln),B=new lv(X,Gt,Je),re=new $x(He),oe=new S_(A,I,Vt,Gt,be,re),pe=new W_(A,He),ve=new T_,se=new L_(Vt),Ee=new Wx(A,I,xe,le,g,l),me=new O_(A,le,Gt),Se=new X_(X,ln,Gt,xe),ie=new qx(X,Vt,ln),ce=new ov(X,Vt,ln),ln.programs=oe.programs,A.capabilities=Gt,A.extensions=Vt,A.properties=He,A.renderLists=ve,A.shadowMap=me,A.state=xe,A.info=ln}x!==Vn&&(C=new uv(x,t.width,t.height,a,s,r));let he=new Bu(A,X);this.xr=he,this.getContext=function(){return X},this.getContextAttributes=function(){return X.getContextAttributes()},this.forceContextLoss=function(){let E=Vt.get("WEBGL_lose_context");E&&E.loseContext()},this.forceContextRestore=function(){let E=Vt.get("WEBGL_lose_context");E&&E.restoreContext()},this.getPixelRatio=function(){return te},this.setPixelRatio=function(E){E===void 0||E===te||(te=E,this.setSize($,j,!1))},this.getSize=function(E){return E.set($,j)},this.setSize=function(E,G,ee=!0){if(he.isPresenting){Ye("WebGLRenderer: Can't change size while VR device is presenting.");return}$=E,j=G,t.width=Math.floor(E*te),t.height=Math.floor(G*te),ee===!0&&(t.style.width=E+"px",t.style.height=G+"px"),C!==null&&C.setSize(t.width,t.height),this.setViewport(0,0,E,G)},this.getDrawingBufferSize=function(E){return E.set($*te,j*te).floor()},this.setDrawingBufferSize=function(E,G,ee){$=E,j=G,te=ee,t.width=Math.floor(E*ee),t.height=Math.floor(G*ee),C!==null&&C.setSize(t.width,t.height),this.setViewport(0,0,E,G)},this.setEffects=function(E){if(x===Vn){Xe("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(E){for(let G=0;G<E.length;G++)if(E[G].isOutputPass===!0){Ye("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}C.setEffects(E||[])},this.getCurrentViewport=function(E){return E.copy(U)},this.getViewport=function(E){return E.copy(Ne)},this.setViewport=function(E,G,ee,K){E.isVector4?Ne.set(E.x,E.y,E.z,E.w):Ne.set(E,G,ee,K),xe.viewport(U.copy(Ne).multiplyScalar(ci()).round())},this.getScissor=function(E){return E.copy(st)},this.setScissor=function(E,G,ee,K){E.isVector4?st.set(E.x,E.y,E.z,E.w):st.set(E,G,ee,K),xe.scissor(F.copy(st).multiplyScalar(ci()).round())},this.getScissorTest=function(){return mt},this.setScissorTest=function(E){xe.setScissorTest(mt=E)},this.setOpaqueSort=function(E){de=E},this.setTransparentSort=function(E){Be=E},this.getClearColor=function(E){return E.copy(Ee.getClearColor())},this.setClearColor=function(){Ee.setClearColor(...arguments)},this.getClearAlpha=function(){return Ee.getClearAlpha()},this.setClearAlpha=function(){Ee.setClearAlpha(...arguments)},this.clear=function(E=!0,G=!0,ee=!0){let K=0;if(E){let Q=!1;if(q!==null){let _e=q.texture.format;Q=u.has(_e)}if(Q){let _e=q.texture.type,Ce=m.has(_e),ye=Ee.getClearColor(),Te=Ee.getClearAlpha(),Fe=ye.r,qe=ye.g,ut=ye.b;Ce?(_[0]=Fe,_[1]=qe,_[2]=ut,_[3]=Te,X.clearBufferuiv(X.COLOR,0,_)):(M[0]=Fe,M[1]=qe,M[2]=ut,M[3]=Te,X.clearBufferiv(X.COLOR,0,M))}else K|=X.COLOR_BUFFER_BIT}G&&(K|=X.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),ee&&(K|=X.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),K!==0&&X.clear(K)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(E){E.setRenderer(this),L=E},this.dispose=function(){t.removeEventListener("webglcontextlost",Ke,!1),t.removeEventListener("webglcontextrestored",De,!1),t.removeEventListener("webglcontextcreationerror",we,!1),C!==null&&C.dispose(),Ee.dispose(),ve.dispose(),se.dispose(),Je.dispose(),He.dispose(),I.dispose(),le.dispose(),J.dispose(),be.dispose(),Se.dispose(),oe.dispose(),he.dispose(),he.removeEventListener("sessionstart",ud),he.removeEventListener("sessionend",dd),Xs.stop()};function Ke(E){E.preventDefault(),xu("WebGLRenderer: Context Lost."),R=!0}function De(){xu("WebGLRenderer: Context Restored."),R=!1;let E=ln.autoReset,G=me.enabled,ee=me.autoUpdate,K=me.needsUpdate,Q=me.type;We(),ln.autoReset=E,me.enabled=G,me.autoUpdate=ee,me.needsUpdate=K,me.type=Q}function we(E){Xe("WebGLRenderer: A WebGL context could not be created. Reason: ",E.statusMessage)}function tt(E){let G=E.target;G.removeEventListener("dispose",tt),on(G)}function on(E){_i(E),He.remove(E)}function _i(E){let G=He.get(E).programs;G!==void 0&&(G.forEach(function(ee){oe.releaseProgram(ee)}),(E.isShaderMaterial||E.isNodeMaterial)&&oe.releaseShaderCache(E))}this.renderBufferDirect=function(E,G,ee,K,Q,_e){G===null&&(G=Wn);let Ce=Q.isMesh&&Q.matrixWorld.determinantAffine()<0,ye=Vp(E,G,ee,K,Q);xe.setMaterial(K,Ce);let Te=ee.index,Fe=1;if(K.wireframe===!0){if(Te=J.getWireframeAttribute(ee),Te===void 0)return;Fe=2}let qe=ee.drawRange,ut=ee.attributes.position,Le=qe.start*Fe,ot=(qe.start+qe.count)*Fe;_e!==null&&(Le=Math.max(Le,_e.start*Fe),ot=Math.min(ot,(_e.start+_e.count)*Fe)),Te!==null?(Le=Math.max(Le,0),ot=Math.min(ot,Te.count)):ut!=null&&(Le=Math.max(Le,0),ot=Math.min(ot,ut.count));let Qt=ot-Le;if(Qt<0||Qt===1/0)return;be.setup(Q,K,ye,ee,Te);let Rt,Ct=ie;if(Te!==null&&(Rt=T.get(Te),Ct=ce,Ct.setIndex(Rt)),Q.isMesh)K.wireframe===!0?(xe.setLineWidth(K.wireframeLinewidth*ci()),Ct.setMode(X.LINES)):Ct.setMode(X.TRIANGLES);else if(Q.isLine){let bn=K.linewidth;bn===void 0&&(bn=1),xe.setLineWidth(bn*ci()),Q.isLineSegments?Ct.setMode(X.LINES):Q.isLineLoop?Ct.setMode(X.LINE_LOOP):Ct.setMode(X.LINE_STRIP)}else Q.isPoints?Ct.setMode(X.POINTS):Q.isSprite&&Ct.setMode(X.TRIANGLES);if(Q.isBatchedMesh)if(Vt.get("WEBGL_multi_draw"))Ct.renderMultiDraw(Q._multiDrawStarts,Q._multiDrawCounts,Q._multiDrawCount);else{let bn=Q._multiDrawStarts,Re=Q._multiDrawCounts,In=Q._multiDrawCount,bt=Te?T.get(Te).bytesPerElement:1,qs=He.get(K).currentProgram.getUniforms();for(let Mn=0;Mn<In;Mn++)qs.setValue(X,"_gl_DrawID",Mn),Ct.render(bn[Mn]/bt,Re[Mn])}else if(Q.isInstancedMesh)Ct.renderInstances(Le,Qt,Q.count);else if(ee.isInstancedBufferGeometry){let bn=ee._maxInstanceCount!==void 0?ee._maxInstanceCount:1/0,Re=Math.min(ee.instanceCount,bn);Ct.renderInstances(Le,Qt,Re)}else Ct.render(Le,Qt)};function hd(E,G,ee,K){L!==null&&E.isNodeMaterial&&L.setObject(K,E),jt===!0&&re.setState(E,ee,!1),E.transparent===!0&&E.side===_n&&E.forceSinglePass===!1?(E.side=On,E.needsUpdate=!0,ho(E,G,K),E.side=vn,E.needsUpdate=!0,ho(E,G,K),E.side=_n):ho(E,G,K)}this.compile=function(E,G,ee=null){ee===null&&(ee=E),L!==null&&L.renderStart(E,G,ee),b=se.get(ee),b.init(G),w.push(b),ee.traverseVisible(function(Q){Q.isLight&&Q.layers.test(G.layers)&&(b.pushLight(Q),Q.castShadow&&b.pushShadow(Q))}),E!==ee&&E.traverseVisible(function(Q){Q.isLight&&Q.layers.test(G.layers)&&(b.pushLight(Q),Q.castShadow&&b.pushShadow(Q))}),b.setupLights(),L!==null&&L.updateLights(b.state.lightsArray),ai=this.localClippingEnabled,jt=re.init(this.clippingPlanes,ai),jt===!0&&re.setGlobalState(this.clippingPlanes,G),L!==null&&me.render(b.state.shadowsArray,ee,G);let K=new Set;return E.traverse(function(Q){if(!(Q.isMesh||Q.isPoints||Q.isLine||Q.isSprite))return;let _e=Q.material;if(_e)if(Array.isArray(_e))for(let Ce=0;Ce<_e.length;Ce++){let ye=_e[Ce];hd(ye,ee,G,Q),K.add(ye)}else hd(_e,ee,G,Q),K.add(_e)}),b=w.pop(),L!==null&&L.renderEnd(),K},this.compileAsync=function(E,G,ee=null){let K=this.compile(E,G,ee);return new Promise(Q=>{function _e(){if(K.forEach(function(Ce){let Te=He.get(Ce).currentProgram;(Te===void 0||Te.isReady())&&K.delete(Ce)}),K.size===0){Q(E);return}setTimeout(_e,10)}Vt.get("KHR_parallel_shader_compile")!==null?_e():setTimeout(_e,10)})};let sh=null;function kp(E){sh&&sh(E)}function ud(){Xs.stop()}function dd(){Xs.start()}let Xs=new _0;Xs.setAnimationLoop(kp),typeof self<"u"&&Xs.setContext(self),this.setAnimationLoop=function(E){sh=E,he.setAnimationLoop(E),E===null?Xs.stop():Xs.start()},he.addEventListener("sessionstart",ud),he.addEventListener("sessionend",dd),this.render=function(E,G){if(G!==void 0&&G.isCamera!==!0){Xe("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(R===!0)return;L!==null&&L.renderStart(E,G);let ee=he.enabled===!0&&he.isPresenting===!0,K=C!==null&&(q===null||ee)&&C.begin(A,q);if(E.matrixWorldAutoUpdate===!0&&E.updateMatrixWorld(),G.parent===null&&G.matrixWorldAutoUpdate===!0&&G.updateMatrixWorld(),he.enabled===!0&&he.isPresenting===!0&&(C===null||C.isCompositing()===!1)&&(he.cameraAutoUpdate===!0&&he.updateCamera(G),G=he.getCamera()),E.isScene===!0&&E.onBeforeRender(A,E,G,q),b=se.get(E,w.length),b.init(G),b.state.textureUnits=Je.getTextureUnits(),w.push(b),zt.multiplyMatrices(G.projectionMatrix,G.matrixWorldInverse),G.isArrayCamera?rn.setFromArrayCamera(G):rt.setFromProjectionMatrix(zt,fi,G.reversedDepth),ai=this.localClippingEnabled,jt=re.init(this.clippingPlanes,ai),S=ve.get(E,v.length),S.init(),v.push(S),this.info.render.frame++,he.enabled===!0&&he.isPresenting===!0){let Ce=A.xr.getDepthSensingMesh();Ce!==null&&rh(Ce,G,-1/0,A.sortObjects)}rh(E,G,0,A.sortObjects),S.finish(),L!==null&&L.updateLights(b.state.lightsArray),A.sortObjects===!0&&S.sort(de,Be),li=he.enabled===!1||he.isPresenting===!1||he.hasDepthSensing()===!1,li&&Ee.addToRenderList(S,E),this.info.autoReset===!0&&this.info.reset(),jt===!0&&re.beginShadows();let Q=b.state.shadowsArray;if(me.render(Q,E,G),jt===!0&&re.endShadows(),(K&&C.hasRenderPass())===!1){let Ce=S.opaque,ye=S.transmissive;if(b.setupLights(),G.isArrayCamera){let Te=G.cameras;if(ye.length>0)for(let Fe=0,qe=Te.length;Fe<qe;Fe++){let ut=Te[Fe];pd(Ce,ye,E,ut)}li&&Ee.render(E);for(let Fe=0,qe=Te.length;Fe<qe;Fe++){let ut=Te[Fe];fd(S,E,ut,ut.viewport)}}else ye.length>0&&pd(Ce,ye,E,G),li&&Ee.render(E),fd(S,E,G)}q!==null&&k===0&&(Je.updateMultisampleRenderTarget(q),Je.updateRenderTargetMipmap(q)),K&&C.end(A),E.isScene===!0&&E.onAfterRender(A,E,G),be.resetDefaultState(),z=-1,N=null,w.pop(),w.length>0?(b=w[w.length-1],Je.setTextureUnits(b.state.textureUnits),jt===!0&&re.setGlobalState(A.clippingPlanes,b.state.camera)):b=null,v.pop(),v.length>0?S=v[v.length-1]:S=null,L!==null&&L.renderEnd()};function rh(E,G,ee,K){if(E.visible===!1)return;if(E.layers.test(G.layers)){if(E.isGroup)ee=E.renderOrder;else if(E.isLOD)E.autoUpdate===!0&&E.update(G);else if(E.isLight)b.pushLight(E),E.castShadow&&b.pushShadow(E);else if(E.isSprite){let Ce=G.isArrayCamera?rn:rt;if(!E.frustumCulled||E.intersectsFrustum(Ce)){K&&gn.setFromMatrixPosition(E.matrixWorld).applyMatrix4(zt);let ye=le.update(E),Te=E.material;Te.visible&&S.push(E,ye,Te,ee,gn.z,null,G)}}else if(E.isMesh||E.isLine||E.isPoints){let Ce=G.isArrayCamera?rn:rt;if(!E.frustumCulled||E.intersectsFrustum(Ce)){let ye=le.update(E),Te=E.material;if(K&&(E.boundingSphere!==void 0?(E.boundingSphere===null&&E.computeBoundingSphere(),gn.copy(E.boundingSphere.center)):(ye.boundingSphere===null&&ye.computeBoundingSphere(),gn.copy(ye.boundingSphere.center)),gn.applyMatrix4(E.matrixWorld).applyMatrix4(zt)),Array.isArray(Te)){let Fe=ye.groups;for(let qe=0,ut=Fe.length;qe<ut;qe++){let Le=Fe[qe],ot=Te[Le.materialIndex];ot&&ot.visible&&S.push(E,ye,ot,ee,gn.z,Le,G)}}else Te.visible&&S.push(E,ye,Te,ee,gn.z,null,G)}}}let _e=E.children;for(let Ce=0,ye=_e.length;Ce<ye;Ce++)rh(_e[Ce],G,ee,K)}function fd(E,G,ee,K){let{opaque:Q,transmissive:_e,transparent:Ce}=E;b.setupLightsView(ee),jt===!0&&re.setGlobalState(A.clippingPlanes,ee),K&&xe.viewport(U.copy(K)),Q.length>0&&ya(Q,G,ee),_e.length>0&&ya(_e,G,ee),Ce.length>0&&ya(Ce,G,ee),xe.buffers.depth.setTest(!0),xe.buffers.depth.setMask(!0),xe.buffers.color.setMask(!0),xe.setPolygonOffset(!1)}function pd(E,G,ee,K){if((ee.isScene===!0?ee.overrideMaterial:null)!==null)return;if(b.state.transmissionRenderTarget[K.id]===void 0){let Le=Vt.has("EXT_color_buffer_half_float")||Vt.has("EXT_color_buffer_float");b.state.transmissionRenderTarget[K.id]=new $n(1,1,{generateMipmaps:!0,type:Le?Ei:Vn,minFilter:Bn,samples:Math.max(4,Gt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:at.workingColorSpace})}let _e=b.state.transmissionRenderTarget[K.id],Ce=K.viewport||U;_e.setSize(Ce.z*A.transmissionResolutionScale,Ce.w*A.transmissionResolutionScale);let ye=A.getRenderTarget(),Te=A.getActiveCubeFace(),Fe=A.getActiveMipmapLevel();A.setRenderTarget(_e),A.getClearColor(H),V=A.getClearAlpha(),V<1&&A.setClearColor(16777215,.5),A.clear(),li&&Ee.render(ee);let qe=A.toneMapping;A.toneMapping=Xi;let ut=K.viewport;if(K.viewport!==void 0&&(K.viewport=void 0),b.setupLightsView(K),jt===!0&&re.setGlobalState(A.clippingPlanes,K),ya(E,ee,K),Je.updateMultisampleRenderTarget(_e),Je.updateRenderTargetMipmap(_e),Vt.has("WEBGL_multisampled_render_to_texture")===!1){let Le=!1;for(let ot=0,Qt=G.length;ot<Qt;ot++){let Rt=G[ot],{object:Ct,geometry:bn,material:Re,group:In}=Rt;if(Re.side===_n&&Ct.layers.test(K.layers)){let bt=Re.side;Re.side=On,Re.needsUpdate=!0,md(Ct,ee,K,bn,Re,In),Re.side=bt,Re.needsUpdate=!0,Le=!0}}Le===!0&&(Je.updateMultisampleRenderTarget(_e),Je.updateRenderTargetMipmap(_e))}A.setRenderTarget(ye,Te,Fe),A.setClearColor(H,V),ut!==void 0&&(K.viewport=ut),A.toneMapping=qe}function ya(E,G,ee){let K=G.isScene===!0?G.overrideMaterial:null;for(let Q=0,_e=E.length;Q<_e;Q++){let Ce=E[Q],{object:ye,geometry:Te,group:Fe}=Ce,qe=Ce.material;qe.allowOverride===!0&&K!==null&&(qe=K),ye.layers.test(ee.layers)&&md(ye,G,ee,Te,qe,Fe)}}function md(E,G,ee,K,Q,_e){L!==null&&Q.isNodeMaterial&&L.setObject(E,Q),E.onBeforeRender(A,G,ee,K,Q,_e),E.modelViewMatrix.multiplyMatrices(ee.matrixWorldInverse,E.matrixWorld),E.normalMatrix.getNormalMatrix(E.modelViewMatrix),Q.onBeforeRender(A,G,ee,K,E,_e),Q.transparent===!0&&Q.side===_n&&Q.forceSinglePass===!1?(Q.side=On,Q.needsUpdate=!0,A.renderBufferDirect(ee,G,K,Q,E,_e),Q.side=vn,Q.needsUpdate=!0,A.renderBufferDirect(ee,G,K,Q,E,_e),Q.side=_n):A.renderBufferDirect(ee,G,K,Q,E,_e),E.onAfterRender(A,G,ee,K,Q,_e)}function gd(E){let G=0;for(let ee of E)ee.texture!==null&&G++;return G}function ho(E,G,ee){G.isScene!==!0&&(G=Wn);let K=He.get(E),Q=b.state.lights,_e=b.state.shadowsArray,Ce=Q.state.version,ye=oe.getParameters(E,Q.state,_e,G,ee,b.state.lightProbeGridArray),Te=oe.getProgramCacheKey(ye),Fe=K.programs;K.environment=E.isMeshStandardMaterial||E.isMeshLambertMaterial||E.isMeshPhongMaterial?G.environment:null,K.fog=G.fog;let qe=E.isMeshStandardMaterial||E.isMeshLambertMaterial&&!E.envMap||E.isMeshPhongMaterial&&!E.envMap;K.envMap=I.get(E.envMap||K.environment,qe),K.envMapRotation=K.environment!==null&&E.envMap===null?G.environmentRotation:E.envMapRotation,Fe===void 0&&(E.addEventListener("dispose",tt),Fe=new Map,K.programs=Fe,K.programVariants=new Map);let ut=Fe.get(Te);if(ut!==void 0){if(K.currentProgram===ut&&K.lightsStateVersion===Ce)return vd(E,ye),ut}else ye.uniforms=oe.getUniforms(E),L!==null&&E.isNodeMaterial&&L.build(E,ee,ye),E.onBeforeCompile(ye,A),ut=oe.acquireProgram(ye,Te),Fe.set(Te,ut),K.uniforms=ye.uniforms;let Le=K.uniforms;return(!E.isShaderMaterial&&!E.isRawShaderMaterial||E.clipping===!0)&&(Le.clippingPlanes=re.uniform),vd(E,ye),K.needsLights=Hp(E),K.lightsStateVersion=Ce,K.needsLights&&(Le.ambientLightColor.value=Q.state.ambient,Le.sunLights.value=Q.state.sun,Le.sunLightShadows.value=Q.state.sunShadow,Le.directionalLights.value=Q.state.directional,Le.directionalLightShadows.value=Q.state.directionalShadow,Le.spotLights.value=Q.state.spot,Le.spotLightShadows.value=Q.state.spotShadow,Le.rectAreaLights.value=Q.state.rectArea,Le.ltc_1.value=Q.state.rectAreaLTC1,Le.ltc_2.value=Q.state.rectAreaLTC2,Le.pointLights.value=Q.state.point,Le.pointLightShadows.value=Q.state.pointShadow,Le.hemisphereLights.value=Q.state.hemi,Le.sunShadowMatrix.value=Q.state.sunShadowMatrix,Le.sunShadowCascade.value=Q.state.sunShadowCascade,Le.directionalShadowMatrix.value=Q.state.directionalShadowMatrix,Le.spotLightMatrix.value=Q.state.spotLightMatrix,Le.spotLightMap.value=Q.state.spotLightMap,Le.pointShadowMatrix.value=Q.state.pointShadowMatrix),K.numLightProbeGrids=gd(b.state.lightProbeGridArray),K.currentProgram=ut,K.uniformsList=null,ut}function zp(E,G,ee,K,Q){let _e=He.get(E),Ce=_e.currentProgram.id+","+K+","+Q,ye=_e.programVariants.get(Ce);return ye===void 0?(ye=ho(E,G,ee),_e.programVariants.set(Ce,ye)):(_e.currentProgram=ye,_e.uniformsList=null,_e.outputColorSpace=K,_e.toneMapping=Q),ye}function xd(E){if(E.uniformsList===null){let G=E.currentProgram.getUniforms();E.uniformsList=qr.seqWithValue(G.seq,E.uniforms)}return E.uniformsList}function vd(E,G){let ee=He.get(E);ee.outputColorSpace=G.outputColorSpace,ee.batching=G.batching,ee.batchingColor=G.batchingColor,ee.instancing=G.instancing,ee.instancingColor=G.instancingColor,ee.instancingMorph=G.instancingMorph,ee.skinning=G.skinning,ee.morphTargets=G.morphTargets,ee.morphNormals=G.morphNormals,ee.morphColors=G.morphColors,ee.morphTargetsCount=G.morphTargetsCount,ee.numClippingPlanes=G.numClippingPlanes,ee.numIntersection=G.numClipIntersection,ee.vertexAlphas=G.vertexAlphas,ee.vertexTangents=G.vertexTangents,ee.toneMapping=G.toneMapping}function Vp(E,G,ee,K,Q){G.isScene!==!0&&(G=Wn),Je.resetTextureUnits();let _e=G.fog,Ce=K.isMeshStandardMaterial||K.isMeshLambertMaterial||K.isMeshPhongMaterial?G.environment:null,ye=q===null?A.outputColorSpace:q.isXRRenderTarget===!0?q.texture.colorSpace:at.workingColorSpace,Te=K.isMeshStandardMaterial||K.isMeshLambertMaterial&&!K.envMap||K.isMeshPhongMaterial&&!K.envMap,Fe=I.get(K.envMap||Ce,Te),qe=K.vertexColors===!0&&!!ee.attributes.color&&ee.attributes.color.itemSize===4,ut=!!ee.attributes.tangent&&(!!K.normalMap||K.anisotropy>0),Le=!!ee.morphAttributes.position,ot=!!ee.morphAttributes.normal,Qt=!!ee.morphAttributes.color,Rt=Xi;K.toneMapped&&(q===null||q.isXRRenderTarget===!0)&&(Rt=A.toneMapping);let Ct=ee.morphAttributes.position||ee.morphAttributes.normal||ee.morphAttributes.color,bn=Ct!==void 0?Ct.length:0,Re=He.get(K),In=b.state.lights;if(jt===!0&&(ai===!0||E!==N)){let Ft=E===N&&K.id===z;re.setState(K,E,Ft)}let bt=!1,qs=!1;K.version===Re.__version?Re.needsLights&&Re.lightsStateVersion!==In.state.version||Q.isBatchedMesh&&Re.batching===!1||!Q.isBatchedMesh&&Re.batching===!0||Q.isBatchedMesh&&Re.batchingColor===!0&&Q._colorsTexture===null||Q.isBatchedMesh&&Re.batchingColor===!1&&Q._colorsTexture!==null||Q.isInstancedMesh&&Re.instancing===!1||!Q.isInstancedMesh&&Re.instancing===!0||Q.isSkinnedMesh&&Re.skinning===!1||!Q.isSkinnedMesh&&Re.skinning===!0||Q.isInstancedMesh&&Re.instancingColor===!0&&Q.instanceColor===null||Q.isInstancedMesh&&Re.instancingColor===!1&&Q.instanceColor!==null||Q.isInstancedMesh&&Re.instancingMorph===!0&&Q.morphTexture===null||Q.isInstancedMesh&&Re.instancingMorph===!1&&Q.morphTexture!==null||Re.envMap!==Fe||K.fog===!0&&Re.fog!==_e||Re.numClippingPlanes!==void 0&&(Re.numClippingPlanes!==re.numPlanes||Re.numIntersection!==re.numIntersection)||Re.vertexAlphas!==qe||Re.vertexTangents!==ut||Re.morphTargets!==Le||Re.morphNormals!==ot||Re.morphColors!==Qt||Re.morphTargetsCount!==bn||Re.numLightProbeGrids!==gd(b.state.lightProbeGridArray)?bt=!0:(Re.outputColorSpace!==ye||Re.toneMapping!==Rt)&&(qs=!0):(bt=!0,Re.__version=K.version);let Mn=Re.currentProgram;(bt===!0||qs===!0)&&(Mn=qs===!0?zp(K,G,Q,ye,Rt):ho(K,G,Q),L&&K.isNodeMaterial&&L.onUpdateProgram(K,Mn,Re));let ba=!1,ws=!1,Ys=!1,gt=Mn.getUniforms(),fn=Re.uniforms;if(xe.useProgram(Mn.program)&&(ba=!0,ws=!0,Ys=!0),K.id!==z&&(z=K.id,ws=!0),ba||N!==E){xe.buffers.depth.getReversed()&&E.reversedDepth!==!0&&(E._reversedDepth=!0,E.updateProjectionMatrix()),gt.setValue(X,"projectionMatrix",E.projectionMatrix),gt.setValue(X,"viewMatrix",E.matrixWorldInverse);let cn=gt.map.cameraPosition;cn!==void 0&&cn.setValue(X,vi.setFromMatrixPosition(E.matrixWorld)),Gt.logarithmicDepthBuffer&&gt.setValue(X,"logDepthBufFC",2/(Math.log(E.far+1)/Math.LN2)),(K.isMeshPhongMaterial||K.isMeshToonMaterial||K.isMeshLambertMaterial||K.isMeshBasicMaterial||K.isMeshStandardMaterial||K.isShaderMaterial)&&gt.setValue(X,"isOrthographic",E.isOrthographicCamera===!0),N!==E&&(N=E,ws=!0,Ys=!0)}if(Re.needsLights&&(In.state.sunShadowMap.length>0&&gt.setValue(X,"sunShadowMap",In.state.sunShadowMap,Je),In.state.directionalShadowMap.length>0&&gt.setValue(X,"directionalShadowMap",In.state.directionalShadowMap,Je),In.state.spotShadowMap.length>0&&gt.setValue(X,"spotShadowMap",In.state.spotShadowMap,Je),In.state.pointShadowMap.length>0&&gt.setValue(X,"pointShadowMap",In.state.pointShadowMap,Je)),Q.isSkinnedMesh){gt.setOptional(X,Q,"bindMatrix"),gt.setOptional(X,Q,"bindMatrixInverse");let Ft=Q.skeleton;Ft&&(Ft.boneTexture===null&&Ft.computeBoneTexture(),gt.setValue(X,"boneTexture",Ft.boneTexture,Je))}Q.isBatchedMesh&&(gt.setOptional(X,Q,"batchingTexture"),gt.setValue(X,"batchingTexture",Q._matricesTexture,Je),gt.setOptional(X,Q,"batchingIdTexture"),gt.setValue(X,"batchingIdTexture",Q._indirectTexture,Je),gt.setOptional(X,Q,"batchingColorTexture"),Q._colorsTexture!==null&&gt.setValue(X,"batchingColorTexture",Q._colorsTexture,Je));let yi=ee.morphAttributes;if((yi.position!==void 0||yi.normal!==void 0||yi.color!==void 0)&&B.update(Q,ee,Mn),(ws||Re.receiveShadow!==Q.receiveShadow)&&(Re.receiveShadow=Q.receiveShadow,gt.setValue(X,"receiveShadow",Q.receiveShadow)),(K.isMeshStandardMaterial||K.isMeshLambertMaterial||K.isMeshPhongMaterial)&&K.envMap===null&&G.environment!==null&&(fn.envMapIntensity.value=G.environmentIntensity),fn.dfgLUT!==void 0&&(fn.dfgLUT.value=Y_()),ws){if(gt.setValue(X,"toneMappingExposure",A.toneMappingExposure),Re.needsLights&&Gp(fn,Ys),_e&&K.fog===!0&&pe.refreshFogUniforms(fn,_e),pe.refreshMaterialUniforms(fn,K,te,j,b.state.transmissionRenderTarget[E.id]),Re.needsLights&&Re.numLightProbeGrids>0){let Ft=y,cn=0;for(let Di of b.state.lightProbeGridArray)Di.texture!==null&&(Ft.textures[cn]=Di.texture,Ft.min[cn]=Di.boundingBox.min,Ft.max[cn]=Di.boundingBox.max,Ft.resolution[cn]=Di.resolution,Ft.intensity[cn]=Di.intensity,cn++);for(let Di in Ft)Ft[Di].length=cn;fn.probesSH.value=Ft.textures,fn.probesMin.value=Ft.min,fn.probesMax.value=Ft.max,fn.probesResolution.value=Ft.resolution,fn.probesIntensity.value=Ft.intensity}qr.upload(X,xd(Re),fn,Je)}if(K.isShaderMaterial&&K.uniformsNeedUpdate===!0&&(qr.upload(X,xd(Re),fn,Je),K.uniformsNeedUpdate=!1),K.isSpriteMaterial&&gt.setValue(X,"center",Q.center),gt.setValue(X,"modelViewMatrix",Q.modelViewMatrix),gt.setValue(X,"normalMatrix",Q.normalMatrix),gt.setValue(X,"modelMatrix",Q.matrixWorld),K.uniformsGroups!==void 0){let Ft=K.uniformsGroups;for(let cn=0,Di=Ft.length;cn<Di;cn++){let yd=Ft[cn];Se.update(yd,Mn),Se.bind(yd,Mn)}}return Mn}function Gp(E,G){E.ambientLightColor.needsUpdate=G,E.sunLights.needsUpdate=G,E.sunLightShadows.needsUpdate=G,E.directionalLights.needsUpdate=G,E.directionalLightShadows.needsUpdate=G,E.pointLights.needsUpdate=G,E.pointLightShadows.needsUpdate=G,E.spotLights.needsUpdate=G,E.spotLightShadows.needsUpdate=G,E.rectAreaLights.needsUpdate=G,E.hemisphereLights.needsUpdate=G}function Hp(E){return E.isMeshLambertMaterial||E.isMeshToonMaterial||E.isMeshPhongMaterial||E.isMeshStandardMaterial||E.isShadowMaterial||E.isShaderMaterial&&E.lights===!0}this.getActiveCubeFace=function(){return W},this.getActiveMipmapLevel=function(){return k},this.getRenderTarget=function(){return q},this.setRenderTargetTextures=function(E,G,ee){let K=He.get(E);K.__autoAllocateDepthBuffer=E.resolveDepthBuffer===!1,K.__autoAllocateDepthBuffer===!1&&(K.__useRenderToTexture=!1),He.get(E.texture).__webglTexture=G,He.get(E.depthTexture).__webglTexture=K.__autoAllocateDepthBuffer?void 0:ee,K.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(E,G){let ee=He.get(E);ee.__webglFramebuffer=G,ee.__useDefaultFramebuffer=G===void 0},this.setRenderTarget=function(E,G=0,ee=0){q=E,W=G,k=ee;let K=null,Q=!1,_e=!1;if(E){let ye=He.get(E);if(ye.__useDefaultFramebuffer!==void 0){xe.bindFramebuffer(X.FRAMEBUFFER,ye.__webglFramebuffer),U.copy(E.viewport),F.copy(E.scissor),Z=E.scissorTest,xe.viewport(U),xe.scissor(F),xe.setScissorTest(Z),z=-1;return}else if(ye.__webglFramebuffer===void 0)Je.setupRenderTarget(E);else if(ye.__hasExternalTextures)Je.rebindTextures(E,He.get(E.texture).__webglTexture,He.get(E.depthTexture).__webglTexture);else if(E.depthBuffer){let qe=E.depthTexture;if(ye.__boundDepthTexture!==qe){if(qe!==null&&He.has(qe)&&(E.width!==qe.image.width||E.height!==qe.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Je.setupDepthRenderbuffer(E)}}let Te=E.texture;(Te.isData3DTexture||Te.isDataArrayTexture||Te.isCompressedArrayTexture)&&(_e=!0);let Fe=He.get(E).__webglFramebuffer;E.isWebGLCubeRenderTarget?(Array.isArray(Fe[G])?K=Fe[G][ee]:K=Fe[G],Q=!0):E.samples>0&&Je.useMultisampledRTT(E)===!1?K=He.get(E).__webglMultisampledFramebuffer:Array.isArray(Fe)?K=Fe[ee]:K=Fe,U.copy(E.viewport),F.copy(E.scissor),Z=E.scissorTest}else U.copy(Ne).multiplyScalar(te).round(),F.copy(st).multiplyScalar(te).round(),Z=mt;if(ee!==0&&(K=P),xe.bindFramebuffer(X.FRAMEBUFFER,K)&&xe.drawBuffers(E,K),xe.viewport(U),xe.scissor(F),xe.setScissorTest(Z),Q){let ye=He.get(E.texture);X.framebufferTexture2D(X.FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_CUBE_MAP_POSITIVE_X+G,ye.__webglTexture,ee)}else if(_e){let ye=G;for(let Te=0;Te<E.textures.length;Te++){let Fe=He.get(E.textures[Te]);X.framebufferTextureLayer(X.FRAMEBUFFER,X.COLOR_ATTACHMENT0+Te,Fe.__webglTexture,ee,ye)}}else if(E!==null&&ee!==0){let ye=He.get(E.texture);X.framebufferTexture2D(X.FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_2D,ye.__webglTexture,ee)}z=-1};function _d(E){let G=He.get(E);return(G.__readFormat!==E.format||G.__readType!==E.type)&&(G.__readFormat=E.format,G.__readType=E.type,G.__formatReadable=Gt.textureFormatReadable(E.format),G.__typeReadable=Gt.textureTypeReadable(E.type)),G}this.readRenderTargetPixels=function(E,G,ee,K,Q,_e,Ce,ye=0){if(!(E&&E.isWebGLRenderTarget)){Xe("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Te=He.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Ce!==void 0&&(Te=Te[Ce]),Array.isArray(Te)&&(Te=Te[0]),Te){let Fe=xe.getBoundFramebuffer(X.READ_FRAMEBUFFER);xe.bindFramebuffer(X.READ_FRAMEBUFFER,Te);try{let qe=E.textures[ye],ut=qe.format,Le=qe.type;E.textures.length>1&&X.readBuffer(X.COLOR_ATTACHMENT0+ye);let ot=_d(qe);if(ot.__formatReadable===!1){Xe("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(ot.__typeReadable===!1){Xe("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}G>=0&&G<=E.width-K&&ee>=0&&ee<=E.height-Q&&X.readPixels(G,ee,K,Q,fe.convert(ut),fe.convert(Le),_e)}finally{xe.bindFramebuffer(X.READ_FRAMEBUFFER,Fe)}}},this.readRenderTargetPixelsAsync=async function(E,G,ee,K,Q,_e,Ce,ye=0){if(!(E&&E.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Te=He.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Ce!==void 0&&(Te=Te[Ce]),Array.isArray(Te)&&(Te=Te[0]),Te)if(G>=0&&G<=E.width-K&&ee>=0&&ee<=E.height-Q){let Fe=xe.getBoundFramebuffer(X.READ_FRAMEBUFFER);xe.bindFramebuffer(X.READ_FRAMEBUFFER,Te);let qe=E.textures[ye],ut=qe.format,Le=qe.type;E.textures.length>1&&X.readBuffer(X.COLOR_ATTACHMENT0+ye);let ot=_d(qe);if(ot.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(ot.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Qt=X.createBuffer();X.bindBuffer(X.PIXEL_PACK_BUFFER,Qt),X.bufferData(X.PIXEL_PACK_BUFFER,_e.byteLength,X.STREAM_READ),X.readPixels(G,ee,K,Q,fe.convert(ut),fe.convert(Le),0),X.bindBuffer(X.PIXEL_PACK_BUFFER,null),xe.bindFramebuffer(X.READ_FRAMEBUFFER,Fe);let Rt=X.fenceSync(X.SYNC_GPU_COMMANDS_COMPLETE,0);return X.flush(),await qf(X,Rt,4),X.bindBuffer(X.PIXEL_PACK_BUFFER,Qt),X.getBufferSubData(X.PIXEL_PACK_BUFFER,0,_e),X.bindBuffer(X.PIXEL_PACK_BUFFER,null),X.deleteBuffer(Qt),X.deleteSync(Rt),_e}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(E,G=null,ee=0){let K=Math.pow(2,-ee),Q=Math.floor(E.image.width*K),_e=Math.floor(E.image.height*K),Ce=G!==null?G.x:0,ye=G!==null?G.y:0;Je.setTexture2D(E,0),xe.activeTexture(X.TEXTURE0),X.copyTexSubImage2D(X.TEXTURE_2D,ee,0,0,Ce,ye,Q,_e),xe.unbindTexture()},this.copyTextureToTexture=function(E,G,ee=null,K=null,Q=0,_e=0){let Ce,ye,Te,Fe,qe,ut,Le,ot,Qt,Rt=E.isCompressedTexture?E.mipmaps[_e]:E.image;if(ee!==null)Ce=ee.max.x-ee.min.x,ye=ee.max.y-ee.min.y,Te=ee.isBox3?ee.max.z-ee.min.z:1,Fe=ee.min.x,qe=ee.min.y,ut=ee.isBox3?ee.min.z:0;else{let gt=Math.pow(2,-Q);Ce=Math.floor(E.width*gt),ye=Math.floor(E.height*gt),E.isDataArrayTexture?Te=Rt.depth:E.isData3DTexture?Te=Math.floor(Rt.depth*gt):Te=1,Fe=0,qe=0,ut=0}K!==null?(Le=K.x,ot=K.y,Qt=K.z):(Le=0,ot=0,Qt=0);let Ct=fe.convert(G.format),bn=fe.convert(G.type),Re;G.isData3DTexture?(Je.setTexture3D(G,0),Re=X.TEXTURE_3D):G.isDataArrayTexture||G.isCompressedArrayTexture?(Je.setTexture2DArray(G,0),Re=X.TEXTURE_2D_ARRAY):(Je.setTexture2D(G,0),Re=X.TEXTURE_2D),xe.activeTexture(X.TEXTURE0),xe.pixelStorei(X.UNPACK_FLIP_Y_WEBGL,G.flipY),xe.pixelStorei(X.UNPACK_PREMULTIPLY_ALPHA_WEBGL,G.premultiplyAlpha),xe.pixelStorei(X.UNPACK_ALIGNMENT,G.unpackAlignment);let In=xe.getParameter(X.UNPACK_ROW_LENGTH),bt=xe.getParameter(X.UNPACK_IMAGE_HEIGHT),qs=xe.getParameter(X.UNPACK_SKIP_PIXELS),Mn=xe.getParameter(X.UNPACK_SKIP_ROWS),ba=xe.getParameter(X.UNPACK_SKIP_IMAGES);xe.pixelStorei(X.UNPACK_ROW_LENGTH,Rt.width),xe.pixelStorei(X.UNPACK_IMAGE_HEIGHT,Rt.height),xe.pixelStorei(X.UNPACK_SKIP_PIXELS,Fe),xe.pixelStorei(X.UNPACK_SKIP_ROWS,qe),xe.pixelStorei(X.UNPACK_SKIP_IMAGES,ut);let ws=E.isDataArrayTexture||E.isData3DTexture,Ys=G.isDataArrayTexture||G.isData3DTexture;if(E.isDepthTexture){let gt=He.get(E),fn=He.get(G),yi=He.get(gt.__renderTarget),Ft=He.get(fn.__renderTarget);xe.bindFramebuffer(X.READ_FRAMEBUFFER,yi.__webglFramebuffer),xe.bindFramebuffer(X.DRAW_FRAMEBUFFER,Ft.__webglFramebuffer);for(let cn=0;cn<Te;cn++)ws&&(X.framebufferTextureLayer(X.READ_FRAMEBUFFER,X.COLOR_ATTACHMENT0,He.get(E).__webglTexture,Q,ut+cn),X.framebufferTextureLayer(X.DRAW_FRAMEBUFFER,X.COLOR_ATTACHMENT0,He.get(G).__webglTexture,_e,Qt+cn)),X.blitFramebuffer(Fe,qe,Fe+Ce,qe+ye,Le,ot,Le+Ce,ot+ye,X.DEPTH_BUFFER_BIT,X.NEAREST);xe.bindFramebuffer(X.READ_FRAMEBUFFER,null),xe.bindFramebuffer(X.DRAW_FRAMEBUFFER,null)}else if(Q!==0||E.isRenderTargetTexture||He.has(E)){let gt=He.get(E),fn=He.get(G);xe.bindFramebuffer(X.READ_FRAMEBUFFER,D),xe.bindFramebuffer(X.DRAW_FRAMEBUFFER,O);for(let yi=0;yi<Te;yi++)ws?X.framebufferTextureLayer(X.READ_FRAMEBUFFER,X.COLOR_ATTACHMENT0,gt.__webglTexture,Q,ut+yi):X.framebufferTexture2D(X.READ_FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_2D,gt.__webglTexture,Q),Ys?X.framebufferTextureLayer(X.DRAW_FRAMEBUFFER,X.COLOR_ATTACHMENT0,fn.__webglTexture,_e,Qt+yi):X.framebufferTexture2D(X.DRAW_FRAMEBUFFER,X.COLOR_ATTACHMENT0,X.TEXTURE_2D,fn.__webglTexture,_e),Q!==0?X.blitFramebuffer(Fe,qe,Fe+Ce,qe+ye,Le,ot,Le+Ce,ot+ye,X.COLOR_BUFFER_BIT,X.NEAREST):Ys?X.copyTexSubImage3D(Re,_e,Le,ot,Qt+yi,Fe,qe,Ce,ye):X.copyTexSubImage2D(Re,_e,Le,ot,Fe,qe,Ce,ye);xe.bindFramebuffer(X.READ_FRAMEBUFFER,null),xe.bindFramebuffer(X.DRAW_FRAMEBUFFER,null)}else Ys?E.isDataTexture||E.isData3DTexture?X.texSubImage3D(Re,_e,Le,ot,Qt,Ce,ye,Te,Ct,bn,Rt.data):G.isCompressedArrayTexture?X.compressedTexSubImage3D(Re,_e,Le,ot,Qt,Rt.width,Rt.height,Te,Ct,Rt.data):X.texSubImage3D(Re,_e,Le,ot,Qt,Ce,ye,Te,Ct,bn,Rt):E.isDataTexture?X.texSubImage2D(X.TEXTURE_2D,_e,Le,ot,Ce,ye,Ct,bn,Rt.data):E.isCompressedTexture?X.compressedTexSubImage2D(X.TEXTURE_2D,_e,Le,ot,Rt.width,Rt.height,Ct,Rt.data):X.texSubImage2D(X.TEXTURE_2D,_e,Le,ot,Ce,ye,Ct,bn,Rt);xe.pixelStorei(X.UNPACK_ROW_LENGTH,In),xe.pixelStorei(X.UNPACK_IMAGE_HEIGHT,bt),xe.pixelStorei(X.UNPACK_SKIP_PIXELS,qs),xe.pixelStorei(X.UNPACK_SKIP_ROWS,Mn),xe.pixelStorei(X.UNPACK_SKIP_IMAGES,ba),_e===0&&G.generateMipmaps===!0&&G.mipmapsAutoUpdate===!0&&X.generateMipmap(Re),xe.unbindTexture()},this.initRenderTarget=function(E){He.get(E).__webglFramebuffer===void 0&&Je.setupRenderTarget(E)},this.initTexture=function(E){E.isCubeTexture?Je.setTextureCube(E,0):E.isData3DTexture?Je.setTexture3D(E,0):E.isDataArrayTexture||E.isCompressedArrayTexture?Je.setTexture2DArray(E,0):Je.setTexture2D(E,0),xe.unbindTexture()},this.resetState=function(){W=0,k=0,q=null,xe.reset(),be.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return fi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=at._getDrawingBufferColorSpace(e),t.unpackColorSpace=at._getUnpackColorSpace()}};var Ic=`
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
}`,Zi=`
uniform vec3 uTop,uMid,uLow,uUnder,uGlow,uDisc;
/** The colour of the air in a direction, with the light of the sun in it and without the sun itself. */
vec3 sky(vec3 v){
  float h=v.y;
  vec3 c=mix(uLow,uMid,smoothstep(-.02,.27,h));
  c=mix(c,uTop,smoothstep(.14,.72,h));
  c=mix(c,uUnder,smoothstep(-.01,-.2,h));
  float s=max(dot(v,uDisc),0.);
  float s2=s*s;float s8=s2*s2;s8*=s8;
  return c+uGlow*(s2*s2*.1+s8*.24+pow(s,70.)*.4);
}`,Ci=`
vec3 soften(vec3 c){
  float p=max(c.r,max(c.g,c.b));
  if(p<.72)return c;
  float d=.28;float q=1.-d*d/(p+d-.72);
  c*=q/p;
  return mix(c,vec3(q),1.-1./(.28*(p-q)+1.));
}
float grainy(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5;}`,xs=`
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
}`,Zr=`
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
  float e=max(dot(n,normalize(v+uSun)),0.);
  vec3 own=mix(vec3(1.),alb*1.7+.1,metal);
  c+=uSunCol*own*(s*clamp(d*3.,0.,1.)*(pow(e,14.)*.035+pow(e,mix(24.,220.,gloss))*gloss*gloss*1.5));
  if(gloss>.04){
    vec3 r=reflect(-v,n);
    c+=sky(r)*own*((mix(.05,.55,metal)+.9*f3*f*f)*gloss*ao*mix(.6,1.,s));
  }
  return c;
}`,Lc=`
float bend(vec3 n,vec3 p){
  vec3 ax=dFdx(p),ay=dFdy(p);
  float k=dot(dFdx(n),ax)+dot(dFdy(n),ay);
  return k/(dot(ax,ax)+dot(ay,ay)+1e-7);
}`,Us=`
#include <colorspace_fragment>
gl_FragColor.rgb+=grainy(gl_FragCoord.xy)/255.;`;var Jr=720,Dc=10,Ri=22,Nc=14,Fc=26,$_={puff:0,drop:1,spark:2,paper:3,leaf:4,petal:5,ring:6,burst:7,bubble:8,bird:9,streak:10},Z_={dust:[{form:"puff",many:9,lasts:[.5,1.05],size:[.14,.3],out:[.6,2.2],up:[.25,.9],falls:.5,drag:4.2,grows:1.7,wide:.1,colors:[null]}],splash:[{form:"drop",many:17,lasts:[.4,.8],size:[.035,.08],out:[.5,2.1],up:[1.8,4.4],falls:9.8,drag:.6,grows:-.3,wide:.12,colors:[null]},{form:"puff",many:5,lasts:[.3,.6],size:[.1,.22],out:[.2,.9],up:[.4,1.4],falls:2,drag:3,grows:1.2,wide:.1,colors:["snow"]},{form:"ring",many:2,lasts:[.6,1],size:[.3,.5],out:[0,0],up:[0,0],falls:0,drag:0,grows:2.4,wide:0,colors:["snow"]}],sparkle:[{form:"spark",many:13,lasts:[.45,.95],size:[.08,.2],out:[.5,2.2],up:[.6,2.6],falls:1.8,drag:3.2,grows:-.6,wide:.18,colors:[null,null,"snow"],bright:1.5},{form:"ring",many:1,lasts:[.45,.45],size:[.35,.35],out:[0,0],up:[0,0],falls:0,drag:0,grows:2.2,wide:0,colors:[null],bright:1.2}],confetti:[{form:"paper",many:54,lasts:[2.2,4.2],size:[.05,.1],out:[.6,3.4],up:[3.4,7.2],falls:4.6,drag:1.9,grows:0,wide:.3,colors:["main","pop","bone","coral","mint","sun","rose"]}],smoke:[{form:"puff",many:6,lasts:[1.6,3],size:[.18,.34],out:[.1,.5],up:[.6,1.2],falls:-.35,drag:.8,grows:2.6,wide:.12,colors:[null]}],leaves:[{form:"leaf",many:14,lasts:[1.6,3],size:[.08,.15],out:[.5,1.9],up:[1,3],falls:2.2,drag:2.4,grows:0,wide:.4,colors:["leaf","olive","leaf",null]}],ring:[{form:"ring",many:1,lasts:[.55,.55],size:[.45,.45],out:[0,0],up:[0,0],falls:0,drag:0,grows:2.6,wide:0,colors:[null],bright:1.15}],hit:[{form:"burst",many:1,lasts:[.24,.24],size:[.7,.7],out:[0,0],up:[0,0],falls:0,drag:0,grows:.5,wide:0,colors:["snow"],bright:1.4},{form:"spark",many:7,lasts:[.25,.5],size:[.08,.16],out:[1.6,4],up:[.4,2.4],falls:3,drag:4,grows:-.7,wide:.05,colors:[null,"sun"],bright:1.5},{form:"puff",many:4,lasts:[.3,.55],size:[.14,.24],out:[.6,1.8],up:[.2,1],falls:0,drag:5,grows:1.4,wide:.05,colors:["bone"]}],petals:[{form:"petal",many:18,lasts:[2.4,4.4],size:[.055,.1],out:[.3,1.5],up:[.6,2.2],falls:1.3,drag:2.6,grows:0,wide:.6,colors:["rose","snow",null]}],wind:[{form:"streak",many:2,lasts:[.45,.8],size:[.035,.06],out:[0,.2],up:[-.1,.1],falls:0,drag:.6,grows:0,wide:.7,colors:[null]},{form:"leaf",many:1,lasts:[.7,1.2],size:[.05,.09],out:[0,.6],up:[0,.5],falls:.6,drag:.8,grows:0,wide:.7,colors:["leaf"]}],birds:[{form:"bird",many:9,lasts:[2.6,4.6],size:[.3,.46],out:[1.6,4.2],up:[2.6,5.2],falls:-2.2,drag:.5,grows:0,wide:1.1,colors:["snow","bone",null]}],bubbles:[{form:"bubble",many:12,lasts:[1.2,2.6],size:[.05,.15],out:[.3,1.1],up:[.4,1.1],falls:-.9,drag:1.6,grows:.15,wide:.3,colors:["snow"]}]},J_={dust:"sand",splash:"sky",sparkle:"sun",confetti:"main",smoke:"bone",leaves:"sun",ring:"snow",hit:"sun",petals:"rose",bubbles:"snow",birds:"stone",wind:"snow"},K_=new Y,[ku,P0,Kr]=[new Y,new Y,new Y],zu=class{constructor(e){this.light=e;this.node=new Yn;this.next=0;this.ends=0;this.t=0;this.tails=[];this.paper=null;this.pen=null;this.word=0;this.wants=0;let t=()=>{let d=new fs;return d.setAttribute("position",new wt(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),d.setIndex([0,1,2,0,2,3]),d},n=(d,f,g,x)=>{let u=new Wi(new Float32Array(x*g),g);return u.setUsage(gs),d.setAttribute(f,u),u},s=t();this.from=n(s,"from",4,Jr),this.way=n(s,"way",4,Jr),this.how=n(s,"how",4,Jr),this.dye=n(s,"dye",4,Jr),this.how.array.fill(0),s.instanceCount=Jr;let r={transparent:!0,depthWrite:!1,blending:Wr,blendSrc:or,blendDst:Go,side:_n};this.bits=new Yt(s,new Et({...r,uniforms:{...e.shared},vertexShader:ey,fragmentShader:ty})),this.bits.frustumCulled=!1,this.bits.renderOrder=35,this.bits.visible=!1;let o=Dc*Ri*2,a=new pn;for(let[d,f]of[["position",3],["dye",4],["side",1]]){let g=new wt(new Float32Array(o*f),f);g.setUsage(gs),a.setAttribute(d,g)}let l=[];for(let d=0;d<Dc;d++)for(let f=0;f+1<Ri;f++){let g=(d*Ri+f)*2;l.push(g,g+1,g+2,g+1,g+3,g+2)}a.setIndex(l),this.tail=new Yt(a,new Et({...r,vertexShader:"attribute vec4 dye;attribute float side;varying vec4 c;varying float s;void main(){c=dye;s=side;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",fragmentShader:`varying vec4 c;varying float s;${Ci}void main(){float k=1.-s*s;float a=c.a*smoothstep(0.,.55,k);gl_FragColor=vec4(c.rgb*(.9+.5*k*c.a),1.);
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a*.8);}`})),this.tail.frustumCulled=!1,this.tail.renderOrder=34,this.tail.visible=!1;let c=t();n(c,"from",4,Nc),n(c,"how",4,Nc),c.instanceCount=Nc,this.said=new Yt(c,new Et({...r,depthTest:!1,uniforms:{uTime:e.shared.uTime,map:{value:null}},vertexShader:`attribute vec4 from,how;uniform float uTime;varying vec2 u;varying float a;
          void main(){float t=(uTime-from.w)/1.25;a=t<0.||t>1.||how.x<=0.?0.:smoothstep(1.,.68,t);
          vec3 p=from.xyz;p.y+=.95*(1.-pow(1.-clamp(t,0.,1.),2.6));
          // It jumps out, a little too large, and settles.
          float s=t<0.?0.:1.-exp(-t*17.)*cos(t*24.);
          vec4 e=viewMatrix*vec4(p,1.);float d=max(-e.z,1.);
          e.xy+=position.xy*vec2(4.,1.)*how.x*s*(.13+.024*d);
          u=vec2((position.x*.5+.5)*.5+how.z,(position.y*.5+.5)/7.+how.w);gl_Position=a>0.?projectionMatrix*e:vec4(2.);}`,fragmentShader:`varying vec2 u;varying float a;uniform sampler2D map;void main(){vec4 c=texture2D(map,u);gl_FragColor=vec4(c.rgb*c.a,1.);
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,c.a*a);}`})),this.said.frustumCulled=!1,this.said.renderOrder=60,this.said.visible=!1;let h=t(),p=n(h,"drop",4,Fc);for(let d=0;d<Fc;d++)p.setXYZW(d,d*.618%1*2-1,(d*.3819+.13)%1*2-.7,.025+.06*(d*.271%1)**2,(d+.5)/Fc);h.instanceCount=Fc,this.glass=new Yt(h,new Et({...r,depthTest:!1,uniforms:{...e.shared,uWet:{value:0},uAspect:{value:1}},vertexShader:j_,fragmentShader:Q_})),this.glass.frustumCulled=!1,this.glass.renderOrder=70,this.glass.visible=!1,this.node.add(this.bits,this.tail,this.said,this.glass)}puff(e,t,n={}){let s=Math.min(4,Math.max(.1,n.much??1)),r=n.color??J_[e],{calm:o}=this.light,a=([l,c])=>l+(c-l)*Math.random();for(let l of Z_[e]){let c=l.form==="ring"||l.form==="burst",h=c?l.many:Math.max(1,Math.round(l.many*s*(o?.45:1))),p=Math.min(1.5,Math.sqrt(s));for(let d=0;d<h;d++){let f=this.next++%Jr,g=Math.random()*Math.PI*2,[x,u]=[a(l.out)*p,a(l.up)*p],m=l.wide*Math.sqrt(Math.random())*p,_=a(l.lasts);this.from.setXYZW(f,t.x+Math.cos(g)*m,t.y+(c?.03:Math.random()*l.wide*.6),t.z+Math.sin(g)*m,this.t+(c?d*.16:Math.random()*.05)),this.way.setXYZW(f,Math.cos(g)*x+(n.way?.x??0)*(.5+Math.random()*.6),u+(n.way?.y??0)*.8,Math.sin(g)*x+(n.way?.z??0)*(.5+Math.random()*.6),_),this.how.setXYZW(f,a(l.size)*(c?p:1),l.grows,$_[l.form]+Math.random()*.99,Math.round(l.falls*10)*10+Math.min(9.9,l.drag));let[M,y,S]=this.light.color(l.colors[d%l.colors.length]??r);this.dye.setXYZW(f,M,y,S,l.bright??0),this.ends=Math.max(this.ends,this.t+_+.4)}}for(let l of[this.from,this.way,this.how,this.dye])l.needsUpdate=!0}trail(e,t={}){let n=e.getWorldPosition(new Y),s={of:e,color:this.light.color(t.color??"snow"),wide:t.wide??.16,lasts:t.lasts??.5,past:Array.from({length:Ri},()=>n.clone()),age:Array(Ri).fill(9),on:!0};return this.tails.length>=Dc&&this.tails.shift(),this.tails.push(s),()=>{s.on=!1}}words(e,t,n={}){if(!this.pen){let u=document.createElement("canvas");u.width=1024,u.height=896,this.pen=u.getContext("2d");let m=this.paper=new Ro(u);m.colorSpace=Dn,m.magFilter=Bt,m.minFilter=Bn,this.said.material.uniforms.map.value=m}let s=this.pen;if(!s||!this.paper)return;let r=this.word++%Nc,[o,a]=[r%2*512,Math.floor(r/2)*128],[l,c,h]=this.light.color(n.color??"snow").map(u=>Math.round(255*u**(1/2.2))),p=[...e].slice(0,24).join("");s.clearRect(o,a,512,128),s.save(),s.beginPath(),s.rect(o,a,512,128),s.clip(),s.font='800 88px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',s.textAlign="center",s.textBaseline="middle",s.lineJoin="round";let d=Math.min(1,460/Math.max(1,s.measureText(p).width));s.translate(o+256,a+66),s.scale(d,d),s.lineWidth=20,s.strokeStyle="rgba(24,16,34,.88)",s.strokeText(p,0,0),s.fillStyle=`rgb(${l},${c},${h})`,s.fillText(p,0,0),s.restore(),this.paper.needsUpdate=!0;let f=this.said.geometry,[g,x]=[f.getAttribute("from"),f.getAttribute("how")];g.setXYZW(r,t.x,t.y,t.z,this.t),x.setXYZW(r,n.big??1,0,r%2*.5,1-(Math.floor(r/2)+1)/7),g.needsUpdate=x.needsUpdate=!0,this.said.visible=!0,this.ends=Math.max(this.ends,this.t+1.4)}wet(e){this.wants=this.light.calm?0:Math.min(1,Math.max(0,e))}update(e,t,n){let{uWet:s,uAspect:r}=this.glass.material.uniforms;s.value+=(this.wants-s.value)*Math.min(1,t*(this.wants>s.value?2.5:.8)),r.value=n.aspect,this.glass.visible=s.value>.02,e<this.t-1&&this.how.array.fill(0),this.t=e;let o=e<this.ends;if(this.bits.visible=o,o||(this.said.visible=!1),this.tail.visible=this.tails.length>0,!this.tails.length)return;let a=this.tail.geometry,[l,c,h]=[a.getAttribute("position"),a.getAttribute("dye"),a.getAttribute("side")],p=K_.setFromMatrixPosition(n.matrixWorld);for(let d=this.tails.length-1;d>=0;d--){let f=this.tails[d];for(let x=0;x<Ri;x++)f.age[x]+=t;f.of.getWorldPosition(ku);let g=f.lasts/Ri;if(f.on)(f.age[1]-f.age[0]>g||f.age[0]>5)&&(f.past.unshift(f.past.pop().copy(ku)),f.age.unshift(0),f.age.length=Ri),f.past[0].copy(ku),f.age[0]=0;else if(f.age[0]>f.lasts){this.tails.splice(d,1);continue}}for(let d=0;d<Dc;d++){let f=this.tails[d];for(let g=0;g<Ri;g++){let x=(d*Ri+g)*2;if(!f){for(let M of[0,1])l.setXYZ(x+M,0,-999,0),c.setXYZW(x+M,0,0,0,0);continue}let u=f.past[g],m=Math.max(0,1-f.age[g]/f.lasts);P0.subVectors(f.past[Math.max(0,g-1)],f.past[Math.min(Ri-1,g+1)]),Kr.subVectors(p,u).cross(P0);let _=Kr.length();Kr.multiplyScalar(_>1e-6?f.wide*.5*Math.sqrt(m)/_:0);for(let M of[0,1]){let y=M?1:-1;l.setXYZ(x+M,u.x+Kr.x*y,u.y+Kr.y*y,u.z+Kr.z*y),c.setXYZW(x+M,...f.color,m*m*.75),h.setX(x+M,y)}}}l.needsUpdate=c.needsUpdate=h.needsUpdate=!0}drop(){for(let e of[this.bits,this.tail,this.said,this.glass])e.geometry.dispose(),e.material.dispose();this.paper?.dispose(),this.tails.length=0,this.node.removeFromParent()}},j_=`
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
}`,Q_=`
varying vec2 q;
varying float a;
${Zi}${Ci}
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
}`,ey=`
attribute vec4 from,way,how,dye;
${Ic}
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
}`,ty=`
uniform float uTime;
varying vec2 q;
varying vec4 c;
varying vec3 vAt,vN;
varying vec2 is;
varying float u;
${Zi}${Ci}${xs}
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
}`,I0=i=>new zu(i);var Vu=i=>i<=.04045?i/12.92:((i+.055)/1.055)**2.4,ny=i=>i<=.0031308?i*12.92:1.055*i**.4166666666666667-.055;function vs(i){let e=i.replace("#","");e.length<6&&(e=[...e.slice(0,3)].map(c=>c+c).join(""));let t=parseInt(e.slice(0,6),16);if(Number.isNaN(t))return[.6,0,0];let[n,s,r]=[Vu((t>>16&255)/255),Vu((t>>8&255)/255),Vu((t&255)/255)],o=Math.cbrt(.4122214708*n+.5363325363*s+.0514459929*r),a=Math.cbrt(.2119034982*n+.6806995451*s+.1073969566*r),l=Math.cbrt(.0883024619*n+.2817188376*s+.6299787005*r);return[.2104542553*o+.793617785*a-.0040720468*l,1.9779984951*o-2.428592205*a+.4505937099*l,.0259040371*o+.7827717662*a-.808675766*l]}var L0=([i,e,t])=>{let n=(i+.3963377774*e+.2158037573*t)**3,s=(i-.1055613458*e-.0638541728*t)**3,r=(i-.0894841775*e-1.291485548*t)**3;return[4.0767416621*n-3.3077115913*s+.2309699292*r,-1.2684380046*n+2.6097574011*s-.3413193965*r,-.0041960863*n-.7034186147*s+1.707614701*r]},iy=i=>i.every(e=>e>=-5e-4&&e<=1.0005);function Qe(i,e,t){let n=t*Math.PI/180;for(let s=e;s>0;s-=.004){let r=[i,s*Math.cos(n),s*Math.sin(n)];if(iy(L0(r)))return r}return[i,0,0]}var _s=i=>L0(i).map(e=>Math.min(1,Math.max(0,e))),Gu=i=>_s(i).map(ny),D0=([,i,e])=>Math.hypot(i,e)<.02?270:(Math.atan2(e,i)*180/Math.PI+360)%360,Hu=([,i,e])=>Math.hypot(i,e),dn=(i,e,t)=>[i[0]+(e[0]-i[0])*t,i[1]+(e[1]-i[1])*t,i[2]+(e[2]-i[2])*t];function $e(i,e=0,t=1,n=0){return Qe(Math.min(1,Math.max(0,i[0]+e)),Hu(i)*t,(Math.atan2(i[2],i[1])*180/Math.PI+360+n)%360)}var ia={clay:Qe(.61,.125,41),sand:Qe(.85,.068,82),sun:Qe(.835,.155,80),coral:Qe(.695,.158,31),rose:Qe(.77,.105,8),plum:Qe(.45,.115,345),night:Qe(.33,.075,276),sea:Qe(.57,.1,228),sky:Qe(.79,.085,226),mint:Qe(.83,.085,172),leaf:Qe(.6,.125,134),olive:Qe(.56,.085,113),wood:Qe(.575,.078,62),stone:Qe(.68,.018,74),bone:Qe(.91,.032,86),snow:Qe(.965,.008,240),ink:Qe(.27,.03,285)};function sy(i){return(250+((i-250+540)%360-180)*.56+360)%360}function N0(i,e,t){let n=vs(e.main),s=D0(n),r=Math.min(1,Hu(n)/.11),o=r<.25?262:sy(s),a=(g,x,u)=>Qe(g,x,(u+360)%360),l=(g,x,u,m=.35)=>dn(g,a(x,u*(.35+.65*r),s),m*(.3+.7*r)),c={name:i,dark:!1,way:-74,high:30,from:40,disc:a(.99,.03,90),wide:2.3,glow:a(.9,.11,72),shine:.5,top:a(.63,.135,o),mid:a(.78,.095,o+6),low:l(a(.93,.062,66),.9,.07,.3),under:a(.86,.05,60),sun:a(.95,.075,76),power:1.12,shade:.94,above:dn(a(.77,.075,o+4),a(.78,.045,262),.5),around:a(.86,.042,58),below:a(.7,.085,58),air:[.66,.5,.36],rim:a(.96,.085,78),edge:.85,haze:[34,250,.93],cloud:{lit:a(.985,.022,80),dim:dn(a(.8,.065,o+20),a(.84,.05,40),.35),much:.45},water:{near:a(.82,.088,188),deep:dn(a(.5,.1,228),a(.5,.1,o),.35),foam:a(.98,.012,100)},stars:0,lamps:.12,through:1},h={...c,dark:!0,way:21,high:17,from:44,disc:a(.965,.03,96),wide:3.1,glow:a(.66,.09,o+6),shine:.3,top:a(.17,.062,o+6),mid:a(.29,.092,o+4),low:l(a(.47,.1,o+16),.5,.11,.4),under:a(.26,.07,o+10),sun:a(.83,.062,252),power:.56,shade:.8,above:a(.55,.115,o+8),around:a(.5,.095,o+14),below:a(.42,.075,o+34),air:[.62,.55,.42],rim:a(.86,.07,240),edge:.72,haze:[26,170,.92],cloud:{lit:a(.6,.075,o+6),dim:a(.3,.075,o+2),much:.4},water:{near:a(.5,.085,205),deep:a(.25,.07,o-8),foam:a(.86,.035,225)},stars:1,lamps:1,through:.4},d={theme:()=>e.dark?h:c,morning:()=>({...c,way:38,high:11,from:25,glow:a(.92,.09,62),shine:.62,top:a(.7,.092,246),mid:a(.84,.056,236),low:l(a(.945,.058,48),.92,.05,.16),under:a(.88,.05,40),sun:a(.95,.075,68),power:.98,above:a(.8,.075,262),around:a(.87,.042,30),below:a(.74,.06,60),air:[.68,.5,.36],rim:a(.97,.07,70),edge:1,haze:[12,120,.95],cloud:{lit:a(.985,.03,58),dim:a(.85,.052,300),much:.4},water:{near:a(.86,.065,190),deep:a(.6,.082,232),foam:a(.985,.014,70)},lamps:.15}),noon:()=>({...c,way:-58,high:58,from:60,disc:a(1,0,0),wide:1.8,glow:a(.95,.04,95),shine:.38,top:a(.58,.142,251),mid:a(.76,.104,236),low:a(.925,.045,212),under:a(.85,.04,210),sun:a(.975,.042,92),power:1.1,shade:.96,above:a(.8,.088,238),around:a(.88,.03,214),below:a(.76,.05,88),air:[.66,.5,.4],rim:a(.98,.035,96),edge:.55,haze:[40,260,.9],cloud:{lit:a(.995,.005,90),dim:a(.84,.045,244),much:.5},water:{near:a(.85,.098,186),deep:a(.53,.118,236),foam:a(.99,.008,120)},lamps:0,through:.8}),sunset:()=>({...c,way:-14,high:5.6,from:17,disc:a(.95,.12,78),wide:3.4,glow:a(.8,.165,52),shine:.85,top:a(.43,.125,287),mid:a(.66,.145,6),low:a(.84,.148,63),under:a(.62,.13,30),sun:a(.86,.14,58),power:1.12,shade:.95,above:a(.6,.115,300),around:a(.7,.11,18),below:a(.55,.1,40),air:[.62,.52,.36],rim:a(.9,.15,60),edge:1.35,haze:[18,150,.95],cloud:{lit:a(.86,.13,40),dim:a(.55,.12,330),much:.5},water:{near:a(.72,.105,30),deep:a(.4,.105,312),foam:a(.94,.06,62)},stars:.18,lamps:.8,through:1.5}),night:()=>({...h,top:a(.155,.056,268),mid:a(.265,.082,264),low:a(.44,.086,226),under:a(.25,.06,250),glow:a(.7,.07,236),above:a(.55,.11,262),around:a(.5,.085,246),below:a(.4,.06,262),cloud:{lit:a(.62,.06,245),dim:a(.29,.065,264),much:.4},water:{near:a(.52,.09,200),deep:a(.24,.068,254),foam:a(.87,.035,220)}}),storm:()=>({...c,dark:e.dark,way:-30,high:30,from:58,disc:a(.8,.02,200),wide:0,glow:a(.82,.035,170),shine:.22,top:a(.34,.032,250),mid:a(.47,.034,232),low:a(.71,.045,178),under:a(.5,.035,200),sun:a(.88,.025,200),power:.42,shade:.6,above:a(.68,.035,222),around:a(.7,.038,188),below:a(.5,.035,120),air:[.72,.56,.34],rim:a(.88,.035,200),edge:.55,haze:[10,78,.95],cloud:{lit:a(.62,.03,220),dim:a(.33,.03,250),much:.95},water:{near:a(.58,.062,180),deep:a(.33,.05,215),foam:a(.9,.015,190)},lamps:.7,through:.35}),dream:()=>({...c,way:-26,high:13,from:38,disc:a(.985,.03,330),wide:6.5,glow:a(.88,.09,350),shine:.6,top:l(a(.6,.125,292),.6,.12,.35),mid:a(.77,.112,330),low:a(.925,.075,82),under:a(.8,.09,330),sun:a(.95,.055,40),power:.9,shade:.86,above:a(.76,.1,300),around:a(.84,.075,345),below:a(.76,.08,180),air:[.7,.56,.44],rim:a(.95,.075,170),edge:1.2,haze:[16,130,.94],cloud:{lit:a(.965,.045,20),dim:a(.74,.1,305),much:.5},water:{near:a(.86,.09,170),deep:a(.58,.12,290),foam:a(.99,.02,340)},stars:.55,lamps:.7,through:1.2})}[i](),f=Math.min(1,Math.max(0,t.haze));return d.haze=[d.haze[0]*(1.6-1.6*f+.12),d.haze[1]*(1.9*(1-f)**2+.12),d.haze[2]],d}function cr(i){let e=i>>>0;return()=>{e=e+1831565813>>>0;let t=Math.imul(e^e>>>15,1|e);return t=t+Math.imul(t^t>>>7,61|t)^t,((t^t>>>14)>>>0)/4294967296}}function Wu(i,e,t,n){let s=new Float32Array(i*i),r=cr(n),o=1;for(let a=0,l=e;a<t;a++,l*=2,o*=.5){let c=Float32Array.from({length:l*l*2},()=>0);for(let p=0;p<l*l;p++){let d=r()*Math.PI*2;c[p*2]=Math.cos(d),c[p*2+1]=Math.sin(d)}let h=i/l;for(let p=0;p<i;p++){let d=Math.floor(p/h),f=(p+.5)/h-d,g=f*f*f*(f*(f*6-15)+10);for(let x=0;x<i;x++){let u=Math.floor(x/h),m=(x+.5)/h-u,_=m*m*m*(m*(m*6-15)+10),M=(b,v)=>{let w=((d+v)%l*l+(u+b)%l)*2;return c[w]*(m-b)+c[w+1]*(f-v)},[y,S]=[M(0,0)+(M(1,0)-M(0,0))*_,M(0,1)+(M(1,1)-M(0,1))*_];s[p*i+x]+=(y+(S-y)*g)*o}}}return ry(s)}function ry(i){let e=0;for(let n of i)e+=n*n;let t=.21/(Math.sqrt(e/i.length)||1);for(let n=0;n<i.length;n++)i[n]=Math.min(1,Math.max(0,.5+i[n]*t));return i}function oy(i,e,t){let n=cr(t),s=Float32Array.from({length:e*e*2},()=>.12+n()*.76),[r,o]=[new Float32Array(i*i),new Float32Array(i*i)];for(let a=0;a<i;a++)for(let l=0;l<i;l++){let[c,h]=[(l+.5)/i*e,(a+.5)/i*e],[p,d]=[Math.floor(c),Math.floor(h)],[f,g]=[9,9];for(let x=-1;x<=1;x++)for(let u=-1;u<=1;u++){let m=((d+x+e)%e*e+(p+u+e)%e)*2,_=Math.hypot(p+u+s[m]-c,d+x+s[m+1]-h);_<f?[f,g]=[_,f]:_<g&&(g=_)}r[a*i+l]=Math.min(1,f),o[a*i+l]=Math.min(1,(g-f)*1.6)}return[r,o]}function F0(i=256){let[e,t,n]=[Wu(i,4,5,11),Wu(i,32,3,23),Wu(i,5,4,37)],[,s]=oy(i,16,5),r=new Uint8Array(i*i*4);for(let a=0;a<i*i;a++)r[a*4]=e[a]*255,r[a*4+1]=t[a]*255,r[a*4+2]=s[a]*255,r[a*4+3]=n[a]*255;let o=new Fn(r,i,i,qt);return o.wrapS=o.wrapT=Rs,o.magFilter=Bt,o.minFilter=Bn,o.generateMipmaps=!0,o.needsUpdate=!0,o}var ay=["round","long","fine","needle","petal","fern","drop","grass"],Os=128;function ly(i){let e=cr(i.length*977+i.charCodeAt(0)*31+i.charCodeAt(1)),t=[],n=(r,o,a,l,c,h=.5)=>t.push({x:r,y:o,a,long:l,wide:c,full:h,tone:e()}),s=Math.PI*2;if(i==="round")for(let[r,o,a,l]of[[11,.2,.27,.19],[8,.08,.26,.19],[5,0,.22,.17]])for(let c=0;c<r;c++){let h=c/r*s+e()*.5+r;n(.5+Math.cos(h)*o,.5+Math.sin(h)*o,h+(e()-.5)*.7,a*(.85+e()*.25),l*(.85+e()*.3),.56)}else if(i==="long")for(let r=0;r<17;r++){let o=r/17*s*1.618*3+e()*.4;n(.5+Math.cos(o)*.03,.5+Math.sin(o)*.03,o,.3+e()*.15,.085+e()*.02,.45)}else if(i==="fine")for(let r=0;r<170;r++){let[o,a]=[.44*Math.sqrt((r+.5)/170),r*2.399963];n(.5+Math.cos(a)*o+(e()-.5)*.03,.5+Math.sin(a)*o+(e()-.5)*.03,a+(e()-.5)*1.6,.075+e()*.025,.042,.55)}else if(i==="needle")for(let r=0;r<44;r++)n(.5+(e()-.5)*.06,.5+(e()-.5)*.06,r/44*s+e()*.12,.3+e()*.16,.03,.3);else if(i==="petal")for(let r=0;r<9;r++){let[o,a]=[r?.22+e()*.09:0,r*.79+e()*.3],[l,c,h]=[.5+Math.cos(a)*o,.5+Math.sin(a)*o,e()*s];for(let p=0;p<4;p++)n(l,c,h+p/4*s,.13,.105,.62)}else if(i==="fern")for(let r=0;r<15;r++){let o=.06+r*.057,a=Math.sin(Math.min(1,(r+2)/14)*Math.PI*.92)*.38+.06;for(let l of[-1,1])n(.5,o,Math.PI/2+l*(1.2-r*.035),a,.062,.4)}else if(i==="drop")n(.5,.04,Math.PI/2,.92,.62,.46);else for(let r=0;r<19;r++){let o=r*7%19/18;n(.1+.8*o,-.12,Math.PI/2-(o-.5)*.75+(e()-.5)*.3,(.72+.32*e())*(1-.7*(o-.5)**2),.072,.3)}return t}function U0(){let[i,e]=[Os*4,Os*2],t=new Uint8Array(i*e*4);ay.forEach((s,r)=>{let o=ly(s).map(c=>({...c,c:Math.cos(c.a),s:Math.sin(c.a),full:Math.log(.5)/Math.log(c.full)})),[a,l]=[r%4*Os,Math.floor(r/4)*Os];for(let c=0;c<Os;c++)for(let h=0;h<Os;h++){let p=(h+.5)/Os,d=(c+.5)/Os,f=-.08,g=.5,x=.5,u=0;for(let _ of o){let M=p-_.x,y=d-_.y,S=(M*_.c+y*_.s)/_.long,b=-M*_.s+y*_.c,v=Math.max(0,-S,S-1)*_.long;if(_.wide/2-Math.abs(b)-v*1.5<=Math.min(f,-.004))continue;let w=Math.min(1,Math.max(0,S)),C=Math.sin(Math.PI*w**_.full)**.8,A=_.wide/2*C-Math.abs(b)-v*1.5;if(A>f&&(f=A),A>-.004){u=1;let R=Math.max(0,1-Math.abs(b)/(_.wide*.09));g=.34+.3*_.tone+.3*w+.1*(b>0?1:-1)-.16*R*(1-w),x=_.tone,g-=.24*Math.max(0,1-A/(_.wide*.14))}}u||(g=.45);let m=((l+c)*i+a+h)*4;t[m]=Math.min(255,Math.max(0,127.5+f*127.5*14)),t[m+1]=Math.min(1,Math.max(0,g))*255,t[m+2]=x*255,t[m+3]=255}});let n=new Fn(t,i,e,qt);return n.magFilter=Bt,n.minFilter=Bn,n.generateMipmaps=!0,n.needsUpdate=!0,n}var cy=(i,e,t)=>Math.round(Math.min(1,Math.max(0,i))*255)+Math.round(Math.min(60,Math.max(0,t))*16)*256+Math.min(1,Math.max(0,e))*.999,sa=`
attribute vec4 color,more;
#ifdef SWAYS
  attribute vec4 cut;
  varying vec4 vCut;
#endif
uniform vec4 uOwn;
#include <batching_pars_vertex>
${Ic}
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
}`,Xu=`
varying vec3 vAt,vN,vIn;
varying vec4 vC,vM,vOwn;
/** The colour of the thing goes over its own up to a sharp line, wherever between two points that is. */
vec3 dyed(){
  float w=fwidth(vOwn.w)*.8+.002;
  return vC.rgb*mix(vec3(1.),vOwn.rgb,smoothstep(.5-w,.5+w,vOwn.w));
}
uniform float uEdge;
${Zi}${Ci}${xs}${Zr}${Lc}`,O0=`
${Xu}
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
${Us}
}`,B0=`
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
}`,hy=`
void partly(float much){
  if(much<.999&&much<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
}`,uy=`
${B0}
${Xu}
${hy}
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
${Us}
}`,dy=`
uniform float uTime;
${Xu}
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
${Us}
}`,fy=`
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
}`,py=`
varying vec3 vAt,vN;
varying vec4 vC,vCut;
varying float vThere,vHigh;
uniform float uTime,uFlood;
${Zi}${Ci}${xs}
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
${Us}
}`,jr=()=>({uOwn:{value:new dt(1,1,1,cy(.5,1,0))}}),Uc={GLOWS:"uMood.x"},Oc=i=>i.replace("uniform vec4 uOwn;","uniform vec4 uOwn,uMood;"),k0=i=>new Et({uniforms:{...i,...jr()},defines:{...Uc,FADES:"1."},vertexShader:Oc(sa),fragmentShader:O0,side:vn,shadowSide:vn}),z0=i=>new Et({uniforms:{...i,...jr()},defines:{...Uc,FADES:"vM.w",SWAYS:""},vertexShader:Oc(sa),fragmentShader:O0,transparent:!0,side:vn}),my={blending:Wr,blendSrc:or,blendDst:Vo,blendSrcAlpha:Vo,blendDstAlpha:or},V0=(i,e=!0)=>new Et({uniforms:{...i,...jr()},alphaToCoverage:e,...my,defines:{...Uc,SWAYS:"",ALONE:e?".02":".5"},vertexShader:Oc(sa),fragmentShader:uy,side:_n,shadowSide:_n}),G0=i=>new Et({uniforms:{...i,...jr()},defines:{...Uc},vertexShader:Oc(sa),fragmentShader:dy,transparent:!0,depthWrite:!1,side:_n,forceSinglePass:!0}),H0=i=>new Et({uniforms:{...i,...jr()},vertexShader:fy,fragmentShader:py,transparent:!0,depthWrite:!1,side:_n,forceSinglePass:!0}),W0=(i,e)=>new Et({uniforms:{...i,...jr()},defines:{DEPTH:"",...e?{SWAYS:""}:{}},vertexShader:sa,fragmentShader:e?`${B0}void main(){float a=1.;if(vCut.w>.5)bunch(a);if(a<.5)discard;gl_FragColor=vec4(1.);}`:"void main(){gl_FragColor=vec4(1.);}"});var X0=1,q0=2,Bs=112,Jn=128,Y0=[{near:0,wide:16,far:1024},{near:512,wide:18,far:1024},{near:1024,wide:26,far:2048},{near:1024,wide:30,far:2048}],Bc=150,[$0,gy,xy]=[new Y,new Y,new Y(0,1,0)],qu=class{constructor(e,t,n,s,r){this.gl=e;this.look=t;this.theme=n;this.node=new Yn;this.sun=new Y;this.disc=new Y;this.kinds={};this.dressed=[];this.lit=new Set;this.sum=new Float32Array(Jn*Jn*7);this.middle=new Ve(1e9,0);this.stale=!0;this.shown=new Y(1e9,0,0);this.still=!0;this.wait=0;this.how=Y0[3];this.last=0;let o=this.is=N0(t,n,s);this.calm=r,this.smooth=!!e.getContextAttributes().antialias,e.shadowMap.enabled=!0,e.shadowMap.type=ir;let a=(f,g)=>{let[x,u]=[o.way*Math.PI/180,g*Math.PI/180];f.set(Math.sin(x)*Math.cos(u),Math.sin(u),-Math.cos(x)*Math.cos(u))};a(this.sun,o.from),a(this.disc,o.high);let l=(f,g=1)=>new je(..._s(f)).multiplyScalar(g),c=()=>{let f=new Fn(new Uint8Array(Jn*Jn*4),Jn,Jn,qt);return f.magFilter=f.minFilter=Bt,f.needsUpdate=!0,f};this.fields=[c(),c()];let h=.62;this.shared={uFlood:{value:-1e4},uTime:{value:0},uWho:{value:new dt},uWind:{value:new dt(Math.cos(h),Math.sin(h),.25+s.wind*1.9*(r?.45:1)+(t==="storm"?.7:0),0)},uTop:{value:l(o.top)},uMid:{value:l(o.mid)},uLow:{value:l(o.low)},uUnder:{value:l(o.under)},uGlow:{value:l(o.glow,o.shine)},uDisc:{value:this.disc},uSun:{value:this.sun},uSunCol:{value:l(o.sun,o.power)},uAbove:{value:l(o.above,o.air[0])},uAround:{value:l(o.around,o.air[1])},uBelow:{value:l(o.below,o.air[2])},uRim:{value:l(o.rim,1)},uEdge:{value:o.edge},uHaze:{value:new dt(...o.haze,0)},uMood:{value:new dt(o.dark||t==="sunset"||t==="storm"?1:0,o.lamps,o.shade,o.through)},uNoise:{value:F0()},uLeaves:{value:U0()},uNear:{value:null},uFar:{value:null},uNearAt:{value:new Mt},uFarAt:{value:new Mt},uGrid:{value:new dt},uShades:{value:new Ve},uLampA:{value:this.fields[0]},uLampB:{value:this.fields[1]},uLampAt:{value:new Y(0,0,1/Bs)}};let p=(f,g)=>{let x=new ko(l(o.sun),0);return x.castShadow=!0,x.shadow.camera.layers.set(f),Object.assign(x.shadow.camera,{left:-g/2,right:g/2,top:g/2,bottom:-g/2,near:1,far:420}),x.shadow.camera.updateProjectionMatrix(),this.node.add(x,x.target),x};this.near=p(q0,this.how.wide),this.near.shadow.camera.layers.enable(0),this.near.intensity=o.power*Math.PI,this.far=p(X0,Bc),this.far.shadow.autoUpdate=!1;let d=new Uo(l(o.above),l(o.below),o.air[0]*Math.PI);this.node.add(d),this.halos=new Yt(vy(),_y(this.shared)),this.halos.frustumCulled=!1,this.halos.renderOrder=41,this.halos.visible=o.lamps>0,this.node.add(this.halos),this.detail(3)}get dark(){return this.is.dark}lab(e){if(e==="main"||e==="pop"){let[t,n,s]=vs(this.theme[e]),r=Math.min(.88,Math.max(.4,t)),o=Math.min(1,.175/(Math.hypot(n,s)||1));return[r,n*o,s*o]}return e in ia?ia[e]:vs(e)}color(e){let t=this.lab(e);return _s(this.dark?dn(t,this.is.above,.07):t)}surface(e){var n;let t=e==="metal"||e==="glow"?"body":e;return(n=this.kinds)[t]??(n[t]=t==="leaf"?V0(this.shared,this.smooth):(t==="falls"?H0:t==="glass"?G0:t==="ghost"?z0:k0)(this.shared))}shade(e){var n,s;let t=e==="leaf";return(n=this.kinds)[s=t?"swaying":"depth"]??(n[s]=W0(this.shared,t))}lamp(e,t,n){let s={at:new Y(...e),color:new je(...this.color(t)),reach:n,much:1};return this.lit.add(s),this.stale=!0,{move:r=>{s.at.x===r[0]&&s.at.y===r[1]&&s.at.z===r[2]||(s.at.set(...r),this.stale=!0)},dim:r=>{Math.abs(s.much-r)<.02||(s.much=r,this.stale=!0)},drop:()=>{this.lit.delete(s),this.stale=!0}}}moved(){this.still=!0}detail(e){this.how=Y0[e];let{near:t,far:n,how:s}=this,[r,o]=[t.shadow,n.shadow];t.castShadow=s.near>0,s.near&&r.mapSize.x!==s.near&&r.mapSize.set(s.near,s.near),Object.assign(r.camera,{left:-s.wide/2,right:s.wide/2,top:s.wide/2,bottom:-s.wide/2}),r.camera.updateProjectionMatrix(),o.mapSize.x!==s.far&&(o.mapSize.set(s.far,s.far),this.still=!0);let[a,l]=[s.near?s.wide/s.near:0,Bc/s.far];this.shared.uGrid.value.set(a*1.1,s.near?1.15/s.near:0,l*.85,1/s.far)}stand(e,t,n){let[s,r]=[$0.crossVectors(xy,this.sun).normalize(),gy.crossVectors(this.sun,$0).normalize()],[o,a]=[t.dot(s),t.dot(r)];e.target.position.copy(t).addScaledVector(s,Math.round(o/n)*n-o).addScaledVector(r,Math.round(a/n)*n-a),e.position.copy(e.target.position).addScaledVector(this.sun,200),e.updateMatrixWorld(),e.target.updateMatrixWorld()}update(e,t,n,s=null){let{shared:r,near:o,far:a,how:l}=this,c=Math.min(.2,Math.max(0,e-this.last));this.last=e,r.uTime.value=e,s?r.uWho.value.set(s.x,s.y,s.z,1):r.uWho.value.w=0,n.layers.enable(X0),n.layers.enable(q0),l.near&&this.stand(o,t,l.wide/l.near),this.wait-=c;let h=Math.hypot(t.x-this.shown.x,t.z-this.shown.z)>Bc*.2;(this.still&&this.wait<=0||h)&&(this.still=!1,this.wait=.2,this.shown.copy(t),this.stand(a,t,Bc/l.far),a.shadow.needsUpdate=!0);let[p,d]=[o.shadow.map?.depthTexture??null,a.shadow.map?.depthTexture??null];r.uNear.value=p,r.uFar.value=d,r.uNearAt.value=o.shadow.matrix,r.uFarAt.value=a.shadow.matrix,r.uShades.value.set(p&&l.near?1:0,d?1:0),this.is.lamps>0&&this.glow(t,n)}glow(e,t){let{middle:n,sum:s,lit:r}=this;if(Math.hypot(e.x-n.x,e.z-n.y)>14){let h=Bs/Jn;n.set(Math.round(e.x/h)*h,Math.round(e.z/h)*h),this.stale=!0}if(this.stale){this.stale=!1,s.fill(0);let h=Bs/Jn,[p,d]=[n.x-Bs/2,n.y-Bs/2];for(let x of r){let u=x.reach;if(x.much<=0||Math.abs(x.at.x-n.x)>Bs/2+u||Math.abs(x.at.z-n.y)>Bs/2+u)continue;let[m,_]=[Math.max(0,Math.floor((x.at.x-u-p)/h)),Math.min(Jn-1,Math.ceil((x.at.x+u-p)/h))],[M,y]=[Math.max(0,Math.floor((x.at.z-u-d)/h)),Math.min(Jn-1,Math.ceil((x.at.z+u-d)/h))];for(let S=M;S<=y;S++)for(let b=m;b<=_;b++){let[v,w]=[x.at.x-(p+(b+.5)*h),x.at.z-(d+(S+.5)*h)],C=1-(v*v+w*w)/(u*u);if(C<=0)continue;let A=C*C*x.much,R=(S*Jn+b)*7;s[R]+=x.color.r*A,s[R+1]+=x.color.g*A,s[R+2]+=x.color.b*A;let L=Math.hypot(v,w)+.7;s[R+3]+=v/L*A,s[R+4]+=w/L*A,s[R+5]+=x.at.y*A,s[R+6]+=A}}let[f,g]=this.fields.map(x=>x.image.data);for(let x=0;x<Jn*Jn;x++){let[u,m]=[x*7,x*4],_=s[u+6],M=y=>Math.min(255,Math.max(0,Math.round(y*255)));f[m]=M(Math.sqrt(s[u]/1.6)),f[m+1]=M(Math.sqrt(s[u+1]/1.6)),f[m+2]=M(Math.sqrt(s[u+2]/1.6)),f[m+3]=M(Math.min(1,_*6)),g[m]=M(.502+(_?s[u+3]/_:0)*.5),g[m+1]=M(.502+(_?s[u+4]/_:0)*.5),g[m+2]=M(((_?s[u+5]/_:0)+16)/64),g[m+3]=255}for(let x of this.fields)x.needsUpdate=!0;this.shared.uLampAt.value.set(n.x,n.y,1/Bs)}let o=this.halos.geometry,[a,l]=[o.getAttribute("at"),o.getAttribute("glow")],c=0;for(let h of r){if(c>=a.count)break;h.much<=0||h.at.distanceTo(t.position)>140||(a.setXYZW(c,h.at.x,h.at.y,h.at.z,h.reach),l.setXYZ(c++,h.color.r*h.much,h.color.g*h.much,h.color.b*h.much))}o.instanceCount=c,a.needsUpdate=l.needsUpdate=!0}dress(e){e.traverse(t=>{let n=t;if(!n.isMesh)return;let s=r=>{let o=yy(r,this.shared);return this.dressed.push(o),o};n.material=Array.isArray(n.material)?n.material.map(s):s(n.material),n.castShadow=!0})}drop(){for(let e of[...Object.values(this.kinds),...this.dressed])e?.dispose();for(let e of["uNoise","uLeaves"])this.shared[e].value.dispose();for(let e of this.fields)e.dispose();for(let e of[this.near,this.far])e.shadow.dispose();this.halos.geometry.dispose(),this.halos.material.dispose(),this.node.removeFromParent()}};function vy(){let i=new fs,e=new ds(2,2);i.index=e.index,i.setAttribute("position",e.getAttribute("position"));for(let[t,n]of[["at",4],["glow",3]]){let s=new Wi(new Float32Array(96*n),n);s.setUsage(gs),i.setAttribute(t,s)}return i.instanceCount=0,i}var _y=i=>new Et({uniforms:{...i},transparent:!0,depthWrite:!1,blending:zo,side:vn,vertexShader:`
      attribute vec4 at;attribute vec3 glow;varying vec2 q;varying vec3 c;uniform vec4 uHaze,uMood;
      void main(){q=position.xy;vec4 e=viewMatrix*vec4(at.xyz,1.);float d=-e.z;
      c=glow*uMood.y*exp(-max(d-uHaze.x,0.)/uHaze.y*.6)*smoothstep(.3,1.6,d);
      e.xyz*=1.-min(.45,d*.3)/max(d,.01);
      e.xy+=position.xy*(.32+at.w*.26);gl_Position=projectionMatrix*e;}`,fragmentShader:`
      varying vec2 q;varying vec3 c;
      void main(){float r=length(q);float k=max(1.-r,0.);gl_FragColor=vec4(c*(k*k*k*.34+exp(-r*r*46.)*.5),1.);}`});function yy(i,e){let{map:t,vertexColors:n,transparent:s,opacity:r,alphaTest:o,side:a}=i,l=new Do({map:t,vertexColors:n,transparent:s,opacity:r,alphaTest:o,side:a});i.color&&l.color.copy(i.color),i.emissive&&(l.emissive.copy(i.emissive),l.emissiveMap=i.emissiveMap,l.emissiveIntensity=i.emissiveIntensity);let c=Math.min(.7,Math.max(0,.75-(i.roughness??1)));return l.onBeforeCompile=h=>{Object.assign(h.uniforms,e),h.vertexShader=`varying vec3 vAt;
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
${Zi}${Ci}${xs}${Zr}`).replace("#include <opaque_fragment>",`vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float got;
        outgoingLight=air(lit(diffuseColor.rgb,wn,normalize(cameraPosition-vAt),vAt,1.,${c.toFixed(2)},uEdge,got)+totalEmissiveRadiance,vAt);
        #include <opaque_fragment>
        gl_FragColor.rgb=soften(gl_FragColor.rgb);`)},l.customProgramCacheKey=()=>`zwo-guest-${c.toFixed(2)}`,l}var Yu=(i,e,t,n,s)=>new qu(i,e,t,n,s);var{PI:kc,abs:Tt,atan2:sn,cos:kt,floor:Kn,hypot:Zt,max:$t,min:yn,pow:Gn,round:ys,sign:e3,sin:ke,sqrt:ra}=Math,zc=kc*2,Qn=(i,e=0,t=1)=>yn(t,$t(e,i)),Pe=(i,e,t)=>i+(e-i)*t,ge=(i,e,t)=>{let n=Qn((t-i)/(e-i));return n*n*(3-2*n)},Vc=i=>i*kc/180;function $u(i,e,t,n=0){let[s,r,o]=[Kn(i),Kn(e),Kn(t)],a=d=>d*d*(3-2*d),[l,c,h]=[a(i-s),a(e-r),a(t-o)],p=0;for(let d=0;d<8;d++){let[f,g,x]=[d&1,d>>1&1,d>>2],u=Math.imul(s+f+311,668265263)^Math.imul(r+g+577,374761393)^Math.imul(o+x+911,1274126177)^Math.imul(n+5,2147483647);u=Math.imul(u^u>>>13,1274126177),u=(u^u>>>16)>>>0,p+=(u/2147483648-1)*(f?l:1-l)*(g?c:1-c)*(x?h:1-h)}return p}var jn=class i{constructor(e,t,n=null,s=null){this.p=e;this.i=t;this.n=n;this.cut=s}get count(){return this.p.length/3}each(e){let{p:t}=this;for(let n=0;n<t.length;n+=3)[t[n],t[n+1],t[n+2]]=e(t[n],t[n+1],t[n+2],n/3);return this}at(e,t,n){return this.each((s,r,o)=>[s+e,r+t,o+n])}size(e,t=e,n=e){return this.n&&(this.n=this.n.map((s,r)=>s/[e,t,n][r%3])),e*t*n<0&&this.flip(),this.each((s,r,o)=>[s*e,r*t,o*n])}spin(e,t,n){let[s,r]=[kt(Vc(n)),ke(Vc(n))];for(let o of this.n?[this.p,this.n]:[this.p])for(let a=0;a<o.length;a+=3){let[l,c]=[o[a+e],o[a+t]];o[a+e]=l*s-c*r,o[a+t]=l*r+c*s}return this}turn(e){return this.spin(2,0,e)}tip(e){return this.spin(1,2,e)}lean(e){return this.spin(0,1,e)}from(e,t){let n=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],s=Zt(n[0],n[2]);return this.tip(sn(s,n[1])*180/kc).turn(sn(n[0],n[2])*180/kc).at(...e)}rough(e,t=1,n=1){return this.each((s,r,o)=>[s+$u(s/t,r/t,o/t,n)*e,r+$u(s/t,r/t,o/t,n+31)*e,o+$u(s/t,r/t,o/t,n+67)*e])}flip(){for(let e=0;e<this.i.length;e+=3)[this.i[e],this.i[e+1]]=[this.i[e+1],this.i[e]];return this}copy(){return new i(this.p.slice(),this.i.slice(),this.n?.slice()??null,this.cut?.slice()??null)}with(...e){for(let t of e){let n=this.count;this.p=this.p.concat(t.p),this.i=this.i.concat(t.i.map(s=>s+n))}return this}normals(){if(this.n){let s=new Float32Array(this.n);for(let r=0;r<s.length;r+=3){let o=Zt(s[r],s[r+1],s[r+2])||1;s[r]/=o,s[r+1]/=o,s[r+2]/=o}return s}let{p:e,i:t}=this,n=new Float32Array(e.length);for(let s=0;s<t.length;s+=3){let[r,o,a]=[t[s]*3,t[s+1]*3,t[s+2]*3],[l,c,h]=[e[o]-e[r],e[o+1]-e[r+1],e[o+2]-e[r+2]],[p,d,f]=[e[a]-e[r],e[a+1]-e[r+1],e[a+2]-e[r+2]],[g,x,u]=[c*f-h*d,h*p-l*f,l*d-c*p];for(let m of[r,o,a])n[m]+=g,n[m+1]+=x,n[m+2]+=u}for(let s=0;s<n.length;s+=3){let r=Zt(n[s],n[s+1],n[s+2])||1;n[s]/=r,n[s+1]/=r,n[s+2]/=r}return n}};function en(i,e){let t=i.length-1;return Array.from({length:e+1},(n,s)=>{let r=s/e*t,o=yn(t-1,Kn(r)),a=r-o,[l,c,h,p]=[i[$t(0,o-1)],i[o],i[o+1],i[yn(t,o+2)]];return c.map((d,f)=>{let[g,x,u,m]=[l[f],c[f],h[f],p[f]];return x+.5*a*(u-g+a*(2*g-5*x+4*u-m+a*(3*(x-u)+m-g)))})})}function xt(i,e,t=7,{flat:n=1,open:s=!1,twist:r=0,round:o=!0}={}){let a=i.length-1,l=[],c=[],h=M=>typeof e=="number"?e:e(M),p=[0,1,0],d=M=>{let y=Zt(...M)||1;return[M[0]/y,M[1]/y,M[2]/y]},f=(M,y)=>[M[1]*y[2]-M[2]*y[1],M[2]*y[0]-M[0]*y[2],M[0]*y[1]-M[1]*y[0]],g=M=>{let[y,S]=[i[$t(0,M-1)],i[yn(a,M+1)]];return d([S[0]-y[0],S[1]-y[1],S[2]-y[2]])},x=g(0);Tt(x[1])>.9&&(p=[0,0,Tt(x[1])>.9?1:0]);let u=[],m=(M,y,S,b,v,w)=>{u.push(l.length/3);for(let C=0;C<t;C++){let A=C/t*zc+w,[R,L]=[kt(A)*b,ke(A)*v];l.push(M[0]+y[0]*R+S[0]*L,M[1]+y[1]*R+S[1]*L,M[2]+y[2]*R+S[2]*L)}},_=[0,0];for(let M=0;M<=a;M++){let y=g(M),S=d(f(p,y)),b=d(f(y,S));p=b;let v=$t(1e-4,h(M/a)),w=i[M],C=Vc(r)*(M/a),A=L=>{let P=v*.62*L;m([w[0]+y[0]*P,w[1]+y[1]*P,w[2]+y[2]*P],S,b,v*.72,v*.72*n,C)},R=L=>{let P=v*(o?.92:0)*L;_[L<0?0:1]=l.length/3,l.push(w[0]+y[0]*P,w[1]+y[1]*P,w[2]+y[2]*P)};M===0&&!s&&(R(-1),o&&A(-1)),m(w,S,b,v,v*n,C),M===a&&!s&&(o&&A(1),R(1))}for(let M=0;M+1<u.length;M++)for(let y=0;y<t;y++){let[S,b]=[u[M]+y,u[M]+(y+1)%t],[v,w]=[u[M+1]+y,u[M+1]+(y+1)%t];c.push(S,b,v,b,w,v)}if(!s){let[M,y]=[u[0],u[u.length-1]];for(let S=0;S<t;S++)c.push(_[0],M+(S+1)%t,M+S,_[1],y+S,y+(S+1)%t)}return new jn(l,c)}function ct(i,e=3){let t=(1+ra(5))/2,n=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]],s=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],r=[],o=[],a=new Map,[l,c,h]=typeof i=="number"?[i,i,i]:i,p=(d,f,g)=>{let x=Zt(d,f,g),u=`${(d/x).toFixed(4)},${(f/x).toFixed(4)},${(g/x).toFixed(4)}`,m=a.get(u);return m===void 0&&(m=r.length/3,r.push(d/x*l,f/x*c,g/x*h),a.set(u,m)),m};for(let d=0;d<s.length;d+=3){let[f,g,x]=[n[s[d]],n[s[d+1]],n[s[d+2]]],u=(m,_)=>{let[M,y]=[m/e,_/e],S=[0,1,2].map(b=>f[b]*(1-M-y)+g[b]*M+x[b]*y);return p(S[0],S[1],S[2])};for(let m=0;m<e;m++)for(let _=0;_<e-m;_++)o.push(u(m,_),u(m+1,_),u(m,_+1)),_+m+1<e&&o.push(u(m+1,_),u(m+1,_+1),u(m,_+1))}return new jn(r,o)}function Ji(i,e,t=20,n=7,s=[0,360]){let r=s[1]-s[0]>=360,o=Array.from({length:t+1},(c,h)=>{let p=Vc(Pe(s[0],s[1],h/t));return[ke(p)*i,0,kt(p)*i]});if(!r)return xt(o,e,n);let a=[],l=[];for(let c=0;c<t;c++){let h=c/t*zc;for(let p=0;p<n;p++){let d=p/n*zc,f=i+kt(d)*e;a.push(ke(h)*f,ke(d)*e,kt(h)*f);let[g,x]=[(c+1)%t*n,(p+1)%n];l.push(c*n+p,g+p,c*n+x,g+p,g+x,c*n+x)}}return new jn(a,l)}function Gc(i,e,t=e*.4,n=[0,0],s=0){let r=i.length,o=[],a=[],l=i.map(([f,g],x)=>{let[u,m]=[i[(x+r-1)%r],i[(x+1)%r]],[_,M]=[m[0]-u[0],m[1]-u[1]],y=Zt(_,M)||1;return[f+M/y*-t,g-_/y*-t]}),c=e/2;for(let[f,g]of[[l,-c],[i,-c+t],[i,c-t],[l,c]])for(let[x,u]of f)o.push(x,g,u);for(let f=0;f<3;f++)for(let g=0;g<r;g++){let x=(g+1)%r;a.push(f*r+g,f*r+x,(f+1)*r+g,f*r+x,(f+1)*r+x,(f+1)*r+g)}let h=s?[.78,.52,.26]:[];for(let[f,g]of[[-1,0],[1,3*r]]){let x=g;for(let m of h){let _=o.length/3;for(let[M,y]of l)o.push(n[0]+(M-n[0])*m,f*(c+s*(1-m*m)),n[1]+(y-n[1])*m);for(let M=0;M<r;M++){let y=(M+1)%r;a.push(...f>0?[x+M,x+y,_+M,x+y,_+y,_+M]:[x+y,x+M,_+M,x+y,_+M,_+y])}x=_}let u=o.length/3;o.push(n[0],f*(c+s),n[1]);for(let m=0;m<r;m++)a.push(u,...f>0?[x+m,x+(m+1)%r]:[x+(m+1)%r,x+m])}let p=new jn(o,a),d=0;for(let f=0;f<r;f++)d+=i[f][0]*i[(f+1)%r][1]-i[(f+1)%r][0]*i[f][1];return d>0?p.flip():p}function by(i,e=2,t=.25){let n=i.map(([s,r])=>[s,r]);for(let s=0;s<e;s++)n=n.flatMap((r,o)=>{let a=n[(o+1)%n.length];return[[Pe(r[0],a[0],t),Pe(r[1],a[1],t)],[Pe(r[0],a[0],1-t),Pe(r[1],a[1],1-t)]]});return n}var Z0=(i,e,t=5,n=2)=>by(Array.from({length:t*2},(s,r)=>{let o=r/(t*2)*zc,a=r%2?e*.97:i*1.12;return[ke(o)*a,kt(o)*a]}),yn(n,3),.23);var My=Array.from({length:22},(e,t)=>{let n=1-2*(t+.5)/22,s=ra(1-n*n),r=t*2.399963;return[kt(r)*s,n,ke(r)*s]});function J0(i,e,t){let n=[1e9,1e9,1e9],s=[-1e9,-1e9,-1e9];for(let{p:h}of i)for(let p=0;p<h.length;p++)n[p%3]=yn(n[p%3],h[p]),s[p%3]=$t(s[p%3],h[p]);let r=$t(s[0]-n[0],s[1]-n[1],s[2]-n[2],.01)/e,o=e+3,a=new Uint8Array(o*o*o),l=(h,p,d)=>{let[f,g,x]=[Kn((h-n[0])/r)+1,Kn((p-n[1])/r)+1,Kn((d-n[2])/r)+1];return f<0||g<0||x<0||f>=o||g>=o||x>=o?-1:(x*o+g)*o+f};for(let{p:h,i:p}of i)for(let d=0;d<p.length;d+=3){let[f,g,x]=[p[d]*3,p[d+1]*3,p[d+2]*3],u=(_,M)=>Zt(h[_]-h[M],h[_+1]-h[M+1],h[_+2]-h[M+2]),m=yn(24,$t(1,Math.ceil($t(u(f,g),u(g,x),u(x,f))/r*1.3)));for(let _=0;_<=m;_++)for(let M=0;M<=m-_;M++){let[y,S]=[_/m,M/m],b=w=>h[f+w]+(h[g+w]-h[f+w])*y+(h[x+w]-h[f+w])*S,v=l(b(0),b(1),b(2));v>=0&&(a[v]=1)}}let c=[1.5,2.6,4,6,9].map(h=>h*r);return(h,p)=>{let[d,f]=[0,0],[g,x,u]=[h[0]+p[0]*r*1.05,h[1]+p[1]*r*1.05,h[2]+p[2]*r*1.05];for(let m of My){let _=m[0]*p[0]+m[1]*p[1]+m[2]*p[2];if(_<.1)continue;f+=_;let M=1;for(let y=0;y<c.length;y++){let[S,b,v]=[g+m[0]*c[y],x+m[1]*c[y],u+m[2]*c[y]];if(t&&b<0){M=yn(M,.45+.13*y);break}let w=l(S,b,v);if(w>=0&&a[w]){M=.1+.15*y;break}}d+=_*M}return f?d/f:1}}function K0(i,e,t){let{p:n,i:s,count:r}=i,o=new Float32Array(r);for(let c=0;c<r;c++)o[c]=t([n[c*3],n[c*3+1],n[c*3+2]],[e[c*3],e[c*3+1],e[c*3+2]]);let[a,l]=[Float32Array.from(o,c=>c*2),new Float32Array(r).fill(2)];for(let c=0;c<s.length;c+=3)for(let[h,p]of[[s[c],s[c+1]],[s[c+1],s[c+2]],[s[c+2],s[c]]])a[h]+=o[p],a[p]+=o[h],l[h]++,l[p]++;return a.map((c,h)=>c/l[h])}var pt=Math.PI,ne={root:0,spine:1,chest:2,head:3,upper:4,fore:5,hand:6,fingers:7,tips:8,index:9,indexTip:10,thumb:11,thigh:20,shin:21,foot:22,toe:23,hairBack:28,hairLeft:29,hairRight:30,hairTop:31,skirtFront:32,skirtBack:33,skirtLeft:34,skirtRight:35},zs=36,ks=8,ur=4,Lt={root:.6,spine:.69,chest:.81,neck:1.055,head:1.308,shoulderX:.146,shoulderY:.962,upper:.205,fore:.19,hipX:.074,hipY:.565,thigh:.25,shin:.232,ankle:.083,toeZ:.078},ae=Lt,gi=(()=>{let i=new Float32Array(zs*3),e=(t,n,s,r=0)=>i.set([n,s,r],t*3);e(ne.root,0,ae.root),e(ne.spine,0,ae.spine),e(ne.chest,0,ae.chest),e(ne.head,0,ae.neck);for(let t of[0,1]){let[n,s,r]=[t?-1:1,t*ks,t*ur],o=ae.shoulderY-ae.upper-ae.fore;e(ne.upper+s,n*ae.shoulderX,ae.shoulderY),e(ne.fore+s,n*ae.shoulderX,ae.shoulderY-ae.upper),e(ne.hand+s,n*ae.shoulderX,o),e(ne.fingers+s,n*(ae.shoulderX-.002),o-.068),e(ne.tips+s,n*(ae.shoulderX-.002),o-.097),e(ne.index+s,n*(ae.shoulderX-.002),o-.068,.027),e(ne.indexTip+s,n*(ae.shoulderX-.002),o-.097,.027),e(ne.thumb+s,n*(ae.shoulderX-.008),o-.022,.026),e(ne.thigh+r,n*ae.hipX,ae.hipY),e(ne.shin+r,n*ae.hipX,ae.hipY-ae.thigh),e(ne.foot+r,n*ae.hipX,ae.ankle),e(ne.toe+r,n*ae.hipX,.02,ae.toeZ)}return e(ne.hairBack,0,ae.head-.02,-.17),e(ne.hairLeft,.19,ae.head+.02,-.03),e(ne.hairRight,-.19,ae.head+.02,-.03),e(ne.hairTop,0,ae.head+.17,-.03),e(ne.skirtFront,0,.66,.1),e(ne.skirtBack,0,.66,-.1),e(ne.skirtLeft,.13,.66,0),e(ne.skirtRight,-.13,.66,0),i})(),Ue={skin:0,cloth:1,print:2,hair:3,face:4,hard:5},Wt={samakaka:0,rounds:1,waves:2,stripes:3,dots:4,zigzag:5,knit:6,denim:7,number:8},_t={sleek:0,curl:1,braid:2},mn=(i,e,t)=>t<=0?[[i,1]]:t>=1?[[e,1]]:[[i,1-t],[e,t]],Pt=([,i])=>{let e=ne;return i<.755?mn(e.root,e.spine,ge(.6,.745,i)):i<1?mn(e.spine,e.chest,ge(.77,.9,i)):mn(e.chest,e.head,ge(1.03,1.12,i))},Q0=i=>([,e])=>{let t=i*ks,n=ae.shoulderY-e;return n<ae.upper+.06?mn(ne.upper+t,ne.fore+t,ge(ae.upper-.05,ae.upper+.05,n)):mn(ne.fore+t,ne.hand+t,ge(ae.upper+ae.fore-.02,ae.upper+ae.fore+.018,n))},oa=i=>([,e])=>{let t=i*ur;if(e>ae.hipY-.12)return mn(ne.thigh+t,ne.root,ge(ae.hipY-.01,ae.hipY+.06,e));let n=ae.hipY-e;return n<ae.thigh+.07?mn(ne.thigh+t,ne.shin+t,ge(ae.thigh-.055,ae.thigh+.055,n)):mn(ne.shin+t,ne.foot+t,ge(ae.hipY-ae.ankle-.03,ae.hipY-ae.ankle+.02,n))},Sy=i=>([,e,t])=>{let n=i*ur;return e>ae.ankle+.02?mn(ne.foot+n,ne.shin+n,ge(ae.ankle+.01,ae.ankle+.07,e)):mn(ne.foot+n,ne.toe+n,ge(ae.toeZ-.025,ae.toeZ+.03,t))},Xc=(i,e)=>([t,n,s])=>{let r=ge(i,e,n),o=Zt(t,s)||1,[a,l]=[t/o,s/o],c=[[ne.root,1-r]],h=a*a;return c.push([l>0?ne.skirtFront:ne.skirtBack,r*(1-h)],[a>0?ne.skirtLeft:ne.skirtRight,r*h]),c},Hc=[[.48,.1,.09,-.004],[.53,.134,.114,-.008],[.59,.147,.124,-.009],[.65,.143,.119,0],[.72,.135,.113,.008],[.79,.136,.11,.007],[.86,.143,.109,.002],[.92,.144,.104,-.003],[.97,.13,.093,-.008],[1.003,.1,.078,-.01],[1.026,.072,.066,-.009],[1.045,.061,.06,-.006],[1.12,.058,.058,0]];function It(i){let e=0;for(;e<Hc.length-2&&i>Hc[e+1][0];)e++;let[t,n]=[Hc[e],Hc[e+1]],s=ge(t[0],n[0],i)*.5+Qn((i-t[0])/(n[0]-t[0]))*.5;return[Pe(t[1],n[1],s),Pe(t[2],n[2],s),Pe(t[3],n[3],s)]}function Rn(i,e,t=.88,n=[!1,!1]){let s=[],r=[],o=a=>Math.sign(a)*Tt(a)**t;for(let[a,l,c,h=0,p=0]of i)for(let d=0;d<e;d++){let f=d/e*pt*2;s.push(o(ke(f))*l+p,a,o(kt(f))*c+h)}for(let a=0;a+1<i.length;a++)for(let l=0;l<e;l++){let[c,h]=[a*e+l,a*e+(l+1)%e],[p,d]=[c+e,h+e];(i[a+1][0]>=i[a][0]||i[a+1][1]!==i[a][1])&&r.push(c,h,p,h,d,p)}return n.forEach((a,l)=>{if(!a)return;let c=l?i.length-1:0,h=s.length/3;s.push(i[c][4]??0,i[c][0],i[c][3]??0);for(let p=0;p<e;p++){let[d,f]=[c*e+p,c*e+(p+1)%e];r.push(h,...l?[d,f]:[f,d])}}),new jn(s,r)}var Zu=(i,e)=>[...i,...e.flatMap(t=>[t-6e-4,t+6e-4])].sort((t,n)=>t-n);function ei(i,e,t,n,s,r=[]){let o=[],a=(l,c)=>{let[h,p,d]=It(l);return[l,h+c,p+c,d]};o.push(a(i+.012,t(i,0)-.016),a(i,t(i,0)-.004));for(let l of Zu(Array.from({length:s+1},(c,h)=>Pe(i+.008,e,h/s)),r))o.push(a(l,t(l,(l-i)/(e-i))));return o.push(a(e+.004,t(e,1)-.006),a(e-.012,t(e,1)-.012)),Rn(o,n)}function wy(i,e,t,n,s,r,o=0,a=[]){let l=(i?-1:1)*ae.shoulderX,c=[],h=(d,f,g=1)=>[ae.shoulderY-d,f*g,f,-.002,l];c.push(h(e-.012,n-.012),h(e,n-.004));for(let d of Zu(Array.from({length:r+1},(f,g)=>Pe(.02,e-.006,g/r)),a).reverse()){let f=d/e,g=Pe(t,n,ge(0,1,f))+(o&&f>.9?o:0);c.push(h(d,g))}let p=i?-1:1;for(let[d,f,g]of[[-.006,.93,.004],[-.024,.74,.017],[-.036,.42,.034]])c.push([ae.shoulderY-d,t*f,t*f*1.02,-.002,l-p*g]);return Rn(c,s,1,[!1,!0])}function Ay(i,e,t,n,s){let r=(i?-1:1)*ae.hipX,o=[],a=(l,c)=>{let[h,p]=Ki(l),d=ge(.38,.53,l);return[l,h+c,Pe(h,.112,d)+c,Pe(p,-.006,d),r]};o.push(a(e+.014,t(e)-.014),a(e,t(e)-.004));for(let l=0;l<=s;l++){let c=Pe(e+.008,.6,l/s);o.push(a(c,t(c)))}return Rn(o,n,1,[!1,!0])}var Wc=[[.05,.036,-.006],[.1,.037,-.006],[.16,.044,-.01],[.23,.05,-.008],[.29,.047,.002],[.33,.051,.004],[.42,.061,0],[.52,.071,-.004],[.6,.066,-.006]];function Ki(i){let e=0;for(;e<Wc.length-2&&i>Wc[e+1][0];)e++;let[t,n]=[Wc[e],Wc[e+1]],s=Qn((i-t[0])/(n[0]-t[0]));return[Pe(t[1],n[1],s),Pe(t[2],n[2],s)]}var ft=ae.head;function Ju(i,e,t,n=0){let s=ge(.05,-1,e),r=Gn($t(0,1-Tt(e+.34)/.6),2)*(t>-.2?1:.4),o=1+.13*ge(-.15,-.72,e)*(1-ge(-.8,-1,e)),a=.216*(1-.1*s*s)*o+.009*r+n,l=(t>0?.206*(1-.04*s)*(1+(o-1)*.7)+.004*r:.212)+n,c=(e>0?.24:.232)+n;return[i*a,ft+e*c,t*l]}var Ge=(i,e,t=0)=>{let[n,s]=[i*pt/180,e*pt/180];return Ju(ke(n)*kt(s),ke(s),kt(n)*kt(s),t)},hr=[[0,35],[28,34],[50,27],[66,13],[78,2],[92,0],[106,-10],[126,-26],[152,-35],[180,-36]];function ni(i){let e=Tt(((i+180)%360+360)%360-180),t=0;for(;t<hr.length-2&&e>hr[t+1][0];)t++;let n=Qn((e-hr[t][0])/(hr[t+1][0]-hr[t][0]));return Pe(hr[t][1],hr[t+1][1],n*n*(3-2*n))}function Hn(i,e,t,n=ni){let s=[0,.035,...Array.from({length:t},(a,l)=>.035+.965*((l+1)/t)**.9)],r=[],o=[];s.forEach((a,l)=>{if(l===s.length-1){r.push(...Ge(0,90,i(0,1)));return}for(let c=0;c<e;c++){let h=c/e*360,p=i(h,a);r.push(...Ge(h,Pe(n(h),90,a),l===0?-.006:l===1?p*.72:p))}});for(let a=0;a+1<s.length;a++)for(let l=0;l<e;l++){let[c,h]=[a*e+l,a*e+(l+1)%e];a+2===s.length?o.push(c,h,(a+1)*e):o.push(c,h,c+e,h,h+e,c+e)}return new jn(r,o)}function Ty(i,e,t){let{p:n,i:s}=i,r=Array.from({length:i.count},(a,l)=>e([n[l*3],n[l*3+1],n[l*3+2]])),o=new Map;if(i.n)return r;for(let a=0;a<s.length;a+=3){let l=[0,1,2].map(h=>r[s[a+h]][0]),c=$t(...l);if(!(c-yn(...l)<t/2))for(let h=0;h<3;h++){if(c-l[h]<t/2)continue;let p=s[a+h],d=o.get(p);d===void 0&&(d=r.length,o.set(p,d),n.push(n[p*3],n[p*3+1],n[p*3+2]),r.push([r[p][0]+t,r[p][1]])),s[a+h]=d}}if(o.size){let a=i.normals();for(let[l,c]of o)for(let h=0;h<3;h++){let p=a[l*3+h]+a[c*3+h];a[l*3+h]=a[c*3+h]=p}i.n=Array.from(a)}return r}var $c=class{constructor(e,t=1){this.near=e;this.fine=t;this.all=[]}n(e,t=$t(3,ys(e*.5))){return this.near?ys(Pe(t,e,this.fine)):t}add(e,t){return this.all.push({shape:e,wear:t}),this}press(e,t,n){for(let{shape:s}of this.all.slice(e))s.each((r,o,a)=>{let l=t([r,o,a]);if(l<=-1)return[r,o,a];let[c,h,p]=[r/.216,(o-ft)/.24,a/.21],d=Zt(c,h,p)||1,f=l>=1?n:Pe(n,.16,Gn((1-l)/2,1.6));return(d-1)*.215<=f?[r,o,a]:Ju(c/d,h/d,p/d,f)})}get size(){return this.all.length}done(){let e=this.all.map(({shape:u,wear:m})=>m.uv&&m.turn?Ty(u,m.uv,m.turn):null),t=this.all.reduce((u,m)=>u+m.shape.count,0),n=this.all.reduce((u,m)=>u+m.shape.i.length,0),s=J0(this.all.filter(u=>!u.wear.free).map(u=>u.shape),this.near?34:18,!1),[r,o,a,l,c,h,p]=[new Float32Array(t*3),new Int8Array(t*4),new Uint8Array(t*4),new Uint8Array(t*4),new Uint8Array(t*4),new Uint8Array(t*4),new Float32Array(t*2)],d=new Uint16Array(n),[f,g]=[0,0];for(let[u,{shape:m,wear:_}]of this.all.entries()){let{p:M,i:y}=m,S=m.normals();r.set(M,f*3);for(let v=0;v<y.length;v++)d[g+v]=y[v]+f;let b=_.open===void 0?K0(m,S,s):null;for(let v=0;v<m.count;v++){let w=[M[v*3],M[v*3+1],M[v*3+2]],C=[S[v*3],S[v*3+1],S[v*3+2]],A=(f+v)*4;o[A]=ys(C[0]*127),o[A+1]=ys(C[1]*127),o[A+2]=ys(C[2]*127);let R=Gu(typeof _.color=="function"?_.color(w,C):_.color);for(let O=0;O<3;O++)a[A+O]=ys(R[O]*255);a[A+3]=ys(Qn(b?.3+.8*Gn(b[v],1.1):_.open??1)*255),l[A]=_.is??Ue.skin,l[A+1]=_.of??0;let L=e[u]?.[v]??_.uv?.(w);L&&p.set(L,(f+v)*2);let P=typeof _.bones=="number"?[[_.bones,1]]:_.bones(w),D=255;P.slice(0,4).forEach(([O,W],k)=>{let q=k===yn(3,P.length-1)?D:ys(Qn(W)*255);c[A+k]=O,h[A+k]=q,D-=q})}f+=m.count,g+=y.length}let x=new pn;return x.setAttribute("position",new wt(r,3)),x.setAttribute("normal",new wt(o,4,!0)),x.setAttribute("color",new wt(a,4,!0)),x.setAttribute("more",new wt(l,4,!1)),x.setAttribute("bone",new wt(c,4,!1)),x.setAttribute("weigh",new wt(h,4,!0)),x.setAttribute("uv",new wt(p,2)),x.setIndex(new wt(d,1)),x}},qc=([i,e,t])=>[sn(i,-t)*.13,e],Ht=pt*2,Ey=i=>([e,t,n])=>[sn(e-(i?-1:1)*ae.hipX,n)*.06,t],Cy=i=>([e,t,n])=>[sn(e-(i?-1:1)*ae.shoulderX,n)*.05,t];function Ku(i){let e=t=>{let[n,s,r]=vs(t),o=yn(1,.185/(Zt(s,r)||1));return[Qn(n,.26,.95),s*o,r*o]};return{skin:vs(_r[i.skin]??_r[2]),hair:vs($s[i.hairColor]??$s[0]),main:e(i.main),other:e(i.other)}}var Cn=Qe(.945,.018,88),Qr=Qe(.29,.02,280);function dr(i,e,t=1){let n=new $c(e===1,t),s=Ku(i);Ry(n,i,s);let r=Ly(n,i,s);return Dy(n,i,s,r),Ny(n,i,s),n.done()}function Ry(i,e,t){let n=ne.head,s=t.skin,r=h=>$e(s,-.05*h,1+.35*h,-8*h);i.add(ct(1,i.n(6,4)).each((h,p,d)=>Ju(h,p,d)),{color:s,is:Ue.face,bones:n,uv:([h,p])=>[h,p-ft]});let o=ct([.036,.021,.027],i.n(3,1)).at(0,ft-.056,.191),a=o.normals();o.n=Array.from(a,(h,p)=>h*.5+(p%3===2?.55:0)),i.add(o,{color:([,h,p])=>dn(s,r(.9),.75*ge(ft-.05,ft-.072,h)+.2*ge(.2,.216,p)),bones:n,open:.97});for(let h of[-1,1]){let p=ct([.021,.041,.03],i.n(2,1)).each((d,f,g)=>[d+(Zt(f,g)<.022?-.012*Math.sign(d||1)*(d>0?1:0):0),f,g]);i.add(p.turn(20).size(h,1,1).at(h*.216,ft-.018,-.006),{color:([d,f,g])=>Zt(f-ft+.018,g)<.02&&Tt(d)>.215?r(1.3):r(.25),bones:n})}i.add(Rn([1,1.03,1.06,1.1,1.14].map(h=>[h,It(h)[0]*.96,It(h)[1]*.96,-.006]),i.n(12,7),1),{color:s,bones:Pt});let l=i.size,c=Py(i,e,t);Iy(i,e,t,c,l)}function Py(i,e,t){let n=ne.head,s=t.hair,r=cr(e.hair*77+5),o=(x=0)=>$e(s,x),a=x=>({is:Ue.hair,of:x}),l=([x,u,m])=>[sn(x,m)*.2,u],c=i.n(26,14),h=(x,u=_t.curl)=>i.add(Hn(()=>x,c,i.n(7,4)),{color:o(),...a(u),bones:n,uv:l,turn:Ht*.2}),p=(x,u,m)=>_=>mn(n,x,.85*ge(0,m,Zt(_[0]-u[0],_[1]-u[1],_[2]-u[2]))),d=x=>([u,m,_])=>{let M=ge(x+.02,x-.3,m),y=Zt(u,_)||1,S=Qn(u/y*(u/y)*(_>-.03?1.2:.7));return[[n,1-M],[u>0?ne.hairLeft:ne.hairRight,M*S],[ne.hairBack,M*(1-S)]]},f=(x,u,m,_,M,y=.75)=>i.add(xt(en(x,i.n(6,3)),S=>u*Pe(1,y,S),i.n(6,4)),{color:M,...a(m),bones:_,uv:([S,b,v])=>[sn(S-x[0][0],v-x[0][2])*u,b]}),g=(x,u,m,_)=>{for(let M=0;M<x;M++)i.add(ct(u*(.85+r()*.3),i.n(2,1)).at(...m(M)),{color:o((r()-.5)*.05),...a(_t.curl),bones:_,uv:l,turn:Ht*.2,open:.72+r()*.28})};switch(e.hair){case 0:return{top:0,side:0};case 1:return h(.011),{top:.011,side:.011};case 2:return i.add(Hn((x,u)=>{let m=Pe(ni(x),90,u),_=ge(22,52,m),M=.36/$t(.35,ke(m*pt/180))-.24;return .005+_*Qn(M,0,.115)},c,i.n(10,5)),{color:([,x])=>dn(dn(t.skin,s,.55),s,ge(ft-.02,ft+.1,x)),...a(_t.curl),bones:n,uv:l,turn:Ht*.2}),{top:.11,side:.01};case 3:case 4:{let x=e.hair===3?.283:.345,u=[0,ft+(e.hair===3?.045:.075),-.045],m=Hn(()=>0,i.n(30,16),i.n(11,6),M=>{let y=Tt(((M+180)%360+360)%360-180);return y<60?ni(M)+2:Pe(ni(60),-24,ge(60,104,y))}),_=i.n(30,16);return m.each((M,y,S,b)=>{let v=Kn(b/_),w=[M-u[0],y-u[1],S-u[2]],C=Zt(...w)||1,A=[w[0]/C,w[1]/C,w[2]/C],R=x*(1+.035*ke(A[0]*11+1)*ke(A[1]*12+2)*ke(A[2]*11)),L=v===0?0:v===1?.3:v===2?.82:1;return[Pe(M,u[0]+A[0]*R,L),Pe(y,u[1]+A[1]*R*.97,L),Pe(S,u[2]+A[2]*R,L)]}),i.add(m,{color:([,M])=>$e(s,Pe(-.025,.04,ge(ft-.05,ft+.32,M))),...a(_t.curl),bones:p(ne.hairTop,[0,ft,0],.62),uv:l,turn:Ht*.2}),{top:x-.195,side:x-.24}}case 5:{h(.012);for(let x of[-1,1]){let u=Ge(x*112,47,.075),m=Ge(x*112,47,.012);i.add(Ji(.042,.013,i.n(12,7),i.n(5,4)).from(m,u),{color:t.main,is:Ue.cloth,bones:n}),i.add(ct(.098,i.n(5,2)).rough(.016,.05,3).at(...u),{color:([,_])=>$e(s,Pe(-.02,.03,ge(u[1]-.08,u[1]+.09,_))),...a(_t.curl),bones:p(x>0?ne.hairLeft:ne.hairRight,m,.2),uv:l,turn:Ht*.2})}return{top:.014,side:.014}}case 6:{h(.011,_t.sleek);let[x,u]=[Ge(180,74,.01),Ge(180,80,.085)];return i.add(Ji(.055,.015,i.n(14,8),i.n(6,4)).from(x,u),{color:t.other,is:Ue.cloth,bones:n}),i.add(ct([.128,.112,.124],i.n(6,3)).rough(.02,.06,8).at(u[0],u[1]+.03,u[2]),{color:([,m])=>$e(s,Pe(-.02,.035,ge(u[1]-.06,u[1]+.14,m))),...a(_t.curl),bones:p(ne.hairTop,x,.24),uv:l,turn:Ht*.2}),{top:.02,side:.012}}case 7:{h(.013,_t.braid);let x=i.n(23,11);for(let u=0;u<x;u++){let m=Pe(-116,116,u/(x-1))+180,_=ni(m)+14,[M,y]=[Ge(m,_,.012),Ge(m,_-26,.028)],S=.33+.05*ke(u*2.4),b=[y[0]*1.02,M[1]-S*.55,y[2]*1.02-.01],v=[y[0]*.98,M[1]-S,y[2]*.95-.012];f([M,y,b,v],i.near?.0165:.03,_t.braid,d(M[1]),o((r()-.5)*.03)),i.near&&u%3===1&&i.add(ct([.017,.013,.017],2).at(v[0],v[1]-.004,v[2]),{color:u%2?t.main:t.other,is:Ue.hard,of:90,bones:d(M[1])})}return{top:.015,side:.03}}case 8:{i.add(Hn((u,m)=>{let[_]=Ge(u,Pe(ni(u),90,m)),M=Tt(ke(_/.44*pt*11));return .001+.0135*Gn(M,.7)},i.n(56,26),i.n(9,4)),{color:([u])=>dn(dn(t.skin,s,.45),s,ge(.25,.6,Tt(ke(u/.44*pt*11)))),...a(_t.braid),bones:n,uv:([u,m,_])=>[u,sn(m-ft,_)*.22]});for(let u=0;u<i.n(7,4);u++){let m=180+(u-(i.n(7,4)-1)/2)*i.n(15,26),_=Ge(m,-30,.008);f([_,[_[0]*1.02,_[1]-.07,_[2]-.022],[_[0]*1,_[1]-.14,_[2]-.012]],.014,_t.braid,d(_[1]),s),i.add(ct([.016,.014,.016],i.n(2,1)).at(_[0],_[1]-.146,_[2]-.012),{color:u%2?t.main:t.other,is:Ue.hard,of:90,bones:d(_[1])})}return{top:.014,side:.014}}case 9:{h(.013,_t.braid);let x=i.n(24,12);for(let u=0;u<x;u++){let m=u/x*360+7,_=Tt((m+180)%360-180)<38,M=_?62:ni(m)+16,[y,S]=[Ge(m,M,.012),Ge(m,_?44:M-24,.026)],b=_?Ge(m,24,.022):[S[0]*1.03,ft-.17+.012*ke(u*3),S[2]*1.03];f([y,S,b],i.near?.017:.03,_t.braid,_?n:d(y[1]),o((r()-.5)*.03)),i.near&&i.add(ct([.018,.014,.018],2).at(...b),{color:[t.main,t.other,Cn][u%3],is:Ue.hard,of:90,bones:_?n:d(y[1])})}return{top:.015,side:.03}}case 10:{h(.008);let x=[[0,80],[0,50],[62,48],[-62,48],[118,50],[-118,50],[180,48],[90,16],[-90,16],[146,12],[-146,12]];for(let[u,m]of x){let[_,M]=[Ge(u,m,0),Ge(u,m,.058)],y=xt(Array.from({length:i.n(18,8)},(S,b)=>{let v=b/(i.n(18,8)-1),w=.029*(1-v*.75);return[kt(v*15)*w,v*.052,ke(v*15)*w]}),S=>.0155*(1-.3*S),i.n(6,4)).from(_,M);i.add(y,{color:s,...a(_t.braid),bones:n,uv:l,turn:Ht*.2})}return{top:.05,side:.03}}case 11:{h(.02);let x=i.n(40,20);for(let u=0;u<x;u++){let m=1-(u+.5)/x,_=u*137.5%360,M=Pe(ni(_)+12,88,m),y=Ge(_,M,.008),S=Ge(_+8*ke(u),M-2,.05),b=Ge(_+12*ke(u*2),M-17,.05);f([y,S,b],i.near?.0175:.03,_t.braid,p(ne.hairTop,[0,ft,0],.6),o((r()-.5)*.05),.85)}return{top:.055,side:.05}}case 12:{h(.02,_t.braid);let x=i.n(17,9);for(let m=0;m<x;m++){let _=Pe(-120,120,m/(x-1))+180,M=ni(_)+22,[y,S]=[Ge(_,M,.012),Ge(_,M-28,.044)],b=.36+.07*ke(m*1.9);f([y,S,[S[0]*1.06,y[1]-b*.6,S[2]*1.06-.012],[S[0]*1,y[1]-b,S[2]*.98-.016]],i.near?.0235:.04,_t.curl,d(y[1]),o((r()-.5)*.06),.72)}let u=Ge(180,48,.055);return i.add(ct([.075,.06,.06],i.n(4,2)).rough(.02,.03,4).at(...u),{color:s,...a(_t.curl),bones:n,uv:l,turn:Ht*.2}),{top:.025,side:.045}}case 13:{let x=m=>$t(ni(m),-8-10*ge(110,180,Tt(((m+180)%360+360)%360-180)))-1;i.add(Hn((m,_)=>.026+.05*ge(.2,.8,_)+.007*ke(_*26+m*.035),i.n(34,16),i.n(13,6),x),{color:t.main,is:Ue.print,of:Wt.samakaka,bones:n,uv:([m,_,M])=>[sn(m,M)*.23+_*.5,_],turn:Ht*.23});let u=Ge(12,66,.095);i.add(ct([.082,.06,.066],i.n(5,2)).rough(.03,.045,6).at(...u),{color:t.main,is:Ue.print,of:Wt.samakaka,bones:n,uv:([m,_,M])=>[m+M,_]});for(let m of[-1,1]){let _=xt(en([[u[0],u[1],u[2]],[u[0]+m*.09,u[1]+.055,u[2]-.01],[u[0]+m*.155,u[1]+.035,u[2]-.02]],i.n(6,3)),M=>.048*ke(pt*(.18+.72*M)),i.n(7,5),{flat:.42});i.add(_,{color:t.main,is:Ue.print,of:Wt.samakaka,bones:p(m>0?ne.hairLeft:ne.hairRight,u,.3),uv:([M,y,S])=>[M+S,y]})}return{top:.08,side:.03}}case 14:case 15:{let x=e.hair===14;h(.021,_t.sleek);let[u,m]=[i.n(24,12),i.n(8,4)],_=x?.36:.2,M=[],y=[];for(let A=0;A<=m;A++)for(let R=0;R<=u;R++){let L=Pe(76,284,R/u),P=A/m,D=ni(L)+18,W=Ge(L,D,.022)[1]-(_+(x?.03*kt((L-180)*pt/180):0))*P,k=Ge(L,yn(D,$t(-12,D-60*P)),.026+.018*ke(pt*P)+.004*ke(L*.5)),q=x?1-.1*P:1+.05*ke(pt*P)-.05*P;M.push(k[0]*q,W,k[2]*q)}for(let A=0;A<m;A++)for(let R=0;R<u;R++){let L=A*(u+1)+R;y.push(L,L+u+1,L+1,L+1,L+u+1,L+u+2)}let S=new jn(M,y),b=S.normals(),v=new jn(M.map((A,R)=>A-b[R]*.016),y.slice()).flip(),w=S.count,C=S.with(v);for(let A=0;A<u;A++){let R=m*(u+1)+A;C.i.push(R,R+w,R+1,R+1,R+w,R+w+1)}for(let A=0;A<m;A++)for(let[R,L]of[[0,1],[u,0]]){let[P,D]=[A*(u+1)+R,(A+1)*(u+1)+R];C.i.push(...L?[P,P+w,D,D,P+w,D+w]:[P,D,P+w,D,D+w,P+w])}if(i.add(C,{color:o(),...a(_t.sleek),bones:d(ft+.02),uv:l,turn:Ht*.2}),x)for(let A of[-1,1])i.add(xt(en([Ge(A*3,74,.012),Ge(A*40,50,.022),Ge(A*70,22,.026),Ge(A*82,-14,.03),Ge(A*88,-44,.036)],i.n(9,5)),R=>.046*ke(pt*(.22+.6*R)),i.n(7,4),{flat:.36}),{color:o(.01),...a(_t.sleek),bones:n,uv:l,turn:Ht*.2});else for(let A=0;A<i.n(9,5);A++){let R=Pe(-46,46,A/(i.n(9,5)-1));i.add(xt(en([Ge(R*.7,66,.012),Ge(R,42,.024),Ge(R*1.08,21,.014)],i.n(5,3)),L=>.04*(1-.3*L),i.n(6,4),{flat:.34}),{color:o(),...a(_t.sleek),bones:n,uv:l,turn:Ht*.2})}return{top:.024,side:.035}}case 16:{let x=Array.from({length:60},(_,M)=>{let y=1-2*(M+.5)/60,S=ra(1-y*y);return[kt(M*2.399963)*S,y,ke(M*2.399963)*S]}),u=(_,M)=>{let[y,S]=[_*pt/180,M*pt/180],b=[ke(y)*kt(S),ke(S),kt(y)*kt(S)],v=9;for(let w of x)v=yn(v,Zt(b[0]-w[0],b[1]-w[1],b[2]-w[2]));return ra($t(0,1-Gn(v/.29,2)))},m=_=>ni(_)-6*ge(60,100,Tt(((_+180)%360+360)%360-180));return i.add(Hn((_,M)=>.024+(.03+.052*u(_,Pe(m(_),90,M)))*ge(0,.12,M),i.n(54,24),i.n(17,8),m),{color:([,_])=>$e(s,Pe(-.02,.03,ge(ft,ft+.28,_))),...a(_t.curl),bones:p(ne.hairTop,[0,ft,0],.6),uv:l,turn:Ht*.2}),{top:.085,side:.075}}case 17:{i.add(Hn((x,u)=>{let m=Pe(ni(x),90,u),[_]=Ge(x,m),M=ge(.1,-.12,_);return .012+ge(20,60,m)*(.02+.045*M)*(_>.1?.35:1)},i.n(34,16),i.n(10,5)),{color:o(),...a(_t.sleek),bones:n,uv:([x,,u])=>[u,x]});for(let x=0;x<i.n(5,3);x++){let u=x/(i.n(5,3)-1);i.add(xt(en([Ge(32-6*u,60-14*u,.018),Ge(-4-14*u,62-16*u,.05),Ge(-42-12*u,46-14*u,.034)],i.n(6,3)),m=>.036*ke(pt*(.2+.68*m)),i.n(6,4),{flat:.55}),{color:o(.012),...a(_t.sleek),bones:n,uv:l,turn:Ht*.2})}return{top:.05,side:.02}}case 18:{h(.016,_t.sleek);let x=Ge(180,44,.012),u=Ge(180,46,.06);return i.add(Ji(.034,.013,i.n(12,7),i.n(6,4)).from(x,u),{color:t.main,is:Ue.cloth,bones:n}),i.add(xt(en([u,[0,u[1]+.012,u[2]-.07],[0,u[1]-.09,u[2]-.12],[0,u[1]-.24,u[2]-.085],[0,u[1]-.34,u[2]-.05]],i.n(12,6)),m=>.012+.052*Gn(ke(pt*yn(1,.12+m*.88)),.8),i.n(9,5)),{color:([,m])=>$e(s,Pe(.02,-.02,ge(u[1]-.3,u[1],m))),...a(_t.sleek),bones:([,m,_])=>mn(n,ne.hairBack,ge(u[2]-0,u[2]-.05,_)*(.55+.45*ge(u[1],u[1]-.2,m))),uv:([m,_])=>[m,_]}),{top:.018,side:.018}}default:{i.add(Hn(()=>.005,c,i.n(7,4)),{color:dn(t.skin,s,.5),...a(_t.curl),bones:n,uv:l,turn:Ht*.2});let x=i.n(30,14);return g(x,i.near?.05:.07,u=>{let m=Kn(u/3)/Kn((x-1)/3),_=Pe(44,168,m),M=(u%3-1)*.05,y=Ge(0,_,.052-Tt(M)*.35+.02*ke(pt*m));return[y[0]+M,y[1],y[2]]},p(ne.hairTop,[0,ft+.1,0],.45)),{top:.1,side:.008}}}}function Iy(i,e,t,n,s){let r=ne.head,o=(c,h=70)=>({color:c,is:Ue.hard,of:h,bones:r}),a=c=>({color:c,is:Ue.cloth,bones:r,uv:([h,p,d])=>[sn(h,d)*.2,p],turn:Ht*.2}),l=(c,h)=>{let p=d=>Pe(h,c,.5+.5*kt(d*pt/180));return i.press(s,([d,f,g])=>{let x=sn(d,g)*180/pt,u=sn(f-ft,Zt(d,g))*180/pt;return Qn((u-p(x))/34+1,-1,1)},.012),p};switch(e.wear){case 1:case 2:{let c=e.wear===2,h=l(c?22:30,c?14:6);i.add(Hn((g,x)=>.024+.022*ge(0,.5,x),i.n(26,14),i.n(7,4),h),a(t.main));let p=Gc(Array.from({length:i.n(18,9)},(g,x)=>{let u=x/(i.n(18,9)-1)*pt-pt/2;return[ke(u)*.172,kt(u)*.17]}),.014,.005,[0,.03]).each((g,x,u)=>[g,x-g*g*1.5-u*u*.6,u]),d=Ge(0,c?24:30,0);p.tip(c?14:9).at(0,d[1]+.012,d[2]-.035),c&&p.turn(180).at(0,-.055,0),i.add(p,a($e(t.main,-.05))),i.add(ct([.018,.012,.018],2).at(0,ft+.285,0),a($e(t.main,-.05)));let f=Ge(0,50,.05);c||i.add(ct([.036,.034,.012],i.n(3,1)).tip(-38).at(f[0],f[1],f[2]),a(t.other));return}case 3:{let c=l(34,26),h=Qe(.85,.085,86),p=([x,,u])=>$e(h,.03*ke(Zt(x,u)*260)+.02*ke(sn(x,u)*60)-.02);i.add(Hn((x,u)=>.02+.05*ge(.1,.9,u)*(1-.35*u),i.n(28,14),i.n(8,4),c),{...a(p)});let d=Ge(0,30,0)[1]+.004,f=[];for(let[x,u]of[[.19,.012],[.25,.008],[.31,.002],[.355,.012],[.362,.017],[.355,.004],[.31,-.009],[.25,-.004],[.18,-.002]])f.push([d+u,x,x]);let g=Rn(f.reverse(),i.n(34,16),1).each((x,u,m)=>[x,u+.02*ke(sn(x,m)*2+1)*ge(.2,.36,Zt(x,m))-x*x*.1,m]);i.add(g,a(p)),i.add(Ji(.2,.015,i.n(28,14),i.n(5,4)).size(1,1.6,.96).at(0,d+.03,0),a(t.main));return}case 4:{let c=l(24,2);i.add(Hn((h,p)=>.024+.05*ge(.3,1,p)+.0025*ke(h*.7),i.n(40,18),i.n(8,4),c),{...a(t.main),is:Ue.print,of:Wt.knit}),i.add(Hn((h,p)=>.036*(1-ge(.16,.24,p))+.003*ke(h*.7),i.n(40,18),i.n(9,5),c),{...a(t.other),is:Ue.print,of:Wt.knit}),i.add(ct(.052,i.n(4,2)).rough(.014,.02,5).at(0,ft+.33,-.01),{color:t.other,is:Ue.hair,of:_t.curl,bones:h=>mn(r,ne.hairTop,.7*ge(ft+.28,ft+.36,h[1]))});return}case 5:case 6:{let c=e.wear===6,h=c?Qr:t.main,[p,d]=[.086,ft-.012];for(let f of[-1,1]){let x=c?ct([.068,.05,.014],i.n(4,2)).each((m,_,M)=>[m,_*(_>0?.86:1),M-m*m*1.6]):Ji(.06,.0085,i.n(20,10),i.n(6,4)).tip(90).each((m,_,M)=>[m,_,M-m*m*1.2]);i.add(x.turn(f*15).at(f*p,d,.217),o(h,c?170:120));let u=xt(en([[f*.142,d+.012,.188],[f*.212,d+.016,.1],[f*.232,d+.014,0],[f*.224,d-.006,-.05]],i.n(6,3)),.0075,i.n(5,4));i.add(u,o(h,120))}i.add(xt([[-.03,d+.006,.226],[0,d+.014,.23],[.03,d+.006,.226]],.0075,i.n(5,4)),o(h,120));return}case 7:{let c=$t(.02,n.top*.8),h=Array.from({length:i.n(17,9)},(p,d)=>{let f=Pe(6,174,d/(i.n(17,9)-1)),g=Ge(90,f,.022+c*ke(f*pt/180));return[g[0],g[1],-.012]});i.add(xt(h,.015,i.n(6,4),{flat:1.5}),o(t.other,110));for(let p of[-1,1])i.add(ct([.03,.062,.056],i.n(4,2)).at(p*.236,ft-.015,-.008),o($e(t.main,-.12),40)),i.add(ct([.024,.048,.044],i.n(4,2)).at(p*.262,ft-.015,-.008),o(t.main,120));return}case 8:{let c=Qe(.84,.14,86),h=n.top>.05?.125:.15,p=ft+.24+n.top-(n.top>.05?.03:.055),d=i.n(40,20),f=[],g=[];for(let x=0;x<d;x++){let u=x/d*pt*2,m=.052+.056*Gn(Tt(kt(u*6/2)),1.5);for(let[_,M]of[[h,0],[h*1.02,.012],[h*1,.03],[h*1.09,m],[h*1.05,m+.004],[h*.95,.03],[h*.95,0]])f.push(ke(u)*_,p+M,kt(u)*_)}for(let x=0;x<d;x++)for(let u=0;u<6;u++){let[m,_]=[x*7+u,(x+1)%d*7+u];g.push(m,_,m+1,_,_+1,m+1)}i.add(new jn(f,g).tip(n.top>.05?0:-4),o(c,225));for(let x=0;x<6;x++){let u=(x+0)/6*pt*2;i.add(ct(.0145,i.n(2,1)).at(ke(u)*h*1.1,p+.114,kt(u)*h*1.1),o(x%2?t.main:t.other,200))}return}case 9:{let c=Ge(68,24,n.side+.02),h=6;for(let p=0;p<h;p++){let d=p/h*pt*2;i.add(ct([.032,.046,.011],i.n(3,1)).each((f,g,x)=>[f,g+.042,x+g*g*5]).lean(d*180/pt).turn(58).tip(0).at(...c),{color:([f,g,x])=>dn($e(t.main,-.04),$e(t.main,.1),ge(.01,.07,Zt(f-c[0],g-c[1],x-c[2]))),is:Ue.cloth,bones:r,open:.9})}i.add(ct(.024,i.n(3,1)).at(c[0]+.012,c[1],c[2]+.008),{color:Qe(.84,.15,84),is:Ue.cloth,bones:r});return}case 10:{let c=Qe(.44,.075,50),h=new $c(i.near),p=ct([.105,.14,.05],i.n(5,3)).each((d,f,g)=>[d*(1-.25*ge(0,-.14,f)),f,$t(g,-.012)]);h.add(p,o(([d,f])=>Tt(Tt(d)-.062)<.012&&f<0&&f>-.06?Cn:$e(c,f*.35),50)),h.add(xt(en([[0,.055,.052],[0,0,.07],[0,-.03,.062]],4),d=>.012+.008*d,i.n(6,4)),o(c,60));for(let d of[-1,1])h.add(ct([.03,.014,.012],i.n(3,1)).at(d*.045,.022,.043),o(Qr,30)),h.add(xt(en([[d*.016,.062,.048],[d*.05,.07,.044],[d*.084,.05,.026]],4),.009,i.n(5,4)),o($e(c,-.06),60));h.add(ct([.028,.016,.014],i.n(3,1)).at(0,-.075,.04),o(t.main,50));for(let{shape:d,wear:f}of h.all){let g=f.color;if(typeof g=="function"){let x=Array.from({length:d.count},(m,_)=>g([d.p[_*3],d.p[_*3+1],d.p[_*3+2]],[0,0,1])),u=0;f.color=()=>x[u++]}i.add(d.lean(-14).tip(-52).turn(38).at(...Ge(36,58,n.top*.8+.022)),f)}return}case 11:{let c=g=>Pe(12,31,.5+.5*kt(g*pt/180));i.press(s,([g,x,u])=>1-Tt(sn(x-ft,Zt(g,u))*180/pt-c(sn(g,u)*180/pt))/17,.012);let h=(g,x)=>Ge(g,c(g)+x,.014),p=i.n(30,16),d=[],f=[];for(let g=0;g<p;g++){let x=g/p*360,[u,m]=[h(x,-5),h(x,7)],_=[u[0]-0,0,u[2]-0],M=Zt(_[0],_[2])||1,y=[_[0]/M,_[2]/M];for(let[S,b]of[[u,-.012],[u,.006],[m,.006],[m,-.012]])d.push(S[0]+y[0]*b,S[1],S[2]+y[1]*b)}for(let g=0;g<p;g++)for(let x=0;x<3;x++){let[u,m]=[g*4+x,(g+1)%p*4+x];f.push(u,m,u+1,m,m+1,u+1)}i.add(new jn(d,f),{...a(t.main),is:Ue.print,of:Wt.zigzag});return}case 12:{let[c,h]=[ft+.135,.176+n.side*.3];for(let d of[-1,1])i.add(Ji(.056,.015,i.n(18,10),i.n(6,4)).tip(66).turn(d*18).at(d*.068,c,h),o(t.main,80)),i.add(ct([.054,.054,.014],i.n(4,2)).tip(-24).turn(d*18).at(d*.068,c,h),o(Qe(.62,.09,215),200));let p=Array.from({length:i.n(18,10)},(d,f)=>Ge(Pe(32,328,f/(i.n(18,10)-1)),24-6*ke(f/(i.n(18,10)-1)*pt),.012+n.side*.8));i.add(xt(p,.017,i.n(6,4),{flat:.45}),o(Qr,30));return}case 13:{let c=n.top*.75,h=Array.from({length:i.n(13,7)},(p,d)=>{let f=Ge(90,Pe(12,168,d/(i.n(13,7)-1)),.012+c);return[f[0],f[1],.03]});i.add(xt(h,.009,i.n(5,4)),a(t.main));for(let p of[-1,1]){let d=Ge(p*74,50,c+.005),f=(g,x)=>ct([.056*g,.082*g,.026],i.n(4,2)).each((u,m,_)=>[u*(1-ge(-.02,.085,m)*.8),m+.05,_+x]);i.add(f(1,0).lean(p*-22).at(d[0],d[1],.03),{...a(t.main),is:Ue.hair,of:_t.curl}),i.add(f(.68,.016).lean(p*-22).at(d[0],d[1]+.004,.03),a(Qe(.8,.08,10)))}return}case 14:{let c=l(28,-14);i.add(Hn((p,d)=>.05+.012*ge(0,.6,d),i.n(30,16),i.n(9,5),c),o(([p])=>Tt(p)<.035?t.other:t.main,190));let h=Hn(()=>.066,i.n(20,12),4,p=>Tt((p+180)%360-180)<70?27:60);h.i=h.i.filter((p,d,f)=>{let g=Kn(d/3)*3;return[0,1,2].every(x=>h.p[f[g+x]*3+2]>.06&&h.p[f[g+x]*3+1]<ft+.225)}),i.add(h,o(Qe(.32,.04,250),215));return}case 15:{let c=Ge(38,60,n.top*.9+.022);for(let h of[-1,1])i.add(ct([.056,.04,.024],i.n(4,2)).each((p,d,f)=>[p+h*.052,d*(.55+.75*ge(0,.09,Tt(p+h*.052))),f]).lean(-12).turn(26).at(...c),{...a(t.main),is:Ue.print,of:Wt.dots}),i.add(xt(en([c,[c[0]+h*.03,c[1]-.05,c[2]+.035],[c[0]+h*.045,c[1]-.1,c[2]+.03]],4),.014,i.n(5,4),{flat:.4}),a(t.main));i.add(ct([.022,.026,.024],i.n(3,1)).at(c[0],c[1],c[2]+.01),a($e(t.main,-.07)));return}case 16:{let c=ft+.225+n.top*.92,h=Rn([[c-.004,.09,.09],[c,.098,.098],[c+.02,.092,.092],[c+.13,.046,.046],[c+.225,.008,.008]],i.n(18,10),1);i.add(h.at(0,-c,0).lean(-9).at(.02,c,.01),{color:t.main,is:Ue.print,of:Wt.stripes,bones:r,uv:([p,d])=>[p,d*1.7]});for(let p=0;p<i.n(9,5);p++){let d=p/i.n(9,5)*pt*2;i.add(ct(.023,i.n(2,1)).at(ke(d)*.096+.02,c+.004+ke(d)*-.014,kt(d)*.096+.01),a(t.other))}i.add(ct(.036,i.n(3,1)).rough(.012,.014,3).at(.055,c+.23,.01),{color:t.other,is:Ue.hair,of:_t.curl,bones:r})}}}function Ly(i,e,t){let n=e.top===7||e.top===8,s=e.top===6,r=s?$e(Yc(t.main),0):t.other,o=e.bottom,[a,l]=[i.n(12,7),i.n(20,11)],c=(f,g,x,u=.668)=>{i.add(Rn([[.47,.03,.05,-.006],[.478,.08,.075,-.006],[.5,.118+g(.5)*.7,.096+g(.5)*.6,-.006],...[.54,.58,.62,u-.012,u].map(m=>{let[_,M,y]=It(m),S=g(.56)*.75;return[m,_+S,M+S,y]}),[u+.006,It(u)[0]-.004,It(u)[1]-.004,It(u)[2]]],l,.9,[!0,!1]),{...x,bones:Pt,uv:qc,turn:Ht*.13});for(let m of[0,1])i.add(Ay(m,f,g,a,i.n(9,5)),{...x,bones:oa(m),uv:Ey(m),turn:Ht*.06})},h=(f,g,x,u=0,m=.012)=>{let[_,M]=[i.n(u?44:28,u?22:14),i.n(7,4)],y=[],[S,b,v]=It(.67),w=(A,R)=>{let L=(.67-A)/(.67-f);return[A,S+.018+g*Gn(L,.8)+R,b+.018+g*1.05*Gn(L,.8)+R,v*(1-L)]};y.push(w(f+.02,-.014),w(f,-.004));for(let A=0;A<=M;A++)y.push(w(Pe(f+.007,.67,A/M),0));y.push([.682,S+.021,b+.021,v],[.69,S+.017,b+.017,v],[.688,S+.002,b+.002,v]);let C=Rn(y,_,.96).each((A,R,L)=>{let P=ge(.66,f,R),D=sn(A,L),O=1+(u?m*6*P*ke(D*u):.045*P*ke(D*5+1));return[A*O,R+(u?0:.012*P*ke(D*3)),L*O]});i.add(C,{...x,bones:Xc(.66,f),uv:([A,R,L])=>[sn(A,L)*.17,R],turn:Ht*.17}),c(.44,()=>.004,{color:$e(r,-.2),is:Ue.cloth})},p=f=>{for(let g of[0,1])i.add(Rn([.06,.1,.16,.23,.275,.315,.355,.42,.5].filter(x=>x<=f+.03).map(x=>[x,Ki(x)[0],Ki(x)[0],Ki(x)[1],(g?-1:1)*ae.hipX]),a,1),{color:([,x])=>$e(t.skin,.02*ge(.36,.31,x)*ge(.27,.31,x)),bones:oa(g)})};if(n&&[0,1,3,4,8].includes(o))return c(.44,()=>.004,{color:$e(t.other,-.12),is:Ue.cloth}),p(.45),{to:0};let d={color:r,is:Ue.cloth};switch(o){case 0:return c(.335,f=>.012+.016*ge(.5,.34,f),d),p(.36),{to:0};case 1:return c(.372,f=>.012+.028*ge(.52,.37,f),{color:([f,,g])=>Tt(g)<.03&&Tt(f)>.12?t.main:r,is:Ue.cloth}),p(.4),{to:0};case 2:if(c(.088,f=>.008+.006*ge(.3,.1,f),{color:s?r:Yc(t.other),is:Ue.print,of:Wt.denim}),i.near)for(let f of[0,1])i.add(Ji(.05,.009,14,5).size(1,1.7,1).at((f?-1:1)*ae.hipX,.097,-.006),{color:$e(Yc(t.other),.12),is:Ue.cloth,bones:oa(f)});return{to:.1};case 3:return h(.355,.072,d),p(.45),{to:0};case 4:return h(.17,.03,{color:t.other,is:Ue.print,of:Wt.rounds}),p(.3),{to:0};case 5:return c(.105,()=>.0035,{color:$e(r,-.03),is:Ue.cloth}),{to:.1};case 6:if(c(.092,f=>.016+.022*ge(.5,.25,f)-.02*ge(.14,.09,f),d),i.near)for(let f of[-1,1])i.add(ct([.018,.045,.04],3).at(f*.146,.375,0),{color:$e(r,-.04),is:Ue.cloth,bones:oa(f>0?0:1)});return{to:.1};case 7:return c(.094,f=>.012+.01*ge(.5,.25,f)-.012*ge(.15,.1,f),{color:([f,g,x])=>g<.52&&Tt(x+.004)<.018&&Tt(f)>.1?t.main:r,is:Ue.cloth}),{to:.1};case 8:return h(.375,.07,d,11,.014),p(.45),{to:0};default:return c(.098,f=>.012+.014*ge(.5,.25,f)-.01*ge(.14,.09,f),{color:t.other,is:Ue.print,of:Wt.waves}),{to:.1}}}var Yc=i=>dn(Qe(Qn(i[0]*.45+.22,.36,.56),.07,255),i,.18);function Dy(i,e,t,n){let s=i.n(14,8);for(let r of[0,1]){let o=(r?-1:1)*ae.hipX,a=r?-1:1,l=Sy(r),c=(g,x=.8,u=[!0,!0])=>Rn(g,s,x,u).each((m,_,M)=>[m+a*(M>.03?(M-.03)*.1:0)+o,_,M]),h=()=>{if(i.add(c([[0,.03,.075,.03],[.006,.042,.098,.036],[.026,.045,.098,.034],[.045,.041,.075,.018],[.066,.037,.05,.002],[.092,.036,.04,-.006]],.96,[!0,!1]),{color:([,g])=>$e(t.skin,g<.008?.05:0),bones:l}),i.near)for(let g=0;g<5;g++){let x=g?.0125-g*8e-4:.0185,u=a*(.028-(g?.012+g*.0158:0))*-1;i.add(ct([x,x*.86,x*1.25],2).at(o+u,x*.86,.138-g*g*.0021-g*.002),{color:$e(t.skin,.015),bones:l})}},p=(g,x)=>i.add(Rn([.05,.09,.14,.2,.26,.3].filter(u=>u<g).concat(g).map(u=>[u,Ki(u)[0]+.005,Ki(u)[0]+.005,Ki(u)[1],o]).concat([[g+.004,Ki(g)[0]-.002,Ki(g)[0]-.002,Ki(g)[1],o]]),i.n(12,7),1),{color:([,u])=>u>g-.03&&i.near?$e(x,-.05):x,is:Ue.cloth,bones:oa(r)}),d=(g,x)=>{if(i.near)for(let u=0;u<3;u++)i.add(xt([[o-.024,g+u*.012-.002,.088-u*.02],[o,g+.007+u*.012,.092-u*.02],[o+.024,g+u*.012-.002,.088-u*.02]],.0055,5),{color:x,is:Ue.cloth,bones:l})},f=(g,x,u,m)=>i.add(c([[0,.044,.102,.034],[.004,.053,.114,.036],[.0236,.055,.117,.036],[.0248,.052,.113,.036],[.046,.052,.107,.031],[.065,.048,.086,.014],[.082,.045,.061,-.004],[$t(.096,g-.012),.045,.052,-.007],[$t(.102,g),.043,.05,-.007],[$t(.1,g-.004),.034,.038,-.007]]),{color:([,_,M])=>_<.0242?u:M>.112&&_<.05?m:x,is:Ue.cloth,bones:l});switch(e.shoes){case 0:h();break;case 1:n.to||p(.128,Cn),f(.1,t.main,Cn,$e(t.main,-.08)),d(.055,Cn);break;case 2:f(.138,t.other,Cn,Cn),d(.058,Cn);break;case 3:i.add(c([[0,.046,.104,.034],[.006,.055,.12,.036],[.026,.056,.121,.036],[.03,.052,.115,.036],[.055,.052,.103,.026],[.08,.05,.072,.004],[.11,.051,.058,-.004],[.16,.054,.058,-.006],[.178,.056,.06,-.006],[.184,.052,.056,-.006],[.178,.042,.045,-.006]]),{color:([,g])=>g<.028?Qr:g>.166?$e(Qe(.5,.08,55),.1):Qe(.5,.08,55),is:Ue.hard,of:36,bones:l});break;case 4:h(),i.add(c([[-.014,.04,.106,.034],[-.011,.05,.12,.038],[.002,.05,.12,.038],[.005,.045,.114,.038]]),{color:([,g])=>g<-.004?t.other:t.main,is:Ue.cloth,bones:l});for(let g of[-1,1])i.add(xt(en([[o+.006*a,.022,.108],[o+g*.026,.05,.07],[o+g*.044,.03,.014]],i.n(6,3)),.0085,i.n(5,4),{flat:.8}),{color:t.other,is:Ue.cloth,bones:l});break;case 5:p(.17,Cn),i.add(c([[0,.042,.1,.034],[.005,.049,.112,.036],[.018,.05,.114,.036],[.022,.047,.11,.036],[.044,.046,.1,.03],[.056,.04,.09,.022],[.054,.03,.07,.01]]),{color:Qe(.33,.045,35),is:Ue.hard,of:120,bones:l}),i.add(xt(en([[o-.046,.05,.03],[o,.082,.042],[o+.046,.05,.03]],i.n(6,3)),.0095,i.n(5,4),{flat:.6}),{color:Qe(.33,.045,35),is:Ue.hard,of:120,bones:l});break;case 6:h(),i.add(c([[-.012,.04,.1,.034],[-.009,.048,.114,.036],[.003,.048,.114,.036],[.006,.043,.108,.036]]),{color:Qe(.52,.08,58),is:Ue.cloth,bones:l});for(let[g,x,u]of[[.085,.043,.014],[.03,.062,.012]])i.add(xt(en([[o-.047,.012,g],[o,x,g+.004],[o+.047,.012,g]],i.n(6,3)),u,i.n(5,4),{flat:.5}),{color:Qe(.46,.08,52),is:Ue.cloth,bones:l});break;default:if(p(n.to?.13:.285,t.main),f(.092,$e(t.other,0),Qr,t.other),d(.052,t.main),i.near)for(let[g,x]of[[-.03,.11],[.03,.11],[-.03,.06],[.03,.06],[-.028,-.05],[.028,-.05]])i.add(ct([.009,.01,.009],1).at(o+g,-.003,x),{color:Qr,is:Ue.hard,of:40,bones:l})}}}function ti(i,e,t){let n=ae.upper+ae.fore,s=e.skin,r=$e(dn(s,Qe(.8,.07,45),Qn(.75-s[0])*1.2+.08),.01);for(let o of[0,1]){let a=o?-1:1,l=a*ae.shoulderX,c=[[n+.004,.0275,.0285],[n-.03,.0275,.0295],[n-.08,.0325,.034],[n-.13,.037,.038],[ae.upper+.02,.0365,.037],[ae.upper-.02,.037,.0375],[ae.upper-.07,.041,.042],[.06,.0445,.046],[0,.047,.048],[-.034,.034,.036],[-.046,.014,.015]].filter(([x])=>x>=t-.05).map(([x,u,m])=>[ae.shoulderY-x,u,m,0,l]);i.add(Rn(c,i.n(10,6),1,[!1,!0]),{color:s,bones:Q0(o),free:!0});let h=ae.shoulderY-n,p=ne.hand+o*ks,d=([x,,u])=>{let m=ge(.004,-.014,(x-l)*a);return dn(s,r,m*(Tt(u)<.05?1:.4))};i.add(Rn([[h-.082,.009,.03,0,l],[h-.076,.0155,.0385,0,l],[h-.055,.02,.041,0,l],[h-.03,.0215,.037,.001,l],[h-.008,.023,.03,0,l],[h+.012,.025,.0285,0,l]],i.n(12,6),.92,[!0,!1]),{color:d,bones:x=>mn(p,ne.fore+o*ks,ge(h-.004,h+.016,x[1])),free:!0});let f=(x,u,m,_,M)=>{let y=h-.068,S=[[l,y+.012,x],[l,y-u*.34,x*1.06],[l-a*.002,y-u*.7,x*1.09],[l-a*.004,y-u,x*1.08]];i.add(xt(i.near?en(S,4):S,b=>m*Pe(1.02,.86,b),i.n(6,4)),{color:d,bones:([,b])=>b>y-.014?mn(p,_,ge(y+.012,y-.008,b)):mn(_,M,ge(y-u*.34,y-u*.62,b)),free:!0,open:.93})},g=o*ks;i.near?(f(.0285,.056,.0117,ne.index+g,ne.indexTip+g),f(.0098,.061,.012,ne.fingers+g,ne.tips+g),f(-.0092,.057,.0116,ne.fingers+g,ne.tips+g),f(-.027,.045,.0106,ne.fingers+g,ne.tips+g)):(f(.024,.056,.0155,ne.index+g,ne.indexTip+g),f(-.013,.056,.0225,ne.fingers+g,ne.tips+g)),i.add(xt([[l-a*.004,h-.022,.024],[l-a*.01,h-.042,.045],[l-a*.012,h-.066,.052]],x=>Pe(.0155,.0122,x),i.n(7,4)),{color:d,bones:x=>mn(p,ne.thumb+g,ge(.024,.036,x[2])),free:!0,open:.93})}}function j0(i,e,t){let[n,s,r]=It(i),o=yn(.98,Gn(Tt(e)/(n+t),1/.88));return Gn(1-o*o,.44)*(s+t)+r}function Ny(i,e,t){let[n,s]=[i.n(22,12),i.n(10,6)],r=[0,1],o={bones:Pt,uv:qc,turn:Ht*.13},a=u=>({color:u,is:Ue.cloth}),l=(u,m)=>({color:u,is:Ue.print,of:m}),c=[3,4,8].includes(e.bottom)&&![7,8,11,12,13].includes(e.top),h=(u,m=.01)=>_=>(c?yn(1,ge(.6,.8,_)+.12):1)*Pe(u+m,.006,ge(.6,1.02,_))+.004,p=(u,m,_,M,y=0,S)=>{for(let b of r)i.add(wy(b,u,m,_,i.n(12,7),i.n(u>.2?8:4,3),y,S===void 0?[]:[S]),{...M,bones:Q0(b),uv:Cy(b),turn:Ht*.05,free:!0})},d=(u,m=.0125,_=1.034)=>i.add(Ji(.064,m,i.n(20,10),i.n(6,4)).size(1.06,1,.96).tip(6).at(0,_,-.004),{...a(u),bones:Pt}),f=(u,m,_,M=0)=>{if(i.near)for(let y of m)i.add(ct([.0085,.0085,.005],1).at(M,y,It(y)[1]+It(y)[2]+_),{color:u,is:Ue.hard,of:90,bones:Pt})},g=(u,m,_,M,y,S)=>{i.near&&i.add(ct([M,y,.009],3).each((b,v,w)=>[m+b,_+v,w+j0(_+v,m+b,S-.004)]),{...a(u),bones:Pt})},x=(u,m=.042)=>{for(let _ of[-1,1])i.add(xt(en([[_*.012,1,.083],[_*.052,1.022,.062],[_*.076,1.034,.006],[_*.045,1.042,-.062],[0,1.044,-.071]],i.n(8,4)),M=>m*.42*(1-.3*M),i.n(6,4),{flat:.4}),{...a(u),bones:Pt})};switch(e.top){case 0:i.add(ei(.578,1.03,h(.018),n,s),{...a(t.main),...o}),p(.135,.058,.064,a(t.main)),d($e(t.main,-.05)),ti(i,t,.1);return;case 1:i.add(ei(.565,1.028,h(.022,.014),n,s),{...l(t.main,Wt.samakaka),...o}),p(.15,.06,.071,l(t.main,Wt.samakaka)),x($e(t.main,-.04)),f(Cn,[.66,.74,.82,.9],.026),ti(i,t,.12);return;case 2:{let[u,m]=[$e(t.main,-.05),.02];if(i.add(ei(.572,1.03,_=>h(.026)(_)-.012*ge(.62,.575,_),n,s),{...a(t.main),...o}),p(ae.upper+ae.fore-.012,.062,.043,a(t.main),.004),i.add(xt(en([[.052,1,.082],[.094,1.035,.03],[.1,1.048,-.05],[0,1.03,-.12],[-.1,1.048,-.05],[-.094,1.035,.03],[-.052,1,.082]],i.n(18,9)),_=>.021+.03*Gn(ke(pt*_),2),i.n(8,5),{flat:.85}),{...a(u),bones:Pt}),g(u,0,.665,.085,.05,m+.004),i.near)for(let _ of[-1,1])i.add(xt(en([[_*.03,1,.093],[_*.034,.95,.112],[_*.031,.9,.118]],5),M=>M>.86?.0075:.005,5),{...a(Cn),bones:Pt});ti(i,t,ae.upper+ae.fore-.06);return}case 3:i.add(ei(.57,1.03,h(.018),n,s),{...l(t.main,Wt.number),...o}),p(.15,.058,.066,a(([,u])=>u<ae.shoulderY-.122?t.other:t.main),0,.122),d(t.other,.0135),ti(i,t,.12);return;case 4:i.add(ei(.578,.955,h(.013),n,s,[.6,.94]),{...a(([,u])=>u<.6||u>.94?$e(t.main,-.05):t.main),...o}),i.add(Rn([.93,.97,1,1.02,1.05].map(u=>[u,It(u)[0],It(u)[1],It(u)[2]]),n,.88),{color:t.skin,bones:Pt});for(let u of[-1,1])i.add(xt(en([[u*.075,.935,.108],[u*.082,.985,.075],[u*.084,1.006,0],[u*.08,.98,-.085],[u*.072,.93,-.112]],i.n(9,5)),.0175,i.n(6,4),{flat:.42}),{...a($e(t.main,-.05)),bones:Pt});ti(i,t,-.05);return;case 5:i.add(ei(.575,1.03,h(.014),n,s),{...l(t.main,Wt.stripes),...o}),p(ae.upper+ae.fore-.01,.055,.037,l(t.main,Wt.stripes)),d(t.main),ti(i,t,ae.upper+ae.fore-.06);return;case 6:{i.add(ei(.6,1.03,h(.012),n,s),{...a(Cn),...o}),p(.135,.057,.062,a(Cn)),d($e(Cn,-.05));let u=Yc(t.main);i.add(ei(.6,.745,()=>.033,n,i.n(4,2)),{...l(u,Wt.denim),...o});let m=Gc([[-.1,-.1],[.1,-.1],[.08,.088],[-.08,.088]].flatMap(([_,M],y,S)=>{let[b,v]=S[(y+1)%4];return[.12,.5,.88].map(w=>[Pe(_,b,w),Pe(M,v,w)])}),.012).tip(-90).each((_,M,y)=>{let S=.805+M;return[_,S,j0(S,_,.026)+y]});i.add(m,{...l(u,Wt.denim),bones:Pt,uv:([_,M])=>[_,M]}),g($e(u,-.05),0,.81,.046,.036,.031);for(let _ of[-1,1])i.add(xt(en([[_*.068,.885,.128],[_*.076,.965,.108],[_*.078,1.022,.004],[_*.062,.965,-.107],[_*.04,.85,-.126],[_*.035,.73,-.128]],i.n(14,7)),.0165,i.n(6,4),{flat:.42}),{...l(u,Wt.denim),bones:Pt}),i.add(ct([.014,.014,.007],i.n(2,1)).at(_*.066,.872,.137),{color:Qe(.84,.13,85),is:Ue.hard,of:220,bones:Pt});ti(i,t,.1);return}case 7:case 8:{let u=e.top===8,m=u?l(t.main,Wt.rounds):a(t.main),_=u?.29:.335,[M,y]=[i.n(30,15),i.n(13,7)],S=[],b=(A,R)=>{let L=ge(.7,_,A),[P,D,O]=It($t(.6,A)),W=.075*L+.012;return[A,P+W+R,D+W*1.05+R,O*(1-L)]};S.push(b(_+.02,-.014),b(_,-.004));for(let A of Zu(Array.from({length:y+1},(R,L)=>Pe(_+.007,1.026,L/y)),u?[]:[_+.03]))S.push(b(A,-.004*ge(.95,1.026,A)));let v=Rn(S,M,.93).each((A,R,L)=>{let P=1+.045*ge(.66,_,R)*ke(sn(A,L)*6+1);return[A*P,R,L*P]}),w=Xc(.66,_),C=u?null:t.other;if(i.add(v,{...m,color:([,A])=>C&&A<_+.03?C:t.main,bones:A=>A[1]<.66?w(A):Pt(A),uv:([A,R,L])=>[sn(A,L)*.16,R],turn:Ht*.16}),i.add(Ji(.149,.013,i.n(26,13),i.n(5,4)).size(.97,1.4,.83).at(0,.715,.008),{...a(t.other),bones:Pt}),p(.1,.066,.056,m,.002),!u)for(let A of[-1,1])i.add(ct([.032,.02,.012],i.n(3,1)).at(A*.03,.728,.142),{...a(t.other),bones:Pt});d(t.other,.0115),ti(i,t,.06);return}case 9:{i.add(ei(.6,1.03,h(.006),n,s),{...a(Cn),...o}),d($e(Cn,-.05));let u=ei(.57,1.02,h(.03,.006),i.n(30,16),s,[.6]);u.i=u.i.filter((m,_,M)=>{let y=Kn(_/3)*3,S=[0,1,2].reduce((v,w)=>v+u.p[M[y+w]*3],0)/3;return!([0,1,2].reduce((v,w)=>v+u.p[M[y+w]*3+2],0)/3>.02&&Tt(S)<.045)}),i.add(u,{...a(([m,_,M])=>_<.6?t.other:M>.05&&Tt(m)<.066?$e(t.main,-.06):t.main),...o});for(let m of[-1,1])i.add(xt(Array.from({length:i.n(9,5)},(_,M)=>{let y=Pe(.572,1,M/(i.n(9,5)-1));return[m*.052,y,It(y)[1]+It(y)[2]+h(.03,.006)(y)-.006]}),.0095,i.n(5,4)),{...a($e(t.main,-.08)),bones:Pt});p(ae.upper+ae.fore-.012,.064,.044,a(([,m])=>m<ae.shoulderY-ae.upper-ae.fore+.045?t.other:t.main),.003,ae.upper+ae.fore-.045),i.add(xt(en([[.05,1,.082],[.075,1.036,.02],[.06,1.05,-.055],[0,1.052,-.08],[-.06,1.05,-.055],[-.075,1.036,.02],[-.05,1,.082]],i.n(14,7)),.019,i.n(6,4),{flat:1.35}),{...a(t.other),bones:Pt}),ti(i,t,ae.upper+ae.fore-.06);return}case 10:i.add(ei(.582,1.034,u=>h(.03)(u)+.002-.014*ge(.625,.585,u),n,s),{...l(t.main,Wt.knit),...o}),p(ae.upper+ae.fore-.006,.066,.046,l(t.main,Wt.knit),-.004),d($e(t.main,.04),.02,1.04),ti(i,t,ae.upper+ae.fore-.06);return;case 11:{let u=Qe(.955,.012,95),m=.4,[_,M]=[i.n(26,14),i.n(12,6)],y=[],S=(v,w)=>{let C=ge(.7,m,v),[A,R,L]=It($t(.6,v)),P=.022+.03*C;return[v,A+P+w,R+P+w,L*(1-C)]};y.push(S(m+.02,-.014),S(m,-.004));for(let v=0;v<=M;v++)y.push(S(Pe(m+.007,1.026,v/M),-.013*ge(.85,1,v/M)));let b=Xc(.66,m);i.add(Rn(y,_,.92),{...a(u),bones:v=>v[1]<.66?b(v):Pt(v),uv:qc,turn:Ht*.13}),p(ae.upper+ae.fore-.02,.061,.047,a(u)),x(u,.046),f($e(t.main,0),[.56,.64,.72,.8,.88],.028);for(let v of[-1,1])g($e(u,-.03),v*.082,.61,.036,.04,.03);g(t.main,.066,.885,.024,.022,.018),ti(i,t,ae.upper+ae.fore-.07);return}case 12:{let u={is:Ue.hard,of:60},m=i.n(26,14);if(i.add(ei(.5,1.03,_=>Pe(.05,.008,ge(.5,1.02,_)),m,s),{color:t.main,...u,...o,bones:_=>_[1]<.62?mn(ne.root,ne.spine,0):Pt(_)}),p(ae.upper+ae.fore-.012,.066,.056,{color:t.main,...u}),i.add(xt(en([[.05,1,.084],[.096,1.035,.03],[.1,1.048,-.05],[0,1.03,-.125],[-.1,1.048,-.05],[-.096,1.035,.03],[-.05,1,.084]],i.n(18,9)),_=>.022+.034*Gn(ke(pt*_),2),i.n(8,5),{flat:.85}),{color:$e(t.main,-.05),...u,bones:Pt}),i.near)for(let _ of[.62,.72,.82,.92])i.add(xt([[-.024,_,It(_)[1]+It(_)[2]+Pe(.05,.008,ge(.5,1.02,_))+.001],[.024,_,It(_)[1]+It(_)[2]+Pe(.05,.008,ge(.5,1.02,_))+.001]],.0085,6),{color:t.other,is:Ue.hard,of:90,bones:Pt});ti(i,t,ae.upper+ae.fore-.06);return}default:{i.add(ei(.46,1.028,_=>Pe(.052,.008,ge(.46,.98,_)),i.n(26,14),i.n(12,6),[.46+.026]),{color:([,_])=>_<.46+.026?t.other:t.main,is:Ue.cloth,uv:qc,turn:Ht*.13,bones:_=>_[1]<.62?Xc(.66,.46)(_):Pt(_)}),p(.24,.066,.086,a(([,_])=>_<ae.shoulderY-.215?t.other:t.main),0,.215),d(t.other,.0135);let m=Array.from({length:i.n(9,5)},(_,M)=>{let y=Pe(.79,1,M/(i.n(9,5)-1));return[0,y,It(y)[1]+It(y)[2]+Pe(.052,.008,ge(.46,.98,y))-.003]});if(i.add(xt(m,.022,i.n(6,4),{flat:.32}),{...l(t.other,Wt.zigzag),bones:Pt,uv:([_,M])=>[_,M]}),i.near)for(let _=0;_<5;_++){let M=.815+_*.042;i.add(Gc(Z0(.011,.007,4,2),.006).tip(-90).at(0,M,It(M)[1]+It(M)[2]+Pe(.052,.008,ge(.46,.98,M))+.006),{...a(t.main),bones:Pt})}ti(i,t,.2)}}}var Pi=128,bs=[.17,.15,.16,.078,.066,.075,.03,.022],{abs:ii,atan2:Fy,cos:tp,floor:np,hypot:aa,max:Jc,min:ha,PI:la,sin:ca}=Math,Dt=(i,e=.012)=>ha(1,Jc(0,.5-i/e)),fr=i=>i-np(i),Jt=(i,e,t)=>[i[0]*(1-e)+t[0]*e,i[1]*(1-e)+t[1]*e,i[2]*(1-e)+t[2]*e,i[3]],Vs=[1,0,0],eo=[0,1,0],pr=[0,0,1],ep=[0,0,0],Zc=[(i,e)=>{let t=[0,0,0,1],n=fr(e*2),s=ii(fr(i*2+np(e*2)%2*.5)-.5),r=ii(n-.5);if(n>.24){let o=ii((n-.62)/.76),a=s+o;t=Jt(t,Dt(a-.47),pr),t=Jt(t,Dt(a-.38),Vs),t=Jt(t,Dt(a-.25),eo),t=Jt(t,Dt(a-.16),pr),t=Jt(t,Dt(a-.08),Vs)}else{let o=fr(i*8);t=Jt(t,1,pr),t=Jt(t,Dt(n-.03-ii(o-.5)*.34,.03),eo),t=Jt(t,Dt(.2-n+0,.02),Vs)}return Jt(t,r>2?1:0,ep)},(i,e)=>{let t=[0,0,0,1];for(let[n,s,r]of[[.5,.5,.36],[0,0,.27],[1,0,.27],[0,1,.27],[1,1,.27]]){let[o,a]=[i-n,e-s],l=aa(o,a),c=tp(Fy(a,o)*14);t=Jt(t,Dt(l-r-.035*c),Vs),t=Jt(t,Dt(l-r*.82),pr),t=Jt(t,Dt(l-r*.7),eo),t=Jt(t,Dt(l-r*.52-.016*c),Vs),t=Jt(t,Dt(l-r*.24),pr)}for(let[n,s]of[[.5,0],[0,.5],[.5,1],[1,.5]])t=Jt(t,Dt(aa(i-n,e-s)-.055),eo);return t},(i,e)=>{let t=[0,0,0,1];for(let n of[3,2,1,0,-1]){let s=e*2-n,r=fr(i*2+ii(n)%2*.5)-.5,o=aa(r,s*.94);if(s<-.6||o>.6)continue;let a=Dt(o-.575,.03);t=Jt(t,a,pr),t=Jt(t,Dt(o-.52,.03),ep),t=Jt(t,Dt(ii(o-.36)-.055,.03),Vs),t=Jt(t,Dt(ii(o-.21)-.03,.03),eo),t=Jt(t,Dt(o-.105,.03),Vs)}return t},(i,e)=>[Dt(ii(e-.5)-.24,.03),0,0,1],(i,e)=>[Jc(Dt(aa(i-.25,e-.25)-.13),Dt(aa(i-.75,e-.75)-.13)),0,0,1],(i,e)=>{let t=fr(e+ii(fr(i)-.5)*.9),n=[0,0,0,1];return n=Jt(n,Dt(ii(t-.3)-.14),Vs),n=Jt(n,Dt(ii(t-.3)-.05),pr),Jt(n,Dt(ii(t-.76)-.05),eo)},(i,e)=>{let t=ii(i-.5)*2,n=fr(e*2-t*.75);return[0,0,0,.62+.5*ca(la*n)*(1-.35*Dt(.12-t,.2))*(.55+.45*ca(la*ha(1,t)))]},(i,e)=>[0,0,0,.86+.13*ca((i+e)*la*8)+.05*ca(i*la*16)]],Ii=(i,e,t,n,s,r,o=12)=>Array.from({length:o+1},(a,l)=>{let c=(s+(r-s)*l/o)*la/180;return[i+tp(c)*t,e+ca(c)*n]}),Uy=[[Ii(.5,.5,.21,.32,0,360,24)],[[[.36,.7],[.53,.82],[.53,.18]]],[[...Ii(.5,.62,.2,.2,165,-30),[.3,.18],[.71,.18]]],[Ii(.48,.665,.19,.155,150,-80),Ii(.48,.345,.215,.165,85,-155)],[[[.56,.82],[.28,.38],[.75,.38]],[[.6,.55],[.6,.18]]],[[[.68,.82],[.35,.82],[.33,.52],...Ii(.48,.38,.21,.2,130,-150)]],[[[.62,.83],...Ii(.55,.42,.25,.36,130,190,6)],Ii(.5,.37,.2,.19,0,360,20)],[[[.29,.82],[.71,.82],[.44,.18]]],[Ii(.5,.67,.165,.15,0,360,18),Ii(.5,.34,.205,.165,0,360,20)],[Ii(.5,.63,.2,.19,0,360,20),[...Ii(.45,.58,.25,.36,10,-50,6),[.38,.17]]]],Oy=Uy.map(i=>i.flatMap(e=>e.slice(1).map(([t,n],s)=>{let[r,o]=e[s],[a,l]=[t-r,n-o];return{ax:r,ay:o,dx:a,dy:l,one:1/(a*a+l*l||1)}})));function By(i,e,t){let n=81;for(let{ax:s,ay:r,dx:o,dy:a,one:l}of Oy[i]){let c=e-s,h=t-r,p=ha(1,Jc(0,(c*o+h*a)*l)),d=c-o*p,f=h-a*p;n=ha(n,d*d+f*f)}return Dt(Math.sqrt(n)-.078,.025)}function ip(){let i=Zc.length+10,e=new Uint8Array(Pi*Pi*4*i);for(let n=0;n<i;n++)for(let s=0;s<Pi;s++)for(let r=0;r<Pi;r++){let[o,a]=[(r+.5)/Pi,(s+.5)/Pi],l=n<Zc.length?Zc[n](o,a):[By(n-Zc.length,o,a),0,0,1],c=(n*Pi*Pi+s*Pi+r)*4;for(let h=0;h<4;h++)e[c+h]=ha(1,Jc(0,l[h]*(h===3?.75:1)))*255}let t=new tr(e,Pi,Pi,i);return t.format=qt,t.wrapS=t.wrapT=Rs,t.magFilter=Bt,t.minFilter=Bn,t.generateMipmaps=!0,t.needsUpdate=!0,t}function Kc(i,e,t=.62){let[n,s]=[i.getAttribute("position"),i.getIndex()],r=i.getAttribute("cut"),o=n.count,a=n.array,l=Uint32Array.from({length:o},(C,A)=>A),c=C=>{for(;l[C]!==C;)C=l[C]=l[l[C]];return C},h=new Map;for(let C=0;C<o;C++){if(r&&r.getW(C)>.5)continue;let A=`${Math.round(a[C*3]*2e3)},${Math.round(a[C*3+1]*2e3)},${Math.round(a[C*3+2]*2e3)}`,R=h.get(A);R===void 0?h.set(A,C):l[c(C)]=c(R)}for(let C=0;C<s.count;C+=3){let A=c(s.getX(C));l[c(s.getX(C+1))]=A,l[c(s.getX(C+2))]=A}let p=new Map;for(let C=0;C<s.count;C+=3){let A=c(s.getX(C)),R=p.get(A);R?R.push(C):p.set(A,[C])}let d=[],f=[],g=[],x=new Map,u=new Map,m=i.getAttribute("normal"),_=C=>m.getY(C)>.25?0:m.getY(C)<-.25?1:2,M=i.getAttribute("uv"),y=(C,A,R)=>A.find(L=>_(L)===_(C)&&(!M||Math.hypot(M.getX(L)-M.getX(C),M.getY(L)-M.getY(C))<Math.min(.17,Math.max(.05,R*2.5)))),S=(C,A,R,L)=>(d.push(C),g.push(A,R,L),d.length-1),b=(C,A,R)=>{let[L,P,D]=[a[A*3]-a[C*3],a[A*3+1]-a[C*3+1],a[A*3+2]-a[C*3+2]],[O,W,k]=[a[R*3]-a[C*3],a[R*3+1]-a[C*3+1],a[R*3+2]-a[C*3+2]];return Math.hypot(P*k-D*W,D*O-L*k,L*W-P*O)},v=0;for(let C of p.values()){let A=s.getX(C[0]);if(r&&r.getW(A)>.5){if(v++%2)continue;let z=new Set;for(let Z of C)for(let H=0;H<3;H++)z.add(s.getX(Z+H));let[N,U,F]=[0,0,0];for(let Z of z)[N,U,F]=[N+a[Z*3],U+a[Z*3+1],F+a[Z*3+2]];[N,U,F]=[N/z.size,U/z.size,F/z.size],x.clear();for(let Z of z)x.set(Z,S(Z,N+(a[Z*3]-N)*1.38,U+(a[Z*3+1]-U)*1.38,F+(a[Z*3+2]-F)*1.38));for(let Z of C)for(let H=0;H<3;H++)f.push(x.get(s.getX(Z+H)));continue}let[R,L,P,D,O,W,k]=[0,1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let z of C){R+=b(s.getX(z),s.getX(z+1),s.getX(z+2));for(let N=0;N<3;N++){let U=s.getX(z+N)*3;[L,P,D,O,W,k]=[Math.min(L,a[U]),Math.min(P,a[U+1]),Math.min(D,a[U+2]),Math.max(O,a[U]),Math.max(W,a[U+1]),Math.max(k,a[U+2])]}}if(Math.hypot(O-L,W-P,k-D)<e)continue;let q=null;for(let z=e;z>e/12&&!q;z*=.6){let N=new Map,U=new Map;for(let V of C)for(let $=0;$<3;$++){let j=s.getX(V+$);if(U.has(j))continue;let[te,de,Be]=[a[j*3],a[j*3+1],a[j*3+2]],Ne=`${Math.floor((te-L)/z+.25)},${Math.floor((de-P)/z+.25)},${Math.floor((Be-D)/z+.25)}`;U.set(j,Ne);let st=N.get(Ne);st?(st.x+=te,st.y+=de,st.z+=Be,st.many++):N.set(Ne,{x:te,y:de,z:Be,many:1,best:j,d:1e9,sides:[]})}for(let[V,$]of U){let j=N.get($),te=Math.hypot(a[V*3]-j.x/j.many,a[V*3+1]-j.y/j.many,a[V*3+2]-j.z/j.many);te<j.d&&([j.d,j.best]=[te,V]),y(V,j.sides,z)===void 0&&j.sides.push(V)}let F=[],Z=new Set;u.clear();let H=0;for(let V of C){let $=[0,1,2].map(mt=>s.getX(V+mt)),j=$.map(mt=>N.get(U.get(mt))),[te,de,Be]=j.map(mt=>mt.best);if(te===de||de===Be||te===Be)continue;let st=(te<de&&te<Be?[te,de,Be]:de<Be?[de,Be,te]:[Be,te,de]).join();Z.has(st)||(Z.add(st),H+=b(te,de,Be),j.forEach((mt,rt)=>{let rn=y($[rt],mt.sides,z);F.push(rn),u.set(rn,mt.best)}))}H>R*t&&(q=F)}q||(u.clear(),q=C.flatMap(z=>[s.getX(z),s.getX(z+1),s.getX(z+2)])),x.clear();for(let z of q){let N=x.get(z),U=(u.get(z)??z)*3;N===void 0&&x.set(z,N=S(z,a[U],a[U+1],a[U+2])),f.push(N)}}let w=new pn;for(let[C,A]of Object.entries(i.attributes)){let R=A.array.constructor,L=C==="position"?new R(g):new R(d.length*A.itemSize);C!=="position"&&d.forEach((P,D)=>L.set(A.array.subarray(P*A.itemSize,(P+1)*A.itemSize),D*A.itemSize)),w.setAttribute(C,new wt(L,A.itemSize,A.normalized))}return w.setIndex(f),w}var sp=["hx","hy","hz","hp","ht","hr","sp","st","sr","np","nt","nr","lap","lar","lat","lae","lhb","lhw","lfg","lix","lth","las","lsh","rap","rar","rat","rae","rhb","rhw","rfg","rix","rth","ras","rsh","lfx","lfy","lfz","lfp","lkn","rfx","rfy","rfz","rfp","rkn","over","side"],ht=Object.fromEntries(sp.map((i,e)=>[i,e])),da=sp.length,mr=()=>new Float32Array(da),it=(i,e)=>{for(let t in e)i[ht[t]]=e[t]},ky=(i,e)=>{for(let t in e)i[ht[t]]+=e[t]},tn=(i,e)=>{for(let t in e)i[ht[`l${t}`]]=i[ht[`r${t}`]]=e[t]},{sin:Ie,cos:ri,PI:to,max:nn,min:rp,abs:jc,floor:Qc,pow:ju}=Math,si=to*2,et=(i,e=0,t=1)=>rp(t,nn(e,i)),ue=(i,e,t)=>i+(e-i)*t,Oe=(i,e,t)=>{let n=et((t-i)/(e-i));return n*n*(3-2*n)},ua=i=>i-Qc(i),no=i=>Ie(et(i)*to),zy=i=>i<=0?0:1-Math.exp(-6*i)*ri(i*9),io=.088;function op(i,e,t,n=0){let s=1+n*1.6,r=Ie(e*1.9*s+t*5),o=Oe(-.5,.5,Ie(e*.42+t*9))*2-1,a=Ie(e*.7+t*3);if(i.fill(0),it(i,{hx:.02*o,hy:-.014+.003*r-.006*jc(o),hr:.055*o,ht:.05*o,hp:-.03,sp:.05+.022*r,sr:-.075*o,st:-.04*o,np:-.03-.012*r,nr:.03*o+.02*a,lap:.06+.03*a,rap:.04-.03*a,lar:.17+.014*r+.03*nn(0,o),rar:.17+.014*r+.03*nn(0,-o),lae:.34,rae:.3,lat:.18,rat:.18,lsh:.006*r,rsh:.006*r,lfx:io,rfx:-io,lfz:.012,rfz:-.012,lkn:.24,rkn:.24}),tn(i,{fg:.42,ix:.3,th:.2,hb:.08}),n>.02){let l=Oe(.15,.8,n),c=mr();c.set(i),it(c,{hy:-.075,hp:.5,sp:.42+.09*r,np:-.52+.05*r,hx:0,hr:0,sr:0}),tn(c,{ap:.62,ar:.06,ae:.32,at:.1,fg:.7,ix:.7,hb:.3,sh:.012*r}),so(i,c,l)}}var so=(i,e,t,n)=>{if(n)for(let s of n)i[s]+=(e[s]-i[s])*t;else for(let s=0;s<da;s++)i[s]+=(e[s]-i[s])*t},ap=["stretch","scratch","tap","hop","look"],lp=[2.6,2,2.4,1,2.8];function cp(i,e,t,n){let s=Oe(0,.22,t)*(1-Oe(.78,1,t)),r=mr();if(r.set(i),e===0){let o=Oe(.15,.5,t)*(1-Oe(.7,.9,t));it(r,{hy:.004*o,sp:-.2*o,np:-.35*o,sr:.12*Ie(t*9)*o}),tn(r,{ap:2.95,ar:.1,ae:.5-.4*o,at:.4,fg:.1,as:.16*o,fp:-.3*o,sh:.02*o})}else if(e===1)it(r,{rap:2.35,rar:.62,rae:2.15+.12*Ie(n*19),rat:.5,rfg:.75+.3*Ie(n*19),nr:-.16,np:.1,sr:-.05});else if(e===2)it(r,{rfp:.42*nn(0,Ie(n*9)),hx:.03,hr:.08,sr:-.1}),tn(r,{ap:-.24,ar:.62,ae:1.52,at:-.85,hb:.5,fg:.9});else if(e===3){let o=ua(t*2);it(r,{hy:-.05*(1-no(o))+.05*no(o)}),tn(r,{fy:.07*no(o),fp:-.5*no(o),ar:.45,ap:.3,ae:.8})}else it(r,{nt:.85*Ie(t*si),st:.2*Ie(t*si),np:-.05}),t>.5&&it(r,{rap:1.9,rar:.35,rae:1.95,rat:.75,rfg:.1,rhb:.3,rhw:.9});so(i,r,s)}var fa=i=>i<1.5?ue(1,1.7,et(i/1.5)):i<2.6?ue(1.7,2.15,(i-1.5)/1.1):ue(2.15,2.62,et((i-2.6)/3.6))+nn(0,i-6.2)*.12,Qu=i=>rp(.56,.7*i/fa(i));function hp(i,e,t){let n=Oe(1.4,6,t),s=Oe(0,1.4,t),r=e*si,o=Qu(t)*fa(t)/nn(t,.01),a=-ri((e-o/2)*si*2),l=ri(r-.35);i.fill(0),it(i,{hy:ue(-.018,-.05,n)+a*ue(.012,.034,n)*s,hx:.016*Ie(r)*(1-.6*n)*s,hp:ue(0,.13,n),ht:-.2*l*s,hr:.07*Ie(r)*s,sp:ue(.05,.15,n),st:(.2+.2)*l*s*ue(.8,1.15,n),sr:-.075*Ie(r)*s,np:ue(-.04,-.16,n)-a*.03,nr:.045*Ie(r)*(1-n)*s,lar:ue(.18,.24,n),rar:ue(.18,.24,n),lat:ue(.2,.42,n),rat:ue(.2,.42,n),lap:ue(.04,0,n)-l*ue(.5,.98,n)*s,rap:ue(.04,0,n)+l*ue(.5,.98,n)*s,lae:ue(.42,1.48,n)-l*ue(.16,.3,n),rae:ue(.42,1.48,n)+l*ue(.16,.3,n),lfx:ue(.07,.05,n),rfx:-ue(.07,.05,n),lkn:.08,rkn:.08}),tn(i,{fg:ue(.45,1.15,n),ix:ue(.35,1.05,n),th:ue(.2,.7,n),hb:.08,sh:.008*n})}function up(i,e,t,n,s){let r=Oe(.6,5,e),o=Oe(-1,-5.5,e),a=Oe(-7.5,-11,e),l=1-nn(r,o),c=Ie(t*13+n);if(i.fill(0),it(i,{hp:ue(.06,.2,o)+.08*s-.1*r,sp:.02+.2*l-.12*r,np:-.12*r+.24*o-.05,lfx:.082,rfx:-.082,lfy:.1+.2*l+.05*o-.09*r,rfy:.1+.11*l+.03*o-.1*r,lfz:ue(.1,.18,s)*(1-r*1.4)+.05*o,rfz:ue(-.08,-.2,s)*(1-.3*o)-.05*r,lfp:ue(-.35,.12,o)-.45*r,rfp:ue(-.6,.05,o)-.35*r,lkn:.2,rkn:.2,lap:ue(.95,1.5,r)+.2*o+.12*c*a,rap:ue(.45,2.35,r)+.45*o-.12*c*a,lar:ue(.95,.55,r)+.6*o,rar:ue(1.05,.4,r)+.6*o,lae:ue(.65,.28,r),rae:ue(.75,.22,r),lat:.2,rat:.2}),tn(i,{fg:ue(.45,.12,nn(r,o)),ix:.15,th:.05,hb:-.2*o}),a>0){let h=t*11;ky(i,{lap:(1.2*Ie(h)-.2)*a,rap:(1.2*Ie(h+2.2)-.2)*a,lfz:.12*Ie(h*.8)*a,rfz:-.12*Ie(h*.8)*a,lfy:.05*ri(h*.8)*a,rfy:-.05*ri(h*.8)*a})}}function dp(i,e,t){let n=Oe(.25,1.6,t),s=e*ue(.75,1.05,n),r=s*si;i.fill(0);let o=c=>{let h=ua(s+c);return h<.55?ue(2.95,.15,Oe(0,.55,h)):ue(.15,2.95-si,Oe(.55,1,h))},[a,l]=[o(0),o(.5)];it(i,{over:1.22*n,hy:ue(.03+.03*Ie(r),.3+.025*Ie(r*2),n),st:.42*Ie(r)*n,side:.26*Ie(r)*n,sp:ue(.08,-.12,n),np:ue(-.05,-.85,n),lap:ue(.95+.25*Ie(r*2),a,n),rap:ue(.95-.25*Ie(r*2),l,n),lar:ue(.75+.3*ri(r*2),.16,n),rar:ue(.75+.3*ri(r*2),.16,n),lae:ue(.55,.3+.7*nn(0,Ie(r)),n),rae:ue(.55,.3+.7*nn(0,-Ie(r)),n),lfx:.09,rfx:-.09,lfy:ue(.1+.07*Ie(r*2),.02,n),rfy:ue(.1-.07*Ie(r*2),.02,n),lfz:ue(.1*ri(r*2),.11*Ie(r*5),n),rfz:ue(-.1*ri(r*2),-.11*Ie(r*5),n),lfp:-.8,rfp:-.8,lkn:.35,rkn:.35}),tn(i,{fg:.12,ix:.12,th:.35})}function fp(i,e){let t=Ie(e*si),[n,s]=[.5+.5*t,.5-.5*t];i.fill(0),it(i,{hz:.02,hy:-.05,hr:.09*t,hx:.02*t,sr:-.13*t,sp:.04,np:-.3,lap:ue(1.45,2.65,n),rap:ue(1.45,2.65,s),lae:ue(1.35,.42,n),rae:ue(1.35,.42,s),lfx:.1,rfx:-.1,lfy:ue(.04,.26,s),rfy:ue(.04,.26,n),lfz:.17,rfz:.17,lfp:.1,rfp:.1,lkn:.5,rkn:.5}),tn(i,{ar:.14,at:.12,fg:1.35,ix:1.35,th:.9})}function pp(i,e,t){let n=Ie(e*3.1+t),s=Ie(e*4.7+t*2);i.fill(0),it(i,{hz:.05,hr:.07*n,sr:-.05*n,sp:-.06,np:-.42,lap:2.86,rap:2.86,lae:.16+.05*s,rae:.16-.05*s,lfx:.07,rfx:-.07,lfy:.05+.07*nn(0,s),rfy:.05+.07*nn(0,-s),lfz:.03+.12*s,rfz:.03-.12*s,lfp:-.5,rfp:-.5,lkn:.4,rkn:.4}),tn(i,{ar:.1,at:.06,fg:1.3,ix:1.3,th:.9})}function ed(i,e,t,n){let s=Ie(e*1.5+t);i.fill(0);let r=nn(n,-.36),o=Oe(-.3,-.42,n);it(i,{hp:-.06,sp:.12+.02*s,np:-.05,sr:.03*Ie(e*.6+t),lap:.62,rap:.62,lar:.1,rar:.1,lae:.55,rae:.55,lat:.25,rat:.25,lfx:.1,rfx:-.1,lfy:r+.03*o*nn(0,s),rfy:r+.03*o*nn(0,-s),lfz:.32+.09*s*o,rfz:.32-.09*s*o,lfp:-.15*o+.1*s*o,rfp:-.15*o-.1*s*o,lkn:.12,rkn:.12}),tn(i,{fg:.5,ix:.4,th:.3,hb:.25,hw:.9})}function mp(i,e,t,n,s){ed(i,e,t,n),it(i,{sp:.16,sr:-.16*s,lap:1.12+.3*s,rap:1.12-.3*s,lae:.62,rae:.62,nt:.35*s}),tn(i,{ar:.12,at:.12,fg:1.3,ix:1.25,th:.8,hw:.2,hb:0})}function gp(i,e,t){let n=Ie(e*1.6+t*4);i.fill(0),it(i,{hy:.1+.05*n,sp:.16,np:-.08,lfx:-.1,rfx:.1,lfy:.36+.05*n,rfy:.33+.05*n,lfz:.2,rfz:.24,lfp:-.3,rfp:-.3,lkn:.95,rkn:.95}),tn(i,{ap:.55,ar:.35,ae:.95,at:.1,fg:.3,hw:.9})}function xp(i,e,t){let n=mr();n.set(i),e==="front"?(it(n,{sp:i[ht.sp]-.06}),tn(n,{ap:1.02,ar:.02,ae:.62,at:-.22,fg:.5,ix:.45,th:-.1,hb:.12,hw:-.3})):(it(n,{np:i[ht.np]-.08}),tn(n,{ap:2.92,ar:.05,ae:.36,at:-.1,fg:.35,ix:.3,th:-.1,hb:-.75,as:.22,sh:.028})),so(i,n,t)}var td={wave:{lasts:2.3,mood:"happy",arms:!0,act(i,e){let t=Ie(e*11);it(i,{rap:2.72,rar:.5+.14*t,rae:.55-.42*t,rat:-.1,rfg:.02,rix:.02,rth:-.25,rhb:-.2*t,ras:.06,rsh:.02,hr:-.05,sr:.12+.03*t,nr:.12,hx:.018})}},cheer:{lasts:2.6,mood:"shout",arms:!1,act(i,e){let t=ua(e*1.95),n=ju(no(t),.8),s=Ie(e*15);it(i,{hy:-.085*(1-n)+.14*n,sp:-.06-.06*n,np:-.24,hr:.05*Ie(e*6),sr:.06*Ie(e*6)}),it(i,{lap:2.75+.18*s,rap:2.75-.18*s,lfy:.17*n,rfy:.17*n,lfz:-.02-.05*n,rfz:-.02-.09*n,lfp:-.65*n,rfp:-.65*n,lfx:io+.012,rfx:-io-.012}),tn(i,{ar:.52,ae:.42-.3*n,at:.1,fg:1.35,ix:1.35,th:.9,as:.14*n,sh:.025})},mouth:i=>.75+.25*Ie(i*13)},dance:{lasts:0,mood:"happy",arms:!1,act(i,e,t,n){let s=e*2.12,r=(Qc(s/8)+Qc(n*7))%4,o=ua(s),a=Qc(s),l=a%2?1:-1,c=ju(no(o),.7),h=Oe(0,.32,o)*(1-Oe(.68,1,o));if(i.fill(0),tn(i,{fg:.6,ix:.5,th:.3,kn:.4}),r===0){let p={x:.2,z:.1};it(i,{hy:-.115+.05*c,hx:-.045*l*h,hp:.2,sp:.18,st:-.42*l*h,sr:.16*l*h,hr:-.1*l*h,np:-.2+.1*c,nt:.3*l*h}),it(i,l>0?{lfx:ue(.1,p.x,h),lfz:ue(.02,p.z,h),lfy:.05*h,lfp:.35*h,rfx:-.12}:{rfx:-ue(.1,p.x,h),rfz:ue(.02,p.z,h),rfy:.05*h,rfp:.35*h,lfx:.12}),it(i,{lap:.85+.75*l*h,rap:.85-.75*l*h,lar:.55+.3*c,rar:.55+.3*c,lae:1.35-.6*h,rae:1.35-.6*h})}else if(r===1){let p=s*to;it(i,{hy:-.075-.03*ri(s*si),ht:.26*Ie(p),st:-.3*Ie(p),hx:.04*Ie(p),sp:.1,np:-.05-.09*ri(s*si),nr:.1*Ie(p),lfx:.125,rfx:-.125}),it(i,{lkn:.35+.55*nn(0,Ie(p)),rkn:.35+.55*nn(0,-Ie(p)),lfp:-.35*nn(0,Ie(p)),rfp:-.35*nn(0,-Ie(p))}),it(i,{lap:1.15+.4*Ie(s*si),rap:1.15+.4*Ie(s*si+to),lar:.42,rar:.42,lae:1.5+.35*ri(s*si),rae:1.5+.35*ri(s*si+to),lat:.5,rat:.5,lfg:1.3,rfg:1.3,lix:1.3,rix:1.3})}else if(r===2){let p=Ie(s*to/2);it(i,{hx:.07*p,hy:-.045+.035*c,hr:.12*p,sr:-.16*p,st:.12*p,np:-.12,nr:-.08*p,lfx:.12,rfx:-.12,lfy:.045*c*(p<0?1:0),rfy:.045*c*(p>0?1:0),lfp:p<0?-.4*c:0,rfp:p>0?-.4*c:0}),it(i,{rap:2.7+.2*c,rar:.42,rae:.55-.3*c,rfg:.05,rix:.02,lap:.45,lar:.62,lae:1.35,lat:-.6,lhb:.4,lfg:.8})}else it(i,{hy:-.055+.028*c,hx:.025*l,hr:.07*l*h,sp:.12+.12*c,st:.34*l*h,np:-.12-.12*c,nt:a%4===3?.55*h:-.1*l,lfx:.115,rfx:-.115,lsh:.045*nn(0,l)*h,rsh:.045*nn(0,-l)*h,lfp:.3*c*(l>0?1:0),rfp:.3*c*(l<0?1:0)}),it(i,{lap:.5+.35*l*h,rap:.5-.35*l*h,lar:.6,rar:.6,lae:1.5,rae:1.5,lat:.1,rat:.1,lfg:1.2,rfg:1.2,lix:1.2,rix:1.2})},mouth:i=>.25+.2*Ie(i*6.6)},clap:{lasts:2.2,mood:"happy",arms:!0,act(i,e){let t=jc(Ie(e*10.5));it(i,{sp:.05,np:-.1,nr:.06*Ie(e*5)}),tn(i,{ap:1.12,ar:ue(-.1,.24,t),ae:1.05,at:ue(.72,.32,t),fg:.08,ix:.06,th:.1,hb:-.08,hw:-.15,sh:.012})}},point:{lasts:1.8,mood:"calm",arms:!0,act(i,e,t){let n=zy(t*3.4);it(i,{rap:1.5*n,rar:.04,rae:.7*(1-n)+.03,rat:0,rfg:1.45,rix:0,rth:.75,rhw:1.1,ras:.12*n,st:.22*n,sp:.02,lap:-.12})}},laugh:{lasts:2.6,mood:"happy",arms:!0,act(i,e,t){let n=jc(Ie(e*12)),s=Oe(.35,.6,t);it(i,{hy:-.035-.012*n,hp:ue(.26,-.06,s),sp:ue(.36,-.2,s)+.05*n,np:ue(.12,-.42,s)+.05*n,nr:.08*Ie(e*4)}),tn(i,{ap:.62,ar:.1,ae:1.65,at:.75,fg:.6,ix:.5,hb:.3,sh:.02*n})},mouth:i=>.6+.4*jc(Ie(i*12))},cry:{lasts:3.4,mood:"sad",arms:!0,act(i,e){let t=ju(nn(0,Ie(e*5.2)),3);it(i,{hy:-.03,sp:.32+.05*t,np:.34-.09*t,nr:.05*Ie(e*1.4)}),tn(i,{ap:1.78,ar:.16,ae:2.18,at:.42,fg:.75,ix:.75,th:.4,hb:.25,hw:.8,sh:.02+.025*t})}},bow:{lasts:1.9,mood:"calm",arms:!1,act(i,e,t){let n=Oe(0,.3,t)*(1-Oe(.62,.95,t));it(i,{hy:-.03*n,hz:-.05*n,hp:.62*n,sp:.5*n,np:.18*n,rfz:-.13*n-.012,lfz:.05*n,rfp:-.35*n,lap:ue(.06,-.55,n),lar:ue(.17,.75,n),lae:.3,rap:ue(.05,.75,n),rar:.12,rae:ue(.3,1.85,n),rat:ue(.18,.95,n),rfg:.1,lfg:.1,lix:.1,rix:.1})}},sleep:{lasts:0,mood:"calm",arms:!1,act(i,e){let t=Ie(e*1.15),n=Oe(0,1,ua(e*.11))*.16;i.fill(0),it(i,{hy:-.475,hp:-.12,sp:.4+.045*t,np:.42+n,nr:.16,lfx:.085,rfx:-.085,lfz:.25,rfz:.27,lkn:.18,rkn:.18}),tn(i,{ap:1.18,ar:.14,ae:1,at:.62,fg:.8,ix:.8,hb:.3,sh:.012*t})}},throw:{lasts:.85,mood:"calm",arms:!0,act(i,e,t){let n=Oe(0,.3,t)*(1-Oe(.32,.46,t)),s=Oe(.32,.48,t),r=1-Oe(.62,1,t);it(i,{st:-.62*n+.62*s*r,ht:-.2*n+.2*s*r,sp:-.12*n+.3*s*r,rap:ue(ue(.3,2.5,n),ue(.3,1,r),s),rar:ue(.75,.05,s),rae:ue(ue(.4,1.75,n),.12+.3*(1-r),s),rfg:ue(1.1,.05,s),rix:ue(1,0,s),ras:.16*s*r,lap:.95*n,lar:.45,np:-.08})}},kick:{lasts:.72,mood:"calm",arms:!1,act(i,e,t){let n=Oe(0,.24,t)*(1-Oe(.26,.42,t)),s=Oe(.26,.42,t),r=1-Oe(.6,.98,t),o=s*r;it(i,{hy:-.03-.02*n,hp:.1*n-.22*o,ht:-.22*n+.3*o,st:.3*n-.42*o,sp:.12*n-.05*o,np:.14,rfx:-.07+.03*o,rfz:-.27*n+.4*o,rfy:.17*n+.27*o,rfp:-.95*n-.35*o,rkn:.1,lfz:.02,lap:.75*n-.62*o,lar:.55,rap:-.62*n+.62*o,rar:.5,lae:.45,rae:.45})}},push:{lasts:.7,mood:"calm",arms:!0,act(i,e,t){let n=Oe(.12,.34,t)*(1-Oe(.6,1,t)),s=Oe(0,.12,t)*(1-Oe(.12,.3,t));it(i,{hz:.05*n,sp:.24*n-.08*s,np:-.18*n}),tn(i,{ap:ue(.8,1.42,n),ar:.05,ae:ue(1.85,.12,n),at:.1,hb:-1.05,hw:1.35,fg:.02,ix:.02,as:.12*n})}}},nd={calm:{open:.93,squint:0,brow:0,tilt:0,round:0,mouth:0,wide:.035,curve:.62,teeth:0,tongue:0,blush:0},happy:{open:.96,squint:.42,brow:.45,tilt:.05,round:.3,mouth:.5,wide:.043,curve:1,teeth:1,tongue:.7,blush:.5},shout:{open:1.04,squint:.12,brow:.9,tilt:0,round:.4,mouth:1,wide:.046,curve:.75,teeth:1,tongue:1,blush:.35},sad:{open:.76,squint:.05,brow:.3,tilt:1,round:-.3,mouth:.05,wide:.027,curve:-1,teeth:0,tongue:0,blush:.1},wow:{open:1.16,squint:0,brow:1.15,tilt:.1,round:.6,mouth:.62,wide:.022,curve:.05,teeth:0,tongue:.45,blush:.15}};var{sin:Kt,cos:xi,sqrt:Qi,atan2:ro,acos:Vy,max:Nt,min:Gs,abs:gr,floor:vp,hypot:Ms,exp:Li,PI:Hs,sign:Gy}=Math,Ss=Hs*2,Hy=Hs/180;var Wy=new Float64Array(9),p3=new Float64Array(9),yt=(i,e,t)=>{if(!t)return i;let[n,s]=[xi(t),Kt(t)],[r,o]=[(e+1)%3*3,(e+2)%3*3];for(let a=0;a<3;a++){let[l,c]=[i[r+a],i[o+a]];i[r+a]=l*n+c*s,i[o+a]=c*n-l*s}return i},ji=(i,e,t,n)=>[i[0]*e+i[3]*t+i[6]*n,i[1]*e+i[4]*t+i[7]*n,i[2]*e+i[5]*t+i[8]*n],_p=new Float64Array([1,0,0,0,1,0,0,0,1]),Pn=class{constructor(e=0,t=20,n=.5){this.x=e;this.w=t;this.z=n;this.v=0}go(e,t){let{w:n,z:s}=this,r=n*Qi(1-s*s),o=Li(-s*n*t),[a,l]=[xi(r*t),Kt(r*t)],c=this.x-e,h=(this.v+s*n*c)/r;return this.x=e+o*(c*a+h*l),this.v=o*((h*r-s*n*c)*a-(c*r+s*n*h)*l),this.x}},yp=()=>({x:0,y:0,z:0,yaw:0,down:!1,from:[0,0,0],step:1,at:[0,0,0],pitch:0}),bp=[...["lap","rap"].map(i=>[i,25,.58]),...["lar","rar"].map(i=>[i,21,.55]),...["lae","rae"].map(i=>[i,23,.6]),...["lat","rat","lhb","rhb","lhw","rhw"].map(i=>[i,19,.7]),...["lfg","rfg","lix","rix","lth","rth","las","ras","lsh","rsh"].map(i=>[i,24,.85]),...["hx","hy","hz","hp","ht","hr"].map(i=>[i,38,.85]),...["sp","st","sr"].map(i=>[i,27,.68]),...["np","nt","nr"].map(i=>[i,18,.72])],Xy=["hx","hy","hz","hp","ht","hr","lfx","lfy","lfz","lfp","lkn","rfx","rfy","rfz","rfp","rkn","over","side"].map(i=>ht[i]),qy=Array.from({length:da},(i,e)=>e).filter(i=>!Xy.includes(i)),m3=["lfx","lfy","lfz","lfp","lkn","rfx","rfy","rfz","rfp","rkn"].map(i=>ht[i]),Mp=["ground","air","swim","climb","sit","ride","out","hang"],Sp={ground:17,air:15,swim:6,climb:9,sit:8,ride:9,out:5,hang:14},es=class{constructor(e,t){this.x=new Pn(0,11,.24);this.z=new Pn(0,11,.24);this.x=new Pn(0,e,t),this.z=new Pn(0,e,t)}},eh=class{constructor(e,t){this.seed=e;this.face={...nd.calm};this.blink=1;this.look=[0,0];this.talk=0;this.tears=0;this.hands=[0,.8,.2];this.top=[0,1.7,0];this.onStep=null;this.pose=mr();this.want=mr();this.part=mr();this.springs=bp.map(([,e,t])=>new Pn(0,e,t));this.ways={ground:1,air:0,swim:0,climb:0,sit:0,ride:0,out:0,hang:0};this.feet=[yp(),yp()];this.was=[0,0,0];this.yaw=0;this.begun=!1;this.ph=0;this.up=0;this.speed=0;this.lean=new Pn(0,9,.75);this.bank=new Pn(0,9,.75);this.tall=new Pn(1,23,.33);this.dip=new Pn(0,21,.5);this.drop=new Pn(0,24,.95);this.move=null;this.little=null;this.mood="calm";this.tired=0;this.ran=0;this.hold=0;this.holds="front";this.nextBlink=1.4;this.gaze=[0,0,0];this.eyes=[new Pn(0,26,.9),new Pn(0,26,.9)];this.turned=[new Pn(0,10,.85),new Pn(0,10,.85)];this.swings={[ne.hairBack]:new es(10.5,.17),[ne.hairLeft]:new es(12,.17),[ne.hairRight]:new es(12,.17),[ne.hairTop]:new es(19,.16),[ne.skirtFront]:new es(15,.3),[ne.skirtBack]:new es(13.5,.27),[ne.skirtLeft]:new es(14,.28),[ne.skirtRight]:new es(14,.28)};this.headWas=[0,0,0];this.headRan=[0,0,0];this.shake=[0,0,0];this.doing="stand";this.t=0;this.aired=0;this.stood=NaN;this.shown=[[0,0,0],[0,0,0]];this.pitch=[0,0];this.soles=[[0,0,0],[0,0,0]];this.right=[0,0,0];this.headNow=[0,0,0];this.frames=Object.fromEntries(Array.from({length:zs},(e,t)=>[t,{m:new Float64Array(9),o:[0,0,0],s:[1,1,1]}]));this.out=t??new Float32Array(zs*12),this.rng=vp(e*4294967295)||1,this.wait=5+e*6,this.ph=e}luck(){return this.rng=Math.imul(this.rng,1664525)+1013904223>>>0,this.rng/4294967296}play(e){if(!e){this.move&&(this.move.over=!0);return}this.move={is:e,t:0,k:this.move?.k??0,over:!1},this.little=null,this.wait=6}feel(e){this.mood=e}speak(e){this.talk=e}land(e){let t=et(Qi(Nt(0,e))*.62,.15,1.5);this.tall.v-=5.2*t,this.dip.v-=2.3*t,this.aired=0}update(e,t,n=!0){e=Gs(e,.1),this.t+=e;let s=this.t,r=t.size??1,o=t.turn*Hy,a=[t.at.x,t.at.y,t.at.z];this.begun||(this.begun=!0,this.was.splice(0,3,...a),this.yaw=o,this.plant(a,o,t,r));let[l,c]=[a[0]-this.was[0],a[2]-this.was[2]],h=Ms(l,c),p=h>1.6*r||gr(a[1]-this.was[1])>4;p&&(h=0,this.plant(a,o,t,r));let d=a[1]-this.was[1];this.was.splice(0,3,...a);let f=o-this.yaw;f-=Math.round(f/Ss)*Ss,p&&(f=0),this.yaw=o;let g=t.doing==="jump"||t.doing==="fall"?"air":t.doing==="swim"||t.doing==="climb"||t.doing==="sit"||t.doing==="ride"||t.doing==="out"||t.doing==="hang"?t.doing:"ground",x=this.doing==="jump"||this.doing==="fall",u=g==="air";if(u&&!x){t.rise>1.5&&(this.tall.v+=2.1+Gs(3,t.rise*.22));for(let F of this.feet)F.down=!1}u?this.aired+=e:x&&(this.plant(a,o,t,r),this.aired=0),this.doing=t.doing;let m=0;for(let F of Mp){let Z=this.ways[F];this.ways[F]=F===g?Z+(1-Z)*(1-Li(-Sp[F]*e)):Z*Li(-Sp[g]*e),m+=this.ways[F]}for(let F of Mp)this.ways[F]/=m;let _=Nt(0,t.speed)/r,M=this.speed;this.speed+=(_-this.speed)*(1-Li(-14*e));let y=this.speed;this.ran=et(this.ran+(y>4.6&&g==="ground"?e/14:-e/5),0,1),this.tired=Nt(this.tired-e/4.5,y>4.6?Oe(.55,1,this.ran):0);let{want:S,part:b,ways:v}=this;S.fill(0);let w=F=>{for(let Z=0;Z<da;Z++)S[Z]+=b[Z]*F},C=Oe(.12,.7,y);v.ground>.003&&(C<1&&(op(b,s,this.seed*10,y<.4?this.tired:0),w(v.ground*(1-C))),C>0&&(this.ph=(this.ph+h/r/Nt(.35,y/fa(y)))%1,hp(b,this.ph,y),w(v.ground*C))),v.air>.003&&(up(b,t.rise,s,this.seed*10,Oe(2,5.5,y)),w(v.air)),v.swim>.003&&(dp(b,s+this.seed*3,y),w(v.swim)),v.climb>.003&&(this.up=(this.up+d/r/.62+10)%1,fp(b,this.up),w(v.climb));let A=((t.floor??a[1]-9)-a[1])/r,R=et(f/Nt(e,.004)/2.4,-1,1);v.sit>.003&&(ed(b,s,this.seed*10,A),w(v.sit)),v.ride>.003&&(mp(b,s,this.seed*10,A,this.bank.x*3),w(v.ride)),v.hang>.003&&(pp(b,s,this.seed*10),w(v.hang)),v.out>.003&&(gp(b,s,this.seed*10),w(v.out));let L=g==="ground"&&y<.4,P=this.mood,D=0,O=1-v.ground;if(this.move){let F=this.move,Z=td[F.is];if(F.t+=e,Z.lasts&&F.t>Z.lasts&&(F.over=!0),!Z.arms&&!L&&F.t>.25&&(F.over=!0),F.k=et(F.k+(F.over?-e/.22:e/.16)),F.over&&F.k<=0)this.move=null;else{let H=Oe(0,1,F.k);b.set(S),Z.act(b,F.t,Z.lasts?et(F.t/Z.lasts):0,this.seed),L||!Z.arms?(so(S,b,H),Z.arms||(O=Nt(O,H))):so(S,b,H,qy),F.over||(P=Z.mood),D=(Z.mouth?.(F.t)??0)*H}}else if(L&&this.tired<.1&&!t.holds&&n){if(this.wait-=e,this.wait<0&&!this.little&&(this.little={is:vp(this.luck()*ap.length),t:0}),this.little){let F=this.little;F.t+=e;let Z=F.t/lp[F.is];Z>=1?(this.little=null,this.wait=6+this.luck()*9):cp(S,F.is,Z,s),(F.is===3||F.is===2)&&(O=Nt(O,Oe(0,.2,Z)*(1-Oe(.8,1,Z))))}}else this.little=null,this.wait=Nt(this.wait,3);let W=t.holds?1:0;t.holds&&(this.holds=t.holds),this.hold+=(W-this.hold)*(1-Li(-13*e)),this.hold>.01&&xp(S,this.holds,this.hold);let k=(y-M)/Nt(e,.004),q=this.lean.go(g==="ground"?et(k*.021,-.3,.28):0,e),z=this.bank.go(g==="ground"||g==="ride"?et(R*.2*Oe(.6,5,y),-.24,.24):0,e);S[ht.sp]+=q*.6,S[ht.hp]+=q*.55,S[ht.st]+=R*.12*C;let{pose:N,springs:U}=this;N.set(S),bp.forEach(([F],Z)=>{let H=U[Z],V=ht[F],$=S[V]-H.x;gr($)>Hs&&(F==="lap"||F==="rap")&&(H.x+=Gy($)*Ss),N[V]=n?H.go(S[V],e):H.x=S[V]}),this.watch(e,t,a,o,r,y,R,n),this.legs(e,t,a,o,r,y,C,O,g),this.solve(e,t,a,o,r,z,g),this.mimic(e,P,D,g,t)}plant(e,t,n,s){this.feet.forEach((r,o)=>{let a=o?-1:1,c=this.speed>1?o?-.1:.12:a*.012;this.setDown(r,[a*io,0,c],e,t,n,s),r.step=1})}setDown(e,t,n,s,r,o){let[a,l]=[xi(s),Kt(s)];e.x=n[0]+(t[0]*a+t[2]*l)*o,e.z=n[2]+(t[2]*a-t[0]*l)*o,e.y=n[1]+this.slope(r,e.x-n[0],e.z-n[2]),e.yaw=s,e.down=!0,e.at=[t[0],(e.y-n[1])/o,t[2]]}slope(e,t,n){let s=e.slope;return!s||s.y<.3?0:et(-(s.x*t+s.z*n)/s.y,-.4,.4)}legs(e,t,n,s,r,o,a,l,c){let{pose:h,feet:p}=this,[d,f]=[xi(s),Kt(s)],g=(b,v,w)=>{let[C,A]=[(b-n[0])/r,(w-n[2])/r];return[C*d-A*f,(v-n[1])/r,C*f+A*d]},x=isFinite(this.stood)?n[1]-this.stood:0;this.stood=n[1];let u=a>.35,m=Qu(o),_=fa(o),M=o/_,y=et(m*_/Nt(o,.01),.12,.72),S=Oe(2.2,5.8,o);p.forEach((b,v)=>{let w=v?-1:1,C=v?"r":"l",A=[h[ht[`${C}fx`]],0,h[ht[`${C}fz`]]];if(c==="ground")if(u){let R=(this.ph+(v?.5:0))%1;if(R<y){let L=R/y,P=[A[0],0,m*(.5-L)+.02];b.down||(this.setDown(b,P,n,s,t,r),this.onStep?.(b.x,b.y,b.z,ue(.35,1,S))),b.step=1;let D=g(b.x,b.y,b.z),O=Ms(D[0]-P[0],D[2]-P[2]),W=Oe(.1,.34,O)*(1-Li(-16*e));W>0&&(b.x+=((P[0]-D[0])*d+(P[2]-D[2])*f)*r*W,b.z+=((P[2]-D[2])*d-(P[0]-D[0])*f)*r*W);let k=n[1]+this.slope(t,b.x-n[0],b.z-n[2]);b.y+=(k-b.y)*Nt(W,Oe(.09,.2,gr(k-b.y))),b.at=g(b.x,b.y,b.z),b.pitch=.3*(1-S*.6)*(1-Oe(0,.22,L))-ue(.62,.85,S)*Oe(.58,1,L)}else{let L=(R-y)/(1-y);b.down&&(b.down=!1,b.from=[...b.at]);let P=Oe(0,1,L),D=-(1-y)*M*.9,[O,W]=[L*L,L*L*L],k=(2*W-3*O+1)*b.from[2]+(W-2*O+L)*D+(3*O-2*W)*(m/2+.02)+(W-O)*D,q=ue(.075,.24,S)*Oe(0,.42,L)*(1-Oe(.42,1,L))+.02*Kt(L*Hs),[z,N]=[A[0]*d+k*f,k*d-A[0]*f];b.at=[ue(b.from[0],A[0],P),q+this.slope(t,z*r,N*r)/r,k],b.pitch=ue(-ue(.62,.85,S)-.5*S*Kt(Hs*Gs(1,L*1.6)),.3*(1-S*.6),Oe(.15,.92,L))}}else{!b.down&&b.step>=1&&(b.from=[...b.at],b.step=0);let R=p[1-v];if(b.down){let D=n[1]+this.slope(t,b.x-n[0],b.z-n[2]);b.y+=x+(D-b.y-x)*(1-Li(-10*e))}let L=g(b.x,b.y,b.z),P=s-b.yaw;if(P-=Math.round(P/Ss)*Ss,b.down&&R.step>=1&&(Ms(L[0]-A[0],L[2]-A[2])>.075||gr(P)>.45)&&(b.down=!1,b.step=0,b.from=[...b.at]),b.down)b.at=L,b.pitch*=Li(-12*e);else{b.step=Gs(1,b.step+e/.19);let D=Oe(0,1,b.step);b.at=[ue(b.from[0],A[0],D),ue(b.from[1],0,D)+.055*Kt(Hs*b.step),ue(b.from[2],A[2],D)],b.pitch=-.4*Kt(Hs*b.step),b.step>=1&&(this.setDown(b,A,n,s,t,r),this.onStep?.(b.x,b.y,b.z,.2))}}else b.down=!1;if(l>.001){let R=Gs(1,l),L=[A[0],h[ht[`${C}fy`]],A[2]];c!=="ground"&&!b.down&&(b.at=b.at.map((D,O)=>D+(L[O]-D)*(1-Li(-18*e))));let P=[ue(b.at[0],L[0],R),ue(b.at[1],L[1]+(c==="ground"?b.at[1]:0),R),ue(b.at[2],L[2],R)];this.shown[v]=P,this.pitch[v]=ue(b.pitch,h[ht[`${C}fp`]],R),c!=="ground"&&(b.pitch=this.pitch[v])}else this.shown[v]=b.at,this.pitch[v]=b.pitch})}feetAt(e){return this.soles[e]}watch(e,t,n,s,r,o,a,l){let{pose:c}=this,[h,p]=[0,0];if(t.eyes){let[u,m,_]=[t.eyes.x-n[0],t.eyes.y-n[1]-1.33*r,t.eyes.z-n[2]],M=ro(u,_)-s;M-=Math.round(M/Ss)*Ss;let y=Oe(2.5,2,gr(M));h=et(M,-1.25,1.25)*y,p=et(ro(m,Nt(.2,Ms(u,_))),-.8,.8)*y}else{if(this.gaze[2]-=e,this.gaze[2]<0){this.gaze[2]=.7+this.luck()*2.6;let u=o>.6?.18:.55;this.gaze[0]=this.luck()<.4?0:(this.luck()-.5)*2*u,this.gaze[1]=(this.luck()-.55)*.3}h=this.gaze[0]+a*.5*Oe(.5,3,o),p=this.gaze[1]}if(!l)return;let d=c[ht.ht]+c[ht.st],[f,g]=[this.turned[0].go(h*.72,e),this.turned[1].go(p*.62,e)],x=this.move&&!td[this.move.is].arms?.15:1;c[ht.nt]=c[ht.nt]*(1-.8*x)+(f-d*.85)*x,c[ht.np]+=-g*x-(c[ht.sp]+c[ht.hp])*.45,this.look[0]=et(this.eyes[0].go((h-f)*1.6+h*.15,e),-1,1),this.look[1]=et(this.eyes[1].go((p-g)*1.8+p*.2,e),-1,1)}solve(e,t,n,s,r,o,a){let{pose:l,shown:c}=this,h=D=>l[ht[D]],p=et(this.tall.go(1+(a==="air"?et(gr(t.rise)*.011,0,.09):0),e),.62,1.32),d=1/Qi(p),f=this.dip.go(0,e),g=this.ways.sit+this.ways.ride,x=ue(0,-.485,g),u=0;if(a==="ground")for(let D=0;D<2;D++){let O=c[D],W=(D?-1:1)*Lt.hipX+h("hx"),k=Nt(0,-this.pitch[D])*.085,q=Ms(O[0]-W,O[2]-h("hz")),z=(Lt.thigh+Lt.shin)*1.045,N=Qi(Nt(.02,z*z-q*q))+Lt.ankle+k+O[1];u=Gs(u,N-Lt.hipY-h("hy"))}let m=this.drop.go(Nt(u,-.22),e),_=[Kt(o)*.55,0,0],M=[h("hx")+_[0],Lt.root+x+h("hy")+m+et(f,-.2,.05),h("hz")],y=this.frames,S=y[ne.root];S.m.set(_p),yt(S.m,1,h("ht")),yt(S.m,0,h("over")+h("hp")),yt(S.m,2,o*-1+h("hr")+h("side")),S.o=M;let b=(D,O,W,k=[0,0,0])=>{let q=y[D],z=y[O],N=F=>gi[D*3+F]-gi[O*3+F]+k[F],U=ji(z.m,N(0),N(1),N(2));return q.o=[z.o[0]+U[0],z.o[1]+U[1],z.o[2]+U[2]],q.m.set(z.m),W(q.m),q};b(ne.spine,ne.root,D=>{yt(D,1,h("st")*.4),yt(D,0,h("sp")*.5),yt(D,2,h("sr")*.5)}),b(ne.chest,ne.spine,D=>{yt(D,1,h("st")*.6),yt(D,0,h("sp")*.5),yt(D,2,h("sr")*.5)});let v=b(ne.head,ne.chest,D=>{yt(D,1,h("nt")),yt(D,0,h("np")),yt(D,2,h("nr"))});for(let D of[0,1]){let[O,W]=[D?"r":"l",D?-1:1],k=D*ks,q=F=>l[ht[`${O}${F}`]],z=1+et(q("as"),-.2,.5),N=b(ne.upper+k,ne.chest,F=>{yt(F,0,-q("ap")),yt(F,2,W*q("ar")),yt(F,1,-W*q("at"))},[0,q("sh")+.022*Oe(1.6,3,q("ap"))*(1-gr(xi(q("ar")))*.2),0]);N.s=[1/Qi(z),z,1/Qi(z)];let U=b(ne.fore+k,ne.upper+k,F=>yt(F,0,-et(q("ae"),-.05,2.5)),[0,-Lt.upper*(z-1),0]);U.s=N.s,b(ne.hand+k,ne.fore+k,F=>{yt(F,1,-W*q("hw")),yt(F,2,-W*q("hb"))},[0,-Lt.fore*(z-1),0]);for(let[F,Z,H]of[[ne.fingers,ne.tips,"fg"],[ne.index,ne.indexTip,"ix"]])b(F+k,ne.hand+k,V=>yt(V,2,-W*q(H)*.95)),b(Z+k,F+k,V=>yt(V,2,-W*q(H)*1.1));b(ne.thumb+k,ne.hand+k,F=>{yt(F,0,.35*q("th")),yt(F,2,-W*q("th")*.8)})}for(let D of[0,1])this.leg(D,h(D?"rkn":"lkn"),t,s);this.sway(e,t,s,n,r);let[w,C]=[xi(s)*r,Kt(s)*r],{out:A}=this;for(let D=0;D<zs;D++){let{m:O,o:W,s:k}=y[D],[q,z,N]=[gi[D*3],gi[D*3+1],gi[D*3+2]],U=V=>{let[$,j,te]=[O[V]*k[0],O[3+V]*k[1],O[6+V]*k[2]];return[$,j,te,W[V]-$*q-j*z-te*N]},[F,Z,H]=[U(0),U(1),U(2)];for(let V=0;V<4;V++){let[$,j,te]=[F[V]*d,Z[V]*p,H[V]*d];A[D*12+V]=$*w+te*C+(V===3?n[0]:0),A[D*12+4+V]=j*r+(V===3?n[1]:0),A[D*12+8+V]=te*w-$*C+(V===3?n[2]:0)}}let R=(D,O,W,k)=>{let q=y[D],z=ji(q.m,O,W,k),[N,U,F]=[(q.o[0]+z[0])*d,(q.o[1]+z[1])*p,(q.o[2]+z[2])*d];return[n[0]+N*w+F*C,n[1]+U*r,n[2]+F*w-N*C]},[L,P]=[R(ne.hand,0,-.06,0),R(ne.hand+ks,0,-.06,0)];this.hands.splice(0,3,(L[0]+P[0])/2,(L[1]+P[1])/2,(L[2]+P[2])/2),this.right.splice(0,3,...P),this.top.splice(0,3,...R(ne.head,0,.62,0)),this.headNow.splice(0,3,...R(ne.head,0,.26,0));for(let D of[0,1])this.soles[D].splice(0,3,...R(ne.foot+D*ur,0,-Lt.ankle,.04))}leg(e,t,n,s){let r=this.frames,o=e*ur,a=e?-1:1,l=r[ne.root],c=ji(l.m,a*Lt.hipX,Lt.hipY-Lt.root,0),h=[l.o[0]+c[0],l.o[1]+c[1],l.o[2]+c[2]],p=this.shown[e],d=this.pitch[e],f=this.frames[ne.foot+o];f.m.set(_p);let g=this.ways.swim;if(g>.01&&yt(f.m,0,(this.pose[ht.over]+this.pose[ht.hp])*g),yt(f.m,1,a*.16+(this.feet[e].down?et(this.turnOf(e,s),-.7,.7):0)),n.slope&&n.slope.y>.3&&this.ways.ground>.5){let[Z,H]=[xi(s),Kt(s)],[V,$]=[n.slope.x*Z-n.slope.z*H,n.slope.x*H+n.slope.z*Z],j=this.feet[e].down?1:.5;yt(f.m,0,ro($,n.slope.y)*j),yt(f.m,2,-ro(V,n.slope.y)*j)}let x=Wy;x.set(f.m),yt(f.m,0,-d);let u=d<0?Lt.toeZ+.012:-.045,m=ji(x,0,0,u),_=ji(f.m,0,Lt.ankle,-u),M=[p[0]+m[0]+_[0],p[1]+m[1]+_[1],p[2]+m[2]+_[2]];if(g>.01){let Z=ji(l.m,p[0],p[1]-Lt.root+Lt.ankle,p[2]);M=[ue(M[0],l.o[0]+Z[0],g),ue(M[1],l.o[1]+Z[1],g),ue(M[2],l.o[2]+Z[2],g)]}let y=[M[0]-h[0],M[1]-h[1],M[2]-h[2]],S=Ms(...y)||1e-4,b=Lt.thigh+Lt.shin,v=et(S/(b*.998),1,1.12),w=b*.998*v;S>w&&(y=[y[0]*w/S,y[1]*w/S,y[2]*w/S],M=[h[0]+y[0],h[1]+y[1],h[2]+y[2]],S=w);let C=Nt(S,.12),[A,R]=[Lt.thigh*v,Lt.shin*v],L=Vy(et((A*A+C*C-R*R)/(2*A*C),-1,1)),P=[y[0]/S,y[1]/S,y[2]/S],D=ji(l.m,Kt(a*t),0,xi(a*t)),O=[D[0],D[1]+.25*Nt(0,P[2]),D[2]],W=O[0]*P[0]+O[1]*P[1]+O[2]*P[2],k=[O[0]-P[0]*W,O[1]-P[1]*W,O[2]-P[2]*W],q=Ms(...k)||1;k=[k[0]/q,k[1]/q,k[2]/q];let z=[h[0]+(P[0]*xi(L)+k[0]*Kt(L))*A,h[1]+(P[1]*xi(L)+k[1]*Kt(L))*A,h[2]+(P[2]*xi(L)+k[2]*Kt(L))*A],N=(Z,H,V)=>{let $=[H[0]-V[0],H[1]-V[1],H[2]-V[2]],j=Ms(...$)||1;$[0]/=j,$[1]/=j,$[2]/=j;let te=k[0]*$[0]+k[1]*$[1]+k[2]*$[2],de=[k[0]-$[0]*te,k[1]-$[1]*te,k[2]-$[2]*te],Be=Ms(...de)||1;de=[de[0]/Be,de[1]/Be,de[2]/Be],Z.m.set([$[1]*de[2]-$[2]*de[1],$[2]*de[0]-$[0]*de[2],$[0]*de[1]-$[1]*de[0],...$,...de]),Z.o=H,Z.s=[1/Qi(v),v,1/Qi(v)]};N(r[ne.thigh+o],h,z),N(r[ne.shin+o],z,M),f.o=M;let U=r[ne.toe+o],F=ji(f.m,0,.02-Lt.ankle,Lt.toeZ);U.o=[M[0]+F[0],M[1]+F[1],M[2]+F[2]],U.m.set(f.m),yt(U.m,0,d<0?Nt(d,-.95)*(this.feet[e].down||this.ways.ground<.5?.95:.5):0)}turnOf(e,t){let n=this.feet[e].yaw-t;return n-Math.round(n/Ss)*Ss}sway(e,t,n,s,r){let o=this.frames,{shake:a,headWas:l,headRan:c,swings:h,pose:p}=this,d=o[ne.head],[f,g]=[xi(n),Kt(n)],x=[s[0]/r+d.o[0]*f+d.o[2]*g,s[1]/r+d.o[1],s[2]/r+d.o[2]*f-d.o[0]*g],u=Nt(e,.008),m=[0,1,2].map(O=>et((x[O]-l[O])/u,-14,14));for(let O=0;O<3;O++){let W=et((m[O]-c[O])/u,-60,60);a[O]+=(W-a[O])*(1-Li(-20*e)),c[O]=m[O],l[O]=x[O]}let _=.55,[M,y,S]=[a[0]*f-a[2]*g+(m[0]*f-m[2]*g)*_,a[1]+m[1]*.75,a[0]*g+a[2]*f+(m[0]*g+m[2]*f)*_],b=p[ht.np]+p[ht.sp]+p[ht.hp]+p[ht.over],v=p[ht.nr]+p[ht.sr]+p[ht.hr],w=Kt(this.t*1.7+this.seed*9)*.025;for(let O of[ne.hairBack,ne.hairLeft,ne.hairRight,ne.hairTop]){let W=h[O],k=O===ne.hairTop,q=k?.007:.036,z=W.x.go(k?-S*q:et(S*q-b*.75,O===ne.hairBack?-.35:-.9,1.25)+w,e),N=k?0:et(-y*.016,0,.9),U=W.z.go(k?M*q:et(-M*q*.8-v*.7,-.8,.8)+(O===ne.hairLeft?N:O===ne.hairRight?-N:0),e),F=o[O],Z=ji(d.m,gi[O*3],gi[O*3+1]-Lt.neck,gi[O*3+2]);if(F.o=[d.o[0]+Z[0],d.o[1]+Z[1],d.o[2]+Z[2]],F.m.set(d.m),yt(F.m,0,z+(O===ne.hairBack?N:0)),yt(F.m,2,U),k){let H=et(1+W.x.v*.01-y*.0016,.86,1.16);F.s=[1/Qi(H),H,1/Qi(H)]}}let C=o[ne.root],A=O=>{let W=o[ne.thigh+O*ur].m;return[ro(-W[5],Nt(.05,W[4])),ro(-W[3],Nt(.05,W[4]))]},[R,L]=[A(0),A(1)],P=p[ht.hp]+p[ht.over],D=et(-y*.018,-.05,.75);for(let[O,W,k]of[[ne.skirtFront,-Nt(.02,Nt(R[0],L[0])*.86+P*.4)-D*.8,0],[ne.skirtBack,Nt(.02,-Gs(R[0],L[0])*.8-P*.2)+D*.8+et(S*.012,0,.35),0],[ne.skirtLeft,-((R[0]+L[0])/2)*.35+et(S*.01,-.2,.3),Nt(0,R[1])*.7+D*.8-et(M*.01,-.2,.2)],[ne.skirtRight,-((R[0]+L[0])/2)*.35+et(S*.01,-.2,.3),Gs(0,L[1])*.7-D*.8-et(M*.01,-.2,.2)]]){let q=h[O],z=o[O],N=ji(C.m,gi[O*3],gi[O*3+1]-Lt.root,gi[O*3+2]);z.o=[C.o[0]+N[0],C.o[1]+N[1],C.o[2]+N[2]],z.m.set(C.m),yt(z.m,0,et(q.x.go(W,e),-1.75,1.3)),yt(z.m,2,et(q.z.go(k,e),-1,1))}}mimic(e,t,n,s,r){let{face:o}=this;s==="air"&&r.rise<-6.5&&this.aired>.7&&(t="wow");let a={...nd[t]};this.speed>4.8&&s==="ground"&&t==="calm"&&Object.assign(a,{mouth:.16+.12*this.ran,wide:.032,teeth:.8,brow:.2,curve:.55}),this.tired>.25&&t==="calm"&&Object.assign(a,{mouth:.42+.2*Kt(this.t*6),wide:.026,open:.7,tilt:.45,curve:.1});let l=this.move?.is==="sleep"&&!this.move.over,c=this.move?.is==="cry"&&!this.move.over;if((l||c)&&(a.open=0),this.move?.is==="laugh"&&!this.move.over&&Object.assign(a,{open:.08,squint:1,mouth:1}),n&&(a.mouth=Nt(a.mouth*.4,n)),this.talk>0){this.talk-=e;let h=this.t;a.mouth=et(.42+.4*Kt(h*21)*Kt(h*13.3+1)+.25*Kt(h*33),.02,.9),a.wide+=.007*Kt(h*17),a.teeth=.7}for(let h in o){let p=h;o[p]+=(a[p]-o[p])*(1-Li(-(p==="mouth"?26:13)*e))}this.tears=c?(this.tears+e*.9)%1||.001:0,this.nextBlink-=e,this.nextBlink<-.13&&(this.nextBlink=this.luck()<.18?.12:1.6+this.luck()*3.4),this.blink=this.nextBlink<0?1-Kt(-this.nextBlink/.13*Hs)**.7:1}};var oo=128,ma=zs*3;var wp=`
attribute vec4 color,more,bone,weigh;
#include <batching_pars_vertex>
uniform highp sampler2D uPeople;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
flat varying vec2 vIs;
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
    vWho=who;
  #endif
}`,Yy=`
float mark(float d,float w){return clamp(.5-d/w,0.,1.);}
vec3 face(vec3 skin,vec2 p,float w,out float wet){
  wet=0.;
  #define OWN(n) texelFetch(uPeople,ivec2(${ma}+n,vWho),0)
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
}`,$y=`
uniform highp sampler2D uPeople;
uniform highp sampler2DArray uCloth;
uniform vec3 uWhite,uInk;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
flat varying vec2 vIs;
flat varying int vWho;
uniform float uEdge;
${Zi}${Ci}${xs}${Zr}${Lc}${Yy}
float tile(float n){return n<.5?${bs[0]}:n<1.5?${bs[1]}:n<2.5?${bs[2]}:n<3.5?${bs[3]}:n<4.5?${bs[4]}:n<5.5?${bs[5]}:n<6.5?${bs[6]}:${bs[7]};}
void main(){
  vec4 mine=texelFetch(uPeople,ivec2(${ma},vWho),0),other=texelFetch(uPeople,ivec2(${ma+1},vWho),0);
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
${Us}
}`,Zy=[4.5,7,9,11],Jy=[1,1,2,2],Ap={far:4.6,most:4},Ky=[[5,10],[6,14],[7.5,19],[8,22]],Xt={points:4200,corners:16500,farPoints:3e3,farCorners:15700,midPoints:1900,midCorners:9600,smallPoints:1200,smallCorners:6e3},xr={points:8900,corners:5e4};function pa(i,e,t,n){let s=i;for(let r=0;s.getAttribute("position").count>e||s.getIndex().count>t;r++)s=Kc(i,n*1.4**r,Math.max(0,.62-.06*r));return s}var jy=5200;function Qy(i){let e=dr(i,1,.55);for(let t of[.38,.22])e.getIndex().count>jy*3&&(e=dr(i,1,t));return e}function eb(i){let[e,t]=[Qy(i),dr(i,0)];return[pa(e,Xt.points,Xt.corners,.012),pa(t,Xt.farPoints,Xt.farCorners,.02),pa(Kc(t,.034),Xt.midPoints,Xt.midCorners,.05),pa(Kc(t,.1,.5),Xt.smallPoints,Xt.smallCorners,.14)]}var th=[[.0385,.0495,0,.0062,0,0,0,.35,0],[.0395,.0505,1,.0048,0,0,0,.4,.15],[.038,.048,0,.0056,1,0,0,.75,.1],[.041,.043,.3,.0058,0,0,0,.3,0],[.0375,.0475,0,.0092,0,0,0,.2,0],[.039,.0485,.6,.005,0,1,0,.35,.05],[.0375,.051,.1,.0055,0,0,0,.5,.75],[.0385,.049,0,.0058,0,0,1,.45,.2]],id=class extends Eo{constructor(){super(...arguments);this.plain=[];this.near=[]}onBeforeShadow(...t){this.plain.forEach((n,s)=>n!==void 0&&this.setGeometryIdAt(s,n)),super.onBeforeShadow(...t),this.near.forEach((n,s)=>n!==void 0&&this.setGeometryIdAt(s,n))}},sd=class{constructor(e,t,n){this.home=e;this.row=t;this.hands=new Y;this.top=new Y;this.now={at:new Y,turn:0,doing:"stand",speed:0,rise:0};this.level=0;this.ids=[-1,-1,-1,-1];let s=[...JSON.stringify(n)].reduce((r,o)=>(Math.imul(r,33)^o.charCodeAt(0))>>>0,5381)/4294967296;this.rig=new eh(s,e.rows(t)),this.rig.onStep=(r,o,a,l)=>e.step?.(this,tb.set(r,o,a),l),this.dress(n)}dress(e){this.look=e,this.home.wear(this)}show(e){let t=this.now;t.at.copy(e.at),Object.assign(t,{turn:e.turn,doing:e.doing,speed:e.speed,rise:e.rise,slope:e.slope,floor:e.floor,eyes:e.eyes,holds:e.holds,size:e.size,gone:e.gone})}play(e){this.rig.play(e)}mood(e){this.rig.feel(e)}talk(e){this.rig.speak(e)}land(e){this.rig.land(e)}},tb=new Y,nb=new Mt,Tp=new Mt().makeScale(0,0,0),ga=class{constructor(e,t,n=null){this.most=t;this.only=n;this.node=new Yn;this.step=null;this.all=[];this.free=[];this.how=3;this.places={};this.first=[];this.room=1;this.data=new Float32Array(oo*t*4);let s=this.rowsOf=new Fn(this.data,oo,t,qt,Tn);s.magFilter=s.minFilter=Ot,s.needsUpdate=!0;let r={uPeople:{value:s},uCloth:{value:ip()},uWhite:{value:new Y(...e.color("bone"))},uInk:{value:new Y(...e.color("ink")).multiplyScalar(.6)}},o=new Et({uniforms:{...e.shared,...r},vertexShader:wp,fragmentShader:$y,side:vn,shadowSide:vn});this.depth=new Et({uniforms:{...r},defines:{DEPTH:""},vertexShader:wp,fragmentShader:"void main(){gl_FragColor=vec4(1.);}"}),this.mesh=new id(t,8,24,o),this.mesh.sortObjects=!1,this.mesh.frustumCulled=!1,this.mesh.castShadow=!0,this.mesh.customDepthMaterial=this.depth,this.mesh.layers.set(2),this.mesh.renderOrder=-3;for(let p=t-1;p>=0;p--)this.free.push(p);let a=new fs,l=new ds(2,2).rotateX(-Math.PI/2);a.index=l.index,a.setAttribute("position",l.getAttribute("position"));let c=new Wi(new Float32Array(t*3*4),4),h=new Wi(new Float32Array(t*3*4),4);c.setUsage(gs),h.setUsage(gs),a.setAttribute("at",c),a.setAttribute("how",h),a.instanceCount=0,this.blobs=new Yt(a,ib(e.shared)),this.blobs.frustumCulled=!1,this.blobs.renderOrder=3,this.blobs.layers.set(2),this.node.add(this.mesh,this.blobs)}rows(e){return this.data.subarray(e*oo*4,e*oo*4+zs*12)}join(e){let t=this.free.pop();if(t===void 0)throw new Error(`There is room for ${this.most} people here, and no more.`);let n=new sd(this,t,e);return this.all.push(n),n}leave(e){let t=e,n=this.all.indexOf(t);n<0||(this.all.splice(n,1),this.mesh.setVisibleAt(t.row,!1),this.free.push(t.row))}wear(e){let{mesh:t}=this;if(this.only!==null)return this.wearOne(e,pa(dr(e.look,this.only),xr.points,xr.corners,.012));let[n,s,r,o]=eb(e.look),{ids:a}=e;if(a[0]<0){let l=this.places[e.row];if(l)l.forEach((c,h)=>a[h]=c);else{let[c,h]=[Xt.points+Xt.farPoints+Xt.midPoints+Xt.smallPoints,Xt.corners+Xt.farCorners+Xt.midCorners+Xt.smallCorners];for((t.unusedVertexCount<c||t.unusedIndexCount<h)&&(this.room=Math.min(this.most,Math.max(2,this.room*2)),t.setGeometrySize(c*this.room+8,h*this.room+24)),a[0]=t.addGeometry(n,Xt.points,Xt.corners),a[1]=t.addGeometry(s,Xt.farPoints,Xt.farCorners),a[2]=t.addGeometry(r,Xt.midPoints,Xt.midCorners),a[3]=t.addGeometry(o,Xt.smallPoints,Xt.smallCorners),this.places[e.row]=[...a];t.instanceCount<=e.row;){let p=t.addInstance(a[0]);t.setMatrixAt(p,Tp),t.setVisibleAt(p,!1)}}}for(let[l,c]of[n,s,r,o].entries())t.setGeometryAt(a[l],c),c.dispose();this.shape(e),this.color(e)}wearOne(e,t){let{mesh:n}=this;if(e.ids[0]<0){let s=this.places[e.row];for(!s&&n.unusedVertexCount<xr.points&&n.setGeometrySize(xr.points*this.most+8,xr.corners*this.most+24),e.ids.fill(s?s[0]:n.addGeometry(t,xr.points,xr.corners)),this.places[e.row]=[...e.ids];n.instanceCount<=e.row;)n.setMatrixAt(n.addInstance(e.ids[0]),Tp)}n.setGeometryAt(e.ids[0],t),t.dispose(),this.shape(e),this.color(e)}color(e){let{mesh:t,data:n}=this;t.setVisibleAt(e.row,!0);let s=Ku(e.look),r=th[e.look.face]??th[0],o=(e.row*oo+ma)*4;n.set([..._s(s.main),e.look.number??10],o),n.set([..._s(s.other),0],o+4),n.set([r[0],r[1],r[2],r[3]],o+24),n.set([r[4],r[5],r[7],0],o+28),n.set([..._s(s.skin),0],o+32),n.set([..._s($e(s.hair,s.hair[0]>.6?-.12:0)),0],o+36),this.rowsOf.needsUpdate=!0}shape(e){let t=e.ids[e.level];this.mesh.near[e.row]=t,this.mesh.plain[e.row]=e.ids[3],this.mesh.setGeometryIdAt(e.row,t)}update(e,t,n){let{data:s,mesh:r}=this,o=this.blobs.geometry,[a,l]=[o.getAttribute("at"),o.getAttribute("how")],c=0,h=Math.tan(n.fov*Math.PI/360)/.55,{first:p}=this;p.length=0;for(let f of this.all){let g=n.position.distanceTo(f.now.at)*h/(f.now.size??1);g<Zy[this.how]*(f.level?1:1.1)&&p.push({it:f,far:f.level?g:g*.9})}p.sort((f,g)=>f.far-g.far);let d=this.how>1?p.filter(f=>f.far<Ap.far).length:0;p.length=Math.min(p.length,Math.max(Jy[this.how],Math.min(Ap.most,d)));for(let f of this.all){let{rig:g,now:x}=f,u=x.size??1,m=n.position.distanceTo(x.at)*h/u,[_,M]=Ky[this.how],y=p.some(q=>q.it===f)?0:m<_*(f.level>1?.93:1)?1:m<M*(f.level>2?.93:1)?2:3;y!==f.level&&(f.level=y,this.shape(f)),g.update(t,x,m<45),f.hands.set(...g.hands),f.top.set(...g.top),r.setMatrixAt(f.row,nb.makeScale(u*1.25,u*1.25,u*1.25).setPosition(x.at.x,x.at.y-.12*u,x.at.z));let S=(f.row*oo+ma)*4,{face:b,look:v}=g,w=th[f.look.face]??th[0],C=b.open*g.blink;s[S+7]=x.gone??0,s.set([C,C,v[0],v[1]],S+8),s.set([b.brow,b.brow,b.tilt,b.round],S+12),s.set([b.mouth,b.wide,b.curve,0],S+16),s.set([b.teeth,b.tongue,b.blush+w[8]*.6,g.tears?-g.tears:w[6]],S+20),s[S+31]=b.squint;let A=1-(x.gone??0)*.7,R=x.floor??x.at.y,L=Math.max(0,x.at.y-R),P=x.doing==="jump"||x.doing==="fall"||L>.12,D=x.slope,[O,W]=D&&D.y>.3&&!P?[-D.x/D.y,-D.z/D.y]:[0,0];if(x.doing==="swim"||x.floor===null)continue;let k=P?u*.36:u*.4;if(a.setXYZW(c,x.at.x,R+.022,x.at.z,k*(P?Math.max(.55,1-L*.05):1)),l.setXYZW(c++,O,W,A*(P?.62*Math.max(.35,1-L*.06):.42),0),!P)for(let q of[0,1]){let z=g.feetAt(q),N=Math.max(0,z[1]-R-(O*(z[0]-x.at.x)+W*(z[2]-x.at.z)));N>.3*u||(a.setXYZW(c,z[0],z[1]-N+.026,z[2],.15*u*(1+N*1.6)),l.setXYZW(c++,O,W,A*.66*(1-N/(.3*u)),0))}}o.instanceCount=c,a.needsUpdate=l.needsUpdate=!0,this.rowsOf.needsUpdate=!0,r.visible=this.all.length>0}detail(e){this.how=e}drop(){this.mesh.material.uniforms.uCloth.value.dispose(),this.rowsOf.dispose(),this.mesh.material.dispose(),this.depth.dispose(),this.mesh.dispose(),this.blobs.geometry.dispose(),this.blobs.material.dispose(),this.node.removeFromParent()}},ib=i=>new Et({uniforms:{...i},transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-8,vertexShader:`
      attribute vec4 at,how;varying vec2 q;varying float k;
      void main(){q=position.xz;vec3 p=at.xyz+vec3(position.x*at.w,0.,position.z*at.w);p.y+=how.x*position.x*at.w+how.y*position.z*at.w;
      vec4 e=viewMatrix*vec4(p,1.);k=how.z*smoothstep(60.,30.,-e.z);gl_Position=projectionMatrix*e;}`,fragmentShader:`
      varying vec2 q;varying float k;uniform vec3 uBelow;
      void main(){float r=dot(q,q);float a=max(1.-r,0.);gl_FragColor=vec4(uBelow*.12,a*a*k);}`}),Ep=(i,e,t=null)=>new ga(i,e,t);var Cp=new Map;function Rp(i){let e=`${i.hair} ${i.wear}`,t=Cp.get(e);if(t===void 0){let n=dr(i,0);n.computeBoundingBox(),Cp.set(e,t=n.boundingBox.max.y),n.dispose()}return t}var oi={face:{high:1.31,tall:.68,from:10,up:.03},head:{high:1.35,tall:.92,from:20,up:.05},top:{high:.82,tall:.98,from:20,up:.08},bottom:{high:.44,tall:1,from:20,up:.12},shoes:{high:.13,tall:.52,from:24,up:.42},whole:{high:.85,tall:1.95,from:16,up:.08}},rd=i=>Math.atan2(i.sun.x,i.sun.z)*180/Math.PI-38,ao=class{constructor(e,t=0){this.light=e;this.scene=new nr;this.camera=new xn(22,1,.1,40);this.body=null;this.t=1;this.now={at:new Y,turn:0,doing:"stand",speed:0,rise:0,floor:0,eyes:new Y};this.crowd=new ga(e,1,t),this.scene.add(this.crowd.node)}draw(e,t,n,s="happy"){let{crowd:r,camera:o,light:a,now:l}=this,{gl:c}=a;this.body&&r.leave(this.body),this.body=r.join(e),this.body.mood(s),l.turn=rd(a);let h=l.turn*Math.PI/180;l.eyes.set(Math.sin(h+.12)*3,1.32,Math.cos(h+.12)*3),this.body.show(l);for(let M=0;M<8;M++)r.update(this.t+=.05,.05,o);let p=(l.turn+(t.from??0))*Math.PI/180,d=t.tall/2/Math.tan(o.fov*Math.PI/360);o.aspect=n.width/n.height,o.position.set(Math.sin(p)*d,t.high+d*(t.up??0),Math.cos(p)*d),o.lookAt(0,t.high,0),o.updateProjectionMatrix(),o.updateMatrixWorld(),r.update(this.t,1e-5,o),a.update(this.t,l.at,o),a.shared.uShades.value.set(0,0);let[f,g,x,u]=[c.getViewport(new dt),c.shadowMap.autoUpdate,c.autoClear,c.getClearAlpha()],m=c.getPixelRatio();c.shadowMap.autoUpdate=!1,c.setViewport(0,0,n.width/m,n.height/m),c.setClearAlpha(0),c.autoClear=!0,c.render(this.scene,o);let _=n.getContext("2d");_.clearRect(0,0,n.width,n.height),_.drawImage(c.domElement,0,c.domElement.height-n.height,n.width,n.height,0,0,n.width,n.height),c.setViewport(f),c.setClearAlpha(u),c.shadowMap.autoUpdate=g,c.autoClear=x}drop(){this.crowd.drop()}};var{sin:co,cos:va,tan:sb,min:od,max:lo,abs:Pp,exp:rb,PI:_a}=Math,xa=(i,e,t,n)=>e+(i-e)*rb(-t*n),ob=.95,Ip=26,ab=.07,lb=1.6,nh=class{constructor(e,t,n,s){At(this,"canvas",e);At(this,"colors",t);At(this,"calm",n);At(this,"look",s);At(this,"gl");At(this,"scene",new nr);At(this,"camera",new xn(Ip,1,.1,60));At(this,"eye",{high:.78,tall:2.05});At(this,"near",{high:.78,tall:2.05});At(this,"light");At(this,"people");At(this,"body");At(this,"effects");At(this,"small");At(this,"whole",null);At(this,"stand");At(this,"now",{at:new Y,turn:0,doing:"stand",speed:0,rise:0,floor:0,eyes:null});At(this,"t",0);At(this,"glance",0);At(this,"spun",1);At(this,"turned",0);At(this,"pace",0);At(this,"held",!1);At(this,"front",0);At(this,"wide",1);At(this,"top",0);At(this,"rests",0);At(this,"high",1);this.gl=new na({canvas:e,antialias:!0,alpha:!0,powerPreference:"high-performance",stencil:!1}),this.gl.setPixelRatio(od(2,globalThis.devicePixelRatio||1)),this.gl.setClearColor(0,0),this.make()}make(){let{gl:e,scene:t,colors:n,calm:s}=this;this.light=Yu(e,"noon",n,{look:"theme",clouds:0,haze:0,wind:0},s),this.people=Ep(this.light,1,1),this.effects=I0(this.light),this.small=new ao(this.light),this.front=rd(this.light),this.stand=hb(this.light,n.main),this.body=this.people.join(this.look),t.add(this.light.node,this.people.node,this.effects.node,this.stand)}wear(e){this.colors=e,this.unmake(),this.make(),this.size(this.wide,this.high)}unmake(){this.small.drop(),this.whole?.drop(),this.whole=null,this.people.drop(),this.effects.drop(),this.stand.geometry.dispose(),this.stand.removeFromParent(),this.light.node.removeFromParent(),this.light.drop()}size(e,t,n=0){[this.wide,this.high]=[lo(1,e),lo(1,t)],this.top=od(.4,n/this.high),this.gl.setSize(this.wide,this.high,!1),this.camera.aspect=this.wide/this.high}dress(e,t){this.look=e,this.near=t.near,this.body.dress(e),this.body.mood(t.mood??"happy"),this.glance=.45,!this.calm&&(this.rests=this.t+lb,t.move&&this.body.play(t.move),t.spins&&this.spun>=1&&(this.spun=0),this.effects.puff("sparkle",new Y(co(this.front*_a/180)*.3,t.near.high,va(this.front*_a/180)*.3),{color:"pop",much:.5}))}get still(){return this.t>=this.rests&&!this.held&&Pp(this.pace)<14}closer(e){this.near=e}cheer(){this.near={high:.78,tall:2.05},this.body.mood("shout"),this.body.play("cheer"),!this.calm&&this.effects.puff("confetti",new Y(0,1.9,0),{much:1})}hello(){this.calm||this.body.play("wave")}hold(){this.held=!0,this.pace=0}drag(e,t){let n=e*.62;this.turned+=n,this.pace=xa(this.pace,n/lo(.008,t),12,t)}let(){this.held=!1}turn(e){this.pace=e*5}frame(e){this.t+=e;let{camera:t,eye:n,now:s,light:r,t:o}=this,a=this.calm?40:5.5,l=this.near.high-this.near.tall/2,h=(lo(this.near.high+this.near.tall/2,Rp(this.look)+ab)-l)/(1-this.top);n.high=xa(n.high,l+h/2,a,e),n.tall=xa(n.tall,h,a,e),this.held||(this.turned+=this.pace*e,this.pace=xa(this.pace,0,3.2,e),Pp(this.pace)<14&&(this.turned=xa(this.turned,Math.round(this.turned/360)*360,1.5,e))),this.spun=od(1,this.spun+e/ob);let p=this.spun<.5?4*this.spun**3:1-(-2*this.spun+2)**3/2;s.turn=this.front+this.turned+(this.spun<1?p*360:0),this.glance=lo(0,this.glance-e);let d=this.front*_a/180,[f,g]=this.glance>0?[0,2.2]:[co(o*.4)*.12,4];s.eyes=cb.set(co(d)*g+va(d)*f,this.glance>0?.3:n.high+.18,va(d)*g-co(d)*f),this.body.show(s);let u=lo(n.tall,n.tall*.62/t.aspect)/2/sb(Ip*_a/360)+.3;t.position.set(co(d)*u,n.high+u*.13,va(d)*u),t.lookAt(0,n.high,0),t.updateProjectionMatrix(),t.updateMatrixWorld(),this.people.update(o,e,t),this.effects.update(o,e,t),r.update(o,s.at,t),this.gl.setViewport(0,0,this.wide,this.high),this.gl.render(this.scene,t)}picture(e,t,n){this.small.draw(e,t,n)}face(e,t){let n=document.createElement("canvas");return n.width=n.height=t,this.whole??(this.whole=new ao(this.light,1)),this.whole.draw(e,oi.face,n),Lp(n)}},Lp=i=>{let e=i.toDataURL("image/webp",.86);return e.startsWith("data:image/webp")?e:i.toDataURL("image/png")};function Dp(i,e,t){let n=new na({antialias:!0,alpha:!0,stencil:!1});n.setClearColor(0,0),n.setSize(e*2,e*2,!1);let s=Yu(n,"noon",t,{look:"theme",clouds:0,haze:0,wind:0},!0),[r,o]=[document.createElement("canvas"),document.createElement("canvas")];r.width=r.height=e*2,o.width=o.height=e,new ao(s,1).draw(i,oi.face,r);let a=o.getContext("2d");return a.imageSmoothingQuality="high",a.drawImage(r,0,0,e,e),Lp(o)}var cb=new Y;function hb(i,e){let t=[new Ve(0,0)],[n,s,r]=[.6,.1,.05];for(let d=0;d<=8;d++){let f=d/8*(_a/2);t.push(new Ve(n-r+co(f)*r,-r+va(f)*r))}t.push(new Ve(n-.05,-s),new Ve(0,-s));let o=new Lo(t.reverse(),72),a=o.getAttribute("position").count,l=parseInt(e.slice(1),16),[c,h]=[new Uint8Array(a*4),new Uint8Array(a*4)];for(let d=0;d<a;d++)c.set([l>>16&255,l>>8&255,l&255,255],d*4);o.setAttribute("color",new wt(c,4,!0)),o.setAttribute("more",new wt(h,4,!0)),o.deleteAttribute("uv");let p=new Yt(o,i.surface("body"));return p.layers.set(2),p.receiveShadow=!0,p}var ze=(i,e)=>({pt:i,en:e}),Np=[ze("muito escura","very dark"),ze("escura","dark"),ze("castanha-escura","dark brown"),ze("castanha","brown"),ze("castanha-clara","light brown"),ze("morena clara","tan"),ze("clara","light"),ze("muito clara","very light")],Fp=[ze("preto","black"),ze("castanho muito escuro","very dark brown"),ze("castanho","brown"),ze("castanho avermelhado","reddish brown"),ze("ruivo","red"),ze("louro","blond"),ze("grisalho","grey"),ze("azul","blue")],Up=[ze("violeta e dourado","violet and gold"),ze("coral e creme","coral and cream"),ze("azul-mar e amarelo","sea blue and yellow"),ze("verde e branco","green and white"),ze("amarelo e azul-noite","yellow and night blue"),ze("rosa e ameixa","pink and plum"),ze("azul e laranja","blue and orange"),ze("menta e roxo","mint and purple"),ze("creme e barro","cream and clay"),ze("vinho e p\xEAssego","wine and peach"),ze("laranja e azul-escuro","orange and dark blue"),ze("vermelho e areia","red and sand"),ze("azul-c\xE9u e branco","sky blue and white"),ze("azeitona e amarelo","olive and yellow"),ze("anil e verde-\xE1gua","indigo and aqua"),ze("lil\xE1s e roxo","lilac and purple"),ze("branco e azul","white and blue"),ze("orqu\xEDdea e lima","orchid and lime"),ze("petr\xF3leo e pele de p\xEAssego","teal and pale peach"),ze("tangerina e roxo","tangerine and purple")],ts=[{id:"skin",name:ze("Pele","Skin"),lists:[{id:"skin",name:ze("Pele","Skin"),names:Np,cut:oi.face}],near:{high:1.12,tall:1.05},glad:["wave"],mood:"happy"},{id:"hair",name:ze("Cabelo","Hair"),near:{high:1.16,tall:1.1},glad:["laugh","cheer"],mood:"happy",spins:!0,lists:[{id:"hairColor",name:ze("Cor do cabelo","Hair colour"),names:Fp,cut:oi.face,row:!0},{id:"hair",name:ze("Cabelo","Hair"),names:Aa,cut:oi.head,others:{18:{...oi.head,from:145}}}]},{id:"face",name:ze("Cara","Face"),lists:[{id:"face",name:ze("Cara","Face"),names:Ta,cut:oi.face}],near:{high:1.2,tall:.95},glad:["laugh"],mood:"happy"},{id:"wear",name:ze("Na cabe\xE7a","On the head"),lists:[{id:"wear",name:ze("Na cabe\xE7a","On the head"),names:Pa,cut:oi.head}],near:{high:1.16,tall:1.1},glad:["wave","bow"],mood:"wow"},{id:"top",name:ze("De cima","Top"),lists:[{id:"top",name:ze("De cima","Top"),names:Ea,cut:oi.top}],near:{high:.9,tall:1.5},glad:["clap","cheer"],mood:"happy",spins:!0},{id:"bottom",name:ze("De baixo","Bottom"),lists:[{id:"bottom",name:ze("De baixo","Bottom"),names:Ca,cut:oi.bottom}],near:{high:.72,tall:1.6},glad:["dance"],mood:"happy",spins:!0},{id:"shoes",name:ze("Sapatos","Shoes"),lists:[{id:"shoes",name:ze("Sapatos","Shoes"),names:Ra,cut:oi.shoes}],near:{high:.62,tall:1.55},glad:["kick"],mood:"happy"},{id:"colors",name:ze("Cores","Colours"),lists:[{id:"colors",name:ze("Cores","Colours"),names:Up,cut:{high:.86,tall:1.42,from:16,up:.05}}],near:{high:.78,tall:2.05},glad:["cheer","clap"],mood:"happy",spins:!0}],ih=(i,e)=>e.id==="colors"?ns.findIndex(([t,n])=>t===i.main&&n===i.other):i[e.id];function ad(i,e,t){return e.id==="colors"?yr(i,{main:ns[t][0],other:ns[t][1]}):e.id==="bottom"&&db.includes(t)&&ub.includes(i.top)?yr(i,{bottom:t,top:0}):yr(i,{[e.id]:t})}var ub=[7,8],db=[0,1,3,4,8],fb=[1,2,3,4,14];function ld(i,e,t){let n=ad(i,e,t);return(e.id==="hair"||e.id==="hairColor")&&fb.includes(n.wear)&&(n.wear=0),e.id==="hairColor"&&(n.hair===0||n.hair===13)&&(n.hair=3),n}if(Np.length!==_r.length||Fp.length!==$s.length||Up.length!==ns.length)throw new Error("A colour has no name.");var Op=(i,e)=>i.others?.[e]??i.cut,cd=(i,e,t)=>JSON.stringify(Object.values(ld(i,e,t)));var Ws=i=>document.getElementById(i),pb={pt:{done:"Est\xE1 bom",undo:"Voltar atr\xE1s",die:"Outro \xE0 sorte",body:"O teu boneco. Arrasta para o rodar.",parts:"O que queres mudar",of:(i,e,t,n)=>`${i}: ${e}, ${t} de ${n}`,die_said:"Outro boneco",undone:"Como estava antes",sorry:"Este telem\xF3vel n\xE3o consegue desenhar o teu boneco."},en:{done:"Looks good",undo:"Undo",die:"Surprise me",body:"Your character. Drag to turn them around.",parts:"What to change",of:(i,e,t,n)=>`${i}: ${e}, ${t} of ${n}`,die_said:"Another one",undone:"As it was",sorry:"This phone cannot draw your character."}},mb=1.5,Bp=128,gb=40,xb=900;async function vb(){await vt.ready();let i=vt.pt?"pt":"en",e=pb[i];document.documentElement.lang=i,vt.calm&&document.body.classList.add("calm");let t=vt.start?.data,n=()=>({dark:vt.theme.dark,main:vt.theme.main,pop:vt.theme.pop});if(t?.face===!0){try{vt.storage.set("face",Dp(La(t.look),Bp,n()))}catch(V){console.warn(V)}vt.exit();return}let s=Ia(t?.look)?t.look:(await vt.player({look:!0})).look,r=Ia(s)?La(s):Ud((await vt.player()).id),{canvas:o,stage:a,tabs:l,choices:c,done:h,undo:p,die:d,told:f}={canvas:Ws("body"),stage:Ws("stage"),tabs:Ws("tabs"),choices:Ws("choices"),done:Ws("done"),undo:Ws("undo"),die:Ws("die"),told:Ws("told")};h.textContent=e.done,p.setAttribute("aria-label",e.undo),d.setAttribute("aria-label",e.die),o.setAttribute("aria-label",e.body),l.setAttribute("aria-label",e.parts);let g=()=>document.documentElement.style.setProperty("--glow",vt.mix(vt.theme.ground,vt.theme.main,vt.theme.dark?.34:.2));g();let x;try{x=new nh(o,n(),vt.calm,r)}catch(V){console.warn(V);let $=document.createElement("p");$.id="sorry",$.textContent=e.sorry,a.append($),document.body.classList.add("none"),vt.painted();return}let u=[],m=()=>{let V=c.getBoundingClientRect(),$;for(let j of u){if(j.of===cd(r,j.list,j.n)||j.of&&!x.still)continue;let te=j.el.getBoundingClientRect();if(te.bottom>V.top&&te.top<V.bottom&&te.right>0&&te.left<innerWidth)return j;$??($=j)}return $},_=V=>{let $=cd(r,V.list,V.n),j=Math.min(320,Math.round((V.el.clientWidth||100)*Math.min(2,devicePixelRatio||1)));V.picture.width!==j&&(V.picture.width=V.picture.height=j),x.picture(ld(r,V.list,V.n),Op(V.list,V.n),V.picture),V.of=$,V.picture.classList.add("there")},M=ts[0],y=()=>{for(let V of u){let $=ih(r,V.list)===V.n;V.el.setAttribute("aria-checked",String($));let j=u.filter(te=>te.list===V.list);V.el.tabIndex=$||V.n===0&&!j.some(te=>ih(r,te.list)===te.n)?0:-1}},S=V=>{M=V;for(let $ of l.children){let j=$.dataset.id===M.id;$.setAttribute("aria-selected",String(j)),$.tabIndex=j?0:-1,j&&(l.scrollLeft=$.offsetLeft-(l.clientWidth-$.offsetWidth)/2)}c.textContent="",c.setAttribute("aria-label",M.name[i]),u=[];for(let $ of M.lists){let j=document.createElement("div");j.className=$.row?"row":"grid",j.setAttribute("role","radiogroup"),j.setAttribute("aria-label",$.name[i]),$.names.forEach((te,de)=>{let Be=document.createElement("button");Be.type="button",Be.className="pick",Be.setAttribute("role","radio"),Be.setAttribute("aria-label",e.of($.name[i],te[i],de+1,$.names.length));let Ne=document.createElement("canvas");Ne.setAttribute("aria-hidden","true"),Be.append(Ne),Be.onclick=()=>L($,de),j.append(Be),u.push({list:$,n:de,el:Be,picture:Ne,of:""})}),c.append(j)}y(),c.scrollTop=0;for(let $ of M.lists){let j=u.find(te=>te.list===$&&ih(r,$)===te.n)?.el;j&&($.row?j.parentElement.scrollLeft=j.offsetLeft-j.parentElement.clientWidth/2+j.offsetWidth/2:j.offsetTop+j.offsetHeight>c.scrollTop+c.clientHeight-20&&(c.scrollTop=j.offsetTop-c.clientHeight/2+j.offsetHeight/2))}x.closer(M.near)};ts.forEach((V,$)=>{let j=document.createElement("button");j.type="button",j.dataset.id=V.id,j.textContent=V.name[i],j.setAttribute("role","tab"),j.setAttribute("aria-controls","choices"),j.onclick=()=>S(V),j.onkeydown=te=>{let de={ArrowRight:1,ArrowLeft:-1}[te.key];if(!de)return;te.preventDefault();let Be=($+de+ts.length)%ts.length;S(ts[Be]),l.children[Be].focus()},l.append(j)});let b=[],v=Ia(s)?s:Zs(r),w=()=>Zs(r)===Zs(La(v))?v:Zs(r),C=()=>vt.storage.set("made",{steps:b.length,changed:w()!==v}),A=0,R=(V,$,j=!0)=>Zs(V)===Zs(r)?!1:(j&&(b.push(r),b.length>gb&&b.shift()),r=V,p.hidden=!b.length,x.dress(r,{near:$.near,move:$.glad[A++%$.glad.length],mood:$.mood,spins:$.spins}),y(),C(),vt.haptic("light"),!0),L=(V,$)=>{R(ad(r,V,$),M)};c.onkeydown=V=>{let $=u.find(de=>de.el===document.activeElement),j={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[V.key];if(!$||!j)return;V.preventDefault();let te=($.n+j+$.list.names.length)%$.list.names.length;L($.list,te),u.find(de=>de.list===$.list&&de.n===te)?.el.focus()};let P={...ts[ts.length-1],glad:["cheer","laugh","clap","dance"]},D=0;d.onclick=()=>{R(yr(r,{...dh(),skin:r.skin,number:r.number??10}),P)&&(f.textContent=e.die_said),vt.calm||(d.firstElementChild.style.transform=`rotate(${++D*180}deg)`)};let O=()=>{let V=b.pop();V&&R(V,P,!1)&&(f.textContent=e.undone),p.hidden=!b.length};p.onclick=O,vt.on("back",O);let W=null;o.onpointerdown=V=>{W={id:V.pointerId,x:V.clientX,at:performance.now()},o.setPointerCapture(V.pointerId),x.hold()},o.onpointermove=V=>{if(W?.id!==V.pointerId)return;let $=performance.now();x.drag(V.clientX-W.x,($-W.at)/1e3),[W.x,W.at]=[V.clientX,$]};let k=V=>{W?.id===V.pointerId&&(W=null,x.let())};o.onpointerup=o.onpointercancel=k,o.onkeydown=V=>{let $={ArrowRight:45,ArrowLeft:-45}[V.key];$&&x.turn($)};let q=!1;h.onclick=()=>{if(!q){q=!0;try{vt.storage.set("face",x.face(r,Bp))}catch(V){console.error(V)}vt.storage.set("look",w()),x.cheer(),vt.haptic("win"),setTimeout(()=>{vt.exit(),q=!1},vt.calm?0:xb)}};let z=()=>{let V=a.getBoundingClientRect();x.size(V.width,V.height,vt.insets.top)};addEventListener("resize",z),vt.on("insets",z),vt.on("theme",()=>{g(),x.wear(n());for(let V of u)V.of="";z()}),z(),S(ts[Math.max(0,ts.findIndex(V=>V.id===!1))]),b.length||x.closer(P.near);let N=performance.now(),U=0,F=0,Z=!1;o.addEventListener("webglcontextlost",V=>{V.preventDefault(),Z=!0}),o.addEventListener("webglcontextrestored",()=>{Z=!1,x.wear(n());for(let V of u)V.of=""});let H=V=>{requestAnimationFrame(H);let $=Math.min(.1,Math.max(.001,(V-N)/1e3));if(N=V,vt.paused||Z)return;let j=U>1&&V>=F?m():void 0;j&&(_(j),F=performance.now()+(performance.now()-V)*mb),x.frame($),++U===1&&(vt.painted(x.gl.getContext()),x.hello())};requestAnimationFrame(H)}vb();})();
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2026 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/

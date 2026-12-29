/**
 * What is written over the picture. The colours are those of the theme (`--zwo-…`, from @zwosocial/games) and three more with a
 * little of the world seen through them. Everything grows with the letters that the person likes.
 */
export const CSS = `
.zw{position:fixed;inset:0;top:0;left:0;right:0;bottom:0;overflow:hidden;pointer-events:none;font:600 calc(15px * var(--zwo-letters,1))/1.25 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:var(--zwo-ink);-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;contain:strict;--zw-l:min(1.3,var(--zwo-letters,1));--in:cubic-bezier(.2,1.3,.4,1);--out:cubic-bezier(.4,0,.7,.3)}
.zw *{box-sizing:border-box;margin:0}
.zw svg{width:1.6em;height:1.6em;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;display:block;flex:none}
.zw-b{font:inherit;color:inherit;border:0;background:none;padding:0;pointer-events:auto;touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zw-b:focus-visible{outline:3px solid var(--zwo-pop);outline-offset:3px}
.zw [hidden]{display:none!important}
.zw-touch{position:absolute;inset:0;top:0;left:0;right:0;bottom:0;pointer-events:auto;touch-action:none}
.zw-pill{background:var(--zw-glass);border-radius:999px;box-shadow:0 1px 0 var(--zw-shine) inset,0 6px 18px var(--zw-dusk)}

/* Chrome 83 knows no gap in a row of boxes, so what stands beside something keeps away by itself. */
.zw-act>*+*,.zw-list li>*+*{margin-left:8px}
.zw-count>*+*{margin-left:6px}
.zw-says>*+*,.zw-news>*+*,.zw-head>*+*{margin-top:8px}

/* ---- the hands */
.zw-stick{position:absolute;width:124px;height:124px;margin:-62px 0 0 -62px;border-radius:50%;background:radial-gradient(circle,transparent 56%,var(--zw-veil) 57%,var(--zw-veil) 68%,transparent 70%);opacity:0;transform:scale(.8);transition:opacity .16s,transform .22s var(--in)}
.zw-stick.on{opacity:1;transform:none}
.zw-stick.rests{opacity:.5;transform:scale(.94)}
.zw-stick b{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-8px 0 0 -16px;color:var(--zwo-ink);filter:drop-shadow(0 2px 4px var(--zw-dusk));animation:zw-show 1.9s cubic-bezier(.45,0,.25,1) .5s infinite both;pointer-events:none}
.zw-stick b svg{width:100%;height:100%;fill:var(--zw-glass)}
.zw-stick.shows{opacity:1}
.zw-stick.shows i{animation:zw-show 1.9s cubic-bezier(.45,0,.25,1) .5s infinite both}
@keyframes zw-show{0%,12%{transform:none}48%,72%{transform:translate(6px,-34px)}100%{transform:none}}
.zw.calm .zw-stick b,.zw.calm .zw-stick.shows i{animation:none;transform:translate(6px,-30px)}
.zw-stick i{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px;border-radius:50%;background:var(--zw-glass);box-shadow:0 1px 0 var(--zw-shine) inset,0 5px 14px var(--zw-dusk);will-change:transform}
.zw-thumb{position:absolute;right:calc(max(18px,var(--zwo-right,0px) + 14px));bottom:calc(max(22px,var(--zwo-bottom,0px) + 16px));width:0;height:0}
.zw-round{position:absolute;right:0;bottom:0;width:64px;height:64px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:transform .16s var(--in),opacity .2s,background .2s;will-change:transform}
.zw-round::before{content:'';position:absolute;inset:-8px;top:-8px;left:-8px;right:-8px;bottom:-8px;border-radius:50%}
.zw-round svg{width:28px;height:28px}
.zw-round.down{transform:scale(.88)}
.zw-round.off{opacity:.45}
.zw-round span{font-size:calc(10.500px * min(1.25,var(--zwo-letters,1)) * var(--fits,1));font-weight:700;line-height:1.1;max-width:58px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}
.zw-jump{width:84px;height:84px;background:var(--zwo-main);color:var(--zwo-on-main);box-shadow:0 1px 0 rgba(255,255,255,.28) inset,0 8px 22px var(--zw-dusk)}
.zw-jump svg{width:38px;height:38px}
.zw-act{position:absolute;right:0;bottom:calc(98px + var(--more,0px));height:calc(26px + 20px * var(--zwo-letters,1));padding:0 18px 0 13px;display:flex;align-items:center;white-space:nowrap;background:var(--zwo-pop);color:var(--zw-on-pop);border-radius:999px;font-weight:700;font-size:calc(16px * var(--zwo-letters,1));box-shadow:0 1px 0 rgba(255,255,255,.35) inset,0 8px 20px var(--zw-dusk);transform-origin:100% 100%;animation:zw-pop .28s var(--in)}
.zw-act.down{transform:scale(.94)}
.zw-key{font-size:11px;font-weight:700;opacity:.72;border:1.500px solid currentColor;border-radius:6px;padding:0 5px;line-height:16px;margin-left:2px}
.zw-fan{position:absolute;right:calc(max(14px,var(--zwo-right,0px) + 12px));top:calc(max(14px,var(--zwo-top,0px) + 10px));width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;transition:transform .2s var(--in)}
.zw-fan.open{background:var(--zwo-main);color:var(--zwo-on-main)}
.zw-turn{position:absolute;right:calc(max(14px,var(--zwo-right,0px) + 12px));top:calc(max(14px,var(--zwo-top,0px) + 10px) + 56px);width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;transition:transform .2s var(--in),opacity .16s}
.zw.turns:not(.wide) .zw-news{padding:0 52px}
.zw-turn.down{transform:scale(.9)}
.zw.fan .zw-turn{visibility:hidden}
.zw-leaf{position:absolute;right:calc(max(14px,var(--zwo-right,0px) + 12px));top:calc(max(14px,var(--zwo-top,0px) + 10px));width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;transform:translate(var(--x),var(--y));animation:zw-leaf .34s var(--in) backwards;animation-delay:var(--d)}
.zw-leaf svg{width:27px;height:27px}
.zw-says{position:absolute;right:calc(max(14px,var(--zwo-right,0px) + 12px));top:calc(max(14px,var(--zwo-top,0px) + 10px) + 214px);display:flex;flex-direction:column;align-items:flex-end;max-width:calc(var(--zw-w,100vw) * .78)}
.zw-says .zw-b{padding:calc(5px + 4px * var(--zwo-letters,1)) 16px;animation:zw-pop .3s var(--in) backwards;animation-delay:var(--d);transform-origin:100% 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.zw.wide .zw-title{top:38%}.zw.wide .zw-title.high{top:calc(max(12px,var(--zwo-top,0px) + 6px))}.zw.wide .zw-three{top:24%}.zw.wide .zw-list{position:absolute;left:0;top:54px}.zw.wide .zw-says{top:calc(max(14px,var(--zwo-top,0px) + 10px));right:calc(max(14px,var(--zwo-right,0px) + 12px) + 214px);max-height:calc(100% - 28px)}

/* ---- the words */
.zw-head{position:absolute;left:calc(max(14px,var(--zwo-left,0px) + 12px));right:calc(max(14px,var(--zwo-right,0px) + 12px));top:calc(max(14px,var(--zwo-top,0px) + 10px));display:flex;flex-direction:column;align-items:flex-start;transition:opacity .16s}
.zw.fan .zw-head{opacity:0}
.zw.fan .zw-act{visibility:hidden}
.zw-top{display:flex;flex-wrap:wrap;align-items:center;min-height:46px;padding-right:48px;margin-bottom:-8px}
.zw-top>*{margin:0 8px 8px 0}
.zw-count{display:flex;align-items:center;height:calc(16px + 20px * var(--zw-l));padding:0 13px 0 9px;font-variant-numeric:tabular-nums;font-size:calc(17px * var(--zw-l));font-weight:750}
.zw-count svg{color:var(--zw-gold);width:1.4em;height:1.4em;stroke-width:2.300}
.zw-count.up b{animation:zw-up .42s var(--in)}
.zw-count b{display:inline-block;font-weight:750}
.zw-count small{font-size:.72em;font-weight:600;opacity:.72}
.zw-clock{font-variant-numeric:tabular-nums;font-size:calc(19px * var(--zw-l));font-weight:800;padding:0 14px;height:calc(16px + 20px * var(--zw-l));display:flex;align-items:center}
.zw-clock.soon{background:var(--zwo-main);color:var(--zwo-on-main);animation:zw-beat 1s infinite}
.zw-news{align-self:stretch;display:flex;flex-direction:column;align-items:center;padding:0 8px}
.zw-news p{padding:calc(4px + 5px * var(--zwo-letters,1)) 18px;border-radius:calc(20px * var(--zwo-letters,1));text-align:center;max-width:min(420px,100%);animation:zw-drop .34s var(--in);font-size:calc(16px * var(--zwo-letters,1))}
.zw .bye{animation:zw-bye .22s var(--out) forwards}
.zw-title{position:absolute;left:0;right:0;top:27%;text-align:center;padding:0 24px;color:#fff;text-shadow:0 2px 3px rgba(12,8,30,.38),0 6px 26px rgba(12,8,30,.42);animation:zw-title .5s var(--in)}
/* Who won is said where the numbers were. */
.zw-head{transition:opacity .24s}
.zw.ends .zw-head{opacity:0}
.zw-title.high{top:calc(max(20px,var(--zwo-top,0px) + 14px) + 9%)}
.zw-title b{display:block;font-size:calc(min(46px,calc(var(--zw-w,100vw) * .12)) * var(--zw-big,1));line-height:1.06;font-weight:800;letter-spacing:-.025em;text-wrap:balance}
.zw-title span{display:block;margin-top:8px;font-size:calc(18px * var(--zwo-letters,1));font-weight:650}
.zw-three{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:132px;line-height:1;font-weight:850;letter-spacing:-.05em;color:#fff;text-shadow:0 3px 4px rgba(12,8,30,.35),0 10px 40px rgba(12,8,30,.45);animation:zw-three .95s both}
.zw-list{border-radius:16px;padding:7px 5px;min-width:128px;font-size:calc(14px * var(--zw-l));list-style:none}
.zw-list li{display:flex;align-items:center;padding:3px 9px;border-radius:10px}
.zw-list li.me{background:var(--zw-veil)}
.zw-list i{width:26px;height:26px;margin:-1px 0;border-radius:50%;flex:none;overflow:hidden;padding:2px}
.zw-list img,.zw-arrow img{display:block;width:100%;height:100%;border-radius:50%;background:var(--zwo-card);pointer-events:none}
.zw-arrow i{position:absolute;width:32px;height:32px}
.zw-list b{margin-left:auto;padding-left:12px;font-variant-numeric:tabular-nums}
.zw-list span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:96px}
.zw-tag{position:absolute;left:0;top:0;white-space:nowrap;text-align:center;will-change:transform,opacity;font-size:calc(13.500px * min(1.35,var(--zwo-letters,1)));font-weight:700;color:#fff;text-shadow:0 1px 2px rgba(12,8,30,.65),0 0 7px rgba(12,8,30,.4)}
.zw-tag>*{position:absolute;left:50%;bottom:0;transform:translateX(-50%)}
.zw-talk{background:var(--zwo-ground);color:var(--zwo-ink);text-shadow:none;border-radius:16px;padding:7px 13px;font-size:calc(15px * var(--zwo-letters,1));font-weight:600;box-shadow:0 5px 16px var(--zw-dusk);width:max-content;max-width:min(250px,calc(var(--zw-w,100vw) * .64));white-space:normal;transform-origin:50% 100%;animation:zw-talk .3s var(--in)}
.zw-talk::after{content:'';position:absolute;left:50%;bottom:-6px;width:14px;height:14px;margin-left:-7px;background:inherit;border-radius:3px;transform:rotate(45deg);z-index:-1}
.zw-talk.bye{animation:zw-bye .2s var(--out) forwards}
.zw-arrow{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px;will-change:transform;display:flex;align-items:center;justify-content:center;border-radius:50%;background:var(--zwo-main);color:var(--zwo-on-main);box-shadow:0 5px 14px var(--zw-dusk)}
.zw-arrow span{position:absolute;top:46px;font-size:calc(12px * var(--zwo-letters,1));white-space:nowrap;color:#fff;text-shadow:0 1px 3px rgba(12,8,30,.7)}
.zw-wipe{position:absolute;left:50%;top:46%;width:0;height:0;border-radius:50%;box-shadow:0 0 0 220vmax var(--zwo-main);transform:translate(-50%,-50%);opacity:0}
.zw-wipe.on{animation:zw-wipe .86s both}
.zw-out{position:absolute;left:0;right:0;bottom:calc(max(26px,var(--zwo-bottom,0px) + 20px));text-align:center}
.zw-out span{padding:9px 18px;display:inline-block}
.zw-out small{display:block;font-weight:500;opacity:.85}
.zw-out small:empty{display:none}
.zw.outside .zw-stick,.zw.outside .zw-thumb{display:none}

@keyframes zw-pop{from{opacity:0;transform:scale(.6)}}
@keyframes zw-leaf{from{opacity:0;transform:none}}
@keyframes zw-drop{from{opacity:0;transform:translateY(-14px) scale(.92)}}
@keyframes zw-bye{to{opacity:0;transform:scale(.9)}}
@keyframes zw-talk{from{opacity:0;transform:translateX(-50%) scale(.5)}to{transform:translateX(-50%)}}
@keyframes zw-title{from{opacity:0;transform:translateY(18px) scale(.86)}}
@keyframes zw-three{0%{opacity:0;transform:scale(1.700)}22%{opacity:1;transform:scale(.94)}34%{transform:none}78%{opacity:1}100%{opacity:0;transform:scale(.8)}}
@keyframes zw-up{0%{transform:none}35%{transform:translateY(-3px) scale(1.340)}}
@keyframes zw-beat{0%,100%{transform:none}10%{transform:scale(1.060)}}
/* The colour is the shadow around a hole. Its size is what changes, and not its scale, which would take the shadow with it. */
@keyframes zw-wipe{0%{opacity:1;width:250vmax;height:250vmax}38%,56%{opacity:1;width:0;height:0}100%{opacity:1;width:250vmax;height:250vmax}}
.zw.calm *,.zw.calm{animation-duration:.01s!important;transition-duration:.01s!important}
.zw.calm .zw-three{animation:none}
.zw.calm .zw-wipe.on{animation:zw-calm .7s both!important;animation-duration:.7s!important}
@keyframes zw-calm{0%,100%{opacity:0}38%,60%{opacity:1}}
`;

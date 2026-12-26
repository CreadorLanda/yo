import type { Person, World } from '@zwosocial/world';
import { FIRST, TOP } from './ledges';

/**
 * The falls, as a thin line at the side: the river fills it from below, and each friend is a small face that goes up along it.
 */
const STYLE = `
#falls{position:fixed;left:calc(max(18px,var(--zwo-left,0px) + 16px));top:22%;bottom:34%;width:4px;border-radius:4px;background:rgb(255 255 255/.5);box-shadow:0 0 0 1px rgb(0 0 0/.08);pointer-events:none;transition:opacity .4s;z-index:1}
#falls>i{position:absolute;left:0;right:0;bottom:0;height:100%;border-radius:4px;background:linear-gradient(#bfe6f5,#4aa3cf);transform-origin:50% 100%;transform:scaleY(0)}
#falls>b{position:absolute;left:-7px;bottom:0;width:18px;height:18px;margin-bottom:-9px;border-radius:50%;border:2px solid var(--zwo-ground,#fff);box-sizing:border-box;background-size:cover;font:700 9px/14px system-ui,sans-serif;text-align:center;color:#fff;box-shadow:0 1px 4px rgb(0 0 0/.3);will-change:transform}
#falls>b.me{width:26px;height:26px;left:-11px;margin-bottom:-13px;font-size:12px;line-height:22px;z-index:1;border-color:var(--zwo-main,#5b3df5)}
#falls>b.up{outline:2px solid var(--zwo-pop,#ffb90f)}`;

export class Line {
  private readonly el = document.createElement('div');
  private readonly water = document.createElement('i');
  private readonly faces = new Map<string, HTMLElement>();
  private readonly shown = new Map<string, number>();

  constructor(private readonly world: World) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE }));
    this.el.id = 'falls';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.append(this.water);
    document.body.append(this.el);
  }
  private face(who: Person): HTMLElement {
    let it = this.faces.get(who.id);
    // Somebody may change their character in the middle.
    const look = `${who.look.main}${who.look.hair}${who.look.skin}${who.look.face}${who.look.wear}${who.look.hairColor}`;
    if (it?.dataset.look === look) return it;
    it?.remove();
    it = document.createElement('b');
    it.dataset.look = look;
    it.textContent = who.name.slice(0, 1).toUpperCase();
    this.portrait(it, who);
    it.style.backgroundColor = who.color;
    it.classList.toggle('me', who.isMe);
    this.el.append(it);
    this.faces.set(who.id, it);
    return it;
  }
  /** The letter of their name is there until their face is drawn. */
  private async portrait(it: HTMLElement, who: Person) {
    const url = await who.portrait().catch(() => '');
    if (!url) return;
    it.textContent = '';
    it.style.backgroundImage = `url(${url})`;
  }
  /** Each picture: how high everybody is, and the water. `up`: who is there already. */
  draw(water: number, up: readonly Person[]) {
    const part = (y: number) => Math.min(1, Math.max(0, (y - FIRST) / (TOP - FIRST)));
    const high = this.el.clientHeight;
    this.water.style.transform = `scaleY(${part(water).toFixed(4)})`;
    const here = new Set<string>();
    for (const who of this.world.people) {
      if (who.isOut) continue;
      here.add(who.id);
      const was = this.shown.get(who.id) ?? 0;
      const is = was + (part(who.at[1]) - was) * 0.12;
      this.shown.set(who.id, is);
      const it = this.face(who);
      it.style.transform = `translateY(${(-is * high).toFixed(1)}px)`;
      it.style.opacity = who.away ? '.4' : '1';
      it.classList.toggle('up', up.includes(who));
    }
    for (const [id, it] of this.faces)
      if (!here.has(id)) {
        it.remove();
        this.faces.delete(id);
      }
  }
}

import { zwo } from '@zwosocial/games';
import Phaser from 'phaser';
import { note } from './sound';

/** The scene has units of its own: it is always this wide, and as tall as the phone. */
const WIDE = 360;
const STRINGS = 9;
const GAP = 38;
const STEP = 27;
const BALL = 9;
const SPEED = 390;

type Bead = Phaser.Physics.Arcade.Image & { gold: boolean };
type Cord = {
  x: number;
  beads: Bead[];
  /** How many it ever had, for its pattern. */ made: number;
  /** Still coming down. */ slide: number;
  sway: number;
  push: number;
};
type Ball = Phaser.Physics.Arcade.Image;

const colour = (css: string) => Phaser.Display.Color.HexStringToColor(css).color;

export class Beads extends Phaser.Scene {
  private cords: Cord[] = [];
  private hanging!: Phaser.Physics.Arcade.Group;
  private falling!: Phaser.Physics.Arcade.Group;
  private balls!: Phaser.Physics.Arcade.Group;
  private bat!: Phaser.Physics.Arcade.Image;
  private threads!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private tall = 640;
  private top = 0;
  private points = 0;
  private grown = 0;
  private at: 'wait' | 'play' | 'end' = 'wait';

  create() {
    this.at = 'wait';
    this.points = this.grown = 0;
    this.fit();
    this.paint();
    this.drawRod();
    this.threads = this.add.graphics();
    this.hanging = this.physics.add.group({ immovable: true });
    this.falling = this.physics.add.group();
    this.balls = this.physics.add.group();
    this.sparks = this.add.particles(0, 0, 'dot', {
      emitting: false,
      speed: { min: 40, max: 190 },
      scale: { start: 0.05, end: 0 },
      lifespan: 420,
      gravityY: 500,
    });
    this.bat = this.physics.add
      .image(WIDE / 2, this.tall - 86, 'bat')
      .setDisplaySize(86, 14)
      .setTint(colour(zwo.theme.ink))
      .setImmovable()
      .setPushable(false);

    this.cords = Array.from({ length: STRINGS }, (_, i) => ({ x: 28 + i * GAP, beads: [], made: i, slide: 0, sway: 0, push: 0 }));
    for (const cord of this.cords) for (let n = 0; n < 6; n++) this.grow(cord);
    for (const cord of this.cords) cord.slide = 0;
    this.serve();

    this.physics.add.collider(this.balls, this.hanging, (ball, bead) => this.cut(ball as Ball, bead as Bead));
    this.physics.add.collider(this.bat, this.balls, (_, ball) => this.bounce(ball as Ball));
    this.physics.add.overlap(this.bat, this.falling, (_, bead) => this.take(bead as Bead));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.follow(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.follow(p));
    this.input.on('pointerup', () => this.at === 'wait' && this.go());
    this.scale.on('resize', this.fit, this);
    zwo.on('theme', () => this.scene.isActive() && this.scene.restart());
    this.game.events.emit('begin');
    zwo.painted();
  }

  /** As wide as it has to be on a phone, and in the middle of anything wider. */
  private fit() {
    const { width, height } = this.scale;
    const zoom = Math.min(width / WIDE, height / 560);
    this.tall = height / zoom;
    this.top = (zwo.insets.top / innerHeight) * this.tall + 112;
    this.cameras.main.setZoom(zoom).centerOn(WIDE / 2, this.tall / 2);
    this.physics.world.setBounds(6, this.top - 40, WIDE - 12, this.tall + 200);
  }

  /** What is drawn, made here once in white and grey, and coloured later. */
  private paint() {
    if (this.textures.exists('dot')) return;
    const pen = this.make.graphics({}, false);
    pen.fillStyle(0xffffff).fillCircle(64, 64, 64).generateTexture('dot', 128, 128).clear();
    pen
      .fillStyle(0xc4c4d0)
      .fillCircle(64, 64, 64)
      .fillStyle(0xffffff)
      .fillCircle(58, 56, 54)
      .generateTexture('bead', 128, 128)
      .clear();
    pen.fillStyle(0xffffff).fillRoundedRect(0, 0, 344, 56, 28).generateTexture('bat', 344, 56).destroy();
  }
  /** The rod that the strings hang from, and the floor of the field where the screen is wider than it. */
  private drawRod() {
    const { ink, pop, card } = zwo.theme;
    const pen = this.add.graphics();
    if (this.cameras.main.width / this.cameras.main.zoom > WIDE + 1)
      pen.fillStyle(colour(card), 0.6).fillRect(0, 0, WIDE, this.tall);
    pen
      .fillStyle(colour(ink))
      .fillRoundedRect(8, this.top - 34, WIDE - 16, 16, 8)
      .fillStyle(colour(pop));
    for (let x = 28; x < WIDE - 20; x += GAP / 2) {
      const y = this.top - 26;
      pen.fillTriangle(x - 4, y, x + 4, y, x, y - 4).fillTriangle(x - 4, y, x + 4, y, x, y + 4);
    }
  }

  private grow(cord: Cord) {
    const { main, ground, pop, dark } = zwo.theme;
    const gold = cord.made > 6 && Math.random() < 0.07;
    const tones = [main, zwo.mix(main, ground, 0.3), zwo.mix(main, ground, dark ? 0.55 : 0.62)];
    const bead = this.hanging.create(cord.x, this.top, 'bead') as Bead;
    bead.gold = gold;
    bead
      .setPushable(false)
      .setDisplaySize(26, 26)
      .setCircle(64)
      .setTint(colour(gold ? pop : tones[cord.made % 3]));
    cord.beads.unshift(bead);
    cord.made++;
    cord.slide -= STEP;
  }

  private serve() {
    const ball = this.balls.create(this.bat.x, this.bat.y - 20, 'dot') as Ball;
    ball
      .setDisplaySize(BALL * 2, BALL * 2)
      .setCircle(64)
      .setBounce(1)
      .setCollideWorldBounds(true)
      .setTint(colour(zwo.theme.pop));
    ball.setData('waits', true);
    return ball;
  }
  private go() {
    this.at = 'play';
    this.send(this.balls.getFirstAlive() as Ball, 0.35);
    this.game.events.emit('serve');
  }
  private send(ball: Ball, lean: number) {
    ball.setData('waits', false);
    const speed = SPEED + Math.min(170, this.grown * 1.4);
    ball.setVelocity(Math.sin(lean) * speed, -Math.cos(lean) * speed);
  }

  private follow(pointer: Phaser.Input.Pointer) {
    if (this.at === 'end') return;
    const { x } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.bat.x = Phaser.Math.Clamp(x, 46, WIDE - 46);
  }

  /** Where it hits the bat is where it goes: in the middle straight up, at the ends to the side. */
  private bounce(ball: Ball) {
    if (ball.getData('waits')) return;
    this.send(ball, Phaser.Math.Clamp((ball.x - this.bat.x) / 48, -1, 1) * 1.05);
    note(-2, 0.4);
    zwo.haptic('light');
  }

  /** The string is cut at this bead, and all that hangs below it falls. The first is worth one, the second two, and so on. */
  private cut(ball: Ball, bead: Bead) {
    const cord = this.cords.find((c) => c.beads.includes(bead));
    if (!cord) return;
    const cut = cord.beads.splice(cord.beads.indexOf(bead));
    cord.push += ball.body!.velocity.x * 0.02;
    this.sparks.setParticleTint(bead.tintTopLeft).explode(zwo.calm ? 3 : 8, bead.x, bead.y);
    cut.forEach((it, n) => {
      this.points += n + 1;
      this.hanging.remove(it);
      this.falling.add(it);
      it.setImmovable(false)
        .setGravityY(1300)
        .setVelocity(Phaser.Math.Between(-70, 70), Phaser.Math.Between(-150, -20))
        .setAngularVelocity(200);
      note(n, 0.7, n * 0.05);
    });
    zwo.haptic(cut.length > 4 ? 'firm' : 'light');
    this.game.events.emit('points', this.points);
    if (cut.length > 3) this.praise(cut.length, bead);
  }
  private praise(many: number, { x, y }: Bead) {
    const { ink, ground } = zwo.theme;
    const text = this.add.text(x, y, `${many}`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: 120,
      fontStyle: '800',
      color: ink,
      stroke: ground,
      strokeThickness: 26,
    });
    text.setOrigin(0.5).setScale(0.15).setDepth(1);
    const scale = Math.min(0.5, (0.24 + many * 0.02) * zwo.letters);
    this.tweens.add({ targets: text, y: y + 40, scale, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: text, alpha: 0, delay: 620, duration: 260, onComplete: () => text.destroy() });
  }

  /** A golden bead that lands on the bat is one more ball. */
  private take(bead: Bead) {
    if (!bead.gold || !bead.active) return;
    this.sparks.setParticleTint(bead.tintTopLeft).explode(14, bead.x, bead.y);
    bead.destroy();
    this.send(this.serve(), Phaser.Math.FloatBetween(-0.6, 0.6));
    for (let i = 0; i < 4; i++) note(5 + i, 0.6, i * 0.06);
    zwo.haptic('win');
  }

  update(_: number, ms: number) {
    const dt = Math.min(ms, 50) / 1000;
    for (const ball of this.balls.getChildren() as Ball[]) this.keep(ball);
    for (const bead of [...this.falling.getChildren()] as Bead[]) if (bead.y > this.tall + 30) bead.destroy();

    this.threads.clear().lineStyle(1.6, colour(zwo.theme.dim), 0.7);
    for (const cord of this.cords) {
      // A string that was hit swings, and one that grew comes down little by little.
      cord.push += (-cord.sway * 90 - cord.push * 3) * dt;
      cord.sway += cord.push * dt * (zwo.calm ? 0.3 : 1);
      cord.slide *= 1 - Math.min(1, 9 * dt);
      cord.beads.forEach((bead, n) => bead.setPosition(cord.x + cord.sway * (n + 1), this.top + cord.slide + n * STEP));
      const last = cord.beads[cord.beads.length - 1];
      this.threads.lineBetween(cord.x, this.top - 18, last?.x ?? cord.x, last?.y ?? this.top - 8);
      if (last && last.y > this.bat.y - 34 && this.at === 'play') this.lose();
    }
    if (this.at !== 'play') return;
    // The strings never stop growing, and grow faster and faster.
    this.grown += dt;
    const every = Math.max(0.2, 0.88 - this.grown * 0.009);
    if (Math.floor(this.grown / every) !== Math.floor((this.grown - dt) / every))
      this.grow(Phaser.Utils.Array.GetRandom(this.cords));
  }

  private keep(ball: Ball) {
    if (ball.getData('waits')) return void ball.setPosition(this.bat.x, this.bat.y - 20);
    const { velocity } = ball.body as Phaser.Physics.Arcade.Body;
    // One that goes almost level would take for ever to come back.
    if (Math.abs(velocity.y) < 90) velocity.y = velocity.y < 0 ? -90 : 90;
    velocity.setLength(SPEED + Math.min(170, this.grown * 1.4));
    if (ball.y < this.tall + 20) return;
    ball.destroy();
    if (this.balls.countActive() || this.at !== 'play') return;
    // Without a ball the strings get two beads each, and there is another one.
    for (const cord of this.cords) for (let i = 0; i < 2; i++) this.grow(cord);
    note(-5);
    zwo.haptic('firm');
    this.time.delayedCall(500, () => this.at === 'play' && this.send(this.serve(), 0.3));
  }

  private lose() {
    this.at = 'end';
    for (const ball of this.balls.getChildren() as Ball[]) ball.setVelocity(0, 0);
    for (let i = 0; i < 4; i++) note(-1 - i * 2, 0.8, i * 0.12);
    this.game.events.emit('end');
  }
}

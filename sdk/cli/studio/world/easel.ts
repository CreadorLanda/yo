import { Box3, DirectionalLight, Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { Piece } from '../../../world/src/piece.ts';
import type { Placed, Theme } from '../../../world/src/seen.ts';
import { makeLight, makeThings } from '../../../world/src/seen/index.ts';

/** Points on each side of the picture of a piece. */
export const SIZE = 148;
const THEME: Theme = { dark: false, main: '#5B3DF5', pop: '#FFB90F' };
/** A table with a light over it, where one piece is put after the other. */
export class Easel {
  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(24, 1, 0.1, 400);
  private readonly light;
  private readonly things;
  private readonly pen: CanvasRenderingContext2D;
  constructor(canvas: HTMLCanvasElement) {
    canvas.width = canvas.height = SIZE;
    this.pen = canvas.getContext('2d', { willReadFrequently: true })!;
    this.gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.gl.setPixelRatio(1);
    this.gl.setSize(SIZE, SIZE, false);
    this.light = makeLight(this.gl, 'noon', THEME, { look: 'noon', clouds: 0, haze: 0, wind: 0 }, true);
    this.things = makeThings(this.light);
    // It throws no shadow on nothing.
    this.light.node.traverse((o) => o instanceof DirectionalLight && (o.castShadow = false));
    this.scene.add(this.light.node, this.things.node);
  }
  /** Draws it on the canvas that was given. */
  draw(piece: Piece, color?: string) {
    const it: Placed = this.things.add(piece, { at: new Matrix4(), color, seed: 0.5, moves: true });
    const b = new Box3();
    for (const p of it.made.parts) {
      p.shape.computeBoundingBox();
      b.union(p.shape.boundingBox!);
    }
    const [middle, size] = [b.getCenter(new Vector3()), b.getSize(new Vector3())];
    // What is flat is seen from higher up, and what is tall from the front.
    const flat = Math.min(1, size.y / Math.max(size.x, size.z));
    const [yaw, pitch] = [size.x > size.z * 2.4 ? 0.36 : 0.62, 0.74 - 0.44 * flat];
    const way = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const { camera } = this;
    camera.position.copy(middle).addScaledVector(way, 10);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    // As large as it can be: each corner says how far away the camera has to be for it to be in the picture.
    const half = Math.tan((camera.fov * Math.PI) / 360) * 0.93;
    let far = 0;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const p = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      far = Math.max(far, 10 + p.z + Math.max(Math.abs(p.x), Math.abs(p.y)) / half);
    }
    camera.position.copy(middle).addScaledVector(way, far);
    camera.updateMatrixWorld();
    this.light.update(1, middle, camera);
    // What turns by itself has its face to us at the very beginning.
    this.things.update(0, camera);
    this.cutOut();
    it.drop();
  }
  /**
   * With nothing behind it. The edge of a leaf is a matter of how many looks at a point find it, and a canvas that is seen through
   * loses that: so it is drawn on black and on white, and how much of the two is different is how much is seen through.
   */
  private cutOut() {
    const on = (color: number) => {
      this.gl.setClearColor(color, 1);
      this.gl.render(this.scene, this.camera);
      this.pen.drawImage(this.gl.domElement, 0, 0);
      return this.pen.getImageData(0, 0, SIZE, SIZE);
    };
    const [black, white] = [on(0x000000), on(0xffffff)];
    const [b, w] = [black.data, white.data];
    for (let i = 0; i < b.length; i += 4) {
      const a = 1 - (w[i] - b[i] + (w[i + 1] - b[i + 1]) + (w[i + 2] - b[i + 2])) / 765;
      for (let k = 0; k < 3; k++) b[i + k] = a > 0.01 ? Math.min(255, b[i + k] / a) : 0;
      b[i + 3] = Math.round(Math.max(0, a) * 255);
    }
    this.pen.clearRect(0, 0, SIZE, SIZE);
    this.pen.putImageData(black, 0, 0);
  }
  close() {
    this.things.drop();
    this.light.drop();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

import * as THREE from 'three';
import { COLUMNS, ROWS } from './pack.ts';
import { AIR_FRAGMENT, GRAIN_FRAGMENT, PASS_VERTEX } from './shaders.ts';

/** Whether the graphics card can store places and speeds in a picture, and how exactly. */
export function storage(gl: THREE.WebGLRenderer): THREE.TextureDataType | undefined {
  if (gl.extensions.has('EXT_color_buffer_float')) return THREE.FloatType;
  if (gl.extensions.has('EXT_color_buffer_half_float')) return THREE.HalfFloatType;
  return undefined;
}

type Uniforms = Record<string, THREE.IUniform>;

const [PAGE, CAMERA] = [new THREE.PlaneGeometry(2, 2), new THREE.Camera()];

/** Numbers kept in pictures on the graphics card. Each pass reads the last ones and draws the next ones. */
class Relay {
  protected read: THREE.WebGLRenderTarget;
  private write: THREE.WebGLRenderTarget;
  private readonly page: THREE.Mesh;
  protected readonly material: THREE.ShaderMaterial;

  constructor(width: number, height: number, options: THREE.RenderTargetOptions, fragmentShader: string, uniforms: Uniforms) {
    const make = () => new THREE.WebGLRenderTarget(width, height, { format: THREE.RGBAFormat, depthBuffer: false, ...options });
    [this.read, this.write] = [make(), make()];
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: PASS_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    this.page = new THREE.Mesh(PAGE, this.material);
    this.page.frustumCulled = false;
  }

  protected pass(gl: THREE.WebGLRenderer): void {
    gl.setRenderTarget(this.write);
    gl.render(this.page, CAMERA);
    gl.setRenderTarget(null);
    [this.read, this.write] = [this.write, this.read];
  }

  dispose(): void {
    this.read.dispose();
    this.write.dispose();
    this.material.dispose();
  }
}

/** How often the pressure spreads per step. More is closer to real air, and fewer will do on a weak graphics card. */
const [SPREADS, FEW] = [14, 6];

/** The air in front of the visitor, which the pointer stirs. */
export class Air extends Relay {
  /** Does less work per step. */
  frugal = false;

  constructor(width: number, height: number) {
    super(width, height, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, AIR_FRAGMENT, {
      uAir: { value: null }, uPass: { value: 0 }, uSeconds: { value: 0 }, uStroke: { value: new THREE.Vector4() }, uPush: { value: new THREE.Vector4() },
    });
  }

  /** All in cells: the pointer's path from the last step to this one, its speed, how firmly it drags the air (0 to 1), and how far around it. */
  step(gl: THREE.WebGLRenderer, seconds: number, path: [number, number, number, number], speed: [number, number], firm: number, wide: number): void {
    const { uniforms } = this.material;
    uniforms.uSeconds.value = seconds;
    uniforms.uStroke.value.set(...path);
    uniforms.uPush.value.set(...speed, firm, wide);
    for (const pass of [0, 1, ...Array<number>(this.frugal ? FEW : SPREADS).fill(2), 3]) {
      uniforms.uAir.value = this.speeds;
      uniforms.uPass.value = pass;
      this.pass(gl);
    }
  }

  get speeds() { return this.read.texture; }
}

/** Where every grain is and how fast it moves. */
export class Flight extends Relay {
  constructor(type: THREE.TextureDataType, shared: Uniforms) {
    super(COLUMNS, ROWS, { count: 2, type, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, GRAIN_FRAGMENT, {
      ...shared, uPlaces: { value: null }, uSpeeds: { value: null }, uSeconds: { value: 0 }, uBegin: { value: false },
    });
  }

  step(gl: THREE.WebGLRenderer, seconds: number, begin: boolean): void {
    const { uniforms } = this.material;
    [uniforms.uPlaces.value, uniforms.uSpeeds.value] = this.read.textures;
    uniforms.uSeconds.value = seconds;
    uniforms.uBegin.value = begin;
    this.pass(gl);
  }

  get places() { return this.read.textures[0]; }
  get speeds() { return this.read.textures[1]; }
}

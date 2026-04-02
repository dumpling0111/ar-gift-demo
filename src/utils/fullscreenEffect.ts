import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/* ═══════════════════════════════════════════════════════════════
   全屏豪华礼物特效引擎
   用途：跑车、火箭、游艇等"飞过屏幕"的大型豪华礼物动画
   原理：在场景中独立渲染一个 3D 模型，沿预定义轨迹运动
   ═══════════════════════════════════════════════════════════════ */

export type EffectTrajectory = 'horizontal' | 'vertical';

export interface FullscreenEffectConfig {
  modelUrl: string;                  // GLB 模型路径
  duration: number;                  // 总时长（秒）
  modelSize: number;                 // 模型统一缩放后的大小
  color: number;                     // 主题色（粒子/光效）
  trailCount?: number;               // 拖尾粒子数量
  trajectory?: EffectTrajectory;     // 运动轨迹方向，默认 'horizontal'
}

// 预设的全屏特效配置
export const FULLSCREEN_EFFECTS: Record<string, FullscreenEffectConfig> = {
  'sports_car': {
    modelUrl: 'models/sports_car.glb',
    duration: 4.5,
    modelSize: 25,
    color: 0xff4444,
    trailCount: 30,
    trajectory: 'horizontal',
  },
  'balloon': {
    modelUrl: 'models/hot_air_balloon.glb',
    duration: 5.5,
    modelSize: 20,
    color: 0xff9100,
    trailCount: 25,
    trajectory: 'vertical',
  },
};

const gltfLoader = new GLTFLoader();

export class FullscreenEffectPlayer {
  private scene: THREE.Scene;
  private effectGroup: THREE.Group | null = null;
  private model: THREE.Group | null = null;
  private trailParticles: THREE.Sprite[] = [];
  private speedLines: THREE.Mesh[] = [];
  private startTime = 0;
  private duration = 0;
  private isPlaying = false;
  private pointLight: THREE.PointLight | null = null;
  private trajectory: EffectTrajectory = 'horizontal';

  // 屏幕闪光回调（用来通知 UI 层）
  public onFlash: (() => void) | null = null;
  public onComplete: (() => void) | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /** 预加载模型（可选，避免播放时卡顿） */
  preload(effectId: string) {
    const config = FULLSCREEN_EFFECTS[effectId];
    if (!config) return;
    const url = `${import.meta.env.BASE_URL}${config.modelUrl}`;
    gltfLoader.load(url, () => {
      console.log(`[FullscreenEffect] 预加载完成: ${effectId}`);
    });
  }

  /** 播放全屏特效 */
  play(effectId: string) {
    const config = FULLSCREEN_EFFECTS[effectId];
    if (!config) {
      console.warn(`[FullscreenEffect] 未找到特效配置: ${effectId}`);
      return;
    }
    
    // 如果正在播放，先停止
    if (this.isPlaying) this.stop();

    this.duration = config.duration;
    this.trajectory = config.trajectory || 'horizontal';
    this.startTime = performance.now() / 1000;
    this.isPlaying = true;

    // 创建特效容器
    this.effectGroup = new THREE.Group();
    this.effectGroup.name = 'fullscreen-effect';
    this.scene.add(this.effectGroup);

    // 添加动态光源
    this.pointLight = new THREE.PointLight(config.color, 2.0, 200);
    this.pointLight.position.set(0, 0, -30);
    this.effectGroup.add(this.pointLight);

    // 加载 3D 模型
    const url = `${import.meta.env.BASE_URL}${config.modelUrl}`;
    console.log(`[FullscreenEffect] 开始加载模型: ${url}`);
    gltfLoader.load(url, (gltf) => {
      if (!this.effectGroup || !this.isPlaying) return;
      console.log(`[FullscreenEffect] 模型加载成功，开始动画`);

      this.model = gltf.scene;

      // 统一缩放
      const box = new THREE.Box3().setFromObject(this.model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = maxDim > 0 ? config.modelSize / maxDim : 1;
      this.model.scale.set(scale, scale, scale);
      console.log(`[FullscreenEffect] 模型缩放: ${scale}, 原始尺寸: ${size.x.toFixed(1)} x ${size.y.toFixed(1)} x ${size.z.toFixed(1)}`);

      // 初始位置：在屏幕左侧之外
      this.model.position.set(-50, 0, -30);

      // 确保模型材质可见（有些 GLB 模型默认是双面或透明的）
      this.model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat) {
            mat.side = THREE.DoubleSide;
            mat.needsUpdate = true;
          }
        }
      });

      this.effectGroup.add(this.model);

      // ⚡ 关键：重置开始时间，确保动画从模型加载完成后才开始
      this.startTime = performance.now() / 1000;

      // 创建速度拖尾粒子
      this._createTrailParticles(config);

      // 创建速度线
      this._createSpeedLines();

      // 触发屏幕闪光
      if (this.onFlash) this.onFlash();
    }, undefined, (err) => {
      console.error(`[FullscreenEffect] 模型加载失败:`, err);
    });
  }

  /** 创建拖尾火焰粒子 */
  private _createTrailParticles(config: FullscreenEffectConfig) {
    if (!this.effectGroup) return;
    const count = config.trailCount || 20;

    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        color: config.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      const s = 1 + Math.random() * 3;
      sprite.scale.set(s, s, 1);
      sprite.userData = {
        offsetY: (Math.random() - 0.5) * 8,
        offsetZ: (Math.random() - 0.5) * 4,
        speed: 0.5 + Math.random() * 1.0,
        phase: Math.random() * Math.PI * 2,
        baseSize: s,
      };
      this.effectGroup.add(sprite);
      this.trailParticles.push(sprite);
    }
  }

  /** 创建速度线（水平飞过的光线） */
  private _createSpeedLines() {
    if (!this.effectGroup) return;

    for (let i = 0; i < 15; i++) {
      const length = 5 + Math.random() * 20;
      const geo = new THREE.PlaneGeometry(length, 0.1);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const line = new THREE.Mesh(geo, mat);
      line.position.set(
        (Math.random() - 0.5) * 80,
        (Math.random() - 0.5) * 40,
        -30 + (Math.random() - 0.5) * 15,
      );
      line.userData = {
        baseX: line.position.x,
        speed: 40 + Math.random() * 60,
        targetOpacity: 0.1 + Math.random() * 0.3,
      };
      this.effectGroup.add(line);
      this.speedLines.push(line);
    }
  }

  /** 每帧更新动画（由 renderLoop 调用） */
  update() {
    if (!this.isPlaying || !this.effectGroup) return;

    const now = performance.now() / 1000;
    const elapsed = now - this.startTime;
    const progress = Math.min(elapsed / this.duration, 1.0);

    // 时间轴阶段：
    // 0.0 ~ 0.3: 飞入（从左到中）
    // 0.3 ~ 0.7: 中央展示（旋转 + 微浮动）
    // 0.7 ~ 1.0: 飞出（从中到右）

    if (this.model) {
      if (this.trajectory === 'vertical') {
        this._updateVertical(progress, elapsed);
      } else {
        this._updateHorizontal(progress, elapsed);
      }
    }

    // 播放完毕
    if (progress >= 1.0) {
      this.stop();
      if (this.onComplete) this.onComplete();
    }
  }

  /** 水平轨迹：从左飞入 → 中央展示 → 右侧飞出（跑车等） */
  private _updateHorizontal(progress: number, elapsed: number) {
    if (!this.model) return;
    let x: number, rotY: number;

    if (progress < 0.3) {
      const p = progress / 0.3;
      const eased = 1 - Math.pow(1 - p, 3);
      x = -50 + eased * 50;
      rotY = p * Math.PI * 0.5;
      this._updateTrail(x, 0, 1.0, 'horizontal');
      this._updateSpeedLines(elapsed, Math.min(p * 2, 1));
    } else if (progress < 0.7) {
      const p = (progress - 0.3) / 0.4;
      x = Math.sin(p * Math.PI * 2) * 3;
      rotY = Math.PI * 0.5 + p * Math.PI * 1.5;
      this._updateTrail(x, 0, 0.3, 'horizontal');
      this._updateSpeedLines(elapsed, 0.3);
    } else {
      const p = (progress - 0.7) / 0.3;
      const eased = p * p * p;
      x = eased * 60;
      rotY = Math.PI * 2 + p * Math.PI;
      this._updateTrail(x, 0, 1.0 - p, 'horizontal');
      this._updateSpeedLines(elapsed, 1.0 - p);
    }

    this.model.position.set(x, Math.sin(elapsed * 2) * 1.5, -30);
    this.model.rotation.y = rotY;

    if (this.pointLight) {
      this.pointLight.position.set(x, 5, -20);
      this.pointLight.intensity = progress < 0.7 ? 2.0 : 2.0 * (1 - (progress - 0.7) / 0.3);
    }
  }

  /** 垂直轨迹：从底部升起 → 中央展示 → 顶部飞出（热气球等） */
  private _updateVertical(progress: number, elapsed: number) {
    if (!this.model) return;
    let y: number;

    if (progress < 0.25) {
      // === 升起阶段：从屏幕底部缓缓升入 ===
      const p = progress / 0.25;
      const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
      y = -40 + eased * 40; // -40 → 0
      this._updateTrail(0, y, 1.0, 'vertical');
      this._updateSpeedLines(elapsed, p);
    } else if (progress < 0.7) {
      // === 中央悬停展示：轻柔摇摆 ===
      const p = (progress - 0.25) / 0.45;
      y = Math.sin(p * Math.PI * 2) * 2; // 微上下浮动
      this._updateTrail(0, y, 0.4, 'vertical');
      this._updateSpeedLines(elapsed, 0.2);
    } else {
      // === 上升飞出阶段 ===
      const p = (progress - 0.7) / 0.3;
      const eased = p * p; // easeInQuad（加速上升）
      y = eased * 50; // 0 → 50
      this._updateTrail(0, y, 1.0 - p, 'vertical');
      this._updateSpeedLines(elapsed, 1.0 - p);
    }

    // 水平方向微微摇摆
    const swayX = Math.sin(elapsed * 1.2) * 2;
    this.model.position.set(swayX, y, -30);
    // 缓慢旋转展示
    this.model.rotation.y = elapsed * 0.6;

    if (this.pointLight) {
      this.pointLight.position.set(swayX, y + 5, -20);
      this.pointLight.intensity = progress < 0.7 ? 2.5 : 2.5 * (1 - (progress - 0.7) / 0.3);
    }
  }

  /** 更新拖尾粒子 */
  private _updateTrail(modelX: number, modelY: number, intensity: number, mode: EffectTrajectory = 'horizontal') {
    const now = performance.now() / 1000;
    this.trailParticles.forEach((sprite, i) => {
      const ud = sprite.userData;
      if (mode === 'vertical') {
        // 垂直模式：粒子在模型下方（像火焰/热气）
        sprite.position.set(
          modelX + (Math.random() - 0.5) * 4 + Math.sin(now * ud.speed + ud.phase) * 2,
          modelY - 5 - i * 0.8 + Math.sin(now * 3 + ud.phase) * 1,
          -30 + ud.offsetZ,
        );
      } else {
        // 水平模式：粒子在模型后面
        sprite.position.set(
          modelX - 8 - i * 1.5 + Math.sin(now * ud.speed + ud.phase) * 2,
          ud.offsetY + Math.sin(now * 3 + ud.phase) * 1.5,
          -30 + ud.offsetZ,
        );
      }
      (sprite.material as THREE.SpriteMaterial).opacity = intensity * (0.3 + 0.4 * Math.sin(now * ud.speed * 5 + ud.phase));
      const s = ud.baseSize * (0.5 + 0.5 * Math.sin(now * ud.speed * 3 + ud.phase));
      sprite.scale.set(s, s, 1);
    });
  }

  /** 更新速度线 */
  private _updateSpeedLines(elapsed: number, intensity: number) {
    this.speedLines.forEach((line) => {
      const ud = line.userData;
      // 速度线从右向左飞
      line.position.x = ud.baseX - (elapsed * ud.speed) % 160 + 80;
      (line.material as THREE.MeshBasicMaterial).opacity = ud.targetOpacity * intensity;
    });
  }

  /** 停止并清理 */
  stop() {
    this.isPlaying = false;
    if (this.effectGroup) {
      // 递归释放所有资源
      this.effectGroup.traverse((child) => {
        if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
        if ((child as THREE.Mesh).material) {
          const mat = (child as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach(m => m.dispose());
          else (mat as THREE.Material).dispose();
        }
      });
      this.scene.remove(this.effectGroup);
      this.effectGroup = null;
    }
    this.model = null;
    this.trailParticles = [];
    this.speedLines = [];
    this.pointLight = null;
  }

  get playing() { return this.isPlaying; }
}

import { shallowRef, ref } from 'vue';
import * as THREE from 'three';
import { getGiftById } from '../utils/giftFactory';
import type { GiftDefinition } from '../utils/giftFactory';

export function useThreeScene() {
  const scene = shallowRef<THREE.Scene | null>(null);
  const camera = shallowRef<THREE.PerspectiveCamera | null>(null);
  const renderer = shallowRef<THREE.WebGLRenderer | null>(null);
  const faceGroup = shallowRef<THREE.Group | null>(null);

  const currentGiftId = ref('');
  const currentGiftDef = shallowRef<GiftDefinition | null>(null);

  // 内部存储：当前挂载的礼物 Group（在 faceGroup 内部）
  let giftGroupRef: THREE.Group | null = null;
  
  // 用于生命周期管理
  let giftStartTime = 0;
  const GIFT_DURATION = 5.0; // 礼物存在时间 (5秒)

  const initScene = (canvasElement: HTMLCanvasElement) => {
    const _scene = new THREE.Scene();
    _scene.background = null;

    const aspect = window.innerWidth / window.innerHeight;
    const _camera = new THREE.PerspectiveCamera(63, aspect, 0.1, 2000);
    _camera.position.set(0, 0, 0);

    const _renderer = new THREE.WebGLRenderer({ canvas: canvasElement, antialias: true, alpha: true });
    _renderer.setSize(window.innerWidth, window.innerHeight);
    _renderer.setPixelRatio(window.devicePixelRatio);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    _scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(0, 50, 50);
    _scene.add(directionalLight);

    // Face tracking group
    const _faceGroup = new THREE.Group();
    _faceGroup.scale.set(1, -1, -1);
    _scene.add(_faceGroup);

    scene.value = _scene;
    camera.value = _camera;
    renderer.value = _renderer;
    faceGroup.value = _faceGroup;

    // 初始不挂载任何礼物，等待打赏触发
  };

  /** 内部：往 faceGroup 中挂载一个新的礼物 */
  const _mountGift = (def: GiftDefinition) => {
    if (!faceGroup.value) return;

    // 移除旧模型
    if (giftGroupRef) {
      faceGroup.value.remove(giftGroupRef);
      // 释放几何体/材质
      giftGroupRef.traverse((child) => {
        if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
        if ((child as THREE.Mesh).material) {
          const mat = (child as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach(m => m.dispose());
          else mat.dispose();
        }
      });
      giftGroupRef = null;
    }

    const newGroup = def.create();
    
    // 初始化 scale 为 0，准备进场动画
    newGroup.scale.set(0, 0, 0);
    newGroup.userData.targetScale = 1;
    
    faceGroup.value.add(newGroup);
    giftGroupRef = newGroup;
    currentGiftDef.value = def;
    currentGiftId.value = def.id;
    giftStartTime = performance.now() / 1000;
  };

  /** 触发/切换礼物 */
  const switchGift = (giftId: string) => {
    const def = getGiftById(giftId);
    if (!def) return;
    _mountGift(def);
  };

  /** 卸载当前礼物 */
  const unmountCurrentGift = () => {
    if (faceGroup.value && giftGroupRef) {
      faceGroup.value.remove(giftGroupRef);
      giftGroupRef.traverse((child) => {
        if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
        if ((child as THREE.Mesh).material) {
          const mat = (child as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach(m => m.dispose());
          else mat.dispose();
        }
      });
      giftGroupRef = null;
      currentGiftDef.value = null;
      currentGiftId.value = '';
    }
  };

  /** 每帧更新礼物动画与生命周期 */
  const animateGift = (time: number, landmarks?: any) => {
    if (giftGroupRef) {
      const currentAbsoluteTime = performance.now() / 1000;
      const elapsedSinceMount = currentAbsoluteTime - giftStartTime;
      
      // 1. 生命周期管理：进出场动画
      if (elapsedSinceMount < 0.5) {
        // 进场动画 (0 -> 1 缩放)
        const progress = elapsedSinceMount / 0.5;
        // 使用弹簧缓动 (类似于 outBack)
        const scale = 1 + Math.sin(progress * Math.PI) * 0.2 - (1 - progress) * (1 - progress);
        const finalScale = Math.max(0.001, scale) * giftGroupRef.userData.targetScale;
        giftGroupRef.scale.set(finalScale, finalScale, finalScale);
      } else if (elapsedSinceMount > GIFT_DURATION - 0.5) {
        // 出场动画 (1 -> 0 缩放)
        if (elapsedSinceMount >= GIFT_DURATION) {
            unmountCurrentGift();
            return;
        }
        const progress = (GIFT_DURATION - elapsedSinceMount) / 0.5;
        const scale = progress * progress * giftGroupRef.userData.targetScale;
        giftGroupRef.scale.set(scale, scale, scale);
      } else {
        // 驻留期保持原始大小
        const base = giftGroupRef.userData.targetScale;
        giftGroupRef.scale.set(base, base, base);
      }

      // 2. 更新内部特效与位置 (传入 landmarks)
      if (currentGiftDef.value?.animate) {
        currentGiftDef.value.animate(giftGroupRef, time, landmarks);
      }
    }
  };

  const disposeScene = () => {
    if (renderer.value) {
      if (scene.value && scene.value.background instanceof THREE.Texture) {
        scene.value.background.dispose();
      }
      renderer.value.dispose();
      renderer.value.forceContextLoss();
      const gl = renderer.value.getContext();
      if (gl) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }
  };

  const renderFrame = () => {
    if (renderer.value && scene.value && camera.value) {
      renderer.value.render(scene.value, camera.value);
    }
  };

  return {
    initScene, disposeScene, renderFrame,
    faceGroup, camera, renderer,
    currentGiftId, switchGift, animateGift,
  };
}

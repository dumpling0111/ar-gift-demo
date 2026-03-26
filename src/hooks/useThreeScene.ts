import { shallowRef, ref } from 'vue';
import * as THREE from 'three';
import { GIFT_LIST, getGiftById } from '../utils/giftFactory';
import type { GiftDefinition } from '../utils/giftFactory';

export function useThreeScene() {
  const scene = shallowRef<THREE.Scene | null>(null);
  const camera = shallowRef<THREE.PerspectiveCamera | null>(null);
  const renderer = shallowRef<THREE.WebGLRenderer | null>(null);
  const faceGroup = shallowRef<THREE.Group | null>(null);

  const currentGiftId = ref(GIFT_LIST[0].id);
  const currentGiftDef = shallowRef<GiftDefinition | null>(null);

  // 内部存储：当前挂载的礼物 Group（在 faceGroup 内部）
  let giftGroupRef: THREE.Group | null = null;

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

    // 挂载默认礼物
    _mountGift(GIFT_LIST[0]);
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
    faceGroup.value.add(newGroup);
    giftGroupRef = newGroup;
    currentGiftDef.value = def;
    currentGiftId.value = def.id;
  };

  /** 切换礼物 */
  const switchGift = (giftId: string) => {
    const def = getGiftById(giftId);
    if (!def) return;
    _mountGift(def);
  };

  /** 每帧更新礼物动画 */
  const animateGift = (time: number) => {
    if (giftGroupRef && currentGiftDef.value?.animate) {
      currentGiftDef.value.animate(giftGroupRef, time);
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

import { shallowRef, ref } from 'vue';
import * as THREE from 'three';
import { getGiftById } from '../utils/giftFactory';
import type { GiftDefinition } from '../utils/giftFactory';
import { createMakeupMesh, createOcclusionMesh, createFaceFilterMesh, createCatEarSprites, updateMakeupMesh, updateCatEarSprites } from '../utils/faceMeshBuilder';
import { FullscreenEffectPlayer } from '../utils/fullscreenEffect';

export function useThreeScene() {
  const scene = shallowRef<THREE.Scene | null>(null);
  const camera = shallowRef<THREE.PerspectiveCamera | null>(null);
  const renderer = shallowRef<THREE.WebGLRenderer | null>(null);
  const faceGroup = shallowRef<THREE.Group | null>(null);
  const makeupMesh = shallowRef<THREE.Mesh | null>(null);

  // 遮挡网格：让 3D 道具被脸部正确遮挡（墨镜等）
  const occlusionMesh = shallowRef<THREE.Mesh | null>(null);

  // 面部滤镜网格：猫脸等 2D UV 贴图特效（鼻子、胡须、腮红）
  const faceFilterMesh = shallowRef<THREE.Mesh | null>(null);

  // 猫耳 Sprite 组（悬浮在头顶，不受 UV 限制）
  const catEarGroup = shallowRef<THREE.Group | null>(null);

  const currentGiftId = ref('');
  const currentGiftDef = shallowRef<GiftDefinition | null>(null);

  // 哪些礼物需要开启遮挡网格
  const OCCLUSION_GIFTS = new Set(['sunglasses']);
  // 哪些礼物使用 2D 面部滤镜 (UV 贴图，覆盖鼻子/胡须/腮红)
  const FACE_FILTER_MAP: Record<string, string> = {
    'cat': `${import.meta.env.BASE_URL}cat_face.png`,
  };
  // 哪些礼物需要额外的耳朵 Sprite（左耳、右耳分开存）
  const CAT_EAR_MAP: Record<string, { left: string; right: string }> = {
    'cat': {
      left: `${import.meta.env.BASE_URL}cat_ear_left.png`,
      right: `${import.meta.env.BASE_URL}cat_ear_right.png`,
    },
  };

  // 内部存储：当前挂载的礼物 Group（在 faceGroup 内部）
  let giftGroupRef: THREE.Group | null = null;

  // 全屏特效播放器
  let fullscreenPlayer: FullscreenEffectPlayer | null = null;
  const isFullscreenPlaying = ref(false);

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

    // Face tracking group (for 3D gifts like sunglasses, crown, etc.)
    const _faceGroup = new THREE.Group();
    _faceGroup.scale.set(1, -1, -1);
    _scene.add(_faceGroup);

    // WebGL 3D Makeup Mesh (Lipstick etc.) - 永久在线，slider 控制
    const _makeupMesh = createMakeupMesh();
    _makeupMesh.visible = false;
    _scene.add(_makeupMesh);

    // 遮挡网格 - 默认隐藏，只有墨镜等 3D 道具激活时才开启
    const _occlusionMesh = createOcclusionMesh();
    _occlusionMesh.visible = false;
    _scene.add(_occlusionMesh);

    // 初始化全屏特效播放器
    const _player = new FullscreenEffectPlayer(_scene);
    _player.onComplete = () => {
      isFullscreenPlaying.value = false;
      currentGiftId.value = '';
      currentGiftDef.value = null;
    };

    scene.value = _scene;
    camera.value = _camera;
    renderer.value = _renderer;
    faceGroup.value = _faceGroup;
    makeupMesh.value = _makeupMesh;
    occlusionMesh.value = _occlusionMesh;
    fullscreenPlayer = _player;
  };

  /** 动态设置口红透明度 */
  const setLipstickAlpha = (alpha: number) => {
    if (makeupMesh.value) {
      if (alpha <= 0) {
        makeupMesh.value.visible = false;
      } else {
        makeupMesh.value.visible = true;
        (makeupMesh.value.material as THREE.MeshBasicMaterial).opacity = alpha;
      }
    }
  };

  /** 清理面部滤镜网格 + 猫耳 Sprite */
  const _clearFaceFilter = () => {
    if (faceFilterMesh.value && scene.value) {
      scene.value.remove(faceFilterMesh.value);
      (faceFilterMesh.value.geometry as THREE.BufferGeometry).dispose();
      (faceFilterMesh.value.material as THREE.Material).dispose();
      faceFilterMesh.value = null;
    }
    if (catEarGroup.value && scene.value) {
      scene.value.remove(catEarGroup.value);
      catEarGroup.value.traverse((child) => {
        if ((child as THREE.Sprite).material) {
          (child as THREE.Sprite).material.dispose();
        }
      });
      catEarGroup.value = null;
    }
  };

  /** 内部：往 faceGroup 中挂载一个新的礼物 */
  const _mountGift = (def: GiftDefinition) => {
    if (!faceGroup.value || !scene.value) return;

    // 移除旧 3D 模型
    if (giftGroupRef) {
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
    }

    // 清理旧的面部滤镜
    _clearFaceFilter();

    // 关闭遮挡网格（将在下面按需开启）
    if (occlusionMesh.value) {
      occlusionMesh.value.visible = false;
    }

    // 判断礼物类型：全屏特效 / 2D 面部滤镜 / 3D 挂脸模型
    if (def.fullscreenEffectId && fullscreenPlayer) {
      // ===== 全屏豪华特效模式 (跑车、火箭等) =====
      fullscreenPlayer.play(def.fullscreenEffectId);
      isFullscreenPlaying.value = true;

    } else {
      const filterPath = FACE_FILTER_MAP[def.id];
      if (filterPath) {
        // ===== 2D 面部滤镜模式 (猫脸等) =====
        const filterMesh = createFaceFilterMesh(filterPath);
        filterMesh.visible = true;
        scene.value.add(filterMesh);
        faceFilterMesh.value = filterMesh;

        // 如果这个滤镜还需要耳朵 Sprite
        const earConfig = CAT_EAR_MAP[def.id];
        if (earConfig) {
          const ears = createCatEarSprites(earConfig.left, earConfig.right);
          scene.value.add(ears);
          catEarGroup.value = ears;
        }
      } else {
        // ===== 3D 模型模式 (墨镜、皇冠等) =====
        const newGroup = def.create();
        newGroup.scale.set(0, 0, 0);
        newGroup.userData.targetScale = 1;
        faceGroup.value.add(newGroup);
        giftGroupRef = newGroup;

        // 需要遮挡的 3D 道具，激活遮挡网格
        if (OCCLUSION_GIFTS.has(def.id) && occlusionMesh.value) {
          occlusionMesh.value.visible = true;
        }
      }
    }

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
    // 清除 3D 模型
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
    }

    // 清除面部滤镜
    _clearFaceFilter();

    // 关闭遮挡网格
    if (occlusionMesh.value) {
      occlusionMesh.value.visible = false;
    }

    currentGiftDef.value = null;
    currentGiftId.value = '';
  };

  /** 每帧更新礼物动画与生命周期 */
  const animateGift = (time: number, landmarks?: any, videoWidth?: number, videoHeight?: number) => {
    // 1. 同步美妆 UV 网格（口红等）
    if (landmarks && makeupMesh.value && makeupMesh.value.visible && videoWidth && videoHeight) {
      updateMakeupMesh(makeupMesh.value, landmarks, videoWidth, videoHeight);
    }

    // 2. 同步遮挡网格（让 3D 物体被脸遮挡）
    if (landmarks && occlusionMesh.value && occlusionMesh.value.visible && videoWidth && videoHeight) {
      updateMakeupMesh(occlusionMesh.value, landmarks, videoWidth, videoHeight);
    }

    // 3. 同步面部滤镜网格（猫脸等 2D 特效 — 鼻子、胡须）
    if (landmarks && faceFilterMesh.value && faceFilterMesh.value.visible && videoWidth && videoHeight) {
      updateMakeupMesh(faceFilterMesh.value, landmarks, videoWidth, videoHeight);
    }

    // 4. 同步猫耳 Sprite（悬浮在头顶）
    if (landmarks && catEarGroup.value && videoWidth && videoHeight) {
      updateCatEarSprites(catEarGroup.value, landmarks, videoWidth, videoHeight);
    }

    // 5. 更新全屏特效（跑车等）
    if (fullscreenPlayer) {
      fullscreenPlayer.update();
    }

    // 6. 处理挂载特效（3D 物品进场/出场）
    if (giftGroupRef || faceFilterMesh.value) {
      const currentAbsoluteTime = performance.now() / 1000;
      const elapsedSinceMount = currentAbsoluteTime - giftStartTime;

      if (giftGroupRef) {
        // 3D 模型的进出场动画
        if (elapsedSinceMount < 0.5) {
          const progress = elapsedSinceMount / 0.5;
          const scale = 1 + Math.sin(progress * Math.PI) * 0.2 - (1 - progress) * (1 - progress);
          const finalScale = Math.max(0.001, scale) * giftGroupRef.userData.targetScale;
          giftGroupRef.scale.set(finalScale, finalScale, finalScale);
        } else if (elapsedSinceMount > GIFT_DURATION - 0.5) {
          if (elapsedSinceMount >= GIFT_DURATION) {
            unmountCurrentGift();
            return;
          }
          const progress = (GIFT_DURATION - elapsedSinceMount) / 0.5;
          const scale = progress * progress * giftGroupRef.userData.targetScale;
          giftGroupRef.scale.set(scale, scale, scale);
        } else {
          const base = giftGroupRef.userData.targetScale;
          giftGroupRef.scale.set(base, base, base);
        }
      }

      if (faceFilterMesh.value) {
        // 2D 滤镜的淡入/淡出动画
        const mat = faceFilterMesh.value.material as THREE.MeshBasicMaterial;
        if (elapsedSinceMount < 0.3) {
          mat.opacity = elapsedSinceMount / 0.3;
        } else if (elapsedSinceMount > GIFT_DURATION - 0.5) {
          if (elapsedSinceMount >= GIFT_DURATION) {
            unmountCurrentGift();
            return;
          }
          mat.opacity = (GIFT_DURATION - elapsedSinceMount) / 0.5;
        } else {
          mat.opacity = 1.0;
        }
      }

      // 更新内部特效与位置 (传入 landmarks)
      if (currentGiftDef.value?.animate && giftGroupRef) {
        currentGiftDef.value.animate(giftGroupRef, time, landmarks);
      }
    }
  };

  const disposeScene = () => {
    if (fullscreenPlayer) {
      fullscreenPlayer.stop();
      fullscreenPlayer = null;
    }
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
    faceGroup, camera, renderer, makeupMesh, setLipstickAlpha,
    currentGiftId, switchGift, animateGift,
    isFullscreenPlaying,
  };
}

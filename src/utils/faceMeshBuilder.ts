import * as THREE from 'three';

import { TRIANGULATION, UV_COORDS } from './triangulationData';

/* ═══════════════════════════════════════════════════════════════
   共享的面部几何体构建器
   所有面部 UV 网格（口红、猫脸、遮挡）共享同一套拓扑 + UV 数据，
   只是材质不同。
   ═══════════════════════════════════════════════════════════════ */

/** 创建一个标准的 468 顶点人脸 BufferGeometry（含 UV） */
function createFaceGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(TRIANGULATION);

  const positions = new Float32Array(478 * 3);
  const uvs = new Float32Array(478 * 2);

  for (let i = 0; i < 468; i++) {
    uvs[i * 2] = UV_COORDS[i][0];
    uvs[i * 2 + 1] = 1 - UV_COORDS[i][1];
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/* ═══════════════════════════════════════════════════════════════
   1. 口红 / 美妆贴图网格
   用途: 永久在线的美妆层，由 UI 滑块控制透明度
   贴图: public/lipstick.png (透明背景 PNG)
   ═══════════════════════════════════════════════════════════════ */
export function createMakeupMesh(): THREE.Mesh {
  const geometry = createFaceGeometry();
  const textureLoader = new THREE.TextureLoader();
  const makeupTexture = textureLoader.load(`${import.meta.env.BASE_URL}lipstick.png`);
  makeupTexture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshBasicMaterial({
    map: makeupTexture,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    opacity: 0.6,
  });

  return new THREE.Mesh(geometry, material);
}

/* ═══════════════════════════════════════════════════════════════
   2. 遮挡网格 (Occlusion Mesh)
   用途: 让 3D 道具（墨镜等）被人脸正确遮挡
   原理: 完全不画颜色 (colorWrite: false)，只写深度缓冲
   ═══════════════════════════════════════════════════════════════ */
export function createOcclusionMesh(): THREE.Mesh {
  const geometry = createFaceGeometry();

  const material = new THREE.MeshBasicMaterial({
    colorWrite: false,      // 不画任何颜色，完全隐形
    depthWrite: true,       // 但会写入深度缓冲！这是核心
    depthTest: true,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1; // 确保遮挡面在所有道具之前渲染
  return mesh;
}

/* ═══════════════════════════════════════════════════════════════
   3. 面部滤镜贴图网格 (通用)
   用途: 猫脸、小丑、僵尸等整脸 UV 滤镜特效
   贴图: 由调用者传入路径 (如 public/cat_face.png)
   ═══════════════════════════════════════════════════════════════ */
export function createFaceFilterMesh(texturePath: string): THREE.Mesh {
  const geometry = createFaceGeometry();
  const textureLoader = new THREE.TextureLoader();
  const filterTexture = textureLoader.load(texturePath);
  filterTexture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshBasicMaterial({
    map: filterTexture,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });

  return new THREE.Mesh(geometry, material);
}

/* ═══════════════════════════════════════════════════════════════
   4. 猫耳 Sprite（悬浮在头顶）
   因为 UV 网格只覆盖脸部表面，猫耳需要"超出"头顶，
   所以用 Sprite 追踪额头 landmark 并向上偏移
   ═══════════════════════════════════════════════════════════════ */
export function createCatEarSprites(leftTexturePath: string, rightTexturePath: string): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cat-ear-sprites';

  const textureLoader = new THREE.TextureLoader();

  // 左耳
  const leftEarTexture = textureLoader.load(leftTexturePath);
  leftEarTexture.colorSpace = THREE.SRGBColorSpace;
  const leftEarMat = new THREE.SpriteMaterial({
    map: leftEarTexture,
    transparent: true,
    depthWrite: false,
  });
  const leftEar = new THREE.Sprite(leftEarMat);
  leftEar.name = 'left-ear';
  leftEar.center.set(0.5, 0.0);
  group.add(leftEar);

  // 右耳
  const rightEarTexture = textureLoader.load(rightTexturePath);
  rightEarTexture.colorSpace = THREE.SRGBColorSpace;
  const rightEarMat = new THREE.SpriteMaterial({
    map: rightEarTexture,
    transparent: true,
    depthWrite: false,
  });
  const rightEar = new THREE.Sprite(rightEarMat);
  rightEar.name = 'right-ear';
  rightEar.center.set(0.5, 0.0);
  group.add(rightEar);

  return group;
}

/** 更新猫耳位置：追踪额头 landmark 并向上偏移 */
export function updateCatEarSprites(
  earGroup: THREE.Group,
  landmarks: any,
  videoWidth: number,
  videoHeight: number
) {
  const zDepth = -50;
  const vFov = 63 * Math.PI / 180;
  const screenW = window.innerWidth;
  const screenH = window.innerHeight;
  const aspect = screenW / screenH;

  const visibleHeight = 2 * Math.tan(vFov / 2) * Math.abs(zDepth);
  const visibleWidth = visibleHeight * aspect;

  const scale = Math.max(screenW / videoWidth, screenH / videoHeight);
  const drawW = videoWidth * scale;
  const drawH = videoHeight * scale;
  const offsetX = (screenW - drawW) / 2;
  const offsetY = (screenH - drawH) / 2;

  // landmark 转世界坐标的辅助函数
  const toWorld = (lm: any) => {
    const vx = lm.x * videoWidth;
    const vy = lm.y * videoHeight;
    const sx = vx * scale + offsetX;
    const sy = vy * scale + offsetY;
    const px = (sx / screenW - 0.5) * visibleWidth;
    const py = -(sy / screenH - 0.5) * visibleHeight;
    return { x: px, y: py };
  };

  // 关键 landmark 点：
  // 10 = 额头正中（头顶）, 234 = 左太阳穴, 454 = 右太阳穴
  // 70 = 左眉外侧, 300 = 右眉外侧
  const forehead = landmarks[10];
  const chin = landmarks[152];
  const leftTemple = landmarks[70];  // 左眉外侧
  const rightTemple = landmarks[300]; // 右眉外侧

  if (!forehead || !chin || !leftTemple || !rightTemple) return;

  const fh = toWorld(forehead);
  const ch = toWorld(chin);
  const lt = toWorld(leftTemple);
  const rt = toWorld(rightTemple);

  // 计算脸部高度，用于确定耳朵大小和偏移量
  const faceHeight = Math.abs(fh.y - ch.y);
  const earSize = faceHeight * 0.4; // 耳朵大小为脸高的 40%
  const earUpOffset = faceHeight * 0.15; // 向上偏移

  const leftEar = earGroup.getObjectByName('left-ear') as THREE.Sprite;
  const rightEar = earGroup.getObjectByName('right-ear') as THREE.Sprite;

  if (leftEar) {
    leftEar.position.set(lt.x, lt.y + earUpOffset, zDepth);
    leftEar.scale.set(earSize, earSize, 1); // 左耳水平翻转
  }
  if (rightEar) {
    rightEar.position.set(rt.x, rt.y + earUpOffset, zDepth);
    rightEar.scale.set(earSize, earSize, 1);
  }
}

/* ═══════════════════════════════════════════════════════════════
   共享的 landmark → 顶点位置 更新函数
   所有面部网格都用这同一个函数来追踪人脸
   ═══════════════════════════════════════════════════════════════ */
export function updateMakeupMesh(mesh: THREE.Mesh, landmarks: any, videoWidth: number, videoHeight: number) {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const positionAttr = geometry.getAttribute('position') as THREE.BufferAttribute;

  const zDepth = -50;
  const vFov = 63 * Math.PI / 180;
  const screenW = window.innerWidth;
  const screenH = window.innerHeight;
  const aspect = screenW / screenH;

  const visibleHeight = 2 * Math.tan(vFov / 2) * Math.abs(zDepth);
  const visibleWidth = visibleHeight * aspect;

  const scale = Math.max(screenW / videoWidth, screenH / videoHeight);
  const drawW = videoWidth * scale;
  const drawH = videoHeight * scale;
  const offsetX = (screenW - drawW) / 2;
  const offsetY = (screenH - drawH) / 2;

  const fineTuneScaleX = 1.0;
  const fineTuneScaleY = 1.0;

  for (let i = 0; i < 478; i++) {
    const lm = landmarks[i];
    if (lm) {
      const vx = lm.x * videoWidth;
      const vy = lm.y * videoHeight;

      const screenX = vx * scale + offsetX;
      const screenY = vy * scale + offsetY;

      let px = (screenX / screenW - 0.5) * visibleWidth * fineTuneScaleX;
      let py = -(screenY / screenH - 0.5) * visibleHeight * fineTuneScaleY;
      const pz = zDepth;

      positionAttr.setXYZ(i, px, py, pz);
    }
  }
  positionAttr.needsUpdate = true;
}

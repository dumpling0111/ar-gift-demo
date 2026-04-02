import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GiftDefinition {
  id: string;
  name: string;
  emoji: string;
  /** 图标路径（可选，优先于 emoji 展示） */
  icon?: string;
  price: number;
  color: string; // CSS color for UI highlight
  create: () => THREE.Group;
  animate?: (group: THREE.Group, dt: number, landmarks?: any) => void;
  /** 全屏特效ID — 如果设置，礼物将使用全屏飞过动画而非人脸挂载 */
  fullscreenEffectId?: string;
}

// 全局唯一的 Loader
const gltfLoader = new GLTFLoader();

/** 工具函数：异步加载 GLB 模型并挂载到指定 Group */
function loadGLTFModel(url: string, parentGroup: THREE.Group, targetSize: number = 8, onLoaded?: (model: THREE.Group) => void) {
  gltfLoader.load(url, (gltf) => {
    const model = gltf.scene;

    // 自动居中并缩放对齐
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = maxDim > 0 ? targetSize / maxDim : 1;
    model.scale.set(scale, scale, scale);

    const center = box.getCenter(new THREE.Vector3());
    model.position.sub(center.multiplyScalar(scale));

    parentGroup.add(model);
    if (onLoaded) {
      onLoaded(model);
    }
  }, undefined, (err) => {
    console.error(`加载模型 ${url} 失败:`, err);
  });
}

/* ════════════════════════════════════════════
   工具函数：创建闪烁粒子系统 (Sparkle Sprites)
   ════════════════════════════════════════════ */
function createSparkles(parent: THREE.Group, count: number, radius: number, color: number, size: number = 1.5) {
  const sparkleGroup = new THREE.Group();
  sparkleGroup.name = 'sparkles';

  for (let i = 0; i < count; i++) {
    const spriteMat = new THREE.SpriteMaterial({
      color,
      transparent: true,
      opacity: 0.7 + Math.random() * 0.3,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const angle = Math.random() * Math.PI * 2;
    const r = radius * (0.6 + Math.random() * 0.4);
    const y = (Math.random() - 0.5) * radius;
    sprite.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    sprite.scale.set(size, size, size);
    sprite.userData = {
      baseY: sprite.position.y,
      speed: 0.5 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      baseOpacity: spriteMat.opacity,
    };
    sparkleGroup.add(sprite);
  }
  parent.add(sparkleGroup);
}

/** 动画更新闪烁粒子 */
function animateSparkles(group: THREE.Group, dt: number) {
  const sparkles = group.getObjectByName('sparkles') as THREE.Group;
  if (!sparkles) return;
  sparkles.children.forEach((child) => {
    const sprite = child as THREE.Sprite;
    const ud = sprite.userData;
    sprite.position.y = ud.baseY + Math.sin(dt * ud.speed + ud.phase) * 2;
    (sprite.material as THREE.SpriteMaterial).opacity =
      ud.baseOpacity * (0.5 + 0.5 * Math.sin(dt * ud.speed * 3 + ud.phase));
    const s = 1 + 0.3 * Math.sin(dt * ud.speed * 2 + ud.phase);
    sprite.scale.set(s, s, s);
  });
}

/** 工具：创建发光光环 */
function createGlowRing(y: number, radius: number, color: number, opacity: number = 0.35): THREE.Mesh {
  const geo = new THREE.TorusGeometry(radius, 0.15, 8, 64);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = y;
  return ring;
}

/* ═══════════════════════════════════════
   1. 棒棒糖 (Lollipop) — 9 抖币
   ═══════════════════════════════════════ */
function createLollipop(): THREE.Group {
  const g = new THREE.Group();

  // 棒子
  const stickMat = new THREE.MeshStandardMaterial({ color: 0xffe0b2, roughness: 0.8 });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 14, 8), stickMat);
  stick.position.y = -2;
  g.add(stick);

  // 糖果主体 - 多层彩色圆环造型
  const candyGroup = new THREE.Group();
  candyGroup.position.y = 6;

  // 主螺旋体
  const colors = [0xff1493, 0xff6b35, 0xffeb3b, 0x4caf50, 0x2196f3, 0x9c27b0];
  for (let i = 0; i < 6; i++) {
    const torusGeo = new THREE.TorusGeometry(4 - i * 0.4, 0.6, 12, 32);
    const torusMat = new THREE.MeshStandardMaterial({
      color: colors[i],
      roughness: 0.3,
      metalness: 0.1,
      emissive: colors[i],
      emissiveIntensity: 0.3,
    });
    const torus = new THREE.Mesh(torusGeo, torusMat);
    torus.rotation.x = Math.PI / 2;
    torus.position.z = i * 0.3 - 0.8;
    candyGroup.add(torus);
  }

  // 中心球
  const centerMat = new THREE.MeshStandardMaterial({
    color: 0xff69b4,
    emissive: 0xff1493,
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.3,
  });
  candyGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 16), centerMat));
  g.add(candyGroup);

  // 发光粒子
  createSparkles(g, 12, 8, 0xff69b4, 1.2);

  const pl = new THREE.PointLight(0xff69b4, 0.8, 50);
  pl.position.set(0, 8, 5);
  g.add(pl);

  g.position.y = 10;
  g.scale.set(0.65, 0.65, 0.65);
  return g;
}

/* ═══════════════════════════════════════
   2. 仙女棒 (Magic Wand) — 19 抖币
   ═══════════════════════════════════════ */
function createMagicWand(): THREE.Group {
  const g = new THREE.Group();

  // 魔法棒杆身 - 渐变金色
  const rodMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    metalness: 0.7,
    roughness: 0.2,
    emissive: 0xcc8800,
    emissiveIntensity: 0.2,
  });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 16, 8), rodMat);
  rod.position.y = -4;
  rod.rotation.z = 0.15;
  g.add(rod);

  // 星星顶部
  const starGroup = new THREE.Group();
  starGroup.position.y = 5;

  const starShape = new THREE.Shape();
  const outerR = 4;
  const innerR = 1.8;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) starShape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else starShape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelSize: 0.3,
    bevelThickness: 0.2,
    bevelSegments: 3,
  });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffeb3b,
    emissive: 0xff9800,
    emissiveIntensity: 0.7,
    metalness: 0.5,
    roughness: 0.15,
  });
  starGroup.add(new THREE.Mesh(starGeo, starMat));

  // 星星中心宝石
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0xff4081,
    emissive: 0xff1744,
    emissiveIntensity: 1.0,
    metalness: 0.8,
    roughness: 0.05,
  });
  starGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(1, 1), gemMat));
  g.add(starGroup);

  // 魔法粒子 trail
  createSparkles(g, 20, 8, 0xffeb3b, 1.5);

  // 发光环
  g.add(createGlowRing(5, 5, 0xffeb3b, 0.25));
  g.add(createGlowRing(5, 6.5, 0xff4081, 0.15));

  const pl = new THREE.PointLight(0xffeb3b, 1.2, 60);
  pl.position.set(0, 8, 8);
  g.add(pl);

  g.position.y = 10;
  g.scale.set(0.6, 0.6, 0.6);
  return g;
}

/* ═══════════════════════════════════════
   3. 皇冠 (Crown) — 199 抖币 (豪华版)
   ═══════════════════════════════════════ */
function createCrown(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    metalness: 0.9,
    roughness: 0.1,
    emissive: 0xcc8800,
    emissiveIntensity: 0.3,
  });

  // 底环 (更厚实)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.5, 1.8, 16, 64), goldMat);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  // 五个尖角 (更高更闪)
  const gemColors = [0xff0044, 0x00e5ff, 0x76ff03, 0xffea00, 0xff4081];
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(1.8, 10, 8), goldMat);
    spike.position.set(Math.cos(angle) * 6.5, 6, Math.sin(angle) * 6.5);
    g.add(spike);

    // 宝石 (更大更亮)
    const gemMat = new THREE.MeshStandardMaterial({
      color: gemColors[i],
      emissive: gemColors[i],
      emissiveIntensity: 0.8,
      metalness: 0.4,
      roughness: 0.05,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), gemMat);
    gem.position.set(Math.cos(angle) * 6.5, 2.5, Math.sin(angle) * 6.5);
    g.add(gem);
  }

  // 内部装饰环
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.5, 0.3, 8, 32),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffd700,
      emissiveIntensity: 0.5,
      metalness: 0.9,
      roughness: 0.1,
    })
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 1;
  g.add(innerRing);

  // 发光光环
  g.add(createGlowRing(0, 9, 0xffd700, 0.2));
  g.add(createGlowRing(4, 4, 0xffeb3b, 0.15));

  // 闪烁粒子
  createSparkles(g, 16, 10, 0xffd700, 1.8);

  const pl = new THREE.PointLight(0xffd700, 1.2, 80);
  pl.position.set(0, 14, 0);
  g.add(pl);

  g.position.y = 12;
  g.scale.set(0.55, 0.55, 0.55);
  return g;
}

/* ═══════════════════════════════════════
   4. Neon 爱心 — 99 抖币
   ═══════════════════════════════════════ */
function createNeonHeart(): THREE.Group {
  const g = new THREE.Group();

  const shape = new THREE.Shape();
  const x = 0, y = 0;
  shape.moveTo(x, y + 5);
  shape.bezierCurveTo(x, y + 5, x - 5, y + 10, x - 10, y + 5);
  shape.bezierCurveTo(x - 15, y, x - 10, y - 5, x, y - 8);
  shape.bezierCurveTo(x + 10, y - 5, x + 15, y, x + 10, y + 5);
  shape.bezierCurveTo(x + 5, y + 10, x, y + 5, x, y + 5);

  // 实心心形 (霓虹粉)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 3,
    bevelEnabled: true,
    bevelSegments: 5,
    bevelSize: 0.6,
    bevelThickness: 0.4,
  });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xff1744,
    emissive: 0xff0040,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.2,
  });
  g.add(new THREE.Mesh(geo, mat));

  // 外层发光轮廓 (略大，半透明)
  const glowGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 0.5, bevelSegments: 3 });
  glowGeo.center();
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xff4081,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.scale.set(1.15, 1.15, 1.15);
  g.add(glowMesh);

  // 粒子
  createSparkles(g, 15, 10, 0xff4081, 1.3);

  // 光环
  g.add(createGlowRing(0, 8, 0xff1744, 0.2));

  const pl = new THREE.PointLight(0xff4081, 1.0, 60);
  pl.position.set(0, 5, 10);
  g.add(pl);

  g.position.y = 10;
  g.scale.set(0.5, 0.5, 0.5);
  return g;
}

/* ═══════════════════════════════════════
   5. DISCO 球 — 299 抖币
   ═══════════════════════════════════════ */
function createDiscoBall(): THREE.Group {
  const g = new THREE.Group();

  // 镜面球体
  const ballGeo = new THREE.IcosahedronGeometry(5, 2);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xc0c0c0,
    metalness: 1.0,
    roughness: 0.0,
    envMapIntensity: 2.0,
  });
  const ball = new THREE.Mesh(ballGeo, ballMat);
  g.add(ball);

  // 彩色面片覆盖
  const faceColors = [0xff1493, 0x00e5ff, 0xffeb3b, 0x76ff03, 0xff6b35, 0x9c27b0];
  const positions = ballGeo.attributes.position;
  for (let i = 0; i < 30; i++) {
    const idx = Math.floor(Math.random() * (positions.count / 3)) * 3;
    const px = positions.getX(idx);
    const py = positions.getY(idx);
    const pz = positions.getZ(idx);
    const facetMat = new THREE.MeshBasicMaterial({
      color: faceColors[i % faceColors.length],
      transparent: true,
      opacity: 0.6 + Math.random() * 0.4,
      blending: THREE.AdditiveBlending,
    });
    const facet = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), facetMat);
    facet.position.set(px, py, pz);
    facet.lookAt(0, 0, 0);
    facet.name = 'facet';
    g.add(facet);
  }

  // 吊绳
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.5 });
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 4), ropeMat);
  rope.position.y = 8;
  g.add(rope);

  // 霓虹光环
  g.add(createGlowRing(-1, 7, 0xff1493, 0.2));
  g.add(createGlowRing(1, 6, 0x00e5ff, 0.15));
  g.add(createGlowRing(0, 8, 0xffeb3b, 0.1));

  // 彩色射线粒子
  createSparkles(g, 25, 10, 0xffffff, 1.5);

  const pl1 = new THREE.PointLight(0xff1493, 0.6, 40);
  pl1.position.set(5, 3, 5);
  g.add(pl1);
  const pl2 = new THREE.PointLight(0x00e5ff, 0.6, 40);
  pl2.position.set(-5, -3, 5);
  g.add(pl2);

  g.position.y = 10;
  g.scale.set(0.55, 0.55, 0.55);
  return g;
}

/* ═══════════════════════════════════════
   6. 热气球 (Hot Air Balloon) — 520 抖币
   ═══════════════════════════════════════ */
function createHotAirBalloon(): THREE.Group {
  const g = new THREE.Group();

  // 气球体 - 多彩条纹
  const balloonGroup = new THREE.Group();
  const stripeColors = [0xff1744, 0xff9100, 0xffea00, 0x00e676, 0x2979ff, 0xd500f9];

  for (let i = 0; i < 6; i++) {
    const stripeMat = new THREE.MeshStandardMaterial({
      color: stripeColors[i],
      emissive: stripeColors[i],
      emissiveIntensity: 0.3,
      roughness: 0.4,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });

    // 用球的一个切片做条纹
    const phiStart = (i / 6) * Math.PI * 2;
    const phiLength = Math.PI * 2 / 6;
    const stripeGeo = new THREE.SphereGeometry(6, 16, 16, phiStart, phiLength, 0, Math.PI * 0.75);
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    balloonGroup.add(stripe);
  }
  balloonGroup.position.y = 6;
  balloonGroup.scale.set(1, 1.3, 1);
  g.add(balloonGroup);

  // 吊篮
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2, 2.5, 8), basketMat);
  basket.position.y = -4;
  g.add(basket);

  // 吊绳
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x795548 });
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 8, 4), ropeMat);
    rope.position.set(Math.cos(angle) * 2, -0.5, Math.sin(angle) * 2);
    rope.rotation.z = Math.cos(angle) * 0.15;
    rope.rotation.x = Math.sin(angle) * 0.15;
    g.add(rope);
  }

  // 底部火焰
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff6d00,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 8), flameMat);
  flame.position.y = -2;
  flame.rotation.x = Math.PI;
  flame.name = 'balloon-flame';
  g.add(flame);

  // 发光粒子 (五彩)
  createSparkles(g, 18, 10, 0xffeb3b, 1.2);

  const pl = new THREE.PointLight(0xff9100, 0.8, 50);
  pl.position.set(0, 10, 5);
  g.add(pl);

  g.position.y = 10;
  g.scale.set(0.5, 0.5, 0.5);
  return g;
}

/* ═══════════════════════════════════════
   7. BOOM 炸弹 — 199 抖币
   ═══════════════════════════════════════ */
function createBoom(): THREE.Group {
  const g = new THREE.Group();

  // 炸弹主体
  const bombMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a2e,
    roughness: 0.4,
    metalness: 0.3,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 24), bombMat);
  g.add(body);

  // 高光反射
  const highlightMat = new THREE.MeshBasicMaterial({
    color: 0x4a4a6a,
    transparent: true,
    opacity: 0.3,
  });
  const highlight = new THREE.Mesh(new THREE.SphereGeometry(5.05, 16, 16, 0, Math.PI, 0, Math.PI / 2), highlightMat);
  g.add(highlight);

  // 导火索
  const fuseMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63 });
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4, 6), fuseMat);
  fuse.position.y = 6.5;
  fuse.rotation.z = 0.3;
  g.add(fuse);

  // 火花 (导火索末端)
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xff6d00,
    blending: THREE.AdditiveBlending,
  });
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 8), sparkMat);
  spark.position.set(1.2, 8.5, 0);
  spark.name = 'spark';
  g.add(spark);

  // 爆炸光环
  for (let i = 0; i < 3; i++) {
    const ringGeo = new THREE.TorusGeometry(7 + i * 1.5, 0.2, 6, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xff4444 : i === 1 ? 0xff8800 : 0xffcc00,
      transparent: true,
      opacity: 0.2 - i * 0.05,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.random() * Math.PI;
    ring.rotation.y = Math.random() * Math.PI;
    ring.name = `boom-ring-${i}`;
    g.add(ring);
  }

  // 霓虹粒子
  createSparkles(g, 20, 10, 0xff4444, 1.8);
  createSparkles(g, 10, 8, 0xffcc00, 1.2);

  const pl = new THREE.PointLight(0xff4444, 1.0, 60);
  pl.position.set(0, 5, 5);
  g.add(pl);

  g.position.y = 10;
  g.scale.set(0.5, 0.5, 0.5);
  return g;
}

/* ═══════════════════════════════════════
   8. 兔兔亲亲 (Bunny Kiss) — 20 抖币
   ═══════════════════════════════════════ */
function createBunny(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xfff5f5,
    roughness: 0.5,
    emissive: 0xffe0e0,
    emissiveIntensity: 0.1,
  });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xffb6c1,
    roughness: 0.4,
    emissive: 0xff69b4,
    emissiveIntensity: 0.2,
  });

  // 头部
  const head = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 24), whiteMat);
  head.scale.set(1, 0.9, 0.85);
  g.add(head);

  // 耳朵
  const earGeo = new THREE.CapsuleGeometry(1.2, 6, 8, 12);
  const innerEarGeo = new THREE.CapsuleGeometry(0.7, 4, 8, 12);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, whiteMat);
    ear.position.set(side * 2.5, 8, 0);
    ear.rotation.z = side * -0.15;
    g.add(ear);
    const earInner = new THREE.Mesh(innerEarGeo, pinkMat);
    earInner.position.set(side * 2.5, 8.3, 0.8);
    earInner.rotation.z = side * -0.15;
    g.add(earInner);
  }

  // 眼睛
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
  const eyeGeo = new THREE.SphereGeometry(0.6, 12, 12);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 1.8, 1.2, 4);
    g.add(eye);
    // 眼睛高光
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), glintMat);
    glint.position.set(side * 1.8 + side * 0.3, 1.5, 4.4);
    g.add(glint);
  }

  // 鼻子
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xffaaaa, emissive: 0xff8888, emissiveIntensity: 0.3 });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 12), noseMat);
  nose.position.set(0, 0, 4.5);
  nose.scale.set(1.2, 0.8, 0.8);
  g.add(nose);

  // 腮红
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff9999, transparent: true, opacity: 0.35, blending: THREE.NormalBlending });
  const blushGeo = new THREE.CircleGeometry(1.2, 16);
  for (const side of [-1, 1]) {
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(side * 3.2, -0.5, 3.8);
    blush.rotation.y = side * -0.3;
    g.add(blush);
  }

  // 爱心粒子
  createSparkles(g, 10, 8, 0xff69b4, 1.3);

  const pl = new THREE.PointLight(0xffddee, 0.8, 50);
  pl.position.set(0, 10, 10);
  g.add(pl);

  g.position.y = 10;
  g.scale.set(0.7, 0.7, 0.7);
  return g;
}

/* ═══════════════════════════════════════
   9. 猫耳猫鼻 (Cat Face) — 99 抖币
   特征点：10 (头顶) + 4 (鼻尖)
   ═══════════════════════════════════════ */
function createCatFace(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cat-face-group';

  // 创建两个容器
  const earsGroup = new THREE.Group();
  earsGroup.name = 'cat-ears';
  const noseGroup = new THREE.Group();
  noseGroup.name = 'cat-nose';

  g.add(earsGroup);
  g.add(noseGroup);

  // 异步加载真实模型，使用 import.meta.env.BASE_URL 防止 Vite base path 设置导致 404
  loadGLTFModel(import.meta.env.BASE_URL + 'models/cat_ears.glb', earsGroup, 20, (_model) => {
    //
  });

  loadGLTFModel(import.meta.env.BASE_URL + 'models/cat_nose.glb', noseGroup, 7, (model) => {
    // 旋转 90 度，使胡须向两侧张开而不是向前戳
    model.rotation.y = Math.PI / 2;
  });

  return g;
}

/* ═══════════════════════════════════════
   10. 赛博墨镜 (Neon Sunglasses) — 199 抖币
   特征点：159 (左内), 386 (右内) / 6, 168 (鼻梁)
   ═══════════════════════════════════════ */
function createNeonSunglasses(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'sunglasses-group';

  const glassesGroup = new THREE.Group();
  glassesGroup.name = 'glasses';
  g.add(glassesGroup);

  // 异步加载模型
  loadGLTFModel(import.meta.env.BASE_URL + 'models/sunglasses.glb', glassesGroup, 20, (_model) => {
    // 
  });

  return g;
}

/* ═══════════════════════════════════════
   11. 3D 棒棒糖 (GLB) — 嘴边摆动
   ═══════════════════════════════════════ */
function createGLBLollipop(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'lollipop-group';

  const lollipopGroup = new THREE.Group();
  lollipopGroup.name = 'lollipop-model';
  g.add(lollipopGroup);

  // 异步加载 GLB 模型
  loadGLTFModel(import.meta.env.BASE_URL + 'models/lollipop.glb', lollipopGroup, 10, (model) => {
    // 确保材质双面渲染
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat) {
          mat.side = THREE.DoubleSide;
          mat.needsUpdate = true;
        }
      }
    });
  });

  return g;
}

/* ═══════════════════════════════════════
   注册表
   ═══════════════════════════════════════ */
export const GIFT_LIST: GiftDefinition[] = [
  {
    id: 'cat',
    name: '萌猫',
    emoji: '🐱',
    price: 99,
    icon: `${import.meta.env.BASE_URL}icons/cat.png`,
    color: '#ffb6c1',
    create: createCatFace,
    animate: (g, _dt, landmarks) => {
      // 通过 landmarks 动态定位
      if (!landmarks) return;

      // 鼻尖 4, 头顶靠后可以用 10
      const noseKp = landmarks[4];
      const headKp = landmarks[10];

      if (noseKp && headKp) {
        const ears = g.getObjectByName('cat-ears');
        const nose = g.getObjectByName('cat-nose');

        // 注意：MediaPipe landmarks 的坐标体系
        // x, y 在 [0,1] 区间（归一化）。为了将它转换到面部局部坐标系，
        // 我们利用 faceGroup 的坐标相当于中心点（通常在额头或鼻梁附近）。
        // 实际上 faceGroup 使用了 targetMatrix（单位：厘米或相机相对距离）。
        // 这里提供一种相对便宜的做法：
        // landmarks 的尺寸大约是宽度比例，我们可以用相对差值。
        // 由于 faceGroup 已经挂载在人脸中心并且做了旋转，我们只需要简单的局部 Y/Z 偏移即可，或者利用面部 bounding box。
        // 这里做一个经验值的动态位移，如果需要极其精准，可以将 landmark 点转向量然后使用 faceGroup.worldToLocal 进行逆向投影。

        // 简单局部粗定位，如果模型太大或小，可修改 scale
        if (ears) {
          // 放在头上某个偏移 (可基于面部绝对比例进行自适应)
          ears.position.set(0, 16, 0);
        }
        if (nose) {
          nose.position.set(0, -1.8, 4.5);
        }
      }
    },
  },
  {
    id: 'sunglasses',
    name: '墨镜',
    emoji: '🕶️',
    icon: `${import.meta.env.BASE_URL}icons/sunglass.png`,
    price: 199,
    color: '#00e5ff',
    create: createNeonSunglasses,
    animate: (g, _dt, landmarks) => {
      if (!landmarks) return;
      const glasses = g.getObjectByName('glasses');
      if (glasses) {
        // 眼睛大约在 Y = 1, Z = 4 附近
        glasses.position.set(0, 1.5, 4.5);
      }
    },
  },
  /* ═══════════════════════════════════════
     豪华全屏礼物（不挂脸，飞过屏幕）
     ═══════════════════════════════════════ */
  {
    id: 'sports_car',
    name: '超级跑车',
    emoji: '🏎️',
    price: 1314,
    icon: `${import.meta.env.BASE_URL}icons/car.png`,
    color: '#ff2244',
    fullscreenEffectId: 'sports_car',
    create: () => new THREE.Group(), // 全屏特效不需要挂脸，空占位
  },
  {
    id: 'lollipop',
    name: '棒棒糖',
    emoji: '🍭',
    icon: `${import.meta.env.BASE_URL}icons/lollipop.png`,
    price: 9,
    color: '#ff69b4',
    create: createGLBLollipop,
    animate: (g, dt, landmarks) => {
      const lollipop = g.getObjectByName('lollipop-model');
      if (!lollipop) return;

      if (landmarks) {
        // MediaPipe 嘴巴关键点:
        // 13 = 上嘴唇中心, 14 = 下嘴唇中心
        // 61 = 嘴角左, 291 = 嘴角右
        // 4 = 鼻尖 (参考中心)
        const mouthCenter = landmarks[14]; // 下唇
        const noseTip = landmarks[4];
        const mouthRight = landmarks[291]; // 右嘴角

        if (mouthCenter && noseTip && mouthRight) {
          // 计算嘴巴相对于鼻尖的偏移
          const mouthOffsetX = (mouthRight.x - noseTip.x) * 40;
          const mouthOffsetY = (noseTip.y - mouthCenter.y) * 40;

          // 棒棒糖基础位置：嘴巴旁边
          const baseX = mouthOffsetX + 5;
          const baseY = -mouthOffsetY - 15;
          const baseZ = 6;

          // "舔一口"动画：周期性摆动
          const lickCycle = dt * 1.8;
          const lickPhase = Math.sin(lickCycle);
          const lickSwing = lickPhase * 0.5;
          const approachOffset = (lickPhase + 1) * 0.5 * 1.5;

          lollipop.position.set(
            baseX - approachOffset * 0.8,
            baseY + Math.sin(dt * 0.8) * 0.3,
            baseZ - approachOffset * 0.3,
          );

          // 倾斜指向嘴巴 + 摆动
          lollipop.rotation.z = -0.6 + lickSwing * 0.4;
          lollipop.rotation.x = 0.2;
          lollipop.rotation.y = dt * 0.3;
        }
      } else {
        lollipop.rotation.y += 0.02;
      }
    },
  },
  // {
  //   id: 'wand',
  //   name: '仙女棒',
  //   emoji: '⭐',
  //   price: 19,
  //   color: '#ffeb3b',
  //   create: createMagicWand,
  //   animate: (g, dt) => {
  //     g.rotation.y += 0.015;
  //     // 星星脉动
  //     const starScale = 1 + Math.sin(dt * 4) * 0.08;
  //     g.scale.set(0.6 * starScale, 0.6 * starScale, 0.6 * starScale);
  //     animateSparkles(g, dt);
  //   },
  // },
  {
    id: 'heart',
    name: '霓虹爱心',
    emoji: '💖',
    icon: `${import.meta.env.BASE_URL}icons/heart-balloon.png`,
    price: 99,
    color: '#ff1744',
    create: createNeonHeart,
    animate: (g, dt) => {
      g.rotation.y += 0.02;
      // 心跳脉冲
      const beat = 1 + Math.sin(dt * 5) * 0.1 + Math.sin(dt * 10) * 0.03;
      g.scale.set(0.5 * beat, 0.5 * beat, 0.5 * beat);
      animateSparkles(g, dt);
    },
  },
  {
    id: 'crown',
    name: '皇冠',
    emoji: '👑',
    icon: `${import.meta.env.BASE_URL}icons/crown.png`,
    price: 199,
    color: '#ffd700',
    create: createCrown,
    animate: (g, dt) => {
      g.rotation.y += 0.012;
      animateSparkles(g, dt);
    },
  },
  {
    id: 'boom',
    name: 'BOOM',
    emoji: '💥',
    price: 199,
    color: '#ff4444',
    create: createBoom,
    animate: (g, dt) => {
      // 导火索火花闪烁
      const spark = g.getObjectByName('spark');
      if (spark) {
        const s = 0.8 + Math.sin(dt * 15) * 0.4;
        spark.scale.set(s, s, s);
      }
      // 爆炸环旋转
      for (let i = 0; i < 3; i++) {
        const ring = g.getObjectByName(`boom-ring-${i}`);
        if (ring) {
          ring.rotation.x += 0.01 * (i + 1);
          ring.rotation.z += 0.008 * (i + 1);
        }
      }
      animateSparkles(g, dt);
    },
  },
  // {
  //   id: 'disco',
  //   name: 'DISCO',
  //   emoji: '🪩',
  //   price: 299,
  //   color: '#e040fb',
  //   create: createDiscoBall,
  //   animate: (g, dt) => {
  //     g.rotation.y += 0.025;
  //     // 面片闪烁
  //     g.children.forEach(child => {
  //       if (child.name === 'facet') {
  //         const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
  //         mat.opacity = 0.4 + 0.6 * Math.abs(Math.sin(dt * 3 + child.position.x + child.position.z));
  //       }
  //     });
  //     animateSparkles(g, dt);
  //   },
  // },
  {
    id: 'balloon',
    name: '热气球',
    emoji: '🎈',
    icon: `${import.meta.env.BASE_URL}icons/hot-air-balloon.png`,
    price: 520,
    color: '#ff9100',
    fullscreenEffectId: 'balloon',
    create: () => new THREE.Group(), // 全屏特效，空占位
  },
  {
    id: 'bunny',
    name: '兔兔亲亲',
    emoji: '🐰',
    icon: `${import.meta.env.BASE_URL}icons/bunny.png`,
    price: 20,
    color: '#ff69b4',
    create: createBunny,
    animate: (g, dt) => {
      g.rotation.y = Math.sin(dt * 2) * 0.15;
      g.rotation.z = Math.sin(dt * 1.5) * 0.05;
      animateSparkles(g, dt);
    },
  },

];

export function getGiftById(id: string): GiftDefinition | undefined {
  return GIFT_LIST.find(g => g.id === id);
}

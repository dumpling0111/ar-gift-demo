import * as THREE from 'three';

/**
 * EMA (指数移动平均) 滤波器
 * 用于平滑 MediaPipe 每一帧传出的人脸矩阵，减少 3D 模型的“发抖”现象
 */
export class EMAFilter {
  private alpha: number;
  private currentPosition: THREE.Vector3 | null = null;
  private currentQuaternion: THREE.Quaternion | null = null;
  private currentScale: THREE.Vector3 | null = null;

  /**
   * @param alpha 平滑系数 [0..1] 越小越平滑但会有延迟，1为完全无平滑
   */
  constructor(alpha: number = 0.3) {
    this.alpha = alpha; 
  }

  /**
   * 将输入的平滑应用到指定的 Object3D 上
   */
  public apply(targetObj: THREE.Object3D, newMatrix: THREE.Matrix4) {
    const newPos = new THREE.Vector3();
    const newQuat = new THREE.Quaternion();
    const newScale = new THREE.Vector3();
    
    // 从 4x4 变换矩阵中拆解出位移、四元数（旋转）及缩放
    newMatrix.decompose(newPos, newQuat, newScale);

    if (!this.currentPosition || !this.currentQuaternion || !this.currentScale) {
      // 第一帧直接初始化
      this.currentPosition = newPos.clone();
      this.currentQuaternion = newQuat.clone();
      this.currentScale = newScale.clone();
    } else {
      // 线性插值平滑位置和尺寸，球面插值(Slerp)平滑旋转
      this.currentPosition.lerp(newPos, this.alpha);
      this.currentQuaternion.slerp(newQuat, this.alpha);
      this.currentScale.lerp(newScale, this.alpha);
    }

    targetObj.position.copy(this.currentPosition);
    targetObj.quaternion.copy(this.currentQuaternion);
    targetObj.scale.copy(this.currentScale);
    targetObj.updateMatrix();
  }
}

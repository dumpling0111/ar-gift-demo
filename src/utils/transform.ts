import * as THREE from 'three';

/**
 * 接收 MediaPipe 返回的 4x4 变换矩阵 (长度为 16 的一维数组)
 * 转换成 ThreeJS 支持的 Matrix4，并处理左右手等坐标系映射的转换
 */
export function getThreeMatrixFromMediaPipe(rawMatrix: number[]): THREE.Matrix4 {
    // 1. Array 到 Matrix 的转化。Three.js 与 MP 都是列主序的
    const matrix = new THREE.Matrix4().fromArray(rawMatrix);

    // 2. 坐标系的转化补丁：
    // MediaPipe 提供的 Facial Matrix:
    // 假设的是屏幕右上角为 +X, +Y; 屏幕由内向外是 +Z
    // 但这和真实的 WebGL 屏幕空间可能由于视频画面和 Canvas 重叠的原因具有倒转关系。
    // 通常可以通过在目标三维物体的外部包裹一层 THREE.Group() 并设定 scale.y = -1, scale.z = -1 解决
    // 此处我们将它纯粹输出。外层通过 filter 提供到 Group.
    
    return matrix;
}

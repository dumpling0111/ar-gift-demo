import { ref, shallowRef } from 'vue';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export function useMediaPipe() {
  const isLoaded = ref(false);
  const isWebcamReady = ref(false);
  const faceLandmarker = shallowRef<FaceLandmarker | null>(null);
  const errorMsg = ref('');
  
  // 初始化 Face Landmarker 实例
  const initMediaPipe = async () => {
    try {
      // 全部改为使用本地静态文件，彻底解决由于网络连通性差造成的死锁问题
      const vision = await FilesetResolver.forVisionTasks(
        '/wasm'
      );
      
      const landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          // 现在使用本地的公用静态文件，避免请求 Google Storage 被拦截或超时
          modelAssetPath: '/face_landmarker.task',
          delegate: 'CPU' // 强制使用CPU，防止部分电脑因为WebGL Compute兼容问题导致底朝天崩溃
        },
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: true, // 这是核心：要求系统输出 4x4 同步矩阵！
        runningMode: 'VIDEO', // 我们将输入视频帧流
        numFaces: 1 // MVP要求单用户
      });
      
      // 修补 MediaPipe 库的底层 Bug: 有时 createFromOptions 会忽略 runningMode 导致卡死
      await landmarker.setOptions({ runningMode: 'VIDEO' });

      faceLandmarker.value = landmarker;
      isLoaded.value = true;
    } catch (e: any) {
      console.error('MediaPipe 初始化错误:', e);
      errorMsg.value = 'AI模型加载失败: ' + (e.message || e);
    }
  };

  // 请求并绑定设备的摄像头
  const initWebcam = async (videoElement: HTMLVideoElement) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
       errorMsg.value = "设备不支持原生摄像头调用";
       return false;
    }
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' }
      });
      videoElement.srcObject = stream;
      
      await new Promise((resolve) => {
        videoElement.onloadedmetadata = () => {
          const playPromise = videoElement.play();
          if (playPromise !== undefined) {
             playPromise.catch((e) => {
               console.warn("Video play prevented by browser:", e);
             });
          }
          isWebcamReady.value = true;
          resolve(true);
        };
      });
      return true;

    } catch(err: any) {
      console.error("摄像头拉起失败", err);
      errorMsg.value = "摄像头调用失败: " + (err.message || err);
      return false;
    }
  };

  const disposeMediaPipe = (videoElement: HTMLVideoElement | null) => {
    if (videoElement && videoElement.srcObject) {
       const stream = videoElement.srcObject as MediaStream;
       stream.getTracks().forEach(track => track.stop());
       videoElement.srcObject = null;
    }
    if (faceLandmarker.value) {
       faceLandmarker.value.close();
    }
  };

  return {
    isLoaded,
    isWebcamReady,
    faceLandmarker,
    initMediaPipe,
    initWebcam,
    disposeMediaPipe,
    errorMsg
  };
}

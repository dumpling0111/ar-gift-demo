import { ref, reactive } from 'vue';

/**
 * 美颜滤镜 Hook — Phase 1: 美白 + 磨皮
 *
 * 架构: 摄像头 video → WebGL2 纹理 → Fragment Shader → 输出到 beauty-canvas
 */
export interface BeautyParams {
  whitening: number;  // 0~100
  smoothing: number;  // 0~100
  lipstick: number;   // 0~100 
}

export function useBeautyFilter() {
  const enabled = ref(true);
  const params = reactive<BeautyParams>({
    whitening: 0,
    smoothing: 0,
    lipstick: 0,
  });

  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let texture: WebGLTexture | null = null;
  let beautyCanvas: HTMLCanvasElement | null = null;

  // Uniform locations
  let uWhiteningLoc: WebGLUniformLocation | null = null;
  let uSmoothingLoc: WebGLUniformLocation | null = null;
  let uTexSizeLoc: WebGLUniformLocation | null = null;
  let uEnabledLoc: WebGLUniformLocation | null = null;

  const VERT_SHADER = `#version 300 es
    in vec2 a_position;
    in vec2 a_texCoord;
    out vec2 v_texCoord;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
      v_texCoord = a_texCoord;
    }
  `;

  const FRAG_SHADER = `#version 300 es
    precision highp float;
    in vec2 v_texCoord;
    out vec4 fragColor;

    uniform sampler2D u_image;
    uniform float u_whitening;   // 0.0 ~ 1.0
    uniform float u_smoothing;   // 0.0 ~ 1.0
    uniform vec2  u_texSize;
    uniform bool  u_enabled;

    vec3 applyWhitening(vec3 color, float strength) {
      // 提亮 + 轻微降饱和，模拟美白效果
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      vec3 gray = vec3(luma);
      vec3 whitened = mix(color, gray, 0.25 * strength);  // 降饱和
      whitened += vec3(0.08 * strength);                    // 提亮
      whitened = clamp(whitened, 0.0, 1.0);
      // 轻微偏暖色让肤色更好看
      whitened.r += 0.02 * strength;
      return clamp(whitened, 0.0, 1.0);
    }

    vec3 applySmoothing(vec2 uv, float strength) {
      // 简化版双边滤波：使用 5x5 高斯模糊 + 颜色距离权重
      vec2 texelSize = 1.0 / u_texSize;
      vec3 center = texture(u_image, uv).rgb;

      if (strength < 0.01) return center;

      float radius = 2.0 * strength;
      vec3 sum = vec3(0.0);
      float totalWeight = 0.0;
      float sigmaSpace = max(radius, 0.5);
      float sigmaColor = 0.15;

      for (float x = -2.0; x <= 2.0; x += 1.0) {
        for (float y = -2.0; y <= 2.0; y += 1.0) {
          vec2 offset = vec2(x, y) * texelSize * radius;
          vec3 sample_ = texture(u_image, uv + offset).rgb;

          float spaceWeight = exp(-(x*x + y*y) / (2.0 * sigmaSpace * sigmaSpace));
          float colorDist = distance(sample_, center);
          float colorWeight = exp(-(colorDist * colorDist) / (2.0 * sigmaColor * sigmaColor));

          float w = spaceWeight * colorWeight;
          sum += sample_ * w;
          totalWeight += w;
        }
      }

      return sum / totalWeight;
    }

    void main() {
      vec4 original = texture(u_image, v_texCoord);

      if (!u_enabled) {
        fragColor = original;
        return;
      }

      vec3 color = original.rgb;

      // Step 1: 磨皮
      color = applySmoothing(v_texCoord, u_smoothing);

      // Step 2: 美白
      color = applyWhitening(color, u_whitening);

      fragColor = vec4(color, original.a);
    }
  `;

  const initBeautyFilter = (canvas: HTMLCanvasElement) => {
    beautyCanvas = canvas;
    gl = canvas.getContext('webgl2', { alpha: false, premultipliedAlpha: false });
    if (!gl) {
      console.error('WebGL2 not supported for beauty filter');
      return false;
    }

    // Compile shaders
    const vs = _compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER);
    const fs = _compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER);
    if (!vs || !fs) return false;

    program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Shader link error:', gl.getProgramInfoLog(program));
      return false;
    }

    gl.useProgram(program);

    // Full-screen quad
    const positions = new Float32Array([
      -1, -1,  0, 1,
       1, -1,  1, 1,
      -1,  1,  0, 0,
       1,  1,  1, 0,
    ]);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);

    const aTC = gl.getAttribLocation(program, 'a_texCoord');
    gl.enableVertexAttribArray(aTC);
    gl.vertexAttribPointer(aTC, 2, gl.FLOAT, false, 16, 8);

    // Texture
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Get uniform locations
    uWhiteningLoc = gl.getUniformLocation(program, 'u_whitening');
    uSmoothingLoc = gl.getUniformLocation(program, 'u_smoothing');
    uTexSizeLoc = gl.getUniformLocation(program, 'u_texSize');
    uEnabledLoc = gl.getUniformLocation(program, 'u_enabled');

    return true;
  };

  /** 每帧将 video 帧通过美颜 shader 渲染到 beautyCanvas */
  const renderBeautyFrame = (video: HTMLVideoElement) => {
    if (!gl || !program || !texture || !beautyCanvas) return;
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    // Resize canvas to match video
    if (beautyCanvas.width !== video.videoWidth || beautyCanvas.height !== video.videoHeight) {
      beautyCanvas.width = video.videoWidth;
      beautyCanvas.height = video.videoHeight;
      gl.viewport(0, 0, video.videoWidth, video.videoHeight);
    }

    gl.useProgram(program);

    // Upload video frame to texture
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

    // Update uniforms
    gl.uniform1f(uWhiteningLoc, enabled.value ? params.whitening / 100 : 0);
    gl.uniform1f(uSmoothingLoc, enabled.value ? params.smoothing / 100 : 0);
    gl.uniform2f(uTexSizeLoc, video.videoWidth, video.videoHeight);
    gl.uniform1i(uEnabledLoc, enabled.value ? 1 : 0);

    // Draw
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const resetParams = () => {
    params.whitening = 0;
    params.smoothing = 0;
    params.lipstick = 0;
  };

  const disposeBeautyFilter = () => {
    if (gl && program) {
      gl.deleteProgram(program);
    }
    if (gl && texture) {
      gl.deleteTexture(texture);
    }
    gl = null;
    program = null;
    texture = null;
  };

  const _compileShader = (ctx: WebGL2RenderingContext, type: number, source: string): WebGLShader | null => {
    const shader = ctx.createShader(type);
    if (!shader) return null;
    ctx.shaderSource(shader, source);
    ctx.compileShader(shader);
    if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) {
      console.error('Shader compile error:', ctx.getShaderInfoLog(shader));
      ctx.deleteShader(shader);
      return null;
    }
    return shader;
  };

  return {
    enabled,
    params,
    initBeautyFilter,
    renderBeautyFrame,
    resetParams,
    disposeBeautyFilter,
  };
}

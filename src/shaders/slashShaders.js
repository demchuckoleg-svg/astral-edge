// Custom GLSL Anime Combat Shaders (Genshin Impact / PGR / Cyanilux Technique!)
// 1. Curved 3D Slash Arc Shader: UV-scrolling noise erosion, 3-stop HDR ramp for Unreal Bloom, ragged ink wisps
// 2. Dimensional Spatial Rift Shader: Starlight-crack cut planes that glow incandescent & shatter
// 3. Fresnel Hologram Afterimage Shader: Translucent neon rim-lit 3D ghost clones
// 4. Stylized Cel + Rim Character Material: Crisp minimal-texture 3D shading with bright anime rim light
// 5. Animated Arcane Ground Telegraph Shader: Rotating ticks + smooth fill wave
import * as THREE from 'three';

const GLSL_NOISE = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = p * 2.15 + vec2(17.3, 9.2);
      amp *= 0.5;
    }
    return v;
  }
`;

// 1. GENSHIN-STYLE 3D CURVED SLASH ARC SHADER (UV-scrolling streaked energy + alpha erosion + HDR core)
export function createSlashMaterial({
  mainColor = 0x38bdf8,
  edgeColor = 0x3b0764,
  coreColor = 0xffffff,
  intensity = 1.65,
  dir = 1,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uProgress: { value: 0 },
      uDir: { value: dir },
      uMainColor: { value: new THREE.Color(mainColor) },
      uEdgeColor: { value: new THREE.Color(edgeColor) },
      uCoreColor: { value: new THREE.Color(coreColor) },
      uIntensity: { value: intensity },
      uSeed: { value: Math.random() * 40 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uProgress;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float expand = 0.88 + 0.22 * (1.0 - pow(1.0 - uProgress, 3.0));
        pos.xz *= expand;
        pos.y += (vUv.y - 0.5) * 0.16 * sin(vUv.x * 3.14159);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uProgress;
      uniform float uDir;
      uniform vec3 uMainColor;
      uniform vec3 uEdgeColor;
      uniform vec3 uCoreColor;
      uniform float uIntensity;
      uniform float uSeed;
      ${GLSL_NOISE}

      void main() {
        float u = uDir > 0.0 ? vUv.x : (1.0 - vUv.x);
        float v = vUv.y;

        float head = 1.0 - pow(1.0 - clamp(uProgress * 2.35, 0.0, 1.0), 4.0);
        float tail = pow(clamp((uProgress - 0.12) / 0.88, 0.0, 1.0), 1.85);

        float headMask = 1.0 - smoothstep(head - 0.05, head + 0.015, u);
        float tailMask = smoothstep(tail - 0.14, tail + 0.12, u);
        float arcMask = headMask * tailMask;
        if (arcMask < 0.005) discard;

        float localU = clamp((u - tail) / max(0.08, head - tail), 0.0, 1.0);
        float crescent = sin(localU * 3.14159) * pow(localU, 0.35);

        // Streaked Genshin-style anime ink & lightning noise scrolling along the arc!
        vec2 streakUv = vec2(u * 7.5 - uProgress * 5.0 + uSeed, v * 13.0);
        float n1 = fbm(streakUv);
        float n2 = vnoise(vec2(u * 16.0 - uProgress * 9.0, v * 26.0 + uSeed));
        float streaks = mix(n1, n2, 0.45);

        float outerCut = 1.0 - smoothstep(0.88, 1.0, v);
        float innerThresh = mix(0.92, 0.10, crescent) + (1.0 - streaks) * 0.38 + uProgress * 0.25;
        float bodyMask = smoothstep(innerThresh - 0.12, innerThresh + 0.10, v) * outerCut;

        // Sharp ragged trailing wisps
        float wisp = smoothstep(0.58, 0.82, streaks) * smoothstep(0.18, 0.72, v) * outerCut * crescent * 0.75;

        float alpha = clamp((bodyMask + wisp) * arcMask, 0.0, 1.0);
        alpha *= 1.0 - pow(uProgress, 2.2);
        if (alpha < 0.02) discard;

        // Crisp 4-Stop Genshin Color Ramp: Dark Ink Border -> Deep Edge -> Vivid Saturated Neon -> Thin Razor HDR White Tip!
        float razorCore = smoothstep(0.76, 0.93, v) * smoothstep(0.22, 0.75, localU) * (1.0 - uProgress * 0.45);
        float midBand = smoothstep(0.28, 0.72, bodyMask * 0.8 + streaks * 0.42);
        float darkInk = 1.0 - smoothstep(0.12, 0.38, v);

        vec3 col = mix(uEdgeColor * 0.65, uMainColor * 1.18, midBand);
        col = mix(col, uEdgeColor * 0.22, darkInk * 0.65);
        col = mix(col, uCoreColor * uIntensity, clamp(razorCore * 1.15, 0.0, 1.0));

        gl_FragColor = vec4(col, alpha * 0.94);
      }
    `,
  });
}

// 2. STARWARD ECLIPSE — 3D SPATIAL DIMENSIONAL RIFT SLASH SHADER (Crisp Dark-Rimmed Cosmic Cracks!)
export function createRiftMaterial({ color = 0xc084fc, core = 0xffffff } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uLife: { value: 1.0 },
      uShatter: { value: 0.0 },
      uTime: { value: 0.0 },
      uColor: { value: new THREE.Color(color) },
      uCore: { value: new THREE.Color(core) },
      uSeed: { value: Math.random() * 50 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uLife;
      uniform float uShatter;
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uCore;
      uniform float uSeed;
      ${GLSL_NOISE}

      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float yDist = abs(vUv.y - 0.5) * 2.0;

        float n = fbm(vec2(vUv.x * 10.0 + uSeed, vUv.y * 6.0 - uTime * 3.5));
        float needleWidth = (1.0 - pow(xDist, 1.35)) * (0.48 + uShatter * 0.32);
        float jagged = needleWidth + (n - 0.5) * 0.16 * (1.0 - xDist);

        float erode = uShatter > 0.0 ? smoothstep(uShatter * 0.85, uShatter * 0.85 + 0.25, n + (1.0 - yDist) * 0.35) : 1.0;

        float outer = 1.0 - smoothstep(jagged * 0.35, jagged, yDist);
        float innerCore = 1.0 - smoothstep(0.0, jagged * 0.28, yDist);
        float alpha = outer * uLife * erode;
        if (alpha < 0.02) discard;

        // Rich saturated neon edge + crisp razor white slit (never washes out!)
        vec3 col = mix(uColor * 1.15, uCore * (1.7 + uShatter * 0.9), innerCore);
        gl_FragColor = vec4(col, alpha * 0.95);
      }
    `,
  });
}

// 3. FRESNEL 3D HOLOGRAM AFTERIMAGE SHADER (for cloned 3D Swordsman ghost poses!)
export function createHologramMaterial(color = 0x38bdf8) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uAlpha: { value: 0.78 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform float uAlpha;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.7);
        float fill = 0.22 + fresnel * 0.95;
        vec3 col = mix(uColor * 0.85, uColor * 1.4 + vec3(0.45), fresnel);
        gl_FragColor = vec4(col, clamp(fill * uAlpha, 0.0, 0.9));
      }
    `,
  });
}

// 4. STYLIZED ANIME CEL + FRESNEL RIM MATERIAL (Crisp rich linear contrast!)
export function createCelMaterial(color, { rimColor = 0x7dd3fc, rimPower = 2.6, rimStrength = 0.45, emissive = 0x000000, emissiveIntensity = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimPower: { value: rimPower },
      uRimStrength: { value: rimStrength },
      uEmissive: { value: new THREE.Color(emissive) },
      uEmissiveIntensity: { value: emissiveIntensity },
      uFlash: { value: 0.0 },
      uLightDir: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform vec3 uRimColor;
      uniform float uRimPower;
      uniform float uRimStrength;
      uniform vec3 uEmissive;
      uniform float uEmissiveIntensity;
      uniform float uFlash;
      uniform vec3 uLightDir;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float ndl = dot(N, uLightDir);
        float band = smoothstep(-0.08, 0.08, ndl);
        float hi = smoothstep(0.68, 0.78, ndl);
        vec3 shadowCol = uColor * vec3(0.32, 0.34, 0.48);
        vec3 litCol = uColor * (0.95 + hi * 0.25);
        vec3 base = mix(shadowCol, litCol, band);

        float rim = pow(1.0 - max(0.0, dot(N, V)), uRimPower) * uRimStrength;
        vec3 finalCol = base + uRimColor * rim + uEmissive * uEmissiveIntensity;
        finalCol = mix(finalCol, vec3(1.45, 1.45, 1.65), uFlash);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

// 5. 3D ARCANE TELEGRAPH GROUND SHADER (Circle, Arc Fan, or Rush Lane!)
export function createTelegraphMaterial({ color = 0xf59e0b, mode = 0 } = {}) {
  // mode: 0 = circle, 1 = arc fan, 2 = rush corridor
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uProgress: { value: 0 },
      uSpan: { value: 2.3 },
      uTime: { value: 0 },
      uMode: { value: mode },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uColor;
      uniform float uProgress;
      uniform float uSpan;
      uniform float uTime;
      uniform float uMode;

      void main() {
        if (uMode < 1.5) {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          if (uMode > 0.5) {
            // Arc fan centered along +Y in UV (mapped to +Z forward)
            float a = abs(atan(p.x, p.y));
            if (a > uSpan * 0.5) discard;
            float sideEdge = smoothstep(uSpan * 0.5 - 0.06, uSpan * 0.5, a);
            float outerRim = smoothstep(0.93, 1.0, r);
            float fillWave = smoothstep(uProgress + 0.04, uProgress - 0.02, r);
            float waveEdge = smoothstep(0.05, 0.0, abs(r - uProgress));
            float alpha = 0.18 + fillWave * 0.28 + max(outerRim, sideEdge) * 0.65 + waveEdge * 0.55;
            gl_FragColor = vec4(uColor * (1.2 + waveEdge * 1.4 + outerRim * 0.9), clamp(alpha, 0.0, 0.92));
            return;
          }
          // Circle rune telegraph with rotating geometric ticks!
          float ang = atan(p.y, p.x);
          float ticks = smoothstep(0.86, 0.92, r) * (1.0 - smoothstep(0.94, 0.98, r)) * step(0.0, sin(ang * 16.0 + uTime * 3.0));
          float outerRim = smoothstep(0.94, 1.0, r);
          float fillWave = smoothstep(uProgress + 0.03, uProgress - 0.02, r);
          float waveEdge = smoothstep(0.045, 0.0, abs(r - uProgress));
          float alpha = 0.16 + fillWave * 0.28 + outerRim * 0.72 + waveEdge * 0.65 + ticks * 0.45;
          gl_FragColor = vec4(uColor * (1.15 + waveEdge * 1.5 + outerRim * 1.0), clamp(alpha, 0.0, 0.92));
        } else {
          // Rush lane corridor (u = width, v = length from 0 to 1)
          float edgeX = smoothstep(0.43, 0.5, abs(vUv.x - 0.5));
          float fill = smoothstep(uProgress + 0.04, uProgress - 0.02, vUv.y);
          float lead = smoothstep(0.04, 0.0, abs(vUv.y - uProgress));
          float chev = step(0.65, fract(vUv.y * 8.0 - uTime * 3.2 - abs(vUv.x - 0.5) * 1.4));
          float alpha = 0.16 + fill * 0.28 + edgeX * 0.72 + lead * 0.65 + chev * 0.12;
          gl_FragColor = vec4(uColor * (1.2 + lead * 1.5 + edgeX * 0.9), clamp(alpha, 0.0, 0.92));
        }
      }
    `,
  });
}

// 6. VORPAL SPIRAL LANCE SHADER (SAO Corkscrew Energy Drill!)
export function createVorpalMaterial({ color = 0x38bdf8, accent = 0xfde047 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uLife: { value: 1 },
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accent) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uLife;
      uniform vec3 uColor;
      uniform vec3 uAccent;
      void main() {
        // Spiraling corkscrew energy bands wrapping around a 3D cone!
        float spiral1 = sin((vUv.y * 16.0 - vUv.x * 12.566) - uTime * 28.0);
        float spiral2 = sin((vUv.y * 9.0 + vUv.x * 6.283) - uTime * 20.0);
        float band1 = smoothstep(0.25, 0.92, spiral1);
        float band2 = smoothstep(0.45, 0.95, spiral2);
        float tipFade = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float alpha = (0.35 + band1 * 0.65 + band2 * 0.45) * tipFade * uLife;
        vec3 col = mix(uColor * 1.9, uAccent * 2.6, band2 * 0.7);
        col += vec3(1.8) * pow(band1, 3.0);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

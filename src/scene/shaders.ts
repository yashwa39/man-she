import * as THREE from 'three';

/**
 * 3/4 golden-hour sun angle: blazing sun visible behind-left in the sunset sky
 * while wrapping warm sculpted light cleanly across the voxel mage, sakura canopies & meadow!
 */
export const SUN_DIRECTION = new THREE.Vector3(-0.62, 0.31, -0.72).normalize();

/**
 * Rich, cozy dusk golden-hour pixel-art sunset sky dome with 4x4 ordered Bayer dithering,
 * stepped golden-rimmed clouds, and twinkling pixel stars.
 */
export function createSunsetSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIRECTION.clone() },
      uSpellGlow: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSpellGlow;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          val += amp * noise(p);
          p = rot * p * 2.02 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return val;
      }

      float bayer4x4(vec2 px) {
        int x = int(mod(floor(px.x), 4.0));
        int y = int(mod(floor(px.y), 4.0));
        int idx = y * 4 + x;
        if (idx == 0) return 0.0 / 16.0;
        if (idx == 1) return 8.0 / 16.0;
        if (idx == 2) return 2.0 / 16.0;
        if (idx == 3) return 10.0 / 16.0;
        if (idx == 4) return 12.0 / 16.0;
        if (idx == 5) return 4.0 / 16.0;
        if (idx == 6) return 14.0 / 16.0;
        if (idx == 7) return 6.0 / 16.0;
        if (idx == 8) return 3.0 / 16.0;
        if (idx == 9) return 11.0 / 16.0;
        if (idx == 10) return 1.0 / 16.0;
        if (idx == 11) return 9.0 / 16.0;
        if (idx == 12) return 15.0 / 16.0;
        if (idx == 13) return 7.0 / 16.0;
        if (idx == 14) return 13.0 / 16.0;
        return 5.0 / 16.0;
      }

      vec3 bayerBand(vec3 c, float levels, vec2 px) {
        float d = (bayer4x4(px) - 0.5) * 0.22;
        return clamp(floor(c * levels + d + 0.5) / levels, 0.0, 1.0);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = clamp(dir.y, -0.15, 1.0);
        float h = smoothstep(-0.04, 1.0, y);

        // Calm, softly dimmed dusk golden-hour palette
        vec3 nadirCol   = vec3(0.16, 0.10, 0.20);
        vec3 horizonCol = vec3(0.80, 0.50, 0.32);
        vec3 peachCol   = vec3(0.70, 0.34, 0.34);
        vec3 roseCol    = vec3(0.45, 0.21, 0.36);
        vec3 violetCol  = vec3(0.21, 0.14, 0.32);
        vec3 zenithCol  = vec3(0.09, 0.06, 0.18);

        vec3 sky = mix(nadirCol, horizonCol, smoothstep(-0.08, 0.05, y));
        sky = mix(sky, peachCol, smoothstep(0.04, 0.20, h));
        sky = mix(sky, roseCol, smoothstep(0.18, 0.40, h));
        sky = mix(sky, violetCol, smoothstep(0.36, 0.68, h));
        sky = mix(sky, zenithCol, smoothstep(0.64, 0.96, h));

        // Gentle warm solar halo & clean stepped pixel sun disc
        float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
        float horizonBand = exp(-abs(y - 0.14) * 4.5);
        sky += vec3(0.88, 0.58, 0.30) * pow(sunCos, 2.8) * 0.32 * (0.45 + 0.55 * horizonBand);
        sky += vec3(0.92, 0.72, 0.46) * pow(sunCos, 20.0) * 0.46;
        sky += vec3(0.96, 0.86, 0.64) * step(0.9964, sunCos) * 0.88;
        sky += vec3(0.90, 0.74, 0.52) * smoothstep(0.990, 0.9965, sunCos) * 0.30;

        sky += vec3(0.92, 0.58, 0.70) * uSpellGlow * 0.12 * smoothstep(0.0, 0.7, h);

        // Stepped crisp pixel-art sunset clouds lit softly gold underneath
        if (dir.y > 0.02) {
          vec2 cloudUv = dir.xz / (dir.y + 0.24);
          vec2 pUv = floor(cloudUv * 26.0) / 26.0;
          float drift = floor(uTime * 1.6) * 0.008;
          float c1 = fbm(pUv * 1.1 + vec2(drift, drift * 0.3));
          float c2 = fbm(pUv * 2.3 - vec2(drift * 0.5, 0.0));
          float cloudShape = c1 * 0.72 + c2 * 0.32;
          float edgeMask = smoothstep(0.03, 0.16, dir.y) * smoothstep(0.92, 0.38, dir.y);
          float cloudMask = step(0.50, cloudShape * (0.55 + 0.45 * edgeMask));

          if (cloudMask > 0.5) {
            float rim = clamp((cloudShape - 0.5) * 3.4 + pow(sunCos, 3.0) * 0.55, 0.0, 1.0);
            vec3 cShadow = vec3(0.38, 0.22, 0.36);
            vec3 cMid    = vec3(0.84, 0.48, 0.44);
            vec3 cGold   = vec3(0.98, 0.80, 0.54);
            vec3 cColor  = rim > 0.62 ? cGold : rim > 0.28 ? cMid : cShadow;
            sky = mix(sky, cColor, 0.85);
          }
        }

        sky = bayerBand(sky, 16.0, gl_FragCoord.xy);

        // Fewer, quieter single-pixel twilight stars
        if (dir.y > 0.34) {
          vec2 starCell = floor(gl_FragCoord.xy);
          float s = hash(starCell);
          if (s > 0.9982) {
            float twinkle = 0.6 + 0.4 * step(0.0, sin(uTime * 2.2 + s * 320.0));
            sky = mix(sky, vec3(0.95, 0.90, 0.84), smoothstep(0.34, 0.70, dir.y) * twinkle * 0.8);
          }
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

export function createMagicCircleMaterial(texture: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color('#FFD475') },
      uColorB: { value: new THREE.Color('#FF8AB8') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        vec2 c = vUv - 0.5;
        float dist = length(c) * 2.0;
        vec4 tex = texture2D(uMap, vUv);

        float pulse = 0.88 + 0.12 * sin(uTime * 4.2 - dist * 6.0);
        vec3 col = mix(uColorA, uColorB, smoothstep(0.25, 0.95, dist));
        float glow = step(0.25, tex.a) * pulse * uOpacity;
        float softFill = smoothstep(1.0, 0.0, dist) * 0.15 * uOpacity;
        gl_FragColor = vec4(col * (1.12 + softFill * 1.6), clamp(glow + softFill, 0.0, 1.0));
      }
    `,
  });
}

export function createShockwaveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color('#FFA4CC') },
      uCore: { value: new THREE.Color('#FFE494') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform vec3 uCore;
      varying vec2 vUv;

      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        float outerRing = step(0.80, dist) * step(dist, 0.97);
        float innerMist = smoothstep(0.50, 0.92, dist) * smoothstep(0.99, 0.72, dist) * 0.42;
        vec3 col = mix(uColor, uCore, outerRing);
        float alpha = (outerRing + innerMist) * uOpacity;
        gl_FragColor = vec4(col * 1.25, alpha);
      }
    `,
  });
}

export function createSpellBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vViewPos)));
        float edge = pow(facing, 1.5);
        float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
        float bands = 0.65 + 0.35 * sin(floor(vUv.y * 18.0) - floor(uTime * 8.0));
        float streaks = 0.6 + 0.4 * step(0.0, sin(vUv.x * 37.699 + uTime * 3.0));
        vec3 col = mix(vec3(1.0, 0.66, 0.78), vec3(1.0, 0.86, 0.56), edge * 0.75);
        float a = edge * vFade * bands * streaks * uOpacity;
        gl_FragColor = vec4(col * 1.18, a);
      }
    `,
  });
}

export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.11 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float across = smoothstep(0.0, 0.42, vUv.x) * smoothstep(1.0, 0.58, vUv.x);
        float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.05, vUv.y);
        float shimmer = 0.86 + 0.14 * sin(uTime * 0.9 + vUv.x * 8.0);
        vec3 col = mix(vec3(1.0, 0.64, 0.38), vec3(1.0, 0.86, 0.58), vUv.y);
        gl_FragColor = vec4(col, across * along * shimmer * uOpacity);
      }
    `,
  });
}

/**
 * Balanced dusk pixel-art colour grade + 4x4 ordered Bayer dithering post pass.
 */
export const PixelArtGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uMotionBlur: { value: 0.0 },
    uSpellFlash: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uMotionBlur;
    uniform float uSpellFlash;
    varying vec2 vUv;

    float bayer4x4(vec2 px) {
      int x = int(mod(floor(px.x), 4.0));
      int y = int(mod(floor(px.y), 4.0));
      int idx = y * 4 + x;
      if (idx == 0) return 0.0 / 16.0;
      if (idx == 1) return 8.0 / 16.0;
      if (idx == 2) return 2.0 / 16.0;
      if (idx == 3) return 10.0 / 16.0;
      if (idx == 4) return 12.0 / 16.0;
      if (idx == 5) return 4.0 / 16.0;
      if (idx == 6) return 14.0 / 16.0;
      if (idx == 7) return 6.0 / 16.0;
      if (idx == 8) return 3.0 / 16.0;
      if (idx == 9) return 11.0 / 16.0;
      if (idx == 10) return 1.0 / 16.0;
      if (idx == 11) return 9.0 / 16.0;
      if (idx == 12) return 15.0 / 16.0;
      if (idx == 13) return 7.0 / 16.0;
      if (idx == 14) return 13.0 / 16.0;
      return 5.0 / 16.0;
    }

    void main() {
      vec2 center = vec2(0.5, 0.48);
      vec2 dir = vUv - center;
      vec3 col = vec3(0.0);

      if (uMotionBlur > 0.004) {
        float weightSum = 0.0;
        for (int i = 0; i < 5; i++) {
          float s = float(i) / 4.0;
          vec2 sampleUv = vUv - dir * (s * uMotionBlur * 0.036);
          float w = 1.0 - s * 0.5;
          col += texture2D(tDiffuse, clamp(sampleUv, 0.0, 1.0)).rgb * w;
          weightSum += w;
        }
        col /= weightSum;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Calm dusk dim & gentle warm/cool split tone
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.95, 0.90, 1.03);
      vec3 highlightTint = vec3(1.00, 0.95, 0.88);
      col *= mix(shadowTint, highlightTint, smoothstep(0.18, 0.85, luma));
      col *= 0.88;

      // Clean saturation balance
      col = mix(vec3(luma * 0.88), col, 1.06);

      // Gentle warm crest flash
      col += vec3(0.94, 0.80, 0.64) * uSpellFlash * 0.09;

      // Clean, low-noise pixel-art quantization (minimal subtle dither, no checkerboard grain)
      float levels = 28.0;
      float dither = (bayer4x4(gl_FragCoord.xy) - 0.5) * 0.18;
      col = clamp(floor(col * levels + dither + 0.5) / levels, 0.0, 1.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// MagicRings — converted from React/Three.js to vanilla JS
// Renders an animated WebGL ring effect as a full-page background

(function () {
  const vertexShader = `
    void main() {
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = `
    precision highp float;

    uniform float uTime, uAttenuation, uLineThickness;
    uniform float uBaseRadius, uRadiusStep, uScaleRate;
    uniform float uOpacity, uNoiseAmount, uRotation, uRingGap;
    uniform float uFadeIn, uFadeOut;
    uniform float uMouseInfluence, uHoverAmount, uHoverScale, uParallax, uBurst;
    uniform vec2 uResolution, uMouse;
    uniform vec3 uColor, uColorTwo;
    uniform int uRingCount;

    const float HP = 1.5707963;
    const float CYCLE = 3.45;

    float fade(float t) {
      return t < uFadeIn ? smoothstep(0.0, uFadeIn, t) : 1.0 - smoothstep(uFadeOut, CYCLE - 0.2, t);
    }

    float ring(vec2 p, float ri, float cut, float t0, float px) {
      float t = mod(uTime + t0, CYCLE);
      float r = ri + t / CYCLE * uScaleRate;
      float d = abs(length(p) - r);
      float a = atan(abs(p.y), abs(p.x)) / HP;
      float th = max(1.0 - a, 0.5) * px * uLineThickness;
      float h = (1.0 - smoothstep(th, th * 1.5, d)) + 1.0;
      d += pow(cut * a, 3.0) * r;
      return h * exp(-uAttenuation * d) * fade(t);
    }

    void main() {
      float px = 1.0 / min(uResolution.x, uResolution.y);
      vec2 p = (gl_FragCoord.xy - 0.5 * uResolution.xy) * px;
      float cr = cos(uRotation), sr = sin(uRotation);
      p = mat2(cr, -sr, sr, cr) * p;
      p -= uMouse * uMouseInfluence;
      float sc = mix(1.0, uHoverScale, uHoverAmount) + uBurst * 0.3;
      p /= sc;
      vec3 c = vec3(0.0);
      float rcf = max(float(uRingCount) - 1.0, 1.0);
      for (int i = 0; i < 10; i++) {
        if (i >= uRingCount) break;
        float fi = float(i);
        vec2 pr = p - fi * uParallax * uMouse;
        vec3 rc = mix(uColor, uColorTwo, fi / rcf);
        c = mix(c, rc, vec3(ring(pr, uBaseRadius + fi * uRadiusStep, pow(uRingGap, fi), i == 0 ? 0.0 : 2.95 * fi, px)));
      }
      c *= 1.0 + uBurst * 2.0;
      float n = fract(sin(dot(gl_FragCoord.xy + uTime * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
      c += (n - 0.5) * uNoiseAmount;
      gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)) * uOpacity);
    }
  `;

  // Config — tweak these to change the look
  const config = {
    color:           '#4169E1',   // primary purple
    colorTwo:        '#B0E0E6',   // secondary violet
    speed:           0.8,
    ringCount:       6,
    attenuation:     10,
    lineThickness:   2,
    baseRadius:      0.35,
    radiusStep:      0.1,
    scaleRate:       0.1,
    opacity:         0.85,
    noiseAmount:     0.05,
    rotation:        0,
    ringGap:         1.5,
    fadeIn:          0.7,
    fadeOut:         0.5,
    followMouse:     true,
    mouseInfluence:  0.15,
    hoverScale:      1.1,
    parallax:        0.03,
    clickBurst:      true,
  };

  const mount = document.getElementById('magic-rings-bg');
  if (!mount) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch (e) { return; }

  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.position = 'fixed';
  renderer.domElement.style.top      = '0';
  renderer.domElement.style.left     = '0';
  renderer.domElement.style.width    = '100%';
  renderer.domElement.style.height   = '100%';
  renderer.domElement.style.zIndex   = '-1';
  renderer.domElement.style.pointerEvents = 'none';
  document.body.appendChild(renderer.domElement);

  const scene  = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
  camera.position.z = 1;

  const uniforms = {
    uTime:           { value: 0 },
    uAttenuation:    { value: config.attenuation },
    uResolution:     { value: new THREE.Vector2() },
    uColor:          { value: new THREE.Color(config.color) },
    uColorTwo:       { value: new THREE.Color(config.colorTwo) },
    uLineThickness:  { value: config.lineThickness },
    uBaseRadius:     { value: config.baseRadius },
    uRadiusStep:     { value: config.radiusStep },
    uScaleRate:      { value: config.scaleRate },
    uRingCount:      { value: config.ringCount },
    uOpacity:        { value: config.opacity },
    uNoiseAmount:    { value: config.noiseAmount },
    uRotation:       { value: config.rotation },
    uRingGap:        { value: config.ringGap },
    uFadeIn:         { value: config.fadeIn },
    uFadeOut:        { value: config.fadeOut },
    uMouse:          { value: new THREE.Vector2(0, 0) },
    uMouseInfluence: { value: config.followMouse ? config.mouseInfluence : 0 },
    uHoverAmount:    { value: 0 },
    uHoverScale:     { value: config.hoverScale },
    uParallax:       { value: config.parallax },
    uBurst:          { value: 0 },
  };

  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true });
  const quad     = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  scene.add(quad);

  function resize() {
    const w   = window.innerWidth;
    const h   = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);
    renderer.setSize(w, h);
    renderer.setPixelRatio(dpr);
    uniforms.uResolution.value.set(w * dpr, h * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  // Smooth mouse tracking
  const mouse       = { x: 0, y: 0 };
  const smoothMouse = { x: 0, y: 0 };
  let   burst       = 0;

  document.addEventListener('mousemove', (e) => {
    mouse.x =  (e.clientX / window.innerWidth)  - 0.5;
    mouse.y = -((e.clientY / window.innerHeight) - 0.5);
  });

  document.addEventListener('click', () => {
    if (config.clickBurst) burst = 1;
  });

  function animate(t) {
    requestAnimationFrame(animate);

    smoothMouse.x += (mouse.x - smoothMouse.x) * 0.06;
    smoothMouse.y += (mouse.y - smoothMouse.y) * 0.06;
    burst          *= 0.95;
    if (burst < 0.001) burst = 0;

    uniforms.uTime.value     = t * 0.001 * config.speed;
    uniforms.uMouse.value.set(smoothMouse.x, smoothMouse.y);
    uniforms.uBurst.value    = burst;

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();

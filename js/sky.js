import * as THREE from 'three';

// Procedural sky dome: gradient, sun glow, drifting clouds, stars and an aurora.
export function createSky() {
  const uniforms = {
    top: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color() },
    clouds: { value: 0 },
    aurora: { value: 0 },
    stars: { value: 0 },
    time: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor;
      uniform float clouds; uniform float aurora; uniform float stars; uniform float time;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(horizon, top, pow(h, 0.45));
        if (d.y < 0.0) col = horizon * 0.96;
        vec3 sd = normalize(sunDir);
        float s = max(dot(d, sd), 0.0);
        if (stars > 0.0) {
          vec2 g = floor(vec2(atan(d.z, d.x) * 160.0, asin(clamp(d.y, -1.0, 1.0)) * 160.0));
          float r = hash(g);
          float st = step(0.9965, r) * smoothstep(0.02, 0.3, d.y);
          col += vec3(0.9, 0.95, 1.0) * st * stars * (0.55 + 0.45 * sin(time * 2.0 + r * 60.0));
        }
        if (aurora > 0.0 && d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.25);
          float band = 0.0;
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float n = fbm(vec2(uv.x * 0.5 + fi * 1.7 + time * 0.02, fi * 3.1 + time * 0.03));
            float y = 0.16 + fi * 0.07 + n * 0.22;
            float w = exp(-pow((d.y - y) * 12.0, 2.0)) * (0.55 + 0.45 * sin(uv.x * 5.0 + time * 0.5 + fi * 2.0));
            band += w;
          }
          vec3 ac = mix(vec3(0.15, 1.0, 0.6), vec3(0.65, 0.35, 1.0), clamp(d.y * 2.4 - 0.35, 0.0, 1.0));
          col += ac * band * aurora * 0.85;
        }
        col += sunColor * (pow(s, 1400.0) * 10.0 + pow(s, 90.0) * 0.45 + pow(s, 6.0) * 0.14);
        if (clouds > 0.0 && d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.1) * 0.8 + vec2(time * 0.004, time * 0.001);
          float c = fbm(uv * 1.4);
          c = smoothstep(0.62 - clouds * 0.22, 0.9, c);
          float shade = fbm(uv * 1.4 + 0.15);
          vec3 cc = mix(vec3(1.0), horizon, 0.25) * (0.86 + 0.14 * shade) + sunColor * pow(s, 4.0) * 0.35;
          col = mix(col, cc, c * smoothstep(0.0, 0.18, d.y) * 0.92);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms };
}

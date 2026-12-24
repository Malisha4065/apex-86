import * as THREE from 'three';

// `setLook` changes the time of day.
export function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
      sunColour: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() },
      cloudColour: { value: new THREE.Color() }, cloudy: { value: 0 },
    },
    vertexShader: 'varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: /* glsl */ `
      varying vec3 dir;
      uniform vec3 top, mid, low, sunColour, sun, cloudColour;
      uniform float cloudy;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(dir);
        float h = max(d.y, 0.0);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.2, h));
        c = mix(c, top, smoothstep(0.12, 0.62, h));
        float near = max(dot(d, sun), 0.0);
        c += sunColour * (pow(near, 6.0) * 0.22 + pow(near, 60.0) * 0.35);
        // Long, flat clouds, lit from the sun's side.
        vec2 p = d.xz / (h + 0.12);
        float n = noise(p * vec2(0.9, 2.6)) * 0.6 + noise(p * vec2(2.3, 6.2)) * 0.3 + noise(p * vec2(6.0, 15.0)) * 0.1;
        float cloud = smoothstep(0.52, 0.72, n) * smoothstep(0.02, 0.14, h) * (1.0 - smoothstep(0.5, 0.85, h));
        c = mix(c, mix(cloudColour, sunColour, 0.35 + 0.65 * pow(near, 2.0)), cloud * cloudy);
        c = mix(c, sunColour * 1.6, smoothstep(0.9975, 0.9984, near));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), material);
  // Drawn after the land, at the very back, so hidden sky costs nothing.
  sky.renderOrder = 10;
  sky.frustumCulled = false;
  sky.userData.setLook = ({ sky: colours, sun }) => {
    const u = material.uniforms;
    for (const [name, colour] of [['top', colours.top], ['mid', colours.mid], ['low', colours.low], ['sunColour', colours.sun], ['cloudColour', colours.cloudColour]]) u[name].value.set(colour);
    u.cloudy.value = colours.cloud;
    u.sun.value.set(...sun.from).normalize();
  };
  return sky;
}

// Rough land for the cars' paint to reflect: tarmac underneath, then grass and
// a dark line of trees along the horizon.
export function createSurroundings() {
  const group = new THREE.Group();
  const flat = (geometry, colour) => group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide, fog: false })));
  flat(new THREE.CircleGeometry(5.5, 32).rotateX(-Math.PI / 2).translate(0, -1, 0), '#5a5262');
  flat(new THREE.RingGeometry(5.5, 9, 40).rotateX(-Math.PI / 2).translate(0, -1, 0), '#66753f');
  flat(new THREE.CylinderGeometry(8.9, 8.9, 1.5, 40, 1, true).translate(0, -0.45, 0), '#46573f');
  return group;
}

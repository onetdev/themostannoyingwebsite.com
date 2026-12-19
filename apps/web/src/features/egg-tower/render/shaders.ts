export const VERTEX_SHADER = `
  attribute vec3 position;
  attribute vec3 normal;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform mat3 normalMatrix;
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FRAGMENT_SHADER = `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uLightDirection;
  uniform vec3 uSunColor;
  uniform float uAmbient;
  varying vec3 vNormal;
  void main() {
    float night = smoothstep(0.0, 1.0, 1.0 - abs(vNormal.y)) * 0.12;
    float diffuse = max(dot(normalize(vNormal), normalize(uLightDirection)), 0.0);
    vec3 light = uSunColor * diffuse * 0.7 + vec3(uAmbient + night);
    vec3 color = uColor * light;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const SPRITE_VERTEX_SHADER = `
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SPRITE_FRAGMENT_SHADER = `
  precision highp float;
  uniform sampler2D uMap;
  varying vec2 vUv;
  void main() {
    vec4 texel = texture2D(uMap, vUv);
    if (texel.a < 0.02) discard;
    gl_FragColor = vec4(texel.rgb, texel.a);
  }
`;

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
  varying vec3 vNormal;
  void main() {
    float diffuse = max(dot(normalize(vNormal), normalize(uLightDirection)), 0.0);
    float ambient = 0.55;
    float rim = smoothstep(0.0, 1.0, 1.0 - abs(vNormal.y)) * 0.12;
    vec3 color = uColor * (ambient + diffuse * 0.7) + vec3(rim);
    gl_FragColor = vec4(color, 1.0);
  }
`;

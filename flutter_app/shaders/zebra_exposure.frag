#include <flutter/runtime_effect.glsl>

// ProCam Studio — Zébrures de surexposition animées (70%, 90%, 100%)
// Optimisé Impeller : smoothstep + sin/step sans branchement.

uniform vec2 uSize;
uniform float uThreshold;     // 0.70, 0.90, 1.00 (0.0 = désactivé)
uniform float uTime;          // Temps continu en secondes pour l'animation diagonale

uniform sampler2D uTexture;

out vec4 fragColor;

void main() {
  vec2 fragCoord = FlutterFragCoord().xy;
  vec2 uv = fragCoord / uSize;
  vec4 src = texture(uTexture, uv);

  float luma = dot(src.rgb, vec3(0.2126, 0.7152, 0.0722));
  float active = step(0.05, uThreshold);
  float over = smoothstep(uThreshold - 0.02, uThreshold + 0.005, luma) * active;

  // Rayures diagonales animées de 6px
  float stripe = step(0.0, sin((fragCoord.x + fragCoord.y + uTime * 36.0) * 0.45));
  vec3 zebraColor = mix(src.rgb, vec3(1.0, 0.42, 0.0), 0.78);

  vec3 outCol = mix(src.rgb, zebraColor, over * stripe);
  fragColor = vec4(outCol, src.a);
}

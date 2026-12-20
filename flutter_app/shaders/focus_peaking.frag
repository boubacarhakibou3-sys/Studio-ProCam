#include <flutter/runtime_effect.glsl>

// ProCam Studio — Focus Peaking (détection de contours Sobel en temps réel)
// Optimisé Impeller : sans branchements lourds, smoothstep pour transition propre.

uniform vec2 uSize;
uniform vec3 uPeakingColor;   // Ex: vert (0.19, 0.82, 0.35), rouge, jaune ou bleu
uniform float uThreshold;     // Seuil typique : 0.22 -> 0.45
uniform float uEnabled;       // 0.0 ou 1.0

uniform sampler2D uTexture;

out vec4 fragColor;

float lumaAt(vec2 uv) {
  vec3 c = texture(uTexture, clamp(uv, 0.0, 1.0)).rgb;
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec2 uv = FlutterFragCoord().xy / uSize;
  vec2 t = 1.0 / max(uSize, vec2(1.0));
  vec4 src = texture(uTexture, uv);

  float tl = lumaAt(uv + vec2(-t.x, -t.y));
  float tc = lumaAt(uv + vec2( 0.0, -t.y));
  float tr = lumaAt(uv + vec2( t.x, -t.y));
  float ml = lumaAt(uv + vec2(-t.x,  0.0));
  float mr = lumaAt(uv + vec2( t.x,  0.0));
  float bl = lumaAt(uv + vec2(-t.x,  t.y));
  float bc = lumaAt(uv + vec2( 0.0,  t.y));
  float br = lumaAt(uv + vec2( t.x,  t.y));

  float gx = -tl + tr - 2.0 * ml + 2.0 * mr - bl + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  float edge = sqrt(gx * gx + gy * gy);

  float mask = smoothstep(uThreshold, uThreshold + 0.16, edge) * clamp(uEnabled, 0.0, 1.0);
  vec3 outCol = mix(src.rgb, uPeakingColor, mask * 0.90);

  fragColor = vec4(outCol, src.a);
}

#include <flutter/runtime_effect.glsl>

// ProCam Studio — LUT 3D (.cube empaquetée en atlas 2D) + Styles (Ton / Chaleur)
// Optimisé Impeller (Metal / Vulkan) : aucun branchement lourd, interpolation matérielle mix/clamp.

uniform vec2 uSize;
uniform float uLutSize;        // Ex: 17.0 ou 33.0
uniform float uLutIntensity;   // 0.0 -> 1.0
uniform float uTone;           // -1.0 -> 1.0 (Contraste <-> Luminosité)
uniform float uWarmth;         // -1.0 -> 1.0 (Froid <-> Doré)
uniform float uIsLog;          // 0.0 = Rec.709/2020, 1.0 = Log plat

uniform sampler2D uTexture;    // Flux caméra / image source
uniform sampler2D uLutAtlas;   // Atlas horizontal de taille (N*N, N) issu du parseur .cube

out vec4 fragColor;

vec3 sampleLutAtlas(vec3 color, float n) {
  vec3 c = clamp(color, 0.0, 1.0);
  float sliceCount = n - 1.0;
  float bSlice = c.b * sliceCount;
  float b0 = floor(bSlice);
  float b1 = min(sliceCount, b0 + 1.0);
  float fb = bSlice - b0;

  // Demi-texel offset pour éviter le saignement entre tranches B
  float invW = 1.0 / (n * n);
  float invH = 1.0 / n;
  float uLocal = (c.r * sliceCount + 0.5) * invW;
  float v = (c.g * sliceCount + 0.5) * invH;

  vec2 uv0 = vec2(b0 / n + uLocal, v);
  vec2 uv1 = vec2(b1 / n + uLocal, v);

  vec3 col0 = texture(uLutAtlas, uv0).rgb;
  vec3 col1 = texture(uLutAtlas, uv1).rgb;
  return mix(col0, col1, fb);
}

void main() {
  vec2 uv = FlutterFragCoord().xy / uSize;
  vec4 src = texture(uTexture, uv);
  vec3 col = src.rgb;

  // Compression douce vers profil Log si actif (sans if/else)
  vec3 logCol = 0.14 + pow(max(col, vec3(0.0001)), vec3(0.65)) * 0.72;
  float logLuma = dot(logCol, vec3(0.2126, 0.7152, 0.0722));
  logCol = mix(vec3(logLuma), logCol, 0.58);
  col = mix(col, logCol, clamp(uIsLog, 0.0, 1.0));

  // Style photographique dynamique : axes Ton & Chaleur
  float contrast = 1.0 - uTone * 0.26;
  float brightness = 1.0 + uTone * 0.12;
  vec3 warmGain = vec3(1.0 + uWarmth * 0.16, 1.0, 1.0 - uWarmth * 0.16);
  col = clamp(((col - 0.5) * contrast + 0.5) * brightness * warmGain, 0.0, 1.0);

  // Lookup 3D LUT trilinéaire et mélange continu par intensité
  vec3 lutCol = sampleLutAtlas(col, max(2.0, uLutSize));
  vec3 finalCol = mix(col, lutCol, clamp(uLutIntensity, 0.0, 1.0));

  fragColor = vec4(finalCol, src.a);
}

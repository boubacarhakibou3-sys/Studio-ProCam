#include <flutter/runtime_effect.glsl>

// ProCam Studio — Portrait Bokeh + Éclairage Studio
// Optimisé Impeller : noyau de disque circulaire compact piloté par carte de profondeur.
// uLightingMode : 0=Naturel, 1=Studio, 2=Contour, 3=Scène

uniform vec2 uSize;
uniform vec2 uFocusPoint;      // Normalisé (0..1)
uniform float uAperture;       // f/1.4 -> f/16.0
uniform float uLightingMode;   // 0.0, 1.0, 2.0, 3.0
uniform float uHasDepthMap;    // 0.0 = fallback elliptique, 1.0 = carte de profondeur native

uniform sampler2D uTexture;
uniform sampler2D uDepthMap;

out vec4 fragColor;

void main() {
  vec2 uv = FlutterFragCoord().xy / uSize;
  vec2 texel = 1.0 / max(uSize, vec2(1.0));
  vec4 sharp = texture(uTexture, uv);

  // Conversion ouverture virtuelle -> rayon bokeh normalisé
  float fNorm = (log(16.0) - log(clamp(uAperture, 1.4, 16.0))) / (log(16.0) - log(1.4));
  float maxRadius = fNorm * 16.0;

  // Fallback géométrique elliptique si aucune depth map matérielle n'est fournie
  vec2 rel = (uv - uFocusPoint) * vec2(1.12, 0.68);
  float fallbackDepth = smoothstep(0.22, 0.56, length(rel));
  float sampledDepth = abs(texture(uDepthMap, uv).r - texture(uDepthMap, uFocusPoint).r);
  float coc = mix(fallbackDepth, smoothstep(0.04, 0.42, sampledDepth), clamp(uHasDepthMap, 0.0, 1.0));

  float radius = maxRadius * coc;

  // Disque de Poisson à 12 échantillons (sans boucle dynamique coûteuse)
  vec3 acc = sharp.rgb;
  float total = 1.0;
  const vec2 taps[12] = vec2[12](
    vec2(-0.326, -0.406), vec2(-0.840, -0.074),
    vec2(-0.696,  0.457), vec2(-0.203,  0.621),
    vec2( 0.962, -0.195), vec2( 0.473, -0.480),
    vec2( 0.519,  0.767), vec2( 0.185, -0.893),
    vec2( 0.507,  0.064), vec2( 0.896,  0.412),
    vec2(-0.322, -0.933), vec2(-0.792, -0.598)
  );
  for (int i = 0; i < 12; i++) {
    acc += texture(uTexture, clamp(uv + taps[i] * radius * texel, 0.0, 1.0)).rgb;
    total += 1.0;
  }
  vec3 col = acc / total;

  // Simulation d'éclairage studio sans branchements if/else lourds
  float dist = length((uv - vec2(0.5, 0.44)) * vec2(2.0, 1.65));
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

  vec3 studioCol = col + (max(0.0, 1.0 - dist * 0.9) * 0.14 - max(0.0, dist - 0.65) * 0.16);
  vec3 contourCol = col + (luma - 0.45) * 0.22 - max(0.0, dist - 0.45) * 0.52;
  float subjectMask = clamp((0.78 - dist) / 0.34, 0.0, 1.0);
  vec3 sceneCol = col * (0.08 + subjectMask * 0.92);

  float wStudio = 1.0 - clamp(abs(uLightingMode - 1.0), 0.0, 1.0);
  float wContour = 1.0 - clamp(abs(uLightingMode - 2.0), 0.0, 1.0);
  float wScene = 1.0 - clamp(abs(uLightingMode - 3.0), 0.0, 1.0);
  float wNatural = clamp(1.0 - wStudio - wContour - wScene, 0.0, 1.0);

  vec3 lit = col * wNatural + studioCol * wStudio + contourCol * wContour + sceneCol * wScene;
  fragColor = vec4(clamp(lit, 0.0, 1.0), sharp.a);
}

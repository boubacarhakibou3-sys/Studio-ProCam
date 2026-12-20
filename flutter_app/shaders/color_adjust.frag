#include <flutter/runtime_effect.glsl>

// ProCam Studio — Éditeur colorimétrique non destructif (13 paramètres)
// Exposition, Brillance, Hautes lumières, Ombres, Contraste, Luminosité,
// Point noir, Saturation, Éclat, Température, Teinte, Netteté, Vignette.

uniform vec2 uSize;
uniform float uExposition;     // -1.0 -> 1.0
uniform float uBrillance;      // -1.0 -> 1.0
uniform float uHautesLumieres; // -1.0 -> 1.0
uniform float uOmbres;         // -1.0 -> 1.0
uniform float uContraste;      // -1.0 -> 1.0
uniform float uLuminosite;     // -1.0 -> 1.0
uniform float uPointNoir;      // -1.0 -> 1.0
uniform float uSaturation;     // -1.0 -> 1.0
uniform float uEclat;          // -1.0 -> 1.0
uniform float uTemperature;    // -1.0 -> 1.0
uniform float uTeinte;         // -1.0 -> 1.0
uniform float uNettete;        //  0.0 -> 1.0
uniform float uVignette;       //  0.0 -> 1.0

uniform sampler2D uTexture;

out vec4 fragColor;

void main() {
  vec2 uv = FlutterFragCoord().xy / uSize;
  vec2 t = 1.0 / max(uSize, vec2(1.0));
  vec4 src = texture(uTexture, uv);
  vec3 col = src.rgb;

  // 1. Netteté (masque flou 4-voisins léger)
  vec3 blur = (
    texture(uTexture, uv + vec2( t.x, 0.0)).rgb +
    texture(uTexture, uv + vec2(-t.x, 0.0)).rgb +
    texture(uTexture, uv + vec2(0.0,  t.y)).rgb +
    texture(uTexture, uv + vec2(0.0, -t.y)).rgb
  ) * 0.25;
  col = col + (col - blur) * (uNettete * 0.75);

  // 2. Exposition (EV linéaire)
  col *= pow(2.0, uExposition * 2.0);

  // 3. Brillance, Hautes lumières & Ombres
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float midMask = clamp(1.0 - abs(luma - 0.45) * 1.8, 0.0, 1.0);
  float hiMask = smoothstep(0.45, 1.0, luma);
  float shMask = 1.0 - smoothstep(0.0, 0.55, luma);
  col += uBrillance * midMask * 0.25;
  col += uHautesLumieres * hiMask * 0.36;
  col += uOmbres * shMask * 0.36;

  // 4. Point noir
  float bp = uPointNoir * 0.35;
  col = (col - bp) / max(0.2, 1.0 - max(0.0, bp) * 0.5);

  // 5. Contraste & Luminosité
  col = (col - 0.5) * (1.0 + uContraste) + 0.5 + uLuminosite * 0.45;

  // 6. Température & Teinte
  col.r += uTemperature * 0.14 + uTeinte * 0.06;
  col.g -= uTeinte * 0.09;
  col.b -= uTemperature * 0.14 + uTeinte * 0.06;

  // 7. Saturation & Éclat (vibrance adaptative)
  float pLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float curSat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  float vibMult = 1.0 + uEclat * (1.0 - clamp(curSat, 0.0, 1.0)) * 0.85;
  float satFactor = max(0.0, (1.0 + uSaturation) * vibMult);
  col = mix(vec3(pLuma), col, satFactor);

  // 8. Vignette radiale
  float d = length((uv - 0.5) * 2.0);
  float vig = clamp(1.0 - pow(d / 1.45, 2.2) * uVignette * 0.92, 0.12, 1.0);
  col *= vig;

  fragColor = vec4(clamp(col, 0.0, 1.0), src.a);
}

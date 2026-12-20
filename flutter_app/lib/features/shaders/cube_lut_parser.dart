import 'dart:async';
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/foundation.dart';

class ParsedCubeLut {
  final String title;
  final int size;
  final Uint8List atlasRgba; // Atlas 2D de largeur (size * size) et hauteur size

  const ParsedCubeLut({
    required this.title,
    required this.size,
    required this.atlasRgba,
  });
}

/// Parse un fichier .cube hors du thread UI via [compute] (Isolate Dart)
/// puis l'empaquette directement en atlas RGBA prêt pour `lut_3d.frag` (Impeller).
Future<ParsedCubeLut> parseCubeLutInIsolate(String cubeContent) {
  return compute(_parseCubeSync, cubeContent);
}

ParsedCubeLut _parseCubeSync(String content) {
  String title = 'LUT Importée';
  int size = 0;
  final rgb = <double>[];

  for (final raw in content.split(RegExp(r'\r?\n'))) {
    final line = raw.trim();
    if (line.isEmpty || line.startsWith('#')) continue;
    if (line.startsWith('TITLE')) {
      title = line.replaceFirst(RegExp(r'^TITLE\s*'), '').replaceAll('"', '').trim();
      continue;
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = int.tryParse(line.split(RegExp(r'\s+')).last) ?? 0;
      continue;
    }
    if (RegExp(r'^[A-Z_]+').hasMatch(line)) continue;

    final parts = line.split(RegExp(r'\s+'));
    if (parts.length >= 3) {
      final r = double.tryParse(parts[0]);
      final g = double.tryParse(parts[1]);
      final b = double.tryParse(parts[2]);
      if (r != null && g != null && b != null) {
        rgb.addAll([r.clamp(0.0, 1.0), g.clamp(0.0, 1.0), b.clamp(0.0, 1.0)]);
      }
    }
  }

  if (size < 2 || rgb.length < size * size * size * 3) {
    throw const FormatException('Fichier .cube invalide ou incomplet.');
  }

  // Empaquetage en atlas horizontal (N*N x N) pour échantillonnage sampler2D sans branchement
  final atlasWidth = size * size;
  final atlasRgba = Uint8List(atlasWidth * size * 4);
  for (int b = 0; b < size; b++) {
    for (int g = 0; g < size; g++) {
      for (int r = 0; r < size; r++) {
        final srcIdx = (b * size * size + g * size + r) * 3;
        final dstX = b * size + r;
        final dstIdx = (g * atlasWidth + dstX) * 4;
        atlasRgba[dstIdx] = (rgb[srcIdx] * 255).round();
        atlasRgba[dstIdx + 1] = (rgb[srcIdx + 1] * 255).round();
        atlasRgba[dstIdx + 2] = (rgb[srcIdx + 2] * 255).round();
        atlasRgba[dstIdx + 3] = 255;
      }
    }
  }

  return ParsedCubeLut(title: title, size: size, atlasRgba: atlasRgba);
}

/// Convertit les octets RGBA issus de l'Isolate en [ui.Image] GPU pour Impeller.
Future<ui.Image> uploadLutAtlasToGpu(ParsedCubeLut lut) {
  final completer = Completer<ui.Image>();
  ui.decodeImageFromPixels(
    lut.atlasRgba,
    lut.size * lut.size,
    lut.size,
    ui.PixelFormat.rgba8888,
    completer.complete,
  );
  return completer.future;
}

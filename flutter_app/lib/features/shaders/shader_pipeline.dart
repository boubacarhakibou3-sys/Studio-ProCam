import 'dart:ui' as ui;
import 'package:flutter/material.dart';

/// Charge et orchestre les 5 shaders GLSL précompilés par Impeller (AOT Metal/Vulkan).
/// Aucune compilation runtime au premier frame -> zéro jank.
class ShaderPipeline {
  ui.FragmentProgram? _lutProgram;
  ui.FragmentProgram? _bokehProgram;
  ui.FragmentProgram? _peakingProgram;
  ui.FragmentProgram? _zebraProgram;
  ui.FragmentProgram? _adjustProgram;

  bool get isReady =>
      _lutProgram != null &&
      _bokehProgram != null &&
      _peakingProgram != null &&
      _zebraProgram != null &&
      _adjustProgram != null;

  Future<void> warmup() async {
    final results = await Future.wait([
      ui.FragmentProgram.fromAsset('shaders/lut_3d.frag'),
      ui.FragmentProgram.fromAsset('shaders/portrait_bokeh.frag'),
      ui.FragmentProgram.fromAsset('shaders/focus_peaking.frag'),
      ui.FragmentProgram.fromAsset('shaders/zebra_exposure.frag'),
      ui.FragmentProgram.fromAsset('shaders/color_adjust.frag'),
    ]);
    _lutProgram = results[0];
    _bokehProgram = results[1];
    _peakingProgram = results[2];
    _zebraProgram = results[3];
    _adjustProgram = results[4];
  }

  ui.FragmentShader createLutShader({
    required Size size,
    required ui.Image sourceImage,
    required ui.Image lutAtlas,
    required double lutSize,
    required double intensity,
    required double tone,
    required double warmth,
    required bool isLog,
  }) {
    final shader = _lutProgram!.fragmentShader()
      ..setFloat(0, size.width)
      ..setFloat(1, size.height)
      ..setFloat(2, lutSize)
      ..setFloat(3, intensity.clamp(0.0, 1.0))
      ..setFloat(4, tone.clamp(-1.0, 1.0))
      ..setFloat(5, warmth.clamp(-1.0, 1.0))
      ..setFloat(6, isLog ? 1.0 : 0.0)
      ..setImageSampler(0, sourceImage)
      ..setImageSampler(1, lutAtlas);
    return shader;
  }

  ui.FragmentShader createPortraitBokehShader({
    required Size size,
    required ui.Image sourceImage,
    required ui.Image depthMap,
    required Offset focusPoint,
    required double aperture,
    required int lightingMode,
    required bool hasDepthMap,
  }) {
    return _bokehProgram!.fragmentShader()
      ..setFloat(0, size.width)
      ..setFloat(1, size.height)
      ..setFloat(2, focusPoint.dx.clamp(0.0, 1.0))
      ..setFloat(3, focusPoint.dy.clamp(0.0, 1.0))
      ..setFloat(4, aperture.clamp(1.4, 16.0))
      ..setFloat(5, lightingMode.toDouble())
      ..setFloat(6, hasDepthMap ? 1.0 : 0.0)
      ..setImageSampler(0, sourceImage)
      ..setImageSampler(1, depthMap);
  }

  ui.FragmentShader createFocusPeakingShader({
    required Size size,
    required ui.Image sourceImage,
    required Color color,
    double threshold = 0.28,
    bool enabled = true,
  }) {
    return _peakingProgram!.fragmentShader()
      ..setFloat(0, size.width)
      ..setFloat(1, size.height)
      ..setFloat(2, color.r)
      ..setFloat(3, color.g)
      ..setFloat(4, color.b)
      ..setFloat(5, threshold)
      ..setFloat(6, enabled ? 1.0 : 0.0)
      ..setImageSampler(0, sourceImage);
  }

  ui.FragmentShader createZebraShader({
    required Size size,
    required ui.Image sourceImage,
    required double threshold,
    required double timeSeconds,
  }) {
    return _zebraProgram!.fragmentShader()
      ..setFloat(0, size.width)
      ..setFloat(1, size.height)
      ..setFloat(2, threshold)
      ..setFloat(3, timeSeconds)
      ..setImageSampler(0, sourceImage);
  }

  ui.FragmentShader createColorAdjustShader({
    required Size size,
    required ui.Image sourceImage,
    required List<double> normalized13Params,
  }) {
    final s = _adjustProgram!.fragmentShader()
      ..setFloat(0, size.width)
      ..setFloat(1, size.height);
    for (int i = 0; i < 13; i++) {
      s.setFloat(i + 2, normalized13Params[i]);
    }
    s.setImageSampler(0, sourceImage);
    return s;
  }
}

/// Painter isolé dans un [RepaintBoundary] pour exécuter le shader sans rebuilder le HUD.
class ShaderPreviewPainter extends CustomPainter {
  final ui.FragmentShader shader;

  const ShaderPreviewPainter({required this.shader});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..shader = shader;
    canvas.drawRect(Offset.zero & size, paint);
  }

  @override
  bool shouldRepaint(covariant ShaderPreviewPainter oldDelegate) =>
      oldDelegate.shader != shader;
}

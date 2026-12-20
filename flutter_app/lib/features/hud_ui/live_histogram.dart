import 'package:flutter/material.dart';

class LiveHistogram extends StatelessWidget {
  final List<double> rBins;
  final List<double> gBins;
  final List<double> bBins;

  const LiveHistogram({
    super.key,
    required this.rBins,
    required this.gBins,
    required this.bBins,
  });

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: Container(
        width: 112,
        height: 48,
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.55),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: Colors.white12),
        ),
        child: CustomPaint(
          painter: _HistogramPainter(rBins, gBins, bBins),
        ),
      ),
    );
  }
}

class _HistogramPainter extends CustomPainter {
  final List<double> r;
  final List<double> g;
  final List<double> b;

  _HistogramPainter(this.r, this.g, this.b);

  void _drawChannel(Canvas canvas, Size size, List<double> bins, Color color) {
    if (bins.length < 2) return;
    final path = Path()..moveTo(0, size.height);
    final stepX = size.width / (bins.length - 1);

    for (int i = 0; i < bins.length; i++) {
      final y = size.height - (bins[i].clamp(0.0, 1.0) * size.height);
      path.lineTo(i * stepX, y);
    }
    path
      ..lineTo(size.width, size.height)
      ..close();

    final paint = Paint()
      ..color = color.withValues(alpha: 0.34)
      ..blendMode = BlendMode.screen
      ..style = PaintingStyle.fill;
    canvas.drawPath(path, paint);

    final stroke = Paint()
      ..color = color.withValues(alpha: 0.88)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;
    canvas.drawPath(path, stroke);
  }

  @override
  void paint(Canvas canvas, Size size) {
    _drawChannel(canvas, size, r, Colors.redAccent);
    _drawChannel(canvas, size, g, Colors.greenAccent);
    _drawChannel(canvas, size, b, Colors.blueAccent);
  }

  @override
  bool shouldRepaint(covariant _HistogramPainter oldDelegate) =>
      oldDelegate.r != r || oldDelegate.g != g || oldDelegate.b != b;
}

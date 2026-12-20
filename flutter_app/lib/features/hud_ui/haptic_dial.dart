import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class HapticDial extends StatefulWidget {
  final double value;
  final double min;
  final double max;
  final double step;
  final Color accentColor;
  final String Function(double) labelBuilder;
  final ValueChanged<double> onChanged;

  const HapticDial({
    super.key,
    required this.value,
    required this.min,
    required this.max,
    required this.step,
    required this.accentColor,
    required this.labelBuilder,
    required this.onChanged,
  });

  @override
  State<HapticDial> createState() => _HapticDialState();
}

class _HapticDialState extends State<HapticDial> {
  late double _rawValue;
  late double _lastTickValue;

  @override
  void initState() {
    super.initState();
    _rawValue = widget.value;
    _lastTickValue = widget.value;
  }

  @override
  void didUpdateWidget(covariant HapticDial oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value && widget.value != _lastTickValue) {
      _rawValue = widget.value;
      _lastTickValue = widget.value;
    }
  }

  void _handleDragStart(DragStartDetails details) {
    _rawValue = widget.value;
    _lastTickValue = widget.value;
  }

  void _handleDrag(DragUpdateDetails details) {
    final range = widget.max - widget.min;
    if (range <= 0 || widget.step <= 0) return;

    // Sensibilité : un glissement de 240px parcourt 40% de la plage.
    // Accumulateur interne _rawValue pour éviter le blocage sur les drags lents.
    final delta = -(details.delta.dx / 240.0) * (range * 0.4);
    _rawValue = (_rawValue + delta).clamp(widget.min, widget.max);
    final snapped = ((_rawValue / widget.step).round() * widget.step)
        .clamp(widget.min, widget.max);

    if ((snapped - _lastTickValue).abs() >= 1e-6) {
      HapticFeedback.selectionClick();
      _lastTickValue = snapped;
      widget.onChanged(snapped);
    }
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onHorizontalDragStart: _handleDragStart,
      onHorizontalDragUpdate: _handleDrag,
      behavior: HitTestBehavior.opaque,
      child: Container(
        height: 58,
        margin: const EdgeInsets.symmetric(horizontal: 16),
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.72),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: Colors.white12),
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            CustomPaint(
              size: const Size(double.infinity, 44),
              painter: _DialRulerPainter(
                value: widget.value,
                min: widget.min,
                max: widget.max,
                accentColor: widget.accentColor,
              ),
            ),
            // Curseur central fixe
            Container(
              width: 2.5,
              height: 26,
              decoration: BoxDecoration(
                color: widget.accentColor,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Positioned(
              top: 2,
              child: Text(
                widget.labelBuilder(widget.value),
                style: TextStyle(
                  color: widget.accentColor,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DialRulerPainter extends CustomPainter {
  final double value;
  final double min;
  final double max;
  final Color accentColor;

  _DialRulerPainter({
    required this.value,
    required this.min,
    required this.max,
    required this.accentColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final range = max - min;
    if (range <= 0 || size.width <= 0) return;

    final centerX = size.width / 2;
    final normalized = ((value - min) / range).clamp(0.0, 1.0);
    const totalTicks = 40;
    const spacing = 14.0;
    final offset = normalized * totalTicks * spacing;

    final paint = Paint()..strokeWidth = 1.5;

    for (int i = 0; i <= totalTicks; i++) {
      final x = centerX + (i * spacing) - offset;
      if (x < 0 || x > size.width) continue;

      final isMajor = i % 5 == 0;
      final distFromCenter = (x - centerX).abs() / centerX;
      final alpha = (1.0 - distFromCenter).clamp(0.1, 1.0);

      paint.color = (isMajor ? Colors.white : Colors.white54).withValues(alpha: alpha);
      final h = isMajor ? 16.0 : 9.0;
      canvas.drawLine(
        Offset(x, size.height - 6),
        Offset(x, size.height - 6 - h),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _DialRulerPainter oldDelegate) =>
      oldDelegate.value != value ||
      oldDelegate.min != min ||
      oldDelegate.max != max ||
      oldDelegate.accentColor != accentColor;
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Molette tactile horizontale avec crans haptiques et inertie pour ISO, Shutter, Focus et Zoom.
class TactileScrubWheel extends StatefulWidget {
  final String label;
  final double value;
  final double min;
  final double max;
  final Color accentColor;
  final String Function(double) formatter;
  final ValueChanged<double> onChanged;

  const TactileScrubWheel({
    super.key,
    required this.label,
    required this.value,
    required this.min,
    required this.max,
    required this.accentColor,
    required this.formatter,
    required this.onChanged,
  });

  @override
  State<TactileScrubWheel> createState() => _TactileScrubWheelState();
}

class _TactileScrubWheelState extends State<TactileScrubWheel> {
  int _lastTick = -1;

  void _handleDelta(double dx) {
    final span = widget.max - widget.min;
    final next = (widget.value - dx * (span / 260.0)).clamp(widget.min, widget.max);
    final tick = ((next - widget.min) / span * 24).round();
    if (tick != _lastTick) {
      _lastTick = tick;
      HapticFeedback.selectionClick();
    }
    widget.onChanged(next);
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onHorizontalDragUpdate: (d) => _handleDelta(d.delta.dx),
      child: Container(
        height: 52,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
          color: const Color(0xFF121212),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.white12),
        ),
        child: Row(
          children: [
            Text(
              widget.label,
              style: const TextStyle(fontSize: 11, color: Colors.white60),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: List.generate(19, (i) {
                  final pos = widget.min + (i / 18) * (widget.max - widget.min);
                  final active = (pos - widget.value).abs() < (widget.max - widget.min) / 24;
                  return Container(
                    width: active ? 2 : 1,
                    height: i % 3 == 0 ? 18 : 10,
                    color: active ? widget.accentColor : Colors.white24,
                  );
                }),
              ),
            ),
            const SizedBox(width: 12),
            Text(
              widget.formatter(widget.value),
              style: TextStyle(
                fontFamily: 'IBMPlexMono',
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: widget.accentColor,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

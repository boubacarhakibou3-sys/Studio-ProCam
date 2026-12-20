import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../camera_engine/camera_controller.dart';
import '../camera_engine/camera_engine.dart';

/// HUD minimaliste inspiré de l'appareil photo natif iOS (accents #FFD60A).
class PhotoHud extends ConsumerWidget {
  const PhotoHud({super.key});

  static const _iosAmber = Color(0xFFFFD60A);
  static const _zoomStops = [0.5, 1.0, 2.0, 3.0, 5.0];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(proCamControllerProvider);
    final controller = ref.read(proCamControllerProvider.notifier);

    return Column(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        // Barre supérieure minimaliste
        Container(
          height: 52,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          color: Colors.black.withValues(alpha: 0.85),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'ProCam Studio',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
              Text(
                state.mode == CaptureMode.portrait
                    ? 'f/${state.aperture.toStringAsFixed(1)} · ${state.lighting.name}'
                    : '4:3 · Standard',
                style: const TextStyle(
                  fontFamily: 'IBMPlexMono',
                  fontSize: 12,
                  color: _iosAmber,
                ),
              ),
            ],
          ),
        ),

        // Sélecteur d'objectifs flottant 0.5x / 1x / 2x / 3x / 5x
        Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            decoration: BoxDecoration(
              color: Colors.black.withValues(alpha: 0.65),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: _zoomStops.map((stop) {
                final selected = (state.zoom - stop).abs() < 0.2;
                return InkWell(
                  borderRadius: BorderRadius.circular(18),
                  onTap: () => controller.setZoom(stop),
                  child: Container(
                    width: 38,
                    height: 34,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: selected ? Colors.white12 : Colors.transparent,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      stop == 0.5 ? '0.5' : '${stop.toInt()}${selected ? "x" : ""}',
                      style: TextStyle(
                        fontFamily: 'IBMPlexMono',
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: selected ? _iosAmber : Colors.white70,
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
        ),
      ],
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../camera_engine/camera_controller.dart';

/// HUD télémétrique cinéma façon Blackmagic Camera (accents #FF6B00, fond #000000 / #121212).
class CinemaVideoHud extends ConsumerWidget {
  const CinemaVideoHud({super.key});

  static const _cinemaOrange = Color(0xFFFF6B00);
  static const _surface = Color(0xFF121212);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(proCamControllerProvider);
    final controller = ref.read(proCamControllerProvider.notifier);

    return Column(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        // Barre télémétrique supérieure
        Container(
          height: 54,
          decoration: const BoxDecoration(
            color: _surface,
            border: Border(bottom: BorderSide(color: Colors.white12)),
          ),
          child: Row(
            children: [
              _HudCell(label: 'FPS', value: '${state.fps}', valueColor: _cinemaOrange),
              _HudCell(label: 'Angle', value: '${state.shutterAngle.round()}°'),
              _HudCell(
                label: state.passport.supportsManualIso ? 'ISO' : 'ISO*',
                value: '${state.iso}',
              ),
              _HudCell(
                label: 'WB',
                value: '${state.whiteBalanceKelvin.round()}K',
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      state.isRecording ? 'REC' : 'TC',
                      style: TextStyle(
                        fontSize: 10,
                        color: state.isRecording ? const Color(0xFFFF3B30) : Colors.white54,
                      ),
                    ),
                    Text(
                      state.timecode,
                      style: TextStyle(
                        fontFamily: 'IBMPlexMono',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: state.isRecording ? const Color(0xFFFF3B30) : Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        // Barre inférieure d'assistances rapides
        Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _AssistButton(
                label: 'PEAK',
                active: state.focusPeaking,
                onTap: controller.toggleFocusPeaking,
              ),
              const SizedBox(width: 8),
              _AssistButton(
                label: state.zebraThreshold > 0
                    ? 'ZEBRA ${(state.zebraThreshold * 100).round()}%'
                    : 'ZEBRA',
                active: state.zebraThreshold > 0,
                onTap: controller.cycleZebra,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _HudCell extends StatelessWidget {
  final String label;
  final String value;
  final Color valueColor;

  const _HudCell({
    required this.label,
    required this.value,
    this.valueColor = Colors.white,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: const BoxDecoration(
        border: Border(right: BorderSide(color: Colors.white10)),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 10, color: Colors.white54)),
          Text(
            value,
            style: TextStyle(
              fontFamily: 'IBMPlexMono',
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: valueColor,
            ),
          ),
        ],
      ),
    );
  }
}

class _AssistButton extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _AssistButton({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(8),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: active ? const Color(0xFFFF6B00) : Colors.black87,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: Colors.white12),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontFamily: 'IBMPlexMono',
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: active ? Colors.black : Colors.white,
          ),
        ),
      ),
    );
  }
}

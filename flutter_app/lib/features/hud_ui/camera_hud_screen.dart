import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../camera_engine/camera_hud_state.dart';
import 'haptic_dial.dart';
import 'live_histogram.dart';

class CameraHudScreen extends StatefulWidget {
  const CameraHudScreen({super.key});

  @override
  State<CameraHudScreen> createState() => _CameraHudScreenState();
}

class _CameraHudScreenState extends State<CameraHudScreen> {
  final CameraHudState _state = CameraHudState();

  static const Color _iosYellow = Color(0xFFFFD60A);
  static const Color _cineOrange = Color(0xFFFF6B00);
  static const List<int> _fpsSteps = [24, 25, 30, 60, 120];

  // Données de démonstration pour l'histogramme (à remplacer par le flux Isolate/FFI)
  final List<double> _demoR = [0.1, 0.25, 0.5, 0.72, 0.6, 0.4, 0.28, 0.15];
  final List<double> _demoG = [0.08, 0.3, 0.58, 0.85, 0.68, 0.42, 0.2, 0.1];
  final List<double> _demoB = [0.2, 0.45, 0.65, 0.5, 0.35, 0.22, 0.14, 0.08];

  @override
  void dispose() {
    _state.dispose();
    super.dispose();
  }

  Color get _accent =>
      _state.mode == CaptureMode.videoPro ? _cineOrange : _iosYellow;

  void _cycleFps() {
    final idx = _fpsSteps.indexOf(_state.fps);
    final next = _fpsSteps[(idx + 1) % _fpsSteps.length];
    _state.setFps(next);
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _state,
      builder: (context, _) {
        final isVideo = _state.mode == CaptureMode.videoPro;

        return Scaffold(
          backgroundColor: Colors.black,
          body: SafeArea(
            child: Stack(
              children: [
                // 1. Zone de prévisualisation caméra (remplacer par Texture/ShaderPipeline)
                Positioned.fill(
                  child: Container(
                    decoration: const BoxDecoration(
                      gradient: RadialGradient(
                        center: Alignment(0, -0.1),
                        radius: 0.9,
                        colors: [Color(0xFF1F242D), Color(0xFF0A0A0A)],
                      ),
                    ),
                    child: _state.showGrid ? _buildRuleOfThirds() : null,
                  ),
                ),

                // 2. Barre supérieure (HUD Blackmagic ou Épuré iOS)
                Positioned(
                  top: 8,
                  left: 12,
                  right: 12,
                  child: isVideo ? _buildBlackmagicTopBar() : _buildIosTopBar(),
                ),

                // 3. Histogramme RGB (coin supérieur droit en Vidéo Pro)
                if (isVideo && _state.showHistogram)
                  Positioned(
                    top: 64,
                    right: 12,
                    child: LiveHistogram(
                      rBins: _demoR,
                      gBins: _demoG,
                      bBins: _demoB,
                    ),
                  ),

                // 4. Contrôles du bas (Molettes + Objectifs + Modes + Déclencheur)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 12,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_state.activeWheel != ActiveWheel.none) ...[
                        _buildActiveDial(),
                        const SizedBox(height: 10),
                      ],
                      _buildZoomSelector(),
                      const SizedBox(height: 12),
                      _buildModeSwitcher(),
                      const SizedBox(height: 16),
                      _buildBottomActionRow(),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildRuleOfThirds() {
    return IgnorePointer(
      child: CustomPaint(painter: _GridPainter()),
    );
  }

  Widget _buildIosTopBar() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        IconButton(
          onPressed: _state.toggleGrid,
          icon: Icon(
            Icons.grid_3x3,
            color: _state.showGrid ? _iosYellow : Colors.white70,
          ),
        ),
        if (_state.mode == CaptureMode.portrait)
          GestureDetector(
            onTap: () => _state.setActiveWheel(ActiveWheel.aperture),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.black54,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: _state.activeWheel == ActiveWheel.aperture
                      ? _iosYellow
                      : Colors.white24,
                ),
              ),
              child: Text(
                'f/${_state.aperture.toStringAsFixed(1)}',
                style: TextStyle(
                  color: _state.activeWheel == ActiveWheel.aperture
                      ? _iosYellow
                      : Colors.white,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        IconButton(
          onPressed: () {},
          icon: const Icon(Icons.flash_auto, color: Colors.white),
        ),
      ],
    );
  }

  Widget _buildBlackmagicTopBar() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.75),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: Colors.white12),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          _TelemetryChip(
            label: 'FPS',
            value: '${_state.fps}',
            active: false,
            onTap: _cycleFps,
          ),
          _TelemetryChip(
            label: 'SHUTTER',
            value: '${_state.shutterAngle.round()}°',
            active: _state.activeWheel == ActiveWheel.shutter,
            onTap: () => _state.setActiveWheel(ActiveWheel.shutter),
          ),
          _TelemetryChip(
            label: 'ISO',
            value: '${_state.iso}',
            active: _state.activeWheel == ActiveWheel.iso,
            onTap: () => _state.setActiveWheel(ActiveWheel.iso),
          ),
          _TelemetryChip(
            label: 'WB',
            value: '${_state.kelvin}K',
            active: _state.activeWheel == ActiveWheel.kelvin,
            onTap: () => _state.setActiveWheel(ActiveWheel.kelvin),
          ),
          _TelemetryChip(
            label: 'FOCUS',
            value: '${(_state.focusDistance * 100).round()}%',
            active: _state.activeWheel == ActiveWheel.focus,
            onTap: () => _state.setActiveWheel(ActiveWheel.focus),
          ),
          Text(
            _state.formattedTimecode,
            style: TextStyle(
              color: _state.isRecording ? Colors.redAccent : Colors.white,
              fontSize: 11,
              fontWeight: FontWeight.w700,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActiveDial() {
    switch (_state.activeWheel) {
      case ActiveWheel.iso:
        return HapticDial(
          value: _state.iso.toDouble(),
          min: 50,
          max: 6400,
          step: 50,
          accentColor: _cineOrange,
          labelBuilder: (v) => 'ISO ${v.round()}',
          onChanged: (v) => _state.setIso(v.round()),
        );
      case ActiveWheel.shutter:
        return HapticDial(
          value: _state.shutterAngle,
          min: 45,
          max: 360,
          step: 15,
          accentColor: _cineOrange,
          labelBuilder: (v) => 'ANGLE ${v.round()}°',
          onChanged: _state.setShutterAngle,
        );
      case ActiveWheel.kelvin:
        return HapticDial(
          value: _state.kelvin.toDouble(),
          min: 2500,
          max: 10000,
          step: 100,
          accentColor: _cineOrange,
          labelBuilder: (v) => 'WB ${v.round()}K',
          onChanged: (v) => _state.setKelvin(v.round()),
        );
      case ActiveWheel.focus:
        return HapticDial(
          value: _state.focusDistance,
          min: 0.0,
          max: 1.0,
          step: 0.02,
          accentColor: _cineOrange,
          labelBuilder: (v) => 'FOCUS ${(v * 100).round()}%',
          onChanged: _state.setFocus,
        );
      case ActiveWheel.aperture:
        return HapticDial(
          value: _state.aperture,
          min: 1.4,
          max: 16.0,
          step: 0.2,
          accentColor: _iosYellow,
          labelBuilder: (v) => 'f/${v.toStringAsFixed(1)}',
          onChanged: _state.setAperture,
        );
      case ActiveWheel.none:
        return const SizedBox.shrink();
    }
  }

  Widget _buildZoomSelector() {
    const lenses = [0.5, 1.0, 2.0, 3.0, 5.0];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.black54,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: lenses.map((lens) {
          final isSelected = (_state.zoom - lens).abs() < 0.1;
          return GestureDetector(
            onTap: () {
              HapticFeedback.lightImpact();
              _state.setZoom(lens);
            },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              width: 34,
              height: 34,
              alignment: Alignment.center,
              margin: const EdgeInsets.symmetric(horizontal: 2),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: isSelected ? Colors.white12 : Colors.transparent,
              ),
              child: Text(
                lens == 0.5 ? '.5' : '${lens.toInt()}x',
                style: TextStyle(
                  color: isSelected ? _accent : Colors.white70,
                  fontSize: 12,
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildModeSwitcher() {
    final modes = [
      (CaptureMode.portrait, 'PORTRAIT'),
      (CaptureMode.photo, 'PHOTO'),
      (CaptureMode.videoPro, 'VIDÉO PRO'),
    ];
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: modes.map((entry) {
        final selected = _state.mode == entry.$1;
        return GestureDetector(
          onTap: () {
            HapticFeedback.selectionClick();
            _state.setMode(entry.$1);
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
            child: Text(
              entry.$2,
              style: TextStyle(
                color: selected ? _accent : Colors.white54,
                fontSize: 13,
                letterSpacing: 1.1,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildBottomActionRow() {
    final isVideo = _state.mode == CaptureMode.videoPro;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 32),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          // Miniature galerie
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: const Color(0xFF1A1A1A),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.white24),
            ),
            child: const Icon(Icons.photo_library_outlined, color: Colors.white70),
          ),

          // Déclencheur (Photo ou Rec Vidéo)
          GestureDetector(
            onTap: () {
              HapticFeedback.mediumImpact();
              if (isVideo) _state.toggleRecording();
            },
            child: Container(
              width: 74,
              height: 74,
              padding: const EdgeInsets.all(5),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white, width: 3.5),
              ),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                decoration: BoxDecoration(
                  color: isVideo ? Colors.redAccent : Colors.white,
                  borderRadius: BorderRadius.circular(
                    isVideo && _state.isRecording ? 8 : 40,
                  ),
                ),
                margin: EdgeInsets.all(isVideo && _state.isRecording ? 12 : 0),
              ),
            ),
          ),

          // Toggle Peaking / Zebra en vidéo ou Switch caméra en photo
          isVideo
              ? Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      tooltip: 'Zebras',
                      onPressed: _state.toggleZebras,
                      icon: Icon(
                        Icons.waves,
                        color: _state.showZebras ? _cineOrange : Colors.white70,
                        size: 24,
                      ),
                    ),
                    IconButton(
                      tooltip: 'Focus Peaking',
                      onPressed: _state.togglePeaking,
                      icon: Icon(
                        Icons.center_focus_strong,
                        color: _state.showPeaking ? _cineOrange : Colors.white70,
                        size: 26,
                      ),
                    ),
                  ],
                )
              : IconButton(
                  onPressed: () {},
                  icon: const Icon(
                    Icons.cameraswitch_outlined,
                    color: Colors.white,
                    size: 28,
                  ),
                ),
        ],
      ),
    );
  }
}

class _TelemetryChip extends StatelessWidget {
  final String label;
  final String value;
  final bool active;
  final VoidCallback onTap;

  const _TelemetryChip({
    required this.label,
    required this.value,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () {
        HapticFeedback.selectionClick();
        onTap();
      },
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: const TextStyle(color: Colors.white54, fontSize: 9),
          ),
          Text(
            value,
            style: TextStyle(
              color: active ? const Color(0xFFFF6B00) : Colors.white,
              fontSize: 11,
              fontWeight: FontWeight.w700,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}

class _GridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = Colors.white.withValues(alpha: 0.18)
      ..strokeWidth = 0.8;
    canvas.drawLine(Offset(size.width / 3, 0), Offset(size.width / 3, size.height), p);
    canvas.drawLine(Offset(2 * size.width / 3, 0), Offset(2 * size.width / 3, size.height), p);
    canvas.drawLine(Offset(0, size.height / 3), Offset(size.width, size.height / 3), p);
    canvas.drawLine(Offset(0, 2 * size.height / 3), Offset(size.width, 2 * size.height / 3), p);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

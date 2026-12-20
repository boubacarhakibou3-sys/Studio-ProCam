import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../native_bridge/native_camera_bridge.dart';
import 'camera_engine.dart';
import 'capability_passport.dart';

@immutable
class ProCamState {
  final CapabilityPassport passport;
  final CaptureMode mode;
  final double zoom;
  final int fps;
  final double shutterAngle; // 11.2° -> 360°
  final int iso;
  final double whiteBalanceKelvin;
  final double tint;
  final double manualFocus; // 0..1
  final bool focusPeaking;
  final double zebraThreshold; // 0, 0.70, 0.90, 1.00
  final double aperture; // f/1.4 -> f/16
  final StudioLighting lighting;
  final double styleTone;
  final double styleWarmth;
  final ColorSpaceProfile colorSpace;
  final VideoCodec codec;
  final bool isRecording;
  final Duration elapsedRecording;
  final bool aeAfLocked;
  final double exposureEv;
  final int? gpuTextureId;

  const ProCamState({
    this.passport = CapabilityPassport.fallback,
    this.mode = CaptureMode.photo,
    this.zoom = 1.0,
    this.fps = 24,
    this.shutterAngle = 180.0,
    this.iso = 400,
    this.whiteBalanceKelvin = 5200.0,
    this.tint = 0.0,
    this.manualFocus = 0.55,
    this.focusPeaking = false,
    this.zebraThreshold = 0.0,
    this.aperture = 2.0,
    this.lighting = StudioLighting.naturel,
    this.styleTone = 0.0,
    this.styleWarmth = 0.0,
    this.colorSpace = ColorSpaceProfile.rec709,
    this.codec = VideoCodec.hevc,
    this.isRecording = false,
    this.elapsedRecording = Duration.zero,
    this.aeAfLocked = false,
    this.exposureEv = 0.0,
    this.gpuTextureId,
  });

  /// Conversion exacte Angle d'obturation -> Durée d'exposition en microsecondes.
  Duration get exposureDuration {
    final denominator = (360.0 * fps) / shutterAngle.clamp(1.0, 360.0);
    return Duration(microseconds: (1e6 / denominator).round());
  }

  /// Formatage Timecode cinéma HH:MM:SS:FF.
  String get timecode {
    final hrs = elapsedRecording.inHours.toString().padLeft(2, '0');
    final mins = (elapsedRecording.inMinutes % 60).toString().padLeft(2, '0');
    final secs = (elapsedRecording.inSeconds % 60).toString().padLeft(2, '0');
    final frames = (((elapsedRecording.inMilliseconds % 1000) / 1000.0) * fps)
        .floor()
        .clamp(0, fps - 1)
        .toString()
        .padLeft(2, '0');
    return '$hrs:$mins:$secs:$frames';
  }

  ProCamState copyWith({
    CapabilityPassport? passport,
    CaptureMode? mode,
    double? zoom,
    int? fps,
    double? shutterAngle,
    int? iso,
    double? whiteBalanceKelvin,
    double? tint,
    double? manualFocus,
    bool? focusPeaking,
    double? zebraThreshold,
    double? aperture,
    StudioLighting? lighting,
    double? styleTone,
    double? styleWarmth,
    ColorSpaceProfile? colorSpace,
    VideoCodec? codec,
    bool? isRecording,
    Duration? elapsedRecording,
    bool? aeAfLocked,
    double? exposureEv,
    int? gpuTextureId,
  }) {
    return ProCamState(
      passport: passport ?? this.passport,
      mode: mode ?? this.mode,
      zoom: zoom ?? this.zoom,
      fps: fps ?? this.fps,
      shutterAngle: shutterAngle ?? this.shutterAngle,
      iso: iso ?? this.iso,
      whiteBalanceKelvin: whiteBalanceKelvin ?? this.whiteBalanceKelvin,
      tint: tint ?? this.tint,
      manualFocus: manualFocus ?? this.manualFocus,
      focusPeaking: focusPeaking ?? this.focusPeaking,
      zebraThreshold: zebraThreshold ?? this.zebraThreshold,
      aperture: aperture ?? this.aperture,
      lighting: lighting ?? this.lighting,
      styleTone: styleTone ?? this.styleTone,
      styleWarmth: styleWarmth ?? this.styleWarmth,
      colorSpace: colorSpace ?? this.colorSpace,
      codec: codec ?? this.codec,
      isRecording: isRecording ?? this.isRecording,
      elapsedRecording: elapsedRecording ?? this.elapsedRecording,
      aeAfLocked: aeAfLocked ?? this.aeAfLocked,
      exposureEv: exposureEv ?? this.exposureEv,
      gpuTextureId: gpuTextureId ?? this.gpuTextureId,
    );
  }
}

final cameraEngineProvider = Provider<CameraEngine>((ref) {
  final bridge = NativeCameraBridge();
  ref.onDispose(() => bridge.dispose());
  return bridge;
});

final proCamControllerProvider =
    StateNotifierProvider<ProCamController, ProCamState>((ref) {
  final engine = ref.watch(cameraEngineProvider);
  return ProCamController(engine);
});

class ProCamController extends StateNotifier<ProCamState> {
  final CameraEngine _engine;
  Timer? _timecodeTimer;

  ProCamController(this._engine) : super(const ProCamState());

  Future<void> boot({bool front = false}) async {
    final passport = await _engine.initialize(useFrontCamera: front);
    final textureId = await _engine.attachGpuPreviewTexture();
    state = state.copyWith(passport: passport, gpuTextureId: textureId);
  }

  void setMode(CaptureMode mode) {
    state = state.copyWith(mode: mode);
  }

  Future<void> setZoom(double factor) async {
    final clamped = factor.clamp(0.5, 5.0);
    state = state.copyWith(zoom: clamped);
    await _engine.setZoom(clamped);
  }

  Future<void> setIso(int iso) async {
    final safeIso = iso.clamp(state.passport.minIso, state.passport.maxIso);
    state = state.copyWith(iso: safeIso);
    if (state.passport.supportsManualIso) {
      await _engine.setManualIsoAndShutter(
        iso: safeIso,
        exposureDuration: state.exposureDuration,
      );
    }
  }

  Future<void> setShutterAngle(double angle) async {
    final safeAngle = angle.clamp(11.2, 360.0);
    state = state.copyWith(shutterAngle: safeAngle);
    if (state.passport.supportsManualShutter) {
      await _engine.setManualIsoAndShutter(
        iso: state.iso,
        exposureDuration: state.exposureDuration,
      );
    }
  }

  Future<void> setWhiteBalance(double kelvin, double tint) async {
    state = state.copyWith(whiteBalanceKelvin: kelvin, tint: tint);
    if (state.passport.supportsManualWhiteBalance) {
      await _engine.setWhiteBalanceKelvin(kelvin: kelvin, tint: tint);
    }
  }

  Future<void> setManualFocus(double position) async {
    final clamped = position.clamp(0.0, 1.0);
    state = state.copyWith(manualFocus: clamped);
    if (state.passport.supportsManualFocus) {
      await _engine.setManualFocus(clamped);
    }
  }

  void toggleFocusPeaking() {
    state = state.copyWith(focusPeaking: !state.focusPeaking);
  }

  void cycleZebra() {
    final next = state.zebraThreshold == 0.0
        ? 0.70
        : state.zebraThreshold == 0.70
            ? 0.90
            : state.zebraThreshold == 0.90
                ? 1.00
                : 0.0;
    state = state.copyWith(zebraThreshold: next);
  }

  Future<void> toggleRecording(String outputPath) async {
    if (state.isRecording) {
      _timecodeTimer?.cancel();
      await _engine.stopVideoRecording();
      state = state.copyWith(isRecording: false);
      return;
    }

    state = state.copyWith(isRecording: true, elapsedRecording: Duration.zero);
    await _engine.startVideoRecording(outputPath: outputPath);
    final startedAt = DateTime.now();
    _timecodeTimer = Timer.periodic(const Duration(milliseconds: 40), (_) {
      state = state.copyWith(elapsedRecording: DateTime.now().difference(startedAt));
    });
  }

  @override
  void dispose() {
    _timecodeTimer?.cancel();
    super.dispose();
  }
}

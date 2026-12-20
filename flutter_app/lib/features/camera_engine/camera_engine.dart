import 'capability_passport.dart';

enum CaptureMode { photo, portrait, panorama, rafale, video }

enum StudioLighting { naturel, studio, contour, scene }

enum ColorSpaceProfile { rec709, rec2020, log }

enum VideoCodec { h264, hevc, proRes422 }

/// Abstraction de contrôle caméra indépendant de la plateforme.
/// Permet d'exécuter les mêmes commandes vers AVFoundation (iOS), Camera2 (Android)
/// ou un moteur de test/simulation hors ligne.
abstract class CameraEngine {
  Future<CapabilityPassport> initialize({required bool useFrontCamera});

  Future<int?> attachGpuPreviewTexture();

  Future<void> setZoom(double factor);

  Future<void> setFocusAndExposurePoint({
    required double x,
    required double y,
    required bool locked,
  });

  Future<void> setExposureBias(double ev);

  Future<void> setManualIsoAndShutter({
    required int iso,
    required Duration exposureDuration,
  });

  Future<void> setManualFocus(double normalizedPosition);

  Future<void> setWhiteBalanceKelvin({
    required double kelvin,
    required double tint,
  });

  Future<void> setCaptureFormat({
    required int fps,
    required int width,
    required int height,
    required VideoCodec codec,
    required ColorSpaceProfile colorSpace,
  });

  Future<String> capturePhoto({bool raw = false});

  Future<void> startVideoRecording({required String outputPath});

  Future<String> stopVideoRecording();

  Future<void> dispose();
}

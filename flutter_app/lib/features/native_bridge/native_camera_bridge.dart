import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import '../camera_engine/camera_engine.dart';
import '../camera_engine/capability_passport.dart';

/// Implémentation de [CameraEngine] adossée à un MethodChannel (remplaçable par Pigeon/FFI).
/// Propage chaque contrôle manuel vers Swift (AVCaptureDevice) ou Kotlin (Camera2),
/// avec journalisation sécurisée et bascule shader si le capteur refuse un paramètre.
class NativeCameraBridge implements CameraEngine {
  static const MethodChannel _channel = MethodChannel('com.procam.studio/camera');

  @override
  Future<CapabilityPassport> initialize({required bool useFrontCamera}) async {
    try {
      final result = await _channel.invokeMapMethod<dynamic, dynamic>(
        'initialize',
        {'useFrontCamera': useFrontCamera},
      );
      if (result == null) return CapabilityPassport.fallback;
      return CapabilityPassport.fromMap(result);
    } on PlatformException catch (e) {
      debugPrint('NativeCameraBridge.initialize fallback: ${e.message}');
      return CapabilityPassport.fallback;
    }
  }

  @override
  Future<int?> attachGpuPreviewTexture() =>
      _channel.invokeMethod<int>('attachGpuPreviewTexture');

  @override
  Future<void> setZoom(double factor) =>
      _channel.invokeMethod('setZoom', {'factor': factor.clamp(0.5, 5.0)});

  @override
  Future<void> setFocusAndExposurePoint({
    required double x,
    required double y,
    required bool locked,
  }) =>
      _channel.invokeMethod('setFocusAndExposurePoint', {
        'x': x.clamp(0.0, 1.0),
        'y': y.clamp(0.0, 1.0),
        'locked': locked,
      });

  @override
  Future<void> setExposureBias(double ev) =>
      _channel.invokeMethod('setExposureBias', {'ev': ev.clamp(-2.0, 2.0)});

  @override
  Future<void> setManualIsoAndShutter({
    required int iso,
    required Duration exposureDuration,
  }) =>
      _channel.invokeMethod('setManualIsoAndShutter', {
        'iso': iso,
        'exposureTimeNs': exposureDuration.inMicroseconds * 1000,
      });

  @override
  Future<void> setManualFocus(double normalizedPosition) =>
      _channel.invokeMethod('setManualFocus', {
        'lensPosition': normalizedPosition.clamp(0.0, 1.0),
      });

  @override
  Future<void> setWhiteBalanceKelvin({
    required double kelvin,
    required double tint,
  }) =>
      _channel.invokeMethod('setWhiteBalanceKelvin', {
        'kelvin': kelvin.clamp(2500.0, 10000.0),
        'tint': tint.clamp(-50.0, 50.0),
      });

  @override
  Future<void> setCaptureFormat({
    required int fps,
    required int width,
    required int height,
    required VideoCodec codec,
    required ColorSpaceProfile colorSpace,
  }) =>
      _channel.invokeMethod('setCaptureFormat', {
        'fps': fps,
        'width': width,
        'height': height,
        'codec': codec.name,
        'colorSpace': colorSpace.name,
      });

  @override
  Future<String> capturePhoto({bool raw = false}) async {
    final path = await _channel.invokeMethod<String>('capturePhoto', {'raw': raw});
    return path ?? '';
  }

  @override
  Future<void> startVideoRecording({required String outputPath}) =>
      _channel.invokeMethod('startVideoRecording', {'outputPath': outputPath});

  @override
  Future<String> stopVideoRecording() async {
    final path = await _channel.invokeMethod<String>('stopVideoRecording');
    return path ?? '';
  }

  @override
  Future<void> dispose() => _channel.invokeMethod('dispose');
}

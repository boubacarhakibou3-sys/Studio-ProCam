import 'package:flutter/foundation.dart';

/// Passeport de capacités matérielles réellement supportées par le capteur actif.
/// Permet d'exposer les contrôles matériels ou d'activer automatiquement
/// un fallback shader/logiciel quand un capteur Android/iOS verrouille une valeur.
@immutable
class CapabilityPassport {
  final String sensorId;
  final String platform;
  final bool supportsManualIso;
  final int minIso;
  final int maxIso;
  final bool supportsManualShutter;
  final int minExposureTimeNs;
  final int maxExposureTimeNs;
  final bool supportsManualFocus;
  final double minFocusDistanceDiopters;
  final bool supportsManualWhiteBalance;
  final bool supportsDepthMap;
  final bool supportsProRes;
  final bool supportsAppleLogOrFlatLog;
  final List<int> supportedFps;
  final List<String> supportedCodecs;
  final bool impellerEnabled;

  const CapabilityPassport({
    required this.sensorId,
    required this.platform,
    required this.supportsManualIso,
    required this.minIso,
    required this.maxIso,
    required this.supportsManualShutter,
    required this.minExposureTimeNs,
    required this.maxExposureTimeNs,
    required this.supportsManualFocus,
    required this.minFocusDistanceDiopters,
    required this.supportsManualWhiteBalance,
    required this.supportsDepthMap,
    required this.supportsProRes,
    required this.supportsAppleLogOrFlatLog,
    required this.supportedFps,
    required this.supportedCodecs,
    this.impellerEnabled = true,
  });

  factory CapabilityPassport.fromMap(Map<dynamic, dynamic> map) {
    return CapabilityPassport(
      sensorId: map['sensorId'] as String? ?? 'default',
      platform: map['platform'] as String? ?? 'unknown',
      supportsManualIso: map['supportsManualIso'] as bool? ?? false,
      minIso: map['minIso'] as int? ?? 50,
      maxIso: map['maxIso'] as int? ?? 3200,
      supportsManualShutter: map['supportsManualShutter'] as bool? ?? false,
      minExposureTimeNs: map['minExposureTimeNs'] as int? ?? 100000,
      maxExposureTimeNs: map['maxExposureTimeNs'] as int? ?? 100000000,
      supportsManualFocus: map['supportsManualFocus'] as bool? ?? false,
      minFocusDistanceDiopters: (map['minFocusDistanceDiopters'] as num?)?.toDouble() ?? 0.0,
      supportsManualWhiteBalance: map['supportsManualWhiteBalance'] as bool? ?? false,
      supportsDepthMap: map['supportsDepthMap'] as bool? ?? false,
      supportsProRes: map['supportsProRes'] as bool? ?? false,
      supportsAppleLogOrFlatLog: map['supportsAppleLogOrFlatLog'] as bool? ?? false,
      supportedFps: (map['supportedFps'] as List?)?.cast<int>() ?? const [24, 30, 60],
      supportedCodecs: (map['supportedCodecs'] as List?)?.cast<String>() ?? const ['H.264', 'HEVC'],
      impellerEnabled: map['impellerEnabled'] as bool? ?? true,
    );
  }

  /// Passeport de repli utilisé lorsque le matériel bloque l'accès bas niveau
  /// (caméra Legacy Android ou simulateur).
  static const CapabilityPassport fallback = CapabilityPassport(
    sensorId: 'shader-fallback',
    platform: 'software',
    supportsManualIso: false,
    minIso: 100,
    maxIso: 3200,
    supportsManualShutter: false,
    minExposureTimeNs: 250000,
    maxExposureTimeNs: 41666666,
    supportsManualFocus: false,
    minFocusDistanceDiopters: 0.0,
    supportsManualWhiteBalance: false,
    supportsDepthMap: false,
    supportsProRes: false,
    supportsAppleLogOrFlatLog: true,
    supportedFps: [24, 25, 30, 60],
    supportedCodecs: ['H.264', 'HEVC'],
    impellerEnabled: true,
  );
}

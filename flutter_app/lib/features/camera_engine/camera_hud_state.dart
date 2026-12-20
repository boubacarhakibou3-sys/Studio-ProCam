import 'dart:async';
import 'package:flutter/foundation.dart';

enum CaptureMode { photo, portrait, videoPro }

enum ActiveWheel { none, iso, shutter, focus, kelvin, aperture }

class CameraHudState extends ChangeNotifier {
  CaptureMode mode = CaptureMode.photo;
  ActiveWheel activeWheel = ActiveWheel.none;

  // Paramètres communs & optiques
  double zoom = 1.0; // 0.5, 1.0, 2.0, 3.0, 5.0
  double aperture = 2.8; // Mode Portrait f/1.4 à f/16
  double exposureBias = 0.0; // -2.0 à +2.0 EV

  // Paramètres Vidéo Pro (Blackmagic)
  int fps = 24;
  int iso = 400;
  double shutterAngle = 180.0; // degrés (ex: 180° = 1/(2*fps))
  int kelvin = 5600;
  double focusDistance = 0.45; // 0.0 (macro) à 1.0 (infini)

  // Aides visuelles
  bool showPeaking = false;
  bool showZebras = false;
  bool showGrid = true;
  bool showHistogram = true;
  bool isRecording = false;

  // Timecode
  Duration elapsed = Duration.zero;
  Timer? _timer;

  void setMode(CaptureMode newMode) {
    if (mode == newMode) return;
    mode = newMode;
    activeWheel = ActiveWheel.none;
    notifyListeners();
  }

  void setActiveWheel(ActiveWheel wheel) {
    activeWheel = activeWheel == wheel ? ActiveWheel.none : wheel;
    notifyListeners();
  }

  void setZoom(double v) {
    zoom = v.clamp(0.5, 5.0);
    notifyListeners();
  }

  void setExposureBias(double v) {
    exposureBias = v.clamp(-2.0, 2.0);
    notifyListeners();
  }

  void setFps(int v) {
    const allowed = [24, 25, 30, 60, 120];
    if (!allowed.contains(v)) return;
    fps = v;
    notifyListeners();
  }

  void setIso(int v) {
    iso = v.clamp(50, 6400);
    notifyListeners();
  }

  void setShutterAngle(double v) {
    shutterAngle = v.clamp(45.0, 360.0);
    notifyListeners();
  }

  void setKelvin(int v) {
    kelvin = v.clamp(2500, 10000);
    notifyListeners();
  }

  void setFocus(double v) {
    focusDistance = v.clamp(0.0, 1.0);
    notifyListeners();
  }

  void setAperture(double v) {
    aperture = v.clamp(1.4, 16.0);
    notifyListeners();
  }

  void togglePeaking() {
    showPeaking = !showPeaking;
    notifyListeners();
  }

  void toggleZebras() {
    showZebras = !showZebras;
    notifyListeners();
  }

  void toggleGrid() {
    showGrid = !showGrid;
    notifyListeners();
  }

  void toggleHistogram() {
    showHistogram = !showHistogram;
    notifyListeners();
  }

  void toggleRecording() {
    isRecording = !isRecording;
    _timer?.cancel();
    _timer = null;

    if (isRecording) {
      elapsed = Duration.zero;
      _timer = Timer.periodic(const Duration(milliseconds: 100), (_) {
        elapsed += const Duration(milliseconds: 100);
        notifyListeners();
      });
    }
    notifyListeners();
  }

  String get formattedTimecode {
    final h = elapsed.inHours.toString().padLeft(2, '0');
    final m = (elapsed.inMinutes % 60).toString().padLeft(2, '0');
    final s = (elapsed.inSeconds % 60).toString().padLeft(2, '0');
    final f = (((elapsed.inMilliseconds % 1000) / 1000) * fps)
        .floor()
        .clamp(0, fps - 1)
        .toString()
        .padLeft(2, '0');
    return '$h:$m:$s:$f';
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }
}

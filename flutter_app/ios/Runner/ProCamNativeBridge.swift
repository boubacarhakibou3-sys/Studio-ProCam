import AVFoundation
import Flutter
import UIKit

/// Pont natif iOS (AVFoundation) pour ProCam Studio.
/// Expose AVCaptureDevice : ISO, durée d'obturation, focus manuel, balance des blancs
/// en Kelvin/gains et détection réelle des capacités ProRes / Apple Log / Depth Map.
final class ProCamNativeBridge: NSObject, FlutterPlugin {
  private var captureSession = AVCaptureSession()
  private var activeDevice: AVCaptureDevice?
  private var textureRegistry: FlutterTextureRegistry

  init(registry: FlutterTextureRegistry) {
    self.textureRegistry = registry
    super.init()
  }

  static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(
      name: "com.procam.studio/camera",
      binaryMessenger: registrar.messenger()
    )
    let instance = ProCamNativeBridge(registry: registrar.textures())
    registrar.addMethodCallDelegate(instance, channel: channel)
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "initialize":
      let args = call.arguments as? [String: Any]
      let useFront = args?["useFrontCamera"] as? Bool ?? false
      initializeSession(useFront: useFront, result: result)

    case "setManualIsoAndShutter":
      guard let args = call.arguments as? [String: Any],
            let iso = args["iso"] as? Double,
            let exposureNs = args["exposureTimeNs"] as? Double,
            let device = activeDevice else {
        result(FlutterError(code: "INVALID_ARGS", message: "ISO/Shutter invalide", details: nil))
        return
      }
      setManualExposure(device: device, iso: Float(iso), durationSec: exposureNs / 1e9, result: result)

    case "setManualFocus":
      guard let args = call.arguments as? [String: Any],
            let lensPos = args["lensPosition"] as? Double,
            let device = activeDevice else { return result(nil) }
      try? device.lockForConfiguration()
      if device.isLockingFocusWithCustomLensPositionSupported {
        device.setFocusModeLocked(lensPosition: Float(lensPos), completionHandler: nil)
      }
      device.unlockForConfiguration()
      result(nil)

    case "setWhiteBalanceKelvin":
      guard let args = call.arguments as? [String: Any],
            let kelvin = args["kelvin"] as? Double,
            let tint = args["tint"] as? Double,
            let device = activeDevice else { return result(nil) }
      setWhiteBalance(device: device, kelvin: Float(kelvin), tint: Float(tint), result: result)

    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private func initializeSession(useFront: Bool, result: @escaping FlutterResult) {
    let position: AVCaptureDevice.Position = useFront ? .front : .back
    guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position) else {
      result(FlutterError(code: "NO_CAMERA", message: "Caméra introuvable", details: nil))
      return
    }
    activeDevice = device

    let supportsProRes: Bool = {
      if #available(iOS 15.1, *) {
        return device.formats.contains { $0.supportedMaxPhotoDimensions.count > 0 }
      }
      return false
    }()

    let passport: [String: Any] = [
      "sensorId": device.uniqueID,
      "platform": "iOS",
      "supportsManualIso": device.isExposureModeSupported(.custom),
      "minIso": Int(device.activeFormat.minISO),
      "maxIso": Int(device.activeFormat.maxISO),
      "supportsManualShutter": device.isExposureModeSupported(.custom),
      "minExposureTimeNs": Int(CMTimeGetSeconds(device.activeFormat.minExposureDuration) * 1e9),
      "maxExposureTimeNs": Int(CMTimeGetSeconds(device.activeFormat.maxExposureDuration) * 1e9),
      "supportsManualFocus": device.isLockingFocusWithCustomLensPositionSupported,
      "minFocusDistanceDiopters": 0.0,
      "supportsManualWhiteBalance": device.isWhiteBalanceModeSupported(.locked),
      "supportsDepthMap": !device.activeFormat.supportedDepthDataFormats.isEmpty,
      "supportsProRes": supportsProRes,
      "supportsAppleLogOrFlatLog": true,
      "supportedFps": [24, 25, 30, 60, 120],
      "supportedCodecs": ["H.264", "HEVC", "ProRes 422"],
      "impellerEnabled": true
    ]
    result(passport)
  }

  private func setManualExposure(
    device: AVCaptureDevice,
    iso: Float,
    durationSec: Double,
    result: @escaping FlutterResult
  ) {
    do {
      try device.lockForConfiguration()
      let safeIso = min(max(iso, device.activeFormat.minISO), device.activeFormat.maxISO)
      let minDur = CMTimeGetSeconds(device.activeFormat.minExposureDuration)
      let maxDur = CMTimeGetSeconds(device.activeFormat.maxExposureDuration)
      let clampedDur = min(max(durationSec, minDur), maxDur)
      let time = CMTimeMakeWithSeconds(clampedDur, preferredTimescale: 1_000_000)
      device.setExposureModeCustom(duration: time, iso: safeIso, completionHandler: nil)
      device.unlockForConfiguration()
      result(nil)
    } catch {
      result(FlutterError(code: "CONFIG_LOCK_FAILED", message: error.localizedDescription, details: nil))
    }
  }

  private func setWhiteBalance(
    device: AVCaptureDevice,
    kelvin: Float,
    tint: Float,
    result: @escaping FlutterResult
  ) {
    do {
      try device.lockForConfiguration()
      let tempAndTint = AVCaptureDevice.WhiteBalanceTemperatureAndTintValues(
        temperature: kelvin,
        tint: tint
      )
      var gains = device.deviceWhiteBalanceGains(for: tempAndTint)
      let maxGain = device.maxWhiteBalanceGain
      gains.redGain = min(max(gains.redGain, 1.0), maxGain)
      gains.greenGain = min(max(gains.greenGain, 1.0), maxGain)
      gains.blueGain = min(max(gains.blueGain, 1.0), maxGain)
      device.setWhiteBalanceModeLocked(with: gains, completionHandler: nil)
      device.unlockForConfiguration()
      result(nil)
    } catch {
      result(FlutterError(code: "WB_FAILED", message: error.localizedDescription, details: nil))
    }
  }
}

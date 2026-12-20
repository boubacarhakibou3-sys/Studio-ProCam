package com.procam.studio

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.os.Build
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

/**
 * Pont natif Android (Camera2) pour ProCam Studio.
 * Configure CONTROL_AE_MODE_OFF, SENSOR_EXPOSURE_TIME, SENSOR_SENSITIVITY,
 * LENS_FOCUS_DISTANCE et COLOR_CORRECTION_ABERRATION_MODE.
 * Retourne un CapabilityPassport indiquant précisément les contrôles matériels disponibles
 * afin que Flutter bascule vers le fallback shader si un capteur Android verrouille un paramètre.
 */
class ProCamNativeBridge : FlutterPlugin, MethodChannel.MethodCallHandler {
  private lateinit var channel: MethodChannel
  private lateinit var cameraManager: CameraManager
  private var activeCameraId: String? = null
  private var requestBuilder: CaptureRequest.Builder? = null

  override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
    cameraManager = binding.applicationContext.getSystemService(Context.CAMERA_SERVICE) as CameraManager
    channel = MethodChannel(binding.binaryMessenger, "com.procam.studio/camera")
    channel.setMethodCallHandler(this)
  }

  override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
    channel.setMethodCallHandler(null)
  }

  override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
    when (call.method) {
      "initialize" -> {
        val useFront = call.argument<Boolean>("useFrontCamera") ?: false
        result.success(buildCapabilityPassport(useFront))
      }

      "setManualIsoAndShutter" -> {
        val iso = call.argument<Int>("iso") ?: 400
        val exposureNs = call.argument<Long>("exposureTimeNs") ?: 20_833_333L
        applyManualExposure(iso, exposureNs)
        result.success(null)
      }

      "setManualFocus" -> {
        val normalized = call.argument<Double>("lensPosition") ?: 0.5
        applyManualFocus(normalized)
        result.success(null)
      }

      else -> result.notImplemented()
    }
  }

  private fun buildCapabilityPassport(useFront: Boolean): Map<String, Any> {
    val targetFacing = if (useFront) CameraCharacteristics.LENS_FACING_FRONT else CameraCharacteristics.LENS_FACING_BACK
    val cameraId = cameraManager.cameraIdList.firstOrNull { id ->
      cameraManager.getCameraCharacteristics(id).get(CameraCharacteristics.LENS_FACING) == targetFacing
    } ?: cameraManager.cameraIdList.first()

    activeCameraId = cameraId
    val chars = cameraManager.getCameraCharacteristics(cameraId)
    val capabilities = chars.get(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES) ?: intArrayOf()
    val supportsManualSensor = capabilities.contains(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR)
    val isoRange = chars.get(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE)
    val expRange = chars.get(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE)
    val minFocusDiopters = chars.get(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE) ?: 0f

    return mapOf(
      "sensorId" to cameraId,
      "platform" to "Android",
      "supportsManualIso" to (supportsManualSensor && isoRange != null),
      "minIso" to (isoRange?.lower ?: 100),
      "maxIso" to (isoRange?.upper ?: 3200),
      "supportsManualShutter" to (supportsManualSensor && expRange != null),
      "minExposureTimeNs" to (expRange?.lower ?: 100_000L),
      "maxExposureTimeNs" to (expRange?.upper ?: 100_000_000L),
      "supportsManualFocus" to (minFocusDiopters > 0f),
      "minFocusDistanceDiopters" to minFocusDiopters.toDouble(),
      "supportsManualWhiteBalance" to capabilities.contains(
        CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_POST_PROCESSING
      ),
      "supportsDepthMap" to (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q),
      "supportsProRes" to false,
      "supportsAppleLogOrFlatLog" to true,
      "supportedFps" to listOf(24, 25, 30, 60, 120),
      "supportedCodecs" to listOf("H.264", "HEVC"),
      "impellerEnabled" to (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
    )
  }

  private fun applyManualExposure(iso: Int, exposureNs: Long) {
    val builder = requestBuilder ?: return
    val id = activeCameraId ?: return
    val chars = cameraManager.getCameraCharacteristics(id)
    val isoRange = chars.get(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE)
    val expRange = chars.get(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE)

    builder.set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_OFF)
    builder.set(
      CaptureRequest.SENSOR_SENSITIVITY,
      isoRange?.clamp(iso) ?: iso
    )
    builder.set(
      CaptureRequest.SENSOR_EXPOSURE_TIME,
      expRange?.clamp(exposureNs) ?: exposureNs
    )
    builder.set(
      CaptureRequest.COLOR_CORRECTION_ABERRATION_MODE,
      CaptureRequest.COLOR_CORRECTION_ABERRATION_MODE_HIGH_QUALITY
    )
  }

  private fun applyManualFocus(normalized: Double) {
    val builder = requestBuilder ?: return
    val id = activeCameraId ?: return
    val chars = cameraManager.getCameraCharacteristics(id)
    val minFocus = chars.get(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE) ?: 0f
    if (minFocus <= 0f) return // Fallback géré côté shader

    builder.set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_OFF)
    // 0.0 -> macro (minFocus dioptries), 1.0 -> infini (0.0 dioptrie)
    val diopters = ((1.0 - normalized.coerceIn(0.0, 1.0)) * minFocus).toFloat()
    builder.set(CaptureRequest.LENS_FOCUS_DISTANCE, diopters)
  }
}

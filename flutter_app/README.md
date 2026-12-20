# ProCam Studio — Flutter / Impeller / GLSL

Architecture mobile hybride combinant :
- **Mode Photo / Portrait iPhone** (accents `#FFD60A`, bokeh piloté par carte de profondeur, éclairages studio)
- **HUD Vidéo Blackmagic Camera** (accents `#FF6B00`, FPS, angle/vitesse d'obturation, ISO, WB Kelvin, Timecode `HH:MM:SS:FF`)
- **Rendu Impeller AOT** (Metal sur iOS, Vulkan sur Android API 29+) avec 5 shaders GLSL précompilés sans *shader compilation jank*.

## Arborescence

```text
flutter_app/
├── pubspec.yaml                                         # Dépendances & déclaration shaders:
├── shaders/
│   ├── lut_3d.frag                                      # LUT 3D (atlas 2D) + Log + Ton/Chaleur
│   ├── portrait_bokeh.frag                              # Bokeh disque Poisson + 4 éclairages
│   ├── focus_peaking.frag                               # Sobel sans branchement
│   ├── zebra_exposure.frag                              # Zébrures animées 70/90/100%
│   └── color_adjust.frag                                # 13 réglages colorimétriques
├── lib/
│   ├── main.dart                                        # Warmup Impeller + RepaintBoundary
│   └── features/
│       ├── camera_engine/
│       │   ├── camera_engine.dart                       # Abstraction multi-plateforme
│       │   ├── capability_passport.dart                 # Détection capacités capteur + fallback
│       │   └── camera_controller.dart                   # StateNotifier Riverpod + Timecode
│       ├── native_bridge/
│       │   └── native_camera_bridge.dart                # MethodChannel (prêt pour Pigeon/FFI)
│       ├── shaders/
│       │   ├── cube_lut_parser.dart                     # Parseur .cube en Isolate -> atlas RGBA
│       │   └── shader_pipeline.dart                     # Wrapper FragmentProgram + CustomPainter
│       └── hud_ui/
│           ├── photo_hud.dart                           # HUD Photo minimaliste (#FFD60A)
│           ├── cinema_video_hud.dart                    # HUD Vidéo Blackmagic (#FF6B00)
│           └── tactile_wheels.dart                      # Molettes tactiles + HapticFeedback
├── ios/Runner/
│   ├── Info.plist                                       # Impeller + permissions caméra/micro/photos
│   └── ProCamNativeBridge.swift                         # AVFoundation / AVCaptureDevice
└── android/app/src/main/
    ├── AndroidManifest.xml                              # Impeller Vulkan + permissions Camera2
    └── kotlin/com/procam/studio/ProCamNativeBridge.kt   # Camera2 manuel + fallback
```

## Compilation

```bash
cd flutter_app
flutter pub get
# Impeller est activé par défaut sur iOS et Android API 29+
flutter run --release
```

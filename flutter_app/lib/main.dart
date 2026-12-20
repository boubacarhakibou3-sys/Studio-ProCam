import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'features/camera_engine/camera_controller.dart';
import 'features/camera_engine/camera_engine.dart';
import 'features/hud_ui/cinema_video_hud.dart';
import 'features/hud_ui/photo_hud.dart';
import 'features/shaders/shader_pipeline.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Préchargement AOT Impeller : aucun jank de compilation au premier frame.
  final shaderPipeline = ShaderPipeline();
  await shaderPipeline.warmup();

  runApp(const ProviderScope(child: ProCamStudioApp()));
}

class ProCamStudioApp extends StatelessWidget {
  const ProCamStudioApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ProCam Studio',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: Colors.black,
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFFFFD60A),
          secondary: Color(0xFFFF6B00),
          surface: Color(0xFF121212),
        ),
      ),
      home: const ProCamHomePage(),
    );
  }
}

class ProCamHomePage extends ConsumerWidget {
  const ProCamHomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(proCamControllerProvider);
    final isVideo = state.mode == CaptureMode.video;

    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(
          fit: StackFit.expand,
          children: [
            // Texture GPU zéro-copie isolée dans un RepaintBoundary
            RepaintBoundary(
              child: state.gpuTextureId != null
                  ? Texture(textureId: state.gpuTextureId!)
                  : const ColoredBox(color: Colors.black),
            ),

            // HUD adaptatif Photo (#FFD60A) / Vidéo Pro (#FF6B00)
            isVideo ? const CinemaVideoHud() : const PhotoHud(),
          ],
        ),
      ),
    );
  }
}

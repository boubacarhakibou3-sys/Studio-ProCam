import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import {
  ColorSpaceProfile,
  FocusPeakingColor,
  SimulationSceneId,
  VideoCodec,
  VideoProSettings,
  VideoResolution,
  ZebraThreshold,
} from '../types/camera';
import { SIMULATION_SCENES } from '../utils/storage';

import pubspecYaml from '../../flutter_app/pubspec.yaml?raw';
import readmeMd from '../../flutter_app/README.md?raw';
import lut3dFrag from '../../flutter_app/shaders/lut_3d.frag?raw';
import portraitBokehFrag from '../../flutter_app/shaders/portrait_bokeh.frag?raw';
import focusPeakingFrag from '../../flutter_app/shaders/focus_peaking.frag?raw';
import zebraExposureFrag from '../../flutter_app/shaders/zebra_exposure.frag?raw';
import colorAdjustFrag from '../../flutter_app/shaders/color_adjust.frag?raw';
import cameraEngineDart from '../../flutter_app/lib/features/camera_engine/camera_engine.dart?raw';
import capabilityPassportDart from '../../flutter_app/lib/features/camera_engine/capability_passport.dart?raw';
import cameraControllerDart from '../../flutter_app/lib/features/camera_engine/camera_controller.dart?raw';
import cameraHudStateDart from '../../flutter_app/lib/features/camera_engine/camera_hud_state.dart?raw';
import nativeBridgeDart from '../../flutter_app/lib/features/native_bridge/native_camera_bridge.dart?raw';
import cubeLutParserDart from '../../flutter_app/lib/features/shaders/cube_lut_parser.dart?raw';
import shaderPipelineDart from '../../flutter_app/lib/features/shaders/shader_pipeline.dart?raw';
import photoHudDart from '../../flutter_app/lib/features/hud_ui/photo_hud.dart?raw';
import cinemaVideoHudDart from '../../flutter_app/lib/features/hud_ui/cinema_video_hud.dart?raw';
import tactileWheelsDart from '../../flutter_app/lib/features/hud_ui/tactile_wheels.dart?raw';
import hapticDialDart from '../../flutter_app/lib/features/hud_ui/haptic_dial.dart?raw';
import liveHistogramDart from '../../flutter_app/lib/features/hud_ui/live_histogram.dart?raw';
import cameraHudScreenDart from '../../flutter_app/lib/features/hud_ui/camera_hud_screen.dart?raw';
import mainDart from '../../flutter_app/lib/main.dart?raw';
import swiftBridge from '../../flutter_app/ios/Runner/ProCamNativeBridge.swift?raw';
import kotlinBridge from '../../flutter_app/android/app/src/main/kotlin/com/procam/studio/ProCamNativeBridge.kt?raw';
import iosPlist from '../../flutter_app/ios/Runner/Info.plist?raw';
import androidManifest from '../../flutter_app/android/app/src/main/AndroidManifest.xml?raw';

interface SettingsArchSheetProps {
  videoSettings: VideoProSettings;
  activeScene: SimulationSceneId;
  onUpdateVideo: (patch: Partial<VideoProSettings>) => void;
  onSelectScene: (sceneId: SimulationSceneId) => void;
  onClose: () => void;
}

type DeliverableGroup = 'config' | 'shaders' | 'dart' | 'native' | 'hud';

interface DeliverableFile {
  id: string;
  group: DeliverableGroup;
  path: string;
  label: string;
  filename: string;
  accent: string;
  content: string;
}

const DELIVERABLE_FILES: DeliverableFile[] = [
  { id: 'pubspec', group: 'config', path: 'flutter_app/pubspec.yaml', label: 'pubspec.yaml', filename: 'pubspec.yaml', accent: '#FFD60A', content: pubspecYaml },
  { id: 'readme', group: 'config', path: 'flutter_app/README.md', label: 'Arborescence', filename: 'README.md', accent: '#FFD60A', content: readmeMd },
  { id: 'plist', group: 'config', path: 'ios/Runner/Info.plist', label: 'Info.plist', filename: 'Info.plist', accent: '#FFD60A', content: iosPlist },
  { id: 'manifest', group: 'config', path: 'android/.../AndroidManifest.xml', label: 'AndroidManifest.xml', filename: 'AndroidManifest.xml', accent: '#FF6B00', content: androidManifest },

  { id: 'lut3d', group: 'shaders', path: 'shaders/lut_3d.frag', label: 'lut_3d.frag', filename: 'lut_3d.frag', accent: '#FF6B00', content: lut3dFrag },
  { id: 'bokeh', group: 'shaders', path: 'shaders/portrait_bokeh.frag', label: 'portrait_bokeh.frag', filename: 'portrait_bokeh.frag', accent: '#FFD60A', content: portraitBokehFrag },
  { id: 'peaking', group: 'shaders', path: 'shaders/focus_peaking.frag', label: 'focus_peaking.frag', filename: 'focus_peaking.frag', accent: '#30d158', content: focusPeakingFrag },
  { id: 'zebra', group: 'shaders', path: 'shaders/zebra_exposure.frag', label: 'zebra_exposure.frag', filename: 'zebra_exposure.frag', accent: '#FF6B00', content: zebraExposureFrag },
  { id: 'adjust', group: 'shaders', path: 'shaders/color_adjust.frag', label: 'color_adjust.frag', filename: 'color_adjust.frag', accent: '#FFD60A', content: colorAdjustFrag },

  { id: 'engine', group: 'dart', path: 'lib/features/camera_engine/camera_engine.dart', label: 'camera_engine.dart', filename: 'camera_engine.dart', accent: '#FFD60A', content: cameraEngineDart },
  { id: 'passport', group: 'dart', path: 'lib/features/camera_engine/capability_passport.dart', label: 'capability_passport.dart', filename: 'capability_passport.dart', accent: '#FFD60A', content: capabilityPassportDart },
  { id: 'controller', group: 'dart', path: 'lib/features/camera_engine/camera_controller.dart', label: 'camera_controller.dart', filename: 'camera_controller.dart', accent: '#FF6B00', content: cameraControllerDart },
  { id: 'hud-state', group: 'dart', path: 'lib/features/camera_engine/camera_hud_state.dart', label: 'camera_hud_state.dart', filename: 'camera_hud_state.dart', accent: '#FFD60A', content: cameraHudStateDart },
  { id: 'bridge-dart', group: 'dart', path: 'lib/features/native_bridge/native_camera_bridge.dart', label: 'native_camera_bridge.dart', filename: 'native_camera_bridge.dart', accent: '#FF6B00', content: nativeBridgeDart },
  { id: 'cube-isolate', group: 'dart', path: 'lib/features/shaders/cube_lut_parser.dart', label: 'cube_lut_parser.dart', filename: 'cube_lut_parser.dart', accent: '#FFD60A', content: cubeLutParserDart },
  { id: 'pipeline-dart', group: 'dart', path: 'lib/features/shaders/shader_pipeline.dart', label: 'shader_pipeline.dart', filename: 'shader_pipeline.dart', accent: '#FFD60A', content: shaderPipelineDart },

  { id: 'swift', group: 'native', path: 'ios/Runner/ProCamNativeBridge.swift', label: 'ProCamNativeBridge.swift', filename: 'ProCamNativeBridge.swift', accent: '#FFD60A', content: swiftBridge },
  { id: 'kotlin', group: 'native', path: 'android/.../ProCamNativeBridge.kt', label: 'ProCamNativeBridge.kt', filename: 'ProCamNativeBridge.kt', accent: '#FF6B00', content: kotlinBridge },

  { id: 'main', group: 'hud', path: 'lib/main.dart', label: 'main.dart', filename: 'main.dart', accent: '#FFD60A', content: mainDart },
  { id: 'photo-hud', group: 'hud', path: 'lib/features/hud_ui/photo_hud.dart', label: 'photo_hud.dart', filename: 'photo_hud.dart', accent: '#FFD60A', content: photoHudDart },
  { id: 'video-hud', group: 'hud', path: 'lib/features/hud_ui/cinema_video_hud.dart', label: 'cinema_video_hud.dart', filename: 'cinema_video_hud.dart', accent: '#FF6B00', content: cinemaVideoHudDart },
  { id: 'wheels', group: 'hud', path: 'lib/features/hud_ui/tactile_wheels.dart', label: 'tactile_wheels.dart', filename: 'tactile_wheels.dart', accent: '#FF6B00', content: tactileWheelsDart },
  { id: 'haptic-dial', group: 'hud', path: 'lib/features/hud_ui/haptic_dial.dart', label: 'haptic_dial.dart', filename: 'haptic_dial.dart', accent: '#FFD60A', content: hapticDialDart },
  { id: 'live-histogram', group: 'hud', path: 'lib/features/hud_ui/live_histogram.dart', label: 'live_histogram.dart', filename: 'live_histogram.dart', accent: '#30d158', content: liveHistogramDart },
  { id: 'camera-hud-screen', group: 'hud', path: 'lib/features/hud_ui/camera_hud_screen.dart', label: 'camera_hud_screen.dart', filename: 'camera_hud_screen.dart', accent: '#FF6B00', content: cameraHudScreenDart },
];

const GROUPS: { id: DeliverableGroup; label: string }[] = [
  { id: 'config', label: 'Pubspec & Permissions' },
  { id: 'shaders', label: 'Shaders GLSL (5)' },
  { id: 'dart', label: 'Architecture Dart' },
  { id: 'native', label: 'Swift / Kotlin' },
  { id: 'hud', label: 'Widgets HUD' },
];

export const SettingsArchSheet: React.FC<SettingsArchSheetProps> = ({
  videoSettings,
  activeScene,
  onUpdateVideo,
  onSelectScene,
  onClose,
}) => {
  const [tab, setTab] = useState<'formats' | 'flutter'>('formats');
  const [group, setGroup] = useState<DeliverableGroup>('shaders');
  const [selectedFileId, setSelectedFileId] = useState<string>('lut3d');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const groupFiles = useMemo(
    () => DELIVERABLE_FILES.filter((f) => f.group === group),
    [group]
  );

  const activeFile =
    groupFiles.find((f) => f.id === selectedFileId) ?? groupFiles[0];

  const handleSelectGroup = (g: DeliverableGroup) => {
    setGroup(g);
    const first = DELIVERABLE_FILES.find((f) => f.group === g);
    if (first) setSelectedFileId(first.id);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const handleDownload = (file: DeliverableFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Réglages caméra, formats vidéo et sources Flutter/Impeller"
        className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#121212] border border-white/15 rounded-t-2xl sm:rounded-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-14 border-b border-white/12 shrink-0 gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTab('formats')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'formats'
                  ? 'bg-[#FF6B00] text-black font-semibold'
                  : 'text-white/75 hover:bg-white/10'
              }`}
            >
              Formats &amp; Caméra
            </button>
            <button
              type="button"
              onClick={() => setTab('flutter')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'flutter'
                  ? 'bg-[#FFD60A] text-black font-semibold'
                  : 'text-white/75 hover:bg-white/10'
              }`}
            >
              Flutter / Impeller / GLSL
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les réglages"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/75 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        {tab === 'formats' ? (
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-6">
            {/* Scene Selector for Studio Preview */}
            <div className="flex flex-col gap-2.5">
              <h3 className="text-sm font-semibold text-white">Scène de prévisualisation studio</h3>
              <p className="text-xs text-white/55">
                Utilisée lorsque aucune caméra matérielle n’est activée.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {Object.values(SIMULATION_SCENES).map((scene) => {
                  const active = activeScene === scene.id;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => onSelectScene(scene.id)}
                      className={`text-left rounded-xl overflow-hidden border transition-all ${
                        active ? 'border-[#FFD60A]' : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <img
                        src={scene.url}
                        alt={scene.label}
                        referrerPolicy="no-referrer"
                        className="h-20 w-full object-cover"
                      />
                      <div className="p-2 bg-[#1c1c1e]">
                        <div className="text-xs font-medium text-white truncate">{scene.label}</div>
                        <div className="text-[10px] text-white/50 truncate">{scene.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resolution & Codec */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-white/10">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-white/90">Résolution vidéo</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['1080p', '4K'] as VideoResolution[]).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => onUpdateVideo({ resolution: res })}
                      className={`min-h-[42px] rounded-lg text-xs font-mono font-semibold transition-colors ${
                        videoSettings.resolution === res
                          ? 'bg-[#FF6B00] text-black'
                          : 'bg-white/10 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {res === '4K' ? '4K UHD (3840×2160)' : '1080p HD'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-white/90">Codec d’enregistrement</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['H.264', 'HEVC', 'ProRes 422'] as VideoCodec[]).map((codec) => (
                    <button
                      key={codec}
                      type="button"
                      onClick={() => onUpdateVideo({ codec })}
                      className={`min-h-[42px] px-2 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                        videoSettings.codec === codec
                          ? 'bg-[#FF6B00] text-black'
                          : 'bg-white/10 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {codec}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Color Space & Assistance */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-white/10">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-white/90">Espace colorimétrique</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['Rec.709', 'Rec.2020', 'Log'] as ColorSpaceProfile[]).map((cs) => (
                    <button
                      key={cs}
                      type="button"
                      onClick={() => onUpdateVideo({ colorSpace: cs })}
                      className={`min-h-[40px] rounded-lg text-xs font-mono font-semibold transition-colors ${
                        videoSettings.colorSpace === cs
                          ? 'bg-[#FF6B00] text-black'
                          : 'bg-white/10 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {cs}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-white/90">Seuil Zebras</span>
                <div className="grid grid-cols-4 gap-2">
                  {([0, 70, 90, 100] as ZebraThreshold[]).map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => onUpdateVideo({ zebraThreshold: z })}
                      className={`min-h-[40px] rounded-lg text-xs font-mono font-semibold transition-colors ${
                        videoSettings.zebraThreshold === z
                          ? 'bg-[#FF6B00] text-black'
                          : 'bg-white/10 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {z === 0 ? 'Off' : `${z}%`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Focus Peaking Color */}
            <div className="flex flex-col gap-2 pt-4 border-t border-white/10">
              <span className="text-xs font-semibold text-white/90">Couleur Focus Peaking</span>
              <div className="flex flex-wrap items-center gap-2.5">
                {([
                  { hex: '#30d158', label: 'Vert' },
                  { hex: '#ff3b30', label: 'Rouge' },
                  { hex: '#ffd60a', label: 'Jaune' },
                  { hex: '#0a84ff', label: 'Bleu' },
                ] as { hex: FocusPeakingColor; label: string }[]).map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => onUpdateVideo({ focusPeaking: true, focusPeakingColor: c.hex })}
                    aria-label={`Peaking ${c.label}`}
                    className={`min-h-[38px] px-3 flex items-center gap-2 rounded-lg text-xs font-medium transition-colors ${
                      videoSettings.focusPeakingColor === c.hex
                        ? 'bg-white/18 text-white border border-white/35'
                        : 'bg-white/5 text-white/75 border border-transparent hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: c.hex }}
                      aria-hidden="true"
                    />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Group tabs */}
            <div className="flex items-center gap-1.5 px-5 py-2.5 bg-black/50 border-b border-white/10 overflow-x-auto no-scrollbar shrink-0">
              {GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGroup(g.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    group === g.id
                      ? 'bg-white/18 text-white'
                      : 'text-white/60 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* File list + Code viewer */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[240px_1fr]">
              <nav
                aria-label="Fichiers Flutter, GLSL et natifs"
                className="flex md:flex-col gap-1 p-3 border-b md:border-b-0 md:border-r border-white/10 overflow-x-auto md:overflow-y-auto shrink-0"
              >
                {groupFiles.map((file) => {
                  const selected = activeFile.id === file.id;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setSelectedFileId(file.id)}
                      className={`text-left px-3 py-2 rounded-lg text-xs font-mono whitespace-nowrap md:whitespace-normal shrink-0 transition-colors ${
                        selected
                          ? 'bg-white/12 text-white font-medium'
                          : 'text-white/65 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <span
                        className="inline-block w-1.5 h-1.5 rounded-full mr-2 align-middle"
                        style={{ backgroundColor: selected ? file.accent : 'rgba(255,255,255,0.22)' }}
                        aria-hidden="true"
                      />
                      {file.label}
                    </button>
                  );
                })}
              </nav>

              <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#08080a]">
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 shrink-0">
                  <span className="text-[11px] font-mono text-white/75 truncate">
                    {activeFile.path}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownload(activeFile)}
                      className="min-h-[30px] px-2.5 flex items-center gap-1.5 rounded-md bg-white/10 hover:bg-white/16 text-[11px] text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Télécharger</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(activeFile.id, activeFile.content)}
                      className="min-h-[30px] px-2.5 flex items-center gap-1.5 rounded-md bg-[#FFD60A] text-black text-[11px] font-semibold"
                    >
                      {copiedId === activeFile.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copier</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <pre className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-white/88 select-text">
                  <code>{activeFile.content}</code>
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

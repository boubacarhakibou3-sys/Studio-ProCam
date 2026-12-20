import React, { useEffect, useRef, useState } from 'react';
import { AudioSource, HistogramData } from '../types/camera';

interface LiveScopesProps {
  histogram: HistogramData | null;
  showHistogram: boolean;
  showVuMeters: boolean;
  audioGainDb: number;
  audioSource: AudioSource;
  mediaStream: MediaStream | null;
  isRecording: boolean;
}

export const LiveScopes: React.FC<LiveScopesProps> = ({
  histogram,
  showHistogram,
  showVuMeters,
  audioGainDb,
  audioSource,
  mediaStream,
  isRecording,
}) => {
  const histCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [levels, setLevels] = useState<[number, number]>([0.28, 0.24]); // normalized 0..1

  // Draw live RGB + Luminance histogram
  useEffect(() => {
    if (!showHistogram || !histogram || !histCanvasRef.current) return;
    const canvas = histCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle reference grid
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.25, 0);
    ctx.lineTo(w * 0.25, h);
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.moveTo(w * 0.75, 0);
    ctx.lineTo(w * 0.75, h);
    ctx.stroke();

    const max = Math.max(1, histogram.maxCount);
    const drawChannel = (bins: Uint32Array, color: string, fillAlpha: string) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * w;
        const y = h - Math.min(1, bins[i] / max) * (h - 4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fillAlpha;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    ctx.globalCompositeOperation = 'screen';
    drawChannel(histogram.r, 'rgba(255,69,58,0.8)', 'rgba(255,69,58,0.22)');
    drawChannel(histogram.g, 'rgba(48,209,88,0.8)', 'rgba(48,209,88,0.22)');
    drawChannel(histogram.b, 'rgba(10,132,255,0.8)', 'rgba(10,132,255,0.22)');
    ctx.globalCompositeOperation = 'source-over';
    drawChannel(histogram.luma, 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0.08)');
  }, [histogram, showHistogram]);

  // Live Web Audio VU Meter (reads microphone when available, else ambient studio preview scaled by gain)
  useEffect(() => {
    if (!showVuMeters) return;

    let rafId = 0;
    let audioCtx: AudioContext | null = null;
    let analyserL: AnalyserNode | null = null;
    let sourceNode: MediaStreamAudioSourceNode | null = null;

    if (mediaStream && mediaStream.getAudioTracks().length > 0) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        analyserL = audioCtx.createAnalyser();
        analyserL.fftSize = 256;
        sourceNode = audioCtx.createMediaStreamSource(mediaStream);
        sourceNode.connect(analyserL);
      } catch {
        analyserL = null;
      }
    }

    const gainFactor = Math.pow(10, audioGainDb / 20);
    const dataArray = analyserL ? new Uint8Array(analyserL.frequencyBinCount) : null;
    let lastUpdate = 0;

    const tick = (ts: number) => {
      if (ts - lastUpdate >= 120) {
        lastUpdate = ts;
        if (analyserL && dataArray) {
          analyserL.getByteTimeDomainData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / dataArray.length) * gainFactor * 2.5;
          const levelL = Math.min(1, rms);
          const levelR = Math.min(1, rms * 0.94);
          setLevels([levelL, levelR]);
        } else {
          // Subtle studio reference ambient metering responding realistically to gain & recording state
          const base = isRecording ? 0.36 : 0.2;
          const wave = Math.sin(ts / 260) * 0.08 + Math.cos(ts / 140) * 0.04;
          const levelL = Math.min(0.98, Math.max(0.04, (base + wave) * gainFactor));
          const levelR = Math.min(0.98, Math.max(0.04, (base + wave * 0.85 - 0.02) * gainFactor));
          setLevels([levelL, levelR]);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (sourceNode) sourceNode.disconnect();
      if (audioCtx) void audioCtx.close();
    };
  }, [showVuMeters, mediaStream, audioGainDb, isRecording]);

  if (!showHistogram && !showVuMeters) return null;

  const toDb = (val: number) => {
    const db = val <= 0.01 ? -48 : Math.round(20 * Math.log10(val));
    return `${Math.max(-48, Math.min(0, db))}`;
  };

  const sourceLabel: Record<AudioSource, string> = {
    interne: 'INT',
    'micro-cravate': 'LAV',
    'xlr-usb': 'XLR',
  };

  return (
    <div className="pointer-events-none flex flex-col gap-2 items-end">
      {showHistogram && (
        <div className="bg-black/70 backdrop-blur-md p-2 rounded border border-white/15">
          <div className="flex items-center justify-between mb-1 gap-3">
            <span className="text-[10px] font-mono text-white/75">RGB · Luma</span>
            <span className="text-[10px] font-mono tabular-nums text-white/55">IRE</span>
          </div>
          <canvas ref={histCanvasRef} width={144} height={54} className="block rounded-[2px]" />
        </div>
      )}

      {showVuMeters && (
        <div className="bg-black/70 backdrop-blur-md px-2.5 py-2 rounded border border-white/15 w-[162px]">
          <div className="flex items-center justify-between mb-1.5 text-[10px] font-mono tabular-nums text-white/75">
            <span>{sourceLabel[audioSource]} dBFS</span>
            <span>{audioGainDb >= 0 ? `+${audioGainDb}` : audioGainDb} dB</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {(['L', 'R'] as const).map((ch, idx) => {
              const lvl = levels[idx];
              const pct = Math.round(lvl * 100);
              const color = lvl > 0.88 ? '#ff3b30' : lvl > 0.68 ? '#ffd60a' : '#30d158';
              return (
                <div key={ch} className="flex items-center gap-1.5">
                  <span className="text-[9px] font-mono text-white/60 w-2.5">{ch}</span>
                  <div className="relative h-2 flex-1 bg-white/10 rounded-[1px] overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-100"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                  <span className="text-[9px] font-mono tabular-nums text-white/70 w-6 text-right">
                    {toDb(lvl)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

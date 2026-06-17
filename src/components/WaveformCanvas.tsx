import React, { useRef, useEffect } from 'react';
import type { WaveformPeaks, AudioClipData } from '../models/types';

interface WaveformCanvasProps {
  peaks: WaveformPeaks | null;
  clip: AudioClipData;
  width: number;
  height: number;
  color?: string;
  audioBufferDuration: number;
}

export const WaveformCanvas: React.FC<WaveformCanvasProps> = ({
  peaks,
  clip,
  width,
  height,
  color = '#4F46E5',
  audioBufferDuration,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !peaks || peaks.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const centerY = height / 2;
    const clipDuration = clip.sourceEnd - clip.sourceStart;
    const startRatio = clip.sourceStart / audioBufferDuration;
    const endRatio = clip.sourceEnd / audioBufferDuration;

    const startPeakIndex = Math.floor(startRatio * peaks.length);
    const endPeakIndex = Math.ceil(endRatio * peaks.length);
    const visiblePeaks = endPeakIndex - startPeakIndex;

    if (visiblePeaks <= 0) return;

    const step = width / visiblePeaks;

    ctx.fillStyle = color;

    for (let i = 0; i < visiblePeaks; i++) {
      const peakIndex = startPeakIndex + i;
      if (peakIndex < 0 || peakIndex >= peaks.length) continue;

      const x = i * step;
      const maxVal = peaks.max[peakIndex];
      const minVal = peaks.min[peakIndex];

      const topY = centerY - maxVal * (height / 2 - 4);
      const bottomY = centerY - minVal * (height / 2 - 4);

      if (step > 1.5) {
        ctx.fillRect(x, topY, step - 1, bottomY - topY);
      } else {
        ctx.fillRect(x, topY, 1, bottomY - topY);
      }
    }

    if (clip.fadeIn > 0) {
      const fadeInWidth = (clip.fadeIn / clipDuration) * width;
      const gradient = ctx.createLinearGradient(0, 0, fadeInWidth, 0);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, fadeInWidth, height);
    }

    if (clip.fadeOut > 0) {
      const fadeOutWidth = (clip.fadeOut / clipDuration) * width;
      const gradient = ctx.createLinearGradient(width - fadeOutWidth, 0, width, 0);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0.7)');
      ctx.fillStyle = gradient;
      ctx.fillRect(width - fadeOutWidth, 0, fadeOutWidth, height);
    }
  }, [peaks, width, height, color, clip, audioBufferDuration]);

  return (
    <canvas
      ref={canvasRef}
      style={{ display: 'block', width: '100%', height: '100%' }}
    />
  );
};

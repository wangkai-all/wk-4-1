import type { WaveformPeaks } from '../models/types';

export interface WaveformRenderOptions {
  color?: string;
  backgroundColor?: string;
  strokeWidth?: number;
  centerLine?: boolean;
  centerLineColor?: string;
}

export class WaveformRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  setSize(width: number, height: number): void {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.scale(dpr, dpr);
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  render(
    peaks: WaveformPeaks,
    options: WaveformRenderOptions = {}
  ): void {
    const {
      color = '#4F46E5',
      backgroundColor = 'transparent',
      strokeWidth = 1,
      centerLine = true,
      centerLineColor = 'rgba(255, 255, 255, 0.3)',
    } = options;

    const width = this.canvas.width / (window.devicePixelRatio || 1);
    const height = this.canvas.height / (window.devicePixelRatio || 1);
    const centerY = height / 2;

    this.ctx.clearRect(0, 0, width, height);

    if (backgroundColor !== 'transparent') {
      this.ctx.fillStyle = backgroundColor;
      this.ctx.fillRect(0, 0, width, height);
    }

    if (centerLine) {
      this.ctx.strokeStyle = centerLineColor;
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.moveTo(0, centerY);
      this.ctx.lineTo(width, centerY);
      this.ctx.stroke();
    }

    if (peaks.length === 0) return;

    this.ctx.fillStyle = color;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = strokeWidth;

    const step = width / peaks.length;

    this.ctx.beginPath();

    for (let i = 0; i < peaks.length; i++) {
      const x = i * step;
      const topY = centerY - peaks.max[i] * (height / 2);
      const bottomY = centerY - peaks.min[i] * (height / 2);

      if (step > 2) {
        this.ctx.fillRect(x, topY, step - 1, bottomY - topY);
      } else {
        this.ctx.moveTo(x, topY);
        this.ctx.lineTo(x, bottomY);
      }
    }

    this.ctx.stroke();
  }

  renderRegion(
    peaks: WaveformPeaks,
    startTime: number,
    endTime: number,
    sampleRate: number,
    options: WaveformRenderOptions = {}
  ): void {
    const width = this.canvas.width / (window.devicePixelRatio || 1);
    const extracted = WaveformPeaksExtractor.extract(
      peaks,
      startTime,
      endTime,
      sampleRate,
      Math.floor(width)
    );
    this.render(extracted, options);
  }

  renderMultiChannel(
    channels: WaveformPeaks[],
    options: WaveformRenderOptions & { channelSpacing?: number } = {}
  ): void {
    const { channelSpacing = 4, color = '#4F46E5' } = options;
    const width = this.canvas.width / (window.devicePixelRatio || 1);
    const height = this.canvas.height / (window.devicePixelRatio || 1);
    const numChannels = channels.length;
    const channelHeight = (height - (numChannels - 1) * channelSpacing) / numChannels;

    this.ctx.clearRect(0, 0, width, height);

    channels.forEach((peaks, index) => {
      const y = index * (channelHeight + channelSpacing);
      const centerY = y + channelHeight / 2;

      if (peaks.length === 0) return;

      const step = width / peaks.length;

      this.ctx.fillStyle = color;

      for (let i = 0; i < peaks.length; i++) {
        const x = i * step;
        const topY = centerY - peaks.max[i] * (channelHeight / 2);
        const bottomY = centerY - peaks.min[i] * (channelHeight / 2);

        if (step > 2) {
          this.ctx.fillRect(x, topY, step - 1, bottomY - topY);
        }
      }
    });
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }
}

namespace WaveformPeaksExtractor {
  export function extract(
    peaks: WaveformPeaks,
    startTime: number,
    endTime: number,
    sampleRate: number,
    targetWidth: number
  ): WaveformPeaks {
    const startSample = startTime * sampleRate;
    const endSample = endTime * sampleRate;
    const durationSamples = endSample - startSample;

    const sourceSamplesPerPixel = peaks.samplesPerPixel;
    const startIndex = Math.floor(startSample / sourceSamplesPerPixel);
    const endIndex = Math.ceil(endSample / sourceSamplesPerPixel);
    const sourcePeakCount = endIndex - startIndex;

    if (sourcePeakCount <= 0 || targetWidth <= 0) {
      return {
        min: new Float32Array(0),
        max: new Float32Array(0),
        samplesPerPixel: sourceSamplesPerPixel,
        length: 0,
      };
    }

    const targetSamplesPerPixel = durationSamples / targetWidth;
    const sourceRatio = targetSamplesPerPixel / sourceSamplesPerPixel;

    const resultMin = new Float32Array(targetWidth);
    const resultMax = new Float32Array(targetWidth);

    for (let i = 0; i < targetWidth; i++) {
      const sourceStart = Math.floor(i * sourceRatio);
      const sourceEnd = Math.min(Math.ceil((i + 1) * sourceRatio), sourcePeakCount);

      let pMin = Infinity;
      let pMax = -Infinity;

      for (let j = sourceStart; j < sourceEnd; j++) {
        const idx = startIndex + j;
        if (idx >= 0 && idx < peaks.length) {
          if (peaks.min[idx] < pMin) pMin = peaks.min[idx];
          if (peaks.max[idx] > pMax) pMax = peaks.max[idx];
        }
      }

      resultMin[i] = pMin === Infinity ? 0 : pMin;
      resultMax[i] = pMax === -Infinity ? 0 : pMax;
    }

    return {
      min: resultMin,
      max: resultMax,
      samplesPerPixel: targetSamplesPerPixel,
      length: targetWidth,
    };
  }
}

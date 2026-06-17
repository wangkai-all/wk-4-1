import type { WaveformPeaks } from '../models/types';

export interface WaveformAnalyzerOptions {
  samplesPerPixel?: number;
  channels?: number;
}

export class WaveformAnalyzer {
  static async analyzeBuffer(
    audioBuffer: AudioBuffer,
    options: WaveformAnalyzerOptions = {}
  ): Promise<WaveformPeaks> {
    const samplesPerPixel = options.samplesPerPixel ?? 1000;
    const numberOfChannels = options.channels ?? audioBuffer.numberOfChannels;

    const totalSamples = audioBuffer.length;
    const peakCount = Math.ceil(totalSamples / samplesPerPixel);

    const min = new Float32Array(peakCount);
    const max = new Float32Array(peakCount);

    const channelData: Float32Array[] = [];
    for (let ch = 0; ch < numberOfChannels; ch++) {
      channelData.push(audioBuffer.getChannelData(ch));
    }

    for (let i = 0; i < peakCount; i++) {
      const startSample = i * samplesPerPixel;
      const endSample = Math.min(startSample + samplesPerPixel, totalSamples);

      let peakMin = Infinity;
      let peakMax = -Infinity;

      for (let ch = 0; ch < numberOfChannels; ch++) {
        const data = channelData[ch];
        for (let s = startSample; s < endSample; s++) {
          const sample = data[s];
          if (sample < peakMin) peakMin = sample;
          if (sample > peakMax) peakMax = sample;
        }
      }

      min[i] = peakMin === Infinity ? 0 : peakMin;
      max[i] = peakMax === -Infinity ? 0 : peakMax;
    }

    return {
      min,
      max,
      samplesPerPixel,
      length: peakCount,
    };
  }

  static async analyzeBufferAsync(
    audioBuffer: AudioBuffer,
    options: WaveformAnalyzerOptions = {},
    onProgress?: (progress: number) => void
  ): Promise<WaveformPeaks> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const result = this.analyzeBufferSync(audioBuffer, options, onProgress);
        resolve(result);
      }, 0);
    });
  }

  private static analyzeBufferSync(
    audioBuffer: AudioBuffer,
    options: WaveformAnalyzerOptions = {},
    onProgress?: (progress: number) => void
  ): WaveformPeaks {
    const samplesPerPixel = options.samplesPerPixel ?? 1000;
    const numberOfChannels = options.channels ?? audioBuffer.numberOfChannels;

    const totalSamples = audioBuffer.length;
    const peakCount = Math.ceil(totalSamples / samplesPerPixel);

    const min = new Float32Array(peakCount);
    const max = new Float32Array(peakCount);

    const channelData: Float32Array[] = [];
    for (let ch = 0; ch < numberOfChannels; ch++) {
      channelData.push(audioBuffer.getChannelData(ch));
    }

    const chunkSize = Math.max(100, Math.floor(peakCount / 100));

    let processed = 0;

    const processChunk = () => {
      const end = Math.min(processed + chunkSize, peakCount);

      for (let i = processed; i < end; i++) {
        const startSample = i * samplesPerPixel;
        const endSample = Math.min(startSample + samplesPerPixel, totalSamples);

        let peakMin = Infinity;
        let peakMax = -Infinity;

        for (let ch = 0; ch < numberOfChannels; ch++) {
          const data = channelData[ch];
          for (let s = startSample; s < endSample; s++) {
            const sample = data[s];
            if (sample < peakMin) peakMin = sample;
            if (sample > peakMax) peakMax = sample;
          }
        }

        min[i] = peakMin === Infinity ? 0 : peakMin;
        max[i] = peakMax === -Infinity ? 0 : peakMax;
      }

      processed = end;

      if (processed < peakCount) {
        onProgress?.(processed / peakCount);
        setTimeout(processChunk, 0);
      } else {
        onProgress?.(1);
      }
    };

    processChunk();

    return {
      min,
      max,
      samplesPerPixel,
      length: peakCount,
    };
  }

  static extractRegion(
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

  static serializePeaks(peaks: WaveformPeaks): ArrayBuffer {
    const minBuffer = peaks.min.buffer;
    const maxBuffer = peaks.max.buffer;

    const headerSize = 16;
    const totalSize = headerSize + minBuffer.byteLength + maxBuffer.byteLength;
    const buffer = new ArrayBuffer(totalSize);
    const view = new DataView(buffer);

    view.setUint32(0, peaks.samplesPerPixel, true);
    view.setUint32(4, peaks.length, true);
    view.setUint32(8, minBuffer.byteLength, true);
    view.setUint32(12, maxBuffer.byteLength, true);

    const minArray = new Float32Array(buffer, headerSize, peaks.length);
    minArray.set(peaks.min);

    const maxArray = new Float32Array(buffer, headerSize + minBuffer.byteLength, peaks.length);
    maxArray.set(peaks.max);

    return buffer;
  }

  static deserializePeaks(buffer: ArrayBuffer): WaveformPeaks {
    const view = new DataView(buffer);

    const samplesPerPixel = view.getUint32(0, true);
    const length = view.getUint32(4, true);
    const minOffset = 16;
    const maxOffset = minOffset + length * 4;

    const min = new Float32Array(buffer.slice(minOffset, minOffset + length * 4));
    const max = new Float32Array(buffer.slice(maxOffset, maxOffset + length * 4));

    return {
      min,
      max,
      samplesPerPixel,
      length,
    };
  }
}

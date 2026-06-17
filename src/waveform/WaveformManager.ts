import { WaveformAnalyzer } from './WaveformAnalyzer';
import type { WaveformPeaks } from '../models/types';

const PEAKS_CACHE = new Map<string, WaveformPeaks>();

export class WaveformManager {
  private audioBuffers: Map<string, AudioBuffer> = new Map();
  private pendingPromises: Map<string, Promise<WaveformPeaks>> = new Map();

  setAudioBuffer(id: string, buffer: AudioBuffer): void {
    this.audioBuffers.set(id, buffer);
  }

  getPeaks(audioBufferId: string): WaveformPeaks | undefined {
    return PEAKS_CACHE.get(audioBufferId);
  }

  async getOrCreatePeaks(
    audioBufferId: string,
    samplesPerPixel: number = 1000
  ): Promise<WaveformPeaks> {
    const cached = PEAKS_CACHE.get(audioBufferId);
    if (cached && cached.samplesPerPixel <= samplesPerPixel) {
      return cached;
    }

    const pending = this.pendingPromises.get(audioBufferId);
    if (pending) {
      return pending;
    }

    const buffer = this.audioBuffers.get(audioBufferId);
    if (!buffer) {
      throw new Error(`Audio buffer not found: ${audioBufferId}`);
    }

    const promise = WaveformAnalyzer.analyzeBuffer(buffer, { samplesPerPixel })
      .then((peaks) => {
        PEAKS_CACHE.set(audioBufferId, peaks);
        this.pendingPromises.delete(audioBufferId);
        return peaks;
      })
      .catch((err) => {
        this.pendingPromises.delete(audioBufferId);
        throw err;
      });

    this.pendingPromises.set(audioBufferId, promise);
    return promise;
  }

  async createPeaks(
    audioBuffer: AudioBuffer,
    audioBufferId: string,
    samplesPerPixel: number = 1000,
    onProgress?: (progress: number) => void
  ): Promise<WaveformPeaks> {
    this.audioBuffers.set(audioBufferId, audioBuffer);
    const peaks = await WaveformAnalyzer.analyzeBufferAsync(
      audioBuffer,
      { samplesPerPixel },
      onProgress
    );
    PEAKS_CACHE.set(audioBufferId, peaks);
    return peaks;
  }

  invalidatePeaks(audioBufferId: string): void {
    PEAKS_CACHE.delete(audioBufferId);
  }

  clearCache(): void {
    PEAKS_CACHE.clear();
    this.pendingPromises.clear();
  }

  static serialize(peaks: WaveformPeaks): ArrayBuffer {
    return WaveformAnalyzer.serializePeaks(peaks);
  }

  static deserialize(buffer: ArrayBuffer): WaveformPeaks {
    return WaveformAnalyzer.deserializePeaks(buffer);
  }
}

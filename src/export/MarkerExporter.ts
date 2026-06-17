import type { ProjectData, MarkerData, AudioClipData } from '../models/types';
import { OfflineRenderer } from './OfflineRenderer';
import { WavEncoder } from './WavEncoder';

export interface MarkerExportResult {
  marker: MarkerData;
  startTime: number;
  endTime: number;
  audioBuffer: AudioBuffer;
  filename: string;
}

export class MarkerExporter {
  private project: ProjectData;
  private audioBuffers: Map<string, AudioBuffer>;
  private renderer: OfflineRenderer;

  constructor(project: ProjectData, audioBuffers: Map<string, AudioBuffer>) {
    this.project = project;
    this.audioBuffers = audioBuffers;
    this.renderer = new OfflineRenderer(project, audioBuffers);
  }

  getChapterMarkers(): MarkerData[] {
    return this.project.markers
      .filter((m) => m.isChapter)
      .sort((a, b) => a.time - b.time);
  }

  getMarkerSegments(): Array<{ marker: MarkerData; startTime: number; endTime: number }> {
    const chapters = this.getChapterMarkers();
    const segments: Array<{ marker: MarkerData; startTime: number; endTime: number }> = [];

    const sortedMarkers = [...chapters].sort((a, b) => a.time - b.time);

    for (let i = 0; i < sortedMarkers.length; i++) {
      const marker = sortedMarkers[i];
      const startTime = marker.time;
      const endTime = i < sortedMarkers.length - 1
        ? sortedMarkers[i + 1].time
        : this.project.duration;

      segments.push({ marker, startTime, endTime });
    }

    return segments;
  }

  async exportMarkerSlice(
    startTime: number,
    endTime: number,
    filename: string
  ): Promise<void> {
    await this.renderer.exportToFile(filename, {
      startTime,
      endTime,
    });
  }

  async exportAllChapters(
    onProgress?: (current: number, total: number, filename: string) => void
  ): Promise<MarkerExportResult[]> {
    const segments = this.getMarkerSegments();
    const results: MarkerExportResult[] = [];

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const filename = `${String(i + 1).padStart(2, '0')}_${segment.marker.name || 'chapter'}.wav`;

      onProgress?.(i + 1, segments.length, filename);

      const audioBuffer = await this.renderer.render({
        startTime: segment.startTime,
        endTime: segment.endTime,
      });

      const wavBuffer = WavEncoder.encode(audioBuffer);
      WavEncoder.downloadWAV(wavBuffer, filename);

      results.push({
        marker: segment.marker,
        startTime: segment.startTime,
        endTime: segment.endTime,
        audioBuffer,
        filename,
      });
    }

    return results;
  }

  async exportAllChaptersAsZip(
    onProgress?: (current: number, total: number, filename: string) => void
  ): Promise<Blob | null> {
    const segments = this.getMarkerSegments();
    const files: { name: string; data: ArrayBuffer }[] = [];

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const filename = `${String(i + 1).padStart(2, '0')}_${segment.marker.name || 'chapter'}.wav`;

      onProgress?.(i + 1, segments.length, filename);

      const wavBuffer = await this.renderer.renderToWav({
        startTime: segment.startTime,
        endTime: segment.endTime,
      });

      files.push({ name: filename, data: wavBuffer });
    }

    if (files.length === 0) return null;

    const totalSize = files.reduce((sum, f) => sum + f.data.byteLength, 0);
    const zipBuffer = new ArrayBuffer(totalSize);
    const view = new Uint8Array(zipBuffer);

    let offset = 0;
    for (const file of files) {
      const data = new Uint8Array(file.data);
      view.set(data, offset);
      offset += data.length;
    }

    return new Blob([zipBuffer], { type: 'application/octet-stream' });
  }
}

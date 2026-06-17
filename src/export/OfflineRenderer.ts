import type { ProjectData, AudioClipData } from '../models/types';
import { MixerGraph } from '../engine/MixerGraph';
import { WavEncoder } from './WavEncoder';

export interface ExportOptions {
  sampleRate?: number;
  numberOfChannels?: number;
  startTime?: number;
  endTime?: number;
  onProgress?: (progress: number) => void;
}

export class OfflineRenderer {
  private project: ProjectData;
  private audioBuffers: Map<string, AudioBuffer>;

  constructor(project: ProjectData, audioBuffers: Map<string, AudioBuffer>) {
    this.project = project;
    this.audioBuffers = audioBuffers;
  }

  async render(options: ExportOptions = {}): Promise<AudioBuffer> {
    const sampleRate = options.sampleRate ?? this.project.sampleRate;
    const numberOfChannels = options.numberOfChannels ?? 2;
    const startTime = options.startTime ?? 0;
    const endTime = options.endTime ?? this.project.duration;
    const duration = Math.max(0.1, endTime - startTime);

    const offlineContext = new OfflineAudioContext(
      numberOfChannels,
      Math.ceil(duration * sampleRate),
      sampleRate
    );

    const mixer = new MixerGraph(offlineContext, this.project, this.audioBuffers, true);

    const clipsToSchedule: AudioClipData[] = Object.values(
      this.project.clips
    ).filter(
      (clip) => clip.type === 'audio'
    ) as AudioClipData[];

    for (const clip of clipsToSchedule) {
      if (clip.endTime <= startTime || clip.startTime >= endTime) continue;
      if (clip.muted) continue;

      const buffer = this.audioBuffers.get(clip.audioBufferId);
      if (!buffer) continue;

      const trackId = clip.trackId;
      const trackNode = mixer.getTrackNode(trackId);
      if (!trackNode) continue;

      const clipOffset = Math.max(0, startTime - clip.startTime);
      const clipStartInBuffer = clip.sourceStart + clipOffset;
      const clipDuration = Math.min(clip.endTime, endTime) - Math.max(clip.startTime, startTime);

      if (clipDuration <= 0) continue;

      const source = offlineContext.createBufferSource();
      source.buffer = buffer;

      const clipGain = offlineContext.createGain();
      clipGain.gain.value = clip.gain;

      const whenStart = Math.max(0, clip.startTime - startTime);
      const sourceOffset = Math.max(0, clipStartInBuffer);

      this.applyFadeToGain(clipGain.gain, clip, clipOffset, clipDuration, whenStart, offlineContext);

      source.connect(clipGain);
      clipGain.connect(trackNode.input as AudioNode);

      try {
        source.start(whenStart, sourceOffset, clipDuration);
      } catch (e) {
        console.warn('Failed to schedule clip for offline render', e);
      }
    }

    const renderedBuffer = await offlineContext.startRendering();

    mixer.dispose();

    return renderedBuffer;
  }

  private applyFadeToGain(
    gainParam: AudioParam,
    clip: AudioClipData,
    clipOffset: number,
    clipDuration: number,
    whenStart: number,
    context: OfflineAudioContext
  ): void {
    const fadeInDuration = clip.fadeIn;
    const fadeOutDuration = clip.fadeOut;
    const baseGain = clip.gain;

    if (fadeInDuration > 0 && clipOffset < fadeInDuration) {
      const remainingFadeIn = fadeInDuration - clipOffset;
      const startGain = (clipOffset / fadeInDuration) * baseGain;
      gainParam.setValueAtTime(startGain, whenStart);
      gainParam.linearRampToValueAtTime(baseGain, whenStart + remainingFadeIn);
    } else {
      gainParam.setValueAtTime(baseGain, whenStart);
    }

    if (fadeOutDuration > 0 && clipOffset + clipDuration > clip.sourceEnd - clip.sourceStart - fadeOutDuration) {
      const fadeOutStartInClip = (clip.sourceEnd - clip.sourceStart) - fadeOutDuration - clipOffset;
      if (fadeOutStartInClip > 0) {
        gainParam.setValueAtTime(baseGain, whenStart + fadeOutStartInClip);
      }
      gainParam.linearRampToValueAtTime(0, whenStart + clipDuration);
    }
  }

  async renderToWav(options: ExportOptions = {}): Promise<ArrayBuffer> {
    const audioBuffer = await this.render(options);
    return WavEncoder.encode(audioBuffer);
  }

  async exportToFile(filename: string, options: ExportOptions = {}): Promise<void> {
    const wavBuffer = await this.renderToWav(options);
    WavEncoder.downloadWAV(wavBuffer, filename);
  }
}

import type { AudioClipData, TrackData, EnvelopeData } from '../models/types';
import { getFadeGain, interpolateEnvelope } from '../models/envelope';
import type { IEffectNode } from './effects';
import { createEffectNode } from './effects';

interface ClipSource {
  clipId: string;
  source: AudioBufferSourceNode;
  gainNode: GainNode;
}

export class TrackAudioNode {
  id: string;
  input: AudioNode;
  output: AudioNode;

  private context: AudioContext | OfflineAudioContext;
  private trackData: TrackData;
  private gainNode: GainNode;
  private panNode: StereoPannerNode;
  private effects: IEffectNode[] = [];
  private clipSources: Map<string, ClipSource> = new Map();
  private audioBuffers: Map<string, AudioBuffer> = new Map();
  private volumeEnvelope?: EnvelopeData;
  private isOffline: boolean;
  private isSolo: boolean = false;
  private isMuted: boolean = false;

  constructor(
    context: AudioContext | OfflineAudioContext,
    trackData: TrackData,
    audioBuffers: Map<string, AudioBuffer>,
    isOffline: boolean = false
  ) {
    this.context = context;
    this.id = trackData.id;
    this.trackData = trackData;
    this.audioBuffers = audioBuffers;
    this.isOffline = isOffline;

    this.gainNode = context.createGain();
    this.gainNode.gain.value = trackData.gain;

    this.panNode = context.createStereoPanner();
    this.panNode.pan.value = trackData.pan;

    this.input = this.gainNode;
    this.output = this.panNode;

    this.gainNode.connect(this.panNode);

    this.isMuted = trackData.muted;
    this.isSolo = trackData.solo;

    if (this.isMuted) {
      this.gainNode.gain.value = 0;
    }
  }

  setEffects(effectDatas: any[]): void {
    this.effects.forEach((e) => e.dispose());
    this.effects = [];

    this.gainNode.disconnect();

    let lastNode: AudioNode = this.gainNode;

    for (const effectData of effectDatas) {
      const effect = createEffectNode(this.context, effectData);
      if (effect) {
        this.effects.push(effect);
        lastNode.connect(effect.input);
        lastNode = effect.output;
      }
    }

    lastNode.connect(this.panNode);
  }

  setVolumeEnvelope(envelope?: EnvelopeData): void {
    this.volumeEnvelope = envelope;
  }

  scheduleClips(clips: AudioClipData[], startTime: number, offset: number = 0): void {
    this.stopAllClips();

    for (const clip of clips) {
      if (clip.muted) continue;
      if (clip.endTime <= startTime) continue;
      if (clip.startTime >= startTime + offset + 10) continue;

      this.scheduleClip(clip, startTime, offset);
    }
  }

  private scheduleClip(clip: AudioClipData, playhead: number, offset: number = 0): void {
    const buffer = this.audioBuffers.get(clip.audioBufferId);
    if (!buffer) return;

    const clipDuration = clip.sourceEnd - clip.sourceStart;
    if (clipDuration <= 0) return;

    const clipStartInPlay = clip.startTime - playhead;
    if (clipStartInPlay + clipDuration <= 0) return;

    const source = this.context.createBufferSource();
    source.buffer = buffer;

    const clipGain = this.context.createGain();
    clipGain.gain.value = clip.gain;

    const fadeDuration = 0.01;
    const now = this.isOffline ? 0 : this.context.currentTime;

    const whenOffset = this.isOffline ? offset : offset + now;

    const playStartInClip = Math.max(0, playhead - clip.startTime);
    const sourceOffset = clip.sourceStart + playStartInClip;
    const playDuration = clipDuration - playStartInClip;
    const startWhen = Math.max(0, clipStartInPlay) + whenOffset;

    source.connect(clipGain);
    clipGain.connect(this.input);

    if (clip.fadeIn > 0 || clip.fadeOut > 0) {
      const fadeInStart = clip.sourceStart;
      const fadeInEnd = clip.sourceStart + clip.fadeIn;
      const fadeOutStart = clip.sourceEnd - clip.fadeOut;
      const fadeOutEnd = clip.sourceEnd;

      const sampleRate = this.context.sampleRate;
      const totalSamples = Math.floor(playDuration * sampleRate);

      if (totalSamples > 0) {
        this.applyFadeEnvelope(source, clipGain, clip, sourceOffset, playDuration, startWhen);
      }
    }

    try {
      source.start(startWhen, sourceOffset, playDuration);
    } catch (e) {
      console.warn('Failed to start clip:', e);
    }

    this.clipSources.set(clip.id, {
      clipId: clip.id,
      source,
      gainNode: clipGain,
    });

    source.onended = () => {
      this.clipSources.delete(clip.id);
    };
  }

  private applyFadeEnvelope(
    source: AudioBufferSourceNode,
    clipGain: GainNode,
    clip: AudioClipData,
    sourceOffset: number,
    duration: number,
    startWhen: number
  ): void {
    const gain = clipGain.gain;
    const baseGain = clip.gain;

    const fadeInEndAbs = clip.startTime + clip.fadeIn;
    const fadeOutStartAbs = clip.endTime - clip.fadeOut;

    const playStartTime = sourceOffset;
    const playEndTime = sourceOffset + duration;

    const absPlayStart = clip.startTime + (sourceOffset - clip.sourceStart);

    if (clip.fadeIn > 0 && absPlayStart < fadeInEndAbs) {
      const fadeInRemaining = fadeInEndAbs - absPlayStart;
      const fadeInStartGain = getFadeGain(
        clip.startTime, clip.endTime, clip.fadeIn, clip.fadeOut, absPlayStart
      ) * baseGain;
      gain.setValueAtTime(Math.max(0, fadeInStartGain), startWhen);
      gain.linearRampToValueAtTime(baseGain, startWhen + fadeInRemaining);
    } else {
      gain.setValueAtTime(baseGain, startWhen);
    }

    if (clip.fadeOut > 0 && absPlayStart + duration > fadeOutStartAbs) {
      const fadeOutDelay = fadeOutStartAbs - absPlayStart;
      const fadeOutEndGain = getFadeGain(
        clip.startTime, clip.endTime, clip.fadeIn, clip.fadeOut, absPlayStart + duration
      ) * baseGain;
      gain.setValueAtTime(baseGain, startWhen + Math.max(0, fadeOutDelay));
      gain.linearRampToValueAtTime(Math.max(0, fadeOutEndGain), startWhen + duration);
    }
  }

  stopAllClips(): void {
    for (const { source, gainNode } of this.clipSources.values()) {
      try {
        source.stop();
      } catch (e) {
        // ignore
      }
      try {
        source.disconnect();
        gainNode.disconnect();
      } catch (e) {
        // ignore
      }
    }
    this.clipSources.clear();
  }

  setGain(gain: number): void {
    if (!this.isMuted) {
      this.gainNode.gain.setTargetAtTime(gain, this.context.currentTime, 0.01);
    }
    this.trackData.gain = gain;
  }

  setPan(pan: number): void {
    this.panNode.pan.setTargetAtTime(pan, this.context.currentTime, 0.01);
    this.trackData.pan = pan;
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    const targetGain = muted ? 0 : this.trackData.gain;
    this.gainNode.gain.setTargetAtTime(targetGain, this.context.currentTime, 0.01);
    this.trackData.muted = muted;
  }

  setSolo(solo: boolean): void {
    this.isSolo = solo;
    this.trackData.solo = solo;
  }

  getSolo(): boolean {
    return this.isSolo;
  }

  setSoloMuted(hasOtherSolo: boolean): void {
    if (hasOtherSolo && !this.isSolo && !this.isMuted) {
      this.gainNode.gain.setTargetAtTime(0, this.context.currentTime, 0.01);
    } else if (!this.isMuted) {
      this.gainNode.gain.setTargetAtTime(this.trackData.gain, this.context.currentTime, 0.01);
    }
  }

  connect(destination: AudioNode): void {
    this.output.connect(destination);
  }

  disconnect(): void {
    this.output.disconnect();
  }

  getEffectNode(effectId: string): IEffectNode | undefined {
    return this.effects.find((e) => e.id === effectId);
  }

  dispose(): void {
    this.stopAllClips();
    this.effects.forEach((e) => e.dispose());
    this.gainNode.disconnect();
    this.panNode.disconnect();
  }
}

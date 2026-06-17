import type { ProjectData, TrackData, AudioClipData } from '../models/types';
import { TrackAudioNode } from './TrackAudioNode';
import type { IEffectNode } from './effects';
import { createEffectNode } from './effects';

export class MixerGraph {
  private context: AudioContext | OfflineAudioContext;
  private project: ProjectData;
  private audioBuffers: Map<string, AudioBuffer>;
  private trackNodes: Map<string, TrackAudioNode> = new Map();
  private masterGain: GainNode;
  private masterEffects: IEffectNode[] = [];
  private destination: AudioNode;
  private isOffline: boolean;

  constructor(
    context: AudioContext | OfflineAudioContext,
    project: ProjectData,
    audioBuffers: Map<string, AudioBuffer>,
    isOffline: boolean = false
  ) {
    this.context = context;
    this.project = project;
    this.audioBuffers = audioBuffers;
    this.isOffline = isOffline;

    this.masterGain = context.createGain();
    this.masterGain.gain.value = 1;

    this.destination = context.destination;
    this.masterGain.connect(this.destination);

    this.buildGraph();
  }

  private buildGraph(): void {
    const tracks = this.getAudioTracks();

    for (const track of tracks) {
      const trackNode = new TrackAudioNode(
        this.context,
        track,
        this.audioBuffers,
        this.isOffline
      );
      this.trackNodes.set(track.id, trackNode);
      trackNode.connect(this.masterGain);

      const effects = this.getEffectsForTrack(track.id);
      trackNode.setEffects(effects);
    }

    this.updateSoloState();
  }

  private getAudioTracks(): TrackData[] {
    const tracks: TrackData[] = [];
    for (const trackId of this.project.tracks) {
      if (trackId === this.project.masterTrackId) continue;
      const track = this.createTrackDataFromId(trackId);
      if (track && track.type === 'audio') {
        tracks.push(track);
      }
    }
    return tracks;
  }

  private createTrackDataFromId(trackId: string): TrackData | null {
    const clips = Object.values(this.project.clips).filter(
      (c) => (c as AudioClipData).trackId === trackId
    );
    const effects = Object.values(this.project.effects).filter(() => false);

    if (clips.length === 0 && trackId !== this.project.masterTrackId) {
      const track: TrackData = {
        id: trackId,
        type: 'audio',
        name: `Track ${trackId.slice(0, 4)}`,
        color: '#4F46E5',
        gain: 1,
        pan: 0,
        muted: false,
        solo: false,
        clips: clips.map((c) => c.id),
        effects: [],
      };
      return track;
    }

    if (clips.length > 0) {
      const firstClip = clips[0] as AudioClipData;
      return {
        id: trackId,
        type: 'audio',
        name: `Track ${trackId.slice(0, 4)}`,
        color: '#4F46E5',
        gain: 1,
        pan: 0,
        muted: false,
        solo: false,
        clips: clips.map((c) => c.id),
        effects: [],
      };
    }

    return null;
  }

  private getEffectsForTrack(trackId: string): any[] {
    return [];
  }

  schedulePlayback(playhead: number, offset: number = 0): void {
    for (const [trackId, trackNode] of this.trackNodes) {
      const clips = Object.values(this.project.clips).filter(
        (c) => (c as AudioClipData).trackId === trackId
      ) as AudioClipData[];
      trackNode.scheduleClips(clips, playhead, offset);
    }
  }

  stopAll(): void {
    for (const trackNode of this.trackNodes.values()) {
      trackNode.stopAllClips();
    }
  }

  setTrackGain(trackId: string, gain: number): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      trackNode.setGain(gain);
    }
  }

  setTrackPan(trackId: string, pan: number): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      trackNode.setPan(pan);
    }
  }

  setTrackMute(trackId: string, muted: boolean): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      trackNode.setMuted(muted);
    }
  }

  setTrackSolo(trackId: string, solo: boolean): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      trackNode.setSolo(solo);
    }
    this.updateSoloState();
  }

  private updateSoloState(): void {
    let hasSolo = false;
    for (const trackNode of this.trackNodes.values()) {
      if (trackNode.getSolo()) {
        hasSolo = true;
        break;
      }
    }

    for (const trackNode of this.trackNodes.values()) {
      trackNode.setSoloMuted(hasSolo);
    }
  }

  setMasterGain(gain: number): void {
    this.masterGain.gain.setTargetAtTime(gain, this.context.currentTime, 0.01);
  }

  getMasterGain(): GainNode {
    return this.masterGain;
  }

  getTrackNode(trackId: string): TrackAudioNode | undefined {
    return this.trackNodes.get(trackId);
  }

  addTrack(trackId: string, trackData: TrackData): void {
    if (this.trackNodes.has(trackId)) return;
    const trackNode = new TrackAudioNode(
      this.context,
      trackData,
      this.audioBuffers,
      this.isOffline
    );
    this.trackNodes.set(trackId, trackNode);
    trackNode.connect(this.masterGain);
    this.updateSoloState();
  }

  removeTrack(trackId: string): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      trackNode.dispose();
      trackNode.disconnect();
      this.trackNodes.delete(trackId);
    }
    this.updateSoloState();
  }

  refreshTrackEffects(trackId: string, effects: any[]): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      trackNode.setEffects(effects);
    }
  }

  setEffectParam(trackId: string, effectId: string, param: string, value: number): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      const effect = trackNode.getEffectNode(effectId);
      if (effect) {
        effect.setParam(param, value);
      }
    }
  }

  setEffectBypass(trackId: string, effectId: string, bypassed: boolean): void {
    const trackNode = this.trackNodes.get(trackId);
    if (trackNode) {
      const effect = trackNode.getEffectNode(effectId);
      if (effect) {
        effect.setBypass(bypassed);
      }
    }
  }

  dispose(): void {
    for (const trackNode of this.trackNodes.values()) {
      trackNode.dispose();
    }
    this.trackNodes.clear();
    for (const effect of this.masterEffects) {
      effect.dispose();
    }
    this.masterEffects = [];
    this.masterGain.disconnect();
  }

  getContext(): AudioContext | OfflineAudioContext {
    return this.context;
  }
}

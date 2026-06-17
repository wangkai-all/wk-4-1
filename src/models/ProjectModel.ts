import type {
  ProjectData,
  TrackData,
  ClipData,
  EffectData,
  EnvelopeData,
  MarkerData,
  ID,
  Point,
} from './types';
import { createTrack, createAudioClip, createEffect } from './factories';

export class ProjectModel {
  private data: ProjectData;

  constructor(data: ProjectData) {
    this.data = data;
  }

  getData(): ProjectData {
    return { ...this.data };
  }

  getTrack(trackId: ID): TrackData | undefined {
    if (trackId === this.data.masterTrackId) {
      return this.getMasterTrack();
    }
    return undefined;
  }

  getMasterTrack(): TrackData {
    const effects = this.data.effects;
    const track: TrackData = {
      id: this.data.masterTrackId,
      type: 'master',
      name: 'Master',
      color: '#6B7280',
      gain: 1,
      pan: 0,
      muted: false,
      solo: false,
      clips: [],
      effects: Object.values(effects)
        .filter((e) => false)
        .map((e) => e.id),
    };
    return track;
  }

  getAudioTracks(): TrackData[] {
    return this.data.tracks
      .filter((id) => id !== this.data.masterTrackId)
      .map((id) => this.getTrack(id)!)
      .filter((t) => t.type === 'audio');
  }

  getClip(clipId: ID): ClipData | undefined {
    return this.data.clips[clipId];
  }

  getClipsForTrack(trackId: ID): ClipData[] {
    const track = this.getTrack(trackId);
    if (!track) return [];
    return track.clips
      .map((id) => this.data.clips[id])
      .filter(Boolean)
      .sort((a, b) => a.startTime - b.startTime);
  }

  addTrack(name: string): TrackData {
    const track = createTrack(name);
    this.data.tracks.push(track.id);
    this.updateDuration();
    return track;
  }

  removeTrack(trackId: ID): void {
    if (trackId === this.data.masterTrackId) return;
    const track = this.getTrack(trackId);
    if (!track) return;

    track.clips.forEach((clipId) => {
      delete this.data.clips[clipId];
    });

    this.data.tracks = this.data.tracks.filter((id) => id !== trackId);
    this.updateDuration();
  }

  addClip(
    trackId: ID,
    audioBufferId: string,
    startTime: number,
    sourceDuration: number,
    name?: string
  ): ClipData {
    const clip = createAudioClip(trackId, audioBufferId, startTime, sourceDuration, name);
    this.data.clips[clip.id] = clip;
    const track = this.getTrack(trackId);
    if (track) {
      track.clips.push(clip.id);
    }
    this.updateDuration();
    return clip;
  }

  removeClip(clipId: ID): void {
    const clip = this.data.clips[clipId];
    if (!clip) return;
    const track = this.getTrack(clip.trackId);
    if (track) {
      track.clips = track.clips.filter((id) => id !== clipId);
    }
    delete this.data.clips[clipId];
    this.updateDuration();
  }

  moveClip(clipId: ID, newStartTime: number): void {
    const clip = this.data.clips[clipId];
    if (!clip) return;
    const duration = clip.endTime - clip.startTime;
    clip.startTime = Math.max(0, newStartTime);
    clip.endTime = clip.startTime + duration;
    this.updateDuration();
  }

  splitClip(clipId: ID, splitTime: number): [ClipData, ClipData] | null {
    const clip = this.data.clips[clipId];
    if (!clip) return null;
    if (splitTime <= clip.startTime || splitTime >= clip.endTime) return null;

    const leftDuration = splitTime - clip.startTime;
    const rightDuration = clip.endTime - splitTime;
    const leftSourceEnd = clip.sourceStart + leftDuration;

    const leftClip: ClipData = {
      ...clip,
      id: clip.id,
      endTime: splitTime,
      sourceEnd: leftSourceEnd,
      fadeOut: 0,
    };

    const rightClip: ClipData = {
      ...clip,
      id: '',
      startTime: splitTime,
      sourceStart: leftSourceEnd,
      fadeIn: 0,
    };
    rightClip.id = '';
    Object.assign(rightClip, { id: '' });

    const track = this.getTrack(clip.trackId);
    if (!track) return null;

    this.data.clips[clip.id] = leftClip;

    const newRightClip = this.addClip(
      clip.trackId,
      clip.audioBufferId,
      splitTime,
      rightDuration,
      clip.name + ' (2)'
    );
    newRightClip.sourceStart = leftSourceEnd;
    newRightClip.sourceEnd = clip.sourceEnd;
    newRightClip.gain = clip.gain;

    return [leftClip, newRightClip];
  }

  trimClipStart(clipId: ID, newStart: number): void {
    const clip = this.data.clips[clipId];
    if (!clip) return;
    if (newStart >= clip.endTime) return;

    const delta = newStart - clip.startTime;
    clip.startTime = newStart;
    clip.sourceStart += delta;
  }

  trimClipEnd(clipId: ID, newEnd: number): void {
    const clip = this.data.clips[clipId];
    if (!clip) return;
    if (newEnd <= clip.startTime) return;

    const delta = clip.endTime - newEnd;
    clip.endTime = newEnd;
    clip.sourceEnd -= delta;
  }

  setClipFadeIn(clipId: ID, fadeIn: number): void {
    const clip = this.data.clips[clipId];
    if (!clip) return;
    clip.fadeIn = Math.max(0, Math.min(fadeIn, clip.endTime - clip.startTime));
  }

  setClipFadeOut(clipId: ID, fadeOut: number): void {
    const clip = this.data.clips[clipId];
    if (!clip) return;
    clip.fadeOut = Math.max(0, Math.min(fadeOut, clip.endTime - clip.startTime));
  }

  setClipGain(clipId: ID, gain: number): void {
    const clip = this.data.clips[clipId];
    if (clip) clip.gain = gain;
  }

  setTrackGain(trackId: ID, gain: number): void {
    const track = this.getTrack(trackId);
    if (track) track.gain = gain;
  }

  setTrackMute(trackId: ID, muted: boolean): void {
    const track = this.getTrack(trackId);
    if (track) track.muted = muted;
  }

  setTrackSolo(trackId: ID, solo: boolean): void {
    const track = this.getTrack(trackId);
    if (track) track.solo = solo;
  }

  addEffect(trackId: ID, type: EffectData['type']): EffectData {
    const effect = createEffect(type);
    this.data.effects[effect.id] = effect;
    const track = this.getTrack(trackId);
    if (track) {
      track.effects.push(effect.id);
    }
    return effect;
  }

  removeEffect(trackId: ID, effectId: ID): void {
    const track = this.getTrack(trackId);
    if (track) {
      track.effects = track.effects.filter((id) => id !== effectId);
    }
    delete this.data.effects[effectId];
  }

  getEffect(effectId: ID): EffectData | undefined {
    return this.data.effects[effectId];
  }

  getEffectsForTrack(trackId: ID): EffectData[] {
    const track = this.getTrack(trackId);
    if (!track) return [];
    return track.effects
      .map((id) => this.data.effects[id])
      .filter(Boolean);
  }

  setEffectParam(effectId: ID, paramName: string, value: number): void {
    const effect = this.data.effects[effectId];
    if (effect) {
      effect.params[paramName] = value;
    }
  }

  toggleEffectBypass(effectId: ID): void {
    const effect = this.data.effects[effectId];
    if (effect) {
      effect.bypassed = !effect.bypassed;
    }
  }

  getEnvelope(envelopeId: ID): EnvelopeData | undefined {
    return this.data.envelopes[envelopeId];
  }

  addEnvelopePoint(envelopeId: ID, point: Point): void {
    const env = this.data.envelopes[envelopeId];
    if (!env) return;
    env.points.push(point);
    env.points.sort((a, b) => a.time - b.time);
  }

  removeEnvelopePoint(envelopeId: ID, index: number): void {
    const env = this.data.envelopes[envelopeId];
    if (!env) return;
    env.points.splice(index, 1);
  }

  moveEnvelopePoint(envelopeId: ID, index: number, point: Point): void {
    const env = this.data.envelopes[envelopeId];
    if (!env || index < 0 || index >= env.points.length) return;
    env.points[index] = point;
    env.points.sort((a, b) => a.time - b.time);
  }

  addMarker(time: number, name: string, isChapter: boolean = false): MarkerData {
    const marker: MarkerData = {
      id: '',
      time,
      name,
      isChapter,
    };
    marker.id = '';
    Object.assign(marker, { id: '' });

    const newMarker: MarkerData = {
      id: '',
      time,
      name,
      isChapter,
    };
    newMarker.id = '';

    this.data.markers.push(marker);
    this.data.markers.sort((a, b) => a.time - b.time);
    return marker;
  }

  removeMarker(markerId: ID): void {
    this.data.markers = this.data.markers.filter((m) => m.id !== markerId);
  }

  getMarkers(): MarkerData[] {
    return [...this.data.markers].sort((a, b) => a.time - b.time);
  }

  getDuration(): number {
    return this.data.duration;
  }

  private updateDuration(): void {
    let maxEnd = 0;
    for (const clip of Object.values(this.data.clips)) {
      if (clip.endTime > maxEnd) {
        maxEnd = clip.endTime;
      }
    }
    this.data.duration = Math.ceil(maxEnd + 1);
  }

  updateTimestamp(): void {
    this.data.updatedAt = Date.now();
  }
}

import { v4 as uuid } from 'uuid';
import type {
  ID,
  ProjectData,
  TrackData,
  AudioClipData,
  EnvelopeData,
  EffectData,
  MarkerData,
  Point,
} from './types';

export function createId(): ID {
  return uuid();
}

export function createProject(
  name: string,
  sampleRate: number = 44100
): ProjectData {
  const masterId = createId();
  const masterTrack = createTrack('master', 'master', masterId);
  masterTrack.id = masterId;

  return {
    id: createId(),
    name,
    sampleRate,
    duration: 0,
    timeSignature: [4, 4],
    tempo: 120,
    tracks: [masterId],
    clips: {},
    effects: {},
    envelopes: {},
    markers: [],
    masterTrackId: masterId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function createTrack(
  name: string,
  type: TrackData['type'] = 'audio',
  id?: ID
): TrackData {
  return {
    id: id ?? createId(),
    type,
    name,
    color: getRandomTrackColor(),
    gain: 1,
    pan: 0,
    muted: false,
    solo: false,
    clips: [],
    effects: [],
  };
}

export function createAudioClip(
  trackId: ID,
  audioBufferId: ID,
  startTime: number,
  sourceDuration: number,
  name?: string
): AudioClipData {
  return {
    id: createId(),
    type: 'audio',
    name: name ?? `Clip ${Math.floor(Math.random() * 1000)}`,
    trackId,
    startTime,
    endTime: startTime + sourceDuration,
    sourceStart: 0,
    sourceEnd: sourceDuration,
    audioBufferId,
    fadeIn: 0,
    fadeOut: 0,
    gain: 1,
    muted: false,
  };
}

export function createEnvelope(
  minValue: number = 0,
  maxValue: number = 1,
  points: Point[] = []
): EnvelopeData {
  return {
    id: createId(),
    points,
    interpolation: 'linear',
    minValue,
    maxValue,
  };
}

export function createEffect(type: EffectData['type'], name?: string): EffectData {
  const params = getDefaultEffectParams(type);
  return {
    id: createId(),
    type,
    name: name ?? getEffectDefaultName(type),
    bypassed: false,
    params,
  };
}

export function createMarker(
  time: number,
  name: string,
  isChapter: boolean = false
): MarkerData {
  return {
    id: createId(),
    time,
    name,
    isChapter,
  };
}

function getDefaultEffectParams(type: EffectData['type']): Record<string, number> {
  switch (type) {
    case 'gain':
      return { gain: 1 };
    case 'compressor':
      return {
        threshold: -24,
        ratio: 4,
        attack: 0.003,
        release: 0.25,
        knee: 30,
      };
    case 'eq':
      return {
        lowGain: 0,
        midGain: 0,
        highGain: 0,
        lowFreq: 200,
        highFreq: 2000,
        Q: 1,
      };
    case 'noiseReduction':
      return {
        threshold: -40,
        reduction: 12,
        attack: 0.01,
        release: 0.1,
      };
    default:
      return {};
  }
}

function getEffectDefaultName(type: EffectData['type']): string {
  const names: Record<EffectData['type'], string> = {
    gain: '增益',
    compressor: '压缩器',
    eq: '均衡器',
    noiseReduction: '降噪',
  };
  return names[type] || type;
}

const TRACK_COLORS = [
  '#4F46E5',
  '#059669',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0891B2',
  '#BE185D',
  '#65A30D',
];

export function getRandomTrackColor(): string {
  return TRACK_COLORS[Math.floor(Math.random() * TRACK_COLORS.length)];
}

export function cloneEnvelope(envelope: EnvelopeData): EnvelopeData {
  return {
    ...envelope,
    id: createId(),
    points: envelope.points.map((p) => ({ ...p })),
  };
}

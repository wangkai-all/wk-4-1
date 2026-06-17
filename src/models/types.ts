export type ID = string;

export interface Point {
  time: number;
  value: number;
}

export type InterpolationType = 'linear' | 'step' | 'exponential';

export interface EnvelopeData {
  id: ID;
  points: Point[];
  interpolation: InterpolationType;
  minValue: number;
  maxValue: number;
}

export type ClipType = 'audio' | 'midi';

export interface AudioClipData {
  id: ID;
  type: 'audio';
  name: string;
  trackId: ID;
  startTime: number;
  endTime: number;
  sourceStart: number;
  sourceEnd: number;
  audioBufferId: ID;
  fadeIn: number;
  fadeOut: number;
  gain: number;
  muted: boolean;
}

export type ClipData = AudioClipData;

export type EffectType = 'gain' | 'compressor' | 'eq' | 'noiseReduction';

export interface EffectData {
  id: ID;
  type: EffectType;
  name: string;
  bypassed: boolean;
  params: Record<string, number>;
}

export type TrackType = 'audio' | 'bus' | 'master';

export interface TrackData {
  id: ID;
  type: TrackType;
  name: string;
  color: string;
  gain: number;
  pan: number;
  muted: boolean;
  solo: boolean;
  clips: ID[];
  effects: ID[];
  volumeEnvelopeId?: ID;
}

export interface MarkerData {
  id: ID;
  time: number;
  name: string;
  color?: string;
  isChapter?: boolean;
}

export interface ProjectData {
  id: ID;
  name: string;
  sampleRate: number;
  duration: number;
  timeSignature: [number, number];
  tempo: number;
  tracks: ID[];
  clips: Record<ID, ClipData>;
  effects: Record<ID, EffectData>;
  envelopes: Record<ID, EnvelopeData>;
  markers: MarkerData[];
  masterTrackId: ID;
  createdAt: number;
  updatedAt: number;
}

export interface AudioBufferRef {
  id: ID;
  name: string;
  duration: number;
  sampleRate: number;
  numberOfChannels: number;
  size: number;
}

export type SnapMode = 'none' | 'grid' | 'clip' | 'beat';

export interface TimelineState {
  playhead: number;
  scrollX: number;
  scrollY: number;
  zoomX: number;
  zoomY: number;
  snapMode: SnapMode;
  snapValue: number;
  selectedClips: ID[];
  selectedTracks: ID[];
  selectedMarkers: ID[];
}

export interface WaveformPeaks {
  min: Float32Array;
  max: Float32Array;
  samplesPerPixel: number;
  length: number;
}

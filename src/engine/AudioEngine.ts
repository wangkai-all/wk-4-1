import type { ProjectData, TrackData, AudioClipData } from '../models/types';
import { MixerGraph } from './MixerGraph';
import { Transport } from './Transport';

export class AudioEngine {
  private context: AudioContext;
  private project: ProjectData;
  private audioBuffers: Map<string, AudioBuffer> = new Map();
  private mixer: MixerGraph;
  private transport: Transport;
  private isInitialized: boolean = false;

  constructor(project: ProjectData) {
    this.project = project;
    this.context = new AudioContext({
      sampleRate: project.sampleRate,
    });
    this.mixer = new MixerGraph(this.context, project, this.audioBuffers);
    this.transport = new Transport(this.context, project);
    this.transport.setMixer(this.mixer);
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;

    if (this.context.state === 'suspended') {
      await this.context.resume();
    }

    this.isInitialized = true;
  }

  getContext(): AudioContext {
    return this.context;
  }

  getMixer(): MixerGraph {
    return this.mixer;
  }

  getTransport(): Transport {
    return this.transport;
  }

  getProject(): ProjectData {
    return this.project;
  }

  async loadAudioBuffer(id: string, arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
    const audioBuffer = await this.context.decodeAudioData(arrayBuffer.slice(0));
    this.audioBuffers.set(id, audioBuffer);
    return audioBuffer;
  }

  getAudioBuffer(id: string): AudioBuffer | undefined {
    return this.audioBuffers.get(id);
  }

  hasAudioBuffer(id: string): boolean {
    return this.audioBuffers.has(id);
  }

  async addAudioBuffer(id: string, audioBuffer: AudioBuffer): Promise<void> {
    this.audioBuffers.set(id, audioBuffer);
  }

  removeAudioBuffer(id: string): void {
    this.audioBuffers.delete(id);
  }

  setMasterGain(gain: number): void {
    this.mixer.setMasterGain(gain);
  }

  play(): void {
    this.transport.play();
  }

  pause(): void {
    this.transport.pause();
  }

  stop(): void {
    this.transport.stop();
  }

  togglePlay(): void {
    this.transport.togglePlay();
  }

  seek(time: number): void {
    this.transport.seekTo(time);
  }

  getCurrentTime(): number {
    return this.transport.getCurrentTime();
  }

  getTransportState(): string {
    return this.transport.getState();
  }

  refreshProject(project: ProjectData): void {
    this.project = project;
  }

  scheduleRealtimeClips(): void {
    if (this.transport.getState() === 'playing') {
      const currentTime = this.transport.getCurrentTime();
      this.mixer.schedulePlayback(currentTime, 0.05);
    }
  }

  dispose(): void {
    this.transport.dispose();
    this.mixer.dispose();
    this.audioBuffers.clear();
    if (this.context.state !== 'closed') {
      this.context.close().catch(() => {});
    }
  }
}

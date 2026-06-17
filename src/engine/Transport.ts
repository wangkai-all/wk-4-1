import type { ProjectData } from '../models/types';
import { MixerGraph } from './MixerGraph';

export type TransportState = 'stopped' | 'playing' | 'paused';

export interface TransportListener {
  onTimeUpdate?: (time: number) => void;
  onStateChange?: (state: TransportState) => void;
}

export class Transport {
  private context: AudioContext;
  private state: TransportState = 'stopped';
  private playhead: number = 0;
  private contextStartTime: number = 0;
  private playheadAtStart: number = 0;
  private listeners: Set<TransportListener> = new Set();
  private animationFrameId: number | null = null;
  private mixer: MixerGraph | null = null;
  private project: ProjectData;

  constructor(context: AudioContext, project: ProjectData) {
    this.context = context;
    this.project = project;
  }

  setMixer(mixer: MixerGraph): void {
    this.mixer = mixer;
  }

  getState(): TransportState {
    return this.state;
  }

  getCurrentTime(): number {
    if (this.state === 'playing') {
      return this.playheadAtStart + (this.context.currentTime - this.contextStartTime);
    }
    return this.playhead;
  }

  setPlayhead(time: number): void {
    const wasPlaying = this.state === 'playing';

    if (wasPlaying && this.mixer) {
      this.mixer.stopAll();
    }

    this.playhead = Math.max(0, time);

    if (wasPlaying && this.mixer) {
      this.contextStartTime = this.context.currentTime;
      this.playheadAtStart = this.playhead;
      this.mixer.schedulePlayback(this.playhead, 0.05);
    }

    this.notifyTimeUpdate();
  }

  play(): void {
    if (this.state === 'playing') return;
    if (!this.mixer) return;

    if (this.playhead >= this.project.duration) {
      this.playhead = 0;
    }

    this.contextStartTime = this.context.currentTime;
    this.playheadAtStart = this.playhead;

    if (this.context.state === 'suspended') {
      this.context.resume();
    }

    this.mixer.schedulePlayback(this.playhead, 0.05);

    this.state = 'playing';
    this.notifyStateChange();
    this.startAnimationFrame();
  }

  pause(): void {
    if (this.state !== 'playing') return;

    this.playhead = this.getCurrentTime();

    if (this.mixer) {
      this.mixer.stopAll();
    }

    this.state = 'paused';
    this.notifyStateChange();
    this.stopAnimationFrame();
  }

  stop(): void {
    if (this.mixer) {
      this.mixer.stopAll();
    }

    this.playhead = 0;
    this.state = 'stopped';
    this.notifyStateChange();
    this.notifyTimeUpdate();
    this.stopAnimationFrame();
  }

  togglePlay(): void {
    if (this.state === 'playing') {
      this.pause();
    } else {
      this.play();
    }
  }

  rewind(): void {
    this.setPlayhead(0);
  }

  seekTo(time: number): void {
    this.setPlayhead(time);
  }

  seekForward(seconds: number): void {
    this.setPlayhead(this.getCurrentTime() + seconds);
  }

  seekBackward(seconds: number): void {
    this.setPlayhead(Math.max(0, this.getCurrentTime() - seconds));
  }

  addListener(listener: TransportListener): void {
    this.listeners.add(listener);
  }

  removeListener(listener: TransportListener): void {
    this.listeners.delete(listener);
  }

  private startAnimationFrame(): void {
    if (this.animationFrameId !== null) return;

    const tick = () => {
      if (this.state === 'playing') {
        const currentTime = this.getCurrentTime();

        if (currentTime >= this.project.duration) {
          this.stop();
          return;
        }

        this.notifyTimeUpdate();
        this.animationFrameId = requestAnimationFrame(tick);
      }
    };

    this.animationFrameId = requestAnimationFrame(tick);
  }

  private stopAnimationFrame(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  private notifyTimeUpdate(): void {
    const time = this.getCurrentTime();
    for (const listener of this.listeners) {
      listener.onTimeUpdate?.(time);
    }
  }

  private notifyStateChange(): void {
    for (const listener of this.listeners) {
      listener.onStateChange?.(this.state);
    }
  }

  dispose(): void {
    this.stopAnimationFrame();
    this.listeners.clear();
  }
}

import type { EffectData } from '../../models/types';

export interface IEffectNode {
  id: string;
  type: EffectData['type'];
  input: AudioNode;
  output: AudioNode;
  bypassed: boolean;
  connect(destination: AudioNode): void;
  disconnect(): void;
  setParam(name: string, value: number): void;
  setBypass(bypassed: boolean): void;
  dispose(): void;
}

export abstract class EffectNodeBase implements IEffectNode {
  id: string;
  type: EffectData['type'];
  input: AudioNode;
  output: AudioNode;
  bypassed: boolean = false;

  protected context: AudioContext | OfflineAudioContext;
  protected bypassGain: GainNode;
  protected wetGain: GainNode;

  constructor(
    context: AudioContext | OfflineAudioContext,
    id: string,
    type: EffectData['type']
  ) {
    this.context = context;
    this.id = id;
    this.type = type;

    this.bypassGain = context.createGain();
    this.bypassGain.gain.value = 0;
    this.wetGain = context.createGain();
    this.wetGain.gain.value = 1;

    this.input = context.createGain();
    this.output = context.createGain();

    this.input.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.input.connect(this.bypassGain);
    this.bypassGain.connect(this.output);
  }

  connect(destination: AudioNode): void {
    this.output.connect(destination);
  }

  disconnect(): void {
    this.output.disconnect();
  }

  setBypass(bypassed: boolean): void {
    this.bypassed = bypassed;
    const now = this.context.currentTime;
    if (bypassed) {
      this.bypassGain.gain.setTargetAtTime(1, now, 0.01);
      this.wetGain.gain.setTargetAtTime(0, now, 0.01);
    } else {
      this.bypassGain.gain.setTargetAtTime(0, now, 0.01);
      this.wetGain.gain.setTargetAtTime(1, now, 0.01);
    }
  }

  abstract setParam(name: string, value: number): void;

  dispose(): void {
    try {
      this.input.disconnect();
      this.output.disconnect();
      this.bypassGain.disconnect();
      this.wetGain.disconnect();
    } catch (e) {
      // ignore
    }
  }
}

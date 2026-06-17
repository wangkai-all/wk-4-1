import { EffectNodeBase } from './EffectNodeBase';

export class EQEffectNode extends EffectNodeBase {
  private lowFilter: BiquadFilterNode;
  private midFilter: BiquadFilterNode;
  private highFilter: BiquadFilterNode;

  constructor(context: AudioContext | OfflineAudioContext, id: string) {
    super(context, id, 'eq');

    this.lowFilter = context.createBiquadFilter();
    this.lowFilter.type = 'lowshelf';
    this.lowFilter.frequency.value = 200;
    this.lowFilter.gain.value = 0;

    this.midFilter = context.createBiquadFilter();
    this.midFilter.type = 'peaking';
    this.midFilter.frequency.value = 1000;
    this.midFilter.Q.value = 1;
    this.midFilter.gain.value = 0;

    this.highFilter = context.createBiquadFilter();
    this.highFilter.type = 'highshelf';
    this.highFilter.frequency.value = 2000;
    this.highFilter.gain.value = 0;

    this.wetGain.disconnect();
    this.wetGain.connect(this.lowFilter);
    this.lowFilter.connect(this.midFilter);
    this.midFilter.connect(this.highFilter);
    this.highFilter.connect(this.output);
  }

  setParam(name: string, value: number): void {
    const now = this.context.currentTime;
    switch (name) {
      case 'lowGain':
        this.lowFilter.gain.setTargetAtTime(value, now, 0.02);
        break;
      case 'midGain':
        this.midFilter.gain.setTargetAtTime(value, now, 0.02);
        break;
      case 'highGain':
        this.highFilter.gain.setTargetAtTime(value, now, 0.02);
        break;
      case 'lowFreq':
        this.lowFilter.frequency.setTargetAtTime(value, now, 0.02);
        break;
      case 'highFreq':
        this.highFilter.frequency.setTargetAtTime(value, now, 0.02);
        break;
      case 'Q':
        this.midFilter.Q.setTargetAtTime(value, now, 0.02);
        break;
    }
  }

  override dispose(): void {
    this.lowFilter.disconnect();
    this.midFilter.disconnect();
    this.highFilter.disconnect();
    super.dispose();
  }
}

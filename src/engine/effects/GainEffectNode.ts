import { EffectNodeBase } from './EffectNodeBase';

export class GainEffectNode extends EffectNodeBase {
  private gainNode: GainNode;

  constructor(context: AudioContext | OfflineAudioContext, id: string) {
    super(context, id, 'gain');

    this.gainNode = context.createGain();
    this.gainNode.gain.value = 1;

    this.wetGain.disconnect();
    this.wetGain.connect(this.gainNode);
    this.gainNode.connect(this.output);
  }

  setParam(name: string, value: number): void {
    switch (name) {
      case 'gain':
        this.gainNode.gain.setTargetAtTime(value, this.context.currentTime, 0.01);
        break;
    }
  }

  override dispose(): void {
    this.gainNode.disconnect();
    super.dispose();
  }
}

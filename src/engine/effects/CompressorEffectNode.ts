import { EffectNodeBase } from './EffectNodeBase';

export class CompressorEffectNode extends EffectNodeBase {
  private compressor: DynamicsCompressorNode;

  constructor(context: AudioContext | OfflineAudioContext, id: string) {
    super(context, id, 'compressor');

    this.compressor = context.createDynamicsCompressor();
    this.compressor.threshold.value = -24;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.25;
    this.compressor.knee.value = 30;

    this.wetGain.disconnect();
    this.wetGain.connect(this.compressor);
    this.compressor.connect(this.output);
  }

  setParam(name: string, value: number): void {
    const now = this.context.currentTime;
    switch (name) {
      case 'threshold':
        this.compressor.threshold.setTargetAtTime(value, now, 0.01);
        break;
      case 'ratio':
        this.compressor.ratio.setTargetAtTime(value, now, 0.01);
        break;
      case 'attack':
        this.compressor.attack.setTargetAtTime(value, now, 0.01);
        break;
      case 'release':
        this.compressor.release.setTargetAtTime(value, now, 0.01);
        break;
      case 'knee':
        this.compressor.knee.setTargetAtTime(value, now, 0.01);
        break;
    }
  }

  getReduction(): number {
    return (this.compressor.reduction as any).value ?? 0;
  }

  override dispose(): void {
    this.compressor.disconnect();
    super.dispose();
  }
}

import { EffectNodeBase } from './EffectNodeBase';

export class NoiseReductionEffectNode extends EffectNodeBase {
  private noiseGate: GainNode;
  private threshold: number = -40;
  private reduction: number = 12;
  private attack: number = 0.01;
  private release: number = 0.1;
  private analyzer: AnalyserNode;
  private dataArray: Float32Array;

  constructor(context: AudioContext | OfflineAudioContext, id: string) {
    super(context, id, 'noiseReduction');

    this.noiseGate = context.createGain();
    this.noiseGate.gain.value = 1;

    this.analyzer = context.createAnalyser();
    this.analyzer.fftSize = 2048;
    this.dataArray = new Float32Array(this.analyzer.fftSize);

    this.wetGain.disconnect();
    this.wetGain.connect(this.analyzer);
    this.analyzer.connect(this.noiseGate);
    this.noiseGate.connect(this.output);
  }

  setParam(name: string, value: number): void {
    switch (name) {
      case 'threshold':
        this.threshold = value;
        break;
      case 'reduction':
        this.reduction = value;
        break;
      case 'attack':
        this.attack = value;
        break;
      case 'release':
        this.release = value;
        break;
    }
  }

  processFrame(): void {
    this.analyzer.getFloatTimeDomainData(this.dataArray as any);
    let sum = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      sum += this.dataArray[i] * this.dataArray[i];
    }
    const rms = Math.sqrt(sum / this.dataArray.length);
    const db = rms > 0 ? 20 * Math.log10(rms) : -100;

    const targetGain = db < this.threshold
      ? Math.pow(10, -this.reduction / 20)
      : 1;

    const now = this.context.currentTime;
    const timeConstant = targetGain < this.noiseGate.gain.value ? this.attack : this.release;
    this.noiseGate.gain.setTargetAtTime(targetGain, now, timeConstant);
  }

  override dispose(): void {
    this.noiseGate.disconnect();
    this.analyzer.disconnect();
    super.dispose();
  }
}

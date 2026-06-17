import type { EffectData } from '../../models/types';
import type { IEffectNode } from './EffectNodeBase';
import { GainEffectNode } from './GainEffectNode';
import { CompressorEffectNode } from './CompressorEffectNode';
import { EQEffectNode } from './EQEffectNode';
import { NoiseReductionEffectNode } from './NoiseReductionEffectNode';

export type EffectNodeConstructor = new (
  context: AudioContext | OfflineAudioContext,
  id: string
) => IEffectNode;

const effectRegistry: Map<EffectData['type'], EffectNodeConstructor> = new Map();

export function registerEffectType(
  type: EffectData['type'],
  ctor: EffectNodeConstructor
): void {
  effectRegistry.set(type, ctor);
}

export function createEffectNode(
  context: AudioContext | OfflineAudioContext,
  effectData: EffectData
): IEffectNode | null {
  const Ctor = effectRegistry.get(effectData.type);
  if (!Ctor) {
    console.warn(`Unknown effect type: ${effectData.type}`);
    return null;
  }
  const node = new Ctor(context, effectData.id);
  node.setBypass(effectData.bypassed);
  for (const [key, value] of Object.entries(effectData.params)) {
    node.setParam(key, value);
  }
  return node;
}

registerEffectType('gain', GainEffectNode);
registerEffectType('compressor', CompressorEffectNode);
registerEffectType('eq', EQEffectNode);
registerEffectType('noiseReduction', NoiseReductionEffectNode);

export type { IEffectNode } from './EffectNodeBase';
export { EffectNodeBase } from './EffectNodeBase';
export { GainEffectNode } from './GainEffectNode';
export { CompressorEffectNode } from './CompressorEffectNode';
export { EQEffectNode } from './EQEffectNode';
export { NoiseReductionEffectNode } from './NoiseReductionEffectNode';

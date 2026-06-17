import type { Point, EnvelopeData, InterpolationType } from './types';

export function interpolateEnvelope(
  points: Point[],
  time: number,
  interpolation: InterpolationType = 'linear',
  minValue: number = 0,
  maxValue: number = 1
): number {
  if (points.length === 0) return minValue;
  if (time <= points[0].time) return points[0].value;
  if (time >= points[points.length - 1].time) return points[points.length - 1].value;

  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (time >= p1.time && time <= p2.time) {
      const t = (time - p1.time) / (p2.time - p1.time);
      switch (interpolation) {
        case 'step':
          return p1.value;
        case 'exponential':
          return p1.value * Math.pow(p2.value / p1.value, t);
        case 'linear':
        default:
          return p1.value + (p2.value - p1.value) * t;
      }
    }
  }

  return minValue;
}

export function sampleEnvelope(
  envelope: EnvelopeData,
  startTime: number,
  endTime: number,
  sampleCount: number
): Float32Array {
  const result = new Float32Array(sampleCount);
  const step = (endTime - startTime) / (sampleCount - 1);

  for (let i = 0; i < sampleCount; i++) {
    const time = startTime + i * step;
    result[i] = interpolateEnvelope(
      envelope.points,
      time,
      envelope.interpolation,
      envelope.minValue,
      envelope.maxValue
    );
  }

  return result;
}

export function applyFadeToBuffer(
  buffer: Float32Array,
  fadeIn: number,
  fadeOut: number,
  sampleRate: number
): void {
  const fadeInSamples = Math.floor(fadeIn * sampleRate);
  const fadeOutSamples = Math.floor(fadeOut * sampleRate);

  for (let i = 0; i < fadeInSamples && i < buffer.length; i++) {
    const gain = i / fadeInSamples;
    buffer[i] *= gain;
  }

  const startFadeOut = buffer.length - fadeOutSamples;
  for (let i = startFadeOut; i < buffer.length; i++) {
    if (i < 0) continue;
    const gain = (buffer.length - i) / fadeOutSamples;
    buffer[i] *= gain;
  }
}

export function getFadeGain(
  clipStartTime: number,
  clipEndTime: number,
  fadeIn: number,
  fadeOut: number,
  time: number
): number {
  if (time < clipStartTime || time > clipEndTime) return 0;

  let gain = 1;

  if (fadeIn > 0 && time < clipStartTime + fadeIn) {
    gain *= (time - clipStartTime) / fadeIn;
  }

  if (fadeOut > 0 && time > clipEndTime - fadeOut) {
    gain *= (clipEndTime - time) / fadeOut;
  }

  return gain;
}

import type { SnapMode, AudioClipData } from '../models/types';

export interface SnapTarget {
  time: number;
  priority: number;
}

export class SnapHelper {
  static snap(
    time: number,
    snapMode: SnapMode,
    snapValue: number,
    gridBpm: number,
    clips: AudioClipData[],
    currentClipId?: string,
    threshold: number = 0.05
  ): number {
    const targets = this.getSnapTargets(
      time,
      snapMode,
      snapValue,
      gridBpm,
      clips,
      currentClipId
    );

    let bestTime = time;
    let bestDist = threshold;

    for (const target of targets) {
      const dist = Math.abs(target.time - time);
      if (dist < bestDist) {
        bestDist = dist;
        bestTime = target.time;
      }
    }

    return bestTime;
  }

  static getSnapTargets(
    time: number,
    snapMode: SnapMode,
    snapValue: number,
    gridBpm: number,
    clips: AudioClipData[],
    currentClipId?: string
  ): SnapTarget[] {
    const targets: SnapTarget[] = [];

    if (snapMode === 'none') return targets;

    if (snapMode === 'grid' || snapMode === 'beat') {
      const beatDuration = 60 / gridBpm;
      const beatCount = Math.round(time / beatDuration);
      const gridTime = beatCount * beatDuration;
      targets.push({ time: gridTime, priority: 1 });

      if (snapValue > 0) {
        const gridCount = Math.round(time / snapValue);
        const snapTime = gridCount * snapValue;
        targets.push({ time: snapTime, priority: 2 });
      }
    }

    if (snapMode === 'clip') {
      for (const clip of clips) {
        if (currentClipId && clip.id === currentClipId) continue;

        targets.push({ time: clip.startTime, priority: 3 });
        targets.push({ time: clip.endTime, priority: 3 });
      }
    }

    targets.push({ time: 0, priority: 0 });

    return targets.sort((a, b) => a.priority - b.priority);
  }

  static snapToGrid(time: number, gridSize: number): number {
    if (gridSize <= 0) return time;
    return Math.round(time / gridSize) * gridSize;
  }

  static snapToBeat(time: number, bpm: number, subdivision: number = 1): number {
    const beatDuration = 60 / bpm / subdivision;
    return Math.round(time / beatDuration) * beatDuration;
  }

  static getGridLines(
    startTime: number,
    endTime: number,
    bpm: number,
    pixelsPerSecond: number
  ): Array<{ time: number; label: string; major: boolean }> {
    const lines: Array<{ time: number; label: string; major: boolean }> = [];

    const beatDuration = 60 / bpm;
    const visibleDuration = endTime - startTime;

    let beatsPerGrid = 1;
    const minGridPixels = 50;
    const minGridSeconds = minGridPixels / pixelsPerSecond;

    while (beatDuration * beatsPerGrid < minGridSeconds) {
      beatsPerGrid *= 2;
    }

    const startBeat = Math.floor(startTime / beatDuration / beatsPerGrid) * beatsPerGrid;
    const endBeat = Math.ceil(endTime / beatDuration / beatsPerGrid) * beatsPerGrid;

    for (let beat = startBeat; beat <= endBeat; beat += beatsPerGrid) {
      const time = beat * beatDuration;
      const barNumber = Math.floor(beat / 4) + 1;
      const beatInBar = (beat % 4) + 1;
      const major = beat % 4 === 0;

      lines.push({
        time,
        label: major ? `${barNumber}.${beatInBar}` : `${beatInBar}`,
        major,
      });
    }

    return lines;
  }
}

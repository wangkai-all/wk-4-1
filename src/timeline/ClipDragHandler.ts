import type { AudioClipData, SnapMode } from '../models/types';
import { SnapHelper } from './SnapHelper';

export type DragMode = 'move' | 'resize-left' | 'resize-right' | 'fade-in' | 'fade-out' | 'none';

export interface DragState {
  mode: DragMode;
  clipId: string;
  startTime: number;
  originalClip: AudioClipData;
  mouseStartX: number;
  pixelsPerSecond: number;
}

export interface ClipDragHandlerOptions {
  snapMode: SnapMode;
  snapValue: number;
  bpm: number;
  clips: AudioClipData[];
  pixelsPerSecond: number;
}

export class ClipDragHandler {
  private dragState: DragState | null = null;
  private options: ClipDragHandlerOptions;
  private onUpdate: (clipId: string, updates: Partial<AudioClipData>) => void;
  private onComplete: () => void;

  constructor(
    options: ClipDragHandlerOptions,
    onUpdate: (clipId: string, updates: Partial<AudioClipData>) => void,
    onComplete: () => void
  ) {
    this.options = options;
    this.onUpdate = onUpdate;
    this.onComplete = onComplete;
  }

  startDrag(
    mode: DragMode,
    clip: AudioClipData,
    mouseX: number,
    pixelsPerSecond: number
  ): void {
    this.dragState = {
      mode,
      clipId: clip.id,
      startTime: clip.startTime,
      originalClip: { ...clip },
      mouseStartX: mouseX,
      pixelsPerSecond,
    };
  }

  drag(mouseX: number): void {
    if (!this.dragState) return;

    const { mode, originalClip, mouseStartX, pixelsPerSecond } = this.dragState;
    const deltaTime = (mouseX - mouseStartX) / pixelsPerSecond;

    switch (mode) {
      case 'move':
        this.handleMove(deltaTime, originalClip);
        break;
      case 'resize-left':
        this.handleResizeLeft(deltaTime, originalClip);
        break;
      case 'resize-right':
        this.handleResizeRight(deltaTime, originalClip);
        break;
      case 'fade-in':
        this.handleFadeIn(deltaTime, originalClip);
        break;
      case 'fade-out':
        this.handleFadeOut(deltaTime, originalClip);
        break;
    }
  }

  endDrag(): void {
    if (this.dragState) {
      this.onComplete();
      this.dragState = null;
    }
  }

  private handleMove(deltaTime: number, originalClip: AudioClipData): void {
    let newStartTime = originalClip.startTime + deltaTime;

    newStartTime = SnapHelper.snap(
      newStartTime,
      this.options.snapMode,
      this.options.snapValue,
      this.options.bpm,
      this.options.clips,
      originalClip.id
    );

    newStartTime = Math.max(0, newStartTime);

    const duration = originalClip.endTime - originalClip.startTime;

    this.onUpdate(originalClip.id, {
      startTime: newStartTime,
      endTime: newStartTime + duration,
    });
  }

  private handleResizeLeft(deltaTime: number, originalClip: AudioClipData): void {
    let newStartTime = originalClip.startTime + deltaTime;
    const minDuration = 0.1;

    newStartTime = SnapHelper.snap(
      newStartTime,
      this.options.snapMode,
      this.options.snapValue,
      this.options.bpm,
      this.options.clips,
      originalClip.id
    );

    newStartTime = Math.max(0, newStartTime);
    newStartTime = Math.min(newStartTime, originalClip.endTime - minDuration);

    const sourceDelta = newStartTime - originalClip.startTime;

    this.onUpdate(originalClip.id, {
      startTime: newStartTime,
      sourceStart: originalClip.sourceStart + sourceDelta,
    });
  }

  private handleResizeRight(deltaTime: number, originalClip: AudioClipData): void {
    let newEndTime = originalClip.endTime + deltaTime;
    const minDuration = 0.1;

    newEndTime = SnapHelper.snap(
      newEndTime,
      this.options.snapMode,
      this.options.snapValue,
      this.options.bpm,
      this.options.clips,
      originalClip.id
    );

    newEndTime = Math.max(newEndTime, originalClip.startTime + minDuration);

    const sourceDelta = newEndTime - originalClip.endTime;

    this.onUpdate(originalClip.id, {
      endTime: newEndTime,
      sourceEnd: originalClip.sourceEnd + sourceDelta,
    });
  }

  private handleFadeIn(deltaTime: number, originalClip: AudioClipData): void {
    const clipDuration = originalClip.endTime - originalClip.startTime;
    let newFadeIn = Math.max(0, originalClip.fadeIn + deltaTime);
    newFadeIn = Math.min(newFadeIn, clipDuration * 0.5);
    newFadeIn = Math.min(newFadeIn, clipDuration - originalClip.fadeOut);

    this.onUpdate(originalClip.id, {
      fadeIn: newFadeIn,
    });
  }

  private handleFadeOut(deltaTime: number, originalClip: AudioClipData): void {
    const clipDuration = originalClip.endTime - originalClip.startTime;
    let newFadeOut = Math.max(0, originalClip.fadeOut - deltaTime);
    newFadeOut = Math.min(newFadeOut, clipDuration * 0.5);
    newFadeOut = Math.min(newFadeOut, clipDuration - originalClip.fadeIn);

    this.onUpdate(originalClip.id, {
      fadeOut: newFadeOut,
    });
  }

  isDragging(): boolean {
    return this.dragState !== null;
  }

  getDragMode(): DragMode {
    return this.dragState?.mode ?? 'none';
  }

  updateOptions(options: Partial<ClipDragHandlerOptions>): void {
    this.options = { ...this.options, ...options };
  }
}

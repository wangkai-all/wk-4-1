import React, { useRef, useState, useEffect } from 'react';
import type { AudioClipData } from '../models/types';
import { WaveformCanvas } from './WaveformCanvas';
import type { WaveformPeaks } from '../models/types';
import type { DragMode } from '../timeline/ClipDragHandler';

interface ClipItemProps {
  clip: AudioClipData;
  pixelsPerSecond: number;
  trackHeight: number;
  isSelected: boolean;
  peaks: WaveformPeaks | null;
  audioBufferDuration: number;
  color: string;
  onSelect: (clipId: string) => void;
  onDragStart: (mode: DragMode, clip: AudioClipData, e: React.MouseEvent) => void;
}

export const ClipItem: React.FC<ClipItemProps> = ({
  clip,
  pixelsPerSecond,
  trackHeight,
  isSelected,
  peaks,
  audioBufferDuration,
  color,
  onSelect,
  onDragStart,
}) => {
  const clipRef = useRef<HTMLDivElement>(null);
  const [hoverZone, setHoverZone] = useState<string | null>(null);

  const clipWidth = (clip.endTime - clip.startTime) * pixelsPerSecond;
  const clipLeft = clip.startTime * pixelsPerSecond;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(clip.id);

    const target = e.target as HTMLElement;
    const zone = target.dataset.zone || 'body';

    let mode: DragMode = 'move';
    if (zone === 'resize-left') mode = 'resize-left';
    else if (zone === 'resize-right') mode = 'resize-right';
    else if (zone === 'fade-in') mode = 'fade-in';
    else if (zone === 'fade-out') mode = 'fade-out';

    onDragStart(mode, clip, e);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = clipRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const width = rect.width;
    const edgeThreshold = 8;
    const fadeThreshold = 30;

    if (x < edgeThreshold) {
      setHoverZone('resize-left');
    } else if (x > width - edgeThreshold) {
      setHoverZone('resize-right');
    } else if (clip.fadeIn > 0 && x < fadeThreshold) {
      setHoverZone('fade-in');
    } else if (clip.fadeOut > 0 && x > width - fadeThreshold) {
      setHoverZone('fade-out');
    } else {
      setHoverZone(null);
    }
  };

  const getCursor = () => {
    switch (hoverZone) {
      case 'resize-left':
      case 'resize-right':
        return 'ew-resize';
      case 'fade-in':
      case 'fade-out':
        return 'pointer';
      default:
        return 'grab';
    }
  };

  return (
    <div
      ref={clipRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverZone(null)}
      style={{
        position: 'absolute',
        left: `${clipLeft}px`,
        top: '4px',
        width: `${clipWidth}px`,
        height: `${trackHeight - 8}px`,
        backgroundColor: isSelected ? '#6366F1' : color,
        borderRadius: '4px',
        boxShadow: isSelected
          ? '0 0 0 2px #fff, 0 2px 8px rgba(0,0,0,0.3)'
          : '0 1px 3px rgba(0,0,0,0.2)',
        cursor: getCursor(),
        overflow: 'hidden',
        userSelect: 'none',
        opacity: clip.muted ? 0.5 : 1,
      }}
    >
      <div
        data-zone="resize-left"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '6px',
          height: '100%',
          cursor: 'ew-resize',
          zIndex: 10,
          backgroundColor: hoverZone === 'resize-left' ? 'rgba(255,255,255,0.3)' : 'transparent',
        }}
      />

      <div
        data-zone="resize-right"
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: '6px',
          height: '100%',
          cursor: 'ew-resize',
          zIndex: 10,
          backgroundColor: hoverZone === 'resize-right' ? 'rgba(255,255,255,0.3)' : 'transparent',
        }}
      />

      <div style={{
        position: 'absolute',
        top: '2px',
        left: '6px',
        right: '6px',
        fontSize: '11px',
        color: '#fff',
        fontWeight: 500,
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textShadow: '0 1px 2px rgba(0,0,0,0.5)',
        zIndex: 5,
      }}>
        {clip.name}
      </div>

      <div style={{
        position: 'absolute',
        top: '18px',
        left: 0,
        right: 0,
        bottom: '2px',
      }}>
        {peaks && (
          <WaveformCanvas
            peaks={peaks}
            clip={clip}
            width={clipWidth}
            height={trackHeight - 22}
            color="rgba(255, 255, 255, 0.8)"
            audioBufferDuration={audioBufferDuration}
          />
        )}
      </div>

      {clip.fadeIn > 0 && (
        <div
          data-zone="fade-in"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${(clip.fadeIn / (clip.endTime - clip.startTime)) * 100}%`,
            background: 'linear-gradient(to right, rgba(0,0,0,0.4), transparent)',
            cursor: 'pointer',
          }}
        />
      )}

      {clip.fadeOut > 0 && (
        <div
          data-zone="fade-out"
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            width: `${(clip.fadeOut / (clip.endTime - clip.startTime)) * 100}%`,
            background: 'linear-gradient(to left, rgba(0,0,0,0.4), transparent)',
            cursor: 'pointer',
          }}
        />
      )}
    </div>
  );
};

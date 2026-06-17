import React from 'react';
import { formatTime } from '../timeline/timeUtils';
import { SnapHelper } from '../timeline/SnapHelper';

interface TimelineRulerProps {
  duration: number;
  pixelsPerSecond: number;
  scrollX: number;
  viewportWidth: number;
  playhead: number;
  onSeek: (time: number) => void;
  bpm: number;
}

export const TimelineRuler: React.FC<TimelineRulerProps> = ({
  duration,
  pixelsPerSecond,
  scrollX,
  viewportWidth,
  playhead,
  onSeek,
  bpm,
}) => {
  const startTime = scrollX / pixelsPerSecond;
  const endTime = startTime + viewportWidth / pixelsPerSecond;

  const gridLines = SnapHelper.getGridLines(startTime, endTime, bpm, pixelsPerSecond);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left + scrollX;
    const time = x / pixelsPerSecond;
    onSeek(time);
  };

  return (
    <div
      onClick={handleClick}
      style={{
        position: 'relative',
        height: '30px',
        backgroundColor: '#111827',
        borderBottom: '1px solid #374151',
        overflow: 'hidden',
        cursor: 'pointer',
      }}
    >
      {gridLines.map((line, i) => {
        const x = line.time * pixelsPerSecond - scrollX;
        if (x < -50 || x > viewportWidth + 50) return null;

        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${x}px`,
              top: 0,
              bottom: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
            }}
          >
            <div
              style={{
                width: '1px',
                flex: 1,
                backgroundColor: line.major ? '#4b5563' : '#374151',
              }}
            />
            {line.major && (
              <span style={{
                position: 'absolute',
                top: '4px',
                left: '4px',
                fontSize: '10px',
                color: '#9ca3af',
                whiteSpace: 'nowrap',
              }}>
                {formatTime(line.time, false)}
              </span>
            )}
          </div>
        );
      })}

      <div
        style={{
          position: 'absolute',
          left: `${playhead * pixelsPerSecond - scrollX}px`,
          top: 0,
          bottom: 0,
          width: '2px',
          backgroundColor: '#ef4444',
          zIndex: 100,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

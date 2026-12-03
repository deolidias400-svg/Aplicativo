import React from 'react';

const NOTES = [
  { symbol: '♪', x: '6%', size: 20, dur: 11, delay: -2, drift: 16, op: 0.32 },
  { symbol: '♫', x: '15%', size: 26, dur: 14, delay: -6, drift: -18, op: 0.28 },
  { symbol: '♬', x: '24%', size: 19, dur: 12, delay: -4, drift: 14, op: 0.35 },
  { symbol: '♩', x: '35%', size: 24, dur: 15, delay: -9, drift: -15, op: 0.25 },
  { symbol: '𝄞', x: '48%', size: 28, dur: 16, delay: -7, drift: 20, op: 0.22 },
  { symbol: '♪', x: '60%', size: 22, dur: 13, delay: -3, drift: -16, op: 0.3 },
  { symbol: '♫', x: '72%', size: 25, dur: 11, delay: -8, drift: 18, op: 0.28 },
  { symbol: '♬', x: '84%', size: 20, dur: 14, delay: -5, drift: -14, op: 0.32 },
  { symbol: '♩', x: '93%', size: 23, dur: 12, delay: -10, drift: 12, op: 0.26 },
];

export const FloatingNotes: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {NOTES.map((note, idx) => (
        <span
          key={idx}
          className="music-note"
          style={
            {
              '--x': note.x,
              '--size': `${note.size}px`,
              '--dur': `${note.dur}s`,
              '--delay': `${note.delay}s`,
              '--drift': `${note.drift}px`,
              '--op': String(note.op),
            } as React.CSSProperties
          }
        >
          {note.symbol}
        </span>
      ))}
    </div>
  );
};

import React from 'react';
import { Wifi } from 'lucide-react';

interface AndroidPhoneFrameProps {
  children: React.ReactNode;
}

export const AndroidPhoneFrame: React.FC<AndroidPhoneFrameProps> = ({ children }) => {
  return (
    <div className="relative w-[302px] h-[680px] shrink-0 flex items-center justify-center">
      {/* Right-edge Android Hardware Buttons (Volume Rocker & Power) */}
      <div
        aria-hidden="true"
        className="absolute -right-[3px] top-[112px] w-[3px] h-14 rounded-r-sm bg-[#2b2d33] shadow-sm"
      />
      <div
        aria-hidden="true"
        className="absolute -right-[3px] top-[184px] w-[3px] h-9 rounded-r-sm bg-[#2b2d33] shadow-sm"
      />

      {/* Outer Android Phone Chassis — Slim Bezel, Tall 20:9 Flagship Proportions */}
      <div className="relative w-full h-full rounded-[34px] bg-[#141518] p-[7px] shadow-[0_24px_56px_-14px_rgba(0,0,0,0.48)] ring-1 ring-white/15 flex flex-col">
        {/* Top Bezel Earpiece Speaker Slit */}
        <div
          aria-hidden="true"
          className="absolute top-[2.5px] left-1/2 -translate-x-1/2 w-10 h-[2px] rounded-full bg-[#2a2c32]"
        />

        {/* Inner AMOLED Display */}
        <div className="relative w-full h-full rounded-[27px] overflow-hidden bg-[var(--sc-surface)] ring-1 ring-black/25 flex flex-col">
          {/* Android Status Bar with Centered Punch-Hole Camera */}
          <div className="h-6 shrink-0 px-4 bg-[var(--sc-surface)] text-[var(--sc-ink)] flex items-center justify-between text-[10px] font-semibold select-none z-30">
            <span className="font-mono tracking-tight tabular-nums">9:41</span>

            {/* Centered Android Punch-Hole Camera */}
            <div
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full bg-[#0b0c0e] ring-1 ring-black/40 flex items-center justify-center shadow-inner"
            >
              <div className="w-1 h-1 rounded-full bg-[#1e293b]" />
            </div>

            {/* Android Signal / 5G / Wi-Fi / Battery */}
            <div className="flex items-center gap-1 text-[var(--sc-ink)]">
              <span className="text-[9px] font-bold tracking-tight">5G</span>
              <div className="flex items-end gap-[1.5px] h-2" aria-hidden="true">
                <span className="w-[1.5px] h-[3px] bg-current rounded-[0.5px]" />
                <span className="w-[1.5px] h-[5px] bg-current rounded-[0.5px]" />
                <span className="w-[1.5px] h-[6.5px] bg-current rounded-[0.5px]" />
                <span className="w-[1.5px] h-[8px] bg-current rounded-[0.5px]" />
              </div>
              <Wifi className="w-2.5 h-2.5" />
              <div
                aria-hidden="true"
                className="w-3.5 h-2 rounded-[2.5px] border border-current/70 p-[1px] flex items-center"
              >
                <div className="w-[75%] h-full bg-current rounded-[0.5px]" />
              </div>
            </div>
          </div>

          {/* App Viewport */}
          <div className="flex-1 min-h-0 relative overflow-hidden">{children}</div>

          {/* Android Gesture Navigation Bar */}
          <div className="h-3.5 shrink-0 bg-[var(--sc-surface)] flex items-center justify-center z-30">
            <div className="w-20 h-[3px] rounded-full bg-[var(--sc-ink)]/25" />
          </div>
        </div>
      </div>
    </div>
  );
};

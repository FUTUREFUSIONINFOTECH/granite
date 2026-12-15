import React from 'react';
import { Wifi } from 'lucide-react';

interface AndroidPhoneFrameProps {
  children: React.ReactNode;
}

export const AndroidPhoneFrame: React.FC<AndroidPhoneFrameProps> = ({ children }) => {
  return (
    <div className="relative w-[376px] h-[770px] shrink-0 flex items-center justify-center">
      {/* Right-edge Android Hardware Buttons (Volume Rocker & Power) */}
      <div
        aria-hidden="true"
        className="absolute -right-[3px] top-[128px] w-[3px] h-16 rounded-r-sm bg-[#2b2d33] shadow-sm"
      />
      <div
        aria-hidden="true"
        className="absolute -right-[3px] top-[208px] w-[3px] h-10 rounded-r-sm bg-[#2b2d33] shadow-sm"
      />

      {/* Outer Android Phone Chassis — Exact 360dp Inner Width × Tall 19.5:9 Proportions */}
      <div className="relative w-full h-full rounded-[42px] bg-[#141518] p-[8px] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.45)] ring-1 ring-white/15 flex flex-col">
        {/* Top Bezel Earpiece Speaker Slit */}
        <div
          aria-hidden="true"
          className="absolute top-[3px] left-1/2 -translate-x-1/2 w-12 h-[2.5px] rounded-full bg-[#2a2c32]"
        />

        {/* Inner AMOLED Display (360px wide) */}
        <div className="relative w-full h-full rounded-[34px] overflow-hidden bg-[var(--sc-surface)] ring-1 ring-black/25 flex flex-col">
          {/* Android Status Bar with Centered Punch-Hole Camera */}
          <div className="h-7 shrink-0 px-5 bg-[var(--sc-surface)] text-[var(--sc-ink)] flex items-center justify-between text-[11px] font-semibold select-none z-30">
            <span className="font-mono tracking-tight tabular-nums">9:41</span>

            {/* Centered Android Punch-Hole Camera */}
            <div
              aria-hidden="true"
              className="w-3 h-3 rounded-full bg-[#0b0c0e] ring-1 ring-black/40 flex items-center justify-center shadow-inner"
            >
              <div className="w-1 h-1 rounded-full bg-[#1e293b]" />
            </div>

            {/* Android Signal / 5G / Wi-Fi / Battery */}
            <div className="flex items-center gap-1.5 text-[var(--sc-ink)]">
              <span className="text-[9.5px] font-bold tracking-tight">5G</span>
              <div className="flex items-end gap-[1.5px] h-2.5" aria-hidden="true">
                <span className="w-[2px] h-1 bg-current rounded-[0.5px]" />
                <span className="w-[2px] h-1.5 bg-current rounded-[0.5px]" />
                <span className="w-[2px] h-2 bg-current rounded-[0.5px]" />
                <span className="w-[2px] h-2.5 bg-current rounded-[0.5px]" />
              </div>
              <Wifi className="w-3 h-3" />
              <div
                aria-hidden="true"
                className="w-4 h-2.5 rounded-[3px] border border-current/70 p-[1px] flex items-center"
              >
                <div className="w-[78%] h-full bg-current rounded-[1px]" />
              </div>
            </div>
          </div>

          {/* App Viewport */}
          <div className="flex-1 min-h-0 relative overflow-hidden">{children}</div>

          {/* Android Gesture Navigation Bar */}
          <div className="h-4 shrink-0 bg-[var(--sc-surface)] flex items-center justify-center z-30">
            <div className="w-24 h-1 rounded-full bg-[var(--sc-ink)]/25" />
          </div>
        </div>
      </div>
    </div>
  );
};

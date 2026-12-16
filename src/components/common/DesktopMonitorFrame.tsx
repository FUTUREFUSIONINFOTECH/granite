import React, { useState } from 'react';
import { Maximize2, Monitor } from 'lucide-react';

interface DesktopMonitorFrameProps {
  children: React.ReactNode;
}

export const DesktopMonitorFrame: React.FC<DesktopMonitorFrameProps> = ({ children }) => {
  const [expanded, setExpanded] = useState(false);

  if (expanded) {
    return (
      <div className="flex-1 flex flex-col relative">
        <button
          onClick={() => setExpanded(false)}
          className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#101114] text-white border border-white/15 rounded-xl shadow-lg hover:bg-[#1b1d22] transition-colors no-print"
        >
          <Monitor className="w-3.5 h-3.5" />
          <span>Monitor Frame</span>
        </button>
        {children}
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[var(--sc-bg)] px-2 sm:px-6 lg:px-10 pt-3 sm:pt-4 pb-6 flex flex-col items-center justify-start">
      <div className="w-full max-w-[1380px] flex flex-col items-center">
        {/* Matte-Black Desktop Monitor Chassis */}
        <div className="relative w-full rounded-[18px] sm:rounded-[22px] bg-[#101114] p-[8px] sm:p-[12px] pb-0 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.58)] ring-1 ring-white/12 flex flex-col">
          {/* Top Bezel Webcam & Dual Mic Array */}
          <div
            aria-hidden="true"
            className="h-3 sm:h-3.5 w-full flex items-center justify-center gap-2.5 shrink-0 pb-1.5"
          >
            <span className="w-1 h-1 rounded-full bg-[#2b2e35]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#060709] ring-1 ring-[#2a2d34] flex items-center justify-center">
              <div className="w-1 h-1 rounded-full bg-[#1d4ed8]/60" />
            </div>
            <span className="w-1 h-1 rounded-full bg-[#2b2e35]" />
          </div>

          {/* Inner 16:9 / Desktop Display Screen */}
          <div className="relative w-full h-[calc(100dvh-210px)] min-h-[460px] max-h-[820px] rounded-[8px] sm:rounded-[10px] overflow-y-auto overflow-x-hidden bg-[var(--sc-bg)] ring-1 ring-black/75 flex flex-col">
            {children}
          </div>

          {/* Bottom Matte-Black Monitor Chin */}
          <div className="h-7 sm:h-8 w-full flex items-center justify-between px-4 sm:px-6 shrink-0 select-none">
            <button
              onClick={() => setExpanded(true)}
              title="Expand to full screen"
              className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-400 hover:text-white transition-colors"
            >
              <Maximize2 className="w-3 h-3" />
              <span className="hidden sm:inline">Full Screen</span>
            </button>

            <span className="text-[9px] sm:text-[10px] font-semibold tracking-[0.28em] uppercase text-stone-400/90">
              Granite Zone
            </span>

            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]"
              />
            </div>
          </div>
        </div>

        {/* Heavy Solid Matte-Black Monitor Stand */}
        <div aria-hidden="true" className="flex flex-col items-center shrink-0 select-none">
          {/* VESA Mount Collar */}
          <div className="w-28 sm:w-32 h-2 bg-[#07080a] border-x border-white/10" />

          {/* Tapered Solid Black Stand Neck */}
          <div className="w-20 sm:w-24 h-11 sm:h-14 bg-gradient-to-b from-[#060708] via-[#121316] to-[#0a0b0d] border-x border-white/10 shadow-[inset_0_4px_10px_rgba(0,0,0,0.9)] flex justify-center">
            <div className="w-[1.5px] h-full bg-white/[0.06]" />
          </div>

          {/* Heavy Matte-Black Monitor Base Plate */}
          <div className="w-64 sm:w-80 h-5 sm:h-6 bg-gradient-to-b from-[#16181c] via-[#0b0c0f] to-[#050607] rounded-t-[10px] rounded-b-[4px] border-t border-white/15 ring-1 ring-black shadow-[0_14px_30px_-6px_rgba(0,0,0,0.75)]" />

          {/* Desk Contact Shadow */}
          <div className="w-72 sm:w-[340px] h-2 rounded-full bg-black/30 blur-[3px] -mt-0.5" />
        </div>
      </div>
    </div>
  );
};

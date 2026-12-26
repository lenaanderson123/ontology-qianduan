import React, { useEffect, useRef } from 'react';
import { STAGES } from '../lib/qualityEngine';

interface GlobeHudCardsProps {
  scanProgressRef: React.MutableRefObject<number>;
  activeStage: number;
  stageHitCount: number;
  cumulativeCount: number;
  totalNodes: number;
  isBlocked: boolean;
}

/**
 * 4 Ultra-Fluid Video-Aligned Animated Cards flanking the 3D Globe:
 * - LEFT (Top & Bottom): Flowing animated rectangular matrix / bar cards!
 * - RIGHT (Top & Bottom): Live 60fps glowing dual-channel waveform graphs!
 * Zero React re-renders per frame (direct Canvas2D + GPU transform), zero backdrop-blur!
 */
export const GlobeHudCards: React.FC<GlobeHudCardsProps> = ({
  scanProgressRef,
  activeStage,
  stageHitCount,
  cumulativeCount,
  totalNodes,
  isBlocked,
}) => {
  const leftFlowTopRef = useRef<HTMLCanvasElement>(null);
  const leftFlowBotRef = useRef<HTMLCanvasElement>(null);
  const rightWaveTopRef = useRef<HTMLCanvasElement>(null);
  const rightWaveBotRef = useRef<HTMLCanvasElement>(null);
  const activeStageRef = useRef(activeStage);
  const isBlockedRef = useRef(isBlocked);

  useEffect(() => { activeStageRef.current = activeStage; }, [activeStage]);
  useEffect(() => { isBlockedRef.current = isBlocked; }, [isBlocked]);

  useEffect(() => {
    const ltCv = leftFlowTopRef.current;
    const lbCv = leftFlowBotRef.current;
    const rtCv = rightWaveTopRef.current;
    const rbCv = rightWaveBotRef.current;
    const ltCtx = ltCv?.getContext('2d');
    const lbCtx = lbCv?.getContext('2d');
    const rtCtx = rtCv?.getContext('2d');
    const rbCtx = rbCv?.getContext('2d');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const BLOCK_COLORS = ['#f43f5e', '#fb923c', '#facc15', '#34d399', '#38bdf8', '#a78bfa'];

    let raf = 0;
    let t = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!prefersReduced) t += dt;

      const prog = Math.max(0.02, Math.min(1, scanProgressRef.current));
      const stageCol = isBlockedRef.current
        ? '#fb7185'
        : STAGES[activeStageRef.current]?.color || '#facc15';

      // 1) TOP-LEFT: Flowing Horizontal Rectangular Stream Blocks
      if (ltCv && ltCtx) {
        const W = ltCv.width;
        const H = ltCv.height;
        ltCtx.clearRect(0, 0, W, H);
        const rows = 4;
        const rowH = 7;
        const gapY = 3;
        for (let r = 0; r < rows; r++) {
          const y = 3 + r * (rowH + gapY);
          const speed = 24 + r * 9;
          const span = W + 46;
          const scroll = (t * speed) % span;
          for (let k = -1; k < 4; k++) {
            const bw = 18 + ((r * 7 + Math.abs(k) * 13 + 30) % 24);
            const rawX = k * 40 + scroll;
            const x = (((rawX % span) + span) % span) - 26;
            const c = BLOCK_COLORS[(r + Math.abs(k)) % BLOCK_COLORS.length];
            ltCtx.fillStyle = c;
            ltCtx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 + r + k));
            ltCtx.fillRect(x, y, bw, rowH);
            // crisp bright leading edge
            ltCtx.globalAlpha = 0.95;
            ltCtx.fillRect(x + bw - 2, y, 2, rowH);
          }
        }
        ltCtx.globalAlpha = 1;
      }

      // 2) BOTTOM-LEFT: Flowing Vertical Sliding Rectangular Tiles Grid
      if (lbCv && lbCtx) {
        const W = lbCv.width;
        const H = lbCv.height;
        lbCtx.clearRect(0, 0, W, H);
        const cols = 6;
        const cw = 15;
        const gx = 3;
        const rh = 6;
        const gy = 3;
        const flowY = (t * 20) % (rh + gy);
        for (let c = 0; c < cols; c++) {
          const x = 3 + c * (cw + gx);
          for (let r = -1; r < 6; r++) {
            const y = r * (rh + gy) + (c % 2 === 0 ? flowY : (rh + gy) - flowY);
            if (y > H || y + rh < 0) continue;
            const pulse = 0.5 + 0.5 * Math.sin(t * 3.4 + c * 0.9 + r * 1.1);
            const col = c % 2 === 0 ? stageCol : BLOCK_COLORS[(c + r + 10) % BLOCK_COLORS.length];
            lbCtx.fillStyle = col;
            lbCtx.globalAlpha = 0.14 + pulse * 0.62 * (0.5 + 0.5 * prog);
            lbCtx.fillRect(x, y, cw, rh);
          }
        }
        lbCtx.globalAlpha = 1;
      }

      // 3) TOP-RIGHT: Sweeping Golden & Emerald Telemetry Waveform Graph
      if (rtCv && rtCtx) {
        const W = rtCv.width;
        const H = rtCv.height;
        rtCtx.clearRect(0, 0, W, H);
        rtCtx.strokeStyle = 'rgba(148,163,184,0.14)';
        rtCtx.lineWidth = 0.8;
        rtCtx.beginPath();
        rtCtx.moveTo(0, H * 0.5);
        rtCtx.lineTo(W, H * 0.5);
        rtCtx.stroke();

        // soft filled golden wave
        rtCtx.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const u = x / W;
          const env = Math.sin(u * Math.PI);
          const y = H * 0.54 - (Math.sin(u * 12 - t * 3.8) * 0.6 + Math.cos(u * 23 + t * 2.2) * 0.4) * env * H * 0.36;
          if (x === 0) rtCtx.moveTo(x, H);
          rtCtx.lineTo(x, y);
        }
        rtCtx.lineTo(W, H);
        rtCtx.closePath();
        const grad = rtCtx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, 'rgba(250,204,21,0.34)');
        grad.addColorStop(1, 'rgba(250,204,21,0.02)');
        rtCtx.fillStyle = grad;
        rtCtx.fill();

        // bright crisp waveform stroke
        rtCtx.strokeStyle = '#fde047';
        rtCtx.lineWidth = 1.6;
        rtCtx.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const u = x / W;
          const env = Math.sin(u * Math.PI);
          const y = H * 0.54 - (Math.sin(u * 12 - t * 3.8) * 0.6 + Math.cos(u * 23 + t * 2.2) * 0.4) * env * H * 0.36;
          if (x === 0) rtCtx.moveTo(x, y);
          else rtCtx.lineTo(x, y);
        }
        rtCtx.stroke();
      }

      // 4) BOTTOM-RIGHT: Dual-Channel Live Oscilloscope Waveform Graph
      if (rbCv && rbCtx) {
        const W = rbCv.width;
        const H = rbCv.height;
        rbCtx.clearRect(0, 0, W, H);
        rbCtx.strokeStyle = 'rgba(148,163,184,0.14)';
        rbCtx.lineWidth = 0.8;
        rbCtx.beginPath();
        rbCtx.moveTo(0, H * 0.5);
        rbCtx.lineTo(W, H * 0.5);
        rbCtx.stroke();

        // cyan secondary wave
        rbCtx.strokeStyle = '#38bdf8';
        rbCtx.lineWidth = 1.1;
        rbCtx.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const u = x / W;
          const y = H * 0.5 + Math.sin(u * 18 + t * 4.2) * H * 0.24 * Math.sin(u * Math.PI);
          if (x === 0) rbCtx.moveTo(x, y);
          else rbCtx.lineTo(x, y);
        }
        rbCtx.stroke();

        // emerald/stage primary wave
        rbCtx.strokeStyle = stageCol;
        rbCtx.lineWidth = 1.65;
        rbCtx.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const u = x / W;
          const amp = (0.22 + 0.18 * prog) * H;
          const y =
            H * 0.5 +
            (Math.sin(u * 22 - t * 5.2) * 0.72 + Math.sin(u * 40 + t * 3.1) * 0.28) *
              amp *
              Math.sin(u * Math.PI);
          if (x === 0) rbCtx.moveTo(x, y);
          else rbCtx.lineTo(x, y);
        }
        rbCtx.stroke();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scanProgressRef]);

  const accent = isBlocked ? '#fb7185' : STAGES[activeStage]?.color || '#facc15';

  return (
    <>
      {/* TOP-LEFT: Flowing Rectangular Block Stream Card */}
      <div className="pointer-events-none absolute left-2 top-2 z-10 hidden w-[132px] rounded-[3px] border border-cyan-400/22 bg-[#040911]/88 px-2 py-1.5 sm:block">
        <div className="flex items-center justify-between font-mono-tech text-[9px]">
          <span className="text-cyan-300">数据流矩形块</span>
          <span className="text-amber-300">{totalNodes}</span>
        </div>
        <canvas ref={leftFlowTopRef} width={114} height={42} className="mt-1 block h-[38px] w-full" />
      </div>

      {/* BOTTOM-LEFT: Flowing Rectangular Matrix Tiles Card */}
      <div className="pointer-events-none absolute bottom-2 left-2 z-10 hidden w-[132px] rounded-[3px] border border-amber-400/22 bg-[#040911]/88 px-2 py-1.5 sm:block">
        <div className="flex items-center justify-between font-mono-tech text-[9px]">
          <span className="text-amber-300">流动矩阵块</span>
          <span className="font-bold" style={{ color: accent }}>0{activeStage + 1}</span>
        </div>
        <canvas ref={leftFlowBotRef} width={114} height={38} className="mt-1 block h-[34px] w-full" />
      </div>

      {/* TOP-RIGHT: Sweeping Golden Waveform Graph Card */}
      <div className="pointer-events-none absolute right-2 top-10 z-10 hidden w-[132px] rounded-[3px] border border-amber-400/25 bg-[#040911]/88 px-2 py-1.5 sm:block">
        <div className="flex items-center justify-between font-mono-tech text-[9px]">
          <span className="text-amber-300">能量波形图</span>
          <span className="text-emerald-400">+{stageHitCount}</span>
        </div>
        <canvas ref={rightWaveTopRef} width={114} height={40} className="mt-1 block h-[36px] w-full" />
      </div>

      {/* BOTTOM-RIGHT: Dual-Channel Live Oscilloscope Waveform Card */}
      <div className="pointer-events-none absolute bottom-2 right-2 z-10 hidden w-[132px] rounded-[3px] border border-emerald-400/25 bg-[#040911]/88 px-2 py-1.5 sm:block">
        <div className="flex items-center justify-between font-mono-tech text-[9px]">
          <span className="text-emerald-300">双通道波形</span>
          <span className="text-slate-300">累计 {cumulativeCount}</span>
        </div>
        <canvas ref={rightWaveBotRef} width={114} height={36} className="mt-1 block h-[32px] w-full" />
      </div>
    </>
  );
};

'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { getSocket } from '../../../lib/socket';

// 🪙 Component แสดงชิปพร้อมไอคอน
function Chip({ children, className = '' }: { children: any; className?: string }) {
  return (
    <span className={`mono text-[#d3fa74] inline-flex items-center gap-1 font-bold ${className}`}>
      <svg className="w-3.5 h-3.5 inline-block text-[#d3fa74] drop-shadow" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" strokeDasharray="3 2" />
        <circle cx="12" cy="12" r="6" fill="currentColor" fillOpacity="0.3" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
      {Number(children || 0).toLocaleString()}
    </span>
  );
}

// 🎴 Component ไพ่ (ดอกใหญ่ตรงกลาง + 2 มุมตรงข้าม + หลังไพ่ลายเรียบ)
function PlayingCard({ card, highlight, faceDown }: { card?: any; highlight?: boolean; faceDown?: boolean }) {
  if (faceDown || !card) {
    return (
      <div
        className={`w-11 h-[66px] md:w-14 md:h-[84px] rounded-lg bg-[#14231d] border-2 border-[#d3fa74]/40 shadow-md flex items-center justify-center p-1 select-none relative ${
          highlight ? 'ring-4 ring-[#d3fa74]' : ''
        }`}
      >
        <div className="w-full h-full rounded border border-dashed border-[#d3fa74]/20 flex items-center justify-center">
          <div className="w-3.5 h-3.5 rounded-full border border-[#d3fa74]/30 bg-[#1d352b]/60" />
        </div>
      </div>
    );
  }

  const isRed = card.s === '♥' || card.s === '♦';
  const rank = card.r === 'T' ? '10' : card.r;

  return (
    <div
      className={`w-11 h-[66px] md:w-14 md:h-[84px] rounded-lg bg-white shadow-xl p-1 flex flex-col justify-between relative select-none border-2 ${
        highlight ? 'ring-4 ring-[#d3fa74] border-[#d3fa74]' : 'border-neutral-200'
      } ${isRed ? 'text-red-600' : 'text-neutral-900'}`}
    >
      {/* มุมซ้ายบน */}
      <div className="flex flex-col items-center leading-none self-start">
        <span className="font-black text-xs md:text-sm tracking-tighter">{rank}</span>
        <span className="text-[10px] md:text-xs leading-none">{card.s}</span>
      </div>

      {/* ดอกตรงกลางขนาดใหญ่ */}
      <div className="absolute inset-0 flex items-center justify-center text-2xl md:text-3xl pointer-events-none drop-shadow-sm opacity-90">
        {card.s}
      </div>

      {/* มุมขวาล่าง (กลับหัว) */}
      <div className="flex flex-col items-center leading-none self-end rotate-180">
        <span className="font-black text-xs md:text-sm tracking-tighter">{rank}</span>
        <span className="text-[10px] md:text-xs leading-none">{card.s}</span>
      </div>
    </div>
  );
}

export default function Host() {
  const { room } = useParams() as { room: string };
  const [state, setState] = useState<any>(null);
  const [joinOrigin, setJoinOrigin] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
        fetch('/api/network')
          .then((r) => r.json())
          .then((x) => {
            if (x.addresses?.length) {
              setJoinOrigin(`${location.protocol}//${x.addresses[0]}:${location.port || 3000}`);
            }
          });
      } else {
        setJoinOrigin(location.origin);
      }
    }
  }, []);

  useEffect(() => {
    const s = getSocket();
    s.emit('host:resume', { code: room, token: localStorage.getItem('river-host:' + room) }, () => {});
    s.on('room:state', setState);
    return () => {
      s.off('room:state', setState);
    };
  }, [room]);

  if (!state) {
    return <main className="min-h-screen grid place-items-center text-[#9b9d92]">Connecting to table…</main>;
  }

  const players = state.players;
  const board = state.board || [];
  const shareUrl = joinOrigin
    ? `${joinOrigin}/play/${room}`
    : typeof window !== 'undefined'
    ? `${location.origin}/play/${room}`
    : '';

  const reveal: any = new Map((state.showdown || []).map((x: any) => [x.id, x]));
  const isBest = (card: any, hand: any[]) => !!card && hand?.some((c: any) => c.r === card.r && c.s === card.s);
  const lastAction = state.lastAction;

  return (
    <main className="min-h-screen p-4 md:p-8 flex flex-col">
      <header className="flex justify-between items-center">
        <a href="/" className="font-extrabold tracking-[.15em] text-sm">
          RIVER ROOM <span className="text-[#697267]">/</span> HOST
        </a>
        <div className="flex gap-3 items-center">
          <span className="badge rounded-lg px-3 py-2 text-xs text-[#a8aea3]">
            {state.mode === 'tournament' ? 'TOURNAMENT' : 'CASH GAME'}
          </span>
          <button onClick={() => navigator.clipboard.writeText(shareUrl)} className="glass rounded-lg px-3 py-2 text-xs">
            Copy join link
          </button>
        </div>
      </header>

      <div className="mt-7 flex-1 grid xl:grid-cols-[1fr_290px] gap-5 min-h-0">
        {/* โต๊ะโป๊กเกอร์กลาง */}
        <section className="glass rounded-3xl p-4 md:p-7 flex flex-col min-h-[630px]">
          <div className="flex justify-between text-xs text-[#9ca298]">
            <span>
              ROOM <b className="mono text-[#d3fa74] tracking-[.
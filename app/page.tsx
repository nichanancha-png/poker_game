'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function Home() {
  const [room, setRoom] = useState('');

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-6xl grid lg:grid-cols-[1.2fr_.8fr] gap-16 items-center">
        {/* Left Column: Actions & Details */}
        <div>
          <div className="flex items-center gap-3 text-sm text-[#d3fa74] font-bold tracking-[.2em]">
            <span className="w-8 h-8 rounded-full border border-[#d3fa74] grid place-items-center">
              R
            </span>
            RIVER ROOM <span className="text-[#596157]">/</span> POKER NIGHT
          </div>

          <h1 className="text-6xl md:text-8xl font-extrabold leading-[.95] mt-12 tracking-[-.07em]">
            Your table.
            <br />
            <span className="text-[#d3fa74]">Your rules.</span>
          </h1>

          <p className="mt-7 text-lg text-[#a1a69c] max-w-md leading-8">
            A private Texas Hold’em room for game night. Big screen for the table, your phone for your hand.
          </p>

          <div className="flex flex-wrap gap-4 mt-10">
            <Link href="/host/new" className="btn-primary px-7 py-4 rounded-xl">
              Start a new table
              <span className="ml-5">↗</span>
            </Link>

            <div className="flex gap-2">
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
                placeholder="ROOM CODE"
                className="w-36 rounded-xl border border-[#30382f] bg-[#151914] px-4 text-center tracking-[.2em] outline-none focus:border-[#d3fa74]"
              />
              <Link
                href={room ? `/play/${room}` : '#'}
                className="glass px-5 rounded-xl grid place-items-center text-sm font-bold"
              >
                Join
              </Link>
            </div>
          </div>

          <div className="flex gap-6 mt-14 text-xs text-[#686f65] uppercase tracking-widest">
            <span>2–6 players</span>
            <span>·</span>
            <span>Cash or tournament</span>
            <span>·</span>
            <span>Private hands</span>
          </div>
        </div>

        {/* Right Column: Visual Preview */}
        <div className="relative">
          <div className="absolute -inset-8 rounded-full bg-[#1d6145]/20 blur-3xl" />
          
          <div className="felt relative aspect-square rounded-[50%] border-[14px] border-[#382d21] flex items-center justify-center">
            <div className="absolute top-8 text-[10px] tracking-[.4em] text-[#c2d6bb]/60">
              RIVER ROOM POKER CLUB
            </div>

            <div className="flex gap-3 -rotate-6">
              <div className="card w-24 h-36 p-3 text-2xl font-extrabold rotate-[-12deg] flex flex-col justify-between">
                <span>A<span className="text-red-600">♥</span></span>
                <span className="self-end rotate-180 text-red-600">♥</span>
              </div>
              <div className="card w-24 h-36 p-3 text-2xl font-extrabold rotate-[7deg] flex flex-col justify-between">
                <span>K<span>♠</span></span>
                <span className="self-end rotate-180">♠</span>
              </div>
            </div>

            <div className="absolute bottom-[18%] flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-[#d3fa74]" />
              <span className="text-xs tracking-widest text-white/70">TABLE IS YOURS</span>
            </div>
          </div>

          {/* Floating UI Badges */}
          <div className="absolute -bottom-4 -right-2 glass rounded-2xl p-4 shadow-xl">
            <div className="text-[10px] uppercase tracking-[.2em] text-[#90988b]">Main pot</div>
            <div className="mono text-2xl text-[#d3fa74] mt-1">2,450</div>
          </div>

          <div className="absolute -top-4 -left-2 glass rounded-xl px-4 py-3 text-xs text-[#d3fa74]">
            ♣ ♠ ♥ ♦ <span className="text-white ml-2">DEALER’S CHOICE</span>
          </div>
        </div>
      </div>
    </main>
  );
}
// 1. เพิ่ม State เก็บ action ล่าสุด
const [lastAction, setLastAction] = useState<{ playerId: string; text: string; type: string } | null>(null);

// 2. ฟัง Event จาก socket เมื่อมีคนกด action
useEffect(() => {
  const socket = getSocket();
  socket.on('player:acted', ({ playerId, action, amount }) => {
    let text = action.toUpperCase();
    if (action === 'call' || action === 'raise' || action === 'bet') {
      text = `${action.toUpperCase()} ${amount?.toLocaleString() || ''}`;
    }
    setLastAction({ playerId, text, type: action });
  });
  return () => { socket.off('player:acted'); };
}, []);

// 3. นำไปเรนเดอร์เหนือที่นั่งของผู้เล่นคนนั้น
{players.map((p) => {
  const isCurrentAction = lastAction?.playerId === p.id;

  return (
    <div key={p.id} className="relative">
      {/* Avatar / กล่องผู้เล่น */}

      {/* ป้าย Action ลอยเด่นขึ้นมา */}
      {isCurrentAction && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 z-20 animate-bounce">
          <span className={`px-3 py-1 rounded-full text-xs md:text-sm font-extrabold shadow-lg border ${
            lastAction.type === 'fold' 
              ? 'bg-red-950/90 text-red-400 border-red-500' 
              : lastAction.type === 'raise' 
              ? 'bg-amber-950/90 text-amber-300 border-amber-400' 
              : 'bg-[#14281e] text-[#d3fa74] border-[#d3fa74]'
          }`}>
            {lastAction.text}
          </span>
        </div>
      )}
    </div>
  );
})}
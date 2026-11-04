'use client';

import Link from 'next/link';
import { useState } from 'react';

// เพิ่มบรรทัดนี้เพื่อป้องกัน Prerender Error
export const dynamic = 'force-dynamic';

export default function Home() {
  const [room, setRoom] = useState('');

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[#0a0c0a] text-white">
      <div className="w-full max-w-6xl grid lg:grid-cols-[1.2fr_.8fr] gap-16 items-center">
        <div>
          <div className="flex items-center gap-3 text-sm text-[#d3fa74] font-bold tracking-[.2em]">
            <span className="w-8 h-8 rounded-full border border-[#d3fa74] grid place-items-center">R</span>
            RIVER ROOM <span className="text-[#596157]">/</span> POKER NIGHT
          </div>
          <h1 className="text-6xl md:text-8xl font-extrabold leading-[.95] mt-12 tracking-[-.07em]">
            Your table.<br />
            <span className="text-[#d3fa74]">Your rules.</span>
          </h1>
          <p className="mt-7 text-lg text-[#a1a69c] max-w-md leading-8">
            A private Texas Hold’em room for game night. Big screen for the table, your phone for your hand.
          </p>
          <div className="flex flex-wrap gap-4 mt-10">
            <Link href="/host/new" className="bg-[#d3fa74] text-black font-bold px-7 py-4 rounded-xl hover:bg-[#b8da63] transition-colors">
              Start a new table <span className="ml-5">↗</span>
            </Link>
            <div className="flex gap-2">
              <input 
                value={room} 
                onChange={e => setRoom(e.target.value.toUpperCase().slice(0, 4))} 
                maxLength={4} 
                placeholder="ROOM CODE" 
                className="w-36 rounded-xl border border-[#30382f] bg-[#151914] px-4 text-center tracking-[.2em] outline-none focus:border-[#d3fa74]"
              />
              <Link href={room ? `/play/${room}` : '#'} className="bg-white/10 backdrop-blur-md px-5 rounded-xl grid place-items-center text-sm font-bold border border-white/10 hover:bg-white/20">
                Join
              </Link>
            </div>
          </div>
          <div className="flex gap-6 mt-14 text-xs text-[#686f65] uppercase tracking-widest">
            <span>2–8 players</span><span>·</span><span>Cash or tournament</span><span>·</span><span>Private hands</span>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-8 rounded-full bg-[#1d6145]/20 blur-3xl" />
          <div className="relative aspect-square rounded-[50%] border-[14px] border-[#382d21] bg-[#1a3a2a] flex items-center justify-center shadow-2xl">
            <div className="absolute top-8 text-[10px] tracking-[.4em] text-white/40">RIVER ROOM POKER CLUB</div>
            <div className="flex gap-3 -rotate-6">
              <div className="w-24 h-36 bg-white rounded-xl shadow-lg p-3 flex flex-col justify-between text-black font-bold rotate-[-12deg]">
                <span className="text-2xl">A<span className="text-red-600">♥</span></span>
              </div>
              <div className="w-24 h-36 bg-white rounded-xl shadow-lg p-3 flex flex-col justify-between text-black font-bold rotate-[7deg]">
                <span className="text-2xl">K<span>♠</span></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
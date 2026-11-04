'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSocket } from '../../../lib/socket';

export default function NewHostRoom() {
  const router = useRouter();
  const [mode, setMode] = useState<'cash' | 'tournament'>('cash');
  const [smallBlind, setSmallBlind] = useState('10');
  const [bigBlind, setBigBlind] = useState('20');
  const [levelMinutes, setLevelMinutes] = useState('10');
  // ตัวเลือกเวลาคิด
  const [hasTimer, setHasTimer] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState('30');
  const [loading, setLoading] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const s = getSocket();
    s.emit(
      'room:create',
      {
        mode,
        smallBlind: Number(smallBlind),
        bigBlind: Number(bigBlind),
        levelMinutes: Number(levelMinutes),
        hasTimer,
        timerSeconds: hasTimer ? Math.max(5, Number(timerSeconds)) : 0,
      },
      (res: { code: string; hostToken: string }) => {
        if (res && res.code) {
          localStorage.setItem('river-host:' + res.code, res.hostToken);
          router.push(`/host/${res.code}`);
        } else {
          alert('ไม่สามารถสร้างห้องได้ กรุณาลองใหม่');
          setLoading(false);
        }
      }
    );
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[#0a0c0a] text-white">
      <form onSubmit={handleCreate} className="glass p-8 rounded-3xl w-full max-w-md flex flex-col gap-5 border border-white/10">
        <div>
          <span className="text-xs uppercase tracking-[.25em] text-[#d3fa74]">Setup Room</span>
          <h1 className="text-3xl font-extrabold mt-1">Create Poker Table</h1>
        </div>

        {/* Mode Selector */}
        <div className="flex gap-3 bg-[#151914] p-1.5 rounded-2xl border border-[#30382f]">
          <button
            type="button"
            onClick={() => setMode('cash')}
            className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${
              mode === 'cash' ? 'bg-[#d3fa74] text-black shadow-lg' : 'text-white/60'
            }`}
          >
            CASH GAME
          </button>
          <button
            type="button"
            onClick={() => setMode('tournament')}
            className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${
              mode === 'tournament' ? 'bg-[#d3fa74] text-black shadow-lg' : 'text-white/60'
            }`}
          >
            TOURNAMENT
          </button>
        </div>

        {/* Blinds Setup */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-xs text-[#a1a69c]">Small Blind</label>
            <input
              type="number"
              min="1"
              value={smallBlind}
              onChange={(e) => {
                setSmallBlind(e.target.value);
                setBigBlind(String(Number(e.target.value) * 2));
              }}
              className="bg-[#151914] border border-[#30382f] rounded-xl px-4 py-3 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs text-[#a1a69c]">Big Blind</label>
            <input
              type="number"
              min="2"
              value={bigBlind}
              onChange={(e) => setBigBlind(e.target.value)}
              className="bg-[#151914] border border-[#30382f] rounded-xl px-4 py-3 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>
        </div>

        {/* กำหนดเวลาคิดของผู้เล่น */}
        <div className="bg-[#151914] p-4 rounded-2xl border border-[#30382f] flex flex-col gap-3">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-white">กำหนดเวลาคิดของผู้เล่น (Turn Timer)</span>
            <input
              type="checkbox"
              checked={hasTimer}
              onChange={(e) => setHasTimer(e.target.checked)}
              className="w-5 h-5 accent-[#d3fa74] cursor-pointer"
            />
          </div>

          {hasTimer && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/5">
              <span className="text-xs text-[#a1a69c]">เวลาต่อเทิร์น (วินาที)</span>
              <input
                type="number"
                min="5"
                max="120"
                value={timerSeconds}
                onChange={(e) => setTimerSeconds(e.target.value)}
                className="w-24 bg-[#0a0c0a] border border-[#30382f] rounded-lg px-3 py-1.5 text-center text-sm font-bold text-[#d3fa74] outline-none focus:border-[#d3fa74]"
              />
            </div>
          )}
        </div>

        {mode === 'tournament' && (
          <div className="flex flex-col gap-2">
            <label className="text-xs text-[#a1a69c]">Blinds Increase Every (Minutes)</label>
            <input
              type="number"
              min="1"
              max="60"
              value={levelMinutes}
              onChange={(e) => setLevelMinutes(e.target.value)}
              className="bg-[#151914] border border-[#30382f] rounded-xl px-4 py-3 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-primary py-4 rounded-xl font-bold text-base mt-2 disabled:opacity-50"
        >
          {loading ? 'Creating Table…' : 'Open Table (Host Display) →'}
        </button>
      </form>
    </main>
  );
}
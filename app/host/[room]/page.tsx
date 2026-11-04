'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { getSocket } from '../../../lib/socket';

// 🪙 Component ชิปขนาดใหญ่
function ChipDisplay({ amount, size = 'lg' }: { amount: any; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'text-sm font-semibold',
    md: 'text-xl font-bold',
    lg: 'text-3xl md:text-4xl font-extrabold',
  };

  return (
    <div className={`mono text-[#d3fa74] inline-flex items-center gap-2 drop-shadow ${sizeClasses[size]}`}>
      <svg className="w-6 h-6 md:w-8 md:h-8 text-[#d3fa74] shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" strokeDasharray="3 2" />
        <circle cx="12" cy="12" r="6" fill="currentColor" fillOpacity="0.3" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
      <span>{Number(amount || 0).toLocaleString()}</span>
    </div>
  );
}

// 🎴 Component ไพ่ในมือถือ (รองรับการแตะค้างเพื่อแง้มดูไพ่)
function PlayerCard({ card, isPeeking }: { card: any; isPeeking: boolean }) {
  // คว่ำไพ่ (หลังไพ่ลายเรียบหรู ไม่มีดอก)
  if (!isPeeking || !card) {
    return (
      <div className="w-28 h-44 md:w-32 md:h-48 rounded-2xl bg-gradient-to-br from-[#1a2e26] via-[#0d1814] to-[#1a2e26] border-2 border-[#d3fa74]/40 shadow-2xl flex items-center justify-center p-2 relative select-none transition-transform duration-200">
        <div className="w-full h-full rounded-xl border border-dashed border-[#d3fa74]/20 flex flex-col items-center justify-center gap-2">
          <div className="w-8 h-8 rounded-full border border-[#d3fa74]/30 bg-[#1d352b]/60 flex items-center justify-center">
            <span className="text-[#d3fa74]/60 text-xs">♠</span>
          </div>
          <span className="text-[10px] text-white/30 uppercase tracking-widest">TAP TO PEEK</span>
        </div>
      </div>
    );
  }

  const isRed = card.s === '♥' || card.s === '♦';
  const rank = card.r === 'T' ? '10' : card.r;

  // หงายไพ่ (ดอกใหญ่ตรงกลาง, 2 มุมตรงข้าม)
  return (
    <div
      className={`w-28 h-44 md:w-32 md:h-48 rounded-2xl bg-white shadow-2xl p-2.5 flex flex-col justify-between relative select-none border-2 border-neutral-300 transition-transform duration-200 ${
        isRed ? 'text-red-600' : 'text-neutral-900'
      }`}
    >
      {/* มุมซ้ายบน */}
      <div className="flex flex-col items-center leading-none self-start">
        <span className="font-black text-2xl tracking-tighter">{rank}</span>
        <span className="text-base leading-none mt-0.5">{card.s}</span>
      </div>

      {/* ดอกตรงกลางขนาดใหญ่มาก */}
      <div className="absolute inset-0 flex items-center justify-center text-6xl pointer-events-none drop-shadow-sm opacity-90">
        {card.s}
      </div>

      {/* มุมขวาล่าง (กลับหัว 180 องศา) */}
      <div className="flex flex-col items-center leading-none self-end rotate-180">
        <span className="font-black text-2xl tracking-tighter">{rank}</span>
        <span className="text-base leading-none mt-0.5">{card.s}</span>
      </div>
    </div>
  );
}

export default function PlayerController() {
  const { room } = useParams() as { room: string };
  const [joined, setJoined] = useState(false);
  const [name, setName] = useState('');
  const [chips, setChips] = useState('1000');
  const [privateState, setPrivateState] = useState<any>(null);
  const [roomState, setRoomState] = useState<any>(null);
  const [peekAll, setPeekAll] = useState(false);
  const [raiseAmount, setRaiseAmount] = useState(0);

  useEffect(() => {
    const s = getSocket();
    const token = localStorage.getItem('river-player-token:' + room);

    // พยายาม Reconnect อัตโนมัติถ้ามี Session เดิม
    if (token) {
      s.emit('room:join', { code: room, token }, (res: any) => {
        if (res.ok) setJoined(true);
      });
    }

    s.on('room:state', setRoomState);
    s.on('player:private', setPrivateState);

    return () => {
      s.off('room:state', setRoomState);
      s.off('player:private', setPrivateState);
    };
  }, [room]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const s = getSocket();
    s.emit('room:join', { code: room, name, chips: Number(chips) }, (res: any) => {
      if (res.ok) {
        localStorage.setItem('river-player-token:' + room, res.token);
        setJoined(true);
      } else {
        alert(res.error || 'ไม่สามารถเข้าห้องได้');
      }
    });
  };

  const sendAction = (type: string, amount?: number) => {
    const s = getSocket();
    s.emit('player:action', { code: room, action: { type, amount } });
  };

  // ข้อมูลของผู้เล่นปัจจุบัน
  const me = roomState?.players?.find((p: any) => p.id === privateState?.id);
  const isMyTurn = privateState?.turn;
  const currentBet = roomState?.currentBet || 0;
  const myBet = me?.bet || 0;
  const callAmount = Math.max(0, currentBet - myBet);
  const minRaise = roomState?.minimumRaise || roomState?.settings?.bigBlind || 20;

  // 1. หน้าจอ Join ก่อนเข้าโต๊ะ
  if (!joined) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-[#0a0c0a] text-white">
        <form onSubmit={handleJoin} className="glass p-7 rounded-3xl w-full max-w-sm flex flex-col gap-5 border border-white/10">
          <div className="text-center">
            <span className="text-xs uppercase tracking-[.25em] text-[#9b9d92]">Room</span>
            <div className="mono text-4xl text-[#d3fa74] font-black tracking-widest mt-1">{room}</div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs text-[#a1a69c]">Your Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Phil Ivey"
              className="bg-[#151914] border border-[#30382f] rounded-xl px-4 py-3 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs text-[#a1a69c]">Starting Chips</label>
            <input
              type="number"
              min="100"
              max="1000000"
              value={chips}
              onChange={(e) => setChips(e.target.value)}
              className="bg-[#151914] border border-[#30382f] rounded-xl px-4 py-3 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>

          <button type="submit" className="btn-primary py-4 rounded-xl font-bold mt-2 text-base">
            Join Table
          </button>
        </form>
      </main>
    );
  }

  // 2. หน้าจอมือถือขณะเล่น (ไม่มีโต๊ะกลาง โฟกัสแค่ตัวเอง)
  return (
    <main className="min-h-screen flex flex-col justify-between p-5 bg-[#080c09] text-white select-none">
      {/* แถบด้านบน: ชื่อ, ชิปปัจจุบัน, สถานะ */}
      <header className="flex justify-between items-center bg-[#101712] border border-white/10 p-4 rounded-2xl">
        <div>
          <div className="text-xs text-[#9b9d92] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#d3fa74]" />
            ROOM {room} · {me?.name || 'Player'}
          </div>
          <div className="mt-1">
            <ChipDisplay amount={me?.chips || 0} size="md" />
          </div>
        </div>

        {myBet > 0 && (
          <div className="text-right">
            <span className="text-[10px] text-white/50 uppercase tracking-widest">In pot</span>
            <div className="text-xs text-[#d3fa74] font-bold">
              <ChipDisplay amount={myBet} size="sm" />
            </div>
          </div>
        )}
      </header>

      {/* ตรงกลาง: ไพ่ในมือ 2 ใบ (แตะหรือกดปุ่มเพื่อดู) */}
      <section className="flex flex-col items-center justify-center my-auto py-4">
        {isMyTurn && (
          <div className="mb-4 px-4 py-1.5 rounded-full bg-[#d3fa74] text-black font-extrabold text-sm animate-pulse shadow-[0_0_20px_#d3fa7480]">
            ⚡ YOUR TURN TO ACT
          </div>
        )}

        <div
          className="flex gap-4 justify-center cursor-pointer active:scale-95 transition-transform"
          onMouseDown={() => setPeekAll(true)}
          onMouseUp={() => setPeekAll(false)}
          onTouchStart={() => setPeekAll(true)}
          onTouchEnd={() => setPeekAll(false)}
        >
          <PlayerCard card={privateState?.hole?.[0]} isPeeking={peekAll} />
          <PlayerCard card={privateState?.hole?.[1]} isPeeking={peekAll} />
        </div>

        {/* ปุ่มสลับเปิด/ปิดดูไพ่ */}
        <button
          onClick={() => setPeekAll(!peekAll)}
          className="mt-6 px-5 py-2.5 rounded-xl border border-white/20 bg-white/5 text-xs text-white/70 font-bold active:bg-white/20 flex items-center gap-2"
        >
          {peekAll ? '🔒 Hide Cards' : '👁️ Hold / Tap to Peek Cards'}
        </button>
      </section>

      {/* แถบด้านล่าง: แผงควบคุม Action (กดได้เฉพาะเทิร์นของตัวเอง) */}
      <footer className="w-full flex flex-col gap-3">
        {isMyTurn ? (
          <div className="flex flex-col gap-3">
            {/* Raise Slider / Controls */}
            <div className="bg-[#121a14] border border-white/10 p-3 rounded-2xl flex flex-col gap-2">
              <div className="flex justify-between text-xs text-white/70">
                <span>Raise to:</span>
                <ChipDisplay amount={raiseAmount || currentBet + minRaise} size="sm" />
              </div>
              <input
                type="range"
                min={currentBet + minRaise}
                max={(me?.chips || 0) + myBet}
                step={minRaise}
                value={raiseAmount || currentBet + minRaise}
                onChange={(e) => setRaiseAmount(Number(e.target.value))}
                className="w-full accent-[#d3fa74]"
              />
              <div className="flex gap-2 mt-1">
                <button
                  onClick={() => setRaiseAmount(currentBet + minRaise)}
                  className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                >
                  Min
                </button>
                <button
                  onClick={() => setRaiseAmount((roomState?.pot || 0) / 2 + currentBet)}
                  className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                >
                  1/2 Pot
                </button>
                <button
                  onClick={() => setRaiseAmount((roomState?.pot || 0) + currentBet)}
                  className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                >
                  Pot
                </button>
                <button
                  onClick={() => setRaiseAmount((me?.chips || 0) + myBet)}
                  className="flex-1 py-1.5 rounded-lg bg-purple-950/60 border border-purple-500/40 text-purple-300 text-[10px] font-bold"
                >
                  Max All-in
                </button>
              </div>
            </div>

            {/* ปุ่มกดหลัก: Fold / Check / Call / Raise */}
            <div className="grid grid-cols-3 gap-2">
              {/* Fold */}
              <button
                onClick={() => sendAction('fold')}
                className="py-4 rounded-2xl bg-red-950/80 border border-red-500/50 text-red-300 font-black text-sm active:scale-95 transition-transform"
              >
                FOLD
              </button>

              {/* Check or Call */}
              {callAmount === 0 ? (
                <button
                  onClick={() => sendAction('check')}
                  className="py-4 rounded-2xl bg-white/10 border border-white/30 text-white font-black text-sm active:scale-95 transition-transform"
                >
                  CHECK
                </button>
              ) : (
                <button
                  onClick={() => sendAction('call')}
                  className="py-4 rounded-2xl bg-[#1d6145] border border-[#d3fa74]/50 text-white font-black text-sm active:scale-95 transition-transform flex flex-col items-center justify-center leading-none"
                >
                  <span>CALL</span>
                  <span className="text-[10px] text-[#d3fa74] mt-1">{callAmount.toLocaleString()}</span>
                </button>
              )}

              {/* Raise / All-in */}
              <button
                onClick={() => sendAction('raise', raiseAmount || currentBet + minRaise)}
                className="py-4 rounded-2xl bg-[#d3fa74] text-black font-black text-sm active:scale-95 transition-transform"
              >
                RAISE
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#101712] border border-white/5 p-4 rounded-2xl text-center text-xs text-white/40">
            {me?.folded ? 'You have folded this hand' : 'Waiting for other players to act…'}
          </div>
        )}
      </footer>
    </main>
  );
}
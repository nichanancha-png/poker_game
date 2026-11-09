'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { getSocket } from '../../../lib/socket';

function Chip({ children, className = '' }: { children: any; className?: string }) {
  return (
    <span className={`mono text-[#d3fa74] inline-flex items-center gap-1.5 font-bold ${className}`}>
      <svg className="w-4 h-4 md:w-5 md:h-5 inline-block text-[#d3fa74] shrink-0 drop-shadow" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" strokeDasharray="3 2" />
        <circle cx="12" cy="12" r="6" fill="currentColor" fillOpacity="0.3" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
      {Number(children || 0).toLocaleString()}
    </span>
  );
}

function Card({ card, className = '' }: { card: any; className?: string }) {
  let red = card?.s === '♥' || card?.s === '♦';
  let r = card?.r === 'T' ? '10' : card?.r;

  return (
    <div
      className={`w-[116px] h-[162px] bg-white rounded-2xl shadow-2xl p-2.5 flex flex-col justify-between relative select-none border-2 border-neutral-200 ${
        red ? 'text-red-600' : 'text-neutral-900'
      } ${className}`}
    >
      <div className="flex flex-col items-center leading-none self-start">
        <span className="font-black text-2xl tracking-tighter">{r}</span>
        <span className="text-sm leading-none mt-0.5">{card?.s}</span>
      </div>

      <div className="absolute inset-0 flex items-center justify-center text-6xl pointer-events-none drop-shadow-sm opacity-90">
        {card?.s}
      </div>

      <div className="flex flex-col items-center leading-none self-end rotate-180">
        <span className="font-black text-2xl tracking-tighter">{r}</span>
        <span className="text-sm leading-none mt-0.5">{card?.s}</span>
      </div>
    </div>
  );
}

function CardBack({ className = '' }: { className?: string }) {
  return (
    <div className={`w-[116px] h-[162px] rounded-2xl bg-[#14231d] border-2 border-[#d3fa74]/40 shadow-xl flex items-center justify-center p-2 relative select-none ${className}`}>
      <div className="w-full h-full rounded-xl border border-dashed border-[#d3fa74]/20 flex items-center justify-center bg-[#0d1814]">
        <div className="w-7 h-7 rounded-full border border-[#d3fa74]/30 bg-[#1d352b]/60" />
      </div>
    </div>
  );
}

function getWSOPPosition(mySeat: number, dealerSeat: number, totalPlayers: number) {
  if (totalPlayers === 2) {
    return mySeat === dealerSeat ? 'BTN / SB' : 'BB';
  }
  const offset = (mySeat - dealerSeat + totalPlayers) % totalPlayers;
  const positions8 = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'LJ', 'HJ', 'CO'];
  const positions7 = ['BTN', 'SB', 'BB', 'UTG', 'LJ', 'HJ', 'CO'];
  const positions6 = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'];
  const positions5 = ['BTN', 'SB', 'BB', 'UTG', 'CO'];
  const positions4 = ['BTN', 'SB', 'BB', 'CO'];
  const positions3 = ['BTN', 'SB', 'BB'];

  const tableMap: Record<number, string[]> = {
    8: positions8,
    7: positions7,
    6: positions6,
    5: positions5,
    4: positions4,
    3: positions3,
  };

  const list = tableMap[totalPlayers] || positions8;
  return list[offset] || 'BTN';
}

export default function Player() {
  const { room } = useParams() as { room: string };
  const [name, setName] = useState('');
  const [chips, setChips] = useState(1000);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');
  const [state, setState] = useState<any>(null);
  const [priv, setPriv] = useState<any>(null);
  const [peek, setPeek] = useState(false);
  const [amount, setAmount] = useState(40);
  const [seconds, setSeconds] = useState(30);

  // 🔀 สลับมุมมอง 'focus' (ดูไพ่ตัวเอง) หรือ 'table' (ดูโต๊ะจริง + คนรอบโต๊ะ)
  const [viewMode, setViewMode] = useState<'focus' | 'table'>('table');

  const token = useRef('');
  const socketRef = useRef<any>(null);
  const drag = useRef(false);

  useEffect(() => {
    const s = getSocket();
    socketRef.current = s;
    const storageKey = 'river-room:' + room;
    token.current = localStorage.getItem(storageKey) || '';
    const savedName = localStorage.getItem(storageKey + ':name') || '';
    if (savedName) setName(savedName);

    function onConnect() {
      const t = localStorage.getItem(storageKey);
      if (t) {
        s.emit(
          'room:join',
          { code: room, token: t, name: savedName || 'Player' },
          (res: any) => {
            if (res?.ok) {
              setJoined(true);
              setError('');
            }
          }
        );
      }
    }

    s.on('connect', onConnect);
    s.on('room:state', setState);
    s.on('player:private', setPriv);

    s.on('player:busted', (data: any) => {
      localStorage.removeItem(storageKey);
      token.current = '';
      setJoined(false);
      setError(data.message || 'ชิปหมดแล้ว! กรุณาเติมชิปเพื่อเข้าเล่นใหม่');
    });

    if (s.connected) onConnect();

    return () => {
      s.off('connect', onConnect);
      s.off('room:state', setState);
      s.off('player:private', setPriv);
      s.off('player:busted');
    };
  }, [room]);

  useEffect(() => {
    if (!priv?.deadline) {
      setSeconds(30);
      return;
    }
    const tick = () => setSeconds(Math.max(0, Math.ceil((priv.deadline - Date.now()) / 1000)));
    tick();
    let t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [priv?.deadline]);

  // 🏆 โชว์แชมป์ Tournament
  if (state?.status === 'champion' && state?.champion) {
    const isMe = state.champion.id === priv?.id;
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center p-6 text-center text-white select-none">
        <div className="text-7xl animate-bounce">{isMe ? '👑' : '🏆'}</div>
        <div className="text-xs uppercase tracking-[.4em] text-amber-400 font-extrabold mt-4">
          TOURNAMENT CONCLUDED
        </div>
        <h1 className="text-4xl font-black mt-2 text-white">
          {isMe ? 'YOU ARE THE CHAMPION!' : `${state.champion.name} WON!`}
        </h1>
        <div className="mt-4">
          <Chip className="text-3xl">{state.champion.chips}</Chip>
        </div>
      </main>
    );
  }

  const me = state?.players?.find((p: any) => p.id === priv?.id);
  const myTurn = !!priv?.turn && !!me && !me.folded && !me.allIn && me.chips > 0;
  const currentBet = state?.currentBet || 0;
  const myBet = me?.bet || 0;
  const call = Math.max(0, currentBet - myBet);
  const bb = state?.settings?.bigBlind || 20;
  const pot = state?.pot || 0;

  const minRaise = (state?.currentBet || 0) + (state?.minimumRaise || bb);
  const maxRaise = Math.max(myBet + (me?.chips || 0), (state?.currentBet || 0) + bb);

  const myPosition = me && state?.players ? getWSOPPosition(me.seat, state.dealer, state.players.length) : 'BTN';

  // ตรวจสอบว่าชนะ Main Pot หรือไม่
  const isRoundWinner = (state?.results?.[0]?.winners || []).includes(me?.id);

  function join() {
    setError('');
    const s = socketRef.current;
    s.emit(
      'room:join',
      { code: room, name: name || 'Player', chips, token: token.current || undefined },
      (res: any) => {
        if (res?.error) {
          setError(res.error);
          return;
        }
        token.current = res.token;
        localStorage.setItem('river-room:' + room, res.token);
        localStorage.setItem('river-room:' + room + ':name', name || 'Player');
        setJoined(true);
      }
    );
  }

  function action(type: string, amount?: number) {
    socketRef.current.emit('player:action', { code: room, action: { type, amount } });
    setPeek(false);
  }

  function revealHold(e: any) {
    e.preventDefault();
    drag.current = true;
    setPeek(true);
  }

  function revealEnd() {
    drag.current = false;
    setPeek(false);
  }

  const adjustAmount = (delta: number) => {
    setAmount((prev) => Math.min(maxRaise, Math.max(minRaise, prev + delta)));
  };

  if (!joined || !me) {
    return (
      <main className="min-h-screen grid place-items-center p-5 bg-[#0a0c0a] text-white">
        <div className="w-full max-w-sm glass rounded-3xl p-7 border border-white/10">
          <a href="/" className="text-xs text-[#9b9d92]">
            RIVER ROOM
          </a>
          <div className="text-xs tracking-[.2em] text-[#d3fa74] mt-8">
            ROOM <span className="mono">{room}</span>
          </div>
          <h1 className="text-3xl font-extrabold mt-2">Take a seat.</h1>
          <p className="text-sm text-[#90988e] mt-2">Choose your name and starting stack.</p>

          <label className="block text-xs text-[#9b9d92] mt-7">
            PLAYER NAME
            <input
              autoFocus
              maxLength={18}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="block w-full mt-2 p-3 rounded-xl bg-[#0e130f] border border-[#303830] text-white text-base outline-none focus:border-[#d3fa74]"
            />
          </label>

          <label className="block text-xs text-[#9b9d92] mt-4">
            STARTING CHIPS <Chip className="text-sm ml-1">{chips}</Chip>
            <input
              type="range"
              min="100"
              max="10000"
              step="100"
              value={chips}
              onChange={(e) => setChips(+e.target.value)}
              className="block w-full mt-4 accent-[#d3fa74]"
            />
            <div className="flex justify-between text-[10px] text-[#687167]">
              <span>100</span>
              <span>10,000</span>
            </div>
          </label>

          {error && <div className="text-sm text-[#ff9988] mt-4 p-3 bg-red-950/40 border border-red-500/30 rounded-xl">{error}</div>}

          <button onClick={join} className="btn-primary rounded-xl w-full py-4 mt-6 font-bold">
            Join table ↗
          </button>
          <div className="text-center text-[10px] text-[#596157] mt-4">UP TO 8 PLAYERS · WSOP RULES</div>
        </div>
      </main>
    );
  }

  // ผู้เล่นคนอื่นๆ รอบโต๊ะ
  const otherPlayers = (state?.players || []).filter((p: any) => p.id !== me.id);

  return (
    <main className="min-h-screen max-w-md mx-auto px-3.5 pt-3.5 pb-6 flex flex-col justify-between bg-[#080c09] text-white select-none">
      {/* Header: สลับมุมมอง และข้อมูลชิปตัวเอง */}
      <header className="flex justify-between items-center bg-[#101712] border border-white/10 p-2.5 rounded-2xl">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="mono text-xs text-[#d3fa74]">TABLE {room}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-zinc-700 text-white font-black text-[9px] border border-zinc-500">
              {myPosition}
            </span>
          </div>
          
          <div className="flex gap-1 mt-1.5">
            <button
              onClick={() => setViewMode('table')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                viewMode === 'table' ? 'bg-[#d3fa74] text-black shadow' : 'bg-white/5 text-white/50'
              }`}
            >
              🏟️ Table View
            </button>
            <button
              onClick={() => setViewMode('focus')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                viewMode === 'focus' ? 'bg-[#d3fa74] text-black shadow' : 'bg-white/5 text-white/50'
              }`}
            >
              🎴 Cards View
            </button>
          </div>
        </div>

        <div className="text-right">
          <div className="text-[9px] text-[#8d9589] uppercase tracking-wider">YOUR STACK</div>
          <Chip className="text-base md:text-lg">{me.chips}</Chip>
          <div className="mono text-[9px] text-[#d3fa74]/80">({(me.chips / bb).toFixed(1)} BB)</div>
        </div>
      </header>

      {/* บาร์สถานะ + แจ้งเตือนคนชนะ */}
      <div className="flex justify-between items-center mt-2 px-1">
        <div>
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            {me.name}
            {isRoundWinner && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-black font-black text-[9px] animate-bounce">
                👑 YOU WON!
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#657063]">
            BLINDS: <b className="text-white text-xs">{state?.settings.smallBlind} / {state?.settings.bigBlind}</b>
          </div>
        </div>

        {myTurn && priv?.deadline && (
          <div className={`mono text-xl font-black ${seconds < 8 ? 'text-[#ff8d73] animate-pulse' : 'text-[#d3fa74]'}`}>
            {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
          </div>
        )}
      </div>

      {/* 🏟️ โหมด TABLE VIEW: แสดงโต๊ะจริง ผู้เล่นทุกคนรอบโต๊ะ และ Action ของแต่ละคน */}
      {viewMode === 'table' ? (
        <div className="my-2 rounded-3xl border border-white/10 bg-[#0c140f] p-3 flex flex-col justify-between min-h-[350px]">
          {/* รายชื่อผู้เล่นคนอื่นๆ พร้อม Action Bubble ว่าใครทำอะไรไปบ้าง */}
          <div className="grid grid-cols-3 gap-1.5">
            {otherPlayers.map((p: any) => {
              const isHisTurn = state?.turn === p.id;
              const hasAction = state?.lastAction?.playerId === p.id;

              return (
                <div
                  key={p.id}
                  className={`rounded-xl p-1.5 text-center border relative transition-all ${
                    isHisTurn
                      ? 'border-[#d3fa74] bg-[#14281e] shadow-[0_0_15px_#d3fa7450]'
                      : 'border-white/5 bg-black/40'
                  } ${p.folded ? 'opacity-35' : ''}`}
                >
                  {/* Action Bubble บอกชัดเจนว่าใครเพิ่งทำอะไร */}
                  {hasAction && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20">
                      <span className={`px-1.5 py-0.2 rounded-full text-[8px] font-black uppercase shadow border ${
                        state.lastAction.type === 'fold' ? 'bg-red-950 text-red-300 border-red-500' :
                        state.lastAction.type === 'raise' ? 'bg-amber-950 text-amber-300 border-amber-400' :
                        'bg-[#14281e] text-[#d3fa74] border-[#d3fa74]'
                      }`}>
                        {state.lastAction.type}
                      </span>
                    </div>
                  )}

                  <div className="text-[10px] font-bold truncate text-white/90">{p.name}</div>
                  <div className="text-[9px] mono text-[#d3fa74]">{Number(p.chips).toLocaleString()}</div>
                  {p.bet > 0 && <div className="text-[8px] text-amber-300 font-bold">Bet: {p.bet}</div>}
                </div>
              );
            })}
          </div>

          {/* ไพ่กองกลาง 5 ใบ และ Pot */}
          <div className="my-3 text-center flex flex-col items-center">
            <span className="text-[9px] uppercase tracking-widest text-white/40 mb-1">
              POT: <b className="text-[#d3fa74] text-xs font-mono">{Number(state?.pot || 0).toLocaleString()}</b>
            </span>

            <div className="flex gap-1.5 justify-center">
              {(state?.board || []).map((c: any, i: number) => (
                <div key={i} className={`w-9 h-13 md:w-11 md:h-16 bg-white rounded-lg p-1 text-center font-bold text-xs flex flex-col justify-between shadow ${c.s === '♥' || c.s === '♦' ? 'text-red-600' : 'text-black'}`}>
                  <span className="leading-none text-left text-[11px]">{c.r === 'T' ? '10' : c.r}</span>
                  <span className="text-sm md:text-base">{c.s}</span>
                </div>
              ))}
              {Array.from({ length: 5 - (state?.board?.length || 0) }, (_, i) => (
                <div key={'empty' + i} className="w-9 h-13 md:w-11 md:h-16 rounded-lg border border-dashed border-white/20 bg-black/20" />
              ))}
            </div>
          </div>

          {/* ไพ่ของเรา (หงายให้เห็นเลยในโหมด Table View) */}
          <div className="flex flex-col items-center">
            <span className="text-[9px] uppercase tracking-widest text-[#d3fa74] font-bold mb-1">YOUR CARDS</span>
            <div className="flex gap-2 justify-center">
              {priv?.hole?.[0] ? <Card card={priv.hole[0]} className="w-16 h-24 p-1.5 text-base" /> : <CardBack className="w-16 h-24" />}
              {priv?.hole?.[1] ? <Card card={priv.hole[1]} className="w-16 h-24 p-1.5 text-base" /> : <CardBack className="w-16 h-24" />}
            </div>
          </div>
        </div>
      ) : (
        /* 🎴 โหมด CARDS VIEW: โชว์ไพ่ตัวเองใหญ่ๆ แอบดูได้ */
        <div className="my-auto rounded-3xl border border-[#2d352e] bg-[#131914] p-4 shadow-2xl">
          <div className="flex justify-between items-center">
            <div>
              <div className="text-[10px] tracking-[.2em] text-[#8f978b] uppercase font-bold">YOUR PRIVATE HAND</div>
              <div className="text-xs text-[#586256] mt-0.5">{peek ? 'Release to hide' : 'Hold / Drag corner to peek'}</div>
            </div>
            <button
              onClick={() => setPeek((v) => !v)}
              className="text-xs text-[#d3fa74] px-3.5 py-1.5 rounded-xl border border-[#394437] bg-white/5 active:bg-white/10 font-bold"
            >
              {peek ? 'Hide' : 'Show'}
            </button>
          </div>

          <div
            className="h-[185px] relative flex items-center justify-center mt-3 select-none touch-none cursor-pointer"
            onPointerDown={revealHold}
            onPointerUp={revealEnd}
            onPointerCancel={revealEnd}
            onPointerLeave={() => {
              if (drag.current) revealEnd();
            }}
          >
            <motion.div
              animate={{ rotate: peek ? -8 : 0, y: peek ? -10 : 0, x: peek ? -25 : 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className="absolute -ml-12 z-10"
            >
              {peek ? <Card card={priv?.hole?.[0]} /> : <CardBack />}
            </motion.div>

            <motion.div
              animate={{ rotate: peek ? 8 : 0, y: peek ? -10 : 0, x: peek ? 25 : 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className="absolute ml-12"
            >
              {peek ? <Card card={priv?.hole?.[1]} /> : <CardBack />}
            </motion.div>
          </div>
        </div>
      )}

      {/* แผงควบคุม Action */}
      <section className="mt-2">
        {myTurn ? (
          <>
            <div className="flex justify-between items-center text-xs text-[#9ca398] mb-1.5 px-1">
              <span>
                TO CALL: <Chip className="text-sm text-white ml-1">{call}</Chip>
              </span>
              <span>
                POT: <Chip className="text-sm">{pot}</Chip>
              </span>
            </div>

            {/* 🔥 Smart Fold: ถ้า Check ได้ฟรี จะซ่อนปุ่ม Fold ให้กด Check สบายใจ ไม่พลาดแน่นอน */}
            {call === 0 ? (
              <button
                onClick={() => action('check')}
                className="w-full py-3.5 rounded-2xl text-base font-black text-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 transition-transform shadow-lg border border-emerald-400/50"
              >
                CHECK (FREE)
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => action('fold')}
                  className="py-3.5 rounded-2xl text-sm font-bold text-red-300 bg-red-950/50 border border-red-500/40 active:scale-95 transition-transform"
                >
                  FOLD
                </button>
                <button
                  onClick={() => action('call')}
                  className="btn-primary py-3.5 rounded-2xl text-sm font-bold active:scale-95 transition-transform flex flex-col items-center justify-center leading-none"
                >
                  <span>CALL</span>
                  <span className="text-[10px] mt-1">{call.toLocaleString()}</span>
                </button>
              </div>
            )}

            {/* แถบ Bet/Raise */}
            <div className="mt-2 rounded-2xl border border-[#2d352e] bg-[#111712] p-2.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#9b9d92] font-semibold">{call === 0 ? 'BET TO:' : 'RAISE TO:'}</span>
                <div className="flex items-center gap-1.5">
                  <Chip className="text-base">{amount}</Chip>
                  <span className="mono text-xs text-white/50">({(amount / bb).toFixed(1)} BB)</span>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-1.5">
                <button
                  type="button"
                  onClick={() => adjustAmount(-10)}
                  className="w-10 h-8 rounded-lg bg-white/10 text-white font-bold text-xs active:scale-90"
                >
                  -10
                </button>
                <input
                  type="range"
                  min={minRaise}
                  max={maxRaise}
                  step={10}
                  value={Math.min(amount, maxRaise)}
                  onChange={(e) => setAmount(+e.target.value)}
                  className="flex-1 accent-[#d3fa74]"
                />
                <button
                  type="button"
                  onClick={() => adjustAmount(10)}
                  className="w-10 h-8 rounded-lg bg-white/10 text-white font-bold text-xs active:scale-90"
                >
                  +10
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 mt-2">
                {call === 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setAmount(Math.max(minRaise, Math.floor(pot / 3)))}
                      className="py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                    >
                      1/3 Pot
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmount(Math.max(minRaise, Math.floor(pot / 2)))}
                      className="py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                    >
                      1/2 Pot
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmount(Math.max(minRaise, pot))}
                      className="py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                    >
                      1 Pot
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setAmount(Math.min(maxRaise, Math.max(minRaise, currentBet * 2)))}
                      className="py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                    >
                      *2
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmount(Math.min(maxRaise, Math.max(minRaise, currentBet * 3)))}
                      className="py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                    >
                      *3
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmount(Math.min(maxRaise, Math.max(minRaise, currentBet * 4)))}
                      className="py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold"
                    >
                      *4
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setAmount(maxRaise)}
                  className="py-1 rounded-lg bg-purple-950/60 border border-purple-500/40 text-purple-300 text-[10px] font-bold"
                >
                  All-in
                </button>
              </div>

              <button
                onClick={() => action('raise', Math.min(amount, me.bet + me.chips))}
                disabled={me.chips + me.bet <= state.currentBet}
                className="btn-primary w-full py-2.5 mt-2 rounded-xl text-sm font-bold disabled:opacity-30 active:scale-95 transition-transform"
              >
                {call === 0 ? 'Bet' : 'Raise'} {amount.toLocaleString()}
              </button>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-[#2a322b] bg-[#111712] p-3 text-xs text-[#8f978c] text-center">
            {me.folded
              ? 'You folded. Waiting for next hand…'
              : me.allIn
              ? 'You are all-in.'
              : state?.status === 'result'
              ? 'Hand finished. Waiting for next hand.'
              : state?.status === 'lobby'
              ? 'Waiting for the host to deal.'
              : `${state?.players?.find((p: any) => p.id === state?.turn)?.name || 'Player'} to act…`}
          </div>
        )}
      </section>

      <footer className="mt-2 text-center text-[9px] tracking-[.15em] text-[#4f594d]">
        YOUR CARDS ARE PRIVATE · WSOP RULES
      </footer>
    </main>
  );
}
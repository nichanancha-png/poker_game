'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { getSocket } from '../../../lib/socket';

// 🪙 Component ไอคอนชิปพร้อมตัวเลขขนาดใหญ่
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

// 🎴 หน้าไพ่: ดอกใหญ่ตรงกลาง + 2 มุมตรงข้าม
function Card({ card }: { card: any }) {
  let red = card?.s === '♥' || card?.s === '♦';
  let r = card?.r === 'T' ? '10' : card?.r;

  return (
    <div
      className={`w-[112px] h-[158px] bg-white rounded-2xl shadow-2xl p-2.5 flex flex-col justify-between relative select-none border-2 border-neutral-200 ${
        red ? 'text-red-600' : 'text-neutral-900'
      }`}
    >
      {/* มุมซ้ายบน */}
      <div className="flex flex-col items-center leading-none self-start">
        <span className="font-black text-xl tracking-tighter">{r}</span>
        <span className="text-xs leading-none mt-0.5">{card?.s}</span>
      </div>

      {/* ดอกตรงกลางขนาดใหญ่ */}
      <div className="absolute inset-0 flex items-center justify-center text-5xl pointer-events-none drop-shadow-sm opacity-90">
        {card?.s}
      </div>

      {/* มุมขวาล่าง กลับหัว 180 องศา */}
      <div className="flex flex-col items-center leading-none self-end rotate-180">
        <span className="font-black text-xl tracking-tighter">{r}</span>
        <span className="text-xs leading-none mt-0.5">{card?.s}</span>
      </div>
    </div>
  );
}

// 🎴 หลังไพ่: ลายเรียบหรู ไม่มีดอก
function CardBack() {
  return (
    <div className="w-[112px] h-[158px] rounded-2xl bg-[#14231d] border-2 border-[#d3fa74]/40 shadow-xl flex items-center justify-center p-2 relative select-none">
      <div className="w-full h-full rounded-xl border border-dashed border-[#d3fa74]/20 flex items-center justify-center bg-[#0d1814]">
        <div className="w-6 h-6 rounded-full border border-[#d3fa74]/30 bg-[#1d352b]/60" />
      </div>
    </div>
  );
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

  const token = useRef('');
  const socketRef = useRef<any>(null);
  const drag = useRef(false);

  useEffect(() => {
    const s = getSocket();
    socketRef.current = s;
    const storageKey = 'river-room:' + room;
    token.current = localStorage.getItem(storageKey) || '';

    function onConnect() {
      const t = localStorage.getItem(storageKey);
      if (t) {
        s.emit(
          'room:join',
          { code: room, token: t, name: localStorage.getItem(storageKey + ':name') || 'Player' },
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
    if (s.connected) onConnect();

    return () => {
      s.off('connect', onConnect);
      s.off('room:state', setState);
      s.off('player:private', setPriv);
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

  const me = state?.players?.find((p: any) => p.id === priv?.id);
  const myTurn = !!priv?.turn && !!me && !me.folded && !me.allIn && me.chips > 0;
  const call = Math.max(0, (state?.currentBet || 0) - (me?.bet || 0));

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

  // หน้าจอตอนยังไม่ได้เข้าห้อง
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

          {error && <div className="text-sm text-[#ff9988] mt-4">{error}</div>}

          <button onClick={join} className="btn-primary rounded-xl w-full py-4 mt-6 font-bold">
            Join table ↗
          </button>
          <div className="text-center text-[10px] text-[#596157] mt-4">UP TO 8 PLAYERS · PRIVATE HANDS</div>
        </div>
      </main>
    );
  }

  // หน้าจอผู้เล่น (ตัดโต๊ะกลางออกทั้งหมด)
  return (
    <main className="min-h-screen max-w-md mx-auto px-5 pt-6 pb-8 flex flex-col justify-between bg-[#080c09] text-white">
      {/* ส่วนบน: ข้อมูลโต๊ะ และ ชิปของผู้เล่น */}
      <header className="flex justify-between items-center bg-[#101712] border border-white/10 p-4 rounded-2xl">
        <div>
          <div className="text-[10px] tracking-[.22em] text-[#8d9589]">RIVER ROOM</div>
          <div className="mono text-sm text-[#d3fa74] mt-0.5">TABLE {room}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-[#8d9589] uppercase tracking-wider">YOUR STACK</div>
          <div className="mt-0.5">
            <Chip className="text-xl md:text-2xl">{me.chips}</Chip>
          </div>
        </div>
      </header>

      {/* ข้อมูลสถานะของผู้เล่น */}
      <div className="flex justify-between items-center mt-4 px-1">
        <div>
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            {me.name}
            <span className="text-xs text-[#d3fa74]">
              {me.dealer ? '· (D)' : me.smallBlind ? '· (SB)' : me.bigBlind ? '· (BB)' : ''}
            </span>
          </div>
          <div className="text-xs text-[#657063] mt-0.5 font-medium">
            {me.folded
              ? 'FOLDED'
              : me.allIn
              ? 'ALL IN'
              : myTurn
              ? '⚡ YOUR TURN TO ACT'
              : state?.turn
              ? 'Waiting for action'
              : 'Hand complete'}
          </div>
        </div>

        {myTurn && (
          <div className={`mono text-2xl font-black ${seconds < 8 ? 'text-[#ff8d73] animate-pulse' : 'text-[#d3fa74]'}`}>
            {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
          </div>
        )}
      </div>

      {/* ส่วนกลาง: ไพ่ลับ 2 ใบ (แตะหรือสไลด์เพื่อแอบดู) */}
      <div className="my-auto rounded-3xl border border-[#2d352e] bg-[#131914] p-5 shadow-2xl">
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
          className="h-[190px] relative flex items-center justify-center mt-3 select-none touch-none cursor-pointer"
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

      {/* ส่วนล่าง: แผง Action ควบคุมการเล่น */}
      <section className="mt-4">
        {myTurn ? (
          <>
            <div className="flex justify-between items-center text-xs text-[#9ca398] mb-2 px-1">
              <span>
                TO CALL: <Chip className="text-sm text-white ml-1">{call}</Chip>
              </span>
              <span>
                BLINDS {state.settings.smallBlind}/{state.settings.bigBlind}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => action('fold')} className="glass py-4 rounded-2xl text-sm font-bold text-red-300 bg-red-950/40 border-red-500/30 active:scale-95 transition-transform">
                Fold
              </button>
              {call === 0 ? (
                <button onClick={() => action('check')} className="glass py-4 rounded-2xl text-sm font-bold text-white bg-white/10 active:scale-95 transition-transform">
                  Check
                </button>
              ) : (
                <button onClick={() => action('call')} className="btn-primary py-4 rounded-2xl text-sm font-bold active:scale-95 transition-transform flex flex-col items-center justify-center leading-none">
                  <span>Call</span>
                  <span className="text-[10px] mt-1">{call.toLocaleString()}</span>
                </button>
              )}
            </div>

            {/* แถบ Raise */}
            <div className="mt-3 rounded-2xl border border-[#2d352e] bg-[#111712] p-3.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#9b9d92] font-semibold">RAISE TO:</span>
                <Chip className="text-base">{amount}</Chip>
              </div>

              <input
                type="range"
                min={(state?.currentBet || 0) + (state?.minimumRaise || state.settings.bigBlind)}
                max={Math.max(me.bet + me.chips, (state?.currentBet || 0) + state.settings.bigBlind)}
                step={state.settings.bigBlind}
                value={Math.min(amount, Math.max(me.bet + me.chips, (state?.currentBet || 0) + state.settings.bigBlind))}
                onChange={(e) => setAmount(+e.target.value)}
                className="w-full mt-3 accent-[#d3fa74]"
              />

              <div className="grid grid-cols-2 gap-2 mt-2.5">
                <button
                  onClick={() => action('raise', Math.min(amount, me.bet + me.chips))}
                  disabled={me.chips + me.bet <= state.currentBet}
                  className="btn-primary py-3 rounded-xl text-sm font-bold disabled:opacity-30 active:scale-95 transition-transform"
                >
                  Raise
                </button>
                <button
                  onClick={() => action('allin')}
                  className="rounded-xl py-3 bg-[#32221f] text-[#ff9f87] border border-[#633a30] text-sm font-bold active:scale-95 transition-transform"
                >
                  All-in · {Number(me.chips).toLocaleString()}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-[#2a322b] bg-[#111712] p-4 text-xs text-[#8f978c] text-center">
            {me.folded
              ? 'You folded this hand.'
              : me.allIn
              ? 'You are all-in.'
              : state.status === 'result'
              ? 'Hand finished. Waiting for next hand.'
              : state.status === 'lobby'
              ? 'Waiting for the host to deal.'
              : `${state.players.find((p: any) => p.id === state.turn)?.name || 'Player'} to act…`}
          </div>
        )}
      </section>

      <footer className="mt-4 text-center text-[9px] tracking-[.15em] text-[#4f594d]">
        YOUR CARDS ARE PRIVATE · TABLE DISPLAY ON BIG SCREEN
      </footer>
    </main>
  );
}
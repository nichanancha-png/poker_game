'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { getSocket } from '../../../lib/socket';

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

function PlayingCard({ card, highlight, faceDown, className = '' }: { card?: any; highlight?: boolean; faceDown?: boolean; className?: string }) {
  if (faceDown || !card) {
    return (
      <div
        className={`w-12 h-[72px] md:w-16 md:h-[94px] rounded-xl bg-[#14231d] border-2 border-[#d3fa74]/40 shadow-md flex items-center justify-center p-1 select-none relative ${
          highlight ? 'ring-4 ring-[#d3fa74]' : ''
        } ${className}`}
      >
        <div className="w-full h-full rounded-lg border border-dashed border-[#d3fa74]/20 flex items-center justify-center">
          <div className="w-4 h-4 rounded-full border border-[#d3fa74]/30 bg-[#1d352b]/60" />
        </div>
      </div>
    );
  }

  const isRed = card.s === '♥' || card.s === '♦';
  const rank = card.r === 'T' ? '10' : card.r;

  return (
    <div
      className={`w-12 h-[72px] md:w-16 md:h-[94px] rounded-xl bg-white shadow-xl p-1.5 flex flex-col justify-between relative select-none border-2 ${
        highlight ? 'ring-4 ring-[#d3fa74] border-[#d3fa74]' : 'border-neutral-200'
      } ${isRed ? 'text-red-600' : 'text-neutral-900'} ${className}`}
    >
      <div className="flex flex-col items-center leading-none self-start">
        <span className="font-black text-sm md:text-base tracking-tighter">{rank}</span>
        <span className="text-[11px] md:text-xs leading-none">{card.s}</span>
      </div>

      <div className="absolute inset-0 flex items-center justify-center text-3xl md:text-4xl pointer-events-none drop-shadow-sm opacity-90">
        {card.s}
      </div>

      <div className="flex flex-col items-center leading-none self-end rotate-180">
        <span className="font-black text-sm md:text-base tracking-tighter">{rank}</span>
        <span className="text-[11px] md:text-xs leading-none">{card.s}</span>
      </div>
    </div>
  );
}

export default function Host() {
  const { room } = useParams() as { room: string };
  const [state, setState] = useState<any>(null);
  const [joinOrigin, setJoinOrigin] = useState('');
  
  // 🔥 เก็บไพ่ทั้งหมดที่ Server ส่งมาให้ Host คนเดียว (รวมถึงคนหมอบ)
  const [hostHoles, setHostHoles] = useState<any>({});
  const [peekFolded, setPeekFolded] = useState<Record<string, boolean>>({});

  // นาฬิกานับถอยหลัง Blinds
  const [blindTimeLeft, setBlindTimeLeft] = useState('');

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
    
    // ฟัง Event ไพ่ทั้งหมดเฉพาะ Host
    s.on('host:allHoles', (holes: any[]) => {
      const map: any = {};
      holes.forEach(h => { map[h.id] = h.hole; });
      setHostHoles(map);
    });

    return () => {
      s.off('room:state', setState);
      s.off('host:allHoles');
    };
  }, [room]);

  // ตัวนับเวลาถอยหลัง Blinds สำหรับโหมด Tournament
  useEffect(() => {
    if (state?.mode !== 'tournament' || !state?.nextBlindAt) return;
    const tick = () => {
      const diff = Math.max(0, Math.ceil((state.nextBlindAt - Date.now()) / 1000));
      const m = String(Math.floor(diff / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      setBlindTimeLeft(`${m}:${s}`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [state?.nextBlindAt, state?.mode]);

  if (!state) {
    return <main className="min-h-screen grid place-items-center text-[#9b9d92]">Connecting to table…</main>;
  }

  if (state.status === 'champion' && state.champion) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center p-6 text-center select-none relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-600/30 via-black to-black" />
        <div className="z-10 flex flex-col items-center max-w-xl">
          <div className="text-7xl md:text-8xl animate-bounce">🏆</div>
          <div className="text-sm md:text-base tracking-[.4em] text-amber-400 font-extrabold uppercase mt-4">
            WSOP TOURNAMENT CHAMPION
          </div>
          <h1 className="text-5xl md:text-7xl font-black text-white mt-2 tracking-tight drop-shadow-[0_0_30px_#f59e0b80]">
            {state.champion.name}
          </h1>

          <div className="mt-6 flex flex-col items-center gap-2">
            <span className="text-xs uppercase tracking-widest text-white/50">WINNING CHIPS</span>
            <Chip className="text-4xl md:text-5xl">{state.champion.chips}</Chip>
          </div>

          {state.champion.hole?.length === 2 && (
            <div className="mt-8 flex flex-col items-center">
              <span className="text-xs tracking-widest text-white/40 uppercase mb-3">Winning Hand</span>
              <div className="flex gap-3 justify-center">
                <PlayingCard card={state.champion.hole[0]} highlight className="scale-110 shadow-2xl" />
                <PlayingCard card={state.champion.hole[1]} highlight className="scale-110 shadow-2xl" />
              </div>
            </div>
          )}

          <div className="mt-12 text-xs text-white/40 tracking-widest uppercase">
            ROOM {room} · TOURNAMENT CONCLUDED
          </div>
        </div>
      </main>
    );
  }

  const players = state.players || [];
  const board = state.board || [];
  const shareUrl = joinOrigin
    ? `${joinOrigin}/play/${room}`
    : typeof window !== 'undefined'
    ? `${location.origin}/play/${room}`
    : '';

  const reveal: any = {};
  (state.showdown || []).forEach((x: any) => {
    reveal[x.id] = x;
  });

  const allInMap: any = {};
  (state.allInHoles || []).forEach((x: any) => {
    allInMap[x.id] = x.hole;
  });

  const isBest = (card: any, hand: any[]) => !!card && hand?.some((c: any) => c.r === card.r && c.s === card.s);
  const lastAction = state.lastAction;
  const bb = state.settings?.bigBlind || 20;
  const potBB = ((state.pot || 0) / bb).toFixed(1);
  const isShowdownPhase = state.status === 'showdown' || state.status === 'result';
  const mainPotWinners: string[] = state.results?.[0]?.winners || [];

  return (
    <main className="min-h-screen p-4 md:p-8 flex flex-col relative overflow-hidden">
      <header className="flex justify-between items-center">
        <a href="/" className="font-extrabold tracking-[.15em] text-sm">
          RIVER ROOM <span className="text-[#697267]">/</span> HOST
        </a>
        <div className="flex gap-3 items-center">
          {/* แสดงเวลานับถอยหลัง Blinds ในโหมด Tournament */}
          {state.mode === 'tournament' && blindTimeLeft && (
            <span className="px-3 py-1.5 rounded-lg bg-amber-950/80 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold animate-pulse">
              ⏳ Next Blinds: {blindTimeLeft}
            </span>
          )}
          <span className="badge rounded-lg px-3 py-2 text-xs text-[#a8aea3]">
            {state.mode === 'tournament' ? 'TOURNAMENT' : 'CASH GAME'}
          </span>
          <button onClick={() => navigator.clipboard.writeText(shareUrl)} className="glass rounded-lg px-3 py-2 text-xs">
            Copy join link
          </button>
        </div>
      </header>

      <div className="mt-7 flex-1 grid xl:grid-cols-[1fr_290px] gap-5 min-h-0">
        <section className="glass rounded-3xl p-4 md:p-7 flex flex-col min-h-[630px]">
          <div className="flex justify-between text-xs text-[#9ca298]">
            <span>
              ROOM <b className="mono text-[#d3fa74] tracking-[.25em] ml-2">{room}</b>
            </span>
            <span>
              {state.allInRunout ? '🔥 ALL-IN RUNOUT IN PROGRESS' : `${state.street?.toUpperCase()} ${state.turn ? '· ACTION IN PROGRESS' : ''}`}
            </span>
          </div>

          <div className="flex-1 flex items-center justify-center min-h-[490px]">
            <div className="felt relative w-full max-w-4xl aspect-[1.55] rounded-[50%] border-[12px] border-[#382d21] flex items-center justify-center shadow-2xl">
              
              <div className="text-center z-10">
                <div className="text-[11px] md:text-xs tracking-[.3em] text-[#d3fa74] font-black mb-3">
                  RIVER ROOM · TEXAS HOLD’EM (MAX 8)
                </div>

                {/* ไพ่กองกลาง */}
                <div className="flex gap-2 justify-center">
                  {Array.from({ length: 5 }, (_, i) => (
                    <PlayingCard
                      key={i}
                      card={board[i]}
                      highlight={isShowdownPhase && players.some((p: any) => isBest(board[i], reveal[p.id]?.hand || []))}
                    />
                  ))}
                </div>

                {/* Pot กลาง + ชิปเอฟเฟกต์ */}
                <div className="mt-3 flex flex-col items-center relative">
                  <div className="text-[10px] tracking-[.2em] text-white/50">
                    {state.sidePots?.length > 1 ? 'MAIN + SIDE POTS' : 'TOTAL POT'}
                  </div>
                  <div className="mt-0.5 flex flex-col items-center">
                    <Chip className={`text-3xl md:text-4xl transition-all duration-500 ${state.chipAnimation === 'collect' ? 'scale-125 text-amber-300 drop-shadow-[0_0_20px_#f59e0b]' : ''}`}>
                      {state.pot}
                    </Chip>
                    <span className="mono text-sm text-[#d3fa74]/80 font-bold mt-0.5">({potBB} BB)</span>
                  </div>

                  <div className="mt-2 px-3 py-1 rounded-full bg-black/60 border border-white/15 text-xs text-white font-mono font-bold tracking-wider">
                    BLINDS: <span className="text-[#d3fa74]">{state.settings.smallBlind}</span> / <span className="text-[#d3fa74]">{state.settings.bigBlind}</span>
                  </div>

                  {state.sidePots?.length > 1 && (
                    <div className="flex gap-2 mt-2">
                      {state.sidePots.map((p: any, i: number) => (
                        <span key={i} className="badge rounded-md px-2 py-1 text-[9px] text-[#dbe3d4]">
                          {i === 0 ? 'MAIN' : 'SIDE ' + i} <Chip>{p.amount}</Chip>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ผู้เล่นรอบโต๊ะ */}
              {players.map((p: any, i: number) => {
                let n = players.length;
                let angle = (i / n) * Math.PI * 2 - Math.PI / 2;
                let x = 50 + Math.cos(angle) * 43;
                let y = 50 + Math.sin(angle) * 40;
                let sd: any = reveal[p.id];
                const isLastActor = lastAction?.playerId === p.id;
                const isHeadsUp = players.filter((pl: any) => pl.chips > 0 || !pl.folded).length === 2;
                const isRoundWinner = isShowdownPhase && mainPotWinners.includes(p.id);
                const isBottomSeat = y > 60;

                const autoRevealedHole = allInMap[p.id];
                const isFolded = p.folded;
                const foldedHole = hostHoles[p.id];

                return (
                  <div
                    key={p.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
                    style={{ left: `${x}%`, top: `${y}%` }}
                  >
                    {isRoundWinner && (
                      <div className={`absolute left-1/2 -translate-x-1/2 z-40 whitespace-nowrap animate-bounce ${isBottomSeat ? '-bottom-9' : '-top-10'}`}>
                        <span className="px-3 py-1 rounded-full text-xs font-black shadow-[0_0_25px_#f59e0b] bg-amber-400 text-black border-2 border-white flex items-center gap-1">
                          👑 WINNER
                        </span>
                      </div>
                    )}

                    {isLastActor && !isRoundWinner && (
                      <div className={`absolute left-1/2 -translate-x-1/2 z-30 whitespace-nowrap animate-bounce ${isBottomSeat ? '-bottom-8' : '-top-8'}`}>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] md:text-xs font-black shadow-xl border uppercase tracking-wider ${
                            lastAction.type === 'fold'
                              ? 'bg-red-950/90 text-red-300 border-red-500'
                              : lastAction.type === 'raise'
                              ? 'bg-amber-950/90 text-amber-300 border-amber-400'
                              : lastAction.type === 'allin'
                              ? 'bg-purple-950/90 text-purple-300 border-purple-400'
                              : 'bg-[#14281e] text-[#d3fa74] border-[#d3fa74]'
                          }`}
                        >
                          {lastAction.type} {lastAction.amount > 0 ? Number(lastAction.amount).toLocaleString() : ''}
                        </span>
                      </div>
                    )}

                    <div
                      className={`rounded-2xl border px-2.5 py-2 md:px-3 md:py-2.5 min-w-[84px] md:min-w-[110px] text-center backdrop-blur transition-all ${
                        isRoundWinner
                          ? 'border-amber-400 bg-amber-950/80 shadow-[0_0_35px_#f59e0b90] scale-110'
                          : state.turn === p.id
                          ? 'border-[#d3fa74] bg-[#14281e] shadow-[0_0_20px_#d3fa7440] scale-105'
                          : 'border-white/10 bg-[#10261d]/90'
                      } ${p.folded ? 'opacity-40' : ''}`}
                    >
                      <div className="flex items-center justify-center gap-1 text-[9px] md:text-[10px] text-white/55">
                        {p.dealer && (
                          <span className="rounded-full bg-zinc-600 text-white font-black px-1.5 py-0.2 text-[8px] md:text-[9px] shadow border border-zinc-400/50">
                            {isHeadsUp ? 'BTN/SB' : 'BTN'}
                          </span>
                        )}
                        {p.smallBlind && !isHeadsUp && <span className="font-bold text-white/80">SB</span>}
                        {p.bigBlind && <span className="font-bold text-white/80">BB</span>}
                        {p.allIn && <span className="text-[#d3fa74] font-bold">ALL IN</span>}
                      </div>

                      <div className="font-bold text-xs md:text-sm truncate mt-0.5">{p.name}</div>
                      
                      <div className="mt-0.5">
                        <Chip className="text-xs md:text-sm">{p.chips}</Chip>
                      </div>

                      {p.bet > 0 && (
                        <div className={`absolute left-1/2 -translate-x-1/2 top-full mt-1 badge rounded-full px-2 text-[9px] transition-all duration-500 ${state.chipAnimation === 'collect' ? 'opacity-0 scale-50 -translate-y-8' : ''}`}>
                          <Chip>{p.bet}</Chip>
                        </div>
                      )}

                      {/* หงายไพ่อัตโนมัติเมื่อ All-In หรือตอน Showdown */}
                      {(autoRevealedHole || (isShowdownPhase && sd)) && (
                        <div className="flex gap-1 justify-center mt-2 animate-flip-in">
                          <PlayingCard card={autoRevealedHole ? autoRevealedHole[0] : sd.hole?.[0]} highlight={isShowdownPhase && isBest(autoRevealedHole ? autoRevealedHole[0] : sd.hole?.[0], sd?.hand || [])} />
                          <PlayingCard card={autoRevealedHole ? autoRevealedHole[1] : sd.hole?.[1]} highlight={isShowdownPhase && isBest(autoRevealedHole ? autoRevealedHole[1] : sd.hole?.[1], sd?.hand || [])} />
                        </div>
                      )}

                      {/* 🔥 ปุ่มให้ Host แอบเปิดดูไพ่คนที่หมอบไปแล้ว */}
                      {isFolded && foldedHole?.length === 2 && (
                        <div className="mt-2">
                          {peekFolded[p.id] ? (
                            <div className="flex gap-1 justify-center opacity-80 scale-90">
                              <PlayingCard card={foldedHole[0]} />
                              <PlayingCard card={foldedHole[1]} />
                            </div>
                          ) : (
                            <button
                              onClick={() => setPeekFolded(prev => ({ ...prev, [p.id]: !prev[p.id] }))}
                              className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[9px] text-white/70 border border-white/10 font-bold"
                            >
                              👁️ Peek Fold
                            </button>
                          )}
                        </div>
                      )}

                      {isShowdownPhase && sd?.handName && (
                        <div className="text-[10px] text-amber-300 mt-1 font-black">{sd.handName}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="glass rounded-3xl p-5">
            <div className="text-xs uppercase tracking-[.2em] text-[#9b9d92]">Join this table</div>
            <div className="mono text-5xl text-[#d3fa74] tracking-[.2em] mt-3">{room}</div>
            <div className="bg-white p-3 rounded-2xl w-fit mt-4">
              <QRCodeSVG value={shareUrl} size={148} />
            </div>
            <div className="text-xs text-[#9b9d92] mt-3 break-all">Scan to join · {shareUrl}</div>
          </div>

          <div className="glass rounded-3xl p-5 flex-1">
            <div className="flex justify-between">
              <span className="text-xs uppercase tracking-[.2em] text-[#9b9d92]">Table</span>
              <span className="mono text-xs font-bold text-[#d3fa74]">{players.length}/8 PLAYERS</span>
            </div>

            <div className="mt-4 space-y-2">
              {players.map((p: any) => (
                <div key={p.id} className="flex justify-between items-center border-b border-[#2a322b] pb-2 text-sm">
                  <span className="flex items-center gap-2 truncate max-w-[140px]">
                    <i className={`w-2 h-2 rounded-full shrink-0 ${p.connected ? 'bg-[#d3fa74]' : 'bg-[#d8795f]'}`} />
                    {p.name}
                  </span>
                  <Chip>{p.chips}</Chip>
                </div>
              ))}
            </div>

            {state.status === 'lobby' ? (
              <button
                disabled={players.length < 2}
                onClick={() => getSocket().emit('host:start', { code: room })}
                className="btn-primary rounded-xl w-full py-3.5 mt-6 font-bold disabled:opacity-30"
              >
                Deal first hand
              </button>
            ) : state.status === 'result' ? (
              <div>
                <div className="mt-5 space-y-2">
                  {(state.results || []).map((r: any, i: number) => (
                    <div key={i} className="rounded-xl bg-amber-950/30 border border-amber-500/30 p-3 text-xs">
                      <div className="text-amber-300 font-bold flex items-center justify-between">
                        <span>{i === 0 ? '🏆 Main Pot' : `Side Pot ${i}`} · {r.handName}</span>
                        <Chip>{r.amount}</Chip>
                      </div>
                      <div className="text-[#a3aa9e] mt-1">
                        Winner{r.winners?.length > 1 ? 's' : ''}:{' '}
                        {r.winners?.map((id: string) => players.find((p: any) => p.id === id)?.name).join(', ') || '—'}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => getSocket().emit('host:next', { code: room })}
                  className="btn-primary rounded-xl w-full py-3.5 mt-5 font-bold"
                >
                  Next hand →
                </button>
              </div>
            ) : (
              <div className="mt-6 text-xs text-[#a3aa9e]">
                Blinds <Chip>{state.settings.smallBlind}</Chip> / <Chip>{state.settings.bigBlind}</Chip>
                <div className="mt-2 text-[#6e766a] font-medium">
                  {state.turn ? `${players.find((p: any) => p.id === state.turn)?.name} to act` : 'Waiting for next street'}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      <footer className="mt-5 text-[10px] text-[#555e53] flex justify-between">
        <span>PRIVATE ROOM · MAX 8 PLAYERS · WSOP RULES</span>
        <span>{state.hostConnected ? 'HOST CONNECTED' : 'RECONNECTING'}</span>
      </footer>
    </main>
  );
}
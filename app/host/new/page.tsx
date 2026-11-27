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
  const [hasTimer, setHasTimer] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState('30');
  
  // โหมด Tournament
  const [tournamentChips, setTournamentChips] = useState('5000');

  // 🔥 โหมด Cash Game: ระบบสร้างโค้ดแจกชิปหลายระดับ (Code Tiers)
  const [codeTiers, setCodeTiers] = useState<Array<{ code: string; chips: string }>>([
    { code: 'NORMAL', chips: '1000' },
    { code: 'VIP', chips: '5000' },
  ]);
  const [defaultCashChips, setDefaultCashChips] = useState('1000');

  const [loading, setLoading] = useState(false);

  // ฟังก์ชันเพิ่มแถวโค้ดใหม่
  const addCodeTier = () => {
    setCodeTiers([...codeTiers, { code: '', chips: '2000' }]);
  };

  // ฟังก์ชันลบแถวโค้ด
  const removeCodeTier = (index: number) => {
    setCodeTiers(codeTiers.filter((_, i) => i !== index));
  };

  // ฟังก์ชันอัปเดตข้อมูลโค้ด
  const updateCodeTier = (index: number, field: 'code' | 'chips', value: string) => {
    const updated = [...codeTiers];
    updated[index][field] = value;
    setCodeTiers(updated);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // กรองเอาเฉพาะโค้ดที่มีการกรอกชื่อโค้ด
    const validTiers = codeTiers
      .filter((t) => t.code.trim().length > 0)
      .map((t) => ({
        code: t.code.trim().toUpperCase(),
        chips: Math.max(100, Number(t.chips) || 1000),
      }));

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
        tournamentChips: Number(tournamentChips) || 5000,
        defaultCashChips: Number(defaultCashChips) || 1000,
        buyInCodes: validTiers,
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
      <form onSubmit={handleCreate} className="glass p-7 md:p-8 rounded-3xl w-full max-w-lg flex flex-col gap-4 border border-white/10 shadow-2xl">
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
            CASH GAME (เงินสด)
          </button>
          <button
            type="button"
            onClick={() => setMode('tournament')}
            className={`flex-1 py-3 rounded-xl text-xs font-bold transition-all ${
              mode === 'tournament' ? 'bg-[#d3fa74] text-black shadow-lg' : 'text-white/60'
            }`}
          >
            TOURNAMENT (ทัวร์นาเมนต์)
          </button>
        </div>

        {/* Blinds Setup */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-[#a1a69c]">Small Blind</label>
            <input
              type="number"
              min="1"
              value={smallBlind}
              onChange={(e) => {
                setSmallBlind(e.target.value);
                setBigBlind(String(Number(e.target.value) * 2));
              }}
              className="bg-[#151914] border border-[#30382f] rounded-xl px-3 py-2 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-[#a1a69c]">Big Blind</label>
            <input
              type="number"
              min="2"
              value={bigBlind}
              onChange={(e) => setBigBlind(e.target.value)}
              className="bg-[#151914] border border-[#30382f] rounded-xl px-3 py-2 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>
        </div>

        {/* 🔥 ควบคุมชิปและการตั้งโค้ด */}
        {mode === 'tournament' ? (
          <div className="flex flex-col gap-1.5 bg-[#151914] p-3.5 rounded-2xl border border-[#30382f]">
            <label className="text-xs font-bold text-[#d3fa74]">ชิปเริ่มต้นของผู้เล่นทุกคน (Tournament Stack)</label>
            <input
              type="number"
              min="500"
              step="500"
              value={tournamentChips}
              onChange={(e) => setTournamentChips(e.target.value)}
              className="bg-[#0a0c0a] border border-[#30382f] rounded-lg px-3 py-2 text-white font-bold outline-none focus:border-[#d3fa74]"
            />
            <span className="text-[10px] text-white/40">*ผู้เล่นทุกคนจะได้ชิปเท่ากันอัตโนมัติ</span>
          </div>
        ) : (
          <div className="flex flex-col gap-3 bg-[#151914] p-4 rounded-2xl border border-[#30382f]">
            <div className="flex justify-between items-center">
              <div>
                <div className="text-xs font-bold text-[#d3fa74]">ตั้งค่าโค้ดรับชิป (Buy-in Code Tiers)</div>
                <div className="text-[10px] text-white/40">ผู้เล่นกรอกโค้ดไหน จะได้รับชิปตามที่โฮสต์ตั้งไว้</div>
              </div>
              <button
                type="button"
                onClick={addCodeTier}
                className="px-2.5 py-1 rounded-lg bg-[#d3fa74] text-black text-[11px] font-bold hover:bg-[#bce457] active:scale-95"
              >
                + เพิ่มโค้ด
              </button>
            </div>

            {/* รายการโค้ดรับชิป */}
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
              {codeTiers.map((tier, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-[#0c100c] p-2 rounded-xl border border-white/5">
                  <div className="flex-1">
                    <span className="text-[9px] text-[#a1a69c] uppercase block">รหัสโค้ด</span>
                    <input
                      type="text"
                      placeholder="เช่น VIP หรือ 1000"
                      value={tier.code}
                      onChange={(e) => updateCodeTier(idx, 'code', e.target.value.toUpperCase())}
                      className="w-full bg-[#151914] border border-[#30382f] rounded-lg px-2.5 py-1 text-xs text-white uppercase font-bold outline-none focus:border-[#d3fa74]"
                    />
                  </div>
                  <div className="w-28">
                    <span className="text-[9px] text-[#a1a69c] uppercase block">จำนวนชิปที่ได้</span>
                    <input
                      type="number"
                      step="100"
                      min="100"
                      value={tier.chips}
                      onChange={(e) => updateCodeTier(idx, 'chips', e.target.value)}
                      className="w-full bg-[#151914] border border-[#30382f] rounded-lg px-2.5 py-1 text-xs text-[#d3fa74] font-bold outline-none focus:border-[#d3fa74]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCodeTier(idx)}
                    className="w-7 h-7 mt-3.5 rounded-lg bg-red-950/60 text-red-400 hover:bg-red-900 flex items-center justify-center text-xs font-bold border border-red-500/30"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {codeTiers.length === 0 && (
              <div className="flex flex-col gap-1 pt-1">
                <label className="text-xs text-[#a1a69c]">จำนวนชิปเริ่มต้น (กรณีไม่ได้ตั้งโค้ด)</label>
                <input
                  type="number"
                  min="100"
                  step="100"
                  value={defaultCashChips}
                  onChange={(e) => setDefaultCashChips(e.target.value)}
                  className="bg-[#0a0c0a] border border-[#30382f] rounded-lg px-3 py-2 text-white font-bold outline-none focus:border-[#d3fa74]"
                />
              </div>
            )}
          </div>
        )}

        {/* ตัวเลือกเวลาคิด */}
        <div className="bg-[#151914] p-3 rounded-xl border border-[#30382f] flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-white">กำหนดเวลาคิดของผู้เล่น</span>
            <input
              type="checkbox"
              checked={hasTimer}
              onChange={(e) => setHasTimer(e.target.checked)}
              className="w-4 h-4 accent-[#d3fa74] cursor-pointer"
            />
          </div>
          {hasTimer && (
            <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/5">
              <span className="text-xs text-[#a1a69c]">เวลาต่อเทิร์น (วินาที)</span>
              <input
                type="number"
                min="5"
                max="120"
                value={timerSeconds}
                onChange={(e) => setTimerSeconds(e.target.value)}
                className="w-20 bg-[#0a0c0a] border border-[#30382f] rounded-lg px-2 py-1 text-center text-xs font-bold text-[#d3fa74] outline-none focus:border-[#d3fa74]"
              />
            </div>
          )}
        </div>

        {mode === 'tournament' && (
          <div className="flex flex-col gap-1">
            <label className="text-xs text-[#a1a69c]">บลายด์เพิ่มทุกๆ (นาที)</label>
            <input
              type="number"
              min="1"
              max="60"
              value={levelMinutes}
              onChange={(e) => setLevelMinutes(e.target.value)}
              className="bg-[#151914] border border-[#30382f] rounded-xl px-4 py-2 text-white outline-none focus:border-[#d3fa74]"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-primary py-3.5 rounded-xl font-bold text-base mt-2 disabled:opacity-50"
        >
          {loading ? 'Creating Table…' : 'Open Table (Host Display) →'}
        </button>
      </form>
    </main>
  );
}
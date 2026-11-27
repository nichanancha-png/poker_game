const {createServer}=require('http');
const next=require('next');
const {Server}=require('socket.io');
const crypto=require('crypto');
const {deck,code,nextIndex,bestHand,compare,handName,sidePots,publicRoom}=require('./poker');

const dev=process.env.NODE_ENV!=='production',app=next({dev}),handle=app.getRequestHandler(),rooms=new Map();
const id=()=>crypto.randomBytes(12).toString('hex');

function emitRoom(io,r){
  let pub=Object.assign({},publicRoom(r),{
    lastAction: r.lastAction || null,
    champion: r.champion || null,
    handCount: r.handCount || 0,
    allInRunout: r.allInRunout || false,
    allInHoles: r.allInHoles || [],
    chipAnimation: r.chipAnimation || null,
    nextBlindAt: r.nextBlindAt || null
  });
  io.to(r.code).emit('room:state',pub);

  // ส่งข้อมูลไพ่ทั้งหมด (รวมถึงคนที่หมอบแล้ว) ให้เฉพาะหน้าจอ Host แอบดูได้
  if(r.hostSocket){
    const allHoles = r.players.map(p => ({ id: p.id, hole: p.hole, folded: p.folded }));
    io.to(r.hostSocket).emit('host:allHoles', allHoles);
  }

  for(const p of r.players){
    if(p.socketId)io.to(p.socketId).emit('player:private',{id:p.id,hole:p.hole,turn:r.turn===p.id,deadline:r.deadline});
  }
}

function clearTimer(r){
  if(r.timer)clearTimeout(r.timer);
  if(r.runoutTimer)clearTimeout(r.runoutTimer);
  r.timer=null;
  r.runoutTimer=null;
  r.deadline=null;
}

function startClock(io,r){
  clearTimer(r);
  if(!r.turn)return;
  if(!r.settings.hasTimer){
    r.deadline=null;
    return;
  }
  const turnMs = (r.settings.timerSeconds || 30) * 1000;
  r.deadline=Date.now()+turnMs;
  r.timer=setTimeout(()=>{
    let p=r.players.find(x=>x.id===r.turn);
    if(p)act(io,r,p.id,{type:p.bet===r.currentBet?'check':'fold'});
  },turnMs);
}

function activeToAct(r){return r.players.filter(p=>!p.folded&&!p.allIn&&p.chips>0)}
function canAct(r,p){if(!p||p.folded||p.allIn||p.chips<=0)return false;let needsCall=p.bet<r.currentBet;return needsCall||!p.acted}

// 🔥 บั๊ก All-In แก้ตรงนี้: จะถือว่า All-In Runout ได้ก็ต่อเมื่อทุกคน Action ครบ และเบทเสมอกันแล้วเท่านั้น!
function isAllInRunout(r) {
  const live = r.players.filter(p => !p.folded);
  if (live.length < 2) return false;
  
  // ตรวจสอบว่าทุกคนที่ยังอยู่ในเกมได้เล่นจนยอด Bet เท่ากันหมดแล้วหรือยัง
  const betsSettled = live.every(p => p.acted && (p.bet === r.currentBet || p.allIn || p.chips === 0));
  if (!betsSettled) return false;

  const withChips = live.filter(p => p.chips > 0 && !p.allIn);
  return withChips.length <= 1 && live.some(p => p.allIn);
}

function setTurn(io,r,from){
  // หากมีคนเบทยังไม่เท่ากัน ต้องให้คนที่เหลือได้เลือกว่าจะ Call หรือ Fold ก่อน!
  let idx=nextIndex(r.players,from,p=>canAct(r,p));
  r.turn=idx<0?null:r.players[idx].id;

  if(r.turn) {
    startClock(io,r);
  } else {
    closeStreet(io,r);
  }
  emitRoom(io,r);
}

function pay(r,p,n){n=Math.max(0,Math.min(n,p.chips));p.chips-=n;p.bet+=n;p.committed+=n;if(p.chips===0)p.allIn=true}

function act(io,r,pid,a){
  if(r.status==='lobby'||r.turn!==pid)return;
  let p=r.players.find(x=>x.id===pid);
  if(!p)return;
  const call=Math.max(0,r.currentBet-p.bet);
  let actAmount = 0;

  switch(a.type){
    case'fold':
      p.folded=true;p.acted=true;break;
    case'check':
      if(call)return;p.acted=true;break;
    case'call':
      actAmount=call;pay(r,p,call);p.acted=true;break;
    case'allin':{
      let old=r.currentBet;
      actAmount=p.chips;
      pay(r,p,p.chips);
      if(p.bet>old){
        let raise=p.bet-old;
        r.lastAggressor=p.id;
        if(raise>=r.minimumRaise){
          r.minimumRaise=raise;
          r.lastRaise=raise;
          r.players.forEach(q=>{if(q.id!==p.id)q.acted=false});
        }
        r.currentBet=p.bet;
      }
      p.acted=true;
      break;
    }
    case'raise':{
      let target=Math.floor(+a.amount);
      if(!Number.isFinite(target)||target<=r.currentBet||target>p.bet+p.chips)return;
      let raise=target-r.currentBet;
      if(raise<r.minimumRaise&&target<p.bet+p.chips)return;
      actAmount=target;
      pay(r,p,target-p.bet);
      r.currentBet=target;
      r.lastAggressor=p.id;
      r.minimumRaise=Math.max(raise,r.minimumRaise);
      r.lastRaise=raise;
      r.players.forEach(q=>{if(q.id!==p.id)q.acted=false});
      p.acted=true;
      break;
    }
    default:return;
  }

  r.lastAction = { playerId: pid, type: a.type, amount: actAmount };

  if(r.players.filter(q=>!q.folded).length===1){awardUncontested(io,r);return}
  let i=r.players.findIndex(x=>x.id===pid);
  setTurn(io,r,i);
}

function roundComplete(r){return activeToAct(r).every(p=>p.acted&&p.bet===r.currentBet)}

function closeStreet(io,r){
  clearTimer(r);
  r.turn=null;
  if(r.players.filter(p=>!p.folded).length<=1)return awardUncontested(io,r);

  // เอฟเฟกต์ชิปบินรวมเข้ากองกลาง
  r.chipAnimation = 'collect';
  emitRoom(io, r);

  setTimeout(() => {
    r.chipAnimation = null;
    advance(io, r);
  }, 750);
}

function advance(io,r){
  clearTimer(r);
  if(r.street!=='river')r.lastAggressor=null;
  r.players.forEach(p=>{p.bet=0;p.acted=false});
  r.currentBet=0;
  r.minimumRaise=r.settings.bigBlind;
  r.street={preflop:'flop',flop:'turn',turn:'river',river:'showdown'}[r.street]||'showdown';

  if(r.street==='flop')r.board.push(...r.deck.splice(0,3));
  else if(r.street==='turn'||r.street==='river')r.board.push(r.deck.pop());

  // 🔥 เมื่อ Call กันจน All-In ครบแล้ว: หงายไพ่ทันที และรันบอร์ดออกไปอัตโนมัติ
  if (isAllInRunout(r)) {
    r.allInRunout = true;
    r.allInHoles = r.players.filter(p => !p.folded).map(p => ({ id: p.id, hole: p.hole }));
    emitRoom(io, r);

    if (r.street === 'showdown') {
      return showdown(io, r);
    } else {
      r.runoutTimer = setTimeout(() => {
        advance(io, r);
      }, 1500);
      return;
    }
  }

  if(r.street==='showdown')return showdown(io,r);
  let idx=r.players.findIndex(p=>p.id===r.dealer);
  setTurn(io,r,idx);
  emitRoom(io,r);
}

function awardUncontested(io,r){
  clearTimer(r);
  let winner=r.players.find(p=>!p.folded);
  let pot=r.players.reduce((s,p)=>s+p.committed,0);
  if(winner)winner.chips+=pot;
  r.results=[{winners:winner?[winner.id]:[],amount:pot,handName:'Uncontested'}];
  r.status='result';
  r.street='result';
  r.turn=null;
  r.chipAnimation = { type: 'win', winnerId: winner?.id };
  emitRoom(io,r);
}

function showdown(io,r){
  r.status='showdown';r.street='showdown';r.turn=null;
  let eligible=r.players.filter(p=>!p.folded);
  eligible.forEach(p=>p.best=bestHand([...p.hole,...r.board]));
  let pots=sidePots(r.players),awards=[];
  for(const pot of pots){
    let candidates=eligible.filter(p=>pot.eligible.includes(p.id));
    if(!candidates.length)continue;
    let top=candidates.map(p=>({p,h:p.best})).sort((a,b)=>compare(b.h.rank,a.h.rank));
    let winners=top.filter(x=>compare(x.h.rank,top[0].h.rank)===0).map(x=>x.p);
    winners.sort((a,b)=>((a.seat-r.dealer-1+r.players.length)%r.players.length)-((b.seat-r.dealer-1+r.players.length)%r.players.length));
    let share=Math.floor(pot.amount/winners.length),odd=pot.amount%winners.length;
    winners.forEach((p,i)=>p.chips+=share+(i<odd?1:0));
    awards.push({winners:winners.map(p=>p.id),amount:pot.amount,handName:handName(winners[0].best.rank),cards:winners[0].best.cards});
  }
  r.results=awards;
  
  const mainWinnerId = awards[0]?.winners?.[0] || null;
  r.chipAnimation = { type: 'win', winnerId: mainWinnerId };

  let order=eligible.slice().sort((a,b)=>((a.seat-r.dealer-1+r.players.length)%r.players.length)-((b.seat-r.dealer-1+r.players.length)%r.players.length));
  if(r.lastAggressor&&eligible.some(p=>p.id===r.lastAggressor)){
    let i=order.findIndex(p=>p.id===r.lastAggressor);
    order=[...order.slice(i),...order.slice(0,i)];
  }
  r.revealQueue=order;
  r.revealed=[];
  function revealNext(){
    let p=r.revealQueue.shift();
    if(!p){r.status='result';r.street='result';emitRoom(io,r);return}
    r.revealed.push({id:p.id,hole:p.hole,hand:p.best.cards,handName:handName(p.best.rank),rank:p.best.rank});
    emitRoom(io,r);
    r.showdownTimer=setTimeout(revealNext,1200);
  }
  revealNext();
}

function cleanBustedPlayers(io, r) {
  const busted = r.players.filter(p => p.chips <= 0);
  for (const p of busted) {
    if (p.socketId) {
      io.to(p.socketId).emit('player:busted', { message: 'ชิปหมดแล้ว! กรุณาเลือกชิปเพื่อเข้าเล่นใหม่' });
    }
  }
  if (busted.length > 0) {
    r.players = r.players.filter(p => p.chips > 0);
    r.players.forEach((p, idx) => { p.seat = idx; });
    if (r.dealer >= r.players.length) r.dealer = 0;
  }
}

function beginHand(io,r){
  clearTimer(r);
  if (r.showdownTimer) clearTimeout(r.showdownTimer);
  
  cleanBustedPlayers(io, r);

  if (r.mode === 'tournament' && (r.handCount || 0) > 0 && r.players.length === 1) {
    r.status = 'champion';
    r.street = 'champion';
    r.champion = {
      id: r.players[0].id,
      name: r.players[0].name,
      chips: r.players[0].chips,
      hole: r.players[0].hole || []
    };
    emitRoom(io, r);
    return;
  }

  if (r.players.length < 2) {
    r.status = 'lobby';
    r.street = 'lobby';
    r.turn = null;
    emitRoom(io, r);
    return;
  }

  r.handCount = (r.handCount || 0) + 1;
  r.revealed = [];
  r.showdown = [];
  r.results = [];
  r.lastAction = null;
  r.allInRunout = false;
  r.allInHoles = [];
  r.chipAnimation = null;

  r.status='playing';
  r.street='preflop';
  r.board=[];
  r.deck=deck();
  r.currentBet=0;
  r.minimumRaise=r.settings.bigBlind;
  r.lastAggressor=null;

  r.players.forEach(p=>{
    p.hole=[r.deck.pop(),r.deck.pop()];
    p.bet=0;
    p.committed=0;
    p.folded=false;
    p.allIn=false;
    p.acted=false;
    p.best=null;
  });

  if (r.dealer < 0) r.dealer = 0;
  else r.dealer = (r.dealer + 1) % r.players.length;

  let d = r.dealer;
  let sb = r.players.length === 2 ? d : (d + 1) % r.players.length;
  let bb = r.players.length === 2 ? (d + 1) % r.players.length : (d + 2) % r.players.length;

  r.sbSeat=sb;
  r.bbSeat=bb;
  pay(r,r.players[sb],r.settings.smallBlind);
  pay(r,r.players[bb],r.settings.bigBlind);
  r.currentBet=Math.max(r.players[sb].bet,r.players[bb].bet);

  let first = (bb + 1) % r.players.length;
  let firstIdx = nextIndex(r.players, first - 1, p => canAct(r, p));
  setTurn(io, r, firstIdx < 0 ? bb : firstIdx - 1);
  emitRoom(io,r);
}

function nextHand(io,r){
  if(r.mode==='tournament'){
    let elapsed=(Date.now()-r.startedAt)/(r.settings.levelMinutes*60000);
    let lvl=Math.floor(elapsed);
    r.settings.smallBlind=r.baseBlinds.smallBlind*2**lvl;
    r.settings.bigBlind=r.baseBlinds.bigBlind*2**lvl;
    // คำนวณเวลาถัดไปที่จะเพิ่มบลายด์
    r.nextBlindAt = r.startedAt + (lvl + 1) * r.settings.levelMinutes * 60000;
  }
  beginHand(io,r);
}

app.prepare().then(()=>{
  const http=createServer((req,res)=>handle(req,res));
  const io=new Server(http,{cors:{origin:true,credentials:true}});

  io.on('connection',s=>{
    s.on('room:create',(data,cb)=>{
      let c;do{c=code()}while(rooms.has(c));
      const smallBlind=Math.max(1,Math.floor(+data.smallBlind||10)),
            bigBlind=Math.max(smallBlind,Math.floor(+data.bigBlind||20)),
            levelMinutes=Math.max(1,Math.floor(+data.levelMinutes||10)),
            hasTimer=data.hasTimer!==false,
            timerSeconds=Math.max(5,Math.floor(+data.timerSeconds||30)),
            tournamentChips=Math.max(100,Math.floor(+data.tournamentChips||5000)),
            cashChips=Math.max(100,Math.floor(+data.cashChips||1000)),
            passcode=String(data.passcode||'').trim();

      const startedAt = Date.now();
      let r={
        code:c,
        mode:data.mode==='tournament'?'tournament':'cash',
        settings:{smallBlind,bigBlind,levelMinutes,hasTimer,timerSeconds,tournamentChips,cashChips,passcode},
        baseBlinds:{smallBlind,bigBlind},
        players:[],
        status:'lobby',
        street:'lobby',
        board:[],
        results:[],
        dealer:-1,
        sbSeat:-1,
        bbSeat:-1,
        currentBet:0,
        minimumRaise:0,
        turn:null,
        hostSocket:s.id,
        hostToken:id(),
        hostConnected:true,
        createdAt:startedAt,
        startedAt:startedAt,
        nextBlindAt: startedAt + levelMinutes * 60000,
        lastAction:null,
        handCount:0,
        champion:null,
        allInRunout:false,
        allInHoles:[],
        chipAnimation:null
      };
      rooms.set(c,r);
      s.join(c);
      cb({code:c,hostToken:r.hostToken});
      emitRoom(io,r);
    });

    s.on('room:join',(d,cb)=>{
      let r=rooms.get(String(d.code||'').toUpperCase());
      if(!r)return cb({error:'ไม่พบห้องนี้'});

      // ตรวจสอบรหัสผ่าน Passcode ในโหมด Cash Game (ถ้า Host มีการตั้งไว้)
      if(r.settings.passcode && d.passcode !== r.settings.passcode && !d.token){
        return cb({error:'รหัสผ่านห้อง (Passcode) ไม่ถูกต้อง'});
      }

      let p = r.players.find(x => x.token === d.token);

      if(!p){
        if(r.players.length >= 8) return cb({error:'ห้องเต็มแล้ว (สูงสุด 8 คน)'});
        const isMidGame = r.status !== 'lobby';

        // 🔥 ผู้เล่นจะได้ชิปตามที่ Host กำหนดไว้ 100%
        const assignedChips = r.mode === 'tournament' ? r.settings.tournamentChips : r.settings.cashChips;

        p={
          id:id(),
          token:id(),
          name:String(d.name||'Player').slice(0,18),
          chips:assignedChips,
          seat:r.players.length,
          bet:0,
          committed:0,
          folded:isMidGame,
          allIn:false,
          acted:isMidGame,
          hole:[],
          connected:true
        };
        r.players.push(p);
      } else {
        if (p.chips <= 0) {
          p.chips = r.mode === 'tournament' ? r.settings.tournamentChips : r.settings.cashChips;
          p.folded = r.status !== 'lobby';
        }
      }

      p.socketId=s.id;
      p.connected=true;
      s.join(r.code);
      cb({ok:true,id:p.id,token:p.token});
      emitRoom(io,r);
      s.emit('player:private',{id:p.id,hole:p.hole,turn:r.turn===p.id,deadline:r.deadline});
    });

    s.on('host:resume',(d,cb)=>{
      let r=rooms.get(d.code);
      if(!r||d.token!==r.hostToken)return cb({error:'ไม่พบห้องหรือสิทธิ์โฮสต์ไม่ถูกต้อง'});
      r.hostSocket=s.id;
      r.hostConnected=true;
      s.join(r.code);
      cb({ok:true});
      emitRoom(io,r);
    });

    s.on('host:start',({code:c})=>{
      let r=rooms.get(c);
      if(r&&r.hostSocket===s.id&&r.status==='lobby')beginHand(io,r);
    });

    s.on('host:next',({code:c})=>{
      let r=rooms.get(c);
      if(r&&r.hostSocket===s.id&&(r.status==='result'||r.status==='showdown'))nextHand(io,r);
    });

    s.on('player:action',({code:c,action})=>{
      let r=rooms.get(c),p=r?.players.find(x=>x.socketId===s.id);
      if(r&&p)act(io,r,p.id,action);
    });

    s.on('disconnect',()=>{
      for(const r of rooms.values()){
        if(r.hostSocket===s.id){r.hostConnected=false;emitRoom(io,r)}
        for(const p of r.players)if(p.socketId===s.id){p.connected=false;emitRoom(io,r)}
      }
    });
  });

  const port=process.env.PORT||3000;
  http.listen(port,()=>console.log(`River Room listening on http://localhost:${port}`));
});
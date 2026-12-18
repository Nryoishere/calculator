/* Original Stockfish JS worker integration; all ratings are uncalibrated target labels. */
export const bots = [
 {name:"Rookie",elo:100,skill:0,depth:1,mistake:.85,description:"A complete beginner."},
 {name:"Oliver",elo:250,skill:0,depth:2,mistake:.65,description:"Learning the basics."},
 {name:"Finn",elo:500,skill:1,depth:3,mistake:.4,description:"An improving player."},
 {name:"Axel",elo:800,skill:2,depth:4,mistake:.2,description:"Ready for a challenge."},
 {name:"Nova",elo:1000,skill:4,depth:5,mistake:.1,description:"A balanced opponent."},
 {name:"Nyro",elo:4000,skill:20,depth:27,mistake:0,movetime:7500,description:"Founder challenge. Maximum strength."},
 {name:"Shadow",elo:1500,skill:9,depth:8,mistake:0,description:"An experienced player."},
 {name:"Titan",elo:1800,skill:12,depth:10,mistake:0,description:"A strong opponent."},
 {name:"Phantom",elo:2200,skill:16,depth:12,mistake:0,description:"Expert difficulty."},
 {name:"Omega",elo:2600,skill:19,depth:15,mistake:0,description:"Master difficulty."},
 {name:"Blockforge AI",elo:3000,skill:20,depth:18,mistake:0,description:"Strong engine opponent."},
 {name:"Asher Bennet",elo:2000,skill:14,depth:11,mistake:0,description:"Analysis coach."},
 {name:"Alex",elo:500,skill:1,depth:3,mistake:.4,description:"Beginner coach."},
 {name:"Sophia",elo:1500,skill:9,depth:8,mistake:0,description:"Strategy coach."},
 {name:"Victor",elo:2600,skill:19,depth:15,mistake:0,description:"Competitive coach."},
 {name:"Nyro",elo:500,skill:1,depth:3,mistake:.4,description:"Adaptive founder coach."}
];

export function getBotMove(fen,bot){
 return new Promise((resolve,reject)=>{
  let worker,timer,finished=false;
  try{worker=new Worker("./stockfish-19-asm.js");}catch(e){reject(e);return;}
  function finish(error,move){if(finished)return;finished=true;clearTimeout(timer);worker.terminate();error?reject(error):resolve(move);}
  timer=setTimeout(()=>finish(Error("Stockfish timed out")),45000);
  worker.onerror=()=>finish(Error("Stockfish JavaScript engine failed to load"));
  let ready=false;
  worker.onmessage=e=>{
   for(const raw of String(e.data).split(/\r?\n/)){
    const line=raw.trim();
    if(line==="uciok"){worker.postMessage("setoption name Skill Level value "+Math.max(0,Math.min(20,Number(bot.skill)||0)));worker.postMessage("setoption name Hash value 16");worker.postMessage("isready");}
    if(line==="readyok"&&!ready){ready=true;worker.postMessage("position fen "+fen);worker.postMessage("go depth "+bot.depth+" movetime "+(bot.movetime||2000));}
    if(line.startsWith("bestmove ")){
     const m=line.split(/\s+/)[1];
     if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)){finish(Error("No legal Stockfish move"));return;}
     finish(null,{from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]||"q"});return;
    }
   }
  };
  worker.postMessage("uci");
 });
}

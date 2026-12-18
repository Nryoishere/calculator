
import { Chess } from
"https://cdn.jsdelivr.net/npm/chess.js@1.4.0/dist/esm/chess.js";

import { bots, getBotMove } from "./engine.js";

const game = new Chess();

const $ = id => document.getElementById(id);

const board = $("board");
const files = "abcdefgh";
const pieces = new Map();
const squares = new Map();

let selected = null;
let lastMove = null;
let flipped = false;
let pendingPromotion = null;

let activeBot = null;
let humanColor = "w";

let thinking = false;
let animating = false;
let ended = false;
let started = false;
let generation = 0;

let timeLimit = 0;
let clocks = {w:0,b:0};
let clockSnapshots = [];
let lastTick = performance.now();

const themes = {
    classic: ["#eeeed2","#769656"],
    purple: ["#dfc8ff","#8552bc"],
    wood: ["#f0d9b5","#b58863"],
    midnight: ["#a2b3d1","#303c56"],
    ocean: ["#d1edf7","#4386ae"],
    gray: ["#bbbbbb","#424242"]
};

const glyphs = {
    w: {
        p:"♙", n:"♘", b:"♗",
        r:"♖", q:"♕", k:"♔"
    },
    b: {
        p:"\u265f\ufe0e",
        n:"♞", b:"♝",
        r:"♜", q:"♛", k:"♚"
    }
};


// BOT SELECTION

bots.forEach((bot,index) => {

    const option = document.createElement("option");

    option.value = index;

    option.textContent =
        bot.name + " — " + bot.elo;

    $("bots").appendChild(option);

});

function updateBotDescription() {
    const bot = bots[Number($("bots").value)];

    $("bot-description").textContent =
        bot.description + " Estimated Elo: "
        + bot.elo;
}

$("bots").onchange = updateBotDescription;

updateBotDescription();


// BOARD GRAPHICS

function coordinates(square) {

    let x = files.indexOf(square[0]);
    let y = 8 - Number(square[1]);

    if (flipped) {
        x = 7-x;
        y = 7-y;
    }

    return {x,y};
}

function positionPiece(element,square) {

    const {x,y} = coordinates(square);

    element.style.transform =
        `translate(${x*100}%,${y*100}%)`;
}

function setPieceImage(element,color,type) {

    const url =
        "https://lichess1.org/assets/piece/cburnett/"
        + color + type.toUpperCase() + ".svg";

    element.dataset.image = url;

    element.style.backgroundImage =
        `url("${url}")`;

    element.textContent = "";
    element.classList.remove("fallback");

    const test = new Image();

    test.onerror = () => {

        if (element.dataset.image !== url) return;

        element.style.backgroundImage = "none";
        element.classList.add("fallback");
        element.textContent = glyphs[color][type];

    };

    test.src = url;
}

function buildBoard() {

    board.replaceChildren();
    pieces.clear();
    squares.clear();

    for(let row=0;row<8;row++) {
        for(let col=0;col<8;col++) {

            const rank = flipped
                ? row+1 : 8-row;

            const file = flipped
                ? 7-col : col;

            const name = files[file]+rank;

            const el = document.createElement("div");

            el.className = "square " +
                ((row+col)%2 ? "dark":"light");

            el.dataset.square = name;

            if(col===0) {

                const label =
                    document.createElement("span");

                label.className = "coordinate rank";
                label.textContent = rank;

                el.appendChild(label);
            }

            if(row===7) {

                const label =
                    document.createElement("span");

                label.className = "coordinate file";
                label.textContent = files[file];

                el.appendChild(label);
            }

            el.onclick = () => selectSquare(name);

            squares.set(name,el);
            board.appendChild(el);
        }
    }

    game.board().flat().forEach(piece => {

        if(!piece) return;

        const el = document.createElement("div");

        el.className = "piece " +
            (piece.color==="w" ? "white":"black");

        el.style.transition = "none";

        setPieceImage(
            el,piece.color,piece.type
        );

        positionPiece(el,piece.square);

        board.appendChild(el);

        pieces.set(piece.square,el);

        requestAnimationFrame(() => {
            el.style.transition = "";
        });

    });

    updateInterface();
}


// HUMAN MOVES

function selectSquare(square) {

    if(ended || thinking || animating ||
        $("promotion").open) return;

    if(activeBot && game.turn()!==humanColor)
        return;

    const piece = game.get(square);

    if(selected===square) {
        selected=null;
        updateHighlights();
        return;
    }

    if(selected) {

        const moves = game.moves({
            square:selected,
            verbose:true
        }).filter(m=>m.to===square);

        if(moves.length) {

            if(moves.some(m=>m.promotion)) {

                pendingPromotion = {
                    from:selected,
                    to:square
                };

                $("promotion").showModal();
                return;
            }

            playMove({
                from:selected,
                to:square
            });

            return;
        }
    }

    selected =
        piece && piece.color===game.turn()
        ? square : null;

    updateHighlights();
}

function moveElement(from,to) {

    const el = pieces.get(from);

    if(!el) return;

    pieces.delete(from);
    pieces.set(to,el);

    positionPiece(el,to);
}

function playMove(input) {

    if(ended) return;

    tickClock();

    if(ended) return;

    let move;

    try {
        move = game.move(input);
    } catch {
        return;
    }

    if(!move) return;

    clockSnapshots.push({...clocks});

    started=true;
    animating=true;

    lastTick=performance.now();

    if(move.captured) {

        const captureSquare =
            move.flags.includes("e")
            ? move.to[0]+move.from[1]
            : move.to;

        pieces.get(captureSquare)?.remove();

        pieces.delete(captureSquare);
    }

    moveElement(move.from,move.to);

    const rank=move.from[1];

    if(move.flags.includes("k"))
        moveElement("h"+rank,"f"+rank);

    if(move.flags.includes("q"))
        moveElement("a"+rank,"d"+rank);

    if(move.promotion) {

        const el=pieces.get(move.to);

        if(el) setPieceImage(
            el,move.color,move.promotion
        );
    }

    lastMove=move;
    selected=null;

    updateInterface();

    const currentGeneration=generation;

    setTimeout(()=>{

        if(currentGeneration!==generation)
            return;

        animating=false;
        scheduleBot();

    },190);
}


// STOCKFISH BOT MOVES

async function scheduleBot() {

    if(!activeBot || thinking || ended ||
        game.isGameOver() ||
        game.turn()===humanColor) return;

    thinking=true;

    const currentGeneration=generation;
    const fen=game.fen();
    const bot=activeBot;

    $("status").textContent =
        bot.name+" is thinking...";

    $("engine-status").textContent =
        "Stockfish ASM-JS";

    try {

        let move;

        const legal=game.moves({verbose:true});

        if(Math.random()<bot.mistake) {

            await new Promise(
                resolve=>setTimeout(resolve,550)
            );

            const choice=legal[
                Math.floor(Math.random()*legal.length)
            ];

            move={
                from:choice.from,
                to:choice.to,
                promotion:choice.promotion || "q"
            };

        } else {

            move=await getBotMove(fen,bot);

        }

        if(currentGeneration!==generation ||
            game.fen()!==fen || ended) return;

        thinking=false;

        $("engine-status").textContent =
            "Engine ready";

        playMove(move);

    } catch(error) {

        if(currentGeneration!==generation)
            return;

        thinking=false;
        started=false;

        $("status").textContent =
            "Engine failed. Restart match.";

        $("engine-status").textContent =
            "Check that stockfish-19-asm.js "
            + "is uploaded correctly.";

        console.error(error);
    }
}


// HIGHLIGHTS

function updateHighlights() {

    squares.forEach(el=>{

        el.classList.remove(
            "selected","target",
            "capture","last","check"
        );

    });

    if(lastMove) {

        squares.get(lastMove.from)
            ?.classList.add("last");

        squares.get(lastMove.to)
            ?.classList.add("last");
    }

    if(selected) {

        squares.get(selected)
            ?.classList.add("selected");

        game.moves({
            square:selected,
            verbose:true
        }).forEach(move=>{

            squares.get(move.to)?.classList.add(
                move.captured
                ? "capture":"target"
            );

        });
    }

    if(game.isCheck()) {

        const king=game.board().flat().find(
            p=>p &&
            p.type==="k" &&
            p.color===game.turn()
        );

        if(king) squares.get(king.square)
            ?.classList.add("check");
    }
}


// MATCH INTERFACE

function playerName(color) {

    if(!activeBot)
        return color==="w" ? "White":"Black";

    return color===humanColor
        ? "You"
        : activeBot.name+" ("+activeBot.elo+")";
}

function updateInterface() {

    const top=flipped ? "w":"b";
    const bottom=flipped ? "b":"w";

    $("top-name").textContent=playerName(top);
    $("bottom-name").textContent=playerName(bottom);

    if(game.isCheckmate()) {

        ended=true;

        $("status").textContent =
            (game.turn()==="w" ? "Black":"White")
            +" wins by checkmate!";

    } else if(game.isDraw()) {

        ended=true;

        $("status").textContent="Draw!";

    } else if(!ended) {

        $("status").textContent=
            (game.turn()==="w" ? "White":"Black")
            +" to move"
            +(game.isCheck() ? " — Check!":"");
    }

    const history=$("history");
    const moves=game.history();

    history.replaceChildren();

    for(let i=0;i<moves.length;i+=2) {

        const row=document.createElement("div");

        row.className="move-row";

        [
            (i/2+1)+".",
            moves[i],
            moves[i+1] || ""
        ].forEach(text=>{

            const el=document.createElement("span");

            el.textContent=text;

            row.appendChild(el);

        });

        history.appendChild(row);
    }

    history.scrollTop=history.scrollHeight;

    $("undo").disabled =
        moves.length===0 || ended;

    updateHighlights();
    updateClocks();
}


// CHESS CLOCKS

function formatTime(seconds) {

    if(!timeLimit) return "∞";

    const total=Math.max(
        0,Math.ceil(seconds)
    );

    const minutes=Math.floor(total/60);

    return minutes+":"+
        String(total%60).padStart(2,"0");
}

function updateClocks() {

    const top=flipped ? "w":"b";
    const bottom=flipped ? "b":"w";

    $("top-clock").textContent =
        formatTime(clocks[top]);

    $("bottom-clock").textContent =
        formatTime(clocks[bottom]);

    $("top-clock").classList.toggle(
        "active",!ended && game.turn()===top
    );

    $("bottom-clock").classList.toggle(
        "active",!ended && game.turn()===bottom
    );
}

function tickClock() {

    const now=performance.now();

    const elapsed=(now-lastTick)/1000;

    lastTick=now;

    if(!timeLimit || !started || ended)
        return;

    const turn=game.turn();

    clocks[turn]=Math.max(
        0,clocks[turn]-elapsed
    );

    if(clocks[turn]===0) {

        ended=true;
        generation++;
        thinking=false;

        $("status").textContent =
            (turn==="w" ? "Black":"White")
            +" wins on time!";
    }

    updateClocks();
}

setInterval(tickClock,100);


// NEW MATCH

function startMatch() {

    generation++;

    game.reset();

    thinking=false;
    animating=false;
    ended=false;
    started=false;

    selected=null;
    lastMove=null;
    pendingPromotion=null;
    clockSnapshots=[];

    if($("promotion").open)
        $("promotion").close();

    activeBot=$("mode").value==="bot"
        ? bots[Number($("bots").value)]
        : null;

    humanColor=$("color").value;

    if(humanColor==="random") {

        humanColor=Math.random()<.5
            ? "w":"b";
    }

    flipped=activeBot && humanColor==="b";

    timeLimit=Number($("time").value);

    clocks={
        w:timeLimit,
        b:timeLimit
    };

    lastTick=performance.now();

    $("engine-status").textContent =
        activeBot
        ? "Stockfish opponent selected"
        : "Local multiplayer";

    buildBoard();

    if(activeBot && humanColor==="b") {

        started=true;
        scheduleBot();
    }
}

$("start").onclick=startMatch;


// OTHER CONTROLS

$("undo").onclick=()=>{

    if(animating || ended ||
        !game.history().length) return;

    generation++;
    thinking=false;

    game.undo();

    let snapshot=clockSnapshots.pop();

    if(activeBot &&
        game.turn()!==humanColor &&
        game.history().length) {

        game.undo();

        snapshot=clockSnapshots.pop()
            || snapshot;
    }

    if(snapshot) clocks={...snapshot};

    selected=null;

    const moves=game.history({
        verbose:true
    });

    lastMove=moves[moves.length-1] || null;

    started=moves.length>0;
    lastTick=performance.now();

    buildBoard();
    scheduleBot();
};

$("flip").onclick=()=>{

    if(animating) return;

    flipped=!flipped;
    selected=null;

    buildBoard();
};

$("resign").onclick=()=>{

    if(ended) return;

    if(!confirm("Resign this match?"))
        return;

    generation++;
    thinking=false;
    ended=true;

    const loser=activeBot
        ? humanColor : game.turn();

    $("status").textContent=
        (loser==="w" ? "Black":"White")
        +" wins by resignation.";

    updateClocks();
};

$("copy").onclick=async()=>{

    try {

        await navigator.clipboard.writeText(
            game.pgn()
        );

        $("copy").textContent="Copied!";

        setTimeout(()=>{
            $("copy").textContent="Copy PGN";
        },1500);

    } catch {

        alert(game.pgn());
    }
};


// PROMOTION

document.querySelectorAll("[data-promotion]")
.forEach(button=>{

    button.onclick=()=>{

        if(!pendingPromotion) return;

        const move={
            ...pendingPromotion,
            promotion:button.dataset.promotion
        };

        pendingPromotion=null;

        $("promotion").close();

        playMove(move);
    };

});

$("cancel-promotion").onclick=()=>{

    pendingPromotion=null;

    $("promotion").close();
};

$("promotion").addEventListener(
    "cancel",()=>{

        pendingPromotion=null;
    }
);


// THEMES

function applyTheme(name) {

    const theme=themes[name];

    if(!theme) return;

    document.documentElement.style.setProperty(
        "--light",theme[0]
    );

    document.documentElement.style.setProperty(
        "--dark",theme[1]
    );

    try {
        localStorage.setItem(
            "blockforgeChessTheme",name
        );
    } catch {}
}

$("theme").onchange=event=>{

    applyTheme(event.target.value);
};

try {

    const saved=localStorage.getItem(
        "blockforgeChessTheme"
    );

    if(themes[saved]) {

        $("theme").value=saved;
        applyTheme(saved);
    }

} catch {}

$("mode").onchange=()=>{

    const local=$("mode").value==="local";

    $("bots").disabled=local;
    $("color").disabled=local;
};

buildBoard();

$("status").textContent=
    "Choose an opponent and start a match.";
export { game, ended };
// V0.6 coaching bridge. Paste once at the very bottom of chess.js.
// Keep the existing export { game, ended }; line.
let bf6CoachGate = null;
export function setCoachGate(fn) {
    bf6CoachGate = typeof fn === "function" ? fn : null;
}

const bf6OriginalScheduleBot = scheduleBot;

scheduleBot = async function () {
    if (!bf6CoachGate || !activeBot || thinking || ended ||
        game.isGameOver() || game.turn() === humanColor) {
        return bf6OriginalScheduleBot();
    }

    const moves = game.history({verbose:true});
    const move = moves[moves.length - 1];
    if (!move || move.color !== humanColor) {
        return bf6OriginalScheduleBot();
    }

    const id = generation;
    const fen = game.fen();
    const wasStarted = started;

    tickClock();
    if (ended) return;

    thinking = true;
    started = false;

    let choice = "continue";

    try {
        choice = await bf6CoachGate(move);
    } catch (error) {
        console.warn("Coach feedback unavailable", error);
    }

    if (id !== generation || game.fen() !== fen || ended) return;

    if (choice === "redo") {
        const rank = move.from[1];
        animating = true;
        moveElement(move.to, move.from);

        if (move.flags.includes("k")) {
            moveElement("f" + rank, "h" + rank);
        }

        if (move.flags.includes("q")) {
            moveElement("d" + rank, "a" + rank);
        }

        await new Promise(resolve => setTimeout(resolve, 190));

        if (id !== generation || game.fen() !== fen || ended) return;

        animating = false;
        thinking = false;
        document.getElementById("undo").click();
        return;
    }

    thinking = false;
    started = wasStarted;
    lastTick = performance.now();
    return bf6OriginalScheduleBot();
};





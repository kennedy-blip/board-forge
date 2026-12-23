<script setup>
import { computed,ref,onMounted } from 'vue';
import { START_FEN,parseFen,serializeFen } from './engine/fen.js';
import { legalMoves,applyMove } from './engine/movegen.js';
import { generateSan } from './engine/san.js';
import { parsePgn } from './engine/pgn.js';
import { materialCount } from './engine/material.js';
import { openVault,readAll,addGameWithPlies } from './db/repository.js';
const position=ref(parseFen(START_FEN)),selected=ref(null),history=ref([]),moveRecords=ref([]);
const message=ref('White to move — select a piece to see its legal destinations.');
const db=ref(null),libraryGames=ref([]),pgnDraft=ref(''),lintErrors=ref([]),reviewGame=ref(null),reviewPlies=ref([]),currentPly=ref(0);
const targets=computed(()=>selected.value===null?[]:legalMoves(position.value).filter(m=>m.from===selected.value).map(m=>m.to));
const material=computed(()=>materialCount(position.value.board));
const symbols={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
async function loadLibrary(){if(!db.value)return;libraryGames.value=(await readAll(db.value,'library')).filter(x=>x.kind==='game').sort((a,b)=>b.updatedMs-a.updatedMs);}
onMounted(async()=>{try{db.value=await openVault();await loadLibrary();}catch(e){message.value='Local library unavailable: '+e.message;}});
function clickSquare(i){
 if(reviewGame.value){message.value='Game review is read-only. Start a new board to explore moves.';return;}
 const piece=position.value.board[i];
 if(selected.value!==null){const move=legalMoves(position.value).find(m=>m.from===selected.value&&m.to===i);if(move){const san=generateSan(position.value,move),next=applyMove(position.value,move),fenAfter=serializeFen(next);history.value.push(serializeFen(position.value));moveRecords.value.push({san,uci:String.fromCharCode(97+move.from%8)+(Math.floor(move.from/8)+1)+String.fromCharCode(97+move.to%8)+(Math.floor(move.to/8)+1)+(move.promotion||''),fenAfter,halfmove:next.halfmove,fullmove:next.fullmove});position.value=next;selected.value=null;message.value=(position.value.side==='w'?'White':'Black')+' to move.';return;}}
 if(piece&&(piece===piece.toUpperCase()?'w':'b')===position.value.side){selected.value=i;message.value=piece+' selected — choose a highlighted legal destination.';}
 else{selected.value=null;message.value='That is not a legal move.';}
}
function undo(){if(reviewGame.value){message.value='Review navigation uses the move controls.';return;}const prev=history.value.pop();if(prev){position.value=parseFen(prev);moveRecords.value.pop();selected.value=null;message.value='Last move taken back.';}}
function reset(){position.value=parseFen(START_FEN);history.value=[];moveRecords.value=[];selected.value=null;reviewGame.value=null;reviewPlies.value=[];currentPly.value=0;message.value='Initial position — White to move.';}
function fen(){return serializeFen(position.value);}
async function copyFen(){try{await navigator.clipboard.writeText(fen());message.value='FEN copied.';}catch{message.value='Clipboard unavailable; select the FEN field to copy it.';}}
async function saveCurrentGame(){
 if(!db.value){message.value='Local library is unavailable.';return;}
 if(!moveRecords.value.length){message.value='Make at least one move before saving this study.';return;}
 try{await addGameWithPlies(db.value,{title:'Live board study',tags:[{name:'Event',value:'Live Board Study'},{name:'White',value:'White'},{name:'Black',value:'Black'}],result:'*',source:'custom',plies:moveRecords.value});await loadLibrary();message.value='Game saved to your local library.';}catch(e){message.value='Save failed: '+e.message;}
}
async function importPgn(){
 if(!db.value){message.value='Local library is unavailable.';return;}
 const parsed=parsePgn(pgnDraft.value);lintErrors.value=parsed.errors;
 let imported=0;
 for(const game of parsed.games){if(game.errors.length)continue;try{await addGameWithPlies(db.value,{tags:game.tags,result:game.result,startFen:game.startFen,source:'import',plies:game.plies});imported++;}catch(e){lintErrors.value.push({code:'PGN_IMPORT_FAILED',gameIndex:imported,offset:0,text:e.message});}}
 await loadLibrary();message.value=imported+' valid game(s) imported. '+lintErrors.value.length+' lint finding(s) require review.';
}
async function openGame(game){
 const all=await readAll(db.value,'moves');reviewGame.value=game;reviewPlies.value=all.filter(x=>x.gameId===game.id).sort((a,b)=>a.plyIndex-b.plyIndex);currentPly.value=reviewPlies.value.length;
 position.value=parseFen(currentPly.value?reviewPlies.value[currentPly.value-1].fenAfter:(game.startFen||START_FEN));selected.value=null;history.value=[];moveRecords.value=[];
 message.value='Reviewing '+game.title+' — ply '+currentPly.value+'.';
}
function jumpToPly(index){if(!reviewGame.value)return;currentPly.value=Math.max(0,Math.min(reviewPlies.value.length,index));position.value=parseFen(currentPly.value?reviewPlies.value[currentPly.value-1].fenAfter:(reviewGame.value.startFen||START_FEN));selected.value=null;}
</script>
<template>
 <div class="shell">
  <header class="topbar"><div class="brand">BOARD<span>·</span>FORGE</div><div class="status">OFFLINE CHESS STUDY STUDIO · v1.0.0</div></header>
  <main class="work">
   <section class="board-wrap" aria-label="Chess board">
    <div class="board" role="grid" aria-label="Chess board">
     <button v-for="i in 64" :key="i" class="square" :class="[ ((Math.floor((64-i)/8)+(64-i)%8)%2===0?'dark':'light'),{selected:selected===64-i,target:targets.includes(64-i)}]" :aria-label="String.fromCharCode(97+(64-i)%8)+(Math.floor((64-i)/8)+1)" @click="clickSquare(64-i)">
      <span class="piece">{{symbols[position.board[64-i]]||''}}</span>
     </button>
    </div>
   </section>
   <aside class="side">
    <h1>Chess study surface</h1><p>{{message}}</p>
    <div class="actions">
     <button @click="undo" :disabled="!history.length||!!reviewGame">Take back</button>
     <button @click="reset">Start a board</button>
     <button @click="saveCurrentGame" :disabled="!moveRecords.length||!!reviewGame">Save game</button>
     <button @click="copyFen">Copy FEN</button>
    </div>
    <div v-if="reviewGame" class="panel-block">
     <h3>Game review · {{reviewGame.title}}</h3>
     <div class="actions"><button @click="jumpToPly(0)">First</button><button @click="jumpToPly(currentPly-1)">Previous</button><button @click="jumpToPly(currentPly+1)">Next</button><button @click="jumpToPly(reviewPlies.length)">Last</button></div>
     <p>Ply {{currentPly}} / {{reviewPlies.length}}</p>
     <div class="moves"><button v-for="ply in reviewPlies" :key="ply.id" class="move-link" @click="jumpToPly(ply.plyIndex)">{{ply.plyIndex}}. {{ply.san}}</button></div>
    </div>
    <h3>Material count</h3><p>White {{material.w}} · Black {{material.b}}</p>
    <small>Material count only — not an engine evaluation.</small>
    <h3>Position FEN</h3><input class="tool" style="width:100%" :value="fen()" readonly aria-label="Current FEN" />
    <h3>PGN import</h3>
    <textarea v-model="pgnDraft" class="pgn-input" rows="5" placeholder="Paste one or more PGN games here"></textarea>
    <div class="actions"><button @click="importPgn" :disabled="!pgnDraft.trim()">Lint and import valid games</button></div>
    <div v-if="lintErrors.length" class="lint-list"><strong>{{lintErrors.length}} lint finding(s)</strong><p v-for="(error,i) in lintErrors" :key="i">{{error.code}} · game {{error.gameIndex+1}} · {{error.text}}</p></div>
    <h3>Local library · {{libraryGames.length}} games</h3>
    <div v-if="!libraryGames.length" class="empty">No games stored yet. Import a PGN or save a live board.</div>
    <div v-for="game in libraryGames" :key="game.id" class="game-row"><div><strong>{{game.title}}</strong><small>{{game.result}} · {{game.plyCount}} plies</small></div><button @click="openGame(game)">Review</button></div>
    <p>This is a study tool, not a chess engine. No evaluation, computer opponent, or online play is included.</p>
   </aside>
  </main>
  <footer class="footer">Local-first · No account · No analytics · Study legality, not engine evaluation</footer>
 </div>
</template>

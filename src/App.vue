<script setup>
import { computed, ref } from 'vue';
import { START_FEN, parseFen, serializeFen } from './engine/fen.js';
import { legalMoves, applyMove } from './engine/movegen.js';
import { materialCount } from './engine/material.js';
const position=ref(parseFen(START_FEN));
const selected=ref(null);
const history=ref([]);
const message=ref('White to move — select a piece to see its legal destinations.');
const targets=computed(()=>selected.value===null?[]:legalMoves(position.value).filter(m=>m.from===selected.value).map(m=>m.to));
const material=computed(()=>materialCount(position.value.board));
const symbols={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
function clickSquare(i){
  const piece=position.value.board[i];
  if(selected.value!==null){const move=legalMoves(position.value).find(m=>m.from===selected.value&&m.to===i);if(move){history.value.push(serializeFen(position.value));position.value=applyMove(position.value,move);selected.value=null;message.value=(position.value.side==='w'?'White':'Black')+' to move.';return;}}
  if(piece&&(piece===piece.toUpperCase()?'w':'b')===position.value.side){selected.value=i;message.value=piece+' selected — choose a highlighted legal destination.';}
  else{selected.value=null;message.value='That is not a legal move.';}
}
function undo(){const prev=history.value.pop();if(prev){position.value=parseFen(prev);selected.value=null;message.value='Last move taken back.';}}
function reset(){position.value=parseFen(START_FEN);history.value=[];selected.value=null;message.value='Initial position — White to move.';}
function fen(){return serializeFen(position.value);}
async function copyFen(){try{await navigator.clipboard.writeText(fen());message.value='FEN copied.';}catch{message.value='Clipboard unavailable; select the FEN field to copy it.';}}
</script>
<template>
  <div class="shell">
    <header class="topbar"><div class="brand">BOARD<span>·</span>FORGE</div><div class="status">OFFLINE CHESS STUDY STUDIO · v1.0.0</div></header>
    <main class="work">
      <section class="board-wrap" aria-label="Chess board">
        <div class="board" role="grid" aria-label="Chess board">
          <button v-for="i in 64" :key="i" class="square" :class="[((Math.floor((64-i)/8)+(64-i)%8)%2===0?'dark':'light'),{selected:selected===64-i,target:targets.includes(64-i)}]" :aria-label="String.fromCharCode(97+(64-i)%8)+(Math.floor((64-i)/8)+1)" @click="clickSquare(64-i)">
            <span class="piece">{{symbols[position.board[64-i]]||''}}</span>
          </button>
        </div>
      </section>
      <aside class="side">
        <h1>Chess study surface</h1>
        <p>{{message}}</p>
        <div class="actions"><button @click="undo" :disabled="!history.length">Take back</button><button @click="reset">Reset board</button><button @click="copyFen">Copy FEN</button></div>
        <h3>Material count</h3>
        <p>White {{material.w}} · Black {{material.b}}</p>
        <small>Material count only — not an engine evaluation.</small>
        <h3>Position FEN</h3>
        <input class="tool" style="width:100%" :value="fen()" readonly aria-label="Current FEN" />
        <h3>Move record</h3><div class="moves">{{history.length}} plies recorded in this live session.</div>
        <p>This is a board, not a stored game. No chess engine, evaluation, computer opponent, or online play is included.</p>
      </aside>
    </main>
    <footer class="footer">Local-first · No account · No analytics · Study legality, not engine evaluation</footer>
  </div>
</template>

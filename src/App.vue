<script setup>
import { computed,ref,onMounted,onUnmounted,nextTick } from 'vue';
import { START_FEN,parseFen,serializeFen } from './engine/fen.js';
import BoardCanvas from './components/BoardCanvas.vue';
import ApkHub from './components/ApkHub.vue';
import UnderlayCanvas from './components/UnderlayCanvas.vue';
import { legalMoves,applyMove } from './engine/movegen.js';
import { generateSan } from './engine/san.js';
import { parsePgn,serializePgn } from './engine/pgn.js';
import { materialCount } from './engine/material.js';
import { openVault,readAll,addGameWithPlies,savePosition,saveAnnotation,getSetting,putSetting } from './db/repository.js';
import { syncOnce,getOrCreateVaultSalt } from './sync/client.js';
import { validateRelayOrigin } from './sync/url-policy.js';
import { createDrillSession,scoreDrill } from './engine/drills.js';
import { squareToIndex } from './engine/squares.js';
import { saveDrillResult } from './db/repository.js';
const position=ref(parseFen(START_FEN)),selected=ref(null),history=ref([]),moveRecords=ref([]);
const message=ref('White to move — select a piece to see its legal destinations.');
const db=ref(null),libraryGames=ref([]),pgnDraft=ref(''),lintErrors=ref([]),reviewGame=ref(null),reviewPlies=ref([]),currentPly=ref(0),pendingMove=ref(null),fenDraft=ref(START_FEN),positionName=ref(''),savedPositions=ref([]),perftResults=ref([]),perftBusy=ref(false),perftDuration=ref(0),replayInterval=ref(1000),replayPlaying=ref(false),flipped=ref(false),showLegalDots=ref(true),cursorSquare=ref(0),annotationDraft=ref(''),annotationNag=ref(''),hardwareState=ref('SIMULATOR ACTIVE'),showApkHub=ref(location.hash==='#/get-app'),syncEnabled=ref(false),relayOrigin=ref(''),workspaceId=ref(''),relayToken=ref(''),syncPassphrase=ref(''),syncStatus=ref('Sync is off.'),theme=ref('dark-obsidian'),reduceEffects=ref(false),grainOpacity=ref(0.035),drillMode=ref('square'),drillSession=ref(null),drillIndex=ref(0),drillAnswer=ref(''),drillAttempts=ref([]),drillFeedback=ref(''),drillFinished=ref(false),frameMode=ref('desktop'),frameOrientation=ref('portrait');
let replayTimer=null;
const targets=computed(()=>!showLegalDots.value||selected.value===null?[]:legalMoves(position.value).filter(m=>m.from===selected.value).map(m=>m.to));
const boardSquares=computed(()=>Array.from({length:64},(_,i)=>flipped.value?Math.floor(i/8)*8+(7-i%8):(7-Math.floor(i/8))*8+i%8));
const material=computed(()=>materialCount(position.value.board));
const currentDrillPrompt=computed(()=>drillSession.value?.prompts[drillIndex.value]||null);
const drillSquares=computed(()=>{const p=currentDrillPrompt.value;if(!p)return[];if(drillSession.value.mode==='square')return[squareToIndex(p.from)];if(drillSession.value.mode==='colour')return[squareToIndex(p.square)];return[squareToIndex(p.from),squareToIndex(p.to)];});
const symbols={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
async function loadLibrary(){if(!db.value)return;libraryGames.value=(await readAll(db.value,'library')).filter(x=>x.kind==='game').sort((a,b)=>b.updatedMs-a.updatedMs);savedPositions.value=(await readAll(db.value,'positions')).filter(x=>x.kind==='position').sort((a,b)=>b.updatedMs-a.updatedMs);}
onMounted(async()=>{try{db.value=await openVault();await loadLibrary();const config=await getSetting(db.value,'sync-config');if(config){syncEnabled.value=!!config.enabled;relayOrigin.value=config.origin||'';workspaceId.value=config.workspaceId||'';syncStatus.value=syncEnabled.value?'Sync is enabled. Credentials are requested only when syncing.':'Sync is off.';}theme.value=(await getSetting(db.value,'theme'))||'dark-obsidian';reduceEffects.value=!!(await getSetting(db.value,'reduce-effects'));grainOpacity.value=(await getSetting(db.value,'grain-opacity'))??0.035;document.documentElement.dataset.theme=theme.value;document.documentElement.style.setProperty('--grain-opacity',String(grainOpacity.value));}catch(e){message.value='Local library unavailable: '+e.message;}});
function applyBoardMove(move){
 const san=generateSan(position.value,move),next=applyMove(position.value,move),fenAfter=serializeFen(next);
 history.value.push(serializeFen(position.value));
 moveRecords.value.push({san,uci:String.fromCharCode(97+move.from%8)+(Math.floor(move.from/8)+1)+String.fromCharCode(97+move.to%8)+(Math.floor(move.to/8)+1)+(move.promotion||''),fenAfter,halfmove:next.halfmove,fullmove:next.fullmove});
 position.value=next;selected.value=null;pendingMove.value=null;message.value=(position.value.side==='w'?'White':'Black')+' to move.';
}
function handleDrag(move){if(reviewGame.value)return;selected.value=move.from;clickSquare(move.to);}
function clickSquare(i){
 if(drillSession.value&&!drillFinished.value){message.value='Complete the active Square Vision prompt first.';return;}
 if(reviewGame.value){message.value='Game review is read-only. Start a new board to explore moves.';return;}
 const piece=position.value.board[i];
 if(selected.value!==null){
  const candidates=legalMoves(position.value).filter(m=>m.from===selected.value&&m.to===i);
  if(candidates.length>1&&candidates.some(m=>m.promotion)){pendingMove.value={from:selected.value,to:i};selected.value=null;message.value='Choose a promotion piece.';return;}
  if(candidates.length===1){applyBoardMove(candidates[0]);return;}
 }
 if(piece&&(piece===piece.toUpperCase()?'w':'b')===position.value.side){selected.value=i;message.value=piece+' selected — choose a highlighted legal destination.';}
 else{selected.value=null;message.value='That is not a legal move.';}
}
function choosePromotion(piece){if(!pendingMove.value)return;const move=legalMoves(position.value).find(m=>m.from===pendingMove.value.from&&m.to===pendingMove.value.to&&m.promotion===piece);if(move)applyBoardMove(move);}
function loadFen(){try{position.value=parseFen(fenDraft.value.trim());history.value=[];moveRecords.value=[];reviewGame.value=null;selected.value=null;message.value='FEN loaded. Structural validity does not prove reachability.';}catch(e){message.value=(e.code||'FEN_INVALID')+': '+e.message;}}
async function saveNamedPosition(){if(!db.value){message.value='Local library is unavailable.';return;}try{await savePosition(db.value,{name:positionName.value,fen:fen(),note:''},{syncEnabled:syncEnabled.value});positionName.value='';await loadLibrary();message.value='Position saved to Position Compass.';}catch(e){message.value=e.code||e.message;}}
function openPosition(item){position.value=parseFen(item.fen);history.value=[];moveRecords.value=[];reviewGame.value=null;selected.value=null;message.value='Loaded saved position: '+item.name;}
function undo(){if(reviewGame.value){message.value='Review navigation uses the move controls.';return;}const prev=history.value.pop();if(prev){position.value=parseFen(prev);moveRecords.value.pop();selected.value=null;message.value='Last move taken back.';}}
function reset(){stopReplay();position.value=parseFen(START_FEN);history.value=[];moveRecords.value=[];selected.value=null;pendingMove.value=null;reviewGame.value=null;reviewPlies.value=[];currentPly.value=0;fenDraft.value=START_FEN;message.value='Initial position — White to move.';}
function fen(){return serializeFen(position.value);}
async function copyFen(){try{await navigator.clipboard.writeText(fen());message.value='FEN copied.';}catch{message.value='Clipboard unavailable; select the FEN field to copy it.';}}
async function saveCurrentGame(){
 if(!db.value){message.value='Local library is unavailable.';return;}
 if(!moveRecords.value.length){message.value='Make at least one move before saving this study.';return;}
 try{await addGameWithPlies(db.value,{title:'Live board study',tags:[{name:'Event',value:'Live Board Study'},{name:'White',value:'White'},{name:'Black',value:'Black'}],result:'*',source:'custom',plies:moveRecords.value},{syncEnabled:syncEnabled.value});await loadLibrary();message.value='Game saved to your local library.';}catch(e){message.value='Save failed: '+e.message;}
}
async function handlePgnFile(event){const file=event.target.files?.[0];if(!file)return;if(file.size>10*1024*1024){message.value='PGN_FILE_LIMIT: import files are limited to 10 MiB.';event.target.value='';return;}pgnDraft.value=await file.text();message.value='Loaded '+file.name+' for PGN lint review.';}
async function importPgn(){
 if(!db.value){message.value='Local library is unavailable.';return;}
 const parsed=parsePgn(pgnDraft.value);lintErrors.value=parsed.errors;
 let imported=0;
 for(const game of parsed.games){if(game.errors.length)continue;try{await addGameWithPlies(db.value,{tags:game.tags,result:game.result,startFen:game.startFen,source:'import',plies:game.plies},{syncEnabled:syncEnabled.value});imported++;}catch(e){lintErrors.value.push({code:'PGN_IMPORT_FAILED',gameIndex:imported,offset:0,text:e.message});}}
 await loadLibrary();message.value=imported+' valid game(s) imported. '+lintErrors.value.length+' lint finding(s) require review.';
}
async function openGame(game){
 stopReplay();const all=await readAll(db.value,'moves');reviewGame.value=game;reviewPlies.value=all.filter(x=>x.gameId===game.id).sort((a,b)=>a.plyIndex-b.plyIndex);currentPly.value=reviewPlies.value.length;annotationDraft.value=reviewPlies.value.at(-1)?.comment||'';annotationNag.value=reviewPlies.value.at(-1)?.nag??'';
 position.value=parseFen(currentPly.value?reviewPlies.value[currentPly.value-1].fenAfter:(game.startFen||START_FEN));selected.value=null;history.value=[];moveRecords.value=[];
 message.value='Reviewing '+game.title+' — ply '+currentPly.value+'.';
}
function jumpToPly(index){if(!reviewGame.value)return;currentPly.value=Math.max(0,Math.min(reviewPlies.value.length,index));position.value=parseFen(currentPly.value?reviewPlies.value[currentPly.value-1].fenAfter:(reviewGame.value.startFen||START_FEN));const ply=currentPly.value?reviewPlies.value[currentPly.value-1]:null;annotationDraft.value=ply?.comment||'';annotationNag.value=ply?.nag??'';selected.value=null;if(currentPly.value>=reviewPlies.value.length)stopReplay();}
async function saveCurrentAnnotation(){const ply=currentPly.value?reviewPlies.value[currentPly.value-1]:null;if(!ply||!db.value)return;try{const updated=await saveAnnotation(db.value,ply.id,{comment:annotationDraft.value,nag:annotationNag.value===''?null:Number(annotationNag.value)},{syncEnabled:syncEnabled.value});Object.assign(ply,updated);message.value='Annotation saved locally.';}catch(e){message.value='Annotation save failed: '+e.message;}}
async function saveVisualSettings(){document.documentElement.dataset.theme=theme.value;document.documentElement.style.setProperty('--grain-opacity',String(grainOpacity.value));await putSetting(db.value,'theme',theme.value);await putSetting(db.value,'reduce-effects',reduceEffects.value);await putSetting(db.value,'grain-opacity',grainOpacity.value);}
async function saveSyncConfig(){try{const origin=syncEnabled.value?validateRelayOrigin(relayOrigin.value):'';if(syncEnabled.value&&(!origin||! /^[a-f0-9-]{36}$/.test(workspaceId.value)))throw Object.assign(new Error('Enter a valid HTTPS relay origin and 36-character workspace ID.'),{code:'SYNC_CONFIG_INVALID'});await putSetting(db.value,'sync-config',{enabled:syncEnabled.value,origin,workspaceId:workspaceId.value});syncStatus.value=syncEnabled.value?'Sync enabled. Add credentials and press Sync now when ready.':'Sync disabled; queued records are retained.';}catch(e){syncStatus.value=(e.code||'SYNC_CONFIG_INVALID')+': '+e.message;}}
async function disableSync(){syncEnabled.value=false;await saveSyncConfig();}
async function syncNow(){if(!syncEnabled.value){syncStatus.value='Enable sync and save settings first.';return;}if(!relayToken.value||!syncPassphrase.value){syncStatus.value='Enter the relay token and passphrase for this sync session.';return;}try{const salt=await getOrCreateVaultSalt(db.value),result=await syncOnce(db.value,{origin:relayOrigin.value,workspaceId:workspaceId.value,token:relayToken.value,passphrase:syncPassphrase.value,salt});syncStatus.value='Push: '+result.pushed.accepted+' accepted, '+result.pushed.remaining+' queued. Pull: '+result.pulled.received+' received, '+result.pulled.conflicts+' conflicts.';relayToken.value='';syncPassphrase.value='';await loadLibrary();}catch(e){syncStatus.value=(e.code||'SYNC_FAILED')+': '+e.message;}}
function startDrill(){drillSession.value=createDrillSession(drillMode.value,{count:10});drillIndex.value=0;drillAnswer.value='';drillAttempts.value=[];drillFeedback.value='';drillFinished.value=false;drillStartedAt=performance.now();}
let drillStartedAt=0;
async function submitDrill(){const prompt=currentDrillPrompt.value;if(!prompt||drillFinished.value)return;const correct=String(drillAnswer.value).trim().toLowerCase()===String(prompt.answer).toLowerCase();drillAttempts.value.push({mode:drillMode.value,correct});drillFeedback.value=correct?'Correct.':'Not quite — expected '+prompt.answer+'.';if(drillIndex.value+1<drillSession.value.prompts.length){drillIndex.value++;drillAnswer.value='';return;}const result=scoreDrill(drillAttempts.value,performance.now()-drillStartedAt,drillSession.value.seed);drillFinished.value=true;try{await saveDrillResult(db.value,result);drillFeedback.value='Session complete: '+result.correct+'/'+result.attempts+' correct ('+Math.round(result.accuracy*100)+'%). Saved locally.';}catch(e){drillFeedback.value='Session complete, but local save failed: '+e.message;}}
async function exportLibraryPgn(){if(!db.value||!libraryGames.value.length){message.value='There are no games to export.';return;}const moves=await readAll(db.value,'moves');const output=libraryGames.value.map(game=>serializePgn({...game,plies:moves.filter(p=>p.gameId===game.id).sort((a,b)=>a.plyIndex-b.plyIndex)})).join('\n\n');const blob=new Blob([output],{type:'application/x-chess-pgn;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='board-forge-library.pgn';document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);message.value='PGN library export created.';}
function stopReplay(){if(replayTimer){clearInterval(replayTimer);replayTimer=null;}replayPlaying.value=false;}
function toggleReplay(){if(replayPlaying.value){stopReplay();return;}if(!reviewGame.value||!reviewPlies.value.length)return;if(currentPly.value>=reviewPlies.value.length)jumpToPly(0);replayPlaying.value=true;replayTimer=setInterval(()=>jumpToPly(currentPly.value+1),replayInterval.value);}
function setReplayInterval(value){replayInterval.value=Number(value);if(replayPlaying.value){stopReplay();toggleReplay();}}
function runPerft(){if(perftBusy.value)return;perftBusy.value=true;perftResults.value=[];perftDuration.value=0;let worker;try{worker=new Worker(new URL('./engine/perft.worker.js',import.meta.url),{type:'module'});worker.onmessage=event=>{if(event.data.type==='result')perftResults.value.push(event.data);if(event.data.type==='done'){perftDuration.value=event.data.elapsedMs;perftBusy.value=false;worker.terminate();message.value='Perft self-test finished: '+perftResults.value.filter(x=>x.passed).length+'/'+perftResults.value.length+' reference checks passed.';}};worker.onerror=error=>{perftBusy.value=false;worker.terminate();message.value='Perft worker failed: '+error.message;};worker.postMessage({maxDepth:4});}catch(e){perftBusy.value=false;message.value='Perft self-test unavailable: '+e.message;}}
function handleHashChange(){showApkHub.value=location.hash==='#/get-app';}
function handleKeyboard(event){if(showApkHub.value)return;if(event.target?.matches?.('input,textarea,select')||event.target?.isContentEditable)return;const key=event.key.toLowerCase();if(event.ctrlKey||event.metaKey){if(key==='z'){event.preventDefault();undo();}return;}if(key==='arrowleft'&&reviewGame.value){event.preventDefault();jumpToPly(currentPly.value-1);}else if(key==='arrowright'&&reviewGame.value){event.preventDefault();jumpToPly(currentPly.value+1);}else if(key==='arrowup'&&reviewGame.value){event.preventDefault();jumpToPly(currentPly.value-5);}else if(key==='arrowdown'&&reviewGame.value){event.preventDefault();jumpToPly(currentPly.value+5);}else if(key==='home'&&reviewGame.value){event.preventDefault();jumpToPly(0);}else if(key==='end'&&reviewGame.value){event.preventDefault();jumpToPly(reviewPlies.value.length);}else if(key==='f'){flipped.value=!flipped.value;}else if(key==='l'){showLegalDots.value=!showLegalDots.value;}else if(key==='r'){toggleReplay();}else if(key==='escape'){selected.value=null;pendingMove.value=null;}}
function accessibleKey(event,square){if(event.key==='Enter'||event.key===' '){event.preventDefault();clickSquare(square);return;}const delta={ArrowRight:1,ArrowLeft:-1,ArrowUp:8,ArrowDown:-8}[event.key];if(delta===undefined)return;event.preventDefault();const next=square+delta;if(next<0||next>63||((event.key==='ArrowRight'||event.key==='ArrowLeft')&&Math.floor(next/8)!==Math.floor(square/8)))return;cursorSquare.value=next;nextTick(()=>document.querySelector('[data-accessible-square="'+next+'"]')?.focus());}
onMounted(()=>{window.addEventListener('keydown',handleKeyboard);window.addEventListener('hashchange',handleHashChange);});
onUnmounted(()=>{stopReplay();window.removeEventListener('keydown',handleKeyboard);window.removeEventListener('hashchange',handleHashChange);});
</script>
<template>
 <div class="shell">
  <svg class="svg-defs" aria-hidden="true"><filter id="chrome-grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="1"/></feComponentTransfer></filter></svg>
  <UnderlayCanvas :reduce-effects="reduceEffects" :preview="frameMode==='mobile'" :eco-glass="theme==='eco-glass'" @state="hardwareState=$event" />
  <header class="topbar"><div class="brand">BOARD<span>·</span>FORGE</div><div class="status">OFFLINE CHESS STUDY STUDIO · v1.0.0 · {{hardwareState}} · <a href="#/get-app">Get App</a></div></header>
  <ApkHub v-if="showApkHub" />
  <main v-else class="work" :class="{'preview-mobile':frameMode==='mobile','preview-landscape':frameOrientation==='landscape'}">
   <section class="board-wrap" aria-label="Chess board">
    <BoardCanvas :position="position" :selected="selected" :targets="targets" :drill-squares="drillSquares" :flipped="flipped" @square="clickSquare" @drag="handleDrag" />
   </section>
   <aside class="side">
    <h1>Chess study surface</h1><p>{{message}}</p>
    <div class="actions">
     <button @click="undo" :disabled="!history.length||!!reviewGame">Take back</button>
     <button @click="reset">Start a board</button>
     <button @click="saveCurrentGame" :disabled="!moveRecords.length||!!reviewGame">Save game</button>
     <button @click="copyFen">Copy FEN</button><button @click="flipped=!flipped">Flip board</button><button @click="showLegalDots=!showLegalDots">{{showLegalDots?'Hide':'Show'}} legal dots</button>
    </div>
    <div v-if="reviewGame" class="panel-block">
     <h3>Game review · {{reviewGame.title}}</h3>
     <div class="actions"><button @click="jumpToPly(0)">First</button><button @click="jumpToPly(currentPly-1)">Previous</button><button @click="jumpToPly(currentPly+1)">Next</button><button @click="jumpToPly(reviewPlies.length)">Last</button></div>
     <p>Ply {{currentPly}} / {{reviewPlies.length}}</p>
     <div class="actions"><button @click="toggleReplay">{{replayPlaying?'Pause replay':'Replay loop'}}</button><input type="range" min="250" max="4000" step="250" :value="replayInterval" @input="setReplayInterval($event.target.value)"/><small>{{replayInterval}} ms / ply</small></div>
     <div class="moves"><button v-for="ply in reviewPlies" :key="ply.id" class="move-link" @click="jumpToPly(ply.plyIndex)">{{ply.plyIndex}}. {{ply.san}}</button></div>
     <h4>Move annotation</h4><textarea v-model="annotationDraft" class="pgn-input" rows="2" maxlength="5000" placeholder="Comment on this ply"></textarea><div class="actions"><select v-model="annotationNag" class="tool"><option value="">No NAG</option><option value="1">! Good</option><option value="2">? Poor</option><option value="3">!! Excellent</option><option value="4">?? Blunder</option><option value="5">!? Interesting</option><option value="6">?! Dubious</option></select><button @click="saveCurrentAnnotation" :disabled="!currentPly">Save annotation</button></div>
    </div>
    <details class="accessible-panel"><summary>Accessible keyboard board</summary><div class="accessible-grid" role="grid"><button v-for="square in boardSquares" :key="square" :data-accessible-square="square" :tabindex="cursorSquare===square?0:-1" :aria-label="String.fromCharCode(97+square%8)+(Math.floor(square/8)+1)+(position.board[square]?', '+position.board[square] : ', empty square')" @focus="cursorSquare=square" @keydown="accessibleKey($event,square)" @click="clickSquare(square)">{{symbols[position.board[square]]||'·'}}</button></div><small>Arrow keys move the cursor. Enter selects or moves a piece.</small></details>
    <h3>Frame Preview</h3><div class="actions"><button @click="frameMode='desktop'">Desktop</button><button @click="frameMode='mobile'">Mobile APK Frame Preview</button></div><div v-if="frameMode==='mobile'" class="actions"><button @click="frameOrientation='portrait'">Portrait</button><button @click="frameOrientation='landscape'">Landscape</button></div><small v-if="frameMode==='mobile'">Preview — grants no native permission.</small>
    <h3>Appearance and assist</h3><label>Theme</label><select v-model="theme" class="tool" @change="saveVisualSettings"><option value="dark-obsidian">Dark Obsidian</option><option value="daylight-frost">Daylight Frost</option><option value="darkroom-amber">Darkroom Amber / Red</option><option value="eco-glass">Eco-Glass</option></select><label><input type="checkbox" v-model="reduceEffects" @change="saveVisualSettings"/> Reduce effects</label><label>Chrome grain opacity · {{(grainOpacity*100).toFixed(1)}}%</label><input type="range" min="0" max="0.035" step="0.001" v-model.number="grainOpacity" @change="saveVisualSettings"/>
    <h3>Material count</h3><p>White {{material.w}} · Black {{material.b}}</p>
    <small>Material count only — not an engine evaluation.</small>
    <h3>Square Vision</h3><p>Coordinate, square-colour, and exact knight-distance drills.</p><div class="actions"><select v-model="drillMode" class="tool"><option value="square">Name this square</option><option value="colour">Square colour</option><option value="knight">Knight distance</option></select><button @click="startDrill">Start 10-question drill</button></div><div v-if="drillSession" class="drill-panel"><strong>Question {{Math.min(drillIndex+1,drillSession.prompts.length)}} / {{drillSession.prompts.length}}</strong><p v-if="drillMode==='square'">Name the highlighted square.</p><p v-else-if="drillMode==='colour'">Is the highlighted square light or dark?</p><p v-else>How many knight moves from {{currentDrillPrompt?.from}} to {{currentDrillPrompt?.to}}?</p><div v-if="!drillFinished" class="actions"><input v-model="drillAnswer" class="tool" :placeholder="drillMode==='colour'?'light or dark':drillMode==='knight'?'Number of moves':'Square e.g. e4'" @keyup.enter="submitDrill"/><button @click="submitDrill" :disabled="!drillAnswer.trim()">Check answer</button></div><p>{{drillFeedback}}</p><small>{{drillAttempts.filter(a=>a.correct).length}} correct attempts so far · timing uses performance.now()</small></div>
    <h3>Perft self-test</h3><p>Published legal-move reference counts — not an engine benchmark.</p><div class="actions"><button @click="runPerft" :disabled="perftBusy">{{perftBusy?'Running…':'Run depth 1–4 self-test'}}</button></div><p v-if="perftResults.length">{{perftResults.filter(x=>x.passed).length}} / {{perftResults.length}} passed · {{Math.round(perftDuration)}} ms total</p><div v-for="result in perftResults" :key="result.name+result.depth" class="perft-row"><span>{{result.name}} · d{{result.depth}}</span><strong>{{result.actual.toLocaleString()}} / {{result.expected.toLocaleString()}} {{result.passed?'PASS':'FAIL'}}</strong></div>
    <h3>Position FEN</h3><input class="tool" style="width:100%" :value="fen()" readonly aria-label="Current FEN" />
    <div v-if="pendingMove" class="promotion-picker"><strong>Promote pawn</strong><button v-for="piece in ['q','r','b','n']" :key="piece" @click="choosePromotion(piece)">{{piece.toUpperCase()}}</button><button @click="pendingMove=null">Cancel</button></div>
    <h3>Load FEN</h3><textarea v-model="fenDraft" class="pgn-input" rows="2" aria-label="FEN input"></textarea><div class="actions"><button @click="loadFen">Load position</button></div>
    <h3>Position Compass</h3><div class="actions"><input v-model="positionName" class="tool" placeholder="Position name" maxlength="120"/><button @click="saveNamedPosition" :disabled="!positionName.trim()">Save position</button></div><div v-for="item in savedPositions" :key="item.id" class="game-row"><strong>{{item.name}}</strong><button @click="openPosition(item)">Load</button></div>
    <h3>PGN import</h3><input type="file" accept=".pgn,text/plain,application/x-chess-pgn" @change="handlePgnFile" aria-label="Choose PGN file"/>
    <textarea v-model="pgnDraft" class="pgn-input" rows="5" placeholder="Paste one or more PGN games here"></textarea>
    <div class="actions"><button @click="importPgn" :disabled="!pgnDraft.trim()">Lint and import valid games</button></div>
    <div v-if="lintErrors.length" class="lint-list"><strong>{{lintErrors.length}} lint finding(s)</strong><p v-for="(error,i) in lintErrors" :key="i">{{error.code}} · game {{error.gameIndex+1}} · {{error.text}}</p></div>
    <details class="sync-panel"><summary>Optional encrypted sync · {{syncEnabled?'ON':'OFF'}}</summary><p>Sync is off by default. Data leaves this device only when you press Sync now. Your passphrase and bearer token are kept in memory for this session and are not added to backups.</p><label>Relay origin</label><input v-model="relayOrigin" class="tool" placeholder="https://your-relay.example"/><label>Workspace ID</label><input v-model="workspaceId" class="tool" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"/><label><input type="checkbox" v-model="syncEnabled"/> Enable optional sync</label><label>Bearer token (not stored)</label><input v-model="relayToken" class="tool" type="password" autocomplete="off"/><label>Passphrase (not stored)</label><input v-model="syncPassphrase" class="tool" type="password" autocomplete="off"/><div class="actions"><button @click="saveSyncConfig">Save sync settings</button><button @click="syncNow" :disabled="!syncEnabled">Sync now</button><button @click="disableSync">Disable sync</button></div><small>{{syncStatus}}</small></details>
    <h3>Local library · {{libraryGames.length}} games</h3><div class="actions"><button @click="exportLibraryPgn" :disabled="!libraryGames.length">Export library PGN</button></div>
    <div v-if="!libraryGames.length" class="empty">No games stored yet. Import a PGN or save a live board.</div>
    <div v-for="game in libraryGames" :key="game.id" class="game-row"><div><strong>{{game.title}}</strong><small>{{game.result}} · {{game.plyCount}} plies</small></div><button @click="openGame(game)">Review</button></div>
    <p>This is a study tool, not a chess engine. No evaluation, computer opponent, or online play is included.</p>
   </aside>
  </main>
  <footer class="footer">Local-first · No account · No analytics · Study legality, not engine evaluation</footer>
 </div>
</template>

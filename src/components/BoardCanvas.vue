<script setup>
import { ref,onMounted,onUnmounted,watch } from 'vue';
import { drawPiece } from '../renderer/piece-paths.js';
import { exportBoardSvg } from '../renderer/svg-export.js';
const props=defineProps({position:{type:Object,required:true},selected:{type:Number,default:null},targets:{type:Array,default:()=>[]},drillSquares:{type:Array,default:()=>[]},flipped:{type:Boolean,default:false}});
const emit=defineEmits(['square','drag']);
const canvas=ref(null);let observer=null,pointerStart=null,suppressClick=false;
function squareAt(event){const rect=canvas.value.getBoundingClientRect(),col=Math.max(0,Math.min(7,Math.floor((event.clientX-rect.left)/rect.width*8))),row=Math.max(0,Math.min(7,Math.floor((event.clientY-rect.top)/rect.height*8)));return props.flipped?row*8+(7-col):(7-row)*8+col;}
function draw(){
 if(!canvas.value)return;const el=canvas.value,rect=el.getBoundingClientRect();if(!rect.width)return;
 const ratio=window.devicePixelRatio||1;el.width=Math.round(rect.width*ratio);el.height=Math.round(rect.width*ratio);
 const ctx=el.getContext('2d');if(!ctx)return;ctx.setTransform(ratio,0,0,ratio,0,0);const cell=rect.width/8;
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const sq=props.flipped?row*8+(7-col):(7-row)*8+col,x=col*cell,y=row*cell,light=(sq%8+Math.floor(sq/8))%2===1;
  ctx.fillStyle=light?'#dce8df':'#668477';ctx.fillRect(x,y,cell,cell);
  if(props.targets.includes(sq)){ctx.beginPath();ctx.arc(x+cell/2,y+cell/2,cell*.13,0,Math.PI*2);ctx.fillStyle='#123b';ctx.fill();}
  if(props.selected===sq){ctx.strokeStyle='#67e8f9';ctx.lineWidth=Math.max(2,cell*.045);ctx.strokeRect(x+2,y+2,cell-4,cell-4);}if(props.drillSquares.includes(sq)){ctx.strokeStyle='#ffbf69';ctx.lineWidth=Math.max(2,cell*.06);ctx.strokeRect(x+cell*.09,y+cell*.09,cell*.82,cell*.82);}
  const piece=props.position.board[sq];if(piece)drawPiece(ctx,piece,x+cell/2,y+cell/2,cell*.86);
  if(row===7){ctx.fillStyle=light?'#425c52':'#e2eee7';ctx.font='600 '+Math.max(9,cell*.13)+'px system-ui';ctx.textAlign='right';ctx.textBaseline='bottom';ctx.fillText(String.fromCharCode(97+sq%8),x+cell-4,y+cell-3);}
  if(col===0){ctx.fillStyle=light?'#425c52':'#e2eee7';ctx.font='600 '+Math.max(9,cell*.13)+'px system-ui';ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText(String(Math.floor(sq/8)+1),x+4,y+3);}
 }
}
function toPng(){return new Promise((resolve,reject)=>canvas.value.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG_EXPORT_FAILED')),'image/png'));}
function toSvg(){return new Blob([exportBoardSvg(props.position.board,{flipped:props.flipped,selected:props.selected,targets:props.targets,drillSquares:props.drillSquares})],{type:'image/svg+xml;charset=utf-8'});}
defineExpose({toPng,toSvg});
function click(event){if(suppressClick){suppressClick=false;return;}emit('square',squareAt(event));}
function pointerDown(event){const sq=squareAt(event);if(props.position.board[sq])pointerStart=sq;}
function pointerUp(event){if(pointerStart===null)return;const end=squareAt(event),start=pointerStart;pointerStart=null;if(start!==end){suppressClick=true;emit('drag',{from:start,to:end});}}
onMounted(()=>{if('ResizeObserver' in window){observer=new ResizeObserver(draw);observer.observe(canvas.value);}else{window.addEventListener('resize',draw);}draw();});
onUnmounted(()=>{observer?.disconnect();window.removeEventListener('resize',draw);});
watch(()=>[props.position,props.selected,props.targets,props.drillSquares,props.flipped],draw,{deep:true});
</script>
<template><canvas ref="canvas" class="board-canvas" role="img" aria-label="Interactive chessboard. Use the accessible keyboard board for screen-reader navigation." @click="click" @pointerdown="pointerDown" @pointerup="pointerUp" @pointercancel="pointerStart=null"></canvas></template>

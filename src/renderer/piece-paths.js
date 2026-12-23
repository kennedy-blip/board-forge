export function drawPiece(ctx,piece,cx,cy,size){
 const type=piece.toLowerCase(),white=piece===piece.toUpperCase();
 ctx.save();ctx.translate(cx,cy);ctx.scale(size/100,size/100);
 ctx.fillStyle=white?'#f8f5e9':'#17232b';ctx.strokeStyle=white?'#263b45':'#e7f1f5';ctx.lineWidth=4;ctx.lineJoin='round';ctx.lineCap='round';
 const base=()=>{ctx.beginPath();ctx.roundRect(18,78,64,9,4);ctx.fill();ctx.stroke();ctx.beginPath();ctx.roundRect(25,88,50,7,3);ctx.fill();ctx.stroke();};
 if(type==='p'){
  ctx.beginPath();ctx.arc(50,23,13,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(39,39);ctx.quadraticCurveTo(18,65,30,78);ctx.lineTo(70,78);ctx.quadraticCurveTo(82,65,61,39);ctx.closePath();ctx.fill();ctx.stroke();base();
 }else if(type==='n'){
  ctx.beginPath();ctx.moveTo(23,78);ctx.lineTo(29,56);ctx.lineTo(24,43);ctx.lineTo(39,25);ctx.lineTo(65,19);ctx.lineTo(77,35);ctx.lineTo(69,49);ctx.lineTo(79,78);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(39,28);ctx.lineTo(52,43);ctx.lineTo(40,49);ctx.moveTo(60,34);ctx.arc(60,34,2,0,Math.PI*2);ctx.stroke();base();
 }else if(type==='b'){
  ctx.beginPath();ctx.arc(50,21,12,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(43,36);ctx.quadraticCurveTo(21,61,30,78);ctx.lineTo(70,78);ctx.quadraticCurveTo(79,61,57,36);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(59,15);ctx.lineTo(43,43);ctx.stroke();base();
 }else if(type==='r'){
  ctx.beginPath();ctx.moveTo(22,20);ctx.lineTo(37,20);ctx.lineTo(37,32);ctx.lineTo(45,32);ctx.lineTo(45,20);ctx.lineTo(55,20);ctx.lineTo(55,32);ctx.lineTo(63,32);ctx.lineTo(63,20);ctx.lineTo(78,20);ctx.lineTo(74,78);ctx.lineTo(26,78);ctx.closePath();ctx.fill();ctx.stroke();base();
 }else if(type==='q'){
  ctx.beginPath();ctx.moveTo(25,34);ctx.lineTo(34,60);ctx.lineTo(66,60);ctx.lineTo(75,34);ctx.lineTo(63,46);ctx.lineTo(50,26);ctx.lineTo(37,46);ctx.closePath();ctx.fill();ctx.stroke();
  for(const x of [25,37,50,63,75]){ctx.beginPath();ctx.arc(x,x===50?23:31,5,0,Math.PI*2);ctx.fill();ctx.stroke();}base();
 }else{
  ctx.beginPath();ctx.moveTo(43,18);ctx.lineTo(57,18);ctx.lineTo(57,31);ctx.lineTo(70,31);ctx.lineTo(70,44);ctx.lineTo(57,44);ctx.lineTo(57,54);ctx.lineTo(68,78);ctx.lineTo(32,78);ctx.lineTo(43,54);ctx.lineTo(43,44);ctx.lineTo(30,44);ctx.lineTo(30,31);ctx.lineTo(43,31);ctx.closePath();ctx.fill();ctx.stroke();base();
 }
 ctx.restore();
}

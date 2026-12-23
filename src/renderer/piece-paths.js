export function drawPiece(ctx,piece,cx,cy,size){
 const type=piece.toLowerCase(),white=piece===piece.toUpperCase();
 ctx.save();ctx.translate(cx,cy);ctx.scale(size/100,size/100);
 ctx.fillStyle=white?'#f8f5e9':'#17232b';ctx.strokeStyle=white?'#263b45':'#e7f1f5';ctx.lineWidth=4;ctx.lineJoin='round';ctx.lineCap='round';
 const base=()=>{ctx.beginPath();ctx.rect(18,78,64,9);ctx.fill();ctx.stroke();ctx.beginPath();ctx.rect(25,88,50,7);ctx.fill();ctx.stroke();};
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

export function pieceSvgMarkup(piece,x,y,size){
 const type=piece.toLowerCase(),white=piece===piece.toUpperCase(),fill=white?'#f8f5e9':'#17232b',stroke=white?'#263b45':'#e7f1f5';
 const base='<path d="M18 78h64v9H18z M25 88h50v7H25z"/>';
 let shape='';
 if(type==='p')shape='<circle cx="50" cy="23" r="13"/><path d="M39 39Q18 65 30 78h40Q82 65 61 39z"/>';
 else if(type==='n')shape='<path d="M23 78l6-22-5-13 15-18 26-6 12 16-8 14 10 29z"/><path d="M39 28l13 15-12 6" fill="none"/><circle cx="60" cy="34" r="2"/>';
 else if(type==='b')shape='<circle cx="50" cy="21" r="12"/><path d="M43 36Q21 61 30 78h40Q79 61 57 36z"/><path d="M59 15L43 43" fill="none"/>';
 else if(type==='r')shape='<path d="M22 20h15v12h8V20h10v12h8V20h15l-4 58H26z"/>';
 else if(type==='q')shape='<path d="M25 34l9 26h32l9-26-12 12-13-20-13 20z"/>'+[25,37,50,63,75].map((cx,index)=>'<circle cx="'+cx+'" cy="'+(index===2?23:31)+'" r="5"/>').join('');
 else shape='<path d="M43 18h14v13h13v13H57v10l11 24H32l11-24V44H30V31h13z"/>';
 return '<g transform="translate('+x+' '+y+') scale('+(size/100)+')" fill="'+fill+'" stroke="'+stroke+'" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">'+shape+base+'</g>';
}

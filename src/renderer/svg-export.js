import { pieceSvgMarkup } from './piece-paths.js';
export function exportBoardSvg(board,{flipped=false,selected=null,targets=[],drillSquares=[]}={}){
 const cell=100,parts=['<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800" role="img" aria-label="BOARD-FORGE chess position">'];
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const square=flipped?row*8+(7-col):(7-row)*8+col,x=col*cell,y=row*cell,light=(square%8+Math.floor(square/8))%2===1;
  parts.push('<rect x="'+x+'" y="'+y+'" width="100" height="100" fill="'+(light?'#dce8df':'#668477')+'"/>');
  if(targets.includes(square))parts.push('<circle cx="'+(x+50)+'" cy="'+(y+50)+'" r="13" fill="#112233" fill-opacity=".28"/>');
  if(selected===square)parts.push('<rect x="'+(x+3)+'" y="'+(y+3)+'" width="94" height="94" fill="none" stroke="#67e8f9" stroke-width="5"/>');
  if(drillSquares.includes(square))parts.push('<rect x="'+(x+9)+'" y="'+(y+9)+'" width="82" height="82" fill="none" stroke="#ffbf69" stroke-width="6"/>');
  const piece=board[square];if(piece)parts.push(pieceSvgMarkup(piece,x+7,y+7,86));
  if(row===7)parts.push('<text x="'+(x+94)+'" y="'+(y+96)+'" text-anchor="end" font-family="sans-serif" font-size="12" font-weight="700" fill="'+(light?'#425c52':'#e2eee7')+'">'+String.fromCharCode(97+square%8)+'</text>');
  if(col===0)parts.push('<text x="'+(x+4)+'" y="'+(y+14)+'" font-family="sans-serif" font-size="12" font-weight="700" fill="'+(light?'#425c52':'#e2eee7')+'">'+(Math.floor(square/8)+1)+'</text>');
 }
 parts.push('</svg>');return parts.join('');
}

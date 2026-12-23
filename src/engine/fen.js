export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export function parseFen(fen) {
  const fields = String(fen).trim().split(/\s+/);
  const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
  if (fields.length !== 6) fail('FEN_FIELD_COUNT', 'FEN must contain six fields.');
  const [placement, side, castling, ep, halfmove, fullmove] = fields;
  const ranks = placement.split('/');
  if (ranks.length !== 8) fail('FEN_RANK_COUNT', 'FEN must contain eight ranks.');
  const board = Array(64).fill(null);
  for (let row = 0; row < 8; row++) {
    let file = 0;
    for (const ch of ranks[row]) {
      if (/^[1-8]$/.test(ch)) file += Number(ch);
      else if (/^[prnbqkPRNBQK]$/.test(ch) && file < 8) { board[(7-row)*8+file] = ch; file++; }
      else fail('FEN_RANK_INVALID', 'Invalid piece placement.');
    }
    if (file !== 8) fail('FEN_RANK_INVALID', 'Each rank must describe eight files.');
  }
  if (board.filter(p=>p==='K').length!==1 || board.filter(p=>p==='k').length!==1) fail('FEN_KINGS','FEN must contain exactly one king per side.');
  if (!['w','b'].includes(side)) fail('FEN_SIDE','Side to move must be w or b.');
  if (castling !== '-' && (!/^(?!.*(.).*\1)[KQkq]+$/.test(castling) || [...castling].join('') !== [...'KQkq'].filter(c=>castling.includes(c)).join(''))) fail('FEN_CASTLING','Invalid castling rights.');
  if (ep !== '-' && (!/^[a-h][36]$/.test(ep) || (side==='w' && ep[1]!=='6') || (side==='b' && ep[1]!=='3'))) fail('FEN_EP','Invalid en-passant target.');
  if (!/^\d+$/.test(halfmove) || !/^\d+$/.test(fullmove) || Number(fullmove)<1) fail('FEN_COUNTERS','Invalid move counters.');
  return { board, side, castling:castling==='-'?'':castling, ep, halfmove:Number(halfmove), fullmove:Number(fullmove) };
}
export function serializeFen(p) {
  const ranks=[];
  for(let r=7;r>=0;r--){let s='',empty=0;for(let f=0;f<8;f++){const x=p.board[r*8+f];if(!x)empty++;else{if(empty)s+=empty;empty=0;s+=x;}}if(empty)s+=empty;ranks.push(s);}
  return [ranks.join('/'),p.side,p.castling||'-',p.ep||'-',p.halfmove,p.fullmove].join(' ');
}

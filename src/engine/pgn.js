import { START_FEN,parseFen,serializeFen } from './fen.js';
import { legalMoves,applyMove } from './movegen.js';
import { parseSan,generateSan } from './san.js';
const RESULTS=['1-0','0-1','1/2-1/2','*'];
const TAG_RE=/^\s*\[([A-Za-z][A-Za-z0-9_]*)\s+"((?:\\.|[^"])*)"\]\s*$/;
const unescapeTag=value=>value.replace(/\\(["\\])/g,'$1');
function lint(code,gameIndex,offset,text,extra={}){return {code,gameIndex,offset,text,...extra};}
function splitGames(source){
 const lines=source.split('\n'),chunks=[];let current=[],finished=false;
 for(const line of lines){if(/^\s*\[/.test(line)&&finished&&current.length){chunks.push(current.join('\n'));current=[line];finished=false;continue;}current.push(line);if(/(?:1-0|0-1|1\/2-1\/2|\*)\s*(?:\{[^}]*\}\s*)*$/.test(line.trim()))finished=true;}
 if(current.length)chunks.push(current.join('\n'));return chunks.filter(x=>x.trim());
}
function tokenize(text,gameIndex,baseOffset,errors){
 const tokens=[];let i=0,lineStart=true;
 while(i<text.length){const ch=text[i];if(/\s/.test(ch)){if(ch==='\n')lineStart=true;i++;continue;}
  if(ch==='%'&&lineStart){while(i<text.length&&text[i]!=='\n')i++;continue;}lineStart=false;
  if(ch==='{'){const start=i++;while(i<text.length&&text[i]!=='}')i++;if(i>=text.length){errors.push(lint('PGN_COMMENT_UNTERMINATED',gameIndex,baseOffset+start,text.slice(start)));break;}tokens.push({type:'comment',value:text.slice(start+1,i),offset:baseOffset+start});i++;continue;}
  if(ch==='('||ch===')'){tokens.push({type:ch==='('? 'open':'close',value:ch,offset:baseOffset+i});i++;continue;}
  const start=i;while(i<text.length&&!/[\s{}()]/.test(text[i]))i++;let value=text.slice(start,i);
  const moveNo=value.match(/^(\d+)\.(\.\.)?(.*)$/);if(moveNo){value=moveNo[3];if(!value)continue;}
  if(/^\$\d+$/.test(value)){const nag=Number(value.slice(1));if(nag>255)errors.push(lint('PGN_MOVE_TOKEN_UNKNOWN',gameIndex,baseOffset+start,value));else tokens.push({type:'nag',value:nag,offset:baseOffset+start});continue;}
  if(RESULTS.includes(value)){tokens.push({type:'result',value,offset:baseOffset+start});continue;}
  if(/^[!?]+$/.test(value)){tokens.push({type:'nag',value:({ '!':1,'?':2,'!!':3,'??':4,'!?':5,'?!':6 })[value],offset:baseOffset+start});continue;}
  if(value)tokens.push({type:'word',value,offset:baseOffset+start});
 }
 return tokens;
}
function uciOf(move){return String.fromCharCode(97+move.from%8)+(Math.floor(move.from/8)+1)+String.fromCharCode(97+move.to%8)+(Math.floor(move.to/8)+1)+(move.promotion||'');}
export function parsePgn(source,{strict=false}={}){
 const text=String(source??''),errors=[];
 if(new TextEncoder().encode(text).byteLength>10*1024*1024)return {games:[],errors:[lint('PGN_FILE_LIMIT',0,0,'')]};
 const chunks=splitGames(text),games=[];
 if(chunks.length>5000)return {games:[],errors:[lint('PGN_FILE_LIMIT',0,0,'')]};
 chunks.forEach((chunk,index)=>{
  const tags=[],plies=[],localErrors=[];let cursor=0,headerLines=chunk.split('\n'),movetextLine=0,started=false;
  for(let n=0;n<headerLines.length;n++){const line=headerLines[n];if(!line.trim()&&!started){cursor+=line.length+1;continue;}if(!started&&/^\s*\[/.test(line)){const match=line.match(TAG_RE);if(!match){localErrors.push(lint('PGN_TAG_SYNTAX',index,cursor,line));}else{const [,name,value]=match;if(name.length>64||unescapeTag(value).length>500)localErrors.push(lint('PGN_TAG_SYNTAX',index,cursor,line));else tags.push({name,value:unescapeTag(value)});}cursor+=line.length+1;continue;}started=true;movetextLine=n;break;}
  const movetext=headerLines.slice(movetextLine).join('\n'),baseOffset=chunk.indexOf(movetext);
  const getTag=n=>tags.find(t=>t.name===n)?.value;
  let currentFen=START_FEN;
  if(getTag('SetUp')==='1'&&getTag('FEN')){try{parseFen(getTag('FEN'));currentFen=getTag('FEN');}catch(e){localErrors.push(lint(e.code||'PGN_TAG_SYNTAX',index,chunk.indexOf(getTag('FEN')),getTag('FEN')));}}
  const tokens=tokenize(movetext,index,Math.max(0,baseOffset),localErrors);
  let parentPlyIndex=null,variationOf=null,lastMove=null,result=null;const stack=[];
  for(const token of tokens){
   if(token.type==='comment'){const last=plies.at(-1);if(last)last.comment=(last.comment?last.comment+'\n':'')+token.value;continue;}
   if(token.type==='nag'){const last=plies.at(-1);if(last)last.nag=token.value;continue;}
   if(token.type==='open'){
    if(!lastMove){localErrors.push(lint('PGN_VARIATION_UNBALANCED',index,token.offset,token.value));continue;}
    if(stack.length>=16){localErrors.push(lint('PGN_VARIATION_DEPTH',index,token.offset,token.value));continue;}
    stack.push({fen:currentFen,parentPlyIndex,variationOf,lastMove});
    currentFen=lastMove.fenBefore;parentPlyIndex=lastMove.plyIndex-1;variationOf=lastMove.plyIndex;lastMove=null;continue;
   }
   if(token.type==='close'){
    const saved=stack.pop();if(!saved){localErrors.push(lint('PGN_VARIATION_UNBALANCED',index,token.offset,token.value));continue;}
    currentFen=saved.fen;parentPlyIndex=saved.parentPlyIndex;variationOf=saved.variationOf;lastMove=saved.lastMove;continue;
   }
   if(token.type==='result'){result=token.value;continue;}
   if(token.type==='word'){
    if(plies.length>=2000){localErrors.push(lint('PGN_MOVE_TOKEN_UNKNOWN',index,token.offset,token.value,{error:'PGN_PLY_LIMIT'}));break;}
    const fenBefore=currentFen;
    try{
     const p=parseFen(currentFen),annotation=token.value.match(/([!?]+)$/)?.[1]||'',sanToken=annotation?token.value.slice(0,-annotation.length):token.value,move=parseSan(p,sanToken),next=applyMove(p,move),fenAfter=serializeFen(next),plyIndex=plies.length+1;
     const nagMap={'!':1,'?':2,'!!':3,'??':4,'!?':5,'?!':6};
     const ply={kind:'ply',plyIndex,san:generateSan(p,move),uci:uciOf(move),fenAfter,halfmove:next.halfmove,fullmove:next.fullmove,comment:'',nag:annotation?(nagMap[annotation]??null):null,variationOf,parentPlyIndex};
     plies.push(ply);currentFen=fenAfter;parentPlyIndex=plyIndex;lastMove={fenBefore,plyIndex};
    }catch(e){localErrors.push(lint(e.code==='SAN_SYNTAX'?'PGN_SAN_SYNTAX':'PGN_MOVE_INVALID',index,token.offset,token.value,{ply:plies.length+1}));}
   }
  }
  if(stack.length)localErrors.push(lint('PGN_VARIATION_UNBALANCED',index,chunk.length,'('));
  if(!result){result=getTag('Result')||'*';localErrors.push(lint('PGN_RESULT_MISSING',index,chunk.length,''));}
  if(!RESULTS.includes(result))localErrors.push(lint('PGN_RESULT_INVALID',index,chunk.length,result));
  const tagResult=getTag('Result');if(tagResult&&tagResult!==result)localErrors.push(lint('PGN_RESULT_INVALID',index,chunk.length,tagResult));
  const gameTags=tags.filter(t=>t.name!=='Result');gameTags.push({name:'Result',value:result});
  games.push({tags:gameTags,result,startFen:getTag('SetUp')==='1'?(getTag('FEN')||null):null,plies,errors:localErrors});
  errors.push(...localErrors);
 });
 if(strict&&errors.length)return {games:[],errors};
 return {games,errors};
}

const ROSTER=['Event','Site','Date','Round','White','Black','Result'];
function escapeTag(value){return String(value).replace(/\\/g,'\\\\').replace(/"/g,'\\"');}
function appendPlyTokens(ply,fenBefore,firstInLine=false){
 const p=parseFen(fenBefore),side=p.side,number=p.fullmove,parts=[];
 if(side==='w'||firstInLine)parts.push(side==='w'?number+'.':number+'...');
 parts.push(ply.san);
 if(ply.nag!==null&&ply.nag!==undefined)parts.push('$'+ply.nag);
 if(ply.comment){if(/[{}]/.test(ply.comment))throw Object.assign(new Error('PGN comments cannot contain brace delimiters.'),{code:'PGN_COMMENT_UNSUPPORTED'});parts.push('{'+ply.comment+'}');}
 return {parts,side,number};
}
export function serializePgn(game){
 const tags=[...(game.tags||[])],result=game.result||tags.find(t=>t.name==='Result')?.value||'*';
 const tagMap=new Map(tags.map(t=>[t.name,t.value]));tagMap.set('Result',result);
 const ordered=[];
 for(const name of ROSTER)if(tagMap.has(name)){ordered.push({name,value:tagMap.get(name)});tagMap.delete(name);}
 for(const name of [...tagMap.keys()].sort())ordered.push({name,value:tagMap.get(name)});
 const header=ordered.map(t=>'['+t.name+' "'+escapeTag(t.value)+'"]').join('\n');
 const plies=game.plies||[],main=plies.filter(p=>!p.variationOf).sort((a,b)=>a.plyIndex-b.plyIndex);
 const byAnchor=anchor=>plies.filter(p=>p.variationOf===anchor);
 function renderBranch(first,beforeFen,anchor){
  const output=[];let current=first,fen=beforeFen,guard=0,firstInLine=true;
  while(current&&guard++<400){
   const info=appendPlyTokens(current,fen,firstInLine);output.push(...info.parts);firstInLine=false;
   const after=plies.find(p=>p.plyIndex===current.plyIndex)?.fenAfter;
   const nested=byAnchor(current.plyIndex).filter(p=>p.parentPlyIndex===current.plyIndex-1);
   for(const alternative of nested)output.push('('+renderBranch(alternative,fen,current.plyIndex)+')');
   fen=current.fenAfter||after;
   current=plies.find(p=>p.variationOf===anchor&&p.parentPlyIndex===current.plyIndex)||null;
  }
  return output.join(' ');
 }
 const moves=[];let fen=game.startFen||START_FEN;
 for(let index=0;index<main.length;index++){
  const ply=main[index];const info=appendPlyTokens(ply,fen,index===0);moves.push(...info.parts);
  const alternatives=byAnchor(ply.plyIndex).filter(p=>p.parentPlyIndex===ply.plyIndex-1);
  for(const alternative of alternatives)moves.push('('+renderBranch(alternative,fen,ply.plyIndex)+')');
  fen=ply.fenAfter||fen;
 }
 moves.push(result);
 return header+'\n\n'+moves.join(' ').trim();
}

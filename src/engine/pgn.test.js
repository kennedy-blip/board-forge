import { describe,it,expect } from 'vitest';
import { parsePgn } from './pgn.js';
describe('PGN import and lint',()=>{
 it('imports SAN moves and preserves the seven roster result',()=>{
  const result=parsePgn('[Event "Study"]\n[White "White Player"]\n[Black "Black Player"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0');
  expect(result.errors).toHaveLength(0);
  expect(result.games).toHaveLength(1);
  expect(result.games[0].plies.map(p=>p.uci)).toEqual(['e2e4','e7e5','g1f3','b8c6']);
  expect(result.games[0].tags.at(-1)).toEqual({name:'Result',value:'1-0'});
  expect(result.games[0].startFen).toBeNull();
 });
 it('preserves brace comments, NAGs, and nested variation links',()=>{
  const result=parsePgn('[Event "Variation"]\n\n1. e4 {King pawn} e5 $1 2. Nf3 (2. Bc4 Nc6) Nc6 *');
  expect(result.errors).toHaveLength(0);
  expect(result.games[0].plies[0].comment).toBe('King pawn');
  expect(result.games[0].plies[1].nag).toBe(1);
  const variation=result.games[0].plies.find(p=>p.san==='Bc4');
  expect(variation.variationOf).toBe(3);
  expect(variation.parentPlyIndex).toBe(2);
 });
 it('reports malformed SAN with game and ply offsets',()=>{
  const result=parsePgn('1. e5 *');
  expect(result.errors[0]).toMatchObject({code:'PGN_MOVE_INVALID',gameIndex:0,ply:1,text:'e5'});
 });
 it('splits consecutive games and warns when the result token is missing',()=>{
  const result=parsePgn('[Event "One"]\n\n1. e4 *\n\n[Event "Two"]\n\n1. d4');
  expect(result.games).toHaveLength(2);
  expect(result.errors.some(e=>e.code==='PGN_RESULT_MISSING')).toBe(true);
 });
});

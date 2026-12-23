import { describe,it,expect } from 'vitest';
import { START_FEN,parseFen } from './fen.js';
import { legalMoves,playUci } from './movegen.js';
import { generateSan,parseSan } from './san.js';
import { terminationStatus,insufficientMaterial,positionDescriptor } from './termination.js';
describe('SAN and position status',()=>{
 it('generates and parses pawn and knight SAN',()=>{
  const p=parseFen(START_FEN);
  const e4=legalMoves(p).find(m=>m.from===12&&m.to===28);
  expect(generateSan(p,e4)).toBe('e4');
  expect(parseSan(p,'e4')).toEqual(e4);
  const nf3=legalMoves(p).find(m=>m.from===6&&m.to===21);
  expect(generateSan(p,nf3)).toBe('Nf3');
  expect(parseSan(p,'Nf3')).toEqual(nf3);
 });
 it('recognizes the Fool’s Mate checkmate position',()=>{
  let fen=START_FEN;
  for(const move of ['f2f3','e7e5','g2g4','d8h4'])fen=playUci(fen,move);
  expect(terminationStatus(fen)).toBe('CHECKMATE');
 });
 it('detects bare kings and same-colour opposite-side bishops',()=>{
  expect(insufficientMaterial('7k/8/8/8/8/8/8/K7 w - - 0 1')).toBe(true);
  expect(insufficientMaterial('5b1k/8/8/8/8/8/8/K1B5 w - - 0 1')).toBe(true);
  expect(insufficientMaterial('4b2k/8/8/8/8/8/8/K1B5 w - - 0 1')).toBe(false);
 });
 it('keeps structural position descriptors exact',()=>expect(positionDescriptor(START_FEN)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR|w|KQkq|-'));
});

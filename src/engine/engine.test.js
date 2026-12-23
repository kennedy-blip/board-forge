import { describe,it,expect } from 'vitest';
import { START_FEN,parseFen,serializeFen } from './fen.js';
import { legalMoves,playUci,perft } from './movegen.js';
import { squareToIndex,indexToSquare,squareColour } from './squares.js';
import { materialCount } from './material.js';
describe('Board Forge Phase 1 primitives',()=>{
 it('round trips the initial FEN',()=>expect(serializeFen(parseFen(START_FEN))).toBe(START_FEN));
 it('maps algebraic squares to the specified indices',()=>{expect(squareToIndex('a1')).toBe(0);expect(squareToIndex('h8')).toBe(63);expect(indexToSquare(27)).toBe('d4');});
 it('uses the standard square colours',()=>{expect(squareColour(0)).toBe('dark');expect(squareColour(7)).toBe('light');});
 it('generates 20 initial legal moves',()=>expect(legalMoves(START_FEN)).toHaveLength(20));
 it('plays e2e4 and changes the side to move',()=>expect(playUci(START_FEN,'e2e4')).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'));
 it('matches initial perft depths 1 to 3',()=>{expect(perft(START_FEN,1)).toBe(20);expect(perft(START_FEN,2)).toBe(400);expect(perft(START_FEN,3)).toBe(8902);});
 it('counts the initial material as 4000 per side',()=>expect(materialCount(parseFen(START_FEN).board)).toEqual({w:4000,b:4000}));
 it('returns specific FEN king errors',()=>expect(()=>parseFen('8/8/8/8/8/8/8/8 w - - 0 1')).toThrowError(expect.objectContaining({code:'FEN_KINGS'})));
});

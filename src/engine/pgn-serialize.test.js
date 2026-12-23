import { describe,it,expect } from 'vitest';
import { parsePgn,serializePgn } from './pgn.js';
describe('Canonical PGN export',()=>{
 it('orders the roster and round-trips the mainline',()=>{
  const parsed=parsePgn('[Black "B"]\n[Event "Study"]\n[White "W"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0');
  const output=serializePgn(parsed.games[0]);
  expect(output.indexOf('[Event')).toBeLessThan(output.indexOf('[White'));
  const roundTrip=parsePgn(output);
  expect(roundTrip.errors).toHaveLength(0);
  expect(roundTrip.games[0].plies.map(p=>p.san)).toEqual(['e4','e5','Nf3','Nc6']);
 });
 it('serializes alternatives as parenthesized legal variations',()=>{
  const parsed=parsePgn('[Event "Variation"]\n\n1. e4 e5 2. Nf3 (2. Bc4 Nc6) Nc6 *');
  const output=serializePgn(parsed.games[0]);
  expect(output).toContain('1. e4 e5 2. Nf3 (2. Bc4 Nc6) Nc6 *');
  const again=parsePgn(output);
  expect(again.errors).toHaveLength(0);
  expect(again.games[0].plies.filter(p=>p.variationOf).map(p=>p.san)).toEqual(['Bc4','Nc6']);
 });
});

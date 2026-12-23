import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { perft } from './movegen.js';
const vectors=JSON.parse(readFileSync(new URL('../../fixtures/perft-golden.json',import.meta.url),'utf8'));
describe('Published perft reference vectors',()=>{
  it('matches every published depth 1–4 count across all six positions',()=>{
    for(const position of vectors){
      for(const [depth,expected] of Object.entries(position.depths)){
        if(Number(depth)>4)continue;
        expect(perft(position.fen,Number(depth)),position.name+' depth '+depth).toBe(expected);
      }
    }
  },60000);
});

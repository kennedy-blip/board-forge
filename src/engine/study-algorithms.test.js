import { describe,it,expect } from 'vitest';
import { START_FEN } from './fen.js';
import { playUci } from './movegen.js';
import { knightDistance,createDrillSession,scoreDrill } from './drills.js';
import { buildOpeningCartulary } from './cartulary.js';
import { materialLedger } from './material.js';
describe('Study algorithms',()=>{
 it('computes exact knight graph distances',()=>{
  expect(knightDistance('a1','b3')).toBe(1);
  expect(knightDistance('a1','c2')).toBe(1);
  expect(knightDistance('a1','h8')).toBe(6);
  expect(knightDistance('a1','b2')).toBe(4);
  expect(knightDistance('a1','a2')).toBe(3);
 });
 it('generates reproducible seeded Square Vision prompts',()=>{
  expect(createDrillSession('square',{seed:42,count:8})).toEqual(createDrillSession('square',{seed:42,count:8}));
  expect(createDrillSession('knight',{seed:42,count:3}).prompts).toHaveLength(3);
  expect(scoreDrill([{mode:'square',correct:true},{mode:'square',correct:false}],1250,42)).toMatchObject({attempts:2,correct:1,accuracy:0.5,elapsedMs:1250});
 });
 it('aggregates opening outcomes only from supplied games',()=>{
  const e4=playUci(START_FEN,'e2e4'),e5=playUci(e4,'e7e5');
  const games=[
   {kind:'game',result:'1-0',plies:[{uci:'e2e4',san:'e4'},{uci:'e7e5',san:'e5'}]},
   {kind:'game',result:'0-1',plies:[{uci:'e2e4',san:'e4'},{uci:'e7e5',san:'e5'}]},
   {kind:'game',result:'*',plies:[{uci:'e2e4',san:'e4'}]}
  ];
  const report=buildOpeningCartulary(games);
  expect(report.sampleSize).toBe(3);
  const root=report.nodes.find(n=>n.sequence.join(' ')==='e4');
  const reply=report.nodes.find(n=>n.sequence.join(' ')==='e4 e5');
  expect(root).toMatchObject({games:3,whiteWins:1,blackWins:1,unknown:1});
  expect(reply).toMatchObject({games:2,whiteWins:1,blackWins:1});
  expect(e5).not.toBe(e4);
 });
 it('tracks material deltas by ply without calling them evaluation',()=>{
  const f1=playUci(START_FEN,'e2e4'),f2=playUci(f1,'d7d5'),f3=playUci(f2,'e4d5');
  const ledger=materialLedger([START_FEN,f1,f2,f3]);
  expect(ledger[0]).toMatchObject({white:4000,black:4000});
  expect(ledger[1]).toMatchObject({white:4000,black:4000,deltaWhite:0,deltaBlack:0});
  expect(ledger[3]).toMatchObject({white:4000,black:3900,deltaWhite:0,deltaBlack:-100});
 });
});

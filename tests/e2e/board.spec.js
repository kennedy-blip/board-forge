import { test,expect } from '@playwright/test';
test('user can make a legal move and save a local study',async({page})=>{
 await page.goto('/');
 const board=page.locator('canvas.board-canvas');
 await expect(board).toBeVisible();
 const box=await board.boundingBox();
 const cell=box.width/8;
 await board.click({position:{x:cell*4.5,y:cell*6.5}});
 await board.click({position:{x:cell*4.5,y:cell*4.5}});
 await expect(page.getByText('Black to move.')).toBeVisible();
 await page.getByRole('button',{name:'Save game'}).click();
 await expect(page.getByText(/Local library · 1 games?/)).toBeVisible();
});
test('PGN import reports success and opens a reviewable game',async({page})=>{
 await page.goto('/');
 await page.getByPlaceholder('Paste one or more PGN games here').fill('[Event "Browser Test"]\n[White "White"]\n[Black "Black"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 *');
 await page.getByRole('button',{name:'Lint and import valid games'}).click();
 await expect(page.getByText('1 valid game(s) imported. 0 lint finding(s) require review.')).toBeVisible();
 await page.getByRole('button',{name:'Review'}).click();
 await expect(page.getByText(/Game review/)).toBeVisible();
 await expect(page.getByText('Ply 4 / 4')).toBeVisible();
});
test('FEN validation displays the engine error code',async({page})=>{
 await page.goto('/');
 await page.getByLabel('FEN input').fill('8/8/8/8/8/8/8/8 w - - 0 1');
 await page.getByRole('button',{name:'Load position'}).click();
 await expect(page.getByText(/FEN_KINGS/)).toBeVisible();
});

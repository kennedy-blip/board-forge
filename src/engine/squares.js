export const FILES = 'abcdefgh';
export const squareToIndex = (square) => {
  if (!/^[a-h][1-8]$/.test(square)) throw Object.assign(new Error('Invalid square'), { code: 'SQUARE_INVALID' });
  return FILES.indexOf(square[0]) + (Number(square[1]) - 1) * 8;
};
export const indexToSquare = (index) => {
  if (!Number.isInteger(index) || index < 0 || index > 63) throw Object.assign(new Error('Invalid square index'), { code: 'SQUARE_INVALID' });
  return FILES[index % 8] + (Math.floor(index / 8) + 1);
};
export const squareColour = (index) => ((index % 8 + Math.floor(index / 8)) % 2 ? 'light' : 'dark');

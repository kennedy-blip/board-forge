const VALUES={p:100,n:320,b:330,r:500,q:900,k:0};
export function materialCount(board){const total={w:0,b:0};for(const p of board){if(!p)continue;total[p===p.toUpperCase()?'w':'b']+=VALUES[p.toLowerCase()];}return total;}

import sharp from 'sharp';
import fs from 'fs';
const src='../portfolio/assets/me-cut.png';
const COLS=120, ASPECT=0.5;
const {data,info}=await sharp(src).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const W=info.width,H=info.height;
let x0=W,x1=0,y0=H,y1=0;
for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(data[(y*W+x)*4+3]>128){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
const bw=x1-x0+1,bh=y1-y0+1;
const cw=bw/COLS, ch=cw/ASPECT, ROWS=Math.floor(bh/ch);
const ramp=' .,:;ilI+xXO#@';
const cells=[];
function sample(c,r){let a=0,l=0,n=0;const sx=x0+c*cw,sy=y0+r*ch;
 for(let y=Math.floor(sy);y<Math.min(H,sy+ch);y+=2)for(let x=Math.floor(sx);x<Math.min(W,sx+cw);x+=2){const i=(y*W+x)*4;a+=data[i+3]>128?1:0;l+=(0.299*data[i]+0.587*data[i+1]+0.114*data[i+2])/255;n++;}
 return {a:a/n,l:l/n};}
const grid=[];
for(let r=0;r<ROWS;r++){grid.push([]);for(let c=0;c<COLS;c++)grid[r].push(sample(c,r));}
const ls=grid.flat().filter(g=>g.a>=0.4).map(g=>g.l).sort((a,b)=>a-b);const LO=ls[Math.floor(ls.length*0.03)],HI=ls[Math.floor(ls.length*0.9)];
const rows=[];const lum=[];
for(let r=0;r<ROWS;r++){let s='',L=[];for(let c=0;c<COLS;c++){const g=grid[r][c];
 if(g.a<0.4){s+=' ';L.push(0);continue;}
 const edge=[[0,1],[0,-1],[1,0],[-1,0]].some(([dc,dr])=>{const q=grid[r+dr]?.[c+dc];return !q||q.a<0.4;});
 let v=Math.min(1,Math.max(0,(g.l-LO)/(HI-LO)));v=Math.pow(v,0.7);
 let idx=Math.round(v*(ramp.length-1));
 idx=Math.max(idx,1);
 if(edge)idx=Math.max(idx,10);
 s+=ramp[idx];L.push(Math.max(0.25,Math.min(1,v+(edge?0.5:0.1))));}
 rows.push(s);lum.push(L.map(v=>Math.round(v*9)).join(''));}
fs.writeFileSync('../portfolio/ascii.js','window.ASCII_PORTRAIT='+JSON.stringify({cols:COLS,rows:ROWS,text:rows,lum})+';');
console.log(COLS,ROWS);console.log(rows.filter((_,i)=>i%2==0).join('\n'));

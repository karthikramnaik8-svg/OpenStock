// EAN-13. The 20 prefix designates internal-use numbers for this demo.
const left=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const flip=s=>s.replace(/[01]/g,v=>v==='0'?'1':'0');
const right=left.map(flip);
const even=right.map(s=>[...s].reverse().join(''));
const parity=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
const check=s=>(10-[...s].reduce((t,v,i)=>t+Number(v)*(i%2?3:1),0)%10)%10;
export function generate(n) {
  const body='20'+String(n).padStart(10,'0');
  return body+check(body);
}
export const valid=s=>/^\d{13}$/.test(s) && check(s.slice(0,12))===Number(s[12]);
export function encode(code) {
  if(!valid(code)) throw Error('Invalid EAN-13');
  let bits='101';
  for(let i=1;i<=6;i++) bits+=(parity[code[0]][i-1]==='L'?left:even)[code[i]];
  return bits+'01010'+[...code.slice(7)].map(v=>right[v]).join('')+'101';
}
export function decode(bits) {
  if(bits.length!==95 || !bits.startsWith('101') || bits.slice(45,50)!=='01010' || !bits.endsWith('101')) return null;
  let p='', digits='';
  for(let i=3;i<45;i+=7) {
    const b=bits.slice(i,i+7);
    p+=left.includes(b)?'L':'G';
    digits+=left.includes(b)?left.indexOf(b):even.indexOf(b);
  }
  for(let i=50;i<92;i+=7) digits+=right.indexOf(bits.slice(i,i+7));
  const code=String(parity.indexOf(p))+digits;
  return valid(code)?code:null;
}
// A complete symbol contains 59 alternating runs, starting and ending in black.
export function scanRow(values) {
  let min=255,max=0;
  for(const v of values){min=Math.min(min,v);max=Math.max(max,v);}
  if(max-min<55)return null;
  const edges=[];
  let dark=false;
  for(let i=0;i<values.length;i++){
    const next=values[i]<(min+max)/2;
    if(next!==dark){edges.push(i);dark=next;}
  }
  if(dark)edges.push(values.length);
  for(let i=0;i+59<edges.length;i+=2){
    const width=(edges[i+59]-edges[i])/95;
    if(width<1 || Math.abs(edges[i+1]-edges[i]-width)>width*.65)continue;
    let bits='';
    for(let k=0;k<95;k++)bits+=values[Math.floor(edges[i]+(k+.5)*width)]<(min+max)/2?'1':'0';
    const code=decode(bits)||decode([...bits].reverse().join(''));
    if(code)return code;
  }
  return null;
}
export function svg(code) {
  const path=[...encode(code)].map((v,i)=>v==='1'?'M'+(i+12)+' 0v48':'').join('');
  return '<svg aria-label="'+code+'" role="img" viewBox="0 0 119 48" preserveAspectRatio="none" shape-rendering="crispEdges"><rect width="119" height="48" fill="white"/><path stroke="black" d="'+path+'"/></svg>';
}

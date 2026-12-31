// Test layout using actual app pages in same-origin viewports on a temporary server.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const browser=process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const pages=['dashboard','inventory','batches','movements','corrections','pos','sales','labels'];
const markup='<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe{border:0;display:block}</style>'+
  '<output></output><iframe title="OpenStock test"></iframe><script type="module" src="/check.js"></script>';
const checks=`
import {workflows} from './tests/workflows.js';
const frame=document.querySelector('iframe');
const out=document.querySelector('output');
let count=0;
const results=[];
for(const width of [390,1366]){
  frame.width=width;
  frame.height=width===390?844:950;
  for(const page of ${JSON.stringify(pages)}) {
    const loaded=new Promise(resolve=>frame.onload=resolve);
    frame.src='/index.html?case='+width+page+'#'+page;
    await loaded;
    const doc=frame.contentDocument;
    if(!doc.querySelector('.card')||!doc.title.endsWith('OpenStock')||!doc.querySelector('nav [aria-current]')?.href.endsWith('#'+page))results.push('missing '+page);
    if(doc.documentElement.scrollWidth>doc.documentElement.clientWidth+1)results.push('overflow '+page+' '+width);
    count++;
  }
}
try{await workflows(frame);}catch(e){results.push(e.message);}
out.textContent=results.length?results.join(', '):'pass '+count;
`;
const server=createServer(async(req,res)=>{
  if(req.url==='/')return res.end(markup);
  if(req.url==='/phone')return res.end('<style>*{border:0;margin:0}</style><iframe src="/index.html" width="390" height="844"></iframe>');
  const path=req.url.split('?')[0];
  const type=path.endsWith('js')?'text/javascript':path.endsWith('css')?'text/css':'text/html';
  res.setHeader('Content-Type',type+'; charset=utf-8');
  if(path==='/check.js')return res.end(checks);
  if(!/^\/(index\.html|tests\/workflows\.js|css\/app\.css|js\/[a-z-]+\.js)$/.test(path))return res.writeHead(404).end();
  try{res.end(await readFile(new URL('..'+path,import.meta.url)));}catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
  const url='http://127.0.0.1:'+server.address().port+'/';
  const run=async(...args)=>promisify(execFile)(browser,['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check','--virtual-time-budget=10000',...args],{windowsHide:true,timeout:55000,maxBuffer:2e6});
  const {stdout}=await run('--dump-dom',url);
  const status=stdout.match(/<output>([^<]*)<\/output>/)?.[1];
  console.log(status==='pass 16'?'Passed 16 layouts and the complete inventory, sale, correction, barcode and reload workflow.':status||'No layout report');
  assert.equal(status,'pass 16');
  if(process.argv.includes('--preview')){
    const output=join(tmpdir(),'openstock-preview-'+process.pid+'.png');
    await run('--screenshot='+output,'--window-size=1366,945',url+'index.html');
    console.log(output);
    const mobile=output.replace('.png','-mobile.png');
    await run('--screenshot='+mobile,'--window-size=500,880',url+'phone');
    console.log(mobile);
  }
} finally {server.close();}

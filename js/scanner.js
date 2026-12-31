import {scanRow,valid} from './barcode.js';
import {btn} from './ui.js';

export function scanner() {
  return '<div class="scanner stack"><div class="flex-end"><label>Scan or enter a barcode<input name="scanCode" inputmode="numeric" autocomplete="off" placeholder="13 digits"></label>'+btn('useCode','Use code','','primary')+'</div>'+
    btn('camera','Start camera','scan')+'<video muted playsinline hidden></video><small>Hold the bars vertically and fill the frame. USB readers can also type into the barcode field.</small>'+
    '<label>Scan a barcode image<input type="file" name="photo" accept="image/*"></label><span class="feedback" role="status"></span></div>';
}
let stream,cycle=0;
export function stop() {
  cycle++;
  stream?.getTracks().forEach(t=>t.stop());
  stream=null;
}
async function detect(source) {
  if('BarcodeDetector' in window){
    try {
      const reader=new BarcodeDetector({formats:['ean_13']});
      const result=(await reader.detect(source)).find(v=>valid(v.rawValue));
      if(result)return result.rawValue;
    }catch{ /* Fall through to the local scanline reader. */ }
  }
  const canvas=document.createElement('canvas');
  const width=source.videoWidth||source.width,height=source.videoHeight||source.height;
  if(!width||!height)return;
  canvas.width=Math.min(width,1600);
  canvas.height=Math.min(900,Math.max(1,Math.round(canvas.width*height/width)));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  for(const y of [.5,.45,.55,.4,.6,.35,.65,.3,.2,.7]){
    const data=ctx.getImageData(0,Math.floor(y*canvas.height),canvas.width,1).data;
    const values=new Uint8Array(canvas.width);
    for(let i=0;i<values.length;i++)values[i]=(data[i*4]+data[i*4+1]+data[i*4+2])/3;
    const result=scanRow(values);
    if(result)return result;
  }
}
export async function start(root,accept,file) {
  stop();
  const current=cycle;
  const message=root.querySelector('.feedback');
  const video=root.querySelector('video');
  video.hidden=true;
  message.textContent='Reading barcode…';
  if(file) {
    const image=await createImageBitmap(file);
    const code=await detect(image).finally(()=>image.close());
    if(current!==cycle)return;
    if(code)accept(code);
    else message.textContent='No EAN-13 found. Try a sharper, straight-on image.';
    return;
  }
  const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
  if(current!==cycle){media.getTracks().forEach(t=>t.stop());return;}
  stream=media;
  video.srcObject=media;
  video.hidden=false;
  await video.play();
  async function frame() {
    if(current!==cycle)return;
    try {
      const code=await detect(video);
      if(current!==cycle)return;
      if(code){stop();video.hidden=true;message.textContent='';accept(code);}
      else setTimeout(frame,260);
    } catch {stop();message.textContent='Camera stopped. Try a photo or manual entry.';}
  }
  frame();
}

import {scanRow} from '../js/barcode.js';
import {localDay,shift} from '../js/inventory.js';
// Exercise the demo in a fresh throwaway test origin, separate from the user's store.
export async function workflows(frame) {
  const doc=frame.contentDocument;
  const w=frame.contentWindow;
  const one=s=>doc.querySelector(s);
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const click=s=>{check(one(s),s+' missing');one(s).click();};
  const act=k=>click('[data-act="'+k+'"]');
  const go=k=>click('nav a[href="#'+k+'"]');
  const fill=(name,value)=>{one('dialog [name="'+name+'"]').value=value;};
  const db=()=>JSON.parse(w.localStorage.getItem('openstock.inventory.v1'));
  const changed=async fn=>{
    const n=db().revision;
    fn();
    for(let i=0;i<100;i++){
      if(db().revision===n+1)return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('No revision · '+(one('.error')?.textContent||one('#notice').textContent||'validation failed'));
  };
  const submit=()=>changed(()=>one('dialog form').requestSubmit());
  go('inventory');
  act('new');
  fill('name','Test ceramic bowl');fill('category','Home');fill('sku','QA-1');fill('variant','Blue');fill('price','25.50');
  const code=one('[name=barcode]').value;
  await submit();
  const item=db().items.at(-1);
  check(item.price===2550 && item.sku==='QA-1','create variant');
  click('dialog [data-act="receive"]');
  fill('number','QA01');fill('qty','4');
  await submit();
  check(db().lots.at(-1).qty===4,'receive stock');
  go('pos');act('scan');fill('scanCode',code);act('useCode');
  check(one('[data-units]')?.value==='1','scan into basket');
  await changed(()=>act('checkout'));
  check(one('.receipt') && db().sales[0].total===2550 && db().lots.at(-1).qty===3,'receipt and deduction');
  act('close');
  act('role');click('[data-act="switch"][data-id="1"]');
  go('inventory');check(!one('[data-act="new"]'),'role restrictions');
  go('batches');act('correct');fill('counted',2);fill('reason','Review test');
  await submit();
  check(db().requests[0].status==='Pending' && db().lots.at(-1).qty===3,'request');
  act('role');click('[data-act="switch"][data-id="0"]');
  go('corrections');act('approve');
  for(let i=0;i<100&&db().requests[0].status==='Pending';i++)await new Promise(resolve=>setTimeout(resolve,20));
  check(db().lots.at(-1).qty===2,'approval');
  const today=localDay();
  go('inventory');
  for(const [number,qty,expiry] of [['QA02',2,shift(today,7)],['QA03',1,today]]){
    click('[data-act="receive"][data-id="'+item.id+'"]');
    fill('number',number);fill('qty',qty);fill('expiry',expiry);
    await submit();
  }
  go('pos');
  const choose=id=>'.good[data-id="'+id+'"]';
  const setUnits=qty=>{
    const input=one('[data-units]');
    input.value=qty;
    input.dispatchEvent(new w.Event('change',{bubbles:true}));
  };
  const balances=()=>db().lots.filter(l=>l.item===item.id).map(l=>l.qty).join();
  click(choose(item.id));
  setUnits(4);
  check(balances()==='2,2,1','basket must not deduct stock');
  await changed(()=>act('checkout'));
  const sold=db(),bill=sold.sales[0];
  check(one('.receipt')?.textContent.includes('QA03 × 1, QA02 × 2, QA01 × 1') && bill.total===10200,'receipt allocation');
  check(balances()==='1,0,0','batch deduction');
  const moves=sold.movements.filter(m=>m.reason===bill.number);
  check(moves.length===3 && bill.lines[0].batches.every(b=>moves.some(m=>
    m.lot===b.id && m.delta===-b.qty && m.balance===sold.lots.find(l=>l.id===b.id).qty)),'sale movements');
  act('close');
  const expired=sold.lots.find(l=>l.qty && l.expiry && l.expiry<today);
  check(expired,'missing expired batch');
  click(choose(expired.item));
  setUnits(one('[data-units]').max);
  await changed(()=>act('checkout'));
  check(db().lots.find(l=>l.id===expired.id).qty===expired.qty && one(choose(expired.item)).disabled,'expired stock unavailable');
  act('close');
  act('scan');fill('scanCode',sold.items.find(i=>i.id===expired.item).barcode);act('useCode');
  check(one('dialog .error')?.textContent.includes('Available stock: 0') && !one('[data-units]'),'expired scan blocked');
  act('close');
  go('labels');
  check(one('.label svg') && one('.label').textContent.includes(db().items[0].barcode),'barcode preview');
  const art=one('.label svg').cloneNode(true);
  art.setAttribute('width','476');
  art.setAttribute('height','192');
  const img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(art));
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=476;
  const context=canvas.getContext('2d');
  context.drawImage(img,0,0);
  const mono=context.getImageData(0,60,476,1).data.filter((_,i)=>i%4===0);
  check(scanRow(mono)===db().items[0].barcode,'rendered barcode round trip');
  const saved=db().revision;
  const loaded=new Promise(resolve=>frame.onload=resolve);
  frame.src='/index.html?reload#inventory';
  await loaded;
  check(frame.contentDocument.body.textContent.includes('Test ceramic bowl') && db().revision===saved,'reload persistence');
}

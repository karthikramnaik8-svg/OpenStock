import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,empty,catalog,totals,amount,shift,sum} from '../js/inventory.js';
import {valid,generate,encode,decode,scanRow} from '../js/barcode.js';
import {sample} from '../js/sample.js';
import {page,receipt,label} from '../js/views.js';
import {dashboard} from '../js/dashboard.js';
import {KEY,commit} from '../js/storage.js';

const day='2026-05-12';
const run=(db,c,role='Owner',date=day)=>apply(db,c,role,+new Date(date+'T12:00:00'));
const sampleItem={type:'item',sku:'TST',name:'Tea',category:'Drinks',variant:'Small',min:2,price:1234};
const initial=run(empty(),sampleItem);
const item=initial.items[0].id;
const lot=(db,number,qty,expiry='')=>run(db,{type:'receive',number,qty,item,expiry},'Employee');
const stock=lot(initial,'a',5);
const sale=(qty,lines=[])=>({type:'sell',method:'Cash',lines:[{item,qty},...lines]});
const count={type:'correct',lot:stock.lots[0].id,counted:3,reason:'Shelf audit'};
const request=run(stock,count,'Employee');
const review={type:'review',id:request.requests[0].id,approve:true};

test('money stays in exact minor units',()=>{
  assert.equal(amount('10.09'),1009);
  assert.equal(amount('0.1')+amount('0.2'),30);
  for(const n of ['-1','Infinity','12.345','1e6',''])assert.throws(()=>amount(n));
});
test('SKU, barcode and product variants are unique',()=>{
  const product=initial.products[0].id;
  const extra={...sampleItem,product,sku:'NEXT',variant:'Large'};
  const db=run(initial,extra);
  assert.equal(db.items.length,2);
  assert.equal(db.products.length,1);
  for(const fields of [{sku:'tst'},{barcode:initial.items[0].barcode},{variant:'small'},{price:0},{min:-1},{barcode:'123'}])
    assert.throws(()=>run(initial,{...extra,...fields}));
});
test('a receipt needs whole units, a real date and a unique batch',()=>{
  for(const qty of [0,-1,2.5,Infinity,NaN])assert.throws(()=>lot(initial,'a',qty));
  assert.throws(()=>lot(stock,'A',2));
  assert.throws(()=>lot(stock,'B',1,'2026-02-30'));
  assert.throws(()=>lot(stock,'B',1,'2026-05-11'));
});
test('earliest expiry first, FIFO ties and undated stock last',()=>{
  let db=lot(stock,'b',2,shift(day,2));
  db=lot(db,'c',3,day);
  db=lot(db,'d',2,day);
  db=run(db,sale(8));
  assert.deepEqual(db.sales[0].lines[0].batches.map(b=>[b.number,b.qty]),[['C',3],['D',2],['B',2],['A',1]]);
  assert.equal(db.lots[0].qty,4);
  assert.equal(db.sales[0].total,8*1234);
});
test('expiry is inclusive and the next day excludes units from sales and value',()=>{
  const db=lot(initial,'B',3,day),tomorrow=shift(day,1);
  assert.equal(totals(db,day).expiring.length,1);
  assert.equal(totals(db,tomorrow).value,0);
  assert.equal(totals(db,tomorrow).expired.length,1);
  assert.equal(totals(db,tomorrow).alerts[0].status,'Out of stock');
  assert.throws(()=>run(db,sale(1),'Employee',tomorrow));
  assert.equal(db.lots[0].qty,3);
});
test('inclusive low stock and 30 day alert boundaries',()=>{
  const db=lot(lot(initial,'a',1,shift(day,30)),'b',1,shift(day,31));
  const t=totals(db,day);
  assert.equal(t.expiring.length,1);
  assert.equal(t.alerts[0].status,'Low stock');
  assert.equal(t.value,2468);
});
test('multi-item failures roll back every deduction and movement',()=>{
  const db=run(stock,{...sampleItem,name:'Milk',sku:'OTHER'});
  const before=structuredClone(db);
  assert.throws(()=>run(db,sale(2,[{item:db.items[1].id,qty:1}])),/Insufficient/);
  assert.deepEqual(db,before);
});
test('consolidated basket quantities cannot oversell',()=>{
  assert.throws(()=>run(stock,sale(3,[{item,qty:3}])));
  assert.throws(()=>run(stock,sale(0)));
  assert.throws(()=>run(stock,{...sale(1),method:'Unknown'}));
  const db=run(stock,sale(3,[{item,qty:2}]),'Employee');
  assert.equal(db.sales[0].lines.length,1);
  assert.equal(totals(db,day).stock,0);
  assert.equal(totals(db,day).sales,6170);
});
test('price and name edits leave old bills intact',()=>{
  const sold=run(stock,sale(1));
  const db=run(sold,{...sampleItem,id:item,name:'Revised',price:4000,barcode:sold.items[0].barcode});
  assert.equal(db.sales[0].lines[0].name,'Tea');
  assert.equal(db.sales[0].total,1234);
  assert.equal(catalog(db,day)[0].price,4000);
});
test('employee permissions and owner approval exactly once',()=>{
  assert.equal(request.lots[0].qty,5);
  assert.throws(()=>run(request,review,'Employee'));
  assert.throws(()=>run(request,sampleItem,'Employee'),/owner/);
  assert.throws(()=>run(request,count,'Employee'));
  const db=run(request,review);
  assert.equal(db.lots[0].qty,3);
  assert.equal(db.movements[0].delta,-2);
  assert.throws(()=>run(db,review));
});
test('a sale makes a pending count stale, rejection leaves stock unchanged',()=>{
  const db=run(request,sale(1));
  assert.throws(()=>run(db,review),/recount/);
  const rejected=run(db,{...review,approve:false});
  assert.equal(rejected.lots[0].qty,4);
  assert.equal(rejected.requests[0].status,'Rejected');
});
test('owner corrections are immediate and cannot be negative',()=>{
  assert.equal(run(stock,count).lots[0].qty,3);
  for(const counted of [-1,1.1,5])assert.throws(()=>run(stock,{...count,counted}));
});
test('EAN-13 reference checksum and all ten first-digit parity patterns',()=>{
  assert.ok(valid('4006381333931'));
  assert.ok(!valid('4006381333932'));
  for(let n=0;n<=9;n++){
    const code=String(n)+'0'.repeat(11)+(10-n)%10;
    assert.equal(decode(encode(code)),code);
  }
});
test('barcodes round trip through simulated scan lines in both directions',()=>{
  for(const i of [1,52,8119,999999]){
    const code=generate(i);
    const pixels=[...'00000000000'+encode(code)+'00000000000'].flatMap(n=>Array(4).fill(n==='1'?12:242));
    assert.equal(scanRow(pixels),code);
    assert.equal(scanRow(pixels.reverse()),code);
    assert.equal(scanRow(Array(500).fill(250)),null);
  }
});
test('stale storage revisions and failed writes preserve the current snapshot',async()=>{
  const stored=JSON.stringify(stock);
  globalThis.localStorage={getItem:key=>{assert.equal(key,KEY);return stored;},setItem:()=>{throw Error('full');}};
  try{
    await assert.rejects(commit(initial,sale(1),'Owner'),/another tab/);
    await assert.rejects(commit(stock,sale(1),'Owner'),/full/);
    assert.equal(JSON.stringify(stock),stored);
  }finally{delete globalThis.localStorage;}
});
const demo=sample(day);
test('expired demo stock cannot cover a shortage or be deducted at checkout',()=>{
  const {expired,rows}=totals(demo,day);
  assert.equal(expired.length,1);
  const [past]=expired;
  const variant=rows.find(r=>r.id===past.item);
  assert.equal(past.qty,3);
  assert.equal(variant.qty,40);
  const checkout=qty=>run(demo,{type:'sell',method:'Cash',lines:[{item:past.item,qty}]},'Employee');
  const before=structuredClone(demo);
  assert.throws(()=>checkout(variant.qty+1),/Insufficient/);
  assert.deepEqual(demo,before);
  const sold=checkout(variant.qty);
  assert.deepEqual(sold.lots.find(l=>l.id===past.id),past);
  assert.equal(catalog(sold,day).find(r=>r.id===past.item).qty,0);
  assert.ok(sold.sales[0].lines[0].batches.every(b=>b.id!==past.id));
  assert.ok(!sold.movements.some(m=>m.reason===sold.sales[0].number && m.lot===past.id));
});
test('fictional sales and movements reconcile for every batch',()=>{
  assert.equal(demo.items.length,20);
  assert.equal(demo.sales.length,112);
  for(const lot of demo.lots){
    const deltas=demo.movements.filter(m=>m.lot===lot.id);
    assert.equal(sum(deltas,m=>m.delta),lot.qty);
    assert.equal(deltas[0].balance,lot.qty);
  }
  assert.equal(sum(demo.sales,s=>sum(s.lines,l=>l.qty)),-sum(demo.movements.filter(m=>m.reason.startsWith('OS-')),m=>m.delta));
});
test('every screen renders for each role and product text is escaped',()=>{
  const db=structuredClone(demo);
  db.products[0].name='<script>test</script>';
  const t=totals(db,day);
  const pages=[dashboard(db,t,day,7,''),receipt(db.sales[0]),label(t.rows[0])];
  for(const role of ['Employee','Owner'])for(const view of ['inventory','movements','batches','corrections','sales','pos','labels']){
    pages.push(page({db,t,day,role,view,q:'',filter:'',basket:[{item:t.rows[0].id,qty:1}],labelId:t.rows[0].id,payment:'Cash',copies:12}));
  }
  for(const html of pages){
    assert.ok(html.length>80);
    assert.doesNotMatch(html,/<script>|undefined|NaN/);
  }
});

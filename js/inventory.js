import { generate, valid } from './barcode.js';

export function localDay(date = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return [date.getFullYear(), pad(date.getMonth()+1), pad(date.getDate())].join('-');
}
export function shift(day, count) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate()+count);
  return localDay(d);
}
export function empty() {
  return { revision:0, serial:0, products:[], items:[], lots:[], movements:[], sales:[], requests:[] };
}
function requireRule(ok, message) { if (!ok) throw new Error(message); }
function text(value, label) {
  const s = String(value ?? '').trim();
  requireRule(s && s.length <= 80, label + ' must have 1–80 characters.');
  return s;
}
function whole(n, min=0, max=999999) {
  requireRule(Number.isSafeInteger(n) && n>=min && n<=max, 'Enter a whole number from '+min+' to '+max+'.');
  return n;
}
export function amount(value) {
  const s=String(value).trim();
  requireRule(/^\d{1,7}(\.\d{1,2})?$/.test(s),'Enter a price with up to two decimals.');
  return Math.round(Number(s)*100);
}
export function find(rows,id) {
  const row=rows.find(r=>r.id===id);
  requireRule(row,'Record unavailable. Refresh and try again.');
  return row;
}
export const expired = (lot,day) => !!lot.expiry && lot.expiry < day;
export const due = (lot,day) => lot.qty>0 && lot.expiry && !expired(lot,day) && lot.expiry<=shift(day,30);
export function eligible(db,id,day) {
  return db.lots.filter(l=>l.item===id && l.qty>0 && !expired(l,day))
    .sort((a,b)=>(a.expiry||'~') < (b.expiry||'~') ? -1 :
      (a.expiry||'~') > (b.expiry||'~') ? 1 : a.id-b.id);
}
export const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
export function catalog(db,day) {
  return db.items.map(item=>{
    const product=find(db.products,item.product);
    const qty=sum(eligible(db,item.id,day),l=>l.qty);
    return {...item, name:product.name, category:product.category, qty,
      status:qty===0?'Out of stock':qty<=item.min?'Low stock':'In stock'};
  });
}
export function totals(db, day) {
  const rows=catalog(db,day);
  const today=db.sales.filter(s=>s.day===day);
  return {rows, stock:sum(rows,r=>r.qty), value:sum(rows,r=>r.qty*r.price),
    sales:sum(today,s=>s.total), count:today.length,
    alerts:rows.filter(r=>r.qty<=r.min).sort((a,b)=>a.qty-b.qty),
    expiring:db.lots.filter(l=>due(l,day)), expired:db.lots.filter(l=>l.qty && expired(l,day))};
}
function move(db,lot,delta,reason,actor,time) {
  whole(lot.qty+delta);
  lot.qty+=delta;
  lot.version++;
  db.movements.unshift({id:++db.serial, lot:lot.id, item:lot.item, delta, balance:lot.qty, reason, actor, time});
}
function productInfo(db,input,existing) {
  const name=text(input.name,'Product name');
  const category=text(input.category,'Category');
  requireRule(!db.products.some(p=>p!==existing && p.name.toLowerCase()===name.toLowerCase()),
    'Product already exists. Add a variant to that product.');
  return {name,category};
}
function saveItem(db,c) {
  const previous=c.id?find(db.items,c.id):null;
  let product;
  if (previous) {
    product=find(db.products,previous.product);
    Object.assign(product,productInfo(db,c,product));
  } else if(c.product) product=find(db.products,c.product);
  else {
    product={id:++db.serial,...productInfo(db,c)};
    db.products.push(product);
  }
  const id=previous?.id ?? ++db.serial;
  const sku=text(c.sku,'SKU').toUpperCase();
  const variant=text(c.variant,'Variant');
  const barcode=text(c.barcode||nextCode(db),'Barcode');
  requireRule(valid(barcode),'Use a valid 13-digit EAN barcode or generate one.');
  requireRule(sku!==barcode,'Choose a SKU different from the barcode.');
  for (const item of db.items) {
    if (item===previous) continue;
    requireRule(![sku,barcode].some(s=>s===item.sku||s===item.barcode),'SKU or barcode already in use.');
    requireRule(item.product!==product.id || item.variant.toLowerCase()!==variant.toLowerCase(),'Variant already exists.');
  }
  const row={id,product:product.id,sku,barcode,variant,price:whole(c.price,1,999999999),min:whole(c.min)};
  if(previous) Object.assign(previous,row);
  else db.items.push(row);
}
export function nextCode(db) {
  let n=db.serial+1;
  while(db.items.some(x=>x.barcode===generate(n)||x.sku===generate(n))) n++;
  return generate(n);
}
function receive(db,c,actor,time,day) {
  const item=find(db.items,c.item);
  const number=text(c.number,'Batch number').toUpperCase();
  requireRule(!db.lots.some(l=>l.number===number && l.item===item.id),'This variant already has that batch. Use a unique receipt suffix.');
  const expiry=c.expiry||'';
  if (expiry) requireRule(/^\d{4}-\d\d-\d\d$/.test(expiry) && shift(expiry,0)===expiry && expiry>=day,'Expiry must be today or later.');
  const lot={id:++db.serial, item:item.id,number,expiry,received:day,qty:0,version:0};
  db.lots.push(lot);
  move(db,lot,whole(c.qty,1),'Stock received',actor,time);
}
function sell(db,c,actor,time,day) {
  requireRule(['Cash','Card','UPI'].includes(c.method),'Choose a payment method.');
  requireRule(c.lines?.length>0,'Your basket is empty.');
  const quantities=new Map();
  for(const line of c.lines) quantities.set(line.item,whole((quantities.get(line.item)||0)+whole(line.qty,1),1));
  const number='OS-'+String(1001+db.sales.length);
  const lines=[];
  for (const [id,qty] of quantities) {
    const item=find(db.items,id);
    const name=find(db.products,item.product).name;
    let remaining=qty;
    const batches=[];
    for (const lot of eligible(db,id,day)) {
      const take=Math.min(remaining,lot.qty);
      move(db,lot,-take,number,actor,time);
      batches.push({id:lot.id,number:lot.number,qty:take});
      remaining-=take;
      if (!remaining) break;
    }
    requireRule(!remaining,'Insufficient available stock for '+name+' · '+item.variant+'.');
    lines.push({item:id,name,variant:item.variant,sku:item.sku,price:item.price,qty,batches});
  }
  const total=sum(lines,l=>l.price*l.qty);
  requireRule(Number.isSafeInteger(total),'This sale exceeds the billing limit.');
  db.sales.unshift({id:++db.serial,number,lines,total,actor,time,day,method:c.method});
}
function correct(db,c,actor,time) {
  const lot=find(db.lots,c.lot);
  const counted=whole(c.counted);
  const reason=text(c.reason,'Reason');
  requireRule(counted!==lot.qty,'The count has not changed.');
  requireRule(!db.requests.some(r=>r.lot===lot.id && r.status==='Pending'),'Review the existing request first.');
  const request={id:++db.serial,lot:lot.id,before:lot.qty,version:lot.version,counted,reason,actor,time,status:'Pending'};
  db.requests.unshift(request);
  if(actor==='Owner') review(db,{id:request.id,approve:true},actor,time);
}
function review(db,c,actor,time) {
  const r=find(db.requests,c.id);
  requireRule(r.status==='Pending','Already reviewed.');
  const lot=find(db.lots,r.lot);
  if(c.approve) {
    requireRule(r.version===lot.version,'Stock changed since this count. Reject the request and recount.');
    move(db,lot,r.counted-lot.qty,'Correction · '+r.reason,actor,time);
  }
  r.status=c.approve?'Approved':'Rejected';
  r.reviewed=time;
}

// All writes target a private copy. Failed commands cannot partially deduct stock.
export function apply(db,c,actor='Owner',time=Date.now()) {
  requireRule(['Owner','Employee'].includes(actor),'Choose a demo role.');
  requireRule(actor==='Owner'||['receive','sell','correct'].includes(c.type),'Switch to the owner demo role for this action.');
  const draft=structuredClone(db);
  const day=localDay(new Date(time));
  switch (c.type) {
    case 'item': saveItem(draft,c); break;
    case 'receive': receive(draft,c,actor,time,day); break;
    case 'sell': sell(draft,c,actor,time,day); break;
    case 'correct': correct(draft,c,actor,time); break;
    case 'review': review(draft,c,actor,time); break;
    default: throw new Error('Unknown inventory action.');
  }
  draft.revision++;
  return draft;
}

import {sum,find,expired,due,nextCode} from './inventory.js';
import {svg} from './barcode.js';
import {esc,fmt,money,date,stamp,icon,btn,tool,badge,table,select,field,group,product,itemLabel,heading,empty,search,matches} from './ui.js';

const receive=btn('receive','Receive stock','receive');
const scan=btn('scan','Scan','scan');
const list=(items)=>items.map(v=>[v,v]);
export const rowOptions=rows=>rows.map(r=>[r.id,r.sku+' · '+r.name+' · '+r.variant]);
export const lotState=(l,day)=>l.qty===0?'Depleted':expired(l,day)?'Expired':due(l,day)?'Expiring soon':'Available';
const box=(bar,content)=>'<section class="card"><div class="bar">'+bar+'</div>'+content+'</section>';
const countAttrs='type="number" required max="999999" min="0" step="1"';
const qtyField=(val=1)=>field('Quantity','qty',val,countAttrs.replace('min="0"','min="1"'));

export function page(ctx) {
  const {db,t,day,role,view,q,filter,basket,payment,labelId,copies}=ctx;
  const owner=role==='Owner';
  const row=id=>find(t.rows,id);
  const rows=t.rows.filter(r=>matches(r,q));
  const lotItem=id=>row(find(db.lots,id).item);
  const filtered=rows.filter(r=>!filter||(filter==='Alerts'?r.qty<=r.min:r.status===filter));
  switch(view){
  case 'inventory':
    return heading('Inventory',db.products.length+' products · '+t.rows.length+' variants',receive+(owner?btn('new','Add product','plus','primary'):''))+
      box(search('Search products, SKUs or barcodes',q)+select('filter',[['','All statuses'],...list(['In stock','Low stock','Out of stock','Alerts'])],filter)+scan,
      table(['Product / Variant','SKU','Category','Price','Available','Status','Actions'],filtered.map(r=>[
        btn('details',product(r),'','plain',r.id),esc(r.sku),esc(r.category),money(r.price),'<strong>'+fmt(r.qty)+'</strong>',badge(r.status),
        '<div class="tools">'+tool('receive','Receive stock','receive',r.id)+tool('label','Print labels','labels',r.id)+(owner?tool('edit','Edit product','edit',r.id)+tool('variant','Add variant','plus',r.id):'')+'</div>'])));
  case 'batches':{
    const lots=db.lots.slice().reverse().filter(l=>(!filter||filter===lotState(l,day))&&(matches(row(l.item),q)||l.number.toLowerCase().includes(q.toLowerCase())));
    return heading('Batches & expiry',t.expiring.length+' expiring within 30 days · '+t.expired.length+' expired',receive)+
      box(search('Search batch or product',q)+select('filter',[['','All batches'],...list(['Available','Expiring soon','Expired','Depleted'])],filter),
      table(['Product / Variant','Batch','Received','Expiry','On hand','Status',''],lots.map(l=>[product(row(l.item)),esc(l.number),date(l.received),date(l.expiry),fmt(l.qty),badge(lotState(l,day),due(l,day)?'gold':lotState(l,day)==='Available'?'green':''),btn('correct','Correct','','text',l.id)])));
  }
  case 'movements':
    return heading('Stock movements','Every receipt, sale and stock correction',receive)+box(search('Search batch, bill or product',q)+select('filter',[['','All movements'],...list(['Received','Sale','Correction'])],filter),
      table(['Date & time','Product','Batch','Reason','Change','Batch balance','Role'],db.movements.filter(m=>{
        const l=find(db.lots,m.lot);
        const type=m.reason.startsWith('OS-')?'Sale':m.reason.startsWith('Correction')?'Correction':'Received';
        return (!filter||filter===type)&&(matches(row(m.item),q)||(l.number+' '+m.reason).toLowerCase().includes(q.toLowerCase()));
      }).map(m=>[stamp(m.time),product(row(m.item)),esc(find(db.lots,m.lot).number),esc(m.reason),badge((m.delta>0?'+':'')+m.delta,m.delta>0?'green':'red'),fmt(m.balance),m.actor])));
  case 'corrections':
    return heading('Stock corrections',owner?'Review employee counts or record an owner adjustment.':'Your count changes stock after owner approval.',btn('correct',owner?'Adjust stock':'Request correction','plus','primary'))+
      box(select('filter',[['','All requests'],...list(['Pending','Approved','Rejected'])],filter),
      table(['Product / Batch','Requested','Count','Reason','Status','Review'],db.requests.filter(r=>!filter||filter===r.status).map(r=>[
        itemLabel(lotItem(r.lot))+'<small>'+esc(find(db.lots,r.lot).number)+'</small>',r.actor+'<small>'+stamp(r.time)+'</small>',r.before+' → '+r.counted,'<span class="wrap">'+esc(r.reason)+'</span>',badge(r.status),
        r.status==='Pending'&&owner?'<div class="tools">'+btn('approve','Approve','','primary tiny',r.id)+btn('reject','Reject','','tiny',r.id)+'</div>':r.reviewed?stamp(r.reviewed):'Awaiting owner'
      ]),'No requests here yet.'));
  case 'sales':{
    const sales=db.sales.filter(s=>(!filter||s.method===filter)&&(s.number+' '+s.lines.map(l=>l.sku+' '+l.name+' '+l.variant).join(' ')).toLowerCase().includes(q.toLowerCase()));
    return heading('Sales history',sales.length+' bills · '+money(sum(sales,s=>s.total))+' in sales',btn('sale','New sale','plus','primary'))+
      box(search('Search bill, SKU or product',q)+select('filter',[['','All payments'],...list(['Cash','Card','UPI'])],filter),
        table(['Bill','Date & time','Recorded by','Payment','Units','Total',''],sales.map(s=>[btn('bill',s.number,'','text',s.id),date(s.time)+' · '+stamp(s.time).split(' · ')[1],s.actor,s.method,sum(s.lines,l=>l.qty),'<strong>'+money(s.total)+'</strong>',tool('bill','View bill','sales',s.id)])));
  }
  case 'labels':{
    const r=row(labelId);
    return heading('Barcode labels','EAN-13 · 62 × 35 mm labels on A4 paper',btn('printLabels','Print labels','print','primary'))+
      '<section class="card layout"><div class="stack">'+group('Product variant',select('labelId',rowOptions(t.rows),r.id))+field('Copies (1–120)','copies',copies,'type="number" min="1" max="120" required')+
      '<p>Use 100% scale and disable page headers and footers. Generated numbers are for internal use.</p></div><div class="preview">'+label(r)+'</div></section>';
  }
  case 'pos':{
    const visible=rows.filter(r=>!filter||r.category===filter);
    const entries=basket.map(b=>({...row(b.item),units:b.qty}));
    return heading('Point of sale','Billing demo · Payment methods are recorded locally.',scan)+
      '<div class="pos"><section><div class="bar">'+search('Search or scan and press Enter',q)+select('filter',[['','All categories'],...list([...new Set(t.rows.map(r=>r.category))])],filter)+'</div><div class="goods">'+
      (visible.map(r=>btn('add',product(r)+'<div class="spread"><strong>'+money(r.price)+'</strong>'+badge(r.qty?r.qty+' left':r.status,r.qty<=r.min?'gold':'')+'</div>','','good',r.id,r.qty?'':'disabled')).join('')||empty('No matching products'))+
      '</div></section><section class="card basket"><div class="cap"><h2>Current sale</h2>'+btn('clear','Clear','','text')+'</div>'+
      (entries.map(r=>'<div class="line"><div class="spread"><strong>'+itemLabel(r)+'</strong>'+tool('drop','Remove','trash',r.id)+'</div><div class="spread"><div class="tools">'+tool('less','Decrease quantity','minus',r.id)+
      '<input aria-label="Sale quantity" data-units="'+r.id+'" type="number" min="1" max="'+r.qty+'" value="'+r.units+'">'+tool('add','Increase quantity','plus',r.id)+'</div>'+money(r.units*r.price)+'</div></div>').join('')||empty('Select a variant to begin.'))+
      '<div class="stack">'+group('Payment method',select('payment',list(['Cash','Card','UPI']),payment))+'<h2 class="spread">Total <span>'+money(sum(entries,r=>r.price*r.units))+'</span></h2>'+
      btn('checkout','Complete sale','check','primary','',entries.length?'':'disabled')+'</div></section></div>';
  }
  }
}
export function label(r) {
  return '<div class="label"><strong>'+itemLabel(r)+'</strong>'+svg(r.barcode)+'<div>'+r.barcode+'</div><b>OpenStock · '+money(r.price)+'</b></div>';
}
export function receipt(s) {
  return '<div class="receipt"><h2>OpenStock · '+s.number+'</h2><p>'+new Date(s.time).toLocaleString('en-GB')+' · '+s.actor+'</p>'+
    s.lines.map(l=>'<div class="line"><strong>'+itemLabel(l)+'</strong><div class="spread">'+l.qty+' × '+money(l.price)+'<b>'+money(l.qty*l.price)+'</b></div><small>'+l.batches.map(b=>esc(b.number)+' × '+b.qty).join(', ')+'</small></div>').join('')+
    '<h2 class="spread">Total · '+s.method+'<span>'+money(s.total)+'</span></h2><small>Demo bill · No payment processed</small></div>';
}
export function itemForm(db,r,variant) {
  const v=variant?null:r;
  const productFields=variant?'<p>Adding a variant to <strong>'+esc(r.name)+'</strong></p>':field('Product name','name',r?.name,'required')+field('Category','category',r?.category,'required');
  return productFields+(r&&!variant?'<small>Name and category apply to every variant of this product.</small>':'')+
    '<div class="two">'+field('Variant','variant',v?.variant,'required placeholder="e.g. Standard"')+field('SKU','sku',v?.sku,'required')+
    field('Selling price (₹)','price',v?(v.price/100).toFixed(2):'','type="number" min=".01" step=".01" required')+field('Low stock at','min',v?.min??5,countAttrs)+'</div>'+
    '<div class="flex-end">'+field('EAN-13 barcode','barcode',v?.barcode||nextCode(db),'inputmode="numeric" required pattern="[0-9]{13}"')+btn('generate','Generate')+tool('capture','Scan barcode','scan')+'</div>';
}
export function receiveForm(rows,id) {
  return group('Product variant',select('item',[['','Select a variant'],...rowOptions(rows)],id).replace('<select','<select required'))+field('Batch number','number','','required')+'<div class="two">'+qtyField()+field('Expiry (optional)','expiry','','type="date"')+'</div>';
}
export function correctionForm(db,rows,id,owner) {
  const lots=db.lots.slice().reverse().map(l=>{
    const r=find(rows,l.item);
    return [l.id,r.sku+' · '+r.name+' · '+l.number+' ('+l.qty+' units)'];
  });
  return group('Batch and current quantity',select('lot',[['','Select a batch'],...lots],id).replace('<select','<select required'))+field('Actual units counted','counted','',countAttrs+' required')+field('Reason','reason','','required')+
    '<small>'+(owner?'Submitting immediately adjusts the batch.':'An owner must approve your count before stock changes.')+'</small>';
}

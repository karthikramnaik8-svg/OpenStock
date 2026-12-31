import {empty,apply,localDay,shift} from './inventory.js';

// Entirely fictional corner shop. Replay real inventory commands to create history.
export function sample(day=localDay()) {
  let db=empty();
  const at=(offset,h=9,m=0)=>new Date(shift(day,offset)+'T00:00:00').setHours(h,m);
  const run=(c,t,role='Owner')=>db=apply(db,c,role,t);
  const goods=[
    ['Summit Coffee','Beverages','Dark · 250 g',420,48],
    ['Summit Coffee','Beverages','Light · 250 g',395,35],
    ['Cedar Tea','Beverages','Mint · 20 bags',225,5],
    ['Amber Honey','Pantry','350 g',340,0],
    ['Meadow Oats','Pantry','500 g',195,39],
    ['Coast Granola','Pantry','Almond · 300 g',285,46],
    ['Coast Granola','Pantry','Berry · 300 g',295,6],
    ['Grove Oil','Pantry','500 ml',550,55],
    ['Cloud Soap','Care','Citrus · 100 g',110,68],
    ['Cloud Soap','Care','Oat · 100 g',125,40],
    ['Willow Balm','Care','30 ml',240,3],
    ['Glacier Bottle','Home','Sage · 750 ml',750,29],
    ['Glacier Bottle','Home','Ink · 750 ml',750,32],
    ['Linen Tote','Home','Natural',380,42],
    ['Harbor Mug','Home','Blue · 300 ml',325,27],
    ['Field Journal','Stationery','Dotted · A5',180,60],
    ['Field Journal','Stationery','Plain · A5',170,0],
    ['Pine Pencils','Stationery','Pack of 6',95,72],
    ['River Candle','Home','Fig · 120 g',450,36],
    ['Birch Cocoa','Beverages','200 g',265,4],
  ];
  const orders=[];
  const volume=[2,3,2,4,3,4,3,2,5,3,2,4,5,3,4,3,5,3,4,5,4,3,5,4,3,5,4,6,4,5];
  for(let i=0;i<30;i++)for(let j=0;j<volume[i];j++){
    const a=(i*7+j*3)%goods.length;
    orders.push({time:at(i-29,7+j,10+(i*3+j*7)%48),lines:[[a,1+(i+j)%3],[(a+5+j)%goods.length,1+j%2]]});
  }
  goods.forEach(([name,category,variant,price,remaining],i)=>{
    const product=db.products.find(p=>p.name===name)?.id;
    run({type:'item',name,category,product,sku:'OS'+(301+i),variant,price:price*100,min:8},at(-42));
    const item=db.items[i].id;
    const sold=orders=>orders.flatMap(o=>o.lines).reduce((s,[k,q])=>s+(i===k?q:0),0);
    const units=remaining+sold(orders);
    const receive=(qty,n,expiry)=>run({type:'receive',item,qty,number:'B'+(501+i)+'-'+n,expiry},at(-41+n));
    if(i===0||i===4||i===5) {
      receive(units-15,1,shift(day,70+i));
      receive(15,2,shift(day,7+i));
    } else if(i===9) {
      // Leave three expired units after the historical sales consume this batch first.
      const expiry=shift(day,-2);
      const used=sold(orders.filter(o=>localDay(new Date(o.time))<=expiry));
      receive(units-used,1,shift(day,90+i));
      receive(used+3,3,expiry);
    } else receive(units,1,i<11||i===19?shift(day,i===2?11:i===7?24:90+i):'');
  });
  orders.forEach((order,i)=>run({type:'sell',method:['UPI','Card','Cash'][i%3],
    lines:order.lines.map(([k,qty])=>({item:db.items[k].id,qty}))},order.time,i%3?'Employee':'Owner'));
  const lot=db.lots.find(l=>l.item===db.items[1].id);
  run({type:'correct',lot:lot.id,counted:lot.qty-1,reason:'One damaged pouch found during shelf count'},at(0,11,58),'Employee');
  return db;
}

import {sum,shift} from './inventory.js';
import {fmt,money,date,stamp,icon,btn,badge,table,select,product,heading,card,link,empty} from './ui.js';

function chart(db,day,period) {
  const series=Array.from({length:period},(_,i)=>{
    const d=shift(day,i-period+1);
    return {day:d,total:sum(db.sales.filter(s=>s.day===d),s=>s.total)};
  });
  const step=Math.max(100,Math.ceil(Math.max(...series.map(p=>p.total))/40000)*10000);
  const points=series.map((p,i)=>[i*600/(period-1),170-165*p.total/(4*step)]);
  let path='M'+points[0];
  points.slice(1).forEach(([x,y],i)=>{
    const [px,py]=points[i],mid=(px+x)/2;
    path+=' C'+mid+' '+py+' '+mid+' '+y+' '+x+' '+y;
  });
  const marks=series.map((p,i)=>{
    const left=(100*i/(period-1))+'%';
    const show=Array.from({length:7},(_,k)=>Math.round(k*(period-1)/6)).includes(i);
    return '<div class="mark" style="left:'+left+';top:'+points[i][1]/1.7+'%"><button aria-label="'+date(p.day,false)+' '+money(p.total)+'"><span>'+date(p.day,false)+' · '+money(p.total)+'</span></button></div>'+
      (show?'<small class="axis" style="left:'+left+'">'+date(p.day,false)+'</small>':'');
  }).join('');
  return '<div class="chart-total">'+money(sum(series,p=>p.total))+'</div><div class="plot">'+
    [4,3,2,1,0].map(i=>'<div class="gridline" style="top:'+(170-165*i/4)/1.7+'%"><small>'+money(i*step)+'</small></div>').join('')+
    '<svg viewBox="0 0 600 170" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#12b38d" stop-opacity=".25"/><stop offset="1" stop-color="#12b38d" stop-opacity=".015"/></linearGradient></defs><path fill="url(#shade)" d="'+path+' L600 170H0Z"/><path d="'+path+'" fill="none" stroke="#069475" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>'+marks+'</div>';
}
function health(rows) {
  const data=['In stock','Low stock','Out of stock'].map((s,i)=>({name:s,n:rows.filter(r=>r.status===s).length,color:['#0a997b','#f4b342','#ef766a'][i]}));
  let offset=0;
  const arcs=data.map(({n,color})=>{
    const span=n*100/rows.length;
    const arc=n?'<circle cx="60" cy="60" r="51" stroke="'+color+'" pathLength="100" stroke-dasharray="'+(span-.9)+' 100" stroke-dashoffset="'+(-offset)+'"/>':'';
    offset+=span;
    return arc;
  }).join('');
  return '<div class="health"><div class="ring"><svg viewBox="0 0 120 120" fill="none" stroke-width="14">'+arcs+'</svg><b>'+rows.length+'</b><small>Variants</small></div><div class="legend">'+data.map(({name,color,n})=>'<a href="#inventory" data-state="'+name+'"><i style="background:'+color+'"></i>'+name+'<strong>'+n+'</strong><small>'+Math.round(n*100/rows.length)+'%</small></a>').join('')+'</div></div>';
}
export function dashboard(db,t,day,period,receive) {
  const stats=[
    ['value','Inventory value',money(t.value),'At selling price','green'],
    ['inventory','Available units',fmt(t.stock),db.products.length+' products · '+db.items.length+' variants','blue'],
    ['chart','Sales today',money(t.sales),t.count+' completed bills','violet'],
    ['alert','Stock alerts',t.alerts.length,t.alerts.filter(r=>r.qty).length+' low · '+t.alerts.filter(r=>!r.qty).length+' out of stock','gold']
  ];
  return heading('Dashboard',new Date(day+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),receive+btn('sale','New sale','plus','primary'))+
    '<div class="stats">'+stats.map(([ico,title,n,detail,tone],i)=>'<a class="card stat" href="#'+['inventory','batches','sales','inventory'][i]+'" '+(i===3?'data-state="Alerts"':'')+'><span class="tile '+tone+'">'+icon(ico,20)+'</span><span>'+title+'</span><b>'+n+'</b><small>'+detail+'</small></a>').join('')+'</div>'+
    '<div class="pair">'+card('Sales overview',select('period',[7,14,30].map(n=>[n,'Last '+n+' days']),period),chart(db,day,period),'plot-card')+
    card('Stock health',link('inventory','Inventory'),health(t.rows),'health-card')+'</div>'+
    '<div class="pair">'+card('Recent sales',link('sales'),table(['Bill','Date & time','Payment','Amount'],db.sales.slice(0,5).map(s=>[btn('bill',s.number,'','text',s.id),stamp(s.time),s.method,'<strong>'+money(s.total)+'</strong>'])))+
    card('Stock alerts',btn('alerts','View all','', 'text'),t.alerts.length?'<div class="alerts">'+t.alerts.slice(0,4).map(r=>'<button data-act="receive" data-id="'+r.id+'">'+product(r)+badge(r.qty?r.qty+' left':'Out of stock',r.qty?'gold':'red')+'</button>').join('')+'</div>':empty('All variants are above their thresholds.'))+'</div>';
}

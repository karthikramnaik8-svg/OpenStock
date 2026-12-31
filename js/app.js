import {localDay,totals,amount,find,nextCode} from './inventory.js';
import {openStore,commit,KEY,ROLE} from './storage.js';
import {valid} from './barcode.js';
import {scanner,start,stop} from './scanner.js';
import {dashboard} from './dashboard.js';
import {page,label,receipt,itemForm,receiveForm,correctionForm,lotState} from './views.js';
import {$,esc,money,date,icon,btn,tool,badge,table,product,itemLabel,heading,empty,matches} from './ui.js';

const routes={dashboard:'Dashboard',inventory:'Inventory',batches:'Batches & expiry',movements:'Movements',corrections:'Corrections',pos:'Point of sale',sales:'Sales history',labels:'Barcode labels'};
let db,role,view,day,t,period=7,q='',filter='',basket=[],payment='Cash',labelId,copies=12;
let saveAction,busy=false,timer,printContent='',stale=false;
const modal=$('modal');
const owner=()=>role==='Owner';
const row=id=>find(t.rows,id);
const receive=btn('receive','Receive stock','receive');


function flash(text) {
  clearTimeout(timer);
  $('notice').textContent=text;
  $('notice').classList.add('show');
  timer=setTimeout(()=>$('notice').classList.remove('show'),3600);
}
function fail(err) {
  const text=err.name==='QuotaExceededError'?'Browser storage is full. No changes saved.':err.message;
  const place=modal.querySelector('.error');
  if(modal.open&&place)place.textContent=text;
  else flash(text);
}
function nav() {
  const pending=db.requests.filter(r=>r.status==='Pending').length;
  const items=keys=>keys.map(k=>'<a href="#'+k+'" '+(k===view?'aria-current="page"':'')+'>'+icon(k)+'<span>'+routes[k]+'</span>'+(k==='corrections'&&pending?'<b>'+pending+'</b>':'')+'</a>').join('');
  $('rail').innerHTML='<a class="brand" href="#dashboard"><span>'+icon('logo',30)+'</span>OpenStock</a><nav><small>Workspace</small>'+items(['dashboard','inventory','batches','movements','corrections'])+
    '<small>Sales & tools</small>'+items(['pos','sales','labels'])+'</nav><div class="rail-foot"><div>'+icon('local',16)+' Local storage</div>'+
    btn('role','<span class="avatar">'+role[0]+'</span><span><strong>'+role+'</strong><small>Demo role</small></span>'+icon('switch',18),'','profile')+'</div>';
  $('top').innerHTML=tool('menu','Toggle navigation','menu')+'<a href="#dashboard" class="phone-brand">'+icon('logo',23)+'OpenStock</a><div class="crumb">Workspace <span>/</span> <b>'+routes[view]+'</b></div>'+
    '<button class="quick" data-act="search" aria-label="Search products">'+icon('search',18)+'<span>Search products…</span><kbd>Ctrl K</kbd></button>'+
    '<button class="bell tool" data-act="alerts" aria-label="Stock notifications">'+icon('bell',21)+(t.alerts.length+t.expiring.length+t.expired.length?'<i></i>':'')+'</button>'+
    '<button class="avatar mobile" data-act="role" aria-label="Change demo role">'+role[0]+'</button>';
}
function render(focus=false) {
  const pos=focus?$('filter')?.selectionStart:null;
  day=localDay();
  t=totals(db,day);
  nav();
  document.title=routes[view]+' · OpenStock';
  $('main').innerHTML=(stale?'<div class="warning">Storage changed in another tab. Reload before continuing. '+btn('reload','Reload')+'</div>':'')+
    (view==='dashboard'?dashboard(db,t,day,period,receive):page({db,t,day,role,view,q,filter,basket,payment,labelId,copies}));
  if(focus&&$('filter')){
    $('filter').focus({preventScroll:true});
    $('filter').setSelectionRange(pos,pos);
  }
}
function close() {
  stop();
  modal.close();
  modal.innerHTML='';
  saveAction=null;
}
function go(next,state='',query='') {
  close();
  document.body.classList.remove('opened');
  view=Object.hasOwn(routes,next)?next:'dashboard';
  filter=state;q=query;
  if(location.hash!=='#'+view)history.pushState(null,'','#'+view);
  render();
  window.scrollTo(0,0);
}
function dialog(title,html,submit='',action=null) {
  stop();
  saveAction=action;
  modal.innerHTML='<div class="cap"><h2>'+title+'</h2>'+tool('close','Close','x')+'</div><form class="stack">'+html+
    '<div class="error" role="alert"></div>'+(submit?'<div class="actions">'+btn('close','Cancel')+'<button class="primary" type="submit">'+submit+'</button></div>':'')+'</form>';
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  modal.querySelector('input:not([type=file]),select')?.focus();
}
async function write(command) {
  if(busy)throw Error('Please wait for the previous action.');
  busy=true;
  try {
    db=await commit(db,command,role);
    close();
    render();
  }finally{busy=false;}
}
function showBill(s) {
  printContent=receipt(s);
  dialog('Sale details',printContent+btn('print','Print bill','print','primary'));
}
function print(html) {
  $('paper').innerHTML=html;
  window.print();
}
function alertPanel() {
  const lots=[...t.expired,...t.expiring];
  const rows=t.alerts.map(r=>btn('receive',product(r)+badge(r.qty?r.qty+' left':'Out of stock',r.qty?'gold':'red'),'','alert-item',r.id));
  dialog('Notifications','<h3>Low or out of stock · '+rows.length+'</h3><div class="alerts">'+(rows.join('')||empty('No low stock.'))+'</div>'+
    '<h3>Batch expiry · '+lots.length+'</h3><div class="alerts">'+(lots.map(l=>'<a href="#batches" data-state="'+lotState(l,day)+'"><span>'+itemLabel(row(l.item))+'<small>'+esc(l.number)+' · '+date(l.expiry)+'</small></span>'+badge(lotState(l,day),l.expiry<day?'red':'gold')+'</a>').join('')||empty('No expiring batches.'))+'</div>');
}
function details(r) {
  dialog('Variant details','<h2>'+itemLabel(r)+'</h2><p>'+esc(r.sku)+' · '+esc(r.category)+' · '+money(r.price)+'</p><div class="preview">'+label(r)+'</div>'+
    '<div>'+r.qty+' available · Low stock at '+r.min+'</div>'+
    table(['Batch','Expiry','On hand','Status'],db.lots.filter(l=>l.item===r.id).map(l=>[esc(l.number),date(l.expiry),l.qty,badge(lotState(l,day))]),'Receive your first batch to start selling.')+
    '<div class="actions">'+btn('receive','Receive stock','receive','',r.id)+btn('label','Labels','labels','',r.id)+(owner()?btn('edit','Edit','edit','primary',r.id):'')+'</div>');
}
function results(value) {
  const list=t.rows.filter(r=>matches(r,value));
  $('results').innerHTML=list.map(r=>btn('details',product(r)+esc(r.sku),'','alert-item',r.id)).join('')||empty('No matching products.');
}
function units(id,n) {
  const r=row(id);
  if(!Number.isInteger(n)||n<0||n>r.qty){render();throw Error('Available stock: '+r.qty);}
  const line=basket.find(b=>b.item===id);
  if(!n)basket=basket.filter(b=>b.item!==id);
  else if(line)line.qty=n;
  else basket.push({item:id,qty:n});
  render();
}
function add(id) {units(id,(basket.find(b=>b.item===id)?.qty||0)+1);}
function useCode(code) {
  try {
    const input=modal.querySelector('[name=barcode]');
    if(input){
      if(!valid(code))throw Error('Enter a valid 13-digit EAN code.');
      input.value=code;
      stop();
      modal.querySelector('.scanner')?.remove();
      modal.querySelector('.error').textContent='';
      return;
    }
    const r=t.rows.find(r=>r.barcode===code||r.sku===code.toUpperCase());
    if(!r)throw Error('No matching barcode or SKU.');
    if(view==='pos'){add(r.id);close();flash(r.name+' added');}
    else details(r);
  }catch(e){fail(e);}
}
async function act(action,id,element) {
  switch(action){
    case 'menu':document.body.classList.toggle(matchMedia('(max-width: 900px)').matches?'opened':'compact');break;
    case 'reload':location.reload();break;
    case 'close':close();break;
    case 'sale':go('pos');break;
    case 'alerts':alertPanel();break;
    case 'role':
      dialog('Demo role','<p>Switch roles freely to explore workflows. This browser-only demo provides no secure access control.</p>'+
        ['Owner','Employee'].map((v,i)=>btn('switch','<span><strong>'+v+'</strong><small>'+(i?'Receive, sell and request stock corrections':'Manage products and approve corrections')+'</small></span>'+(role===v?icon('check'):''),'','choice',i)).join(''));break;
    case 'switch':
      role=id?'Employee':'Owner';sessionStorage.setItem(ROLE,role);close();render();flash(role+' demo selected');break;
    case 'search':
      dialog('Find a product','<input name="global" autocomplete="off" placeholder="Search products, SKUs or barcodes" aria-label="Search products"><div class="alerts" id="results"></div>');
      results('');break;
    case 'details':details(row(id));break;
    case 'new':case 'variant':case 'edit':{
      const r=id?row(id):null;
      dialog(action==='new'?'Add product':action==='variant'?'Add variant':'Edit product',itemForm(db,r,action==='variant'),'Save variant',async f=>{
        await write({type:'item',name:f.name,category:f.category,sku:f.sku,variant:f.variant,price:amount(f.price),min:+f.min,barcode:f.barcode,
          product:action==='variant'?r.product:undefined,id:action==='edit'?id:undefined});
        q=filter='';render();details(row(action==='edit'?id:db.items.at(-1).id));
      });break;
    }
    case 'generate':{
      const input=modal.querySelector('[name=barcode]');
      const code=nextCode(db);
      input.value=input.value===code?nextCode({...db,serial:db.serial+50}):code;break;
    }
    case 'receive':
      dialog('Receive stock',receiveForm(t.rows,id),'Save receipt',async f=>{
        await write({type:'receive',item:+f.item,number:f.number,expiry:f.expiry,qty:+f.qty});flash('Stock received');
      });break;
    case 'correct':
      dialog(owner()?'Adjust stock':'Request correction',correctionForm(db,t.rows,id,owner()),owner()?'Apply correction':'Send request',async f=>{
        await write({type:'correct',lot:+f.lot,counted:+f.counted,reason:f.reason});flash(owner()?'Stock corrected':'Request submitted');
      });break;
    case 'approve':case 'reject':
      await write({type:'review',id,approve:action==='approve'});flash(action==='approve'?'Correction approved':'Request rejected');break;
    case 'add':add(id);break;
    case 'less':units(id,basket.find(b=>b.item===id).qty-1);break;
    case 'drop':units(id,0);break;
    case 'clear':basket=[];render();break;
    case 'checkout':
      await write({type:'sell',lines:basket,method:payment});
      basket=[];render();showBill(db.sales[0]);break;
    case 'bill':showBill(find(db.sales,id));break;
    case 'label':labelId=id;go('labels');break;
    case 'print':print(printContent);break;
    case 'printLabels':{
      const count=document.querySelector('[name=copies]');
      if(!count.reportValidity())return;
      print('<div class="sheet">'+label(row(labelId)).repeat(+count.value)+'</div>');break;
    }
    case 'scan':dialog('Scan barcode',scanner());break;
    case 'capture':
      if(!modal.querySelector('.scanner'))element.closest('.flex-end').insertAdjacentHTML('afterend',scanner());
      modal.querySelector('[name=scanCode]').focus();break;
    case 'useCode':useCode(modal.querySelector('[name=scanCode]').value.trim());break;
    case 'camera':
      try{await start(modal,useCode);}catch{stop();throw Error('Camera unavailable. Allow camera access on localhost or use a photo.');}break;
  }
}
document.addEventListener('click',event=>{
  const anchor=event.target.closest('a[href^="#"]');
  if(anchor&&!event.ctrlKey&&!event.metaKey){event.preventDefault();go(anchor.hash.slice(1),anchor.dataset.state);return;}
  const button=event.target.closest('[data-act]');
  if(button&&!busy)act(button.dataset.act,Number(button.dataset.id),button).catch(fail);
});
modal.addEventListener('cancel',e=>{e.preventDefault();close();});
modal.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!saveAction||busy)return;
  try{await saveAction(Object.fromEntries(new FormData(e.target)));}catch(error){fail(error);}
});
document.addEventListener('input',({target:x})=>{
  if(x.id==='filter'){q=x.value;render(true);}
  if(x.name==='global')results(x.value);
  if(x.name==='copies')copies=+x.value;
});
document.addEventListener('change',({target:x})=>{
  if(x.dataset.units){
    if(!x.value||!x.checkValidity()){render();flash('Use a whole quantity within available stock.');return;}
    try{units(+x.dataset.units,+x.value);}catch(e){fail(e);}
  }
  if(x.name==='photo'&&x.files[0])start(modal,useCode,x.files[0]).catch(()=>fail(Error('Could not read this image.')));
  if(x.name==='period'){period=+x.value;render();}
  if(x.name==='filter'){filter=x.value;render();}
  if(x.name==='payment')payment=x.value;
  if(x.name==='labelId'){labelId=+x.value;render();}
});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();if(!modal.open)act('search').catch(fail);
  }
  if(e.key==='Escape')document.body.classList.remove('opened');
  if(e.key!=='Enter')return;
  if(e.target.name==='scanCode'){e.preventDefault();useCode(e.target.value.trim());}
  if(e.target.id==='filter'){
    const r=t.rows.find(r=>r.sku===q.trim().toUpperCase()||r.barcode===q.trim());
    if(!r)return;
    if(view==='pos'){q='';useCode(r.barcode);$('filter').focus();}
    else if(view==='inventory')details(r);
  }
});
window.addEventListener('storage',e=>{
  if(e.key!==KEY&&e.key!==null)return;
  stale=true;render();
});
window.addEventListener('popstate',()=>go(location.hash.slice(1)));
window.addEventListener('pagehide',stop);
window.addEventListener('afterprint',()=>{$('paper').innerHTML='';});
setInterval(()=>{if(day!==localDay()&&!modal.open)render();},30000);
try {
  db=openStore();
  role=sessionStorage.getItem(ROLE)==='Employee'?'Employee':'Owner';
  labelId=db.items[0].id;
  go(location.hash.slice(1)||'dashboard');
} catch(e) {
  $('main').innerHTML=heading('Could not open OpenStock','Check local storage availability and reload. Existing records have not been reset.');
  console.error(e);
}

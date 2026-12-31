export const $=id=>document.getElementById(id);
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=n=>n.toLocaleString('en-IN');
export const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:n%100?2:0, maximumFractionDigits:2});
export const date=(s,year=true)=>!s?'—':new Date(typeof s==='string'?s+'T12:00:00':s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined});
export const stamp=t=>date(t,false)+' · '+new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const paths={
  logo:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  dashboard:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  inventory:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  batches:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 4h3m3 0h2m-8 3h3',
  movements:'M3 7h18l-4-4M21 17H3l4 4',
  corrections:'M5 5h4v2h6V5h4v16H5zM9 5V3h6v2M9 14l2 2 4-5',
  pos:'M2 3h3l3 12h10l3-8H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  sales:'M5 3l2 1 2-1 3 1 3-1 2 1 2-1v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6m-6 4h3',
  labels:'M3 5v14m4-14v14m3-14v14m4-14v14m2-14v14m5-14v14',
  search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  bell:'M6 9a6 6 0 0 1 12 0c0 6 3 6 3 8H3c0-2 3-2 3-8m4 11a2.4 2.4 0 0 0 4 0',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',x:'M6 6l12 12M18 6 6 18',
  menu:'M3 5h18v14H3zM9 5v14',arrow:'M4 12h16m-6-6 6 6-6 6',down:'M6 9l6 6 6-6',
  receive:'M12 3v12m-5-5 5 5 5-5M4 14v6h16v-6',
  alert:'M10.4 4a1.8 1.8 0 0 1 3.2 0l8.1 14a1.8 1.8 0 0 1-1.6 2.7H3.9A1.8 1.8 0 0 1 2.3 18zM12 9v4m0 3v.3',
  value:'M3 6h16v3m0 7v4H3V6l14-3v3M21 10h-6a3 3 0 1 0 0 6h6zM16 13h.1',
  chart:'M3 17l6-6 4 4 8-10m-7 0h7v7',
  edit:'M4 16 17 3l4 4-13 13-5 1zM14 6l4 4',
  print:'M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 11h1',
  scan:'M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5m0-4h18M8 8v1m4-1v1m4-1v1M8 15v1m4-1v1m4-1v1',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  check:'M4 12l5 5L20 6',switch:'M8 9l4-4 4 4M8 15l4 4 4-4',
  trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
  local:'M4 6c0-5 16-5 16 0s-16 5-16 0v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0'
};
export const icon=(k,size=19)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
export const btn=(act,label,ico='',style='',id='',extra='')=>'<button type="button" data-act="'+act+'" data-id="'+id+'" class="'+style+'" '+extra+'>'+(ico?icon(ico,17):'')+label+'</button>';
export const tool=(act,title,ico,id)=>btn(act,'',ico,'tool',id,'title="'+title+'" aria-label="'+title+'"');
export const badge=(s,tone='')=>'<span class="badge '+(tone||({'In stock':'green','Approved':'green','Low stock':'gold','Pending':'gold','Out of stock':'red','Rejected':'red','Expired':'red'}[s]||''))+'">'+esc(s)+'</span>';
export const empty=message=>'<div class="empty">'+esc(message)+'</div>';
export function table(heads,rows,message='No matching records') {
  return rows.length?'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((x,i)=>'<td data-col="'+esc(heads[i])+'">'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty(message);
}
export const options=(rows,value)=>rows.map(([k,v])=>'<option value="'+esc(k)+'" '+(String(value)===String(k)?'selected':'')+'>'+esc(v)+'</option>').join('');
export const select=(name,list,val)=>'<select name="'+name+'" aria-label="'+name+'">'+options(list,val)+'</select>';
export const field=(label,name,val='',attrs='')=>'<label>'+label+'<input name="'+name+'" value="'+esc(val)+'" maxlength="80" '+attrs+'></label>';
export const group=(label,html)=>'<label>'+label+html+'</label>';
export const itemLabel=r=>esc(r.name)+' · '+esc(r.variant);
export const product=r=>'<div class="product"><span class="tile t'+r.product%5+'">'+icon('inventory',18)+'</span><div><strong>'+esc(r.name)+'</strong><small>'+esc(r.variant)+'</small></div></div>';
export const heading=(label,sub,buttons='')=>'<div class="heading"><div><h1>'+label+'</h1><div class="subtitle">'+sub+'</div></div><div class="actions">'+buttons+'</div></div>';
export const card=(name,extra,body,cls='')=>'<section class="card '+cls+'"><div class="cap"><h2>'+name+'</h2>'+extra+'</div>'+body+'</section>';
export const link=(page,label='View all')=>'<a class="link" href="#'+page+'">'+label+icon('arrow',15)+'</a>';
export const search=(prompt,value)=>'<div class="search">'+icon('search',17)+'<input aria-label="'+prompt+'" id="filter" placeholder="'+prompt+'" value="'+esc(value)+'"></div>';
export const matches=(r,q)=>[r.sku,r.barcode,r.name,r.variant,r.category].join(' ').toLowerCase().includes(q.trim().toLowerCase());

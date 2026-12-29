'use strict';
const touch=window.DaylightTouch;
// Arabic wording and counts follow the linked narrations in the bundled library.
// A target of 0 means the narration gives no number.
const dhikrGroups=[
 [tr('Durood'),[
  {id:'durood',name:tr('Durood'),ar:'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ',note:tr('O Allah, send blessings upon Muhammad and upon the family of Muhammad.'),goal:100,refs:['e4|1293','e1|812']},
  {id:'ibrahim',name:tr('Durood Ibrahim'),ar:'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ، وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ، وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ، وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',note:tr('The full salutation taught by the Prophet ﷺ.'),goal:0,refs:['e0|3382']}]],
 [tr('After Salah'),[
  {id:'subhanallah',name:tr('SubhanAllah'),ar:'سُبْحَانَ اللَّهِ',note:tr('Glory be to Allah.'),goal:33,refs:['e1|1245']},
  {id:'alhamdulillah',name:tr('Alhamdulillah'),ar:'الْحَمْدُ لِلَّهِ',note:tr('Praise be to Allah.'),goal:33,refs:['e1|1245']},
  {id:'allahuakbar',name:tr('Allahu Akbar'),ar:'اللَّهُ أَكْبَرُ',note:tr('Allah is the Greatest.'),goal:34,refs:['e1|1245']}]],
 [tr('Daily azkar'),[
  {id:'istighfar',name:tr('Istighfar'),ar:'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',note:tr('I ask Allah for forgiveness and turn to Him in repentance.'),goal:100,refs:['e0|6322','e1|6704']},
  {id:'bihamdihi',name:tr('SubhanAllahi wa bihamdihi'),ar:'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',note:tr('Glory and praise be to Allah.'),goal:100,refs:['e0|6420']},
  {id:'tahlil',name:tr('La ilaha illallahu wahdah'),ar:'لاَ إِلَهَ إِلاَّ اللَّهُ، وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهْوَ عَلَى كُلِّ شَىْءٍ قَدِيرٌ',note:tr('There is no god but Allah alone, without partner. His is the dominion and His is the praise, and He has power over all things.'),goal:100,refs:['e0|6418']},
  {id:'azim',name:tr('SubhanAllahil Azim, SubhanAllahi wa bihamdihi'),ar:'سُبْحَانَ اللَّهِ الْعَظِيمِ، سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',note:tr('Glory be to Allah, the Magnificent. Glory and praise be to Allah.'),goal:0,refs:['e0|6421']},
  {id:'hawqala',name:tr('La hawla wa la quwwata illa billah'),ar:'لاَ حَوْلَ وَلاَ قُوَّةَ إِلاَّ بِاللَّهِ',note:tr('There is no might and no power except through Allah.'),goal:0,refs:['e0|6399']}]],
 [tr('Morning & evening'),[
  {id:'quls',name:tr('Al-Ikhlas, Al-Falaq & An-Nas'),note:tr('Recite the three surahs together, three times each morning and evening.'),goal:3,refs:['e3|3540','q112|1']},
  {id:'bismillah',name:tr('Bismillahilladhi la yadurru'),ar:'بِسْمِ اللَّهِ الَّذِي لاَ يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الأَرْضِ وَلاَ فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',note:tr('In the name of Allah, with whose name nothing on earth or in heaven can cause harm. He is the All-Hearing, the All-Knowing.'),goal:3,refs:['e3|3353']}]]
];
const builtIn=dhikrGroups.flatMap(g=>g[1]);
const noDhikr={own:[],goals:{},hidden:[],now:{},log:{}};
const beads=(data=db)=>data.dhikr||noDhikr;
// A record whose dhikr is missing here, for example from a newer version, is still listed.
function dhikrGroupsNow(data=db){
 const d=beads(data),known=new Set([...builtIn,...d.own].map(x=>x.id));
 const others=[...new Set([...Object.keys(d.log),...Object.keys(d.now)])].filter(id=>!known.has(id)).map(id=>({id,name:id}));
 return [[tr('My tasbeeh'),d.own],...dhikrGroups,[tr('Other saved counts'),others]].filter(g=>g[1].length)
}
const dhikrAll=data=>dhikrGroupsNow(data).flatMap(g=>g[1]);
const dhikr=id=>dhikrAll().find(x=>x.id===id);
const shownDhikr=()=>dhikr(beads().active)||dhikr('durood');
const goalOf=x=>beads().goals[x.id]??x.goal??0;
const onCounter=id=>beads().now[id]?.[1]||0;
const savedCounts=data=>dhikrTotals(data,dhikrAll(data).map(x=>x.id),today()).total;
const stampNow=()=>{const d=new Date();return key(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
const stampText=at=>fmt(at.slice(0,10),{day:'numeric',month:'short',year:'numeric'})+(at[10]?', '+clock(at.slice(11)):'');
// Undo applies only while the entry just saved is still the last one in its log.
const canReturn=id=>{
 const list=beads().log[id]||[],last=list.at(-1);
 return lastSaved?.id===id&&list.length===lastSaved.size&&last[0]===lastSaved.at&&last[1]===lastSaved.n
};
const counts=n=>n===1?tr('{0} count',n):tr('{0} counts',n);
let lastSaved=null,dhikrTimer=0,shownLine='';

// Taps only change the number on the screen. The records are written at most once a second,
// and at once when the app leaves the screen.
function storeTaps(){
 if(!dhikrTimer)return;
 clearTimeout(dhikrTimer);dhikrTimer=0;
 try{writeRecords()}
 catch{notify(tr('Could not save your count. Check your storage. Keep the app open and tap again to retry.'))}
}
function countTap(step){
 const x=shownDhikr(),before=onCounter(x.id),n=countDhikr(db,x.id,step,stampNow()),goal=goalOf(x);
 if(n===before)return;
 lastSaved=null;
 dhikrTimer||=setTimeout(storeTaps,1000);
 if(step>0&&!beads().still){
  const reached=!!goal&&n%goal===0;
  if(touch)touch.tap(reached);else navigator.vibrate?.(reached?350:12)
 }
 showCount()
}
// The tasbih after a Salah: three counts on one button. A finished count joins the total of its
// own tasbeeh at once, and an unfinished one when the form closes. The three targets are shared.
const tasbihIds=['subhanallah','alhamdulillah','allahuakbar'],tasbihUsual=[33,33,34];
const tasbihGoals=()=>tasbihIds.map((id,i)=>goalOf(dhikr(id))||tasbihUsual[i]);
const tasbihText=()=>`<span id="tasbihText">${tasbihGoals().map(nfmt).join(' · ')}</span>`;
let tasbihRun=null;
function tasbihPanel(){
 return `<div id="tasbih" class="tasbih"><button type="button" id="tasbihTap" class="tasbih-tap"><span class="grow"><b id="tasbihName"></b><span id="tasbihAr" lang="ar" dir="rtl"></span></span><span class="tasbih-now"><b id="tasbihCount"></b><small id="tasbihOf"></small></span></button>
 <div class="tasbih-steps" aria-hidden="true"><i></i><i></i><i></i></div>
 <div class="between"><button type="button" id="tasbihLess" class="text"><bdi dir="ltr">${num('−1')}</bdi></button><small id="tasbihNote" role="status"></small><button type="button" id="tasbihSet" class="text" aria-expanded="false">${tr('Change')}</button></div>
 <fieldset id="tasbihGoals" class="tasbih-goals" hidden disabled>${tasbihIds.map((id,i)=>`<label>${dhikr(id).name}<input type="number" name="tasbihGoal${i}" min="1" max="999" step="1" required inputmode="numeric" value="${tasbihGoals()[i]}"></label>`).join('')}<small>${tr('These are also the targets in Tasbeeh.')}</small></fieldset></div>`
}
function keepTasbih(){
 const r=tasbihRun,n=r?r.n-r.saved:0;
 if(n<1)return;
 (dhikrOf(db).log[tasbihIds[r.step]]??=[]).push([stampNow(),n]);r.saved=r.n;
 try{writeRecords()}catch{notify(tr('Could not save your count. Check your storage. It is kept while the app stays open.'))}
}
function showTasbih(){
 const r=tasbihRun,box=$('#tasbih');if(!r||!box)return;
 const goals=tasbihGoals(),x=dhikr(tasbihIds[Math.min(r.step,2)]),goal=goals[Math.min(r.step,2)];
 box.hidden=r.tick.checked;
 $('#tasbihName').textContent=x.name;$('#tasbihAr').textContent=x.ar;
 $('#tasbihCount').textContent=nfmt(r.n);$('#tasbihOf').textContent=tr('of {0}',goal);
 $('#tasbihTap').setAttribute('aria-label',tr('Count {0}. {1} of {2}',x.name,r.n,goal));
 $('#tasbihLess').disabled=r.n<=r.saved;
 box.querySelectorAll('i').forEach((bar,i)=>bar.style.setProperty('--part',(i<r.step?100:i>r.step?0:Math.min(100,r.n/goals[i]*100))+'%'));
 const note=r.step?tr('{0} done. Now {1}.',dhikr(tasbihIds[r.step-1]).name,x.name):tr('Tap to count');
 if($('#tasbihNote').textContent!==note)$('#tasbihNote').textContent=note
}
function tapTasbih(step){
 const r=tasbihRun;if(!r)return;
 r.n=Math.max(r.saved,r.n+step);
 const reached=r.n>=tasbihGoals()[r.step];
 if(step>0&&!beads().still){if(touch)touch.tap(reached);else navigator.vibrate?.(reached?350:12)}
 if(reached){
  keepTasbih();r.step++;r.n=r.saved=0;
  if(r.step>2){r.step=0;r.tick.checked=true;r.changed()}
 }
 showTasbih()
}
function startTasbih(form,changed){
 keepTasbih();
 const tick=form.querySelector('[name=adhkar][value=tasbih]');
 tasbihRun={step:0,n:0,saved:0,tick,changed};
 $('#tasbihTap').onclick=()=>tapTasbih(1);
 $('#tasbihLess').onclick=()=>tapTasbih(-1);
 $('#tasbihSet').onclick=e=>{
  const goals=$('#tasbihGoals'),open=goals.hidden;
  goals.hidden=goals.disabled=!open;e.target.setAttribute('aria-expanded',open);e.target.textContent=open?tr('Done'):tr('Change')
 };
 $('#tasbihGoals').onchange=e=>{
  const n=Number(e.target.value),i=Number(e.target.name.slice(-1));
  if(!Number.isInteger(n)||n<1||n>999)return e.target.reportValidity();
  dhikrOf(db).goals[tasbihIds[i]]=n;
  try{writeRecords()}catch{notify(tr('Could not save the target. Check your storage.'))}
  $('#tasbihText').outerHTML=tasbihText();showTasbih()
 };
 tick.addEventListener('change',()=>{keepTasbih();Object.assign(tasbihRun,{step:0,n:0,saved:0});showTasbih()});
 showTasbih()
}
function pauseCounts(){keepTasbih();storeTaps()}
window.daylightPause=pauseCounts;
// Android sends no click after a long or slightly sliding press, so a lifted finger is counted here.
// Moving further is a scroll. Keyboards, mice and screen readers still use the click.
const presses=new Map();
document.addEventListener('touchstart',e=>{
 for(const t of e.changedTouches){
  const pad=t.target.closest?.('#bead,#tasbihTap');
  if(pad)presses.set(t.identifier,[t.clientX,t.clientY,pad.id])
 }
},{passive:true});
document.addEventListener('touchend',e=>{
 for(const t of e.changedTouches){
  const from=presses.get(t.identifier);
  if(!from)continue;
  presses.delete(t.identifier);
  if(e.cancelable)e.preventDefault();
  if(Math.hypot(t.clientX-from[0],t.clientY-from[1])<=24)(from[2]==='bead'?countTap:tapTasbih)(1)
 }
},{passive:false});
document.addEventListener('touchcancel',e=>{for(const t of e.changedTouches)presses.delete(t.identifier)});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseCounts()});
window.addEventListener('pagehide',pauseCounts);

function roundText(n,goal){
 if(!goal)return tr('No target');
 if(!n)return tr('Target {0}',goal);
 const rounds=Math.floor(n/goal),rest=n%goal;
 if(!rest)return rounds===1?tr('Target reached'):tr('Target reached {0} times',rounds);
 return tr('{0} of {1}',rest,goal)+(rounds?` · ${tr('Round {0}',rounds+1)}`:'')
}
function showCount(){
 const pad=$('#bead');if(!pad)return;
 const x=shownDhikr(),n=onCounter(x.id),goal=goalOf(x),part=goal&&n?(n%goal||goal)/goal*100:0;
 $('#beadCount').textContent=nfmt(n);$('#beadRound').textContent=roundText(n,goal);
 $('#beadArc').setAttribute('stroke-dasharray',part+' 100');
 $('#beadArc').toggleAttribute('hidden',!part);
 pad.setAttribute('aria-label',tr('Count {0}. {1}, {2}',x.name,n,roundText(n,goal)));
 for(const id of ['beadLess','beadSave'])$('#'+id).disabled=!n;
 const t=dhikrTotals(db,[x.id],today());
 const line=canReturn(x.id)
  ?`<span><b>+${nfmt(lastSaved.n)}</b> ${tr('added to {0}. Total {1}',esc(x.name),t.total)}</span>${btn('dhikrReturn',tr('Undo'),'text',x.id)}`
  :`<span>${tr('Saved today')} <b>${nfmt(t.today)}</b> · ${tr('Total')} <b>${nfmt(t.total)}</b></span>${btn('dhikrLog',tr('History'),'text',x.id)}`;
 // Screen readers announce this line, so leave it alone while its text is the same.
 if(line!==shownLine||!$('#beadTotals').innerHTML)$('#beadTotals').innerHTML=shownLine=line
}
function tasbeehPage(){
 const x=shownDhikr(),d=beads(),hidden=dhikrAll().filter(y=>d.hidden.includes(y.id));
 const row=y=>{
  const t=dhikrTotals(db,[y.id],today()),n=onCounter(y.id),goal=goalOf(y);
  return `<div class="row">${btn('dhikrPick',`<b>${esc(y.name)}</b><span class="meta">${goal?tr('Target {0}',goal)+' · ':''}${tr('Today {0}',t.today)}${n?` · <span class="waiting">${tr('{0} on the counter',n)}</span>`:''}</span>`,'rowcopy',y.id,`aria-pressed="${y.id===x.id}"`)}
  ${btn('dhikrLog',nfmt(t.total)+icon('right'),'soft total',y.id,`aria-label="${tr('{0}, total {1}. Open history',esc(y.name),t.total)}"`)}</div>`
 };
 return `${heading(tr('Tasbeeh'),tr('Durood & azkar'),btn('dhikrNew',`${icon('add')} ${tr('New')}`,'primary'))}<section class="bead-card" aria-label="${tr('Counter')}">
 <div class="between"><h2>${esc(x.name)}</h2>${ib('dhikrEdit','edit',tr('Edit {0}',x.name),x.id)}</div>
 ${x.ar?`<p class="bead-text" lang="ar" dir="rtl">${esc(x.ar)}</p>`:''}${x.note?`<p class="small">${esc(x.note)}</p>`:''}
 <button type="button" id="bead" class="bead" data-act="dhikrTap"><svg aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle id="beadArc" cx="50" cy="50" r="46" pathLength="100"/></svg><span id="beadCount"></span><small id="beadRound"></small></button>
 <div class="bead-actions"><button type="button" id="beadLess" class="outline" data-act="dhikrLess" aria-label="${tr('Take one off')}"><bdi dir="ltr">${num('−1')}</bdi></button><button type="button" id="beadSave" class="primary" data-act="dhikrSave">${tr('Save & reset')}</button>${btn('dhikrStill',d.still?tr('Vibrate off'):tr('Vibrate on'),'outline','',`aria-pressed="${!d.still}"`)}</div>
 <div id="beadTotals" class="between small" role="status"></div>
 ${btn('dhikrAdd',`${icon('add')} ${tr('Add a count by hand')}`,'outline full bead-add',x.id)}
 ${x.refs?`<div class="bead-refs">${x.refs.map(ref=>{const [k,n]=ref.split('|');return btn('read',icon('library')+' '+esc(k[0]==='q'?tr('Read the surahs'):refText(k,+n)),'text',ref)}).join('')}</div>`:''}
 </section>
 ${bar(tr('Choose a tasbeeh'),btn('dhikrLog',tr('All history'),'text'))}
 ${dhikrGroupsNow().map(([title,list])=>[title,list.filter(y=>!hidden.includes(y))]).filter(g=>g[1].length).map(([title,list])=>`<h3 class="dhikr-group">${title}</h3>${list.map(row).join('')}`).join('')}
 ${hidden.length?`<details class="dhikr-hidden"><summary>${tr('Hidden')} · ${hidden.length}</summary>${hidden.map(row).join('')}</details>`:''}
 <p class="small dhikr-foot">${tr('Save & reset adds the count to that tasbeeh’s total and starts again from 0. Your history stays until you delete it yourself.')}</p>`
}
function freeName(value,id){
 const title=value.trim();
 if(!title)throw Error(tr('Enter a name.'));
 if(dhikrAll().some(y=>y.id!==id&&y.name.toLowerCase()===title.toLowerCase()))throw Error(tr('You already have a tasbeeh with this name.'));
 return title
}
function dhikrForm(id){
 const x=dhikr(id),own=!x||beads().own.includes(x),goal=x?goalOf(x):'';
 modal(x?tr('Edit {0}',esc(own?tr('tasbeeh'):x.name)):tr('New tasbeeh'),
 `${(own?`${field(tr('Name'),'title',x?.name,'text',`required maxlength="80" placeholder="${tr('e.g. Ya Lateef')}"`)}<label>${tr('Arabic (optional)')}<textarea name="ar" lang="ar" dir="rtl" rows="2" maxlength="600">${esc(x?.ar||'')}</textarea></label>
  <label>${tr('Meaning or note (optional)')}<textarea name="note" rows="2" maxlength="600">${esc(x?.note||'')}</textarea></label>`:'')+
 field(tr('Target (optional)'),'goal',goal||'','number',`min="0" max="999999" step="1" inputmode="numeric" placeholder="${tr('No target')}"`)}<small>${tr('The phone gives a longer buzz each time you reach the target. You can keep counting past it.')}</small>
 ${x?`<label class="checkline"><input type="checkbox" name="hide" ${beads().hidden.includes(id)?'checked':''}>${tr('Hide from the list. Its history is kept.')}</label>`:''}
 ${x&&own?btn('dhikrRemove',tr('Delete this tasbeeh'),'text',id):''}`,x?tr('Save'):tr('Add tasbeeh'),f=>{
  const title=own?freeName(f.title,id):'',target=f.goal===''?0:wholeNumber(f.goal,tr('the target'),maxCount);
  commit(()=>{
   const d=dhikrOf(db),key=id||makeId();
   if(own){
    let mine=d.own.find(y=>y.id===key);
    if(!mine)d.own.push(mine={id:key});
    Object.assign(mine,{name:title,ar:f.ar.trim(),note:f.note.trim()})
   }
   d.goals[key]=target;
   d.hidden=d.hidden.filter(y=>y!==key);if(f.hide)d.hidden.push(key);
   if(!x)d.active=key
  },()=>{if(!x){lastSaved=null;main.scrollTop=0}})
 })
}
function dhikrHistory(id,limit=30){
 const one=id&&dhikr(id),list=one?[one]:dhikrAll(),t=dhikrTotals(db,list.map(x=>x.id),today()),n=one?onCounter(id):0;
 const entries=list.flatMap(x=>(beads().log[x.id]||[]).map(([at,count],i)=>({x,at,count,i}))).sort((a,b)=>b.at.localeCompare(a.at)||b.i-a.i);
 modal(one?esc(one.name):tr('Tasbeeh history'),`<div class="bead-stats">${[[tr('Today'),t.today],[tr('7 days'),t.week],[tr('This month'),t.month],[tr('All time'),t.total]].map(([label,v])=>`<div><small>${label}</small><b>${nfmt(v)}</b></div>`).join('')}</div>
 ${n?`<small>${tr('{0} still on the counter. Save & reset adds them here.',counts(n))}</small>`:''}
 ${btn('dhikrAdd',`${icon('add')} ${tr('Add a count by hand')}`,'soft full',id||'')}
 <div class="dhikr-log">${entries.slice(0,limit).map(({x,at,count,i})=>`<div class="row"><div class="grow"><b>${one?'':esc(x.name)+' · '}${nfmt(count)}</b><p class="small">${esc(stampText(at))}</p></div>${btn('dhikrDrop',tr('Delete'),'text',[x.id,i,at,count].join('|'),`aria-label="${tr('Delete {0} from {1}',count,esc(stampText(at)))}"`)}</div>`).join('')||`<p class="small">${tr('Nothing saved yet. Count, then tap Save & reset.')}</p>`}</div>
 ${entries.length>limit?btn('dhikrMore',`${tr('Show more')} · ${tr('{0} older',entries.length-limit)}`,'soft full',(id||'')+'|'+(limit+100)):''}
 ${btn('close',tr('Done'),'primary')}
 ${one&&entries.length?btn('dhikrWipe',tr('Delete all of this history'),'text',id):''}`)
}
function addCount(id){
 const chosen=dhikr(id)||shownDhikr();
 modal(tr('Add a count'),`<p class="small">${tr('For anything you counted on beads, on your fingers or in another app.')}</p>
 <label>${tr('Tasbeeh')}<select name="item" required>${options([['+',tr('+ New tasbeeh')],...dhikrAll().map(x=>[x.id,x.name])],chosen.id)}</select></label>
 <div id="freshName" hidden>${field(tr('Name of the new tasbeeh'),'fresh','','text',`maxlength="80" placeholder="${tr('e.g. Ya Lateef')}"`)}</div>
 ${field(tr('Count'),'count','','number','required min="1" max="999999" step="1" inputmode="numeric"')}
 ${field(tr('Date'),'day',today(),'date','required min="1900-01-01" max="'+today()+'"')}`,tr('Add to total'),f=>{
  const n=wholeNumber(f.count,tr('the count'),maxCount),now=stampNow();
  if(!n)throw Error(tr('Enter a count of 1 or more.'));
  checkedDate(f.day,today());
  const fresh=f.item==='+',id=fresh?makeId():f.item,name=fresh?freeName(f.fresh):'';
  if(!fresh&&!dhikr(id))throw Error(tr('Choose a tasbeeh.'));
  commit(()=>{if(fresh)dhikrOf(db).own.push({id,name,ar:'',note:''});(dhikrOf(db).log[id]??=[]).push([f.day===today()?now:f.day,n]);lastSaved=null},()=>dhikrHistory(id))
 });
 const item=sheet.querySelector('[name=item]');
 item.onchange=()=>{
  $('#freshName').hidden=item.value!=='+';
  if(item.value==='+')sheet.querySelector('[name=fresh]').focus()
 }
}
function dhikrAction(a,v){
 if(a==='dhikrTap')countTap(1);
 else if(a==='dhikrLess')countTap(-1);
 else if(a==='dhikrPick')commit(()=>{dhikrOf(db).active=v;lastSaved=null},()=>main.scrollTop=0);
 else if(a==='dhikrSave'){
  const {id}=shownDhikr(),n=onCounter(id);
  if(n)commit(()=>{saveDhikr(db,id);const list=db.dhikr.log[id];lastSaved={id,n,at:list.at(-1)[0],size:list.length}})
 }else if(a==='dhikrReturn'){
  if(canReturn(v))commit(()=>{returnDhikr(db,v);lastSaved=null})
 }else if(a==='dhikrStill')commit(()=>{const d=dhikrOf(db);d.still=!d.still});
 else if(a==='dhikrNew')dhikrForm();
 else if(a==='dhikrEdit')dhikrForm(v);
 else if(a==='dhikrLog')dhikrHistory(v);
 else if(a==='dhikrMore'){const [id,limit]=v.split('|'),top=sheet.scrollTop;dhikrHistory(id,+limit);sheet.scrollTop=top}
 else if(a==='dhikrAdd')addCount(v);
 else if(a==='dhikrDrop'){
  const [id,i,at,n]=v.split('|'),x=dhikr(id);
  modal(tr('Delete this count?'),`<p>${tr('{0} of {1} from {2} will be taken off its total. This cannot be undone.',counts(+n),esc(x.name),esc(stampText(at)))}</p>${btn('dhikrLog',tr('Keep it'),'soft',id)}`,tr('Delete'),()=>
   commit(()=>{dropDhikr(db,id,+i,at,+n);lastSaved=null},()=>dhikrHistory(id)))
 }else if(a==='dhikrWipe'){
  const x=dhikr(v),t=dhikrTotals(db,[v],today());
  modal(tr('Delete all of this history?'),`<p>${t.times===1?tr('All {0} saved entry of {1}, {2} in total, will be deleted. This cannot be undone.',t.times,esc(x.name),counts(t.total)):tr('All {0} saved entries of {1}, {2} in total, will be deleted. This cannot be undone.',t.times,esc(x.name),counts(t.total))}</p>${btn('dhikrLog',tr('Keep my history'),'soft',v)}`,tr('Delete history'),()=>
   commit(()=>{delete dhikrOf(db).log[v];lastSaved=null}))
 }else if(a==='dhikrRemove'){
  const x=dhikr(v),t=dhikrTotals(db,[v],today()),total=t.total+onCounter(v);
  modal(tr('Delete this tasbeeh?'),`<p>${total?tr('{0} will be deleted, along with its history of {1}. To keep the history, choose Hide from the list instead. This cannot be undone.',esc(x.name),counts(total)):tr('{0} will be deleted. This cannot be undone.',esc(x.name))}</p>${btn('dhikrEdit',tr('Keep it'),'soft',v)}`,total?tr('Delete with its history'):tr('Delete'),()=>
   commit(()=>{
    const d=dhikrOf(db);
    d.own=d.own.filter(y=>y.id!==v);d.hidden=d.hidden.filter(y=>y!==v);
    delete d.log[v];delete d.now[v];delete d.goals[v];
    if(d.active===v)delete d.active;
    lastSaved=null
   }))
 }else return false;
 return true
}

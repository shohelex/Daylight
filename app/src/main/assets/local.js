'use strict';
function banglaDate(iso){
 const [y,m,d]=iso.split('-').map(Number),origin=y-Number(m<4||(m===4&&d<14));
 let n=(Date.UTC(y,m-1,d)-Date.UTC(origin,3,14))/86400000;
 const months=['বৈশাখ','জ্যৈষ্ঠ','আষাঢ়','শ্রাবণ','ভাদ্র','আশ্বিন','কার্তিক','অগ্রহায়ণ','পৌষ','মাঘ','ফাল্গুন','চৈত্র'];
 const counts=[31,31,31,31,31,31,30,30,30,30,new Date(Date.UTC(origin+1,1,29)).getUTCMonth()===1?30:29,30];
 let i=0;while(i<11&&n>=counts[i])n-=counts[i++];
 return (n+1+' '+months[i]+' '+(origin-593)).replace(/\d/g,v=>'০১২৩৪৫৬৭৮৯'[v]);
}
function nearest(lat,lon){
 const scale=Math.cos(lat*Math.PI/180);
 let best=null,dist=Infinity;
 for(const t of catalog.towns){
  const dx=Math.abs(lon-t[2]),dd=(lat-t[1])**2+(Math.min(dx,360-dx)*scale)**2;
  if(dd<dist){dist=dd;best=t}
 }
 return {town:best,km:111*Math.sqrt(dist)}
}
let nearbyKey='',nearbyCity='';
function placeLabel(p){
 if(!p)return db.place?.mode==='auto'?tr('Locate me'):tr('Set location');
 if(!['auto','custom'].includes(db.place?.mode))return p.name;
 const id=p.lat+','+p.lon;
 if(nearbyKey!==id){
  const {town,km}=nearest(p.lat,p.lon);
  const metro=cities.find(([,lat,lon])=>Math.hypot(p.lat-lat,(p.lon-lon)*Math.cos(lat*Math.PI/180))*111<12);
  nearbyKey=id;nearbyCity=metro?tr(metro[0]):km<=35?town[0]:p.name;
 }
 return nearbyCity;
}
function calendarDays(now,zone,data){
 const civil=zoneDate(zone,now);
 const solar=Number.isFinite(+data?.sunrise)&&Number.isFinite(+data?.sunset)&&data.sunrise<data.sunset&&
  zoneDate(zone,data.sunrise)===civil&&zoneDate(zone,data.sunset)===civil;
 return {civil,solar,bangla:solar&&now<data.sunrise?plus(civil,-1):civil,hijri:solar&&now>=data.sunset?plus(civil,1):civil};
}
const lunarFormat=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{timeZone:'UTC',day:'numeric',month:'numeric',year:'numeric'});
function ummAlQura(day){
 const parts=lunarFormat.formatToParts(new Date(day+'T12:00:00Z')),number=type=>parseInt(parts.find(item=>item.type===type).value,10);
 return {day:number('day'),month:number('month'),year:number('year')}
}
// In Bangladesh, Automatic is already one day after Umm al-Qura, so an older choice of -1 means the same. 3 is Umm al-Qura itself.
function hijriOffset(zone){
 const n=[-2,-1,1,2,3].includes(db.profile?.hijri)?db.profile.hijri:0;
 return isDhaka(zone)&&n===-1?0:n
}
// Bangladesh keeps its months one day after the Umm al-Qura calendar, as both Eids show year after year.
const usualOffset=zone=>{const n=hijriOffset(zone);return n===3?0:n||(isDhaka(zone)?-1:0)};
const isLunar=m=>!!m&&/^\d{4}-\d\d-\d\d$/.test(m.date)&&[[m.day,1,30],[m.month,1,12],[m.year,1350,1580]].every(([n,low,high])=>Number.isInteger(n)&&n>=low&&n<=high);
// A month has 29 or 30 days, so it can begin on two or three evenings. Every check removes the days that cannot be right:
// the calendar, the crescent at sunset, the length of the month before, and the dates published online.
// One day left means the start is settled. The user's own answer always comes first.
const ownMoon=()=>isLunar(db.profile?.moon)?db.profile.moon:null;
const dayOne=known=>plus(known.date,1-known.day);
// The first day an answer decides: the 30th settles the month after it.
const begins=known=>known.day===30?plus(known.date,1):dayOne(known);
// The answer before the latest one keeps its own month.
const ownMoons=()=>[db.profile?.moon,db.profile?.moon?.was].filter(isLunar);
const calendarDay=(day,zone)=>ummAlQura(plus(day,usualOffset(zone)));
// Bangladesh decides for the whole country. Elsewhere the crescent is worked out for the chosen place.
function moonPlace(zone){
 if(isDhaka(zone))return [23.81,90.41];
 const place=db.place?placeFor(db.place,positionFix):null;
 return place?.zone===zone?[+(+place.lat).toFixed(1),+(+place.lon).toFixed(1)]:null
}
// The first day announced in Bangladesh, which the developer enters on the Daylight website. A date that cannot be right is ignored.
function announcedStart(first,zone){
 if(!isDhaka(zone)||!moonBridge||!moonCache.bd||db.profile?.moonOff||hijriOffset(zone))return '';
 const said=(month,year)=>{const d=moonCache.announced?.[year+'-'+String(month).padStart(2,'0')];return /^\d{4}-\d\d-\d\d$/.test(d)?d:''};
 const {month,year}=calendarDay(first,zone),day=said(month,year),before=month===1?said(12,year-1):said(month-1,year);
 return day&&Math.abs(diff(first,day))<=1&&(!before||[29,30].includes(diff(before,day)))?day:''
}
// Online dates as the first day of a month. Bangladesh has begun its months one day after Saudi Arabia.
function onlineStarts(zone){
 const bd=isDhaka(zone),{result:r,saudi:s}=moonCache,list=[];
 if(!moonBridge||db.profile?.moonOff||hijriOffset(zone)||bd!==!!moonCache.bd)return list;
 const add=(known,source,late)=>{list.push({source,first:plus(dayOne(known),late),seen:known.day});if(known.day===30)list.push({source,first:plus(known.date,1+late),seen:0})};
 if(isLunar(r)&&!(bd&&r.source==='calculated'))add(r,r.source,0);
 if(bd&&isLunar(s))add(s,'saudi',1);
 return list
}
let startMemo=new Map(),startState='';
function monthStarts(first,zone,deep=2){
 const key=first+zone+deep;if(startMemo.has(key))return startMemo.get(key);
 const near=day=>Math.abs(diff(first,day))<=2,keep=(days,by,show)=>{const found={days,by,show:show||days[0]};startMemo.set(key,found);return found};
 for(const own of ownMoons())for(const start of [dayOne(own),begins(own)])if(near(start))return keep([start],'own');
 const said=announcedStart(first,zone);if(said)return keep([said],'announced');
 const last=plus(first,-1),before=deep?monthStarts(plus(last,1-calendarDay(last,zone).day),zone,deep-1).days:[];
 const length=day=>before.length===1?diff(before[0],day):0,fits=day=>!length(day)||length(day)===29||length(day)===30;
 const votes=onlineStarts(zone).filter(v=>near(v.first)),place=moonPlace(zone),left=[];
 for(const day of [-1,0,1].map(n=>plus(first,n)).filter(fits)){
  const see=place&&crescent(plus(day,-1),...place)?.see||'maybe',full=length(day)===30;
  // Bangladesh has not begun a month early after an evening when the crescent was only hard to see.
  if(!full&&(see==='no'||(see==='maybe'&&day<first)))continue;
  left.push(day);if(see==='yes'||full)break
 }
 // A day that the calendar or a published date names stays possible, so a disagreement never settles anything.
 const agreed=left.length===1&&left[0]===first,vote=votes.find(v=>v.source!=='saudi');
 for(const day of [first,...votes.map(v=>v.first)])if(fits(day)&&!left.includes(day))left.push(day);
 // From the third day of a month, the Saudi date is an announcement and no longer a forecast.
 const told=votes.find(v=>v.seen>2&&(v.source==='saudi'||(v.source==='calculated'&&zone==='Asia/Riyadh')));
 if(left.length>1&&told&&votes.every(v=>v.first===told.first)&&left.includes(told.first))return keep([told.first],'checked');
 return keep(left.sort(),left.length===1?'checked':'',left.length===1?left[0]:!agreed&&vote&&left.includes(vote.first)?vote.first:left.includes(first)?first:left[0])
}
// The calendar's months around a day, each with its possible first days and the one to show.
function monthsNear(day,zone){
 const state=moonState()+JSON.stringify([db.place,positionFix?.lat,positionFix?.lon]);
 if(state!==startState){startState=state;startMemo=new Map()}
 const now=calendarDay(day,zone),first=plus(day,1-now.day),last=plus(first,-1),was=calendarDay(last,zone);
 let next=plus(first,29);if(calendarDay(next,zone).day!==1)next=plus(next,1);
 return [[plus(last,1-was.day),was],[first,now],[next,calendarDay(next,zone)]].map(([start,{month,year}])=>{
  const {days,by,show}=monthStarts(start,zone),vote=onlineStarts(zone).find(v=>v.source!=='saudi'&&v.first===show);
  return {month,year,days,by,calendar:start,show,from:by||vote?.source||'estimate'}
 })
}
function lunarOn(day,zone){
 const months=monthsNear(day,zone),at=months.findLastIndex(m=>m.show<=day),m=months[Math.max(0,at)],next=months[at+1];
 const n=diff(m.show,day)+1;
 if(n>30&&next)return {day:1,month:next.month,year:next.year,source:'estimate',sure:false};
 return {day:n,month:m.month,year:m.year,source:m.from,sure:m.days.length===1&&!(next&&next.days.some(d=>d<=day))}
}
// No fast on the two Eids and the three days of Tashriq. It becomes a question only while the checks leave both answers open.
function noFast(day,zone){
 const months=monthsNear(day,zone),l=lunarOn(day,zone),fitr=months.find(m=>m.month===10),adha=months.find(m=>m.month===12);
 const found=(name,month,ask,no)=>({day:month===10?1:l.month===12?l.day:10,month,year:(month===10?fitr:adha).year,source:(month===10?fitr:adha).from,date:day,name,ask,no});
 if(fitr?.days.includes(day)&&day<=fitr.show){
  const before=months[months.indexOf(fitr)-1];
  return found(tr('Eid al-Fitr'),10,day!==fitr.show||fitr.days.some(d=>d>day),before?Math.min(30,diff(before.show,day)+1):30)
 }
 // Nobody answered on the first evening, so the day after can still be Eid. It is asked once more.
 if(fitr?.days.length>1&&fitr.days.includes(day))return found(tr('Eid al-Fitr'),10,true,2);
 if(!adha)return null;
 const n=diff(adha.show,day)+1,could=adha.days.map(d=>diff(d,day)+1);
 if(n>10&&n<14)return found(tr('Day of Tashriq'),12,false);
 if(n===10||(n===9&&could.includes(10)))return found(tr('Eid al-Adha'),12,n===9||could.some(d=>d<10),9);
 return null
}
const isBanned=(day,zone)=>{const b=noFast(day,zone);return !!b&&!b.ask};
const moonState=()=>JSON.stringify([db.profile?.hijri,db.profile?.moon,db.profile?.moonOff,moonCache.result,moonCache.saudi,moonCache.bd,moonCache.announced]);
// The day after the 29th is the 30th or the first of the next month, in every month of the year.
function monthEnd(day,zone){
 const months=monthsNear(day,zone),at=months.findIndex((m,i)=>i&&plus(months[i-1].show,29)===day);
 if(at<0||![day,plus(day,1)].includes(months[at].show))return null;
 const {month,year,days,by,show}=months[at],old=months[at-1];
 return {first:show===day,ask:days.length>1&&days.includes(day),by,next:{day:1,month,year},last:{day:30,month:old.month,year:old.year}}
}
function saveMoon(moon,text){
 const old=ownMoon(),adha=m=>m.month===12&&(m.day===9||m.day===10);
 // A second answer to the same question replaces the first. An answer for another month stays behind it.
 const same=old&&adha(old)===adha(moon)&&Math.abs(diff(begins(old),begins(moon)))<=2;
 const {was,...last}=old||{},keep=same?was:old?last:null;
 commit(()=>db.profile={...db.profile,moon:keep?{...moon,was:keep}:moon},()=>notify(text))
}
function answerMoon(value){
 const [date,day,month,year]=value.split('|'),moon={date,day:+day,month:+month,year:+year};
 if(isLunar(moon))saveMoon(moon,tr('Saved. {0} is {1}.',fmt(date),num(day)+' '+hijriMonths[month-1]))
}
function undoMoon(){
 commit(()=>{const {moon,...rest}=db.profile||{};db.profile=isLunar(moon?.was)?{...rest,moon:moon.was}:rest},()=>notify(tr('Your answer was removed.')))
}
function answerEid(date,yes){
 const zone=schedule()?.place?.zone||deviceZone(),b=noFast(date,zone);
 if(!b?.no)return updatePanel();
 const [day,month]=b.month===12?[yes?10:b.no,12]:yes?[1,10]:[b.no,b.no===2?10:9];
 saveMoon({date,day,month,year:b.year},yes?tr('{0} saved. No fast that day.',b.name):tr('Saved. The Hijri date is {0} on {1}.',num(day)+' '+hijriMonths[month-1],short(date)))
}
// Each check in words, for the month whose first day matters on this day.
function moonChecks(day,zone){
 const months=monthsNear(day,zone),ban=noFast(day,zone),now=months.findLast(x=>x.show<=day)||months[0],next=months[months.indexOf(now)+1];
 // From the 29th the next month is the one to settle.
 const m=ban?months.find(x=>x.month===ban.month):next&&diff(now.show,day)>27?next:now;
 const at=months.indexOf(m),before=months[at-1],place=moonPlace(zone),eve=plus(m.show,-1),rows=[],votes=onlineStarts(zone).filter(v=>Math.abs(diff(m.calendar,v.first))<=2);
 const row=(mark,name,text)=>rows.push([mark,name,text]);
 if(m.by==='own')row('yes',tr('Your answer'),tr('{0} begins {1}',hijriMonths[m.month-1],fmt(m.show)));
 const said=announcedStart(m.calendar,zone);
 if(isDhaka(zone)&&moonBridge&&!db.profile?.moonOff&&!hijriOffset(zone))row(!said?'none':said===m.show?'yes':'no',tr('Announcement'),said?fmt(said):tr('Not entered yet'));
 row(m.calendar===m.show?'yes':'no',tr('Calendar'),tr('Umm al-Qura')+(usualOffset(zone)?(usualOffset(zone)<0?' + ':' − ')+(Math.abs(usualOffset(zone))>1?tr('{0} days',Math.abs(usualOffset(zone))):tr('{0} day',1)):'')+': '+fmt(m.calendar));
 const seen=place&&crescent(eve,...place),earlier=place&&crescent(plus(eve,-1),...place);
 row(!seen?'none':seen.see,tr('New moon'),!seen?tr('Needs your location'):tr((seen.see==='yes'?'Easy to see on {0}':seen.see==='no'?'Cannot be seen on {0}':'Hard to see on {0}')+(seen.lag?', sets {1} min after the sun':', sets before the sun'),fmt(eve),seen.lag)+(lang==='en'?'. ':' · ')+(earlier?.see==='no'?tr('Not possible the evening before'):earlier?.see==='yes'?tr('Also possible the evening before'):tr('Hard to see the evening before')));
 if(before)row(before.days.length===1?'yes':'none',tr('Month before'),before.days.length===1?tr('{0} has {1} days',hijriMonths[before.month-1],diff(before.show,m.show)):tr('Its first day is not settled'));
 const online=(source,name)=>{const list=votes.filter(v=>source.includes(v.source));row(!list.length?'none':list.every(v=>v.first===m.show)?'yes':'no',name,!list.length?tr('No date yet'):fmt(list[list.length-1].first))};
 if(moonBridge&&!db.profile?.moonOff){if(isDhaka(zone)){online(['bd','regional'],tr('Bangladesh date online'));online(['saudi'],tr('Saudi date + 1 day'))}else online(['calculated'],tr('Saudi date online'))}
 const choices=[-1,0,1].map(n=>plus(m.show,n)).filter(d=>d===m.show||before?.days.length!==1||[29,30].includes(diff(before.show,d)));
 const latest=ownMoon(),undo=m.by==='own'&&!!latest&&Math.abs(diff(m.show,begins(latest)))<=2;
 return {rows,choices,undo,month:m.month,year:m.year,show:m.show,own:m.by==='own',by:m.by,settled:m.days.length===1,title:num(1)+' '+hijriMonths[m.month-1]+' '+num(m.year)+' · '+fmt(m.show)}
}
const checkList=(day,zone,edit=true)=>{const {rows,settled,title,own,by,choices,undo,month,year,show}=moonChecks(day,zone);
 return `<div class="moon-checks"><b>${title}</b><small>${own?tr('You set this date.'):by==='announced'?tr('Announced in Bangladesh.'):settled?tr('The checks agree.'):tr('The checks do not agree yet.')}</small><dl>${rows.map(([mark,name,text])=>`<div class="check-${mark}"><dt><i aria-label="${({yes:tr('Agrees'),no:tr('Differs'),maybe:tr('Uncertain'),none:tr('Not available')})[mark]}">${({yes:'✓',no:'✕',maybe:'?',none:'–'})[mark]}</i>${name}</dt><dd>${text}</dd></div>`).join('')}</dl>${edit?`<small>${tr('Announced on another day? Choose the first day of {0}.',hijriMonths[month-1])}</small><div class="moon-days">${choices.map(d=>btn('moon',fmt(d),'chip'+(d===show?' active':''),[d,1,month,year].join('|'),`aria-pressed="${d===show}"`)).join('')}</div>${undo?btn('eidUndo',tr('Undo my answer'),'soft full'):''}`:''}</div>`};
const hijriMonths=[tr('Muharram'),tr('Safar'),tr('Rabi al-Awwal'),tr('Rabi al-Thani'),tr('Jumada al-Awwal'),tr('Jumada al-Thani'),tr('Rajab'),tr('Sha’ban'),tr('Ramadan'),tr('Shawwal'),tr('Dhu al-Qadah'),tr('Dhu al-Hijjah')];
const arabicMonths=['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة'];
function localHeader(data=schedule()){
 const now=new Date(),zone=data?.place?.zone||deviceZone();
 const days=calendarDays(now,zone,data),fmtTime=style=>inOrder(now.toLocaleTimeString(style,{timeZone:zone,...(style===locale?hourStyle:{hour:'numeric',minute:'2-digit',hour12:true})}));
 const hour=Number(now.toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).slice(0,2));
 // Night lasts until Fajr, or 5 AM without a timetable. Before 3 AM is never morning, even where Fajr is earlier.
 const night=hour<3||(days.solar&&data.values[0]<data.sunrise?now<data.values[0]:hour<5);

 const arabic=db.profile?.dateLanguage==='ar',months=arabic?arabicMonths:hijriMonths;
 const lunarDay=lunarOn(days.hijri,zone),published=!['calculated','estimate'].includes(lunarDay.source);
 const digits=arabic?String:num,hijriText=digits(lunarDay.day)+' '+months[lunarDay.month-1]+' '+digits(lunarDay.year);
 const moon=arabic?hijriText.replace(/\d/g,x=>'٠١٢٣٤٥٦٧٨٩'[x])+' هـ':tr('{0} AH',hijriText);
 const name=String(db.profile?.name||google.name||'').slice(0,32),greeting=night||hour>=17?tr('Good evening'):hour<12?tr('Good morning'):tr('Good afternoon');
 return `<div class="between"><div class="hero-actions">${btn('place',icon('pin')+'<span>'+esc(placeLabel(data?.place))+'</span>','jewel city','',`aria-label="${tr('Location and prayer settings')}"`)}</div><div class="hero-actions">${btn('words',icon('globe'),'jewel','',`aria-label="${languageLabel()}"`)}${btn('look',icon('look'),'jewel','',`aria-label="${tr('Appearance')}"`)}${btn('backup',`${icon('cloud')} ${tr('Backup')}`,'jewel')}</div></div>
 ${btn('profile',`<h1>${name?tr('{0}, {1}!',greeting,esc(name)):greeting}</h1>${icon('edit')}`,'salute','',`aria-label="${tr('Edit greeting and Hijri date')}"`)}
 <div class="clocks">
 <div><span>${now.toLocaleDateString(lang==='en'?'en-GB':locale,{timeZone:zone,weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span><b>${fmtTime(locale)}</b></div>
 <div lang="bn"><span>${banglaDate(days.bangla)}</span><b>${fmtTime('bn-BD-u-nu-beng').replace(/\s*(AM|PM)/i,'')+' '+(hour<5?'রাত':hour<12?'সকাল':hour<15?'দুপুর':hour<18?'বিকেল':hour<20?'সন্ধ্যা':'রাত')}</b></div>
 <div><span lang="${arabic?'ar':lang}" dir="${arabic||rtl?'rtl':'ltr'}">${published?'':'≈ '}${moon}</span><b lang="ar" dir="rtl">${fmtTime('ar-EG-u-nu-arab')}</b></div>
 <small>${days.solar&&lunarDay.source!=='estimate'?moonLabel(lunarDay.source):''}</small>${days.solar?'':`<small>${tr('Set location for sunrise and sunset dates')}</small>`}</div>`;
}
const hijriToday=()=>{const data=schedule();return calendarDays(new Date(),data?.place?.zone||deviceZone(),data).hijri};
function profileForm(){
 // Each adjustment with the date it gives, because Automatic already includes a day in Bangladesh.
 const zone=schedule()?.place?.zone||deviceZone(),day=hijriToday();
 const bd=isDhaka(zone),chosen=hijriOffset(zone),gives=n=>{const l=n||chosen?ummAlQura(plus(day,n===3?0:n||(bd?-1:0))):lunarOn(day,zone);return ' · '+num(l.day)+' '+hijriMonths[l.month-1]};
 const shifts=(bd?[[-2,tr('−1 day')],[0,tr('Automatic')],[3,tr('+1 day')],[1,tr('+2 days')],[2,tr('+3 days')]]:[[-2,tr('−2 days')],[-1,tr('−1 day')],[0,tr('Automatic')],[1,tr('+1 day')],[2,tr('+2 days')],[3,tr('Umm al-Qura')]]).filter(([n])=>n===chosen||n!==(bd?2:3));
 modal(tr('Your greeting'),`${field(tr('Preferred name'),'first',db.profile?.name||google.name||'','text',`maxlength="32" placeholder="${tr('Your first name')}"`)}<label>${tr('Hijri date language')}<select name="lang">${options(lang==='ar'?[[db.profile?.dateLanguage||'en','العربية']]:[['en',languages.find(l=>l[0]===lang)[1]],['ar','العربية']],db.profile?.dateLanguage||'en')}</select></label><label>${tr('Hijri date adjustment')}<select name="adjust">${options(shifts.map(([n,label])=>[String(n),label+gives(n)]),String(chosen))}</select></label>
 ${moonBridge?`<label class="checkline"><input type="checkbox" name="onlineMoon" ${db.profile?.moonOff?'':'checked'}>${tr('Check Hijri date online')}</label><small>${esc(moonStatusText())}</small><small>${tr('With a timetable, Daylight checks at sunset and next morning. At the end of a month it also checks 20 and 40 minutes after sunset, at 7, 8 and 10 pm and at 8 am. Android may delay a check. Opening the app catches up. In Bangladesh, the announced first day comes from the Daylight website and counts before the other checks. Regional dates come from BD Hijri Dates or The Islamic Information, and AlAdhan gives the Saudi date to compare. Elsewhere AlAdhan gives the Saudi date. Only the date is queried. A manual offset overrides these results.')}</small>`:''}
 <small>${tr('English changes at local midnight, Bangla at sunrise and Hijri at sunset. Without a usable timetable, all three use midnight. Bangla follows Bangladesh’s revised calendar. The estimate follows Umm al-Qura, and in Bangladesh one day later. An adjustment moves every month. To correct one month, choose its first day below.')}</small>${checkList(day,zone)}`,tr('Save'),f=>commit(()=>db.profile={...(db.profile?.moon&&+f.adjust===chosen?{moon:db.profile.moon}:{}),name:f.first.trim(),hijri:+f.adjust,dateLanguage:f.lang,moonOff:moonBridge?!f.onlineMoon:!!db.profile?.moonOff}));
}
function mapControls(){
 return `<div class="location-map"><canvas id="cityMap" width="720" height="360" aria-label="${tr('Regional map. Tap to set a manual pin or enter coordinates below.')}"></canvas>
 <div class="between">${btn('zoomOut','−','soft')}<small id="mapNote"></small>${btn('zoomIn','+','soft')}</div>
 <small>${tr('Tap to place a manual pin. Check the suggested time zone. Map © GeoNames')} · ${'Natural Earth'}</small></div>`;
}
function attachMap(picker,showCoords){
 const canvas=$('#cityMap'),ctx=canvas.getContext('2d'),form=picker.form;
 let span=2.5,center,width;
 const lng=x=>((x+540)%360)-180;
 function draw(){
  if(!canvas.isConnected)return;
  const point=picker.value==='custom'?{lat:+form.lat.value,lon:+form.lon.value}:placeFor({mode:picker.value},positionFix);
  const located=point&&Number.isFinite(point.lat)&&Number.isFinite(point.lon);
  center=located?point:{lat:15,lon:0};
  width=located?span:360;const scale=720/width,cos=Math.max(.23,Math.cos(center.lat*Math.PI/180));
  const x=lon=>360+lng(lon-center.lon)*scale,y=lat=>180+(center.lat-lat)*scale/cos;
  ctx.fillStyle='#badbd7';ctx.fillRect(0,0,720,360);ctx.fillStyle='#f5e6c9';ctx.strokeStyle='#bdac93';ctx.lineWidth=1.3;
  for(const ring of catalog.land){
   ctx.beginPath();let last;
   for(const [lon,lat] of ring){let xx=x(lon),yy=y(lat);if(last===undefined||Math.abs(xx-last)>360*scale*.49)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);last=xx}
   ctx.closePath();ctx.fill();ctx.stroke();
  }
  const drawn=[];ctx.fillStyle='#473343';ctx.font='bold 20px sans-serif';ctx.textAlign='center';
  for(const town of catalog.towns){
   let xx=x(town[2]),yy=y(town[1]);if(xx<45||xx>675||yy<35||yy>343)continue;
   if(drawn.some(([a,b])=>Math.abs(xx-a)<133&&Math.abs(yy-b)<49))continue;
   ctx.beginPath();ctx.arc(xx,yy,4,0,Math.PI*2);ctx.fill();
   ctx.fillText(town[0],xx,yy-10,125);drawn.push([xx,yy]);if(drawn.length>=13)break;
  }
  if(located){
   ctx.beginPath();ctx.arc(360,180,13,0,Math.PI*2);ctx.fillStyle='#8a284b';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=5;ctx.stroke()
  }
  $('#mapNote').textContent=located?num(center.lat.toFixed(3)+'°, '+center.lon.toFixed(3)+'°'):picker.value==='auto'?fixState?missingLocation():tr('Save to request phone location'):tr('Choose a location');
 }
 canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect();
  const lon=lng(center.lon+((e.clientX-r.left)/r.width-.5)*width);
  const lat=Math.min(90,Math.max(-90,center.lat-( (e.clientY-r.top)/r.height-.5)*width*.5*Math.max(.23,Math.cos(center.lat*Math.PI/180))));
  picker.value='custom';picker.onchange();form.lat.value=lat.toFixed(5);form.lon.value=lon.toFixed(5);
  form.zone.value=nearest(lat,lon).town[3];draw()
 };
 picker.addEventListener('change',draw);form.lat.onchange=form.lon.onchange=draw;
 canvas.repaint=draw;
 form.querySelector('[data-act=zoomIn]').onclick=e=>{e.stopPropagation();span=Math.max(.15,span/2);draw()};
 form.querySelector('[data-act=zoomOut]').onclick=e=>{e.stopPropagation();span=Math.min(180,span*2);draw()};
 draw()
}
const moonBridge=window.DaylightMoon;
let moonCache={},moonKey='';
function isDhaka(zone){return zone==='Asia/Dhaka'||zone==='Asia/Dacca'}
function moonLabel(source){
 return ({regional:`${tr('Bangladesh calendar')} · ${tr('regional')}`,bd:`${tr('Bangladesh calendar')} · ${'BD Hijri'}`,calculated:`${tr('Calculated')} · ${'AlAdhan'}`,own:tr('Hijri date set by you'),announced:tr('Announced in Bangladesh'),checked:`${tr('Checked')} · ${tr('calendar and moon agree')}`})[source]||tr('Estimate')
}
function moonStatusText(){
 const r=moonCache.result;
 if(db.profile?.moonOff)return tr('Online checking is off.');
 if(!r)return tr('Using an estimated date until an online result is available.');
 return moonLabel(r.source)+' · '+inOrder(new Date(r.checked).toLocaleString(phoneLocale))+(moonCache.ok?'':` · ${tr('Last attempt failed.')}`)
}
// The clock on the wall in another time zone, and the moment it shows a given hour.
const wallClock=(at,zone)=>new Date(at).toLocaleString('sv-SE',{timeZone:zone}).replace(' ','T');
function hourAt(day,hour,zone){
 const want=Date.parse(day+'T'+String(hour).padStart(2,'0')+':00:00Z');let at=want;
 for(let i=0;i<2;i++)at+=want-Date.parse(wallClock(at,zone)+'Z');
 return at
}
// The evenings on which a month can end, with a day to spare on both sides.
const monthEnds=(day,zone)=>{const n=calendarDay(day,zone).day;return n>=28||n<=2};
// Every day after sunrise and at sunset. At the end of a month also 20 and 40 minutes after sunset, at 7, 8 and 10 pm, when the moon is announced, and at 8 am.
function moonTimes(place,setting,now){
 const iso=zoneDate(place.zone,now),times=[];
 for(const day of range(iso,42)){
  const noon=new Date(day+'T12:00:00');
  try{
   const t=timesFor(setting,place,new Date(+noon+diff(zoneDate(place.zone,noon),day)*86400000));
   if(t.local!==day||!Number.isFinite(+t.sunset))continue;
   const tomorrow=plus(day,1);
   times.push([+t.sunrise+300000,day],[+t.sunset,tomorrow]);
   if(!monthEnds(day,place.zone))continue;
   for(const minutes of [20,40])times.push([+t.sunset+minutes*60000,tomorrow]);
   for(const hour of [19,20,22]){const at=hourAt(day,hour,place.zone);if(at>+t.sunset+300000)times.push([at,tomorrow])}
   const morning=hourAt(day,8,place.zone);if(morning>+t.sunrise+600000&&morning<+t.sunset)times.push([morning,day])
  }catch{}
 }
 const target=calendarDays(now,place.zone,timesFor(setting,place,now)).hijri;
 // Around the end of a month, opening the app asks again until the announcement is there.
 const waiting=isDhaka(place.zone)&&monthEnds(target,place.zone)&&!monthsNear(target,place.zone).some(m=>m.by==='announced'&&Math.abs(diff(m.show,target))<=3)&&Math.abs(+now-(moonCache.last||0))>900000;
 if(!times.some(([at])=>at<=+now)||moonCache.result?.date!==target||moonCache.bd!==isDhaka(place.zone)||waiting)times.push([+now,target]);
 return times.sort((a,b)=>a[0]-b[0])
}
function syncMoon(){
 if(!moonBridge||!db)return;
 if(db.profile?.moonOff||!db.place){
  if(moonKey!=='off'){moonKey='off';moonCache={};moonBridge.plan('{"enabled":false}')}
  return
 }
 const place=placeFor(db.place,positionFix);if(!place)return;
 // At the end of a month the hour is part of the key, so an open app catches up on a check that Android delayed.
 const now=new Date(),wall=wallClock(now,place.zone),token=[wall.slice(0,monthEnds(wall.slice(0,10),place.zone)?13:10),place.zone,place.lat.toFixed(2),place.lon.toFixed(2),db.place.method].join('|');
 if(token===moonKey)return;
 moonKey=token;
 try{
  moonCache=JSON.parse(moonBridge.status());
  const times=moonTimes(place,db.place,now);
  moonBridge.plan(JSON.stringify({enabled:true,bd:isDhaka(place.zone),times}))
 }catch{moonKey=''}
}
window.moonUpdated=()=>{
 if(moonBridge)try{
  const before=moonState();moonCache=JSON.parse(moonBridge.status());updatePanel();
  // A new date can move the days without a fast, and with them the Suhoor and Iftar alerts.
  if(before!==moonState())syncReminders()
 }catch{}
};


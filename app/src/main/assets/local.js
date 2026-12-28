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
 if(!p)return db.place?.mode==='auto'?'Locate me':'Set location';
 if(!['auto','custom'].includes(db.place?.mode))return p.name;
 const id=p.lat+','+p.lon;
 if(nearbyKey!==id){
  const {town,km}=nearest(p.lat,p.lon);
  const metro=cities.find(([,lat,lon])=>Math.hypot(p.lat-lat,(p.lon-lon)*Math.cos(lat*Math.PI/180))*111<12);
  nearbyKey=id;nearbyCity=metro?metro[0]:km<=35?town[0]:p.name;
 }
 return nearbyCity;
}
function calendarDays(now,zone,data){
 const civil=zoneDate(zone,now);
 const solar=Number.isFinite(+data?.sunrise)&&Number.isFinite(+data?.sunset)&&data.sunrise<data.sunset&&
  zoneDate(zone,data.sunrise)===civil&&zoneDate(zone,data.sunset)===civil;
 return {civil,solar,bangla:solar&&now<data.sunrise?plus(civil,-1):civil,hijri:solar&&now>=data.sunset?plus(civil,1):civil};
}
function localHeader(data=schedule()){
 const now=new Date(),zone=data?.place?.zone||deviceZone();
 const days=calendarDays(now,zone,data),fmtTime=lang=>now.toLocaleTimeString(lang,{timeZone:zone,hour:'numeric',minute:'2-digit',hour12:true});
 const hour=Number(now.toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).slice(0,2));
 // Night lasts until Fajr, or 5 AM without a timetable. Before 3 AM is never morning, even where Fajr is earlier.
 const night=hour<3||(days.solar&&data.values[0]<data.sunrise?now<data.values[0]:hour<5);

 const offset=[-2,-1,0,1,2].includes(db.profile?.hijri)?db.profile.hijri:0;
 const arabic=db.profile?.dateLanguage==='ar';
 const lunar=new Date(plus(days.hijri,offset)+'T12:00:00Z');
 const parts=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn',{timeZone:'UTC',day:'numeric',month:'numeric',year:'numeric'}).formatToParts(lunar);
 const number=type=>Number(parts.find(item=>item.type===type).value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
 const months=arabic?['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة']:['Muharram','Safar','Rabi al-Awwal','Rabi al-Thani','Jumada al-Awwal','Jumada al-Thani','Rajab','Sha’ban','Ramadan','Shawwal','Dhu al-Qadah','Dhu al-Hijjah'];
 const estimate={day:number('day'),month:number('month'),year:number('year')};
 const live=publishedMoon(days.hijri,zone,offset,estimate);
 const lunarDay=live||estimate;
 const hijriText=lunarDay.day+' '+months[lunarDay.month-1]+' '+lunarDay.year;
 const moon=arabic?hijriText.replace(/\d/g,x=>'٠١٢٣٤٥٦٧٨٩'[x])+' هـ':hijriText+' AH';
 const name=String(db.profile?.name||google.name||'').slice(0,32);
 return `<div class="between"><div class="hero-actions">${btn('place',icon('pin')+'<span>'+esc(placeLabel(data?.place))+'</span>','jewel city','','aria-label="Location and prayer settings"')}</div><div class="hero-actions">${btn('look',icon('look'),'jewel','','aria-label="Appearance"')}${btn('backup',icon('cloud')+' Backup','jewel')}</div></div>
 ${btn('profile',`<h1>Good ${night||hour>=17?'evening':hour<12?'morning':'afternoon'}${name?', '+esc(name)+'!':''}</h1>${icon('edit')}`,'salute','','aria-label="Edit greeting and Hijri date"')}
 <div class="clocks">
 <div><span>${now.toLocaleDateString('en-GB',{timeZone:zone,weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span><b>${fmtTime('en-US')}</b></div>
 <div lang="bn"><span>${banglaDate(days.bangla)}</span><b>${fmtTime('bn-BD-u-nu-beng').replace(/\s*(AM|PM)/i,'')+' '+(hour<5?'রাত':hour<12?'সকাল':hour<15?'দুপুর':hour<18?'বিকেল':hour<20?'সন্ধ্যা':'রাত')}</b></div>
 <div><span lang="${arabic?'ar':'en'}" dir="${arabic?'rtl':'ltr'}">${live&&live.source!=='calculated'?'':'≈ '}${moon}</span><b lang="ar" dir="rtl">${fmtTime('ar-EG-u-nu-arab')}</b></div>
 <small>${days.solar&&live?moonLabel(live.source):''}</small>${days.solar?'':'<small>Set location for sunrise and sunset dates</small>'}</div>`;
}
function profileForm(){
 modal('Your greeting',field('Preferred name','first',db.profile?.name||google.name||'','text','maxlength="32" placeholder="Your first name"')+
 `<label>Hijri date language<select name="lang">${options([['en','English'],['ar','العربية']],db.profile?.dateLanguage||'en')}</select></label><label>Hijri date adjustment<select name="adjust">${options([['-2','−2 days'],['-1','−1 day'],['0','No adjustment'],['1','+1 day'],['2','+2 days']],String(db.profile?.hijri||0))}</select></label>
 ${moonBridge?`<label class="checkline"><input type="checkbox" name="onlineMoon" ${db.profile?.moonOff?'':'checked'}>Check Hijri date online</label><small>${esc(moonStatusText())}</small><small>With a timetable, Daylight checks at sunset and next morning. Near month-end it checks again after 20 and 40 minutes. Android may delay delivery. In Bangladesh, regional dates come from BD Hijri Dates or The Islamic Information. Elsewhere AlAdhan provides an estimate. Only the date is queried. A manual offset overrides these results.</small>`:''}
 <small>English changes at local midnight, Bangla at sunrise and Hijri at sunset. Without a usable timetable, all three use midnight. Bangla follows Bangladesh’s revised calendar. Adjust the Umm al-Qura estimate for local sightings.</small>`,'Save',f=>commit(()=>db.profile={name:f.first.trim(),hijri:+f.adjust,dateLanguage:f.lang,moonOff:moonBridge?!f.onlineMoon:!!db.profile?.moonOff}));
}
function mapControls(){
 return `<div class="location-map"><canvas id="cityMap" width="720" height="360" aria-label="Regional map. Tap to set a manual pin or enter coordinates below."></canvas>
 <div class="between">${btn('zoomOut','−','soft') }<small id="mapNote"></small>${btn('zoomIn','+','soft')}</div>
 <small>Tap to place a manual pin. Check the suggested time zone. Map © GeoNames · Natural Earth</small></div>`;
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
  $('#mapNote').textContent=located?center.lat.toFixed(3)+'°, '+center.lon.toFixed(3)+'°':picker.value==='auto'?fixState?missingLocation():'Save to request phone location':'Choose a location';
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
 return ({regional:'Bangladesh calendar · regional',bd:'Bangladesh calendar · BD Hijri',calculated:'Calculated · AlAdhan'})[source]||'Estimate'
}
function publishedMoon(day,zone,offset,base){
 const r=moonCache.result;
 if(!moonBridge||db.profile?.moonOff||offset||!r||r.date!==day||isDhaka(zone)!==moonCache.bd)return null;
 const diff=((r.year-base.year)*12+r.month-base.month)*29.53+r.day-base.day;
 return Math.abs(diff)<=2.55?r:null;
}
function moonStatusText(){
 const r=moonCache.result;
 if(db.profile?.moonOff)return 'Online checking is off.';
 if(!r)return 'Using an estimated date until an online result is available.';
 return moonLabel(r.source)+' · '+new Date(r.checked).toLocaleString()+(moonCache.ok?'':' · Last attempt failed.')
}
function moonTimes(place,setting,now){
 const iso=zoneDate(place.zone,now),times=[];
 const formatter=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn',{timeZone:'UTC',day:'numeric'});
 for(const day of range(iso,42)){
  const noon=new Date(day+'T12:00:00');
  try{
   const t=timesFor(setting,place,new Date(+noon+diff(zoneDate(place.zone,noon),day)*86400000));
   if(t.local!==day||!Number.isFinite(+t.sunset))continue;
   const dayNo=Number(formatter.formatToParts(new Date(day+'T12:00:00Z')).find(x=>x.type==='day').value);
   const tomorrow=plus(day,1);
   times.push([+t.sunrise+300000,day],[+t.sunset,tomorrow]);
   if(dayNo>=27||dayNo<=2)for(const minutes of [20,40])times.push([+t.sunset+minutes*60000,tomorrow])
  }catch{}
 }
 const target=calendarDays(now,place.zone,timesFor(setting,place,now)).hijri;
 if(!times.some(([at])=>at<=+now)||moonCache.result?.date!==target||moonCache.bd!==isDhaka(place.zone))times.push([+now,target]);
 return times.sort((a,b)=>a[0]-b[0])
}
function syncMoon(){
 if(!moonBridge||!db)return;
 if(db.profile?.moonOff||!db.place){
  if(moonKey!=='off'){moonKey='off';moonCache={};moonBridge.plan('{"enabled":false}')}
  return
 }
 const place=placeFor(db.place,positionFix);if(!place)return;
 const now=new Date(),token=[zoneDate(place.zone,now),place.zone,place.lat.toFixed(2),place.lon.toFixed(2),db.place.method].join('|');
 if(token===moonKey)return;
 moonKey=token;
 try{
  moonCache=JSON.parse(moonBridge.status());
  const times=moonTimes(place,db.place,now);
  moonBridge.plan(JSON.stringify({enabled:true,bd:isDhaka(place.zone),times}))
 }catch{moonKey=''}
}
window.moonUpdated=()=>{
 if(moonBridge)try{moonCache=JSON.parse(moonBridge.status());updatePanel()}catch{}
};


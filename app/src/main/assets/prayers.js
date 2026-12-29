'use strict';
if(typeof module!=='undefined')Object.assign(globalThis,require('./words.js'));
const routine=[
 ['fajrBefore',tr('Before Fajr'),2,'Sunnah'],['dhuhrBefore',tr('Before Dhuhr'),4,'Sunnah'],
 ['jumuahBefore',tr('Before Jumu’ah'),4,'Sunnah'],['jumuahAfter',tr('After Jumu’ah'),4,'Sunnah'],
 ['dhuhrAfter',tr('After Dhuhr'),2,'Sunnah'],['maghribAfter',tr('After Maghrib'),2,'Sunnah'],
 ['ishaAfter',tr('After Isha'),2,'Sunnah'],['duha',tr('Duha'),2,'Nafl'],
 ['night',tr('Night prayer'),2,'Nafl'],['maghribNafl',tr('After Maghrib'),2,'Nafl'],['ishaNafl',tr('After Isha'),2,'Nafl']
];
// The daily Sunnah checklist. Jumu’ah has its own rows in place of the two around Dhuhr.
const sunnahRows=jumuah=>routine.filter(([id,,,kind])=>kind==='Sunnah'&&!id.startsWith(jumuah?'dhuhr':'jumuah'));
function extras(log={}){
 let sunnah=log.sunnah||0,nafl=log.nawafil||0;
 for(let [id,,n,kind] of routine)if(log.checked?.includes(id)){
  if(kind==='Sunnah')sunnah+=n;else nafl+=n;
 }
 for(let n of log.additional||[])nafl+=n;
 return {sunnah,nafl};
}
const cities=[
 ['Dhaka',23.8103,90.4125,'Asia/Dhaka'],['Chattogram',22.3569,91.7832,'Asia/Dhaka'],
 ['Sylhet',24.8949,91.8687,'Asia/Dhaka'],['Makkah',21.4225,39.8262,'Asia/Riyadh'],
 ['Madinah',24.4672,39.6111,'Asia/Riyadh'],['Dubai',25.2048,55.2708,'Asia/Dubai'],
 ['Karachi',24.8607,67.0011,'Asia/Karachi'],['Kolkata',22.5726,88.3639,'Asia/Kolkata'],
 ['Delhi',28.6139,77.209,'Asia/Kolkata'],['Kuala Lumpur',3.139,101.6869,'Asia/Kuala_Lumpur'],
 ['Istanbul',41.0082,28.9784,'Europe/Istanbul'],['London',51.5072,-.1276,'Europe/London'],
 ['Toronto',43.6532,-79.3832,'America/Toronto'],['New York',40.7128,-74.006,'America/New_York'],
 ['San Francisco',37.7749,-122.4194,'America/Los_Angeles'],['Sydney',-33.8688,151.2093,'Australia/Sydney']
];
const methods=[['Karachi',tr('Karachi')],['MuslimWorldLeague',tr('Muslim World League')],['Egyptian',tr('Egyptian')],['NorthAmerica',tr('North America')],['Dubai',tr('Dubai')],['Singapore',tr('Singapore')],['UmmAlQura',tr('Umm al-Qura')],['MoonsightingCommittee',tr('Moonsighting Committee')]];
const timetableNames=['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'];
const deviceZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone;
function zoneDate(zone,instant){
 const fields=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(instant);
 return ['year','month','day'].map(part=>fields.find(f=>f.type===part).value).join('-')
}
function placeFor(setting,fix){
 if(!setting)return null;
 if(setting.mode==='auto'){
  if(fix?.status!=='ok')return null;
  return {lat:fix.lat,lon:fix.lon,zone:deviceZone(),name:tr('Phone location')}
 }
 if(setting.mode==='custom')return {...setting,name:tr('Manual location')};
 const city=cities.find(([name])=>name===setting.mode);
 return city?{name:tr(city[0]),lat:city[1],lon:city[2],zone:city[3]}:null;
}
// Anchor each solar calculation to the chosen civil date, even while travelling.
function shiftPrayerDate(iso,n){
 const noon=new Date(iso+'T12:00:00Z');
 noon.setUTCDate(noon.getUTCDate()+n);
 return noon.toISOString().slice(0,10)
}
function prayerDay(setting,place,local,library=adhan){
 const {lat,lon,zone}=place;
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error(tr('Check the coordinates.'));
 if(!methods.some(([id])=>id===setting.method))throw Error(tr('Check the calculation method.'));
 const parameters=library.CalculationMethod[setting.method]();
 parameters.madhab=setting.asr==='hanafi'?library.Madhab.Hanafi:library.Madhab.Shafi;
 const coordinates=new library.Coordinates(lat,lon);
 const calculate=day=>new library.PrayerTimes(coordinates,new Date(day+'T12:00:00'),parameters);
 let raw=calculate(local);
 // Some Pacific islands observe a civil day ahead of their solar longitude.
 // Recalculate the sun's position for that day and still verify local noon below.
 if(lon < -150&&Number.isFinite(+raw.dhuhr)&&zoneDate(zone,raw.dhuhr)===shiftPrayerDate(local,1)){
  raw=calculate(shiftPrayerDate(local,-1));
 }
 const values=timetableNames.map(name=>raw[name.toLowerCase()]);
 const adjustment=k=>(parameters.adjustments[k]||0)+(parameters.methodAdjustments[k]||0);
 // Some methods move the timetable's sunrise or Dhuhr away from the solar event.
 const sunrise=new Date(+raw.sunrise-adjustment('sunrise')*60000);
 const zenith=new Date(+raw.dhuhr-adjustment('dhuhr')*60000);
 const sunset=raw.sunset;
 if(values.some(v=>!Number.isFinite(+v))||values.some((v,i)=>i&&v<=values[i-1])||
    !(raw.fajr<sunrise&&sunrise<zenith&&zenith<raw.asr&&raw.asr<sunset&&sunset<=raw.maghrib)||
    zoneDate(zone,raw.dhuhr)!==local)throw Error(tr('Check the time zone and local timetable.'));
 return {local,values,sunrise,zenith,sunset}
}
function timesFor(setting,place,now=new Date(),library=adhan){
 const local=zoneDate(place.zone,now),day=prayerDay(setting,place,local,library);
 const time=new Intl.DateTimeFormat(locale,{timeZone:place.zone,hour:'numeric',minute:'2-digit',hour12:true});
 const times=day.values.map(v=>inOrder(time.format(v)));
 const next=day.values.findIndex((v,i)=>i!==1&&v>now);
 let nextTime=times[next];
 if(next<0){
  try{nextTime=inOrder(time.format(prayerDay(setting,place,shiftPrayerDate(local,1),library).values[0]))}
  catch{nextTime=tr('Unavailable')}
 }
 return {...day,times,suhoor:times[0],iftar:times[4],next:next<0?tr('Fajr tomorrow'):timetableNames[next],nextTime}
}
const defaultMargins={rise:20,noon:10,set:20};
function dayWindows(day,margins=defaultMargins){
 const minute=60000;
 const rise=+day.sunrise,zenith=+day.zenith,set=+day.sunset;
 const avoid=[
  {label:tr('Sunrise'),from:rise,to:rise+margins.rise*minute},
  {label:tr('Zawal'),from:zenith-margins.noon*minute,to:+day.values[2]},
  {label:tr('Sunset'),from:set-margins.set*minute,to:set}
 ];
 const from=avoid[0].to,to=avoid[1].from;
 return {avoid,duha:from<to?{from,to}:null}
}
function nightParts(sunset,fajr){
 const start=+sunset,end=+fajr;
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;
 const minute=n=>Math.round((start+(end-start)*n)/60000)*60000;
 return {start,mid:minute(.5),third:minute(2/3),end}
}
function livePrayerDay(day,prior,following,now,margins=defaultMargins){
 const ms=+now;
 const nearby=[prior,day,following].filter(Boolean);
 const entries=nearby.flatMap(d=>d.values.map((v,i)=>({name:timetableNames[i],at:+v,day:d.local})))
   .filter(e=>e.name!=='Sunrise').sort((a,b)=>a.at-b.at);
 const upcoming=name=>entries.find(e=>(!name||name===e.name)&&e.at>ms);
 const next=upcoming(),fajr=upcoming('Fajr'),iftar=upcoming('Maghrib');
 const {avoid,duha}=dayWindows(day,margins);
 const windows=nearby.flatMap(d=>dayWindows(d,margins).avoid).sort((a,b)=>a.from-b.from);
 const caution=windows.find(w=>w.from<=ms&&ms<w.to);
 const nextCaution=windows.find(w=>ms<w.from);
 const previousNight=prior&&nightParts(prior.sunset,day.values[0]);
 const tonight=following&&nightParts(day.sunset,following.values[0]);
 const night=ms<+day.values[0]?previousNight:tonight;
 const activeDuha=duha&&ms>=duha.from&&ms<duha.to;
 const activeFajr=ms>=+day.values[0]&&ms<+day.values[1];
 const inThird=night&&ms>=night.third&&ms<night.end;
 const active=entries.filter(e=>e.at<=ms).pop();
 return {next,fajr,iftar,avoid,duha,caution,nextCaution,night,activeDuha,activeFajr,inThird,active}
}
function prayerCountdown(at,now){
 const seconds=Math.max(0,Math.ceil((at-now)/1000));
 const digits=n=>String(n).padStart(2,'0');
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(digits).map(num).join(':')
}
// The same optional-prayer IDs are edited from the daily sheet and each prayer.
const relatedRows=[['fajrBefore'],['dhuhrBefore','dhuhrAfter','jumuahBefore','jumuahAfter'],[],['maghribAfter','maghribNafl'],['ishaAfter','ishaNafl'],[]];
function editPrayer(log={},index,mainDone,ids){
 const related=relatedRows[index];
 const keep=(log.checked||[]).filter(id=>!related.includes(id));
 return {...log,[index]:mainDone,checked:[...new Set([...keep,...ids.filter(id=>related.includes(id))])]};
}
function dailyStats(log={},weights=units){
 const {sunnah,nafl}=extras(log);
 const counts=weights.map((_,i)=>Number(!!log[i]));
 const main=counts.reduce((total,n,i)=>total+n*(i===1&&log.jumuah===true?2:weights[i]),0);
 const selected=log.checked||[];
 const preset=routine.filter(([id,,,kind])=>kind==='Sunnah'&&selected.includes(id)).reduce((total,row)=>total+row[2],0);
 return {prayed:counts.reduce((total,n)=>total+n,0),main,sunnah,preset,nafl,total:main+sunnah+nafl};
}
if(typeof module!=='undefined')module.exports={routine,sunnahRows,extras,placeFor,timesFor,prayerDay,shiftPrayerDate,dayWindows,nightParts,livePrayerDay,prayerCountdown,zoneDate,editPrayer,dailyStats};

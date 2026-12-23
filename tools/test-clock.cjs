// Browser-only harness. No simulator controls or time overrides ship in the APK.
// Build from the standard HTML so it exercises the exact same timetable, markup and CSS.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const releases=path.resolve(__dirname,'../releases');
const read=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
const hash=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const script=read(path.resolve(__dirname,'../app/src/main/assets/app.js'));
const store=`let temporaryPlan=JSON.stringify({...blank(),place:{mode:'Dhaka',method:'Karachi',asr:'hanafi'}});
const realDate=Date;
let clockOffset=0;
window.Date=class extends realDate {
 constructor(...values){if(values.length)super(...values);else super(realDate.now()+clockOffset)}
 static now(){return realDate.now()+clockOffset}
};
`;
const controls=`
const scenario=document.getElementById('simTime');
let demoTimer;
function simulateClock(){
 clearTimeout(demoTimer);
 const mode=scenario.value,now=new realDate();
 let target=+now;
 if(mode!=='live'){
  const place=placeFor(db.place,positionFix);
  if(!place){notify('Choose a location on Today first.');scenario.value='live';return}
  try{
   const day=prayerDay(db.place,place,zoneDate(place.zone,now));
   const {avoid,duha}=dayWindows(day,db.prayerMargins);
   const choices={
    fajr:+day.values[0]-8000,iftar:+day.values[4]-8000,
    sunrise:avoid[0].from,noon:avoid[1].from,sunset:avoid[2].from,
    morning:duha?.from,night:+day.values[4]+5*60000
   };
   target=choices[mode];
   if(mode==='reminder'){
    const row=db.alerts?.enabled&&timeQueue(db.alerts,place,db.place,db.prayerMargins,+now,2)[0];
    if(!row){
     notify('Choose a fasting or forbidden time alert in Reminders and turn on the preview.');
     scenario.value='live';clockOffset=0;return
    }
    const [at,kind,end]=row;
    target=at-5000;
    const label=kind<2?(kind?'Iftar':'Suhoor ends')+' in '+((end-at)/60000)+' minutes':
     solarLabels[Math.floor((kind-2)/2)]+' window '+(kind%2?'ends':'starts');
    demoTimer=setTimeout(()=>{if(db.alerts?.enabled)notify('Test reminder · '+label)},5000)
   }
   if(!Number.isFinite(target))throw Error()
  }catch{notify('This time is unavailable here. Try a different city.');return}
 }
 clockOffset=target-realDate.now();
 selected=viewDay=today();
 go('today');timePulse()
}
scenario.addEventListener('change',simulateClock);
document.getElementById('replayClock').addEventListener('click',simulateClock);
`;
const trial=script.replace('localStorage.getItem(storeKey)','temporaryPlan').replace('localStorage.setItem(storeKey,raw)','temporaryPlan=raw').replace("'use strict';","'use strict';\n"+store)+controls;
if(trial.includes('localStorage')||!trial.includes('temporaryPlan=raw'))throw Error('Test storage must stay in memory.');
const head=`<section id="trial"><div><b>Test mode</b><small>Reload to reset</small></div>
<select aria-label="Simulated time" id="simTime">
<option value="live">Live time</option>
<option value="reminder">5 sec before next alert</option>
<option value="fajr">8 sec before Fajr</option>
<option value="iftar">8 sec before Iftar</option>
<option value="sunrise">Sunrise</option>
<option value="noon">Zawal</option>
<option value="sunset">Sunset caution</option>
<option value="morning">Duha</option>
<option value="night">After Iftar</option>
</select><button type="button" id="replayClock" aria-label="Replay time" title="Replay time">↻</button></section>`;
const css=`#trial{display:flex;align-items:center;gap:8px;background:#263443;color:#fff6e8;padding:8px 14px}
#trial b{font-weight:650;font-size:.94rem}#trial small{display:block;color:#ffe5c0;font-size:.75rem}
#trial select{min-width:0;flex:1;color:#322239;background:#fffaf4;margin:0;padding:9px;border-radius:12px;font-size:.87rem}
#trial button{color:#fff;font-size:1.5rem;width:36px;min-height:36px;padding:3px}
@media(min-width:620px){#shell{max-width:442px}}
@media(max-width:365px){#trial{padding:7px;gap:5px}#trial select{font-size:.82rem}}`;
const standard=read(path.resolve(releases,'Daylight-preview.html'));
if(!standard.includes(hash(script))||!standard.includes(script))throw Error('Run tools/preview.cjs first.');
const result=standard.replace(hash(script),hash(trial)).replace(script,()=>trial)
 .replace('style-src ',()=> 'style-src '+hash(css)+' ')
 .replace('</head>',()=>'<style>'+css+'</style></head>')
 .replace('<title>Daylight · Personal planner</title>','<title>Daylight · Test mode</title>')
 .replace('<div id="shell">',()=>'<div id="shell">'+head);
fs.writeFileSync(path.resolve(releases,'Daylight-test.html'),result);

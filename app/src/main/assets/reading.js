'use strict';
let readingView=null,loadedPart='',loadedRows=[],playing='',playChapter=0,readRequest=0;
const audioBridge=window.DaylightAudio;
const readName=k=>k[0]==='q'?catalog.chapters[Number(k.slice(1))-1].transliteration:catalog.books[Number(k.slice(1))].name;
const lengthOf=k=>k[0]==='q'?catalog.chapters[Number(k.slice(1))-1].total_verses:k[0]==='e'?catalog.books[+k.slice(1)].english:catalog.books[Number(k.slice(1))].count;
const readKind=k=>k[0]==='q'?'Ayah':'Hadith';
const refText=(k,n)=>readName(k)+' · '+readKind(k)+' '+(k[0]==='e'?catalog.books[+k.slice(1)].refs[n-1]:n);
const canRead=(k,n)=>typeof k==='string'&&/^(q([1-9]|[1-9][0-9]|10[0-9]|11[0-4])|[he][0-5])$/.test(k)&&Number.isInteger(n)&&n>=1&&n<=lengthOf(k);
function checkReading(d){
 const r=d.reading;if(!r)return;
 const bad=()=>{throw Error('Invalid reading history')};
 if(typeof r!=='object'||Array.isArray(r))bad();
 if(r.playback!==undefined&&!['ayah','surah'].includes(r.playback))bad();
 if(!r.finished||!r.positions||[r.finished,r.positions].some(o=>Array.isArray(o)||typeof o!=='object'))bad();
 for(const [k,n] of Object.entries(r.positions||{}))if(!canRead(k,n))bad();
 for(const [k,a] of Object.entries(r.finished||{}))if(!canRead(k,1)||!Array.isArray(a)||a.some(n=>!canRead(k,n))||new Set(a).size!==a.length)bad();
 const time=t=>Number.isSafeInteger(t)&&t>=0&&t<=8640000000000000;
 const count=c=>Number.isSafeInteger(c)&&c>0;
 if(r.roundDates!==undefined&&(!Array.isArray(r.roundDates)||!r.roundDates.every(time)))bad();
 if(r.completedOn!==undefined&&(!time(r.completedOn)||quranStatus(r).next))bad();
 for(const obj of [r.extraReads,r.repeats,r.surahReads])if(obj!==undefined&&(!obj||Array.isArray(obj)||typeof obj!=='object'))bad();
 for(const [id,entry] of Object.entries(r.extraReads||{})){
  const [k,n]=id.split('|');
  if(!canRead(k,+n)||id!==k+'|'+Number(n)||!count(entry?.count)||!time(entry.at))bad()
 }
 for(const [k,n] of Object.entries(r.surahReads||{}))if(!canRead(k,1)||k[0]!=='q'||!count(n))bad();
 for(const [k,list] of Object.entries(r.repeats||{})){
  if(!canRead(k,1)||k[0]!=='q'||r.finished[k]?.length!==lengthOf(k)||!Array.isArray(list)||
     list.some(n=>!canRead(k,n))||new Set(list).size!==list.length||list.length>=lengthOf(k))bad()
 }
 if(!Array.isArray(r.recent)||r.recent.some(o=>!canRead(o.k,o.n)||!Number.isFinite(o.at)))bad();
 if(!Array.isArray(r.stars)||r.stars.some(o=>!canRead(o.k,o.n)))bad();
}
const totalAyahs=()=>sum(catalog.chapters.map(c=>c.total_verses));
function quranStatus(r){
 let done=0,next='';
 for(const c of catalog.chapters){
  const k='q'+c.id,marks=r.finished?.[k]||[];
  done+=marks.length;
  if(!next&&marks.length<c.total_verses){
   let n=1;while(marks.includes(n))n++;
   next=k+'|'+n
  }
 }
 return {done,next,rounds:(r.roundDates?.length||0)+(next?0:1)}
}
function quranCard(r){
 const {done,next,rounds}=quranStatus(r);
 const dates=[...(r.roundDates||[]),...(next?[]:[r.completedOn||0])];
 return `<section class="reading-round">
 <div class="between"><b>${next?'Quran reading '+(rounds+1):'MashaAllah, Quran complete!'}</b><strong>${Math.floor(done/totalAyahs()*100)}%</strong></div>
 <progress value="${done}" max="${totalAyahs()}" aria-label="Current Quran reading"></progress>
 <small>${nfmt(done)} of ${nfmt(totalAyahs())} ayahs · ${rounds} full ${rounds===1?'reading':'readings'}</small>
 ${next?btn('nextUnread',icon('library')+' Next unread ayah','text',next):btn('newRound',icon('repeat')+' Start another Quran reading','primary full')}
 ${dates.length?`<details><summary>Completed readings</summary>${dates.map((d,i)=>`<p>Reading ${i+1} · ${d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):'Date unavailable'}</p>`).reverse().join('')}</details>`:''}
 </section>`
}
function markPassage(r,k,n){
 const marks=r.finished[k]??=[],q=k[0]==='q',id=k+'|'+n,at=Date.now();
 if(!marks.includes(n)){
  marks.push(n);
  if(q&&!quranStatus(r).next)r.completedOn=at;
 }else{
  const extras=r.extraReads??={};
  extras[id]={count:(extras[id]?.count||0)+1,at};
  const repeat=r.repeats?.[k];
  if(repeat&&!repeat.includes(n)){
   repeat.push(n);
   if(repeat.length===lengthOf(k)){
    delete r.repeats[k];
    (r.surahReads??={})[k]=(r.surahReads[k]||0)+1;
   }
  }
 }
}
function repeatReading(a){
 if(a==='newRound'){
  const r=db.reading;
  if(!r||quranStatus(r).next)return true;
  modal('Read the Quran again?',`<p>Your completed reading, saved passages, Hadith and reading history will stay here. The new reading begins at Al-Fatihah.</p>`,'Begin new reading',()=>commit(()=>{
   (r.roundDates??=[]).push(r.completedOn||0);
   delete r.completedOn;
   for(const k of Object.keys(r.finished))if(k.startsWith('q'))delete r.finished[k];
   for(const k of Object.keys(r.positions))if(k.startsWith('q'))delete r.positions[k];
   delete r.repeats;
  },()=>openReading('q1',1)))
 }else if(a==='repeatSurah'&&readingView){
  const {k}=readingView,r=db.reading;
  if(k[0]!=='q'||r.finished[k]?.length!==lengthOf(k)||r.repeats?.[k])return true;
  commit(()=>{(r.repeats??={})[k]=[]},()=>openReading(k,1))
 }else return false;
 return true
}
function readingProgress(){
 const r=db.reading,ref=r?.recent?.[0];
 return `<div class="reading-card between"><div><b>${ref?'Continue reading':'Quran & Hadith'}</b>
 <small>${ref?esc(refText(ref.k,ref.n)):'114 surahs · Six collections'}</small></div>${ref?btn('read',icon('library')+' Resume','soft',ref.k+'|'+ref.n):btn('page',icon('library')+' Library','soft','library')}</div>`;
}
function readingShelf(){
 const r=db.reading||{};
 const row=(k,title,sub)=>btn('read',`<span class="grow"><b>${esc(title)}</b><small>${esc(sub)}${r.positions?.[k]?' · Resume '+r.positions[k]:''}</small></span>${icon('right')}`,'full left book-row',k+'|'+(r.positions?.[k]||1));
 return heading('Library','Quran & Hadith',btn('sources','Sources','soft'))+
 `<div class="pair">${btn('history','History','soft') }${btn('stars','Bookmarks','soft')}</div>${r.recent?.length?readingProgress():''}
 ${bar('Holy Quran')}${quranCard(r)}<label>Find a surah<input id="surahSearch" type="search" placeholder="Name or number"></label>
 <div id="surahs">${catalog.chapters.map(c=>row('q'+c.id,c.id+' · '+c.transliteration+'   '+c.name,c.total_verses+' verses · '+c.translation)).join('')}</div>
 ${bar('Hadith')}<small>English lists · Arabic and English narration</small>
 ${catalog.books.map((b,i)=>btn('book',`<span class="grow"><b>${esc(b.name)}</b><small>${nfmt(b.english)} English narrations</small></span>${icon('right')}`,'full left book-row',i)).join('')}`;
}
function libraryPage(){
 if(!readingView)return bookList?bookIndex():readingShelf();
 const {k,n,row}=readingView,total=lengthOf(k),q=k[0]==='q',r=db.reading||{},finished=r.finished?.[k]||[],star=r.stars?.some(x=>x.k===k&&x.n===n);
 const mode=r.translation||'en',translit=r.latin!==false;
 const label=readKind(k),paired=k[0]==='e';
 const marked=finished.includes(n),extra=r.extraReads?.[k+'|'+n],repeat=r.repeats?.[k];
 const reads=(q?r.roundDates?.length||0:0)+(marked?1:0)+(extra?.count||0);
 return `<div class="between">${q?btn('shelf',icon('left')+' Library','text'):btn('toList',icon('left')+' Hadith list','text')}${btn('bookmark',star?'★ Saved':'☆ Save','soft')}</div>
 ${bar(esc(readName(k)),btn('jump',paired?'Hadith '+esc(row[0]):label+' '+n+' / '+total,'soft'))}
 <small>${finished.length} of ${total} marked read</small><progress value="${finished.length}" max="${total}" aria-label="Reading progress"></progress>
 ${repeat?`<div class="reread"><b>Reading this surah again · ${repeat.length}/${total}</b><small>${repeat.includes(n)?'✓ Counted this time':'Tap Read again after this ayah.'} Your Quran progress stays complete for this surah.</small></div>`:''}
 ${q?`<div class="between reader-options">${btn('language','Reading options','text')}${btn('bangla','বাংলা','soft','','aria-pressed="'+['bn','both'].includes(mode)+'"')}${btn('listen',playing?'Stop audio':'Listen','soft')}</div><small id="audioState" role="status">${esc(playing)}</small>`:''}
 ${paired?`<h3 class="topic">${esc(row[1])}</h3>`:''}
 <article class="reader panel stack">${paired?`<p lang="en">${esc(row[2])}</p><aside class="study-note"><strong>Reading note</strong><p>${esc(studyNote(k,row))}</p><small>Daylight · Context for study, not a ruling</small></aside>
 ${row[3]?`<details><summary>Arabic narration</summary><p class="arabic" lang="ar" dir="rtl">${esc(row[3])}</p></details>`:'<small>No matching Arabic text in this edition.</small>'}`:`<p class="arabic" lang="ar" dir="rtl">${esc(q?row[0]:row)}</p>`}
 ${q&&translit?`<p class="latin">${esc(row[1])}</p>`:''}
 ${q&&['en','both'].includes(mode)?`<p>${esc(row[2])}</p><small>Marmaduke Pickthall · 1930</small>`:''}
 ${q&&['bn','both'].includes(mode)?`<p lang="bn">${esc(row[3])}</p>${row[4]?`<details><summary>টীকা</summary><p lang="bn">${esc(row[4]).replace(/&lt;\/?b&gt;/g,'')}</p></details>`:''}<small>Abu Bakr Zakaria · QuranEnc 1.1.1</small>`:''}
 </article><div class="reader-nav">${btn('prev',icon('left'),'soft','',n===1?'disabled aria-label="Previous"':'aria-label="Previous"')}
 ${btn('readDone',marked?icon('repeat')+' Read again':'Mark read','primary')}
 ${btn('next',icon('right'),'soft','',n===total?'disabled aria-label="Next"':'aria-label="Next"')}</div>
 ${reads?`<div class="read-count"><b>✓ Read ${nfmt(reads)} ${reads===1?'time':'times'}</b>${extra?'<small>Last repeat · '+esc(new Date(extra.at).toLocaleDateString())+'</small>':''}</div>`:''}
 ${q&&finished.length===total&&!repeat?btn('repeatSurah',icon('repeat')+' Read surah again','soft'):''}
 ${q&&r.surahReads?.[k]?`<small>Full surah repeats · ${nfmt(r.surahReads[k])}</small>`:''}
 ${q&&finished.length===total&&!quranStatus(r).next?quranCard(r):''}
 <small>${q?'Tanzil Quran Text · Transliteration is an approximate reading aid.':paired?'Hadith API · Reference numbers vary by edition.':'Open Hadith Data · Reference numbers vary by edition.'}</small>${btn('sources','Sources and notices','text')}`
}
async function openReading(k,n,follow=false){
 if(!canRead(k,n))return;
 const request=++readRequest;
 if(!follow&&!(playChapter&&db.reading?.playback==='surah'&&k==='q'+playChapter))stopReadingAudio();
 try{
  const q=k[0]==='q',part=q?k:k+'_'+Math.floor((n-1)/100);
  if(loadedPart!==part){
   if(typeof volumeData==='undefined'){notify('Opening the library… Please try again in a moment.');return}
   const data=await unpack(part);
   if(request!==readRequest)return;
   loadedPart=part;loadedRows=data;
  }
  const row=loadedRows[q?n-1:(n-1)%100];if(!row)throw Error();
  readingView={k,n,row};
  page='library';
  commit(()=>{
   const r=db.reading??={positions:{},recent:[],stars:[],finished:{}};
   r.positions[k]=n;
   r.recent=[{k,n,at:Date.now()},...r.recent.filter(x=>x.k!==k||x.n!==n)].slice(0,100);
  },()=>main.scrollTop=0)
 }catch{notify('Could not open this text. Update Android System WebView and try again.')}
}
function stopReadingAudio(){
 if(playChapter&&audioBridge)audioBridge.stop();playing='';playChapter=0
}
window.recitationState=(state,n)=>{
 if(!readingView||page!=='library'||!playChapter)return;
 const full=db.reading?.playback==='surah',title=full?'Full surah':'Ayah '+n;
 playing=state==='playing'?voices[chosenVoice()]+' · '+title:state==='loading'?'Loading '+title+'…':state==='buffering'?'Buffering…':state==='paused'?'Paused for other audio…':'';
 if(state==='error')notify('Audio is unavailable. Check your connection and try again.');
 if(!playing)playChapter=0;
 if(state==='playing'&&!full&&n!==readingView.n)openReading('q'+playChapter,n,true);
 else {const el=$('#audioState');if(el)el.textContent=playing;const control=$('[data-act=listen]');if(control)control.textContent=playing?'Stop audio':'Listen'}
};
function libraryAction(a,v){
 if(bookAction(a,v)||repeatReading(a))return true;
 if(a==='read'||a==='nextUnread'){const [k,n]=v.split('|');openReading(k,+n)}
 else if(a==='shelf'){stopReadingAudio();readingView=null;go('library')}
 else if(a==='history'||a==='stars'){
  const list=(a==='history'?db.reading?.recent:db.reading?.stars)||[];
  modal(a==='history'?'Recently opened':'Bookmarks',list.length?list.map(x=>btn('read',`<span>${esc(refText(x.k,x.n))}${x.at?`<small>${esc(new Date(x.at).toLocaleString())}</small>`:''}</span>`,'full left book-row',x.k+'|'+x.n)).join(''):'<p>No entries yet.</p>')
 }else if(a==='sources'){
  modal('Library sources',`<p>Quran and transliteration from risan/quran-json · CC BY-SA 4.0. English by Marmaduke Pickthall (1930). Bengali by Abu Bakr Zakaria, QuranEnc.com, version 1.1.1. Transliteration is machine-generated.</p>
  <p>Arabic recitations stream from EveryAyah.com for individual ayahs and MP3Quran.net for full surahs. Choose a Qari under Listen. Streaming uses data and stops when you leave the reader.</p>
  <p>English and paired Arabic entries and headings from fawazahmed0/hadith-api, edition 1. Daylight reading notes explain the topic or provide general reading guidance. They are separate from the source narration.</p>
  <p>Arabic narrations from mhashim6/Open-Hadith-Data, ODbL 1.0 and Database Contents License 1.0. Numbering follows that edition.</p>
  <p>Map data from Natural Earth and GeoNames.org, CC BY 4.0 for the city index.</p><small>${esc(catalog.notice)}</small>`);
 }else if(readingView&&['jump','prev','next','readDone','bookmark','language','bangla','listen','playAudio'].includes(a)){
  const {k,n}=readingView,r=db.reading;
  if(a==='jump'){
   if(k[0]==='e')modal('Go to hadith',field('Source number','target',readingView.row[0],'text','required inputmode="decimal"'),'Open',f=>{
    const i=catalog.books[+k.slice(1)].refs.indexOf(f.target.trim());if(i<0)throw Error('This reference has no English text in this edition.');openReading(k,i+1)
   });
   else modal('Go to '+readKind(k),field('Number','target',n,'number','required min="1" max="'+lengthOf(k)+'"'),'Open',f=>openReading(k,+f.target));
  }
  if(a==='bangla')commit(()=>r.translation=r.translation==='both'||r.translation==='bn'?'en':'both');
  if(a==='prev'||a==='next')openReading(k,n+(a==='next'?1:-1));
  if(a==='readDone'){
   const marked=r.finished[k]?.includes(n),repeat=r.repeats?.[k];
   commit(()=>markPassage(r,k,n),()=>{
    if(!marked&&k[0]==='q'&&!quranStatus(r).next)notify('MashaAllah, you completed the Quran!');
    else if(repeat&&!r.repeats[k])notify('MashaAllah, you finished this surah again.');
    else if(marked)notify('Another reading saved. Your progress is kept.')
   })
  }
  if(a==='bookmark')commit(()=>{const i=r.stars.findIndex(x=>x.k===k&&x.n===n);if(i<0)r.stars.push({k,n});else r.stars.splice(i,1)});
  if(a==='language')modal('Reading options',`<label>Translation<select name="translation">${options([['en','English'],['bn','বাংলা'],['both','English + বাংলা'],['none','Arabic only']],r.translation||'en')}</select></label><label class="checkline"><input type="checkbox" name="latin" ${r.latin!==false?'checked':''}>Latin transliteration</label>`,'Save',f=>commit(()=>{r.translation=f.translation;r.latin=!!f.latin}));
  if(a==='listen'){
   if(playing){stopReadingAudio();render(true);return true}
   const playback=r.playback==='ayah'?'ayah':'surah';
   modal('Listen to Quran',`<div class="qsummary"><small>${esc(readName(k))}</small><b>${lengthOf(k)} ayahs</b></div>
    <label>Play<select name="playback">${options([['surah','Full surah'],['ayah','Single ayah · '+n]],playback)}</select></label>
    <label>Qari<select name="voice">${options(voices.map((name,i)=>[String(i),name]),String(chosenVoice()))}</select></label>
    <p class="small" id="playbackHelp"></p>
    <small>${audioBridge?'Streaming needs an internet connection. You can lock your screen and stop playback from the notification.':'Install the Android app to listen. You can save your choices here.'}</small>
    ${audioBridge?btn('playAudio','Play','primary full'):''}`,'Save preferences',f=>commit(()=>{r.voice=+f.voice;r.playback=f.playback}));
   const mode=sheet.querySelector('[name=playback]');
   function update(){
    const full=mode.value==='surah';
    $('#playbackHelp').textContent=full?'One continuous recording from the beginning. Your reading position stays where you left it.':'Listen to ayah '+n+' once, then stop.';
    const button=sheet.querySelector('[data-act=playAudio]');
    if(button)button.textContent=full?'Play full surah':'Play ayah '+n;
   }
   mode.onchange=update;update()
  }
  if(a==='playAudio'&&audioBridge){
   const voice=Number(sheet.querySelector('[name=voice]').value),mode=sheet.querySelector('[name=playback]').value;
   const full=mode==='surah';
   commit(()=>{r.voice=voice;r.playback=mode},()=>{
    playChapter=Number(k.slice(1));
    playing=full?'Loading full surah…':'Loading ayah '+n+'…';
    try{audioBridge.play(playChapter,full?1:n,voice,full)}catch{window.recitationState('error',n)}
   })
  }
 }else return false;
 return true;
}
document.addEventListener('input',e=>{
 if(e.target.id!=='surahSearch')return;
 const query=e.target.value.trim().toLowerCase().replace(/[\s’'-]/g,'');
 $('#surahs').classList.toggle('results',!!query);
 [...$('#surahs').children].forEach((row,i)=>row.hidden=/^\d+$/.test(query)?String(i+1)!==query:!row.textContent.toLowerCase().replace(/[\s’'-]/g,'').includes(query))
});

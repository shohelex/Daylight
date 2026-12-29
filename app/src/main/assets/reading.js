'use strict';
let readingView=null,loadedPart='',loadedRows=[],playing='',playChapter=0,readRequest=0;
const audioBridge=window.DaylightAudio;
// Arabic and Urdu readers know the surahs by their Arabic names.
const surahName=c=>['ar','ur'].includes(lang)?c.name:tr(c.transliteration);
const readName=k=>k[0]==='q'?surahName(catalog.chapters[Number(k.slice(1))-1]):tr(catalog.books[Number(k.slice(1))].name);
const lengthOf=k=>k[0]==='q'?catalog.chapters[Number(k.slice(1))-1].total_verses:k[0]==='e'?catalog.books[+k.slice(1)].english:catalog.books[Number(k.slice(1))].count;
const readKind=k=>k[0]==='q'?tr('Ayah'):tr('Hadith');
const refText=(k,n)=>readName(k)+' · '+readKind(k)+' '+num(k[0]==='e'?catalog.books[+k.slice(1)].refs[n-1]:n);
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
 <div class="between"><b>${next?tr('Quran reading {0}',rounds+1):tr('MashaAllah, Quran complete!')}</b><strong>${num(Math.floor(done/totalAyahs()*100))}%</strong></div>
 <progress value="${done}" max="${totalAyahs()}" aria-label="${tr('Current Quran reading')}"></progress>
 <small>${tr('{0} of {1} ayahs',done,totalAyahs())} · ${rounds===1?tr('{0} full reading',rounds):tr('{0} full readings',rounds)}</small>
 ${next?btn('nextUnread',`${icon('library')} ${tr('Next unread ayah')}`,'text',next):btn('newRound',`${icon('repeat')} ${tr('Start another Quran reading')}`,'primary full')}
 ${dates.length?`<details><summary>${tr('Completed readings')}</summary>${dates.map((d,i)=>`<p>${tr('Reading {0}',i+1)} · ${d?new Date(d).toLocaleDateString(lang==='en'?'en-GB':locale,{day:'numeric',month:'long',year:'numeric'}):tr('Date unavailable')}</p>`).reverse().join('')}</details>`:''}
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
  modal(tr('Read the Quran again?'),`<p>${tr('Your completed reading, saved passages, Hadith and reading history will stay here. The new reading begins at Al-Fatihah.')}</p>`,tr('Begin new reading'),()=>commit(()=>{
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
 return `<div class="reading-card between"><div><b>${ref?tr('Continue reading'):tr('Quran & Hadith')}</b>
 <small>${ref?esc(refText(ref.k,ref.n)):`${tr('114 surahs')} · ${tr('Six collections')}`}</small></div>${ref?btn('read',`${icon('library')} ${tr('Resume')}`,'soft',ref.k+'|'+ref.n):btn('page',`${icon('library')} ${tr('Library')}`,'soft','library')}</div>`;
}
function readingShelf(){
 const r=db.reading||{};
 const row=(k,title,sub)=>btn('read',`<span class="grow"><b>${esc(title)}</b><small>${esc(sub)}${r.positions?.[k]?' · '+tr('Resume {0}',r.positions[k]):''}</small></span>${icon('right')}`,'full left book-row',k+'|'+(r.positions?.[k]||1));
 return `${heading(tr('Library'),tr('Quran & Hadith'),btn('sources',tr('Sources'),'soft'))}<div class="pair">${btn('history',tr('History'),'soft')}${btn('stars',tr('Bookmarks'),'soft')}</div>${r.recent?.length?readingProgress():''}
 ${bar(tr('Holy Quran'))}${quranCard(r)}<label>${tr('Find a surah')}<input id="surahSearch" type="search" placeholder="${tr('Name or number')}"></label>
 <div id="surahs">${catalog.chapters.map(c=>row('q'+c.id,num(c.id)+' · '+surahName(c)+(surahName(c)===c.name?'':'   '+c.name),tr('{0} verses',c.total_verses)+(lang==='en'?' · '+c.translation:''))).join('')}</div>
 ${bar(tr('Hadith'))}<small>${tr('English lists')} · ${tr('Arabic and English narration')}</small>
 ${catalog.books.map((b,i)=>btn('book',`<span class="grow"><b>${esc(tr(b.name))}</b><small>${tr('{0} English narrations',b.english)}</small></span>${icon('right')}`,'full left book-row',i)).join('')}`;
}
// The text has translations in English and Bangla. Arabic readers start with the Arabic alone.
const usualTranslation={bn:'bn',ar:'none'}[lang]||'en';
function libraryPage(){
 if(!readingView)return bookList?bookIndex():readingShelf();
 const {k,n,row}=readingView,total=lengthOf(k),q=k[0]==='q',r=db.reading||{},finished=r.finished?.[k]||[],star=r.stars?.some(x=>x.k===k&&x.n===n);
 const mode=r.translation||usualTranslation,translit=(r.latin??lang!=='ar');
 const label=readKind(k),paired=k[0]==='e';
 const marked=finished.includes(n),extra=r.extraReads?.[k+'|'+n],repeat=r.repeats?.[k];
 const reads=(q?r.roundDates?.length||0:0)+(marked?1:0)+(extra?.count||0);
 return `<div class="between">${q?btn('shelf',`${icon('left')} ${tr('Library')}`,'text'):btn('toList',`${icon('left')} ${tr('Hadith list')}`,'text')}${btn('bookmark',star?tr('★ Saved'):tr('☆ Save'),'soft')}</div>
 ${bar(esc(readName(k)),btn('jump',paired?tr('Hadith {0}',esc(row[0])):label+' '+num(n)+' / '+num(total),'soft'))}
 <small>${tr('{0} of {1} marked read',finished.length,total)}</small><progress value="${finished.length}" max="${total}" aria-label="${tr('Reading progress')}"></progress>
 ${repeat?`<div class="reread"><b>${tr('Reading this surah again')} · ${num(repeat.length)}/${num(total)}</b><small>${repeat.includes(n)?tr('✓ Counted this time'):tr('Tap Read again after this ayah.')} ${tr('Your Quran progress stays complete for this surah.')}</small></div>`:''}
 ${q?`<div class="between reader-options">${btn('language',tr('Reading options'),'text')}${btn('bangla','বাংলা','soft','','aria-pressed="'+['bn','both'].includes(mode)+'"')}${btn('listen',playing?tr('Stop audio'):tr('Listen'),'soft')}</div><small id="audioState" role="status">${esc(playing)}</small>`:''}
 ${paired?`<h3 class="topic" lang="en" dir="ltr">${esc(row[1])}</h3>`:''}
 <article class="reader panel stack">${paired?`<p lang="en" dir="ltr">${esc(row[2])}</p><aside class="study-note"><strong>${tr('Reading note')}</strong><p>${esc(studyNote(k,row))}</p><small>${'Daylight'} · ${tr('Context for study, not a ruling')}</small></aside>
 ${row[3]?`<details><summary>${tr('Arabic narration')}</summary><p class="arabic" lang="ar" dir="rtl">${esc(row[3])}</p></details>`:`<small>${tr('No matching Arabic text in this edition.')}</small>`}`:`<p class="arabic" lang="ar" dir="rtl">${esc(q?row[0]:row)}</p>`}
 ${q&&translit?`<p class="latin" dir="ltr">${esc(row[1])}</p>`:''}
 ${q&&['en','both'].includes(mode)?`<p lang="en" dir="ltr">${esc(row[2])}</p><small>${'Marmaduke Pickthall'} · 1930</small>`:''}
 ${q&&['bn','both'].includes(mode)?`<p lang="bn" dir="ltr">${esc(row[3])}</p>${row[4]?`<details><summary>টীকা</summary><p lang="bn" dir="ltr">${esc(row[4]).replace(/&lt;\/?b&gt;/g,'')}</p></details>`:''}<small>${tr('Abu Bakr Zakaria')} · ${'QuranEnc 1.1.1'}</small>`:''}
 </article><div class="reader-nav">${btn('prev',icon('left'),'soft','',n===1?`disabled aria-label="${tr('Previous')}"`:`aria-label="${tr('Previous')}"`)}
 ${btn('readDone',marked?`${icon('repeat')} ${tr('Read again')}`:tr('Mark read'),'primary')}
 ${btn('next',icon('right'),'soft','',n===total?`disabled aria-label="${tr('Next')}"`:`aria-label="${tr('Next')}"`)}</div>
 ${reads?`<div class="read-count"><b>${reads===1?tr('✓ Read {0} time',reads):tr('✓ Read {0} times',reads)}</b>${extra?`<small>${tr('Last repeat')} · ${esc(new Date(extra.at).toLocaleDateString(phoneLocale))}</small>`:''}</div>`:''}
 ${q&&finished.length===total&&!repeat?btn('repeatSurah',`${icon('repeat')} ${tr('Read surah again')}`,'soft'):''}
 ${q&&r.surahReads?.[k]?`<small>${tr('Full surah repeats')} · ${nfmt(r.surahReads[k])}</small>`:''}
 ${q&&finished.length===total&&!quranStatus(r).next?quranCard(r):''}
 <small>${q?`${'Tanzil Quran Text'} · ${tr('Transliteration is an approximate reading aid.')}`:paired?`${'Hadith API'} · ${tr('Reference numbers vary by edition.')}`:`${'Open Hadith Data'} · ${tr('Reference numbers vary by edition.')}`}</small>${btn('sources',tr('Sources and notices'),'text')}`
}
async function openReading(k,n,follow=false){
 if(!canRead(k,n))return;
 const request=++readRequest;
 if(!follow&&!(playChapter&&db.reading?.playback==='surah'&&k==='q'+playChapter))stopReadingAudio();
 try{
  const q=k[0]==='q',part=q?k:k+'_'+Math.floor((n-1)/100);
  if(loadedPart!==part){
   if(typeof volumeData==='undefined'){notify(tr('Opening the library… Please try again in a moment.'));return}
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
 }catch{notify(tr('Could not open this text. Update Android System WebView and try again.'))}
}
function stopReadingAudio(){
 if(playChapter&&audioBridge)audioBridge.stop();playing='';playChapter=0
}
window.recitationState=(state,n)=>{
 if(!readingView||page!=='library'||!playChapter)return;
 const full=db.reading?.playback==='surah',title=full?tr('Full surah'):tr('Ayah {0}',n);
 playing=state==='playing'?voices[chosenVoice()]+' · '+title:state==='loading'?tr('Loading {0}…',title):state==='buffering'?tr('Buffering…'):state==='paused'?tr('Paused for other audio…'):'';
 if(state==='error')notify(tr('Audio is unavailable. Check your connection and try again.'));
 if(!playing)playChapter=0;
 if(state==='playing'&&!full&&n!==readingView.n)openReading('q'+playChapter,n,true);
 else {const el=$('#audioState');if(el)el.textContent=playing;const control=$('[data-act=listen]');if(control)control.textContent=playing?tr('Stop audio'):tr('Listen')}
};
function libraryAction(a,v){
 if(bookAction(a,v)||repeatReading(a))return true;
 if(a==='read'||a==='nextUnread'){const [k,n]=v.split('|');openReading(k,+n)}
 else if(a==='shelf'){stopReadingAudio();readingView=null;go('library')}
 else if(a==='history'||a==='stars'){
  const list=(a==='history'?db.reading?.recent:db.reading?.stars)||[];
  modal(a==='history'?tr('Recently opened'):tr('Bookmarks'),list.length?list.map(x=>btn('read',`<span>${esc(refText(x.k,x.n))}${x.at?`<small>${esc(inOrder(new Date(x.at).toLocaleString(phoneLocale)))}</small>`:''}</span>`,'full left book-row',x.k+'|'+x.n)).join(''):`<p>${tr('No entries yet.')}</p>`)
 }else if(a==='sources'){
  modal(tr('Library sources'),`<p>${tr('Quran and transliteration from risan/quran-json')} · ${tr('CC BY-SA 4.0. English by Marmaduke Pickthall (1930). Bengali by Abu Bakr Zakaria, QuranEnc.com, version 1.1.1. Transliteration is machine-generated.')}</p>
  <p>${tr('Arabic recitations stream from EveryAyah.com for individual ayahs and MP3Quran.net for full surahs. Choose a Qari under Listen. Streaming uses data and stops when you leave the reader.')}</p>
  <p>${tr('English and paired Arabic entries and headings from fawazahmed0/hadith-api, edition 1. Daylight reading notes explain the topic or provide general reading guidance. They are separate from the source narration.')}</p>
  <p>${tr('Arabic narrations from mhashim6/Open-Hadith-Data, ODbL 1.0 and Database Contents License 1.0. Numbering follows that edition.')}</p>
  <p>${tr('Map data from Natural Earth and GeoNames.org, CC BY 4.0 for the city index.')}</p><small>${esc(catalog.notice)}</small>`);
 }else if(readingView&&['jump','prev','next','readDone','bookmark','language','bangla','listen','playAudio'].includes(a)){
  const {k,n}=readingView,r=db.reading;
  if(a==='jump'){
   if(k[0]==='e')modal(tr('Go to hadith'),field(tr('Source number'),'target',readingView.row[0],'text','required inputmode="decimal"'),tr('Open'),f=>{
    const i=catalog.books[+k.slice(1)].refs.indexOf(f.target.trim());if(i<0)throw Error(tr('This reference has no English text in this edition.'));openReading(k,i+1)
   });
   else modal((k[0]==='q'?tr('Go to ayah'):tr('Go to hadith')),field(tr('Number'),'target',n,'number','required min="1" max="'+lengthOf(k)+'"'),tr('Open'),f=>openReading(k,+f.target));
  }
  if(a==='bangla')commit(()=>r.translation=r.translation==='both'||r.translation==='bn'?'en':'both');
  if(a==='prev'||a==='next')openReading(k,n+(a==='next'?1:-1));
  if(a==='readDone'){
   const marked=r.finished[k]?.includes(n),repeat=r.repeats?.[k];
   commit(()=>markPassage(r,k,n),()=>{
    if(!marked&&k[0]==='q'&&!quranStatus(r).next)notify(tr('MashaAllah, you completed the Quran!'));
    else if(repeat&&!r.repeats[k])notify(tr('MashaAllah, you finished this surah again.'));
    else if(marked)notify(tr('Another reading saved. Your progress is kept.'))
   })
  }
  if(a==='bookmark')commit(()=>{const i=r.stars.findIndex(x=>x.k===k&&x.n===n);if(i<0)r.stars.push({k,n});else r.stars.splice(i,1)});
  if(a==='language')modal(tr('Reading options'),`<label>${tr('Translation')}<select name="translation">${options([['en',tr('English')],['bn','বাংলা'],['both',tr('English + বাংলা')],['none',tr('Arabic only')]],r.translation||usualTranslation)}</select></label><label class="checkline"><input type="checkbox" name="latin" ${(r.latin??lang!=='ar')?'checked':''}>${tr('Latin transliteration')}</label>`,tr('Save'),f=>commit(()=>{r.translation=f.translation;r.latin=!!f.latin}));
  if(a==='listen'){
   if(playing){stopReadingAudio();render(true);return true}
   const playback=r.playback==='ayah'?'ayah':'surah';
   modal(tr('Listen to Quran'),`<div class="qsummary"><small>${esc(readName(k))}</small><b>${tr('{0} ayahs',lengthOf(k))}</b></div>
    <label>${tr('Play')}<select name="playback">${options([['surah',tr('Full surah')],['ayah',`${tr('Single ayah')} · ${n}`]],playback)}</select></label>
    <label>${tr('Qari')}<select name="voice">${options(voices.map((name,i)=>[String(i),name]),String(chosenVoice()))}</select></label>
    <p class="small" id="playbackHelp"></p>
    <small>${audioBridge?tr('Streaming needs an internet connection. You can lock your screen and stop playback from the notification.'):tr('Install the Android app to listen. You can save your choices here.')}</small>
    ${audioBridge?btn('playAudio',tr('Play'),'primary full'):''}`,tr('Save preferences'),f=>commit(()=>{r.voice=+f.voice;r.playback=f.playback}));
   const mode=sheet.querySelector('[name=playback]');
   function update(){
    const full=mode.value==='surah';
    $('#playbackHelp').textContent=full?tr('One continuous recording from the beginning. Your reading position stays where you left it.'):tr('Listen to ayah {0} once, then stop.',n);
    const button=sheet.querySelector('[data-act=playAudio]');
    if(button)button.textContent=full?tr('Play full surah'):tr('Play ayah {0}',n);
   }
   mode.onchange=update;update()
  }
  if(a==='playAudio'&&audioBridge){
   const voice=Number(sheet.querySelector('[name=voice]').value),mode=sheet.querySelector('[name=playback]').value;
   const full=mode==='surah';
   commit(()=>{r.voice=voice;r.playback=mode},()=>{
    playChapter=Number(k.slice(1));
    playing=full?tr('Loading full surah…'):tr('Loading ayah {0}…',n);
    try{audioBridge.play(playChapter,full?1:n,voice,full)}catch{window.recitationState('error',n)}
   })
  }
 }else return false;
 return true;
}
document.addEventListener('input',e=>{
 if(e.target.id!=='surahSearch')return;
 const bare=s=>s.normalize('NFC').toLowerCase().replace(/[\s’'-]/g,''),query=bare(plainDigits(e.target.value.trim()));
 $('#surahs').classList.toggle('results',!!query);
 [...$('#surahs').children].forEach((row,i)=>row.hidden=/^\d+$/.test(query)?String(i+1)!==query:!bare(row.textContent+catalog.chapters[i].transliteration).includes(query))
});

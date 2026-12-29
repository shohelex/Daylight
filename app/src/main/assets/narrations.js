'use strict';
const voices=[tr('Mishary Rashid Alafasy'),tr('Mahmoud Khalil Al-Husary'),tr('Muhammad Siddiq Al-Minshawi'),tr('Abdul Basit Abdus Samad'),tr('Abdur Rahman As-Sudais'),tr('Saud Ash-Shuraim')];
function chosenVoice(){const i=db.reading?.voice;return Number.isInteger(i)&&voices[i]?i:0}
let bookList=null;
async function unpack(key){
 if(typeof volumeData==='undefined')throw Error('Library is loading');
 const bin=Uint8Array.from(atob(volumeData[key]),c=>c.charCodeAt(0));
 return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
function bookIndex(){
 const {i,rows,query}=bookList,b=catalog.books[i],k='e'+i,pos=db.reading?.positions?.[k];
 return `<div class="between">${btn('shelf',`${icon('left')} ${tr('Library')}`,'text')}${btn('read',tr('Arabic edition'),'soft','h'+i+'|'+(db.reading?.positions?.['h'+i]||1))}</div>
 ${bar(esc(tr(b.name)))}<small>${tr('{0} English narrations',rows.length)} · ${tr('Hadith API numbering')}</small>
 ${pos?btn('read',`${tr('Continue')} · ${tr('Hadith {0}',esc(rows[pos-1][0]))}`,'soft full',k+'|'+pos):''}
 <label>${tr('Find a hadith')}<input id="findReport" type="search" placeholder="${tr('Reference, topic or opening words')}" value="${esc(query)}"></label>
 <div id="reportRows"></div>`
}
function showNarrations(){
 const el=$('#reportRows');if(!bookList||!el)return;
 const {i,rows,query,offset}=bookList,s=plainDigits(query).toLowerCase().trim();
 const nums=[];
 rows.forEach(([ref,topic,text],idx)=>{
  if(!s||(/^\d+(\.\d+)?$/.test(s)?ref===s:(topic+' '+text).toLowerCase().includes(s)))nums.push(idx)
 });
 const size=20,shown=nums.slice(offset,offset+size);
 el.innerHTML=`<div class="between">${ib('bookPrev','left',tr('Previous results'))}<b>${shown.length?tr('{0} of {1}',nfmt(offset+1)+'–'+nfmt(offset+shown.length),nfmt(nums.length)):tr('No matching hadiths')}</b>${ib('bookNext','right',tr('Next results'))}</div>
 ${shown.map(j=>{
  const [ref,title,text]=rows[j],done=db.reading?.finished?.['e'+i]?.includes(j+1);
  return btn('read',`<span class="grow"><b lang="en" dir="ltr">${done?'✓ ':''}${esc(ref)} · ${esc(title)}</b><small lang="en" dir="ltr">${esc(text)}${text.length>=135?'…':''}</small></span>${icon('right')}`,'full left book-row','e'+i+'|'+(j+1))
 }).join('')}`;
 el.querySelector('[data-act=bookPrev]').disabled=!offset;
 el.querySelector('[data-act=bookNext]').disabled=offset+size>=nums.length;
}
async function showBook(i,position=1){
 if(!catalog.books[i])return;
 const request=++readRequest;
 try{
  const reuse=bookList?.i===i;
  const rows=reuse?bookList.rows:await unpack('index'+i);
  if(request!==readRequest)return;
  if(!reuse)bookList={rows,i,query:'',offset:Math.floor((position-1)/20)*20};
  readingView=null;page='library';render()
 }catch{notify(tr('Library is still opening. Please try again.'))}
}
function backToList(){
 const i=Number(readingView.k.slice(1)),n=readingView.n;
 if(readingView.k[0]==='e'&&bookList?.i===i&&!bookList.query)bookList.offset=Math.floor((n-1)/20)*20;
 showBook(i,readingView.k[0]==='e'?n:1)
}
function bookAction(a,v){
 if(a==='book')showBook(Number(v));
 else if(a==='toList')backToList();
 else if((a==='bookPrev'||a==='bookNext')&&bookList){bookList.offset=Math.max(0,bookList.offset+(a==='bookPrev'?-20:20));showNarrations();main.scrollTop=0}
 else return false;
 return true;
}
document.addEventListener('input',e=>{
 if(e.target.id==='findReport'&&bookList){
  bookList.query=e.target.value;bookList.offset=0;showNarrations()
 }
});
function studyNote(k,row){
 const [ref,title,text]=row;
 if(ref==='1'||k==='e1'&&ref==='3'){
  const note=[
   tr('Intention gives an action its moral purpose. Two people can make the same journey for very different reasons.'),
   tr('Anas explains his caution in transmitting reports. He fears attributing words to the Prophet ﷺ that the Prophet did not say.'),
   tr('The narrator describes how the Prophet ﷺ sought privacy when relieving himself. The example concerns everyday modesty.'),
   tr('This report connects prayer with purification and charity with the lawful source of a gift. Ghulul refers to property taken dishonestly from what was entrusted to someone.'),
   tr('The instruction concerns washing the hands after sleep before putting them into a shared water vessel.'),
   tr('This narration distinguishes a command to act from a prohibition. Notice how the speaker describes each responsibility.')
  ][Number(k.slice(1))];
  if(note)return note
 }
 const topics=[
  [/revelation|wahy/i,tr('Revelation refers to guidance communicated to the Prophet ﷺ. Notice whether the narrator describes how the message came or what it taught.')],
  [/purification|ablution|wudu|ghusl/i,tr('Purification can refer to washing for worship or removing an impurity. Wudu is a partial washing and ghusl is a full bath.')],
  [/fasting|ramadan/i,tr('The context is fasting. Look for the time of day and the circumstances of the person fasting, since these can change how an example applies.')],
  [/zakat|charity/i,tr('Zakat is an obligatory contribution. Sadaqah often means voluntary giving. The distinction helps identify which kind of giving is discussed.')],
  [/pilgrimage|hajj|umrah/i,tr('Hajj and Umrah are pilgrimages with distinct rites. Ihram is the pilgrim’s consecrated state. The place and stage of the journey matter.')],
  [/prayer|salat|adhan/i,tr('This chapter concerns worship. Watch for who led the prayer, whether it was obligatory or voluntary, and whether the report describes an action or a spoken instruction.')],
  [/faith|belief|tawheed/i,tr('This chapter explores faith. Notice how the report connects inward belief, speech and conduct.')],
  [/knowledge|introduction/i,tr('A narration may include a chain of transmitters before its message. The chain identifies who passed the account on to whom.')],
  [/marriage|divorce/i,tr('The family circumstances in these reports matter. Identify the people involved and which responsibility or right is being discussed.')],
  [/manners|character|greetings/i,tr('The focus is conduct toward others. Look at the effect of the speaker’s words or actions on the person being addressed.')],
  [/dream/i,tr('The narrator may describe a dream and then relate a separate interpretation. Keep the two parts distinct when reading.')],
  [/invocation|supplication|remembrance/i,tr('A supplication asks Allah for something. Remembrance can also express praise or gratitude. Notice the occasion for these words.')],
  [/sales|trade|business|transactions/i,tr('These reports concern dealings between people. Notice what each party knew, promised and received.')],
  [/funeral|burial/i,tr('These reports concern care for the deceased and those who mourn. The stage of the funeral gives context to the action described.')],
  [/virtues|merits/i,tr('This section records qualities, examples and occasions of distinction. Identify who or what is being praised and why.')],
  [/food|drink|eating/i,tr('The setting of a meal can explain the conduct described. Look for how the food or drink was obtained, shared or served.')],
  [/judgment|judgement|witness/i,tr('When a dispute is reported, separate the claims of each side from the evidence and the eventual decision.')],
  [/oaths|vows/i,tr('An oath affirms a statement or promise. A vow is a commitment to perform an act. Look for the exact wording in the report.')],
  [/dress|clothing/i,tr('The occasion, wearer and use of the garment give context to the account. A description of clothing may record a custom.')],
  [/qur.an|quran|tafsir/i,tr('The narrator may be quoting a verse, describing its setting or explaining its meaning. These are different layers of the account.')]
 ];
 const found=topics.find(([pattern])=>pattern.test(title));if(found)return found[1];
 if(/similar|same (?:hadith|meaning|report)|as above/i.test(text))return tr('This is a related transmission. Read the preceding reports in this section for the full wording and compare the difference noted here.');
 if(/\?/.test(text))return tr('This report contains a question. Read the response together with what the questioner asked and the circumstances described.');
 if(/forbade|prohibit/i.test(text))return tr('Identify the precise action being discouraged or prohibited and whom the speaker addressed. Related reports may explain the circumstances.');
 if(/I saw|used to|I observed/i.test(text))return tr('This is an account of observed conduct. Notice who witnessed the action and whether the narrator describes a particular occasion or a repeated practice.');
 return tr('The opening names can identify the transmitters of the report. Read the words attributed to each speaker separately from the narrator’s description.')
}

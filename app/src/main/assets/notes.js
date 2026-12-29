'use strict';
// Notes about a person's own practice, beside the projects they plan.
const noteTopics={'':tr('General'),salah:tr('Salah'),quran:tr('Quran'),dhikr:tr('Dhikr & dua'),fasting:tr('Fasting'),learning:tr('Learning')};
let notesView='notes',noteDraft=null,noteQuery='';
const noteTitle=n=>n.title||n.text.trim().split('\n')[0].slice(0,80);
function noteRows(){
 const plain=s=>s.normalize('NFC').toLowerCase(),words=plain(noteQuery.trim());
 const list=(db.notes||[]).filter(n=>!words||plain(n.title+' '+n.text+' '+noteTopics[n.topic]).includes(words))
  .sort((a,b)=>b.day.localeCompare(a.day)||b.at-a.at);
 return list.map(n=>btn('note',`<b>${esc(noteTitle(n))}</b><small>${fmt(n.day,{day:'numeric',month:'short',year:'numeric'})} · ${noteTopics[n.topic]}</small>${n.title||n.text.trim().includes('\n')||n.text.length>80?`<span>${esc(n.text)}</span>`:''}`,'note-card full',n.id)).join('')||
  (words?`<p class="small">${tr('No matching notes.')}</p>`:`<div class="empty"><h3>${tr('Write your first note')}</h3><p>${tr('Keep what you learned, a dua to remember or how your practice is going.')}</p>${btn('note',tr('Write a note'),'soft')}</div>`)
}
function notesPage(){
 const own=notesView==='notes',tabs=[['notes',tr('Notes')],['projects',tr('Projects')]];
 return `<div class="almanac"><div class="bar"><div><div class="kicker">${own?tr('Your practice'):tr('Long-term plans')}</div><h1>${own?tr('Notes'):tr('Projects')}</h1></div>${btn(own?'note':'project',`${icon('add')} ${tr('New')}`,'primary')}</div>
 <div class="tabs">${tabs.map(([v,t])=>btn('notesView',t,'',v,`aria-pressed="${notesView===v}"`)).join('')}</div></div>
 ${own?`${(db.notes||[]).length>5?`<label class="note-search">${tr('Find a note')}<input id="noteSearch" type="search" value="${esc(noteQuery)}" placeholder="${tr('Word or topic')}"></label>`:''}<div id="noteRows">${noteRows()}</div>`:projects(false)}`
}
function noteForm(id=''){
 const old=(db.notes||[]).find(n=>n.id===id),draft=noteDraft?.id===id?noteDraft:null,n=draft||old||{};
 modal(old?tr('Edit note'):tr('New note'),`${draft?`<small role="status">${tr('Your unsaved text is back.')}</small>`:''}${field(tr('Title (optional)'),'title',n.title||'','text','maxlength="100"')}
 <label>${tr('Note')}<textarea name="text" rows="8" maxlength="6000" required placeholder="${tr('What did you learn or notice today?')}">${esc(n.text||'')}</textarea></label>
 <div class="pair"><label>${tr('About')}<select name="topic">${options(Object.entries(noteTopics),n.topic||'')}</select></label>${dayInput(tr('Date'),'day',n.day||today(),'required')}</div>
 ${old?btn('deleteNote',tr('Delete note'),'text',id):''}`,tr('Save note'),f=>{
  if(!f.text.trim())throw Error(tr('Write something in the note first.'));
  commit(()=>{
   const list=db.notes??=[],next={title:f.title.trim(),text:f.text.trim(),topic:f.topic,day:f.day};
   const saved=list.find(x=>x.id===id);
   if(saved)Object.assign(saved,next);else list.push({id:makeId(),at:Date.now(),...next})
  },()=>{noteDraft=null;notify(tr('Note saved.'))})
 });
 // Closing the sheet by mistake keeps the text until it is saved or the app is closed.
 const form=sheet.querySelector('form');
 form.addEventListener('input',()=>noteDraft={id,...Object.fromEntries(new FormData(form))})
}
function noteAction(a,v){
 if(a==='note')noteForm(v);
 else if(a==='notesView'){notesView=v;render()}
 else if(a==='deleteNote')modal(tr('Delete note?'),`<p>${tr('Remove “{0}”? This cannot be undone.',esc(noteTitle(db.notes.find(n=>n.id===v))))}</p>`,tr('Delete'),()=>commit(()=>db.notes=db.notes.filter(n=>n.id!==v),()=>noteDraft=null));
 else return false;
 return true
}
document.addEventListener('input',e=>{if(e.target.id==='noteSearch'){noteQuery=e.target.value;$('#noteRows').innerHTML=noteRows()}});

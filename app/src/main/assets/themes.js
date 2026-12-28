'use strict';
// The looks of the app. Colors live in app.css under html[data-theme]. Each look draws its own sky.
const mosque=(x,y,k,fill)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="${fill}"><path d="M-58 0V-62h-2v-5h2v-9l3-12 3 12v9h2v5h-2V0zM52 0V-62h-2v-5h2v-9l3-12 3 12v9h2v5h-2V0z"/><path d="M-34 0v-26h8q-1-22 24-38l1-9 2-1-1 10q26 16 26 38h8V0z"/><path d="M-50 0v-15h100V0z"/></g>`;
const starDots=(list,fill)=>`<g fill="${fill}">${list.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
const skies={
 mihrab:()=>{
  const arch=x=>`M${x} 272V240q0-11 16-21 16 10 16 21v32z`,row=Array.from({length:11},(_,i)=>arch(3+i*38.4)).map(d=>`<path d="${d}"/>`).join('');
  return `<svg class="sky" viewBox="0 0 420 270" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs>
  <pattern id="girih" width="54" height="54" patternUnits="userSpaceOnUse"><g fill="none" stroke="#e7c67f" stroke-width=".9"><path d="M27 9l5.3 5.3h7.4v7.4L45 27l-5.3 5.3v7.4h-7.4L27 45l-5.3-5.3h-7.4v-7.4L9 27l5.3-5.3v-7.4h7.4z"/><path d="M27 0v9M27 45v9M0 27h9M45 27h9M0 0l14.3 14.3M54 0L39.7 14.3M0 54l14.3-14.3M54 54L39.7 39.7"/></g></pattern>
  <linearGradient id="fadeGirih" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".8" stop-color="#fff" stop-opacity=".07"/></linearGradient><mask id="girihMask"><rect width="420" height="270" fill="url(#fadeGirih)"/></mask>
  <linearGradient id="lamp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset="1" stop-color="#e4b45c"/></linearGradient></defs>
  <rect width="420" height="270" fill="url(#girih)" mask="url(#girihMask)"/>
  <circle class="disc" cx="377" cy="116" r="27" fill="#f3d694"/>
  <path d="M0 213h420v59H0z" fill="#0a322b"/><path d="M0 211h420v2H0z" fill="#d7ae62"/>
  <g fill="url(#lamp)" class="arches">${row}</g>
  <g fill="none" stroke="#d7ae62" stroke-width="1.2">${row}</g></svg>`
 },
 layl:()=>`<svg class="sky" viewBox="0 0 420 270" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><radialGradient id="glow"><stop offset="0" stop-color="#f2d59b" stop-opacity=".42"/><stop offset="1" stop-color="#f2d59b" stop-opacity="0"/></radialGradient></defs>
  ${starDots([[34,70,1],[78,26,1.4],[128,58,.9],[171,22,1.1],[214,66,1.5],[246,30,.9],[288,58,1.1],[402,74,1.2],[388,28,1],[312,20,1.3],[22,128,.9],[318,128,.9],[408,142,1]],'#f6e7c3')}
  <circle cx="374" cy="106" r="70" fill="url(#glow)"/><path d="M381 81a26 26 0 1 0 17 40 22 22 0 1 1-17-40z" fill="#f2d59b"/>
  <path d="M0 226q60-20 128-8t120-8 172-16v76H0z" fill="#1a2748"/>${mosque(362,234,.8,'#0a1020')}
  <path d="M0 238q84-16 170-5t250-9v46H0z" fill="#0a1020"/><path d="M0 238q84-16 170-5t250-9" fill="none" stroke="#e3bd7a" stroke-opacity=".6"/></svg>`,
 sahar:()=>`<svg class="sky" viewBox="0 0 420 270" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><radialGradient id="dawn"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <circle cx="376" cy="112" r="74" fill="url(#dawn)" opacity=".6"/><circle class="disc" cx="376" cy="112" r="24" fill="#fff"/>
  <path d="M0 196q70-34 150-16t128-14 142-6v110H0z" fill="#aab4ea" opacity=".5"/>
  ${mosque(362,230,.8,'#6f7ccb')}
  <path d="M0 222q92-26 186-9t234-12v69H0z" fill="#8490d8" opacity=".55"/>
  <path d="M0 244q110-22 214-7t206-8v41H0z" fill="var(--paper)"/></svg>`,
 // Black silk in soft folds, an embroidered gold belt and two lit lamps.
 kiswah:()=>{
  const leaf=(x,y,a,k=1)=>`<path transform="translate(${x} ${y}) rotate(${a}) scale(${k})" d="M0 0q5-5.4 12 0-7 5.4-12 0z"/>`;
  // One repeat of the belt: a lobed rosette and a scrolling vine.
  const motif=`<g fill="url(#thread)">${[0,45,90,135].map(a=>`<ellipse rx="13.5" ry="4.6" transform="translate(0 229) rotate(${a})"/>`).join('')}</g><circle cy="229" r="6.6" fill="#14100a"/><circle cy="229" r="4.7" fill="none" stroke="url(#thread)" stroke-width="1.1"/><circle cy="229" r="2" fill="#ffeab0"/>
  <path d="M15 229c7-13 19-13 27 0s20 13 27 0M27 219.5c5 1 7 5 4.5 8-2 2-5 .6-4.5-2M57 238.5c-5-1-7-5-4.5-8 2-2 5-.6 4.5 2" fill="none" stroke="url(#thread)" stroke-width="1.35" stroke-linecap="round"/><g fill="url(#thread)">${leaf(19,222.5,-62,.72)}${leaf(35,221.5,-28,.78)}${leaf(41,228,38,.72)}${leaf(43,230,218,.72)}${leaf(49,236.5,152,.78)}${leaf(65,235.5,118,.72)}<circle cx="42" cy="217.5" r="1.4"/><circle cx="42" cy="240.5" r="1.4"/></g>`;
  const beads=y=>Array.from({length:71},(_,i)=>`<circle cx="${i*6}" cy="${y}" r="1.25"/>`).join('');
  // A mosque lamp: a flared neck, a round body on a small foot, and three chains.
  const lamp=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-240V-49" stroke="url(#thread)" stroke-width="1.3" stroke-dasharray="3.4 1.6"/><circle cy="-48" r="3" fill="url(#thread)"/><path d="M0-46L-19 3M0-46L19 3M0-46v24" stroke="#dcb866" stroke-width=".9"/>
  <path d="M-15-24q15 5 30 0-1 13-8 20 15 5 15 17 0 11-15 16h-14q-15-5-15-16 0-12 15-17-7-7-8-20z" fill="url(#flame)" stroke="url(#thread)" stroke-width="1.6" stroke-linejoin="round"/>
  <g fill="none" stroke="#9b6c20" stroke-width="1"><path d="M-14-19q14 5 28 0M-7.5-4h15M-20 5q20 7 40 0M-20 20q20 8 40 0"/><path d="M-8-20l2.5 14M8-20l-2.5 14M0-18v13" stroke-opacity=".7"/><circle cy="14" r="5.4"/><path d="M0 8.6l1.5 3.9 3.9 1.5-3.9 1.5L0 19.4l-1.5-3.9L-5.4 14l3.9-1.5z" fill="#fff6d8"/><path d="M-19 13q4-5 8 0-4 5-8 0zM19 13q-4-5-8 0 4 5 8 0z"/></g>
  <path d="M-6 29h12l4 7h-20zM-2.4 36h4.8L0 43z" fill="url(#thread)"/><circle cx="-19" cy="4" r="1.5" fill="#ffeab0"/><circle cx="19" cy="4" r="1.5" fill="#ffeab0"/></g>`;
  return `<svg class="sky" viewBox="0 0 420 270" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs>
  <linearGradient id="thread" gradientUnits="userSpaceOnUse" x1="0" y1="205" x2="24" y2="252" spreadMethod="reflect"><stop offset="0" stop-color="#fff0bd"/><stop offset=".45" stop-color="#dcb35a"/><stop offset="1" stop-color="#a97b2c"/></linearGradient>
  <linearGradient id="fold"><stop offset="0" stop-color="#fff" stop-opacity=".085"/><stop offset=".3" stop-color="#fff" stop-opacity=".015"/><stop offset=".72" stop-color="#000" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
  <radialGradient id="flame" cy=".56"><stop offset="0" stop-color="#fffbe8"/><stop offset=".4" stop-color="#ffdf93"/><stop offset="1" stop-color="#c98a2c"/></radialGradient><radialGradient id="lampGlow"><stop offset="0" stop-color="#ffd488" stop-opacity=".62"/><stop offset=".45" stop-color="#f3b756" stop-opacity=".18"/><stop offset="1" stop-color="#f3b756" stop-opacity="0"/></radialGradient>
  <pattern id="weave" width="36" height="30" patternUnits="userSpaceOnUse"><g fill="none" stroke="#e9cf90"><path d="M0 14L18 2l18 12" stroke-width="2.6" stroke-opacity=".075"/><path d="M0 20L18 8l18 12M0 28L18 16l18 12" stroke-width=".8" stroke-opacity=".12"/></g></pattern>
  <pattern id="folds" width="84" height="270" patternUnits="userSpaceOnUse"><rect width="84" height="270" fill="url(#fold)"/></pattern></defs>
  <rect width="420" height="270" fill="url(#weave)"/><rect width="420" height="270" fill="url(#folds)"/>
  <g class="lamps"><circle cx="366" cy="142" r="80" fill="url(#lampGlow)"/><circle cx="405" cy="96" r="44" fill="url(#lampGlow)"/></g>${lamp(405,93,.56)}${lamp(366,134,1)}
  <path d="M0 204h420v50H0z" fill="#14100a"/>${[0,1,2,3,4,5].map(i=>`<g transform="translate(${i*84-1})">${motif}</g>`).join('')}
  <g fill="#e6c677">${beads(210)}${beads(248)}</g><path d="M0 205h420M0 253h420" stroke="url(#thread)" stroke-width="2.2"/><path d="M0 213.5h420M0 244.5h420" stroke="#dcb866" stroke-width=".8"/></svg>`
 },
 // Painted tiles, a wide dome and slim minarets.
 iznik:()=>{
  const slim=x=>`<path d="M${x-3} 236v-82h-2v-4h2v-14h-2v-4h2v-12l3-22 3 22v12h2v4h-2v14h2v4h-2v82z"/>`;
  return `<svg class="sky" viewBox="0 0 420 270" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><pattern id="tile" width="60" height="60" patternUnits="userSpaceOnUse"><g fill="none" stroke="#d9f4f3" stroke-width="1" stroke-opacity=".2"><path d="M30 12q7 9 0 18-7-9 0-18zM30 48q7-9 0-18-7 9 0 18zM12 30q9-7 18 0-9 7-18 0zM48 30q-9-7-18 0 9 7 18 0z"/><path d="M0 0q16 4 18 18M60 0q-16 4-18 18M0 60q16-4 18-18M60 60q-16-4-18-18"/></g><g fill="#ff8f77" fill-opacity=".4"><circle cx="30" cy="30" r="2.2"/><circle cx="0" cy="0" r="2.5"/><circle cx="60" cy="0" r="2.5"/><circle cx="0" cy="60" r="2.5"/><circle cx="60" cy="60" r="2.5"/></g></pattern><linearGradient id="fadeTile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".85" stop-color="#fff" stop-opacity=".15"/></linearGradient><mask id="tileMask"><rect width="420" height="270" fill="url(#fadeTile)"/></mask></defs>
  <rect width="420" height="270" fill="url(#tile)" mask="url(#tileMask)"/><circle class="disc" cx="378" cy="100" r="21" fill="#fff3d2"/>
  <g class="skyline" fill="#123f7d">${slim(337)}${slim(413)}<path d="M345 236v-22q0-13 12-15 2-17 17-19l1-10 1 10q15 2 17 19 12 2 12 15v22z"/></g>
  <path d="M0 236h420v36H0z" fill="#123f7d"/><path d="M0 236h420" stroke="#ff8f77" stroke-width="2"/><g fill="none" stroke="#bfeeee" stroke-width="1.3">${Array.from({length:14},(_,i)=>`<path d="M${i*30} 262q15-26 30 0"/><path d="M${i*30+15} 262v-9"/>`).join('')}</g><g fill="#ff8f77">${Array.from({length:14},(_,i)=>`<circle cx="${i*30}" cy="255" r="2.4"/>`).join('')}</g></svg>`
 },
 // An olive branch over soft hills.
 zaytun:()=>{
  const leaf=(x,y,a,k=1,fill='#7f9150')=>`<path transform="translate(${x} ${y}) rotate(${a}) scale(${k})" d="M0 0q14-9 30 0-16 9-30 0z" fill="${fill}"/>`,olive=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="5.5" ry="7" fill="#4d5a2b"/><ellipse cx="${x-1.7}" cy="${y-2.5}" rx="1.3" ry="2" fill="#c3cf94"/>`;
  return `<svg class="sky" viewBox="0 0 420 270" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><circle class="disc" cx="345" cy="100" r="22" fill="#fffbe6"/>
  <path d="M0 206q80-36 170-14t130-16 120-4v98H0z" fill="#b8c590" opacity=".6"/><path d="M0 226q100-26 200-8t220-14v66H0z" fill="#98aa6a" opacity=".55"/>
  <path d="M424 74q-34 26-46 62t-34 56" fill="none" stroke="#6a5a38" stroke-width="2.2" stroke-linecap="round"/>
  ${leaf(410,86,150)}${leaf(402,94,18,.8,'#96a765')}${leaf(394,106,168,1.05,'#96a765')}${leaf(388,114,40,.95)}${leaf(382,126,186)}${leaf(377,138,52,1,'#96a765')}${leaf(372,150,196,.95,'#96a765')}${leaf(366,162,62,.9)}${leaf(358,174,206,.85)}${leaf(350,184,80,.8,'#96a765')}
  ${olive(396,122)}${olive(369,137)}${olive(383,156)}<path d="M0 247q110-20 214-6t206-9v38H0z" fill="var(--paper)"/></svg>`
 },
 // A rose with drifting petals.
 ward:()=>{
  const ring=(n,d,rx,ry,fill,turn=0)=>Array.from({length:n},(_,i)=>`<ellipse cx="0" cy="${-d}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${turn+i*360/n})"/>`).join(''),petal=(x,y,a,o)=>`<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0q7-9 14 0-7 8-14 0z" fill="#e58ba2" opacity="${o}"/>`;
  return `<svg class="sky" viewBox="0 0 420 270" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <path d="M0 208q84-34 176-14t132-14 112-4v94H0z" fill="#f0a9b8" opacity=".42"/><path d="M0 228q100-26 200-8t220-14v64H0z" fill="#e58ba2" opacity=".38"/>
  <g fill="none" stroke="#6f8a5c" stroke-width="2.6" stroke-linecap="round"><path d="M376 140q4 44-8 92"/></g><path d="M377 178q18-18 34-8-12 18-34 8zM373 200q-20-14-34-2 14 15 34 2z" fill="#86a071"/>
  <g transform="translate(376 118)">${ring(6,17,15,17,'#f2a7b7')}${ring(5,11,12,14,'#e27b95',20)}${ring(4,6,8.5,10,'#cc5577',45)}<path d="M-5 1q0-7 6-6t5 6-6 6-5-5 4-4" fill="none" stroke="#8f2c4d" stroke-width="1.6" stroke-linecap="round"/></g>
  ${petal(30,62,20,.45)}${petal(128,30,-30,.35)}${petal(214,56,50,.4)}${petal(300,34,10,.35)}${petal(334,176,-24,.7)}${petal(402,214,36,.7)}${petal(262,226,-14,.6)}
  <path d="M0 247q110-20 214-6t206-9v38H0z" fill="var(--paper)"/></svg>`
 }
};
const looks=[['mihrab','Mihrab','Emerald, ivory and brass'],['sunset','Sunset','Peach and plum'],['layl','Layl','Midnight blue and gold'],['sahar','Sahar','Soft light before sunrise'],['kiswah','Kiswah','Black cloth, white marble'],['iznik','Iznik','Turquoise and cobalt tiles'],['zaytun','Zaytun','Olive and sage'],['ward','Ward','Rose and blush']];
// This file runs in the head, before the page is drawn and before the records are read.
const lookBridge=window.DaylightLook,darkMode=matchMedia('(prefers-color-scheme:dark)');
const phoneDark=()=>lookBridge?!!lookBridge.dark():darkMode.matches;
// The look travels with the records. An unknown name, from a newer version, opens as Mihrab.
function lookOf(data){
 const saved=data?.look;
 return {id:looks.some(l=>l[0]===saved?.id)?saved.id:'mihrab',dark:saved?.dark!==false}
}
// Sunset is the base style sheet, so it has no name of its own there.
const showLook=id=>{const root=document.documentElement;if(id==='sunset')delete root.dataset.theme;else root.dataset.theme=id};
// Open in the last look, so a dark one does not start with a flash of light.
{const last=lookBridge?.last?.();showLook(looks.some(l=>l[0]===last)?last:phoneDark()?'layl':'mihrab')}
const shownLook=data=>{const look=lookOf(data);return look.dark&&phoneDark()?'layl':look.id};
const lookArt=id=>skies[id]?.()||art;
const heroArt=()=>lookArt(document.documentElement.dataset.theme);
let paintedBars='';
function paintBars(){
 if(!lookBridge)return;
 const id=document.documentElement.dataset.theme,root=getComputedStyle(document.documentElement);
 const hex=list=>'#'+list.map(n=>Math.round(+n).toString(16).padStart(2,'0')).join('');
 let pair=['#3a2a48','#3a2a48'];
 if(id){
  const head=main.querySelector('.hero,.almanac'),first=head&&getComputedStyle(head).backgroundImage.match(/rgb\((\d+), (\d+), (\d+)\)/);
  pair=[first?hex(first.slice(1)):root.getPropertyValue('--plum').trim(),root.getPropertyValue('--paper').trim()];
  // An open form dims the page, so the strip above it is dimmed too.
  const shade=sheet.open&&getComputedStyle(sheet,'::backdrop').backgroundColor.match(/[\d.]+/g)?.map(Number);
  if(shade?.length===4)pair[0]=hex([1,3,5].map((at,i)=>parseInt(pair[0].slice(at,at+2),16)*(1-shade[3])+shade[i]*shade[3]))
 }
 pair.push(id||'sunset');
 if(paintedBars!==pair.join()){paintedBars=pair.join();lookBridge.bars(...pair)}
}
function applyLook(data){
 const root=document.documentElement,before=root.dataset.theme;
 showLook(shownLook(data));
 return before!==root.dataset.theme
}
function repaintLook(){
 if(applyLook(db)){const sky=main.querySelector('.hero .sky');if(sky)sky.outerHTML=heroArt()}
 paintBars();
 const note=document.querySelector('#lookNote');if(note)note.textContent=lookNote()
}
window.lookChanged=repaintLook;
darkMode.addEventListener('change',repaintLook);
const lookNote=()=>shownLook(db)!==lookOf(db).id?'Your phone is in dark mode now, so Layl is showing.':'';
function lookForm(){
 const now=lookOf(db);
 modal('Appearance',`<div class="look-list" role="radiogroup" aria-label="Look">${looks.map(([id,name,note])=>`<label class="look-card"><input type="radio" name="look" value="${id}" ${id===now.id?'checked':''}><span class="look-art look-${id}">${lookArt(id)}</span><span><b>${name}</b><small>${note}</small></span></label>`).join('')}</div>
 <label class="checkline"><input type="checkbox" name="dark" ${now.dark?'checked':''}>Use Layl when the phone is in dark mode</label>
 <small id="lookNote" role="status">${lookNote()}</small>`);
 const form=sheet.querySelector('form');
 // A tap on a look shows and keeps it at once.
 form.addEventListener('change',()=>{
  const before=db.look,f=new FormData(form);
  db.look={id:f.get('look'),dark:f.has('dark')};
  try{writeRecords()}catch{if(before)db.look=before;else delete db.look;notify('Could not save. Check your storage and try again.');return}
  repaintLook()
 })
}

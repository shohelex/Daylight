'use strict';
// The language of the app. The English text is the key, so a text without a translation shows in English.
// Records never hold translated labels, except names a person can edit.
const languages=[['en','English','English'],['bn','বাংলা','Bangla'],['ar','العربية','Arabic'],['ur','اردو','Urdu'],['hi','हिन्दी','Hindi']];
const words={},wordTag=typeof document==='undefined'?null:document.currentScript;
const languageBridge=typeof window==='undefined'?null:window.DaylightLook?.language?window.DaylightLook:null;
const savedLanguage=(()=>{try{return languageBridge?languageBridge.language():localStorage.getItem('daylight-language')||''}catch{return ''}})();
const lang=languages.some(l=>l[0]===savedLanguage)?savedLanguage:'en';
// The Gregorian calendar everywhere. Bangla and Arabic also have their own digits.
const locale={en:'en-US',bn:'bn-BD-u-ca-gregory-nu-beng',ar:'ar-EG-u-ca-gregory-nu-arab',ur:'ur-PK-u-ca-gregory-nu-latn',hi:'hi-IN-u-ca-gregory-nu-latn'}[lang];
// English keeps the phone's own way of writing a full date.
const phoneLocale=lang==='en'?undefined:locale;
const numerals={bn:'০১২৩৪৫৬৭৮৯',ar:'٠١٢٣٤٥٦٧٨٩'}[lang];
const num=v=>numerals?String(v).replace(/\d/g,d=>numerals[d]):String(v);
// Urdu writes 9:20 AM from left to right inside its own right-to-left line.
const inOrder=s=>lang==='ur'?s.replace(/\d+:\d\d(:\d\d)?\s[AP]M/g,'\u2066$&\u2069'):s;
// Numbers typed on a Bangla, Arabic, Urdu or Hindi keyboard.
const plainDigits=s=>s.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef]/g,d=>d.charCodeAt()-(d<'\u0900'?0:6)&15);
const pluralOf=new Intl.PluralRules(lang);
// A translation can be one text, or one text for each plural form of its first number.
function tr(text,...values){
 let say=words[text]??text;
 if(typeof say==='object'){const n=values.find(v=>typeof v==='number');say=say[pluralOf.select(n??1)]??say.other}
 return values.length?say.replace(/\{(\d)\}/g,(_,i)=>typeof values[i]==='number'?values[i].toLocaleString(locale):values[i]??''):say
}
const addWords=(code,list)=>{if(code===lang)Object.assign(words,list)};
if(wordTag){
 document.documentElement.lang=lang;document.documentElement.dir=['ar','ur'].includes(lang)?'rtl':'ltr';
 if(lang!=='en'&&!('all' in wordTag.dataset))document.write('<script src="words-'+lang+'.js"><\/script>')
}
function saveLanguage(code){
 if(languageBridge)languageBridge.setLanguage(code);else localStorage.setItem('daylight-language',code);
 location.reload()
}
// The language question. A new install asks first. After an update it comes once, because nothing has been chosen yet.
const askLanguage=!savedLanguage&&(!!languageBridge||!!wordTag&&'all' in wordTag.dataset);
// "Language" stays readable for somebody who picked the wrong one.
const languageLabel=()=>lang==='en'?'Language':tr('Language')+' · Language';
const languageList=()=>`<div class="stack language-list">${languages.map(([code,name,english])=>btn('speak',`<b lang="${code}">${name}</b>${code===savedLanguage?icon('check'):`<small lang="en">${code==='en'?'':english}</small>`}`,'full language',code,`aria-pressed="${code===savedLanguage}"`)).join('')}</div>`;
function languageScreen(){
 nav.hidden=true;
 main.innerHTML=`<section class="onboard"><header class="hero dusk">${heroArt()}<div class="kicker">Daylight</div><h1>Choose your language</h1></header>
 <div class="onboard-body stack">${languageList()}<small>You can change it later under Appearance.</small></div></section>`;
 paintBars()
}
function languageForm(){
 modal(languageLabel(),`<div class="stack">${languageList()}<small>${tr('Your records stay as they are. The names you typed are not translated.')}</small></div>`)
}
if(typeof module!=='undefined')module.exports={tr,num,inOrder,locale,phoneLocale,lang,languages};

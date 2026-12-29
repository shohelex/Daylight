// Bundle the exact app assets for a single-file desktop preview.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assets=path.resolve(__dirname,'../app/src/main/assets');
const read=f=>fs.readFileSync(path.join(assets,f),'utf8').replaceAll('\r\n','\n');
const code=[read('model.js'),read('app.js'),read('adhan.js'),read('prayers.js'),read('care.js'),...['catalog','volumes','account','local','narrations','reading','timetable','history','alerts','tasbeeh','notes','themes','moon','words','words-bn','words-ar','words-ur','words-hi','words-id','words-ms','words-tr','words-fr','words-fa'].map(x=>read(x+'.js'))];
const style=read('app.css');
function hash(s){return "'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'"}
let src=read('index.html').replace("script-src 'self'","script-src "+code.map(hash).join(' '))
 .replace("style-src 'self'","style-src "+hash(style))
 .replace('<link rel="stylesheet" href="app.css">',()=>'<style>'+style+'</style>')
 .replace('<script src="adhan.js"></script>',()=>'<script>'+code[2]+'</script>')
 .replace('<script src="prayers.js"></script>',()=>'<script>'+code[3]+'</script>')
 .replace('<script src="model.js"></script>',()=>'<script>'+code[0]+'</script>')
 .replace('<script src="care.js"></script>',()=>'<script>'+code[4]+'</script>')
 .replace('<script src="app.js"></script>',()=>'<script>'+code[1]+'</script>');
for(const [i,n] of ['catalog','volumes','account','local','narrations','reading','timetable','history','alerts','tasbeeh','notes','themes','moon'].entries())src=src.replace('<script src="'+n+'.js"></script>',()=>'<script>'+code[i+5]+'</script>');
// One file holds every language, so the page does not have to load a word list.
src=src.replace('<script src="words.js"></script>',()=>'<script data-all>'+code[18]+'</script>'+code.slice(19).map(x=>'<script>'+x+'</script>').join(''));
const out=path.resolve(__dirname,'../releases');
fs.mkdirSync(out,{recursive:true});
src=src.replace('</head>',()=> '<!-- Adhan JS 4.4.6\n'+read('adhan-LICENSE.txt')+'\n-->\n</head>');
fs.writeFileSync(path.join(out,'Daylight-preview.html'),src);

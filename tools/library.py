"""Regenerate the bundled editions from a local source directory. No personal data."""
import base64, csv, gzip, hashlib, json, sys
from pathlib import Path
base=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[1]
assets=dest/'app/src/main/assets'
licenses=dest/'licenses'
def dump(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def read(f):
    return json.loads((base/(f+'.json')).read_text(encoding='utf-8-sig'))
def save(p,s):
    p.write_text(s,encoding='utf-8')
packs={}
def add(name,obj):
    plain=dump(obj).encode()
    zipped=gzip.compress(plain,compresslevel=6,mtime=0)
    assert gzip.decompress(zipped)==plain
    packs[name]=base64.b64encode(zipped).decode()
ar,en,bn,la,chapters=[read(x) for x in ['q-ar','q-en','q-bn','q-la','chapters']]
assert all(len(x)==114 for x in (ar,en,bn,la,chapters))
assert sum(x['total_verses'] for x in chapters)==6236
for i,ch in enumerate(chapters):
    cnt=ch['total_verses']
    rows=[]
    for d in ar,en,bn,la:
        assert d[i]['id']==ch['id']==i+1 and len(d[i]['verses'])==cnt
    for n in range(cnt):
        a,e,b,l=[d[i]['verses'][n] for d in (ar,en,bn,la)]
        assert a['id']==e['id']==b['id']==l['id']==n+1
        row=[a['text'],l['transliteration'],e['translation'],b['translation'],b.get('footnotes','')]
        assert all(x.strip() for x in row[:4]),(i,n)
        rows.append(row)
    add('q'+str(i+1),rows)
notice=ar[0]['notice']
assert all(x['notice']==notice for x in ar)
info={'notice':notice,'source':'https://github.com/risan/quran-json','license':'CC BY-SA 4.0','transliteration':read('notice'),
      'translations':[x for x in read('versions')['editions'] if x['path'] in ('/translations/bn-zakaria/','/translations/en-pickthall/')]}
save(licenses/'quran-editions.json',dump(info))
save(licenses/'Tanzil.txt',notice)
books=[]
csv.field_size_limit(2000000)
for i,(name,tag,cnt) in enumerate([('Sahih al-Bukhari','bukhari',7008),('Sahih Muslim','muslim',5362),('Sunan Abi Dawud','abu-dawud',4590),('Jamiʿ at-Tirmidhi','tirmidhi',3891),('Sunan an-Nasa’i','nasai',5662),('Sunan Ibn Majah','ibn-maja',4332)]):
    path=next((base/'openhadith').glob('*/*/*'+tag+'*mush*.csv'))
    with path.open(encoding='utf-8-sig',newline='') as inp:
        items=list(csv.reader(inp))
    assert len(items)==cnt
    assert all(int(r[0])==n and r[1].strip() for n,r in enumerate(items,1))
    for section in range(0,cnt,100):
        add('h'+str(i)+'_'+str(section//100),[r[1] for r in items[section:section+100]])
    tag=['bukhari','muslim','abudawud','tirmidhi','nasai','ibnmajah'][i]
    english=read('eng-'+tag)
    arabic=read(tag)
    assert len(english['hadiths'])==len(arabic['hadiths'])
    joined=[]
    index=[]
    for x,y in zip(english['hadiths'],arabic['hadiths']):
        assert x['hadithnumber']==y['hadithnumber'] and x['reference']==y['reference']
        if not x['text'].strip(): continue
        ref=x['reference']
        title=english['metadata']['sections'].get(str(ref['book'])) or 'Other narrations'
        number=str(x['hadithnumber'])
        joined.append([number,title,x['text'],y['text']])
        sample=' '.join(x['text'].split())[:135]
        index.append([number,title,sample])
    assert len({row[0] for row in index})==len(index)
    add('index'+str(i),index)
    for section in range(0,len(joined),100):
        add('e'+str(i)+'_'+str(section//100),joined[section:section+100])
    books.append({'name':name,'count':cnt,'english':len(joined),'refs':[x[0] for x in joined]})
    print(tag,len(joined),'English entries;',sum(bool(r[3].strip()) for r in joined),'Arabic matches')
save(licenses/'Hadith-API.txt',(base/'hadith-license.txt').read_text(encoding='utf-8')+'\nSource: https://github.com/fawazahmed0/hadith-api/tree/1/editions\n')
save(licenses/'Open-Hadith-Data.txt',next((base/'openhadith').glob('*/LICENSE')).read_text(encoding='utf-8')+'\nhttps://github.com/mhashim6/Open-Hadith-Data\nArabic narration column only, grouped by 100 in source order. Derived collection under ODbL 1.0.\n')
cities=[]
for line in (base/'cities/cities15000.txt').read_text(encoding='utf-8').splitlines():
    row=line.split('\t')
    cities.append([row[1],float(row[4]),float(row[5]),row[17],int(row[14])])
cities.sort(key=lambda x:-x[4])
rings=[]
for feature in read('map')['features']:
    g=feature['geometry']
    for shape in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates']):
        ring=shape[0]
        points=[]
        for x,y,*_ in ring:
            if not points or abs(x-points[-1][0])+abs(y-points[-1][1])>.045:
                points.append([round(x,3),round(y,3)])
        if len(points)>2:rings.append(points)
save(assets/'catalog.js',"const catalog="+dump({'chapters':chapters,'books':books,'notice':notice,'towns':cities,'land':rings})+";\n")
save(assets/'volumes.js','// '+notice.replace('\n',' ')+'\nconst volumeData='+dump(packs)+';\n')
save(licenses/'library-sha256.txt',''.join(hashlib.sha256((assets/file).read_bytes()).hexdigest()+'  '+file+'\n' for file in ['catalog.js','volumes.js']))
print('Validated 114 surahs, 6236 verse IDs across four texts,',sum(x['count'] for x in books),'Arabic reports,',len(cities),'towns,',len(packs),'compressed sections.')

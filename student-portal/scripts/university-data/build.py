"""Builds lib/data/*.json (degree programmes, fees, scholarships, housing) from official open data.

Usage: python3 scripts/university-data/build.py <raw-dir>

<raw-dir> holds the files listed in scripts/university-data/README.md: the Universitaly course
catalogue export and the MUR USTAT CSVs. Nothing else is read, so the output is reproducible.
"""
import csv, json, os, re, sys, unicodedata, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from universitaly_codes import UMAP
RAW=(sys.argv[1] if len(sys.argv) > 1 else 'raw').rstrip('/') + '/'
def norm(s): return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFD',s or '').encode('ascii','ignore').decode().lower())
def num(s):
    s=(s or '').strip().replace('.','').replace(',','.')
    try: return float(s)
    except: return 0.0
rows=lambda f: list(csv.DictReader(open(RAW+f, encoding='utf-8', errors='replace'), delimiter=';'))
atenei={a['COD_Ateneo']:a for a in rows('atenei.csv')}
ours=[]
for l in open(os.path.join(ROOT, 'lib', 'italian-universities.ts')):
    m=re.match(r'\s*\{ name: "((?:[^"\\]|\\.)*)", type: "(\w+)", region: "([^"]+)", city: "([^"]+)"', l)
    if m: ours.append(dict(name=m.group(1).replace('\\"','"'), type=m.group(2), region=m.group(3), city=m.group(4)))
by_lower={a['NomeEsteso'].lower().replace('  ',' ').strip():c for c,a in atenei.items() if a['Status']=='A'}
EXTRA={'Libera Università Mediterranea LUM "Giuseppe Degennaro"':'07203','Scuola Superiore di Studi Universitari e Perfezionamento "S. Anna" di Pisa':'05003',"Università degli studi Ca' Foscari di Venezia":'02701','LUISS - Libera Università internazionale degli studi sociali Guido Carli di Roma':'05805','Gran Sasso Science Institute - Scuola di dottorato internazionale dell\'Aquila':'06603','Università telematica non statale "Leonardo da Vinci" di Torrevecchia Teatina (CH)':'06902'}
code_of={}
for u in ours:
    c=EXTRA.get(u['name']) or by_lower.get(u['name'].lower())
    if not c: print('NO USTAT CODE', u['name'])
    code_of[u['name']]=c

# ---------- programmes ----------
U=json.load(open(RAW+'universitaly-courses-2026.json'))
off=rows('offerta_2025.csv')
op_name={c:a['NomeOperativo'] for c,a in atenei.items()}
offidx=collections.defaultdict(list)
for o in off: offidx[(o['Ateneo'],o['Classe'].strip(),norm(o['Corso']))].append(o)
offcls=collections.defaultdict(list)
for o in off: offcls[(o['Ateneo'],o['Classe'].strip())].append(o)
def title_city(c):
    c=c.strip().title().replace("'A","'a").replace("D'A","d'A")
    return {'Roma':'Rome','Milano':'Milan','Torino':'Turin','Napoli':'Naples','Firenze':'Florence','Venezia':'Venice','Genova':'Genoa','Padova':'Padua','Mantova':'Mantua','Siracusa':'Syracuse','Citt\ufffd Di Castello':'Città di Castello','Cefal\ufffd':'Cefalù','Forl\ufffd':'Forlì'}.get(c,c)
LEVEL={1:'BACHELOR',2:'MASTER',3:'SINGLE_CYCLE'}
LANG={'IT':'IT','EN':'EN','mu':'IT/EN'}
ACC={1:'OPEN',2:'TEST',3:'LIMITED'}
ustat_to_name={v:k for k,v in code_of.items()}
progs=collections.defaultdict(list); matched=0; unmatched_unis=collections.Counter()
for c in U['courses']:
    ucode=UMAP.get(c['u'])
    name=ustat_to_name.get(ucode)
    if not name: unmatched_unis[c['u']]+=1; continue
    uni=next(x for x in ours if x['name']==name)
    cls=re.sub(r'[^A-Za-z0-9 ./-]+$','',(c['c'] or '').strip()).strip()
    key=(op_name[ucode],cls,norm(c['n']))
    cand=offidx.get(key)
    if not cand:
        cl=offcls.get((op_name[ucode],cls),[])
        if len(cl)==1: cand=cl
    cities=[]; national=False
    if cand:
        matched+=1
        for o in cand:
            ct=title_city(o['SedeCorso_Comune'])
            if ct not in cities: cities.append(ct)
        national=any(o['ACCESSO']=='nazionale' for o in cand)
    acc=ACC[c['a']]
    rec=dict(id=str(c['id']), name=c['n'], nameEn=(c.get('ne') or '').strip() or None, level=LEVEL[c['t']], years=int(c['d']), language=LANG.get(c['l'],c['l']), access=acc,
             nationalTest=bool(national and acc!='OPEN'), online=c['m']==2, classCode=cls, field=c['cd'], cities=cities or [uni['city']], url=(c.get('url') or '').strip() or None)
    if rec['nameEn'] and norm(rec['nameEn'])==norm(rec['name']): rec['nameEn']=None
    progs[name].append({k:v for k,v in rec.items() if v not in (None,False)})
for k in progs: progs[k].sort(key=lambda r:(['BACHELOR','SINGLE_CYCLE','MASTER'].index(r['level']), norm(r['name'])))
print('programmes', sum(map(len,progs.values())), 'matched to USTAT offer', matched, 'unis with programmes', len(progs), 'unmapped', unmatched_unis)

# ---------- fees ----------
facts={n:{} for n in code_of}
cm={r['COD_Ateneo']:r for r in rows('contribuzione_media.csv')}
BANDS=[('none',0,0),('upTo1000',0.01,1000),('upTo2000',1000.01,2000),('upTo3000',2000.01,3000),('upTo5000',3000.01,5000),('upTo10000',5000.01,10000),('over10000',10000.01,1e9)]
def band_of(code):
    c=code.strip()
    if c in ('00','00a'): return 'none'
    lo={'01':0.01,'02':100,'03':200,'04':300,'05':400,'06':500,'07':600,'08':700,'09':800,'10':900,'11a':1000,'11b':1100,'11c':1200,'11d':1300,'11e':1400,'12a':1500,'12b':1600,'12c':1700,'12d':1800,'12e':1900,'13':2000,'14':2500,'15':3000,'16':3500,'17':4000,'18':4500,'19':5000,'20':6000,'21a':8000,'21b':10000}[c]
    for b,l,h in BANDS[1:]:
        if lo+0.01>=l and lo+0.01<=h: return b
cc=collections.defaultdict(lambda: collections.Counter())
for r in rows('classi_contribuzione.csv'): cc[r['COD_Ateneo']][band_of(r['CODICE_CLASSE'])]+=num(r['CONTRIBUZIONE_LAUREA'])
ex=collections.defaultdict(lambda: collections.Counter())
for r in rows('esonero_totale.csv'): ex[r['COD_ATENEO']][r['CODICE_ESONERO_TOTALE'].strip()]+=num(r['ESONERO_TOTALE_LAUREA'])
isc={}
for r in rows('iscritti_atenei.csv'):
    if r['CODICE_ISCRIZIONE'].strip()=='T1': isc[r['COD_ATENEO']]=num(r['ISCRITTI_LAUREA'])
ni=collections.defaultdict(lambda: collections.Counter())
for r in rows('numero_interventi_atenei.csv'): ni[r['COD_ATENEO']][r['CODICE_INTERVENTO'].strip()]+=num(r['INTERVENTI_LAUREA'])
st=collections.defaultdict(lambda: collections.Counter())
for r in rows('strutture_atenei.csv'): st[r['COD_Ateneo']][r['CODICE_STRUTTURA'].strip()]+=num(r['POSTI_DISPONIBILI'])
dsu=collections.defaultdict(lambda: collections.Counter()); dsu_ente={}
for r in rows('dsu_interventi.csv'):
    k=r['CODICE_ISTITUTO']; dsu[k][r['CODICE_INTERVENTO'].strip()]+=num(r['INTERVENTI_LAUREA']); dsu[k]['x'+r['CODICE_INTERVENTO'].strip()]+=num(r['INTERVENTI_LAUREA_EXTRA_UE'])
    dsu_ente.setdefault(k,set()).add(r['NOME_ENTE'])
sp=collections.defaultdict(lambda: collections.Counter())
for r in rows('dsu_spesa.csv'): sp[r['CODICE_ISTITUTO']][r['CODICE_SPESA'].strip()]+=num(r['SPESA_LAUREA'])
for n,c in code_of.items():
    f=facts[n]
    if c in cm and num(cm[c]['TASSA_MEDIA_PAGANTI_LAUREA'])>0:
        f['fees']=dict(averagePaid=round(num(cm[c]['TASSA_MEDIA_PAGANTI_LAUREA'])), averageAllStudents=round(num(cm[c]['TASSA_MEDIA_TOTALE_ISCRITTI_LAUREA'])))
    tot=sum(cc[c].values())
    if tot>0:
        f.setdefault('fees',{})['studentsByBand']={b:int(cc[c][b]) for b,_,_ in BANDS if cc[c][b]}
        nt=sum(ex[c][k] for k in ('16','17','18'))
        if nt: f['fees']['noTaxAreaStudents']=int(nt)
    if isc.get(c): f['enrolled']=int(isc[c])
    own=dict(scholarships=int(ni[c]['030']), housingPlaces=int(st[c]['02']+st[c]['03']))
    own={k:v for k,v in own.items() if v}
    if own: f['universityAid']=own
    d=dsu.get(c)
    if d and d['1']:
        rec=dict(agency=re.sub(r'\s+',' ',sorted(dsu_ente[c])[0].replace('\ufffd','à').replace(' -U',' - U')).strip(), applications=int(d['1']), eligible=int(d['2']), awarded=int(d['3']), awardedNonEu=int(d['x3']), housingAssigned=int(d['14']))
        if d['3'] and sp[c]['1']: rec['averageScholarship']=round(sp[c]['1']/d['3'])
        f['dsu']={k:v for k,v in rec.items() if v}
# ---------- city housing ----------
city=collections.Counter(); col=collections.Counter()
for r in rows('dsu_alloggi_comune.csv'): city[title_city(r['NOME_COMUNE'])]+=int(num(r['NUMERO']))
for r in rows('collegi_alloggi_comune.csv'): col[title_city(r['NOME_COMUNE'])]+=int(num(r['NUMERO']))
housing={k:{**({'dsuBeds':city[k]} if city[k] else {}), **({'collegeBeds':col[k]} if col[k] else {})} for k in sorted(set(city)|set(col))}
facts={k:v for k,v in facts.items() if v}
OUT=os.path.join(ROOT, 'lib', 'data') + '/'
import os; os.makedirs(OUT,exist_ok=True)
json.dump(dict(progs), open(OUT+'university-programmes.json','w'), ensure_ascii=False, separators=(',',':'), sort_keys=True)
json.dump(facts, open(OUT+'university-facts.json','w'), ensure_ascii=False, indent=1, sort_keys=True)
json.dump(housing, open(OUT+'city-student-housing.json','w'), ensure_ascii=False, indent=1, sort_keys=True)
print('facts', len(facts), 'housing cities', len(housing))

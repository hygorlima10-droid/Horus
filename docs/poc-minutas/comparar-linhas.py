import re,sys
def w(f): return [(x[4],float(x[0]),float(x[1]),float(x[2]),float(x[3])) for x in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<',open(f).read())]
n=lambda z:re.sub('[­​‐-]','',z)
def linhas(ws):
    L=[]
    for t in ws:
        if L and abs(L[-1][0]-t[4])<2.5: L[-1][1].append(t)
        else: L.append([t[4],[t]])
    return [(x[0],''.join(n(t[0]) for t in x[1]),x[1][0][1],x[1][-1][3]) for x in L]
la,lb=linhas(w(sys.argv[1])),linhas(w(sys.argv[2]))
db={}
for y,t,x0,x1 in lb: db.setdefault(t,(y,x0,x1))
for y,t,x0,x1 in la:
    if t in db: 
        y2,a,b=db[t]; print(f"{y:7.1f} dy={y2-y:+5.1f} dx0={a-x0:+4.1f} dx1={b-x1:+4.1f}  {t[:40]}")
    else: print(f"{y:7.1f} ---- sem linha igual  {t[:40]}")

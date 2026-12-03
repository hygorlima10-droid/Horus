import re,sys
def w(f): return [(x[4],float(x[0]),float(x[1]),float(x[2]),float(x[3])) for x in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<',open(f).read())]
n=lambda z:re.sub('[­​‐-]','',z)
def linhas(ws):
    L=[]
    for t in ws:
        if L and abs(L[-1][0]-t[4])<2.5: L[-1][1].append(n(t[0]))
        else: L.append([t[4],[n(t[0])]])
    return [''.join(x[1]) for x in L]
la,lb=linhas(w(sys.argv[1])),linhas(w(sys.argv[2]))
# parágrafos com linhas iguais: conta linhas do ref que existem iguais em mine (qualquer posição)
sb=set(lb); ig=sum(1 for x in la if x in sb)
print(f"linhas iguais {ig}/{len(la)}",end='')

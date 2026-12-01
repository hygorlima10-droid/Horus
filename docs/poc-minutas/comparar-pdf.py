import re,sys
def w(f): return [(x[4],float(x[0]),float(x[1]),float(x[2]),float(x[3])) for x in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<',open(f).read())]
a=w(sys.argv[1]); b=w(sys.argv[2]); print('palavras',len(a),len(b))
bad=0; mx=0
for x,y in zip(a,b):
    n=lambda z:re.sub('[\u00ad\u200b\u2010-]','',z)
    if n(x[0])!=n(y[0]):
        print('TEXTO DIFERE',x[0],y[0]); bad+=1; break
    dx,dy=y[1]-x[1],y[2]-x[2]; mx=max(mx,abs(dx),abs(dy))
    if abs(dx)>0.5 or abs(dy)>0.8: print(f"{x[0]:<16} dx={dx:6.1f} dy={dy:6.1f}")
print('maior desvio (pt):',round(mx,2))

import re,sys
def w(f): return [(x[4],float(x[0]),float(x[1]),float(x[2]),float(x[3])) for x in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<',open(f).read())]
n=lambda z:re.sub('[­​‐-]','',z)
a=w(sys.argv[1]); b=w(sys.argv[2]); q=float(sys.argv[3]) if len(sys.argv)>3 else 0.8
i=j=0; mx=0; bad=[]; ok=0
while i<len(a) and j<len(b):
    x,y=a[i],b[j]
    if n(x[0])!=n(y[0]):
        # hifenização: ref "pro-" + "cesso" vs mine "processo"  /  token partido pelo pdftotext
        merged=y; jj=j
        while jj+1<len(b) and len(n(merged[0]))<len(n(x[0])) and n(x[0]).startswith(n(merged[0])):
            jj+=1; merged=(merged[0]+b[jj][0],merged[1],merged[2],b[jj][3],b[jj][4])
        if n(merged[0])==n(x[0]): y=merged; j=jj
        else:
            bad.append(('TEXTO',x[0],y[0],round(x[2],1))); break
    dx,dy=y[1]-x[1],y[2]-x[2]; mx=max(mx,abs(dx),abs(dy)); ok+=1
    if abs(dx)>q or abs(dy)>1.0: bad.append((x[0],round(dx,1),round(dy,1),round(x[2],1)))
    i+=1; j+=1
print('palavras ref',len(a),'minhas',len(b),'alinhadas',ok,'| maior desvio',round(mx,2))
for t in bad[:25]: print('  ',t)

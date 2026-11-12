import math, json, collections
T=[[1,1,6],[1,5,8],[1,3,5],[1,6,8],[1,1,5],[1,5,6],[2,1,5],[2,5,10],[2,1,10],[3,5,8],[3,8,9],[4,5,7],[4,3,8],[4,3,5],[5,5,8],[5,5,7],[5,5,9],[6,3,7],[6,7,9],[6,6,8],[7,5,6],[7,3,6],[7,6,8],[7,5,8],[8,4,5],[8,3,4],[8,3,5],[8,4,8],[8,5,8],[9,4,5],[9,5,6],[9,3,8],[9,8,10],[9,3,5],[9,6,8],[9,2,5],[9,2,3]]
cnt=collections.Counter(); pair=collections.Counter()
for w,a,b in T: cnt[a]+=1; cnt[b]+=1; pair[(a,b)]+=1
def rad(c,base=14,k=4.5,cap=36): return min(cap, base+k*math.sqrt(c))
def qpt(p0,c,p1,t): return ((1-t)**2*p0[0]+2*(1-t)*t*c[0]+t*t*p1[0], (1-t)**2*p0[1]+2*(1-t)*t*c[1]+t*t*p1[1])
def bowed(P,R,a,b,center,factors=(0.16,-0.16,0.28,-0.28,0.42,-0.42,0.6,-0.6)):
    p0,p1=P[a],P[b]; mx,my=(p0[0]+p1[0])/2,(p0[1]+p1[1])/2; dx,dy=p1[0]-p0[0],p1[1]-p0[1]; L=math.hypot(dx,dy)
    nx,ny=-dy/L,dx/L
    if nx*(mx-center[0])+ny*(my-center[1])<0: nx,ny=-nx,-ny
    best=None
    for f in factors:
        c=(mx+nx*f*L,my+ny*f*L)
        clear=min((min(math.hypot(*(lambda q:(q[0]-P[o][0],q[1]-P[o][1]))(qpt(p0,c,p1,t/40))) for t in range(4,37))-R[o]) for o in P if o not in (a,b))
        if best is None or clear>best[0]: best=(clear,c)
        if clear>=8: return c,clear
    return best[1],best[0]
def path(p0,c,p1): return f"M{p0[0]:.0f} {p0[1]:.0f} Q{c[0]:.1f} {c[1]:.1f} {p1[0]:.0f} {p1[1]:.0f}"
out={}
# A clean
PA={5:(215,400),8:(338,288),3:(96,286),6:(334,520),1:(98,548),7:(226,192),4:(56,414),9:(378,406),10:(196,640),2:(98,168)}
RA={i:rad(cnt[i]) for i in PA}
edges=[]
for (a,b),n in sorted(pair.items()):
    c,clear=bowed(PA,RA,a,b,(215,400)); edges.append({'a':a,'b':b,'n':n,'d':path(PA[a],c,PA[b]),'clear':round(clear)})
out['A']={'P':PA,'R':{k:round(v,1) for k,v in RA.items()},'E':edges}
# D round table by seed
seed=[1,7,8,2,4,10,6,5,9,3]; C=(215,392); RR=150
PD={t:(C[0]+RR*math.cos(math.radians(-90+i*36)),C[1]+RR*math.sin(math.radians(-90+i*36))) for i,t in enumerate(seed)}
RD={i:min(30,rad(cnt[i],12,4,30)) for i in PD}
ed=[]
for (a,b),n in sorted(pair.items()):
    p0,p1=PD[a],PD[b]; mx,my=(p0[0]+p1[0])/2,(p0[1]+p1[1])/2
    c=(C[0]+(mx-C[0])*0.3,C[1]+(my-C[1])*0.3); ed.append({'a':a,'b':b,'n':n,'d':path(p0,c,p1)})
out['D']={'P':{k:(round(v[0]),round(v[1])) for k,v in PD.items()},'R':{k:round(v,1) for k,v in RD.items()},'E':ed}
# B islands
PB={5:(215,388),8:(320,312),3:(118,318),6:(312,474),4:(116,462),1:(92,616),10:(192,640),7:(300,168),9:(382,222),2:(80,170)}
RB={i:rad(cnt[i],13,4,32) for i in PB}
eb=[]
for (a,b),n in sorted(pair.items()):
    c,clear=bowed(PB,RB,a,b,(215,400)); eb.append({'a':a,'b':b,'n':n,'d':path(PB[a],c,PB[b]),'clear':round(clear)})
def blob(cx,cy,rx,ry,seedv,N=18):
    pts=[]
    for i in range(N):
        th=2*math.pi*i/N; r=1+0.10*math.sin(3*th+seedv)+0.06*math.sin(5*th+2*seedv)+0.04*math.cos(7*th+seedv)
        pts.append((cx+rx*r*math.cos(th),cy+ry*r*math.sin(th)))
    d=f"M{pts[0][0]:.1f} {pts[0][1]:.1f} "
    for i in range(N):
        p0,p1,p2,p3=pts[i-1],pts[i],pts[(i+1)%N],pts[(i+2)%N]
        c1=(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6); c2=(p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6)
        d+=f"C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f} "
    return d+"Z"
isl={'main':(217,392,175,140,0.7),'sw':(140,630,100,52,1.9),'ne':(338,196,82,58,2.8),'nw':(80,172,40,34,4.1)}
out['B']={'P':PB,'R':{k:round(v,1) for k,v in RB.items()},'E':eb,'I':{k:{'c':v[:2],'d':blob(*v)} for k,v in isl.items()}}
# C playbook: same layout as A, multi strokes
ec=[]
for e in edges:
    a,b,n=e['a'],e['b'],e['n']; p0,p1=PA[a],PA[b]; dx,dy=p1[0]-p0[0],p1[1]-p0[1]; L=math.hypot(dx,dy); nx,ny=-dy/L,dx/L
    c,_=bowed(PA,RA,a,b,(215,400))
    for i in range(n):
        o=(i-(n-1)/2)*4.5
        ec.append({'a':a,'b':b,'d':path((p0[0]+nx*o,p0[1]+ny*o),(c[0]+nx*o,c[1]+ny*o),(p1[0]+nx*o,p1[1]+ny*o))})
out['C']={'E':ec}
json.dump(out,open('geo.json','w'),indent=0)
print('A min clearance', min(e['clear'] for e in edges), [ (e['a'],e['b'],e['clear']) for e in edges if e['clear']<8])
print('B min clearance', min(e['clear'] for e in eb), [ (e['a'],e['b'],e['clear']) for e in eb if e['clear']<8])
print('counts', dict(cnt)); print('pairs', len(pair))

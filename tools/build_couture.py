"""
Builds the akrayi digital double and the eight garments.

  python3 tools/build_couture.py <folder with MakeHuman CC0 files> public/models [pieces,to,redrape | assemble]

Body: MakeHuman base mesh, rig and targets (released CC0).
Garments: patterns drawn here, then draped on the body with a small cloth solver.
Output: couture.bin (typed arrays) + couture.json (the index into it).
"""
import sys, json, os, pickle, numpy as np
from numba import njit
from scipy.spatial import cKDTree
SRC, OUT = sys.argv[1], sys.argv[2]
CACHE = f'{SRC}/cache'; os.makedirs(CACHE, exist_ok=True)
rng = np.random.default_rng(7)

# ------------------------------------------------------------------ body
V=[];G={};cur=None
for l in open(f'{SRC}/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): cur=l.split()[1]
    elif l.startswith('f '): G.setdefault(cur,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
V=np.array(V); NV=len(V)
def target(n):
    d=np.zeros((NV,3))
    for l in open(f'{SRC}/t/{n}.target'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); d[int(a[0])]=[float(x) for x in a[1:4]]
    return d
eth=lambda s:(target(f'african-{s}-young')+target(f'asian-{s}-young')+target(f'caucasian-{s}-young'))/3
eyes=target('eye-left-closure')+target('eye-right-closure')
fem=eth('female')+target('universal-female-young-averagemuscle-averageweight')+.23*target('female-young-averagemuscle-averageweight-maxheight')+.6*target('female-young-averagemuscle-averageweight-idealproportions')
fem=fem+.35*target('universal-female-young-averagemuscle-minweight')
CUP='female-young-averagemuscle-averageweight-maxcup-'
cup=.5*target(CUP+'averagefirmness')+.5*target(CUP+'maxfirmness')
# a woman's figure: bust, waist, hips, softer shoulders, slimmer arms and neck
fem=fem+.48*cup+.38*target('measure-waist-circ-decr')+.22*target('buttocks-volume-incr')+.45*target('measure-shoulder-dist-decr')+.4*target('measure-upperarm-circ-decr')+.35*target('measure-neck-circ-decr')
fem=fem+.4*target('head-oval')+.35*target('mouth-lowerlip-volume-incr')+.35*target('mouth-upperlip-volume-incr')
MORPHS=['bust','full','slim','shoulder','hips']
B=V+.12*eyes+fem   # eyes open, lids a touch relaxed
states=[B, B+.38*cup, B+1.0*target('universal-female-young-averagemuscle-maxweight'),
        B+.65*target('universal-female-young-averagemuscle-minweight'),
        B+target('measure-shoulder-dist-incr'), B+target('hip-scale-horiz-incr')]

rig=json.load(open(f'{SRC}/rig.json')); W=json.load(open(f'{SRC}/w.json'))['weights']
bones=list(rig['bones']); parent={b:rig['bones'][b]['parent'] for b in bones}
_o=[];
while len(_o)<len(bones): _o+=[b for b in bones if b not in _o and (parent[b] is None or parent[b] in _o)]
bones=_o
def joints(P): return {b:P[rig['joints'][rig['bones'][b]['head']]].mean(0) for b in bones}
def tails(P): return {b:P[rig['joints'][rig['bones'][b]['tail']]].mean(0) for b in bones}
def rot(axis,a):
    axis=axis/np.linalg.norm(axis);K=np.array([[0,-axis[2],axis[1]],[axis[2],0,-axis[0]],[-axis[1],axis[0],0]])
    return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
J0=joints(B);T0=tails(B); local={}
for s,sg in(('L',1),('R',-1)):
    d=J0[f'wrist.{s}']-J0[f'upperarm01.{s}']; cura=np.arctan2(abs(d[0]),-d[1]); want=np.radians(24)
    local[f'upperarm01.{s}']=rot(np.array([0,0,1.]),-sg*(cura-want))
    # let the forearm hang: only a slight bend at the elbow, a little in toward the hip
    u=local[f'upperarm01.{s}']; f0=u@(J0[f'wrist.{s}']-J0[f'lowerarm01.{s}']); f0/=np.linalg.norm(f0); f1=np.array([sg*np.sin(np.radians(15)),-1,np.tan(np.radians(9))]); f1/=np.linalg.norm(f1)
    ax_=np.cross(f0,f1); R_=rot(ax_,np.arcsin(min(1,np.linalg.norm(ax_)))); local[f'lowerarm01.{s}']=u.T@R_@u
    for f in range(2,6):
        for k in(1,2,3):
            b=f'finger{f}-{k}.{s}'
            fd=T0[b]-J0[b]; across=J0[f'finger5-1.{s}']-J0[f'finger2-1.{s}']
            local[b]=rot(sg*across,np.radians([9,16,14][k-1]+2*(f-2)))
def prepose(P):
    J=joints(P);M={}
    for b in bones:
        R=local.get(b,np.eye(3)); t=J[b]-R@J[b]; p=parent[b]
        M[b]=(R,t) if p is None else (M[p][0]@R, M[p][0]@t+M[p][1])
    out=np.zeros_like(P);ws=np.zeros(NV)
    for b in bones:
        if b not in W or not W[b]: continue
        a=np.array(W[b]); i=a[:,0].astype(int); w=a[:,1]
        out[i]+=w[:,None]*(P[i]@M[b][0].T+M[b][1]); np.add.at(ws,i,w)
    ok=ws>1e-4; out[ok]/=ws[ok,None]; out[~ok]=P[~ok]
    Jp={b:M[b][0]@J[b]+M[b][1] for b in bones}
    return out,Jp
SB=['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR']
SP=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15]
KEEP={'root':'hips','spine04':'spine','spine02':'chest','neck01':'neck','head':'head'}
for s in'LR': KEEP.update({f'upperarm01.{s}':'arm'+s,f'lowerarm01.{s}':'fore'+s,f'wrist.{s}':'hand'+s,f'upperleg01.{s}':'thigh'+s,f'lowerleg01.{s}':'shin'+s,f'foot.{s}':'foot'+s})
def keep(b):
    while b not in KEEP: b=parent[b]
    return SB.index(KEEP[b])
SW=np.zeros((NV,len(SB)))
for b in bones:
    if b in W and W[b]:
        a=np.array(W[b]); np.add.at(SW[:,keep(b)],a[:,0].astype(int),a[:,1])
SW/=np.maximum(SW.sum(1,keepdims=True),1e-6)
PS=[];JS=[]
bodyIdx=np.unique(np.concatenate(G['body']))
for P in states:
    p,j=prepose(P); y0=p[bodyIdx,1].min(); off=np.array([0,-y0,0])
    PS.append((p+off)*.1); inv={v:k for k,v in KEEP.items()}
    JS.append(np.array([(j[inv[b]]+off)*.1 for b in SB]))
def calm(P):
    # a mannequin's chest: one smooth form, no detail
    q=np.array(G['body']); e=np.unique(np.sort(np.stack([q,np.roll(q,-1,1)],-1).reshape(-1,2),1),axis=0); P=P.copy()
    for sg in(1,-1):
        c=np.nonzero((P[:13380,0]*sg>.03)&(P[:13380,0]*sg<.17)&(P[:13380,1]>1.12)&(P[:13380,1]<1.36))[0]; tip=P[c[P[c,2].argmax()]].copy(); k=np.clip(1.6-np.linalg.norm(P[:13380]-tip,axis=1)/.034,0,1)[:,None]
        for _ in range(14):
            a=np.zeros((13380,3)); n=np.zeros(13380)
            for i,j in((0,1),(1,0)): np.add.at(a,e[:,i],P[e[:,j]]); np.add.at(n,e[:,i],1)
            P[:13380]+=k*.6*(a/np.maximum(n,1)[:,None]-P[:13380])
    return P
PS=[calm(p) for p in PS]
P0=PS[0]; J=dict(zip(SB,JS[0])); H=P0[bodyIdx,1].max()
print('height',H,{k:v.round(3).tolist() for k,v in J.items()})

def tris(quads): 
    q=np.array(quads); return np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]])
def vnorm(P,F):
    n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); o=np.zeros_like(P)
    for k in range(3): np.add.at(o,F[:,k],n)
    return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
BF=tris(G['body']); BP=P0[:13380]; BN=vnorm(BP,BF)
# denser collision cloud: vertices plus face centres
cent=BP[BF].mean(1); cn=BN[BF].mean(1); cn/=np.linalg.norm(cn,axis=1,keepdims=True)
COLP=np.vstack([BP,cent]); COLN=np.vstack([BN,cn])
handmask=np.concatenate([SW[:13380][:,[7,10]].sum(1),SW[:13380][:,[7,10]].sum(1)[BF].mean(1)])<2
COLP,COLN=COLP[handmask],COLN[handmask]; TREE=cKDTree(COLP)

# ------------------------------------------------------------------ cloth
@njit(cache=True)
def solve(x,w,E,L,ks,it):
    for _ in range(it):
        for e in range(len(E)):
            i,j=E[e,0],E[e,1]; wi,wj=w[i],w[j]
            if wi+wj==0: continue
            dx=x[j,0]-x[i,0];dy=x[j,1]-x[i,1];dz=x[j,2]-x[i,2]
            l=(dx*dx+dy*dy+dz*dz)**.5+1e-9; k=ks[e]
            c=(l-L[e])/l/(wi+wj)*k
            x[i,0]+=wi*c*dx;x[i,1]+=wi*c*dy;x[i,2]+=wi*c*dz
            x[j,0]-=wj*c*dx;x[j,1]-=wj*c*dy;x[j,2]-=wj*c*dz
def edges(F):
    e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); s=np.sort(e,1); u,inv=np.unique(s,axis=0,return_inverse=True); inv=inv.ravel()
    opp=np.concatenate([F[:,2],F[:,0],F[:,1]]); o=np.argsort(inv,kind='stable'); si=inv[o]
    d=np.nonzero(si[1:]==si[:-1])[0]; return u,np.stack([opp[o[d]],opp[o[d+1]]],1)
def drape(P,F,rest=None,pin=None,steps=260,bend=.12,thick=.006,g=4.5,it=16,fric=.35,damp=.98,noise=.0012,extra=None,vmax=.011,rounds=1):
    """P start, rest = pattern shape giving the rest lengths."""
    rest=P if rest is None else rest
    e,b=edges(F); L=np.linalg.norm(rest[e[:,0]]-rest[e[:,1]],axis=1); Lb=np.linalg.norm(rest[b[:,0]]-rest[b[:,1]],axis=1)
    Ea=np.vstack([e,b]); La=np.concatenate([L,Lb]); ks=np.concatenate([np.ones(len(e)),np.full(len(b),bend)])
    if extra is not None: Ea=np.vstack([Ea,extra[0]]); La=np.concatenate([La,extra[1]]); ks=np.concatenate([ks,np.ones(len(extra[1]))])
    o=rng.permutation(len(Ea)); Ea,La,ks=Ea[o].astype(np.int64),La[o],ks[o]
    w=np.ones(len(P)); 
    if pin is not None: w[pin]=0
    x=P+rng.normal(0,noise,P.shape)*w[:,None]; pv=x.copy(); dt=1/60
    for s in range(steps):
        v=(x-pv)*damp; m=np.linalg.norm(v,axis=1,keepdims=True); v*=np.minimum(1,vmax/np.maximum(m,1e-9))
        pv=x.copy(); x=x+(v+np.array([0,-g*dt*dt,0]))*w[:,None]
        for rd in range(rounds):
            solve(x,w,Ea,La,ks,max(1,(it if s<steps-40 else it*2)//rounds))
            d,i=TREE.query(x,k=3,distance_upper_bound=.09,workers=4); i0=np.minimum(i,len(COLP)-1)
            n=COLN[i0].mean(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); q=COLP[i0].mean(1)
            dep=thick-((x-q)*n).sum(1); hit=(d[:,2]<.09)&(dep>0)&(w>0)
            x[hit]+=dep[hit,None]*n[hit]; pv[hit]+=(x[hit]-pv[hit])*fric
        fl=x[:,1]<.004; x[fl,1]=.004; pv[fl]+=(x[fl]-pv[fl])*.6
    return x
def iron(P,nu,n=8):
    """take out ripples that run across the cloth, keep the folds that run down it"""
    R=P.reshape(-1,nu,3).copy()
    for _ in range(n): R[1:-1]=.5*R[1:-1]+.25*(R[2:]+R[:-2])
    return R.reshape(-1,3)
def smooth(P,F,n=2,lam=.5,fix=None):
    e,_=edges(F); P=P.copy()
    for _ in range(n):
        a=np.zeros_like(P);c=np.zeros(len(P))
        np.add.at(a,e[:,0],P[e[:,1]]);np.add.at(a,e[:,1],P[e[:,0]]);np.add.at(c,e[:,0],1);np.add.at(c,e[:,1],1)
        Q=P+lam*(a/np.maximum(c,1)[:,None]-P)
        if fix is not None:Q[fix]=P[fix]
        P=Q
    return P

# radial profile of torso and legs, arms excluded: hull(y, theta)
sk=SW[:13380]; core=sk[:,[5,6,7,8,9,10]].sum(1)<.35
CP=BP[core]; AX=np.array([0,0.])
ys=np.arange(0,1.52,.01); NT=180; th=np.linspace(-np.pi,np.pi,NT,endpoint=False)
_c=np.array([(lambda q:(q.min()+q.max())/2 if len(q)>6 else np.nan)(CP[abs(CP[:,1]-y)<.018][:,2]) for y in ys]); _ok=~np.isnan(_c)
from scipy.ndimage import gaussian_filter1d
ctrz=gaussian_filter1d(np.interp(ys,ys[_ok],_c[_ok]),3)
RAD=np.zeros((len(ys),NT))
from scipy.spatial import ConvexHull
for k,y in enumerate(ys):
    q=CP[abs(CP[:,1]-y)<.018][:,[0,2]]
    if len(q)<6: RAD[k]=RAD[k-1]; continue
    q=q-[0,ctrz[k]]; h=ConvexHull(q); eq=h.equations
    D=np.stack([np.sin(th),np.cos(th)],1); dn=D@eq[:,:2].T; t=np.where(dn>1e-6,-eq[:,2]/np.maximum(dn,1e-6),9); RAD[k]=np.minimum(t.min(1),.5)
from scipy.ndimage import gaussian_filter, map_coordinates
RAD=gaussian_filter(RAD,(1.2,1.5),mode=('nearest','wrap'))
def rad(y,t): return map_coordinates(RAD,[np.asarray(y)/.01,(np.asarray(t)+np.pi)/(2*np.pi)*NT],order=1,mode='grid-wrap')
def cz(y): return np.interp(y,ys,ctrz)
def lerp(a,b,t): return a+(b-a)*t
def sst(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)

def grid(nu,nv,wrap=True):
    F=[];m=nu if wrap else nu-1
    i=np.arange(m);
    for r in range(nv-1):
        a=r*nu+i;b=r*nu+(i+1)%nu;c=a+nu;d=b+nu
        F.append(np.stack([a,c,b],1) if r%2 else np.stack([a,c,d],1)); F.append(np.stack([b,c,d],1) if r%2 else np.stack([a,d,b],1))
    return np.vstack(F)
def tube(top,hem,ease,flare,nu=132,nv=90,t0=-np.pi,t1=np.pi,wrap=True,hold=None):
    """A tube around the body. top/hem(theta) in metres, ease(y,theta) outward, flare(k,theta) extra radius."""
    t=np.linspace(t0,t1,nu,endpoint=not wrap); k=np.linspace(0,1,nv)
    T,Kk=np.meshgrid(t,k); Y=lerp(top(T),hem(T),Kk); hipY=.86
    yy=np.maximum(Y,hipY) if hold is None else np.maximum(Y,hold); r=rad(np.clip(yy,.02,1.5),T)+ease(Y,T)+flare(Kk,T)
    z=cz(np.maximum(Y,.75)); P=np.stack([np.sin(T)*r,Y,z+np.cos(T)*r],-1).reshape(-1,3)
    d=np.linalg.norm(np.diff(P.reshape(nv,nu,3),axis=0),axis=2); down=np.vstack([np.zeros(nu),np.cumsum(d,0)]); 
    U=(T/(2*np.pi)*1.0).reshape(-1); return P,grid(nu,nv,wrap),np.stack([U,down.reshape(-1),(down[-1]-down).reshape(-1)],1)

def subdiv(P,Q,W_):
    """one Catmull-Clark step on quads, weights carried along"""
    Q=np.array(Q); D=np.hstack([P,W_]); nP=len(P); fc=D[Q].mean(1)
    e=np.stack([Q,np.roll(Q,-1,1)],-1).reshape(-1,2); s=np.sort(e,1); u,inv,cnt=np.unique(s,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel()
    fs=np.zeros((len(u),D.shape[1])); np.add.at(fs,inv,np.repeat(fc,4,0)); mid=D[u].mean(1); bnd=cnt==1
    ep=np.where(bnd[:,None],mid,(2*mid+fs)/4)
    val=np.zeros(nP);FA=np.zeros_like(D);np.add.at(FA,Q.ravel(),np.repeat(fc,4,0));np.add.at(val,Q.ravel(),1)
    RA=np.zeros_like(D);ne=np.zeros(nP)
    for k in(0,1): np.add.at(RA,u[:,k],mid);np.add.at(ne,u[:,k],1)
    n=np.maximum(val,1)[:,None]; nD=(FA/n+2*RA/np.maximum(ne,1)[:,None]+(n-3)*D)/n
    bs=np.zeros_like(D);bc=np.zeros(nP)
    for a,b in((0,1),(1,0)): np.add.at(bs,u[bnd][:,a],D[u[bnd][:,b]]);np.add.at(bc,u[bnd][:,a],1)
    ib=bc>0; nD[ib]=.75*D[ib]+.25*bs[ib]/bc[ib,None]
    A=np.vstack([nD,ep,fc]); ei=inv.reshape(-1,4)+nP; fi=np.arange(len(Q))+nP+len(u)
    q=np.stack([np.stack([Q[:,k],ei[:,k],fi,ei[:,(k+3)%4]],1) for k in range(4)],1).reshape(-1,4)
    used=np.unique(q); mp=np.full(len(A),-1); mp[used]=np.arange(len(used)); A=A[used]; return A[:,:3],mp[q],A[:,3:]
TQ=np.array(G['helper-tights']); 
def shell(sel,levels=1):
    """part of the close fitting body suit, subdivided"""
    q=TQ[sel[TQ].all(1)]; u=np.unique(q); mp=np.full(NV,-1); mp[u]=np.arange(len(u)); P,Q,S=P0[u],mp[q],SW[u]
    for _ in range(levels): P,Q,S=subdiv(P,Q,S)
    return P,tris(Q),S
def clip(P,F,f,*attrs):
    """keep f>=0, cutting triangles cleanly along f=0"""
    P=list(map(np.asarray,P)); A=[list(a) for a in attrs]; f=list(f); cache={}; out=[]
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in cache:
            t=f[a]/(f[a]-f[b]); t=min(max(t,.04),.96); cache[k]=len(P); P.append(P[a]*(1-t)+P[b]*t)
            for l in A:l.append(l[a]*(1-t)+l[b]*t)
            f.append(0.)
        return cache[k]
    for tri in F:
        s=[f[i]>=0 for i in tri]; c=sum(s)
        if c==3: out.append(list(tri))
        elif c==1:
            k=s.index(True);a,b,d=tri[k],tri[(k+1)%3],tri[(k+2)%3]; out.append([a,cut(a,b),cut(a,d)])
        elif c==2:
            k=s.index(False);a,b,d=tri[k],tri[(k+1)%3],tri[(k+2)%3]; x,y=cut(a,b),cut(a,d); out+= [[x,b,d],[x,d,y]]
    out=np.array(out);u=np.unique(out);mp=np.full(len(P),-1);mp[u]=np.arange(len(u))
    return (np.array(P)[u],mp[out],*[np.array(l)[u] for l in A])
def loops(F):
    e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); s=set(map(tuple,e)); nx={a:b for a,b in s if (b,a) not in s}; L=[]
    while nx:
        a,b=nx.popitem(); l=[a,b]
        while l[-1] in nx: l.append(nx.pop(l[-1]))
        L.append(l[:-1] if l[0]==l[-1] else l)
    return sorted(L,key=len,reverse=True)
def armparam(P):
    """side, distance along arm in metres, closest axis point"""
    out=[]
    for s in'LR':
        a,b,c=J['arm'+s],J['fore'+s],J['hand'+s]; d=(c-a); L=np.linalg.norm(d); d=d/L; t=(P-a)@d; out.append((t,a+np.outer(t,d)))
    r=P[:,0]<0; return np.where(r,out[1][0],out[0][0]),np.where(r[:,None],out[1][1],out[0][1]),L
def armw(S): return S[:,[5,6,7,8,9,10]].sum(1)
def torsouv(P,S,hem):
    """cylindrical fabric coordinates in metres; seams handled by splitting"""
    t,ax,_=armparam(P); d=P-ax; a=armw(S)>.5
    u=np.where(a,np.arctan2(d[:,2],d[:,0]*np.sign(P[:,0]))*.09,np.arctan2(P[:,0],P[:,2]-cz(P[:,1]))*.16)
    return np.stack([u,np.where(a,t,1.5-P[:,1]),hem],1)
def tubeline(C,r=.0035,k=6):
    """thin round cord along curve C"""
    C=np.array(C);T=np.gradient(C,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True); up=np.array([.3,.9,.2]);N=np.cross(T,up);N/=np.linalg.norm(N,axis=1,keepdims=True);Bn=np.cross(T,N)
    a=np.linspace(0,2*np.pi,k,endpoint=False); P=(C[:,None]+r*(np.cos(a)[None,:,None]*N[:,None]+np.sin(a)[None,:,None]*Bn[:,None])).reshape(-1,3); return P,grid(k,len(C))
def button(c,n,r=.012):
    n=n/np.linalg.norm(n); a=np.cross(n,[0,1,0.01]);a/=np.linalg.norm(a);b=np.cross(n,a);P=[];ring=10
    for rr,h in((1,.0),(.98,.35),(.75,.55),(.62,.42),(.02,.5)):
        t=np.linspace(0,2*np.pi,ring,endpoint=False); P.append(c+r*rr*(np.cos(t)[:,None]*a+np.sin(t)[:,None]*b)+n*r*h)
    F=grid(ring,5); return np.vstack(P),F
def surf(P,F,pts):
    n=vnorm(P,F); _,i=cKDTree(P).query(pts,k=4); m=n[i].mean(1); m/=np.linalg.norm(m,axis=1,keepdims=True); q=P[i].mean(1); return pts-(((pts-q)*m).sum(1))[:,None]*m,m

garments={}
def flat(P,hem=9): return np.stack([P[:,0],P[:,1],np.full(len(P),hem)],1)
def emit(name,parts,hide):
    """parts: (P,F,uvh,material, sticky) ; weights and shape changes are read off the body underneath"""
    Ps=[];Fs=[[],[]];U=[];Ks=[];n=0
    for P,F,uv,mat,*r in parts:
        Ps.append(P);U.append(uv);Fs[mat].append(F+n);n+=len(P);Ks.append(np.full(len(P),r[0] if r else 0))
    P=np.vstack(Ps);U=np.vstack(U);K=np.concatenate(Ks);F=[np.vstack(f) if f else np.zeros((0,3),int) for f in Fs]
    N=np.zeros_like(P)
    al=np.vstack(F); N=vnorm(P,al)
    e_,_=edges(F[0]); m0=np.zeros(len(P),bool); m0[np.unique(F[0])]=True
    for _ in range(3):
        a=N.copy(); np.add.at(a,e_[:,0],N[e_[:,1]]); np.add.at(a,e_[:,1],N[e_[:,0]]); a/=np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-9); N[m0]=a[m0]
    for g_,nu_,nv_ in(('skirt',288,70),('slip',168,100),('cape',216,96),('gown',168,110)):
        if name==g_: N[:nu_*nv_]=iron(N[:nu_*nv_],nu_,10); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
    kk=24; d,i=TREEB.query(P,k=kk,workers=4); w=1/(d+.012)**2; w/=w.sum(1,keepdims=True)
    S=(SWB[i]*w[...,None]).sum(1)
    if K.any():   # skirts swing with the hips, only softly with each leg
        m=K>0; leg=S[:,11:17].sum(1); y=P[:,1]; f=np.clip((J['hips'][1]-y)/.75,0,1)
        side=.5+.5*np.tanh(P[:,0]/.10); q=np.zeros_like(S); th_=.8*f; q[:,0]=1-th_-.0; q[:,11]=th_*side; q[:,14]=th_*(1-side)
        up=np.clip((y-J['hips'][1]+.12)/.12,0,1)[:,None]; q=q*(1-up)+S*up; 
        if K.max()>1: q=S
        S=np.where(m[:,None],q,S)
    if name=='long':   # it follows the head at the top and the back lower down
        h=sst(J['neck'][1]-.02,J['neck'][1]+.10,P[:,1]); S[:]=0; S[:,4]=h; S[:,2]=1-h
    if name=='cape':
        a=S[:,[5,6,7]].sum(1)+S[:,[8,9,10]].sum(1); l=S[:,[5,6,7]].sum(1); r=S[:,[8,9,10]].sum(1); S[:,5:11]=0; S[:,2]+=a
        leg=S[:,11:17].sum(1); S[:,11:17]=0; S[:,0]+=leg
    S/=S.sum(1,keepdims=True); o=np.argsort(-S,1)[:,:4]; sw=np.take_along_axis(S,o,1); sw/=sw.sum(1,keepdims=True)
    D=[]
    for m in range(1,6):
        dd=(PS[m][:13380]-BP); dl=(dd[i]*w[...,None]).sum(1)
        long=np.clip((J['hips'][1]-.1-P[:,1])/.25,0,1)*(K>0)
        if long.any(): # below the hip a skirt keeps its own line instead of copying each calf
            ref=abs(BP[:,1]-(J['hips'][1]-.08))<.03; sx=np.abs(PS[m][:13380][ref][:,0]).max()/np.abs(BP[ref][:,0]).max(); sz=np.ptp(PS[m][:13380][ref][:,2])/np.ptp(BP[ref][:,2])
            hh=PS[m][:13380][ref][:,1].mean()/BP[ref][:,1].mean(); c=cz(np.clip(P[:,1],0,1.5))
            tgt=np.stack([P[:,0]*(sx-1),P[:,1]*(hh-1),(P[:,2]-c)*(sz-1)],1); dl=lerp(dl,tgt,long[:,None])
        D.append(dl)
    lo,hi=P.min(0),P.max(0)
    garments[name]=dict(P=P,N=N,U=U,F=F,si=o,sw=sw,D=D,hide=hide()); pickle.dump(garments[name],open(f'{CACHE}/{name}.pkl','wb')); print(name,len(P),[len(f) for f in F],lo.round(2),hi.round(2),flush=True)
corev=np.arange(13380); TREEB=cKDTree(BP); SWB=SW[:13380]

y=BP[:,1]; arm=SWB[:,5:11].sum(1); tq,_,AL=armparam(BP); 
sh=J['armL'][1]; NK=J['neck'][1]; HP=J['hips'][1]
bust=BP[(abs(BP[:,0])<.12)&(core)&(y>1.1)&(y<1.4)]; BY=bust[bust[:,2].argmax()][1]; print('bust y',BY,'shoulder',sh,'neck',NK,'hips',HP)
WY=HP+.16                               # natural waist
front=lambda T:np.exp(-(T/.55)**2)
under=lambda top,d=.016:y<top(np.arctan2(BP[:,0],BP[:,2]-cz(y)))-d   # skin that sits below a neckline
ONLY=sys.argv[3].split(',') if len(sys.argv)>3 else None
def want(n): return ONLY is None or n in ONLY

if want('gown'):   # Şev. velvet column that opens into a train
    top=lambda T:BY+.075-.045*np.exp(-(T/.16)**2)-.11*sst(1.5,2.6,abs(T))+.012*np.exp(-((abs(T)-.45)/.22)**2)
    hem=lambda T:-.02-.42*sst(1.7,3.0,abs(T))
    P,F,U=tube(top,hem,lambda Y,T:.007*np.ones_like(Y),lambda k,T:.20*sst(.5,1,k)*(1+.5*sst(1.6,3,abs(T))),nu=168,nv=110)
    back=sst(1.5,3,np.abs(U[:,0]*2*np.pi)); k=np.clip((.25-P[:,1])/.6,0,1); P[:,2]-=back*k*.75; R=P.copy(); P[:,1]=np.maximum(P[:,1],.02)
    pin=np.nonzero(U[:,1]<.02)[0]; X=smooth(iron(drape(P,F,R,pin,steps=300,bend=.35,thick=.007),168),F,2)
    emit('gown',[(X,F,U*[.95,1,1],0,1)],lambda:(arm<.6)&(y>.05)&under(top))
if want('slip'):   # Agir. bias satin, cowl, fine straps
    top=lambda T:BY+.085-.03*np.exp(-(T/.3)**2)-.13*sst(1.3,2.7,abs(T))
    hem=lambda T:.36+.0*T
    P,F,U=tube(top,hem,lambda Y,T:.014+.030*np.exp(-(T/.40)**2)*np.exp(-((Y-BY-.04)/.06)**2)+.008*sst(WY,WY-.2,Y),lambda k,T:.15*sst(.35,1,k),nu=168,nv=100)
    th_=U[:,0]*2*np.pi; pin=np.nonzero((U[:,1]<.02)&(np.abs(th_)>.50))[0]
    X=smooth(iron(drape(P,F,None,pin,steps=300,bend=.08,thick=.008),168,16),F,3); cords=[]
    toprow=X[:168]; tt=th_[:168]
    for s in(1,-1):
        a=toprow[np.argmin(abs(tt-s*.62))]; b=toprow[np.argmin(abs(tt-s*2.25))]; m=np.array([s*.105,NK+.0,J['neck'][2]-.0])
        c=np.array([(1-t)**2*a+2*t*(1-t)*(m*2-(a+b)/2+[0,.06,0])+t*t*b for t in np.linspace(0,1,40)])
        for _ in range(6):
            d,i=TREE.query(c); g=((c-COLP[i])*COLN[i]).sum(1); c=c+(.0045-g)[:,None]*COLN[i]*(np.linspace(0,1,40)>.03)[:,None]*(np.linspace(0,1,40)<.97)[:,None]; c[1:-1]=c[1:-1]*.5+.25*(c[2:]+c[:-2])
        cords.append(tubeline(c,.0028))
    emit('slip',[(X,F,U*[.95,1,1],0,1)]+[(p,f,flat(p),1) for p,f in cords],lambda:(arm<.6)&(y>.345)&under(lambda T:np.interp(T,tt,toprow[:,1],period=2*np.pi),.014))
if want('corset'): # Zêr. gold brocade
    top=lambda T:BY+.062-.05*np.exp(-(T/.14)**2)+.018*np.exp(-((abs(T)-.5)/.25)**2)-.09*sst(1.4,2.6,abs(T))
    hem=lambda T:WY-.075-.07*np.exp(-(T/.35)**2)-.03*np.exp(-((abs(T)-np.pi)/.4)**2)
    P,F,U=tube(top,hem,lambda Y,T:.005+.013*sst(WY+.06,WY,Y),lambda k,T:.006*sst(.7,1,k),nu=150,nv=52,hold=0)
    X=smooth(drape(P,F,None,np.nonzero(U[:,1]<.004)[0],steps=70,bend=.9,thick=.005+.013*sst(WY+.06,WY,P[:,1]),noise=0),F,2)
    nv=52;R=X.reshape(nv,150,3); bon=[]
    th_=np.linspace(-np.pi,np.pi,150,endpoint=False); n=vnorm(X,F).reshape(nv,150,3)
    for a in(-2.3,-1.55,-.95,-.42,.42,.95,1.55,2.3):
        c=np.argmin(abs(th_-a)); q=R[:,c]+n[:,c]*.0015; bon.append(tubeline(q,.0022))
    for r in(0,nv-1): q=np.vstack([R[r],R[r][:1]]); bon.append(tubeline(q,.003))
    emit('corset',[(X,F,U*[.85,1,1],0)]+[(p,f,flat(p),1) for p,f in bon],lambda:(arm<.6)&(y>WY-.03)&under(top))
if want('skirt'):  # Gulan. knife pleats that open as she walks
    n=288; hem=lambda T:.13+0*T
    P,F,U=tube(lambda T:WY+.02+0*T,hem,lambda Y,T:.006+0*Y,lambda k,T:.20*k**1.1+0*T,nu=n,nv=70)
    z=(np.arange(len(P))%n)%6; zig=np.array([0,.33,.66,1,.66,.33])[z]; k=np.repeat(np.linspace(0,1,70),n); t=U[:,0]*2*np.pi
    P+= (np.stack([np.sin(t),0*t,np.cos(t)],1))*((zig-.4)*lerp(.004,.034,k))[:,None]
    X=drape(P,F,None,np.nonzero(U[:,1]<.03)[0],steps=150,bend=.95,thick=.007,noise=0); X=iron(X,n,14)
    band=[]; 
    for r in(0,2): q=X.reshape(70,n,3)[r]; q=np.vstack([q,q[:1]]); band.append(tubeline(q+[0,.001,0],.0032))
    emit('skirt',[(X,F,U*[.95,1,1],0,1)]+[(p,f,flat(p),1) for p,f in band],lambda:(arm<.3)&(y>.18)&(y<WY))
if want('cape'):   # Tîrêj. one circle of cloth from the collar
    nu,nv=216,96;t=np.linspace(0.05,2*np.pi-.05,nu);k=np.linspace(0,1,nv);T,Kk=np.meshgrid(t,k);L=1.12
    r0=.078; ang=np.radians(33); ang=np.radians(24); r=r0+Kk*L*np.cos(ang); Y=NK+.035-Kk*L*np.sin(ang); ch=J['neck'][2]+.004
    P=np.stack([np.sin(T)*r*1.02,Y,ch+np.cos(T)*r],-1).reshape(-1,3); F=grid(nu,nv,False)
    d=L*k; U=np.stack([(T/(2*np.pi)*1.6).ravel(),np.repeat(d,nu),np.repeat(L-d,nu)],1)
    pin=np.arange(nu*3); X=smooth(drape(P,F,None,pin,steps=360,bend=.25,thick=.016,it=16,rounds=2),F,2); X=iron(X,nu,6)
    # stand collar
    ring=X[:nu]; m=7; c=ring.mean(0); out=(ring-c)*[1,0,1]; out/=np.linalg.norm(out,axis=1,keepdims=True)
    C=np.vstack([ring+np.array([0,.052*j/(m-1),0])+out*(-.004*np.sin(j/(m-1)*np.pi)+.006*(j/(m-1))**2) for j in range(m)])[:, :]
    Cu=np.stack([np.tile(t/(2*np.pi)*.5,m),np.repeat(np.arange(m)*.0087,nu),np.repeat((m-1-np.arange(m))*.0087,nu)],1)
    parts=[(X,F,U,0),(C,grid(nu,m,False)[:,::-1],Cu,0)]
    for s in(6,nu-7): p,f=button(X[nu*2+s]+[0,-.004,.004],np.array([0,.25,1.]),.017); parts.append((p,f,flat(p),1))
    a,b=X[nu*2+6],X[nu*2+nu-7]; 
    for dr in(.03,.055): q=np.array([a*(1-u)+b*u+[0,-dr*4*u*(1-u)-.004,.012] for u in np.linspace(0,1,24)]); p,f=tubeline(q,.0022); parts.append((p,f,flat(p),1))
    emit('cape',parts,lambda:((y>.52)&(y<NK-.02)&(tq<AL*.6))|(arm>.3))

tv=np.zeros(NV,bool);tv[np.unique(TQ)]=True
def upper(sel_hem,ease_t,arm_k,levels=2,stretch=1.):
    """torso and sleeves: arm_k(s) widens the sleeve along its length"""
    s=tv&(P0[:,1]>sel_hem-.06)&(SW[:,11:17].sum(1)<.999); P,F,S=shell(s,levels); n=vnorm(P,F); a=np.clip((armw(S)-.25)/.5,0,1); t,ax,L=armparam(P); s_=np.clip(t/L,-.2,1.3)
    tor=P+n*(ease_t(P)[:,None]); d=P-ax; dl=np.linalg.norm(d,axis=1,keepdims=True); arm_=ax+d/np.maximum(dl,1e-6)*(dl*arm_k(s_)[:,None]+.004)
    if stretch!=1.: arm_+= (ax-J['armL']*[1,1,1]*0)*0
    X=lerp(tor,arm_,(a*sst(.02,.25,s_))[:,None]); return X,F,S,s_,P
if want('blouse'): # Berf. silk, high neck, long open sleeves
    X,F,S,s_,B_=upper(WY-.16,lambda P:.012+.01*sst(WY+.10,WY,P[:,1])+.02*np.exp(-((P[:,1]-(WY+.05))/.09)**2),lambda s:1.12+1.5*sst(.5,1.02,s)**1.3)
    neck=B_[:,1]-(NK+.055)
    f=np.minimum(np.minimum(np.where(armw(S)>.4,1.0-s_,1),X[:,1]-(WY-.13)),np.where(armw(S)>.4,1,-neck))
    # keyhole at the throat
    kh=np.where((X[:,2]>J['chest'][2]),np.hypot(X[:,0]/.021,(X[:,1]-(BY+.115))/.062)-1,1); f=np.minimum(f,kh*.03)
    X,F,S,s_=clip(X,F,f,S,s_); pin=np.nonzero(((X[:,1]>NK+.0)&(armw(S)<.3))|((X[:,1]>J['armL'][1]-.02)&(abs(X[:,0])>.10)&(abs(X[:,0])<.20)))[0]
    pin2=np.nonzero((X[:,1]<WY-.10)&(armw(S)<.3))[0]
    Y_=smooth(drape(X,F,None,np.concatenate([pin,pin2]),steps=120,bend=.15,thick=.010+.010*sst(WY+.10,WY+.02,X[:,1])*(armw(S)<.4),it=12,g=3,rounds=2),F,1)
    hem=np.where(armw(S)>.4,(1.0-s_)*AL,9); parts=[(Y_,F,torsouv(X,S,hem),0)]
    for l in loops(F):
        if len(l)<16: continue
        q=Y_[l+l[:1]]
        if q[:,1].min()>NK or np.linalg.norm(q.mean(0)-[0,BY+.115,q.mean(0)[2]])<.03: p,ff=tubeline(q,.0022); parts.append((p,ff,flat(p),1))
    emit('blouse',parts,lambda:((arm<.5)&(y>WY-.09)&(y<NK-.0)&~((abs(BP[:,0])<.05)&(BP[:,2]>.0)&(y>BY+.03)))|((arm>=.5)&(tq<AL*.62)))
if want('coat'):   # Çiya. opera coat, shawl collar, double row of buttons
    X,F,S,s_,B_=upper(WY-.02,lambda P:.030+.012*np.exp(-((P[:,1]-BY)/.1)**2)-.014*np.exp(-((P[:,1]-WY)/.05)**2),lambda s:1.32+.25*sst(.5,1,s))
    vb=BY-.02; w_=lambda yy:.004+np.clip((yy-vb)/(NK+.02-vb),0,1.3)**.8*.088
    vneck=np.where(X[:,2]>J['neck'][2]-.0,abs(X[:,0])-w_(X[:,1]),np.hypot(X[:,0]/.088,(X[:,1]-NK-.045)/.045)-1)
    vneck=np.where(X[:,1]<vb,1,vneck); top=np.where(armw(S)>.4,1,(NK+.03)-X[:,1])
    f=np.minimum(np.minimum(np.where(armw(S)>.4,.985-s_,1),X[:,1]-(WY)),np.minimum(vneck,top))
    X,F,S,s_=clip(X,F,f,S,s_); X=smooth(X,F,1)
    L_=loops(F); wl=np.nonzero((abs(X[:,1]-WY)<.006)&(armw(S)<.35)&(abs(X[:,0])<.2))[0]; nl=[l for l in L_ if X[l][:,1].max()>NK-.02 and armw(S[l]).max()<.6][0]
    pin=np.concatenate([wl,nl]); Y_=smooth(drape(X,F,None,pin,steps=150,bend=.35,thick=.013,it=12),F,2,fix=pin)
    q=Y_[wl]; ang=np.arctan2(q[:,0],q[:,2]-cz(WY)); rr=np.hypot(q[:,0],q[:,2]-cz(WY)); o=np.argsort(ang)
    nu,nv=190,84; t=np.linspace(-np.pi-0,np.pi,nu); fx=np.pi-abs(t); t2=np.sign(t)*(np.pi-(np.pi-abs(t)))
    t=np.linspace(.02,2*np.pi+.30,nu)-.16; wr=lambda a:np.interp((a+np.pi)%(2*np.pi)-np.pi,ang[o],rr[o],period=2*np.pi)
    k=np.linspace(0,1,nv);T,Kk=np.meshgrid(t,k); Yy=lerp(WY+.004,.17,Kk); base=np.maximum(wr(T)+.003,rad(np.maximum(Yy,.88),T)+.024); r=lerp(wr(T)+.002,base+.17*sst(.05,1,Kk),sst(0,.12,Kk))+.012*(np.linspace(0,1,nu)>.95)*1.
    Sk=np.stack([np.sin(T)*r,Yy,cz(np.maximum(Yy,.8))+np.cos(T)*r],-1).reshape(-1,3); FS=grid(nu,nv,False); dn=np.repeat(k*(WY-.17),nu)
    US=np.stack([(T/(2*np.pi)*1.0).ravel(),dn,(WY-.17)-dn],1); ps=np.concatenate([np.arange(nu*2)])
    Sk=smooth(drape(Sk,FS,None,ps,steps=300,bend=.5,thick=.02),FS,2); Sk=iron(Sk,nu,8)
    parts=[(Y_,F,torsouv(X,S,np.where(armw(S)>.4,(.985-s_)*AL,9)),0),(Sk,FS,US,0,1)]
    # shawl collar rolled out from the neckline
    l=np.array(nl); c=Y_[l]; st=np.argmin(np.where(c[:,2]>J['neck'][2],c[:,1],9)); l=np.roll(l,-st); c=np.vstack([Y_[l],Y_[l[:1]]])
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; m=120; c=np.stack([np.interp(np.linspace(0,s[-1],m),s,c[:,a]) for a in range(3)],1)
    for _ in range(4): c[1:-1]=c[1:-1]*.5+.25*(c[2:]+c[:-2])
    u_=np.linspace(0,1,m); tn=np.gradient(c,axis=0); tn/=np.linalg.norm(tn,axis=1,keepdims=True); _,nn=surf(Y_,F,c); dr=np.cross(tn,nn); 
    ref=c-np.array([0,NK+.05,J['neck'][2]]); 
    if (dr*ref).sum(1).mean()<0: dr=-dr
    wid=.012+.085*np.sin(np.pi*u_)**.45*(1-.25*np.exp(-((u_-.5)/.16)**2)); nr=12; rows=[]
    for j in range(nr):
        q=j/(nr-1); pt=c+dr*(wid*q)[:,None]; pt,mm=surf(Y_,F,pt); lift=.004+.017*np.sin(np.pi*min(q*1.05,1))**.8+.006*q; bk=np.exp(-((u_-.5)/.22)**2)[:,None]
        rows.append(pt+mm*lift+np.array([0,.03,0])*bk*np.sin(np.pi*min(1,q*.9+.12)))
    CP_=np.vstack(rows); CF=grid(m,nr,False); CP_=smooth(CP_,CF,3); 
    CU=np.stack([np.tile(u_*.9,nr),np.repeat(np.linspace(0,1,nr),m)*.1,np.full(m*nr,9.)],1); parts.append((CP_,CF,CU,0))
    # belt
    a=np.linspace(-np.pi,np.pi,121); by=np.linspace(-.02,.02,5); br=wr(a); br=np.convolve(np.r_[br[-6:-1],br,br[1:6]],np.ones(11)/11,'valid'); BE=np.vstack([np.stack([np.sin(a)*(br+.007-.10*abs(b)),WY+b+0*a,cz(WY)+np.cos(a)*(br+.007-.10*abs(b))],1) for b in by]); BFc=grid(121,5,False)[:,::-1]
    parts.append((BE,BFc,np.stack([np.tile(a/6.28*.9,5),np.repeat(by,121),np.full(605,9.)],1),0))
    for yy in(BY-.045,WY+.055):
        for x in(-.05,.05):
            i=np.argmin(np.hypot(Y_[:,0]-x,Y_[:,1]-yy)+9*(Y_[:,2]<J['chest'][2])); n_=vnorm(Y_,F)[i]; p,f=button(Y_[i]+n_*.002,n_,.0125); parts.append((p,f,flat(p),1))
    p,f=button(np.array([0,WY,cz(WY)+wr(np.zeros(1))[0]+.008]),np.array([0,0,1.]),.024); parts.append((p,f,flat(p),1))
    emit('coat',parts,lambda:((arm<.5)&(y>.20)&(y<BY-.04))|((arm<.5)&(y<NK-.01)&(y>BY-.05)&((abs(BP[:,0])>.10)|(BP[:,2]<.0)))|((arm>=.5)&(tq<AL*.9)))
if want('trousers'): # Bakur. wide leg, high waist
    s=tv&(P0[:,1]<WY+.07)&(armw(SW)<.2); P,F,S=shell(s,2); n=vnorm(P,F); y_=P[:,1]; cr=.80
    sd=np.sign(P[:,0]); kx=np.clip((cr+.04-y_)/.15,0,1); axx=np.interp(y_,[J['footL'][1],J['shinL'][1],cr],[J['footL'][0],J['shinL'][0],J['thighL'][0]])*sd; axz=np.interp(y_,[J['footL'][1],J['shinL'][1],cr],[J['footL'][2]+.015,J['shinL'][2],J['thighL'][2]])
    c=np.stack([axx,y_,axz],1); d=(P-c)*[1,0,1]; dl=np.linalg.norm(d,axis=1,keepdims=True); tr=np.interp(y_,[0,.3,.6,cr],[.132,.120,.104,.094]); leg=c+d/np.maximum(dl,1e-6)*np.maximum(tr[:,None],dl+.008)
    X=lerp(P+n*.008,leg,sst(0,1,kx)[:,None]); X[:,0]=np.where((sd>0)&(y_<cr-.05),np.maximum(X[:,0],.006),np.where((sd<0)&(y_<cr-.05),np.minimum(X[:,0],-.006),X[:,0]))
    X,F,S=clip(X,F,np.minimum(X[:,1]-.10,WY+.03-X[:,1]),S); X[:,1]=np.where(X[:,1]<cr,cr-(cr-X[:,1])*1.075,X[:,1]); X=smooth(X,F,3)
    pin=np.nonzero(X[:,1]>WY-.03)[0]; Y_=smooth(drape(X,F,None,pin,steps=230,bend=.4,thick=.007),F,2)
    hy=X[:,1]-X[:,1].min(); sd=np.sign(X[:,0]); u=np.where(X[:,1]<cr,np.arctan2(X[:,0]-sd*.1,X[:,2])*.12,np.arctan2(X[:,0],X[:,2]-cz(X[:,1]))*.16)
    parts=[(Y_,F,np.stack([u,1.1-X[:,1],hy],1),0)]
    for l in loops(F):
        q=Y_[l+l[:1]]
        if q[:,1].min()>WY-.05: p,ff=tubeline(q,.003); parts.append((p,ff,flat(p),1))
    emit('trousers',parts,lambda:(arm<.3)&(y>.16)&(y<WY-.0))

# ------------------------------------------------------------------ hair, shoes, dress form
def headshell(name,ylim,off,levels=1):
    pass
hs=SWB[:,4]>.5; HC=BP[hs].mean(0); top=BP[:,1].max(); ear=J['head']
bq=np.array(G['body']); 
def patch(sel,levels):
    q=bq[sel[bq].all(1)]; u=np.unique(q); mp=np.full(NV,-1); mp[u]=np.arange(len(u)); P,Q,S=P0[u],mp[q],SW[u]
    for _ in range(levels):P,Q,S=subdiv(P,Q,S)
    return P,tris(Q),S
face_z=BP[hs][:,2].max(); hy=top-ear[1]
print('head',ear.round(3),'top',top.round(3),'facez',face_z.round(3),'zmin',BP[hs][:,2].min().round(3))
if want('hair'):
    P,F,S=patch(np.r_[hs|(SWB[:,3]>.5),np.zeros(NV-13380,bool)],1)
    zc=ear[2]; zz=(P[:,2]-zc); x=abs(P[:,0]); yy=P[:,1]-ear[1]
    # hairline: high on the forehead, behind the ear, low at the nape
    line=np.interp(zz,[-.10,-.05,-.005,.02,.045,.075,.115],[-.015,.0,.045,.075,.098,.122,.135])+.30*np.clip(x-.0,0,.05)*sst(.05,.10,zz)*-1
    f=yy-line; P,F,S,yy,zz=clip(P,F,f,S,yy,zz); n=vnorm(P,F); P=smooth(P,F,6); edge=yy-np.interp(zz,[-.10,-.05,-.005,.02,.045,.075,.115],[-.015,.0,.045,.075,.098,.122,.135]); P=P+n*(.002+.0095*sst(0,.035,edge))[:,None]; P=smooth(P,F,2)
    kc=np.array([0,ear[1]+.045,BP[hs][:,2].min()-.012]); 
    d=P-kc; ang=np.arctan2(d[:,0],d[:,1]); L=np.linalg.norm(d,axis=1); U=np.stack([ang*.12,L,np.full(len(P),9.)],1)
    # coiled bun: three turns of a tapering rope
    t=np.linspace(0,1,150); R=.034*(1-t*.86); C=np.stack([R*np.cos(t*5.2*np.pi),R*np.sin(t*5.2*np.pi),-.004-.026*t],1)+kc; T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)
    N1=np.cross(T,[0,0,1.]);N1/=np.linalg.norm(N1,axis=1,keepdims=True);N2=np.cross(T,N1);a=np.linspace(0,2*np.pi,12,endpoint=False); rr=.0185*(1-.35*t)
    BU=(C[:,None]+rr[:,None,None]*(np.cos(a)[None,:,None]*N1[:,None]+np.sin(a)[None,:,None]*N2[:,None])).reshape(-1,3); BFz=grid(12,150); BUu=np.stack([np.tile(a*.02,150),np.repeat(t*.6,12),np.full(1800,9.)],1)
    emit('bun',[(P,F,U,0),(BU,BFz,BUu,0)],lambda:np.zeros(13380,bool))
    emit('crop',[(P,F,U,0)],lambda:np.zeros(13380,bool))
    # long hair, parted in the middle: a lower hairline than the short styles, and lengths that frame the face
    P,F,S=patch(np.r_[hs|(SWB[:,3]>.5),np.zeros(NV-13380,bool)],2); zz=P[:,2]-zc; x=abs(P[:,0]); yy=P[:,1]-ear[1]
    ln=np.interp(zz,[-.10,-.05,-.005,.03,.06,.09,.125],[-.03,-.02,.0,.02,.050,.088,.103])+.010*np.exp(-(x/.012)**2)
    P,F,S,ed=clip(P,F,yy-ln,S,yy-ln); P=smooth(P,F,4); n=vnorm(P,F); P=P+n*(.0015+.0125*sst(0,.03,ed)-.004*np.exp(-(P[:,0]/.004)**2)*(P[:,2]>zc))[:,None]; hb=P; U=np.stack([P[:,2]*1.,np.abs(P[:,0]),np.full(len(P),9.)],1)
    nu,nv=176,64; a0=np.radians(40); T=np.linspace(a0,2*np.pi-a0,nu); cx=np.array([0,0,zc+.004]); fr=np.abs(T-np.pi)/(np.pi-a0)
    y0=ear[1]+lerp(.055,.100,sst(.45,1,fr)); d_=hb-cx; an=np.arctan2(d_[:,0],d_[:,2])%(2*np.pi); R0=np.array([(lambda m:np.hypot(d_[m,0],d_[m,2]).max() if m.any() else np.nan)((np.abs(an-t)<.12)&(np.abs(hb[:,1]-yy)<.012)) for t,yy in zip(T,y0)]); ok_=~np.isnan(R0); R0=gaussian_filter1d(np.interp(np.arange(nu),np.nonzero(ok_)[0],R0[ok_]),3)
    yb=lerp(BY+.0,BY+.045,fr**2); k=np.linspace(0,1,nv)[:,None]; R=R0-.002+.012*sst(0,.10,k)+.018*sst(.1,.5,k); T2=T+np.sign(np.pi-T)*np.radians(20)*sst(.75,1,fr)*sst(.03,.22,k); Y=lerp(y0,yb,k); X0=np.stack([np.sin(T2)*R,Y,cx[2]+np.cos(T2)*R],-1).reshape(-1,3); FL=grid(nu,nv,False)
    HX=drape(X0,FL,None,np.arange(nu*3),steps=150,bend=.5,thick=.017+.017*sst(NK+.05,NK-.05,X0[:,1]),noise=0,fric=.5); HX=smooth(iron(HX,nu,10),FL,3); nn_=vnorm(HX,FL); kk=np.repeat(k[:,0],nu); tt=np.tile(T,nv)
    HX=HX+nn_*((.0045*np.sin(tt*15+5*np.sin(kk*9))+.0025*np.sin(tt*37+kk*11))*sst(.04,.4,kk))[:,None]; HX[:,1]+=.012*np.sin(tt*13)*sst(.7,1,kk)
    emit('long',[(P,F,U,0),(HX,FL,np.stack([tt*.12,kk*.4,np.full(len(HX),9.)],1),0)],lambda:np.zeros(13380,bool))
    # face: eyes, lashes, brows. third number says what to paint: under 2 is the eye itself, 5 is hair
    from scipy.interpolate import LinearNDInterpolator
    parts=[]; fr_=BP[hs&(BP[:,2]>ear[2]+.02)]; zf=LinearNDInterpolator(fr_[:,:2],fr_[:,2])
    for s_n,sg in(('l',1),('r',-1)):
        q=np.array(G[f'helper-{s_n}-eye']); u=np.unique(q); mp=np.full(NV,-1); mp[u]=np.arange(len(u)); E_=P0[u]; q=mp[q]; E_,q,_=subdiv(E_,q,np.zeros((len(u),1))); E_,q,_=subdiv(E_,q,np.zeros((len(E_),1))); c=(E_.min(0)+E_.max(0))/2; r_=np.ptp(E_,axis=0)[1]/2; v=(E_-c); v/=np.linalg.norm(v,axis=1,keepdims=True); gz=np.array([-sg*.03,-.02,1.]); gz/=np.linalg.norm(gz)
        print('eye',c.round(4),round(r_,4)); parts.append((E_,tris(q),np.stack([v[:,0],v[:,1],np.arccos(np.clip(v@gz,-1,1))],1),0))
        q=np.array(G[f'helper-{s_n}-eyelashes-1']+G[f'helper-{s_n}-eyelashes-2']); u=np.unique(q); mp=np.full(NV,-1); mp[u]=np.arange(len(u)); L_=P0[u]; parts.append((c+(L_-c)*[1,1,1],tris(mp[q]),flat(L_,5.),0))
        m=26; t=np.linspace(0,1,m); bx=np.abs(c[0])+lerp(-.018,.027,t); by=c[1]+.0195+.0065*np.sin(np.pi*np.clip(t*.86,0,1))-.004*t**3; wd=lerp(.0036,.0010,t**1.3); BR=[]
        for o_ in(-1,-.4,.4,1): xx=sg*bx; yy_=by+o_*wd; BR.append(np.stack([xx,yy_,zf(xx,yy_)+.0011-.0006*abs(o_)],1))
        BR=np.vstack(BR); parts.append((BR,grid(m,4,False),flat(BR,6.),0))
    emit('face',parts,lambda:np.zeros(13380,bool))
if want('shoes'):  # a pointed velvet slipper, lofted over the foot
    parts=[]; 
    for sgn in(1,-1):
        q=BP[(SWB[:,[12,13] if sgn>0 else [15,16]].sum(1)>.5)&(y<.12)]; lo=q[q[:,1]<.05]; h_=lo[lo[:,2]<np.quantile(lo[:,2],.12)].mean(0); t_=lo[lo[:,2]>np.quantile(lo[:,2],.93)].mean(0); ax=(t_-h_)*[1,0,1]; ax/=np.linalg.norm(ax); rt=np.array([ax[2],0,-ax[0]])
        a_=(q-h_)@ax; b_=(q-h_)@rt; a0,a1=a_.min(),a_.max(); ns,na=44,40; s=np.linspace(0,1,ns); phi=np.linspace(0,2*np.pi,na,endpoint=False); P=[]
        for k in s:
            c=a0-.004+(a1-a0+.030)*k; m=abs(a_-min(c,a1-.012))<.012; bb,yy=b_[m],q[m][:,1]; mid=(bb.min()+bb.max())/2; w=(bb.max()-bb.min())/2+.004; h=yy.max()+.004
            tip=np.sqrt(np.clip(1-((k-.70)/.302)**2,0,1)) if k>.70 else 1; heel=np.sqrt(np.clip(1-((.10-k)/.102)**2,0,1)) if k<.10 else 1; w*=tip*heel; h=max(.012,min(h,.11)*(.35+.65*tip))
            x=np.sign(np.cos(phi))*abs(np.cos(phi))**.8*w+mid; v=np.where(np.sin(phi)>0,np.sin(phi)**.85*h*.93+.012,.012+.014*np.sin(phi)).clip(-.003)
            P.append(h_*[1,0,1]+ax*c+rt*x[:,None]+np.array([0,1,0])*v[:,None])
        P=np.vstack(P); F=grid(na,ns); kk=np.repeat(s,na); f=np.interp(kk,[0,.12,.45,.62,1],[.072,.055,.040,.040,.3])-P[:,1]; f=np.where(kk>.60,1,f); f=np.minimum(f,np.interp(kk,[0,.45,.56,.60,1],[1,1,.02,.05,1])-np.where((kk>.5)&(kk<.60),np.maximum(P[:,1]-.045,0),0)); P,F=clip(P,F,f); P=smooth(P,F,2); parts.append((P,F,flat(P),0)); 
    emit('shoes',parts,lambda:(y<.075)&(SWB[:,[13,16]].sum(1)>.5)&((BP[:,1]<.04)|(BP[:,2]>.085)))
if want('form'):   # the atelier dress form
    P,F,S=shell(tv&(P0[:,1]>.70),1); s_=armparam(P)[0]/AL; f=np.minimum(np.where(armw(S)>.3,.075-s_,1),np.minimum(P[:,1]-.865,1)); P,F,S=clip(P,F,f,S); P=smooth(P,F,3); P=P-vnorm(P,F)*(.004+.016*sst(1.46,1.38,P[:,1])+.012*sst(1.0,.88,P[:,1]))[:,None]; parts=[(P,F,np.stack([P[:,0],P[:,1],np.full(len(P),9.)],1),0)]
    for l in loops(F):
        if len(l)<8: continue
        q=P[l]; c=q.mean(0); m=len(l); C=np.vstack([q]+[c+(q-c)*k for k in(.96,.6,.02)]); ff=grid(m,4); t_=C[ff]; nn=np.cross(t_[:,1]-t_[:,0],t_[:,2]-t_[:,0]).sum(0); ff=ff if nn@(c-np.array([0,1.2,0]))>0 else ff[:,::-1]; parts.append((C,ff,flat(C),1))
    emit('form',parts,lambda:np.zeros(13380,bool))

# ------------------------------------------------------------------ write
ORDER=['gown','slip','corset','skirt','cape','blouse','coat','trousers','bun','crop','long','face','shoes','form']
if ONLY and ONLY!=['assemble']: sys.exit()   # drape a few pieces only; run with `assemble` to write the files
garments={n:pickle.load(open(f'{CACHE}/{n}.pkl','rb')) for n in ORDER}
blob=bytearray(); idx={'bones':SB,'parents':SP,'joints':[j.round(5).tolist() for j in JS],'morphs':MORPHS,'height':float(H),'meshes':{}}
heights=[float(p[bodyIdx,1].max()) for p in PS]; idx['heights']=heights
def pack(a,comp):
    """neighbouring points are close together, so store differences, high and low bytes apart"""
    d=np.diff(a.reshape(-1,comp).astype(np.int32),axis=0,prepend=0).astype(np.int16).T.ravel(); z=((d.astype(np.int32)<<1)^(d.astype(np.int32)>>15)).astype(np.uint16)
    o=len(blob); blob.extend((z&255).astype(np.uint8).tobytes()); blob.extend((z>>8).astype(np.uint8).tobytes()); return [o,int(a.size),comp]
def put(a):
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(a.tobytes()); return [o,int(a.size),str(a.dtype)]
def quant(P,s): return np.clip(np.round(P/s),-32767,32767).astype(np.int16)
def mesh(name,P,N,F,si,sw,D,U=None,extra=None):
    m={'n':len(P)}; m['pos']=pack(quant(P,1e-4),3); m['nrm']=put(np.clip(np.round(N*127),-127,127).astype(np.int8)); fi=np.vstack(F).astype(np.uint16 if len(P)<65536 else np.uint32); m['idx']=put(fi); m['groups']=[len(f)*3 for f in F]
    m['si']=put(si.astype(np.uint8)); q=np.round(sw*255).astype(int); q[:,0]+=255-q.sum(1); m['sw']=put(q.astype(np.uint8)); m['morph']=[pack(quant(d,1e-4),3) for d in D]
    if U is not None: m['uvh']=pack(quant(np.minimum(U,9),3e-4),3)
    if extra is not None: m.update(extra)
    idx['meshes'][name]=m
o=np.argsort(-SWB,1)[:,:4]; sw=np.take_along_axis(SWB,o,1); sw/=sw.sum(1,keepdims=True)
# modesty layer painted on the body: 1 = suit
tp=BY+.012-.085*np.exp(-(BP[:,0]/.034)**2)*(BP[:,2]>0)+.045*sst(.155,.10,abs(BP[:,0]))*(BP[:,2]>0); suit=np.minimum(sst(HP-.17,HP-.15,y),1-sst(tp-.004,tp+.004,y))*(abs(BP[:,0])<.172)*(arm<.6)*(SWB[:,[6,7,9,10]].sum(1)<.1)
lip=np.linalg.norm(target('mouth-lowerlip-volume-incr'),axis=1)/.05+np.linalg.norm(target('mouth-upperlip-volume-incr'),axis=1)/.05; print('lip',lip.max()); lip=np.clip(lip[:13380]*1.4/lip.max(),0,1); suit=suit-lip
mesh('body',BP,BN,[BF],o,sw,[PS[m][:13380]-BP for m in range(1,6)],np.stack([BP[:,0],BP[:,1],suit],1))
for g,d in garments.items():
    mesh(g,d['P'],d['N'],d['F'],d['si'],d['sw'],d['D'],d['U'],{'hide':put(np.packbits(d['hide'],bitorder='little'))})
import gzip; z=gzip.compress(bytes(blob),9); open(f'{OUT}/couture.bin','wb').write(z); idx['bytes']=len(z); print('packed',len(z)); json.dump(idx,open(f'{OUT}/couture.json','w'),separators=(',',':')); print('bytes',len(blob))

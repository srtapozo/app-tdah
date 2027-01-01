import numpy as np, cv2, sys
def load(f,w,h): return np.fromfile(f,np.float32).reshape(h,w,4).copy()
def bloom(c,s=((1.5,.10),(5,.07),(16,.05),(48,.035)),k=1.0):
    o=c.copy()
    for a,b in s: o+=cv2.GaussianBlur(c,(0,0),a*k)*b
    return o
def aces(c):
    c=np.maximum(c,0); return np.clip((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0,1)
def dev(c,ex=1.0,k=1.0):
    r=np.random.default_rng(1).normal(0,.45,c.shape[:2]+(1,)); return np.clip(aces(bloom(c,k=k)*ex)**(1/2.2)*255+r,0,255).astype(np.uint8)
if __name__=='__main__':
    f,w,h,ex=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]); cv2.imwrite(f.replace('.f32','.png'),dev(load(f,w,h)[...,:3],ex,w/585)[...,::-1])

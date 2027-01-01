# Fondo de pantalla: una sola lanceta a pantalla completa, en grisalla (vidrio claro) para que se lea encima
import sys
from glass import *
def fondo(i, dark, ww=390, hh=844, k=3):
    r = np.load(f'w{i}.npz'); z = lambda m: cv2.resize(m, (ww*k, hh*k), interpolation=cv2.INTER_AREA if r['lead'].shape[0] > hh*k else cv2.INTER_CUBIC)
    col, lead, mask = z(r['col']), z(r['lead'])[..., None], z(r['mask'])[..., None]
    yy, xx = np.mgrid[0:hh*k, 0:ww*k].astype(np.float32); n = noise(hh*k, ww*k, 60*k, 60*k, 4)[..., None]
    g = tone(np.maximum(col, 0)*1.5).astype(np.float32)/255
    if dark: c = g*.40+np.array((.030, .035, .075)); c = c*(1-lead)+np.array((.035, .035, .055))*lead; st = np.array((.085, .085, .125))*(1+.06*n)
    else:
        pale = np.array((.985, .965, .915), np.float32); c = pale*(1-.34)+g*.34; c *= (1+.018*n); c = c*(1-lead*.62)+np.array((.42, .36, .31))*lead*.62; st = np.array((.90, .86, .79))*(1+.03*n)
    c = c*mask+st*(1-mask); return (np.clip(c, 0, 1)*255).astype(np.uint8)
if __name__ == '__main__':
    for i in range(3):
        for d in (0, 1): cv2.imwrite(f'bg{i}{d}.jpg', fondo(i, d)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])

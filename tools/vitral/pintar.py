# Vidrieras (V2.71): python3 pintar.py   (numpy, scipy, shapely, opencv-python-headless, pillow)
# geo: formas comunes · figs: criaturas · glass: vidrio, plomo y pintura · scene: capilla con la luz de cada hora · fondo: pantalla completa
import os, sys
from PIL import Image
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'img', '')
import glass
from glass import *
if not os.path.exists('w3.npz'):
    for i, (f, p) in enumerate([(sun, SUN), (moon, MOON)]): np.savez(f'o{i}.npz', **render(build(f, p | dict(n='ruby', f1='ruby', f2='ruby', f3='ruby'), 6, True), 90+i*20))
    for i, (f, p) in enumerate(SET): np.savez(f'w{i}.npz', **render(build(f, p, 6), 5+i*20))
import scene, fondo
for k, n in zip(('7', '9', '11', '14', '16', '19', '21', '23'), 'abcdefgh'): Image.fromarray(cv2.resize(tone(scene.scene(k)*1.25), (900, 905), interpolation=cv2.INTER_AREA)).save(A+f'vidriera_{n}.webp', quality=70, method=6)
for i, n in enumerate(('unicornio', 'dragon', 'fenix', 'grifo')):
    for d in (0, 1): Image.fromarray(cv2.resize(fondo.fondo(i, d), (720, 1558), interpolation=cv2.INTER_AREA)).save(A+f"vid_{n}{'_noche' if d else ''}.webp", quality=58, method=6)

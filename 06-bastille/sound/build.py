"""Rebuild everything:  python sound/build.py          (all layers in parallel, then the mix)
   python sound/build.py m_brass f_cannons  (only these layers, then the mix)   |   python sound/build.py mix"""
import sys, time, os
from concurrent.futures import ProcessPoolExecutor, as_completed
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import dsp


def job(name):
    t = time.time()
    import score, fx
    f = {**score.LAYERS, **fx.LAYERS}[name]
    x = np.asarray(f())
    assert x.shape == (2, dsp.N) and np.isfinite(x).all(), name
    np.save(os.path.join(dsp.OUT, 'layers', name + '.npy'), x.astype(np.float32))
    return name, time.time() - t, np.abs(x).max(), np.sqrt((x ** 2).mean())


if __name__ == '__main__':
    t0 = time.time()
    import score, fx, mix
    os.makedirs(os.path.join(dsp.OUT, 'layers'), exist_ok=True)
    allv = {**score.LAYERS, **fx.LAYERS}
    want = [a for a in sys.argv[1:] if a != 'mix'] or ([] if 'mix' in sys.argv else list(allv))
    if want:
        import subprocess, shutil                 # follow the picture's current path; sound/path.json is the fallback
        if shutil.which('node'):
            subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'path_dump.mjs')], check=False)
        with ProcessPoolExecutor(min(12, len(want))) as ex:
            for f in as_completed([ex.submit(job, w) for w in want]):
                n, dt, pk, rms = f.result()
                print(f'{n:18s} {dt:5.1f}s  peak {pk:7.3f}  rms {rms:.4f}', flush=True)
    mix.main()
    print(f'total {time.time() - t0:.1f}s')

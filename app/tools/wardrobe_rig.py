"""Export the same inverse warp used by draw_motion, independent of costumes.
Run with Python 3.11 after changing a pose. No artwork is rasterized here.
"""
import numpy as np
import sys
from draw_motion import OUT, POSES, remap


def export(key):
    count, eyes = POSES[key]
    y, x = np.mgrid[0:577:24, 0:577:24].astype(float)
    # Header: version, frame count, eye centers in half-size coordinates.
    header = bytes([1, count, *(round(v / 2) for pt in eyes or [(0, 0)] * 2 for v in pt)])
    frames = []
    for i in range(count):
        delta = np.stack(remap(key, x, y, i / count), axis=-1)
        frames.append(np.clip(np.rint(delta * 4), -127, 127).astype('i1').tobytes())
    (OUT / (key + '.rig')).write_bytes(header + b''.join(frames))


if __name__ == '__main__':
    for pose in sys.argv[1:] or POSES:
        export(pose)

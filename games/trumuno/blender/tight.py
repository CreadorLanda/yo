"""Numbers so written that they pack well: each as its step from the one before, and all the low bytes before all the high ones."""
import numpy as np


def tight(a, wide=2):
    a = np.asarray(a, np.int64)
    a = a.reshape(len(a), -1)
    d = np.diff(np.concatenate([np.zeros((1, a.shape[1]), np.int64), a]), axis=0)
    top = 1 << (8 * wide)
    d = (d + top // 2) % top - top // 2
    z = np.where(d < 0, -2 * d - 1, 2 * d).T.reshape(-1)
    return b''.join(((z >> (8 * k)) & 255).astype(np.uint8).tobytes() for k in range(wide))

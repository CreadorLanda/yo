"""One body of the game: how big, which bones, and what of it is under the clothes."""
import numpy as np
import mh

TALL = 1.60          # Everybody is this tall, and the game makes them larger or smaller.
BONES = ['hips', 'belly', 'chest', 'neck', 'head', 'clavL', 'clavR', 'upperL', 'upperR', 'foreL', 'foreR', 'handL', 'handR',
         'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR',
         # Half way between the chest and the arm: without them a shoulder folds when the arm goes up.
         'deltL', 'deltR']
B = {b: i for i, b in enumerate(BONES)}
PEOPLE = {
    # An athlete, not a statue: the football of the street makes legs and lungs.
    'm': dict(sex='male', child=0, muscle=0.62, thin=0.55),
    'f': dict(sex='female', child=0, muscle=0.6, thin=0.6, more={'breast/female-young-averagemuscle-averageweight-mincup-averagefirmness': 1.0}),
}


def bone_of(n):
    """Which of our bones moves what this one of MakeHuman moves."""
    s = n[-1] if n[-2:] in ('.L', '.R') else ''
    for a, b in (('clavicle', 'clav'), ('shoulder', 'clav'), ('upperarm', 'upper'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('finger', 'hand'), ('metacarpal', 'hand'),
                 ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
        if n.startswith(a):
            return b + s
    if n.startswith(('root', 'pelvis', 'spine05')):
        return 'hips'
    if n.startswith(('spine04', 'spine03')):
        return 'belly'
    if n.startswith(('spine', 'breast')):
        return 'chest'
    if n.startswith('neck'):
        return 'neck'
    return 'head'


class Body:
    def __init__(self, who, more=None):
        self.who = who
        own = dict(PEOPLE[who])
        own['more'] = {**own.get('more', {}), **(more or {})}
        v = mh.person(**own) / 10
        _, self.vt, self.g = mh.base()
        skin = np.unique(self.g['body'][:, :, 0])
        # Every head sits on the same body: the size comes from the one without a face of its own.
        w = mh.person(**PEOPLE[who]) / 10
        low, high = w[skin, 1].min(), w[skin, 1].max()
        self.k = TALL / (high - low)
        self.v = (v - [0, low, 0]) * self.k
        at = lambda n: (mh.joint(v, n + '____head') - [0, low, 0]) * self.k
        self.w = np.zeros((len(v), len(BONES)))
        for n, l in mh.rig()[1].items():
            i = np.array([int(x[0]) for x in l])
            self.w[i, B[bone_of(n)]] += [x[1] for x in l]
        self.w /= np.maximum(self.w.sum(1, keepdims=True), 1e-9)
        J = {'hips': at('spine05'), 'belly': at('spine04'), 'chest': at('spine02'), 'neck': at('neck01'), 'head': at('head')}
        for s in 'LR':
            J.update({'clav' + s: at('clavicle.' + s), 'upper' + s: at('upperarm01.' + s), 'fore' + s: at('lowerarm01.' + s), 'hand' + s: at('wrist.' + s),
                      'thigh' + s: at('upperleg01.' + s), 'shin' + s: at('lowerleg01.' + s), 'foot' + s: at('foot.' + s)})
            J['delt' + s] = J['upper' + s]
        self.J = J
        self.f = self.g['body'][:, :, 0]
        self.ft = self.g['body'][:, :, 1]
        t = np.concatenate([self.f[:, :3], self.f[:, [0, 2, 3]]])
        c = np.cross(self.v[t[:, 1]] - self.v[t[:, 0]], self.v[t[:, 2]] - self.v[t[:, 0]])
        n = np.zeros_like(self.v)
        for i in range(3):
            np.add.at(n, t[:, i], c)
        self.n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

    @staticmethod
    def shoulders(w):
        """What goes with both the chest and the arm goes with the bone between them."""
        w = w.copy()
        for s in 'LR':
            u, c, k = w[:, B['upper' + s]].copy(), w[:, B['chest']].copy(), w[:, B['clav' + s]].copy()
            body = c + k
            d = np.minimum(u, body)
            w[:, B['delt' + s]] += 2 * d
            w[:, B['upper' + s]] -= d
            w[:, B['chest']] -= d * c / np.maximum(body, 1e-9)
            w[:, B['clav' + s]] -= d * k / np.maximum(body, 1e-9)
        return w

    def along(self, limb, s):
        """How far down a limb each point is: 0 at its joint and 1 at the next one."""
        a, b = {'upper': ('upper', 'fore'), 'fore': ('fore', 'hand'), 'thigh': ('thigh', 'shin'), 'shin': ('shin', 'foot')}[limb]
        a, b = self.J[a + s], self.J[b + s]
        return (self.v - a) @ (b - a) / ((b - a) @ (b - a))

    def weight(self, *names):
        return sum(self.w[:, B[n]] for n in names)

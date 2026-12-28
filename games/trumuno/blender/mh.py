"""The bodies that everybody on the pitch is made of: the base and the targets of MakeHuman, which are CC0
(github.com/makehumancommunity/makehuman, LICENSE.ASSETS.md). MH says where a copy of it is.

A body is the base with some of each target on it, in metres, looking along +z with the ground at y = 0."""
import functools
import json
import os
import numpy as np

DATA = os.path.join(os.environ['MH'], 'makehuman/data')


@functools.lru_cache(None)
def base():
    """Points, faces of four corners with their places on the picture, and which points each group has."""
    v, vt, groups, name = [], [], {}, None
    for line in open(f'{DATA}/3dobjs/base.obj'):
        a = line.split()
        if not a:
            continue
        if a[0] == 'v':
            v.append([float(x) for x in a[1:4]])
        elif a[0] == 'vt':
            vt.append([float(x) for x in a[1:3]])
        elif a[0] == 'g':
            name = a[1]
        elif a[0] == 'f':
            c = [x.split('/') for x in a[1:]]
            groups.setdefault(name, []).append([(int(x[0]) - 1, int(x[1]) - 1 if len(x) > 1 and x[1] else 0) for x in c])
    return np.array(v), np.array(vt), {k: np.array([q if len(q) == 4 else q + q[-1:] for q in f]) for k, f in groups.items()}


@functools.lru_cache(None)
def target(name):
    i, d = [], []
    for line in open(f'{DATA}/targets/{name}.target'):
        a = line.split()
        if len(a) == 4 and a[0][0] != '#':
            i.append(int(a[0]))
            d.append([float(x) for x in a[1:]])
    return np.array(i, int), np.array(d).reshape(-1, 3)


def mixed(parts):
    v = base()[0].copy()
    for name, much in parts.items():
        if much:
            i, d = target(name)
            np.add.at(v, i, d * much)
    return v


def person(sex='male', child=0, muscle=0.6, thin=0.35, more=None):
    """Somebody of an African neighbourhood, a grown-up of about twenty-five. `muscle` and `thin` go from 0 to 1."""
    m = 'macrodetails/'
    parts = {}
    for age, a in (('young', 1 - child), ('child', child)):
        parts[f'{m}african-{sex}-{age}'] = a
        for mus, x in (('averagemuscle', 1 - muscle), ('maxmuscle', muscle)):
            for wei, y in (('averageweight', 1 - thin), ('minweight', thin)):
                parts[f'{m}universal-{sex}-{age}-{mus}-{wei}'] = a * x * y
    parts.update(more or {})
    return mixed(parts)


@functools.lru_cache(None)
def rig():
    return json.load(open(f'{DATA}/rigs/default.mhskel')), json.load(open(f'{DATA}/rigs/default_weights.mhw'))['weights']


def joint(v, name):
    """Where a joint of the skeleton is, on this body."""
    return v[np.array(rig()[0]['joints'][name])].mean(0)

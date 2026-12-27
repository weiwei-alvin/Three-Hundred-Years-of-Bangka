#!/usr/bin/env python3
"""Build a compact BK-01 evidence index and verify replay integrity."""
import argparse
import gzip
import json
import math
import statistics
from pathlib import Path

from PIL import Image

from run import ACT_NAMES, MATRIX, require, save, sha


def load(path):
    if path.exists():
        return json.loads(path.read_text())
    with gzip.open(path.with_suffix(path.suffix + '.gz'), 'rt') as stream:
        return json.load(stream)


def viewport_key(viewport):
    return 'x'.join(map(str, viewport))


def peak_frames(directory):
    frames = load(directory / 'frames.json')
    by_act = {}
    for act in range(1, 5):
        draw = [f for f in frames if f['act'] == act and f['draw']]
        if not draw:
            continue
        ms = sorted(f['ms'] for f in draw)
        by_act[act] = {'samples': len(draw), 'medianFrameMs': statistics.median(ms),
                       'p95FrameMs': ms[math.ceil(len(ms) * .95) - 1],
                       'drawCallsPeak': max(f['draw']['calls'] for f in draw),
                       'trianglesPeak': max(f['draw']['triangles'] for f in draw),
                       'geometriesPeak': max(f['resources']['geometries'] for f in draw),
                       'texturesPeak': max(f['resources']['textures'] for f in draw)}
    return by_act


def summarize_openings(directory, size, records):
    for name in ACT_NAMES:
        record = records[name]
        path = directory / record['file']
        require(sha(path.read_bytes()) == record['sha256'], f'Unexpected screenshot hash: {path}')
        with Image.open(path) as image:
            require(image.size == tuple(size), f'Unexpected screenshot size: {path}')
        require(not record['state']['lock'] and not record['state']['moved'], f'Incorrect opening state: {name}')
    tree = records['act1-opening']['tree']
    night = records['act2-opening']['pouch']
    return {'tree': {key: tree[key] for key in ('fullRatio', 'centerRatio', 'pass')},
            'night': {key: night[key] for key in ('visibleFraction', 'warmPixels', 'pass')}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--routes', required=True, type=Path)
    parser.add_argument('--matrix', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    comparison = load(args.routes / 'compare.json')
    route_names = [f'390x844-{score}-{iteration}' for score in (24, 40) for iteration in (1, 2)]
    routes = {name: peak_frames(args.routes / name) for name in route_names}
    require(comparison['24']['pass'] and comparison['40']['pass'] and comparison['strictSubset'],
            'Routes failed or did not match')
    require(comparison['sameFortyDomCards'] and comparison['extraPerAct'] == [4, 4, 4, 4],
            'DOM inventory or score delta mismatch')
    baseline_guard = load(args.routes / '390x844-40-1' / 'openings.json')
    near = baseline_guard['act1-opening']['nearTree']
    require(not near['pass'] and near['fullRatio'] > near['limits']['full']
            and near['centerRatio'] > near['limits']['center'], 'Tree negative control missed')
    require(baseline_guard['act2-opening']['pouch']['pass'], 'Normal night guard failed at 390x844')
    matrix = {}
    for size in MATRIX:
        name = viewport_key(size)
        directory = args.matrix / name
        result = load(directory / 'result.json')
        require(result['error'] is None and result['settlement'] == '24 / 40 found', f'Matrix replay failed at {name}')
        records = load(directory / 'openings.json')
        matrix[name] = summarize_openings(directory, size, records)
    save(args.out, {'openingCount': len(matrix) * len(ACT_NAMES), 'matrix': matrix,
                    'nearTree': {key: near[key] for key in ('fullRatio', 'centerRatio', 'pass')},
                    'routeFrameSamples': routes,
                    'performanceScope': 'Interactive software-rendered samples, not the calibrated T1 30-second device rounds'})
    print(f'Verified {len(routes)} routes and {len(matrix) * len(ACT_NAMES)} opening screenshots')


if __name__ == '__main__':
    main()

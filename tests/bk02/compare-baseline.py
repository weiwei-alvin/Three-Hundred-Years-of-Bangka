#!/usr/bin/env python3
"""Compare a BK-01 route replay of the BK-02 entry with the accepted BK-01 baseline on main.

    python3 tests/bk02/compare-baseline.py --routes /tmp/bk02-bk01-routes \
        --reference docs/bangka-3d/bk01/act1-fix/routes --out /tmp/bk02-parity.json

Checks the 24 and 40 point routes (two runs each): ID order, per-act scores and landmarks,
settlement, restart, every landmark anchor, the eight DOM fields of all 40 cards and the
Act 1 opening A4 tree ratios. Moving landmarks (sailboat, sedan chair) are compared within the
run-to-run spread recorded in BK-01's own reference compare.json files. Exit code 1 on any difference.
"""
import argparse
import gzip
import json
import math
from pathlib import Path

# Animated landmarks: BK-01's own reference runs differ by up to 0.042 m (sailboat) and 0.747 m
# (sedan chair) between runs, because the anchor is read while they move.
MOVING = {'act1-sailboat': .05, 'act3-sedan-chair': 1.0}
FERRY = 'act1-ferry'


def load(path):
    if path.exists():
        return json.loads(path.read_text())
    with gzip.open(path.with_suffix(path.suffix + '.gz'), 'rt') as stream:
        return json.load(stream)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--routes', required=True, type=Path)
    parser.add_argument('--reference', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    report, problems = {'runs': {}}, []
    for score in (24, 40):
        reference = load(args.reference / f'390x844-{score}-1' / 'result.json')
        for run in (1, 2):
            name = f'390x844-{score}-{run}'
            actual = load(args.routes / name / 'result.json')
            row = {key: actual[key] == reference[key] for key in ('viewport', 'ids', 'acts', 'settlement', 'restart')}
            row['error'] = actual['error']
            deltas = {}
            for card_id, anchor in reference['landmarkAnchors'].items():
                other = actual['landmarkAnchors'].get(card_id)
                deltas[card_id] = None if other is None else math.dist(anchor, other)
            row['anchorDeltaMax'] = {k: v for k, v in deltas.items() if v is None or v > 0}
            bad = [k for k, v in deltas.items() if v is None or v > MOVING.get(k, 0)]
            row['anchorsWithinTolerance'] = not bad
            row['ferryAnchor'] = actual['landmarkAnchors'].get(FERRY) == reference['landmarkAnchors'].get(FERRY)
            row['otherIds'] = [i for i in actual['ids'] if i != FERRY] == [i for i in reference['ids'] if i != FERRY]
            ok = all(row[k] for k in ('viewport', 'ids', 'acts', 'settlement', 'restart', 'anchorsWithinTolerance', 'ferryAnchor')) and not actual['error']
            row['pass'] = ok
            if not ok:
                problems.append(f'{name}: {row}')
            report['runs'][name] = row
    inventory = {c['id']: c['actual'] for c in load(args.routes / 'observed-inventory.json')['cards']}
    baseline = {c['id']: c['actual'] for c in load(args.reference / 'observed-inventory.json')['cards']}
    differing = sorted(k for k in set(inventory) | set(baseline) if inventory.get(k) != baseline.get(k))
    report['domCards'] = {'count': len(inventory), 'baselineCount': len(baseline), 'differing': differing,
                          'otherThirtyNineEqual': not [k for k in differing if k != FERRY], 'ferryEqual': FERRY not in differing}
    if differing:
        problems.append(f'DOM cards differ: {differing}')
    tree = {}
    for source, directory in (('bk02', args.routes), ('baseline', args.reference)):
        opening = load(directory / '390x844-40-1' / 'openings.json')['act1-opening']['tree']
        tree[source] = {k: opening[k] for k in ('fullRatio', 'centerRatio', 'pass')}
    tree['same'] = tree['bk02'] == tree['baseline']
    report['act1OpeningTree'] = tree
    if not tree['same']:
        problems.append(f'Act 1 opening tree ratios changed: {tree}')
    report['pass'] = not problems
    report['problems'] = problems
    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'pass': report['pass'], 'problems': problems}, ensure_ascii=False))
    raise SystemExit(0 if report['pass'] else 1)


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Run tests/bk01/run.py with the game's Three.js r160 CDN file served from a local copy.

Use this only where the sandbox cannot reach cdn.jsdelivr.net or cdnjs.cloudflare.com.
The local file must be byte-identical to the CDN file recorded in the BK-01 baseline
(SHA-256 below, e.g. `npm pack three@0.160.0` -> package/build/three.min.js). The game,
probe and judgments are untouched: only these two script URLs are answered locally.

    python3 tests/bk01/local-cdn.py --three /path/three.min.js -- --mode matrix --out /tmp/x
"""
import argparse
import hashlib
import runpy
import sys
from pathlib import Path

from playwright.sync_api import Browser

THREE_SHA256 = '170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa'
CDN_URLS = (
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js',
)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--three', required=True, type=Path)
    parser.add_argument('rest', nargs=argparse.REMAINDER)
    args = parser.parse_args()
    body = args.three.read_bytes()
    digest = hashlib.sha256(body).hexdigest()
    if digest != THREE_SHA256:
        raise SystemExit(f'three.min.js SHA-256 {digest} differs from the recorded CDN file')
    original = Browser.new_page

    def new_page(self, *a, **kw):
        page = original(self, *a, **kw)
        for url in CDN_URLS:
            page.route(url, lambda route: route.fulfill(
                status=200, body=body, headers={'Content-Type': 'application/javascript; charset=utf-8',
                                                'Access-Control-Allow-Origin': '*'}))
        return page

    Browser.new_page = new_page
    rest = args.rest[1:] if args.rest[:1] == ['--'] else args.rest
    sys.argv = [str(Path(__file__).with_name('run.py')), *rest]
    runpy.run_path(sys.argv[0], run_name='__main__')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Replay the served Bangka entry with browser inputs and capture BK-01 evidence."""
import argparse
import base64
import functools
import hashlib
import importlib.metadata
import json
import math
import platform
import subprocess
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from PIL import Image
from playwright.sync_api import TimeoutError, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
ACTS = [
    ['sailboat', 'ferry', 'banyan', 'thatched-hut', 'straw-shed', 'fishing-net', 'clay-pot', 'canoe', 'reeds', 'carrying-pole'],
    ['incense-pouch', 'temple', 'stone-lion', 'dragon-pillar', 'incense-burner', 'fortune-sticks', 'lantern', 'herb-stall', 'stage', 'altar-table'],
    ['arcade', 'red-brick', 'shophouse', 'tea-shop', 'rice-sack', 'abacus', 'sedan-chair', 'oil-lamp', 'well', 'signboard'],
    ['red-house', 'market', 'rickshaw', 'bicycle', 'cafe', 'street-lamp', 'postbox', 'stall', 'advertising-tower', 'tram-track'],
]
LANDMARKS = ['The Riverbank河岸渡口', 'The Legend of Lungshan Temple龍山寺傳說',
             'Bopiliao Merchant Street清領剝皮寮', 'The Red House日治西門紅樓']
ACT_NAMES = ['act1-opening', 'act2-opening', 'act2-day', 'act3-opening', 'act4-opening']
PORTRAITS = [(320, 850), (360, 800), (390, 844), (430, 932), (768, 1024)]
MATRIX = [*PORTRAITS, *((h, w) for w, h in PORTRAITS), (1366, 768), (1440, 900)]
CORRECTIONS = {
    'act2-temple': 'Work began in 1738. The main hall was completed in 1740. 龍山寺於 1738 年動工，1740 年正殿落成。',
    'act4-tram-track': 'Imagined scene. Taipei’s 1928 tram proposal was never built. 此處軌道為情境想像，臺北 1928 年市電計畫並未實現。',
}
CARD_DOM = """() => {
  const text = (s) => document.querySelector('#content ' + s).textContent.trim();
  const before = (s, skip) => [...document.querySelector('#content ' + s).childNodes]
    .filter(n => n.nodeName !== skip).map(n => n.textContent).join('').trim();
  return {en: before('h2', 'EM'), pos: text('h2 em'), ja: text('[lang=ja]'), zh: text('[lang=zh-Hant]'),
    def_en: text('p.sep'), def_zh: text('p.sep + p'), display_label: text('.note small'),
    display_note: before('.note', 'SMALL')};
}"""


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def instrument(payload):
    source = payload.decode()
    marker = "travel(1).catch(err=>"
    frame = 'elapsed+=min(dt,.35);walk(min(dt,.08));updateScene(dt);draw();'
    require(source.count(marker) == source.count(frame) == 1, 'Game instrumentation anchors changed')
    probe = Path(__file__).with_name('probe.js').read_text()
    return source.replace(frame, frame + 'bk01Record(now,dt);').replace(marker, probe + '\n' + marker).encode()


class Entry(BaseHTTPRequestHandler):
    def __init__(self, payload, *args, **kwargs):
        self.payload = payload
        super().__init__(*args, **kwargs)

    def do_GET(self):
        if self.path in ('/', '/index.html'):
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(self.payload)))
            self.end_headers()
            self.wfile.write(self.payload)
        else:
            self.send_response(204 if self.path == '/favicon.ico' else 404)
            self.end_headers()

    def log_message(self, *_args):
        pass


def opening(page, number, day=False):
    page.wait_for_function("""([act, day]) => {
      const state = window.bk01?.state();
      return state?.act === act && !state.lock && !state.moved && document.querySelector('#curtain').hidden
        && getComputedStyle(document.querySelector('#mist')).visibility === 'hidden'
        && (act !== 2 || (day ? state.night === 0 : state.night === 1));
    }""", arg=[number, day])


def mask(page, path, kind):
    result = page.evaluate('kind => bk01.mask(kind)', kind)
    path.write_bytes(base64.b64decode(result.pop('png').split(',', 1)[1]))
    image = Image.open(path).convert('L')
    w, h = image.size
    rect = (math.ceil(w * .30), math.ceil(h * .30), math.ceil(w * .70), math.ceil(h * .70))
    center = image.crop(rect)
    full_count, center_count = image.histogram()[255], center.histogram()[255]
    full_ratio, center_ratio = full_count / (w * h), center_count / (center.width * center.height)
    return {**result, 'mask': path.name, 'size': [w, h], 'whitePixels': full_count,
            'centerRect': rect, 'centerWhitePixels': center_count, 'fullRatio': full_ratio,
            'centerRatio': center_ratio, 'pass': full_ratio <= result['limits']['full']
            and center_ratio <= result['limits']['center']}


def capture(page, output, label, records, extra=False):
    state = page.evaluate('bk01.state()')
    path = output / f'{label}.png'
    page.screenshot(path=path, scale='css')
    after = page.evaluate('bk01.state()')
    require((state['act'], state['night']) == (after['act'], after['night']), f'Opening changed during screenshot: {label}')
    records[label] = {'file': path.name, 'sha256': sha(path.read_bytes()), 'state': state}
    if label == 'act1-opening':
        records[label]['tree'] = mask(page, output / 'tree-normal.png', 'normal')
        if extra:
            records[label]['nearTree'] = mask(page, output / 'tree-near.png', 'near')
    if label == 'act2-opening':
        all_pouch = mask(page, output / 'night-pouch-silhouette.png', 'normal')
        visible = mask(page, output / 'night-pouch-visible.png', 'visible')
        fraction = visible['whitePixels'] / max(1, all_pouch['whitePixels'])
        with Image.open(path).convert('RGB') as image, Image.open(output / visible['mask']).convert('L') as shape:
            warm = sum(1 for (r, g, b), pixel in zip(image.get_flattened_data(), shape.get_flattened_data())
                       if pixel == 255 and r >= 96 and r >= g * 1.15 and g >= b * 1.10)
        records[label]['pouch'] = {'silhouette': all_pouch, 'visible': visible, 'visibleFraction': fraction,
                                  'warmPixels': warm, 'pass': fraction >= .5 and warm > 0}
    save(output / 'openings.json', records)


def locate(page, id_, events):
    page.locator('#book').click()
    row = page.locator(f'.row[data-id="{id_}"]')
    require('Locate' in row.inner_text(), f'{id_} does not expose Locate')
    row.click()
    hint = page.locator('#focusHint').inner_text()
    page.wait_for_function('bk01.readyToPoint()')
    events.append({'action': 'Locate', 'id': id_, 'hint': hint})


def steer(page, dx, dz, look, seconds):
    forward = -(math.sin(look) * dx + math.cos(look) * dz)
    right = math.cos(look) * dx - math.sin(look) * dz
    keys = []
    if abs(forward) >= abs(right) * .414:
        keys.append('w' if forward > 0 else 's')
    if abs(right) >= abs(forward) * .414:
        keys.append('d' if right > 0 else 'a')
    for key in keys:
        page.keyboard.down(key)
    page.wait_for_timeout(int(seconds * 1000))
    for key in keys:
        page.keyboard.up(key)
    return keys


def find_point(page, id_, events):
    # Most anchors are immediately reachable by pointing after Locate. If occluded,
    # take a small, bounded walk and ask Locate again from the new viewpoint.
    for dx, dz in [(0, 0), (1, 0), (-2, 0), (1, 2), (0, -3), (3, 0), (-6, 0), (3, 4)]:
        target = page.evaluate('id => bk01.target(id)', id_)
        if dx or dz:
            keys = steer(page, dx, dz, target['look'], min(2, math.hypot(dx, dz) / 2))
            events.append({'action': 'walk', 'keys': keys, 'from': target['camera'], 'id': id_})
            locate(page, id_, events)
        page.wait_for_timeout(100)
        target = page.evaluate('id => bk01.target(id)', id_)
        events.append({'action': 'aim', 'id': id_, **target})
        if target['hit']:
            return target['hit']
    raise RuntimeError(f'No legal pointer coordinate for {id_}')


def inspect_card(page, expected):
    actual = page.evaluate(CARD_DOM)
    source = expected['source']
    correction = CORRECTIONS.get(source['id'])
    label = ('HISTORICAL CONTEXT · 史實補充' if correction else 'LEGEND · 傳說'
             if source['note'].startswith('LEGEND') else 'FIELD NOTE · 艋舺小記')
    truth = {name: source[name] for name in ('en', 'pos', 'ja', 'zh', 'def_en', 'def_zh')}
    truth.update(display_label=label, display_note=correction or source['note'])
    return {**expected, 'actual': actual, 'expected': truth, 'pass': actual == truth}


def replay(browser, url, output, viewport, score, source_hash, extra=False, matrix=False):
    output.mkdir(parents=True, exist_ok=False)
    w, h = viewport
    page = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1, locale='zh-TW')
    page.set_default_timeout(20000)
    network, console, events, cards, openings, summaries = [], [], [], [], {}, []
    result = {'viewport': viewport, 'score': score, 'mode': 'matrix' if matrix else 'route',
              'ids': [], 'acts': summaries, 'landmarkAnchors': {}, 'settlement': None, 'error': None}
    page.on('console', lambda message: console.append({'type': message.type, 'text': message.text, 'location': message.location}))
    page.on('pageerror', lambda error: console.append({'type': 'pageerror', 'text': str(error)}))
    page.on('requestfailed', lambda req: network.append({'url': req.url, 'failure': req.failure}))
    page.on('requestfinished', lambda req: network.append({'url': req.url, 'type': req.resource_type,
            'status': req.response().status, 'sizes': req.sizes(), 'timing': req.timing}))
    try:
        response = page.goto(url, wait_until='domcontentloaded')
        require(sha(response.body()) == source_hash, 'Unexpected instrumented entry response')
        opening(page, 1)
        data = page.evaluate('bk01.source()')
        expected_ids = {f'act{a}-{name}' for a, names in enumerate(ACTS, 1) for name in names}
        require(len(data['cards']) == 40 and {card['id'] for card in data['cards']} == expected_ids,
                'Source IDs differ from the reviewed ID set')
        require(data['corrections'] == CORRECTIONS, 'Source historical overrides changed')
        sources = {card['id']: card for card in data['cards']}
        result['browser'] = page.evaluate("({ ua: navigator.userAgent, dpr: devicePixelRatio, rev: THREE.REVISION, gpu: bk01.gpu() })")
        for a, names in enumerate(ACTS, 1):
            opening(page, a)
            if matrix or extra:
                capture(page, output, f'act{a}-opening', openings, extra)
            if a == 2:
                opening(page, 2, day=True)
                if matrix or extra:
                    capture(page, output, 'act2-day', openings)
            landmark = page.locator('#eraName').text_content().strip()
            require(landmark == LANDMARKS[a - 1], f'Unexpected landmark {landmark}')
            summary = {'act': a, 'landmark': landmark, 'scores': []}
            summaries.append(summary)
            for number, name in enumerate(names[:score // 4], 1):
                id_ = f'act{a}-{name}'
                locate(page, id_, events)
                x, y = find_point(page, id_, events)
                result['landmarkAnchors'][id_] = events[-1]['anchor']
                for attempt in range(1, 4):
                    page.mouse.click(x, y)
                    events.append({'action': 'pointer click', 'id': id_, 'x': x, 'y': y, 'attempt': attempt})
                    try:
                        page.locator('#continue').wait_for(state='visible', timeout=2500)
                        break
                    except TimeoutError:
                        events.append({'action': 'pointer miss', 'id': id_, 'x': x, 'y': y})
                        if attempt == 3:
                            raise
                        locate(page, id_, events)
                        x, y = find_point(page, id_, events)
                observed = inspect_card(page, {'id': id_, 'source': sources[id_]})
                cards.append(observed)
                require(observed['pass'], f'Incorrect DOM card for {id_}: {observed["actual"]}')
                result['ids'].append(id_)
                value = page.locator('#score').text_content()
                summary['scores'].append(value)
                require(value == f'{number}/10', f'{id_}: unexpected score {value}')
                require(page.locator('#next').is_visible() == (number >= 6), f'{id_}: incorrect progress gate')
                page.locator('#continue').click()
                if number == 1 and not matrix:
                    page.locator('#book').click()
                    page.locator(f'.row[data-id="{id_}"]').click()
                    reviewed = inspect_card(page, {'id': id_, 'source': sources[id_]})
                    require(reviewed['pass'] and page.locator('#score').text_content() == value,
                            f'{id_}: review changed card or count')
                    events.append({'action': 'review', 'id': id_, 'actual': reviewed['actual'], 'score': value})
                    page.locator('.close').click()
            print(f'{output.name}: Act {a}, {len(result["ids"])} IDs', flush=True)
            if a < 4 or score == 24:
                page.locator('#next').click()
                events.append({'action': 'Next Era' if a < 4 else 'Finish journey', 'act': a})
        page.locator('#restart').wait_for(state='visible')
        result['settlement'] = page.locator('#curtain p').inner_text()
        require(result['settlement'] == f'{score} / 40 found', 'Unexpected settlement')
        require(not any(entry['type'] == 'pageerror' for entry in console), 'Uncaught page error')
        page.screenshot(path=output / 'settlement.png')
        if not matrix:
            page.locator('#review').click()
            for a in range(1, 5):
                page.locator(f'[data-tab="{a}"]').click()
                rows = page.locator('.row[data-id]:enabled')
                require(rows.count() == score // 4, f'Act {a}: settlement journal count')
                for id_ in rows.evaluate_all('rows => rows.map(row => row.dataset.id)'):
                    page.locator(f'.row[data-id="{id_}"]').click()
                    reviewed = inspect_card(page, {'id': id_, 'source': sources[id_]})
                    events.append({'action': 'settlement review', **reviewed})
                    require(reviewed['pass'], f'Settlement review DOM differs for {id_}')
                    page.locator('#continue').click()
            page.locator('.close').click()
            page.locator('#restart').click()
            opening(page, 1)
            result['restart'] = page.locator('#score').text_content()
            require(result['restart'] == '0/10', 'Restart did not clear the score')
            events.append({'action': 'Restart', 'score': result['restart']})
    except Exception as error:
        result['error'] = str(error)
        print(f'{output.name}: {error}', flush=True)
        try:
            page.screenshot(path=output / 'failure.png', timeout=5000)
        except Exception as screenshot_error:
            result['failureScreenshotError'] = str(screenshot_error)
    finally:
        try:
            save(output / 'frames.json', page.evaluate('window.bk01?.frames() ?? []'))
            timing = page.evaluate("performance.getEntriesByType('resource').map(r => r.toJSON())")
        except Exception as error:
            timing = {'error': str(error)}
        save(output / 'network.json', {'requests': network, 'resourceTiming': timing})
        save(output / 'console.json', console)
        save(output / 'events.json', events)
        save(output / 'result.json', result)
        save(output / 'cards.json', cards)
        save(output / 'openings.json', openings)
        page.close()
    print(f'{output.name}: {len(result["ids"])} IDs, {result["settlement"]}, {len(openings)} openings', flush=True)
    return result


def compare(output, results):
    def pair(score):
        a, b = [r for r in results if r['score'] == score]
        keys = ('viewport', 'ids', 'acts', 'settlement', 'restart')
        anchors1, anchors2 = a['landmarkAnchors'], b['landmarkAnchors']
        deltas = {id_: math.dist(anchors1[id_], anchors2[id_]) for id_ in sorted(anchors1.keys() & anchors2.keys())}
        static_deltas = {id_: delta for id_, delta in deltas.items() if id_ not in ('act1-sailboat', 'act3-sedan-chair')}
        same = {key: a.get(key) == b.get(key) for key in keys}
        return {'run1': a['error'], 'run2': b['error'], 'same': same, 'landmarkAnchorDeltasMeters': deltas,
                'staticAnchorsExactlyEqual': all(delta == 0 for delta in static_deltas.values()),
                'pass': not a['error'] and not b['error'] and all(same.values())
                and len(deltas) == score and all(delta == 0 for delta in static_deltas.values())}

    short = set(results[0]['ids'])
    long = set(results[2]['ids'])
    data = {'24': pair(24), '40': pair(40), 'strictSubset': short < long,
            'extra': sorted(long - short), 'extraPerAct': [sum(x.startswith(f'act{a}-') for x in long - short)
                                                           for a in range(1, 5)]}
    cards = [json.loads((output / f'390x844-40-{n}' / 'cards.json').read_text()) for n in (1, 2)]
    data['sameFortyDomCards'] = len(cards[0]) == len(cards[1]) == 40 and cards[0] == cards[1]
    save(output / 'compare.json', data)
    save(output / 'observed-inventory.json', {'cards': cards[0], 'displayOverrides': CORRECTIONS})
    return data['24']['pass'] and data['40']['pass'] and data['strictSubset'] and data['sameFortyDomCards'] and data['extraPerAct'] == [4] * 4


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, type=Path, help='new evidence directory')
    parser.add_argument('--chromium', default='/usr/bin/chromium')
    parser.add_argument('--mode', choices=['routes', 'matrix', 'all', 'single'], default='all')
    parser.add_argument('--size', default='390x844', help='single-run WIDTHxHEIGHT')
    parser.add_argument('--score', type=int, choices=[24, 40], default=40)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    payload = (ROOT / 'index.html').read_bytes()
    modified = instrument(payload)
    with ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Entry, modified)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        flags = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
        with pw.chromium.launch(executable_path=args.chromium, headless=True, args=flags) as browser:
            environment = {'capturedUtc': datetime.now(timezone.utc).isoformat(), 'platform': platform.platform(),
                           'python': platform.python_version(), 'playwright': importlib.metadata.version('playwright'),
                           'pillow': importlib.metadata.version('Pillow'), 'browser': browser.version, 'flags': flags,
                           'sourceCommit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
                           'indexSha256': sha(payload), 'servedIndexSha256': sha(modified), 'url': url, 'simulation': True}
            save(args.out / 'environment.json', environment)
            run = functools.partial(replay, browser, url, source_hash=sha(modified))
            ok = True
            if args.mode in ('routes', 'all'):
                results = [run(args.out / f'390x844-{score}-{round_}', (390, 844), score,
                               extra=(score, round_) == (40, 1)) for score in (24, 40) for round_ in (1, 2)]
                ok = compare(args.out, results)
            if args.mode in ('matrix', 'all'):
                results = [run(args.out / f'{w}x{h}', (w, h), 24, matrix=True) for w, h in MATRIX]
                matrix = {f'{w}x{h}': json.loads((args.out / f'{w}x{h}' / 'openings.json').read_text()) for w, h in MATRIX}
                save(args.out / 'matrix.json', matrix)
                ok = ok and all(not r['error'] for r in results) and all(set(x) == set(ACT_NAMES) for x in matrix.values())
            if args.mode == 'single':
                viewport = tuple(map(int, args.size.split('x')))
                ok = not run(args.out / args.size, viewport, args.score, extra=True)['error']
        server.shutdown()
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main())

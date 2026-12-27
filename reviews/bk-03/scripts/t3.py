import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from adv import *
TINY='c414cd0e204de974f73753c7e28d7638e7b3691bb8b1a2bab6b25bb7fed7ce77'
OKTEX=lambda sha,idx=0:{"id":"t","glb_image_index":idx,"sha256":sha,"rights_verified":True,"author":"Three-Hundred-Years-of-Bangka Project Contributors","license_id":"CC0-1.0","license_url":"https://creativecommons.org/publicdomain/zero/1.0/","commercial_use":True,"from_unlicensed_photo":False}
V=[
 ('NC only in license_url', {"rights":{"license_url":"https://creativecommons.org/licenses/by-nc/4.0/"}}, False),
 ('author "Unknown Artist"', {"rights":{"author":"Unknown Artist"}}, False),
 ('author "?"', {"rights":{"author":"?"}}, False),
 ('author "Anonymous Studio"', {"rights":{"author":"Anonymous Studio"}}, False),
 ('author "---"', {"rights":{"author":"---"}}, False),
 ('texture count-match swap (no sha)', {"textures":[OKTEX(None)],"delivery":{"inject_undeclared_image":True}}, False),
 ('texture declared sha, wrong value', {"textures":[OKTEX('0'*64)],"delivery":{"embed_test_image":True}}, False),
 ('texture declared but not embedded', {"textures":[OKTEX(TINY)]}, False),
 ('texture sha ok but wrong index', {"textures":[OKTEX(TINY,1)],"delivery":{"embed_test_image":True}}, False),
 ('texture sha ok, url by-nc', {"textures":[dict(OKTEX(TINY),license_url="https://creativecommons.org/licenses/by-nc/4.0/")],"delivery":{"embed_test_image":True}}, False),
 ('anachronism era [null,null]+disclosed', {"historical":{"depicted_era_range":[None,None],"cross_period":True,"cross_period_disclosed":True,"cross_period_comparison_note":"x","disclosed_before_interaction":True}}, False),
 ('anachronism era reversed [1735,1700]', {"historical":{"depicted_era_range":[1735,1700]}}, False),
 ('license url with query', {"rights":{"license_url":"https://creativecommons.org/licenses/by/4.0/?x=1"}}, False),
 ('cross-period disclosed (should PASS)', {"historical":{"depicted_era_range":[1626,1642],"cross_period":True,"cross_period_disclosed":True,"cross_period_comparison_note":"對照說明","disclosed_before_interaction":True}}, True),
 ('embedded texture match (should PASS)', {"textures":[OKTEX(TINY)],"delivery":{"embed_test_image":True}}, True),
]
S='act1-prop-clay_pot-v1-lod0'; B='act1-prop-clay_pot_ccby_test-v1-lod0'
print('## 正式模式，自製陶罐為底')
for n,p,_ in V: run('[formal S] '+n, neg(S,p))
print('## 測試演練模式（--allow-test-assets），CC BY 測試件為底；CC 授權連結變體才有意義')
for n,p,_ in V: run('[test B] '+n, neg(B,p), extra=['--allow-test-assets'])
print('## --clean')
run('[formal S] neg paid WITH --clean', neg(S,{"cost":{"acquisition_cost_twd":350}}), clean=True)
run('[test B] neg paid WITH --clean', neg(B,{"cost":{"acquisition_cost_twd":350}}), clean=True, extra=['--allow-test-assets'])
run('[formal S] qualified WITH --clean (should PASS)', json.load(open(WT+'/pipeline/inputs/scenarios/qualified-selfmade.json')), clean=True)
print('## test_only 與 repo 內正例')
run('test_only formal release', json.load(open(WT+'/pipeline/inputs/scenarios/substitute-ccby-test.json')))
run('test_only with --allow-test-assets', json.load(open(WT+'/pipeline/inputs/scenarios/substitute-ccby-test.json')), extra=['--allow-test-assets'])
for f in ['qualified-cross-period-disclosed','qualified-embedded-texture-match','qualified-selfmade','substitute-procedural']:
    run(f, json.load(open(WT+f'/pipeline/inputs/scenarios/{f}.json')))

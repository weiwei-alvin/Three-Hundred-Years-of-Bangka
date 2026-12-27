import json, subprocess, shutil, hashlib, os, sys, tempfile
WT=__import__("os").environ.get("BK03_WT","/tmp/bk03/wt")  # 指向 PR 分支的 checkout
PIPE=WT+'/pipeline/bk03-pipeline.mjs'
SRC_REL=WT+'/pipeline/release'
def digest(d):
    h=hashlib.sha256()
    if not os.path.isdir(d): return 'MISSING'
    for root,_,files in sorted(os.walk(d)):
        for f in sorted(files):
            p=os.path.join(root,f); h.update(p[len(d):].encode()); h.update(open(p,'rb').read())
    return h.hexdigest()[:12]
def run(name, scen, clean=False, extra=()):
    tmp=tempfile.mkdtemp(prefix='adv-',dir='/tmp/bk03/adv')
    rel=os.path.join(tmp,'release'); shutil.copytree(SRC_REL,rel)
    sp=os.path.join(tmp,'s.json'); json.dump(scen,open(sp,'w'),ensure_ascii=False)
    before=digest(rel+'/current'); hist_before=sorted(os.listdir(rel+'/history'))
    args=['node',PIPE,'--input',sp,'--release-dir',rel,'--report-out',tmp+'/r.json']+(['--clean'] if clean else [])+list(extra)
    p=subprocess.run(args,capture_output=True,text=True)
    after=digest(rel+'/current'); hist_after=sorted(os.listdir(rel+'/history')) if os.path.isdir(rel+'/history') else 'MISSING'
    codes=[]
    try:
        r=json.load(open(tmp+'/r.json')); codes=r.get('unique_error_codes',[]); st=r['status']
    except Exception: st='noreport'
    checks=None
    try: checks=len(r.get('checks_passed') or [])
    except Exception: pass
    prev='same' if before==after else f'CHANGED {before}->{after}'
    print(f"{name:42s} exit={p.returncode} status={st} codes={codes} current={prev} history={'same' if hist_before==hist_after else hist_after} checks_passed={checks}")
    if p.returncode==0 and os.path.exists(rel+'/current/attribution-preview.html'):
        return open(rel+'/current/attribution-preview.html',encoding='utf-8').read()
def neg(base, patch, cand=True):
    return {"scenario_id":"adv","title":"adv","base_asset_id":base,"patch":patch,"tracked_candidates":["act1-prop-clay_pot_ext_tanitxr-v1-raw"] if cand else []}

import json
D = json.load(open('r5/drafts.json'))
m26 = json.load(open('trades/teams_meta_2026.json'))
AB = {int(k): v['abbrev'] for k, v in m26.items()}
b = json.load(open('trades/box_2026_10.json'))
now = {}
for m in b['schedule']:
    if m.get('matchupPeriodId') != 10: continue
    for side in ('home', 'away'):
        s = m.get(side)
        if not s: continue
        for e in (s.get('rosterForCurrentScoringPeriod') or {}).get('entries', []):
            now[e['playerId']] = s['teamId']
def short(n):
    if n.endswith('D/ST'): return n
    p = n.split(' ')
    return p[0][0] + '. ' + ' '.join(p[1:])
def last(n):
    p = n.split(' ')
    if p[-1] in ('Jr.', 'II', 'III', 'Sr.'): return p[-2]
    return p[-1]
out = {}
need = {}
for t in range(1, 11):
    picks = D['2026'][str(t)]
    top = []
    for x in picks[:5]:
        w = now.get(x['pid'])
        top.append({'pid': x['pid'], 'name': x['name'], 'last': last(x['name']), 'pos': x['pos'], 'rd': x['rd'], 'now': AB.get(w, 'FA') if w else 'FA', 'nowId': w or 0, 'kept': w == t})
        need[x['pid']] = x['name']
    kept = [x for x in picks if now.get(x['pid']) == t]
    rep = []
    if t != 4:
        r25 = {x['pid']: x['rd'] for x in D['2025'][str(t)]}
        rep = [{'pid': x['pid'], 'name': x['name'], 'last': last(x['name']), 'r25': r25[x['pid']], 'r26': x['rd']} for x in picks if x['pid'] in r25]
    out[t] = {'top': top, 'kept': len(kept), 'keptNames': [x['name'] for x in kept], 'n': len(picks), 'rep': rep,
              'p26': [x['pos'] for x in picks], 'p25': [x['pos'] for x in D['2025'][str(t)]] if t != 4 else []}
for t in (5, 10):
    for x in out[t]['rep']: need[x['pid']] = x['name']
    print(AB[t], 'kept:', out[t]['keptNames'])
    print(' 2025 top3:', [(x['name'], x['pos']) for x in D['2025'][str(t)][:3]])
    print(' rep:', [(x['name'], x['r25'], x['r26']) for x in out[t]['rep']])
for t in range(1, 11):
    print(AB[t], [(x['last'], x['now']) for x in out[t]['top']], 'kept', out[t]['kept'], 'rep', len(out[t]['rep']))
json.dump(out, open('r5/draft_view.json', 'w'))
json.dump(need, open('r5/need_heads.json', 'w'), indent=0)
print(len(need), 'players needing headshots')

import json, glob, collections
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
names = {}
def walk(o):
    if isinstance(o, dict):
        if 'fullName' in o and 'id' in o and 'defaultPositionId' in o:
            names[o['id']] = (o['fullName'], POS.get(o['defaultPositionId'], '?'), o.get('proTeamId'))
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
for f in glob.glob('trades/box_*.json') + glob.glob('week10/raw_*.json') + glob.glob('trades/raw_tx_*.json'):
    walk(json.load(open(f)))
print('names', len(names))
out = {}
for s in (2025, 2026):
    d = json.load(open(f'trades/draft_{s}.json'))
    picks = d['draftDetail']['picks']
    miss = [p['playerId'] for p in picks if p['playerId'] not in names]
    print(s, 'picks', len(picks), 'missing names', len(miss), 'keepers', sum(p['keeper'] for p in picks), 'rounds', max(p['roundId'] for p in picks))
    out[s] = collections.defaultdict(list)
    for p in sorted(picks, key=lambda p: p['overallPickNumber']):
        n = names.get(p['playerId'], (str(p['playerId']), '?', None))
        out[s][p['teamId']].append(dict(pid=p['playerId'], name=n[0], pos=n[1], rd=p['roundId'], ov=p['overallPickNumber'], kept=p['keeper']))
json.dump({s: {t: v for t, v in out[s].items()} for s in out}, open('r5/drafts.json', 'w'), indent=1)
# repeats
for t in range(1, 11):
    a = {x['pid'] for x in out[2025].get(t, [])}
    b = out[2026].get(t, [])
    rep = [x for x in b if x['pid'] in a] if t != 4 else []
    print(t, 'top3 2026:', [(x['name'], x['pos'], x['rd']) for x in b[:3]], '| repeats', len(rep), [(x['name'], x['rd']) for x in rep])

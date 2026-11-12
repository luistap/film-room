# Round 8 data: every trade, offer and game between LT (1) and HUZI (5), from the stored ESPN files.
# Prints only aggregates and player names; never league identifiers.
import json, os, sys
from collections import defaultdict, Counter
S = sys.argv[1]
T = lambda *p: os.path.join(S, 'trades', *p)
A, B = 1, 5
LAST = {2025: 17, 2026: 9}
R = json.load(open(T('trades_rebuilt.json')))
X = json.load(open(T('trades.json')))

# rosters per season/week: (team, pid) -> (slot, actual)
ros = {}
pname = {}
h2h = []
for season, last in LAST.items():
    for wk in range(1, last + 1):
        d = json.load(open(T(f'box_{season}_{wk:02d}.json')))
        for s in d['schedule']:
            hh, aa = s.get('home') or {}, s.get('away') or {}
            if s.get('matchupPeriodId') == wk and {hh.get('teamId'), aa.get('teamId')} == {1, 5}:
                me, them = (hh, aa) if hh['teamId'] == 1 else (aa, hh)
                h2h.append({'season': season, 'week': wk, 'lt': me.get('totalPoints'), 'huzi': them.get('totalPoints')})
            for side in ('home', 'away'):
                t = s.get(side) or {}
                r = t.get('rosterForCurrentScoringPeriod')
                if not r: continue
                for e in r['entries']:
                    p = e['playerPoolEntry']['player']
                    pname[p['id']] = p.get('fullName')
                    act = 0.0
                    for x in p.get('stats', []):
                        if x.get('scoringPeriodId') == wk and x.get('statSourceId') == 0 and x.get('statSplitTypeId') == 1:
                            act = x.get('appliedTotal') or 0.0
                    ros[(season, wk, t['teamId'], p['id'])] = (e['lineupSlotId'], act)

def since(season, wk, team, pid):
    pts, starts, weeks_on = 0.0, 0, 0
    for w in range(wk, LAST[season] + 1):
        v = ros.get((season, w, team, pid))
        if v is None: continue
        weeks_on += 1
        if v[0] not in (20, 21):
            pts += v[1]; starts += 1
    return round(pts, 1), starts, weeks_on

def short(n):
    parts = n.replace(' Jr.', '').replace(' III', '').replace(' II', '').split()
    return parts[0][0] + '. ' + ' '.join(parts[1:]) if len(parts) > 1 else n

pair = []
for t in R:
    if set(t['teams']) != {A, B}: continue
    sides = {A: [], B: []}
    for m in t['moves']:
        pts, st, on = since(t['season'], t['week'], m['to'], m['player'])
        sides[m['to']].append({'name': m['name'], 'pos': m['pos'], 'pid': m['player'], 'pts': pts, 'starts': st, 'weeksOn': on})
    pair.append({'season': t['season'], 'week': t['week'], 'toLT': sides[A], 'toHUZI': sides[B],
                 'ptsLT': round(sum(x['pts'] for x in sides[A]), 1), 'ptsHUZI': round(sum(x['pts'] for x in sides[B]), 1)})

# canceled offers between the two (offers involving Luis only)
names = pname
offers = defaultdict(Counter); latest = {}
for x in X:
    teams = set()
    for it in x.get('items') or []: teams |= {it['from'], it['to']}
    if teams != {A, B}: continue
    offers[x['season']][x['period']] += 1
    k = x['season']
    if k not in latest or (x['proposed'] or 0) > latest[k]['_t']:
        latest[k] = {'_t': x['proposed'] or 0, 'period': x['period'], 'status': x['status'], 'type': x['type'],
                     'toLT': [names.get(i['player'], i['player']) for i in x['items'] if i['to'] == A and i['type'] == 'TRADE'],
                     'toHUZI': [names.get(i['player'], i['player']) for i in x['items'] if i['to'] == B and i['type'] == 'TRADE']}
for v in latest.values(): v.pop('_t')

# 2025 map data in the live board's format [week, a, b, toA, toB]
t25 = []
for t in R:
    if t['season'] != 2025: continue
    a, b = sorted(t['teams'])
    t25.append([t['week'], a, b, [short(m['name']) for m in t['moves'] if m['to'] == a], [short(m['name']) for m in t['moves'] if m['to'] == b]])

out = {'pair': pair, 'h2h': h2h, 'offers': {s: dict(sorted(c.items())) for s, c in offers.items()}, 'latestOffer': latest, 't25': t25}
json.dump(out, open(os.path.join(S, 'r8', 'pair.json'), 'w'), indent=1)
for p in pair:
    print(p['season'], 'wk', p['week'], 'LT got', [(x['name'], x['pts'], x['starts']) for x in p['toLT']], '| HUZI got', [(x['name'], x['pts'], x['starts']) for x in p['toHUZI']], '|', p['ptsLT'], 'vs', p['ptsHUZI'])
print('h2h', h2h)
print('offers', {s: dict(c) for s, c in offers.items()}, {s: sum(c.values()) for s, c in offers.items()})
print('latest', latest)
print('2025 trades', len(t25))

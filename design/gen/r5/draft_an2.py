import json
m25 = json.load(open('trades/teams_meta_2025.json')); m26 = json.load(open('trades/teams_meta_2026.json'))
for t in map(str, range(1, 11)):
    print(t, m25[t]['abbrev'], m26[t]['abbrev'], 'same owner' if m25[t]['owner'] == m26[t]['owner'] else 'DIFFERENT')
D = json.load(open('r5/drafts.json'))
b = json.load(open('trades/box_2026_10.json'))
now = {}
for m in b['schedule']:
    if m.get('matchupPeriodId') != 10: continue
    for side in ('home', 'away'):
        s = m.get(side)
        if not s: continue
        for e in (s.get('rosterForCurrentScoringPeriod') or {}).get('entries', []):
            now[e['playerId']] = s['teamId']
print('rostered now', len(now))
for t in ('5', '10', '1', '2', '7'):
    print('==', m26[t]['abbrev'])
    for s in ('2025', '2026'):
        if t == '4' and s == '2025': continue
        picks = D[s].get(t, [])
        print(s, ' '.join(f"{x['rd']}:{x['pos']}" for x in picks))
        if s == '2026':
            for x in picks[:6]:
                print('   ', x['rd'], x['name'], x['pos'], 'now:', m26.get(str(now.get(x['pid'])), {}).get('abbrev', 'FA/dropped'))
# league-wide: kept own top-3 picks
for t in map(str, range(1, 11)):
    picks = D['2026'][t][:3]
    kept = sum(1 for x in picks if now.get(x['pid']) == int(t))
    allk = sum(1 for x in D['2026'][t] if now.get(x['pid']) == int(t))
    print(m26[t]['abbrev'], 'top3 kept', kept, '| all drafted still on roster', allk, '/17')

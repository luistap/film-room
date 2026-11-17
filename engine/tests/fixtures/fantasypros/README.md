# FantasyPros fixtures

- `ppr-wr_2022_w5_trimmed.html` is trimmed from the real past weekly page
  `/nfl/rankings/ppr-wr.php?year=2022&week=5`, fetched 2026-11-17 21:34Z. Only
  the page's `ecrData` object is kept, with its top-level fields and the first
  three players; everything else on the page (scripts, markup, the expert
  list) is dropped, and `count` is set to 3. The stamp is the real one
  (`last_updated_ts` 1665334785, Sun Oct 9 2022 12:59:45 PM ET). Team and
  opponent fields are FantasyPros' current ones, not 2022's (Kupp on SEA).

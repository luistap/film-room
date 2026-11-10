import gzip

import pytest

from filmroom.store import ChecksumError, RawStore


def test_roundtrip_and_dedup(store: RawStore):
    a = store.put(b'{"x": 1}', kind="k", url="u", status=200, meta={"n": 1})
    b = store.put(b'{"x": 1}', kind="k", url="u", status=200, meta={"n": 2})
    assert a.sha256 == b.sha256
    assert len(list(store.blobs.rglob("*.json.gz"))) == 1
    recs = list(store.records("k"))
    assert [r.meta["n"] for r in recs] == [1, 2]
    assert store.read_json(recs[0]) == {"x": 1}


def test_ok_only_and_kind_filter(store: RawStore):
    store.put(b"{}", kind="a", url="u", status=200)
    store.put(b'{"message": "nope"}', kind="a", url="u", status=401)
    store.put(b"{}", kind="b", url="u", status=200)
    assert len(list(store.records("a"))) == 2
    assert len(list(store.records("a", ok_only=True))) == 1


def test_tampered_blob_is_detected(store: RawStore):
    rec = store.put(b'{"x": 1}', kind="k", url="u", status=200)
    path = next(store.blobs.rglob("*.json.gz"))
    path.write_bytes(gzip.compress(b'{"x": 2}'))
    with pytest.raises(ChecksumError):
        store.read(rec)


def test_empty_body_has_no_blob(store: RawStore):
    rec = store.put(b"", kind="k", url="u", status=500)
    assert rec.sha256 is None
    assert store.read(rec) == b""

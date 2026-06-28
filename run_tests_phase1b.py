"""
Phase 1B test suite — Supabase Auth + conversation ownership
Tests:
  - userId-namespaced history keys in Redis
  - userId forwarding from route.ts via x-user-id header
  - Guest (no userId) still works
  - User A cannot read User B's history
  - Next.js upgrade: middleware still works
"""
import sys, json, asyncio, inspect, re, urllib.request, urllib.error

sys.path.insert(0, r"F:\Islamic_QA\islamic_qa_api")

results = []

def ok(label, detail=""):
    results.append(("PASS", label, detail))

def fail(label, detail=""):
    results.append(("FAIL", label, detail))

def req(url, body=None, extra_headers=None, timeout=55):
    from config import settings
    KEY = settings.INTERNAL_API_KEY or ""
    headers = {"Content-Type": "application/json", "x-internal-key": KEY}
    if extra_headers:
        headers.update(extra_headers)
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers["Content-Length"] = str(len(data))
    try:
        r = urllib.request.Request(url, data=data, method="POST" if data else "GET", headers=headers)
        resp = urllib.request.urlopen(r, timeout=timeout)
        return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {}
    except Exception as ex:
        return 0, {"error": str(ex)}

P = "http://localhost:8000"
N = "http://localhost:3000"

# ═══════════════════════════════════════════════════════════════════════════════
# PART A — Code inspection (static)
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── A: Static code checks ──")

# A1: _history_key() uses userId namespace
try:
    from llm.cache import _history_key
    guest = _history_key("conv-123", None)
    authed = _history_key("conv-123", "user-abc")
    assert guest == "history:conv-123", f"guest key wrong: {guest}"
    assert authed == "history:user-abc:conv-123", f"authed key wrong: {authed}"
    ok("[A1] _history_key namespaces by userId", f"guest={guest} | auth={authed}")
except AssertionError as e:
    fail("[A1] _history_key namespaces by userId", str(e))
except Exception as e:
    fail("[A1] _history_key namespaces by userId", str(e))

# A2: get_history accepts user_id param
try:
    from llm import cache as cache_mod
    sig = inspect.signature(cache_mod.get_history)
    assert "user_id" in sig.parameters, "user_id param missing"
    ok("[A2] get_history() accepts user_id param", str(sig))
except AssertionError as e:
    fail("[A2] get_history() accepts user_id param", str(e))
except Exception as e:
    fail("[A2] get_history() accepts user_id param", str(e))

# A3: append_history accepts user_id param
try:
    from llm import cache as cache_mod
    sig = inspect.signature(cache_mod.append_history)
    assert "user_id" in sig.parameters, "user_id param missing"
    ok("[A3] append_history() accepts user_id param", str(sig))
except AssertionError as e:
    fail("[A3] append_history() accepts user_id param", str(e))
except Exception as e:
    fail("[A3] append_history() accepts user_id param", str(e))

# A4: orchestrator.run() accepts user_id
try:
    from agents import orchestrator as orch_mod
    sig = inspect.signature(orch_mod.run)
    assert "user_id" in sig.parameters, "user_id param missing from run()"
    ok("[A4] orchestrator.run() accepts user_id", str(sig))
except AssertionError as e:
    fail("[A4] orchestrator.run() accepts user_id", str(e))
except Exception as e:
    fail("[A4] orchestrator.run() accepts user_id", str(e))

# A5: _user_id() helper in ask.py
try:
    from routers import ask as ask_mod
    assert hasattr(ask_mod, "_user_id"), "_user_id helper missing"
    src = inspect.getsource(ask_mod._user_id)
    assert "x-user-id" in src, "header name not found"
    assert "INTERNAL_API_KEY" in src, "not guarded by internal key check"
    ok("[A5] _user_id() helper reads x-user-id (guarded by internal key)", "")
except AssertionError as e:
    fail("[A5] _user_id() helper reads x-user-id (guarded by internal key)", str(e))
except Exception as e:
    fail("[A5] _user_id() helper reads x-user-id (guarded by internal key)", str(e))

# A6: middleware.ts uses @supabase/ssr createServerClient
try:
    mw_src = open(r"F:\Islamic_QA\apps\web\middleware.ts").read()
    assert "createServerClient" in mw_src, "createServerClient missing"
    assert "x-user-id" in mw_src, "x-user-id header missing"
    assert "supabase.auth.getUser" in mw_src, "getUser() not called"
    ok("[A6] middleware.ts: Supabase createServerClient + x-user-id forwarding", "")
except AssertionError as e:
    fail("[A6] middleware.ts: Supabase createServerClient + x-user-id forwarding", str(e))
except Exception as e:
    fail("[A6] middleware.ts: Supabase createServerClient + x-user-id forwarding", str(e))

# A7: route.ts forwards x-user-id to Python
try:
    route_src = open(r"F:\Islamic_QA\apps\web\app\api\ask\route.ts", encoding="utf-8").read()
    assert "x-user-id" in route_src, "x-user-id not forwarded"
    ok("[A7] route.ts forwards x-user-id header to Python", "")
except AssertionError as e:
    fail("[A7] route.ts forwards x-user-id header to Python", str(e))
except Exception as e:
    fail("[A7] route.ts forwards x-user-id header to Python", str(e))

# ═══════════════════════════════════════════════════════════════════════════════
# PART B — Redis isolation test (live)
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── B: Redis history isolation (live) ──")

async def test_redis_isolation():
    from llm.cache import get_redis, get_history, append_history, _history_key

    CONV = "test-isolation-conv-001"
    USER_A = "user-aaaaaaaa"
    USER_B = "user-bbbbbbbb"

    r = await get_redis()

    # Clean up test keys
    await r.delete(_history_key(CONV, USER_A))
    await r.delete(_history_key(CONV, USER_B))
    await r.delete(_history_key(CONV, None))

    # Write User A's history
    await append_history(CONV, {"role": "user", "content": "سؤال من المستخدم أ"}, user_id=USER_A)

    # Write User B's history
    await append_history(CONV, {"role": "user", "content": "سؤال من المستخدم ب"}, user_id=USER_B)

    # Write guest history
    await append_history(CONV, {"role": "user", "content": "سؤال من الزائر"}, user_id=None)

    # User A should see only their own
    hist_a = await get_history(CONV, user_id=USER_A)
    hist_b = await get_history(CONV, user_id=USER_B)
    hist_guest = await get_history(CONV, user_id=None)

    return hist_a, hist_b, hist_guest

try:
    hist_a, hist_b, hist_guest = asyncio.run(test_redis_isolation())

    # User A isolation
    a_content = hist_a[0]["content"] if hist_a else ""
    b_content = hist_b[0]["content"] if hist_b else ""
    g_content = hist_guest[0]["content"] if hist_guest else ""

    if "أ" in a_content and "ب" not in a_content:
        ok("[B1] User A's history contains only User A's messages", a_content[:40])
    else:
        fail("[B1] User A's history contains only User A's messages", f"got: {a_content}")

    if "ب" in b_content and "أ" not in b_content:
        ok("[B2] User B's history contains only User B's messages", b_content[:40])
    else:
        fail("[B2] User B's history contains only User B's messages", f"got: {b_content}")

    if "الزائر" in g_content:
        ok("[B3] Guest history is separate from authenticated users", g_content[:40])
    else:
        fail("[B3] Guest history is separate from authenticated users", f"got: {g_content}")

    # Cross-user isolation
    if a_content != b_content and a_content != g_content:
        ok("[B4] All three namespaces are isolated", "3 distinct history buckets")
    else:
        fail("[B4] All three namespaces are isolated", "collision detected")

except Exception as e:
    fail("[B1] User A history isolation", str(e))
    fail("[B2] User B history isolation", str(e))
    fail("[B3] Guest history isolation", str(e))
    fail("[B4] Namespaces isolated", str(e))

# ═══════════════════════════════════════════════════════════════════════════════
# PART C — Live HTTP: userId forwarded correctly
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── C: Live HTTP tests ──")

# C1: Guest request (no x-user-id) still works
status, data = req(P + "/api/ask", {"question": "ما تعريف الوضوء؟", "language": "ar"}, timeout=60)
if status == 200:
    ok("[C1] Guest request (no userId) → 200", f"workflow={data.get('metadata',{}).get('workflow','?')}")
else:
    fail("[C1] Guest request (no userId) → 200", f"status={status}")

# C2: Request with x-user-id header forwarded to Python → 200
status, data = req(
    P + "/api/ask",
    {"question": "ما تعريف الصلاة؟", "language": "ar"},
    extra_headers={"x-user-id": "test-user-uuid-1234"},
    timeout=60,
)
if status == 200:
    ok("[C2] Authenticated request (x-user-id) → 200", f"workflow={data.get('metadata',{}).get('workflow','?')}")
else:
    fail("[C2] Authenticated request (x-user-id) → 200", f"status={status}")

# C3: Via Next.js proxy (no Supabase session = guest) → 200
status, data = req(N + "/api/ask", {"question": "ما أركان الإسلام؟", "language": "ar"}, extra_headers={}, timeout=60)
if status == 200:
    ok("[C3] Via Next.js proxy (guest, no session) → 200", f"cached={data.get('metadata',{}).get('cached','?')}")
else:
    fail("[C3] Via Next.js proxy (guest, no session) → 200", f"status={status}")

# ═══════════════════════════════════════════════════════════════════════════════
# PART D — Next.js 16 upgrade verification
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── D: Next.js 16 upgrade ──")

try:
    pkg = json.load(open(r"F:\Islamic_QA\apps\web\package.json"))
    next_ver = pkg["dependencies"].get("next", "?")
    if next_ver.startswith("^16") or next_ver.startswith("16"):
        ok("[D1] Next.js upgraded to 16.x", f"version={next_ver}")
    else:
        fail("[D1] Next.js upgraded to 16.x", f"version={next_ver}")
except Exception as e:
    fail("[D1] Next.js upgraded to 16.x", str(e))

try:
    cfg = open(r"F:\Islamic_QA\apps\web\next.config.js", encoding="utf-8").read()
    # Check top-level serverExternalPackages exists and the old experimental block is gone
    has_new = "serverExternalPackages:" in cfg
    has_old = "serverComponentsExternalPackages:" in cfg
    if has_new and not has_old:
        ok("[D2] next.config.js uses Next.js 15+ serverExternalPackages (not experimental)", "")
    else:
        fail("[D2] next.config.js uses Next.js 15+ serverExternalPackages (not experimental)",
             f"has_new={has_new} has_old={has_old}")
except Exception as e:
    fail("[D2] next.config.js uses Next.js 15+ serverExternalPackages (not experimental)", str(e))

# D3: npm audit improved — read package.json to verify versions upgraded
try:
    pkg = json.load(open(r"F:\Islamic_QA\apps\web\package.json", encoding="utf-8"))
    ssr_ver = pkg["dependencies"].get("@supabase/ssr", "?")
    next_ver = pkg["dependencies"].get("next", "?")
    ssr_ok = ssr_ver.startswith("^0.12") or ssr_ver.startswith("0.12")
    next_ok = next_ver.startswith("^16") or next_ver.startswith("16")
    if ssr_ok and next_ok:
        ok("[D3] Vulnerable packages upgraded (@supabase/ssr + next)", f"next={next_ver} ssr={ssr_ver}")
    else:
        fail("[D3] Vulnerable packages upgraded", f"next={next_ver} ssr={ssr_ver}")
except Exception as e:
    fail("[D3] Vulnerable packages upgraded", str(e))

# ── Print results ─────────────────────────────────────────────────────────────
print()
print("=" * 82)
print(f"{'RESULT':<6} {'LABEL':<55} DETAIL")
print("=" * 82)
pass_count = 0
for result, label, detail in results:
    if result == "PASS":
        pass_count += 1
    print(f"{result:<6} {label:<55} {detail}")
print("=" * 82)
print(f"Result: {pass_count}/{len(results)} passed")
if pass_count < len(results):
    sys.exit(1)

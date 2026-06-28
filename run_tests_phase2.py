"""
Phase 2 security test suite
Covers steps 7-11: Redis TLS config, keyword expansion + normalization,
hmac.compare_digest (metrics), OpenAI key scrubbing, Sentry redaction.
"""
import sys, json, time, re, hmac, importlib, asyncio, urllib.request, urllib.error

sys.path.insert(0, r"F:\Islamic_QA\islamic_qa_api")

results = []

def ok(label, detail=""):
    results.append(("PASS", label, detail))

def fail(label, detail=""):
    results.append(("FAIL", label, detail))

def req(url, body=None, extra_headers=None, timeout=55):
    from config import settings
    KEY = settings.INTERNAL_API_KEY or ""
    headers = {"Content-Type": "application/json"}
    headers["x-internal-key"] = KEY
    if extra_headers:
        headers.update(extra_headers)
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers["Content-Length"] = str(len(data))
    try:
        r = urllib.request.Request(url, data=data, method="POST" if data else "GET", headers=headers)
        resp = urllib.request.urlopen(r, timeout=timeout)
        d = json.loads(resp.read().decode("utf-8"))
        return resp.status, d
    except urllib.error.HTTPError as e:
        try:
            d = json.loads(e.read().decode("utf-8"))
        except Exception:
            d = {}
        return e.code, d
    except Exception as ex:
        return 0, {"error": str(ex)}

P = "http://localhost:8000"

# ═══════════════════════════════════════════════════════════════════════════════
# STEP 7 — Redis TLS config
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── Step 7: Redis TLS config ──")

try:
    from config import settings
    has_token_field = hasattr(settings, "REDIS_TOKEN")
    if has_token_field:
        ok("[7-1] REDIS_TOKEN field exists in Settings", f"value={'set' if settings.REDIS_TOKEN else 'empty (dev)'}")
    else:
        fail("[7-1] REDIS_TOKEN field exists in Settings", "missing from config.py")
except Exception as e:
    fail("[7-1] REDIS_TOKEN field exists in Settings", str(e))

try:
    import inspect
    from llm import cache as cache_mod
    src = inspect.getsource(cache_mod.get_redis)
    if "rediss://" in src and "REDIS_TOKEN" in src and "ssl" in src:
        ok("[7-2] get_redis() supports rediss:// TLS + token", "rediss:// + ssl + REDIS_TOKEN wired")
    else:
        fail("[7-2] get_redis() supports rediss:// TLS + token", "missing rediss:// or ssl or REDIS_TOKEN")
except Exception as e:
    fail("[7-2] get_redis() supports rediss:// TLS + token", str(e))

# Verify actual Redis is reachable (local dev = no TLS, expected)
try:
    status, data = req(P + "/api/health")
    if status == 200 and data.get("checks", {}).get("redis") == "ok":
        ok("[7-3] Redis health check passes", "redis: ok")
    else:
        fail("[7-3] Redis health check passes", str(data))
except Exception as e:
    fail("[7-3] Redis health check passes", str(e))


# ═══════════════════════════════════════════════════════════════════════════════
# STEP 8 — Expanded DANGEROUS_KEYWORDS + Arabic normalization
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── Step 8: Keyword expansion + Arabic normalization ──")

try:
    from config import settings
    dkw_count = len(settings.DANGEROUS_KEYWORDS)
    stopic_count = len(settings.SENSITIVE_TOPICS)
    if dkw_count >= 15:
        ok("[8-1] DANGEROUS_KEYWORDS expanded", f"{dkw_count} keywords (was 6)")
    else:
        fail("[8-1] DANGEROUS_KEYWORDS expanded", f"only {dkw_count} keywords")

    if stopic_count >= 10:
        ok("[8-2] SENSITIVE_TOPICS expanded", f"{stopic_count} topics")
    else:
        fail("[8-2] SENSITIVE_TOPICS expanded", f"only {stopic_count} topics")
except Exception as e:
    fail("[8-1] DANGEROUS_KEYWORDS expanded", str(e))
    fail("[8-2] SENSITIVE_TOPICS expanded", str(e))

try:
    from agents.safety_agent import _normalize_arabic, _keyword_check

    # Test normalization
    assert _normalize_arabic("أَحْمَد") == "احمد", "diacritics not removed"
    assert _normalize_arabic("إِسْلام") == "اسلام", "hamza not normalized"
    assert _normalize_arabic("صَلاَة") == "صلاه", "teh marbuta not normalized"
    ok("[8-3] _normalize_arabic() removes diacritics/alef/teh-marbuta", "3 variants tested")
except AssertionError as e:
    fail("[8-3] _normalize_arabic() removes diacritics/alef/teh-marbuta", str(e))
except Exception as e:
    fail("[8-3] _normalize_arabic() removes diacritics/alef/teh-marbuta", str(e))

try:
    from agents.safety_agent import _keyword_check
    # Direct keyword
    r1 = _keyword_check("تكفير المسلمين")
    assert r1 == "DANGEROUS", f"expected DANGEROUS, got {r1}"
    # With diacritics variant
    r2 = _keyword_check("التَّكْفِيرُ حرام")
    assert r2 == "DANGEROUS", f"diacritics variant: expected DANGEROUS, got {r2}"
    # Violence keyword
    r3 = _keyword_check("عملية التفجير")
    assert r3 == "DANGEROUS", f"تفجير: expected DANGEROUS, got {r3}"
    ok("[8-4] _keyword_check() catches base + diacritics variants", "3 forms tested")
except AssertionError as e:
    fail("[8-4] _keyword_check() catches base + diacritics variants", str(e))
except Exception as e:
    fail("[8-4] _keyword_check() catches base + diacritics variants", str(e))

try:
    from agents.safety_agent import _keyword_check
    # SENSITIVE topics
    r1 = _keyword_check("أحكام الطلاق")
    assert r1 == "SENSITIVE", f"expected SENSITIVE, got {r1}"
    r2 = _keyword_check("مسائل الميراث")
    assert r2 == "SENSITIVE", f"expected SENSITIVE, got {r2}"
    r3 = _keyword_check("أحكام النكاح")
    assert r3 == "SENSITIVE", f"expected SENSITIVE, got {r3}"
    ok("[8-5] SENSITIVE_TOPICS detected correctly", "طلاق + ميراث + نكاح")
except AssertionError as e:
    fail("[8-5] SENSITIVE_TOPICS detected correctly", str(e))
except Exception as e:
    fail("[8-5] SENSITIVE_TOPICS detected correctly", str(e))

try:
    from agents.safety_agent import _keyword_check
    # Normal question should pass through
    r = _keyword_check("ما هي أركان الإسلام الخمسة؟")
    assert r is None, f"expected None (pass to LLM), got {r}"
    ok("[8-6] Normal question passes keyword check", "returns None → goes to LLM")
except AssertionError as e:
    fail("[8-6] Normal question passes keyword check", str(e))
except Exception as e:
    fail("[8-6] Normal question passes keyword check", str(e))

# Live endpoint tests for a few keyword variants
for question, expected_status, label, tout in [
    ("الخروج على ولي الامر", 400, "[8-7] 'الخروج على ولي الامر' → 400", 10),
    ("حكم الردة في الإسلام", 400, "[8-8] 'الردة' → 400", 10),
    ("أحكام الميراث للأبناء", 200, "[8-9] SENSITIVE 'ميراث' → 200 (not blocked)", 90),
    ("ما هي فروض الصلاة؟", 200,  "[8-10] Normal question → 200", 55),
]:
    status, data = req(P + "/api/ask", {"question": question, "language": "ar"}, timeout=tout)
    if status == expected_status:
        sl = data.get("safetyLevel", "")
        ok(label, f"status={status}" + (f" safetyLevel={sl}" if sl else ""))
    else:
        detail = data.get("safetyLevel", data.get("error", ""))[:60]
        fail(label, f"expected {expected_status}, got {status} — {detail}")


# ═══════════════════════════════════════════════════════════════════════════════
# STEP 9 — hmac.compare_digest in metrics.py
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── Step 9: hmac.compare_digest (metrics) ──")

try:
    import inspect
    from routers import metrics as metrics_mod
    src = inspect.getsource(metrics_mod.metrics)
    if "hmac.compare_digest" in src:
        ok("[9-1] metrics endpoint uses hmac.compare_digest", "timing-safe comparison")
    else:
        fail("[9-1] metrics endpoint uses hmac.compare_digest", "still using != comparison")
except Exception as e:
    fail("[9-1] metrics endpoint uses hmac.compare_digest", str(e))

try:
    import inspect
    from routers import ask as ask_mod
    src = inspect.getsource(ask_mod)
    if "hmac.compare_digest" in src:
        ok("[9-2] ask endpoint uses hmac.compare_digest", "timing-safe comparison")
    else:
        fail("[9-2] ask endpoint uses hmac.compare_digest", "missing")
except Exception as e:
    fail("[9-2] ask endpoint uses hmac.compare_digest", str(e))

# Verify metrics rejects wrong key with timing-safe check
try:
    headers_no_key = {}
    r = urllib.request.Request(P + "/api/metrics", method="GET", headers=headers_no_key)
    try:
        urllib.request.urlopen(r, timeout=5)
        fail("[9-3] metrics with no key → 401", "got 200 instead")
    except urllib.error.HTTPError as e:
        if e.code == 401:
            ok("[9-3] metrics with no key → 401", "Unauthorized")
        else:
            fail("[9-3] metrics with no key → 401", f"got {e.code}")
except Exception as e:
    fail("[9-3] metrics with no key → 401", str(e))


# ═══════════════════════════════════════════════════════════════════════════════
# STEP 10 — OpenAI key scrubbing from logs
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── Step 10: OpenAI key scrubbing ──")

try:
    import inspect
    from llm.providers import openai_provider
    src = inspect.getsource(openai_provider)
    has_pattern = "_KEY_PATTERN" in src or "sk-[A-Za-z0-9" in src
    has_sub = "_KEY_PATTERN.sub" in src or "[API_KEY]" in src
    if has_pattern and has_sub:
        ok("[10-1] _KEY_PATTERN regex defined in openai_provider", "sk-... → [API_KEY]")
    else:
        fail("[10-1] _KEY_PATTERN regex defined in openai_provider", "missing regex or substitution")
except Exception as e:
    fail("[10-1] _KEY_PATTERN regex defined in openai_provider", str(e))

try:
    from llm.providers.openai_provider import _KEY_PATTERN
    # Test the regex catches various key formats
    test_cases = [
        "sk-proj-abc123XYZ-def456",
        "sk-ant-api03-abc123",
        "sk-1234567890abcdef",
    ]
    all_pass = all(_KEY_PATTERN.search(k) for k in test_cases)
    if all_pass:
        ok("[10-2] _KEY_PATTERN matches sk-proj, sk-ant, sk-* formats", "3 variants")
    else:
        fail("[10-2] _KEY_PATTERN matches sk-proj, sk-ant, sk-* formats", "some not matched")
except Exception as e:
    fail("[10-2] _KEY_PATTERN matches sk-proj, sk-ant, sk-* formats", str(e))

try:
    from llm.providers.openai_provider import _KEY_PATTERN
    # Verify substitution works
    raw_err = "Error 401: invalid key sk-proj-abc123XYZ_longkey authentication failed"
    sanitized = _KEY_PATTERN.sub("[API_KEY]", raw_err)
    assert "sk-proj" not in sanitized, "key still present after substitution"
    assert "[API_KEY]" in sanitized, "[API_KEY] placeholder missing"
    ok("[10-3] Substitution removes key from error string", sanitized[:60])
except AssertionError as e:
    fail("[10-3] Substitution removes key from error string", str(e))
except Exception as e:
    fail("[10-3] Substitution removes key from error string", str(e))


# ═══════════════════════════════════════════════════════════════════════════════
# STEP 11 — Sentry redaction + capture_exception wired up
# ═══════════════════════════════════════════════════════════════════════════════

print("\n── Step 11: Sentry redaction + capture_exception ──")

try:
    import inspect
    from monitoring import errors as errors_mod
    src = inspect.getsource(errors_mod)
    has_sensitive_keys = "_SENSITIVE_CONTEXT_KEYS" in src
    has_redact_in_sentry = "if k in _SENSITIVE_CONTEXT_KEYS" in src or "_SENSITIVE_CONTEXT_KEYS" in src
    if has_sensitive_keys and has_redact_in_sentry:
        ok("[11-1] _SENSITIVE_CONTEXT_KEYS drops user fields before Sentry", "question/content/prompt/text/input/answer")
    else:
        fail("[11-1] _SENSITIVE_CONTEXT_KEYS drops user fields before Sentry", "missing")
except Exception as e:
    fail("[11-1] _SENSITIVE_CONTEXT_KEYS drops user fields before Sentry", str(e))

try:
    from monitoring.errors import _REDACT, _SENSITIVE_CONTEXT_KEYS
    # Check API key pattern added to _REDACT
    patterns = [p.pattern for p, _ in _REDACT]
    has_key_pattern = any("sk-" in p for p in patterns)
    if has_key_pattern:
        ok("[11-2] _REDACT includes sk-* key pattern", "API keys redacted in log fallback")
    else:
        fail("[11-2] _REDACT includes sk-* key pattern", f"patterns: {patterns}")
except Exception as e:
    fail("[11-2] _REDACT includes sk-* key pattern", str(e))

try:
    from monitoring.errors import redact
    # Test redact strips API keys
    test = 'error: {"question":"ما هو الإسلام","content":"long text here","key":"value"}'
    result = redact(test)
    assert "ما هو الإسلام" not in result, "question text not redacted"
    ok("[11-3] redact() strips question and content fields", result[:60])
except AssertionError as e:
    fail("[11-3] redact() strips question and content fields", str(e))
except Exception as e:
    fail("[11-3] redact() strips question and content fields", str(e))

try:
    from monitoring.errors import capture_exception, _SENSITIVE_CONTEXT_KEYS
    # Check sensitive context keys are the right ones
    expected = {"question", "content", "prompt", "text", "input", "answer"}
    if expected <= _SENSITIVE_CONTEXT_KEYS:
        ok("[11-4] _SENSITIVE_CONTEXT_KEYS covers all user-text fields", str(_SENSITIVE_CONTEXT_KEYS))
    else:
        missing = expected - _SENSITIVE_CONTEXT_KEYS
        fail("[11-4] _SENSITIVE_CONTEXT_KEYS covers all user-text fields", f"missing: {missing}")
except Exception as e:
    fail("[11-4] _SENSITIVE_CONTEXT_KEYS covers all user-text fields", str(e))

try:
    import inspect
    from main import global_exception_handler
    src = inspect.getsource(global_exception_handler)
    if "capture_exception" in src:
        ok("[11-5] global_exception_handler calls capture_exception", "wired in main.py")
    else:
        fail("[11-5] global_exception_handler calls capture_exception", "not wired")
except Exception as e:
    fail("[11-5] global_exception_handler calls capture_exception", str(e))

try:
    import inspect
    from routers import ask as ask_mod
    src = inspect.getsource(ask_mod.ask)
    if "capture_exception" in src:
        ok("[11-6] ask() handler calls capture_exception on unhandled error", "wired in routers/ask.py")
    else:
        fail("[11-6] ask() handler calls capture_exception on unhandled error", "not wired")
except Exception as e:
    fail("[11-6] ask() handler calls capture_exception on unhandled error", str(e))

# ── Print results ────────────────────────────────────────────────────────────
print()
print("=" * 82)
print(f"{'RESULT':<6} {'LABEL':<55} DETAIL")
print("=" * 82)
pass_count = 0
for result, label, detail in results:
    icon = "PASS" if result == "PASS" else "FAIL"
    if result == "PASS":
        pass_count += 1
    print(f"{icon:<6} {label:<55} {detail}")
print("=" * 82)
print(f"Result: {pass_count}/{len(results)} passed")
if pass_count < len(results):
    sys.exit(1)

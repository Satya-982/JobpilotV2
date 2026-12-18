"""Daily job fetch via JSearch (RapidAPI), which aggregates Indeed listings.
Env: RAPIDAPI_KEY (required), NTFY_TOPIC (optional), APP_URL (optional)."""
import json, os, sys, urllib.error, urllib.parse, urllib.request, datetime as dt

ROOT = os.path.dirname(os.path.abspath(__file__))
JOBS = os.path.join(ROOT, "jobs.json")
Q = json.load(open(os.path.join(ROOT, "queries.json")))
KEY = os.environ.get("RAPIDAPI_KEY", "").strip()
if not KEY:
    sys.exit("RAPIDAPI_KEY secret is missing: add it in repo Settings > Secrets > Actions")

def search(query):
    qs = urllib.parse.urlencode({"query": query, "page": "1", "num_pages": "1", "country": "in", "date_posted": "3days"})
    req = urllib.request.Request("https://jsearch.p.rapidapi.com/search?" + qs,
        headers={"X-RapidAPI-Key": KEY, "X-RapidAPI-Host": "jsearch.p.rapidapi.com"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r).get("data") or []

try:
    old = json.load(open(JOBS))
except Exception:
    old = {"jobs": []}
known = {j["id"]: j for j in old.get("jobs", [])}
new, failures = [], 0
for query in Q["queries"]:
    try:
        rows = search(query)
    except urllib.error.HTTPError as ex:
        failures += 1
        print(f"'{query}' -> HTTP {ex.code} {ex.reason}")
        if ex.code in (401, 403, 429):   # bad key / not subscribed / quota used: stop early
            break
        continue
    except Exception as ex:
        failures += 1
        print(f"'{query}' -> {ex}")
        continue
    print(f"'{query}' -> {len(rows)} results")
    for r in rows:
        if Q.get("indeed_only") and "indeed" not in (r.get("job_publisher") or "").lower():
            continue
        jid = r.get("job_id")
        if not jid or jid in known:
            continue
        place = ", ".join(x for x in [r.get("job_city"), r.get("job_state")] if x) or ("Remote" if r.get("job_is_remote") else (r.get("job_country") or ""))
        j = {"id": jid, "title": r.get("job_title") or "", "company": r.get("employer_name") or "",
             "location": place, "posted": (r.get("job_posted_at_datetime_utc") or dt.datetime.utcnow().isoformat())[:19],
             "type": r.get("job_employment_type") or "", "url": r.get("job_apply_link") or "",
             "description": (r.get("job_description") or "")[:6000]}
        known[jid] = j
        new.append(j)

cutoff = (dt.datetime.utcnow() - dt.timedelta(days=14)).strftime("%Y-%m-%d")
jobs = sorted([j for j in known.values() if (j.get("posted") or "9") >= cutoff], key=lambda j: j.get("posted", ""), reverse=True)
with open(JOBS, "w", encoding="utf-8") as f:
    json.dump({"updated": dt.datetime.utcnow().isoformat() + "Z", "source": "JSearch/Indeed", "jobs": jobs}, f, ensure_ascii=False, indent=1)
print(f"{len(new)} new jobs, {len(jobs)} kept, {failures} failed queries")

topic = os.environ.get("NTFY_TOPIC", "").strip()
if topic and new:
    body = "\n".join(f"{j['title']} - {j['company']}" for j in new[:8])
    headers = {"Title": f"JobPilot: {len(new)} new jobs"}
    if os.environ.get("APP_URL"): headers["Click"] = os.environ["APP_URL"]
    try:
        urllib.request.urlopen(urllib.request.Request("https://ntfy.sh/" + topic, data=body.encode(), headers=headers), timeout=20)
    except Exception as ex:
        print("ntfy failed:", ex)
if failures and not new and len(Q["queries"]) == failures:
    sys.exit("All queries failed - check RAPIDAPI_KEY and that you subscribed to JSearch")

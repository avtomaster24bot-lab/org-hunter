#!/usr/bin/env python3
"""«Глубокий поиск»: Google Карты (gosom/google-maps-scraper), 2ГИС и Яндекс Карты (функции maps_card.py скилла swan4er).
Обычные загрузки страниц с паузами, без обхода капчи: если площадка блокирует — это пишется в meta.errors.

  python3 deep/deep_search.py --city Алматы --lat 43.24 --lon 76.94 --terms "вывоз мусора,вывоз КГМ" --limit 40 --out deep/results/run_X \
      [--gmaps-jsonl gmaps.jsonl] [--sources 2gis,yandex]
"""
import argparse, json, math, re, sys, time, urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MC = ROOT / "research/prospect-research-kp/skills/prospect-research-kp/scripts/maps_card.py"
sys.path.insert(0, str(ROOT / "research"))
from run import city_slug  # noqa: E402

def load_mc():
    src = MC.read_text(encoding="utf-8")
    ns = {"__name__": "maps_card"}
    exec(compile(src.split("\nap = argparse.ArgumentParser()")[0], str(MC), "exec"), ns)
    return ns

def fetch(mc, url):
    try: return mc["fetch"](url), None
    except SystemExit as e: return None, str(e)          # maps_card сообщает о капче/HTTP-ошибке через sys.exit
    except Exception as e: return None, f"{url}: {type(e).__name__}: {e}"

SOC_TYPES = {"instagram": "instagram", "vkontakte": "vk", "vk": "vk", "telegram": "telegram", "whatsapp": "whatsapp", "youtube": "youtube",
             "facebook": "facebook", "tiktok": "tiktok", "odnoklassniki": "ok", "twitter": "twitter", "viber": "viber"}

def clean_link(u):
    # 2ГИС оборачивает внешние ссылки в link.2gis.com/…?…; берём текст ссылки, если он похож на адрес
    return u

def two_gis(mc, terms, slug, limit, errors, log):
    out, seen = [], set()
    for term in terms:
        for page in range(1, 6):
            url = f"https://2gis.ru/{slug}/search/{urllib.parse.quote(term)}" + (f"/page/{page}" if page > 1 else "")
            html, err = fetch(mc, url)
            if err:
                if "HTTP 404" not in err: errors.append("2ГИС: " + err)   # 404 у 2ГИС = «ничего не найдено»
                else: log(f"2ГИС «{term}»: ничего не найдено")
                break
            got = 0
            for data in mc["two_gis_data"](html):
                for b in mc["walk"](data, lambda d: d.get("type") == "branch" and "name" in d and "id" in d and "point" in d):
                    bid = str(b["id"]).split("_")[0]
                    if bid in seen: continue
                    seen.add(bid); got += 1; out.append(b)
            log(f"2ГИС «{term}» стр. {page}: +{got}")
            time.sleep(1.5)
            if got < 5 or len(out) >= limit: break
        if len(out) >= limit: break
    res = []
    for i, b in enumerate(out[:limit]):
        bid = str(b["id"]).split("_")[0]
        item = {"source": "2gis", "id": bid, "name": b.get("name"), "address": b.get("address_name") or "", "lat": (b.get("point") or {}).get("lat"),
                "lon": (b.get("point") or {}).get("lon"), "category": ", ".join(r.get("name", "") for r in (b.get("rubrics") or [])[:2]),
                "rating": (b.get("reviews") or {}).get("general_rating"), "reviews": (b.get("reviews") or {}).get("general_review_count"),
                "url": f"https://2gis.kz/{slug}/firm/{bid}", "phones": [], "websites": [], "emails": [], "socials": {}, "hours": ""}
        html, err = fetch(mc, f"https://2gis.ru/{slug}/firm/{bid}")
        if err: errors.append("2ГИС карточка: " + err)
        else:
            datas = list(mc["two_gis_data"](html))
            br = max((x for d in datas for x in mc["walk"](d, lambda d: d.get("type") == "branch" and str(d.get("id", "")).split("_")[0] == bid)), key=len, default=None)
            if br:
                for g in br.get("contact_groups") or []:
                    for c in g.get("contacts") or []:
                        t, v = c.get("type"), c.get("value") or c.get("text") or ""
                        txt = c.get("text") or v
                        if t == "phone" and v: item["phones"].append(v)
                        elif t == "email" and v: item["emails"].append(v)
                        elif t == "website":
                            d = (c.get("text") or "").strip()
                            if "." in d: item["websites"].append(d if d.startswith("http") else "https://" + d)
                        elif t in SOC_TYPES and (c.get("url") or v):
                            u = c.get("url") or v
                            item["socials"].setdefault(SOC_TYPES[t], []).append(u)
                try: item["hours"] = mc["two_gis_hours"](br.get("schedule"))
                except Exception: pass
        res.append(item)
        if i % 10 == 9: log(f"2ГИС карточки: {i + 1}/{min(limit, len(out))}")
        time.sleep(0.8)
    return res

def yandex(mc, terms, city, lat, lon, limit, errors, log):
    res, seen = [], set()
    for term in terms:
        params = {"text": f"{term} {city}"}
        if lat and lon: params.update({"ll": f"{lon},{lat}", "z": 11})
        html, err = fetch(mc, "https://yandex.ru/maps/?" + urllib.parse.urlencode(params))
        if err: errors.append("Яндекс: " + err); break
        try: state = mc["yandex_state"](html)
        except SystemExit as e: errors.append("Яндекс: " + str(e)); break
        orgs = mc["yandex_orgs"](state)
        got = 0
        for o in orgs:
            oid = str(o.get("id"))
            if oid in seen: continue
            seen.add(oid); got += 1
            c = o.get("coordinates") or [None, None]
            r = o.get("ratingData") or {}
            res.append({"source": "yandex", "id": oid, "name": o.get("title"), "address": o.get("address") or "", "lat": c[1], "lon": c[0],
                        "category": ", ".join(x.get("name", "") for x in (o.get("categories") or [])[:2] if isinstance(x, dict)),
                        "rating": r.get("ratingValue"), "reviews": r.get("reviewCount"), "url": f"https://yandex.ru/maps/org/{oid}",
                        "phones": [p.get("value") or p.get("number") for p in (o.get("phones") or []) if isinstance(p, dict) and (p.get("value") or p.get("number"))],
                        "websites": [u for u in (o.get("urls") or []) if isinstance(u, str)], "emails": [],
                        "socials": {}, "hours": o.get("workingTimeText") or ""})
            for s in o.get("socialLinks") or []:
                h = (s or {}).get("href", "")
                k = next((v for key, v in SOC_TYPES.items() if key in h or key in str(s.get("type", ""))), None)
                if h and k: res[-1]["socials"].setdefault(k, []).append(h)
        log(f"Яндекс «{term}»: +{got}")
        time.sleep(2)
        if len(res) >= limit: break
    return res[:limit]

def gmaps(path, errors):
    res = []
    p = Path(path)
    if not p.exists(): errors.append("Google Карты: файл результатов не создан"); return res
    for line in p.read_text(encoding="utf-8", errors="replace").splitlines():
        try: g = json.loads(line)
        except ValueError: continue
        site = g.get("web_site") or g.get("website") or ""
        soc, webs = {}, []
        for u in [site]:
            k = next((v for key, v in SOC_TYPES.items() if key in (u or "").lower() or (key == "telegram" and "t.me/" in (u or ""))), None)
            if k and u: soc.setdefault(k, []).append(u)
            elif u: webs.append(u)
        hours = g.get("open_hours")
        if isinstance(hours, dict): hours = "; ".join(f"{d}: {', '.join(v) if isinstance(v, list) else v}" for d, v in hours.items())
        res.append({"source": "google", "id": g.get("cid") or g.get("place_id") or g.get("link"), "name": g.get("title"), "address": g.get("address") or "",
                    "lat": g.get("latitude"), "lon": g.get("longitude") or g.get("longtitude"), "category": g.get("category") or ", ".join(g.get("categories") or [])[:80],
                    "rating": g.get("review_rating"), "reviews": g.get("review_count"), "url": g.get("link"), "phones": [g["phone"]] if g.get("phone") else [],
                    "websites": webs, "emails": g.get("emails") or [], "socials": soc, "hours": hours or "", "description": g.get("description") or ""})
    if not res: errors.append("Google Карты: 0 результатов (возможна блокировка или пустая выдача)")
    return res

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", required=True); ap.add_argument("--lat", type=float); ap.add_argument("--lon", type=float)
    ap.add_argument("--terms", required=True); ap.add_argument("--limit", type=int, default=40); ap.add_argument("--out", required=True)
    ap.add_argument("--gmaps-jsonl"); ap.add_argument("--sources", default="2gis,yandex"); ap.add_argument("--run-id", default="")
    a = ap.parse_args()
    terms = [t.strip() for t in a.terms.split(",") if t.strip()][:5]
    log = lambda *x: print(*x, file=sys.stderr, flush=True)
    mc = load_mc(); errors, items, timing = [], [], {}
    src = set(a.sources.split(","))
    if a.gmaps_jsonl:
        t = time.time(); g = gmaps(a.gmaps_jsonl, errors); items += g; timing["google"] = round(time.time() - t, 1)
    if "2gis" in src:
        t = time.time(); items += two_gis(mc, terms, city_slug(a.city), a.limit, errors, log); timing["2gis"] = round(time.time() - t, 1)
    if "yandex" in src:
        t = time.time(); items += yandex(mc, terms, a.city, a.lat, a.lon, a.limit, errors, log); timing["yandex"] = round(time.time() - t, 1)
    for it in items:
        it["phones"] = list(dict.fromkeys(x for x in it["phones"] if x)); it["websites"] = list(dict.fromkeys(x for x in it["websites"] if x))
    counts = {s: sum(1 for i in items if i["source"] == s) for s in ("google", "2gis", "yandex")}
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    meta = {"run_id": a.run_id, "city": a.city, "terms": terms, "counts": counts, "errors": errors[:10], "timing_s": timing,
            "finished_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    (out / "results.json").write_text(json.dumps({"meta": meta, "items": items}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False))

if __name__ == "__main__":
    main()

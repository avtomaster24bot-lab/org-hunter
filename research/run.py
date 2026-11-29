#!/usr/bin/env python3
"""Ресёрч лидов из «Охотника» → готовая таблица (CSV + XLSX) с разведкой, зацепками, первым сообщением и планом КП.

Использует скрипты скилла swan4er/prospect-research-kp (подмодуль research/prospect-research-kp):
  site_text.py, check_links.py — сайт; maps_card.py — карточки 2ГИС и Яндекс Карт; tg_posts.py — Telegram; yt_rss.py — YouTube.
Платные ключи не нужны. Если задан LLM_API_KEY (OpenAI-совместимый API) — сообщение и КП пишет модель,
иначе — шаблон по найденным фактам.

  python3 research/run.py research/leads/leads.json --name "Алексей" --offer "делаю сайты для автосервисов"
  python3 research/run.py leads.csv --out research/results/test --no-maps --limit 5
"""
import argparse, csv, datetime, html, json, os, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SCRIPTS = ROOT / "prospect-research-kp" / "skills" / "prospect-research-kp" / "scripts"
SKILL_MD = SCRIPTS.parent / "SKILL.md"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36"
TMP = Path(tempfile.mkdtemp(prefix="orghunter_"))

CITY_2GIS = {"алматы": "almaty", "астана": "astana", "нур-султан": "astana", "шымкент": "shymkent", "караганда": "karaganda",
    "актобе": "aktobe", "тараз": "taraz", "павлодар": "pavlodar", "усть-каменогорск": "ustkam", "семей": "semey",
    "атырау": "atyrau", "костанай": "kostanay", "актау": "aktau", "кызылорда": "kyzylorda", "уральск": "uralsk",
    "петропавловск": "petropavlovsk", "талдыкорган": "taldykorgan", "туркестан": "turkestan", "экибастуз": "ekibastuz",
    "москва": "moscow", "санкт-петербург": "spb", "новосибирск": "novosibirsk", "екатеринбург": "ekaterinburg",
    "казань": "kazan", "нижний новгород": "n_novgorod", "краснодар": "krasnodar", "самара": "samara", "омск": "omsk",
    "челябинск": "chelyabinsk", "уфа": "ufa", "ростов-на-дону": "rostov", "новосибирск": "novosibirsk", "тюмень": "tyumen",
    "бишкек": "bishkek", "ташкент": "tashkent", "минск": "minsk"}
TR = dict(zip("абвгдеёжзийклмнопрстуфхцчшщъыьэюя", ["a","b","v","g","d","e","e","zh","z","i","y","k","l","m","n","o","p","r","s","t","u","f","h","ts","ch","sh","sch","","y","","e","yu","ya"]))

def log(*a): print(*a, file=sys.stderr, flush=True)
def city_slug(city):
    c = (city or "").strip().lower()
    return CITY_2GIS.get(c) or re.sub(r"[^a-z]+", "_", "".join(TR.get(ch, ch) for ch in c)).strip("_") or "moscow"

def fetch(url, timeout=25, limit=3_000_000):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ru,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read(limit); enc = r.headers.get_content_charset() or "utf-8"
        return r.status, r.geturl(), data.decode(enc, errors="replace")

def run_script(name, *args, timeout=120):
    path = SCRIPTS / name
    if not path.exists(): return None, f"нет {name} (подмодуль не загружен: git submodule update --init)"
    try:
        p = subprocess.run([sys.executable, "-I", str(path), *args], capture_output=True, text=True, timeout=timeout)
        return p.stdout, (p.stderr.strip()[-300:] if p.returncode else "")
    except subprocess.TimeoutExpired:
        return None, f"{name}: таймаут {timeout} с"

def norm(s): return re.sub(r"[^0-9a-zа-яёәіңғүұқөһ]+", " ", (s or "").lower()).strip()
def name_match(a, b):
    a, b = set(norm(a).split()) - {"тоо","ооо","ип","llp","the"}, set(norm(b).split())
    return bool(a) and len(a & b) / len(a) >= 0.5

SOC_RE = {
    "instagram": r"https?://(?:www\.)?instagram\.com/[A-Za-z0-9_.]+", "telegram": r"https?://(?:www\.)?(?:t\.me|telegram\.me)/[A-Za-z0-9_+]+",
    "whatsapp": r"https?://(?:wa\.me/\d+|api\.whatsapp\.com/send\?phone=\d+)", "vk": r"https?://(?:www\.|m\.)?vk\.com/[A-Za-z0-9_.]+",
    "youtube": r"https?://(?:www\.)?youtube\.com/(?:@[\w.-]+|channel/UC[\w-]+|c/[\w.-]+)", "tiktok": r"https?://(?:www\.)?tiktok\.com/@[\w.]+",
    "facebook": r"https?://(?:www\.)?facebook\.com/[A-Za-z0-9_.-]+", "ok": r"https?://(?:www\.)?ok\.ru/[A-Za-z0-9_.]+"}
PHONE_RE = r"(?:\+7|8)[\s\-(]*\d{3}[\s\-)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}"
EMAIL_RE = r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"
CMS = [("Tilda", r"tilda|tildacdn"), ("WordPress", r"wp-content|wordpress"), ("Wix", r"wix\.com|wixstatic"), ("1С-Битрикс", r"bitrix"),
       ("Taplink", r"taplink"), ("Shopify", r"shopify"), ("OpenCart", r"opencart|route=product"), ("Joomla", r"joomla"), ("Craftum/Ukit", r"ukit|craftum")]

def norm_list(v):
    if v is None: return []
    if isinstance(v, list): return [str(x).strip() for x in v if str(x).strip()]
    return [x.strip() for x in re.split(r"\s*[;,]\s*|\s+(?=https?://)", str(v)) if x.strip()]

def load_leads(path):
    p = Path(path); txt = p.read_text(encoding="utf-8-sig")
    meta = {}
    if p.suffix.lower() == ".json" or txt.lstrip()[:1] in "[{":
        d = json.loads(txt)
        if isinstance(d, dict): meta = {k: v for k, v in d.items() if k != "leads"}; d = d.get("leads", [])
        leads = d
    else:
        rows = list(csv.DictReader(txt.splitlines(), delimiter=";" if txt.count(";") > txt.count(",") else ","))
        leads = []
        for r in rows:
            g = lambda *ks: next((r[k] for k in ks if r.get(k)), "")
            soc = {}
            for key, col in [("instagram","Instagram"),("facebook","Facebook"),("vk","VK"),("telegram","Telegram")]:
                if g(col): soc[key] = norm_list(g(col))
            for u in norm_list(g("Другие соцсети")):
                k = next((k for k, rx in SOC_RE.items() if re.match(rx, u)), "other"); soc.setdefault(k, []).append(u)
            leads.append({"name": g("Название","name"), "category": g("Категория","category"), "city": g("Город","city"), "address": g("Адрес","address"),
                "phones": norm_list(g("Телефоны","phones")), "websites": norm_list(g("Сайт","website","websites")), "emails": norm_list(g("Email","emails")),
                "hours": g("Часы работы","hours"), "socials": soc, "description": g("Описание"), "lat": g("Широта","lat"), "lon": g("Долгота","lon"), "osm_url": g("Ссылка OSM")})
    for l in leads:
        for k in ("phones", "websites", "emails"): l[k] = norm_list(l.get(k))
        l.setdefault("socials", {}); l["city"] = l.get("city") or meta.get("city", "")
    return leads, meta

# ---------------- источники ----------------
def research_site(url):
    r = {"url": url}
    tries = [url] + ([("https://" + url[7:])] if url.lower().startswith("http://") else [])
    errs = []
    for u in tries:  # http → https: часть сайтов отвечает только по одному протоколу
        try:
            code, final, page = fetch(u); break
        except Exception as e:
            errs.append(f"{u.split(':')[0]}: {getattr(e, 'reason', e)}")
    else:
        r["status"] = "не открывается (" + "; ".join(errs) + ")"; return r
    r["status"], r["final_url"] = f"{code}", final
    if urllib.parse.urlsplit(final).scheme == "http": r["no_https"] = True
    f = TMP / "page.html"; f.write_text(page, encoding="utf-8")
    out, err = run_script("site_text.py", str(f), timeout=60)
    text, links = (out.split("\n=====LINKS=====\n", 1) + [""])[:2] if out else (re.sub(r"<[^>]+>", " ", page), "")
    t = re.search(r"<title[^>]*>(.*?)</title>", page, re.S | re.I); r["title"] = html.unescape(t.group(1)).strip()[:150] if t else ""
    h1 = re.search(r"\[H1\]\s*([^\n]+)", text or ""); r["h1"] = h1.group(1).strip()[:150] if h1 else ""
    md = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)', page, re.I); r["meta_description"] = html.unescape(md.group(1))[:250] if md else ""
    r["cms"] = next((n for n, rx in CMS if re.search(rx, page, re.I)), "")
    allt = page + "\n" + (links or "")
    r["socials"] = {k: sorted(set(m.rstrip("/") for m in re.findall(rx, allt)))[:3] for k, rx in SOC_RE.items()}
    r["socials"] = {k: v for k, v in r["socials"].items() if v and not any(x in v[0] for x in ("/share", "sharer", "/intent"))}
    r["phones"] = sorted(set(re.sub(r"[^\d+]", "", p) for p in re.findall(PHONE_RE, text or "")))[:5]
    r["emails"] = sorted(set(e for e in re.findall(EMAIL_RE, allt) if not re.search(r"\.(png|jpg|svg|webp)$|sentry|example|wixpress", e, re.I)))[:4]
    low = (text or "").lower()
    r["has_form"] = bool(re.search(r"<form\b", page, re.I))
    r["booking"] = bool(re.search(r"запис|онлайн-запис|забронир|yclients|dikidi|booking|altegio", low + page.lower()))
    r["prices"] = bool(re.search(r"цен|прайс|стоимост|₸|тг\b|руб|₽", low))
    r["shop"] = bool(re.search(r"корзин|в корзину|add to cart|оформить заказ", low))
    r["analytics"] = [n for n, rx in [("Яндекс.Метрика", r"mc\.yandex|metrika"), ("Google Analytics", r"googletagmanager|google-analytics|gtag\("), ("Meta Pixel", r"fbq\(|connect\.facebook\.net")] if re.search(rx, page, re.I)]
    r["mobile_viewport"] = bool(re.search(r'name=["\']viewport', page, re.I))
    r["text_len"] = len(text or "")
    # битые ссылки (скрипт скилла check_links.py)
    out, err = run_script("check_links.py", str(f), final, timeout=120)
    if out is not None:
        bad = [l for l in out.splitlines() if l.startswith("!!")]
        r["links_checked"], r["broken_links"] = len(out.splitlines()), bad[:8]
    else: r["links_error"] = err
    return r

def parse_2gis_search(out):
    rows = []
    for line in (out or "").splitlines():
        p = [x.strip() for x in line.split(" | ")]
        if len(p) == 5 and p[4].isdigit(): rows.append({"rating": p[0], "reviews": p[1], "name": p[2], "address": p[3], "id": p[4]})
    return rows

def research_2gis(lead, slug):
    out, err = run_script("maps_card.py", "2gis-search", lead["name"], "--city", slug, "--top", "8", timeout=60)
    cands = parse_2gis_search(out)
    if not cands: return {"error": "не найдено в 2ГИС" if (not err or "HTTP 404" in err) else err}
    addr = norm(lead.get("address"))
    best = None
    for c in cands:
        if name_match(lead["name"], c["name"]):
            if addr and any(w in norm(c["address"]) for w in addr.split() if len(w) > 3 and not w.isdigit()): best = c; break
            best = best or c
    if not best: return {"error": "в 2ГИС нет точного совпадения по названию", "candidates": [f'{c["name"]} — {c["address"]}' for c in cands[:3]]}
    time.sleep(1.5)
    card, err = run_script("maps_card.py", "2gis", best["id"], "--city", slug, timeout=90)
    r = {"name": best["name"], "address": best["address"], "rating": best["rating"], "reviews": best["reviews"], "id": best["id"],
         "url": f"https://2gis.kz/{slug}/firm/{best['id']}" if slug in CITY_2GIS.values() and slug not in ("moscow","spb") else f"https://2gis.ru/{slug}/firm/{best['id']}",
         "branches_found": len([c for c in cands if name_match(lead["name"], c["name"])])}
    if card:
        g = lambda rx: (re.search(rx, card, re.M) or [None, ""])[1].strip()
        r.update(phones=g(r"^Телефоны: (.+)$"), email=g(r"^Почта: (.+)$"), site=g(r"^Сайт: (.+)$"), socials=g(r"^Соцсети и мессенджеры: (.+)$"),
                 hours=g(r"^Часы: (.+)$"), booking=g(r"^Запись: (.+)$"), own_ads=g(r"^Своя реклама в 2ГИС: (\S+)"), last90=g(r"за последние 90 дней — (\d+)"),
                 owner_answers=g(r"С ответом владельца: (\d+ из \d+)"), stars=g(r"^Оценки: (.+)$"), freshest=g(r"Самый свежий — ([\d-]+)"))
        neg = re.findall(r"^([\d-]+) \| ([12])★ \| ([^|]+) \| [^|]+ \| (.+)$", card, re.M)
        r["negative_recent"] = [{"date": d, "stars": s, "answer": a.strip(), "text": t[:180]} for d, s, a, t in neg[:3]]
    elif err: r["card_error"] = err
    return r

def research_yandex(lead):
    near = f'{lead["lon"]},{lead["lat"]}' if lead.get("lat") and lead.get("lon") else None
    args = ["yandex-search", f'{lead["name"]} {lead.get("city","")}'.strip(), "--top", "5"] + (["--near", near] if near else [])
    out, err = run_script("maps_card.py", *args, timeout=60)
    for line in (out or "").splitlines():
        p = [x.strip() for x in line.split(" | ")]
        if len(p) == 7 and p[6].isdigit() and name_match(lead["name"], p[4]):
            return {"km": p[0], "rating": p[1], "ratings": p[2], "reviews": p[3], "name": p[4], "address": p[5], "url": f"https://yandex.ru/maps/org/{p[6]}"}
    return {"error": err or "нет точного совпадения в Яндекс Картах"}

def research_telegram(url):
    m = re.match(r"https?://(?:t\.me|telegram\.me)/([A-Za-z0-9_]{4,})/?$", url)
    if not m or m.group(1).lower() in ("share", "joinchat", "addstickers"): return None
    try: _, _, page = fetch(f"https://t.me/s/{m.group(1)}")
    except Exception as e: return {"url": url, "error": str(e)}
    f = TMP / "tg.html"; f.write_text(page, encoding="utf-8")
    out, err = run_script("tg_posts.py", str(f), timeout=30)
    posts = [json.loads(l) for l in (out or "").splitlines() if l.strip().startswith("{")]
    if not posts: return {"url": url, "posts": 0, "note": "канал/чат без публичного превью (возможно, это личный аккаунт или бот)"}
    last = posts[-1]
    return {"url": url, "posts": len(posts), "last_date": last["date"], "last_text": last["text"][:200], "avg_views": int(sum(p["views"] for p in posts) / len(posts))}

def research_youtube(url):
    cid = (re.search(r"channel/(UC[\w-]+)", url) or [None, None])[1]
    try:
        if not cid:
            _, _, page = fetch(url); cid = (re.search(r'"(?:channelId|externalId)":"(UC[\w-]+)"', page) or [None, None])[1]
        if not cid: return {"url": url, "error": "не удалось определить channel_id"}
        _, _, feed = fetch(f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}")
    except Exception as e: return {"url": url, "error": str(e)}
    f = TMP / "yt.xml"; f.write_text(feed, encoding="utf-8")
    out, _ = run_script("yt_rss.py", str(f), timeout=30)
    vids = [json.loads(l) for l in (out or "").splitlines() if l.strip().startswith("{")]
    if not vids: return {"url": url, "videos": 0}
    return {"url": url, "videos": len(vids), "last_date": vids[0]["date"], "last_title": vids[0]["title"]}

# ---------------- выводы и тексты ----------------
def days_ago(d):
    try: return (datetime.date.today() - datetime.date.fromisoformat(d[:10])).days
    except Exception: return None

def hooks_for(R):
    """Зацепки-гипотезы: что видно → что предложить. Это гипотезы для проверки, а не факты о боли.
    Мелочи (битые ссылки, нет аналитики) идут в конец: по скиллу их не продают, если они не ломают заявку."""
    H = []; s = R.get("site") or {}; g = R.get("gis") or {}; soc = R["socials"]
    add = lambda kind, title, offer, ev, w: H.append({"kind": kind, "title": title, "offer": offer, "evidence": ev, "w": w})
    st = s.get("status", "")
    if not R["websites"]:
        strong = str(g.get("reviews", "")).isdigit() and int(g["reviews"]) >= 20
        add("no_site_strong" if strong else "no_site", "Нет своего сайта" + (" при сильной карточке в 2ГИС" if strong else ""),
            "сайт/лендинг с записью и ценами — забирать клиентов из поиска, а не только с карт", f"2ГИС: ★{g.get('rating')} / {g.get('reviews')} отзывов" if g.get("reviews") else "сайта нет в OSM и 2ГИС", 10)
    elif s and (st.startswith("не открывается") or st[:1] in ("4", "5")):
        add("site_down", f"Сайт {st}" if st.startswith("не открывается") else f"Сайт не открывается (HTTP {st})", "починить/перезапустить сайт — переходы с карт и рекламы сейчас теряются", s.get("url", ""), 10)
    elif s:
        if not s.get("booking") and not s.get("has_form") and not s.get("shop"):
            add("no_form", "На главной нет формы/онлайн-записи", "кнопка записи/заявки (WhatsApp, форма, онлайн-запись) — меньше потерянных обращений", s.get("final_url", ""), 7)
        if s.get("no_https"): add("no_https", "Сайт без HTTPS", "SSL-сертификат — браузер пишет «Не защищено»", s.get("final_url", ""), 4)
        if not s.get("analytics"): add("no_analytics", "Нет видимой аналитики (Метрика/GA)", "аналитика и цели — видно, сколько заявок даёт сайт", s.get("final_url", ""), 3)
        if s.get("broken_links"): add("broken", f"Битые ссылки на сайте: {len(s['broken_links'])}", "проверить путь клиента — важно, только если ломается заявка/запись", s["broken_links"][0].replace("!! ", ""), 2)
    nr = g.get("negative_recent") or []
    if any(re.search(r"не отвеча|не перезвон|не дозвон|долго отвеча|не ответил|не берут", n["text"], re.I) for n in nr):
        add("slow_reply", "В свежих отзывах жалуются, что не отвечают/не перезванивают", "автоответ и учёт обращений в WhatsApp/звонках — меньше потерянных клиентов", g.get("url", ""), 9)
    if nr and any("без ответа" in n["answer"] for n in nr):
        add("neg_unanswered", "Свежий негатив в 2ГИС без ответа владельца", "регламент ответов на отзывы", g.get("url", ""), 6)
    if g.get("rating"):
        try:
            if float(g["rating"]) < 4.3: add("low_rating", f"Рейтинг в 2ГИС {g['rating']}", "сбор отзывов у довольных клиентов и ответы на негатив", g.get("url", ""), 7)
        except ValueError: pass
    if not any(soc.get(k) for k in ("instagram", "telegram", "vk", "tiktok", "youtube", "facebook")):
        add("no_social", "Соцсетей не найдено", "витрина в Instagram/TikTok с работами, ценами и отзывами", "OSM + сайт + 2ГИС", 5)
    tg = R.get("tg") or {}
    if tg.get("last_date") and (days_ago(tg["last_date"]) or 0) > 90:
        add("tg_silent", f"Telegram-канал молчит с {tg['last_date']}", "контент-план и регулярные посты", tg.get("url", ""), 4)
    if g.get("own_ads") == "нет" and str(g.get("reviews", "")).isdigit() and int(g["reviews"]) > 50:
        add("no_2gis_ads", "Нет своей рекламы в 2ГИС при большом числе отзывов", "реклама в 2ГИС — карточка уже убеждает, не хватает показов", g.get("url", ""), 6)
    H.sort(key=lambda h: -h["w"])
    return H[:5]

def summary_for(R):
    L = [f"{R['name']} — {R.get('category') or 'организация'}, {R.get('city','')}".strip(", ")]
    s, g, y = R.get("site") or {}, R.get("gis") or {}, R.get("ya") or {}
    if s: L.append(f"Сайт {s.get('final_url', s.get('url'))}: {s.get('status')}" + (f"; «{s['title']}»" if s.get("title") else "") + (f"; {s['cms']}" if s.get("cms") else "")
                   + ("; есть запись/форма" if s.get("booking") or s.get("has_form") else "; формы/записи не видно") + (f"; аналитика: {', '.join(s['analytics'])}" if s.get("analytics") else ""))
    else: L.append("Своего сайта не найдено.")
    if g.get("rating"): L.append(f"2ГИС: ★{g['rating']}, отзывов {g['reviews']}" + (f", за 90 дней {g['last90']}" if g.get("last90") else "") + (f", ответы владельца {g['owner_answers']}" if g.get("owner_answers") else "")
                                 + (f", филиалов с таким названием: {g['branches_found']}" if g.get("branches_found", 0) > 1 else ""))
    elif g.get("error"): L.append(f"2ГИС: {g['error']}")
    if y.get("rating"): L.append(f"Яндекс Карты: ★{y['rating']}, оценок {y['ratings']}, отзывов {y['reviews']}")
    tg = R.get("tg") or {}
    if tg.get("posts"): L.append(f"Telegram: {tg['posts']} постов в превью, последний {tg['last_date']}, ~{tg['avg_views']} просмотров")
    yt = R.get("yt") or {}
    if yt.get("videos"): L.append(f"YouTube: последнее видео {yt['last_date']} «{yt['last_title'][:60]}»")
    nr = g.get("negative_recent") or []
    if nr: L.append("Свежий негатив (2ГИС): " + " / ".join(f"{n['date']} {n['stars']}★ {n['text'][:90]}" for n in nr[:2]))
    return "\n".join(L)

MSG = {
    "no_site_strong": ("Подскажите, новые клиенты к вам сейчас приходят в основном через 2ГИС или ещё и из Google/Яндекса?",
                       "по отзывам в 2ГИС видно, что вас выбирают, а своего сайта нет — тех, кто ищет в поиске, забирают соседи с сайтами."),
    "no_site": ("Подскажите, как клиенты сейчас обычно вас находят — через карты, по рекомендациям или ещё как-то?",
                "в открытых справочниках про вас почти нет информации — человеку из поиска сложно выбрать именно вас."),
    "site_down": ("Подскажите, вы в курсе, что ваш сайт сейчас не открывается?",
                  "переходы на сайт с карт и рекламы сейчас уходят в пустоту — это прямые потерянные обращения."),
    "no_form": ("Подскажите, записи к вам сейчас идут в основном по телефону?",
                "на сайте не нашёл, как сразу записаться или оставить заявку, а вечером люди чаще пишут, чем звонят."),
    "slow_reply": ("Подскажите, сколько обращений в день к вам сейчас приходит в WhatsApp и по телефону?",
                   "в свежих отзывах люди пишут, что не могли до вас достучаться — обычно это не про сервис, а про то, что заявки физически не успевают разбирать."),
    "low_rating": ("Подскажите, вы сейчас как-то работаете с отзывами на картах?",
                   "рейтинг на картах — первое, на что смотрят при выборе, и его обычно реально поднять за 1–2 месяца."),
    "no_2gis_ads": ("Подскажите, вы пробовали продвигаться в самом 2ГИС?",
                    "у вас уже много хороших отзывов — карточка убеждает, не хватает только показов."),
}
def template_message(R, sender):
    me = f"Я {sender.get('name') or '[Ваше имя]'}, {sender.get('offer') or '[чем вы занимаетесь]'}."
    h = next((h for h in R["hooks"] if h["kind"] in MSG), None)
    q, why = MSG[h["kind"]] if h else ("Подскажите, какой канал сейчас приносит вам больше всего клиентов?",
                                       "хочу понять, где у вас самое узкое место, прежде чем что-то предлагать — [допишите свою зацепку]")
    msg = f"Здравствуйте! {q}\n{me}\nСпрашиваю, потому что {why}\nМогу прислать короткий разбор на одну страницу — интересно?"
    if sender.get("contact"): msg += f"\n{sender['contact']}"
    return msg

def template_kp(R, sender):
    H = R["hooks"]
    lines = [f"Для кого: {R['name']} ({R.get('category','')}, {R.get('city','')})",
             "Что получаете: [результат в цифрах клиента — заявки/записи в месяц, часы владельца]",
             "Как (этапы → выгода):"] + [f"  {i}. {h['offer']} — потому что: {h['title']} (основание: {h['evidence']})" for i, h in enumerate(H[:3], 1)] + [
             "Почему сработает именно у вас: [1–2 довода из разведки]",
             "Расчёт: окупается N клиентами = [цена работы] ÷ [средний чек клиента]",
             "Как измерим: [заявки с сайта/карт, звонки, записи — до/после]",
             "Что нужно от вас: [доступы, фото, прайс, 30 минут на созвон]",
             f"Кто я: {sender.get('name') or '[имя]'}, {sender.get('offer') or '[чем занимаюсь]'} [кейсы]",
             "Следующий шаг: короткий созвон 15 минут / пример за 2 дня"]
    return "\n".join(lines)

def llm_draft(R, sender):
    key = os.environ.get("LLM_API_KEY") or os.environ.get("OPENAI_API_KEY")
    if not key: return None
    base = os.environ.get("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/"); model = os.environ.get("LLM_MODEL", "gpt-4o-mini")
    skill = SKILL_MD.read_text(encoding="utf-8")[:9000] if SKILL_MD.exists() else ""
    facts = {k: R.get(k) for k in ("name", "category", "city", "address", "websites", "socials", "site", "gis", "ya", "tg", "yt")}
    prompt = ("Режим «рассылка по многим» из скилла ниже: короткий разбор по фактам. Напиши по-русски первое сообщение (до 900 знаков, без ссылок и цен, "
              "приветствие + нативный вопрос в первой строке, затем «Я ...») и КП на страницу (план по пунктам; где нет данных — пропуски [в скобках]). "
              "Ничего не выдумывай, гипотезы помечай. Ответ строго JSON: {\"message\": \"...\", \"kp\": \"...\", \"hook\": \"главная зацепка одной фразой\"}.\n\n"
              f"Отправитель: {json.dumps(sender, ensure_ascii=False)}\nФакты: {json.dumps(facts, ensure_ascii=False)[:12000]}")
    body = json.dumps({"model": model, "messages": [{"role": "system", "content": skill}, {"role": "user", "content": prompt}], "temperature": 0.4,
                       "response_format": {"type": "json_object"}}).encode()
    try:
        req = urllib.request.Request(base + "/chat/completions", data=body, headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as r: j = json.load(r)
        return json.loads(j["choices"][0]["message"]["content"])
    except Exception as e:
        log("  LLM недоступна, использую шаблон:", e); return None

def wa_digits(p):
    d = re.sub(r"\D", "", p or "")
    if len(d) == 11 and d[0] == "8": d = "7" + d[1:]
    if len(d) == 10: d = "7" + d
    return d if len(d) >= 10 else ""

def research(lead, args, sender):
    R = dict(lead); R["socials"] = {k: list(v) for k, v in (lead.get("socials") or {}).items()}
    src = [lead.get("osm_url", "")]
    if lead["websites"]:
        log("  сайт:", lead["websites"][0]); R["site"] = research_site(lead["websites"][0]); src.append(lead["websites"][0])
        for k, v in (R["site"].get("socials") or {}).items(): R["socials"].setdefault(k, []); R["socials"][k] += [x for x in v if x not in R["socials"][k]]
        R["phones"] = list(dict.fromkeys(R["phones"] + R["site"].get("phones", [])))
        R["emails"] = list(dict.fromkeys(R["emails"] + R["site"].get("emails", [])))
    if not args.no_maps:
        slug = city_slug(lead.get("city"))
        log("  2ГИС:", slug); R["gis"] = research_2gis(lead, slug)
        g = R["gis"]
        if g.get("url"): src.append(g["url"])
        for u in re.findall(r"https?://\S+", (g.get("socials") or "") + " " + (g.get("site") or "")):
            u = u.rstrip(",")
            k = next((k for k, rx in SOC_RE.items() if re.match(rx, u)), None)
            if k: R["socials"].setdefault(k, []); u not in R["socials"][k] and R["socials"][k].append(u)
            elif not R["websites"]: R["websites"] = [u]
        if g.get("phones"): R["phones"] = list(dict.fromkeys(R["phones"] + re.findall(r"\+?\d{10,12}", g["phones"])))
        if g.get("email"): R["emails"] = list(dict.fromkeys(R["emails"] + [g["email"]]))
        if R["websites"] and not R.get("site"):
            log("  сайт из 2ГИС:", R["websites"][0]); R["site"] = research_site(R["websites"][0]); src.append(R["websites"][0])
            for k, v in (R["site"].get("socials") or {}).items(): R["socials"].setdefault(k, []); R["socials"][k] += [x for x in v if x not in R["socials"][k]]
        time.sleep(1.5)
        log("  Яндекс Карты"); R["ya"] = research_yandex(lead)
        if R["ya"].get("url"): src.append(R["ya"]["url"])
    for u in R["socials"].get("telegram", [])[:1]:
        log("  Telegram:", u); R["tg"] = research_telegram(u); src.append(u)
    for u in R["socials"].get("youtube", [])[:1]:
        log("  YouTube:", u); R["yt"] = research_youtube(u); src.append(u)
    seen_ph, phones = set(), []
    for p in R["phones"]:
        d = wa_digits(p)[-10:] or p
        if d not in seen_ph: seen_ph.add(d); phones.append(p)
    R["phones"] = phones
    R["hooks"] = hooks_for(R)
    R["summary"] = summary_for(R)
    d = llm_draft(R, sender) if not args.no_llm else None
    R["draft_by"] = "LLM" if d else "шаблон"
    R["message"] = (d or {}).get("message") or template_message(R, sender)
    R["kp"] = (d or {}).get("kp") or template_kp(R, sender)
    if d and d.get("hook"): R["hooks"].insert(0, {"kind": "llm", "title": d["hook"], "offer": "", "evidence": "LLM по фактам", "w": 99})
    wa = next((w for w in map(wa_digits, R["phones"]) if w), "")
    R["wa_link"] = f"https://wa.me/{wa}?text={urllib.parse.quote(R['message'])}" if wa else ""
    R["mailto"] = f"mailto:{R['emails'][0]}?subject={urllib.parse.quote('Вопрос для ' + R['name'])}&body={urllib.parse.quote(R['message'])}" if R["emails"] else ""
    R["sources"] = [s for s in dict.fromkeys(src) if s]
    return R

COLS = [("Название", lambda R: R["name"]), ("Категория", lambda R: R.get("category", "")), ("Город", lambda R: R.get("city", "")), ("Адрес", lambda R: R.get("address", "")),
    ("Телефоны", lambda R: ", ".join(R["phones"])), ("Email", lambda R: ", ".join(R["emails"])), ("Сайт", lambda R: " ".join(R["websites"])),
    ("Сайт: статус", lambda R: (R.get("site") or {}).get("status", "нет сайта")), ("Сайт: заголовок", lambda R: (R.get("site") or {}).get("title", "")),
    ("Сайт: CMS", lambda R: (R.get("site") or {}).get("cms", "")), ("Сайт: запись/форма", lambda R: "" if not R.get("site") else ("да" if (R["site"].get("booking") or R["site"].get("has_form")) else "не видно")),
    ("Сайт: битых ссылок", lambda R: len((R.get("site") or {}).get("broken_links", [])) if R.get("site") else ""),
    ("Instagram", lambda R: " ".join(R["socials"].get("instagram", []))), ("Telegram", lambda R: " ".join(R["socials"].get("telegram", []))),
    ("WhatsApp", lambda R: " ".join(R["socials"].get("whatsapp", []))), ("VK", lambda R: " ".join(R["socials"].get("vk", []))),
    ("Другие соцсети", lambda R: " ".join(u for k, v in R["socials"].items() if k not in ("instagram", "telegram", "whatsapp", "vk") for u in v)),
    ("2ГИС рейтинг", lambda R: (R.get("gis") or {}).get("rating", "")), ("2ГИС отзывов", lambda R: (R.get("gis") or {}).get("reviews", "")),
    ("2ГИС отзывов за 90 дн", lambda R: (R.get("gis") or {}).get("last90", "")), ("2ГИС ответы владельца", lambda R: (R.get("gis") or {}).get("owner_answers", "")),
    ("2ГИС ссылка", lambda R: (R.get("gis") or {}).get("url", "") or (R.get("gis") or {}).get("error", "")),
    ("Яндекс рейтинг", lambda R: (R.get("ya") or {}).get("rating", "")), ("Яндекс отзывов", lambda R: (R.get("ya") or {}).get("reviews", "")),
    ("Сводка ресёрча", lambda R: R["summary"]), ("Зацепки (гипотезы)", lambda R: "\n".join(f"{i}. {h['title']}" + (f" → {h['offer']}" if h['offer'] else "") for i, h in enumerate(R["hooks"], 1))),
    ("Первое сообщение", lambda R: R["message"]), ("Черновик написан", lambda R: R["draft_by"]), ("WhatsApp с текстом", lambda R: R["wa_link"]), ("Письмо (mailto)", lambda R: R["mailto"]),
    ("КП (план)", lambda R: R["kp"]), ("Источники", lambda R: "\n".join(R["sources"]))]

def write_outputs(results, out):
    out.mkdir(parents=True, exist_ok=True)
    rows = [[f(R) for _, f in COLS] for R in results]
    with open(out / "research.csv", "w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh, delimiter=";"); w.writerow([c for c, _ in COLS]); w.writerows(rows)
    (out / "research.json").write_text(json.dumps(results, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    rep = out / "reports"; rep.mkdir(exist_ok=True)
    for i, R in enumerate(results, 1):
        fn = rep / f"{i:02d}_{re.sub(r'[^0-9A-Za-zА-Яа-яЁё]+', '_', R['name'])[:40]}.md"
        fn.write_text(f"# {R['name']}\n\n## Разведка\n{R['summary']}\n\n## Зацепки (гипотезы — проверить)\n" +
                      "\n".join(f"{i}. **{h['title']}** → {h['offer']} _(основание: {h['evidence']})_" for i, h in enumerate(R["hooks"], 1)) +
                      f"\n\n## Первое сообщение ({R['draft_by']})\n```\n{R['message']}\n```\n" + (f"\n[Открыть в WhatsApp]({R['wa_link']})\n" if R["wa_link"] else "") +
                      f"\n## КП — план на страницу\n```\n{R['kp']}\n```\n\n## Источники\n" + "\n".join(f"- {s}" for s in R["sources"]) + "\n", encoding="utf-8")
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font, PatternFill
        wb = Workbook(); ws = wb.active; ws.title = "Ресёрч лидов"
        ws.append([c for c, _ in COLS])
        for r in rows: ws.append([str(x) if x is not None else "" for x in r])
        wide = {"Сводка ресёрча": 60, "Зацепки (гипотезы)": 55, "Первое сообщение": 60, "КП (план)": 60, "Источники": 40, "Адрес": 30, "Название": 28}
        for i, (c, _) in enumerate(COLS, 1):
            col = ws.cell(1, i).column_letter; ws.column_dimensions[col].width = wide.get(c, 18)
            ws.cell(1, i).font = Font(bold=True, color="FFFFFF"); ws.cell(1, i).fill = PatternFill("solid", fgColor="FF5A1F")
        for row in ws.iter_rows(min_row=2):
            for c in row: c.alignment = Alignment(wrap_text=True, vertical="top")
        ws.freeze_panes = "B2"; ws.auto_filter.ref = ws.dimensions
        wb.save(out / "research.xlsx"); return True
    except ImportError:
        log("openpyxl не установлен — XLSX пропущен (pip install openpyxl)"); return False

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("leads", help="leads.json или leads.csv, выгруженный с сайта «Охотник»")
    ap.add_argument("--out", help="папка результата (по умолчанию research/results/<дата>)")
    ap.add_argument("--name", help="ваше имя для сообщения"); ap.add_argument("--offer", help="чем вы занимаетесь"); ap.add_argument("--contact", help="ваш контакт")
    ap.add_argument("--limit", type=int, default=30, help="максимум лидов за запуск (по умолчанию 30)")
    ap.add_argument("--run-id", default="", help="ID запуска (папка run_<id>, запись в results/index.json)")
    ap.add_argument("--no-maps", action="store_true", help="не ходить в 2ГИС и Яндекс Карты"); ap.add_argument("--no-llm", action="store_true", help="не использовать LLM даже при наличии ключа")
    args = ap.parse_args()
    leads, meta = load_leads(args.leads)
    s0 = meta.get("sender") or {}
    sender = {"name": args.name or s0.get("name", ""), "offer": args.offer or s0.get("offer", ""), "contact": args.contact or s0.get("contact", "")}
    out = Path(args.out) if args.out else ROOT / "results" / (f"run_{args.run_id}" if args.run_id else datetime.datetime.now().strftime("%Y-%m-%d_%H%M"))
    if not SCRIPTS.exists(): log("ВНИМАНИЕ: подмодуль prospect-research-kp не загружен (git submodule update --init) — часть проверок будет пропущена.")
    results = []
    for i, lead in enumerate(leads[:args.limit], 1):
        log(f"[{i}/{min(len(leads), args.limit)}] {lead.get('name')}")
        try: results.append(research(lead, args, sender))
        except Exception as e:
            log("  ошибка:", e); R = dict(lead); R.update(socials=lead.get("socials") or {}, hooks=[], summary=f"ошибка ресёрча: {e}", message=template_message({**R, "hooks": []}, sender),
                                         kp="", draft_by="шаблон", wa_link="", mailto="", sources=[lead.get("osm_url", "")]); results.append(R)
    xlsx = write_outputs(results, out)
    meta_out = {"run_id": args.run_id, "dir": out.name, "finished_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
                "city": meta.get("city", ""), "query": meta.get("query", ""), "count": len(results), "names": [R["name"] for R in results][:30],
                "xlsx": bool(xlsx), "draft_by": sorted({R["draft_by"] for R in results})}
    (out / "meta.json").write_text(json.dumps(meta_out, ensure_ascii=False, indent=1), encoding="utf-8")
    idx_path = ROOT / "results" / "index.json"
    if out.parent.resolve() == idx_path.parent.resolve():
        try: idx = json.loads(idx_path.read_text(encoding="utf-8"))
        except Exception: idx = []
        idx = [m for m in idx if m.get("dir") != out.name] + [meta_out]
        idx_path.write_text(json.dumps(idx[-200:], ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Готово, лидов: {len(results)} → {out}/research.csv" + (", research.xlsx" if xlsx else "") + ", research.json, reports/*.md")

if __name__ == "__main__":
    main()

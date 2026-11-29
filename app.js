/* Охотник — сканер организаций. Чистый клиентский JS: Nominatim + Overpass (OpenStreetMap). */
(() => {
"use strict";
const $ = s => document.querySelector(s);
const OVERPASS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];
const NOMINATIM = "https://nominatim.openstreetmap.org";

/* ---------- справочник категорий ---------- */
const CAT_BY_ID = {}, TAG_LABEL = {};
const sel = $("#category");
for (const grp of window.CATEGORIES) {
  const og = document.createElement("optgroup"); og.label = grp.g;
  for (const it of grp.items) {
    CAT_BY_ID[it.id] = it;
    const o = document.createElement("option"); o.value = it.id; o.textContent = it.n; og.appendChild(o);
    for (const f of it.f) { const m = f.match(/^\["([^"]+)"="([^"]+)"\]$/); if (m && !TAG_LABEL[m[1] + "=" + m[2]]) TAG_LABEL[m[1] + "=" + m[2]] = it.n; }
  }
  sel.appendChild(og);
}
Object.assign(TAG_LABEL, {
  "shop=car_repair":"Автосервис","amenity=car_repair":"Автосервис","craft=car_repair":"Автосервис",
  "shop=tyres":"Шины / шиномонтаж","shop=mobile_phone":"Телефоны / аксессуары","shop=convenience":"Магазин у дома",
  "shop=supermarket":"Супермаркет","amenity=doctors":"Врачебный кабинет","healthcare=doctor":"Врач",
  "office=notary":"Нотариус","shop=cosmetics":"Косметика","leisure=sports_centre":"Спортивный центр",
  "shop=shoes":"Обувь","shop=pastry":"Кондитерская","shop=confectionery":"Кондитерская","amenity=pub":"Паб",
  "tourism=hostel":"Хостел","tourism=guest_house":"Гостевой дом","amenity=college":"Колледж",
  "amenity=language_school":"Языковая школа","amenity=music_school":"Музыкальная школа","amenity=training":"Учебный центр",
  "shop=motorcycle_repair":"Ремонт мотоциклов","office=tax_advisor":"Налоговый консультант","shop=laundry":"Прачечная",
  "shop=copyshop":"Копицентр / печать","craft=printer":"Типография","shop=trade":"Оптовая торговля",
  "shop=doityourself":"Строймаркет","shop=computer":"Компьютеры","shop=car_parts":"Автозапчасти",
  "office=government":"Госучреждение","amenity=townhall":"Акимат / администрация","amenity=post_office":"Почта",
  "amenity=atm":"Банкомат","amenity=marketplace":"Рынок","shop=mall":"Торговый центр","shop=department_store":"Универмаг",
  "shop=kiosk":"Киоск","shop=butcher":"Мясной магазин","shop=alcohol":"Алкоголь","shop=gift":"Подарки",
  "shop=books":"Книги","shop=stationery":"Канцтовары","shop=sports":"Спорттовары","shop=toys":"Игрушки",
  "shop=variety_store":"Магазин низких цен","shop=bag":"Сумки","shop=perfumery":"Парфюмерия","shop=chemist":"Бытовая химия",
  "shop=houseware":"Товары для дома","shop=appliance":"Бытовая техника","shop=greengrocer":"Овощи и фрукты",
  "shop=beverages":"Напитки","shop=tobacco":"Табак","shop=e-cigarette":"Вейп-шоп","office=ngo":"НКО / фонд",
  "office=association":"Ассоциация","office=telecommunication":"Связь / телеком","office=financial":"Финансы",
  "amenity=bureau_de_change":"Обменный пункт","amenity=nightclub":"Ночной клуб","amenity=cinema":"Кинотеатр",
  "amenity=theatre":"Театр","amenity=place_of_worship":"Храм / мечеть","amenity=police":"Полиция",
  "amenity=parking":"Парковка","amenity=childcare":"Детский центр","leisure=playground":"Детская площадка",
  "craft=shoemaker":"Ремонт обуви","craft=tailor":"Ателье","shop=tailor":"Ателье","craft=key_cutter":"Изготовление ключей",
  "shop=car_repair;shop=tyres":"Автосервис"
});
const KEY_LABEL = { shop:"Магазин", amenity:"Учреждение", office:"Офис", craft:"Мастерская", healthcare:"Медицина", leisure:"Досуг", tourism:"Туризм" };

function categoryOf(t) {
  if (t["oh:category"]) return t["oh:category"];
  for (const k of ["shop","amenity","office","craft","healthcare","leisure","tourism","industrial"]) {
    if (t[k] && TAG_LABEL[k + "=" + t[k]]) return TAG_LABEL[k + "=" + t[k]];
  }
  for (const k of ["shop","amenity","office","craft","healthcare","leisure","tourism"]) {
    if (t[k]) return (KEY_LABEL[k] || k) + (t[k] === "yes" ? "" : ": " + t[k].replace(/_/g, " "));
  }
  return "Организация";
}

/* ---------- утилиты ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const enc = encodeURIComponent;
function plural(n, one, few, many) { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
function setStatus(html, err) { const s = $("#status"); s.innerHTML = html; s.classList.toggle("err", !!err); }
function splitVals(v) { return (v || "").split(/\s*[;,]\s*(?=[+\d(])|\s*;\s*/).map(x => x.trim()).filter(Boolean); }
function distKm(a, b, c, d) { const R = 6371, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r;
  const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
function normUrl(u) { u = (u || "").trim(); if (!u) return ""; if (!/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, ""); return u; }
function prettyUrl(u) { return u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""); }
function waNumber(p) { let d = (p || "").replace(/\D/g, ""); if (d.length === 11 && d[0] === "8") d = "7" + d.slice(1); if (d.length === 10) d = "7" + d; return d.length >= 10 ? d : ""; }

/* ---------- Nominatim (1 запрос в секунду, кэш) ---------- */
let nomChain = Promise.resolve(), nomLast = 0;
function nominatim(path) {
  const key = "nom:" + path;
  try { const c = localStorage.getItem(key); if (c) return Promise.resolve(JSON.parse(c)); } catch (e) {}
  const p = nomChain.then(async () => {
    const wait = 1100 - (Date.now() - nomLast); if (wait > 0) await sleep(wait);
    nomLast = Date.now();
    const r = await fetch(NOMINATIM + path + (path.includes("?") ? "&" : "?") + "accept-language=ru");
    if (!r.ok) throw new Error("Nominatim: HTTP " + r.status);
    const j = await r.json();
    try { localStorage.setItem(key, JSON.stringify(j)); } catch (e) {}
    return j;
  });
  nomChain = p.catch(() => {});
  return p;
}
async function geocodeCity(city) {
  const res = await nominatim("/search?format=jsonv2&limit=8&addressdetails=1&q=" + enc(city));
  if (!res.length) throw new Error("Город «" + city + "» не найден. Попробуйте написать иначе (например, «Алматы, Казахстан»).");
  const placeTypes = ["city","town","village","municipality","hamlet","suburb","state","county","district","borough","city_district"];
  const best = res.find(r => r.osm_type === "relation" && (r.category === "boundary" || r.category === "place") && placeTypes.includes(r.addresstype))
    || res.find(r => r.osm_type === "relation") || res[0];
  return best;
}

/* ---------- Overpass ---------- */
function cleanKw(s) { return s.trim().replace(/["\\]/g, "").replace(/[.*+?^${}()|[\]]/g, "."); }
/* ---------- расширение запроса: синонимы, основы слов, транслит ---------- */
const NAME_KEYS = "^(name|name:ru|name:kk|name:en|official_name|alt_name|short_name|brand|operator|description|description:ru)$";
const BIZ_KEYS = "^(shop|office|craft|amenity|industrial|company|healthcare|leisure|tourism|service|landuse)$";
const CONTACT_KEYS = "^(contact:)?(phone|mobile|website|email|instagram|whatsapp|telegram)$";
const STOP = new Set("и в во на для по с со к из от у о об а или услуги услуга компания компании фирма фирмы тоо ооо ип г город частный частные недорого дешево дёшево круглосуточно срочно 24 24/7 лучший лучшие".split(" "));
const ENDINGS = "ями ами ого его ому ему ыми ими ией иях ах ях ов ев ей ой ий ый ая яя ое ее ые ие ую юю ам ям ом ем а я ы и у ю е о ь".split(" ");
const TRL = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"ts",ч:"ch",ш:"sh",щ:"sch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya" };
const translit = w => [...w].map(c => TRL[c] ?? c).join("");
function stem(w) {
  w = w.toLowerCase().replace(/ё/g, "е");
  if (/^[a-z]+$/.test(w)) return w.length > 5 ? w.replace(/(ing|ers|er|es|s)$/, "") : w;
  for (const e of ENDINGS) if (w.length - e.length >= 4 && w.endsWith(e)) return w.slice(0, -e.length);
  return w;
}
function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length]; }
const words = s => s.toLowerCase().replace(/ё/g, "е").split(/[\s,.;:\/()«»"'+-]+/).filter(w => w && !STOP.has(w));
const GENERIC = new Set("салон ремонт продаж продажа магазин центр сервис услуг изготовлени установк мастер компани оптом заказ доставк аренд прокат".split(" "));
function catScore(it, kw) {
  const k = kw.toLowerCase().replace(/ё/g, "е").trim(); let sc = 0;
  const trig = [...it.k, it.n.toLowerCase()];
  if (it.k.includes(k)) return 100;
  for (const t of trig) if (k.length >= 4 && (t.includes(k) || (k.includes(t) && t.length >= k.length * 0.6))) sc = Math.max(sc, 80);
  let kws = words(k).map(stem).filter(x => x.length >= 3);
  const spec = kws.filter(w => !GENERIC.has(w)); if (spec.length) kws = spec;   // «ремонт холодильников» — ищем по «холодильник», не по «ремонт»
  for (const w of kws) {
    for (const t of trig) for (const tw of words(t)) {
      const ts = stem(tw);
      if (w.length >= 4 && (tw.startsWith(w) || ts === w || (ts.length >= 5 && w.length - ts.length <= 2 && w.startsWith(ts)))) sc = Math.max(sc, 60);
      else if (w.length >= 5 && lev(w, ts) <= (w.length >= 7 ? 2 : 1)) sc = Math.max(sc, 45);
    }
    for (const st of it.s || []) { const x = st.replace(/\$$/, ""); if (x.length >= 4 && w.length >= 4 && (x.startsWith(w) || (w.startsWith(x) && w.length - x.length <= 3))) sc = Math.max(sc, 55); }
  }
  return sc;
}
function expandQuery(keyword, cat) {
  const all = window.CATEGORIES.flatMap(g => g.items).filter(it => it.id !== "any_shop" && it.id !== "company");
  let used = [], sugg = [], stems = [], strong = [];
  if (cat) { used = [cat]; strong = [cat]; }
  if (keyword) {
    const ws = words(keyword);
    stems = ws.map(w => w.length <= 3 ? w + "$" : stem(w));
    if (!cat) {
      const scored = all.map(it => [it, catScore(it, keyword)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
      used = scored.filter(x => x[1] >= 50).slice(0, 4).map(x => x[0]);
      strong = scored.filter(x => x[1] >= 80).map(x => x[0]);
      sugg = scored.filter(x => x[1] < 50).slice(0, 4).map(x => x[0]);
    }
  }
  if (!keyword || !cat) for (const c of used) stems.push(...(c.s || []));
  for (const c of used) for (const r of c.rel || []) { const it = CAT_BY_ID[r]; if (it && !used.includes(it) && !sugg.includes(it)) sugg.push(it); }
  const tr = stems.filter(x => /[а-я]/.test(x) && x.length >= 5 && !x.includes(" ")).map(x => translit(x.replace(/\$$/, "")));
  stems = [...new Set([...stems, ...tr].map(x => x.toLowerCase().replace(/ё/g, "е")).filter(x => x.replace(/\$$/, "").length >= 2))].slice(0, 45);
  const src = keyword ? strong : used;   // синонимы для справочников — только у точно совпавших направлений
  const phr = src.flatMap(c => c.k).filter(t => t.includes(" ") || t.length >= 8);
  const syn = [...new Set([keyword, ...phr, ...src.flatMap(c => c.k)].filter(Boolean).map(t => t.trim()))].filter((t, i, a) => a.findIndex(x => x.toLowerCase() === t.toLowerCase()) === i).slice(0, 8);
  return { used, sugg: sugg.slice(0, 6), stems, syn };
}
function stemRx(stems) {
  const parts = stems.map(s => { const end = s.endsWith("$"); let e = cleanKw(s.replace(/\$$/, "")).replace(/е/g, "[её]"); return end ? e + "([^а-яёa-z0-9]|$)" : e; });
  return `(^|[^а-яёa-z0-9])(${parts.join("|")})`;
}
function buildQuery(o) {
  let scope;
  if (o.radius > 0) scope = `(around:${o.radius},${o.lat},${o.lon})`;
  else scope = `(${o.bbox.join(",")})`;
  const named = o.named ? '["name"]' : "";
  // Фильтры «с сайтом / телефоном / соцсетями» — прямо в запросе (декартово произведение вариантов ключей).
  let req = [""];
  const mul = alts => { req = req.flatMap(a => alts.map(b => a + b)); };
  if (o.fSite) mul(['["website"]', '["contact:website"]']);
  if (o.fPhone) mul(['["phone"]', '["contact:phone"]', '["contact:mobile"]']);
  if (o.fSocial) mul(['[~"^(contact:)?(instagram|facebook|vk|telegram|whatsapp|youtube|tiktok|ok)$"~"."]']);
  const lines = [], add = l => { for (const r of req) lines.push(l.replace(/^nwr/, "nwr" + r)); };
  const x = o.exp;
  if (o.cat && o.keyword) {           // направление + слово = пересечение
    const kwF = `[~"${NAME_KEYS}"~"${stemRx(words(o.keyword).map(w => w.length <= 3 ? w + "$" : stem(w)))}",i]`;
    for (const f of o.cat.f) add(`nwr${f}${kwF}${scope};`);
  } else {
    for (const c of x.used) for (const f of c.f) add(`nwr${f}${named}${scope};`);
    if (x.stems.length) {
      const rx = `[~"${NAME_KEYS}"~"${stemRx(x.stems)}",i]`;
      add(`nwr${rx}[~"${BIZ_KEYS}"~"."]${scope};`);
      add(`nwr${rx}[~"${CONTACT_KEYS}"~"."]${scope};`);
    }
  }
  return `[out:json][timeout:90];\n(\n${lines.join("\n")}\n);\nout center tags ${o.cap};`;
}
// «Хеджированный» запрос: начинаем с первого сервера, если он молчит 9 с — параллельно подключаем следующий.
async function overpass(q, onTry) {
  try { return await overpassRound(q, onTry); }
  catch (e) { onTry && onTry(-1); await sleep(3000); return await overpassRound(q, onTry); } // второй круг по всем серверам
}
function overpassRound(q, onTry) {
  return new Promise((resolve, reject) => {
    const ctls = []; let done = false, failed = 0, started = 0, lastErr = null, timer = null;
    const finishErr = () => { if (!done && failed === OVERPASS.length) { done = true;
      reject(new Error("Серверы OpenStreetMap не ответили (" + (lastErr && lastErr.message) + "). Попробуйте ещё раз через минуту или уменьшите область.")); } };
    const startNext = () => {
      if (done || started >= OVERPASS.length) return;
      const i = started++, url = OVERPASS[i], ctl = new AbortController(); ctls.push(ctl);
      onTry && onTry(i, url);
      const t = setTimeout(() => ctl.abort(), 110000);
      clearTimeout(timer); timer = setTimeout(startNext, 7000);
      fetch(url, { method: "POST", body: "data=" + enc(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctl.signal })
        .then(async r => { if (!r.ok) throw new Error("HTTP " + r.status); const j = await r.json();
          if (j.remark && /error|timed out|out of memory/i.test(j.remark) && !(j.elements || []).length) throw new Error(j.remark.slice(0, 120));
          return j; })
        .then(j => { if (done) return; done = true; clearTimeout(timer); ctls.forEach(c => c !== ctl && c.abort()); resolve(j); })
        .catch(e => { if (done) return; lastErr = e; failed++; console.warn("Overpass", url, e.message); clearTimeout(timer); startNext(); finishErr(); })
        .finally(() => clearTimeout(t));
    };
    startNext();
  });
}

/* ---------- разбор организации ---------- */
const SOC = [
  ["instagram","Instagram", v => /^https?:|\.com/i.test(v) ? normUrl(v) : "https://instagram.com/" + v.replace(/^@/, "")],
  ["facebook","Facebook", v => /^https?:|\.com/i.test(v) ? normUrl(v) : "https://facebook.com/" + v.replace(/^@/, "")],
  ["vk","VK", v => /^https?:|vk\.com/i.test(v) ? normUrl(v) : "https://vk.com/" + v.replace(/^@/, "")],
  ["telegram","Telegram", v => /^https?:|t\.me/i.test(v) ? normUrl(v) : "https://t.me/" + v.replace(/^@/, "")],
  ["whatsapp","WhatsApp", v => /^https?:|wa\.me/i.test(v) ? normUrl(v) : (waNumber(v) ? "https://wa.me/" + waNumber(v) : "")],
  ["youtube","YouTube", v => /^https?:|youtu/i.test(v) ? normUrl(v) : "https://youtube.com/@" + v.replace(/^@/, "")],
  ["tiktok","TikTok", v => /^https?:|tiktok/i.test(v) ? normUrl(v) : "https://tiktok.com/@" + v.replace(/^@/, "")],
  ["twitter","X / Twitter", v => /^https?:|twitter|x\.com/i.test(v) ? normUrl(v) : "https://x.com/" + v.replace(/^@/, "")],
  ["ok","Одноклассники", v => /^https?:|ok\.ru/i.test(v) ? normUrl(v) : "https://ok.ru/" + v],
  ["linkedin","LinkedIn", v => normUrl(v)]
];
const SOC_DOMAINS = [["instagram","instagram.com"],["facebook","facebook.com"],["vk","vk.com"],["telegram","t.me"],["whatsapp","wa.me"],["youtube","youtube.com"],["tiktok","tiktok.com"],["twitter","twitter.com"],["ok","ok.ru"],["linkedin","linkedin.com"]];
const DAYS = { Mo:"Пн",Tu:"Вт",We:"Ср",Th:"Чт",Fr:"Пт",Sa:"Сб",Su:"Вс",PH:"праздники",off:"выходной",closed:"закрыто" };
function hoursRu(h) { if (!h) return ""; if (h.trim() === "24/7") return "Круглосуточно"; return h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off|closed)\b/g, m => DAYS[m]).replace(/;\s*/g, "; "); }

function parse(el, ctx) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  const name = t["name:ru"] || t.name || t.brand || t.operator || "Без названия";
  const alt = [t.name, t["name:kk"], t["name:en"], t.official_name].filter(x => x && x !== name);
  const street = [t["addr:street"] || t["addr:place"], t["addr:housenumber"]].filter(Boolean).join(", ");
  let address = t["addr:full"] || [t["addr:city"], t["addr:district"] || t["addr:suburb"], street].filter(Boolean).join(", ");
  const addrExtra = [t["addr:floor"] || t.level ? "этаж " + (t["addr:floor"] || t.level) : "", t["addr:unit"] || t["addr:door"] ? "офис " + (t["addr:unit"] || t["addr:door"]) : "", t["addr:postcode"] ? "индекс " + t["addr:postcode"] : ""].filter(Boolean).join(", ");
  const phones = [...new Set(["phone","contact:phone","mobile","contact:mobile","phone:mobile","contact:phone:mobile"].flatMap(k => splitVals(t[k])))];
  const emails = [...new Set(["email","contact:email"].flatMap(k => splitVals(t[k])))];
  const socials = [];
  const addSoc = (key, url) => { if (url && !socials.some(s => s.url === url)) { const d = SOC.find(s => s[0] === key); socials.push({ key, label: d ? d[1] : key, url }); } };
  for (const [k, , fn] of SOC) for (const tk of ["contact:" + k, k]) for (const v of splitVals(t[tk])) addSoc(k, fn(v));
  const websites = [];
  for (const k of ["website","contact:website","url","brand:website"]) for (const v of splitVals(t[k])) {
    const u = normUrl(v); const sd = SOC_DOMAINS.find(([, d]) => u.toLowerCase().includes(d));
    if (sd) addSoc(sd[0], u); else if (!websites.includes(u)) websites.push(u);
  }
  if (!socials.some(s => s.key === "whatsapp") && t["contact:whatsapp"] === undefined && t.whatsapp === undefined) { /* WhatsApp предлагается по номеру в карточке */ }
  const desc = t["description:ru"] || t.description || "";
  const extra = [];
  if (t.cuisine) extra.push(["🍽", "Кухня: " + t.cuisine.replace(/_/g, " ").replace(/;/g, ", ")]);
  if (t.operator && t.operator !== name) extra.push(["🏢", "Оператор: " + t.operator]);
  if (t.brand && t.brand !== name) extra.push(["🏷", "Бренд: " + t.brand]);
  if (t["service:vehicle:tyres"] === "yes") extra.push(["🛞", "Есть шиномонтаж"]);
  const pay = Object.keys(t).filter(k => k.startsWith("payment:") && t[k] === "yes").map(k => k.slice(8));
  if (pay.length) extra.push(["💳", "Оплата: " + pay.join(", ")]);
  if (t.check_date) extra.push(["✔️", "Проверено в OSM: " + t.check_date]);
  const o = { id: el.type + "/" + el.id, type: el.type, osmId: el.id, lat, lon, name, alt, category: categoryOf(t), address, addrExtra,
    phones, emails, websites, socials, hours: hoursRu(t.opening_hours || t["contact:opening_hours"]), desc, extra, tags: t };
  o.src = [el.src || "osm"]; o.ext = el.url ? { [el.src]: el.url } : {}; o.rating = el.rating ?? null; o.reviews = el.reviews ?? null;
  o.osm = !el.src || el.src === "osm" || el.src === "nominatim" || el.src === "photon";
  o.dist = (lat != null && ctx.lat != null) ? distKm(ctx.lat, ctx.lon, lat, lon) : null;
  o.score = (o.rating ? 1 : 0) + (websites.length ? 3 : 0) + (phones.length ? 3 : 0) + (socials.length ? 2 : 0) + (emails.length ? 1 : 0) + (address ? 1 : 0) + (o.hours ? 1 : 0) + (desc ? 1 : 0) + (t.name ? 1 : 0);
  return o;
}

/* ---------- состояние / рендер ---------- */
let STATE = { all: [], shown: [], ctx: null, selected: new Set() }, map, layer;
function initMap() {
  if (map) return;
  map = L.map("map", { scrollWheelZoom: false });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>'); // без флага в подписи
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
  layer = L.layerGroup().addTo(map);
}
function tld(cc) { return ({ kz: "kz", ru: "ru", kg: "kg", uz: "uz", by: "by", az: "az", am: "am", ge: "com", ua: "ua" })[cc] || "com"; }
function yTld(cc) { return ({ kz: "kz", by: "by", uz: "uz", tr: "com.tr" })[cc] || "ru"; }

function deepLinks(ctx) {
  const q = (ctx.what + " " + ctx.cityName).trim(), cc = ctx.cc;
  const L_ = [
    ["🗺 2GIS", `https://2gis.${tld(cc)}/search/${enc(ctx.what)}?m=${ctx.lon},${ctx.lat}/12`],
    ["📍 Google Карты", `https://www.google.com/maps/search/${enc(q)}/@${ctx.lat},${ctx.lon},12z`],
    ["🟡 Яндекс Карты", `https://yandex.${yTld(cc)}/maps/?text=${enc(q)}&ll=${ctx.lon},${ctx.lat}&z=12`],
    ["🔍 Google", `https://www.google.com/search?q=${enc(q)}`],
    ["🌐 Сайты компаний", `https://www.google.com/search?q=${enc(q + " официальный сайт телефон")}`],
    ["📸 Instagram", `https://www.google.com/search?q=${enc("site:instagram.com " + q)}`],
    ["✈️ Telegram", `https://www.google.com/search?q=${enc("site:t.me " + q)}`],
    ["🟦 VK", `https://vk.com/search?c%5Bq%5D=${enc(q)}&c%5Bsection%5D=communities`],
    ["🔎 Яндекс", `https://yandex.${yTld(cc)}/search/?text=${enc(q)}`]
  ];
  $("#deepLinks").innerHTML = L_.map(([n, u]) => `<a class="chip" target="_blank" rel="noopener" href="${esc(u)}">${n}</a>`).join("");
  $("#deep").classList.remove("hidden");
}

const SRC_LABEL = { osm: "OSM", nominatim: "OSM·поиск", photon: "Photon", "2gis": "2ГИС", "2gisapi": "2ГИС", yandex: "Яндекс", google: "Google Карты" };
function cardHtml(o, i) {
  const ctx = STATE.ctx, cc = ctx.cc;
  const nm = o.tags.name ? o.name : "";
  const qName = (nm || o.category) + " " + ctx.cityName;
  const rows = [];
  if (o.address || o.addrExtra) rows.push(["📍", esc([o.address, o.addrExtra].filter(Boolean).join(" · "))]);
  else rows.push(["📍", `<span class="muted">адрес не указан</span> <button type="button" class="linkish" data-rev="${i}">определить по карте</button>`]);
  if (o.phones.length) rows.push(["📞", o.phones.map(p => { const w = waNumber(p);
    return `<a href="tel:${esc(p.replace(/[^\d+]/g, ""))}">${esc(p)}</a>` + (w ? ` · <a target="_blank" rel="noopener" href="https://wa.me/${w}">WhatsApp</a>` : ""); }).join("<br>")]);
  if (o.websites.length) rows.push(["🌐", o.websites.map(u => `<a target="_blank" rel="noopener" href="${esc(u)}">${esc(prettyUrl(u))}</a>`).join("<br>")]);
  if (o.emails.length) rows.push(["✉️", o.emails.map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join(", ")]);
  if (o.hours) rows.push(["🕒", esc(o.hours)]);
  for (const [ic, tx] of o.extra) rows.push([ic, esc(tx)]);
  if (o.dist != null) rows.push(["📏", o.dist.toFixed(1) + " км от центра поиска"]);
  const ll = o.lat != null ? `${o.lat},${o.lon}` : enc(o.name + " " + ctx.cityName);
  const links = [
    ["Найти в Google", `https://www.google.com/search?q=${enc(qName)}`],
    ["в 2GIS", `https://2gis.${tld(cc)}/search/${enc(nm || o.category)}?m=${o.lon},${o.lat}/17`],
    ["в Instagram", `https://www.google.com/search?q=${enc("site:instagram.com " + qName)}`],
    ["Google Карты", `https://www.google.com/maps/search/?api=1&query=${ll}`],
    ["Яндекс Карты", `https://yandex.${yTld(cc)}/maps/?pt=${o.lon},${o.lat}&z=17&l=map`],
    ...(o.osm ? [["OSM", `https://www.openstreetmap.org/${o.type}/${o.osmId}`]] : [])
  ];
  for (const [k, u] of Object.entries(o.ext || {})) if (u) links.unshift([SRC_LABEL[k] ? "Открыть в " + SRC_LABEL[k] : k, u]);
  const tagRows = Object.entries(o.tags).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("");
  const isSel = STATE.selected.has(o.id);
  return `<article class="card${isSel ? " sel" : ""}" id="c${i}">
    <div class="cardtop"><span class="cat">${esc(o.category)}</span><label class="pick"><input type="checkbox" data-pick="${i}"${isSel ? " checked" : ""}> в лиды</label></div>
    <h3>${esc(o.name)}</h3>
    <div class="srcs">${o.src.map(k => `<span class="sb ${k}">${SRC_LABEL[k] || k}</span>`).join("")}${o.rating ? `<span class="rt">★ ${esc(o.rating)}${o.reviews ? " · " + esc(o.reviews) + " отз." : ""}</span>` : ""}</div>
    ${o.alt.length ? `<div class="muted" style="margin:0;font-size:13px">${esc(o.alt.join(" · "))}</div>` : ""}
    <div class="badges">
      <span class="b ${o.websites.length ? "on" : ""}">сайт</span><span class="b ${o.phones.length ? "on" : ""}">телефон</span>
      <span class="b ${o.socials.length ? "on" : ""}">соцсети</span><span class="b ${o.emails.length ? "on" : ""}">email</span><span class="b ${o.hours ? "on" : ""}">часы</span>
    </div>
    ${o.desc ? `<div class="desc">${esc(o.desc)}</div>` : ""}
    ${rows.map(([ic, v]) => `<div class="row"><span class="ic">${ic}</span><span class="v">${v}</span></div>`).join("")}
    ${o.socials.length ? `<div class="socials">${o.socials.map(s => `<a class="soc ${s.key}" target="_blank" rel="noopener" href="${esc(s.url)}">${esc(s.label)}</a>`).join("")}</div>` : ""}
    <div class="links"><button type="button" data-msg="${i}">✍️ Готовое сообщение</button><button type="button" data-fly="${i}">🗺 На карте</button>${links.map(([n, u]) => `<a target="_blank" rel="noopener" href="${esc(u)}">${n}</a>`).join("")}</div>
    <details class="tags"><summary>Все данные OSM (${Object.keys(o.tags).length})</summary><table>${tagRows}</table></details>
  </article>`;
}

function applyView() {
  const ft = $("#filterText").value.trim().toLowerCase();
  const fs = $("#fSite").checked, fp = $("#fPhone").checked, fso = $("#fSocial").checked;
  const limit = +$("#limit").value;
  let arr = STATE.all.filter(o => (!fs || o.websites.length) && (!fp || o.phones.length) && (!fso || o.socials.length));
  if (ft) arr = arr.filter(o => [o.name, o.alt.join(" "), o.category, o.address, o.desc, o.phones.join(" "), o.websites.join(" ")].join(" ").toLowerCase().includes(ft));
  const s = $("#sort").value;
  arr.sort(s === "name" ? (a, b) => a.name.localeCompare(b.name, "ru") : s === "dist" ? (a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9) : (a, b) => b.score - a.score || a.name.localeCompare(b.name, "ru"));
  const total = arr.length;
  arr = arr.slice(0, limit);
  STATE.shown = arr;
  $("#list").innerHTML = arr.length ? arr.map(cardHtml).join("") : `<div class="empty">Ничего не найдено по этим фильтрам. Снимите фильтры или воспользуйтесь «Глубоким поиском» выше.</div>`;
  if (total > limit) $("#list").insertAdjacentHTML("beforeend", `<div class="empty">Показаны первые ${limit} из ${total}. Увеличьте «Максимум результатов» в доп. параметрах.</div>`);
  layer.clearLayers();
  const pts = [];
  arr.forEach((o, i) => { if (o.lat == null) return; pts.push([o.lat, o.lon]);
    L.circleMarker([o.lat, o.lon], { radius: 7, weight: 2, color: "#fff", fillColor: o.websites.length || o.phones.length ? "#ff5a1f" : "#1f6fff", fillOpacity: .9 })
      .bindPopup(`<b>${esc(o.name)}</b><br>${esc(o.category)}${o.address ? "<br>" + esc(o.address) : ""}${o.phones[0] ? "<br>" + esc(o.phones[0]) : ""}<br><a href="#c${i}">к карточке ↓</a>`).addTo(layer); });
  if (pts.length) map.fitBounds(pts, { padding: [25, 25], maxZoom: 16 }); else map.setView([STATE.ctx.lat, STATE.ctx.lon], 11);
  renderStats(); updSel();
}
function renderStats() {
  const a = STATE.all, c = f => a.filter(f).length;
  const st = [["Найдено", a.length + (STATE.capHit ? "+" : "")], ["С сайтом", c(o => o.websites.length)], ["С телефоном", c(o => o.phones.length)], ["С соцсетями", c(o => o.socials.length)], ["С адресом", c(o => o.address)]];
  $("#stats").innerHTML = st.map(([n, v]) => `<div class="stat"><b>${v}</b><span>${n}</span></div>`).join("");
}

/* ---------- экспорт ---------- */
const COLS = ["Название","Категория","Адрес","Телефоны","WhatsApp","Сайт","Email","Часы работы","Instagram","Facebook","VK","Telegram","Другие соцсети","Описание","Широта","Долгота","Ссылка OSM"];
function rowsOf(list) { return list.map(o => { const sc = k => o.socials.filter(s => s.key === k).map(s => s.url).join(" ");
  return [o.name, o.category, [o.address, o.addrExtra].filter(Boolean).join(", "), o.phones.join(", "), o.phones.map(waNumber).filter(Boolean).map(w => "https://wa.me/" + w).join(" "),
    o.websites.join(" "), o.emails.join(", "), o.hours, sc("instagram"), sc("facebook"), sc("vk"), sc("telegram"),
    o.socials.filter(s => !["instagram","facebook","vk","telegram"].includes(s.key)).map(s => s.url).join(" "), o.desc, o.lat, o.lon, `https://www.openstreetmap.org/${o.type}/${o.osmId}`]; }); }
function exportCsv() {
  const q = v => { v = String(v ?? ""); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const csv = "\uFEFF" + [COLS, ...rowsOf(STATE.shown)].map(r => r.map(q).join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `организации_${STATE.ctx.cityName}_${STATE.ctx.what}.csv`.replace(/[\\/:*?"<>|\s]+/g, "_"); document.body.appendChild(a); a.click(); a.remove();
}
async function copyAll() {
  const tsv = [COLS, ...rowsOf(STATE.shown)].map(r => r.map(v => String(v ?? "").replace(/[\t\n\r]+/g, " ")).join("\t")).join("\n");
  try { await navigator.clipboard.writeText(tsv); } catch (e) { const ta = document.createElement("textarea"); ta.value = tsv; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
  const b = $("#copy"), t = b.textContent; b.textContent = "✅ Скопировано (" + STATE.shown.length + ")"; setTimeout(() => b.textContent = t, 2000);
}

/* ---------- поиск ---------- */
/* ---------- дополнительные бесплатные источники (браузер) ---------- */
const BAD_CLASS = /^(highway|place|boundary|natural|waterway|railway|route|landuse|building|public_transport|bridge|junction)$/;
async function nominatimPOI(term, ctx) {
  const [s_, w, n, e] = ctx.bbox;
  const r = await nominatim(`/search?format=jsonv2&limit=40&extratags=1&namedetails=1&addressdetails=1&bounded=1&viewbox=${w},${n},${e},${s_}&q=${enc(term)}`);
  return r.filter(x => !BAD_CLASS.test(x.category) || (x.category === "landuse" && /industrial|landfill/.test(x.type)) || (x.category === "building" && x.extratags && (x.extratags.phone || x.extratags.website)))
    .map(x => { const a = x.address || {}, nd = x.namedetails || {};
      return { type: x.osm_type, id: x.osm_id, lat: +x.lat, lon: +x.lon, src: "nominatim",
        tags: { ...(x.extratags || {}), name: nd.name || x.name, "name:ru": nd["name:ru"], [x.category]: x.type, "addr:street": a.road, "addr:housenumber": a.house_number, "addr:city": a.city || a.town } }; });
}
async function photonPOI(term, ctx) {
  const [s_, w, n, e] = ctx.bbox;
  const r = await fetch(`https://photon.komoot.io/api/?limit=40&q=${enc(term)}&bbox=${w},${s_},${e},${n}`).then(r => r.ok ? r.json() : { features: [] });
  return (r.features || []).filter(f => f.properties && f.properties.name && !BAD_CLASS.test(f.properties.osm_key))
    .map(f => { const p = f.properties; return { type: ({ N: "node", W: "way", R: "relation" })[p.osm_type] || "node", id: p.osm_id, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], src: "photon",
      tags: { name: p.name, [p.osm_key]: p.osm_value, "addr:street": p.street, "addr:housenumber": p.housenumber, "addr:city": p.city } }; });
}
const DGIS_SOC = { instagram: "instagram", vkontakte: "vk", telegram: "telegram", whatsapp: "whatsapp", youtube: "youtube", facebook: "facebook", tiktok: "tiktok", odnoklassniki: "ok" };
async function dgisAPI(term, ctx, key) {
  const out = [], base = `https://catalog.api.2gis.com/3.0/items?key=${enc(key)}&type=branch&page_size=10&location=${ctx.lon},${ctx.lat}&q=${enc(term + " " + ctx.cityName)}`;
  const fields = "&fields=items.point,items.contact_groups,items.rubrics,items.reviews,items.schedule";
  for (let page = 1; page <= 3; page++) {
    let j = await fetch(base + fields + "&page=" + page).then(r => r.json());
    if (j.meta && j.meta.code !== 200 && page === 1) j = await fetch(base + "&fields=items.point,items.rubrics&page=1").then(r => r.json());
    if (!j.meta || j.meta.code !== 200) { if (page === 1) throw new Error("2ГИС API: " + ((j.meta && j.meta.error && j.meta.error.message) || "ошибка ключа")); break; }
    for (const b of (j.result && j.result.items) || []) {
      const t = { name: b.name, "addr:full": b.address_name || "", "oh:category": (b.rubrics || []).map(r => r.name).slice(0, 2).join(", ") || "Организация" };
      const ph = [], web = [], em = [];
      for (const g of b.contact_groups || []) for (const c of g.contacts || []) {
        if (c.type === "phone") ph.push(c.text || c.value); else if (c.type === "email") em.push(c.value);
        else if (c.type === "website" && (c.text || "").includes(".")) web.push((c.text.startsWith("http") ? "" : "https://") + c.text);
        else if (DGIS_SOC[c.type]) t["contact:" + DGIS_SOC[c.type]] = c.url || c.value;
      }
      if (ph.length) t.phone = ph.join("; "); if (web.length) t.website = web.join("; "); if (em.length) t.email = em.join("; ");
      out.push({ type: "2gisapi", id: String(b.id).split("_")[0], lat: b.point && b.point.lat, lon: b.point && b.point.lon, src: "2gisapi",
        url: `https://2gis.${tld(ctx.cc)}/firm/${String(b.id).split("_")[0]}`, rating: b.reviews && b.reviews.general_rating, reviews: b.reviews && b.reviews.general_review_count, tags: t });
    }
    if (((j.result && j.result.items) || []).length < 10) break;
  }
  return out;
}
// элементы «глубокого поиска» (GitHub Actions) → формат элементов OSM
function extToEl(it) {
  const t = { name: it.name, "addr:full": it.address || "", "oh:category": it.category || "Организация", description: it.description || "", opening_hours: it.hours || "" };
  if (it.phones && it.phones.length) t.phone = it.phones.join("; ");
  if (it.websites && it.websites.length) t.website = it.websites.join("; ");
  if (it.emails && it.emails.length) t.email = it.emails.join("; ");
  for (const [k, v] of Object.entries(it.socials || {})) if (v && v.length) t["contact:" + k] = v.join("; ");
  return { type: it.source, id: it.id, lat: it.lat, lon: it.lon, src: it.source, url: it.url, rating: it.rating ? Math.round(it.rating * 10) / 10 : null, reviews: it.reviews, tags: t };
}

/* ---------- объединение и дубли ---------- */
const NOISE = new Set("компания компании тоо ооо ип по вывозу вывоз мусора услуги сервис центр офис филиал головной транспортная клининговая llp ltd".split(" "));
const nameKey = n => (n || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'.,()\-–—]/g, " ").split(/\s+/).filter(w => w.length > 1 && !NOISE.has(w));
const digits = p => (p || "").replace(/\D/g, "").slice(-10);
function similar(a, b) {
  const A = nameKey(a.name), B = nameKey(b.name); if (!A.length || !B.length) return false;
  const inter = A.filter(w => B.some(x => x === w || (w.length >= 5 && (x.startsWith(w) || w.startsWith(x))))).length;
  return inter / Math.min(A.length, B.length) >= 0.6;
}
function sameOrg(a, b) {
  if (a.id === b.id) return true;
  if (a.osm && b.osm && a.type === b.type && String(a.osmId) === String(b.osmId)) return true;
  const ph = a.phones.map(digits).filter(x => x.length >= 9), shared = ph.length && b.phones.some(p => ph.includes(digits(p)));
  const near = a.lat != null && b.lat != null && distKm(a.lat, a.lon, b.lat, b.lon) < 0.25;
  return (shared && (similar(a, b) || near)) || (near && similar(a, b));
}
function mergeOrg(m, o) {
  for (const k of ["phones", "websites", "emails"]) for (const v of o[k]) if (!m[k].some(x => (k === "phones" ? digits(x) === digits(v) : x.replace(/\/$/, "").toLowerCase() === v.replace(/\/$/, "").toLowerCase()))) m[k].push(v);
  for (const sc of o.socials) if (!m.socials.some(x => x.url.replace(/\/$/, "").toLowerCase() === sc.url.replace(/\/$/, "").toLowerCase())) m.socials.push(sc);
  for (const k of o.src) if (!m.src.includes(k)) m.src.push(k);
  Object.assign(m.ext, o.ext);
  if (!m.address && o.address) m.address = o.address; if (!m.hours && o.hours) m.hours = o.hours; if (!m.desc && o.desc) m.desc = o.desc;
  if (o.rating && (!m.rating || (o.reviews || 0) > (m.reviews || 0))) { m.rating = o.rating; m.reviews = o.reviews; }
  if (m.name === "Без названия" && o.name) m.name = o.name;
  if (m.category === "Организация" && o.category) m.category = o.category;
  if (m.lat == null && o.lat != null) { m.lat = o.lat; m.lon = o.lon; m.dist = o.dist; }
  m.score = (m.rating ? 1 : 0) + (m.websites.length ? 3 : 0) + (m.phones.length ? 3 : 0) + (m.socials.length ? 2 : 0) + (m.emails.length ? 1 : 0) + (m.address ? 1 : 0) + (m.hours ? 1 : 0) + (m.desc ? 1 : 0) + 1 + m.src.length;
}
function addOrgs(list, items) { let added = 0;
  for (const o of items) { const m = list.find(x => sameOrg(x, o)); if (m) mergeOrg(m, o); else { list.push(o); added++; } }
  return added; }
window.OH_merge = (items, label) => { // вызывается «глубоким поиском»
  const parsed = items.map(extToEl).filter(e => e.tags.name).map(e => parse(e, STATE.ctx));
  const before = STATE.all.length; addOrgs(STATE.all, parsed); applyView(); renderFallback();
  return STATE.all.length - before;
};

/* ---------- поиск ---------- */
async function search(ev, override) {
  ev && ev.preventDefault && ev.preventDefault();
  if (!override) STATE.override = null;
  const city = $("#city").value.trim(), catId = $("#category").value, keyword = $("#keyword").value.trim();
  if (!city) return setStatus("Укажите город", true);
  if (!catId && !keyword && !STATE.override) return setStatus("Выберите направление или введите ключевое слово", true);
  const district = $("#district").value.trim();
  let radius = +$("#radius").value;
  const p = new URLSearchParams({ city, cat: catId, q: keyword, d: district, r: radius, lim: $("#limit").value, s: +$("#fSite").checked, p: +$("#fPhone").checked, so: +$("#fSocial").checked, n: +$("#fNamed").checked });
  history.replaceState(null, "", "#" + p.toString());
  const go = $("#go"); go.disabled = true;
  try {
    setStatus('<span class="spin"></span>Ищу город…');
    const g = await geocodeCity(city);
    const cityName = (g.name || city);
    const ctx = { cityName, cc: (g.address && g.address.country_code) || "", lat: +g.lat, lon: +g.lon, bbox: [+g.boundingbox[0], +g.boundingbox[2], +g.boundingbox[1], +g.boundingbox[3]] };
    // Поиск по границам города (bbox) — в 5–10 раз быстрее, чем по полигону области.
    const bboxKm = distKm(ctx.bbox[0], ctx.bbox[1], ctx.bbox[2], ctx.bbox[3]);
    if (!radius && (g.osm_type === "node" || bboxKm < 1)) radius = 15000;
    if (!radius && bboxKm > 400) radius = 30000; // область/страна — ограничим центром
    if (district) {
      setStatus('<span class="spin"></span>Ищу район / улицу…');
      const d = await nominatim("/search?format=jsonv2&limit=1&q=" + enc(district + ", " + cityName));
      if (d.length) { ctx.lat = +d[0].lat; ctx.lon = +d[0].lon; if (!radius) radius = 3000; }
      else setStatus("Район не найден, ищу по всему городу…");
    }
    const cat = catId ? CAT_BY_ID[catId] : null;
    let exp = expandQuery(keyword, cat);
    if (STATE.override) exp = { ...exp, ...STATE.override, syn: [...new Set([keyword, ...STATE.override.used.flatMap(c => c.k.slice(0, 3)), ...STATE.override.stems.filter(x => x.length >= 4 && !x.endsWith("$")).slice(0, 3)].filter(Boolean))].slice(0, 8) };
    ctx.what = cat ? (keyword ? cat.n.split(" /")[0] + " " + keyword : cat.n.split(" /")[0]) : (keyword || (exp.used[0] && exp.used[0].n.split(" /")[0]) || exp.stems[0] || "");
    ctx.exp = exp; ctx.radius = radius;
    STATE.ctx = ctx; STATE.exp = exp;
    const cap = Math.max(+$("#limit").value * 2, 400);
    const q = buildQuery({ ...ctx, radius, cat, keyword: STATE.override ? "" : keyword, exp, named: $("#fNamed").checked, cap,
      fSite: $("#fSite").checked, fPhone: $("#fPhone").checked, fSocial: $("#fSocial").checked });
    console.log(q);
    const t0 = Date.now();
    const terms = exp.syn.slice(0, 3);
    const counts = {};
    // параллельно: Overpass, Photon, (2ГИС API по ключу); Nominatim — по очереди (1 запрос/с)
    const key2 = (localStorage.getItem("oh:2gisKey") || "").trim();
    const side = [
      Promise.all(terms.map(t => photonPOI(t, ctx).catch(() => []))).then(r => ({ src: "photon", items: r.flat() })),
      (async () => { const r = []; for (const t of terms.slice(0, 2)) { try { r.push(...await nominatimPOI(t, ctx)); } catch (e) {} } return { src: "nominatim", items: r }; })(),
      key2 ? (async () => { const r = []; let err = ""; for (const t of terms.slice(0, 2)) { try { r.push(...await dgisAPI(t, ctx, key2)); } catch (e) { err = e.message; break; } } return { src: "2gisapi", items: r, err }; })() : Promise.resolve(null)
    ];
    const data = await overpass(q, i => setStatus(`<span class="spin"></span>Ищу «${esc(ctx.what)}» в ${esc(cityName)}: OpenStreetMap${key2 ? ", 2ГИС" : ""}, Photon, Nominatim…` + (i < 0 ? " (серверы перегружены, пробую ещё раз…)" : i ? ` (подключаю резервный сервер №${i + 1})` : "")));
    const seen = new Set(); STATE.selected.clear();
    STATE.capHit = (data.elements || []).length >= cap;
    STATE.all = [];
    counts.osm = addOrgs(STATE.all, (data.elements || []).filter(e => e.tags && !seen.has(e.type + e.id) && seen.add(e.type + e.id)).map(e => parse(e, ctx)));
    $("#resultsBox").classList.remove("hidden");
    initMap(); map.invalidateSize();
    applyView(); renderTerms(); renderFallback();
    const place = [g.name, g.address && g.address.country].filter(Boolean).join(", ") || g.display_name;
    const fin = (extra) => setStatus(`Готово: ${STATE.all.length}${STATE.capHit ? "+" : ""} ${plural(STATE.all.length, "организация", "организации", "организаций")} в «${esc(place)}» за ${((Date.now() - t0) / 1000).toFixed(1)} с · ` +
      Object.entries(counts).map(([k, v]) => `${SRC_LABEL[k] || k}: ${k === "osm" ? v : "+" + v}`).join(" · ") + (extra || ""));
    fin(" · дополняю из других источников…");
    const side2 = await Promise.all(side);
    let err2 = "";
    for (const r of side2) if (r) { const its = r.items.filter(e => e.tags && e.tags.name).map(e => parse(e, ctx)); counts[r.src] = addOrgs(STATE.all, its); if (r.err) err2 = " · ⚠️ " + r.err; }
    applyView(); renderFallback(); fin(err2);
    if (window.OH_deepAuto) window.OH_deepAuto(ctx, exp);
  } catch (e) {
    console.error(e); setStatus("⚠️ " + esc(e.message || e), true);
  } finally { go.disabled = false; }
}

/* ---------- «Искали по» и похожие направления ---------- */
function renderTerms() {
  const x = STATE.exp, box = $("#terms"); if (!x) return;
  box.innerHTML = `<div class="tl"><b>Искали по:</b> ${x.used.map(c => `<span class="tchip cat">${esc(c.n)}<button type="button" data-rmcat="${c.id}" title="убрать">×</button></span>`).join("")}
    ${x.stems.slice(0, 30).map((st, i) => `<span class="tchip">${esc(st.replace(/\$$/, ""))}<button type="button" data-rmst="${i}" title="убрать">×</button></span>`).join("")}${x.stems.length > 30 ? `<span class="muted small">+${x.stems.length - 30}</span>` : ""}
    <input id="addTerm" placeholder="+ слово" size="10"><button type="button" class="btn small" id="addTermBtn">Добавить</button></div>
    ${x.sugg.length ? `<div class="tl"><b>Похожие направления:</b> ${x.sugg.map(c => `<button type="button" class="tchip add" data-addcat="${c.id}">+ ${esc(c.n)}</button>`).join("")}</div>` : ""}`;
}
function rerun(mut) {
  const x = STATE.exp; const o = { used: [...x.used], stems: [...x.stems], sugg: [...x.sugg] }; mut(o);
  STATE.override = o; search(null, true);
}
document.addEventListener("click", e => {
  const t = e.target;
  if (t.dataset.rmcat) rerun(o => { const c = CAT_BY_ID[t.dataset.rmcat]; o.used = o.used.filter(x => x !== c); o.stems = o.stems.filter(s => !(c.s || []).includes(s)); });
  else if (t.dataset.rmst) rerun(o => o.stems.splice(+t.dataset.rmst, 1));
  else if (t.dataset.addcat) rerun(o => { const c = CAT_BY_ID[t.dataset.addcat]; o.used.push(c); o.stems.push(...(c.s || [])); o.sugg = o.sugg.filter(x => x !== c); });
  else if (t.id === "addTermBtn") { const v = $("#addTerm").value.trim(); if (v) rerun(o => o.stems.push(...words(v).map(w => w.length <= 3 ? w + "$" : stem(w)))); }
});
document.addEventListener("keydown", e => { if (e.target.id === "addTerm" && e.key === "Enter") { e.preventDefault(); $("#addTermBtn").click(); } });

/* ---------- запасные ссылки на справочники ---------- */
function renderFallback() {
  const ctx = STATE.ctx, x = STATE.exp, box = $("#fallback"); if (!ctx || !x) return;
  const n = STATE.all.length, few = n < 5, cc = ctx.cc;
  const row = q => `<div class="fbrow"><span>«${esc(q)}»</span>
    <a class="chip" target="_blank" rel="noopener" href="https://2gis.${tld(cc)}/search/${enc(q)}?m=${ctx.lon},${ctx.lat}/12">2ГИС</a>
    <a class="chip" target="_blank" rel="noopener" href="https://yandex.${yTld(cc)}/maps/?text=${enc(q + " " + ctx.cityName)}&ll=${ctx.lon},${ctx.lat}&z=12">Яндекс Карты</a>
    <a class="chip" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${enc(q + " " + ctx.cityName)}/@${ctx.lat},${ctx.lon},12z">Google Карты</a></div>`;
  box.className = few ? "panel fb big" : "fb small";
  box.innerHTML = few
    ? `<h2>${n ? "Нашлось мало" : "В открытых данных ничего не нашлось"} — так бывает</h2>
       <p class="small">OpenStreetMap и его поиск знают далеко не все компании, особенно в Казахстане. Нажмите <b>«🌐 Глубокий поиск»</b> ниже — сайт сам соберёт организации из Google Карт, 2ГИС и Яндекс Карт и добавит их в этот список. Или откройте справочник сразу:</p>
       ${x.syn.slice(0, 6).map(row).join("")}`
    : `<details><summary>Открыть этот запрос в 2ГИС / Яндекс / Google Картах</summary>${x.syn.slice(0, 6).map(row).join("")}</details>`;
}

/* ---------- готовое сообщение (шаблон, отправляете вы сами) ---------- */
const ME_KEYS = ["myName", "myOffer", "myContact"];
for (const k of ME_KEYS) { const el = $("#" + k); el.value = localStorage.getItem("oh:" + k) || ""; el.addEventListener("input", () => localStorage.setItem("oh:" + k, el.value.trim())); }
{ const el = $("#key2gis"); el.value = localStorage.getItem("oh:2gisKey") || ""; el.addEventListener("input", () => el.value.trim() ? localStorage.setItem("oh:2gisKey", el.value.trim()) : localStorage.removeItem("oh:2gisKey")); }
function me() { return { name: $("#myName").value.trim() || "[Ваше имя]", offer: $("#myOffer").value.trim() || "[чем вы занимаетесь]", contact: $("#myContact").value.trim() }; }
function draftMessage(o) {
  const m = me(), nm = o.tags.name ? o.name : "", city = STATE.ctx.cityName;
  const hasSite = o.websites.length > 0, hasSoc = o.socials.length > 0, hasHours = !!o.hours;
  const insta = o.socials.find(s => s.key === "instagram"), tg = o.socials.find(s => s.key === "telegram");
  let q, why;
  if (!hasSite && hasSoc) {
    q = `Подскажите, новые клиенты к вам сейчас приходят в основном через ${insta ? "Instagram" : tg ? "Telegram" : "соцсети"} и карты, или по рекомендациям?`;
    why = `спрашиваю, потому что у ${nm ? "«" + nm + "»" : "вас"} есть соцсети, но нет своего сайта, а в ${city} по запросу «${o.category.toLowerCase()}» часть людей ищет именно в поиске и на картах.`;
  } else if (!hasSite) {
    q = `Подскажите, как клиенты сейчас обычно вас находят — через 2GIS, по сарафану или ещё как-то?`;
    why = `спрашиваю, потому что в открытых справочниках у ${nm ? "«" + nm + "»" : "вас"} почти нет контактов${o.phones.length ? "" : " и даже телефона"} — человеку, который ищет «${o.category.toLowerCase()}» в ${city}, сложно с вами связаться.`;
  } else if (!hasSoc) {
    q = `Подскажите, заявки к вам сейчас идут больше через сайт или через звонки и мессенджеры?`;
    why = `спрашиваю, потому что сайт у вас есть, а соцсетей и мессенджеров для связи в открытых данных не видно — часть клиентов в ${city} пишет только в WhatsApp/Instagram.`;
  } else {
    q = `Подскажите, какой канал сейчас приносит вам больше всего клиентов — сайт, ${insta ? "Instagram" : "соцсети"} или карты?`;
    why = `спрашиваю, потому что у вас уже есть и сайт, и соцсети — обычно в такой ситуации выгоднее усиливать то, что уже работает, чем начинать новое.`;
  }
  return `Здравствуйте! ${q}\n\nЯ ${m.name}, ${m.offer}.\n\nСпрашиваю, потому что ${why.replace(/^спрашиваю, потому что /, "")}\n\n` +
    `Могу коротко показать, что именно можно сделать для ${nm ? "«" + nm + "»" : "вас"}${hasHours ? "" : " (и как не терять обращения вне рабочего времени)"} — удобнее прислать пример сюда или созвониться на 10 минут?` +
    (m.contact ? `\n\n${m.contact}` : "");
}
function msgBlock(o, i) {
  const txt = draftMessage(o), wa = o.phones.map(waNumber).find(Boolean) || "";
  const waSoc = o.socials.find(s => s.key === "whatsapp");
  const waNum = wa || (waSoc && (waSoc.url.match(/wa\.me\/(\d+)/) || [])[1]) || "";
  return `<div class="msg" data-msgbox="${i}">
    <textarea data-txt="${i}">${esc(txt)}</textarea>
    <div class="acts">
      ${waNum ? `<a target="_blank" rel="noopener" data-wa="${waNum}" href="https://wa.me/${waNum}?text=${enc(txt)}">WhatsApp ${esc("+" + waNum)}</a>` : `<a target="_blank" rel="noopener" data-wa="" href="https://wa.me/?text=${enc(txt)}">WhatsApp (выбрать чат)</a>`}
      ${o.emails[0] ? `<a class="mail" data-mail="${esc(o.emails[0])}" href="mailto:${esc(o.emails[0])}?subject=${enc("Вопрос для " + o.name)}&body=${enc(txt)}">Email ${esc(o.emails[0])}</a>` : `<a class="mail" data-mail="" href="mailto:?subject=${enc("Вопрос для " + o.name)}&body=${enc(txt)}">Email (адрес вписать)</a>`}
      <button type="button" class="cp" data-cpmsg="${i}">📋 Копировать</button>
      <button type="button" class="rg" data-regen="${i}">↻ Обновить по моим данным</button>
    </div>
    <small>Шаблон по открытым данным: проверьте и допишите перед отправкой. Отправляете вы сами — сайт ничего не рассылает.</small>
  </div>`;
}
function syncMsgLinks(box, txt, o) {
  const a = box.querySelector("[data-wa]"); if (a) a.href = `https://wa.me/${a.dataset.wa}?text=${enc(txt)}`;
  const m = box.querySelector("[data-mail]"); if (m) m.href = `mailto:${m.dataset.mail}?subject=${enc("Вопрос для " + o.name)}&body=${enc(txt)}`;
}

/* ---------- лиды ---------- */
function updSel() { $("#selCount").textContent = STATE.selected.size; const r = $("#reconN"); if (r) r.textContent = STATE.selected.size; }
function selectedLeads() {
  const ids = STATE.selected; const list = STATE.all.filter(o => ids.has(o.id));
  return list.map(o => { const soc = {}; for (const s of o.socials) (soc[s.key] = soc[s.key] || []).push(s.url);
    return { name: o.name, category: o.category, city: STATE.ctx.cityName, country_code: STATE.ctx.cc, address: [o.address, o.addrExtra].filter(Boolean).join(", "),
      phones: o.phones, whatsapp: o.phones.map(waNumber).filter(Boolean), websites: o.websites, emails: o.emails, hours: o.hours, socials: soc,
      description: o.desc, lat: o.lat, lon: o.lon, osm_url: `https://www.openstreetmap.org/${o.type}/${o.osmId}`, draft_message: draftMessage(o) }; });
}
function download(name, data, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function leadsName(ext) { return `leads_${STATE.ctx.cityName}_${STATE.ctx.what}.${ext}`.replace(/[\\/:*?"<>|\s]+/g, "_"); }
function needSel() { if (!STATE.selected.size) { alert("Сначала отметьте организации галочкой «в лиды» (или «Выбрать все показанные»)."); return false; } return true; }
$("#selAll").addEventListener("click", () => { STATE.shown.forEach(o => STATE.selected.add(o.id)); applyView(); });
$("#selNone").addEventListener("click", () => { STATE.selected.clear(); applyView(); });
$("#leadsJson").addEventListener("click", () => { if (!needSel()) return;
  const m = me();
  download(leadsName("json"), JSON.stringify({ source: "org-hunter", exported_at: new Date().toISOString(), city: STATE.ctx.cityName, query: STATE.ctx.what,
    sender: { name: $("#myName").value.trim(), offer: $("#myOffer").value.trim(), contact: m.contact }, leads: selectedLeads() }, null, 2), "application/json"); });
$("#leadsCsv").addEventListener("click", () => { if (!needSel()) return;
  const q = v => { v = String(v ?? ""); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const sel = STATE.all.filter(o => STATE.selected.has(o.id));
  download(leadsName("csv"), "\uFEFF" + [[...COLS, "Город", "Черновик сообщения"], ...rowsOf(sel).map((r, k) => [...r, STATE.ctx.cityName, draftMessage(sel[k])])].map(r => r.map(q).join(";")).join("\r\n"), "text/csv;charset=utf-8"); });

/* ---------- события ---------- */
$("#form").addEventListener("submit", search);
let ft; $("#filterText").addEventListener("input", () => { clearTimeout(ft); ft = setTimeout(applyView, 250); });
for (const id of ["#sort", "#fSite", "#fPhone", "#fSocial", "#limit"]) $(id).addEventListener("change", () => STATE.ctx && STATE.all.length && applyView());
$("#csv").addEventListener("click", exportCsv);
$("#copy").addEventListener("click", copyAll);
$("#list").addEventListener("change", e => {
  const pk = e.target.closest("[data-pick]"); if (!pk) return;
  const o = STATE.shown[+pk.dataset.pick]; pk.checked ? STATE.selected.add(o.id) : STATE.selected.delete(o.id);
  pk.closest(".card").classList.toggle("sel", pk.checked); updSel();
});
$("#list").addEventListener("input", e => { const ta = e.target.closest("[data-txt]"); if (ta) syncMsgLinks(ta.closest(".msg"), ta.value, STATE.shown[+ta.dataset.txt]); });
$("#list").addEventListener("click", async e => {
  const mb = e.target.closest("[data-msg]");
  if (mb) { const i = +mb.dataset.msg, card = mb.closest(".card"), ex = card.querySelector(".msg");
    if (ex) ex.remove(); else card.querySelector(".links").insertAdjacentHTML("beforebegin", msgBlock(STATE.shown[i], i)); return; }
  const rg = e.target.closest("[data-regen]");
  if (rg) { const i = +rg.dataset.regen, box = rg.closest(".msg"), ta = box.querySelector("textarea"); ta.value = draftMessage(STATE.shown[i]); syncMsgLinks(box, ta.value, STATE.shown[i]); return; }
  const cp = e.target.closest("[data-cpmsg]");
  if (cp) { const ta = cp.closest(".msg").querySelector("textarea"); try { await navigator.clipboard.writeText(ta.value); } catch (er) { ta.select(); document.execCommand("copy"); }
    cp.textContent = "✅ Скопировано"; setTimeout(() => cp.textContent = "📋 Копировать", 1500); return; }
  const fly = e.target.closest("[data-fly]");
  if (fly) { const o = STATE.shown[+fly.dataset.fly]; $("#map").scrollIntoView({ behavior: "smooth", block: "center" }); map.setView([o.lat, o.lon], 17);
    layer.eachLayer(m => { const ll = m.getLatLng(); if (ll.lat === o.lat && ll.lng === o.lon) m.openPopup(); }); return; }
  const rev = e.target.closest("[data-rev]");
  if (rev) { const o = STATE.shown[+rev.dataset.rev]; rev.textContent = "определяю…"; rev.disabled = true;
    try { const r = await nominatim(`/reverse?format=jsonv2&zoom=18&lat=${o.lat}&lon=${o.lon}`);
      rev.parentElement.textContent = "≈ " + (r.display_name || "не удалось определить").split(",").slice(0, 4).join(","); o.address = o.address || ("≈ " + (r.display_name || "")); }
    catch (err) { rev.textContent = "ошибка, ещё раз"; rev.disabled = false; } }
});

window.OH = { selectedLeads, me, esc, enc, waNumber, STATE, plural, updSel };

/* восстановление из ссылки */
(function restore() {
  if (location.hash.length < 2) return;
  const p = new URLSearchParams(location.hash.slice(1));
  $("#city").value = p.get("city") || ""; $("#category").value = p.get("cat") || ""; $("#keyword").value = p.get("q") || "";
  $("#district").value = p.get("d") || ""; if (p.get("r")) $("#radius").value = p.get("r"); if (p.get("lim")) $("#limit").value = p.get("lim");
  $("#fSite").checked = p.get("s") === "1"; $("#fPhone").checked = p.get("p") === "1"; $("#fSocial").checked = p.get("so") === "1"; if (p.has("n")) $("#fNamed").checked = p.get("n") === "1";
  if (p.get("d") || p.get("r") > 0 || p.get("s") === "1" || p.get("p") === "1" || p.get("so") === "1") $(".more").open = true;
  if ($("#city").value && ($("#category").value || $("#keyword").value)) search();
})();
})();

# DámeDíly.cz

E-shop DámeDíly.cz. Prodává jen DámeDíly s.r.o. Krok 1 je kostra Next.js a schéma Supabase. Od v1.1 je minimum 2&nbsp;000&nbsp;Kč součet zboží včetně DPH, bez dopravy a služeb, a nákupní cena, původ skladu, zdroj nákupu ani reference dodavatele se nevracejí anonymovi ani zákazníkovi. Krok 2 přidává serverového klienta xAI, prompty Dílobota, maskování dodavatelů a interní endpoint `/api/dilobot`. Krok 3 přidává progresivní hledání `/api/search/stream`. Krok 4 je hlavní stránka a administrace skladu.

Zadání produktu je v [docs/MASTERPROMPT.md](docs/MASTERPROMPT.md). Dodatek Právní mantinely má přednost, včetně změny bodu 4 o scrapingu. Rozsah kostry je v [docs/zadani/krok-1.md](docs/zadani/krok-1.md).

Platby a košík tu záměrně nejsou. Obchodní podmínky, reklamace a odstoupení jsou zástupné stránky s poznámkou, že text doplní právník.

## Požadavky

- Node.js 22
- Docker
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) 3.1.0 (stejná verze jako v CI)

## Lokální spuštění

```bash
npm install
cp .env.example .env.local
```

Do `.env.local` doplňte hodnoty z `supabase status -o env` až po `supabase start`. `XAI_API_KEY` je jen na serveru a do gitu nepatří. Soubor s hodnotami se necommituje. V repozitáři zůstává jen `.env.example` bez klíče.

```bash
supabase start
npm run dev
```

Aplikace běží na [http://127.0.0.1:3000](http://127.0.0.1:3000). Úvod čte veřejný sklad `public_inventory`. Administrace je na `/admin` a bez role admin se neotevře.

Ukázkové položky (název začíná `[UKÁZKA]`) se vloží při `supabase start` / `supabase db reset` ze `supabase/seed.sql`. Stejný soubor znovu nahraje:

```bash
npm run seed:demo
```

První admin se pořád nastavuje ručně (`update profiles set role = 'admin'`). V repozitáři žádné heslo není. Fotky skladu jdou do bucketu `inventory-images`: čtení je veřejné, zápis jen pro admina.

Lokální `supabase start` používá demonstrační JWT z `supabase/config.toml`. Není to produkční tajemství a do hostovaného projektu nepatří.

## Testy

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
supabase test db
supabase status -o env > .supabase.env
set -a && source .supabase.env && set +a
npm run test:rls-api
```

- `npm test` jsou unit testy a komponentové testy (Vitest, Testing Library). xAI i dodavatele mockují. Síť ani databázi nepotřebují.
- `npm run test:e2e` je Playwright. Sám si zvedne `next dev` a ověří úvod, přepínání tabů a to, že `/admin` bez přihlášení skončí na přihlášení. Supabase k tomu nepotřebuje.
- `npm run test:live` je volitelný smoke test proti `https://api.x.ai/v1/chat/completions`. Bez `XAI_API_KEY` se přeskočí a skončí úspěchem. V CI ho pouští samostatný job, jen když je v repozitáři secret `XAI_API_KEY`.
- `supabase test db` pouští pgTAP v `supabase/tests` proti lokálnímu Postgresu.
- `npm run test:rls-api` volá Auth a PostgREST. Bez běžícího Supabase spadne, neskipuje se.

V GitHub Actions běží typecheck, lint, unit i komponentové testy a `npm run build` v jednom jobu. Samostatný job stáhne Chromium příkazem `npx playwright install chromium` a spustí Playwright. Systémové fonty přes apt se nestahují: při výpadku zrcadel Ubuntu by job spadl dřív, než testy začnou, a knihovny prohlížeče na runneru už jsou. Další job spustí lokální Supabase, pgTAP i API testy. Živý test xAI se bez secretu po kontrole klíče dál nespouští. Job Sestavení Workers spustí `opennextjs-cloudflare build` a `wrangler deploy --dry-run` a secrets k tomu nepotřebuje.

## xAI

Klient je v `lib/xai-grok.ts` a smí běžet jen na serveru. Volá `POST /v1/chat/completions` (OpenAI-kompatibilní chat completions). Dokumentace xAI novější schopnosti dává do Responses API; tenhle krok zůstává u chat completions, protože to vyžaduje zadání.

`XAI_TEXT_MODEL` a `XAI_VISION_MODEL` určují ID modelu. Když chybí, použije se `grok-4.7`, který bere text i obrázky. Model `grok-vision` v API není. Obrázek se posílá jako `image_url` s adresou `https` nebo jako `data:image/jpeg|png;base64,…` (nejvýš 20&nbsp;MiB). Strukturovaný výstup jde přes `response_format.type = json_schema` a výsledek se ještě ověří Zodem. Nástroje se předávají v poli `tools`.

`/api/dilobot` je `POST` se streamem `text/event-stream`. Tělo je `{ "messages": [{ "role": "user", "content": "…" }] }`. Systémový prompt nastavuje server, zákazník ho nepřepíše. Ve streamu je jen text odpovědi, ne interní uvažování modelu. Úvodní stránka ten stream používá. Když model neodpoví, stránka to řekne a nabídne katalog. `POST /api/dilobot/turn` po skončení streamu vrátí jen `readyForSearch` a specifikaci, aby šlo spustit hledání. Když turn selže, text z chatu zůstane a hledání se nespustí.

`POST /api/vision` čte JPEG nebo PNG a vrátí jen OEM a typ dílu, bez jistoty modelu. `POST /api/admin/vision` je totéž pro skladovou kartu (název, OEM, kategorie) a bez role admin se model nevolá. Při chybě nebo HTTP 402 stránka neslibuje výsledek a nechá ruční zadání.

Veřejná nabídka z `lib/white-label.ts` má u cizího zdroje prodejní cenu z `sellingPrice`, stav, údaj použitý/nový a dodací lhůtu. U externího zdroje je to `4–5 pracovních dní` a označení skladu netvrdí, že díl už je v ČR. Vlastní sklad uvádí, že je na provozovně, a do streamu dává uloženou `selling_price_czk`. Nákupní cena se u něj znovu nenásobí marží a do veřejné nabídky se nedostane. V typu ani v JSON nejsou `cost_price`, `source_platform`, `internal_project_tag` ani AI skóre.

## Hledání

`POST /api/search/stream` bere JSON `{ "oemNumber", "vehicle", "category", "rawQuery", "queryType" }`. Aspoň jedno z prvních čtyř polí musí být vyplněné. Odpověď je `text/event-stream`: nejdřív `first_found` a nejlevnější plně vyhovující veřejná nabídka (rozpočet `SEARCH_FIRST_BUDGET_MS`, výchozí 1,5&nbsp;s, i z cache nebo vlastního skladu), potom `searching_alternatives` a až dvě další nabídky, nakonec `completed`.

Veřejná nabídka je pořád jen `PublicOffer`. Cizí cena se přepočte denním kurzem ČNB (`https://api.cnb.cz/cnbapi/exrates/daily`) a při jeho výpadku kurzem ECB. Prodejní cena cizí nabídky jde přes `sellingPrice` (pásma marže podle nákupní ceny, nahoru na desetikoruny, na hraně pásma neklesne). Vlastní sklad bere cenu, která je uložená u položky. Fotka z cizí adresy je ve výstupu jen jako `/api/media/…`. Proxy ji stáhne s `redirect: manual`, u každého skoku (nejvýš tři) pustí jen `http`/`https` na portu 80 nebo 443 a před požadavkem ověří všechny A i AAAA adresy. Soukromé a vyhrazené rozsahy, jiný typ než JPEG, PNG, WebP, AVIF nebo GIF a tělo nad 5&nbsp;MiB odmítne. Připojení jde na už ověřenou IP. Na Cloudflare Workers se socket takhle připnout nedá, proto tam proxy fotku nestáhne a karta v hledání ukáže `/placeholder-dil.svg`. Relativní fotka vlastního skladu zůstane. Mřížka skladu na úvodu bere veřejnou adresu Storage v prohlížeči a proxy nepoužívá. Bajty úspěšné fotky se nemění a při blokaci zdroje se požadavek neopakuje.

Každý zdroj má vypínač `SUPPLIER_*`. Vypnutý zdroj se nevolá. Chybějící proměnná zdroj nechá zapnutý, proto má Worker `SUPPLIER_OVOKO`, `SUPPLIER_B_PARTS` a `SUPPLIER_AUTODOC` na `0`. Zapnutý zdroj, který narazí na captchu, přihlášení nebo HTTP 401/403/429, vrátí prázdný seznam a důvod zůstane v serverovém logu. Dotaz zakázaný `robots.txt` se neposílá. Mezi požadavky na stejnou doménu je mezera `SEARCH_MIN_INTERVAL_MS` (výchozí 8&nbsp;s) a odpověď se na `SEARCH_CACHE_TTL_MS` (výchozí 6&nbsp;h) drží v paměti procesu.

Grok řadí jen dvě alternativy na pozadí. Když xAI neodpoví, pořadí určí pravidla: shoda OEM a nižší prodejní cena, přednost má druhý použitý OEM kus a pak nová druhovýroba. Překlad cizího inzerátu jde přes překladač z kroku 2 a úspěšný výsledek se nepočítá znovu. Bez klíče nebo při chybě modelu zůstane text, který už parser ze stránky měl, a stav se nedomýšlí.

Zápis do `search_sessions` proběhne, jen když je nastavené `SUPABASE_URL` a `SUPABASE_SERVICE_ROLE_KEY`. `user_id` se bere z ověřeného Supabase JWT (`SUPABASE_JWT_SECRET`). Bez tokenu je relace anonymní a zákazník ji v RLS nevidí. Do `results` jdou jen veřejné nabídky.

Unit testy konektory mockují. Živý dotaz na zdroje do `npm test` nepatří.

## Kostra zdrojů podle OEM

`lib/sources` je vrstva nad oficiálním API. Není zapojená do `/api/search/stream` a nemá obrazovku. HTML nečte a captchu, přihlášení ani HTTP 403 neobchází.

`PartSource` má `id`, `searchByOem(oem)` a `health()`. Odpověď je `SourceOffer`: zdroj, normalizované OEM, název, stav `used` (použitý) nebo `aftermarket` (druhovýroba), cena a měna, dostupnost, URL a `fetchedAt`. Cena v `SourceOffer.price` je nákupní. Veřejná nabídka ji nemá; prodejní cena dál vzniká jen v `toPublicOffer`.

`normalizeOem` dá velká písmena a odebere mezery, tečky a pomlčky. Jiné znaky nechá. Do tabulky `oem_cache` jdou jen klíče z A–Z a číslic, nejvýš 80 znaků (migrace `005_oem_cache.sql`). Řádek drží `payload` jsonb a platí `fetched_at + ttl`. Čte a zapisuje ho jen `service_role`. Anon a zákazník nemají grant ani politiku.

Fronta je `JobQueue`. Testy mají paměťovou implementaci. `createCloudflareJobQueue` umí poslat JSON do bindingu, ale ve `wrangler.jsonc` binding není: fronta `damedily-scraping` na účtu neexistuje a v1 ji nepotřebuje. `enqueueScrapingJob` bez bindingu nic nepošle a nespadne. Stejně tak, dokud `SCRAPING_ENABLED` není `1`, `true` nebo `yes`. Úloha je idempotentní podle `(oem, source)`: worker při čerstvé cache nebo platném lease zdroj znovu nevolá. Lease drží `try_lease_oem_cache` a po chybě, i když `health()` hodí, ho pustí `release_lease_oem_cache`. Vypnutý zdroj se jako prázdný ceník neukládá.

`SOURCE_<ID>` je vypínač (`SOURCE_ALLEGRO`). `0`, `false` nebo `no` zdroj vypne, chybějící proměnná ho nechá zapnutý. Bez `ALLEGRO_CLIENT_ID` a `ALLEGRO_CLIENT_SECRET` se Allegro vypne a nespadne. `SOURCE_BLOCK_THRESHOLD` je počet odpovědí 403 nebo captcha, po kterém se zdroj vypne a důvod se zapíše do logu. Výchozí je 3, tedy třetí taková odpověď. `OEM_CACHE_TTL_MS` je platnost cache v milisekundách, výchozí 6 hodin.

Allegro `GET /offers/listing` novým aplikacím vrací HTTP 403, proto `AllegroSource` zůstává jen referenční implementace nad ručně psanými fixturami a ostré API se nevolá. Další zdroj vybere Tomáš. Stav z filtru `Stan` bere `używane` i `Używany` jako `used` a `zamiennik` / `aftermarket` / `druhovýroba` jako `aftermarket`. Hodnota `nowe` se nemapuje. Zdroj dostane původní i kompaktní OEM. Cena ve fixturách je `sellingMode.price`. Chyba (500, 429, 401, timeout, rozbitý JSON, výpadek sítě) není prázdný ceník a do `oem_cache` se nezapíše. 429 se zkusí znovu podle `Retry-After` nebo exponenciálně. 403 a captcha se počítají v okně `SOURCE_BLOCK_WINDOW_MS` (výchozí hodina) v tabulce `source_health` a po prahu zdroj drží vypnutý do ručního resetu.

Ověření 11.&nbsp;11.&nbsp;2026: Autodoc, Ovoko/RRR i veřejná stránka B-Parts na identifikovaný požadavek vrací Cloudflare nebo CloudFront blokaci, takže konektor nabídku nevymýšlí. Inter Cars a Auto Partner nemají veřejné API bez smlouvy a zakázané nebo přihlašovací adresy se nevolají. Vlastní sklad vrátí jen řádek, který má vyplněné `part_condition`. Denní kurz ČNB z `api.cnb.cz` je veřejný a načítá se.

## Úvod a administrace

Úvod má tři taby. Dílobot streamuje `/api/dilobot`. Katalog bere značky, modely a motorizace z `data/vehicles.json`, ne z vymyšleného API výrobce. Foto přijme JPEG nebo PNG, zavolá vision a při chybě nechá ruční OEM. Výsledky jdou z `/api/search/stream`: první nabídka hned, další se připíšou s textem „Právě jsme pro vás ověřili další alternativu…“. Karta ukazuje český název, použitý nebo nový, stav, OEM, prodejní cenu, dodací lhůtu z veřejné nabídky a pečeť ruční kontroly. Nákupní cena, zdroj a AI skóre v ní nejsou.

Akční nabídka, stálá nabídka a pneu pro dodávky čtou `public_inventory`. Prázdný sklad má vlastní hlášku. Pneu filtruje šířku, profil, průměr R15C/R16C/R17C a období. Vlastní sklad na kartě říká, že je na provozovně. U externí nabídky zůstává lhůta 4–5 pracovních dní.

`/admin` hlídá middleware i server. Nepřihlášený skončí na `/admin/prihlaseni` (heslo nebo odkaz, bez zakládání účtu). Zákazník vidí `/admin/pristup` a sklad se nenačte. Administrátor mění položky bez projektového tagu. Prodejní cena se předvyplní z `sellingPrice` a jde přepsat. Umístění je jedno ze tří, protože sloupec `placement_type` je jeden. Fotky se nahrávají do Storage pod session administrátora, takže zápis drží RLS.

## Přístup k datům

| Kdo | Sklad | Položky objednávky |
| --- | --- | --- |
| Anonym | jen view `public_inventory` | nic |
| Zákazník | jen view `public_inventory` | jen view `customer_order_items` svých objednávek |
| Admin | tabulka `inventory_items` včetně nákupní ceny a původu `source` | tabulka `order_items` včetně zdroje, reference a nákupní ceny |

Objednávku vloží jen admin. Zákazník ve svém profilu nezmění e-mail a u objednávky nenastaví `payment_status`. Minimum 2&nbsp;000&nbsp;Kč se počítá ze součtu zboží včetně DPH (`line_kind = zbozi`). Doprava a služba se nepočítají. Veřejná view dál běží s `security_invoker = false`: anon na podkladovou tabulku SELECT nemá a zákazník z ní přes RLS nedostane řádek, takže view musí číst jako vlastník a vypsat jen bezpečné sloupce.

Anon na základní tabulky nemá `GRANT`. Zákazník a admin sdílejí roli `authenticated`, takže zákazníka od tabulky odděluje RLS: přímý `SELECT` nevrátí žádný řádek. První admin se nastaví ručně v SQL (`update profiles set role = 'admin'`), v repozitáři žádné heslo není.

## Nasazení na Cloudflare

Aplikace běží na Cloudflare Workers přes OpenNext (`@opennextjs/cloudflare`) a Wrangler. Vercel v projektu není. `npm run dev` pořád pouští Next na Node. `npm run preview` sestaví Worker a pustí ho lokálně ve workerd (`opennextjs-cloudflare preview`). Na Cloudflare nic nenahrává. `npm run deploy` sestaví a nasadí produkci. Z počítače ho nespouštějte.

Ve `wrangler.jsonc` jsou veřejné proměnné, ne secrets: `IMAGE_PROXY_PIN_DNS=0`, `SCRAPING_ENABLED=0`, `SUPPLIER_OVOKO=0`, `SUPPLIER_B_PARTS=0` a `SUPPLIER_AUTODOC=0`. V `lib/search/config.ts` chybějící `SUPPLIER_*` znamená zapnuto, proto jsou ty tři ve vars explicitně vypnuté. Jinak by `/api/search/stream` v produkci scrapoval. Vlastní sklad zůstává zapnutý. Fronta ve wrangleru není. Datum kompatibility je 2026-12-07, `nodejs_compat` je zapnutý (u toho data ho runtime bere i sám) a statické soubory jdou z `.open-next/assets`. Logy a traces mají vzorkování 0,1.

Produkce zatím běží na `*.workers.dev`. Vlastní doména není.

### Token Cloudflare

`CLOUDFLARE_API_TOKEN` vytvořte ze šablony **Edit Cloudflare Workers**. V Account Resources nechte jen tento účet, ne všechny účty. Token i `CLOUDFLARE_ACCOUNT_ID` používá Wrangler a do Workeru se nekopírují.

### Secrets

Hodnoty do gitu nepatří. Aplikační secrets patří do GitHub environment `production` (Settings → Environments → production). Čte je jen workflow Produkce, a jen když běží z větve `main`. Náhled ten environment nemá, takže nedostane `SUPABASE_SERVICE_ROLE_KEY`. Proměnná `CF_PREVIEW_ENABLED` zůstává vypnutá.

| Secret | K čemu |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Wrangler. Do Workeru se nekopíruje. |
| `CLOUDFLARE_ACCOUNT_ID` | Wrangler. Do Workeru se nekopíruje. |
| `SUPABASE_URL` | Worker secret přes `--secrets-file`. Z něj se při buildu složí `NEXT_PUBLIC_SUPABASE_URL`. |
| `SUPABASE_ANON_KEY` | Jen build. Vznikne z něj `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Do Workeru se nenahrává. |
| `SUPABASE_SERVICE_ROLE_KEY` | Worker secret, jen server, jen produkce. |
| `XAI_API_KEY` | Worker secret, jen server. |
| `SUPABASE_JWT_SECRET` | Volitelný. Bez něj se hledání zapíše jako anonymní relace. |

Když povinný secret v jobu chybí, vypíše `Chybí GitHub secret:` a jeho jméno a skončí.

Než shop pojede, nasaďte migrace do hostovaného Supabase (`supabase db push` nebo SQL z `supabase/migrations`) a ručně nastavte prvního admina (`update profiles set role = 'admin'`). V repozitáři žádné heslo není.

### Náhled z pull requestu

Job Náhled na Cloudflare se spustí jen když je repozitářová proměnná `CF_PREVIEW_ENABLED` rovna `1` a pull request je ze stejného repozitáře. Výchozí stav je vypnuto a tady se nezapíná. Token je nejspíš propadlý. Až vložíte platný token ze šablony výše, proměnnou nastavte ručně na `1`. Bez platného tokenu ji nezapínejte.

`wrangler versions upload` na workeru, který ještě neexistuje, nefunguje. První nasazení proto musí jít přes workflow Produkce. Náhled pak jen nahraje verzi a adresu napíše do komentáře. Adresa je veřejná. Není to produkce a service role klíč na ní není.

### Produkce

Produkce nejde z pull requestu ani z jiné větve než `main`. Spouští se jen ručně: Actions → Produkce → Run workflow, a jen z `main`. Job má GitHub environment `production` a concurrency skupinu `production` (rozjetý běh se neruší). Sestaví Worker bez tokenu Cloudflare v prostředí buildu a nasadí ho přes `opennextjs-cloudflare deploy -- --secrets-file` s JSON souborem `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` a `XAI_API_KEY`. Environment může chtít schválení, pokud ho v GitHubu zapnete.

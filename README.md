# QMS Finality Monitor 3.2

[Live dashboard](https://qms-finality-monitor.vercel.app) · [Measurement history](https://github.com/bars26/qms-finality-monitor/blob/measurements/history.json) · [Collector runs](https://github.com/bars26/qms-finality-monitor/actions)

An independent read-only dashboard for QMS Testnet (19480). Distinguish a successful receipt from inclusion in a finalized block. No wallet, signature, deposit or API key required. English and Turkish interfaces.

## Archive comparison
The dashboard compares rolling 24-hour windows and the trailing seven days. Each source shows its own latest check. Cloudflare is the primary archive and GitHub is the backup. A failed refresh keeps prior data visible with a warning and disables report downloads. Equal timestamps merge into one record with Cloudflare taking precedence. Different timestamps remain independent observations, even in the same block.

Each slot is a 15-minute interval ending relative to the current report time. A failed check still occupies a slot but does not contribute a delay. Coverage is a sampling indicator, not uptime. Only recorded delays enter the median and P95. A small sample may be unrepresentative. The weekly text report includes UTC times, aggregate metrics and observations flagged by the dashboard. It omits transaction hashes and wallet information. The alert log includes gaps over one hour since a known check, incomplete observations, individual delays of at least 45 seconds, gaps of at least five blocks and RPC durations of at least five seconds. It cannot establish a network outage.

## Try it
Open the dashboard and select Sample #2. The historical transaction should have a receipt but no measured duration. Keep the tab visible to observe new blocks. Compare the current gap with the rolling archive. Download session observations as JSON. Testnet resets may invalidate examples.

- [FinalityProbe](https://testnet.qmsscan.io/address/0xf444ea2ec170f1777ca49f596f9ef447bf463e95) · deployment block 127412
- [Sample 2](https://testnet.qmsscan.io/tx/0xf95248b07f4e5fc184e516995b0c580cd6c2ab36bd07c8553fb7ff11df1f4afe) · block 127425
- [Network details](https://docs.qms.finance/onboarding/)

## Local development
Use Node.js 24. No installed packages are required for the dashboard.

    node monitor.test.mjs
    node report.test.mjs
    node network.test.mjs
    node visits.test.mjs
    node server.mjs

Open http://127.0.0.1:4199/ in a browser. Local archive reads use the public measurements branch. To test one independent observation, run node collect.mjs history.json. Keep that local output outside the main branch.

## How measurements work
The dashboard polls latest and finalized roughly every six seconds while visible. Cloudflare records observations independently. A backup GitHub Actions job targets minutes 07, 22, 37 and 52 UTC and watches one newly observed head at a time. GitHub may delay or skip runs. Public schedules can be disabled after 60 days of inactivity. The actions log shows actual runs. Archived observations survive browser closure and laptop shutdown. Only time, public height, gap, RPC duration, status and observed delay enter the archive. The latest JSON covers seven days. Older public commits remain in Git history.

Delay runs from the first observation of a head to the first observation of a finalized height at or above that head with a matching canonical hash. Timing includes polling uncertainty and RPC latency. A single provider is trusted. This is neither a consensus guarantee nor a transaction submission timer. Missed blocks, already finalized heads, provider outages, long interruptions and inconsistent samples do not enter the duration statistics.

Green bars show median and violet markers show nearest-rank P95 over one-hour or six-hour buckets. Blank buckets have no valid sample. Summary statistics use all valid observations in the window. P95 is unstable with small samples. The current session retains 200 valid samples and 600 observations in memory. Refreshing clears that session.

## Warnings and privacy
On-screen warnings flag a gap of at least five blocks, three recent consecutive observations of at least 45 seconds, a request taking at least five seconds, failed collection or archive freshness over one hour. These are dashboard heuristics. No external notifications are sent.

A hash entered in the transaction field travels to the hosting server and QMS RPC and may appear in request logs. Use public test transactions only. The session download omits the submitted transaction hash. Deployment uses the public directory and four serverless handlers. Three only read public data and the fourth keeps the visitor estimate. The measurements branch is for data only.

## Visitor count
The dashboard shows an approximate number of distinct visitors for today, seven days and 30 days (UTC days). A visit counts once the page has been visible for five seconds. The server combines the network address and browser string into a keyed hash and adds it to a daily Redis HyperLogLog, which keeps registers for estimating a total rather than a list of visitors. The counter stores no IP address or hash and sets no cookie. Daily counters expire after 40 days.

This is an estimate, not an audited figure. One person on two networks or two browsers counts twice. People behind one address with identical browsers count once. Known bots are skipped, but a determined client can still inflate the number. To protect the store, each server instance adds at most 20 browsers per network and 3,000 visits a day, so very busy days may be undercounted. It says nothing about wallets or on-chain activity. Totals before the "Counting since" date do not exist.

Open the dashboard with ?count=off to keep a browser out of the total. That choice is the only thing saved in the browser. The endpoint needs KV_REST_API_URL, KV_REST_API_TOKEN and a random VISITOR_KEY of at least 32 characters. Without them the dashboard works and the card reads unavailable. GET /api/visits returns the same totals as JSON.

## Türkçe
Panelde Örnek kayıt #2 ile işlem sonucu ve kesinleşmeyi karşılaştırın. Üst grafik, bilgisayar kapalıyken de toplanan ölçümleri gösterir. Alt grafik yalnız açık sekmenin oturumuna aittir. Duraklat düğmesi bulut ölçümlerini durdurmaz. Mor çizgi P95, yeşil sütun medyandır. Boşluklar geçerli örnek olmadığını gösterir. Uyarılar panelde görünür. Ziyaretçi sayısı yaklaşıktır, çerez kullanmaz. Sayılmamak için adresin sonuna ?count=off ekleyin.

## Network Observatory
The preview adds a read-only /api/network endpoint. Three public QMS Scan v2 feeds (stats, stats/charts/transactions and transactions) refresh every five minutes while visible. Each feed can fail independently. The chart uses 14 calendar dates ending on the latest available date before today (UTC). Missing days suppress weekly totals for the affected window. Total addresses are cumulative. The last transaction page samples up to 50 mined transactions and counts distinct senders, successful direct creations and top contract targets including attempted calls. Internal creations are not counted. The sample is neither daily active users nor an application ranking. No sender list or transaction hash is returned by this endpoint.

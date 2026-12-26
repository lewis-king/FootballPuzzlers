// Counts link clicks in Workers Analytics Engine, with no cookies, IP addresses or ids. Copied from
// armoury/skills/short-video-marketing/clicks: change it there first, then copy it to each app.
//
// One link per place people come from: /go/app?from=youtube. A phone goes to its own store, anything else
// goes home. A web game sets no stores, so everyone goes home with ?from= kept, ready to count who plays.
//
// Each event: blob1 event, blob2 where from, blob3 country, blob4 device, blob5 'person' if it opened like a
// browser does. Bots often pretend to be iPhones, so count blob5 = 'person'. Test with ?from=test.

const BOT = /bot|crawl|spider|preview|curl|wget/i

export const from = (value) => (/^[a-z0-9_-]{1,32}$/i.test(value ?? '') ? value.toLowerCase() : '')

export function device(ua = '') {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  return /Android/i.test(ua) ? 'android' : 'desktop'
}

export function record(env, request, event, detail = '') {
  const ua = request.headers.get('user-agent') ?? ''
  if (BOT.test(ua)) return
  // Opening a page, or the page sending something. Loading a link's icon or a preview is neither.
  const mode = request.headers.get('sec-fetch-mode'), person = mode === 'navigate' || (mode && request.method === 'POST')
  try {
    env.EVENTS?.writeDataPoint({
      indexes: [event],
      blobs: [event, String(detail).slice(0, 32), request.cf?.country ?? '', device(ua), person ? 'person' : ''],
      doubles: [1],
    })
  } catch {
    // counting must never break the site
  }
}

// The store link, tagged so the store can show installs by where they came from. Google Play reads
// `referrer`. Apple needs the provider number from App Store Connect (pt) as well as a campaign name (ct).
export function storeLink(stores, store, source) {
  const url = new URL(stores[store])
  if (source && store === 'play') url.searchParams.set('referrer', `utm_source=${source}&utm_medium=social`)
  if (source && store === 'appstore' && stores.applePt) {
    url.searchParams.set('pt', stores.applePt); url.searchParams.set('ct', source); url.searchParams.set('mt', '8')
  }
  return url.href
}

// Answers /go/app, /go/play and /go/appstore. Anything else returns null, so the site carries on as normal.
export function go(request, env, stores = {}) {
  const url = new URL(request.url)
  const to = /^\/go\/(app|appstore|play)\/?$/.exec(url.pathname)?.[1]
  if (!to) return null
  const source = from(url.searchParams.get('from'))
  const wanted = to === 'app' ? { ios: 'appstore', android: 'play' }[device(request.headers.get('user-agent') ?? '')] : to
  const store = stores[wanted] ? wanted : null
  record(env, request, store ? `store_${store}` : 'link_home', source)
  const home = `${url.origin}/${source && !stores.appstore && !stores.play ? `?from=${source}` : ''}`
  return new Response(null, { status: 302, headers: { location: store ? storeLink(stores, store, source) : home, 'cache-control': 'no-store' } })
}

// footballwhoami.com: serves the static site, and counts store clicks and page engagement in Workers
// Analytics Engine (dataset fwai_site_events). Anonymous by design: no cookies, no IP addresses, no ids.
// Each data point is one event: blob1 event, blob2 detail (which button or step), blob3 country,
// blob4 device (ios, android, desktop), blob5 'person' if it opened like a browser does (see clicks.js).

import { go, record } from './clicks.js';

const STORES = {
  appstore: 'https://apps.apple.com/app/id1338147291',
  applePt: '118951235', // Apple's provider number: public, the same for every app of ours
  play: 'https://play.google.com/store/apps/details?id=com.footballtrivia',
};
// The only events the page may send, so the log can't fill with junk.
const EVENTS = new Set(['view', 'story', 'story_end', 'try', 'clue', 'guess', 'correct', 'giveup', 'end']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Store buttons (/go/appstore, /go/play) and the one link for social bios (/go/app?from=youtube).
    const sent = go(request, env, STORES);
    if (sent) return sent;

    // Engagement pings from the page (navigator.sendBeacon): an event name and an optional detail.
    if (url.pathname === '/e' && request.method === 'POST') {
      const [event, detail] = (await request.text()).slice(0, 80).split(':');
      if (EVENTS.has(event)) record(env, request, event, detail);
      return new Response(null, { status: 204 });
    }

    return env.ASSETS.fetch(request);
  },
};

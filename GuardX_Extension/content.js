// content.js — harvest URLs from anchors + plain text, prioritize suspicious, cap to 8

function harvestUrlsFromAnchors() {
  const anchors = Array.from(document.querySelectorAll('a[href]'))
    .map(a => a.getAttribute('href'))
    .filter(href => typeof href === 'string' && /^https?:\/\//i.test(href));
  return anchors;
}

function harvestUrlsFromText(text) {
  // find http(s)://... sequences in visible text
  const re = /https?:\/\/[^\s"'<>)\]]+/gi;
  const hits = text.match(re) || [];
  return hits;
}

function prioritize(urls) {
  // push "more suspicious" ones up front so they make the cap
  const suspRe = [
    /@\w/i,                    // has @ in path
    /^\s*https?:\/\/\d{1,3}(\.\d{1,3}){3}\b/i,  // IP host
    /login|verify|reset/i,
    /secure-account\.net|login\.verify\.com|urgent-transfer\.co/i
  ];
  return urls.sort((a, b) => {
    const sa = suspRe.some(r => r.test(a)) ? 1 : 0;
    const sb = suspRe.some(r => r.test(b)) ? 1 : 0;
    return sb - sa; // suspicious first
  });
}

function uniqueByHostname(urls) {
  const seenHosts = new Set();
  const out = [];
  for (const href of urls) {
    try {
      const u = new URL(href);
      if (!seenHosts.has(u.hostname)) {
        seenHosts.add(u.hostname);
        out.push(u.href);
      }
    } catch (_) {}
  }
  return out;
}

function getPageContent() {
  const text = document.body.innerText.replace(/\s+/g, ' ').slice(0, 4000);

  // 1) collect from anchors
  const aUrls = harvestUrlsFromAnchors();

  // 2) collect from plain text (so pasted links get picked up)
  const tUrls = harvestUrlsFromText(text);

  // 3) merge, prioritize suspicious, unique by hostname, cap to 8
  const merged = prioritize([...tUrls, ...aUrls]);
  const uniqueHosts = uniqueByHostname(merged).slice(0, 8);

  chrome.runtime.sendMessage({
    action: "content_fetched",
    text,
    urls: uniqueHosts.join(',')
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "request_scan") {
    getPageContent();
    sendResponse({ success: true });
  }
});

const API = "https://api.coingecko.com/api/v3/simple/price";

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("prices", { periodInMinutes: 12 });
});
async function checkAlerts() {
  const { coins = [], alerts = [] } = await chrome.storage.local.get([
    "coins",
    "alerts",
  ]);

  console.log("checkAlerts", coins.lengths);
  if (!coins.length) return;

  const url =
    "https://api.coingecko.com/api/v3/simple/price?ids=" +
    coins.join(",") +
    "&vs_currencies=usd";

  const data = await fetch(url)
    .then((r) => r.json())
    .catch((err) => console.log("checkAlerts api error", err));

  console.log("checkAlerts data", data);
  let dingCounter = 0;
  for (const alert of alerts) {
    const price = data[alert.coin]?.usd;
    if (price == null) continue;

    alert.triggered ||= {};
    const isHigher = alert.high && price >= alert.high;
    const isLower = alert.low && price <= alert.low;

    if (alert.low != null) {
      if (isLower && !alert.triggered.low) {
        chrome.notifications.create({
          type: "basic",
          iconUrl: "icon.png",
          title: `${alert.coin} — Low alert`,
          message: `Price: $${price}`,
        });

        await playDing(dingCounter, false);
        alert.triggered.low = true;
      }

      if (!isLower) alert.triggered.low = false;
    }

    if (alert.high != null) {
      if (isHigher && !alert.triggered.high) {
        chrome.notifications.create({
          type: "basic",
          iconUrl: "icon.png",
          title: `${alert.coin} — High alert`,
          message: `Price: $${price}`,
        });

        await playDing(dingCounter, true);
        alert.triggered.high = true;
      }

      if (!isHigher) alert.triggered.high = false;
    }
    dingCounter += 1;
  }
  const lastCheck = Date.now();
  console.log("BG lastCheck", lastCheck);

  await chrome.storage.local.set({ alerts, lastCheck });

  chrome.runtime.sendMessage({ type: "RERENDER" }, () => {
    void chrome.runtime.lastError;
  });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "prices") checkAlerts();
});
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("FORCE_UPDATE", message);

  if (message.type === "FORCE_UPDATE") {
    console.log("checkAlerts");

    checkAlerts();
  }
});
checkAlerts();

async function playDing(dingCounter, isHigher) {
  setTimeout(async () => {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
    });

    if (!contexts.length) {
      await chrome.offscreen.createDocument({
        url: "sound.html",
        reasons: ["AUDIO_PLAYBACK"],
        justification: "Play price alert sound",
      });
    }

    chrome.runtime.sendMessage({ type: isHigher ? "ALERT_POS" : "ALERT_NEG" });
  }, 1e3 * dingCounter);
}

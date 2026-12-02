const available = {
  bitcoin: "BTC",
  ethereum: "ETH",
  binancecoin: "BNB",
  solana: "SOL",
  ripple: "XRP",
  monero: "XMR",
};
const DEFAULT_COINS = [
  "bitcoin",
  "ethereum",
  "binancecoin",
  "solana",
  "ripple",
  "monero",
];
const $ = (id) => document.getElementById(id);

async function load() {
  const saved = await chrome.storage.local.get([
    "coins",
    "alerts",
    "lastCheck",
  ]);
  if (!saved.coins) await chrome.storage.local.set({ coins: DEFAULT_COINS });
  const lastCheck = saved.lastCheck;

  const selected = saved.coins || DEFAULT_COINS;
  const alerts = saved.alerts || [];

  const ids = selected.join(",");

  const data = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`
  ).then((r) => r.json());

  // $("coin-picker").innerHTML = Object.entries(available)
  //   .map(
  //     ([id, name]) => `
  //   <label id="picker_${id}">
  //     <input for="picker_${id}" type="checkbox" value="${id}"
  //       ${selected.includes(id) ? "checked" : ""}/>
  //     ${name}
  //   </label>
  // `
  //   )
  //   .join("");

  // $("coin-picker")
  //   .querySelectorAll("input")
  //   .forEach((input) => {
  //     input.onchange = async () => {
  //       let coins = [...selected];

  //       if (input.checked) coins.push(input.value);
  //       else coins = coins.filter((c) => c !== input.value);

  //
  //       load();
  //     };
  //   });

  $("coins").innerHTML = selected
    .map((id) => {
      const alert = alerts.find((a) => a.coin === id) || {};
      return `
        <div class="coin" data-coin="${id}" style="cursor:pointer">
          <div class="coin-wrapper">
            <span class="coin-name">${available[id]}</span>
          </div>
          <div class="flex flex-col">
            <div class="range-wrapper">
              <span>${
                alert.low != null ? "↓ $" + alert.low.toLocaleString() : ""
              }</span>
              <span>${
                alert.high != null ? "↑ $" + alert.high.toLocaleString() : ""
              }</span>
            </div>
            <strong>$${data[id]?.usd?.toLocaleString() || "—"}</strong>
          </div>
        </div>
      `;
    })
    .join("");

  $("lastupdate").innerHTML = `Last Update: ${
    lastCheck
      ? new Date(lastCheck).toLocaleString("sv-SE", {
          year: "2-digit",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      : "---"
  } `;

  $("forceupdate").onclick = () => {
    chrome.runtime.sendMessage({ type: "FORCE_UPDATE", data: null });
  };

  let activeCoin = null;

  function openModal(id) {
    activeCoin = id;
    const alert = alerts.find((a) => a.coin === id) || {};
    const selectedPrice = Number(
      data[id]?.usd.toString().replace(/[^\d.-]/g, "")
    );

    $("modal-title").textContent = `${available[id]} Price Range`;
    $("modal-low").value = alert.low ?? "";
    $("modal-high").value = alert.high ?? "";

    $("coin-modal").classList.remove("hidden");

    $("rangedown-0").onclick = () => {
      $("modal-low").value = selectedPrice || "";
    };
    $("rangedown-5").onclick = () => {
      $("modal-low").value = data[id]?.usd
        ? Number((selectedPrice * 0.95).toFixed(1))
        : "";
    };
    $("rangedown-10").onclick = () => {
      $("modal-low").value = data[id]?.usd
        ? Number((selectedPrice * 0.9).toFixed(1))
        : "";
    };

    $("rangeup-0").onclick = () => {
      $("modal-high").value = selectedPrice || "";
    };
    $("rangeup-5").onclick = () => {
      $("modal-high").value = data[id]?.usd
        ? Number((selectedPrice * 1.05).toFixed(1))
        : "";
    };
    $("rangeup-10").onclick = () => {
      $("modal-high").value = data[id]?.usd
        ? Number((selectedPrice * 1.1).toFixed(1))
        : "";
    };
  }

  $("coins")
    .querySelectorAll(".coin")
    .forEach((el) => {
      el.onclick = () => openModal(el.dataset.coin);
    });

  $("input-wrapper")
    .querySelectorAll(".range-input")
    .forEach((input) => {
      input.onchange = async () => {
        const coin = input.dataset.coin;
        const type = input.dataset.type;

        let alert = alerts.find((a) => a.coin === coin);

        if (!alert) {
          alert = { coin, low: null, high: null };
          alerts.push(alert);
        }

        alert[type] = input.value ? Number(input.value) : null;
        alert.triggered = {};

        await chrome.storage.local.set({ alerts });
      };
    });

  $("modal-close").onclick = () => {
    $("coin-modal").classList.add("hidden");
  };

  $("save-alert").onclick = async () => {
    let alert = alerts.find((a) => a.coin === activeCoin);

    if (!alert) {
      alert = { coin: activeCoin, triggered: {} };
      alerts.push(alert);
    }

    alert.low = $("modal-low").value
      ? Number($("modal-low").value.replace(/[^\d.-]/g, ""))
      : null;

    alert.high = $("modal-high").value
      ? Number($("modal-high").value.replace(/[^\d.-]/g, ""))
      : null;

    alert.triggered = {};

    await chrome.storage.local.set({ alerts });
    $("coin-modal").classList.add("hidden");
    load();
  };

  $("close-alert").onclick = () => {
    $("coin-modal").classList.add("hidden");
    load();
  };

  $("openPage").onclick = () => {
    const url = chrome.runtime.getURL("popup.html");
    chrome.tabs.create({ url });
  };
}

load();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "RERENDER") {
    load();
  }
});

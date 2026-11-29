chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "ALERT_POS") {
    const audio = document.getElementById("alert_pos");
    audio.currentTime = 0;
    audio.play();
  } else if (msg.type === "ALERT_NEG") {
    const audio = document.getElementById("alert_neg");
    audio.currentTime = 0;
    audio.play();
  }
});

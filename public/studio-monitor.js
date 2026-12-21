// Optional helper for the cartridge sites. Load this script on each site
// from https://maxwinterleinweber.com/studio-monitor.js. It stays dormant
// on direct visits and when embedded outside the studio.
if (window.parent !== window) {
  window.addEventListener("message", function connect(event) {
    if (
      event.source !== window.parent ||
      event.data !== "studio:monitor" ||
      ![
        "https://maxwinterleinweber.com",
        "https://www.maxwinterleinweber.com",
      ].includes(event.origin)
    )
      return;
    window.removeEventListener("message", connect);
    const style = document.createElement("style");
    style.textContent =
      'html, body { cursor: url("' +
      event.origin +
      '/monitor-cursor.svg") 2 2, auto; }';
    document.head.append(style);
    window.addEventListener("keydown", (key) => {
      if (
        key.key === "Escape" &&
        !key.defaultPrevented &&
        !document.fullscreenElement &&
        !document.querySelector("dialog[open]")
      ) {
        key.preventDefault();
        window.parent.postMessage("studio:eject", event.origin);
      }
    });
  });
}

// Optional helper for the cartridge sites: the pixel cursor and Escape to
// eject. Load it in the <head> of each page. It stays dormant on direct visits
// and when embedded outside the studio. The cursor is public/monitor-cursor.svg.
(() => {
  // Direct visits stop here, with nothing loaded and nothing listening.
  if (window.parent === window) return;
  const studios = [
    "https://maxwinterleinweber.com",
    "https://www.maxwinterleinweber.com",
  ];
  const cursor =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 16 16' shape-rendering='crispEdges'%3E%3Cpath fill='%230e1830' d='M1 1h2v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1H9v1h1v2H9v1H6v-2H5v-2H4v1H3v1H1z'/%3E%3Cpath fill='%239bffed' d='M2 2h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1H8v2h1v1H8v1H7v-1H6v-2H5v-1H4v1H3v1H2z'/%3E%3Cpath fill='%23fff' d='M2 2h1v9H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h1v1H6zM7 7h1v1H7z'/%3E%3Cpath fill='%2328accc' d='M4 9h6v1H4zM7 10h1v2H7zM8 12h1v1H8z'/%3E%3C/svg%3E";
  window.addEventListener("message", function connect(event) {
    if (
      event.source !== window.parent ||
      event.data !== "studio:monitor" ||
      !studios.includes(event.origin)
    )
      return;
    window.removeEventListener("message", connect);
    // Links and buttons set cursors of their own, so cover every element.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      '*, ::before, ::after { cursor: url("' +
        cursor +
        '") 2 2, auto !important; }',
    );
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    // Escape ejects the cartridge, but it stays with the page while someone is
    // typing, in a pop-up or full screen, or when it closes something here.
    window.addEventListener(
      "keydown",
      (key) => {
        if (key.key !== "Escape" || key.repeat || key.isComposing) return;
        const field = document.activeElement;
        if (
          document.fullscreenElement ||
          field?.isContentEditable ||
          field?.matches("input, textarea, select") ||
          [
            ...document.querySelectorAll(
              "dialog[open], [role=dialog], [role=alertdialog], [role=menu]",
            ),
          ].some((popup) => popup.checkVisibility())
        )
          return;
        const expanded = '[aria-expanded="true"]';
        const open = [...document.querySelectorAll(expanded)];
        // Let the page react to the key first.
        setTimeout(() => {
          if (
            !key.defaultPrevented &&
            open.every((item) => item.isConnected && item.matches(expanded))
          )
            window.parent.postMessage("studio:eject", event.origin);
        });
      },
      true,
    );
  });
  // Carries no data. The studio answers it with the message above.
  window.parent.postMessage("studio:ready", "*");
})();

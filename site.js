// Landing page: system-aware download button, language menu, theme toggle, and blog category filter.
(() => {
  // Download (L81): primary action downloads the current OS package; chevron opens the full list.
  const downloads = document.querySelectorAll("[data-download]");
  const isLinux = () =>
    !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) &&
    /Linux/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent);
  for (const download of downloads) {
    const main = download.querySelector("[data-download-main]");
    const toggle = download.querySelector("[data-download-toggle]");
    const menu = download.querySelector("[data-download-menu]");
    const linux = download.querySelector("[data-download-linux-appimage]");
    if (main && linux?.getAttribute("href") && isLinux()) main.setAttribute("href", linux.getAttribute("href"));
    for (const link of menu.querySelectorAll('[role="menuitem"]')) if (!link.getAttribute("href")) link.hidden = true;
    const links = () => [...menu.querySelectorAll('[role="menuitem"]')].filter((link) => !link.hidden && link.getAttribute("href"));
    const close = (focus) => {
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      if (focus) toggle.focus();
    };
    const open = () => {
      menu.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      links()[0]?.focus();
    };
    toggle.addEventListener("click", () => (menu.hidden ? open() : close(false)));
    toggle.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        open();
      } else if (e.key === "Escape") {
        close(false);
      }
    });
    menu.addEventListener("keydown", (e) => {
      const all = links();
      const index = all.indexOf(document.activeElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        all[(index + 1) % all.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        all[(index - 1 + all.length) % all.length]?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        all[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        all.at(-1)?.focus();
      } else if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      } else if (e.key === "Tab") {
        close(false);
      }
    });
    document.addEventListener("click", (e) => {
      if (!download.contains(e.target)) close(false);
    });
  }

  // Language switcher (L79): closes on Escape or outside click and supports arrow-key navigation.
  for (const langMenu of document.querySelectorAll("[data-lang]")) {
    const summary = langMenu.querySelector("summary");
    const items = () => [...langMenu.querySelectorAll('[role="menuitemradio"]')];
    const close = (focus) => {
      if (!langMenu.open) return;
      langMenu.open = false;
      if (focus) summary?.focus();
    };
    document.addEventListener("click", (e) => {
      if (langMenu.open && !langMenu.contains(e.target)) langMenu.open = false;
    });
    langMenu.addEventListener("keydown", (e) => {
      const all = items();
      const index = all.indexOf(document.activeElement);
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!langMenu.open) langMenu.open = true;
        all[(index + 1) % all.length]?.focus();
      } else if (e.key === "ArrowUp" && langMenu.open) {
        e.preventDefault();
        all[(index - 1 + all.length) % all.length]?.focus();
      } else if (e.key === "Home" && langMenu.open) {
        e.preventDefault();
        all[0]?.focus();
      } else if (e.key === "End" && langMenu.open) {
        e.preventDefault();
        all.at(-1)?.focus();
      }
    });
  }

  const root = document.documentElement;
  const isPt = (root.lang || "").toLowerCase().startsWith("pt");

  // Theme: follows the system until the user chooses; preference stays only in this browser.
  const button = document.getElementById("site-theme");
  if (!button) return;
  const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  const sync = () => {
    const dark = isDark();
    const label = isPt
      ? dark ? "Usar o tema claro" : "Usar o tema escuro"
      : dark ? "Use light theme" : "Use dark theme";
    button.setAttribute("aria-label", label);
    button.dataset.tip = label;
    button.querySelector("use")?.setAttribute("href", dark ? "#i-sun" : "#i-moon");
  };
  button.addEventListener("click", () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("epistula-site-theme", root.dataset.theme); } catch { /* storage unavailable: applies only to this visit */ }
    sync();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", sync);
  sync();
})();

// Blog: category filter on the index page without reloading.
(() => {
  const buttons = document.querySelectorAll(".blog__filter");
  if (!buttons.length) return;
  const items = document.querySelectorAll(".blog [data-tag]");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const tag = button.dataset.filter;
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      for (const item of items) item.hidden = tag !== "all" && item.dataset.tag !== tag;
    });
  }
})();

/* ============================================================
   Femboy Client — site behaviour
   Theme engine mirrors src/renderer/app.js THEMES.
   ============================================================ */

(() => {
  "use strict";

  const THEMES = [
    { id: "femboy",     name: "Femboy",      desc: "Pastel pink & lilac",        accent: "#f09bc8", accent2: "#b692e6", bg: "#120c16", panel: "#1d1722", on: "#2f1324" },
    { id: "rainbow",    name: "Pride",       desc: "Rainbow warmth on dark",     accent: "#ff6b6b", accent2: "#ffd36b", bg: "#140f16", panel: "#201724", on: "#1b0f18" },
    { id: "lesbian",    name: "Lesbian",     desc: "Sunset orange, rose & plum", accent: "#ff8a5b", accent2: "#ff4f8b", bg: "#170b10", panel: "#241119", on: "#1b0f18" },
    { id: "gay",        name: "Gay",         desc: "Teal, seafoam & deep blue",  accent: "#2ec7a6", accent2: "#7be7c7", bg: "#0a1414", panel: "#10201f", on: "#07161a" },
    { id: "bisexual",   name: "Bisexual",    desc: "Magenta, purple & blue",     accent: "#ff4fa3", accent2: "#a45bff", bg: "#120a18", panel: "#1c1028", on: "#1b0f18" },
    { id: "pansexual",  name: "Pansexual",   desc: "Pink, yellow & cyan",        accent: "#ff5fa2", accent2: "#ffd85e", bg: "#14101a", panel: "#1f1828", on: "#1b0f18" },
    { id: "trans",      name: "Trans",       desc: "Sky blue, pink & white",     accent: "#6cc4ff", accent2: "#ff8ac9", bg: "#0c1119", panel: "#141b27", on: "#07131f" },
    { id: "nonbinary",  name: "Non-Binary",  desc: "Gold, violet & soft white",  accent: "#f2d35c", accent2: "#9b7bff", bg: "#12101a", panel: "#1c1928", on: "#1b1410" },
    { id: "asexual",    name: "Asexual",     desc: "Purple, silver & black",     accent: "#9b59d0", accent2: "#cfcfcf", bg: "#111014", panel: "#1a1820", on: "#150f1c" },
    { id: "aromantic",  name: "Aromantic",   desc: "Green, mint & slate",        accent: "#57c97a", accent2: "#b9f0c8", bg: "#0b1410", panel: "#121f19", on: "#0b1a12" },
    { id: "genderfluid",name: "Genderfluid", desc: "Pink, violet, blue & night", accent: "#ff6fb1", accent2: "#8f6bff", bg: "#13101c", panel: "#1d1828", on: "#1b0f18" },
    { id: "agender",    name: "Agender",     desc: "Lime, silver & charcoal",    accent: "#b8e986", accent2: "#d6d6d6", bg: "#0f120e", panel: "#171b16", on: "#151a12" },
    { id: "intersex",   name: "Intersex",    desc: "Gold & violet on plum",      accent: "#ffd24a", accent2: "#7a4bd8", bg: "#140d18", panel: "#201425", on: "#1e1503" },
    { id: "vaporwave",  name: "Vaporwave",   desc: "Magenta & cyan neon",        accent: "#ff71ce", accent2: "#01cdfe", bg: "#120b1c", panel: "#1b1129", on: "#24031c" },
    { id: "midnight",   name: "Midnight",    desc: "Mint & lilac on deep green", accent: "#8ef0c8", accent2: "#b39aff", bg: "#0b1110", panel: "#121a19", on: "#062018" },
    { id: "tsundere",   name: "Tsundere",    desc: "Hot pink & amber on black",  accent: "#ff5d86", accent2: "#ffb066", bg: "#140a0f", panel: "#1e1017", on: "#2a0812" }
  ];

  const DEFAULT_THEME = "femboy";
  const STORAGE_KEY = "fc-site-theme";
  const root = document.documentElement;
  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

  /* ---------- colour helpers ---------- */
  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function mix(a, b, ratio) {
    const A = hexToRgb(a);
    const B = hexToRgb(b);
    const r = Math.round(A.r + (B.r - A.r) * ratio);
    const g = Math.round(A.g + (B.g - A.g) * ratio);
    const bl = Math.round(A.b + (B.b - A.b) * ratio);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  /* ---------- theme engine ---------- */
  let activeTheme = DEFAULT_THEME;

  function applyTheme(id, persist = true) {
    const theme = THEMES.find((t) => t.id === id) || THEMES[0];
    activeTheme = theme.id;

    const a = hexToRgb(theme.accent);
    const b = hexToRgb(theme.accent2);
    const p = hexToRgb(theme.panel);

    root.dataset.theme = theme.id;
    root.style.setProperty("--accent", theme.accent);
    root.style.setProperty("--accent2", theme.accent2);
    root.style.setProperty("--accent-rgb", `${a.r}, ${a.g}, ${a.b}`);
    root.style.setProperty("--accent2-rgb", `${b.r}, ${b.g}, ${b.b}`);
    root.style.setProperty("--bg", theme.bg);
    root.style.setProperty("--bg2", mix(theme.panel, "#ffffff", 0.05));
    root.style.setProperty("--panel", `rgba(${p.r}, ${p.g}, ${p.b}, 0.66)`);
    root.style.setProperty("--panel-solid", theme.panel);
    root.style.setProperty("--panel2", mix(theme.panel, "#ffffff", 0.07));
    root.style.setProperty("--on-accent", theme.on);

    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme.bg);

    const nameEl = $("[data-theme-name]");
    const descEl = $("[data-theme-desc]");
    if (nameEl) nameEl.textContent = theme.name;
    if (descEl) descEl.textContent = theme.desc;

    const live = $("[data-swatches-live]");
    if (live) {
      live.replaceChildren(
        ...[[theme.accent, theme.accent2], [theme.accent2, theme.accent], [theme.accent, theme.bg]].map((pair) => {
          const s = document.createElement("span");
          s.style.background = `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
          return s;
        })
      );
    }

    $$(".theme-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.themeId === theme.id);
      chip.setAttribute("aria-pressed", String(chip.dataset.themeId === theme.id));
    });

    if (persist) {
      try {
        const keys = [
          "--accent", "--accent2", "--accent-rgb", "--accent2-rgb", "--bg", "--bg2",
          "--panel", "--panel-solid", "--panel2", "--on-accent"
        ];
        const snapshot = { id: theme.id };
        keys.forEach((key) => {
          snapshot[key] = root.style.getPropertyValue(key);
        });
        localStorage.setItem(STORAGE_KEY, theme.id);
        localStorage.setItem("fc-site-palette", JSON.stringify(snapshot));
      } catch (_err) {
        /* storage blocked — theme still applies for the session */
      }
    }
  }

  let toastTimer = null;

  function showToast(message) {
    const toast = $("#site-toast");
    if (!toast) return;
    const text = $(".toast-text", toast);
    if (text) text.textContent = message;
    toast.classList.remove("is-open");
    void toast.offsetWidth;
    toast.classList.add("is-open");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-open"), 2400);
  }

  function buildThemeGrid() {
    const grid = $("[data-theme-grid]");
    if (!grid) return;

    const frag = document.createDocumentFragment();
    THEMES.forEach((theme) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-chip";
      btn.dataset.themeId = theme.id;
      btn.setAttribute("aria-pressed", "false");
      btn.style.setProperty("--chip-accent", theme.accent);
      btn.title = `${theme.name} — ${theme.desc}`;

      const dots = document.createElement("span");
      dots.className = "chip-dots";
      dots.setAttribute("aria-hidden", "true");
      [theme.accent, theme.accent2, theme.panel].forEach((c) => {
        const i = document.createElement("i");
        i.style.setProperty("--c", c);
        dots.appendChild(i);
      });

      const name = document.createElement("span");
      name.className = "chip-name";
      name.textContent = theme.name;

      const desc = document.createElement("span");
      desc.className = "chip-desc";
      desc.textContent = theme.desc;

      btn.append(dots, name, desc);
      btn.addEventListener("click", () => {
        applyTheme(theme.id);
        showToast(`${theme.name} theme`);
      });
      frag.appendChild(btn);
    });

    grid.replaceChildren(frag);
  }

  function buildStaticSwatches() {
    const row = $("[data-swatches]");
    if (!row) return;
    row.replaceChildren(
      ...THEMES.map((t) => {
        const s = document.createElement("span");
        s.style.background = `linear-gradient(140deg, ${t.accent}, ${t.accent2})`;
        s.title = `${t.name} — ${t.desc}`;
        return s;
      })
    );
  }

  /* ---------- launcher mock progress strip ---------- */
  function primeMock() {
    const launch = $(".lm-launch");
    if (!launch) return;
    launch.addEventListener("click", (e) => {
      e.preventDefault();
      const track = $(".lm-track i");
      if (track) {
        track.style.animation = "none";
        void track.offsetWidth;
        track.style.animation = "track-breathe 1.1s var(--ease) infinite";
      }
    });
  }

  /* ---------- github release data ---------- */
  const REPO = "blawyxd/femboy-client";

  function formatSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return null;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function loadRelease() {
    const fallbackVersion = "0.1.31";
    const setText = (sel, value) => {
      if (!value) return;
      $$(sel).forEach((el) => {
        el.textContent = value;
      });
    };

    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (!res.ok) throw new Error(`GitHub ${res.status}`);
      const rel = await res.json();

      const tag = String(rel.tag_name || "").replace(/^v/i, "");
      const assets = Array.isArray(rel.assets) ? rel.assets : [];

      const installer = assets.find((a) => /Setup[-_. ].*\.exe$/i.test(a.name));
      const portable = assets.find((a) => /\.exe$/i.test(a.name) && !/Setup/i.test(a.name));
      const releaseUrl = rel.html_url || `https://github.com/${REPO}/releases/latest`;

      setText("[data-version]", tag || fallbackVersion);
      setText("[data-dl-version]", `v${tag || fallbackVersion}`);

      const installLink = $("[data-dl-installer]");
      const portableLink = $("[data-dl-portable]");
      if (installLink) installLink.href = installer?.browser_download_url || releaseUrl;
      if (portableLink) portableLink.href = portable?.browser_download_url || releaseUrl;

      const installMeta = $("[data-dl-installer]")?.closest(".dl-card")?.querySelectorAll(".dl-meta span");
      const portableMeta = $("[data-dl-portable]")?.closest(".dl-card")?.querySelectorAll(".dl-meta span");
      if (installMeta?.[1] && installer) installMeta[1].textContent = formatSize(installer.size) || "available";
      if (portableMeta?.[1] && portable) portableMeta[1].textContent = formatSize(portable.size) || "available";
    } catch (_err) {
      setText("[data-version]", fallbackVersion);
      setText("[data-dl-version]", `v${fallbackVersion}`);
      const links = ["[data-dl-installer]", "[data-dl-portable]"];
      links.forEach((sel) => {
        const el = $(sel);
        if (el) el.href = `https://github.com/${REPO}/releases/latest`;
      });
      $$("[data-dl-size]").forEach((el) => {
        el.textContent = "on GitHub";
      });
    }
  }

  /* ---------- scroll behaviour ---------- */
  function initNav() {
    const wrap = $(".nav-wrap");
    const links = $$("[data-nav]");
    const sections = links
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);

    const onScroll = () => {
      if (wrap) wrap.classList.toggle("is-stuck", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    if (!("IntersectionObserver" in window) || !sections.length) return;

    const seen = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => seen.set(entry.target, entry));
        const visible = Array.from(seen.values())
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        links.forEach((a) => {
          const isActive = visible && a.getAttribute("href") === `#${visible.target.id}`;
          a.classList.toggle("active", Boolean(isActive));
        });
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.25, 0.5, 1] }
    );

    sections.forEach((s) => observer.observe(s));
  }

  function initReveal() {
    const items = $$(".reveal");
    if (!items.length) return;

    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = Number(el.dataset.revealDelay || 0);
          window.setTimeout(() => el.classList.add("is-in"), delay);
          observer.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.1 }
    );

    items.forEach((el, index) => {
      if (!el.dataset.revealDelay) el.dataset.revealDelay = String((index % 5) * 55);
      observer.observe(el);
    });
  }

  function initTilt() {
    const mock = $("#launcherMock");
    if (!mock || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    mock.addEventListener("pointermove", (event) => {
      const rect = mock.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      mock.style.setProperty("--ry", `${(nx * 9).toFixed(2)}deg`);
      mock.style.setProperty("--rx", `${(-ny * 7).toFixed(2)}deg`);
    });
    mock.addEventListener("pointerleave", () => {
      mock.style.setProperty("--ry", "-6deg");
      mock.style.setProperty("--rx", "2deg");
    });
  }

  function initNavToggle() {
    const button = $(".nav-toggle");
    const menu = $("#navmenu");
    if (!button || !menu) return;

    const setOpen = (open) => {
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      menu.classList.toggle("is-open", open);
    };

    button.addEventListener("click", () => setOpen(button.getAttribute("aria-expanded") !== "true"));
    menu.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });
  }

  function init() {
    buildThemeGrid();
    buildStaticSwatches();

    let stored = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch (_err) {
      stored = null;
    }
    applyTheme(stored && THEMES.some((t) => t.id === stored) ? stored : DEFAULT_THEME, false);

    primeMock();
    initNav();
    initTilt();
    initNavToggle();
    initReveal();
    loadRelease();

    const toast = $("#site-toast");
    if (toast) {
      toast.addEventListener("mouseenter", () => clearTimeout(toastTimer));
      toast.addEventListener("mouseleave", () => {
        toastTimer = window.setTimeout(() => toast.classList.remove("is-open"), 900);
      });
    }

    const year = $("[data-year]");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

(() => {
  const api = window.femboy;
  const state = {
    config: null,
    selectedProfileId: null,
    logs: [],
    account: null,
    modsPage: 0,
    packsPage: 0,
    modsTotal: null,
    packsTotal: null,
    activeModSubtab: "mods",
    modsLoaded: false,
    installed: {},
    downloads: {},
    theme: "femboy",
    appVersion: null,
    updateReady: false
  };

  // Paint the saved theme before first render to avoid a flash of the default palette.
  try {
    const storedTheme = localStorage.getItem("femboy.theme");
    if (storedTheme) document.documentElement.dataset.theme = storedTheme;
  } catch (_err) {
    /* storage unavailable */
  }

  const PAGE_SIZE = 24;

  const PROFILE_TYPE_LABELS = {
    vanilla: "Vanilla",
    fabric: "Fabric",
    forge: "Forge",
    neoforge: "NeoForge",
    quilt: "Quilt"
  };

  function suggestedProfileName(type, version) {
    return `${profileTypeLabel(type)} ${version || "1.20.4"}`;
  }

  function profileTypeLabel(type) {
    const key = String(type || "vanilla").toLowerCase();
    return PROFILE_TYPE_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1);
  }

  function profileDisplayName(profile) {
    const raw = String(profile?.name || "").trim();
    if (!raw || /^(Profile\s+)?\d+$/i.test(raw)) {
      return suggestedProfileName(profile?.type, profile?.version);
    }
    return raw;
  }

  function profileSlug(name) {
    const slug = String(name || "")
      .normalize("NFKD")
      .replace(/[^\w\s-]+/g, "-")
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    if (!slug || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(slug)) {
      return slug ? `${slug}-instance` : "instance";
    }
    return slug;
  }

  // Curated catalog: selected versions.
  const MC_VERSION_CATALOG = [
    { id: "26.3", tier: "New" },
    { id: "26.2", tier: "New" },
    { id: "26.1.2", tier: "New" },
    { id: "1.21.11", tier: "Main" },
    { id: "1.21.10", tier: "Main" },
    { id: "1.21.1", tier: "Main" },
    { id: "1.8.9", tier: "Legacy", note: "classic" }
  ];

  const MC_VERSION_META = Object.fromEntries(MC_VERSION_CATALOG.map((v) => [v.id, v]));
  const MC_VERSIONS_ALL = MC_VERSION_CATALOG.map((v) => v.id);

  const MC_VERSIONS_BY_LOADER = {
    vanilla: MC_VERSIONS_ALL,
    fabric: ["26.3", "26.2", "26.1.2", "1.21.11", "1.21.10", "1.21.1"],
    forge: ["1.8.9"],
    neoforge: ["26.3", "26.2", "26.1.2", "1.21.11", "1.21.10", "1.21.1"],
    quilt: ["1.21.11", "1.21.10", "1.21.1"]
  };

  const THEMES = [
    { id: "femboy", name: "Femboy", desc: "Pastel pink & lilac", colors: ["#f09bc8", "#b692e6", "#1d1722"] },
    { id: "rainbow", name: "Pride", desc: "Rainbow warmth on dark", colors: ["#ff6b6b", "#ffd36b", "#6be3a1"] },
    { id: "lesbian", name: "Lesbian", desc: "Sunset orange, rose & plum", colors: ["#ff8a5b", "#ff4f8b", "#4a1630"] },
    { id: "gay", name: "Gay", desc: "Teal, seafoam & deep blue", colors: ["#2ec7a6", "#7be7c7", "#123a3a"] },
    { id: "bisexual", name: "Bisexual", desc: "Magenta, purple & blue", colors: ["#ff4fa3", "#a45bff", "#4a7dff"] },
    { id: "pansexual", name: "Pansexual", desc: "Pink, yellow & cyan", colors: ["#ff5fa2", "#ffd85e", "#5fd7ff"] },
    { id: "trans", name: "Trans", desc: "Sky blue, pink & white", colors: ["#6cc4ff", "#ff8ac9", "#ffffff"] },
    { id: "nonbinary", name: "Non-Binary", desc: "Gold, violet & soft white", colors: ["#f2d35c", "#9b7bff", "#f4eef8"] },
    { id: "asexual", name: "Asexual", desc: "Purple, silver & black", colors: ["#9b59d0", "#cfcfcf", "#171717"] },
    { id: "aromantic", name: "Aromantic", desc: "Green, mint & slate", colors: ["#57c97a", "#b9f0c8", "#1a2520"] },
    { id: "genderfluid", name: "Genderfluid", desc: "Pink, violet, blue & night", colors: ["#ff6fb1", "#8f6bff", "#3ea0ff"] },
    { id: "agender", name: "Agender", desc: "Lime, silver & charcoal", colors: ["#b8e986", "#d6d6d6", "#1b1d1b"] },
    { id: "intersex", name: "Intersex", desc: "Gold & violet on plum", colors: ["#ffd24a", "#7a4bd8", "#2a1830"] },
    { id: "vaporwave", name: "Vaporwave", desc: "Magenta & cyan neon", colors: ["#ff71ce", "#01cdfe", "#1b1129"] },
    { id: "midnight", name: "Midnight", desc: "Mint & lilac on deep green", colors: ["#8ef0c8", "#b39aff", "#121a19"] },
    { id: "tsundere", name: "Tsundere", desc: "Hot pink & amber on black", colors: ["#ff5d86", "#ffb066", "#1e1017"] }
  ];

  const DEFAULT_THEME = "femboy";

  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function log(msg) {
    const time = new Date().toLocaleTimeString();
    state.logs.push({ time, msg: String(msg) });
    const el = $("log");
    if (!el) return;
    const line = document.createElement("div");
    line.className = "log-line";
    line.innerHTML = `<span class="t">[${time}]</span>${escapeHtml(String(msg))}`;
    el.appendChild(line);
    while (el.children.length > 400) el.removeChild(el.firstElementChild);
    el.scrollTop = el.scrollHeight;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function toast(message, kind = "info", ttl = 4200) {
    const host = $("toasts");
    if (!host) return;
    const el = document.createElement("div");
    el.className = `toast toast-${kind}`;
    el.textContent = String(message);
    host.appendChild(el);
    while (host.children.length > 5) host.removeChild(host.firstElementChild);
    setTimeout(() => {
      el.style.transition = "opacity .22s ease, transform .22s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
      setTimeout(() => el.remove(), 240);
    }, Math.max(1200, ttl));
  }

  function installedEntry(projectId) {
    if (!projectId) return null;
    return state.installed?.[projectId] || null;
  }

  function paintInstalledBadge(card, projectId) {
    const btn = card?.querySelector("[data-install], [data-builtin-install]");
    if (!btn) return;
    const entry = installedEntry(projectId);
    btn.disabled = false;
    btn.classList.remove("is-busy", "is-failed");
    if (entry) {
      btn.classList.add("is-installed");
      btn.textContent = "Installed";
      btn.title = `Installed ${entry.file || "jar"}${entry.version ? ` (${entry.version})` : ""}. Click to reinstall or update.`;
    } else {
      btn.classList.remove("is-installed");
      btn.textContent = "Install";
      btn.title = "";
    }
  }

  async function refreshInstalled(profile = getSelectedProfile()) {
    state.installed = {};
    if (!profile || !api?.mods?.installed) return;
    try {
      const res = await api.mods.installed({ profileId: profile.id });
      if (res?.ok && res.entries) state.installed = res.entries;
    } catch (_err) {
      state.installed = {};
    }
  }

  function profileIconMarkup(icon, name) {
    const raw = String(icon || "").trim();
    // ignore old emoji/junk icons; accept short clean text
    const clean = raw && /^[A-Za-z0-9 _.-]{1,4}$/.test(raw) ? raw : "";
    const label = clean || String(name || "FC").trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "FC";
    return `<span>${escapeHtml(label.slice(0, 3))}</span>`;
  }

  const USER_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.2" fill="#3a1028" fill-opacity=".35" stroke="#3a1028" stroke-width="1.2"/><path d="M5.5 19c0-3.2 2.8-5.5 6.5-5.5s6.5 2.3 6.5 5.5" stroke="#3a1028" stroke-width="1.2" stroke-linecap="round"/></svg>`;
  const USER_SVG_SIGNED = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.2" fill="#3a1028" fill-opacity=".2" stroke="#3a1028" stroke-width="1.2"/><path d="M5.5 19c0-3.2 2.8-5.5 6.5-5.5s6.5 2.3 6.5 5.5" stroke="#3a1028" stroke-width="1.2" stroke-linecap="round"/><circle cx="17.5" cy="16.5" r="3.5" fill="#9af0c2"/><path d="M16 16.5l1 1 2-2.2" stroke="#1f5a3a" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function setStatus(text) {
    const el = $("launch-status");
    if (el) el.textContent = `Status: ${text}`;
  }

  let progressResetTimer = null;
  function setProgress(percent, label) {
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    const fill = $("launch-progress");
    const text = $("launch-progress-text");
    const bar = $("statusbar");
    if (fill) fill.style.width = `${p}%`;
    if (text) text.textContent = label || (p > 0 ? `${Math.round(p)}%` : "");
    if (bar) bar.classList.toggle("is-busy", p > 0);

    clearTimeout(progressResetTimer);
    if (p >= 100) {
      progressResetTimer = setTimeout(() => {
        if (fill) fill.style.width = "0%";
        if (text) text.textContent = "";
        bar?.classList.remove("is-busy");
      }, 3200);
    }
  }

  function switchTab(tab) {
    $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $$(".tab").forEach((t) => t.classList.toggle("active", t.id === `tab-${tab}`));
    if (tab === "mods") {
      refreshInstalled().then(() => repaintInstalledBadges()).catch(() => {});
      if (!state.modsLoaded) {
        state.modsLoaded = true;
        searchMods(true);
        searchPacks(true);
      }
    }
  }

  function getSelectedProfile() {
    if (!state.config) return null;
    const profiles = state.config.profiles || [];
    let profile = profiles.find((p) => p.id === state.selectedProfileId) || null;
    if (!profile) {
      // Stale selection (deleted or imported profile) must never make installs
      // silently do nothing. Fall back to the first real instance.
      profile = profiles.find((p) => p.id === state.config.selectedProfileId)
        || profiles[0]
        || null;
      if (profile) {
        state.selectedProfileId = profile.id;
        state.config.selectedProfileId = profile.id;
        api?.config.set({ selectedProfileId: profile.id }).catch(() => {});
      }
    }
    return profile;
  }

  function renderProfiles() {
    const list = $("profiles-list");
    if (!list || !state.config) return;
    list.innerHTML = "";
    for (const profile of state.config.profiles || []) {
      const card = document.createElement("div");
      card.className = "profile-card" + (profile.id === state.selectedProfileId ? " selected" : "");
      card.innerHTML = `
        <div class="profile-card-top">
          <div class="profile-icon">${escapeHtml(profile.icon || "🎀")}</div>
          <div>
            <div class="profile-card-name">${escapeHtml(profileDisplayName(profile))}</div>
            <div class="profile-card-meta">${escapeHtml(profileTypeLabel(profile.type))} • ${escapeHtml(profile.version)}</div>
          </div>
        </div>
        <div class="profile-card-actions">
          <button class="mini-btn" data-action="select" data-id="${escapeHtml(profile.id)}">Select</button>
          <button class="mini-btn" data-action="edit" data-id="${escapeHtml(profile.id)}">Rename/Edit</button>
          <button class="mini-btn" data-action="folder" data-id="${escapeHtml(profile.id)}">Folder</button>
          <button class="mini-btn danger" data-action="delete" data-id="${escapeHtml(profile.id)}">Delete</button>
        </div>
      `;
      card.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (btn) return;
        openInstanceModal(profile.id);
      });
      card.querySelector('[data-action="select"]').addEventListener("click", () => openInstanceModal(profile.id));
      card.querySelector('[data-action="edit"]').addEventListener("click", () => openModal(profile));
      card.querySelector('[data-action="folder"]').addEventListener("click", async () => {
        if (profile.gameDir && api?.shell?.openPath) await api.shell.openPath(profile.gameDir);
      });
      card.querySelector('[data-action="delete"]').addEventListener("click", () => {
        if (confirm(`Delete instance "${profileDisplayName(profile)}"?`)) deleteProfile(profile.id);
      });
      list.appendChild(card);
    }
    syncSidebar();
  }

  function refreshSkinPreview() {
    const acc = state.account;
    const name = acc?.name || state.config?.username || "";
    const img = $("skin-preview");
    const nameEl = $("skin-preview-name");
    const note = $("skin-preview-note");
    if (nameEl) nameEl.textContent = name || "Player";
    if (!img) return;
    if (!name) {
      img.style.display = "none";
      img.removeAttribute("src");
      if (note) note.textContent = "Set a username or sign in to preview a skin.";
      return;
    }
    // mc-heads supports username; works for most public skins
    const url = `https://mc-heads.net/body/${encodeURIComponent(name)}/220`;
    img.onload = () => { img.style.display = "block"; };
    img.onerror = () => { img.style.display = "none"; if (note) note.textContent = "Could not load skin preview (name may not have a public skin)."; };
    img.src = url;
    if (note) note.textContent = acc?.type === "microsoft" ? "Showing public skin for your account name." : "Showing public skin by username (offline name).";
  }

  function renderAccount() {
    const acc = state.account;
    const name = acc?.name || state.config?.username || "Femboy";
    const signedIn = !!acc?.name && acc?.type === "microsoft";

    const expired = signedIn && acc?.sessionExpired && !acc?.canRefresh;
    $("sidebar-username").textContent = name;
    $("account-status").textContent = signedIn
      ? (expired ? "session expired - sign in again" : "microsoft signed in")
      : "offline mode";
    $("account-avatar").innerHTML = signedIn ? USER_SVG_SIGNED : USER_SVG;

    const settingsName = $("settings-account-name");
    const settingsDetail = $("settings-account-detail");
    const settingsAvatar = $("settings-avatar");
    if (settingsName) settingsName.textContent = signedIn ? acc.name : "Not signed in";
    if (settingsDetail) settingsDetail.textContent = signedIn
      ? (expired
        ? "Your Microsoft session expired and can no longer be renewed. Sign out, then sign in again once."
        : `Signed in with Microsoft. UUID: ${acc.uuid || "unknown"}`)
      : "Offline mode - you can still test launches with a local name.";
    if (settingsAvatar) settingsAvatar.innerHTML = signedIn ? USER_SVG_SIGNED : USER_SVG;
    refreshSkinPreview();
  }

  function syncSidebar() {
    const p = getSelectedProfile();
    renderAccount();
    $("sidebar-profile").textContent = p ? profileDisplayName(p) : "No profile";
    $("sidebar-version").textContent = p ? `${profileTypeLabel(p.type)} • ${p.version}` : "No instance selected";
    const modsTarget = $("mods-target");
    if (modsTarget) modsTarget.textContent = p ? `${profileDisplayName(p)} • ${p.version}` : "no instance selected";
  }

  async function selectProfile(id) {
    state.selectedProfileId = id;
    if (state.config) {
      state.config.selectedProfileId = id;
      await api?.config.set({ selectedProfileId: id });
    }
    renderProfiles();
    await refreshInstalled();
    renderBuiltinMods();
    repaintInstalledBadges();
  }

  function repaintInstalledBadges() {
    document.querySelectorAll("#mods-results [data-install]").forEach((btn) => {
      paintInstalledBadge(btn.closest(".mod-card"), btn.getAttribute("data-install"));
    });
  }

  async function deleteProfile(id) {
    if (!state.config) return;
    if ((state.config.profiles || []).length <= 1) {
      log("Can't delete the last instance.");
      return;
    }
    state.config.profiles = state.config.profiles.filter((p) => p.id !== id);
    if (state.selectedProfileId === id) {
      state.selectedProfileId = state.config.profiles[0].id;
      state.config.selectedProfileId = state.selectedProfileId;
    }
    await api?.config.set({ profiles: state.config.profiles, selectedProfileId: state.selectedProfileId });
    renderProfiles();
    await refreshInstalled();
    renderBuiltinMods();
    repaintInstalledBadges();
    log("Instance deleted.");
  }

  function versionsForLoader(loader) {
    return MC_VERSIONS_BY_LOADER[loader] || MC_VERSIONS_ALL;
  }

  function versionLabel(id) {
    const note = MC_VERSION_META[id]?.note;
    return note ? `${id} · ${note}` : id;
  }

  function buildVersionOptions(versions, selected = "", includeAny = false) {
    const tiers = new Map();
    for (const v of versions) {
      const tier = MC_VERSION_META[v]?.tier || "Other";
      if (!tiers.has(tier)) tiers.set(tier, []);
      tiers.get(tier).push(v);
    }
    const parts = [];
    if (includeAny) parts.push(`<option value="">Any version</option>`);
    for (const [tier, list] of tiers) {
      parts.push(`<optgroup label="${escapeHtml(tier)}">`);
      for (const v of list) {
        const isSelected = v === selected ? " selected" : "";
        parts.push(`<option value="${escapeHtml(v)}"${isSelected}>${escapeHtml(versionLabel(v))}</option>`);
      }
      parts.push(`</optgroup>`);
    }
    return parts.join("");
  }

  function populateVersionSelect(loader, selected) {
    const sel = $("p-version");
    if (!sel) return;
    const versions = versionsForLoader(loader).slice();
    const pick = selected || versions[0];
    // A profile can point at a version outside the curated catalog. Never
    // rewrite it just because the user opened the editor and renamed something.
    if (pick && !versions.includes(pick)) versions.unshift(pick);
    sel.innerHTML = buildVersionOptions(versions, pick);
    const note = $("p-version-note");
    if (note) note.textContent = `${versions.length} supported versions for ${loader}.`;
    refreshProfileNameHint();
  }

  function refreshProfileNameHint() {
    const input = $("p-name");
    if (!input) return;
    input.placeholder = suggestedProfileName($("p-type")?.value, $("p-version")?.value);
  }

  function populateSearchVersionSelect(selectId, loader, selected = "") {
    const sel = $(selectId);
    if (!sel) return;
    const versions = loader ? (versionsForLoader(loader) || MC_VERSIONS_ALL) : MC_VERSIONS_ALL;
    sel.innerHTML = buildVersionOptions(versions, selected, true);
    if (selected && versions.includes(selected)) sel.value = selected;
    else sel.value = "";
  }

  function themeById(id) {
    return THEMES.find((t) => t.id === id) || THEMES[0];
  }

  function themeSwatchesHtml(colors) {
    return (colors || []).map((c) => `<i style="background:${escapeHtml(c)}"></i>`).join("");
  }

  function renderThemePicker() {
    const menu = $("theme-dropdown-menu");
    const label = $("theme-dropdown-label");
    const swatches = $("theme-dropdown-swatches");
    const active = themeById(state.theme || DEFAULT_THEME);
    if (label) label.textContent = active.name;
    if (swatches) swatches.innerHTML = themeSwatchesHtml(active.colors);
    if (!menu) return;
    menu.innerHTML = THEMES.map((t) => {
      const selected = t.id === active.id;
      return `
        <button type="button" class="theme-option${selected ? " active" : ""}" role="option" aria-selected="${selected ? "true" : "false"}" data-theme-id="${escapeHtml(t.id)}">
          <span class="theme-option-name">${escapeHtml(t.name)}</span>
          <span class="theme-swatches" aria-hidden="true">${themeSwatchesHtml(t.colors)}</span>
        </button>
      `;
    }).join("");
  }

  function closeThemeDropdown() {
    $("theme-dropdown-menu")?.classList.add("hidden");
    $("theme-dropdown-trigger")?.setAttribute("aria-expanded", "false");
  }

  function toggleThemeDropdown() {
    const menu = $("theme-dropdown-menu");
    const trigger = $("theme-dropdown-trigger");
    if (!menu || !trigger) return;
    const open = menu.classList.toggle("hidden") === false;
    trigger.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function applyTheme(id) {
    const theme = themeById(id);
    state.theme = theme.id;
    document.documentElement.dataset.theme = theme.id;
    try { localStorage.setItem("femboy.theme", theme.id); } catch (_err) { /* storage unavailable */ }
    renderThemePicker();
    return theme.id;
  }

  async function setTheme(id) {
    const theme = themeById(id);
    applyTheme(theme.id);
    log(`Theme: ${theme.name}`);
    if (api?.config?.set) {
      try {
        state.config = await api.config.set({ theme: theme.id });
      } catch (err) {
        log(`Could not save theme: ${err.message || String(err)}`);
      }
    }
  }

  function openModal(editProfile = null) {
    state.editingProfileId = editProfile?.id || null;
    $("modal-title").textContent = editProfile ? "Edit Instance" : "Add Instance";
    $("p-name").value = editProfile?.name || "";
    $("p-type").value = editProfile?.type || "vanilla";
    $("p-icon").value = editProfile?.icon || "";
    populateVersionSelect($("p-type").value, editProfile?.version || "1.20.4");
    $("modal").classList.remove("hidden");
    setTimeout(() => $("p-name")?.focus(), 30);
  }

  function closeModal() {
    $("modal").classList.add("hidden");
    state.editingProfileId = null;
    $("p-name").value = "";
    $("p-icon").value = "";
    $("p-type").value = "vanilla";
    populateVersionSelect("vanilla", "1.20.4");
  }

  async function addLocalModJar() {
    const p = getSelectedProfile();
    if (!p) {
      toast("Select an instance first, then add a mod file.", "error", 6000);
      log("Select an instance first.");
      return;
    }
    const jarPath = await api?.dialog?.selectFile([{ name: "Mod JAR", extensions: ["jar"] }]);
    if (!jarPath) return;
    toast("Copying mod file...", "info", 2200);
    try {
      const res = await api?.mods?.installLocal({ profileId: p.id, jarPath });
      if (res?.ok) {
        log(`Added mod: ${res.name}`);
        toast(`Added ${res.name}`, "success", 5000);
        refreshInstanceMods().catch(() => {});
      } else {
        throw new Error(res?.message || "unknown error");
      }
    } catch (err) {
      const message = err?.message || String(err);
      log(`Could not add mod: ${message}`);
      toast(`Couldn't add that mod: ${message}`, "error", 8000);
    }
  }

  function joinPath(base, ...parts) {
    const sep = base.includes("\\") ? "\\" : "/";
    return [String(base).replace(/[\\/]+$/, ""), ...parts.map((p) => String(p).replace(/^[\\/]+|[\\/]+$/g, ""))]
      .filter(Boolean)
      .join(sep);
  }

  async function openInstanceFolder(subdir = "") {
    const p = getSelectedProfile();
    if (!p?.gameDir) return;
    const target = subdir ? joinPath(p.gameDir, subdir) : p.gameDir;
    if (api?.files?.ensureDir) await api.files.ensureDir(target);
    if (api?.shell?.openPath) {
      const res = await api.shell.openPath(target);
      if (!res?.ok) log(`Could not open folder: ${res?.message || "unknown error"}`);
    }
  }

  async function refreshInstanceMods() {
    const p = getSelectedProfile();
    const list = $("inst-mods-list");
    if (!list) return;
    if (!p?.gameDir || !api?.files?.listDir) {
      list.innerHTML = `<div class="instance-empty">No instance folder available.</div>`;
      return;
    }
    const modsDir = joinPath(p.gameDir, "mods");
    const res = await api.files.listDir(modsDir);
    if (!res?.ok) {
      list.innerHTML = `<div class="instance-empty">Could not read the mods folder: ${escapeHtml(res?.message || "unknown error")}</div>`;
      return;
    }
    const items = (res?.items || []).filter((x) => !x.isDir && /\.(jar|jar\.disabled)$/i.test(x.name));
    if (!items.length) {
      list.innerHTML = `<div class="instance-empty">No mods installed yet. Use "Find Mods" to add some.</div>`;
      return;
    }
    list.innerHTML = "";
    for (const item of items) {
      const disabled = /\.jar\.disabled$/i.test(item.name);
      const row = document.createElement("div");
      row.className = "instance-mod-item";
      row.innerHTML = `
        <div>
          <div class="instance-mod-name">${escapeHtml(item.name)}</div>
          <div class="instance-mod-meta">${disabled ? "disabled" : "enabled"}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="mini-btn" data-toggle-mod="${escapeHtml(item.path)}">${disabled ? "Enable" : "Disable"}</button>
          <button class="mini-btn danger" data-del-mod="${escapeHtml(item.path)}">Remove</button>
        </div>
      `;
      row.querySelector("[data-toggle-mod]").addEventListener("click", async () => {
        const to = disabled ? item.path.replace(/\.disabled$/i, "") : (item.path + ".disabled");
        const r = await api.files.rename(item.path, to);
        if (!r?.ok) log(`Could not update mod: ${r?.message || "unknown error"}`);
        refreshInstanceMods();
      });
      row.querySelector("[data-del-mod]").addEventListener("click", async () => {
        const ok = confirm(`Remove ${item.name}?`);
        if (!ok) return;
        const d = await api.files.delete(item.path);
        if (!d?.ok) log(`Could not remove mod: ${d?.message || "unknown error"}`);
        else log(`Removed mod: ${item.name}`);
        refreshInstanceMods();
      });
      list.appendChild(row);
    }
  }

  async function openInstanceModal(profileId) {
    if (profileId) await selectProfile(profileId);
    const p = getSelectedProfile();
    if (!p) return;
    $("inst-title").textContent = profileDisplayName(p);
    $("inst-sub").textContent = `${profileTypeLabel(p.type)} • ${p.version}`;
    $("instance-modal").classList.remove("hidden");
    await refreshInstanceMods();
    setTimeout(() => $("inst-close")?.focus(), 30);
  }

  function closeInstanceModal() {
    $("instance-modal").classList.add("hidden");
  }

  async function saveProfileFromModal() {
    const version = $("p-version").value.trim() || "1.20.4";
    const type = $("p-type").value;
    const name = $("p-name").value.trim() || suggestedProfileName(type, version);
    const icon = $("p-icon").value.trim() || "🎀";

    if (state.editingProfileId) {
      const p = (state.config.profiles || []).find((x) => x.id === state.editingProfileId);
      if (p) {
        p.name = name;
        p.version = version;
        p.type = type;
        p.modloader = type === "vanilla" ? "none" : type;
        p.icon = icon;
      }
      await api?.config.set({ profiles: state.config.profiles });
      closeModal();
      renderProfiles();
      await refreshInstalled();
      renderBuiltinMods();
      repaintInstalledBadges();
      refreshInstanceMods().catch(() => {});
      log(`Instance updated: ${name}`);
      return;
    }

    const baseDir = state.config.instancesDir || state.config.gameDir;
    const baseSlug = profileSlug(name);
    const taken = new Set((state.config.profiles || []).map((p) => (p.id || "").toLowerCase()));
    let id = baseSlug;
    let suffix = 2;
    while (taken.has(id.toLowerCase())) id = `${baseSlug}-${suffix++}`;
    const gameDir = joinPath(baseDir, id);
    const profile = { id, name, version, type, modloader: type === "vanilla" ? "none" : type, icon, gameDir };
    state.config.profiles.push(profile);
    state.config.selectedProfileId = id;
    state.selectedProfileId = id;
    await api?.config.set({ profiles: state.config.profiles, selectedProfileId: id, instancesDir: state.config.instancesDir });
    closeModal();
    renderProfiles();
    await refreshInstalled();
    renderBuiltinMods();
    repaintInstalledBadges();
    refreshInstanceMods().catch(() => {});
    log(`Instance added: ${name} (${version}, ${type})`);
  }

  function parseRamGb(value, fallback = 4) {
    const n = parseInt(String(value || "").replace(/[^0-9]/g, ""), 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  function setRamUi(gb) {
    const clamped = Math.max(2, Math.min(16, Number(gb) || 4));
    const slider = $("set-maxram");
    const label = $("ram-value-label");
    const min = $("set-minram");
    if (slider) slider.value = String(clamped);
    if (label) label.textContent = `${clamped} GB`;
    if (min) min.value = clamped <= 2 ? "1G" : "2G";
    const pct = ((clamped - 2) / (16 - 2)) * 100;
    if (slider) slider.style.background = `linear-gradient(90deg, var(--accent) 0%, var(--accent2) ${pct}%, rgba(255,255,255,0.12) ${pct}%)`;
    $$(".ram-preset").forEach((btn) => btn.classList.toggle("active", Number(btn.dataset.ram) === clamped));
  }

  function fillSettings() {
    const c = state.config || {};
    applyTheme(c.theme || DEFAULT_THEME);
    $("set-username").value = c.username || "";
    $("set-java").value = c.javaPath || "java";
    $("set-gamedir").value = c.gameDir || "";
    setRamUi(parseRamGb(c.maxRam, 4));
    $("set-width").value = c.windowWidth || 1280;
    $("set-height").value = c.windowHeight || 720;
    $("set-close").checked = !!c.closeOnLaunch;
  }

  async function saveSettings() {
    const maxGb = Math.max(2, Math.min(16, parseRamGb($("set-maxram").value, 4)));
    const gameDir = $("set-gamedir").value.trim();
    const patch = {
      username: $("set-username").value.trim() || "Femboy",
      javaPath: $("set-java").value.trim() || "java",
      gameDir,
      minRam: maxGb <= 2 ? "1G" : "2G",
      maxRam: `${maxGb}G`,
      windowWidth: Number($("set-width").value) || 1280,
      windowHeight: Number($("set-height").value) || 720,
      closeOnLaunch: $("set-close").checked,
      theme: state.theme || DEFAULT_THEME
    };
    if (gameDir) patch.instancesDir = joinPath(gameDir, "FemboyClient-Instances");
    if (!api?.config?.set) {
      log("Settings are read-only in this preview.");
      return;
    }
    try {
      state.config = await api.config.set(patch);
      syncSidebar();
      log("Settings saved.");
    } catch (err) {
      log(`Could not save settings: ${err?.message || String(err)}`);
      toast(`Settings not saved: ${err?.message || String(err)}`, "error", 7000);
    }
  }

  async function resetSettings() {
    if (!api?.config?.reset) return;
    try {
      state.config = await api.config.reset();
      state.selectedProfileId = state.config.selectedProfileId;
      applyTheme(state.config.theme || DEFAULT_THEME);
      fillSettings();
      renderProfiles();
      log("Settings reset to defaults.");
    } catch (err) {
      log(`Could not reset settings: ${err?.message || String(err)}`);
    }
  }

  async function refreshAccount() {
    if (!api?.auth) return;
    const res = await api.auth.get();
    state.account = res?.account || null;
    renderAccount();
  }

  async function loginMicrosoft() {
    if (!api?.auth) return;
    setStatus("opening Microsoft sign-in...");
    let res = null;
    try {
      res = await api.auth.loginMicrosoft();
    } catch (err) {
      res = { ok: false, message: err?.message || String(err) };
    }
    if (res?.ok) {
      state.account = res.account || null;
      if (state.account?.name && state.config) {
        state.config.username = state.account.name;
        $("set-username").value = state.account.name;
      }
      renderAccount();
      setStatus(`signed in as ${state.account?.name || "player"}.`);
      log(`Signed in as ${state.account?.name || "player"}.`);
      toast(`Signed in as ${state.account?.name || "player"}`, "success", 5000);
    } else {
      const message = res?.message || "unknown error";
      setStatus("sign-in failed.");
      log(`Sign-in failed: ${message}`);
      toast(`Microsoft sign-in failed: ${message}`, "error", 9000);
    }
  }

  async function logoutMicrosoft() {
    if (!api?.auth) return;
    await api.auth.logout();
    state.account = null;
    renderAccount();
    setStatus("signed out.");
    log("Signed out of Microsoft account.");
    toast("Signed out of Microsoft.", "info", 3500);
  }

  async function launch() {
    if (state.launching) return;
    const profile = getSelectedProfile();
    if (!profile) { log("No instance selected."); return; }
    state.launching = true;
    const btn = $("btn-launch");
    if (btn) { btn.disabled = true; btn.style.opacity = "0.7"; btn.querySelector("span").textContent = "Launching..."; }
    setStatus("Preparing launch...");
    setProgress(0, "0%");
    log(`Launching ${profileDisplayName(profile)} (${profile.version})...`);
    const res = await api.launch.start(profile);
    if (!res || !res.ok) {
      state.launching = false;
      if (btn) { btn.disabled = false; btn.style.opacity = ""; const s = btn.querySelector("span"); if (s) s.textContent = "Launch"; }
      setStatus("launch failed.");
      log(`Launch error: ${res?.message || "unknown error"}`);
    } else {
      if (btn) { const s = btn.querySelector("span"); if (s) s.textContent = "Running"; }
    }
  }

  function updatePager(kind) {
    const page = kind === "packs" ? state.packsPage : state.modsPage;
    const total = kind === "packs" ? state.packsTotal : state.modsTotal;
    const label = $(kind === "packs" ? "packs-page-label" : "mods-page-label");
    const prev = $(kind === "packs" ? "packs-prev" : "mods-prev");
    const next = $(kind === "packs" ? "packs-next" : "mods-next");
    if (label) label.textContent = `Page ${page + 1}`;
    if (prev) prev.disabled = page <= 0;
    const hasMore = typeof total === "number" ? ((page + 1) * PAGE_SIZE < total) : true;
    // if we got fewer than a page, disable next (set after render too)
    if (next) next.disabled = !hasMore;
  }

  let modsSeq = 0;
  let packsSeq = 0;

  async function searchMods(resetPage = false) {
    if (resetPage) state.modsPage = 0;
    const seq = ++modsSeq;
    const query = $("mods-query").value.trim();
    const loader = $("mods-loader").value;
    const version = $("mods-version").value.trim();
    const results = $("mods-results");
    results.innerHTML = `<div class="muted">Loading mods...</div>`;
    updatePager("mods");
    try {
      const offset = state.modsPage * PAGE_SIZE;
      const data = await api.mods.search({ query, loader, version, limit: PAGE_SIZE, offset, index: query ? "relevance" : "downloads" });
      if (seq !== modsSeq) return;
      const hits = data?.hits || [];
      state.modsTotal = typeof data?.total_hits === "number" ? data.total_hits : null;
      if (!hits.length) {
        if (state.modsPage > 0) {
          state.modsPage = Math.max(0, state.modsPage - 1);
          return searchMods(false);
        }
        const hasFilters = loader || version;
        results.innerHTML = `<div class="muted">No mods found.${hasFilters ? " Try clearing the loader/version filters, or check the exact name on Modrinth." : " Try another search."}</div>`;
        updatePager("mods");
        const next = $("mods-next"); if (next) next.disabled = true;
        return;
      }
      results.innerHTML = "";
      for (const mod of hits) {
        const card = document.createElement("div");
        card.className = "mod-card";
        const icon = mod.icon_url
          ? `<img src="${escapeHtml(mod.icon_url)}" alt="" />`
          : `<span>${escapeHtml((mod.title || "M").slice(0,2).toUpperCase())}</span>`;
        card.innerHTML = `
          <div class="mod-top">
            <div class="mod-icon">${icon}</div>
            <div>
              <div class="mod-name">${escapeHtml(mod.title || mod.slug || "Unknown mod")}</div>
              <div class="mod-author">by ${escapeHtml((mod.author || "unknown"))}</div>
            </div>
          </div>
          <div class="mod-desc">${escapeHtml(mod.description || "No description.")}</div>
          <div class="mod-meta">
            <span>${Number(mod.downloads || 0).toLocaleString()} downloads</span>
            <span>${Number(mod.follows || 0).toLocaleString()} follows</span>
            <span>${escapeHtml(mod.project_type || "mod")}</span>
          </div>
          <div class="mod-actions">
            <button class="btn-secondary btn-small" data-install="${escapeHtml(mod.project_id)}" data-slug="${escapeHtml(mod.slug || "")}">Install</button>
            <button class="mini-btn" data-versions="${escapeHtml(mod.project_id)}">Versions</button>
            <button class="mini-btn" data-open="${escapeHtml(mod.slug || "")}">Open Page</button>
          </div>
          <div class="mod-install" hidden data-project="${escapeHtml(mod.project_id)}">
            <div class="mod-install-track"><div class="mod-install-fill"></div></div>
            <span class="mod-install-label">starting...</span>
          </div>
          <div class="mod-version-picker hidden" id="vp-${escapeHtml(mod.project_id)}"></div>
        `;
        const installButton = card.querySelector("[data-install]");
        installButton.addEventListener("click", () => installMod(mod, "", installButton));
        card.querySelector("[data-versions]").addEventListener("click", () => toggleModVersions(mod, card));
        card.querySelector("[data-open]").addEventListener("click", () => {
          if (mod.slug) api.shell.openExternal(`https://modrinth.com/mod/${mod.slug}`);
        });
        paintInstalledBadge(card, mod.project_id);
        results.appendChild(card);
      }
      updatePager("mods");
      const next = $("mods-next");
      if (next && hits.length < PAGE_SIZE) next.disabled = true;
    } catch (err) {
      if (seq !== modsSeq) return;
      results.innerHTML = `<div class="muted">Search failed: ${escapeHtml(err.message || String(err))}</div>`;
      const next = $("mods-next"); if (next) next.disabled = true;
    }
  }

  async function toggleModVersions(mod, card) {
    const box = card.querySelector(`#vp-${CSS.escape(mod.project_id)}`);
    if (!box) return;
    if (!box.classList.contains("hidden")) { box.classList.add("hidden"); box.innerHTML = ""; return; }
    box.classList.remove("hidden");
    box.innerHTML = `<div class="muted" style="font-size:12px;padding:8px 0;">Loading versions...</div>`;
    try {
      const profile = getSelectedProfile();
      const loader = profile && profile.type !== "vanilla" ? profile.type : ($("mods-loader").value || "");
      const gameVersion = profile?.version || $("mods-version").value || "";
      const versions = await api.mods.versions({ projectId: mod.project_id, loader, gameVersion });
      const list = Array.isArray(versions) ? versions.slice(0, 12) : [];
      if (!list.length) {
        box.innerHTML = `<div class="muted" style="font-size:12px;padding:8px 0;">No matching versions found for this instance.</div>`;
        return;
      }
      box.innerHTML = list.map((v) => {
        const name = escapeHtml(v.version_number || v.name || v.id);
        const type = escapeHtml(v.version_type || "");
        const date = v.date_published ? new Date(v.date_published).toLocaleDateString() : "";
        return `
          <div class="version-row">
            <div class="version-row-main">
              <div class="version-row-name">${name}</div>
              <div class="version-row-meta">${type}${date ? " · " + escapeHtml(date) : ""}</div>
            </div>
            <button class="mini-btn" data-install-version="${escapeHtml(v.id)}">Install</button>
          </div>`;
      }).join("");
      box.querySelectorAll("[data-install-version]").forEach((btn) => {
        btn.addEventListener("click", () => installMod(mod, btn.getAttribute("data-install-version"), btn));
      });
    } catch (err) {
      box.innerHTML = `<div class="muted" style="font-size:12px;padding:8px 0;">Failed to load versions: ${escapeHtml(err.message || String(err))}</div>`;
    }
  }

  function beginInstallUi(projectId, button, card) {
    const row = card?.querySelector(".mod-install") || null;
    const fill = row?.querySelector(".mod-install-fill") || null;
    const label = row?.querySelector(".mod-install-label") || null;
    if (row) {
      row.hidden = false;
      row.dataset.state = "busy";
      row.dataset.project = projectId || "";
    }
    if (fill) fill.style.width = "4%";
    if (label) label.textContent = "starting...";
    if (button) {
      button.disabled = true;
      button.classList.remove("is-installed", "is-failed");
      button.classList.add("is-busy");
      button.textContent = "Installing...";
    }
    if (projectId) state.downloads[projectId] = { row, fill, label, button, card };
  }

  function endInstallUi(projectId, result, text) {
    const active = state.downloads[projectId];
    if (!active) return;
    if (active.row) active.row.dataset.state = result;
    if (active.fill) active.fill.style.width = "100%";
    if (active.label) active.label.textContent = text;
    if (active.button) active.button.disabled = false;
    if (active.row) {
      const row = active.row;
      const delay = result === "error" ? 9000 : 4200;
      setTimeout(() => {
        // A reinstall may have reused this row within the delay; only hide it
        // when no newer install owns the project id.
        if (state.downloads[projectId] && state.downloads[projectId] !== active) return;
        if (state.downloads[projectId] === active) return;
        row.hidden = true;
      }, delay);
    }
    delete state.downloads[projectId];
  }

  async function installMod(mod, versionId = "", trigger = null) {
    const profile = getSelectedProfile();
    if (!profile) {
      toast("Select an instance first, then install.", "error", 6000);
      log("Select an instance first.");
      return false;
    }
    if (!api?.mods?.install) {
      toast("The mod installer is unavailable in this build.", "error", 6000);
      return false;
    }

    const name = mod.title || mod.slug || "mod";
    const card = trigger?.closest(".mod-card, .builtin-mod") || null;
    const button = trigger || card?.querySelector("[data-install], [data-builtin-install]") || null;

    beginInstallUi(mod.project_id, button, card);
    log(`Installing ${name} for ${profileDisplayName(profile)}...`);
    setStatus(`installing ${name}...`);
    toast(`Installing ${name} for ${profileDisplayName(profile)}...`, "info", 2400);

    try {
      const res = await api.mods.install({
        profileId: profile.id,
        projectId: mod.project_id,
        slug: mod.slug,
        title: name,
        gameVersion: profile.version,
        loader: profile.type === "vanilla" ? null : profile.type,
        versionId
      });
      if (!res?.ok) {
        const reason = res?.message || "unknown error";
        throw new Error(reason === "No compatible version found."
          ? `no ${profile.type === "vanilla" ? "vanilla" : profile.type} build for Minecraft ${profile.version}`
          : reason);
      }

      state.installed[mod.project_id] = {
        file: res.fileName,
        title: name,
        slug: mod.slug || null,
        version: res.version,
        at: Date.now()
      };
      endInstallUi(mod.project_id, "done", "installed");
      setProgress(100, "");
      paintInstalledBadge(card, mod.project_id);
      log(`Installed ${name} -> ${res.fileName}`);
      setStatus(`installed ${name}.`);
      toast(`Installed ${name} \u2014 ${res.fileName}`, "success", 6000);
      refreshInstanceMods().catch(() => {});
      paintBuiltinBadges();
      return true;
    } catch (err) {
      const message = err?.message || String(err);
      endInstallUi(mod.project_id, "error", "failed");
      setProgress(0, "");
      if (button) {
        button.disabled = false;
        button.classList.remove("is-busy");
        button.classList.add("is-failed");
        button.textContent = "Retry";
        button.title = message;
      }
      log(`Install failed (${name}): ${message}`);
      setStatus(`failed to install ${name}.`);
      toast(`Couldn't install ${name}: ${message}`, "error", 9000);
      return false;
    }
  }

  async function searchPacks(resetPage = false) {
    if (resetPage) state.packsPage = 0;
    const seq = ++packsSeq;
    const query = $("packs-query").value.trim();
    const loader = $("packs-loader").value;
    const version = $("packs-version").value.trim();
    const results = $("packs-results");
    results.innerHTML = `<div class="muted">Loading modpacks...</div>`;
    updatePager("packs");
    try {
      const offset = state.packsPage * PAGE_SIZE;
      const data = await api.mods.searchPacks({ query, loader, version, limit: PAGE_SIZE, offset, index: query ? "relevance" : "downloads" });
      if (seq !== packsSeq) return;
      const hits = data?.hits || [];
      state.packsTotal = typeof data?.total_hits === "number" ? data.total_hits : null;
      if (!hits.length) {
        if (state.packsPage > 0) {
          state.packsPage = Math.max(0, state.packsPage - 1);
          return searchPacks(false);
        }
        const hasFilters = loader || version;
        results.innerHTML = `<div class="muted">No modpacks found.${hasFilters ? " Try clearing the loader/version filters, or check the exact name on Modrinth." : " Try another search."}</div>`;
        updatePager("packs");
        const next = $("packs-next"); if (next) next.disabled = true;
        return;
      }
      results.innerHTML = "";
      for (const pack of hits) {
        const card = document.createElement("div");
        card.className = "mod-card";
        const icon = pack.icon_url ? `<img src="${escapeHtml(pack.icon_url)}" alt="" />` : `<span>${escapeHtml((pack.title || "P").slice(0,2).toUpperCase())}</span>`;
        card.innerHTML = `
          <div class="mod-top">
            <div class="mod-icon">${icon}</div>
            <div>
              <div class="mod-name">${escapeHtml(pack.title || pack.slug || "Unknown modpack")}</div>
              <div class="mod-author">by ${escapeHtml((pack.author || "unknown"))}</div>
            </div>
          </div>
          <div class="mod-desc">${escapeHtml(pack.description || "No description.")}</div>
          <div class="mod-meta">
            <span>${Number(pack.downloads || 0).toLocaleString()} downloads</span>
            <span>${Number(pack.follows || 0).toLocaleString()} follows</span>
            <span>modpack</span>
          </div>
          <div class="mod-actions">
            <button class="btn-secondary btn-small" data-install-pack="${escapeHtml(pack.project_id)}">Install to Profile</button>
            <button class="mini-btn" data-open-pack="${escapeHtml(pack.slug || "")}">Open Page</button>
          </div>
          <div class="mod-install" hidden data-project="${escapeHtml(pack.project_id)}">
            <div class="mod-install-track"><div class="mod-install-fill"></div></div>
            <span class="mod-install-label">starting...</span>
          </div>
        `;
        card.querySelector("[data-install-pack]").addEventListener("click", () => installPack(pack, card.querySelector("[data-install-pack]"), card));
        card.querySelector("[data-open-pack]").addEventListener("click", () => {
          if (pack.slug) api.shell.openExternal(`https://modrinth.com/modpack/${pack.slug}`);
        });
        results.appendChild(card);
      }
      updatePager("packs");
      const next = $("packs-next");
      if (next && hits.length < PAGE_SIZE) next.disabled = true;
    } catch (err) {
      if (seq !== packsSeq) return;
      results.innerHTML = `<div class="muted">Search failed: ${escapeHtml(err.message || String(err))}</div>`;
      const next = $("packs-next"); if (next) next.disabled = true;
    }
  }

  const BUILTIN_PACKS = [
    { id: "essentials", name: "Femboy Essentials", desc: "Performance + menus + the cozy basics. Best for Fabric/Quilt.", slugs: ["fabric-api", "sodium", "lithium", "modmenu", "ferrite-core", "entityculling"] },
    { id: "pvp", name: "PvP / Clean HUD", desc: "Smooth FPS and clean visuals for fights.", slugs: ["fabric-api", "sodium", "lithium", "modmenu", "sodium-extra", "reeses-sodium-options"] },
    { id: "pretty", name: "Pretty & Smooth", desc: "Shaders support + performance + quality-of-life.", slugs: ["fabric-api", "sodium", "iris", "lithium", "modmenu", "lambdynamiclights"] }
  ];

  const BUILTIN_MODS = [
    { slug: "fabric-api", name: "Fabric API", desc: "Core library many Fabric mods need.", tag: "Required", accent: true },
    { slug: "sodium", name: "Sodium", desc: "Big FPS boost and rendering optimizations.", tag: "Performance", accent: true },
    { slug: "lithium", name: "Lithium", desc: "Game logic/server-side performance improvements.", tag: "Performance" },
    { slug: "iris", name: "Iris Shaders", desc: "Shader support for Sodium.", tag: "Visual" },
    { slug: "modmenu", name: "Mod Menu", desc: "In-game mod config menu.", tag: "Utility", accent: true },
    { slug: "ferrite-core", name: "FerriteCore", desc: "Lower memory usage.", tag: "Performance" },
    { slug: "entityculling", name: "Entity Culling", desc: "Skips rendering entities you can't see.", tag: "Performance" },
    { slug: "immediatelyfast", name: "ImmediatelyFast", desc: "More rendering performance improvements.", tag: "Performance" },
    { slug: "lambdynamiclights", name: "LambDynamicLights", desc: "Dynamic lighting from held items.", tag: "Visual" },
    { slug: "appleskin", name: "AppleSkin", desc: "Food/hunger HUD details.", tag: "HUD" },
    { slug: "sodium-extra", name: "Sodium Extra", desc: "Extra Sodium options and toggles.", tag: "Visual" },
    { slug: "reeses-sodium-options", name: "Reese's Sodium Options", desc: "Better Sodium settings screen.", tag: "Utility" }
  ];

  async function resolveProjectBySlug(slug) {
    if (!api?.mods?.search) throw new Error("Modrinth search is unavailable in this build.");
    if (api?.mods?.project) {
      try { return await api.mods.project({ projectId: slug }); } catch (_e) {}
    }
    const data = await api.mods.search({ query: slug, limit: 10, index: "relevance" });
    const hit = (data?.hits || []).find((h) => (h.slug || "").toLowerCase() === slug.toLowerCase());
    if (!hit) throw new Error(`Could not find ${slug} on Modrinth.`);
    return hit;
  }

  function renderBuiltinMods() {
    const target = getSelectedProfile();
    const note = $("builtin-target-note");
    if (note) note.textContent = target ? `Target: ${target.name} (${target.version}, ${target.type || "vanilla"})` : "Select an instance first.";

    const packsEl = $("builtin-packs");
    if (packsEl) {
      packsEl.innerHTML = BUILTIN_PACKS.map((p) => `
        <div class="builtin-pack">
          <div class="builtin-pack-name">${escapeHtml(p.name)}</div>
          <div class="builtin-pack-desc">${escapeHtml(p.desc)}</div>
          <div class="builtin-pack-meta">${p.slugs.length} mods</div>
          <div class="builtin-pack-actions">
            <button class="btn-secondary btn-small" data-builtin-pack="${escapeHtml(p.id)}">Install Pack</button>
          </div>
        </div>
      `).join("");
      packsEl.querySelectorAll("[data-builtin-pack]").forEach((btn) => {
        btn.addEventListener("click", () => installBuiltinPack(btn.getAttribute("data-builtin-pack"), btn));
      });
    }

    const modsEl = $("builtin-mods");
    if (!modsEl) return;
    modsEl.innerHTML = BUILTIN_MODS.map((m) => `
      <div class="builtin-mod">
        <div class="builtin-mod-top">
          <div class="builtin-mod-icon">${escapeHtml(m.name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase())}</div>
          <div style="min-width:0;">
            <div class="builtin-mod-name">${escapeHtml(m.name)}</div>
            <div class="builtin-mod-desc">${escapeHtml(m.desc)}</div>
          </div>
        </div>
        <div class="builtin-mod-tags">
          <span class="builtin-tag ${m.accent ? "accent" : ""}">${escapeHtml(m.tag)}</span>
          <span class="builtin-tag">${escapeHtml(m.slug)}</span>
        </div>
        <div class="builtin-mod-actions">
          <button class="btn-secondary btn-small" data-builtin-install="${escapeHtml(m.slug)}">Install</button>
          <button class="mini-btn" data-builtin-open="${escapeHtml(m.slug)}">Modrinth</button>
          <span class="builtin-status" id="builtin-status-${escapeHtml(m.slug)}"></span>
        </div>
        <div class="mod-install" hidden>
          <div class="mod-install-track"><div class="mod-install-fill"></div></div>
          <span class="mod-install-label">starting...</span>
        </div>
      </div>
    `).join("");

    // Featured: companion mod card
    const companion = document.createElement("div");
    companion.className = "builtin-mod";
    companion.innerHTML = `
      <div class="builtin-mod-top">
        <div class="builtin-mod-icon">FC</div>
        <div style="min-width:0;">
          <div class="builtin-mod-name">Femboy Companion (In-Game Menu)</div>
          <div class="builtin-mod-desc">The built-in Femboy Client mod: in-game menu (Right Shift), HUD, FPS/coords, fullbright, toggle sprint, zoom (C), CPS/time. Auto-injected for Fabric instances (1.16.5–1.21.1 majors) with Fabric API.</div>
        </div>
      </div>
      <div class="builtin-mod-tags">
        <span class="builtin-tag accent">Built-in</span>
        <span class="builtin-tag">In-game menu</span>
        <span class="builtin-tag">Auto-added</span>
      </div>
      <div class="builtin-mod-actions">
        <button class="btn-primary btn-small" id="btn-sync-companion">Sync to All Instances</button>
        <button class="btn-secondary btn-small" id="btn-open-companion-folder">Open Source Folder</button>
        <span class="builtin-status" id="companion-status"></span>
      </div>
    `;
    modsEl.prepend(companion);
    companion.querySelector("#btn-open-companion-folder")?.addEventListener("click", async () => {
      const r = await api?.companion?.openFolder?.();
      if (!r?.ok) {
        log(`Companion folder unavailable: ${r?.message || "not bundled"}`);
        toast(r?.message || "Companion folder is not bundled in this build.", "error", 7000);
      }
    });
    companion.querySelector("#btn-sync-companion")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const status = $("companion-status");
      if (btn) { btn.disabled = true; btn.textContent = "Syncing..."; }
      try {
        const r = await api?.companion?.sync?.();
        if (r?.ok) {
          log(`Femboy Companion synced to ${r.count}/${r.total} Fabric/Quilt instance(s).`);
          if (status) { status.textContent = `Synced (${r.count}/${r.total})`; status.className = "builtin-status installed"; }
        } else {
          log(`Companion sync failed: ${r?.message || "unknown error"}`);
          if (status) { status.textContent = "Sync failed"; status.className = "builtin-status"; }
        }
      } catch (err) {
        log(`Companion sync failed: ${err?.message || String(err)}`);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Sync to All Instances"; }
      }
    });
    // show bundle status
    (async () => {
      try {
        const s = await api?.companion?.status?.();
        const el = $("companion-status");
        if (el) {
          if (s?.bundled) { el.textContent = "Jar ready"; el.className = "builtin-status installed"; }
          else { el.textContent = "Build needed"; el.className = "builtin-status"; }
        }
      } catch (_e) {}
    })();

    modsEl.querySelectorAll("[data-builtin-install]").forEach((btn) => {
      btn.addEventListener("click", () => installBuiltinMod(btn.getAttribute("data-builtin-install"), btn));
    });
    modsEl.querySelectorAll("[data-builtin-open]").forEach((btn) => {
      btn.addEventListener("click", () => api?.shell?.openExternal(`https://modrinth.com/mod/${btn.getAttribute("data-builtin-open")}`));
    });
    paintBuiltinBadges();
  }

  function paintBuiltinBadges() {
    const entries = Object.values(state.installed || {});
    document.querySelectorAll("[data-builtin-install]").forEach((btn) => {
      const slug = String(btn.getAttribute("data-builtin-install") || "").toLowerCase();
      const hit = entries.find((entry) => String(entry?.slug || "").toLowerCase() === slug);
      if (!hit) return;
      btn.disabled = false;
      btn.classList.remove("is-busy", "is-failed");
      btn.classList.add("is-installed");
      btn.textContent = "Installed";
    });
  }

  async function installBuiltinMod(slug, btn) {
    const profile = getSelectedProfile();
    if (!profile) {
      toast("Select an instance first, then install.", "error", 6000);
      log("Select an instance first.");
      return;
    }
    const status = document.getElementById(`builtin-status-${slug}`);
    if (btn) {
      btn.disabled = true;
      btn.classList.remove("is-installed", "is-failed");
      btn.classList.add("is-busy");
      btn.textContent = "Resolving...";
    }
    if (status) { status.textContent = "..."; status.className = "builtin-status"; }
    try {
      const project = await resolveProjectBySlug(slug);
      const projectId = project.project_id || project.id;
      const title = project.title || slug;
      if (btn) { btn.disabled = false; btn.classList.remove("is-busy"); }
      await installMod({ project_id: projectId, slug: project.slug || slug, title }, "", btn);
      if (status && state.installed[projectId]) {
        status.textContent = "Installed";
        status.className = "builtin-status installed";
      } else if (status) {
        status.textContent = "Failed";
        status.className = "builtin-status";
      }
      return Boolean(state.installed?.[projectId]);
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.classList.remove("is-busy");
        btn.classList.add("is-failed");
        btn.textContent = "Retry";
      }
      if (status) { status.textContent = "Not found"; status.className = "builtin-status"; }
      log(`Built-in install failed (${slug}): ${err.message || String(err)}`);
      toast(`Couldn't install ${slug}: ${err.message || String(err)}`, "error", 9000);
      return false;
    }
  }

  async function installBuiltinPack(packId, btn) {
    const pack = BUILTIN_PACKS.find((p) => p.id === packId);
    const profile = getSelectedProfile();
    if (!pack || !profile) { log("Select an instance first."); return; }
    if (btn) { btn.disabled = true; btn.textContent = "Installing..."; }
    log(`Installing ${pack.name} (${pack.slugs.length} mods)...`);
    let failed = 0;
    for (const slug of pack.slugs) {
      const modBtn = document.querySelector(`[data-builtin-install="${CSS.escape(slug)}"]`);
      const ok = await installBuiltinMod(slug, modBtn);
      if (ok === false) failed++;
    }
    log(failed ? `${pack.name} finished with ${failed} failed mod(s).` : `${pack.name} finished.`);
    toast(failed ? `${pack.name}: ${failed} mod(s) failed` : `${pack.name} installed`, failed ? "error" : "success", 6000);
    if (btn) { btn.disabled = false; btn.textContent = "Install Pack"; }
  }

  async function installPack(pack, button = null, card = null) {
    const profile = getSelectedProfile();
    if (!profile) {
      toast("Select an instance first, then install a modpack.", "error", 6000);
      log("Select an instance first.");
      return;
    }
    if (!api?.mods?.installPack) {
      toast("The modpack installer is unavailable in this build.", "error", 6000);
      return;
    }
    const name = pack.title || pack.slug || "modpack";
    beginInstallUi(pack.project_id, button, card);
    log(`Installing modpack ${name} into ${profileDisplayName(profile)}...`);
    setStatus(`installing modpack ${name}...`);
    toast(`Installing modpack ${name}...`, "info", 2600);
    try {
      const res = await api.mods.installPack({
        profileId: profile.id,
        projectId: pack.project_id,
        slug: pack.slug,
        title: name,
        gameVersion: $("packs-version").value.trim() || "",
        loader: $("packs-loader").value || ""
      });
      if (!res?.ok) throw new Error(res?.message || "unknown error");
      endInstallUi(pack.project_id, "done", "installed");
      log(`Modpack installed: ${name} (${res.version || "unknown version"})`);
      if (res.dependencies?.minecraft) log(`Modpack Minecraft version: ${res.dependencies.minecraft}`);
      setStatus(`modpack installed: ${name}.`);
      toast(`Installed modpack ${name}`, "success", 7000);
      // refresh config because main may have updated profile version/loader
      state.config = await api.config.get();
      state.selectedProfileId = state.config.selectedProfileId || state.selectedProfileId;
      renderProfiles();
      await refreshInstalled();
      refreshInstanceMods().catch(() => {});
    } catch (err) {
      const message = err?.message || String(err);
      endInstallUi(pack.project_id, "error", "failed");
      if (button) {
        button.disabled = false;
        button.classList.remove("is-busy");
        button.classList.add("is-failed");
        button.textContent = "Retry";
        button.title = message;
      }
      log(`Modpack install error: ${message}`);
      setStatus("modpack install failed.");
      toast(`Couldn't install ${name}: ${message}`, "error", 9000);
    }
  }

  function bindEvents() {
    $$(".nav-btn").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));

    $("btn-min").addEventListener("click", () => api?.window.minimize());
    $("btn-max").addEventListener("click", () => api?.window.maximize());
    $("btn-close").addEventListener("click", () => api?.window.close());

    $("btn-launch").addEventListener("click", launch);
    $("btn-clear-log").addEventListener("click", () => { $("log").innerHTML = ""; state.logs = []; });
    $("btn-add-profile").addEventListener("click", () => openModal(null));
    $("modal-cancel").addEventListener("click", closeModal);
    $("modal-save").addEventListener("click", saveProfileFromModal);
    $("p-type").addEventListener("change", () => populateVersionSelect($("p-type").value, $("p-version").value));
    $("p-version").addEventListener("change", refreshProfileNameHint);

    $("btn-save-settings").addEventListener("click", saveSettings);
    $("btn-reset-settings").addEventListener("click", resetSettings);
    $("theme-dropdown-trigger")?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleThemeDropdown();
    });
    $("theme-dropdown-menu")?.addEventListener("click", (e) => {
      const opt = e.target.closest("[data-theme-id]");
      if (!opt) return;
      setTheme(opt.getAttribute("data-theme-id"));
      closeThemeDropdown();
    });
    document.addEventListener("click", (e) => {
      const dd = $("theme-dropdown");
      if (dd && !dd.contains(e.target)) closeThemeDropdown();
    });
    $("set-maxram").addEventListener("input", (e) => setRamUi(e.target.value));
    $$(".ram-preset").forEach((btn) => btn.addEventListener("click", () => setRamUi(btn.dataset.ram)));

    // Instance modal
    $("inst-close").addEventListener("click", closeInstanceModal);
    $("inst-select").addEventListener("click", closeInstanceModal);
    $("instance-modal").addEventListener("mousedown", (e) => {
      if (e.target.id === "instance-modal") closeInstanceModal();
    });
    $("modal").addEventListener("mousedown", (e) => {
      if (e.target.id === "modal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!$("modal")?.classList.contains("hidden")) { closeModal(); return; }
      if (!$("instance-modal")?.classList.contains("hidden")) closeInstanceModal();
    });
    $("account-pill")?.addEventListener("click", () => switchTab("settings"));
    $("account-pill")?.setAttribute("role", "button");
    $("account-pill")?.setAttribute("tabindex", "0");
    $("account-pill")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); switchTab("settings"); }
    });

    // Quick menu (Home)
    const qmNeedProfile = () => { const p=getSelectedProfile(); if(!p) log("Select an instance first."); return p; };
    $("qm-edit-instance")?.addEventListener("click", () => { const p = qmNeedProfile(); if (p) openInstanceModal(p.id); });
    $("qm-find-mods")?.addEventListener("click", () => {
      const p = qmNeedProfile(); if (!p) return;
      switchTab("mods"); switchModSubtab("mods");
      const loader = (p.type && p.type !== "vanilla") ? p.type : "";
      $("mods-loader").value = loader;
      populateSearchVersionSelect("mods-version", loader, p.version || "");
      $("mods-target").textContent = `${profileDisplayName(p)} (${p.version}, ${p.type})`;
      $("mods-query").value = "";
      searchMods(true);
    });
    $("qm-builtin-mods")?.addEventListener("click", () => {
      const p = qmNeedProfile(); if (!p) return;
      switchTab("mods");
      switchModSubtab("builtin");
    });
    $("qm-open-mods")?.addEventListener("click", () => { if(qmNeedProfile()) openInstanceFolder("mods"); });
    $("qm-open-resourcepacks")?.addEventListener("click", () => { if(qmNeedProfile()) openInstanceFolder("resourcepacks"); });
    $("qm-open-screenshots")?.addEventListener("click", () => { if(qmNeedProfile()) openInstanceFolder("screenshots"); });
    $("qm-open-instance-folder")?.addEventListener("click", () => { if(qmNeedProfile()) openInstanceFolder(""); });
    $("inst-open-folder").addEventListener("click", () => openInstanceFolder(""));
    $("inst-open-mods").addEventListener("click", () => openInstanceFolder("mods"));
    $("inst-open-resourcepacks").addEventListener("click", () => openInstanceFolder("resourcepacks"));
    $("inst-open-shaderpacks").addEventListener("click", () => openInstanceFolder("shaderpacks"));
    $("inst-open-screenshots").addEventListener("click", () => openInstanceFolder("screenshots"));
    $("inst-open-logs").addEventListener("click", () => openInstanceFolder("logs"));
    $("inst-open-crash").addEventListener("click", () => openInstanceFolder("crash-reports"));
    $("inst-refresh-mods").addEventListener("click", refreshInstanceMods);
    $("inst-add-mod-jar").addEventListener("click", addLocalModJar);
    $("inst-find-mods").addEventListener("click", () => {
      const p = getSelectedProfile();
      closeInstanceModal();
      switchTab("mods");
      switchModSubtab("mods");
      if (p) {
        const loader = (p.type && p.type !== "vanilla") ? p.type : "";
        $("mods-loader").value = loader;
        populateSearchVersionSelect("mods-version", loader, p.version || "");
        $("packs-loader").value = loader;
        populateSearchVersionSelect("packs-version", loader, p.version || "");
        if ($("mods-query")) $("mods-query").focus();
        searchMods(true);
      }
    });
    $("inst-edit").addEventListener("click", () => {
      const p = getSelectedProfile();
      closeInstanceModal();
      if (p) openModal(p);
    });
    $("inst-delete").addEventListener("click", async () => {
      const p = getSelectedProfile();
      if (!p) return;
      const ok = confirm(`Delete instance "${profileDisplayName(p)}"? This removes it from the launcher (files stay on disk).`);
      if (!ok) return;
      await deleteProfile(p.id);
      closeInstanceModal();
    });
    $("instance-modal").addEventListener("click", (e) => {
      if (e.target.id === "instance-modal") closeInstanceModal();
    });
    $("btn-ms-login").addEventListener("click", loginMicrosoft);
    $("btn-ms-logout").addEventListener("click", logoutMicrosoft);
    $("btn-pick-java").addEventListener("click", async () => {
      const p = await api.dialog.selectFile([{ name: "Java", extensions: ["exe"] }]);
      if (p) $("set-java").value = p;
    });
    $("btn-pick-gamedir").addEventListener("click", async () => {
      const p = await api.dialog.selectDir();
      if (p) $("set-gamedir").value = p;
    });
    $("btn-open-game-dir").addEventListener("click", async () => {
      const active = getSelectedProfile();
      const dir = active?.gameDir || state.config?.gameDir;
      if (!dir) return;
      if (api?.shell?.openPath) {
        const res = await api.shell.openPath(dir);
        if (!res?.ok) log(`Could not open game dir: ${res?.message || "unknown error"}`);
      } else {
        await api.shell.openExternal(`file:///${state.config.gameDir.replace(/\\/g, "/")}`);
      }
    });

    const switchModSubtab = (name) => {
      state.activeModSubtab = name;
      $$(".subtab-btn").forEach((b) => b.classList.toggle("active", b.dataset.subtab === name));
      $$(".subtab-panel").forEach((p) => p.classList.toggle("active", p.id === `subtab-${name}`));
      if (name === "builtin") renderBuiltinMods();
    };
    $$(".subtab-btn").forEach((btn) => btn.addEventListener("click", () => switchModSubtab(btn.dataset.subtab)));
    $("btn-builtin-refresh")?.addEventListener("click", renderBuiltinMods);
    $("btn-builtin-install-pack")?.addEventListener("click", (e) => installBuiltinPack("essentials", e.currentTarget));

    // Skins
    $("btn-skin-refresh").addEventListener("click", refreshSkinPreview);
    $("btn-skin-open-namemc").addEventListener("click", () => {
      const name = state.account?.name || state.config?.username || "";
      api?.shell?.openExternal(name ? `https://namemc.com/profile/${encodeURIComponent(name)}` : "https://namemc.com/minecraft-skins");
    });
    $("skin-tool-skindex").addEventListener("click", () => api?.shell?.openExternal("https://www.minecraftskins.com/skin-editor/"));
    $("skin-tool-novaskin").addEventListener("click", () => api?.shell?.openExternal("https://minecraft.novaskin.me/"));
    $("skin-tool-namemc").addEventListener("click", () => {
      const name = state.account?.name || state.config?.username || "";
      api?.shell?.openExternal(name ? `https://namemc.com/profile/${encodeURIComponent(name)}` : "https://namemc.com/minecraft-skins");
    });
    $("skin-tool-mcskins").addEventListener("click", () => api?.shell?.openExternal("https://www.minecraft.net/msaprofile/mygames/editskin"));

    // Updates + links
    $("btn-open-github").addEventListener("click", () => api?.shell?.openExternal("https://github.com/blawyxd/femboy-client"));
    $("btn-check-updates").addEventListener("click", async () => {
      if (state.updateReady) {
        log("Restarting to install the downloaded update...");
        try {
          const r = await api?.updates?.install();
          if (r && r.ok === false) log(`Install failed: ${r.message || "Unknown error."}`);
        } catch (e) {
          log(`Install failed: ${e?.message || String(e)}`);
        }
        return;
      }
      log("Checking for updates...");
      setStatus("Checking for updates...");
      try {
        const r = await api?.updates?.check();
        if (r && r.ok === false) {
          if (r.disabled) {
            log(`Automatic updates are disabled (${r.reason || "unsupported build"}).`);
            setStatus("Automatic updates are unavailable in this build.");
          } else {
            log(`Update check failed: ${r.message || "Unknown error."}`);
          }
        }
      } catch (e) {
        log(`Update check failed: ${e?.message || String(e)}`);
      }
    });

    $("btn-mods-search").addEventListener("click", () => searchMods(true));
    $("mods-query").addEventListener("keydown", (e) => { if (e.key === "Enter") searchMods(true); });
    $("mods-loader").addEventListener("change", () => { populateSearchVersionSelect("mods-version", $("mods-loader").value, $("mods-version").value); searchMods(true); });
    $("mods-version").addEventListener("change", () => searchMods(true));
    $("mods-prev").addEventListener("click", () => { if (state.modsPage > 0) { state.modsPage--; searchMods(false); } });
    $("mods-next").addEventListener("click", () => { state.modsPage++; searchMods(false); });

    $("btn-packs-search").addEventListener("click", () => searchPacks(true));
    $("packs-query").addEventListener("keydown", (e) => { if (e.key === "Enter") searchPacks(true); });
    $("packs-loader").addEventListener("change", () => { populateSearchVersionSelect("packs-version", $("packs-loader").value, $("packs-version").value); searchPacks(true); });
    $("packs-version").addEventListener("change", () => searchPacks(true));
    $("packs-prev").addEventListener("click", () => { if (state.packsPage > 0) { state.packsPage--; searchPacks(false); } });
    $("packs-next").addEventListener("click", () => { state.packsPage++; searchPacks(false); });

    api?.launch.onStatus((msg) => { setStatus(msg); log(msg); });
    api?.launch.onProgress((p) => {
      const percent = p?.percent ?? (p?.total ? (p.current / p.total) * 100 : 0);
      setProgress(percent, p?.label || `${Math.round(percent)}%`);
      if (p?.label) setStatus(p.label);
    });
    const resetLaunchBtn = () => {
      state.launching = false;
      const btn = $("btn-launch");
      if (btn) { btn.disabled = false; btn.style.opacity = ""; const s = btn.querySelector("span"); if (s) s.textContent = "Launch"; }
    };
    api?.launch.onClose((payload) => {
      resetLaunchBtn();
      setStatus(`minecraft closed (code ${payload?.code ?? "?"}).`);
      log(`Minecraft exited with code ${payload?.code ?? "?"}`);
    });
    api?.launch.onError((payload) => {
      resetLaunchBtn();
      const message = payload?.message || "unknown";
      setStatus("launch error.");
      log(`Error: ${message}`);
      toast(`Launch failed: ${message}`, "error", 10000);
    });
    const lastLog = new Map();
    api?.mods.onProgress((p) => {
      if (!p) return;
      const projectId = p.projectId || null;
      const active = projectId ? state.downloads[projectId] : null;
      const percent = Math.max(0, Math.min(100, Number(p.percent) || 0));

      if (active) {
        if (active.fill) active.fill.style.width = `${Math.max(4, percent)}%`;
        if (active.label) {
          const phase = p.phase === "resolve" ? "finding version"
            : p.phase === "done" ? "installed"
            : `downloading ${Math.round(percent)}%`;
          active.label.textContent = phase;
        }
        if (active.row && p.phase) active.row.dataset.state = p.phase === "done" ? "done" : "busy";
        setProgress(percent, p.phase === "done" ? "" : null);
      }

      // The downloader emits a tick per chunk; only surface label changes so the
      // log stays readable instead of filling with 100 percent rows.
      if (p.label && p.phase !== "download") {
        const key = projectId || "_";
        if (lastLog.get(key) !== p.label) {
          lastLog.set(key, p.label);
          log(p.label);
        }
      }
    });
    api?.config.onUpdated?.((cfg) => {
      if (cfg) {
        state.config = cfg;
        renderProfiles();
      }
    });

    api?.updates?.onStatus?.((p) => {
      const el = $("update-status");
      if (!el) return;
      const tag = state.appVersion ? `v${state.appVersion}` : "Femboy Client";
      if (p?.status === "checking") {
        el.textContent = "Checking for updates...";
      } else if (p?.status === "available") {
        el.textContent = `Update ${p.version || ""} available`.trim();
        log(`Update available: v${p.version || "unknown"} (downloading).`);
      } else if (p?.status === "downloading") {
        el.textContent = `Downloading update ${p.percent || 0}%`;
      } else if (p?.status === "downloaded") {
        state.updateReady = true;
        el.textContent = `Update ${p.version || ""} ready to install`.trim();
        log(`Update v${p.version || "unknown"} downloaded. Install it from Settings when ready.`);
        const btn = $("btn-check-updates");
        if (btn) btn.textContent = "Install and Restart";
      } else if (p?.status === "up-to-date") {
        el.textContent = tag;
        log("You are on the latest version.");
      } else if (p?.status === "disabled") {
        el.textContent = tag;
        const reason = p.reason || "unsupported build";
        log(`Automatic updates are disabled (${reason}).`);
      } else if (p?.status === "log") {
        if (p.message) log(p.message);
      } else if (p?.status === "error") {
        el.textContent = tag;
        log(`Update error: ${p.message || "Unknown error."}`);
      }
    });
  }

  async function paintVersion() {
    const el = $("update-status");
    try {
      state.appVersion = api?.app?.version ? await api.app.version() : null;
    } catch (_err) {
      state.appVersion = null;
    }
    if (el) el.textContent = state.appVersion ? `v${state.appVersion}` : "preview build";
  }

  async function paintUpdateState() {
    if (!api?.updates?.state) return;
    try {
      const s = await api.updates.state();
      if (s?.downloadedVersion) {
        state.updateReady = true;
        const el = $("update-status");
        if (el) el.textContent = `Update ${s.downloadedVersion} ready to install`;
        const btn = $("btn-check-updates");
        if (btn) btn.textContent = "Install and Restart";
      } else if (s?.disabled) {
        log(`Automatic updates are disabled (${s.reason || "unsupported build"}).`);
      }
    } catch (_err) {
      /* status is best-effort */
    }
  }

  async function init() {
    bindEvents();
    populateSearchVersionSelect("mods-version", "", "");
    populateSearchVersionSelect("packs-version", "", "");
    if (!api) {
      log("Running in browser preview mode (Electron API not found).");
      state.config = {
        username: "Femboy", javaPath: "java", gameDir: "C:/Users/you/AppData/Roaming/.minecraft",
        minRam: "2G", maxRam: "4G", windowWidth: 1280, windowHeight: 720, closeOnLaunch: false,
        profiles: [
          { id: "vanilla-latest", name: "Femboy Vanilla", version: "1.20.4", type: "vanilla", modloader: "none", icon: "🎀" },
          { id: "fabric-cutie", name: "Fabric Cutie", version: "1.20.1", type: "fabric", modloader: "fabric", icon: "🩷" }
        ],
        selectedProfileId: "vanilla-latest"
      };
      state.selectedProfileId = state.config.selectedProfileId;
      fillSettings();
      renderProfiles();
      renderBuiltinMods();
      await paintVersion();
      return;
    }

    state.config = await api.config.get();
    state.selectedProfileId = state.config.selectedProfileId || state.config.profiles?.[0]?.id || null;
    fillSettings();
    renderProfiles();
    await refreshInstalled();
    renderBuiltinMods();
    await refreshAccount();
    await paintVersion();
    await paintUpdateState();
    if (state.account?.sessionExpired && !state.account?.canRefresh) {
      log("Microsoft session expired - sign out and sign in again once.");
      toast("Your Microsoft session expired. Sign out, then sign in again once.", "error", 12000);
    }
    log("Femboy Client ready.");
  }

  document.addEventListener("DOMContentLoaded", init);
})();





























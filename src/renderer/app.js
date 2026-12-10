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
    activeModSubtab: "mods"
  };

  const PAGE_SIZE = 24;

  const MC_VERSIONS_ALL = [
    "26.4","26.3","26.2","26.1",
    "1.21.11","1.21.10","1.21.9","1.21.8","1.21.7","1.21.6","1.21.5","1.21.4","1.21.3","1.21.1","1.21",
    "1.20.6","1.20.5","1.20.4","1.20.3","1.20.2","1.20.1","1.20",
    "1.19.4","1.19.3","1.19.2","1.19.1","1.19",
    "1.18.2","1.18.1","1.18",
    "1.17.1","1.17",
    "1.16.5","1.16.4","1.16.3","1.16.2","1.16.1","1.16",
    "1.15.2","1.15.1","1.15",
    "1.14.4","1.14.3","1.14.2","1.14.1","1.14",
    "1.13.2","1.13.1","1.13",
    "1.12.2","1.12.1","1.12",
    "1.11.2","1.11.1","1.11",
    "1.10.2","1.10.1","1.10",
    "1.9.4","1.9.3","1.9.2","1.9.1","1.9",
    "1.8.9","1.8.8","1.8",
    "1.7.10","1.7.2",
    "1.6.4","1.5.2","1.4.7","1.3.2","1.2.5","1.1","1.0"
  ];

  const MC_VERSIONS_BY_LOADER = {
    vanilla: MC_VERSIONS_ALL,
    fabric: ["26.4","26.3","26.2","26.1","1.21.11","1.21.10","1.21.9","1.21.8","1.21.7","1.21.6","1.21.5","1.21.4","1.21.3","1.21.1","1.21","1.20.6","1.20.5","1.20.4","1.20.2","1.20.1","1.20","1.19.4","1.19.3","1.19.2","1.19","1.18.2","1.18.1","1.18","1.17.1","1.17","1.16.5","1.16.4","1.16.3","1.16.2","1.16.1","1.16","1.15.2","1.15","1.14.4","1.14"],
    forge: ["1.21.11","1.21.10","1.21.9","1.21.8","1.21.7","1.21.6","1.21.5","1.21.4","1.21.3","1.21.1","1.21","1.20.6","1.20.4","1.20.3","1.20.2","1.20.1","1.20","1.19.4","1.19.3","1.19.2","1.19.1","1.19","1.18.2","1.18.1","1.18","1.17.1","1.16.5","1.16.4","1.16.3","1.16.2","1.16.1","1.15.2","1.14.4","1.13.2","1.12.2","1.11.2","1.10.2","1.9.4","1.8.9","1.7.10"],
    neoforge: ["26.4","26.3","26.2","26.1","1.21.11","1.21.10","1.21.9","1.21.8","1.21.7","1.21.6","1.21.5","1.21.4","1.21.3","1.21.1","1.21","1.20.6","1.20.5","1.20.4","1.20.3","1.20.2"],
    quilt: ["26.4","26.3","26.2","26.1","1.21.11","1.21.10","1.21.9","1.21.8","1.21.7","1.21.6","1.21.5","1.21.4","1.21.3","1.21.1","1.21","1.20.6","1.20.5","1.20.4","1.20.2","1.20.1","1.20","1.19.4","1.19.3","1.19.2","1.19","1.18.2"]
  };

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
    el.scrollTop = el.scrollHeight;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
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

  function setProgress(percent, label) {
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    const fill = $("launch-progress");
    const text = $("launch-progress-text");
    if (fill) fill.style.width = `${p}%`;
    if (text) text.textContent = label || `${Math.round(p)}%`;
  }

  function switchTab(tab) {
    $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $$(".tab").forEach((t) => t.classList.toggle("active", t.id === `tab-${tab}`));
    if (tab === "mods" && !state.modsLoaded) {
      state.modsLoaded = true;
      searchMods(true);
      searchPacks(true);
    }
  }

  function getSelectedProfile() {
    if (!state.config) return null;
    return (state.config.profiles || []).find((p) => p.id === state.selectedProfileId) || null;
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
            <div class="profile-card-name">${escapeHtml(profile.name)}</div>
            <div class="profile-card-meta">${escapeHtml(profile.version)} • ${escapeHtml(profile.type || "vanilla")}</div>
            <div class="profile-card-meta" style="margin-top:6px;opacity:.8;">${escapeHtml(profile.gameDir || "")}</div>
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
      card.querySelector('[data-action="delete"]').addEventListener("click", () => deleteProfile(profile.id));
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

    $("sidebar-username").textContent = name;
    $("account-status").textContent = signedIn ? "microsoft signed in" : "offline mode";
    $("account-avatar").innerHTML = signedIn ? USER_SVG_SIGNED : USER_SVG;

    const settingsName = $("settings-account-name");
    const settingsDetail = $("settings-account-detail");
    const settingsAvatar = $("settings-avatar");
    if (settingsName) settingsName.textContent = signedIn ? acc.name : "Not signed in";
    if (settingsDetail) settingsDetail.textContent = signedIn
      ? `Signed in with Microsoft. UUID: ${acc.uuid || "unknown"}`
      : "Offline mode - you can still test launches with a local name.";
    if (settingsAvatar) settingsAvatar.innerHTML = signedIn ? USER_SVG_SIGNED : USER_SVG;
    refreshSkinPreview();
  }

  function syncSidebar() {
    const p = getSelectedProfile();
    renderAccount();
    $("sidebar-profile").textContent = p ? p.name : "No profile";
    $("sidebar-version").textContent = p ? `${p.version} • ${p.type || "vanilla"}` : "No instance selected";
    const modsTarget = $("mods-target");
    if (modsTarget) modsTarget.textContent = p ? `${p.name} (${p.gameDir || "no folder"})` : "no instance selected";
  }

  async function selectProfile(id) {
    state.selectedProfileId = id;
    if (state.config) {
      state.config.selectedProfileId = id;
      await api?.config.set({ selectedProfileId: id });
    }
    renderProfiles();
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
    log("Instance deleted.");
  }

  function versionsForLoader(loader) {
    return MC_VERSIONS_BY_LOADER[loader] || MC_VERSIONS_ALL;
  }

  function populateVersionSelect(loader, selected) {
    const sel = $("p-version");
    if (!sel) return;
    const versions = versionsForLoader(loader);
    sel.innerHTML = "";
    for (const v of versions) {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = v;
      if (v === selected) opt.selected = true;
      sel.appendChild(opt);
    }
    const note = $("p-version-note");
    if (note) note.textContent = `Showing ${versions.length} versions for ${loader}.`;
  }

  function populateSearchVersionSelect(selectId, loader, selected = "") {
    const sel = $(selectId);
    if (!sel) return;
    const versions = loader ? (versionsForLoader(loader) || MC_VERSIONS_ALL) : MC_VERSIONS_ALL;
    sel.innerHTML = `<option value="">Any version</option>` + versions.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
    if (selected && versions.includes(selected)) sel.value = selected;
    else sel.value = "";
  }

  function openModal(editProfile = null) {
    state.editingProfileId = editProfile?.id || null;
    $("modal-title").textContent = editProfile ? "Edit Instance" : "Add Instance";
    $("p-name").value = editProfile?.name || "";
    $("p-type").value = editProfile?.type || "vanilla";
    $("p-icon").value = editProfile?.icon || "";
    populateVersionSelect($("p-type").value, editProfile?.version || "1.20.4");
    $("modal").classList.remove("hidden");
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
    if (!p) { log("Select an instance first."); return; }
    const jarPath = await api?.dialog?.selectFile([{ name: "Mod JAR", extensions: ["jar"] }]);
    if (!jarPath) return;
    const res = await api?.mods?.installLocal({ profileId: p.id, jarPath });
    if (res?.ok) {
      log(`Added mod: ${res.name}`);
      refreshInstanceMods();
    } else {
      log(`Could not add mod: ${res?.message || "unknown error"}`);
    }
  }

  async function openInstanceFolder(subdir = "") {
    const p = getSelectedProfile();
    if (!p?.gameDir) return;
    const target = subdir ? `${p.gameDir}\\${subdir}` : p.gameDir;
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
    const modsDir = `${p.gameDir}\\mods`;
    const res = await api.files.listDir(modsDir);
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
    $("inst-title").textContent = p.name;
    $("inst-sub").textContent = `${p.version} / ${p.type || "vanilla"}`;
    $("inst-path").textContent = p.gameDir || "";
    $("instance-modal").classList.remove("hidden");
    await refreshInstanceMods();
  }

  function closeInstanceModal() {
    $("instance-modal").classList.add("hidden");
  }

  async function saveProfileFromModal() {
    const name = $("p-name").value.trim() || `Profile ${(state.config?.profiles?.length || 0) + 1}`;
    const version = $("p-version").value.trim() || "1.20.4";
    const type = $("p-type").value;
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
      log(`Instance updated: ${name}`);
      return;
    }

    const id = `profile-${Date.now()}`.replace(/[^a-zA-Z0-9-]/g, "");
    const baseDir = state.config.instancesDir || state.config.gameDir;
    const gameDir = `${baseDir}\\${id}`;
    const profile = { id, name, version, type, modloader: type === "vanilla" ? "none" : type, icon, gameDir };
    state.config.profiles.push(profile);
    state.config.selectedProfileId = id;
    state.selectedProfileId = id;
    await api?.config.set({ profiles: state.config.profiles, selectedProfileId: id, instancesDir: state.config.instancesDir });
    closeModal();
    renderProfiles();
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
    if (slider) slider.style.background = `linear-gradient(90deg, #ff7fc2 0%, #c9a7ff ${pct}%, rgba(255,255,255,0.12) ${pct}%)`;
    $$(".ram-preset").forEach((btn) => btn.classList.toggle("active", Number(btn.dataset.ram) === clamped));
  }

  function fillSettings() {
    const c = state.config || {};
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
    const patch = {
      username: $("set-username").value.trim() || "Femboy",
      javaPath: $("set-java").value.trim() || "java",
      gameDir: $("set-gamedir").value.trim(),
      minRam: maxGb <= 2 ? "1G" : "2G",
      maxRam: `${maxGb}G`,
      windowWidth: Number($("set-width").value) || 1280,
      windowHeight: Number($("set-height").value) || 720,
      closeOnLaunch: $("set-close").checked
    };
    state.config = await api.config.set(patch);
    syncSidebar();
    log("Settings saved.");
  }

  async function resetSettings() {
    state.config = await api.config.reset();
    state.selectedProfileId = state.config.selectedProfileId;
    fillSettings();
    renderProfiles();
    log("Settings reset to defaults.");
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
    const res = await api.auth.loginMicrosoft();
    if (res?.ok) {
      state.account = res.account || null;
      if (state.account?.name && state.config) {
        state.config.username = state.account.name;
        $("set-username").value = state.account.name;
      }
      renderAccount();
      setStatus(`signed in as ${state.account?.name || "player"}.`);
      log(`Signed in as ${state.account?.name || "player"}.`);
    } else {
      setStatus("sign-in failed.");
      log(`Sign-in failed: ${res?.message || "unknown error"}`);
    }
  }

  async function logoutMicrosoft() {
    if (!api?.auth) return;
    await api.auth.logout();
    state.account = null;
    renderAccount();
    setStatus("signed out.");
    log("Signed out of Microsoft account.");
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
    log(`Launching ${profile.name} (${profile.version})...`);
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

  async function searchMods(resetPage = false) {
    if (resetPage) state.modsPage = 0;
    const query = $("mods-query").value.trim();
    const loader = $("mods-loader").value;
    const version = $("mods-version").value.trim();
    const results = $("mods-results");
    results.innerHTML = `<div class="muted">Loading mods...</div>`;
    updatePager("mods");
    try {
      const offset = state.modsPage * PAGE_SIZE;
      const data = await api.mods.search({ query, loader, version, limit: PAGE_SIZE, offset, index: query ? "relevance" : "downloads" });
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
          <div class="mod-version-picker hidden" id="vp-${escapeHtml(mod.project_id)}"></div>
        `;
        card.querySelector("[data-install]").addEventListener("click", () => installMod(mod));
        card.querySelector("[data-versions]").addEventListener("click", () => toggleModVersions(mod, card));
        card.querySelector("[data-open]").addEventListener("click", () => {
          if (mod.slug) api.shell.openExternal(`https://modrinth.com/mod/${mod.slug}`);
        });
        results.appendChild(card);
      }
      updatePager("mods");
      const next = $("mods-next");
      if (next && hits.length < PAGE_SIZE) next.disabled = true;
    } catch (err) {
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
        btn.addEventListener("click", () => installMod(mod, btn.getAttribute("data-install-version")));
      });
    } catch (err) {
      box.innerHTML = `<div class="muted" style="font-size:12px;padding:8px 0;">Failed to load versions: ${escapeHtml(err.message || String(err))}</div>`;
    }
  }

  async function installMod(mod, versionId = "") {
    const profile = getSelectedProfile();
    if (!profile) { log("Select an instance first."); return; }
    log(`Installing ${mod.title} for ${profile.name}...`);
    setStatus(`installing ${mod.title}...`);
    try {
      const res = await api.mods.install({
        profileId: profile.id,
        projectId: mod.project_id,
        slug: mod.slug,
        gameVersion: profile.version,
        loader: profile.type === "vanilla" ? null : profile.type,
        versionId
      });
      if (res?.ok) {
        log(`Installed ${mod.title} -> ${res.fileName}`);
        setStatus(`installed ${mod.title}.`);
      } else {
        log(`Install failed: ${res?.message || "unknown error"}`);
        setStatus("mod install failed.");
      }
    } catch (err) {
      log(`Install error: ${err.message || String(err)}`);
      setStatus("mod install failed.");
    }
  }

  async function searchPacks(resetPage = false) {
    if (resetPage) state.packsPage = 0;
    const query = $("packs-query").value.trim();
    const loader = $("packs-loader").value;
    const version = $("packs-version").value.trim();
    const results = $("packs-results");
    results.innerHTML = `<div class="muted">Loading modpacks...</div>`;
    updatePager("packs");
    try {
      const offset = state.packsPage * PAGE_SIZE;
      const data = await api.mods.searchPacks({ query, loader, version, limit: PAGE_SIZE, offset, index: query ? "relevance" : "downloads" });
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
        `;
        card.querySelector("[data-install-pack]").addEventListener("click", () => installPack(pack));
        card.querySelector("[data-open-pack]").addEventListener("click", () => {
          if (pack.slug) api.shell.openExternal(`https://modrinth.com/modpack/${pack.slug}`);
        });
        results.appendChild(card);
      }
      updatePager("packs");
      const next = $("packs-next");
      if (next && hits.length < PAGE_SIZE) next.disabled = true;
    } catch (err) {
      results.innerHTML = `<div class="muted">Search failed: ${escapeHtml(err.message || String(err))}</div>`;
      const next = $("packs-next"); if (next) next.disabled = true;
    }
  }

  async function installPack(pack) {
    const profile = getSelectedProfile();
    if (!profile) { log("Select an instance first."); return; }
    log(`Installing modpack ${pack.title} into ${profile.name}...`);
    setStatus(`installing modpack ${pack.title}...`);
    try {
      const res = await api.mods.installPack({
        profileId: profile.id,
        projectId: pack.project_id,
        slug: pack.slug,
        gameVersion: $("packs-version").value.trim() || "",
        loader: $("packs-loader").value || ""
      });
      if (res?.ok) {
        log(`Modpack installed: ${pack.title} (${res.version || "unknown version"})`);
        if (res.dependencies?.minecraft) log(`Modpack Minecraft version: ${res.dependencies.minecraft}`);
        setStatus(`modpack installed: ${pack.title}.`);
        // refresh config because main may have updated profile version/loader
        state.config = await api.config.get();
        renderProfiles();
      } else {
        log(`Modpack install failed: ${res?.message || "unknown error"}`);
        setStatus("modpack install failed.");
      }
    } catch (err) {
      log(`Modpack install error: ${err.message || String(err)}`);
      setStatus("modpack install failed.");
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

    $("btn-save-settings").addEventListener("click", saveSettings);
    $("btn-reset-settings").addEventListener("click", resetSettings);
    $("set-maxram").addEventListener("input", (e) => setRamUi(e.target.value));
    $$(".ram-preset").forEach((btn) => btn.addEventListener("click", () => setRamUi(btn.dataset.ram)));

    // Instance modal
    $("inst-close").addEventListener("click", closeInstanceModal);
    $("inst-select").addEventListener("click", closeInstanceModal);

    // Quick menu (Home)
    const qmNeedProfile = () => { const p=getSelectedProfile(); if(!p) log("Select an instance first."); return p; };
    $("qm-edit-instance")?.addEventListener("click", () => { const p = qmNeedProfile(); if (p) openInstanceModal(p); });
    $("qm-find-mods")?.addEventListener("click", () => {
      const p = qmNeedProfile(); if (!p) return;
      switchTab("mods"); switchModSubtab("mods");
      const loader = (p.type && p.type !== "vanilla") ? p.type : "";
      $("mods-loader").value = loader;
      populateSearchVersionSelect("mods-version", loader, p.version || "");
      $("mods-target").textContent = `${p.name} (${p.version}, ${p.type})`;
      $("mods-query").value = "";
      searchMods(true);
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
      const ok = confirm(`Delete instance "${p.name}"? This removes it from the launcher (files stay on disk).`);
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
      if (!state.config?.gameDir) return;
      if (api.shell.openPath) {
        const res = await api.shell.openPath(state.config.gameDir);
        if (!res?.ok) log(`Could not open game dir: ${res?.message || "unknown error"}`);
      } else {
        await api.shell.openExternal(`file:///${state.config.gameDir.replace(/\\/g, "/")}`);
      }
    });

    const switchModSubtab = (name) => {
      state.activeModSubtab = name;
      $$(".subtab-btn").forEach((b) => b.classList.toggle("active", b.dataset.subtab === name));
      $$(".subtab-panel").forEach((p) => p.classList.toggle("active", p.id === `subtab-${name}`));
    };
    $$(".subtab-btn").forEach((btn) => btn.addEventListener("click", () => switchModSubtab(btn.dataset.subtab)));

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

    // About
    $("btn-open-github").addEventListener("click", () => api?.shell?.openExternal("https://github.com/blawyxd/femboy-client"));
    $("btn-check-updates").addEventListener("click", async () => {
      log("Checking for updates...");
      setStatus("checking for updates...");
      try {
        const r = await api?.updates?.check();
        if (r && r.ok === false) log(`Update check failed: ${r.message || "unknown error"}`);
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
      setStatus("launch error.");
      log(`Error: ${payload?.message || "unknown"}`);
    });
    api?.mods.onProgress((p) => {
      if (p?.label) log(p.label);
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
      if (p?.status === "checking") { el.textContent = "Checking for updates..."; }
      else if (p?.status === "available") { el.textContent = `Update ${p.version || ""} available`; log(`Update available: v${p.version || "?"} (downloading...)`); }
      else if (p?.status === "downloading") { el.textContent = `Downloading update ${p.percent || 0}%`; }
      else if (p?.status === "downloaded") {
        el.textContent = `Update ${p.version || ""} ready (restart)`;
        log(`Update ${p.version || ""} downloaded. Restart to install.`);
        const installNow = confirm(`Update v${p.version || "?"} is ready. Restart and install now?`);
        if (installNow) api?.updates?.install();
      }
      else if (p?.status === "up-to-date") { el.textContent = "Up to date"; log("You're on the latest version."); }
      else if (p?.status === "error") { el.textContent = "Update check failed"; log(`Update error: ${p.message || "unknown"}`); }
    });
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
      return;
    }

    state.config = await api.config.get();
    state.selectedProfileId = state.config.selectedProfileId || state.config.profiles?.[0]?.id || null;
    fillSettings();
    renderProfiles();
    await refreshAccount();
    log("Femboy Client ready.");
  }

  document.addEventListener("DOMContentLoaded", init);
})();





























/**
 * Speed Controller — content script
 * Controla la velocidad (playbackRate) de los <video> y <audio> HTML5 de la página.
 * Atajos:  D = +0.25 · S = -0.25 · R = reset (1x)
 * Recuerda la última velocidad de forma global (chrome.storage.local).
 */
(function () {
  "use strict";

  // Evita doble inyección en el mismo documento.
  if (window.__speedControllerLoaded) return;
  window.__speedControllerLoaded = true;

  // ----- Configuración -----
  const MIN_SPEED = 0.25;
  const MAX_SPEED = 4;
  const STEP = 0.25;
  const DEFAULT_SPEED = 1;
  const STORAGE_KEY = "globalSpeed";
  const TOAST_ID = "__speed-controller-toast";
  const TOAST_MS = 1000;
  const SCAN_INTERVAL_MS = 1500;

  const KEYS = { increase: "d", decrease: "s", reset: "r" };

  // ----- Estado -----
  let currentSpeed = DEFAULT_SPEED;
  const tracked = new Set(); // elementos multimedia ya enganchados
  let toastEl = null;
  let toastTimer = null;

  // ----- Utilidades -----
  function clamp(v) {
    if (!isFinite(v)) return DEFAULT_SPEED;
    v = Math.round(v / STEP) * STEP; // ajusta a la rejilla del paso
    v = Math.min(MAX_SPEED, Math.max(MIN_SPEED, v));
    return Math.round(v * 100) / 100;
  }

  function fmt(v) {
    let s = v.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    return s + "\u00D7"; // ×
  }

  // ----- Almacenamiento -----
  function storageOk() {
    try {
      return typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
    } catch (e) {
      return false;
    }
  }

  function loadSpeed() {
    if (!storageOk()) return;
    try {
      chrome.storage.local.get(STORAGE_KEY, function (res) {
        if (chrome.runtime && chrome.runtime.lastError) return;
        const saved = res && res[STORAGE_KEY];
        if (typeof saved === "number" && isFinite(saved)) {
          currentSpeed = clamp(saved);
          applyToAll();
        }
      });
    } catch (e) {
      /* contexto sin storage */
    }
  }

  function saveSpeed() {
    if (!storageOk()) return;
    try {
      const obj = {};
      obj[STORAGE_KEY] = currentSpeed;
      chrome.storage.local.set(obj);
    } catch (e) {
      /* ignore */
    }
  }

  // Sincroniza entre pestañas/iframes.
  if (storageOk()) {
    try {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== "local" || !changes[STORAGE_KEY]) return;
        const nv = changes[STORAGE_KEY].newValue;
        if (typeof nv === "number" && clamp(nv) !== currentSpeed) {
          currentSpeed = clamp(nv);
          applyToAll();
        }
      });
    } catch (e) {
      /* ignore */
    }
  }

  // ----- Descubrimiento de medios (incluye Shadow DOM) -----
  function collectMedia(root, out) {
    if (!root) return out;
    let media;
    try {
      media = root.querySelectorAll ? root.querySelectorAll("video, audio") : [];
    } catch (e) {
      media = [];
    }
    for (let i = 0; i < media.length; i++) out.push(media[i]);

    let all;
    try {
      all = root.querySelectorAll ? root.querySelectorAll("*") : [];
    } catch (e) {
      all = [];
    }
    for (let i = 0; i < all.length; i++) {
      if (all[i].shadowRoot) collectMedia(all[i].shadowRoot, out);
    }
    return out;
  }

  function track(el) {
    if (tracked.has(el)) return;
    tracked.add(el);
    const reapply = function () {
      try {
        if (el.playbackRate !== currentSpeed) el.playbackRate = currentSpeed;
      } catch (e) {
        /* DRM/no permitido */
      }
    };
    // Reaplica cuando aparece contenido nuevo o vuelve a cargar.
    ["loadstart", "loadeddata", "canplay", "play", "playing"].forEach(function (ev) {
      el.addEventListener(ev, reapply, { passive: true });
    });
    reapply();
  }

  function applyToAll() {
    const media = collectMedia(document, []);
    for (let i = 0; i < media.length; i++) {
      track(media[i]);
      try {
        media[i].playbackRate = currentSpeed;
      } catch (e) {
        /* ignore */
      }
    }
    // Limpia referencias a elementos que ya no están en el DOM.
    for (const el of tracked) {
      if (!el.isConnected) tracked.delete(el);
    }
  }

  function hasMedia() {
    try {
      if (document.querySelector("video, audio")) return true;
    } catch (e) {
      /* ignore */
    }
    for (const el of tracked) {
      if (el.isConnected) return true;
    }
    return false;
  }

  // ----- Aplicar velocidad -----
  function setSpeed(value, opts) {
    opts = opts || {};
    currentSpeed = clamp(value);
    applyToAll();
    if (opts.save !== false) saveSpeed();
    if (opts.toast !== false) showToast();
  }

  // ----- Aviso en pantalla -----
  function toastParent() {
    return document.fullscreenElement || document.body || document.documentElement;
  }

  function showToast() {
    const parent = toastParent();
    if (!parent) return;

    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = TOAST_ID;
      toastEl.setAttribute("aria-hidden", "true");
    }
    if (toastEl.parentNode !== parent) {
      parent.appendChild(toastEl);
    }
    toastEl.textContent = fmt(currentSpeed);

    // Reinicia la animación.
    void toastEl.offsetWidth;
    toastEl.classList.add("visible");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.classList.remove("visible");
    }, TOAST_MS);
  }

  // ----- Teclado -----
  function isTyping(el) {
    if (!el) return false;
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    return false;
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // no secuestrar combinaciones
    if (isTyping(e.target) || isTyping(document.activeElement)) return;

    const k = (e.key || "").toLowerCase();
    if (k !== KEYS.increase && k !== KEYS.decrease && k !== KEYS.reset) return;

    // Si no hay multimedia, no interceptamos la tecla.
    if (!hasMedia()) return;

    if (k === KEYS.increase) setSpeed(currentSpeed + STEP);
    else if (k === KEYS.decrease) setSpeed(currentSpeed - STEP);
    else if (k === KEYS.reset) setSpeed(DEFAULT_SPEED);

    e.preventDefault();
    e.stopPropagation();
  }

  document.addEventListener("keydown", onKeyDown, true);

  // ----- Observador de DOM y rescaneo periódico -----
  function scanAddedNodes(nodes) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.nodeType !== 1) continue;
      const found = collectMedia(node, []);
      for (let j = 0; j < found.length; j++) {
        track(found[j]);
        try {
          found[j].playbackRate = currentSpeed;
        } catch (e) {
          /* ignore */
        }
      }
    }
  }

  function startObserver() {
    const target = document.documentElement || document;
    try {
      const obs = new MutationObserver(function (mutations) {
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].addedNodes && mutations[i].addedNodes.length) {
            scanAddedNodes(mutations[i].addedNodes);
          }
        }
      });
      obs.observe(target, { childList: true, subtree: true });
    } catch (e) {
      /* ignore */
    }
  }

  // ----- Inicio -----
  function init() {
    loadSpeed();
    applyToAll();
    startObserver();
    // Red de seguridad para medios que aparecen sin pasar por el observer.
    setInterval(function () {
      if (currentSpeed !== DEFAULT_SPEED || tracked.size) applyToAll();
    }, SCAN_INTERVAL_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
    // Carga la velocidad cuanto antes para los medios tempranos.
    loadSpeed();
  } else {
    init();
  }
})();

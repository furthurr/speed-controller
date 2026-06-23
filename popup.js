/**
 * Speed Controller — popup
 * Lee/escribe la velocidad global en chrome.storage.local.
 * El content script ya reacciona a ese cambio y lo aplica a los videos/audios.
 */
(function () {
  "use strict";

  const MIN_SPEED = 0.25;
  const MAX_SPEED = 4;
  const STEP = 0.25;
  const DEFAULT_SPEED = 1;
  const STORAGE_KEY = "globalSpeed";

  const speedEl = document.getElementById("speed");
  const incBtn = document.getElementById("inc");
  const decBtn = document.getElementById("dec");
  const resetBtn = document.getElementById("reset");
  const presetsEl = document.getElementById("presets");

  let currentSpeed = DEFAULT_SPEED;

  function clamp(v) {
    if (!isFinite(v)) return DEFAULT_SPEED;
    v = Math.round(v / STEP) * STEP;
    v = Math.min(MAX_SPEED, Math.max(MIN_SPEED, v));
    return Math.round(v * 100) / 100;
  }

  function fmt(v) {
    return v.toFixed(2).replace(/0+$/, "").replace(/\.$/, "") + "\u00D7";
  }

  function render() {
    speedEl.textContent = fmt(currentSpeed);
    incBtn.disabled = currentSpeed >= MAX_SPEED;
    decBtn.disabled = currentSpeed <= MIN_SPEED;

    const chips = presetsEl.querySelectorAll(".chip");
    chips.forEach(function (chip) {
      const target = clamp(parseFloat(chip.dataset.speed));
      chip.classList.toggle("active", Math.abs(target - currentSpeed) < 0.001);
    });
  }

  function setSpeed(value) {
    currentSpeed = clamp(value);
    render();
    try {
      const obj = {};
      obj[STORAGE_KEY] = currentSpeed;
      chrome.storage.local.set(obj);
    } catch (e) {
      /* ignore */
    }
  }

  // ----- Eventos -----
  incBtn.addEventListener("click", function () {
    setSpeed(currentSpeed + STEP);
  });
  decBtn.addEventListener("click", function () {
    setSpeed(currentSpeed - STEP);
  });
  resetBtn.addEventListener("click", function () {
    setSpeed(DEFAULT_SPEED);
  });

  presetsEl.addEventListener("click", function (e) {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    setSpeed(parseFloat(chip.dataset.speed));
  });

  // Mantiene el popup sincronizado si cambias la velocidad con el teclado.
  try {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== "local" || !changes[STORAGE_KEY]) return;
      const nv = changes[STORAGE_KEY].newValue;
      if (typeof nv === "number") {
        currentSpeed = clamp(nv);
        render();
      }
    });
  } catch (e) {
    /* ignore */
  }

  // ----- Carga inicial -----
  try {
    chrome.storage.local.get(STORAGE_KEY, function (res) {
      const saved = res && res[STORAGE_KEY];
      currentSpeed =
        typeof saved === "number" && isFinite(saved)
          ? clamp(saved)
          : DEFAULT_SPEED;
      render();
    });
  } catch (e) {
    render();
  }
})();

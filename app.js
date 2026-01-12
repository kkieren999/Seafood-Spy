// --------------------
// Icons + graded rules
// --------------------
const seafoodIcons = {
  mudcrab: "🦀",
  prawn: "🦐",
  bream: "🐟",
  lobster: "🦞",
  squid: "🦑"
};

const GRADED_SEAFOOD = new Set(["mudcrab", "prawn", "lobster"]);

// --------------------
// Map
// --------------------
const map = L.map("map", { zoomControl: false })
  .setView([-27.4698, 153.0251], 12);

// Light + dark tile URLs
const LIGHT_TILE_URL = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
const DARK_TILE_URL  = "https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png";

const tiles = L.tileLayer(LIGHT_TILE_URL, {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
}).addTo(map);


// --------------------
// User location (blue dot)
// --------------------
const settingUseLocation = document.getElementById("settingUseLocation");
const settingRecenter = document.getElementById("settingRecenter");

const LOCATION_KEY_USE = "seafoodSpy.useLocation";
const LOCATION_KEY_RECENTER = "seafoodSpy.recenterOnOpen";

let userLocationMarker = null;
let userAccuracyCircle = null;
let watchId = null;
let hasCenteredOnce = false;

function upsertUserLocation(lat, lng, accuracy) {
  const latlng = [lat, lng];

  if (!userLocationMarker) {
    // Blue dot
    userLocationMarker = L.circleMarker(latlng, {
      radius: 7,
      color: "#1e90ff",
      weight: 2,
      fillColor: "#1e90ff",
      fillOpacity: 1
    }).addTo(map);

    // Optional accuracy ring
    userAccuracyCircle = L.circle(latlng, {
      radius: Math.max(accuracy || 0, 0),
      color: "#1e90ff",
      weight: 1,
      fillColor: "#1e90ff",
      fillOpacity: 0.12
    }).addTo(map);
  } else {
    userLocationMarker.setLatLng(latlng);
    if (userAccuracyCircle) {
      userAccuracyCircle.setLatLng(latlng);
      if (accuracy != null) userAccuracyCircle.setRadius(accuracy);
    }
  }
}

function clearUserLocation() {
  if (userLocationMarker) map.removeLayer(userLocationMarker);
  if (userAccuracyCircle) map.removeLayer(userAccuracyCircle);
  userLocationMarker = null;
  userAccuracyCircle = null;
  hasCenteredOnce = false;
}

function startLocationWatch() {
  if (!navigator.geolocation) {
    console.warn("Geolocation not supported in this browser.");
    return;
  }

  if (watchId != null) return; // already watching

  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      upsertUserLocation(latitude, longitude, accuracy);

      // Re-centre once on first fix, if enabled
      const recenterEnabled = settingRecenter ? settingRecenter.checked : true;
      if (recenterEnabled && !hasCenteredOnce) {
        map.setView([latitude, longitude], 14, { animate: true });
        hasCenteredOnce = true;
      }
    },
    (err) => {
      console.warn("Geolocation error:", err);
      // If permission denied, stop watching so we don't spam
      if (err.code === 1) stopLocationWatch();
    },
    {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 10000
    }
  );
}

function stopLocationWatch() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  clearUserLocation();
}

function initLocationSettings() {
  // Load saved toggles (defaults match your HTML: both checked)
  const savedUse = localStorage.getItem(LOCATION_KEY_USE);
  const savedRecenter = localStorage.getItem(LOCATION_KEY_RECENTER);

  const useEnabled = savedUse === null ? true : savedUse === "1";
  const recenterEnabled = savedRecenter === null ? true : savedRecenter === "1";

  if (settingUseLocation) settingUseLocation.checked = useEnabled;
  if (settingRecenter) settingRecenter.checked = recenterEnabled;

  // React to changes
  if (settingUseLocation) {
    settingUseLocation.addEventListener("change", (e) => {
      const on = e.currentTarget.checked;
      localStorage.setItem(LOCATION_KEY_USE, on ? "1" : "0");
      if (on) startLocationWatch();
      else stopLocationWatch();
    });
  }

  if (settingRecenter) {
    settingRecenter.addEventListener("change", (e) => {
      localStorage.setItem(LOCATION_KEY_RECENTER, e.currentTarget.checked ? "1" : "0");
      // next location fix will honour it; we don’t force-move immediately
    });
  }

  // Start if enabled
  if (useEnabled) startLocationWatch();
}

// Call this during boot (see below)



// --------------------
// UI elements
// --------------------
const menuBtn = document.getElementById("menuBtn");
const menuPopup = document.getElementById("menuPopup");
const gradeBtn = document.getElementById("gradeBtn");
const gradePopup = document.getElementById("gradePopup");

const menuItems = document.querySelectorAll(".menu-item");
const gradeItems = document.querySelectorAll(".grade-item");

const statusPanel = document.getElementById("statusPanel");
const statusTitle = document.getElementById("statusTitle");
const statusMeta = document.getElementById("statusMeta");

const locateBtn = document.getElementById("locateBtn");


// Settings controls we care about now
const settingDarkMode = document.getElementById("settingDarkMode");

// View toggle + list elements
const viewToggleBtn = document.getElementById("viewToggleBtn");
const listView = document.getElementById("listView");
const resultsList = document.getElementById("resultsList");
const listSubtitle = document.getElementById("listSubtitle");

// --------------------
// App state (default boot)
// --------------------
let activeSeafood = "mudcrab";
let activeGrade = null; // null = all grades
let activeView = "map"; // "map" | "list"

// --------------------
// Markers
// --------------------
let shopMarkers = [];

function clearShopMarkers() {
  shopMarkers.forEach(m => map.removeLayer(m));
  shopMarkers = [];
}

// ✅ Convert shop-first data into "locations" for the selected seafood
function getLocationsForSelection() {
  const shops = Array.isArray(window.SEAFOOD_SHOPS) ? window.SEAFOOD_SHOPS : [];

  let filtered = shops.filter(shop => shop.items && shop.items[activeSeafood]);

  // If graded seafood and a specific grade is selected, apply grade filter
  if (GRADED_SEAFOOD.has(activeSeafood) && activeGrade) {
    filtered = filtered.filter(shop => {
      const item = shop.items[activeSeafood];
      return (item.grade || "A") === activeGrade;
    });
  }

  return filtered.map(shop => {
    const item = shop.items[activeSeafood];
    return {
      shopId: shop.id,
      name: shop.name,
      address: shop.address,
      lat: shop.lat,
      lng: shop.lng,
      pricePerKg: item.pricePerKg,
      grade: item.grade,
      freshness: item.freshness,
      lastUpdated: item.lastUpdated
    };
  });
}

function renderLocationsOnMap() {
  clearShopMarkers();

  const locations = getLocationsForSelection();

  locations.forEach(loc => {
    const priceText = (loc.pricePerKg != null) ? `$${loc.pricePerKg}/kg` : "Price N/A";
    const grade = (loc.grade || "A");

    const marker = L.marker([loc.lat, loc.lng]).addTo(map);

    const tooltipClass =
      (GRADED_SEAFOOD.has(activeSeafood) && loc.grade)
        ? `price-tooltip grade-${grade}`
        : "price-tooltip";

    marker.bindTooltip(priceText, {
      permanent: true,
      direction: "top",
      offset: [-15, -15],
      className: tooltipClass,
      opacity: 1
    });

    let popupHtml = `
  <strong>${loc.name}</strong><br>
  ${loc.address}<br>
  <strong>${priceText}</strong>
  ${GRADED_SEAFOOD.has(activeSeafood) && loc.grade ? `<br>Grade: ${loc.grade}` : ""}
  <div class="popup-actions">
    <button 
      class="navigate-btn"
      data-lat="${loc.lat}"
      data-lng="${loc.lng}"
      data-name="${loc.name}"
      type="button"
    >
      🧭 Navigate
    </button>

    <button
      class="report-btn"
      data-shopid="${loc.shopId}"
      data-name="${loc.name}"
      type="button"
    >
      🚩 Report
    </button>
  </div>
`;




    marker.bindPopup(popupHtml);
    shopMarkers.push(marker);
  });
}

function renderLocationsInList() {
  const locations = getLocationsForSelection();

  // Subtitle mirrors modern UX: "Showing X results"
  const count = locations.length;
  if (count === 0) listSubtitle.textContent = "Showing 0 results";
  else if (count === 1) listSubtitle.textContent = "Showing 1 result";
  else listSubtitle.textContent = `Showing ${count} results`;

  // Build cards
  resultsList.innerHTML = "";

  if (count === 0) {
    resultsList.innerHTML = `
      <div class="result-card">
        <div class="result-name">No results</div>
        <div class="result-address">Try changing grade or seafood type.</div>
      </div>
    `;
    return;
  }

  locations.forEach(loc => {
    const priceText = (loc.pricePerKg != null) ? `$${loc.pricePerKg}/kg` : "Price N/A";

    const badges = [];
    if (GRADED_SEAFOOD.has(activeSeafood) && loc.grade) {
      badges.push(`<span class="badge grade-${loc.grade}">Grade ${loc.grade}</span>`);
    }

    const card = document.createElement("div");
    card.className = "result-card";
    card.innerHTML = `
      <div class="result-top">
        <div class="result-name">${loc.name}</div>
        <div class="result-price">${priceText}</div>
      </div>
      <div class="result-address">${loc.address}</div>
      ${badges.length ? `<div class="badges">${badges.join("")}</div>` : ""}
    `;

    // Tap a card -> switch to map + open marker popup + centre
    card.addEventListener("click", () => {
      setView("map");
      map.setView([loc.lat, loc.lng], 15);

      // Find matching marker and open popup
      const m = shopMarkers.find(marker => {
        const ll = marker.getLatLng();
        return ll.lat === loc.lat && ll.lng === loc.lng;
      });
      if (m) m.openPopup();
    });

    resultsList.appendChild(card);
  });
}

function renderCurrentView() {
  if (activeView === "map") {
    listView.classList.add("hidden");
    listView.setAttribute("aria-hidden", "true");
    renderLocationsOnMap();
  } else {
    // ensure map markers exist so card click can open popups later
    renderLocationsOnMap();
    listView.classList.remove("hidden");
    listView.setAttribute("aria-hidden", "false");
    renderLocationsInList();
  }

  updateStatusPanel();
}

// --------------------
// Popup logic (shared)
// --------------------
function closeAllPopups() {
  menuPopup.classList.remove("open");
  gradePopup.classList.remove("open");
}

menuBtn.addEventListener("click", e => {
  e.stopPropagation();
  const open = !menuPopup.classList.contains("open");
  closeAllPopups();
  if (open) menuPopup.classList.add("open");
});

gradeBtn.addEventListener("click", e => {
  e.stopPropagation();
  const open = !gradePopup.classList.contains("open");
  closeAllPopups();
  if (open) gradePopup.classList.add("open");
});

menuPopup.addEventListener("click", e => e.stopPropagation());
gradePopup.addEventListener("click", e => e.stopPropagation());
document.addEventListener("click", closeAllPopups);

// --------------------
// Grade UI behaviour
// --------------------
function updateGradeUI() {
  const graded = GRADED_SEAFOOD.has(activeSeafood);

  gradeBtn.style.display = graded ? "" : "none";
  gradePopup.classList.remove("open");

  if (!graded) {
    activeGrade = null;
    return;
  }

  gradeBtn.textContent = activeGrade ? `🎚️${activeGrade}` : "🎚️";

  gradeItems.forEach(btn => {
    const isAll = btn.dataset.grade === "ALL";
    const selected =
      (activeGrade === null && isAll) ||
      (activeGrade !== null && btn.dataset.grade === activeGrade);

    btn.classList.toggle("selected", selected);
  });
}

// --------------------
// Status panel
// --------------------
function updateStatusPanel() {
  const icon = seafoodIcons[activeSeafood] || "";
  const name = activeSeafood.charAt(0).toUpperCase() + activeSeafood.slice(1);

  if (GRADED_SEAFOOD.has(activeSeafood) && activeGrade) {
    statusTitle.textContent = `${icon} ${name} · Grade ${activeGrade}`;
  } else {
    statusTitle.textContent = `${icon} ${name}`;
  }

  // Count should reflect whichever view is active.
  const count = (activeView === "list")
    ? getLocationsForSelection().length
    : shopMarkers.length;

  const canResetGrade = GRADED_SEAFOOD.has(activeSeafood) && activeGrade;

  if (count === 0) {
    if (canResetGrade) {
      statusMeta.innerHTML = `No results <span class="status-hint">· Tap to show all grades</span>`;
    } else {
      statusMeta.textContent = "No results";
    }
  } else if (count === 1) {
    statusMeta.textContent = "Showing 1 place";
  } else {
    statusMeta.textContent = `Showing ${count} places`;
  }

  statusPanel.classList.toggle("clickable", canResetGrade);
}

// Tap status panel to reset grade (only when grade filter is active)
statusPanel.addEventListener("click", () => {
  const canResetGrade = GRADED_SEAFOOD.has(activeSeafood) && activeGrade;
  if (!canResetGrade) return;

  activeGrade = null;

  gradeBtn.textContent = "🎚️";
  gradeItems.forEach(btn => {
    const isAll = btn.dataset.grade === "ALL";
    btn.classList.toggle("selected", isAll);
  });

  renderCurrentView();
});

// --------------------
// Selection handlers
// --------------------
function setActiveSeafood(type) {
  activeSeafood = type;
  menuBtn.textContent = seafoodIcons[type] || "☰";

  menuItems.forEach(b =>
    b.classList.toggle("selected", b.dataset.action === type)
  );

  updateGradeUI();
  renderCurrentView();
}

function setActiveGrade(grade) {
  activeGrade = (grade === "ALL") ? null : grade;

  gradeBtn.textContent = activeGrade ? `🎚️${activeGrade}` : "🎚️";

  gradeItems.forEach(btn => {
    const isAll = btn.dataset.grade === "ALL";
    const selected =
      (activeGrade === null && isAll) ||
      (activeGrade !== null && btn.dataset.grade === activeGrade);

    btn.classList.toggle("selected", selected);
  });

  renderCurrentView();
}

menuItems.forEach(b =>
  b.addEventListener("click", () => {
    setActiveSeafood(b.dataset.action);
    closeAllPopups();
  })
);

gradeItems.forEach(b =>
  b.addEventListener("click", () => {
    setActiveGrade(b.dataset.grade);
    closeAllPopups();
  })
);

// --------------------
// View toggle (Map ⇄ List)
// --------------------
function setView(view) {
  activeView = view;

  if (activeView === "list") {
    viewToggleBtn.textContent = "Map 🗺️";
    viewToggleBtn.setAttribute("aria-label", "Switch to map view");
  } else {
    viewToggleBtn.textContent = "List ≡";
    viewToggleBtn.setAttribute("aria-label", "Switch to list view");
  }

  // close popups when changing view
  closeAllPopups();
  renderCurrentView();
}

viewToggleBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  setView(activeView === "map" ? "list" : "map");
});

// --------------------
// Dark mode (works + persists)
// --------------------
const THEME_KEY = "seafoodSpy.darkMode";

function applyDarkMode(isDark) {
  document.documentElement.classList.toggle("dark", isDark);
  tiles.setUrl(isDark ? DARK_TILE_URL : LIGHT_TILE_URL);
  localStorage.setItem(THEME_KEY, isDark ? "1" : "0");
}

function initDarkMode() {
  const saved = localStorage.getItem(THEME_KEY);
  const systemPrefersDark =
    window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;

  const startDark = saved === null ? systemPrefersDark : saved === "1";

  if (settingDarkMode) settingDarkMode.checked = startDark;
  applyDarkMode(startDark);

  if (settingDarkMode) {
    settingDarkMode.addEventListener("change", (e) => {
      applyDarkMode(e.currentTarget.checked);
    });
  }
}

// --------------------
// Boot
// --------------------
initDarkMode();
initLocationSettings();   // <-- add this
setActiveSeafood(activeSeafood);
setView("map");


// --------------------
// Settings modal
// --------------------
const settingsBtn = document.getElementById("settingsBtn");
const settingsOverlay = document.getElementById("settingsOverlay");
const settingsModal = document.getElementById("settingsModal");
const settingsCloseBtn = document.getElementById("settingsCloseBtn");

function openSettings() {
  closeAllPopups();
  settingsOverlay.classList.remove("hidden");
  settingsModal.classList.remove("hidden");
  settingsOverlay.setAttribute("aria-hidden", "false");
}

function closeSettings() {
  settingsOverlay.classList.add("hidden");
  settingsModal.classList.add("hidden");
  settingsOverlay.setAttribute("aria-hidden", "true");
}

settingsBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  openSettings();
});

settingsCloseBtn.addEventListener("click", closeSettings);
settingsOverlay.addEventListener("click", closeSettings);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSettings();
});

// About buttons (optional)
const aboutAppBtn = document.getElementById("aboutAppBtn");
const dataSourcesBtn = document.getElementById("dataSourcesBtn");

if (aboutAppBtn) {
  aboutAppBtn.addEventListener("click", () => {
    alert("Seafood Spy\nA prototype for finding seafood prices near you.");
  });
}

if (dataSourcesBtn) {
  dataSourcesBtn.addEventListener("click", () => {
    alert("Data sources\nPrototype data only. Prices may vary by day and supply.");
  });
}


// --------------------
// Navigate button handler (popup)
// --------------------
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".navigate-btn");
  if (!btn) return;

  const lat = btn.dataset.lat;
  const lng = btn.dataset.lng;
  const name = btn.dataset.name;

  // Placeholder for now — next step we’ll add smart behaviour
  console.log("Navigate to:", name, lat, lng);

  // TEMP: open Google Maps (desktop-friendly)
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  window.open(url, "_blank");
});


// --------------------
// Report button handler (popup) — placeholder for now
// --------------------
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".report-btn");
  if (!btn) return;

  const shopId = btn.dataset.shopid;
  const name = btn.dataset.name;

  console.log("Report clicked:", { shopId, name });

  // Placeholder UX
  alert(`Report (coming soon)\n\n${name}`);
});



// --------------------
// Locate button
// --------------------
function recenterToUserLocation() {
  // If you added the blue-dot code earlier, this will exist:
  if (userLocationMarker) {
    const ll = userLocationMarker.getLatLng();
    map.setView([ll.lat, ll.lng], Math.max(map.getZoom(), 14), { animate: true });
    return;
  }

  // Fallback: request one-time location and centre
  if (!navigator.geolocation) {
    alert("Your browser doesn't support location.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;

      // If you have the earlier helper, keep the dot updated:
      if (typeof upsertUserLocation === "function") {
        upsertUserLocation(latitude, longitude, accuracy);
      }

      map.setView([latitude, longitude], Math.max(map.getZoom(), 14), { animate: true });
    },
    () => {
      alert("Couldn't access your location. Please allow location permissions.");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
  );
}

if (locateBtn) {
  locateBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllPopups();
    recenterToUserLocation();
  });
}

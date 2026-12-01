const CATEGORY_ORDER = [
  "Pasta",
  "groente_fruit",
  "koeling",
  "droogwaren",
  "vlees_vis_vega",
  "brood",
  "beleg",
  "zuivel",
  "frisdrank",
  "kruiden_sauzen",
  "diepvries",
  "huishouden",
  "overig",
];

const DAYS = ["Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"];
const STANDARD_PRODUCTS = [
  { name: "2x magere yogurt", category: "zuivel" },
  { name: "1x vanille yoghurt", category: "zuivel" },
  { name: "3x kwark", category: "zuivel" },
  { name: "blauwe bessen", category: "groente_fruit" },
  { name: "Appels", category: "groente_fruit" },
  { name: "Banaan", category: "groente_fruit" },
  { name: "2x Peer", category: "groente_fruit" },
  { name: "Avacado", category: "groente_fruit" },
  { name: "Druiven", category: "groente_fruit" },
  { name: "Cottage cheese", category: "zuivel" },
];

const RECENT_DAYS_PENALTY = 21;

const demoDishes = [
  { id: "linzencurry", name: "Linzencurry met rijst", time: 30, tags: "vegetarisch, glutenvrij mogelijk", suitable: "avondeten", perishable: "spinazie" },
  { id: "taco-bowl", name: "Taco bowl met bonen en paprika", time: 25, tags: "vegetarisch, glutenvrij", suitable: "snel", perishable: "paprika" },
  { id: "pasta-pesto", name: "Glutenvrije pasta pesto met kip", time: 20, tags: "snel, glutenvrij", suitable: "snel", perishable: "kip" },
  { id: "plaattaart", name: "Groenteplaattaart met feta", time: 40, tags: "vegetarisch", suitable: "weekend", perishable: "feta" },
  { id: "shakshuka", name: "Shakshuka met brood", time: 30, tags: "vegetarisch", suitable: "restjes", perishable: "eieren" },
  { id: "rijst-roerbak", name: "Roerbakrijst met diepvriesgroenten", time: 18, tags: "snel, restjes", suitable: "restjes, snel", perishable: "" },
  { id: "zalm-aardappel", name: "Zalm met aardappels en broccoli", time: 35, tags: "vis, glutenvrij", suitable: "avondeten", perishable: "zalm" },
  { id: "wraps", name: "Glutenvrije wraps met kip en salade", time: 20, tags: "snel, glutenvrij", suitable: "snel", perishable: "sla" },
];

const demoIngredients = [
  ["linzencurry", "rode linzen", "300 g", "droogwaren"],
  ["linzencurry", "kokosmelk", "1 blik", "droogwaren"],
  ["linzencurry", "spinazie", "300 g", "groente_fruit"],
  ["linzencurry", "rijst", "300 g", "droogwaren"],
  ["linzencurry", "currypasta", "1 pot", "kruiden_sauzen"],
  ["taco-bowl", "zwarte bonen", "1 blik", "droogwaren"],
  ["taco-bowl", "paprika", "3 stuks", "groente_fruit"],
  ["taco-bowl", "mais", "1 blik", "droogwaren"],
  ["taco-bowl", "rijst", "300 g", "droogwaren"],
  ["pasta-pesto", "glutenvrije pasta", "300 g", "Pasta"],
  ["pasta-pesto", "kipfilet", "300 g", "vlees_vis_vega"],
  ["pasta-pesto", "pesto", "1 pot", "kruiden_sauzen"],
  ["pasta-pesto", "cherrytomaten", "250 g", "groente_fruit"],
  ["plaattaart", "bladerdeeg", "1 rol", "koeling"],
  ["plaattaart", "courgette", "1 stuk", "groente_fruit"],
  ["plaattaart", "feta", "200 g", "koeling"],
  ["shakshuka", "eieren", "6 stuks", "zuivel"],
  ["shakshuka", "tomatenblokjes", "2 blikken", "droogwaren"],
  ["shakshuka", "brood", "1 stuk", "brood"],
  ["rijst-roerbak", "diepvriesgroenten", "600 g", "diepvries"],
  ["rijst-roerbak", "eieren", "4 stuks", "zuivel"],
  ["rijst-roerbak", "tamari", "1 fles", "kruiden_sauzen", true],
  ["zalm-aardappel", "zalmfilet", "2 stuks", "vlees_vis_vega"],
  ["zalm-aardappel", "aardappelen", "800 g", "groente_fruit"],
  ["zalm-aardappel", "broccoli", "1 stronk", "groente_fruit"],
  ["wraps", "glutenvrije wraps", "1 pak", "brood"],
  ["wraps", "kipfilet", "300 g", "vlees_vis_vega"],
  ["wraps", "sla", "1 zak", "groente_fruit"],
].map(([dishId, name, amount, category, checkHome = false]) => ({ dishId, name, amount, category, checkHome }));

const state = {
  dishes: [],
  ingredients: [],
  selectedStandard: new Set(),
  forcedItems: new Set(),
  lastPlan: [],
  lockedDays: new Set(),
  history: [],
  sourceLoaded: false,
};

const $ = (id) => document.getElementById(id);

function normalise(value) {
  return String(value ?? "").trim().toLowerCase();
}

function splitTerms(value) {
  return normalise(value)
    .split(/[,\n;]/)
    .map((term) => term.trim())
    .filter(Boolean);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function rowsToObjects(rows) {
  if (!rows.length) return [];
  const headers = rows[0].map((header) => normalise(header));
  return rows.slice(1).map((row) => {
    const entry = {};
    headers.forEach((header, index) => {
      entry[header] = row[index] ?? "";
    });
    return entry;
  });
}

function pickField(row, options) {
  for (const option of options) {
    const key = normalise(option);
    if (row[key] !== undefined && String(row[key]).trim() !== "") return row[key];
  }
  return "";
}

function mapDishes(rows) {
  return rowsToObjects(rows)
    .map((row, index) => {
      const name = pickField(row, ["naam gerecht", "gerecht", "naam", "name", "dish", "maaltijd"]);
      const status = pickField(row, ["status"]);
      if (!name) return null;
      const timeText = pickField(row, ["bereidingstijd (min)", "bereidingstijd", "tijd", "minuten", "kooktijd", "time"]);
      const id = pickField(row, ["gerecht id", "id", "slug"]) || name;
      return {
        id: normalise(id).replace(/\s+/g, "-"),
        name,
        status,
        time: Number.parseInt(timeText, 10) || 30,
        tags: [
          status,
          pickField(row, ["type maaltijd"]),
          pickField(row, ["dieetlabel"]),
          pickField(row, ["tags", "categorie", "type"]),
          pickField(row, ["geschikt voor"]),
          pickField(row, ["geschikt voor2"]),
          pickField(row, ["geschikt voor3"]),
        ].filter(Boolean).join(", "),
        suitable: [
          pickField(row, ["geschikt voor"]),
          pickField(row, ["geschikt voor2"]),
          pickField(row, ["geschikt voor3"]),
        ].filter(Boolean).join(", "),
        preferredDay: pickField(row, ["voorkeursdag"]),
        repeatLimit: pickField(row, ["maximale herhaling"]),
        difficulty: pickField(row, ["moeilijkheid"]),
        servings: Number.parseInt(pickField(row, ["aantal personen", "personen", "porties", "servings"]), 10) || 0,
        perishable: pickField(row, ["kort houdbaar", "houdbaarheid", "opmaken", "voorraad"]),
        sourceIndex: index,
      };
    })
    .filter((dish) => dish && !normalise(dish.status).includes("niet meer gebruiken"))
    .filter(Boolean);
}

function mapIngredients(rows) {
  return rowsToObjects(rows)
    .map((row) => {
      const dish = pickField(row, ["gerecht id", "gerecht", "dish", "maaltijd", "id"]);
      const name = pickField(row, ["ingredient", "ingrediënt", "ingredienten", "ingrediënten", "product"]);
      if (!dish || !name) return null;
      const amount = pickField(row, ["hoeveelheid", "amount", "aantal", "quantity"]);
      const unit = pickField(row, ["eenheid", "unit"]);
      return {
        dishId: normalise(dish).replace(/\s+/g, "-"),
        dishName: pickField(row, ["naam gerecht", "gerecht naam"]) || dish,
        name,
        amount: [amount, unit].filter(Boolean).join(" ") || "1x",
        category: normalizeCategory(pickField(row, ["categorie", "category", "schap"])) || "overig",
        checkHome: ["ja", "yes", "true", "1", "x"].includes(normalise(pickField(row, ["check thuis?", "check thuis", "in huis", "voorraad"]))),
        note: pickField(row, ["opmerking", "note"]),
      };
    })
    .filter(Boolean);
}

function normalizeCategory(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const found = CATEGORY_ORDER.find((category) => normalise(category) === normalise(raw));
  return found || "overig";
}

function dishMatchesIngredient(dish, ingredient) {
  return ingredient.dishId === dish.id || normalise(ingredient.dishName) === normalise(dish.name);
}

function loadSources() {
  state.dishes = demoDishes.map(dish => ({ ...dish, servings: dish.id === "linzencurry" ? 4 : 2 }));
  state.ingredients = demoIngredients.map(item => ({ ...item }));
  state.sourceLoaded = true;
  state.history = [];
  setStatus("8 fictieve gerechten geladen. Wijzigingen verdwijnen bij herladen.");
  generatePlan();
}

function setStatus(message, isError = false) {
  const status = $("sourceStatus");
  status.textContent = message;
  status.style.color = isError ? "#a33b2d" : "";
}

function scoreDish(dish, index, preferences) {
  let score = 100 - index;
  const text = normalise(`${dish.name} ${dish.tags} ${dish.suitable} ${dish.perishable}`);
  if (preferences.exclusions.some((term) => text.includes(term))) score -= 1000;
  if (preferences.dislikes.some((term) => text.includes(term))) score -= 1000;
  if (preferences.cookTime === "snel" && dish.time <= 25) score += 25;
  if (dish.perishable && index < 3) score += 20;
  if (text.includes("restjes")) score += 8;
  if (text.includes("favoriet")) score += 10;
  if (text.includes("snel") && dish.time <= 20) score += 8;
  const lastEaten = getLastEatenDate(dish.id);
  if (lastEaten) {
    const daysAgo = daysBetween(lastEaten, new Date());
    if (daysAgo <= 7) score -= 70;
    else if (daysAgo <= 14) score -= 45;
    else if (daysAgo <= RECENT_DAYS_PENALTY) score -= 25;
  }
  return score;
}

function getLastEatenDate(dishId) {
  const matches = state.history
    .filter((row) => normalise(row.dishId) === normalise(dishId) && row.weekStart)
    .map((row) => new Date(row.weekStart))
    .filter((date) => !Number.isNaN(date.valueOf()))
    .sort((a, b) => b - a);
  return matches[0] || null;
}

function daysBetween(start, end) {
  return Math.floor((startOfDay(end) - startOfDay(start)) / 86400000);
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function choosePlan(previousPlan = []) {
  if (!state.sourceLoaded || !state.dishes.length) return [];

  const daysCount = Number.parseInt($("daysCount").value, 10) || 7;
  const eaterCount = Number.parseInt($("servings").value, 10) || 2;
  const preferences = {
    exclusions: splitTerms($("exclusions")?.value || ""),
    dislikes: splitTerms($("dislikes")?.value || ""),
    cookTime: $("cookTime").value,
  };

  const candidates = state.dishes
    .map((dish, index) => ({ dish, score: scoreDish(dish, index, preferences) }))
    .filter((entry) => entry.score > -500)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.dish);

  const plan = Array(daysCount);
  const used = new Set();
  const isRegeneration = previousPlan.length > 0;
  const previousUnlockedDishIds = new Set(
    previousPlan
      .filter((item, dayIndex) => item && !state.lockedDays.has(dayIndex))
      .map((item) => item.dish.id),
  );

  for (const dayIndex of [...state.lockedDays]) {
    const lockedItem = previousPlan[dayIndex];
    if (dayIndex >= daysCount || !lockedItem) {
      state.lockedDays.delete(dayIndex);
      continue;
    }
    plan[dayIndex] = { ...lockedItem, day: DAYS[dayIndex % DAYS.length] };
    used.add(lockedItem.dish.id);
  }

  const leftoverSource = (dayIndex) => plan
    .slice(0, dayIndex)
    .find((item) => item?.createsLeftovers && !plan.some((planned) => planned?.isLeftoverMeal && planned.sourceDishId === item.dish.id));

  for (let day = 0; day < daysCount; day += 1) {
    const dayName = DAYS[day % DAYS.length];
    if (plan[day]) continue;

    if (!isRegeneration && (dayName === "Woensdag" || dayName === "Zaterdag" || dayName === "Zondag")) {
      const source = leftoverSource(day);
      if (source) {
        plan[day] = {
          day: dayName,
          dish: source.dish,
          isLeftoverMeal: true,
          sourceDishId: source.dish.id,
        };
        continue;
      }
    }

    let pool = candidates.filter((dish) => !used.has(dish.id));
    if (!pool.length) pool = candidates;

    if (isRegeneration) {
      const newDishPool = pool.filter((dish) => !previousUnlockedDishIds.has(dish.id));
      if (newDishPool.length) pool = newDishPool;
    }

    if (dayName === "Woensdag") {
      const fastPool = pool.filter((dish) => dish.time <= 20 || normalise(`${dish.tags} ${dish.suitable}`).includes("restjes"));
      if (fastPool.length) pool = fastPool;
    } else {
      const preferredPool = pool.filter((dish) => normalise(dish.preferredDay) === normalise(dayName));
      if (preferredPool.length) pool = preferredPool;
    }

    if (!isRegeneration && (dayName === "Zaterdag" || dayName === "Zondag") && !plan.some((item) => item?.isLeftover)) {
      const leftoverPool = pool.filter((dish) => normalise(`${dish.tags} ${dish.suitable}`).includes("restjes"));
      if (leftoverPool.length) pool = leftoverPool;
    }

    const previousDishId = previousPlan[day]?.dish?.id;
    const freshPool = pool.filter((dish) => dish.id !== previousDishId);
    if (freshPool.length) pool = freshPool;

    const offset = Math.floor(Math.random() * Math.min(pool.length, 3));
    const dish = pool[offset] || candidates[0];
    if (!dish) break;
    used.add(dish.id);
    plan[day] = {
      day: dayName,
      dish,
      createsLeftovers: dish.servings >= eaterCount * 2,
      isLeftover: normalise(`${dish.tags} ${dish.suitable}`).includes("restjes"),
    };
  }

  if (!isRegeneration && plan.length >= 7 && plan.every(Boolean) && !plan.some((item) => item.isLeftover || item.isLeftoverMeal)) {
    const previousSundayDishId = previousPlan[6]?.dish?.id;
    const leftover = candidates.find((dish) => dish.id !== previousSundayDishId && normalise(`${dish.tags} ${dish.suitable}`).includes("restjes"))
      || candidates.find((dish) => normalise(`${dish.tags} ${dish.suitable}`).includes("restjes"));
    if (leftover && !state.lockedDays.has(6)) {
      plan[6] = { day: "Zondag", dish: leftover, createsLeftovers: leftover.servings >= eaterCount * 2, isLeftover: true };
    }
  }

  return plan.filter(Boolean);
}

function collectShopping(plan) {
  const selectedDishes = plan
    .filter((item, dayIndex) => state.lockedDays.has(dayIndex) && !item.isLeftoverMeal)
    .map((item) => item.dish);
  const ingredients = state.ingredients.filter((ingredient) => selectedDishes.some((dish) => dishMatchesIngredient(dish, ingredient)));
  const list = new Map();
  const checkHome = new Map();

  for (const ingredient of ingredients) {
    const key = `${ingredient.category}|${normalise(ingredient.name)}`;
    const target = ingredient.checkHome && !state.forcedItems.has(key) ? checkHome : list;
    target.set(key, {
      ...ingredient,
      label: formatIngredient(ingredient),
      key,
    });
  }

  const staples = [
    { name: "olijfolie", category: "kruiden_sauzen" },
    { name: "knoflook", category: "groente_fruit" },
    { name: "peper en zout", category: "kruiden_sauzen" },
  ];
  for (const staple of staples) {
    const key = `${staple.category}|${normalise(staple.name)}`;
    if (!list.has(key)) checkHome.set(key, { ...staple, amount: "", label: staple.name, key });
  }

  for (const product of STANDARD_PRODUCTS) {
    if (!state.selectedStandard.has(product.name)) continue;
    const key = `${product.category}|${normalise(product.name)}`;
    list.set(key, { ...product, amount: "", label: product.name, key });
    checkHome.delete(key);
  }

  for (const key of state.forcedItems) {
    const item = checkHome.get(key);
    if (item) {
      list.set(key, item);
      checkHome.delete(key);
    }
  }

  return { list: [...list.values()], checkHome: [...checkHome.values()] };
}

function formatIngredient(ingredient) {
  return `${ingredient.amount ? `${ingredient.amount} ` : ""}${ingredient.name}`.trim();
}

function renderPlan(plan) {
  if (!plan.length) {
    $("weekPlan").innerHTML = `
      <article class="empty-state">
        <p class="dish-name">Geen gerechten beschikbaar</p>
        <p class="dish-meta">Start de demo opnieuw om de voorbeeldgerechten te laden.</p>
      </article>
    `;
    return;
  }

  $("weekPlan").innerHTML = plan.map((item, dayIndex) => {
    const isLocked = state.lockedDays.has(dayIndex);
    return `
      <button class="day-card ${isLocked ? "locked" : ""}" type="button" data-day-index="${dayIndex}" aria-pressed="${isLocked}" aria-label="${escapeAttr(`${item.day}: ${item.dish.name}. ${isLocked ? "Klik om vrij te geven" : "Klik om vast te zetten"}`)}">
        <span class="day-name">${escapeHtml(item.day)}</span>
        <span class="dish-name">${item.isLeftoverMeal ? "Restjes: " : ""}${escapeHtml(item.dish.name)}</span>
        <span class="dish-meta">${item.isLeftoverMeal ? "opwarmen" : `${item.dish.time || 30} min`}${item.createsLeftovers ? " · restjes later mogelijk" : ""}${item.isLeftover ? " · restjes geschikt" : ""}</span>
      </button>
    `;
  }).join("");
}

function clearResults() {
  state.lastPlan = [];
  state.lockedDays.clear();
  renderPlan([]);
  $("shoppingList").value = "## Boodschappenlijst\n\nStart de demo opnieuw om de voorbeeldgerechten te laden.";
  $("itemCount").textContent = "0 items";
  $("checkHome").innerHTML = "";
}

function setHistoryStatus(message, isError = false) {
  const status = $("historyStatus");
  status.textContent = message;
  status.style.color = isError ? "#a33b2d" : "";
}

function saveCurrentPlan() {
  setHistoryStatus("Demo: opslaan is uitgeschakeld. Er is niets opgeslagen of verstuurd.");
}

function renderShopping(items, checkHome) {
  const grouped = new Map(CATEGORY_ORDER.map((category) => [category, []]));
  for (const item of items) {
    const category = normalizeCategory(item.category) || "overig";
    grouped.get(category).push(item.label || formatIngredient(item));
  }

  const lines = ["## Boodschappenlijst", ""];
  for (const category of CATEGORY_ORDER) {
    const categoryItems = grouped.get(category);
    if (!categoryItems.length) continue;
    lines.push(`${category}:`);
    for (const item of categoryItems.sort((a, b) => a.localeCompare(b, "nl"))) {
      lines.push(`- ${item}`);
    }
    lines.push("");
  }

  if (checkHome.length) {
    lines.push("Check thuis:");
    for (const item of checkHome) lines.push(`- ${item.label || formatIngredient(item)}`);
  }

  $("shoppingList").value = lines.join("\n").trim();
  $("itemCount").textContent = `${items.length} items`;
  $("checkHome").innerHTML = checkHome.map((item) => `
    <button class="chip" type="button" data-key="${escapeAttr(item.key)}">${escapeHtml(item.label || formatIngredient(item))}</button>
  `).join("");
}

async function copyShoppingList(button) {
  const text = $("shoppingList").value;
  let copied = false;

  $("shoppingList").focus();
  $("shoppingList").select();

  try {
    copied = document.execCommand("copy");
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    } else {
      copied = copied || false;
    }
  } catch {
    copied = copied || false;
  }

  if (copied) {
    $("shoppingList").setSelectionRange(0, 0);
    button.textContent = "Gekopieerd";
  } else {
    $("shoppingList").focus();
    $("shoppingList").select();
    button.textContent = "Selecteer en kopieer";
  }

  window.setTimeout(() => {
    button.textContent = "Naar klembord";
  }, 1400);
}

function generatePlan() {
  if (!state.sourceLoaded || !state.dishes.length) {
    clearResults();
    setStatus("Geen voorbeeldgerechten beschikbaar. Start de demo opnieuw.", true);
    return;
  }

  const plan = choosePlan(state.lastPlan);
  state.lastPlan = plan;
  renderPlan(plan);
  updateShoppingList();
}

function updateShoppingList() {
  if (!state.sourceLoaded) return;
  const { list, checkHome } = collectShopping(state.lastPlan);
  renderShopping(list, checkHome);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}

function renderStandardProducts() {
  $("standardProducts").innerHTML = STANDARD_PRODUCTS.map((product) => `
    <button class="chip ${state.selectedStandard.has(product.name) ? "selected" : ""}" type="button" data-product="${escapeAttr(product.name)}">
      ${escapeHtml(product.name)}
    </button>
  `).join("");

  const allSelected = STANDARD_PRODUCTS.every((product) => state.selectedStandard.has(product.name));
  $("selectAllStandard").textContent = allSelected ? "Alles verwijderen" : "Alles toevoegen";
}

function attachEvents() {
  $("settingsToggle").addEventListener("click", () => {
    const panel = $("settingsPanel");
    const next = !panel.hidden;
    panel.hidden = next;
    $("settingsToggle").setAttribute("aria-expanded", String(!next));
  });

  $("resetDemo").addEventListener("click", () => window.location.reload());
  $("generatePlan").addEventListener("click", () => {
    state.forcedItems.clear();
    generatePlan();
  });
  $("weekPlan").addEventListener("click", (event) => {
    const card = event.target.closest("[data-day-index]");
    if (!card) return;
    const dayIndex = Number.parseInt(card.dataset.dayIndex, 10);
    if (state.lockedDays.has(dayIndex)) state.lockedDays.delete(dayIndex);
    else state.lockedDays.add(dayIndex);
    renderPlan(state.lastPlan);
    updateShoppingList();
  });
  $("copyList").addEventListener("click", (event) => copyShoppingList(event.currentTarget));
  $("copyListBottom").addEventListener("click", (event) => copyShoppingList(event.currentTarget));
  $("savePlan").addEventListener("click", saveCurrentPlan);
  $("selectAllStandard").addEventListener("click", () => {
    const allSelected = STANDARD_PRODUCTS.every((product) => state.selectedStandard.has(product.name));
    state.selectedStandard = new Set(allSelected ? [] : STANDARD_PRODUCTS.map((product) => product.name));
    renderStandardProducts();
    updateShoppingList();
  });
  $("standardProducts").addEventListener("click", (event) => {
    const button = event.target.closest("[data-product]");
    if (!button) return;
    const product = button.dataset.product;
    if (state.selectedStandard.has(product)) state.selectedStandard.delete(product);
    else state.selectedStandard.add(product);
    renderStandardProducts();
    updateShoppingList();
  });
  $("checkHome").addEventListener("click", (event) => {
    const button = event.target.closest("[data-key]");
    if (!button) return;
    state.forcedItems.add(button.dataset.key);
    const { list, checkHome } = collectShopping(state.lastPlan);
    renderShopping(list, checkHome);
  });
}

renderStandardProducts();
attachEvents();
loadSources();

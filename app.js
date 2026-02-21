// Freezer Inventory (localStorage) — Made by Daniel Louis

const STORAGE_KEY = "freezer_inventory_v1";

const el = (id) => document.getElementById(id);

const addForm = el("addForm");
const nameInput = el("name");
const qtyInput = el("qty");
const unitInput = el("unit");

const listEl = el("list");
const emptyEl = el("empty");
const countEl = el("count");

const searchEl = el("search");
const sortEl = el("sort");
const clearAllBtn = el("clearAll");

let items = loadItems();

render();

// ---- storage ----
function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}
function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

// ---- helpers ----
function clampQty(n) {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}
function formatQty(item) {
  const unit = (item.unit || "").trim();
  return unit ? `${item.qty} ${unit}` : `${item.qty}`;
}
function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}
function normalizeName(s) {
  return (s || "").trim().replace(/\s+/g, " ");
}

// ---- events ----
addForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const name = normalizeName(nameInput.value);
  const qty = clampQty(Number(qtyInput.value));
  const unit = normalizeName(unitInput.value);

  if (!name) return;

  // If same name+unit exists, just add to qty
  const existing = items.find(
    (x) => x.name.toLowerCase() === name.toLowerCase() && (x.unit || "").toLowerCase() === unit.toLowerCase()
  );

  if (existing) {
    existing.qty = clampQty(existing.qty + qty);
  } else {
    items.unshift({
      id: uid(),
      name,
      qty,
      unit,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }

  saveItems();
  addForm.reset();
  nameInput.focus();
  render();
});

searchEl.addEventListener("input", render);
sortEl.addEventListener("change", render);

clearAllBtn.addEventListener("click", () => {
  if (items.length === 0) return;
  const ok = confirm("Clear all items? This cannot be undone.");
  if (!ok) return;
  items = [];
  saveItems();
  render();
});

// ---- render ----
function getFilteredSortedItems() {
  const q = (searchEl.value || "").trim().toLowerCase();
  let filtered = items;

  if (q) {
    filtered = items.filter((x) => {
      const hay = `${x.name} ${x.unit || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }

  const sort = sortEl.value;
  const copy = [...filtered];

  copy.sort((a, b) => {
    if (sort === "name-asc") return a.name.localeCompare(b.name);
    if (sort === "name-desc") return b.name.localeCompare(a.name);
    if (sort === "qty-desc") return (b.qty ?? 0) - (a.qty ?? 0);
    if (sort === "qty-asc") return (a.qty ?? 0) - (b.qty ?? 0);
    if (sort === "newest") return (b.createdAt ?? 0) - (a.createdAt ?? 0);
    if (sort === "oldest") return (a.createdAt ?? 0) - (b.createdAt ?? 0);
    return 0;
  });

  return copy;
}

function render() {
  const data = getFilteredSortedItems();

  countEl.textContent = `${items.length} item${items.length === 1 ? "" : "s"}`;
  emptyEl.style.display = items.length === 0 ? "block" : "none";

  listEl.innerHTML = "";

  data.forEach((item) => {
    const li = document.createElement("li");
    li.className = "item";

    const left = document.createElement("div");
    left.className = "meta";

    const name = document.createElement("div");
    name.className = "name";
    name.textContent = item.name;

    const details = document.createElement("div");
    details.className = "details";
    details.textContent = `Amount: ${formatQty(item)}`;

    left.appendChild(name);
    left.appendChild(details);

    const right = document.createElement("div");
    right.className = "controls";

    // qty controls
    const qtyBox = document.createElement("div");
    qtyBox.className = "qtyBox";

    const minusBtn = button("–", "btn small", () => updateQty(item.id, item.qty - 1));
    const qtyInput = document.createElement("input");
    qtyInput.className = "qty";
    qtyInput.type = "number";
    qtyInput.min = "0";
    qtyInput.step = "1";
    qtyInput.value = String(item.qty);

    qtyInput.addEventListener("change", () => {
      updateQty(item.id, clampQty(Number(qtyInput.value)));
    });

    const plusBtn = button("+", "btn small", () => updateQty(item.id, item.qty + 1));

    qtyBox.appendChild(minusBtn);
    qtyBox.appendChild(qtyInput);
    qtyBox.appendChild(plusBtn);

    const editBtn = button("Edit", "btn small", () => editItem(item.id));
    const delBtn = button("Remove", "btn small danger", () => removeItem(item.id));

    right.appendChild(qtyBox);
    right.appendChild(editBtn);
    right.appendChild(delBtn);

    li.appendChild(left);
    li.appendChild(right);
    listEl.appendChild(li);
  });
}

function button(text, className, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.textContent = text;
  b.addEventListener("click", onClick);
  return b;
}

// ---- actions ----
function updateQty(id, newQty) {
  const it = items.find((x) => x.id === id);
  if (!it) return;
  it.qty = clampQty(newQty);
  it.updatedAt = Date.now();
  saveItems();
  render();
}

function removeItem(id) {
  const it = items.find((x) => x.id === id);
  if (!it) return;

  const ok = confirm(`Remove "${it.name}"?`);
  if (!ok) return;

  items = items.filter((x) => x.id !== id);
  saveItems();
  render();
}

function editItem(id) {
  const it = items.find((x) => x.id === id);
  if (!it) return;

  const newName = normalizeName(prompt("Edit name:", it.name));
  if (newName === null) return; // cancelled
  if (!newName) return alert("Name cannot be empty.");

  const newUnit = normalizeName(prompt("Edit unit (optional):", it.unit || ""));
  if (newUnit === null) return;

  // Optional: merge if same name+unit already exists (excluding itself)
  const mergeTarget = items.find(
    (x) =>
      x.id !== it.id &&
      x.name.toLowerCase() === newName.toLowerCase() &&
      (x.unit || "").toLowerCase() === (newUnit || "").toLowerCase()
  );

  if (mergeTarget) {
    mergeTarget.qty = clampQty(mergeTarget.qty + it.qty);
    mergeTarget.updatedAt = Date.now();
    items = items.filter((x) => x.id !== it.id);
  } else {
    it.name = newName;
    it.unit = newUnit;
    it.updatedAt = Date.now();
  }

  saveItems();
  render();
}
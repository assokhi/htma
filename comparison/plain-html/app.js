const PRODUCTS = [
  { id: "p1", name: "Nova 5K Display", cat: "displays", price: 1199, rating: "4.9", accent: "#38BDF8", art: "display" },
  { id: "p2", name: "Pulse Studio Headphones", cat: "audio", price: 349, rating: "4.8", accent: "#818CF8", art: "audio" },
  { id: "p3", name: "KeyOne Mechanical Board", cat: "input", price: 219, rating: "4.9", accent: "#34D399", art: "keyboard" },
  { id: "p4", name: "Wave Condenser Mic", cat: "audio", price: 189, rating: "4.7", accent: "#F472B6", art: "mic" },
  { id: "p5", name: "Halo Desk Lamp Pro", cat: "lighting", price: 149, rating: "4.8", accent: "#FBBF24", art: "lamp" },
  { id: "p6", name: "Frame 4K Webcam", cat: "video", price: 279, rating: "4.6", accent: "#FB923C", art: "camera" },
];

const artSvg = (p) => {
  const g =
    p.art === "audio" ? `<path d="M120 140v-22a40 40 0 0 1 80 0v22" fill="none" stroke="${p.accent}" stroke-width="10" stroke-linecap="round"/><rect x="108" y="130" width="24" height="44" rx="10" fill="${p.accent}"/><rect x="188" y="130" width="24" height="44" rx="10" fill="${p.accent}"/>`
    : p.art === "keyboard" ? `<rect x="78" y="102" width="164" height="68" rx="12" fill="none" stroke="${p.accent}" stroke-width="6"/><rect x="96" y="118" width="18" height="12" rx="3" fill="${p.accent}"/><rect x="122" y="118" width="18" height="12" rx="3" fill="${p.accent}"/><rect x="148" y="118" width="44" height="12" rx="3" fill="${p.accent}"/><rect x="100" y="138" width="120" height="12" rx="3" fill="${p.accent}"/>`
    : p.art === "mic" ? `<rect x="140" y="74" width="40" height="68" rx="20" fill="${p.accent}"/><path d="M124 128a36 36 0 0 0 72 0M160 164v24M136 188h48" fill="none" stroke="${p.accent}" stroke-width="7" stroke-linecap="round"/>`
    : p.art === "lamp" ? `<path d="M122 108h76l-18-32h-40z" fill="${p.accent}"/><path d="M160 108v74M128 182h64" fill="none" stroke="${p.accent}" stroke-width="8" stroke-linecap="round"/>`
    : p.art === "camera" ? `<rect x="94" y="96" width="132" height="82" rx="14" fill="none" stroke="${p.accent}" stroke-width="7"/><circle cx="160" cy="137" r="24" fill="none" stroke="${p.accent}" stroke-width="7"/><circle cx="160" cy="137" r="10" fill="${p.accent}"/>`
    : `<rect x="86" y="78" width="148" height="92" rx="10" fill="none" stroke="${p.accent}" stroke-width="7"/><path d="M160 170v22M128 192h64" fill="none" stroke="${p.accent}" stroke-width="7" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="g_${p.id}" cx="50%" cy="46%" r="62%"><stop offset="0%" stop-color="${p.accent}" stop-opacity="0.28"/><stop offset="100%" stop-color="#0B1120"/></radialGradient></defs><rect width="320" height="220" fill="url(#g_${p.id})"/><circle cx="160" cy="128" r="76" fill="none" stroke="${p.accent}" stroke-opacity="0.18"/>${g}</svg>`;
};

let activeCat = "all";
let query = "";
const cart = [];

const grid = document.getElementById("productGrid");
const resultCount = document.getElementById("resultCount");
const cartCount = document.getElementById("cartCount");
const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");
const cartDrawer = document.getElementById("cartDrawer");
const backdrop = document.getElementById("backdrop");
const toast = document.getElementById("toast");

const showToast = (msg) => {
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1800);
};

const renderGrid = () => {
  const list = PRODUCTS.filter((p) => (activeCat === "all" || p.cat === activeCat) && p.name.toLowerCase().includes(query));
  resultCount.textContent = `${list.length} item${list.length === 1 ? "" : "s"}`;
  grid.innerHTML = list.map((p) => `
    <article class="card">
      <div class="card-art">${artSvg(p)}</div>
      <div class="card-body">
        <div class="card-meta"><span>${p.cat.toUpperCase()}</span><span>★ ${p.rating}</span></div>
        <h3>${p.name}</h3>
        <div class="card-foot">
          <span class="price">$${p.price}</span>
          <button class="add-btn" data-add="${p.id}" type="button">Add to cart</button>
        </div>
      </div>
    </article>`).join("");
};

const renderCart = () => {
  cartCount.textContent = String(cart.length);
  if (cart.length === 0) {
    cartItems.innerHTML = '<p class="muted">Your cart is empty.</p>';
    cartTotal.textContent = "$0";
    return;
  }
  cartItems.innerHTML = cart.map((item) => `<div class="cart-item"><span>${item.name}</span><strong>$${item.price}</strong></div>`).join("");
  cartTotal.textContent = "$" + cart.reduce((a, b) => a + b.price, 0).toLocaleString();
};

document.querySelectorAll(".chip").forEach((c) => {
  c.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
    c.classList.add("active");
    activeCat = c.dataset.cat;
    renderGrid();
  });
});

document.getElementById("searchInput").addEventListener("input", (e) => {
  query = e.target.value.trim().toLowerCase();
  renderGrid();
});

grid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-add]");
  if (!btn) return;
  const p = PRODUCTS.find((x) => x.id === btn.dataset.add);
  if (p) { cart.push(p); renderCart(); showToast(`Added ${p.name}`); }
});

document.getElementById("bundleBtn").addEventListener("click", () => {
  cart.push({ name: "Complete Desk Bundle", price: 1499 });
  renderCart();
  showToast("Added Complete Desk Bundle");
});

const setCart = (open) => {
  cartDrawer.classList.toggle("open", open);
  backdrop.classList.toggle("open", open);
};
document.getElementById("cartBtn").addEventListener("click", () => setCart(true));
document.getElementById("closeCart").addEventListener("click", () => setCart(false));
backdrop.addEventListener("click", () => setCart(false));
document.getElementById("checkoutBtn").addEventListener("click", () => { setCart(false); showToast("Demo checkout complete"); });
document.getElementById("nlForm").addEventListener("submit", (e) => { e.preventDefault(); e.target.reset(); showToast("Subscribed!"); });

renderGrid();
renderCart();

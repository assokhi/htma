// HTMA Universal Showroom Variant Catalog (62 Variants across 7 Slots, 10 WCAG-AA Presets, 8 Site Kinds)
// Inspired by Material Design 3, Apple HIG, Swiss Grid, Linear/Vercel, Brutalism, & Editorial Magazines.
// Zero external dependencies. Pure ESM.

export const SLOT_ORDER = ["navbar", "hero", "filters", "products", "promo", "newsletter", "footer"];

export const SLOT_LABELS = {
  navbar: "Navbar",
  hero: "Hero",
  filters: "Filters",
  products: "Items Grid",
  promo: "Feature Band",
  newsletter: "Newsletter",
  footer: "Footer",
};

export const SITE_KINDS = {
  store: {
    id: "store",
    label: "Store",
    itemsLabel: "Products",
    sectionTitle: "Featured Collection",
    itemAction: "Add to cart",
    searchPlaceholder: "Search products...",
    drawerTitle: "Your Cart",
    drawerCta: "Checkout",
    cartEnabled: true,
    showPrice: true,
    badgeLabel: "Cart",
  },
  portfolio: {
    id: "portfolio",
    label: "Portfolio",
    itemsLabel: "Projects",
    sectionTitle: "Selected Work",
    itemAction: "View case study",
    searchPlaceholder: "Search projects...",
    drawerTitle: "Case Study",
    drawerCta: "Request Similar Project",
    cartEnabled: false,
    showPrice: false,
    badgeLabel: "Saved",
  },
  saas: {
    id: "saas",
    label: "SaaS",
    itemsLabel: "Plans",
    sectionTitle: "Platform & Pricing",
    itemAction: "Choose plan",
    searchPlaceholder: "Search modules...",
    drawerTitle: "Plan Summary",
    drawerCta: "Start Free Trial",
    cartEnabled: false,
    showPrice: true,
    badgeLabel: "Selected",
  },
  agency: {
    id: "agency",
    label: "Agency",
    itemsLabel: "Work",
    sectionTitle: "Capabilities & Cases",
    itemAction: "Inspect case",
    searchPlaceholder: "Search work...",
    drawerTitle: "Project Brief",
    drawerCta: "Book Discovery Call",
    cartEnabled: false,
    showPrice: false,
    badgeLabel: "Brief",
  },
  restaurant: {
    id: "restaurant",
    label: "Restaurant",
    itemsLabel: "Menu",
    sectionTitle: "Seasonal Menu",
    itemAction: "Add to table",
    searchPlaceholder: "Search dishes...",
    drawerTitle: "Your Table Order",
    drawerCta: "Reserve & Send Order",
    cartEnabled: true,
    showPrice: true,
    badgeLabel: "Order",
  },
  blog: {
    id: "blog",
    label: "Journal",
    itemsLabel: "Articles",
    sectionTitle: "Latest Essays",
    itemAction: "Read essay",
    searchPlaceholder: "Search articles...",
    drawerTitle: "Reading View",
    drawerCta: "Bookmark Essay",
    cartEnabled: false,
    showPrice: false,
    badgeLabel: "List",
  },
  event: {
    id: "event",
    label: "Event",
    itemsLabel: "Passes",
    sectionTitle: "Schedule & Passes",
    itemAction: "Select pass",
    searchPlaceholder: "Search sessions...",
    drawerTitle: "Registration",
    drawerCta: "Reserve Seat",
    cartEnabled: true,
    showPrice: true,
    badgeLabel: "Seats",
  },
  docs: {
    id: "docs",
    label: "Docs",
    itemsLabel: "Guides",
    sectionTitle: "Components & Guides",
    itemAction: "Open guide",
    searchPlaceholder: "Search docs...",
    drawerTitle: "Quick Reference",
    drawerCta: "Copy Import Snippet",
    cartEnabled: false,
    showPrice: false,
    badgeLabel: "Notes",
  },
};

export const SLOT_CONTRACTS = {
  navbar: {
    reads: ["brand", "nav[]", "search", "actionCount", "announce"],
    emits: ["toggleNav", "openDrawer", "search"],
    guarantees: ["<header> + <nav>", "44px coarse touch", "mobile drawer parity"],
  },
  hero: {
    reads: ["eyebrow", "title", "desc", "cta", "secondary", "items[]"],
    emits: ["navigateItems", "navigateFeature"],
    guarantees: ["single <h1>", "prose <= 60ch", "balanced M/T/D frame"],
  },
  filters: {
    reads: ["filters[]", "activeFilter", "counts"],
    emits: ["selectFilter"],
    guarantees: ["44px coarse chips", "keyboard focusable", "wrap-safe"],
  },
  products: {
    reads: ["items[]", "kind", "currency", "cols"],
    emits: ["selectItem"],
    guarantees: ["orphan-free grid", "tabular numerals", "touch-safe CTA"],
  },
  promo: {
    reads: ["promo", "currency", "theme"],
    emits: ["primaryAction"],
    guarantees: ["responsive stack", "WCAG AA contrast", "44px CTA"],
  },
  newsletter: {
    reads: ["newsletter"],
    emits: ["subscribe"],
    guarantees: ["labeled email input", "reflow-safe mobile form"],
  },
  footer: {
    reads: ["brand", "footer[]", "copy", "rawLines"],
    emits: [],
    guarantees: ["<footer> landmark", "safe-area bottom pad", "44px coarse links"],
  },
};

export const VARIANT_CATALOG = {
  navbar: [
    {
      id: "classic",
      name: "Classic Bar",
      tagline: "Sticky glass header with brand left, centered nav, search & action right.",
      bestFor: "All-purpose sites & stores",
      wire: `<rect x="2" y="8" width="92" height="16" rx="3" fill="currentColor" opacity=".12"/><rect x="7" y="13" width="16" height="6" rx="2" fill="var(--ac)"/><rect x="33" y="14" width="30" height="4" rx="2" fill="currentColor" opacity=".55"/><rect x="71" y="12" width="11" height="8" rx="2" fill="currentColor" opacity=".28"/><circle cx="87" cy="16" r="4" fill="currentColor" opacity=".5"/>`,
    },
    {
      id: "centered",
      name: "Centered Split",
      tagline: "Nav links left, centered signature wordmark, compact search & action right.",
      bestFor: "Boutique, restaurant & portfolio",
      wire: `<rect x="2" y="8" width="92" height="16" rx="3" fill="currentColor" opacity=".12"/><rect x="7" y="14" width="22" height="4" rx="2" fill="currentColor" opacity=".5"/><rect x="38" y="12" width="20" height="8" rx="2" fill="var(--ac)"/><rect x="69" y="12" width="13" height="8" rx="2" fill="currentColor" opacity=".28"/><circle cx="87" cy="16" r="4" fill="currentColor" opacity=".5"/>`,
    },
    {
      id: "floating-pill",
      name: "Floating Pill",
      tagline: "Detached frosted capsule hovering cleanly over content with soft shadow.",
      bestFor: "SaaS, AI & modern creator sites",
      wire: `<rect x="6" y="7" width="84" height="18" rx="9" fill="currentColor" opacity=".16" stroke="currentColor" stroke-opacity=".35"/><rect x="13" y="13" width="16" height="6" rx="3" fill="var(--ac)"/><rect x="35" y="14" width="26" height="4" rx="2" fill="currentColor" opacity=".55"/><rect x="69" y="12" width="14" height="8" rx="4" fill="currentColor" opacity=".35"/>`,
    },
    {
      id: "two-tier",
      name: "Two-Tier Studio",
      tagline: "Upper utility bar with wide search, lower dedicated navigation rail.",
      bestFor: "Catalogs, marketplaces & docs",
      wire: `<rect x="2" y="5" width="92" height="12" rx="2" fill="currentColor" opacity=".14"/><rect x="7" y="8" width="16" height="6" rx="2" fill="var(--ac)"/><rect x="28" y="7.5" width="46" height="7" rx="3" fill="currentColor" opacity=".25"/><circle cx="85" cy="11" r="4" fill="currentColor" opacity=".48"/><rect x="2" y="19" width="92" height="9" rx="2" fill="currentColor" opacity=".08"/><rect x="7" y="22" width="46" height="3" rx="1.5" fill="currentColor" opacity=".5"/>`,
    },
    {
      id: "editorial",
      name: "Editorial Minimal",
      tagline: "Crisp hairline rule, bold uppercase wordmark, wide-tracked nav links.",
      bestFor: "Studios, lookbooks & blogs",
      wire: `<line x1="2" y1="25" x2="94" y2="25" stroke="currentColor" stroke-opacity=".55"/><rect x="4" y="9" width="24" height="10" rx="1" fill="var(--ac)"/><rect x="42" y="13" width="31" height="3" rx="1" fill="currentColor" opacity=".6"/><rect x="78" y="12" width="14" height="5" rx="1" fill="currentColor" opacity=".35"/>`,
    },
    {
      id: "sidebar-rail",
      name: "Sidebar Rail",
      tagline: "Material / Linear docked left rail on desktop; collapses to top bar on mobile.",
      bestFor: "Docs, portfolios & web apps",
      wire: `<rect x="2" y="2" width="22" height="28" rx="2" fill="currentColor" opacity=".18" stroke="currentColor" stroke-opacity=".35"/><rect x="5" y="6" width="12" height="4" rx="1" fill="var(--ac)"/><rect x="5" y="13" width="15" height="2.5" rx="1" fill="currentColor" opacity=".5"/><rect x="5" y="18" width="13" height="2.5" rx="1" fill="currentColor" opacity=".35"/><rect x="28" y="3" width="66" height="26" rx="2" fill="currentColor" opacity=".06"/>`,
    },
    {
      id: "brutalist-bar",
      name: "Brutalist Stamp",
      tagline: "Thick ink border, sharp corners, mono nav links & bold action block.",
      bestFor: "Magazines, indie studios & events",
      wire: `<rect x="3" y="7" width="90" height="17" fill="currentColor" opacity=".1" stroke="currentColor" stroke-width="1.8"/><rect x="8" y="12" width="18" height="7" fill="var(--ac)"/><rect x="34" y="14" width="28" height="3" fill="currentColor" opacity=".75"/><rect x="70" y="7" width="23" height="17" fill="var(--ac)" opacity=".8"/>`,
    },
    {
      id: "glass-aurora",
      name: "Aurora Glass",
      tagline: "Gradient-tinted translucent bar with soft accent bottom rim.",
      bestFor: "AI products, launches & creative tech",
      wire: `<rect x="2" y="7" width="92" height="17" rx="4" fill="var(--ac)" opacity=".18"/><line x1="2" y1="24" x2="94" y2="24" stroke="var(--ac)" stroke-opacity=".85" stroke-width="1.4"/><rect x="8" y="12" width="16" height="6" rx="3" fill="var(--ac)"/><rect x="34" y="13.5" width="28" height="3.5" rx="1.5" fill="currentColor" opacity=".6"/><rect x="71" y="11" width="17" height="8" rx="4" fill="currentColor" opacity=".3"/>`,
    },
    {
      id: "split-cta",
      name: "Action Split",
      tagline: "Brand + inline links anchored left, bold primary pill CTA right.",
      bestFor: "SaaS, agencies & events",
      wire: `<rect x="2" y="8" width="92" height="16" rx="3" fill="currentColor" opacity=".1"/><rect x="7" y="13" width="14" height="6" rx="2" fill="var(--ac)"/><rect x="25" y="14" width="32" height="3.5" rx="1.5" fill="currentColor" opacity=".5"/><rect x="68" y="11" width="22" height="10" rx="5" fill="var(--ac)"/>`,
    },
    {
      id: "command-bar",
      name: "Command Bar",
      tagline: "Centered ⌘K search trigger with ultra-clean utility links & compact icon.",
      bestFor: "Developer docs, tools & libraries",
      wire: `<rect x="2" y="8" width="92" height="16" rx="3" fill="currentColor" opacity=".12"/><rect x="7" y="13" width="12" height="6" rx="2" fill="var(--ac)"/><rect x="26" y="11" width="44" height="10" rx="3" fill="currentColor" opacity=".2" stroke="currentColor" stroke-opacity=".4"/><rect x="76" y="13" width="12" height="6" rx="2" fill="currentColor" opacity=".45"/>`,
    },
  ],

  hero: [
    {
      id: "split-showcase",
      name: "Split Showcase",
      tagline: "Balanced 2-column framed card with copy left and showcase visual right.",
      bestFor: "Stores, SaaS & product launches",
      wire: `<rect x="2" y="3" width="92" height="26" rx="4" fill="currentColor" opacity=".09" stroke="currentColor" stroke-opacity=".22"/><rect x="8" y="8" width="16" height="3" rx="1" fill="var(--ac)"/><rect x="8" y="13" width="36" height="5" rx="1.5" fill="currentColor" opacity=".72"/><rect x="8" y="20" width="28" height="2.5" rx="1" fill="currentColor" opacity=".32"/><rect x="8" y="24" width="16" height="3.5" rx="1.5" fill="var(--ac)"/><rect x="52" y="7" width="36" height="18" rx="3" fill="var(--ac)" opacity=".32"/>`,
    },
    {
      id: "centered-spotlight",
      name: "Centered Spotlight",
      tagline: "Centered editorial headline over radial glow with panoramic frame below.",
      bestFor: "Flagship launches & restaurants",
      wire: `<rect x="2" y="3" width="92" height="26" rx="4" fill="currentColor" opacity=".06"/><rect x="38" y="5" width="20" height="2.5" rx="1" fill="var(--ac)"/><rect x="20" y="9" width="56" height="4.5" rx="1.5" fill="currentColor" opacity=".75"/><rect x="34" y="15" width="13" height="3.5" rx="1.5" fill="var(--ac)"/><rect x="49" y="15" width="13" height="3.5" rx="1.5" fill="currentColor" opacity=".3"/><rect x="14" y="20" width="68" height="8" rx="2.5" fill="var(--ac)" opacity=".28"/>`,
    },
    {
      id: "bento-mosaic",
      name: "Bento Mosaic",
      tagline: "Headline card paired with a live 2×2 bento grid of featured items.",
      bestFor: "SaaS suites & product ecosystems",
      wire: `<rect x="2" y="3" width="46" height="26" rx="4" fill="currentColor" opacity=".11"/><rect x="7" y="8" width="14" height="3" rx="1" fill="var(--ac)"/><rect x="7" y="13" width="34" height="5" rx="1.5" fill="currentColor" opacity=".72"/><rect x="7" y="21" width="16" height="4" rx="1.5" fill="var(--ac)"/><rect x="51" y="3" width="20" height="12" rx="3" fill="var(--ac)" opacity=".38"/><rect x="74" y="3" width="20" height="12" rx="3" fill="currentColor" opacity=".16"/><rect x="51" y="17" width="20" height="12" rx="3" fill="currentColor" opacity=".16"/><rect x="74" y="17" width="20" height="12" rx="3" fill="var(--ac)" opacity=".22"/>`,
    },
    {
      id: "editorial-full",
      name: "Editorial Full",
      tagline: "Borderless oversized display headline, hairline rule & asymmetric brief.",
      bestFor: "Portfolios, agencies & architects",
      wire: `<rect x="2" y="4" width="18" height="2.5" rx="1" fill="var(--ac)"/><rect x="2" y="9" width="76" height="6" rx="1.5" fill="currentColor" opacity=".78"/><line x1="2" y1="18" x2="94" y2="18" stroke="currentColor" stroke-opacity=".35"/><rect x="2" y="21" width="44" height="3" rx="1" fill="currentColor" opacity=".36"/><rect x="56" y="21" width="18" height="5" rx="1.5" fill="var(--ac)"/><rect x="76" y="21" width="18" height="5" rx="1.5" fill="currentColor" opacity=".28"/>`,
    },
    {
      id: "banner-overlay",
      name: "Overlay Canvas",
      tagline: "Full-frame artwork canvas with crisp scrim copy and bottom stat rail.",
      bestFor: "Campaigns, events & hospitality",
      wire: `<rect x="2" y="3" width="92" height="26" rx="4" fill="var(--ac)" opacity=".24" stroke="var(--ac)" stroke-opacity=".45"/><rect x="8" y="11" width="40" height="5" rx="1.5" fill="currentColor" opacity=".88"/><rect x="8" y="18" width="28" height="2.5" rx="1" fill="currentColor" opacity=".5"/><rect x="8" y="22" width="16" height="4" rx="1.5" fill="var(--ac)"/><rect x="72" y="21" width="16" height="5" rx="1.5" fill="currentColor" opacity=".24"/>`,
    },
    {
      id: "swiss-asymmetric",
      name: "Swiss Asymmetric",
      tagline: "Index marker `01`, architectural hairline grid & crisp offset column.",
      bestFor: "Portfolios, resumes & Swiss studios",
      wire: `<line x1="2" y1="3" x2="94" y2="3" stroke="currentColor" stroke-opacity=".55"/><line x1="28" y1="3" x2="28" y2="29" stroke="currentColor" stroke-opacity=".28"/><rect x="4" y="7" width="12" height="10" fill="var(--ac)" opacity=".75"/><rect x="34" y="7" width="52" height="6" fill="currentColor" opacity=".78"/><rect x="34" y="16" width="38" height="3" fill="currentColor" opacity=".35"/><rect x="34" y="22" width="18" height="4" fill="var(--ac)"/>`,
    },
    {
      id: "material-tonal",
      name: "Material Tonal",
      tagline: "Material Design 3 soft tonal container, pill badges & clean stat row.",
      bestFor: "Docs, apps, SaaS & education",
      wire: `<rect x="2" y="3" width="92" height="26" rx="9" fill="var(--ac)" opacity=".15"/><rect x="8" y="7" width="20" height="4" rx="2" fill="var(--ac)" opacity=".7"/><rect x="8" y="13" width="46" height="5" rx="2" fill="currentColor" opacity=".78"/><rect x="8" y="21" width="18" height="4.5" rx="2.2" fill="var(--ac)"/><rect x="64" y="7" width="24" height="18" rx="6" fill="currentColor" opacity=".16"/>`,
    },
    {
      id: "terminal-launch",
      name: "Terminal Launch",
      tagline: "Developer hero with crisp CLI preview window alongside headline & CTAs.",
      bestFor: "Dev tools, APIs & open-source docs",
      wire: `<rect x="2" y="3" width="92" height="26" rx="4" fill="currentColor" opacity=".06"/><rect x="6" y="7" width="34" height="5" rx="1" fill="currentColor" opacity=".78"/><rect x="6" y="15" width="26" height="3" rx="1" fill="currentColor" opacity=".35"/><rect x="6" y="21" width="15" height="4" rx="1.5" fill="var(--ac)"/><rect x="46" y="5" width="44" height="22" rx="3" fill="#000" opacity=".45" stroke="currentColor" stroke-opacity=".35"/><rect x="51" y="11" width="26" height="2.5" rx="1" fill="var(--ac)"/><rect x="51" y="16" width="32" height="2" rx="1" fill="currentColor" opacity=".45"/>`,
    },
    {
      id: "magazine-cover",
      name: "Magazine Cover",
      tagline: "Giant masthead banner, issue strip & asymmetric split lead story.",
      bestFor: "Blogs, journals & cultural sites",
      wire: `<rect x="4" y="3" width="88" height="8" rx="1" fill="currentColor" opacity=".82"/><line x1="2" y1="13" x2="94" y2="13" stroke="currentColor" stroke-opacity=".4"/><rect x="2" y="16" width="52" height="13" rx="1.5" fill="var(--ac)" opacity=".3"/><rect x="58" y="16" width="36" height="4" rx="1" fill="currentColor" opacity=".68"/><rect x="58" y="22" width="26" height="3" rx="1" fill="currentColor" opacity=".34"/>`,
    },
    {
      id: "duotone-poster",
      name: "Duotone Poster",
      tagline: "High-impact full-accent color block hero with bold inverted action button.",
      bestFor: "Conferences, launches & bold brands",
      wire: `<rect x="2" y="3" width="92" height="26" rx="5" fill="var(--ac)"/><rect x="8" y="8" width="58" height="6.5" rx="1.5" fill="#000" opacity=".5"/><rect x="8" y="17" width="36" height="3" rx="1" fill="#000" opacity=".3"/><rect x="8" y="22" width="20" height="4.5" rx="2" fill="#fff" opacity=".9"/>`,
    },
  ],

  filters: [
    {
      id: "pill-bar",
      name: "Pill Bar",
      tagline: "Wrapping rounded capsules with crisp active accent fill.",
      bestFor: "Stores & tag exploration",
      wire: `<rect x="2" y="10" width="18" height="12" rx="6" fill="var(--ac)"/><rect x="23" y="10" width="16" height="12" rx="6" fill="currentColor" opacity=".18"/><rect x="42" y="10" width="16" height="12" rx="6" fill="currentColor" opacity=".18"/><rect x="61" y="10" width="18" height="12" rx="6" fill="currentColor" opacity=".18"/>`,
    },
    {
      id: "segmented-tabs",
      name: "Segmented Track",
      tagline: "Unified bordered track housing an elevated active pill indicator.",
      bestFor: "SaaS & focused dashboards",
      wire: `<rect x="2" y="8" width="84" height="16" rx="5" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".28"/><rect x="5" y="11" width="18" height="10" rx="3" fill="var(--ac)"/><rect x="26" y="13" width="15" height="6" rx="2" fill="currentColor" opacity=".4"/><rect x="45" y="13" width="15" height="6" rx="2" fill="currentColor" opacity=".4"/><rect x="64" y="13" width="17" height="6" rx="2" fill="currentColor" opacity=".4"/>`,
    },
    {
      id: "underline-rail",
      name: "Underline Rail",
      tagline: "Clean borderless tab strip with bold active underline rule.",
      bestFor: "Editorial & minimalist UIs",
      wire: `<line x1="2" y1="22" x2="94" y2="22" stroke="currentColor" stroke-opacity=".28"/><line x1="2" y1="22" x2="20" y2="22" stroke="var(--ac)" stroke-width="2.5"/><rect x="2" y="12" width="18" height="4" rx="1" fill="currentColor" opacity=".8"/><rect x="26" y="12" width="16" height="4" rx="1" fill="currentColor" opacity=".38"/><rect x="48" y="12" width="16" height="4" rx="1" fill="currentColor" opacity=".38"/><rect x="70" y="12" width="16" height="4" rx="1" fill="currentColor" opacity=".38"/>`,
    },
    {
      id: "count-tags",
      name: "Count Badges",
      tagline: "Structured filter tiles pairing each category label with its live count.",
      bestFor: "Catalogs, docs & restaurants",
      wire: `<rect x="2" y="9" width="22" height="14" rx="3" fill="var(--ac)" opacity=".88"/><rect x="27" y="9" width="21" height="14" rx="3" fill="currentColor" opacity=".14" stroke="currentColor" stroke-opacity=".3"/><rect x="51" y="9" width="21" height="14" rx="3" fill="currentColor" opacity=".14" stroke="currentColor" stroke-opacity=".3"/><circle cx="20" cy="16" r="2.5" fill="#000" opacity=".35"/><circle cx="44" cy="16" r="2.5" fill="var(--ac)" opacity=".75"/>`,
    },
    {
      id: "material-chips",
      name: "Material Chips",
      tagline: "Material Design 3 tonal filter chips with active checkmark indicator.",
      bestFor: "Apps, docs & clean light UIs",
      wire: `<rect x="2" y="9" width="22" height="14" rx="4" fill="var(--ac)" opacity=".28" stroke="var(--ac)"/><path d="M7 16l2 2 4-4" stroke="var(--ac)" stroke-width="1.5"/><rect x="28" y="9" width="20" height="14" rx="4" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".3"/><rect x="52" y="9" width="20" height="14" rx="4" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".3"/>`,
    },
    {
      id: "ghost-index",
      name: "Index Tabs",
      tagline: "Architectural mono filter labels prefixed with hairline index numbers.",
      bestFor: "Portfolios, agencies & galleries",
      wire: `<rect x="2" y="13" width="4" height="4" fill="var(--ac)"/><rect x="8" y="13" width="14" height="4" fill="currentColor" opacity=".82"/><rect x="28" y="13" width="16" height="4" fill="currentColor" opacity=".32"/><rect x="50" y="13" width="16" height="4" fill="currentColor" opacity=".32"/><rect x="72" y="13" width="16" height="4" fill="currentColor" opacity=".32"/>`,
    },
    {
      id: "solid-blocks",
      name: "Brutalist Blocks",
      tagline: "Hard-edged square filter blocks with bold borders and offset fill.",
      bestFor: "Magazines, indie brands & events",
      wire: `<rect x="2" y="9" width="20" height="14" fill="var(--ac)" stroke="currentColor" stroke-width="1.4"/><rect x="26" y="9" width="20" height="14" fill="currentColor" opacity=".08" stroke="currentColor" stroke-width="1.4"/><rect x="50" y="9" width="20" height="14" fill="currentColor" opacity=".08" stroke="currentColor" stroke-width="1.4"/>`,
    },
    {
      id: "rail-scroll",
      name: "Compact Rail",
      tagline: "Single-line horizontal pill strip that glides smoothly on small screens.",
      bestFor: "Mobile-first apps & blogs",
      wire: `<rect x="2" y="10" width="17" height="12" rx="6" fill="var(--ac)"/><rect x="22" y="10" width="18" height="12" rx="6" fill="currentColor" opacity=".18"/><rect x="43" y="10" width="18" height="12" rx="6" fill="currentColor" opacity=".18"/><rect x="64" y="10" width="18" height="12" rx="6" fill="currentColor" opacity=".18"/><rect x="85" y="10" width="9" height="12" rx="4" fill="currentColor" opacity=".12"/>`,
    },
  ],

  products: [
    {
      id: "balanced-grid",
      name: "Balanced Grid",
      tagline: "Orphan-free card grid with framed artwork, meta, title, value & action.",
      bestFor: "Stores, SaaS & portfolios",
      wire: `<rect x="2" y="3" width="28" height="26" rx="3" fill="currentColor" opacity=".13"/><rect x="34" y="3" width="28" height="26" rx="3" fill="currentColor" opacity=".13"/><rect x="66" y="3" width="28" height="26" rx="3" fill="currentColor" opacity=".13"/><rect x="2" y="3" width="28" height="13" rx="3" fill="var(--ac)" opacity=".32"/><rect x="34" y="3" width="28" height="13" rx="3" fill="var(--ac)" opacity=".22"/><rect x="66" y="3" width="28" height="13" rx="3" fill="var(--ac)" opacity=".38"/>`,
    },
    {
      id: "editorial-rows",
      name: "Editorial Rows",
      tagline: "Full-width horizontal rows: thumbnail left, copy center, action right.",
      bestFor: "Menus, essays & audio gear",
      wire: `<rect x="2" y="3" width="92" height="11" rx="2.5" fill="currentColor" opacity=".11"/><rect x="4" y="5" width="16" height="7" rx="1.5" fill="var(--ac)" opacity=".45"/><rect x="24" y="7" width="32" height="3" rx="1" fill="currentColor" opacity=".6"/><rect x="74" y="5.5" width="16" height="6" rx="2" fill="var(--ac)"/><rect x="2" y="17" width="92" height="11" rx="2.5" fill="currentColor" opacity=".11"/><rect x="4" y="19" width="16" height="7" rx="1.5" fill="var(--ac)" opacity=".3"/><rect x="24" y="21" width="36" height="3" rx="1" fill="currentColor" opacity=".6"/><rect x="74" y="19.5" width="16" height="6" rx="2" fill="currentColor" opacity=".32"/>`,
    },
    {
      id: "gallery-minimal",
      name: "Gallery Frame",
      tagline: "Borderless art-first lookbook tiles with centered typography.",
      bestFor: "Design objects & photography",
      wire: `<rect x="2" y="3" width="28" height="17" rx="2" fill="var(--ac)" opacity=".3"/><rect x="34" y="3" width="28" height="17" rx="2" fill="var(--ac)" opacity=".2"/><rect x="66" y="3" width="28" height="17" rx="2" fill="var(--ac)" opacity=".34"/><rect x="7" y="23" width="18" height="2.5" rx="1" fill="currentColor" opacity=".65"/><rect x="39" y="23" width="18" height="2.5" rx="1" fill="currentColor" opacity=".65"/><rect x="71" y="23" width="18" height="2.5" rx="1" fill="currentColor" opacity=".65"/>`,
    },
    {
      id: "spotlight-lead",
      name: "Lead Spotlight",
      tagline: "First item spans wide as a featured split hero above the grid.",
      bestFor: "Flagship launches & case studies",
      wire: `<rect x="2" y="2" width="92" height="14" rx="3" fill="var(--ac)" opacity=".25" stroke="var(--ac)" stroke-opacity=".45"/><rect x="5" y="4" width="32" height="10" rx="2" fill="var(--ac)" opacity=".45"/><rect x="42" y="6" width="30" height="3.5" rx="1" fill="currentColor" opacity=".75"/><rect x="2" y="19" width="28" height="10" rx="2.5" fill="currentColor" opacity=".15"/><rect x="34" y="19" width="28" height="10" rx="2.5" fill="currentColor" opacity=".15"/><rect x="66" y="19" width="28" height="10" rx="2.5" fill="currentColor" opacity=".15"/>`,
    },
    {
      id: "compact-matrix",
      name: "Spec Matrix",
      tagline: "Dense 2-column hairline matrix with compact side thumbnails.",
      bestFor: "Dev tools, docs & hardware specs",
      wire: `<rect x="2" y="3" width="44" height="11" rx="2" fill="currentColor" opacity=".12" stroke="currentColor" stroke-opacity=".28"/><rect x="50" y="3" width="44" height="11" rx="2" fill="currentColor" opacity=".12" stroke="currentColor" stroke-opacity=".28"/><rect x="2" y="17" width="44" height="11" rx="2" fill="currentColor" opacity=".12" stroke="currentColor" stroke-opacity=".28"/><rect x="50" y="17" width="44" height="11" rx="2" fill="currentColor" opacity=".12" stroke="currentColor" stroke-opacity=".28"/><rect x="4" y="5" width="12" height="7" rx="1.5" fill="var(--ac)" opacity=".5"/><rect x="52" y="5" width="12" height="7" rx="1.5" fill="var(--ac)" opacity=".4"/>`,
    },
    {
      id: "masonry-stagger",
      name: "Staggered Editorial",
      tagline: "Rhythmic tall-and-wide lookbook grid inspired by agency portfolios.",
      bestFor: "Portfolios, agencies & art direction",
      wire: `<rect x="2" y="2" width="54" height="13" rx="2.5" fill="var(--ac)" opacity=".32"/><rect x="60" y="2" width="34" height="13" rx="2.5" fill="currentColor" opacity=".18"/><rect x="2" y="18" width="34" height="12" rx="2.5" fill="currentColor" opacity=".18"/><rect x="40" y="18" width="54" height="12" rx="2.5" fill="var(--ac)" opacity=".24"/>`,
    },
    {
      id: "material-elevated",
      name: "Material Tonal",
      tagline: "Material Design 3 soft-rounded tonal cards with clean pill actions.",
      bestFor: "Apps, docs & consumer web",
      wire: `<rect x="2" y="3" width="28" height="26" rx="7" fill="var(--ac)" opacity=".14"/><rect x="34" y="3" width="28" height="26" rx="7" fill="var(--ac)" opacity=".14"/><rect x="66" y="3" width="28" height="26" rx="7" fill="var(--ac)" opacity=".14"/><rect x="6" y="21" width="14" height="4" rx="2" fill="var(--ac)"/><rect x="38" y="21" width="14" height="4" rx="2" fill="var(--ac)"/><rect x="70" y="21" width="14" height="4" rx="2" fill="var(--ac)"/>`,
    },
    {
      id: "timeline-index",
      name: "Numbered Index",
      tagline: "Clean hairline rows prefixed with bold index numerals (`01`, `02`, `03`).",
      bestFor: "Portfolios, blogs, menus & resumes",
      wire: `<line x1="2" y1="11" x2="94" y2="11" stroke="currentColor" stroke-opacity=".25"/><line x1="2" y1="21" x2="94" y2="21" stroke="currentColor" stroke-opacity=".25"/><rect x="3" y="4" width="8" height="4" fill="var(--ac)"/><rect x="16" y="4.5" width="46" height="3" fill="currentColor" opacity=".72"/><rect x="3" y="14" width="8" height="4" fill="var(--ac)"/><rect x="16" y="14.5" width="40" height="3" fill="currentColor" opacity=".72"/><rect x="3" y="24" width="8" height="4" fill="var(--ac)"/><rect x="16" y="24.5" width="52" height="3" fill="currentColor" opacity=".72"/>`,
    },
    {
      id: "pricing-columns",
      name: "Tier Columns",
      tagline: "Vertical comparison cards with hero numeral & full-width bottom button.",
      bestFor: "SaaS pricing & event passes",
      wire: `<rect x="2" y="3" width="28" height="26" rx="3" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".25"/><rect x="34" y="2" width="28" height="28" rx="3" fill="var(--ac)" opacity=".18" stroke="var(--ac)"/><rect x="66" y="3" width="28" height="26" rx="3" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".25"/><rect x="6" y="22" width="20" height="4" rx="2" fill="currentColor" opacity=".35"/><rect x="38" y="22" width="20" height="4" rx="2" fill="var(--ac)"/><rect x="70" y="22" width="20" height="4" rx="2" fill="currentColor" opacity=".35"/>`,
    },
    {
      id: "poster-overlay",
      name: "Overlay Lookbook",
      tagline: "Immersive art-filled cards with bottom scrim titles & action pill.",
      bestFor: "Photography, agencies & travel",
      wire: `<rect x="2" y="3" width="28" height="26" rx="4" fill="var(--ac)" opacity=".32"/><rect x="34" y="3" width="28" height="26" rx="4" fill="var(--ac)" opacity=".22"/><rect x="66" y="3" width="28" height="26" rx="4" fill="var(--ac)" opacity=".38"/><rect x="5" y="21" width="18" height="3.5" rx="1" fill="#fff" opacity=".88"/><rect x="37" y="21" width="18" height="3.5" rx="1" fill="#fff" opacity=".88"/><rect x="69" y="21" width="18" height="3.5" rx="1" fill="#fff" opacity=".88"/>`,
    },
  ],

  promo: [
    {
      id: "split-card",
      name: "Split Card",
      tagline: "50/50 visual showcase left and feature highlight copy right.",
      bestFor: "Bundles, spotlights & case intros",
      wire: `<rect x="2" y="4" width="92" height="24" rx="4" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".24"/><rect x="2" y="4" width="45" height="24" rx="4" fill="var(--ac)" opacity=".28"/><rect x="54" y="10" width="28" height="4" rx="1" fill="currentColor" opacity=".72"/><rect x="54" y="18" width="22" height="5" rx="1.5" fill="var(--ac)"/>`,
    },
    {
      id: "reversed-card",
      name: "Flipped Split",
      tagline: "Copy left with soft accent tint and showcase visual right.",
      bestFor: "Editorial story cadence",
      wire: `<rect x="2" y="4" width="92" height="24" rx="4" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".24"/><rect x="49" y="4" width="45" height="24" rx="4" fill="var(--ac)" opacity=".28"/><rect x="10" y="10" width="30" height="4" rx="1" fill="currentColor" opacity=".72"/><rect x="10" y="18" width="22" height="5" rx="1.5" fill="var(--ac)"/>`,
    },
    {
      id: "full-banner",
      name: "Accent Banner",
      tagline: "Full-width high-contrast accent strip with inverted right CTA.",
      bestFor: "Urgent drops, CTAs & bookings",
      wire: `<rect x="2" y="6" width="92" height="20" rx="4" fill="var(--ac)"/><rect x="9" y="11" width="42" height="4.5" rx="1" fill="#000" opacity=".45"/><rect x="9" y="18" width="28" height="2.5" rx="1" fill="#000" opacity=".28"/><rect x="67" y="12" width="20" height="8" rx="4" fill="#fff" opacity=".82"/>`,
    },
    {
      id: "ticket-cutout",
      name: "Studio Ticket",
      tagline: "Perforated offer stub with oversized value callout on the right.",
      bestFor: "Passes, deals & memberships",
      wire: `<rect x="2" y="5" width="92" height="22" rx="4" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".35"/><line x1="65" y1="5" x2="65" y2="27" stroke="currentColor" stroke-dasharray="2.5 2.5" stroke-opacity=".45"/><rect x="9" y="10" width="42" height="4.5" rx="1" fill="currentColor" opacity=".72"/><rect x="9" y="17" width="28" height="3" rx="1" fill="currentColor" opacity=".32"/><rect x="71" y="9" width="17" height="6" rx="1" fill="var(--ac)"/><rect x="71" y="17" width="17" height="5" rx="2" fill="currentColor" opacity=".3"/>`,
    },
    {
      id: "metric-strip",
      name: "Metrics Band",
      tagline: "High-trust 3-stat architectural band paired with headline & CTA.",
      bestFor: "Agencies, SaaS & portfolios",
      wire: `<rect x="2" y="5" width="92" height="22" rx="3" fill="currentColor" opacity=".08" stroke="currentColor" stroke-opacity=".22"/><rect x="8" y="10" width="16" height="7" rx="1" fill="var(--ac)"/><rect x="34" y="10" width="16" height="7" rx="1" fill="currentColor" opacity=".6"/><rect x="58" y="10" width="14" height="7" rx="1" fill="currentColor" opacity=".6"/><rect x="76" y="12" width="14" height="8" rx="2" fill="var(--ac)"/>`,
    },
    {
      id: "quote-feature",
      name: "Pull Quote",
      tagline: "Oversized editorial statement framed by an accent quote rule.",
      bestFor: "Blogs, studios & client proof",
      wire: `<line x1="6" y1="6" x2="6" y2="26" stroke="var(--ac)" stroke-width="2.5"/><rect x="14" y="8" width="60" height="5" rx="1" fill="currentColor" opacity=".78"/><rect x="14" y="16" width="44" height="3.5" rx="1" fill="currentColor" opacity=".42"/><rect x="14" y="22" width="22" height="4" rx="1.5" fill="var(--ac)"/>`,
    },
    {
      id: "material-tonal-bar",
      name: "M3 Tonal Card",
      tagline: "Soft Material 3 rounded banner with clean pill button and emblem.",
      bestFor: "Apps, docs & calm product UIs",
      wire: `<rect x="2" y="6" width="92" height="20" rx="10" fill="var(--ac)" opacity=".18"/><circle cx="15" cy="16" r="5" fill="var(--ac)" opacity=".7"/><rect x="25" y="12" width="36" height="4" rx="1.5" fill="currentColor" opacity=".72"/><rect x="69" y="12" width="18" height="8" rx="4" fill="var(--ac)"/>`,
    },
    {
      id: "brutalist-poster",
      name: "Offset Stamp",
      tagline: "Thick ink border with sharp offset drop shadow & punchy CTA block.",
      bestFor: "Events, drops & indie creative sites",
      wire: `<rect x="5" y="8" width="88" height="19" fill="var(--ac)" opacity=".55"/><rect x="2" y="5" width="88" height="19" fill="var(--bg,#111)" stroke="currentColor" stroke-width="1.8"/><rect x="9" y="10" width="42" height="4.5" fill="currentColor" opacity=".8"/><rect x="66" y="10" width="18" height="9" fill="var(--ac)"/>`,
    },
  ],

  newsletter: [
    {
      id: "inline-card",
      name: "Inline Card",
      tagline: "Framed box with copy left and horizontal email + submit right.",
      bestFor: "Balanced SaaS & retail",
      wire: `<rect x="2" y="7" width="92" height="18" rx="4" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".25"/><rect x="8" y="12" width="32" height="4" rx="1" fill="currentColor" opacity=".7"/><rect x="8" y="18" width="22" height="2.5" rx="1" fill="currentColor" opacity=".32"/><rect x="49" y="12" width="24" height="8" rx="2" fill="currentColor" opacity=".22"/><rect x="75" y="12" width="13" height="8" rx="2" fill="var(--ac)"/>`,
    },
    {
      id: "centered-stack",
      name: "Centered Stack",
      tagline: "Centered editorial copy above a pill-joined email form.",
      bestFor: "Creators, blogs & launches",
      wire: `<rect x="24" y="6" width="48" height="4.5" rx="1" fill="currentColor" opacity=".75"/><rect x="32" y="12" width="32" height="2.5" rx="1" fill="currentColor" opacity=".32"/><rect x="22" y="17" width="52" height="9" rx="4.5" fill="currentColor" opacity=".16"/><rect x="57" y="18" width="16" height="7" rx="3.5" fill="var(--ac)"/>`,
    },
    {
      id: "accent-strip",
      name: "Accent Strip",
      tagline: "Clean card anchored by a bold vertical accent bar on the left.",
      bestFor: "Changelogs, docs & updates",
      wire: `<rect x="2" y="7" width="92" height="18" rx="3" fill="currentColor" opacity=".09" stroke="currentColor" stroke-opacity=".24"/><rect x="2" y="7" width="4" height="18" rx="1.5" fill="var(--ac)"/><rect x="12" y="12" width="28" height="4" rx="1" fill="currentColor" opacity=".7"/><rect x="50" y="12" width="23" height="8" rx="2" fill="currentColor" opacity=".22"/><rect x="75" y="12" width="13" height="8" rx="2" fill="var(--ac)"/>`,
    },
    {
      id: "minimal-rule",
      name: "Minimal Hairline",
      tagline: "Open transparent band framed by top/bottom rules & underline input.",
      bestFor: "Minimal & Swiss designs",
      wire: `<line x1="2" y1="7" x2="94" y2="7" stroke="currentColor" stroke-opacity=".35"/><line x1="2" y1="25" x2="94" y2="25" stroke="currentColor" stroke-opacity=".35"/><rect x="4" y="13" width="32" height="4" rx="1" fill="currentColor" opacity=".72"/><line x1="48" y1="20" x2="73" y2="20" stroke="currentColor" stroke-opacity=".5"/><rect x="76" y="12" width="15" height="8" rx="2" fill="var(--ac)"/>`,
    },
    {
      id: "floating-bar",
      name: "Tinted Capsule",
      tagline: "Soft pill bar with inline prompt copy and nested rounded button.",
      bestFor: "Modern apps & portfolios",
      wire: `<rect x="4" y="7" width="88" height="18" rx="9" fill="var(--ac)" opacity=".15" stroke="var(--ac)" stroke-opacity=".35"/><rect x="12" y="13" width="28" height="5" rx="2" fill="currentColor" opacity=".7"/><rect x="52" y="11" width="34" height="10" rx="5" fill="currentColor" opacity=".18"/><rect x="71" y="12" width="14" height="8" rx="4" fill="var(--ac)"/>`,
    },
    {
      id: "split-dual",
      name: "Two-Tone Split",
      tagline: "Accent left panel paired cleanly with form right panel.",
      bestFor: "Agencies, events & newsletters",
      wire: `<rect x="2" y="6" width="44" height="20" rx="3" fill="var(--ac)" opacity=".82"/><rect x="46" y="6" width="48" height="20" rx="3" fill="currentColor" opacity=".1"/><rect x="52" y="12" width="24" height="8" rx="2" fill="currentColor" opacity=".2"/><rect x="78" y="12" width="12" height="8" rx="2" fill="var(--ac)"/>`,
    },
    {
      id: "material-filled",
      name: "M3 Filled",
      tagline: "Material Design 3 soft container with elevated rounded input field.",
      bestFor: "Docs, SaaS & consumer apps",
      wire: `<rect x="2" y="6" width="92" height="20" rx="8" fill="currentColor" opacity=".09"/><rect x="8" y="11" width="30" height="4" rx="1.5" fill="currentColor" opacity=".72"/><rect x="46" y="11" width="26" height="10" rx="5" fill="currentColor" opacity=".18"/><rect x="75" y="11" width="13" height="10" rx="5" fill="var(--ac)"/>`,
    },
    {
      id: "brutalist-box",
      name: "Brutalist Box",
      tagline: "Sharp bordered container with hard-edge offset submit button.",
      bestFor: "Zines, studios & indie brands",
      wire: `<rect x="2" y="6" width="90" height="19" fill="currentColor" opacity=".06" stroke="currentColor" stroke-width="1.6"/><rect x="8" y="12" width="30" height="4" fill="currentColor" opacity=".78"/><rect x="48" y="11" width="24" height="9" fill="currentColor" opacity=".14" stroke="currentColor"/><rect x="75" y="11" width="13" height="9" fill="var(--ac)"/>`,
    },
  ],

  footer: [
    {
      id: "multi-column",
      name: "Multi-Column",
      tagline: "Brand blurb left (2fr) + even directory columns + copyright.",
      bestFor: "Stores & platforms",
      wire: `<rect x="2" y="4" width="92" height="24" rx="2" fill="currentColor" opacity=".09"/><rect x="7" y="9" width="20" height="4" rx="1" fill="var(--ac)"/><rect x="42" y="9" width="12" height="10" rx="1" fill="currentColor" opacity=".32"/><rect x="60" y="9" width="12" height="10" rx="1" fill="currentColor" opacity=".32"/><rect x="78" y="9" width="12" height="10" rx="1" fill="currentColor" opacity=".32"/><line x1="7" y1="23" x2="89" y2="23" stroke="currentColor" stroke-opacity=".2"/>`,
    },
    {
      id: "centered-brand",
      name: "Centered Brand",
      tagline: "Centered wordmark, horizontal link row & subtle centered copyright.",
      bestFor: "Portfolios & hospitality",
      wire: `<rect x="2" y="4" width="92" height="24" rx="2" fill="currentColor" opacity=".09"/><rect x="38" y="8" width="20" height="4.5" rx="1.5" fill="var(--ac)"/><rect x="18" y="15" width="60" height="3" rx="1" fill="currentColor" opacity=".45"/><line x1="20" y1="21" x2="76" y2="21" stroke="currentColor" stroke-opacity=".25"/><rect x="34" y="23" width="28" height="2" rx="1" fill="currentColor" opacity=".3"/>`,
    },
    {
      id: "editorial-giant",
      name: "Editorial Monument",
      tagline: "Directory links above an oversized architectural ghost wordmark.",
      bestFor: "Studios, fashion & agencies",
      wire: `<rect x="2" y="4" width="92" height="24" rx="2" fill="currentColor" opacity=".09"/><rect x="7" y="7" width="14" height="5" rx="1" fill="currentColor" opacity=".35"/><rect x="28" y="7" width="14" height="5" rx="1" fill="currentColor" opacity=".35"/><rect x="49" y="7" width="14" height="5" rx="1" fill="currentColor" opacity=".35"/><rect x="7" y="15" width="82" height="10" rx="2" fill="var(--ac)" opacity=".28"/>`,
    },
    {
      id: "compact-bar",
      name: "Compact Rail",
      tagline: "Clean single-row bar: brand left, links center, copyright right.",
      bestFor: "Focused SaaS & tools",
      wire: `<rect x="2" y="10" width="92" height="12" rx="2" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".2"/><rect x="7" y="14" width="14" height="4" rx="1" fill="var(--ac)"/><rect x="31" y="14.5" width="32" height="3" rx="1" fill="currentColor" opacity=".48"/><rect x="73" y="14.5" width="16" height="3" rx="1" fill="currentColor" opacity=".28"/>`,
    },
    {
      id: "cta-lead",
      name: "CTA + Directory",
      tagline: "Bold closing headline and action button stacked above clean links.",
      bestFor: "Agencies, freelancers & SaaS",
      wire: `<rect x="2" y="3" width="92" height="26" rx="2" fill="currentColor" opacity=".08"/><rect x="7" y="7" width="44" height="5" rx="1" fill="currentColor" opacity=".78"/><rect x="72" y="6.5" width="17" height="6" rx="3" fill="var(--ac)"/><line x1="7" y1="16" x2="89" y2="16" stroke="currentColor" stroke-opacity=".25"/><rect x="7" y="20" width="22" height="4" rx="1" fill="currentColor" opacity=".35"/><rect x="38" y="20" width="22" height="4" rx="1" fill="currentColor" opacity=".35"/>`,
    },
    {
      id: "split-minimal",
      name: "Split Minimal",
      tagline: "Large brand statement left, tightly stacked directory columns right.",
      bestFor: "Portfolios & personal sites",
      wire: `<rect x="2" y="4" width="92" height="24" rx="2" fill="currentColor" opacity=".07"/><rect x="7" y="9" width="28" height="8" rx="1.5" fill="var(--ac)" opacity=".8"/><rect x="52" y="8" width="16" height="14" rx="1" fill="currentColor" opacity=".25"/><rect x="73" y="8" width="16" height="14" rx="1" fill="currentColor" opacity=".25"/>`,
    },
    {
      id: "bordered-grid",
      name: "Grid Matrix",
      tagline: "Architectural 1px cell-divided footer inspired by Swiss layouts.",
      bestFor: "Design systems & magazines",
      wire: `<rect x="2" y="4" width="92" height="24" fill="currentColor" opacity=".05" stroke="currentColor" stroke-opacity=".35"/><line x1="34" y1="4" x2="34" y2="28" stroke="currentColor" stroke-opacity=".3"/><line x1="64" y1="4" x2="64" y2="28" stroke="currentColor" stroke-opacity=".3"/><rect x="7" y="10" width="18" height="5" fill="var(--ac)"/>`,
    },
    {
      id: "status-bar",
      name: "Status Bar",
      tagline: "Developer-grade footer featuring live operational status dot & links.",
      bestFor: "SaaS, APIs & UI docs",
      wire: `<rect x="2" y="9" width="92" height="14" rx="3" fill="currentColor" opacity=".1" stroke="currentColor" stroke-opacity=".22"/><circle cx="10" cy="16" r="3" fill="#22C55E"/><rect x="16" y="14.5" width="22" height="3" rx="1" fill="currentColor" opacity=".55"/><rect x="56" y="14.5" width="32" height="3" rx="1" fill="currentColor" opacity=".35"/>`,
    },
  ],
};

export const STYLE_DIALS = {
  density: [
    { id: "compact", name: "Compact" },
    { id: "comfortable", name: "Normal" },
    { id: "airy", name: "Airy" },
  ],
  corners: [
    { id: "sharp", name: "Sharp" },
    { id: "rounded", name: "Round" },
    { id: "pill", name: "Pill" },
  ],
  surface: [
    { id: "flat", name: "Flat" },
    { id: "bordered", name: "Border" },
    { id: "elevated", name: "Lift" },
  ],
  fontStyle: [
    { id: "sans", name: "Sans" },
    { id: "serif", name: "Serif" },
    { id: "mono", name: "Mono" },
    { id: "display", name: "Bold" },
  ],
};

export const THEME_PRESETS = {
  "midnight-cyan": {
    id: "midnight-cyan", name: "Midnight Cyan", mode: "dark",
    bg: "#0F172A", bgDeep: "#0B1120", surface: "#1E293B", border: "#334155",
    text: "#F8FAFC", muted: "#94A3B8", accent: "#38BDF8", accentText: "#0F172A",
  },
  "obsidian-lime": {
    id: "obsidian-lime", name: "Obsidian Lime", mode: "dark",
    bg: "#0A0B0D", bgDeep: "#050607", surface: "#15171B", border: "#2A2E37",
    text: "#F8FAFC", muted: "#A1A1AA", accent: "#A3E635", accentText: "#0A0B0D",
  },
  "studio-violet": {
    id: "studio-violet", name: "Studio Violet", mode: "dark",
    bg: "#0C0A18", bgDeep: "#070511", surface: "#17132A", border: "#2D254F",
    text: "#F5F3FF", muted: "#A59FC2", accent: "#A78BFA", accentText: "#0C0A18",
  },
  "noir-gold": {
    id: "noir-gold", name: "Noir Gold", mode: "dark",
    bg: "#0B0A08", bgDeep: "#050504", surface: "#171410", border: "#322C22",
    text: "#FBF7EE", muted: "#A89F8D", accent: "#EAB308", accentText: "#0B0A08",
  },
  "forest-mint": {
    id: "forest-mint", name: "Forest Mint", mode: "dark",
    bg: "#071512", bgDeep: "#040E0C", surface: "#0F2621", border: "#1F4239",
    text: "#F0FDF4", muted: "#86A89D", accent: "#34D399", accentText: "#06211A",
  },
  "alabaster-ink": {
    id: "alabaster-ink", name: "Alabaster Ink", mode: "light",
    bg: "#F8FAFC", bgDeep: "#EEF2F6", surface: "#FFFFFF", border: "#CBD5E1",
    text: "#0F172A", muted: "#475569", accent: "#2563EB", accentText: "#FFFFFF",
  },
  "material-blue": {
    id: "material-blue", name: "Material Blue", mode: "light",
    bg: "#F7F9FC", bgDeep: "#EBF1FA", surface: "#FFFFFF", border: "#D0D9E8",
    text: "#101828", muted: "#475467", accent: "#0B57D0", accentText: "#FFFFFF",
  },
  "sand-terracotta": {
    id: "sand-terracotta", name: "Sand Terracotta", mode: "light",
    bg: "#FAF6F0", bgDeep: "#F0E8DC", surface: "#FFFFFF", border: "#DDD2C2",
    text: "#1F1A17", muted: "#6B5E53", accent: "#C2410C", accentText: "#FFFFFF",
  },
  "rose-editorial": {
    id: "rose-editorial", name: "Rose Editorial", mode: "light",
    bg: "#FCF7F8", bgDeep: "#F5EAED", surface: "#FFFFFF", border: "#E3CFD5",
    text: "#1F1216", muted: "#6D5159", accent: "#BE123C", accentText: "#FFFFFF",
  },
  "paper-ink": {
    id: "paper-ink", name: "Paper Ink", mode: "light",
    bg: "#FAF9F5", bgDeep: "#EFEDE6", surface: "#FFFFFF", border: "#262626",
    text: "#111111", muted: "#525252", accent: "#111111", accentText: "#FAF9F5",
  },
};

export const DEFAULT_LOOK = {
  navbar: "classic",
  hero: "split-showcase",
  filters: "pill-bar",
  products: "balanced-grid",
  promo: "split-card",
  newsletter: "inline-card",
  footer: "multi-column",
  density: "comfortable",
  corners: "rounded",
  surface: "bordered",
  fontStyle: "sans",
};

export const VIEWPORT_SCOPES = ["all", "desktop", "tablet", "mobile"];
export const DEVICE_TIERS = ["desktop", "tablet", "mobile"];

const ALL_LOOK_KEYS = [...SLOT_ORDER, ...Object.keys(STYLE_DIALS)];

export function isValidLookValue(key, val) {
  const s = String(val ?? "");
  if (VARIANT_CATALOG[key]) return VARIANT_CATALOG[key].some((v) => v.id === s);
  if (STYLE_DIALS[key]) return STYLE_DIALS[key].some((o) => o.id === s);
  return false;
}

export function normalizeLookOverride(raw = {}) {
  const out = {};
  for (const key of ALL_LOOK_KEYS) {
    if (raw[key] !== undefined && isValidLookValue(key, raw[key])) {
      out[key] = String(raw[key]);
    }
  }
  return out;
}

export function normalizeLook(raw = {}) {
  const out = { ...DEFAULT_LOOK };
  for (const key of ALL_LOOK_KEYS) {
    if (raw[key] !== undefined && isValidLookValue(key, raw[key])) {
      out[key] = String(raw[key]);
    }
  }
  return out;
}

export function resolveViewportLooks(baseLook, overrides = {}) {
  const base = normalizeLook(baseLook);
  const desktopOv = normalizeLookOverride(overrides.desktop || {});
  const tabletOv = normalizeLookOverride(overrides.tablet || {});
  const mobileOv = normalizeLookOverride(overrides.mobile || {});
  return {
    base,
    overrides: { desktop: desktopOv, tablet: tabletOv, mobile: mobileOv },
    byViewport: {
      desktop: { ...base, ...desktopOv },
      tablet: { ...base, ...tabletOv },
      mobile: { ...base, ...mobileOv },
    },
  };
}

export function getVariantMeta(slot, variantId) {
  const list = VARIANT_CATALOG[slot] ?? [];
  const idx = Math.max(0, list.findIndex((v) => v.id === variantId));
  return { ...(list[idx] ?? {}), index: idx, total: list.length };
}

export function cycleVariant(slot, currentId, delta = 1) {
  const list = VARIANT_CATALOG[slot];
  if (!list || !list.length) return currentId;
  const idx = list.findIndex((v) => v.id === currentId);
  const start = idx === -1 ? 0 : idx;
  const next = (start + delta + list.length) % list.length;
  return list[next].id;
}

export function getCatalogPayload() {
  return {
    slotOrder: SLOT_ORDER,
    slotLabels: SLOT_LABELS,
    siteKinds: SITE_KINDS,
    contracts: SLOT_CONTRACTS,
    variants: VARIANT_CATALOG,
    dials: STYLE_DIALS,
    presets: THEME_PRESETS,
    defaultLook: DEFAULT_LOOK,
  };
}

function findBlockRange(src, blockName, { allowAt = false } = {}) {
  const escaped = blockName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const prefix = allowAt ? "" : "^";
  const re = new RegExp(`${prefix}([ \\t]*)${escaped}\\s*\\{`, "m");
  const m = re.exec(src);
  if (!m) return null;
  const openIdx = src.indexOf("{", m.index);
  let depth = 0;
  let inStr = null;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (ch === "\\") i++;
      else if (ch === inStr || ch === "\n") inStr = null; // strings are single-line; apostrophes in pipe rows are not quotes
      continue;
    }
    if (ch === '"' || ch === "'") { inStr = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return { start: m.index, indent: m[1] || "  ", openIdx, closeIdx: i, end: i + 1 };
      }
    }
  }
  return null;
}

function replaceTopLevelKey(inner, key, formatted) {
  let depth = 0;
  let lineStart = 0;
  while (lineStart < inner.length) {
    let inStr = null; // strings are single-line
    const nl = inner.indexOf("\n", lineStart);
    const lineEnd = nl === -1 ? inner.length : nl;
    const line = inner.slice(lineStart, lineEnd);
    if (depth === 0) {
      const m = line.match(new RegExp(`^([ \\t]*)${key}\\s*:\\s*[^\\r\\n]*$`));
      if (m) {
        return { found: true, text: inner.slice(0, lineStart) + `${m[1]}${key}: ${formatted}` + inner.slice(lineEnd) };
      }
    }
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inStr) {
        if (ch === "\\") i++;
        else if (ch === inStr) inStr = null;
      } else if (ch === '"' || ch === "'") inStr = ch;
      else if (ch === "{") depth++;
      else if (ch === "}") depth = Math.max(0, depth - 1);
    }
    if (nl === -1) break;
    lineStart = nl + 1;
  }
  return { found: false, text: inner };
}

function removeTopLevelKey(inner, key) {
  const lines = inner.split("\n");
  let depth = 0;
  const out = [];
  for (const line of lines) {
    const isTarget = depth === 0 && new RegExp(`^[ \\t]*${key}\\s*:`).test(line);
    if (!isTarget) out.push(line);
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "{") depth++;
      else if (line[i] === "}") depth = Math.max(0, depth - 1);
    }
  }
  return out.join("\n");
}

function formatHtmaVal(val) {
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  const s = String(val);
  if (/^#[0-9A-Fa-f]{3,8}$/.test(s)) return s;
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function insertBeforeNestedAtOrEnd(inner, lineToInsert) {
  const atM = /^[ \t]*@(?:mobile|tablet|desktop)\s*\{/m.exec(inner);
  if (atM) {
    const pos = atM.index;
    const prefix = inner.slice(0, pos).replace(/[ \t]*$/, "");
    const needGap = prefix.endsWith("\n") ? "" : "\n";
    return `${prefix}${needGap}${lineToInsert}\n\n${inner.slice(pos)}`;
  }
  const trimmed = inner.replace(/[ \t]+$/, "");
  const trailingNl = trimmed.endsWith("\n") ? "" : "\n";
  return `${trimmed}${trailingNl}${lineToInsert}\n`;
}

function upsertBlockKeys(src, blockName, patch, insertAfterBlock = "theme") {
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
  if (!entries.length) return src;

  const existing = findBlockRange(src, blockName);
  if (existing) {
    let inner = src.slice(existing.openIdx + 1, existing.closeIdx);
    const childIndent = existing.indent + "  ";
    for (const [k, v] of entries) {
      const formatted = formatHtmaVal(v);
      const rep = replaceTopLevelKey(inner, k, formatted);
      if (rep.found) inner = rep.text;
      else inner = insertBeforeNestedAtOrEnd(inner, `${childIndent}${k}: ${formatted}`);
    }
    inner = inner.replace(/[ \t]+$/, "");
    return src.slice(0, existing.openIdx + 1) + inner + existing.indent + src.slice(existing.closeIdx);
  }

  const blockLines = entries.map(([k, v]) => `    ${k}: ${formatHtmaVal(v)}`).join("\n");
  const newBlock = `\n  ${blockName} {\n${blockLines}\n  }\n`;
  const anchor = findBlockRange(src, insertAfterBlock);
  if (anchor) return src.slice(0, anchor.end) + "\n" + newBlock + src.slice(anchor.end);
  const appClose = src.lastIndexOf("}");
  return appClose !== -1 ? src.slice(0, appClose) + newBlock + src.slice(appClose) : src;
}

function upsertLookViewportOverride(src, tier, patch = {}, resetKeys = []) {
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
  const hasReset = Array.isArray(resetKeys) && resetKeys.length > 0;
  if (!entries.length && !hasReset) return src;

  let out = src;
  const lookRange = findBlockRange(out, "look");
  if (!lookRange) {
    if (!entries.length) return out;
    const blockLines = entries.map(([k, v]) => `      ${k}: ${formatHtmaVal(v)}`).join("\n");
    const newLook = `\n  look {\n    @${tier} {\n${blockLines}\n    }\n  }\n`;
    const anchor = findBlockRange(out, "theme");
    if (anchor) return out.slice(0, anchor.end) + "\n" + newLook + out.slice(anchor.end);
    const appClose = out.lastIndexOf("}");
    return appClose !== -1 ? out.slice(0, appClose) + newLook + out.slice(appClose) : out;
  }

  let inner = out.slice(lookRange.openIdx + 1, lookRange.closeIdx);
  const tierTag = `@${tier}`;
  const sub = findBlockRange(inner, tierTag, { allowAt: true });
  const subIndent = lookRange.indent + "  ";
  const keyIndent = subIndent + "  ";

  if (sub) {
    let subInner = inner.slice(sub.openIdx + 1, sub.closeIdx);
    for (const rk of resetKeys) subInner = removeTopLevelKey(subInner, rk);
    for (const [k, v] of entries) {
      const formatted = formatHtmaVal(v);
      const rep = replaceTopLevelKey(subInner, k, formatted);
      if (rep.found) subInner = rep.text;
      else {
        const t = subInner.replace(/[ \t]+$/, "");
        subInner = `${t}${t.endsWith("\n") ? "" : "\n"}${keyIndent}${k}: ${formatted}\n`;
      }
    }
    const remainingKeys = subInner.split("\n").some((l) => /^[ \t]*[A-Za-z_][A-Za-z0-9_]*\s*:/.test(l));
    if (!remainingKeys) {
      const before = inner.slice(0, sub.start).replace(/\r?\n[ \t]*$/, "");
      const after = inner.slice(sub.end).replace(/^[ \t]*\r?\n/, "");
      inner = `${before}\n${after}`;
    } else {
      subInner = subInner.replace(/[ \t]+$/, "");
      inner = inner.slice(0, sub.openIdx + 1) + subInner + subIndent + inner.slice(sub.closeIdx);
    }
  } else if (entries.length) {
    const lines = entries.map(([k, v]) => `${keyIndent}${k}: ${formatHtmaVal(v)}`).join("\n");
    const trimmed = inner.replace(/[ \t]+$/, "");
    const sep = trimmed.endsWith("\n") ? "" : "\n";
    inner = `${trimmed}${sep}\n${subIndent}${tierTag} {\n${lines}\n${subIndent}}\n`;
  }

  inner = inner.replace(/[ \t]+$/, "");
  return out.slice(0, lookRange.openIdx + 1) + inner + lookRange.indent + out.slice(lookRange.closeIdx);
}

// Runs `edit(rows)` on a block's rows. Each row is { indent, cols }; comments and blank lines stay where they are.
function editRows(src, block, edit) {
  if (!block) throw new Error("This page doesn't have that section.");
  const lines = src.slice(block.openIdx + 1, block.closeIdx).split("\n");
  const isRow = (l) => l.trim() && !l.trim().startsWith("//");
  const rows = lines.filter(isRow).map((l) => ({ indent: l.match(/^\s*/)[0], cols: l.trim().split("|").map((s) => s.trim()) }));
  const count = rows.length;
  edit(rows);
  const text = rows.map((row) => row && row.indent + row.cols.join(" | ").trimEnd());
  let n = 0;
  const out = lines.flatMap((l) => (isRow(l) ? [text[n++]].filter((t) => t != null) : [l]));
  out.splice(out.findLastIndex(isRow) + 1, 0, ...text.slice(count));
  return src.slice(0, block.openIdx + 1) + out.join("\n") + src.slice(block.closeIdx);
}
const rowAt = (rows, i) => { if (!rows[i]) throw new Error("That item isn't on the page any more."); return rows[i]; };
const productBlock = (src) => findBlockRange(src, "products") ?? findBlockRange(src, "items");

// Gives a product row all nine columns, with the photo in column 7 and the description in column 8.
function fullProductRow(row) {
  const isUrl = (s) => /^(https?:\/\/|\.?\/|images\/|assets\/)/i.test(s ?? "");
  const c = row.cols;
  while (c.length < 9) c.push("");
  if (c[7] && !isUrl(c[7])) { c[8] ||= c[7]; c[7] = ""; }
  if (isUrl(c[5])) { c[7] ||= c[5]; c[5] = ""; }
  return c;
}

// target: "hero", "promo" or "product:<index>". An empty path takes the photo away.
export function setHtmaImage(src, target, path, alt = "") {
  if (path && !/^images\/[\w.-]+$/.test(path)) throw new Error("Photos must be in the images folder.");
  if (target === "hero" || target === "promo") {
    if (!findBlockRange(src, target)) throw new Error(`This page has no ${target} section.`);
    return upsertBlockKeys(src, target, { image: path, alt: cleanText(alt) });
  }
  return editRows(src, productBlock(src), (rows) => { fullProductRow(rowAt(rows, Number(/^product:(\d+)$/.exec(target)?.[1] ?? NaN)))[7] = path; });
}

// The source has no escape codes, so characters with a meaning in it are swapped for look-alikes.
const cleanText = (v) => String(v ?? "").replace(/[\s\\]+/g, " ").replace(/"([^"]*)"/g, "“$1”").replace(/"/g, "”").trim().slice(0, 1000);
const cleanCell = (v) => cleanText(v).replace(/\|/g, "/").replace(/\{/g, "(").replace(/\}/g, ")").replace(/(?<!:)\/(?=\/)/g, "/ ");
const PRODUCT_COLS = { name: 0, cat: 1, price: 2, note: 3, badge: 6, desc: 8 };
const TEXT_KEYS = {
  hero: ["eyebrow", "title", "desc", "cta", "secondary"], promo: ["eyebrow", "title", "desc", "cta", "price"],
  newsletter: ["title", "desc", "cta"], labels: ["sectionTitle", "itemAction"],
};

function setAppKey(src, key, formatted) {
  const open = src.indexOf("{", src.search(/^\s*app\s/m)), close = src.lastIndexOf("}");
  const inner = src.slice(open + 1, close), rep = replaceTopLevelKey(inner, key, formatted);
  return src.slice(0, open + 1) + (rep.found ? rep.text : `\n  ${key}: ${formatted}${inner}`) + src.slice(close);
}
const list = (v) => `[${String(v ?? "").split(",").map(cleanText).filter(Boolean).map((s) => `"${s}"`).join(", ")}]`;

// Keeps the filter buttons matching the categories that are really used.
function syncFilters(src) {
  const cats = [];
  editRows(src, productBlock(src), (rows) => rows.forEach((x) => { const c = (x.cols[1] || "all").toLowerCase(); if (!cats.includes(c)) cats.push(c); }));
  const old = [...(/^[ \t]*filters\s*:\s*\[(.*)\]/m.exec(src)?.[1] ?? "").matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  const kept = old.slice(1).filter((f) => cats.includes(f.toLowerCase()));
  const added = cats.filter((c) => c !== "all" && !kept.some((f) => f.toLowerCase() === c)).map((c) => c[0].toUpperCase() + c.slice(1));
  return setAppKey(src, "filters", list([old[0] ?? "All", ...kept, ...added].join(",")));
}

// One piece of visible text. path: "brand", "hero.title", "product.2.name", "product.add", "product.2.remove", "footer.0.links"
export function setHtmaText(src, path, value) {
  const [group, a, b] = String(path).split(".");
  if (["brand", "announce", "tagline", "copy", "currency"].includes(group) && !a) return setAppKey(src, group, `"${cleanText(value)}"`);
  if (group === "nav" && !a) return setAppKey(src, "nav", list(value));
  if (TEXT_KEYS[group]?.includes(a) && !b) {
    if (group !== "labels" && !findBlockRange(src, group)) throw new Error("This page doesn't have that section.");
    return upsertBlockKeys(src, group, { [a]: a === "price" ? toPrice(value) : cleanText(value) });
  }
  if (group === "product" && a === "add") {
    return editRows(src, productBlock(src), (rows) => {
      const last = rows.at(-1) ?? { indent: "    ", cols: [] };
      rows.push({ indent: last.indent, cols: ["New item", last.cols[1] ?? "all", "0", "", last.cols[4] ?? "", "", "", "", ""] });
    });
  }
  if (group === "product" && b === "remove") {
    return syncFilters(editRows(src, productBlock(src), (rows) => {
      rowAt(rows, a);
      if (rows.length === 1) throw new Error("Keep at least one item on the page.");
      rows[a] = null;
    }));
  }
  if (group === "product" && b in PRODUCT_COLS) {
    const out = editRows(src, productBlock(src), (rows) => { fullProductRow(rowAt(rows, a))[PRODUCT_COLS[b]] = b === "price" ? String(toPrice(value)) : b === "cat" ? cleanCell(value).replace(/,/g, " ").toLowerCase() || "all" : cleanCell(value); });
    return b === "cat" ? syncFilters(out) : out;
  }
  if (group === "footer" && ["heading", "links"].includes(b)) {
    return editRows(src, findBlockRange(src, "footer"), (rows) => { const c = rowAt(rows, a).cols; while (c.length < 2) c.push(""); c[b === "links" ? 1 : 0] = cleanCell(value); });
  }
  throw new Error("That text can't be changed here.");
}
const toPrice = (v) => { const n = parseFloat(String(v ?? "").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : 0; };

// Every piece of text a visitor sees, grouped for the Words panel.
export function listHtmaText(m) {
  const f = (path, label, value, long) => ({ path, label, value: String(value ?? ""), long: !!long });
  const block = (slot, title, name, labels) => m[name] && { slot, title, fields: labels.map(([k, label, long]) => f(`${name}.${k}`, label, m[name][k], long)) };
  return [
    { slot: "navbar", title: "Your business", fields: [f("brand", "Name", m.brand), f("tagline", "Short line about you", m.tagline), f("announce", "Message bar at the very top (empty hides it)", m.announce, true), f("nav", "Menu links, separated by commas", m.nav.join(", "), true)] },
    block("hero", "Top of the page", "hero", [["eyebrow", "Small line above the headline"], ["title", "Headline", true], ["desc", "Description", true], ["cta", "Main button"], ["secondary", "Second button (empty hides it)"]]),
    { slot: "products", title: m.labels.itemsLabel || "Items", fields: [f("labels.sectionTitle", "Section heading", m.labels.sectionTitle), f("labels.itemAction", "Button on each item", m.labels.itemAction), ...(m.labels.showPrice ? [f("currency", "Currency sign", m.currency)] : [])] },
    ...m.products.map((p, i) => ({ slot: "products", item: i, title: p.name || `Item ${i + 1}`, fields: [
      f(`product.${i}.name`, "Name", p.name), f(`product.${i}.desc`, "Description", p.desc, true),
      ...(m.labels.showPrice ? [f(`product.${i}.price`, "Price", p.price)] : []),
      f(`product.${i}.cat`, "Category (also a filter button)", p.cat), f(`product.${i}.note`, "Small detail, like a size or a year", p.rating), f(`product.${i}.badge`, "Tag on the picture", p.badge)] })),
    block("promo", "Feature", "promo", [["eyebrow", "Small line above"], ["title", "Heading", true], ["desc", "Description", true], ["cta", "Button"], ...(m.labels.showPrice && m.promo?.price ? [["price", "Price"]] : [])]),
    block("newsletter", "Sign-up box", "newsletter", [["title", "Heading", true], ["desc", "Description", true], ["cta", "Button"]]),
    { slot: "footer", title: "Bottom of the page", fields: [...m.footer.flatMap((x, i) => [f(`footer.${i}.heading`, `Column ${i + 1} heading`, x.heading), f(`footer.${i}.links`, `Column ${i + 1} lines, separated by commas`, x.links.join(", "), true)]), f("copy", "Copyright line", m.copy)] },
  ].filter(Boolean);
}

export function updateHtmaSourceLookAndTheme(rawSrc, { lookPatch = {}, themePatch = {}, viewport = "all", resetKeys = [] } = {}) {
  let out = rawSrc;
  if (themePatch && Object.keys(themePatch).length > 0) {
    out = upsertBlockKeys(out, "theme", themePatch, "filters");
  }
  if (viewport === "mobile" || viewport === "tablet" || viewport === "desktop") {
    out = upsertLookViewportOverride(out, viewport, lookPatch || {}, resetKeys || []);
  } else if (lookPatch && Object.keys(lookPatch).length > 0) {
    out = upsertBlockKeys(out, "look", lookPatch, "theme");
  }
  return out;
}

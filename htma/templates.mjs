// HTMA Universal Starter Blueprints — 8 Ready-to-Prompt Website Archetypes
// Zero external dependencies. Covers Store, SaaS, Portfolio, Agency, Restaurant, Blog, Event, and Docs.

export const STARTER_TEMPLATES = {
  novastore: {
    id: "novastore",
    name: "NovaStore",
    shortLabel: "Store",
    kind: "store",
    badge: "E-Commerce",
    desc: "Flagship creator hardware shop with cart, filters & bundle promo.",
    source: `// NovaStore — Creator Hardware Store
app NovaStore {
  kind: "store"
  brand: "NovaStore"
  announce: "Free express shipping on studio orders over $199 · 2-year hardware warranty"
  freeShipOver: 199
  currency: "$"
  nav: ["Featured", "Displays", "Audio", "Accessories"]
  filters: ["All Gear", "Displays", "Audio", "Keyboards", "Lighting", "Cameras"]

  theme {
    preset: "midnight-cyan"
    bg: #0F172A
    bgDeep: #0B1120
    surface: #1E293B
    border: #334155
    text: #F8FAFC
    muted: #94A3B8
    accent: #38BDF8
    accentText: #0F172A
  }

  hero {
    eyebrow: "2026 Studio Collection"
    title: "Precision hardware built for creators who ship daily."
    desc: "Color-calibrated displays, zero-latency studio audio, and machined aluminum desk tools engineered to stay quiet on your desk and sharp on every frame."
    cta: "Shop Collection"
    secondary: "Compare Bundles"
  }

  products {
    Nova 5K Display         | displays  | 1199 | 4.9 | #38BDF8 | display  | Flagship
    Pulse Studio Headphones | audio     | 349  | 4.8 | #818CF8 | audio    | Bestseller
    KeyOne Mechanical Board | keyboards | 219  | 4.9 | #34D399 | keyboard | New
    Wave Condenser Mic      | audio     | 189  | 4.7 | #F472B6 | mic      |
    Halo Desk Lamp Pro      | lighting  | 149  | 4.8 | #FBBF24 | lamp     |
    Frame 4K Webcam         | cameras   | 279  | 4.6 | #FB923C | camera   | Popular
  }

  promo {
    eyebrow: "Limited Bundle"
    title: "Complete Desk Setup — Save $240"
    desc: "Pair the Nova 5K Display with Pulse Headphones and KeyOne Mechanical Board. Calibrated together, shipped in one recyclable studio crate."
    price: 1499
    cta: "Add Bundle ($1,499)"
  }

  newsletter {
    title: "Get product drops & firmware notes"
    desc: "Zero spam. Unsubscribe in one click."
    placeholder: "you@studio.com"
    cta: "Subscribe"
  }

  footer {
    Shop    | Displays, Studio Audio, Keyboards, Lighting
    Support | Warranty, Shipping, Returns, Contact
    Company | About, Press, Careers
  }
  copy: "© 2026 NovaStore Hardware Inc."
}`,
  },

  portfolio: {
    id: "portfolio",
    name: "Elena Voss",
    shortLabel: "Portfolio",
    kind: "portfolio",
    badge: "Portfolio",
    desc: "Swiss-minimal product designer portfolio with Case Study drawer.",
    source: `// Elena Voss — Independent Product Designer & Creative Director
app ElenaVoss {
  kind: "portfolio"
  brand: "Elena Voss"
  announce: "Available for select Q1 2027 product design & design-system engagements"
  currency: "$"
  nav: ["Work", "About", "Writing", "Contact"]
  filters: ["All Work", "Product", "Systems", "Brand", "Web"]

  theme {
    preset: "paper-ink"
    bg: #FAF9F5
    bgDeep: #EFEDE6
    surface: #FFFFFF
    border: #262626
    text: #111111
    muted: #525252
    accent: #111111
    accentText: #FAF9F5
  }

  look {
    navbar: "editorial"
    hero: "swiss-asymmetric"
    filters: "ghost-index"
    products: "masonry-stagger"
    promo: "quote-feature"
    newsletter: "minimal-rule"
    footer: "split-minimal"
    density: "airy"
    corners: "sharp"
    surface: "flat"
    fontStyle: "serif"
    @mobile {
      products: "timeline-index"
      density: "comfortable"
    }
  }

  hero {
    eyebrow: "Zurich · Independent since 2019"
    title: "Designing calm software that feels effortless at scale."
    desc: "Product designer and design-systems architect partnering with founders across fintech, developer tools, and editorial publishing."
    cta: "Selected Work"
    secondary: "Book Intro Call"
  }

  products {
    Mercury Design System   | systems | 0 | 2026 | #111111 | design | Case 01
    Nordic Transit App      | product | 0 | 2025 | #1E3A8A | globe  | Case 02
    Monolith Press Identity | brand   | 0 | 2025 | #92400E | book   | Award
    Pulse Audio Web Flagship| web     | 0 | 2024 | #115E59 | spark  | Case 04
    Atelier Archive Reader  | product | 0 | 2024 | #3730A3 | code   | Featured
    Studio Signal Kit       | systems | 0 | 2023 | #334155 | chart  | Open
  }

  promo {
    eyebrow: "Client Note"
    title: "Elena turned three years of tangled product UI into a crisp, shippable system in six weeks."
    desc: "Hannah Berg — VP Product, Nordic Mobility"
    cta: "Start a Project"
  }

  newsletter {
    title: "Quarterly craft notes"
    desc: "Field essays on typography, interaction systems, and independent practice."
    placeholder: "hello@domain.com"
    cta: "Subscribe"
  }

  footer {
    Explore | Work, Case Archive, Design Notes
    Connect | Email, Read.cv, LinkedIn, GitHub
  }
  copy: "© 2026 Elena Voss · Zurich"
}`,
  },

  kinetix: {
    id: "kinetix",
    name: "Kinetix",
    shortLabel: "SaaS",
    kind: "saas",
    badge: "SaaS",
    desc: "Developer cloud SaaS with terminal hero & tier comparison cards.",
    source: `// Kinetix — Developer Cloud Platform
app Kinetix {
  kind: "saas"
  brand: "Kinetix"
  announce: "Edge Workers v4 live — sub-20ms cold starts across 42 global regions"
  currency: "$"
  nav: ["Platform", "Pricing", "Docs", "Changelog"]
  filters: ["All Plans", "Cloud", "Data", "Security"]

  theme {
    preset: "obsidian-lime"
    bg: #0A0B0D
    bgDeep: #050607
    surface: #15171B
    border: #2A2E37
    text: #F8FAFC
    muted: #A1A1AA
    accent: #A3E635
    accentText: #0A0B0D
  }

  look {
    navbar: "command-bar"
    hero: "terminal-launch"
    filters: "segmented-tabs"
    products: "pricing-columns"
    promo: "metric-strip"
    newsletter: "accent-strip"
    footer: "status-bar"
    density: "comfortable"
    corners: "rounded"
    surface: "bordered"
    fontStyle: "mono"
  }

  hero {
    eyebrow: "Infrastructure v4"
    title: "Ship global APIs with zero-config edge compute."
    desc: "Deploy serverless functions, distributed Postgres, and realtime traces from a single CLI command with predictable pricing."
    cta: "Explore Plans"
    secondary: "View Benchmarks"
  }

  products {
    Starter Sandbox    | cloud    | 0   | 99.9%  | #64748B | server | Free
    Pro Team Platform  | cloud    | 49  | 99.99% | #A3E635 | code   | Popular
    Scale Postgres DB  | data     | 129 | Multi  | #34D399 | server | Fast
    Enterprise Mesh    | security | 399 | SOC2   | #A3E635 | shield | SLA
    Realtime Tracing   | cloud    | 29  | 1ms    | #84CC16 | chart  | New
    Zero-Trust Secrets | security | 59  | FIPS   | #10B981 | shield | Secure
  }

  promo {
    eyebrow: "99.99% Uptime · 42 Regions · 18ms p99"
    title: "Built for teams shipping to millions"
    desc: "Switch from fragile YAML pipelines to deterministic deploys in under five minutes."
    price: 49
    cta: "Start Free Trial"
  }

  newsletter {
    title: "Monthly engineering changelog"
    desc: "Benchmarks, release notes, and zero fluff."
    placeholder: "dev@company.com"
    cta: "Join List"
  }

  footer {
    Platform | Compute, Postgres, Tracing, Auth
    Docs     | Quickstart, CLI, API, Status
    Company  | About, Security, Terms
  }
  copy: "© 2026 Kinetix Labs"
}`,
  },

  agency: {
    id: "agency",
    name: "Meridian",
    shortLabel: "Agency",
    kind: "agency",
    badge: "Agency",
    desc: "Bold creative agency site with overlay lookbook & discovery brief.",
    source: `// Meridian — Brand & Digital Product Studio
app Meridian {
  kind: "agency"
  brand: "Meridian"
  announce: "Studio booking open for Spring 2027 flagship launches"
  currency: "$"
  nav: ["Work", "Services", "Studio", "Contact"]
  filters: ["All Cases", "Launch", "Identity", "Product"]

  theme {
    preset: "studio-violet"
    bg: #0C0A18
    bgDeep: #070511
    surface: #17132A
    border: #2D254F
    text: #F5F3FF
    muted: #A59FC2
    accent: #A78BFA
    accentText: #0C0A18
  }

  look {
    navbar: "glass-aurora"
    hero: "editorial-full"
    filters: "underline-rail"
    products: "poster-overlay"
    promo: "metric-strip"
    newsletter: "split-dual"
    footer: "cta-lead"
    density: "airy"
    corners: "rounded"
    surface: "bordered"
    fontStyle: "display"
  }

  hero {
    eyebrow: "London · Tokyo · Remote"
    title: "We craft flagship brands and software people remember."
    desc: "Strategy, visual identity, interactive web design, and production engineering under one senior roof."
    cta: "View Case Work"
    secondary: "Book Call"
  }

  products {
    Helios Space Launch   | launch   | 0 | 2026 | #A78BFA | globe  | Webby
    Verve Sound Identity  | identity | 0 | 2025 | #818CF8 | spark  | Brand
    Cinder Finance OS     | product  | 0 | 2025 | #6366F1 | chart  | Series B
    Kora Camera Flagship  | launch   | 0 | 2025 | #C084FC | design | 3.2× CVR
    Lumen Light System    | identity | 0 | 2024 | #A78BFA | spark  | Award
    Sonar Podcast Studio  | product  | 0 | 2024 | #7C3AED | globe  | App
  }

  promo {
    eyebrow: "48 Launches · 14 Awards · 3.1× Avg Growth"
    title: "Ready to redefine your category?"
    desc: "Tell us your timeline and goals — our partners respond within 24 hours."
    cta: "Book Discovery Call"
  }

  newsletter {
    title: "Studio dispatch"
    desc: "Case tears, motion studies, and launch notes."
    placeholder: "you@brand.com"
    cta: "Subscribe"
  }

  footer {
    Capabilities | Brand Strategy, Product Design, Engineering
    Studio       | Selected Work, Culture, Press
    Connect      | hello@meridian.studio, X, Instagram
  }
  copy: "© 2026 Meridian Studio"
}`,
  },

  restaurant: {
    id: "restaurant",
    name: "Ember & Rye",
    shortLabel: "Dining",
    kind: "restaurant",
    badge: "Restaurant",
    desc: "Warm wood-fire bistro site with seasonal menu & table order drawer.",
    source: `// Ember & Rye — Wood-Fire Bistro & Natural Bakery
app EmberRye {
  kind: "restaurant"
  brand: "Ember & Rye"
  announce: "Open Wed–Sun 5–11pm · Fresh sourdough loaves baked daily at noon"
  currency: "$"
  nav: ["Menu", "Bakery", "Wine", "Reserve"]
  filters: ["Full Menu", "Starters", "Mains", "Bakery", "Drinks"]

  theme {
    preset: "sand-terracotta"
    bg: #FAF6F0
    bgDeep: #F0E8DC
    surface: #FFFFFF
    border: #DDD2C2
    text: #1F1A17
    muted: #6B5E53
    accent: #C2410C
    accentText: #FFFFFF
  }

  look {
    navbar: "centered"
    hero: "centered-spotlight"
    filters: "count-tags"
    products: "timeline-index"
    promo: "ticket-cutout"
    newsletter: "centered-stack"
    footer: "centered-brand"
    density: "comfortable"
    corners: "pill"
    surface: "bordered"
    fontStyle: "serif"
  }

  hero {
    eyebrow: "Brooklyn · Est. 2021"
    title: "Wood-fire plates and slow-fermented bread every evening."
    desc: "Hyper-seasonal menus built around local farms, heritage grains, and low-intervention coastal wines served by candlelight."
    cta: "Explore Menu"
    secondary: "Chef's Tasting"
  }

  products {
    Charred Sourdough & Cultured Butter | bakery   | 12 | Popular | #9A3412 | pastry | House     | | Warm hearth-baked loaf with whipped sea-salt butter.
    Wood-Roasted Heirloom Carrots       | starters | 18 | Vegan   | #B45309 | leaf   | Farm      | | Labneh, toasted pistachio dukkah & charred citrus.
    Dry-Aged Duck Breast                | mains    | 42 | GF      | #7C2D12 | plate  | Signature | | Sour cherry jus, crispy maitake & parsnip purée.
    Hand-Cut Rye Tagliatelle            | mains    | 28 | Veg     | #92400E | plate  | Fresh     | | Brown butter, wild chanterelles & aged pecorino.
    Cardamom Morning Bun                | bakery   | 8  | Warm    | #A16207 | coffee | Noon      | | Flaky laminated dough dusted in toasted green cardamom.
    Blood Orange Negroni                | drinks   | 17 | House   | #991B1B | drink  | Bar       | | Small-batch bitter, sweet vermouth & rosemary smoke.
  }

  promo {
    eyebrow: "Evening Tasting"
    title: "Five-Course Chef's Table"
    desc: "Seasonal hearth tasting for two with optional natural wine flight. Limited nightly seating."
    price: 95
    cta: "Reserve Table"
  }

  newsletter {
    title: "Seasonal menu drops"
    desc: "Supper club nights, harvest dinners, and bakery specials."
    placeholder: "you@email.com"
    cta: "Join Table"
  }

  footer {
    Hours   | Wed–Fri 5–10pm, Sat–Sun 12–11pm
    Visit   | 214 Wythe Ave, Brooklyn NY
    Contact | Reserve, Private Dining, Gift Cards
  }
  copy: "© 2026 Ember & Rye Kitchen"
}`,
  },

  blog: {
    id: "blog",
    name: "Signal Press",
    shortLabel: "Journal",
    kind: "blog",
    badge: "Editorial",
    desc: "Brutalist-minimal publication with magazine masthead & essay reader.",
    source: `// Signal Press — Independent Technology & Design Journal
app SignalPress {
  kind: "blog"
  brand: "Signal Press"
  announce: "Issue 14 out now — Essays on calm interfaces, craft & durable software"
  currency: "$"
  nav: ["Essays", "Issues", "Topics", "Subscribe"]
  filters: ["All Essays", "Design", "Systems", "Culture"]

  theme {
    preset: "rose-editorial"
    bg: #FCF7F8
    bgDeep: #F5EAED
    surface: #FFFFFF
    border: #E3CFD5
    text: #1F1216
    muted: #6D5159
    accent: #BE123C
    accentText: #FFFFFF
  }

  look {
    navbar: "brutalist-bar"
    hero: "magazine-cover"
    filters: "solid-blocks"
    products: "editorial-rows"
    promo: "brutalist-poster"
    newsletter: "brutalist-box"
    footer: "bordered-grid"
    density: "comfortable"
    corners: "sharp"
    surface: "bordered"
    fontStyle: "serif"
  }

  hero {
    eyebrow: "Issue 14 · Autumn 2026"
    title: "Notes on making software people actually keep."
    desc: "Long-form essays, field interviews, and visual teardowns from designers, engineers, and independent publishers."
    cta: "Read Issue 14"
    secondary: "Print Edition"
  }

  products {
    Why Interfaces Became So Loud   | design  | 0 | 8 min  | #BE123C | book    | Lead
    Deterministic Layout Thinking   | systems | 0 | 12 min | #881337 | code    | Deep Dive
    The Craft of Print Spacing      | design  | 0 | 6 min  | #9F1239 | design  | Essay
    Zero-Dependency Web Tools       | systems | 0 | 9 min  | #1E293B | server  | Tech
    Slow Publishing in 2026         | culture | 0 | 7 min  | #9F1239 | book    | Column
    Small Teams, Sharp Products     | culture | 0 | 10 min | #4C0519 | spark   | Interview
  }

  promo {
    eyebrow: "Print Annual"
    title: "Collector Hardcover — Volume 03"
    desc: "220 pages of uncoated archival stock gathering the year's sharpest essays and diagrams."
    price: 38
    cta: "Order Print"
  }

  newsletter {
    title: "One essay every Sunday"
    desc: "Read by 24,000 designers, founders, and builders."
    placeholder: "reader@domain.com"
    cta: "Subscribe"
  }

  footer {
    Read    | Latest, Issues, Topics, Archive
    About   | Manifesto, Authors, Print Stockists
    Connect | RSS, Newsletter, Masthead
  }
  copy: "© 2026 Signal Press"
}`,
  },

  event: {
    id: "event",
    name: "FormConf",
    shortLabel: "Event",
    kind: "event",
    badge: "Conference",
    desc: "Bold conference landing page with duotone hero, passes & seat booking.",
    source: `// FormConf 2026 — Design & Engineering Summit
app FormConf {
  kind: "event"
  brand: "FormConf"
  announce: "October 15–17, 2026 · Amsterdam · Early-bird passes close Friday"
  currency: "$"
  nav: ["Speakers", "Schedule", "Passes", "Venue"]
  filters: ["All Passes", "In-Person", "Workshop", "Remote"]

  theme {
    preset: "noir-gold"
    bg: #0B0A08
    bgDeep: #050504
    surface: #171410
    border: #322C22
    text: #FBF7EE
    muted: #A89F8D
    accent: #EAB308
    accentText: #0B0A08
  }

  look {
    navbar: "split-cta"
    hero: "duotone-poster"
    filters: "pill-bar"
    products: "pricing-columns"
    promo: "ticket-cutout"
    newsletter: "floating-bar"
    footer: "cta-lead"
    density: "comfortable"
    corners: "rounded"
    surface: "elevated"
    fontStyle: "display"
  }

  hero {
    eyebrow: "Oct 15–17 · Amsterdam"
    title: "Where design craft meets deterministic engineering."
    desc: "Three days of live workshops, sharp talks, and studio critiques with 600 builders shaping the next decade of software."
    cta: "Get Passes"
    secondary: "Group Tickets"
  }

  products {
    Livestream Access Pass    | remote    | 79  | 3 Days | #A8A29E | globe  | Online
    Conference Full Pass      | in-person | 390 | Main   | #EAB308 | ticket | Early
    Hands-On Systems Workshop | workshop  | 590 | Lab    | #D97706 | stage  | Limited
    VIP Speaker Dinner Pass   | in-person | 890 | All    | #FBBF24 | spark  | 12 Left
  }

  promo {
    eyebrow: "Team Offer"
    title: "Bring 4 Builders, Save 25%"
    desc: "Group invoice, reserved front seating, and private workshop Q&A included for product teams."
    price: 1170
    cta: "Claim Team Pack"
  }

  newsletter {
    title: "Speaker announcements"
    desc: "New sessions and after-party drops first."
    placeholder: "you@team.com"
    cta: "Notify Me"
  }

  footer {
    Summit  | Speakers, Schedule, Workshops, Passes
    Attend  | Venue, Hotels, Accessibility, Code of Conduct
    Contact | Sponsors, Press, Team Tickets
  }
  copy: "© 2026 FormConf Amsterdam"
}`,
  },

  docs: {
    id: "docs",
    name: "PulseKit",
    shortLabel: "Docs",
    kind: "docs",
    badge: "Material 3",
    desc: "Material Design 3 docs & UI kit with docked sidebar rail & ⌘K bar.",
    source: `// PulseKit — Material 3 Inspired UI Component Docs
app PulseKit {
  kind: "docs"
  brand: "PulseKit"
  announce: "v3.2 released — 62 responsive variants, WCAG AA verified & zero runtime bloat"
  currency: "$"
  nav: ["Overview", "Components", "Tokens", "Patterns"]
  filters: ["All Guides", "Layout", "Inputs", "Feedback", "Theme"]

  theme {
    preset: "material-blue"
    bg: #F7F9FC
    bgDeep: #EBF1FA
    surface: #FFFFFF
    border: #D0D9E8
    text: #101828
    muted: #475467
    accent: #0B57D0
    accentText: #FFFFFF
  }

  look {
    navbar: "sidebar-rail"
    hero: "material-tonal"
    filters: "material-chips"
    products: "material-elevated"
    promo: "material-tonal-bar"
    newsletter: "material-filled"
    footer: "status-bar"
    density: "comfortable"
    corners: "rounded"
    surface: "elevated"
    fontStyle: "sans"
  }

  hero {
    eyebrow: "Design System · v3.2"
    title: "Accessible components engineered for every viewport."
    desc: "Explore tonal surfaces, fluid typography, touch-safe targets, and composable grid patterns proven across mobile, tablet, and desktop."
    cta: "Browse Guides"
    secondary: "Changelog"
  }

  products {
    Adaptive Grid System    | layout   | 0 | Core | #0B57D0 | code   | Stable
    Navigation & Drawers    | layout   | 0 | M3   | #1D4ED8 | design | New
    Buttons & Tonal Chips   | inputs   | 0 | AA   | #2563EB | spark  | Core
    Search & Command Palette| inputs   | 0 | ⌘K   | #0284C7 | server | Popular
    Toasts & Status Banners | feedback | 0 | Live | #0F766E | shield | Stable
    Color & Contrast Tokens | theme    | 0 | WCAG | #1E40AF | chart  | Guide
  }

  promo {
    eyebrow: "Zero Dependencies"
    title: "Drop-in semantic HTML & @layer CSS"
    desc: "Every pattern exports clean standalone code with zero bundle lock-in or framework churn."
    cta: "Read Quickstart"
  }

  newsletter {
    title: "Release digest"
    desc: "New components, accessibility notes, and token specs."
    placeholder: "you@engineering.dev"
    cta: "Subscribe"
  }

  footer {
    System    | Tokens, Typography, Layout, Accessibility
    Resources | Examples, Playground, GitHub, Changelog
  }
  copy: "© 2026 PulseKit Open UI"
}`,
  },
};

export function getStarterTemplateList() {
  return Object.values(STARTER_TEMPLATES).map(({ id, name, shortLabel, kind, badge, desc }) => ({
    id, name, shortLabel, kind, badge, desc,
  }));
}

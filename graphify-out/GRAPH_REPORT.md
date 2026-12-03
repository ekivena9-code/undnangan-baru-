# Graph Report - attar2  (2026-12-03)

## Corpus Check
- Large corpus: 240 files · ~507,469 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder.

## Summary
- 1226 nodes · 3365 edges · 55 communities (43 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 33 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Admin UI Forms & Content Tabs
- Admin Commerce & Order Pages
- Supabase Schema & Indexes
- Site Data Snapshot & Navigation
- Guestbook & Check-In Admin
- Media Library & Section Editing
- React Template Markups
- Cloned Page Runtime Services
- Project Dependencies & E2E Config
- Content Build Scripts
- Section Media & Preview
- Admin Auth & Layout
- QA Browser Capture Scripts
- QA Admin Flow Scripts
- Homepage Section Components
- Product & Engineering Guidelines
- Page Asset Indexing
- QA Image Asset Scripts
- Supabase Client & Manual Activation QA
- Page Editor Tabs & Hooks
- Storage Asset Scan Scripts
- Page Editor Types & Drafts
- TypeScript Config
- Home JSX Generation
- QA Media Types Scripts
- Storage Upload Scripts
- QA Commerce Sync Scripts
- Invitation Create/Edit Flow
- Page Section Parser
- QA Checkout Flow
- QA Templates Responsive
- Custom Preview Generation
- Seed SQL Generation
- QA replace_site_data Scripts
- Checkout Edge Functions
- QA Media Fonts
- Image Tab Categories
- QA Templates Crawler
- WordPress Clone SPA Shell
- QA Pages Responsive
- jQuery Compatibility & Countdown
- Watercolor Tab Verification
- Password Change Page
- Payment Review Page
- MCP E2E Config
- Editor Ownership Concepts
- Admin Dashboard Concepts

## God Nodes (most connected - your core abstractions)
1. `useDatabase()` - 87 edges
2. `react` - 85 edges
3. `lucide-react` - 52 edges
4. `react-router-dom` - 40 edges
5. `Field()` - 39 edges
6. `PageRecord` - 38 edges
7. `resolveMediaRef()` - 35 edges
8. `setDatabase()` - 34 edges
9. `assetUrl()` - 34 edges
10. `PageHeader()` - 33 edges

## Surprising Connections (you probably didn't know these)
- `CheckInPage()` --indirect_call--> `isInvitation()`  [INFERRED]
  src/admin/pages/CheckInPage.tsx → src/utils/invitations.ts
- `InvitationDraft` --references--> `PageRecord`  [EXTRACTED]
  src/admin/pages/InvitationEditorPage.tsx → src/data/types.ts
- `ContentTabProps` --references--> `PageRecord`  [EXTRACTED]
  src/admin/pages/page-editor/ContentTab.tsx → src/data/types.ts
- `PageEditorOptions` --references--> `PageRecord`  [EXTRACTED]
  src/admin/pages/page-editor/usePageEditor.ts → src/data/types.ts
- `LayarSapaPage()` --indirect_call--> `isInvitation()`  [INFERRED]
  src/pages/LayarSapaPage.tsx → src/utils/invitations.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Coding Guidelines as a Whole** — claude_think_before_coding, claude_simplicity_first, claude_surgical_changes, claude_goal_driven_execution [EXTRACTED 1.00]
- **Verified Transfer to Editing Access Flow** — product_payment_proof_upload, product_admin_transfer_verification, product_customer_account_activation, product_existing_admin_editor [EXTRACTED 1.00]
- **Offline WordPress Clone SPA Shell** — index_spa_shell, index_clone_styles, index_cloned_wp_scripts, index_fetch_interceptor [INFERRED 0.85]

## Communities (55 total, 12 thin omitted)

### Community 0 - "Admin UI Forms & Content Tabs"
Cohesion: 0.06
Nodes (71): lucide-react, react-router-dom, blank, CategoriesPage(), ContentTab(), ContentTabProps, DetailsCard(), AnnouncementTab() (+63 more)

### Community 1 - "Admin Commerce & Order Pages"
Cohesion: 0.08
Nodes (72): blank, CustomersPage(), DashboardPage(), MONTHS, FilterStatus, InvitationsPage(), blank, OrdersPage() (+64 more)

### Community 2 - "Supabase Schema & Indexes"
Cohesion: 0.05
Nodes (56): footer_links_column_idx, media_type_idx, orders_status_idx, orders_template_idx, pages_category_idx, pages_sort_order_idx, public.categories, public.customers (+48 more)

### Community 3 - "Site Data Snapshot & Navigation"
Cohesion: 0.05
Nodes (60): NavigationPage(), newId(), categories, customers, fontFiles, footer, media, mediaUrls (+52 more)

### Community 4 - "Guestbook & Check-In Admin"
Cohesion: 0.08
Nodes (56): useAdminSession(), CheckInPage(), csvCell(), errorText(), IDENTITY_OPTIONS, QrThumb(), Tab, thankYouText() (+48 more)

### Community 5 - "Media Library & Section Editing"
Cohesion: 0.08
Nodes (47): blank, MediaPage(), TYPE_META, URL_FIELD, countdownInputValue(), countdownTimestamp(), FONT_OPTIONS, HEADING_GROUP_ORDER (+39 more)

### Community 6 - "React Template Markups"
Cohesion: 0.05
Nodes (3): react, MarkupProps, reactTemplateMarkups

### Community 7 - "Cloned Page Runtime Services"
Cohesion: 0.09
Nodes (40): PageRecord, ReactPageProps, initAnimations(), disableDeadLinks(), HOME_DEAD_LINKS, applyGuestName(), normalize(), activateClonedPage() (+32 more)

### Community 8 - "Project Dependencies & E2E Config"
Cohesion: 0.06
Nodes (43): dependencies, lucide-react@^0.468.0, qrcode@^1.5.4, react@^18.3.1, react-dom@^18.3.1, react-router-dom@^6.28.0, @types/qrcode@^1.5.6, @zxing/browser@^0.2.1 (+35 more)

### Community 9 - "Content Build Scripts"
Cohesion: 0.07
Nodes (16): copy_css(), css_relative_urls(), find_post_css(), first_image(), load_page(), rewrite(), sanitize(), write_page() (+8 more)

### Community 10 - "Section Media & Preview"
Cohesion: 0.11
Nodes (36): Actions(), AudioCard(), ImageCard(), isHidden(), overrideOf(), providerLabel(), replacementOf(), ROLE_LABEL (+28 more)

### Community 11 - "Admin Auth & Layout"
Cohesion: 0.18
Nodes (21): AdminApp(), AdminLayout(), GROUPS, NavGroup, ADMIN_EMAIL, AdminSession, getSession(), login() (+13 more)

### Community 12 - "QA Browser Capture Scripts"
Cohesion: 0.08
Nodes (10): playwright-core, labels, heading, errors, btn, errors, routes, fails (+2 more)

### Community 13 - "QA Admin Flow Scripts"
Cohesion: 0.08
Nodes (22): categoryCard, customerRow, dialog, errors, go(), headingInput, homeTitleInput, menuLabels (+14 more)

### Community 14 - "Homepage Section Components"
Cohesion: 0.23
Nodes (11): AboutSection(), CatalogSection(), FaqSection(), HeroSection(), HiddenSection(), HomeHeaderSection(), ProductSection(), TestimonialsSection() (+3 more)

### Community 15 - "Product & Engineering Guidelines"
Cohesion: 0.10
Nodes (16): Admin Verification of Received Funds, bydreamy, Customer Account Activation After Verification, Digital Wedding Invitation, Existing Admin Editor for Invitations, Invitation Email Delivery, Manual Bank Transfer Payment, Payment Proof Upload (+8 more)

### Community 16 - "Page Asset Indexing"
Cohesion: 0.26
Nodes (21): addToBucket(), Bucket, bucketsToGroups(), cleanUrl(), collectCssBackgrounds(), collectPageImages(), collectSectionMedia(), collectSettingsUrls() (+13 more)

### Community 17 - "QA Image Asset Scripts"
Cohesion: 0.10
Nodes (17): allSectionImages, coverSection, cssRow, decorativeLeak, errors, firstSection, firstSectionCard, htmlRow (+9 more)

### Community 18 - "Supabase Client & Manual Activation QA"
Cohesion: 0.11
Nodes (13): @supabase/supabase-js@2.119.2, @supabase/supabase-js, db, env, ids, pages, rows, admin (+5 more)

### Community 19 - "Page Editor Tabs & Hooks"
Cohesion: 0.17
Nodes (16): AdvancedTab(), ImagesTab(), PublicationCard(), SeoTab(), TechnicalCard(), cssCache, loadCss(), usePageAssets() (+8 more)

### Community 20 - "Storage Asset Scan Scripts"
Cohesion: 0.12
Nodes (17): addRef(), ASSET_RE, byTop, files, manifest, missing, normalize(), OUT_DIR (+9 more)

### Community 21 - "Page Editor Types & Drafts"
Cohesion: 0.18
Nodes (13): AdvancedTabProps, DetailsCardProps, PublicationCardProps, SeoTabProps, emptyDraft, PageDraft, SectionCountdown, SectionHeading (+5 more)

### Community 22 - "TypeScript Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 23 - "Home JSX Generation"
Cohesion: 0.17
Nodes (16): ATTR_NAMES, BOOLEAN_ATTRS, convert(), decode(), html, lines, NAMED_ENTITIES, NUMERIC_ATTRS (+8 more)

### Community 24 - "QA Media Types Scripts"
Cohesion: 0.12
Nodes (11): cleanup, dialog, docRow, errors, fileRow, fontRow, report, results (+3 more)

### Community 25 - "Storage Upload Scripts"
Cohesion: 0.13
Nodes (15): CONCURRENCY, encodePath(), env, errors, limit, manifest, queue, ROOT (+7 more)

### Community 26 - "QA Commerce Sync Scripts"
Cohesion: 0.13
Nodes (11): brokenPath, createOrder(), dialogs, dlg, dpOrder, dpRow, errors, go() (+3 more)

### Community 27 - "Invitation Create/Edit Flow"
Cohesion: 0.25
Nodes (12): InvitationCreatePage(), InvitationDraft, InvitationEditorPage(), InvitationEditorTab, fillPlaceholders(), GreetingTemplate, InvitationShareModal(), TEMPLATES (+4 more)

### Community 28 - "Page Section Parser"
Cohesion: 0.28
Nodes (15): appendEditableTextTargets(), childPath(), cleanText(), collectGalleryUrls(), collectSectionLinks(), EDITABLE_TEXT_TARGETS, groupWeddingGiftHeadings(), labelImages() (+7 more)

### Community 29 - "QA Checkout Flow"
Cohesion: 0.14
Nodes (11): admin, BASE, CHROME, created, env, PROOF_PNG, resolveRecoveryUrl(), results (+3 more)

### Community 30 - "QA Templates Responsive"
Cohesion: 0.15
Nodes (10): issues, pages, root, templates, widths, bytes, manifest, PUBLIC (+2 more)

### Community 31 - "Custom Preview Generation"
Cohesion: 0.17
Nodes (11): couples, existingIds, htmlDir, migrationPath, pages, pagesJsonPath, root, rows (+3 more)

### Community 32 - "Seed SQL Generation"
Cohesion: 0.20
Nodes (6): bundlePath, json(), lines, q(), ROOT, strArray()

### Community 33 - "QA replace_site_data Scripts"
Cohesion: 0.20
Nodes (4): admin, env, results, TABLES

### Community 35 - "QA Media Fonts"
Cohesion: 0.22
Nodes (6): errors, firstFont, fontName, report, results, sample

### Community 36 - "Image Tab Categories"
Cohesion: 0.25
Nodes (8): CATEGORY_META, CATEGORY_ORDER, Filter, ImagesTabProps, SectionImagesProps, SectionInfo, ImageCategory, PageImageGroup

### Community 37 - "QA Templates Crawler"
Cohesion: 0.25
Nodes (7): bad, outDir, pages, results, root, routes, templates

### Community 38 - "WordPress Clone SPA Shell"
Cohesion: 0.29
Nodes (7): Cloned WordPress/Elementor Stylesheet Bundle, Cloned WordPress Plugin Scripts, window.fetch Interceptor for get_realtime_comments, Guestbook Realtime-Comments Polling of admin-ajax.php, Native window.fetch Implementation, Module Entry /src/main.tsx, SPA HTML Shell with #root

### Community 39 - "QA Pages Responsive"
Cohesion: 0.29
Nodes (6): bad, outDir, report, root, targets, widths

### Community 40 - "jQuery Compatibility & Countdown"
Cohesion: 0.47
Nodes (5): CountdownHost, installJQueryCompat(), JQueryStatic, pad(), startCountdown()

### Community 41 - "Watercolor Tab Verification"
Cohesion: 0.67
Nodes (3): fails, ok(), run()

### Community 42 - "Password Change Page"
Cohesion: 0.83
Nodes (3): changePassword(), PasswordField(), PasswordPage()

### Community 43 - "Payment Review Page"
Cohesion: 0.67
Nodes (3): PAYMENT_LABEL, PaymentsPage(), reviewPaymentProof()

## Knowledge Gaps
- **11 isolated node(s):** `npx`, `Digital Wedding Invitation`, `Pengaturan Admin Bank-Account Settings`, `Supabase Auth`, `Postgres RLS` (+6 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 421 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `playwright-core` connect `QA Browser Capture Scripts` to `QA Media Fonts`, `QA Templates Crawler`, `QA Pages Responsive`, `Project Dependencies & E2E Config`, `Watercolor Tab Verification`, `QA Admin Flow Scripts`, `QA Image Asset Scripts`, `Supabase Client & Manual Activation QA`, `QA Media Types Scripts`, `QA Commerce Sync Scripts`, `QA Checkout Flow`, `QA Templates Responsive`?**
  _High betweenness centrality (0.184) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `useDatabase()` (e.g. with `getDatabase()` and `subscribe()`) actually correct?**
  _`useDatabase()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `npx`, `Digital Wedding Invitation`, `Pengaturan Admin Bank-Account Settings` to the rest of the system?**
  _11 weakly-connected nodes found - possible missing edges._
- **Should `Admin UI Forms & Content Tabs` be split into smaller, more focused modules?**
  _Cohesion score 0.06019766397124888 - nodes in this community are weakly interconnected._
- **Why does `react` connect `React Template Markups` to `Admin UI Forms & Content Tabs`, `Admin Commerce & Order Pages`, `Site Data Snapshot & Navigation`, `Guestbook & Check-In Admin`, `Media Library & Section Editing`, `Image Tab Categories`, `Cloned Page Runtime Services`, `Project Dependencies & E2E Config`, `Section Media & Preview`, `Admin Auth & Layout`, `Password Change Page`, `Payment Review Page`, `Homepage Section Components`, `Page Editor Tabs & Hooks`, `Page Editor Types & Drafts`, `Invitation Create/Edit Flow`?**
  _High betweenness centrality (0.174) - this node is a cross-community bridge._
- **Should `Admin Commerce & Order Pages` be split into smaller, more focused modules?**
  _Cohesion score 0.07907310081223125 - nodes in this community are weakly interconnected._
- **Why does `@supabase/supabase-js` connect `Supabase Client & Manual Activation QA` to `QA replace_site_data Scripts`, `Site Data Snapshot & Navigation`, `Project Dependencies & E2E Config`, `Admin Auth & Layout`, `QA Checkout Flow`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
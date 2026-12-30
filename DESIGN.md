# Ebee UI Design System

This document describes the **actual** design system used across the Ebee React frontend. It is a light-themed admin dashboard built on shadcn/ui + Tailwind CSS.

---

## 1. Visual Theme

- **Mode:** Light
- **Page background:** `bg-gray-50`
- **Card surface:** white (`bg-card`)
- **Sidebar:** white, with pale green (`bg-sidebar-rail`) only behind the page you are on
- **Green is for meaning:** the main action, the current page, and data in charts (`brand-green-mid`). Large backgrounds and decorative icons stay neutral
- **Primary accent:** brand green (`bg-primary`, `text-primary`, `text-brand-green-deep`)
- **Typography:** Outfit (body) + Geist Mono (code) — `@fontsource-variable/outfit`, `@fontsource-variable/geist-mono`
- **Base radius:** `--radius: 0.625rem` (rounded-xl cards, rounded-lg buttons)

---

## 2. Color Tokens

Use Tailwind/shadcn semantic tokens where possible. The app currently mixes semantic tokens with a few literal gray utilities.

### Semantic tokens (preferred)
- `bg-background` / `bg-card` — surfaces
- `bg-muted` / `bg-surface` — subtle fills
- `text-foreground` / `text-muted-foreground` — text hierarchy
- `border-border` / `border-hairline-soft` — dividers and table borders
- `bg-primary` / `text-primary` — primary actions and accents
- `bg-destructive` / `text-destructive` — errors

### Legacy literal colors still in use
- `bg-gray-50` — page background (standard)
- `hover:bg-gray-50` — table row hover (standard)
- `border-hairline-soft` — table/divider border (standard)
- Avoid introducing new `bg-gray-*` / `text-gray-*` values; map them to semantic tokens instead.

---

## 3. Layout

### Page wrapper
Most pages use:

```tsx
<div className="flex flex-col h-full overflow-hidden">
```

Use this when the page contains a scrollable table or list. For simple form/settings pages, `space-y-6` with a `max-w-*` constraint is acceptable.

### Header
Standard page header:

```tsx
<div className="flex items-center justify-between gap-4 pb-4">
  <div>
    <h2 className="text-lg font-semibold">Page Title</h2>
    <p className="text-sm text-muted-foreground">Short description</p>
  </div>
  <Button size="sm" className="h-8 gap-1.5">Action</Button>
</div>
```

### Spacing
- Section gaps: `space-y-6` or `gap-4`/`gap-6`
- Card internal padding: `p-4` (default)
- Form field gaps: `space-y-1.5` + default `<Label>`

---

## 4. Typography

Fonts and sizes are set in one place, `src/styles/typography.css`. Change them there.

| Role | Class | Size |
|------|-------|------|
| Main thing on a page (an order number) | `type-title` | 24px semibold |
| Page title, record name | `type-page-title` | 20px semibold |
| Section, dialog and card titles | `type-section` | 16px semibold |
| Titles inside a card | `type-card-title` | 14px semibold |
| Body, table and form text | `text-sm` | 14px |
| Captions and labels | `text-xs` | 12px |

`DialogTitle`, `SheetTitle` and `CardTitle` already have their size; don't override it.
The Login heading and the Dashboard greeting are the only display headings.

### Fonts
- **Body:** `Outfit` (variable sans-serif, weights 100–900) — clean modern sans, inspired by animate-ui.
- **Code / data:** `Geist Mono` (monospace) — compact for tabular figures and code.
- **Display:** `Outfit` (same as body) — no separate display font; weight/letter-spacing handle hierarchy.

### Prose / rich text
Rich text sections use the `prose` class from `@tailwindcss/typography` plugin:

```tsx
<div className="prose prose-sm max-w-none">
```

Avoid arbitrary font sizes like `text-[11px]`; prefer `text-xs`.

---

## 5. Components

### Buttons

Default small action button:

```tsx
<Button size="sm" className="h-8 gap-1.5">
  <Icon className="h-4 w-4" />
  Label
</Button>
```

Icon button (compact):

```tsx
<Button variant="ghost" size="icon" className="size-7">
  <Icon className="h-4 w-4" />
</Button>
```

- Use `size="sm"` for primary actions.
- Use `variant="outline"` for secondary actions.
- Use `variant="ghost" size="icon" className="size-7"` for row/inline icon actions.

### Cards

Default content card:

```tsx
<Card>
  <CardContent className="p-4">
    {/* content */}
  </CardContent>
</Card>
```

- Default `CardContent` padding: `p-4`.
- Use `p-5` or `p-6` only for spacious profile/settings cards.

### Tables

Use the shadcn/ui `Table` components wrapped in a rounded border container. Reference the **Orders page** style as canonical:

```tsx
<div className="overflow-hidden rounded-xl border border-border/50">
  <Table>
    <TableHeader>
      <TableRow className="bg-muted/30">
        <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          Column
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody className="[&_tr:last-child]:border-0">
      <TableRow className="group">
        <TableCell className="px-6 py-4 text-sm">Value</TableCell>
        <TableCell className="px-6 py-4 text-right tabular-nums">123</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</div>
```

Pattern summary:
| Element | Classes |
|---------|---------|
| Table wrapper | `overflow-hidden rounded-xl border border-border/50` |
| TableHeader row | `bg-muted/30` |
| TableHead | `px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground` |
| TableBody | `[&_tr:last-child]:border-0` |
| TableRow (body) | `group` (base row handles borders: `border-b border-hairline-soft hover:bg-gray-50`) |
| TableCell | `px-6 py-4` + alignment + `tabular-nums` for numeric values |

For empty states inside tables:

```tsx
<TableRow>
  <TableCell colSpan={N} className="px-6 py-8 text-center text-sm text-muted-foreground">
    <EmptyState icon={Icon} title="No items found" size="sm" />
  </TableCell>
</TableRow>
```

### Badges

Status badges typically use `variant="outline"` + custom color classes:

```tsx
<Badge
  variant="outline"
  className={isActive ? 'border-brand-green/30 text-brand-green-deep' : 'border-destructive/30 text-destructive'}
>
  {label}
</Badge>
```

Prefer mapping statuses to small helper functions (e.g., `getStatusBadge`) rather than inline ternaries.

### Forms

Standard field wrapper:

```tsx
<div className="space-y-1.5">
  <Label htmlFor="name">Name</Label>
  <Input id="name" className="h-8 text-sm" />
</div>
```

- Default input height: `h-10` for primary forms, `h-8 text-sm` for compact filters.
- Label: default `<Label>` component.

### Modals / Dialogs

Simple modal:

```tsx
<Dialog>
  <DialogContent className="sm:max-w-md">
    <DialogHeader>
      <DialogTitle>Title</DialogTitle>
    </DialogHeader>
    {/* body */}
    <DialogFooter>
      <Button variant="outline" size="sm">Cancel</Button>
      <Button size="sm" className="h-8">Save</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

Standard modal widths:
- Forms / confirmations: `sm:max-w-md`
- Detail views: `sm:max-w-3xl`

Avoid `p-0 gap-0` custom shells unless the modal truly needs a full-bleed layout.

### Metric / Stat Cards

Use the provided `MetricCard` component:

```tsx
<MetricCard
  icon={Icon}
  iconColor="bg-primary"
  label="Label"
  value={value}
/>
```

- Use default size for primary stats.
- Use `size="sm"` for compact inline stats.

---

## 6. Page-Specific Patterns

### List pages (Orders, Agents, Customers, Commissions, etc.)

```tsx
<div className="flex flex-col h-full overflow-hidden">
  {/* header */}
  <div className="flex items-center justify-between gap-4 pb-4">...</div>

  {/* optional stats */}
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pb-4">...</div>

  {/* scrollable table */}
  <div className="flex-1 overflow-y-auto min-h-0">
    <Card className="border-0 overflow-visible">
      <CardContent className="p-0">
        <Table>...</Table>
      </CardContent>
    </Card>
  </div>

  {/* pagination */}
  <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
    ...
  </div>
</div>
```

### Settings / config pages

```tsx
<div className="space-y-6 max-w-3xl">
  <div className="flex items-center gap-3">
    <Icon className="h-5 w-5 text-primary" />
    <div>
      <h2 className="text-lg font-semibold">Title</h2>
      <p className="text-sm text-muted-foreground">Description</p>
    </div>
  </div>

  <Card>
    <CardContent className="p-4">...</CardContent>
  </Card>
</div>
```

### Product Detail Page (Salesforce-record style)

The product detail page follows a **record page** pattern with a sidebar-less, tab-driven layout.

**Page structure:**
```tsx
<div className="h-full flex flex-col">
  {/* Top bar (breadcrumb + actions) */}
  <div className="flex items-center justify-between shrink-0 mb-2">...</div>

  <hr className="border-border mb-4" />

  {/* Record header */}
  <div className="flex items-start justify-between shrink-0 mb-4 py-3">...</div>

  {/* Icon-only tabs */}
  <div className="flex shrink-0 border-t border-b border-border/50 mb-4 bg-card">...</div>

  {/* Scrollable tab body */}
  <div className="flex-1 min-h-0 flex flex-col">...</div>
</div>
```

**Top bar:**
```tsx
<div className="flex items-center justify-between shrink-0 mb-2">
  <div className="flex items-center gap-1.5 text-sm">
    <button onClick={() => navigate('/products')} className="text-muted-foreground hover:text-foreground transition-colors">
      <ChevronRightIcon size={14} className="rotate-180" />
    </button>
    <span className="text-foreground">{product.name}</span>
  </div>
  <div className="flex items-center gap-2">
    <Button size="sm" className="h-8 gap-1 rounded-md">Edit</Button>
    <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-md">Stock</Button>
  </div>
</div>
```

**Record header (image + text + badge):**
```tsx
<div className="flex items-start justify-between shrink-0 mb-4 py-3">
  <div className="flex items-start gap-5">
    <div className="flex size-36 items-center justify-center rounded-xl bg-gradient-to-br from-brand-green to-brand-green-deep text-white shadow-sm overflow-hidden shrink-0">
      {/* image or fallback icon */}
    </div>
    <div className="min-w-0 space-y-1">
      <h1 className="text-xl font-semibold text-foreground tracking-tight">Name</h1>
      <p className="text-xs text-muted-foreground font-medium">ItemCode - Category</p>
    </div>
  </div>
  <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-medium border-brand-green/30 text-brand-green-deep">
    Active
  </Badge>
</div>
```

**Icon-only tabs:**
```tsx
<div className="flex shrink-0 border-t border-b border-border/50 mb-4 bg-card">
  {tabs.map(tab => (
    <button
      key={tab.key}
      onClick={() => setSearchParams({ tab: tab.key })}
      className={`flex-1 flex items-center justify-center py-2 rounded-lg transition-colors ${
        isActive
          ? 'text-brand-green-deep bg-brand-green/10'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
      }`}
    >
      {Icon ? <Icon size={22} /> : <span className="text-sm font-medium">{tab.label}</span>}
    </button>
  ))}
</div>
```

**Metadata / description list (basic info, pricing, timestamps):**
```tsx
<dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
  <dt className="text-sm font-medium text-muted-foreground self-center flex items-center gap-2.5">
    <span className="text-muted-foreground/40 font-mono">-</span> Label
  </dt>
  <dd className="text-sm text-foreground font-medium">Value</dd>
</dl>
```

Specifications section within metadata uses the same grid with a section header:
```tsx
<dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1">Specifications</dt>
```

**Inventory stat cards:**
```tsx
<div className="grid grid-cols-4 gap-2 px-5 pt-5">
  <Card>
    <CardContent className="p-4 text-center">
      <p className="text-2xl font-bold text-foreground">{value}</p>
      <p className="text-xs font-medium text-muted-foreground mt-1 uppercase tracking-wide">Label</p>
    </CardContent>
  </Card>
</div>
```

**Sub-tables (cost layers, stock history):**
Cost layers use a regular `<table>` with `bg-card border border-border rounded-xl overflow-hidden` wrapper. Stock history follows the standard Orders-page table pattern. Both use `PaginationBar` for pagination.

**Pagination bar:**
```tsx
<div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground px-5 bg-card">
  <p>Page {page + 1} of {totalPages}</p>
  <div className="flex items-center gap-1">
    <Button variant="outline" size="sm" className="h-8">Previous</Button>
    {/* page number buttons */}
    <Button variant="outline" size="sm" className="h-8">Next</Button>
  </div>
</div>
```

---

## 7. Do's and Don'ts

### Do
- Use shadcn/ui components from `src/components/ui`.
- Use semantic Tailwind tokens (`bg-card`, `text-muted-foreground`, `border-border`).
- Use `flex flex-col h-full overflow-hidden` for scrollable list pages.
- Use `CardContent className="p-4"` as the default.
- Use `size="sm"` buttons with `h-8` for page actions.
- Use the standard table row style for all data rows.
- Use `toast.success()` / `toast.error()` from `@/lib/toast` for server action feedback.

### Don't
- Don't import toast from `'@//lib/toast'` (typo path).
- Don't introduce new literal `bg-gray-*` / `text-gray-*` colors.
- Don't use arbitrary font sizes like `text-[11px]`.
- Don't inline the same `<tr>` class string in every page — prefer a shared constant or `TableRow` component.
- Don't mix `size="icon"` + manual size classes with `size="icon-sm"` for the same use case.
- Don't use `p-0 gap-0` modal shells for simple forms.

---

## 8. Agent Prompt Guide

When generating new pages:

1. **Layout:** "Use `flex flex-col h-full overflow-hidden` wrapper for list pages."
2. **Header:** "Page title `text-lg font-semibold`, description `text-sm text-muted-foreground`."
3. **Cards:** "White card, `CardContent className="p-4"`."
4. **Tables:** "Use shadcn/ui `Table` with `overflow-hidden rounded-xl border border-border/50` wrapper, `bg-muted/30` header row, `text-[10px] uppercase tracking-wider` header cells, `px-6 py-4` body cells, `[&_tr:last-child]:border-0` on tbody — see Orders page for reference."
5. **Buttons:** "Primary actions use `size="sm" className="h-8 gap-1.5"`."
6. **Badges:** "Status badges use `variant="outline"` + semantic color classes."
7. **Loading:** "Use `SkeletonStat`, `SkeletonCard`, or `SkeletonTable` from `@/components/ui/skeleton`."
8. **Empty state:** "Use `EmptyState` component with `size="sm"` inside tables."

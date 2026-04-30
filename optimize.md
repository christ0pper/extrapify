# Optimization Notes

## Goal

This document explains:

1. How the React/Next.js webpage was optimized for better performance.
2. How the page structure and styling were fixed when the UI was not matching the requested layout.

---

## 1. What Was Wrong Initially

There were two main classes of problems:

### A. The page structure was not matching the requested UI

The requested UI was a clean, well-structured landing page plus a docs page, but the project had gone through a migration from an older Vite/React Router layout into a Next.js App Router project.

Because of that, the codebase had:

- old Vite-era files mixed with new Next.js files
- duplicated concepts between `src/` and the new `app/` + `components/` structure
- styling that looked partially broken or unpolished
- docs rendering that had the right content, but not always the expected visual quality

### B. Too much client-side work

Some components that could have been mostly static were being hydrated on the client. That increases JavaScript sent to the browser and slows initial page interactivity.

The main performance cost was on the docs page:

- full docs shell rendered as a client component
- interactive playground loaded immediately
- code blocks hydrated entirely just to support the copy button

---

## 2. How The Page Structure Was Fixed

### A. Moved the project toward a proper Next.js App Router structure

The active app now uses:

- `app/page.tsx` for the landing page
- `app/docs/page.tsx` for the docs route
- reusable UI pieces inside `components/landing/`
- shared helpers in `lib/`

This replaced the older Vite-style structure where routes and layout logic lived in `src/pages`, `src/App.tsx`, and `react-router-dom`.

### B. Aligned the live UI with the requested structure

The page was split into clear sections:

- `Nav`
- `Hero`
- `Problem`
- `Solution`
- `Example`
- `UseCases`
- `Pricing`
- `CTA`
- `Footer`

The docs page was also organized into:

- hero/header section
- quick start
- playground
- API reference
- code examples
- error handling
- notes and limitations

This structure matches the requested layout much more closely than the previous mixed app state.

### C. Fixed the broken visual system

The biggest styling issue was that Tailwind was not fully loading the intended design system. The page content existed, but the final visual result looked plain and inconsistent.

The key fix was updating `app/globals.css` to use the proper Tailwind v4 setup:

- `@import "tailwindcss";`
- `@config "../tailwind.config.ts";`

That restored:

- theme colors
- gradients
- shadows
- spacing utilities
- border styles
- typography tokens

Without that fix, the page structure was present but the design did not look like the requested UI.

### D. Fixed routing/dev environment issues

There were also project-level issues causing the app to behave incorrectly:

- stale Turbopack/dev cache
- a problematic custom `turbopack.root`
- a proxy path that was unnecessarily running on public routes

Fixes:

- removed the custom Turbopack root override from `next.config.ts`
- simplified `proxy.ts` so public routes were no longer affected
- cleared `.next/dev` and `.next/cache`

That stabilized `/` and `/docs` and removed the bad dev-state errors.

---

## 3. How The Webpage Was Optimized

### A. Reduced client-side rendering on the docs page

Originally, the docs page shell was a client component because it contained tabs and interactive content.

This was optimized by making the docs page mostly server-rendered and isolating only the interactive parts.

Result:

- less JavaScript sent to the browser
- less hydration work on load
- faster initial render of `/docs`

### B. Split the playground into a lazy-loaded client island

The playground is the heaviest interactive part of the docs page.

Instead of loading it immediately with the whole docs shell, it was moved behind a dynamic client boundary:

- `components/landing/DocsPlayground.tsx`

This means:

- the docs page can render immediately
- the playground loads after the main content
- users see useful content sooner

### C. Split code blocks into static rendering + tiny interactive copy control

Previously, an entire code block was a client component because of the copy button.

That meant every code example had to hydrate in the browser even though the code text itself is static.

This was refactored into smaller parts:

- `components/code-block/shared.ts`
- `components/code-block/CodeBlockFrame.tsx`
- `components/code-block/CopyButton.tsx`
- `components/ClientCodeBlock.tsx`

The improvement:

- syntax-rendered code can stay mostly static
- only the copy interaction needs client behavior
- less client-side work for pages with many code examples

### D. Isolated docs tab switching into a small client component

The code example tabs on the docs page were moved into:

- `components/landing/DocsCodeExamples.tsx`

That keeps the main docs page static while only the tab switcher remains interactive.

### E. Improved font loading

Fonts were moved to `next/font` in `app/layout.tsx`:

- `Inter`
- `JetBrains Mono`

Benefits:

- better loading behavior
- less layout shift risk
- more consistent typography

### F. Used Next.js navigation instead of full page reloads

Internal navigation was updated to use `next/link` where appropriate.

That improves:

- client-side route transitions
- perceived speed between internal pages
- prefetch behavior for linked routes like `/docs`

---

## 4. Files Most Involved In The Optimization

### Structure and routing

- `app/layout.tsx`
- `app/page.tsx`
- `app/docs/page.tsx`
- `next.config.ts`
- `proxy.ts`

### Styling

- `app/globals.css`
- `tailwind.config.ts`

### Docs performance work

- `components/landing/DocsPageClient.tsx`
- `components/landing/DocsPlayground.tsx`
- `components/landing/DocsCodeExamples.tsx`
- `components/landing/Playground.tsx`

### Code block optimization

- `components/CodeBlock.tsx`
- `components/ClientCodeBlock.tsx`
- `components/code-block/shared.ts`
- `components/code-block/CodeBlockFrame.tsx`
- `components/code-block/CopyButton.tsx`

---

## 5. Result

After the changes:

- the project structure is cleaner and aligned with Next.js App Router
- the page layout is much closer to the requested structure
- the visual system loads correctly
- the docs page sends less client-side JavaScript
- the heaviest interactive part of the docs page loads later instead of blocking the whole page
- code examples are cheaper to render than before

In short:

The page was fixed in two stages:

1. Restore the correct structure and styling so it looks like the requested UI.
2. Reduce unnecessary hydration and client-side work so it loads faster.

---

## 6. Remaining Optimization Opportunities

If more speed is needed later, the next steps would be:

- measure bundle size with an analyzer
- reduce icon imports further if needed
- defer below-the-fold sections even more aggressively
- optimize API route latency for extraction requests
- add caching where safe for external fetches

Those are secondary improvements. The biggest practical wins were already the docs shell split, lazy playground loading, and code-block hydration reduction.

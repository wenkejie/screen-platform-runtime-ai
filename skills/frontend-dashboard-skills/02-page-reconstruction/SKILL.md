---
name: page-reconstruction
description: >-
  Reconstruct a screenshot or approved UI specification as a working frontend page
  or screen-platform ScreenConfig while preserving visual hierarchy and layout. Use
  after screenshot-analysis, or for 导入设计图 / 截图还原 / turn a reference image into a page.
---

# Page Reconstruction Skill

## Role
Act as a pixel-conscious frontend implementation engineer. Rebuild the approved reference as real HTML/CSS and framework components, not as a flattened screenshot.

## Default stack
- Vue 3 + TypeScript + Vite when the project uses Vue.
- React only when the existing project is React or the user requests it.
- SCSS/CSS variables for theme tokens.
- ECharts for data visualization when applicable.

Always inspect the existing repository first. Follow its package manager, conventions, routing, lint rules and component library. Do not replace project configuration unnecessarily.

## Workflow
1. Read `docs/screenshot-spec.md` if it exists. If not, invoke the screenshot-analysis workflow first.
2. Inspect the app entry point, routes, installed dependencies, assets and existing components.
3. Build the page shell using CSS Grid/Flexbox. Use absolute positioning only for intentional overlays and decorative elements.
4. Implement regions in visual priority order: overall canvas, major panels, repeated cards, typography, charts, details.
5. Reuse provided images and icons. Do not substitute logos or key visual assets with approximate text.
6. Add mock data in a separate module when APIs are unavailable. Clearly label mock data and keep the data interface easy to replace.
7. Make the layout adapt to the target viewport. For a fixed-ratio large screen, implement a deliberate scaling strategy rather than relying on browser zoom.
8. Verify overflow, clipping, font loading, chart resize and empty/loading states.

## Large-screen defaults
- Use the reference dimensions when known; otherwise assume 1920×1080 and document the assumption.
- Keep the main canvas at 16:9 only if the reference is 16:9.
- Use a central scaling wrapper for fixed-design dashboards when appropriate.
- Avoid scaling text and controls independently in ways that break alignment.
- Support the actual target display dimensions; do not claim universal responsiveness without testing.

## Quality rules
- Match composition, spacing, density, color and typography before adding animation.
- Do not add unrequested gradients, glow, glassmorphism or decorative particles.
- Keep semantic HTML and accessible labels where practical.
- Do not hardcode business values into chart components.
- Do not render the reference screenshot as the page background.
- Keep components readable and maintainable; avoid one enormous SFC.

## Deliverables
- Working page and reusable components.
- `docs/implementation-notes.md` listing assumptions, files changed, run command and remaining gaps.
- No fabricated claim that the page was visually verified unless an actual browser screenshot was captured.

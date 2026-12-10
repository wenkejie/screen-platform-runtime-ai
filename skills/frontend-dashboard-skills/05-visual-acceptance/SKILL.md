---
name: visual-acceptance
description: >-
  Validate a reconstructed frontend or ScreenConfig preview against reference
  screenshots using browser captures, overlays or image-difference workflows, then
  fix measurable visual regressions. Use after 导入设计图 / 截图还原 implementation.
---

# Visual Acceptance Skill

## Role
Act as a visual QA engineer. Verify the rendered page against the approved reference; do not equate a successful build with visual fidelity.

## Preconditions
- A reference screenshot is available.
- The page can be run locally.
- A browser automation or screenshot tool is available. If not, state that visual verification cannot be completed and provide manual steps.

## Workflow
1. Start the application using the repository's documented command.
2. Set the browser viewport to the exact reference dimensions and device scale factor where possible.
3. Wait for fonts, images, charts and asynchronous content to settle.
4. Capture a screenshot of the rendered page.
5. Compare reference and output:
   - overall region geometry and alignment;
   - panel sizes, margins, padding and gaps;
   - typography and line wrapping;
   - colors, borders, shadows and backgrounds;
   - chart plot areas, axes, legends and labels;
   - overflow, clipping and missing assets.
6. Use an overlay or image-difference view if available. Prioritize large-area and high-contrast mismatches.
7. Fix the largest discrepancies first, then recapture. Repeat until the acceptance threshold or time budget is reached.
8. Record unresolved differences and their likely causes.

## Severity
- P0: missing major region, broken layout, wrong canvas scale, blank chart.
- P1: significant geometry, typography or color mismatch.
- P2: minor spacing, border, icon or label mismatch.
- P3: subtle animation or micro-detail differences.

## Acceptance report
Create `docs/visual-acceptance.md` with:
- reference and output viewport;
- screenshot location;
- checks performed and tools used;
- issues by severity;
- fixes applied;
- remaining differences;
- final status: `pass`, `pass-with-gaps` or `not-verified`.

## Rules
- Never claim a pixel-diff score unless it was actually measured.
- Compare at identical viewport dimensions.
- Do not "fix" differences by changing the reference or hiding content.
- Keep functional correctness separate from visual similarity.
- If dynamic timestamps or data differ, mask or normalize only those regions when comparing, and document it.

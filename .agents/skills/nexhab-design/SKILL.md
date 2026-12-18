---
name: nexhab-design
description: Design or review NEXHAB screens and components using its brand system and mobile usability rules. Use for visual layout, typography, colors, and interactions; not backend-only tasks.
---

# NEXHAB visual design

Make NEXHAB feel comfortable to use throughout a workday and visually credible as a real estate sales tool. Keep the interface calm, legible, and action-oriented. The new visual direction should be visibly more like a polished mobile CRM: a clear dashboard, compact contact rows, fast scan patterns, and layered information cards. Take interaction and hierarchy ideas from the supplied references without copying their identity, assets, color scheme, or exact screen layouts.

## Brand and visual language

- Preserve the brand colors the owner supplied: Nexo navy `#1A2C4D`, gold `#D4AF37`, white `#FFFFFF`, dark background `#0B0F17`, and WhatsApp green `#25D366`. Green is a functional accent for WhatsApp, success, or positive activity; navy and gold remain the NEXHAB identity. Do not replace the brand palette with the reference's bright green.
- The current implementation centralizes most colors in `src/styles.css` as semantic light/dark theme tokens. Reuse those tokens (`background`, `foreground`, `primary`, `muted`, `border`, `warning`, `success`, and their foregrounds) so both themes stay coherent. Keep the gold outline on titles and buttons. If a new semantic color is needed, define its light and dark tokens rather than scattering literals through components.
- Keep the two supplied NEXHAB logo variants switched by theme as `AppHeader.tsx` currently does. Do not redraw or substitute the logo.
- Use Plus Jakarta Sans for interface text and Space Grotesk for display text, as declared in `src/styles.css`. Keep headings bold and italic, with page titles and section headings inside the existing full-width, gold-bordered navy/white frames.
- Use a more deliberate surface hierarchy: a calm page background, white/theme cards for data, and one solid navy hero or primary card per important screen. Use fine gold outlines or narrow gold edge accents to connect the panels to the brand. Keep the existing rounded-card language (`rounded-xl` controls, `rounded-2xl` cards, restrained `shadow-card`); avoid heavy gradients and deep shadows. A very subtle diagonal or line texture may be used in a section label only when it improves grouping.
- Use `lucide-react` outline icons consistently. Keep the same stroke style and use roughly 16–24 px for actions and 20–28 px for prominent menu icons. Do not mix icon libraries or use emoji as substitutes for controls. Use emoji in copy sparingly, only when they add warmth without weakening the executive tone.

## Layout and interaction rules

- Design mobile-first for the app's narrow shell (`max-w-md`). Check the layout at 320–430 px wide and keep page content within the existing side margins. Do not introduce sideways scrolling. The only horizontal swipe navigation is the detailed-property form, which already has an explicit product requirement; keep other screens vertically navigable.
- On the home screen, preserve the two-column menu order: top-left Captura rápida, top-right Directorio, bottom-left Reportes, bottom-right Ajustes. Use compact activity-summary cards and pipeline-like grouping only when they clarify the user's next action.
- Give Inicio an obvious dashboard hierarchy: a compact welcome/date header, the four 2×2 action tiles, then a grouped activity summary with Hoy, Por contactar and Atrasadas. Make Captura rápida the only filled navy action tile; keep the other three as light or theme cards. The activity summary is tappable, but do not put the day's individual contact details on Inicio.
- For data that exists in the app, prefer dashboard-style metric tiles and small, direct charts over long paragraphs. Never invent sales, map locations, close rates, avatars, or performance data when the app has no source for them.
- Build Directorio as a compact scan-friendly list: a distinct initial/icon avatar, a clearly readable client name (leave the name line blank when no name is saved), phone on one line, relevant status/type chips, and call/WhatsApp actions aligned at the end. Use user initials or a neutral outline icon; never insert stock portraits.
- In a contact detail, present a strong profile summary first (name/phone, real status/type, quick call and WhatsApp actions), followed by distinct panels for the activity timeline, client details, linked properties and property data. Relationship visuals should only depict actual linked records; if a graph would be too dense on mobile, use linked-item cards instead.
- Use the map/list motifs from the references only when NEXHAB has real coordinates or location records to show. Neighborhood text alone is not a map position.
- Make one action visually primary per screen. Use navy fill and white text for that primary action; render secondary actions consistently as outlined, text, or quiet controls. Buttons of the same role should share height, alignment, padding, and label style. Center the label/icon group within buttons unless the control is a full-row navigation card.
- All touch targets must be at least 44 × 44 px. Prefer 48 px or more for primary actions and form controls. Keep visible focus treatment, a pointer cursor for clickable controls, and clear disabled/loading states.
- On mobile, use at least 16 px for readable UI text, including labels, descriptions, metadata, and form values. Do not shrink text to fit; reflow, wrap, or simplify the content instead. Titles should be only modestly larger than body text and keep the existing bold italic treatment.
- Keep phone numbers, dates, counts, and Colombian peso values together on one line where possible (`whitespace-nowrap`, tabular numerals, or a layout that gives them adequate width). If the viewport is narrow, move surrounding labels onto another line rather than splitting a number or price.
- Keep checkable property features in two columns, with aligned labels and touch-friendly checkboxes. Preserve the repeated section title on each horizontal page of the property form so the user knows which group they are completing.
- Keep forms calm and scannable: one field per line unless the user has explicitly requested a two-column checklist; group related information under a framed section title; use labels that remain visible while typing; use placeholders only as examples, never as the only label.
- Use status chips and compact metric cards to help agents scan contact type, next action, and overdue work. Use green only for positive/success or WhatsApp actions; use gold for brand framing and warnings; reserve destructive red for destructive actions.
- For charts, prefer the existing `chart-1` through `chart-5` semantic tokens and use a small, consistent palette with direct labels or a legend. Borrow the reference's at-a-glance activity summaries without turning the home screen into a dense analytics dashboard.
- Avoid decorative stock photography. If an avatar materially improves contact scanning, use initials or a user-provided image; never imply a real person's identity with an arbitrary stock face.

## Copy and feedback

- Write in clear, concise Spanish for real estate agents. Use familiar action verbs such as “Guardar”, “Registrar gestión”, “Ver detalle”, and “Volver al inicio”. Keep the tone confident, practical, and reassuring; avoid technical implementation language in the product UI.
- Every data-bearing screen or asynchronous view must have deliberate states for **loading**, **empty**, **error**, and **ready**. Loading explains what is happening and avoids duplicate actions; empty states briefly say what is missing and how to begin; errors explain the next useful step and provide retry when safe; ready states present the data and its next action.
- Never rely on color alone to communicate status. Pair color with readable text or an icon. Maintain legible contrast in both light and dark themes.

## Design workflow

1. Inspect `src/styles.css`, the target route/component, and nearby NEXHAB components before changing styling. Treat the existing tokens and component patterns as the baseline.
2. Prefer semantic tokens and existing shadcn/Tailwind utilities. Add a new token or reusable component only when it prevents repeated one-off styling.
3. Preserve route behavior, business rules, validation, stored data, and authorization while changing appearance. Do not modify database migrations or generated Supabase types for a visual task.
4. Review the affected screen in both themes and at a narrow mobile width. Check text size, contrast, wrapping of numbers/prices, 44 px touch targets, button hierarchy, and all four view states.

## Source references

- Theme tokens, typography, title frames, and button outlines: `src/styles.css`.
- Home layout and activity summary: `src/routes/_authenticated/hoy.tsx`.
- App shell, loading/error/ready states, and theme application: `src/routes/_authenticated/route.tsx`.
- Logo switching: `src/components/nexhom/AppHeader.tsx` and `public/nexhom-logo-light.jpeg`, `public/nexhom-logo-dark.jpeg`.
- Contact cards and status/type chips: `src/components/nexhom/ContactCard.tsx`.
- Shared button variants: `src/components/ui/button.tsx`.

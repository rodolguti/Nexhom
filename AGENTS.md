<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## NEXHOM rules
- Data lives in Lovable Cloud; src/lib/nexhom/store.ts keeps an in-memory cache (useSyncExternalStore) and upserts each contact as one jsonb row in public.contacts, with a phones[] column for duplicate lookup — keeps the client model flexible.
- App pages live under src/routes/_authenticated (ssr:false gate); / redirects to /hoy — session is in localStorage.
- Plan limits are enforced by RLS via has_active_plan(); codes are redeemed only through the redeem_code() security-definer RPC; admin is user_roles 'admin', auto-granted at signup when email matches app_config.admin_email.
- Business rules are pure functions in src/lib/nexhom/rules.ts with tests in src/test/nexhom-rules.test.ts — keeps validation testable.
- Reminders run in-app (ReminderRunner) while open; no service worker — PWA is manifest-only to stay preview-safe.

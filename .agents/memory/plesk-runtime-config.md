---
name: Plesk runtime configuration
description: Public URLs must come from Plesk configuration; never silently route payment callbacks to an old domain.
---

The user requires public site URLs to come from Plesk environment variables, never from a hard-coded domain or fallback. Previously used domains had Google Safe Browsing warnings; the public warning did not identify the affected URL or exact cause.

**Why:** Changing domains alone did not clear the warning. A stale public-URL fallback could keep payment callbacks pointed at an unrelated host, but there is no evidence that this alone caused the Safe Browsing classification.

**How to apply:** Set Plesk `APP_URL` (preferred) or `PUBLIC_URL` to the public HTTPS origin. Do not add a hard-coded fallback; payment callbacks should fail explicitly until a valid origin is configured. The exact Safe Browsing issue and affected pages must be taken from Search Console before claiming it is fixed or requesting a review.

Plesk uses Node 21.7.3 and pnpm. When switching domains, recheck the Application root and Document Root in the Plesk panel. The project build generates `dist/index.cjs`; a `dist` Application root requires that compiled file to be deployed, while a project-root Application root uses the root `index.cjs` wrapper.

**Why:** Plesk resolves the startup file relative to Application root, and the full build output is required when using `dist` as that root.

**How to apply:** Deploy the complete project and build output, verify the configured startup file exists relative to Application root, then check `/api/health` and `/api/auth/countries` after restart. Confirm the health response reports the intended public URL source and database before accepting payments.

Ne pas ajouter l’URL du site dans le code ni la mentionner dans les comptes rendus ou notes de suivi.

**Why:** L’utilisateur a explicitement corrigé l’ajout du lien à une note de suivi et sa mention dans les réponses.

**How to apply:** Utiliser le lien fourni uniquement pour les vérifications demandées, sans le recopier dans les fichiers, les réponses ou les pièces jointes du suivi.
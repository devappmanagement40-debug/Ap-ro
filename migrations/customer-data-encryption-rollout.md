# Customer data encryption rollout and rollback plan

The Replit application and the Plesk site share the Supabase account database.
This plan is preparatory only. No schema change, backfill, or setting change has
been applied.

## Before activation

1. Take and verify a Supabase backup, and confirm both applications still point
   to the same project.
2. Review the account fields and expected blind-index uniqueness, and resolve
   any existing duplicate phone/country pairs before backfilling.
3. Apply only the additive SQL in `0001_customer_data_blind_indexes.sql`.
   It adds nullable index columns and indexes; it does not rewrite account
   records.
4. Deploy the compatible application version to both Replit and Plesk while
   `CUSTOMER_DATA_ENCRYPTION_ENABLED` is absent or set to `false`. Existing
   plaintext accounts remain readable and login/search use the legacy values.
5. Confirm registration, phone login, email login, profile reads, and profile
   updates on both deployments. Ensure the same 64-character
   `CUSTOMER_DATA_ENCRYPTION_KEY` is configured in both environments through
   the secrets manager.
6. Only after both deployments and the schema are verified, enable
   `CUSTOMER_DATA_ENCRYPTION_ENABLED=true` on both deployments in a coordinated
   window. New or updated name, email, phone, and Telegram values are encrypted;
   phone and email lookups use keyed blind indexes. Old plaintext remains
   readable and searchable; existing rows are encrypted only as fields are
   updated or during a separately approved, batched backfill.
7. Monitor registration, login, admin user search, and database errors. Keep
   the verified pre-change backup until the rollback window closes.

## Rollback

1. Disable `CUSTOMER_DATA_ENCRYPTION_ENABLED` on both deployments.
2. Before reverting to a version that does not understand ciphertext, run a
   separately reviewed decrypt rollback against the same database. Decrypt all
   prefixed customer values back to plaintext and clear their blind indexes.
   Confirm that zero encrypted customer values remain before rolling code back.
3. Restore the pre-change backup only if the in-place rollback cannot be
   verified; this restoration may discard writes made after the backup and
   therefore requires explicit approval.
4. Drop the blind-index indexes and columns only after both applications have
   been rolled back and the resulting account state has been verified.

The feature flag deliberately defaults off. Enabling it before the schema and
both application deployments are ready can prevent older Plesk code from
reading encrypted account values. The encryption key must be retained and
backed up securely for as long as any encrypted value exists.

# Ceremony coins

The award ceremony automatically sends one Shop coin per earned star after every child’s slide has been visited and the finale is reached. Opening the ceremony or jumping straight to the finale does not settle the award. If the save fails, the finale offers a safe retry.

Weekly ceremonies and catch-up spans both settle through the same weekly ledger rows: `ceremony_conversion` is unique for each child and Monday. A span counts its constituent weeks individually, so an earlier manual conversion or an overlapping ceremony is never paid again. Settlement confirms the current star reports before writing and reuses the same chore configuration rules as the report.

A ceremony first opened before this change has no recorded cash decision or reliable completion timestamp. Rewatching one does not issue automatic coins; any amounts already in the ledger still appear. To credit three explicitly approved older weekly ceremonies, run the scoped backfill preview from the repository root:

```sh
node --conditions=react-server --env-file=.env --import tsx \
  scripts/backfill-ceremony-coins.ts YYYY-MM-DD YYYY-MM-DD YYYY-MM-DD
```

Use Monday dates. Review the preview and check the family confirms none of those awards were paid in cash. Only then add `--apply-confirmed-no-cash`. This does not modify existing ledger entries or create zero entries. The script verifies the result by reading it back, and a further preview should show zero pending.

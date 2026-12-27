# Backup & Restore Guide

- **Admin Dashboard Backup**: Sign in at `/admin/login` → **Backup & Restore** (`/admin/backup`) → click **Download Backup JSON** (`GET /api/admin/backup`). To restore, upload the `.json` file in **Restore from Backup JSON** (`POST /api/admin/backup`).
- **Wrangler D1 CLI Backup**:
  ```powershell
  npx.cmd wrangler d1 export ajeesha-portfolio-db --remote --output=backup.sql
  ```
  Restore:
  ```powershell
  npx.cmd wrangler d1 execute ajeesha-portfolio-db --remote --file=backup.sql
  ```

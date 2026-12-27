# Maintenance & Free-Tier Monitoring

## Cloudflare Free-Tier Limits (Zero-Cost Target)
- **Cloudflare Pages**: Unlimited static bandwidth, 500 builds/month.
- **Cloudflare Pages Functions**: 100,000 requests/day on the Free plan.
- **Cloudflare D1 Free**: 5 GB total storage, 5 million row reads/day, 100,000 row writes/day.

## Monitoring & Optimization
- Public endpoints set `Cache-Control: public, max-age=30, stale-while-revalidate=60` to minimize D1 reads.
- Media uploads are capped at 750 KB per file to stay well within D1's 1 MB row limit.
- Regularly export a JSON backup from `/admin/backup` before major content updates.
- Run `npm.cmd audit` periodically to check for dependency advisories.

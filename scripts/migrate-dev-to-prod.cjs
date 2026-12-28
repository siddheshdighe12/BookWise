/**
 * BookWise development -> production migration.
 * Safe by default: no writes unless --apply is supplied.
 */
const fs = require("fs");
const { Client } = require("pg");

const devUrl = process.env.DEV_DATABASE_URL;
const prodUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const apply = process.argv.includes("--apply");
const tables = ["users", "providers", "services", "availability_rules", "bookings", "messages", "notifications", "audit_logs"];

if (!devUrl || !prodUrl) {
  console.error("Missing DEV_DATABASE_URL or DIRECT_URL/DATABASE_URL.");
  process.exit(1);
}
const qi = (s) => `"${String(s).replace(/"/g, '""')}"`;

function buildTlsOptions() {
  const caPath = process.env.PGSSLROOTCERT || process.env.DATABASE_CA_CERT;
  if (caPath) {
    return {
      rejectUnauthorized: true,
      ca: fs.readFileSync(caPath, "utf8"),
    };
  }
  return { rejectUnauthorized: true };
}

async function main() {
  const ssl = buildTlsOptions();
  const dev = new Client({ connectionString: devUrl, ssl });
  const prod = new Client({ connectionString: prodUrl, ssl });
  await dev.connect();
  await prod.connect();

  try {
    const devCats = (await dev.query("SELECT id, slug FROM categories")).rows;
    const prodCats = (await prod.query("SELECT id, slug FROM categories")).rows;
    const prodCatBySlug = new Map(prodCats.map(x => [x.slug, x.id]));
    const catMap = new Map();
    const missingSlugs = [];
    for (const c of devCats) {
      if (!prodCatBySlug.has(c.slug)) missingSlugs.push(c.slug);
      else catMap.set(c.id, prodCatBySlug.get(c.slug));
    }

    const data = {};
    for (const table of tables) data[table] = (await dev.query(`SELECT * FROM ${qi(table)} ORDER BY id`)).rows;

    const conflicts = [];
    for (const table of tables) {
      for (const r of data[table]) {
        if ((await prod.query(`SELECT 1 FROM ${qi(table)} WHERE id=$1`, [r.id])).rowCount) conflicts.push(`${table}.id ${r.id}`);
        if (table === "users" && (await prod.query("SELECT 1 FROM users WHERE lower(email)=lower($1)", [r.email])).rowCount) conflicts.push(`users.email ${r.email}`);
        if (table === "providers" && (await prod.query('SELECT 1 FROM providers WHERE "userId"=$1', [r.userId])).rowCount) conflicts.push(`providers.userId ${r.userId}`);
        if (table === "bookings" && (await prod.query('SELECT 1 FROM bookings WHERE "bookingNumber"=$1', [r.bookingNumber])).rowCount) conflicts.push(`bookings.bookingNumber ${r.bookingNumber}`);
      }
    }

    const userIds = new Set(data.users.map(x => x.id));
    const providerIds = new Set(data.providers.map(x => x.id));
    const serviceIds = new Set(data.services.map(x => x.id));
    const bookingIds = new Set(data.bookings.map(x => x.id));
    const badRefs = [];
    for (const r of data.providers) if (!userIds.has(r.userId)) badRefs.push(`provider ${r.id} missing user`);
    for (const r of data.services) if (!providerIds.has(r.providerId)) badRefs.push(`service ${r.id} missing provider`);
    for (const r of data.availability_rules) if (!providerIds.has(r.providerId)) badRefs.push(`availability rule ${r.id} missing provider`);
    for (const r of data.bookings) {
      if (!userIds.has(r.customerId) || !providerIds.has(r.providerId) || !serviceIds.has(r.serviceId)) badRefs.push(`booking ${r.id} has missing relation`);
      if (!(new Date(r.endTs) > new Date(r.startTs))) badRefs.push(`booking ${r.id} has invalid time range`);
    }
    for (const r of data.messages) if (!bookingIds.has(r.bookingId) || !userIds.has(r.senderId) || !userIds.has(r.receiverId)) badRefs.push(`message ${r.id} has missing relation`);
    for (const r of data.notifications) if (!userIds.has(r.userId)) badRefs.push(`notification ${r.id} has missing user`);
    for (const r of data.audit_logs) if (r.adminId && !userIds.has(r.adminId)) badRefs.push(`audit log ${r.id} has missing admin`);

    const unmapped = [];
    for (const t of ["providers", "services"]) for (const r of data[t]) if (!catMap.has(r.categoryId)) unmapped.push(`${t} ${r.id}`);

    console.log(`Mode: ${apply ? "APPLY" : "DRY RUN (read-only)"}`);
    console.log("Development rows:");
    for (const t of tables) console.log(`  ${t}: ${data[t].length}`);
    console.log(`  categories: ${devCats.length} (mapped by slug, not copied)`);
    console.log("  refresh_tokens: skipped; users will sign in again");
    console.log("  payments, reviews, review_flags, favourites, availability_exceptions: skipped");
    if (missingSlugs.length || conflicts.length || badRefs.length || unmapped.length) {
      console.error("\nPREFLIGHT BLOCKED");
      if (missingSlugs.length) console.error("Missing production category slugs:", missingSlugs);
      if (conflicts.length) console.error("Production conflicts:", conflicts);
      if (badRefs.length) console.error("Broken source relations:", badRefs);
      if (unmapped.length) console.error("Unmapped category references:", unmapped);
      process.exitCode = 2;
      return;
    }
    console.log("\nPreflight checks passed: categories, unique keys, relationships, booking time ranges.");
    if (!apply) {
      console.log("DRY RUN ONLY. No production data was changed.");
      return;
    }

    await prod.query("BEGIN");
    try {
      for (const table of tables) {
        for (const sourceRow of data[table]) {
          const row = { ...sourceRow };
          if (table === "providers") {
            delete row.location; // production trigger derives PostGIS point from lat/lon
            row.categoryId = catMap.get(row.categoryId);
          }
          if (table === "services") row.categoryId = catMap.get(row.categoryId);
          const cols = Object.keys(row);
          const vals = cols.map(k => row[k]);
          const sql = `INSERT INTO ${qi(table)} (${cols.map(qi).join(",")}) VALUES (${vals.map((_, i) => `$${i + 1}`).join(",")})`;
          await prod.query(sql, vals);
        }
        console.log(`Inserted ${data[table].length} into ${table}`);
      }
      await prod.query("COMMIT");
      console.log("Migration committed.");
    } catch (e) {
      await prod.query("ROLLBACK");
      console.error("Migration failed; transaction rolled back.");
      throw e;
    }
  } finally {
    await Promise.allSettled([dev.end(), prod.end()]);
  }
}
main().catch(e => { console.error("Migration error:", e.message); process.exit(1); });

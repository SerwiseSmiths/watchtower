/**
 * Adds the "previous addresses + move house" copy fields (2026-12-19) to the Address Book single
 * type, from content-schemas/api/address-book. Only fields the database doesn't have yet are added;
 * nothing is removed or changed. The fields start empty, so the website keeps using the defaults in
 * serwise-website/src/cms/defaults.ts until an editor fills them in.
 *
 * Schema editing is dev-only; prod gets these with `yarn cms:sync-schema` from dev.
 *   npx tsx --env-file=.env scripts/cms-address-book-fields.ts            # dry run
 *   npx tsx --env-file=.env scripts/cms-address-book-fields.ts --apply
 */
import { applySchemaPlan } from '../src/lib/content-schema/apply';
import { planSchemaChange } from '../src/lib/content-schema/ddl';
import { staticRawContentTypes } from '../src/lib/content-schema/loader';
import { ensureSchemaRegistry, getRegistrySnapshot } from '../src/lib/content-schema/registry';
import { contentTypeUid } from '../src/lib/content-schema/store';
import { prisma } from '../src/lib/db/prisma';

const apply = process.argv.includes('--apply');
const UID = 'api::address-book.address-book';

async function main() {
  const db = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);
  console.log(`Database: ${db}${apply ? '' : ' (dry run)'}`);

  await ensureSchemaRegistry({ force: true });
  const before = getRegistrySnapshot();

  const file = staticRawContentTypes.find((ct) => contentTypeUid(ct) === UID);
  if (!file) throw new Error(`${UID} is missing from content-schemas/`);
  const at = before.contentTypes.findIndex((ct) => contentTypeUid(ct) === UID);
  if (at === -1) throw new Error(`${UID} is not in this database — run the website CMS seed first.`);

  const current = before.contentTypes[at];
  const missing = Object.entries(file.attributes).filter(([name]) => !(name in current.attributes));
  if (missing.length === 0) {
    console.log('Address Book already has every field.');
    return;
  }

  // Existing fields keep their order and definition; new ones go on the end.
  const attributes = { ...current.attributes, ...Object.fromEntries(missing) };
  const contentTypes = before.contentTypes.map((ct, i) => (i === at ? { ...ct, attributes } : ct));
  const plan = planSchemaChange(before, { ...before, contentTypes });

  for (const change of plan.changes) console.log(`${change.destructive ? '⚠ ' : ''}${apply ? '' : 'would '}${change.description}`);
  if (plan.changes.some((c) => c.destructive)) throw new Error('Refusing: this script only adds fields.');

  if (apply) {
    await applySchemaPlan(prisma, before, plan);
    await ensureSchemaRegistry({ force: true });
    console.log(`Added ${missing.length} field(s).`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { SECTIONS, type SectionKey } from "./sections";

/* Generic, ownership-scoped CRUD for every profile section.
   All queries go through the user's profileId, so cross-user access is impossible. */

type Delegate = {
  findMany: (a: unknown) => Promise<Record<string, unknown>[]>;
  findFirst: (a: unknown) => Promise<Record<string, unknown> | null>;
  create: (a: unknown) => Promise<Record<string, unknown>>;
  update: (a: unknown) => Promise<Record<string, unknown>>;
  deleteMany: (a: unknown) => Promise<{ count: number }>;
  count: (a: unknown) => Promise<number>;
  aggregate: (a: unknown) => Promise<{ _max: { order: number | null } }>;
};

function delegate(key: SectionKey): Delegate {
  return (db as unknown as Record<string, Delegate>)[SECTIONS[key].model];
}

export async function getProfileId(userId: string): Promise<string> {
  const p = await db.profile.upsert({ where: { userId }, create: { userId }, update: {}, select: { id: true } });
  return p.id;
}

function serialize(key: SectionKey, data: Record<string, unknown>) {
  const out = { ...data };
  for (const f of SECTIONS[key].jsonFields) if (f in out) out[f] = JSON.stringify(out[f] ?? []);
  return out;
}

export function deserialize(key: SectionKey, row: Record<string, unknown>) {
  const out = { ...row };
  for (const f of SECTIONS[key].jsonFields) {
    try { out[f] = JSON.parse(typeof out[f] === "string" ? (out[f] as string) : "[]"); } catch { out[f] = []; }
  }
  return out;
}

export async function listItems(userId: string, key: SectionKey) {
  const profileId = await getProfileId(userId);
  const rows = await delegate(key).findMany({ where: { profileId }, orderBy: [{ order: "asc" }, { createdAt: "asc" }].filter(Boolean) });
  return rows.map((r) => deserialize(key, r));
}

export async function createItem(userId: string, key: SectionKey, data: Record<string, unknown>) {
  const profileId = await getProfileId(userId);
  const max = await delegate(key).aggregate({ where: { profileId }, _max: { order: true } });
  const row = await delegate(key).create({ data: { ...serialize(key, data), profileId, order: (max._max.order ?? -1) + 1 } });
  return deserialize(key, row);
}

export async function updateItem(userId: string, key: SectionKey, id: string, data: Record<string, unknown>) {
  const profileId = await getProfileId(userId);
  const existing = await delegate(key).findFirst({ where: { id, profileId }, select: { id: true } });
  if (!existing) throw notFound(SECTIONS[key].singular);
  const row = await delegate(key).update({ where: { id }, data: serialize(key, data) });
  return deserialize(key, row);
}

export async function deleteItem(userId: string, key: SectionKey, id: string) {
  const profileId = await getProfileId(userId);
  const res = await delegate(key).deleteMany({ where: { id, profileId } });
  if (res.count === 0) throw notFound(SECTIONS[key].singular);
}

export async function reorderItems(userId: string, key: SectionKey, ids: string[]) {
  const profileId = await getProfileId(userId);
  const owned = await delegate(key).count({ where: { profileId, id: { in: ids } } });
  if (owned !== ids.length) throw notFound(SECTIONS[key].singular);
  await db.$transaction(ids.map((id, order) => (delegate(key).update as (a: unknown) => never)({ where: { id }, data: { order } })));
}

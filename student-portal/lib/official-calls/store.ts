// Saved scraper results: PostgreSQL in production, data/studio-italia.json locally (like the rest of the portal).
import type { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { readLocalData, saveLocalData } from "../local-repository";
import type { ExtractedCalls } from "./extract";

export type SourceStatus = "PENDING" | "OK" | "ERROR" | "BLOCKED";

export type StoredSource = {
  id: string;
  url: string;
  status: SourceStatus;
  error?: string;
  contentHash?: string;
  checkedAt?: Date;
  changedAt?: Date;
  data?: ExtractedCalls;
};

const production = () => process.env.NODE_ENV === "production";
const toDate = (value?: string | Date | null) => (value ? new Date(value) : undefined);

export async function listStoredSources(ids?: string[]): Promise<StoredSource[]> {
  if (production()) {
    const rows = await prisma.officialCallSource.findMany({ where: ids ? { id: { in: ids } } : undefined });
    return rows.map((row) => ({ id: row.id, url: row.url, status: row.status as SourceStatus, error: row.error ?? undefined, contentHash: row.contentHash ?? undefined, checkedAt: toDate(row.checkedAt), changedAt: toDate(row.changedAt), data: (row.data ?? undefined) as ExtractedCalls | undefined }));
  }
  const data = await readLocalData();
  return (data.officialCallSources ?? [])
    .filter((row) => !ids || ids.includes(row.id))
    .map((row) => ({ ...row, status: row.status as SourceStatus, checkedAt: toDate(row.checkedAt), changedAt: toDate(row.changedAt), data: row.data as ExtractedCalls | undefined }));
}

export async function saveStoredSource(source: StoredSource) {
  if (production()) {
    const values = { url: source.url, status: source.status, error: source.error ?? null, contentHash: source.contentHash ?? null, checkedAt: source.checkedAt ?? null, changedAt: source.changedAt ?? null, data: (source.data ?? undefined) as Prisma.InputJsonValue | undefined };
    await prisma.officialCallSource.upsert({ where: { id: source.id }, create: { id: source.id, ...values }, update: values });
    return;
  }
  const data = await readLocalData();
  const row = { id: source.id, url: source.url, status: source.status, error: source.error, contentHash: source.contentHash, checkedAt: source.checkedAt?.toISOString(), changedAt: source.changedAt?.toISOString(), data: source.data };
  data.officialCallSources = [...(data.officialCallSources ?? []).filter((item) => item.id !== source.id), row];
  await saveLocalData(data);
}

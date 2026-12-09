interface MeetupRideRow {
  readonly title: string;
  readonly link: string;
  readonly startDate: Date;
  readonly endDate: Date | null;
  readonly location: string | null;
  readonly description: string | null;
}

function meetupLinkKind(link: string): 'numeric' | 'alias' | null {
  const slug = link.match(
    /^https:\/\/www\.meetup\.com\/down-east-cyclists\/events\/([a-z0-9]+)\/?(?:[?#].*)?$/i,
  )?.[1];
  if (!slug) return null;
  if (/^\d+$/.test(slug)) return 'numeric';
  return /^[a-z][a-z0-9]*$/i.test(slug) ? 'alias' : null;
}

function detailsKey(row: MeetupRideRow): string | null {
  const normalize = (value: string) => value.trim().replace(/\s+/g, ' ');
  const title = normalize(row.title);
  const location = normalize(row.location ?? '');
  const description = normalize(row.description ?? '');
  if (!title || !location || !description) return null;

  return JSON.stringify([
    title,
    row.startDate.getTime(),
    row.endDate?.getTime() ?? null,
    location,
    description,
  ]);
}

// Meetup can publish both a numeric link and a recurring-event alias for one
// occurrence. Only pair one of each with matching details; keep ambiguous
// groups and distinct times intact. Rows are already in calendar order.
export function selectUpcomingRideRows<Row extends MeetupRideRow>(
  rows: readonly Row[],
  limit: number,
): Row[] {
  const groups = new Map<string, {numeric: Row[]; alias: Row[]}>();
  for (const row of rows) {
    const kind = meetupLinkKind(row.link);
    const key = kind && detailsKey(row);
    if (!key || !kind) continue;
    const group = groups.get(key) ?? {numeric: [], alias: []};
    group[kind].push(row);
    groups.set(key, group);
  }

  const duplicateAliases = new Set<Row>();
  for (const {numeric, alias} of groups.values()) {
    if (numeric.length === 1 && alias.length === 1) duplicateAliases.add(alias[0]);
  }

  return rows.filter((row) => !duplicateAliases.has(row)).slice(0, limit);
}

import {asc, gt} from 'drizzle-orm';
import {unstable_cache} from 'next/cache';

import {meetupEvents} from '@/src/db/schema/tables';
import {formatRideMeta} from '@/src/lib/meetup/format';
import {selectUpcomingRideRows} from '@/src/lib/meetup/select-upcoming';

export interface UpcomingMeetupRide {
  readonly title: string;
  readonly link: string;
  readonly date: string;
  readonly meta: string;
  readonly location: string | null;
}

function getDb() {
  return (require('@/src/db/client') as typeof import('@/src/db/client')).db;
}

const FOUR_HOURS_IN_SECONDS = 60 * 60 * 4;

const getUpcomingMeetupRidesCached = unstable_cache(
  async (limit: number): Promise<UpcomingMeetupRide[]> => {
    try {
      const db = getDb();
      const rows = await db
        .select({
          title: meetupEvents.title,
          link: meetupEvents.url,
          startDate: meetupEvents.startDate,
          endDate: meetupEvents.endDate,
          location: meetupEvents.location,
          description: meetupEvents.description,
        })
        .from(meetupEvents)
        .where(gt(meetupEvents.startDate, new Date()))
        .orderBy(asc(meetupEvents.startDate), asc(meetupEvents.guid));

      return selectUpcomingRideRows(rows, limit).map((row) => ({
        title: row.title,
        link: row.link,
        date: row.startDate.toISOString(),
        meta: formatRideMeta(row.startDate, row.location),
        location: row.location,
      }));
    } catch (error) {
      console.error('Failed to load upcoming Meetup rides from Neon:', error);
      return [];
    }
  },
  ['upcoming-meetup-rides-eastern-v2'],
  {
    revalidate: FOUR_HOURS_IN_SECONDS,
  },
);

export async function getUpcomingMeetupRides(limit = 5): Promise<UpcomingMeetupRide[]> {
  return getUpcomingMeetupRidesCached(limit);
}

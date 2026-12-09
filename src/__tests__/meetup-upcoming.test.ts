import {describe, expect, it} from 'vitest';

import {formatRideMeta} from '@/src/lib/meetup/format';
import {selectUpcomingRideRows} from '@/src/lib/meetup/select-upcoming';

const baseUrl = 'https://www.meetup.com/down-east-cyclists/events/';
const roadTime = '2026-12-09T13:00:00Z';
const mtbTime = '2026-12-09T22:45:00Z';

function ride(slug: string, title: string, time = roadTime, location = 'Trailhead') {
  const startDate = new Date(time);
  return {
    title,
    link: `${baseUrl}${slug}/`,
    startDate,
    endDate: new Date(startDate.getTime() + 7_200_000),
    location,
    description: `Details for ${title}`,
  };
}

describe('upcoming Meetup ride cards', () => {
  it('consolidates the two reported pairs before picking five rides', () => {
    const road = ride('317497466', 'Wednesday road ride');
    const mtb = ride('317505639', 'Wednesday Night MTB', mtbTime);
    const friday = ride('317525377', 'Friday road ride', '2026-12-11T13:00:00Z');
    const nextRoad = ride('317592747', road.title, '2026-12-16T13:00:00Z');
    const nextMtb = ride('317599351', mtb.title, '2026-12-16T22:45:00Z');
    const rows = [
      ride('vtjpbtyjcqbmb', road.title),
      road,
      mtb,
      ride('cnngztyjcqbmb', mtb.title, mtbTime),
      friday,
      nextRoad,
      nextMtb,
    ];

    expect(selectUpcomingRideRows(rows, 5)).toEqual([road, mtb, friday, nextRoad, nextMtb]);
  });

  it('does not collapse separate dates, start times, locations or descriptions', () => {
    const original = ride('317497466', 'Road ride');
    const rows = [
      original,
      ride('otherlocation', original.title, roadTime, 'Other trailhead'),
      {...ride('otherdetails', original.title), description: 'Different route'},
      ride('othertime', original.title, '2026-12-09T13:15:00Z'),
      ride('otherweek', original.title, '2026-12-16T13:00:00Z'),
    ];

    expect(selectUpcomingRideRows(rows, 5)).toEqual(rows);
  });

  it('keeps ambiguous matches and ignores links from other Meetup groups', () => {
    const original = ride('317497466', 'Road ride');
    const second = ride('317498666', original.title);
    const alias = ride('vtjpbtyjcqbmb', original.title);
    const otherGroup = {...alias, link: alias.link.replace('down-east-cyclists', 'other-group')};

    expect(selectUpcomingRideRows([original, second, alias], 5)).toEqual([original, second, alias]);
    expect(selectUpcomingRideRows([original, otherGroup], 5)).toEqual([original, otherGroup]);
  });

  it('retains the Eastern ride date even when its UTC date is the next day', () => {
    const late = ride('317497466', 'Late ride', '2026-12-10T00:15:00Z');
    const [selected] = selectUpcomingRideRows([late], 5);
    expect(formatRideMeta(selected.startDate, selected.location)).toMatch(/Wed, Dec 9.*7:15 PM/);
  });
});

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Formats an ISO 8601 date as YYYY-MM-DD in Japan time. */
export const formatDate = (date: string): string =>
  formatter.format(new Date(date));

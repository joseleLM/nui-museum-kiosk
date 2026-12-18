const events = [];

export function logEvent(eventName, source) {
  events.push({
    time: new Date().toISOString(),
    eventName,
    source,
  });
}

export function exportCSV() {
  const header = 'hora,evento,origen';
  const rows = events.map((entry) =>
    [
      entry.time,
      entry.eventName,
      entry.source,
    ].join(','),
  );
  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `prueba-nui-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

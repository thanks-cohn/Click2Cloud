// Small fixture assertions only. Production exports use file sinks.
export async function fixtureText(exportReport, session, format, factory) {
  let text = '';
  await exportReport(session, format, factory, {
    async write(part) { text += part; },
    async close() {},
    async abort() {},
  });
  return text;
}

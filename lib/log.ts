/* eslint-disable no-console */
// One place for server logs. Never pass tokens, secrets, or full payloads.
type Fields = Record<string, string | number | boolean | null | undefined>;

export const log = {
  info: (msg: string, fields: Fields = {}) =>
    console.log(JSON.stringify({ level: "info", msg, ...fields })),
  warn: (msg: string, fields: Fields = {}) =>
    console.warn(JSON.stringify({ level: "warn", msg, ...fields })),
  error: (msg: string, fields: Fields = {}) =>
    console.error(JSON.stringify({ level: "error", msg, ...fields })),
};
import { messages, storage } from "./config.js";
import { validUser } from "./github.js";

export function initialLibrary(search, saved = rememberedUser) {
  const names = new URLSearchParams(search).getAll("username");
  if (!names.length) return { user: saved(), shared: false };
  const user =
    names.length === 1 && validUser(names[0]) ? names[0].toLowerCase() : "";
  return { user, shared: true };
}

export function shareLink(href, user) {
  const url = new URL(href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("username", user);
  return url.href;
}

export function rememberedUser() {
  try {
    const name = localStorage.getItem(storage.userKey);
    return validUser(name) ? name : "";
  } catch {
    return "";
  }
}
export function rememberUser(user) {
  try {
    if (user) localStorage.setItem(storage.userKey, user);
    else localStorage.removeItem(storage.userKey);
    return true;
  } catch {
    return false;
  }
}

// A cache failure must never discard a successful import.
export async function loadLibrary(table, user, refresh, fetchRows) {
  let cached;
  try {
    cached = await table.get(user);
  } catch {
    /* Storage may be unavailable. */
  }
  if (
    cached &&
    !refresh &&
    Date.now() - cached.time <= storage.refreshHours * 3600000
  )
    return cached;
  let data;
  try {
    data = await fetchRows();
  } catch (error) {
    if (!cached) throw error;
    return { ...cached, warning: error.message + " " + messages.cached };
  }
  const library = { user, time: Date.now(), data };
  try {
    await table.put(library);
  } catch {
    return { ...library, warning: messages.temporary, temporary: true };
  }
  return library;
}

export function needsIndex({ view, mode, query }, defer) {
  return !defer || Boolean(view) || (mode !== "keyword" && Boolean(query));
}

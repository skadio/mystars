import { github, messages } from "./config.js";
export function validUser(user) {
  return (
    typeof user === "string" &&
    user.length <= github.maxUsername &&
    new RegExp("^" + github.usernamePattern + "$").test(user)
  );
}
export async function stars(user, progress, request = fetch) {
  if (!validUser(user)) throw Error(messages.missing);
  const repos = new Map();
  for (let page = 1; ; page++) {
    const res = await request(
      `${github.api}/users/${user}/starred?per_page=${github.pageSize}&page=${page}&sort=${github.order}&direction=${github.direction}`,
      {
        headers: { Accept: github.starMediaType },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      },
    );
    if (!res.ok)
      throw Error(
        res.status === 404
          ? messages.missing
          : [403, 429].includes(res.status)
            ? messages.limited
            : messages.unavailable,
      );
    const rows = await res.json();
    for (const entry of rows) {
      const r = entry.repo ?? entry;
      if (r.private || r.disabled) continue;
      repos.set(r.id, {
        id: r.id,
        starredAt: Date.parse(entry.starred_at) || 0,
        name: r.full_name,
        avatar: r.owner.avatar_url,
        description: r.description || "",
        topics: r.topics || [],
        language: r.language || github.unknownLanguage,
        stars: r.stargazers_count,
        pushed: Date.parse(r.pushed_at) || 0,
        archived: r.archived,
        fork: r.fork,
      });
    }
    progress(repos.size);
    if (rows.length < github.pageSize) return [...repos.values()];
  }
}

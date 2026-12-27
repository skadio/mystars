export async function stars(user, progress, request = fetch) {
  const repos = new Map();
  for (let page = 1; ; page++) {
    const res = await request(
      `https://api.github.com/users/${user}/starred?per_page=100&page=${page}&sort=created&direction=desc`,
    );
    if (!res.ok)
      throw Error(
        res.status === 404
          ? "GitHub user not found."
          : [403, 429].includes(res.status)
            ? "GitHub request limit reached. Try again later."
            : "GitHub is unavailable. Try again.",
      );
    const rows = await res.json();
    for (const r of rows) {
      if (r.private) continue;
      repos.set(r.id, {
        id: r.id,
        name: r.full_name,
        avatar: r.owner.avatar_url,
        description: r.description || "",
        topics: r.topics || [],
        language: r.language || "Other",
        stars: r.stargazers_count,
        pushed: Date.parse(r.pushed_at) || 0,
        archived: r.archived,
        disabled: r.disabled,
        fork: r.fork,
      });
    }
    progress(repos.size);
    if (rows.length < 100) return [...repos.values()];
  }
}

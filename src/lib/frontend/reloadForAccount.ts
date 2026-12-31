/**
 * Reloads the current page for another account. The query is dropped: it holds
 * the previous account's player, region or plot, and `?player=` would select
 * the previous player again (usePlayerUrlParam).
 */
export function reloadForAccount() {
  const { pathname, search, hash } = window.location;
  if (search || hash) window.location.assign(pathname);
  else window.location.reload();
}

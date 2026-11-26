export function filmShareUrl(roll: string, photo?: string) {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin);
  url.searchParams.set('open', 'photography');
  url.searchParams.set('roll', roll);
  if (photo) url.searchParams.set('photo', photo);
  return url.href;
}

// Replace the archive selection so paging through scans keeps the visitor's Back history short.
export function syncFilmAddress(open: boolean, roll: string | null, photo?: string) {
  const url = new URL(window.location.href);
  const apps = (url.searchParams.get('open') ?? '').split(',')
    .map(id => id.trim().toLowerCase()).filter(id => id && (open || id !== 'photography'));
  if (open && !apps.includes('photography')) apps.push('photography');
  if (apps.length) url.searchParams.set('open', apps.join(','));
  else url.searchParams.delete('open');
  if (open && roll) url.searchParams.set('roll', roll);
  else url.searchParams.delete('roll');
  if (open && roll && photo) url.searchParams.set('photo', photo);
  else url.searchParams.delete('photo');
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
}

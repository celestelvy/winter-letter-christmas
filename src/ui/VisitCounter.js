export async function mountVisitCounter() {
  const output = document.getElementById('visit-count');
  if (!output) return;
  try {
    const response = await fetch(new URL('api/visits', document.baseURI), {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Counter unavailable');
    const { count } = await response.json();
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid count');
    output.textContent = new Intl.NumberFormat('zh-CN').format(count);
    output.parentElement.setAttribute('aria-label', `累计访问 ${count} 次`);
  } catch {
    output.textContent = '—';
    output.parentElement.title = '访问次数暂时不可用';
  }
}

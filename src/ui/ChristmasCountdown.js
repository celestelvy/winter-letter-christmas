/** Count down to December 25 in the visitor's local timezone. */
export function christmasCountdown(now = new Date()) {
  const year = now.getFullYear();
  const isChristmas = now.getMonth() === 11 && now.getDate() === 25;
  const thisChristmas = new Date(year, 11, 25);
  const target = now >= new Date(year, 11, 26) ? new Date(year + 1, 11, 25) : thisChristmas;
  let remaining = isChristmas ? 0 : Math.max(0, Math.ceil((target - now) / 1000));
  const days = Math.floor(remaining / 86400);
  remaining %= 86400;
  const hours = Math.floor(remaining / 3600);
  remaining %= 3600;
  return { days, hours, minutes: Math.floor(remaining / 60), seconds: remaining % 60, year: target.getFullYear(), isChristmas };
}

export function mountChristmasCountdown() {
  const root = document.querySelector('.christmas-countdown');
  if (!root) return;
  const update = () => {
    const value = christmasCountdown();
    document.getElementById('countdown-label').textContent = value.isChristmas ? '圣诞快乐，愿你平安喜乐' : '距离圣诞节还有';
    document.getElementById('countdown-date').textContent = `DEC 25 · ${value.year}`;
    for (const part of ['days', 'hours', 'minutes', 'seconds']) {
      document.getElementById(`countdown-${part}`).textContent = String(value[part]).padStart(2, '0');
    }
    root.classList.toggle('is-christmas', value.isChristmas);
  };
  update();
  const timer = window.setInterval(() => { if (!document.hidden) update(); }, 1000);
  const onVisibility = () => { if (!document.hidden) update(); };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    }
  }, { once: true });
}

// Header: desktop dropdowns and the mobile menu. Keyboard: Enter/Space toggles, Escape closes and returns focus.
const dropdowns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dropdown]'));

function closeAll(except?: HTMLButtonElement) {
  for (const b of dropdowns) {
    if (b === except) continue;
    b.setAttribute('aria-expanded', 'false');
    document.getElementById(b.getAttribute('aria-controls') ?? '')?.setAttribute('hidden', '');
  }
}

for (const btn of dropdowns) {
  const panel = document.getElementById(btn.getAttribute('aria-controls') ?? '');
  if (!panel) continue;
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    closeAll(btn);
    btn.setAttribute('aria-expanded', String(!open));
    if (open) panel.setAttribute('hidden', '');
    else panel.removeAttribute('hidden');
  });
  btn.parentElement?.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Escape') {
      closeAll();
      btn.focus();
    }
  });
}
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('.nav-item')) closeAll();
});

const toggle = document.querySelector<HTMLButtonElement>('[data-menu]');
const mobile = document.getElementById('mobile-nav');
toggle?.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') === 'true';
  toggle.setAttribute('aria-expanded', String(!open));
  if (open) mobile?.setAttribute('hidden', '');
  else mobile?.removeAttribute('hidden');
});
// Escape closes the mobile menu and returns focus to its button.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') {
    toggle.setAttribute('aria-expanded', 'false');
    mobile?.setAttribute('hidden', '');
    toggle.focus();
  }
});

/** Old Adsterra Social Bar / Popunder scripts — never load these. */
const BLOCKED_HOST_BITS = [
  'pl31518205.profitableratecpmnetwork.com',
  'pl31518203.profitableratecpmnetwork.com',
];

function isBlockedSrc(src: string) {
  return BLOCKED_HOST_BITS.some((bit) => src.includes(bit));
}

function stripBlockedScripts() {
  document.querySelectorAll('script[src]').forEach((el) => {
    const src = el.getAttribute('src') || '';
    if (isBlockedSrc(src)) el.remove();
  });
}

function looksLikeSocialBar(el: HTMLElement) {
  const style = window.getComputedStyle(el);
  if (style.position !== 'fixed' && style.position !== 'absolute') return false;
  const text = (el.innerText || '').replace(/\s+/g, ' ').trim();
  if (!text) return false;
  const hasHide = /\bHide\b/i.test(text);
  const hasLearn = /Learn More/i.test(text);
  return hasHide && hasLearn;
}

function stripSocialBarNodes() {
  const root = document.getElementById('root');
  Array.from(document.body.children).forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    if (root && (node === root || root.contains(node))) return;
    if (looksLikeSocialBar(node)) {
      node.remove();
      return;
    }
    if (
      [...node.querySelectorAll<HTMLElement>('*')].some((child) =>
        looksLikeSocialBar(child)
      )
    ) {
      node.remove();
    }
  });
}

function sweep() {
  stripBlockedScripts();
  stripSocialBarNodes();
}

/** Removes leftover Social Bar widgets and blocks their scripts. */
export function blockSocialBar() {
  sweep();
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      sweep();
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

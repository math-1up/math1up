import { $ } from './dom.js';

export const receiptDialog = $('#receipt18');
export function showReceipt(kind, title, detail) {
  const wait = kind === 'wait',
    b = $('#confirm18');
  receiptDialog.dataset.kind = kind;
  receiptDialog.querySelector('.icon18').textContent = wait ? '' : kind === 'error' ? '!' : '✓';
  $('#result18').textContent = title;
  $('#detail18').textContent = detail;
  b.hidden = wait;
  if (!receiptDialog.open) receiptDialog.showModal();
  if (!wait) b.focus({ preventScroll: true });
}
export function closeReceipt() {
  if (receiptDialog.open) receiptDialog.close();
}

export function initReceipt() {
  $('#confirm18').onclick = closeReceipt;
  receiptDialog.addEventListener('cancel', (e) => {
    if (receiptDialog.dataset.kind === 'wait') e.preventDefault();
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (receiptDialog.open && e.key === 'Escape') e.stopImmediatePropagation();
    },
    true,
  );
}

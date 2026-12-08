// Hoja A4 para ver, imprimir o guardar como PDF (contrato, comprobante). Al imprimir solo sale la hoja: ver @media print en public/css/app.css.
import { modal, $ } from './ui.js';

export function mostrarHoja({ title, html, color = '' }) {
  const m = modal({ title, wide: true, color, body: `<div class="hoja">${html}</div>`,
    footer: '<button class="btn" data-x2>Cerrar</button><button class="btn primary" data-print>Imprimir o guardar PDF</button>' });
  $('[data-x2]', m.el).onclick = m.close;
  $('[data-print]', m.el).onclick = () => {
    document.body.classList.add('printing');
    window.addEventListener('afterprint', () => document.body.classList.remove('printing'), { once: true });
    window.print();
  };
  return m;
}

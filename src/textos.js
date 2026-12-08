// Títulos, leyendas y etiquetas de los documentos impresos: UN SOLO LUGAR. Cambie aquí un texto y cambia en la pantalla y en los comprobantes nuevos.
// (Un comprobante ya generado conserva las leyendas con que se emitió: son inmutables.)
export const PREFIJO_COMPROBANTE = 'CP';

export const TEXTOS = {
  comprobante: {
    titulo: 'Comprobante de pago',
    leyendaEmisor: 'No responsable de IVA',
    pie: 'No responsable de IVA. No es factura electrónica de venta',
    valorNota: 'sin IVA',
    sinPeriodo: 'No aplica',
    etiquetas: {
      numero: 'Número', emitido: 'Emitido el', emisor: 'Emisor', comercial: 'Nombre comercial', cedula: 'Cédula', ciudad: 'Ciudad', correo: 'Correo', telefono: 'Teléfono',
      cliente: 'Cliente', nit: 'NIT o documento', concepto: 'Concepto', periodo: 'Periodo cubierto', valor: 'Valor', medio: 'Medio de pago', referencia: 'Referencia', fecha: 'Fecha del pago',
    },
  },
};

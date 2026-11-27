import React from 'react';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { ReciboSalarioPDF } from './ReciboSalarioPDF';
import { ReciboTemporalPDF } from './ReciboTemporalPDF';
import { Download, FileText } from 'lucide-react';

export const BotonDescargaPDF = ({ tipoRecibo, empleado, pago, monto, montoLetras }) => {
  if (!empleado || !pago) return null;

  const esTemporal = tipoRecibo === 'temporal';

  const Documento = esTemporal ? (
    <ReciboTemporalPDF
      temporal={empleado}
      pago={pago}
      monto={monto}
      montoLetras={montoLetras}
    />
  ) : (
    <ReciboSalarioPDF
      empleado={empleado}
      pago={pago}
      monto={monto}
      montoLetras={montoLetras}
    />
  );

  const nombreRaw = empleado.nombre_completo || empleado.nombre || 'Colaborador';
  const nombreLimpio = nombreRaw.replace(/\s+/g, '_');

  const nombreArchivo = esTemporal
    ? `Recibo_Temporal_${nombreLimpio}.pdf`
    : tipoRecibo === 'honorarios'
    ? `Recibo_Honorarios_${nombreLimpio}.pdf`
    : `Recibo_${pago?.tipo_pago || 'Pago'}_${nombreLimpio}.pdf`;

  return (
    <PDFDownloadLink
      document={Documento}
      fileName={nombreArchivo}
      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm"
    >
      {({ loading }) =>
        loading ? (
          <>
            <FileText className="w-4 h-4 animate-spin" />
            <span>Generando PDF...</span>
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            <span>Descargar Recibo PDF</span>
          </>
        )
      }
    </PDFDownloadLink>
  );
};
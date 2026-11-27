import React from 'react';
import { Page, Text, View, Document, StyleSheet, PDFDownloadLink, Image } from '@react-pdf/renderer';

// Paleta extraída del logo "Centro de Copias La Ranita"
// Verde Bosque (Borde/Texto): #0b6623
// Verde Lima (Rana): #65a30d
// Verde Menta Suave (Fondos): #ecfdf5 / #dcfce7
// Ámbar/Dorado (Ojos): #d97706

const styles = StyleSheet.create({
  page: {
    padding: 35,
    fontSize: 11,
    fontFamily: 'Helvetica',
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    borderBottomWidth: 2.5,
    borderBottomColor: '#0b6623',
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 58,
    height: 58,
    objectFit: 'contain',
  },
  businessName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0b6623',
  },
  title: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#3f6212',
    marginTop: 2,
  },
  subtitle: {
    fontSize: 10,
    color: '#475569',
    marginTop: 3,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#064e3b',
    backgroundColor: '#dcfce7',
    borderLeftWidth: 4,
    borderLeftColor: '#16a34a',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 3,
    marginTop: 15,
    marginBottom: 8,
  },
  table: {
    display: 'table',
    width: '100%',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    marginBottom: 12,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#dcfce7',
  },
  tableHeader: {
    backgroundColor: '#0b6623',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  // Columnas para Descansos (incluye fecha específica en el rango)
  colDescansoNombre: { width: '40%', padding: 7, fontSize: 10 },
  colDescansoFecha: { width: '20%', padding: 7, fontSize: 10 },
  colDescansoTipo: { width: '20%', padding: 7, fontSize: 10 },
  colDescansoEstado: { width: '20%', padding: 7, fontSize: 10 },

  // Columnas para Vacaciones
  colVacNombre: { width: '36%', padding: 7, fontSize: 10 },
  colVacPeriodo: { width: '34%', padding: 7, fontSize: 10 },
  colVacDetalle: { width: '30%', padding: 7, fontSize: 10 },

  emptyText: {
    fontSize: 10,
    color: '#64748b',
    fontStyle: 'italic',
    padding: 10,
    textAlign: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 35,
    right: 35,
    textAlign: 'center',
    color: '#64748b',
    fontSize: 9,
    borderTopWidth: 1,
    borderTopColor: '#bbf7d0',
    paddingTop: 8,
  }
});

const formatearSubtituloRango = (inicio, fin) => {
  if (inicio && fin) {
    return inicio === fin
      ? `Fecha consultada: ${inicio}`
      : `Período consultado: Del ${inicio} al ${fin}`;
  }
  if (inicio) return `Período consultado: Desde ${inicio}`;
  if (fin) return `Período consultado: Hasta ${fin}`;
  return 'Todos los registros disponibles';
};

const DocumentoAusencias = ({ fechaInicio, fechaFin, descansos, vacaciones, logoUrl }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {logoUrl && <Image src={logoUrl} style={styles.logo} />}
          <View>
            <Text style={styles.businessName}>Centro de Copias La Ranita</Text>
            <Text style={styles.title}>Control de Descansos y Vacaciones</Text>
            <Text style={styles.subtitle}>{formatearSubtituloRango(fechaInicio, fechaFin)}</Text>
          </View>
        </View>
      </View>

      {/* SECCIÓN 1: DESCANSOS PROGRAMADOS */}
      <Text style={styles.sectionTitle}>1. Personal en Día de Descanso ({descansos.length})</Text>
      {descansos.length > 0 ? (
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={styles.colDescansoNombre}>Colaborador</Text>
            <Text style={styles.colDescansoFecha}>Fecha</Text>
            <Text style={styles.colDescansoTipo}>Categoría</Text>
            <Text style={styles.colDescansoEstado}>Estado</Text>
          </View>
          {descansos.map((item, idx) => (
            <View style={[styles.tableRow, { backgroundColor: idx % 2 === 1 ? '#f0fdf4' : '#ffffff' }]} key={idx}>
              <Text style={styles.colDescansoNombre}>{item.nombre_persona}</Text>
              <Text style={styles.colDescansoFecha}>{item.fecha_turno}</Text>
              <Text style={styles.colDescansoTipo}>{item.empleado_id ? 'Planilla / Formal' : 'Temporal'}</Text>
              <Text style={styles.colDescansoEstado}>Descanso</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyText}>No hay personal registrado en descanso para este período.</Text>
      )}

      {/* SECCIÓN 2: VACACIONES ACTIVAS */}
      <Text style={styles.sectionTitle}>2. Personal de Vacaciones ({vacaciones.length})</Text>
      {vacaciones.length > 0 ? (
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={styles.colVacNombre}>Colaborador</Text>
            <Text style={styles.colVacPeriodo}>Período ({'Días'})</Text>
            <Text style={styles.colVacDetalle}>Observación</Text>
          </View>
          {vacaciones.map((v, idx) => {
            const rangoVac = v.fecha_fin && v.fecha_fin !== v.fecha_inicio
              ? `${v.fecha_inicio} al ${v.fecha_fin}`
              : v.fecha_inicio;

            return (
              <View style={[styles.tableRow, { backgroundColor: idx % 2 === 1 ? '#f0fdf4' : '#ffffff' }]} key={idx}>
                <Text style={styles.colVacNombre}>{v.nombre_empleado}</Text>
                <Text style={styles.colVacPeriodo}>{rangoVac} ({v.dias_tomados}d)</Text>
                <Text style={styles.colVacDetalle}>{v.observacion || 'Vacaciones anuales'}</Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={styles.emptyText}>No hay personal en período de vacaciones para este período.</Text>
      )}

      <Text
        style={styles.footer}
        render={({ pageNumber, totalPages }) => `Centro de Copias La Ranita — Generado el ${new Date().toLocaleDateString('es-SV')} — Página ${pageNumber} de ${totalPages}`}
        fixed
      />
    </Page>
  </Document>
);

export const DescansosVacacionesPDF = ({ 
  fecha,
  fechaInicio, 
  fechaFin, 
  descansos = [], 
  vacaciones = [], 
  logoUrl = 'src/assets/Ranita.jpeg'
}) => {
  const inicio = fechaInicio ?? fecha ?? '';
  const fin = fechaFin ?? fecha ?? '';

  if (!inicio && !fin) return null;

  const nombreArchivo = inicio && fin && inicio !== fin
    ? `Descansos_y_Vacaciones_${inicio}_a_${fin}.pdf`
    : `Descansos_y_Vacaciones_${inicio || fin}.pdf`;

  return (
    <PDFDownloadLink
      document={
        <DocumentoAusencias
          fechaInicio={inicio}
          fechaFin={fin}
          descansos={descansos}
          vacaciones={vacaciones}
          logoUrl={logoUrl}
        />
      }
      fileName={nombreArchivo}
      className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
    >
      {({ loading }) => (loading ? 'Generando PDF...' : 'Descargar PDF de Ausencias')}
    </PDFDownloadLink>
  );
};
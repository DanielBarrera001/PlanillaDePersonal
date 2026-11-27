import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';
import logoRanita from '../../assets/Ranita.jpeg';

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: 'Helvetica', color: '#333333', lineHeight: 1.5 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: '#cccccc', paddingBottom: 10 },
  logo: { width: 45, height: 45, marginRight: 15, objectFit: 'contain' },
  headerText: { flex: 1 },
  title: { fontSize: 14, fontFamily: 'Helvetica-Bold', textTransform: 'uppercase' },
  subtitle: { fontSize: 11, marginTop: 4, color: '#555555' },
  section: { marginBottom: 15 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  label: { fontFamily: 'Helvetica-Bold', width: '40%' },
  value: { width: '60%' },
  table: { marginTop: 10, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 4 },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#f3f4f6', padding: 8 },
  tableHeader: { backgroundColor: '#f9fafb', fontFamily: 'Helvetica-Bold' },
  totalRow: { backgroundColor: '#f3f4f6', fontFamily: 'Helvetica-Bold' },
  col: { flex: 1 },
  textRight: { textAlign: 'right' },
  legalText: { marginTop: 20, fontSize: 9, lineHeight: 1.5, textAlign: 'justify' },
  signatures: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 55, paddingHorizontal: 20 },
  signatureBox: { width: '42%', borderTopWidth: 1, borderTopColor: '#000000', textAlign: 'center', paddingTop: 5 },
});

export const ReciboTemporalPDF = ({ temporal, pago, montoLetras }) => {
  const nombre = temporal?.nombre || 'Colaborador Temporal';
  const cargo = temporal?.cargo || 'Apoyo Temporal';
  const contacto = temporal?.contacto || '';
  const dui = pago?.dui_temporal || temporal?.dui || '';
  const conceptoDetalle = pago?.concepto_detalle?.trim()
    ? pago.concepto_detalle.trim()
    : `apoyo temporal en el cargo de ${cargo}`;

  const textoLegal = `Recibí a mi entera satisfacción la cantidad de ${montoLetras || pago.monto_letras || ''} ($${Number(pago.monto_neto).toFixed(2)}), en concepto de ${conceptoDetalle}, servicios prestados de forma eventual y temporal a favor de UDP Centro de Copias La Ranita. Declaro haber recibido dicha suma en este acto a mi entera satisfacción, no quedando pendiente ningún saldo, remuneración ordinaria ni extraordinaria a mi favor por los servicios temporales prestados, por lo que extiendo el presente recibo y finiquito.`;

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <Image src={logoRanita} style={styles.logo} />
          <View style={styles.headerText}>
            <Text style={styles.title}>UDP Centro de Copias La Ranita</Text>
            <Text style={styles.subtitle}>Comprobante de Pago por Servicios Temporales</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.row}>
            <Text style={styles.label}>Nombre del Colaborador:</Text>
            <Text style={styles.value}>{nombre}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Cargo / Función:</Text>
            <Text style={styles.value}>{cargo}</Text>
          </View>
          {contacto ? (
            <View style={styles.row}>
              <Text style={styles.label}>Contacto:</Text>
              <Text style={styles.value}>{contacto}</Text>
            </View>
          ) : null}
          <View style={styles.row}>
            <Text style={styles.label}>Fecha de Emisión:</Text>
            <Text style={styles.value}>{pago.fecha_pago}</Text>
          </View>
        </View>

        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={styles.col}>Concepto</Text>
            <Text style={[styles.col, styles.textRight]}>Monto</Text>
          </View>

          <View style={styles.tableRow}>
            <Text style={styles.col}>
              {pago.concepto_detalle?.trim()
                ? pago.concepto_detalle.trim()
                : `Servicios Temporales (${cargo})`}
              {Number(pago.dias_calculados) > 0
                ? ` — ${pago.dias_calculados} ${Number(pago.dias_calculados) === 1 ? 'día/turno' : 'días/turnos'}`
                : ''}
            </Text>
            <Text style={[styles.col, styles.textRight]}>${Number(pago.monto_bruto || 0).toFixed(2)}</Text>
          </View>

          {Number(pago.horas_extras) > 0 && (
            <View style={styles.tableRow}>
              <Text style={styles.col}>Horas Extras / Bonificación Adicional</Text>
              <Text style={[styles.col, styles.textRight]}>+${Number(pago.horas_extras).toFixed(2)}</Text>
            </View>
          )}

          <View style={[styles.tableRow, styles.totalRow]}>
            <Text style={styles.col}>TOTAL LÍQUIDO RECIBIDO</Text>
            <Text style={[styles.col, styles.textRight]}>${Number(pago.monto_neto).toFixed(2)}</Text>
          </View>
        </View>

        <Text style={styles.legalText}>{textoLegal}</Text>

        <View style={styles.signatures}>
          <View style={styles.signatureBox}>
            <Text>Entrega (Administración)</Text>
          </View>
          <View style={styles.signatureBox}>
            <Text>F: {nombre}</Text>
            {dui ? <Text style={{ marginTop: 4 }}>DUI: {dui}</Text> : null}
          </View>
        </View>
      </Page>
    </Document>
  );
};

export default ReciboTemporalPDF;
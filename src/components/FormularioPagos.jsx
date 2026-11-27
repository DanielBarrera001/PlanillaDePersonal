import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { calcularAguinaldo, calcularVacaciones, calcularQuincena25, calcularIndemnizacion } from '../utils/calculos';
import { numeroALetras } from '../utils/numeroALetras';
import { BotonDescargaPDF } from './pdf/BotonDescargaPDF';
import { Calculator, Receipt, CreditCard, Users, Calendar, MapPin, Palmtree, Eye, X } from 'lucide-react';

export const FormularioPagos = ({ empleados = [] }) => {
  // Filtramos únicamente colaboradores activos para selectores y métricas vigentes
  const empleadosActivos = empleados.filter((emp) => emp.activo !== false);

  const [temporalesActivos, setTemporalesActivos] = useState([]);
  const [modalidadPago, setModalidadPago] = useState('formal'); // 'formal' | 'temporal'

  const [totalCreditosPendientes, setTotalCreditosPendientes] = useState(0);
  const [clientesConDeuda, setClientesConDeuda] = useState(0);
  const [vacacionesTotalesUsadas, setVacacionesTotalesUsadas] = useState(0);

  // Estado para turnos del día y resumen de vacaciones del personal
  const [turnosHoy, setTurnosHoy] = useState([]);
  const [resumenVacacionesPersonal, setResumenVacacionesPersonal] = useState([]);

  // Estado para el previsualizador de fotos (Modal)
  const [fotoPrevisualizando, setFotoPrevisualizando] = useState(null); // { url, nombre }

  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState('');
  const [tipoPago, setTipoPago] = useState('quincena');
  const [periodoQuincena, setPeriodoQuincena] = useState('1'); // '1' para primera quincena, '2' para segunda

  // 1. ADELANTO (Descuento Único y Obligatorio - Solo formal)
  const [adelantoPendiente, setAdelantoPendiente] = useState(0);

  // 2. CRÉDITO DE INVERSIÓN (Abono Flexible/Variable - Solo formal)
  const [saldoCreditoInversion, setSaldoCreditoInversion] = useState(0);
  const [abonoCreditoFlex, setAbonoCreditoFlex] = useState('');

  // 3. HORAS EXTRAS / BONO
  const [montoHorasExtras, setMontoHorasExtras] = useState('');

  // 4. CAMPOS EXCLUSIVOS PARA TRABAJADORES TEMPORALES (Solo generación PDF)
  const [diasTemporal, setDiasTemporal] = useState('1');
  const [tarifaTemporal, setTarifaTemporal] = useState('');
  const [conceptoTemporal, setConceptoTemporal] = useState('');
  const [duiTemporal, setDuiTemporal] = useState('');

  const [montoHonorario, setMontoHonorario] = useState(0);
  const [pagoCalculado, setPagoCalculado] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cargarMetricasResumen();
    cargarTurnosDelDia();
    cargarTemporalesActivos();

    if (
      modalidadPago === 'formal' &&
      empleadoSeleccionado &&
      !empleadosActivos.some((e) => String(e.id) === String(empleadoSeleccionado))
    ) {
      setEmpleadoSeleccionado('');
      setPagoCalculado(null);
    }
  }, [empleados]);

  useEffect(() => {
    if (modalidadPago === 'formal' && empleadoSeleccionado) {
      cargarDeudasEmpleado(empleadoSeleccionado);
    } else {
      setAdelantoPendiente(0);
      setSaldoCreditoInversion(0);
      setAbonoCreditoFlex('');
      setMontoHorasExtras('');
    }
  }, [empleadoSeleccionado, modalidadPago]);

  const cargarTemporalesActivos = async () => {
    const { data, error } = await supabase
      .from('trabajadores_temporales')
      .select('*')
      .eq('activo', true)
      .order('nombre');
    if (!error && data) {
      setTemporalesActivos(data);
    }
  };

  const cargarTurnosDelDia = async () => {
    const hoyStr = new Date().toLocaleDateString('en-CA', { timeZone: 'America/El_Salvador' });
    const { data: turnosData } = await supabase
      .from('turnos_asignados')
      .select('*')
      .eq('fecha_turno', hoyStr);

    if (turnosData) {
      setTurnosHoy(turnosData);
    }
  };

  const cargarMetricasResumen = async () => {
    const empConVac = await Promise.all(
      empleadosActivos.map(async (emp) => {
        const { data: vacReg } = await supabase
          .from('vacaciones_registros')
          .select('dias_tomados')
          .eq('empleado_id', emp.id);

        const tomados = (vacReg || []).reduce((acc, curr) => acc + Number(curr.dias_tomados || 0), 0);
        return {
          ...emp,
          diasTomados: tomados,
          diasDisponibles: Math.max(0, 15 - tomados),
        };
      })
    );
    setResumenVacacionesPersonal(empConVac);

    const sumaVac = empConVac.reduce((acc, curr) => acc + (curr.diasTomados || 0), 0);
    setVacacionesTotalesUsadas(sumaVac);

    const { data: cuentas } = await supabase.from('creditos_cuentas').select('*, creditos_abonos(*)');
    if (cuentas) {
      let pendienteTotal = 0;
      let clientesDeudaSet = new Set();

      cuentas.forEach((cuenta) => {
        if (cuenta.estado !== 'pagado') {
          const abonado = (cuenta.creditos_abonos || []).reduce((a, c) => a + Number(c.monto_abono || 0), 0);
          const saldo = Math.max(0, Number(cuenta.monto_total) - abonado);
          if (saldo > 0) {
            pendienteTotal += saldo;
            clientesDeudaSet.add(cuenta.cliente_id);
          }
        }
      });

      setTotalCreditosPendientes(pendienteTotal);
      setClientesConDeuda(clientesDeudaSet.size);
    }
  };

  const cargarDeudasEmpleado = async (empId) => {
    const { data: adelantosData } = await supabase
      .from('pagos_registro')
      .select('adelanto_salario, observaciones')
      .eq('empleado_id', empId)
      .eq('monto_bruto', 0)
      .gt('adelanto_salario', 0);

    if (adelantosData) {
      const pendientes = adelantosData.filter((item) => !item.observaciones || !item.observaciones.includes('Saldado'));
      const totalAdelantos = pendientes.reduce((acc, curr) => acc + Number(curr.adelanto_salario || 0), 0);
      setAdelantoPendiente(totalAdelantos);
    } else {
      setAdelantoPendiente(0);
    }

    const { data: creditosData } = await supabase
      .from('pagos_registro')
      .select('credito_otorgado, descuento_credito')
      .eq('empleado_id', empId);

    if (creditosData) {
      const otorgados = creditosData.reduce((acc, curr) => acc + Number(curr.credito_otorgado || 0), 0);
      const abonados = creditosData.reduce((acc, curr) => acc + Number(curr.descuento_credito || 0), 0);
      const saldoActual = Math.max(0, otorgados - abonados);
      setSaldoCreditoInversion(saldoActual);
      setAbonoCreditoFlex('');
    } else {
      setSaldoCreditoInversion(0);
      setAbonoCreditoFlex('');
    }
  };

  const empleado =
    modalidadPago === 'formal'
      ? empleadosActivos.find((e) => String(e.id) === String(empleadoSeleccionado))
      : temporalesActivos.find((t) => String(t.id) === String(empleadoSeleccionado));

  const handleCambiarModalidad = (nuevaModalidad) => {
    setModalidadPago(nuevaModalidad);
    setEmpleadoSeleccionado('');
    setPagoCalculado(null);
    setMontoHorasExtras('');
    setDiasTemporal('1');
    setTarifaTemporal('');
    setConceptoTemporal('');
    setDuiTemporal('');
  };

  const handleCalcular = () => {
    if (!empleado) {
      alert('Selecciona un colaborador activo de la lista para continuar.');
      return;
    }

    const horasExtrasNum = parseFloat(montoHorasExtras) || 0;

    // --- FLUJO PARA TRABAJADOR TEMPORAL (SOLO PDF) ---
    if (modalidadPago === 'temporal') {
      const diasNum = parseFloat(diasTemporal) || 0;
      const tarifaNum = parseFloat(tarifaTemporal) || 0;

      if (diasNum <= 0 || tarifaNum <= 0) {
        alert('Ingresa una cantidad válida de días/turnos y la tarifa por día/turno.');
        return;
      }

      const montoBrutoTemp = diasNum * tarifaNum;
      const netoTemp = montoBrutoTemp + horasExtrasNum;

      setPagoCalculado({
        tipo_pago: 'temporal',
        fecha_pago: new Date().toLocaleDateString('en-CA', { timeZone: 'America/El_Salvador' }),
        monto_bruto: montoBrutoTemp,
        horas_extras: horasExtrasNum,
        descuento_isss: 0,
        descuento_afp: 0,
        descuento_renta: 0,
        adelanto_salario: 0,
        descuento_credito: 0,
        monto_neto: netoTemp,
        dias_calculados: diasNum,
        concepto_detalle: conceptoTemporal,
        dui_temporal: duiTemporal,
        monto_letras: numeroALetras(netoTemp),
      });
      return;
    }

    // --- FLUJO PARA PLANILLA FORMAL ---
    let resultado = {};
    const adelantoNum = parseFloat(adelantoPendiente) || 0;
    const abonoFlexNum = parseFloat(abonoCreditoFlex) || 0;
    const salarioBaseNum = parseFloat(empleado.salario_base) || 0;
    const esHonorarios = empleado.tipo_empleado === 'honorarios';

    if (abonoFlexNum > saldoCreditoInversion) {
      setPagoCalculado(null);
      alert(`ERROR: El abono al crédito ($${abonoFlexNum.toFixed(2)}) supera el saldo pendiente ($${saldoCreditoInversion.toFixed(2)}).`);
      return;
    }

    if (tipoPago === 'honorarios') {
      const montoNum = (parseFloat(montoHonorario) || salarioBaseNum) + horasExtrasNum;
      if (montoNum <= 0) {
        alert('Ingresa un monto válido para los honorarios.');
        return;
      }

      const totalDescuentos = adelantoNum + abonoFlexNum;
      if (totalDescuentos > montoNum) {
        setPagoCalculado(null);
        alert(`ERROR: Los descuentos totales ($${totalDescuentos.toFixed(2)}) superan el monto a facturar ($${montoNum.toFixed(2)}).`);
        return;
      }

      resultado = {
        tipo_pago: 'honorarios',
        fecha_pago: new Date().toLocaleDateString('en-CA', { timeZone: 'America/El_Salvador' }),
        monto_bruto: parseFloat(montoHonorario) || salarioBaseNum,
        horas_extras: horasExtrasNum,
        descuento_isss: 0,
        descuento_afp: 0,
        descuento_renta: 0,
        adelanto_salario: adelantoNum,
        descuento_credito: abonoFlexNum,
        monto_neto: montoNum - totalDescuentos,
        monto_letras: numeroALetras(montoNum - totalDescuentos),
      };
    } else {
      let resCalc = {};

      if (tipoPago === 'aguinaldo') {
        resCalc = calcularAguinaldo(salarioBaseNum, empleado.fecha_ingreso, 0);
      } else if (tipoPago === 'vacaciones') {
        resCalc = calcularVacaciones(salarioBaseNum, 30, 0);
      } else if (tipoPago === 'quincena_25') {
        resCalc = calcularQuincena25(salarioBaseNum, empleado.fecha_ingreso, 0);
      } else if (tipoPago === 'indemnizacion') {
        resCalc = calcularIndemnizacion(salarioBaseNum, empleado.fecha_ingreso);
      } else if (tipoPago === 'quincena') {
        const fechaIngresoEmp = new Date(empleado.fecha_ingreso + 'T00:00:00');
        const hoy = new Date();
        const anioActual = hoy.getFullYear();
        const mesActual = hoy.getMonth();

        let inicioDePeriodo;
        let finDePeriodo;

        if (periodoQuincena === '1') {
          inicioDePeriodo = new Date(anioActual, mesActual, 1);
          finDePeriodo = new Date(anioActual, mesActual, 15);
        } else {
          inicioDePeriodo = new Date(anioActual, mesActual, 16);
          finDePeriodo = new Date(anioActual, mesActual + 1, 0);
        }

        const fechaInicioEfectiva = fechaIngresoEmp > inicioDePeriodo ? fechaIngresoEmp : inicioDePeriodo;

        let diasCalculadosPeriodo = 0;
        if (fechaInicioEfectiva <= finDePeriodo) {
          const diffTiempo = finDePeriodo - fechaInicioEfectiva;
          diasCalculadosPeriodo = Math.floor(diffTiempo / (1000 * 60 * 60 * 24)) + 1;
        }

        const diasAjustados = Math.max(0, Math.min(15, diasCalculadosPeriodo));

        const salarioDiario = salarioBaseNum / 30;
        const montoBrutoQuincena = salarioDiario * diasAjustados;

        const descuentoISSS = esHonorarios ? 0 : Math.min(montoBrutoQuincena, 500) * 0.03;
        const descuentoAFP = esHonorarios ? 0 : montoBrutoQuincena * 0.0725;

        resCalc = {
          montoBruto: montoBrutoQuincena,
          descuentoISSS,
          descuentoAFP,
          descuentoRenta: 0,
          montoNeto: montoBrutoQuincena - descuentoISSS - descuentoAFP,
          diasCorresponden: diasAjustados,
        };
      }

      const bruto = Number(resCalc.montoBruto || resCalc.salario15Dias || resCalc.montoVacaciones || 0);
      const bono = Number(resCalc.montoBono || 0);
      const finalISSS = esHonorarios ? 0 : Number(resCalc.descuentoISSS || 0);
      const finalAFP = esHonorarios ? 0 : Number(resCalc.descuentoAFP || 0);
      const finalRenta = esHonorarios ? 0 : Number(resCalc.descuentoRenta || 0);

      let disponible =
        (resCalc.montoNeto !== undefined ? Number(resCalc.montoNeto) : bruto + bono - finalISSS - finalAFP - finalRenta) +
        horasExtrasNum;

      const totalDescuentos = adelantoNum + abonoFlexNum;
      if (totalDescuentos > disponible) {
        setPagoCalculado(null);
        alert(`ERROR: Los descuentos totales ($${totalDescuentos.toFixed(2)}) superan el dinero disponible del recibo ($${disponible.toFixed(2)}).`);
        return;
      }

      const netoCalculado = disponible - totalDescuentos;

      resultado = {
        tipo_pago: tipoPago,
        fecha_pago: new Date().toLocaleDateString('en-CA', { timeZone: 'America/El_Salvador' }),
        monto_bruto: bruto > 0 ? bruto : disponible - horasExtrasNum,
        monto_bono_vacaciones: bono,
        horas_extras: horasExtrasNum,
        descuento_isss: finalISSS,
        descuento_afp: finalAFP,
        descuento_renta: finalRenta,
        adelanto_salario: adelantoNum,
        descuento_credito: abonoFlexNum,
        monto_neto: netoCalculado,
        dias_calculados: resCalc.diasCorresponden || 15,
        monto_letras: numeroALetras(netoCalculado),
      };
    }

    setPagoCalculado(resultado);
  };

  const handleGuardarEnSupabase = async () => {
    if (!pagoCalculado || !empleado || modalidadPago === 'temporal') return;
    setGuardando(true);

    const { error } = await supabase.from('pagos_registro').insert([
      {
        empleado_id: empleado.id,
        empleado_nombre: empleado.nombre_completo,
        tipo_pago: tipoPago,
        monto_bruto: pagoCalculado.monto_bruto,
        monto_bono_vacaciones: pagoCalculado.monto_bono_vacaciones || 0,
        horas_extras: pagoCalculado.horas_extras || 0,
        descuento_isss: pagoCalculado.descuento_isss || 0,
        descuento_afp: pagoCalculado.descuento_afp || 0,
        descuento_renta: pagoCalculado.descuento_renta || 0,
        adelanto_salario: pagoCalculado.adelanto_salario || 0,
        credito_otorgado: 0,
        descuento_credito: pagoCalculado.descuento_credito || 0,
        monto_neto: pagoCalculado.monto_neto,
        fecha_pago: pagoCalculado.fecha_pago || new Date().toISOString().split('T')[0],
        observaciones: `Pago de ${tipoPago} ${pagoCalculado.horas_extras > 0 ? `(Incluye $${pagoCalculado.horas_extras} de horas extras)` : ''}`,
      },
    ]);

    if (error) {
      setGuardando(false);
      alert('Error al guardar el pago: ' + error.message);
      return;
    }

    if (pagoCalculado.adelanto_salario > 0) {
      await supabase
        .from('pagos_registro')
        .update({ observaciones: 'Saldado en planilla' })
        .eq('empleado_id', empleado.id)
        .eq('monto_bruto', 0)
        .gt('adelanto_salario', 0);
    }

    setGuardando(false);
    alert('¡Pago registrado con éxito!');

    setPagoCalculado(null);
    setAbonoCreditoFlex('');
    setMontoHorasExtras('');
    cargarMetricasResumen();
    cargarDeudasEmpleado(empleado.id);
  };

  return (
    <div className="w-screen relative left-1/2 -translate-x-1/2 px-4 sm:px-8 py-6 space-y-8">
      {/* ================= MODAL PREVISUALIZADOR DE FOTO ================= */}
      {fotoPrevisualizando && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setFotoPrevisualizando(null)}
        >
          <div
            className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-2xl max-w-md w-full relative flex flex-col items-center border border-slate-100 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setFotoPrevisualizando(null)}
              className="absolute top-3 right-3 p-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 rounded-full transition-colors"
              title="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base mb-3 text-center px-6 truncate w-full">
              {fotoPrevisualizando.nombre}
            </h3>

            <div className="w-full h-80 bg-slate-100 dark:bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center border border-slate-200 dark:border-slate-700">
              <img src={fotoPrevisualizando.url} alt={fotoPrevisualizando.nombre} className="w-full h-full object-contain" />
            </div>

            <p className="text-xs text-slate-400 dark:text-slate-500 mt-3">Fotografía oficial</p>
          </div>
        </div>
      )}

      {/* ================= TARJETAS DE MÉTRICAS / WIDGETS SUPERIORES ================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between transition-colors">
          <div>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Créditos Clientes</p>
            <h3 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-1">${totalCreditosPendientes.toFixed(2)}</h3>
            <p className="text-xs text-amber-600 dark:text-amber-500 font-medium mt-1">{clientesConDeuda} clientes con saldo</p>
          </div>
          <div className="p-4 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-2xl">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between transition-colors">
          <div>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Personal Activo</p>
            <h3 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-1">{empleadosActivos.length}</h3>
            <p className="text-xs text-emerald-600 dark:text-emerald-500 font-medium mt-1">
              Planilla • {temporalesActivos.length} temporales activos
            </p>
          </div>
          <div className="p-4 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between transition-colors">
          <div>
            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Vacaciones Usadas</p>
            <h3 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-1">{vacacionesTotalesUsadas} días</h3>
            <p className="text-xs text-blue-600 dark:text-blue-500 font-medium mt-1">Acumulado del equipo activo</p>
          </div>
          <div className="p-4 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-2xl">
            <Calendar className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ================= WIDGETS UNO ENCIMA DEL OTRO ================= */}
      <div className="space-y-6">
        {/* Widget 1: Turnos y Descansos de Hoy */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 transition-colors">
          <div className="flex items-center gap-2 mb-4">
            <MapPin className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Asignación de Turnos y Descansos para Hoy</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Local 1 */}
            <div className="bg-emerald-50/50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 p-4 rounded-xl">
              <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider block mb-2">Local 1</span>
              {turnosHoy.filter((t) => t.local === 'Local 1' && t.tipo_jornada !== 'Descanso').length > 0 ? (
                <div className="space-y-1.5">
                  {turnosHoy
                    .filter((t) => t.local === 'Local 1' && t.tipo_jornada !== 'Descanso')
                    .map((t) => {
                      const empEncontrado = empleados.find(
                        (e) =>
                          String(e.id) === String(t.empleado_id) ||
                          e.nombre_completo?.toLowerCase() === t.nombre_persona?.toLowerCase()
                      );
                      const tempEncontrado = temporalesActivos.find(
                        (tmp) =>
                          String(tmp.id) === String(t.temporal_id) ||
                          tmp.nombre?.toLowerCase() === t.nombre_persona?.toLowerCase()
                      );
                      const fotoUrl = t.foto_url || empEncontrado?.foto_url || tempEncontrado?.foto_url;

                      return (
                        <div
                          key={t.id}
                          className="bg-white dark:bg-slate-800 px-3 py-2 rounded-lg border border-emerald-100 dark:border-emerald-800/50 text-xs shadow-2xs flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            {fotoUrl ? (
                              <div
                                className="relative group cursor-pointer shrink-0"
                                onClick={() => setFotoPrevisualizando({ url: fotoUrl, nombre: t.nombre_persona })}
                                title="Ver fotografía en grande"
                              >
                                <img
                                  src={fotoUrl}
                                  alt={t.nombre_persona}
                                  className="w-9 h-9 rounded-full object-cover border-2 border-emerald-500 shadow-2xs group-hover:opacity-90 transition-opacity"
                                />
                                <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Eye className="w-3 h-3 text-white" />
                                </div>
                              </div>
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-200 dark:border-emerald-800">
                                {t.nombre_persona ? t.nombre_persona.charAt(0).toUpperCase() : 'U'}
                              </div>
                            )}
                            <div>
                              <span className="font-bold text-slate-800 dark:text-slate-200 block">{t.nombre_persona}</span>
                              <span className="text-[10px] text-emerald-700 dark:text-emerald-400">{t.tipo_jornada}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic">Sin personal asignado hoy.</p>
              )}
            </div>

            {/* Local 2 */}
            <div className="bg-indigo-50/50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800/50 p-4 rounded-xl">
              <span className="text-xs font-extrabold text-indigo-800 dark:text-indigo-400 uppercase tracking-wider block mb-2">Local 2</span>
              {turnosHoy.filter((t) => t.local === 'Local 2' && t.tipo_jornada !== 'Descanso').length > 0 ? (
                <div className="space-y-1.5">
                  {turnosHoy
                    .filter((t) => t.local === 'Local 2' && t.tipo_jornada !== 'Descanso')
                    .map((t) => {
                      const empEncontrado = empleados.find(
                        (e) =>
                          String(e.id) === String(t.empleado_id) ||
                          e.nombre_completo?.toLowerCase() === t.nombre_persona?.toLowerCase()
                      );
                      const tempEncontrado = temporalesActivos.find(
                        (tmp) =>
                          String(tmp.id) === String(t.temporal_id) ||
                          tmp.nombre?.toLowerCase() === t.nombre_persona?.toLowerCase()
                      );
                      const fotoUrl = t.foto_url || empEncontrado?.foto_url || tempEncontrado?.foto_url;

                      return (
                        <div
                          key={t.id}
                          className="bg-white dark:bg-slate-800 px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-800/50 text-xs shadow-2xs flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            {fotoUrl ? (
                              <div
                                className="relative group cursor-pointer shrink-0"
                                onClick={() => setFotoPrevisualizando({ url: fotoUrl, nombre: t.nombre_persona })}
                                title="Ver fotografía en grande"
                              >
                                <img
                                  src={fotoUrl}
                                  alt={t.nombre_persona}
                                  className="w-9 h-9 rounded-full object-cover border-2 border-indigo-500 shadow-2xs group-hover:opacity-90 transition-opacity"
                                />
                                <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Eye className="w-3 h-3 text-white" />
                                </div>
                              </div>
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs shrink-0 border border-indigo-200 dark:border-indigo-800">
                                {t.nombre_persona ? t.nombre_persona.charAt(0).toUpperCase() : 'U'}
                              </div>
                            )}
                            <div>
                              <span className="font-bold text-slate-800 dark:text-slate-200 block">{t.nombre_persona}</span>
                              <span className="text-[10px] text-indigo-700 dark:text-indigo-400">{t.tipo_jornada}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic">Sin personal asignado hoy.</p>
              )}
            </div>

            {/* En Descanso */}
            <div className="bg-amber-50/50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 p-4 rounded-xl">
              <span className="text-xs font-extrabold text-amber-800 dark:text-amber-400 uppercase tracking-wider block mb-2">En Descanso Hoy</span>
              {turnosHoy.filter((t) => t.tipo_jornada === 'Descanso').length > 0 ? (
                <div className="space-y-1.5">
                  {turnosHoy
                    .filter((t) => t.tipo_jornada === 'Descanso')
                    .map((t) => {
                      const empEncontrado = empleados.find(
                        (e) =>
                          String(e.id) === String(t.empleado_id) ||
                          e.nombre_completo?.toLowerCase() === t.nombre_persona?.toLowerCase()
                      );
                      const tempEncontrado = temporalesActivos.find(
                        (tmp) =>
                          String(tmp.id) === String(t.temporal_id) ||
                          tmp.nombre?.toLowerCase() === t.nombre_persona?.toLowerCase()
                      );
                      const fotoUrl = t.foto_url || empEncontrado?.foto_url || tempEncontrado?.foto_url;

                      return (
                        <div
                          key={t.id}
                          className="bg-white dark:bg-slate-800 px-3 py-2 rounded-lg border border-amber-100 dark:border-amber-800/50 text-xs shadow-2xs flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            {fotoUrl ? (
                              <div
                                className="relative group cursor-pointer shrink-0"
                                onClick={() => setFotoPrevisualizando({ url: fotoUrl, nombre: t.nombre_persona })}
                                title="Ver fotografía en grande"
                              >
                                <img
                                  src={fotoUrl}
                                  alt={t.nombre_persona}
                                  className="w-9 h-9 rounded-full object-cover border-2 border-amber-500 shadow-2xs group-hover:opacity-90 transition-opacity"
                                />
                                <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Eye className="w-3 h-3 text-white" />
                                </div>
                              </div>
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold text-xs shrink-0 border border-amber-200 dark:border-amber-800">
                                {t.nombre_persona ? t.nombre_persona.charAt(0).toUpperCase() : 'U'}
                              </div>
                            )}
                            <div>
                              <span className="font-bold text-slate-800 dark:text-slate-200 block">{t.nombre_persona}</span>
                              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium">🏖️ Día libre</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic">Ningún colaborador descansando hoy.</p>
              )}
            </div>
          </div>
        </div>

        {/* Widget 2: Control de Vacaciones */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 transition-colors">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <Palmtree className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">Control de Días de Vacaciones Disponibles</h3>
            </div>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Límite anual: 15 días</span>
          </div>

          {resumenVacacionesPersonal.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-56 overflow-y-auto pr-1">
              {resumenVacacionesPersonal.map((emp) => (
                <div
                  key={emp.id}
                  className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 p-3 rounded-xl flex justify-between items-center text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 block truncate max-w-[140px]" title={emp.nombre_completo}>
                      {emp.nombre_completo}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Tomados: {emp.diasTomados}d</span>
                  </div>
                  <span
                    className={`font-bold px-2 py-1 rounded-lg text-xs shrink-0 ${
                      emp.diasDisponibles > 0
                        ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    Disp: {emp.diasDisponibles}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-slate-400 dark:text-slate-500 text-xs bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
              No hay colaboradores activos registrados.
            </div>
          )}
        </div>
      </div>

      {/* ================= PROCESAMIENTO DE PLANILLA Y RECIBOS TEMPORALES ================= */}
      <div className="bg-white dark:bg-slate-800 p-6 md:p-8 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Calculator className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              Procesamiento de Planilla y Recibos
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              {modalidadPago === 'formal'
                ? 'Gestiona pagos, adelantos obligatorios, abonos y horas extras de planilla.'
                : 'Genera y descarga recibos PDF para trabajadores temporales (sin registro en historial).'}
            </p>
          </div>

          {/* Selector de Modalidad: Planilla vs Temporal */}
          <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 self-start">
            <button
              type="button"
              onClick={() => handleCambiarModalidad('formal')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                modalidadPago === 'formal'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Planilla / Formal
            </button>
            <button
              type="button"
              onClick={() => handleCambiarModalidad('temporal')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                modalidadPago === 'temporal'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Trabajador Temporal
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                {modalidadPago === 'formal' ? 'Colaborador de Planilla' : 'Trabajador Temporal Activo'}
              </label>
              <select
                value={empleadoSeleccionado}
                onChange={(e) => {
                  setEmpleadoSeleccionado(e.target.value);
                  setPagoCalculado(null);
                }}
                className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
              >
                <option value="">
                  {modalidadPago === 'formal'
                    ? '-- Selecciona un colaborador --'
                    : temporalesActivos.length === 0
                    ? '-- No hay trabajadores temporales activos --'
                    : '-- Selecciona un trabajador temporal --'}
                </option>
                {modalidadPago === 'formal'
                  ? empleadosActivos.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.nombre_completo} ({emp.tipo_empleado === 'honorarios' ? 'Servicios' : 'Planilla'})
                      </option>
                    ))
                  : temporalesActivos.map((temp) => (
                      <option key={temp.id} value={temp.id}>
                        {temp.nombre} — {temp.cargo}
                      </option>
                    ))}
              </select>
            </div>

            {modalidadPago === 'temporal' ? (
              /* ================= FORMULARIO PARA TRABAJADOR TEMPORAL ================= */
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Días / Turnos Trabajados
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={diasTemporal}
                      onChange={(e) => {
                        setDiasTemporal(e.target.value);
                        setPagoCalculado(null);
                      }}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="Ej. 1"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Pago por Día / Turno ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={tarifaTemporal}
                      onChange={(e) => {
                        setTarifaTemporal(e.target.value);
                        setPagoCalculado(null);
                      }}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="Ej. 15.00"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Horas Extras / Bono Extra ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={montoHorasExtras}
                      onChange={(e) => {
                        setMontoHorasExtras(e.target.value);
                        setPagoCalculado(null);
                      }}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      DUI para Firma (Opcional)
                    </label>
                    <input
                      type="text"
                      value={duiTemporal}
                      onChange={(e) => {
                        setDuiTemporal(e.target.value);
                        setPagoCalculado(null);
                      }}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="00000000-0"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Concepto / Fechas Cubiertas (Opcional)
                  </label>
                  <input
                    type="text"
                    value={conceptoTemporal}
                    onChange={(e) => {
                      setConceptoTemporal(e.target.value);
                      setPagoCalculado(null);
                    }}
                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="Ej. Cobertura de turno en Local 1 del 25 al 26 de noviembre"
                  />
                </div>
              </div>
            ) : (
              /* ================= FORMULARIO PARA PLANILLA FORMAL ================= */
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Concepto de Pago</label>
                    <select
                      value={tipoPago}
                      onChange={(e) => {
                        setTipoPago(e.target.value);
                        setPagoCalculado(null);
                      }}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                      <option value="quincena">Salario Quincenal / Ordinario</option>
                      <option value="quincena_25">Quincena 25</option>
                      <option value="aguinaldo">Aguinaldo</option>
                      <option value="vacaciones">Vacaciones</option>
                      <option value="indemnizacion">Indemnización</option>
                    </select>
                  </div>

                  {tipoPago === 'quincena' && (
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Periodo de Quincena</label>
                      <select
                        value={periodoQuincena}
                        onChange={(e) => {
                          setPeriodoQuincena(e.target.value);
                          setPagoCalculado(null);
                        }}
                        className="w-full p-3 bg-emerald-50/50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-400 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none font-medium"
                      >
                        <option value="1">1ª Quincena (Días 1 al 15)</option>
                        <option value="2">2ª Quincena (Días 16 al Fin de Mes)</option>
                      </select>
                    </div>
                  )}

                  <div className={tipoPago !== 'quincena' ? 'md:col-span-2' : ''}>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Adelanto Activo</label>
                    <div className="w-full p-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 font-bold flex items-center justify-between">
                      <span>${adelantoPendiente.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Abono a Crédito ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={abonoCreditoFlex}
                      onChange={(e) => setAbonoCreditoFlex(e.target.value)}
                      disabled={saldoCreditoInversion <= 0}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none disabled:opacity-50 disabled:bg-slate-100 dark:disabled:bg-slate-800"
                      placeholder="0.00"
                    />
                    {saldoCreditoInversion > 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Deuda de crédito: <strong className="text-rose-600 dark:text-rose-400">${saldoCreditoInversion.toFixed(2)}</strong>
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Horas Extras / Bono Extra ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={montoHorasExtras}
                      onChange={(e) => setMontoHorasExtras(e.target.value)}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="0.00"
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Monto ordenado por jefatura.</p>
                  </div>

                  {tipoPago === 'honorarios' && (
                    <div className="md:col-span-2">
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Monto Total Pactado ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={montoHonorario}
                        onChange={(e) => setMontoHonorario(e.target.value)}
                        className="w-full p-3 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                        placeholder="Ej. 150.00"
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={handleCalcular}
                disabled={!empleadoSeleccionado}
                className="w-full py-3.5 bg-slate-800 dark:bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-slate-900 dark:hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-md"
              >
                {modalidadPago === 'temporal' ? 'Preparar Recibo Temporal' : 'Efectuar Cálculos'}
              </button>
            </div>
          </div>

          {/* COLUMNA DERECHA: RESUMEN Y DESCARGA PDF */}
          <div className="lg:col-span-5">
            {pagoCalculado && empleado ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50 p-6 rounded-2xl shadow-sm h-full flex flex-col justify-between transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-400">
                      <Receipt className="w-5 h-5" />
                      <h3 className="text-lg font-bold">Desglose del Recibo</h3>
                    </div>
                    {modalidadPago === 'temporal' && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                        Temporal
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {modalidadPago === 'temporal' && (
                      <div className="flex justify-between text-sm text-slate-600 dark:text-slate-400">
                        <span>Colaborador ({empleado.cargo}):</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{empleado.nombre}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm text-slate-600 dark:text-slate-400">
                      <span>
                        {modalidadPago === 'temporal'
                          ? `Monto Base (${pagoCalculado.dias_calculados} d/t):`
                          : 'Monto Bruto:'}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">${pagoCalculado.monto_bruto.toFixed(2)}</span>
                    </div>

                    {pagoCalculado.horas_extras > 0 && (
                      <div className="flex justify-between text-sm text-emerald-700 dark:text-emerald-400 font-medium">
                        <span>Horas Extras / Bono:</span>
                        <span>+${pagoCalculado.horas_extras.toFixed(2)}</span>
                      </div>
                    )}

                    {pagoCalculado.descuento_isss > 0 && (
                      <div className="flex justify-between text-sm text-rose-600 dark:text-rose-400">
                        <span>Retención ISSS (3%):</span>
                        <span>-${pagoCalculado.descuento_isss.toFixed(2)}</span>
                      </div>
                    )}

                    {pagoCalculado.descuento_afp > 0 && (
                      <div className="flex justify-between text-sm text-rose-600 dark:text-rose-400">
                        <span>Retención AFP (7.25%):</span>
                        <span>-${pagoCalculado.descuento_afp.toFixed(2)}</span>
                      </div>
                    )}

                    {pagoCalculado.adelanto_salario > 0 && (
                      <div className="flex justify-between text-sm text-rose-600 dark:text-rose-400 font-medium">
                        <span>Descuento de Adelanto:</span>
                        <span>-${Number(pagoCalculado.adelanto_salario).toFixed(2)}</span>
                      </div>
                    )}

                    {pagoCalculado.descuento_credito > 0 && (
                      <div className="flex justify-between text-sm text-rose-600 dark:text-rose-400 font-medium">
                        <span>Abono a crédito:</span>
                        <span>-${Number(pagoCalculado.descuento_credito).toFixed(2)}</span>
                      </div>
                    )}

                    <div className="pt-4 mt-2 border-t border-emerald-200 dark:border-emerald-800/50">
                      <div className="flex justify-between items-end">
                        <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-500">LÍQUIDO A PAGAR</span>
                        <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                          ${pagoCalculado.monto_neto.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  <BotonDescargaPDF
                    tipoRecibo={modalidadPago === 'temporal' ? 'temporal' : tipoPago}
                    empleado={empleado}
                    pago={pagoCalculado}
                    monto={pagoCalculado.monto_neto}
                    montoLetras={pagoCalculado.monto_letras}
                  />

                  {modalidadPago === 'formal' ? (
                    <button
                      type="button"
                      onClick={handleGuardarEnSupabase}
                      disabled={guardando}
                      className="w-full py-3 bg-white dark:bg-slate-800 border-2 border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400 rounded-xl font-bold text-sm hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors"
                    >
                      {guardando ? 'Guardando en la nube...' : 'Guardar en el Historial'}
                    </button>
                  ) : (
                    <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                      Comprobante de emisión directa (no afecta el historial de planilla).
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/50 min-h-[250px] transition-colors">
                <Receipt className="w-12 h-12 mb-4 text-slate-300 dark:text-slate-600" />
                <p className="font-medium">El resumen del recibo aparecerá aquí</p>
                <p className="text-sm mt-1">
                  {modalidadPago === 'temporal'
                    ? 'Selecciona un trabajador temporal e indica los días y tarifa.'
                    : 'Selecciona un empleado y efectúa el cálculo.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
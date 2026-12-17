// 1. CÁLCULO DE AGUINALDO (Año completo = 15 días exactos; ingreso posterior = proporcional)
export function calcularAguinaldo(
  salarioMensual,
  fechaIngreso,
  adelantos = 0,
  aplicaRenta = false,
  tasaRenta = 0,
  fechaCalculo = new Date()
) {
  if (!fechaIngreso) {
    return {
      diasCorresponden: 0,
      montoBruto: 0,
      descuentoISSS: 0,
      descuentoAFP: 0,
      descuentoRenta: 0,
      adelantos: Number(adelantos),
      montoNeto: 0,
      anosAntiguedad: 0,
      diasTrabajados: 0,
    };
  }

  const [anioIng, mesIng, diaIng] = fechaIngreso.split('-').map(Number);
  const ingresoOriginal = new Date(anioIng, mesIng - 1, diaIng);

  const calculo = new Date(fechaCalculo);
  const anioCalculo = calculo.getFullYear();

  const inicioAnio = new Date(anioCalculo, 0, 1);      // 1 de enero
  const finAguinaldo = new Date(anioCalculo, 11, 20);  // 20 de diciembre
  const salarioDiario = salarioMensual / 30;

  // Si ingresó el 1 de enero o antes, corresponde el aguinaldo completo (15 días exactos)
  if (ingresoOriginal <= inicioAnio) {
    const diasCorresponden = 15;
    const montoBruto = salarioDiario * 15; // Ej. $408.80 -> $204.40 exactos
    const descuentoRenta = aplicaRenta ? montoBruto * (tasaRenta / 100) : 0;
    const montoNeto = montoBruto - descuentoRenta - adelantos;

    return {
      diasCorresponden,
      montoBruto: Number(montoBruto.toFixed(2)),
      descuentoISSS: 0,
      descuentoAFP: 0,
      descuentoRenta: Number(descuentoRenta.toFixed(2)),
      adelantos: Number(adelantos),
      montoNeto: Number(montoNeto.toFixed(2)),
      anosAntiguedad: 0,
      diasTrabajados: 365,
    };
  }

  // Si ingresó después del 1 de enero, se calcula proporcional hasta la fecha de corte
  const fechaFinEfectiva = calculo > finAguinaldo ? finAguinaldo : calculo;

  if (ingresoOriginal > fechaFinEfectiva) {
    return {
      diasCorresponden: 0,
      montoBruto: 0,
      descuentoISSS: 0,
      descuentoAFP: 0,
      descuentoRenta: 0,
      adelantos: Number(adelantos),
      montoNeto: 0,
      anosAntiguedad: 0,
      diasTrabajados: 0,
    };
  }

  const diffTiempo = Math.abs(fechaFinEfectiva - ingresoOriginal);
  const diasTrabajados = Math.min(Math.floor(diffTiempo / (1000 * 60 * 60 * 24)) + 1, 365);

  const montoBruto = ((salarioDiario * 15) / 365) * diasTrabajados;
  const diasCorresponden = Number(((15 / 365) * diasTrabajados).toFixed(2));

  const descuentoRenta = aplicaRenta ? montoBruto * (tasaRenta / 100) : 0;
  const montoNeto = montoBruto - descuentoRenta - adelantos;

  return {
    diasCorresponden,
    montoBruto: Number(montoBruto.toFixed(2)),
    descuentoISSS: 0,
    descuentoAFP: 0,
    descuentoRenta: Number(descuentoRenta.toFixed(2)),
    adelantos: Number(adelantos),
    montoNeto: Number(montoNeto.toFixed(2)),
    anosAntiguedad: 0,
    diasTrabajados,
  };
}

// 2. CÁLCULO DE VACACIONES (Con Bono, ISSS, AFP y Adelantos)
export function calcularVacaciones(
  salarioMensual,
  porcentajeBono = 30,
  adelantos = 0,
  aplicaDescuentos = true,
  tasaISSS = 3,       // 3% ISSS laboral
  tasaAFP = 7.25,     // 7.25% AFP laboral
  topeISSS = 1000     // Techo salarial ISSS ($1,000)
) {
  const salarioQuincenal = salarioMensual / 2;
  const montoBono = salarioQuincenal * (porcentajeBono / 100);
  const montoBruto = salarioQuincenal + montoBono;

  let descuentoISSS = 0;
  let descuentoAFP = 0;

  if (aplicaDescuentos) {
    // ISSS: 3% con tope máximo ($30)
    const baseISSS = Math.min(montoBruto, topeISSS);
    descuentoISSS = baseISSS * (tasaISSS / 100);

    // AFP: 7.25% sobre el monto bruto total
    descuentoAFP = montoBruto * (tasaAFP / 100);
  }

  const montoNeto = montoBruto - descuentoISSS - descuentoAFP - adelantos;

  return {
    salario15Dias: Number(salarioQuincenal.toFixed(2)),
    montoBono: Number(montoBono.toFixed(2)),
    montoBruto: Number(montoBruto.toFixed(2)),
    descuentoISSS: Number(descuentoISSS.toFixed(2)),
    descuentoAFP: Number(descuentoAFP.toFixed(2)),
    adelantos: Number(adelantos),
    montoNeto: Number(montoNeto.toFixed(2)),
  };
}

// 3. CÁLCULO DE QUINCENA 25 (Proporcional al tiempo laborado conforme a reglas de aguinaldo)
export function calcularQuincena25(salarioMensual, fechaIngreso, adelantos = 0) {
  if (!fechaIngreso) {
    const montoBrutoBase = salarioMensual / 2;
    return {
      montoBruto: Number(montoBrutoBase.toFixed(2)),
      descuentoISSS: 0,
      descuentoAFP: 0,
      descuentoRenta: 0,
      adelantos: Number(adelantos),
      montoNeto: Number((montoBrutoBase - adelantos).toFixed(2)),
    };
  }

  const [anioIng, mesIng, diaIng] = fechaIngreso.split('-').map(Number);
  const ingresoOriginal = new Date(anioIng, mesIng - 1, diaIng);

  const hoy = new Date();
  const anioActual = hoy.getFullYear();

  const inicioAnio = new Date(anioActual, 0, 1);
  const fechaInicio = ingresoOriginal > inicioAnio ? ingresoOriginal : inicioAnio;

  // Si trabajó el año completo o ingresó antes del año actual, le corresponde el 50% completo (la quincena entera)
  let montoBruto = salarioMensual / 2;

  if (ingresoOriginal > inicioAnio) {
    const diffTiempo = Math.abs(hoy - fechaInicio);
    const diasTrabajados = Math.floor(diffTiempo / (1000 * 60 * 60 * 24)) + 1;
    const proporcion = Math.min(diasTrabajados / 365, 1);
    montoBruto = (salarioMensual / 2) * proporcion;
  }

  const montoNeto = montoBruto - adelantos;

  return {
    montoBruto: Number(montoBruto.toFixed(2)),
    descuentoISSS: 0,
    descuentoAFP: 0,
    descuentoRenta: 0,
    adelantos: Number(adelantos),
    montoNeto: Number(montoNeto.toFixed(2)),
  };
}

// 4. Cálculo de vacaciones en días
export function calcularDiasAnualidad(fechaIngreso, diasTomadosEstePeriodo = 0) {
  if (!fechaIngreso) return { diasTotales: 15, diasDisponibles: 15, periodoTexto: '' };

  const [anioIng, mesIng, diaIng] = fechaIngreso.split('-').map(Number);
  const ingreso = new Date(anioIng, mesIng - 1, diaIng);

  const hoy = new Date();
  const anioActual = hoy.getFullYear();

  const aniversarioEsteAno = new Date(ingreso);
  aniversarioEsteAno.setFullYear(anioActual);

  let inicioPeriodo = new Date(aniversarioEsteAno);
  if (hoy < aniversarioEsteAno) {
    inicioPeriodo.setFullYear(anioActual - 1);
  }

  const finPeriodo = new Date(inicioPeriodo);
  finPeriodo.setFullYear(inicioPeriodo.getFullYear() + 1);

  const diasTotales = 15;
  const diasDisponibles = Math.max(0, diasTotales - diasTomadosEstePeriodo);

  return {
    diasTotales,
    diasDisponibles,
    diasTomados: diasTomadosEstePeriodo,
    periodoTexto: `${inicioPeriodo.toLocaleDateString()} - ${finPeriodo.toLocaleDateString()}`,
  };
}

// 5. CÁLCULO DE INDEMNIZACIÓN (Proporcional al ciclo actual)
export function calcularIndemnizacion(salarioMensual, fechaIngreso, fechaRetiro = new Date(), adelantos = 0) {
  if (!fechaIngreso) {
    return {
      diasCorresponden: 0,
      anosServicio: 0,
      montoBruto: 0,
      descuentoISSS: 0,
      descuentoAFP: 0,
      descuentoRenta: 0,
      adelantos: Number(adelantos),
      montoNeto: 0,
    };
  }

  const [anioIng, mesIng, diaIng] = fechaIngreso.split('-').map(Number);
  const ingresoOriginal = new Date(anioIng, mesIng - 1, diaIng);

  const retiro = new Date(fechaRetiro);
  const anioRetiro = retiro.getFullYear();

  const inicioAnio = new Date(anioRetiro, 0, 1);
  const fechaInicio = ingresoOriginal > inicioAnio ? ingresoOriginal : inicioAnio;

  const diffTiempo = Math.abs(retiro - fechaInicio);
  const diasTrabajados = Math.floor(diffTiempo / (1000 * 60 * 60 * 24));
  const proporcionAnio = diasTrabajados / 365;

  const montoBruto = salarioMensual * proporcionAnio;
  const montoNeto = montoBruto - adelantos;

  return {
    diasCorresponden: Number(diasTrabajados.toFixed(0)),
    anosServicio: Number(proporcionAnio.toFixed(2)),
    montoBruto: Number(montoBruto.toFixed(2)),
    descuentoISSS: 0,
    descuentoAFP: 0,
    descuentoRenta: 0,
    adelantos: Number(adelantos),
    montoNeto: Number(montoNeto.toFixed(2)),
  };
}
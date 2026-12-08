# Histórico documental · Conciliar sin ajustar a mano

**El problema.** Un movimiento repetido o un cargo sin respaldo puede hacer que el saldo del histórico no cuadre.

**La decisión.** Usar centavos enteros, identificar movimientos duplicados y mostrar la diferencia entre el saldo calculado y el reportado. El saldo del mes puede cuadrar y, aun así, no coincidir con el cierre anterior. Separo ambos hallazgos y dejo `null` cuando no hay un cierre anterior verificado. No invento un asiento para cerrar la cuenta.

- [Continuidad entre cortes](periods.py) · [Pruebas de diferencia entre periodos y monedas incompatibles](test_periods.py).
- [Conciliación](reconcile.py): deduplicación estricta y diferencia explícita.
- [Pruebas](test_reconcile.py): repetición idéntica, diferencia de un centavo y conflicto de identificador.

Muestra reconstruida con montos ficticios. No lee documentos bancarios ni contiene números de cuenta, nóminas o historiales personales.

**English:** Integer-cent balance reconciliation using synthetic transactions, with duplicate detection and explicit discrepancies.

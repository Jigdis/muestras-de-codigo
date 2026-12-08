# Histórico documental · Conciliar sin ajustar a mano

**El problema.** Un movimiento repetido o un cargo sin respaldo puede hacer que el saldo del histórico no cuadre.

**La decisión.** Usar centavos enteros, identificar movimientos duplicados y mostrar la diferencia entre el saldo calculado y el reportado. El código no inventa un asiento para cerrar la cuenta.

- [Conciliación](reconcile.py): deduplicación estricta y diferencia explícita.
- [Pruebas](test_reconcile.py): repetición idéntica, diferencia de un centavo y conflicto de identificador.

Muestra reconstruida con montos ficticios. No lee documentos bancarios ni contiene números de cuenta, nóminas o historiales personales.

**English:** Integer-cent balance reconciliation using synthetic transactions, with duplicate detection and explicit discrepancies.

<img width="100%" alt="JIDIS: cuaderno de ingeniería. Tres proyectos, decisiones explicadas y código navegable." src="./portada.svg">

## Cuaderno de ingeniería

Muestras de **proyectos propios**. Cada caso empieza por un problema concreto y lleva al punto del código que lo resuelve. Los fragmentos se reconstruyeron para el portafolio con datos sintéticos; no son copias de repos privados ni código de empleadores.

### 01 · Rutli: recuperar una aportación sin duplicarla

**Fallo que importa:** el servidor confirma una aportación, el teléfono pierde la respuesta y reintenta.  
**Qué ver:** idempotencia persistente, reintentos concurrentes y rollback de una escritura parcial.

[Leer el caso →](01-rutli/) · [Transacción →](01-rutli/registro.py) · [Pruebas →](01-rutli/test_registro.py)

### 02 · Producción 3D: comprobar que una exportación sí sirve

**Fallo que importa:** la ejecución termina, pero falta un archivo o cambió sin cambiar de tamaño.  
**Qué ver:** revisión y receta verificadas antes de aceptar las salidas; después, tamaño y SHA-256.

[Leer el caso →](02-render-qa/) · [Verificación →](02-render-qa/review.py) · [Pruebas →](02-render-qa/test_review.py)

### 03 · Conciliación: detectar diferencias sin inventar ajustes

**Fallo que importa:** el mismo movimiento aparece dos veces, o el saldo se desvía por un centavo.  
**Qué ver:** deduplicación por referencia, aritmética en centavos; separación entre diferencias del corte y saltos entre cortes.

[Leer el caso →](03-conciliacion/) · [Conciliación entre cortes →](03-conciliacion/periods.py) · [Pruebas →](03-conciliacion/test_periods.py)

---

**[Ismael Díaz · GitHub](https://github.com/Jigdis)** · [LinkedIn](https://www.linkedin.com/in/jidis/)

<details>
<summary>English summary</summary>

Three reconstructed engineering samples from independent projects: transaction-safe transit submissions, manifest-based verification of render exports, and exact reconciliation with synthetic transactions. Links go directly to the implementation and tests. No code from employers or private repositories is included.

</details>

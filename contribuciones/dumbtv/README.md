# Contribución independiente a dumbtv · política de recuperación

dumbtv es un proyecto de terceros, no un producto propio. Esta muestra contiene únicamente una clase nueva introducida por Jigdis en el [commit público](https://github.com/Jigdis/dumbtv/commit/5b6f8675e02145fa20a4afe8bb3f1009081442cc) y pruebas nuevas de la política aislada. Se conserva la [licencia MIT](LICENSE) y la atribución al proyecto original [humblemuzzu/dumbtv](https://github.com/humblemuzzu/dumbtv). No se reproduce el launcher, el código base de terceros ni las modificaciones a los workflows.

**Problema:** un redireccionamiento del launcher no debe provocar una recuperación que se ejecute indefinidamente.

**Decisión:** separar una política pura, limitar los reintentos a dos, detenerlos cuando la recuperación no está activa o está pausada, y distinguir ventanas del sistema de otras aplicaciones.

**Evidencia:** [clase original](GuardRecoveryPolicy.java) (blob eb69326678dcb3b053a08632d008765dba005d71) y [pruebas nuevas](GuardRecoveryPolicyTest.java) con paquetes ficticios.

```sh
javac -Xlint:all -d out GuardRecoveryPolicy.java GuardRecoveryPolicyTest.java
java -cp out tv.dumbtv.home.GuardRecoveryPolicyTest
```

Validación local, 2026-12-08: compilación Java y 16/16 comprobaciones aprobadas. No se ejecutó Android ni se comprobó el comportamiento en un televisor. La política presupone que el llamador mantiene un contador no negativo y que los nombres de clases/configuraciones obligatorios no son nulos. No se afirma aceptación upstream, integración ni una reducción cuantificada del consumo.

Otra contribución de Jigdis identificada por diff: [mantener la pantalla activa durante la vista de HDMI](https://github.com/Jigdis/dumbtv/commit/8f914981892df383a998e3670eb73777414fb851). Se enlaza el cambio, no se copia el código base ni se atribuye el proyecto completo al autor de la contribución.

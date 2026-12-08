/**
 * Spanish legal copy — translated from the English originals in legal/*.js.
 * The English version is binding; see `notice`.
 */
module.exports = {
  notice: "Esta página es una traducción ofrecida para tu comodidad; si difiere de la versión en inglés, prevalece la versión en inglés.",

  privacy: {
    meta: {
      title: "Vakit — Política de privacidad",
      description: "Política de privacidad de Vakit. No requiere cuenta ni recoge coordenadas GPS; los registros de jatm y los marcadores se sincronizan solo a través de tu propio Apple iCloud.",
    },
    title: "Política de <em>privacidad</em>",
    desc: "Última actualización: 24 de noviembre de 2026 — Versión 2.5.0\n\nVakit respeta tu privacidad. No hace falta crear una cuenta y no recogemos información que te identifique personalmente (nombre, correo electrónico, teléfono, fotos, contactos). Los horarios de oración, la dirección de la alquibla y los recordatorios se calculan por completo en tu dispositivo. Tu progreso de jatm, tus marcadores, metas y mezquitas favoritas permanecen en tu dispositivo y solo se sincronizan dentro de tu propia cuenta de Apple iCloud: nunca se envían a nuestros servidores. Tu lista de dhikr es la excepción: se envía a nuestros servidores junto con las estadísticas de uso para que podamos mejorar la app (consulta la sección 1). Todo lo que se envía a nuestros servidores está vinculado a un código de usuario permanente que no contiene datos identificativos. La única excepción es opcional: si apoyas Vakit, puedes enviar un nombre visible que escribas tú (un apodo sirve); solo se publica si tú lo eliges y puedes borrarlo cuando quieras.",
    sections: [
      {
        t: "1. Datos que recogemos",
        b: "Datos que NO recogemos:\n• Nombre, correo electrónico, teléfono, fotos, micrófono, cámara, contactos\n• Coordenadas GPS (latitud/longitud) – nunca se envían a nuestros servidores\n• Credenciales de cuenta (Vakit no tiene sistema de cuentas)\n\nDatos guardados en tu dispositivo y sincronizados dentro de tu espacio privado de iCloud:\n• Registros de dhikr, progreso del jatm, metas de adoración\n• Marcadores del Corán y de hadices, historial de lectura\n• Contadores de suras completadas, estado de las secciones de hadices\n• Tus registros de oraciones perdidas y de ayunos pendientes\n• Tus marcas de días de exención\n• Mezquitas favoritas\n• Preferencias de la app (idioma, método de cálculo, ajustes de notificaciones, tema)\n\nDatos que se envían a nuestros servidores, vinculados a un código de usuario permanente que no contiene datos identificativos (un seudónimo; no son datos anónimos):\n• Ubicación regional (país, ciudad, distrito) – NO coordenadas GPS\n• Modelo del dispositivo, versión de iOS/macOS, versión de la app, versión de watchOS\n• Preferencias de la app (idioma, método de cálculo, tema, escuela jurídica, tipo de calendario, el género que elegiste para la guía de la oración, las oraciones de las que quieres recibir notificaciones y tus preferencias de lectura del Corán y los hadices: tamaño de letra, traducción, recitador, grafía). Tu posición de lectura y tu historial NO se incluyen.\n• Estadísticas de uso de funciones (pantallas vistas, uso de funciones). Muestran que se usó una sección; por ejemplo, que se marcó un día de exención o que se registró una oración perdida. El registro en sí (la lista de tus anotaciones) no se envía. Lo que se envía es el hecho de que la acción ocurrió, junto con algunas cifras; por ejemplo, la oración que marcaste, tus recuentos diarios de adoración, lo que te queda por recuperar (qada) o el número de una aleya o de un hadiz que guardaste; como toda estadística, lleva una marca de tiempo.\n• El texto de las búsquedas que haces en la app (búsqueda en el Corán, hadices, dhikr, nombres de Alá, mezquitas y ajustes) – se recoge para ver con qué palabras no encuentras lo que buscas y corregir la búsqueda; se guardan como máximo 80 caracteres.\n• Tu lista de dhikr – nombre, tipo, categoría y contadores de cada dhikr, incluidos el texto árabe, la descripción y la fuente que introduces en los dhikr que añades tú. Se recoge para ver qué dhikr se usan y con qué frecuencia, y así mejorar la sección de dhikr.\n• Los nombres que das a tus listas de reproducción del Corán – para ver cómo se usan las listas; se guardan como máximo 80 caracteres.\n• Registros de donaciones – el importe y la moneda, si es única o mensual, los registros de inicio, cambio y renovación del apoyo mensual y el número de transacción de Apple. NO se incluyen datos de tarjeta, IBAN ni ningún otro dato de pago.\n• Informes de fallos (a través de Firebase Crashlytics; no contienen datos personales)\n• Diagnósticos de Apple MetricKit – informes de fallos, bloqueos y consumo excesivo de batería/CPU (direcciones de código, información del dispositivo y de la versión; sin datos personales). Se envían al servidor de Vakit para encontrar y corregir errores.\n\nComo este código de usuario se sincroniza a través del llavero de iCloud, los dispositivos con el mismo ID de Apple cuentan como un solo usuario y el código se conserva aunque elimines y reinstales la app. El código no contiene datos de identidad; tus datos nunca se venden ni se usan con fines publicitarios.\n\nLa única excepción es opcional: si apoyas Vakit, puedes enviar un nombre visible que escribas tú (un apodo sirve); solo se publica si tú lo eliges y puedes borrarlo cuando quieras.",
      },
      {
        t: "2. Cómo usamos tus datos",
        b: "• Cálculo de horarios de oración – La ubicación se procesa localmente en tu dispositivo y el cálculo se hace sin conexión con la biblioteca Adhan.\n• Dirección de la alquibla – La ubicación y el rumbo de la brújula se combinan en el dispositivo.\n• Nombre del lugar – Para mostrar el nombre del lugar donde estás, tus coordenadas se envían al servicio de nombres de lugares de Apple; no a los servidores de Vakit.\n• Recordatorios de adoración – iOS y macOS programan las notificaciones locales en el dispositivo.\n• Avisos – Los avisos de días benditos y de nuevas versiones se difunden mediante Firebase Cloud Messaging; no hay segmentación individual.\n• Actividad en vivo – Para que la Actividad en vivo de tu pantalla bloqueada pueda cerrarse cuando empieza la hora de la oración, se envían a nuestro servidor el token push de esa actividad, el token push del dispositivo y la hora de finalización. Solo se envía un único mensaje de «finalizar», y solo a ese dispositivo; el registro se elimina en un plazo de 3 días y no lleva ningún código de usuario ni dato identificativo.\n• Sermón del viernes – El sermón de la semana se descarga de la página pública del Diyanet; la petición no lleva datos identificativos.\n• Mezquitas cercanas – Tu ubicación se envía a Apple MapKit (búsqueda de mezquitas, distancia, indicaciones); no a los servidores de Vakit.\n• Datos de usuario (dhikr, jatm, marcadores) – Se guardan localmente con Core Data y se sincronizan dentro de tu espacio privado de Apple iCloud. De ellos, solo la lista de dhikr se envía además al servidor de Vakit (consulta la sección 1).\n• Desarrollo y mejora – Las estadísticas de uso (sin coordenadas GPS) se usan para supervisar el rendimiento y detectar errores.",
      },
      {
        t: "3. Sincronización con iCloud (CloudKit)",
        b: "Vakit sincroniza tus registros de adoración (dhikr, jatm, marcadores, metas, mezquitas favoritas) entre tus dispositivos mediante CloudKit de Apple. Estos datos:\n• Residen solo en la base de datos privada de tu propio ID de Apple.\n• Están cifrados en la infraestructura de Apple; ni nosotros, ni el personal de Apple, ni terceros pueden acceder a ellos.\n• Se sincronizan automáticamente entre iPhone, iPad, Mac y Apple Watch.\n• Permanecen solo en tu dispositivo si desactivas iCloud.\n• Se eliminan de todos tus dispositivos cuando usas Ajustes → «Eliminar la cuenta» o borras los datos de Vakit de iCloud.\n\nMás información: apple.com/legal/privacy",
      },
      {
        t: "4. Datos del Apple Watch y del Mac",
        b: "Vakit incluye una app complementaria para watchOS 9+. En el reloj:\n• El permiso de ubicación se concede por separado en el reloj; si Vakit está instalada en el iPhone, la ubicación llega mediante WatchConnectivity; si no, se usa el GPS del reloj.\n• El sensor de la brújula se procesa en el dispositivo para la alquibla; nunca se envía a un servidor.\n• No leemos datos de salud (HealthKit), actividad ni frecuencia cardiaca.\n• Las notificaciones se replican desde el iPhone mediante la duplicación de notificaciones de iOS; si el reloj funciona solo, programa sus propias notificaciones locales.\n\nEn el Mac (macOS 13+):\n• La app para Mac es la misma que la del iPhone; tus datos también se guardan en el dispositivo y se sincronizan dentro de tu propio espacio privado de iCloud.\n• Los Mac no tienen brújula, por lo que no hay brújula de la alquibla en tiempo real; la dirección y la distancia se calculan a partir de tu ubicación y se muestran como texto.\n• En el Mac, la ubicación procede de los servicios de localización basados en Wi-Fi en lugar del GPS, y tampoco se envía nunca a nuestros servidores.\n• El permiso y los ajustes de notificaciones son independientes en cada dispositivo; cambiarlos en el Mac no afecta a tu iPhone.",
      },
      {
        t: "5. Servicios de terceros",
        b: "Vakit usa los siguientes servicios con fines limitados. Ninguno está vinculado a tu identidad personal:\n\n• Apple iCloud / CloudKit – Sincronización de los datos de usuario (en tu espacio privado de iCloud).\n• Apple MapKit – Mezquitas cercanas, mapa e indicaciones (la ubicación se envía a Apple).\n• Firebase Crashlytics (Google) – Informes de fallos sin datos de identidad (traza de pila, modelo del dispositivo, versión de iOS/macOS).\n• Firebase Remote Config (Google) – Activación de funciones y despliegue gradual (no lee datos del dispositivo).\n• Apple StoreKit 2 – Donaciones voluntarias (únicas y mensuales). Los datos de pago los procesa Apple; Vakit nunca ve los datos de la tarjeta.\n• Firebase Cloud Messaging (Google) + Apple Push Notification (APNs) – Avisos de días benditos y de nuevas versiones. Los avisos se difunden por temas; no hay segmentación individual.\n• Diyanet (dinhizmetleri.diyanet.gov.tr) – Texto y audio del sermón del viernes.\n• Cloudflare – El contenido descargable (texto y traducciones del Corán, tafsir, hadices, páginas del mushaf, audio de recitaciones y traducciones, sonidos de notificación) procede de la red de almacenamiento y distribución de Cloudflare (R2/CDN), y los datos enviados al servidor de Vakit pasan por la conexión cifrada de Cloudflare (Tunnel). Estas solicitudes hacen pasar tu dirección IP por la infraestructura de Cloudflare; no contienen datos identificativos.\n• Servidor de Vakit (Alemania, Núremberg) – Estadísticas de uso, tu lista de dhikr, el texto de tus búsquedas, los nombres de tus listas de reproducción, los registros de donaciones y los diagnósticos de MetricKit, todo vinculado a un código de usuario que no contiene datos identificativos. Tus registros de jatm, marcadores, metas y lectura nunca se envían allí.\n\nNota: NO se usa Firebase Analytics; no se recoge el identificador de publicidad (IDFA).\n\nPolítica de privacidad de Google: policies.google.com/privacy",
      },
      {
        t: "6. Publicidad",
        b: "Vakit no muestra publicidad. La única fuente de ingresos de la app son las donaciones voluntarias de los usuarios.",
      },
      {
        t: "7. Donaciones (compras dentro de la app)",
        b: "Vakit es gratuita. Para apoyar al desarrollador puedes hacer donaciones voluntarias, únicas o mensuales, en niveles de 0,99 US$ a 399,99 US$ (o su equivalente en moneda local), desde la pantalla «Mantener vivo Vakit». Estas transacciones:\n• Las procesa Apple StoreKit 2; los datos de pago (tarjeta, IBAN, Apple Pay) solo se envían a Apple.\n• Vakit nunca ve ni guarda tu tarjeta, tu IBAN ni tu método de pago. El importe, la moneda y el tipo de la donación (única o mensual) y el número de transacción de Apple se registran en el servidor de Vakit, vinculados a tu código de usuario (consulta la sección 1).\n• El apoyo mensual es una suscripción de renovación automática; se gestiona y cancela cuando quieras en los ajustes de tu cuenta de App Store (se renueva salvo que se cancele al menos 24 horas antes de que termine el periodo).\n• Los reembolsos solo pueden solicitarse a través de Apple (reportaproblem.apple.com).\n• Nombre de apoyo opcional: si apoyas Vakit, puedes introducir un nombre visible a tu elección (no tiene que ser tu nombre real) y elegir que aparezca en la lista de apoyos y/o que se te recuerde en la oración de la Noche del Decreto. Ambas opciones están desactivadas por defecto. El nombre se guarda en nuestro servidor junto con tu código de usuario; solo aparece en la lista pública si lo activas y después de revisarse. Si vacías el nombre y guardas, o eliminas tu cuenta en la app, también se borra de nuestro servidor.",
      },
      {
        t: "8. Conservación de los datos",
        b: "• Datos locales del dispositivo – Se guardan hasta que eliminas la app.\n• Datos de iCloud – Se guardan hasta que quitas los datos de Vakit de iCloud o desactivas tu ID de Apple.\n• Datos en el servidor (estadísticas de uso, textos de búsqueda, lista de dhikr, nombres de listas de reproducción, registros de donaciones, diagnósticos de MetricKit) – No se borran automáticamente tras un plazo fijo; se conservan hasta que pidas su eliminación. Ajustes → Eliminar la cuenta en la app solo borra los datos de tu dispositivo y de iCloud, no los del servidor. Para que se borren tus datos del servidor, escribe a hakancelikdev@gmail.com; tu solicitud se atiende en un plazo máximo de 30 días.\n• Informes de fallos (Crashlytics) – Se conservan 90 días y después se eliminan.\n• Archivos de registro del servidor – Se conservan dentro de un límite de tamaño; al alcanzarlo, los más antiguos se eliminan automáticamente.\n• Nombre de apoyo – Se guarda hasta que lo quites; si vacías el nombre y guardas, o eliminas tu cuenta en la app, también se borra del servidor.",
      },
      {
        t: "9. Tus derechos (KVKK / RGPD)",
        b: "Según la KVKK de Turquía y el RGPD de la UE tienes derecho a:\n• Saber qué datos se recogen sobre ti\n• Oponerte al tratamiento de datos (retira los permisos de ubicación, notificaciones o movimiento en Ajustes → Vakit en iOS, o en Ajustes del Sistema → Vakit en el Mac)\n• Solicitar la eliminación de tus datos: Ajustes → Eliminar la cuenta borra todo lo que hay en tu dispositivo y en iCloud; no borra los datos de nuestro servidor. Para que se borren tus datos de nuestro servidor (incluidas las estadísticas de uso), escribe a hakancelikdev@gmail.com; tu solicitud se atiende en un plazo máximo de 30 días.\n• La portabilidad de los datos\n• Presentar una reclamación ante la autoridad KVKK\n\nEnvía tus solicitudes a hakancelikdev@gmail.com; respondemos en un plazo máximo de 30 días.",
      },
      {
        t: "10. Privacidad de los menores",
        b: "Vakit se ofrece en el App Store con una clasificación de 4+, pero no recogemos conscientemente datos personales de usuarios menores de 13 años. Si crees que un menor de 13 años ha facilitado datos, escribe a hakancelikdev@gmail.com y eliminaremos de inmediato los datos correspondientes.",
      },
      {
        t: "11. Seguridad",
        b: "Todos los datos locales permanecen en tu dispositivo, protegidos por el entorno aislado (sandbox) de iOS/macOS y el cifrado del dispositivo. Los datos de iCloud se cifran en la infraestructura de Apple. Los datos enviados a nuestro servidor se cifran durante la transmisión mediante HTTPS/TLS y se guardan en un servidor al que no se puede acceder directamente desde internet (solo es accesible a través de la conexión cifrada de Cloudflare); no contienen datos de identidad. Además, Vakit detecta jailbreak, depuradores e inyección de código para ofrecer una protección adicional en las operaciones sensibles.",
      },
      {
        t: "12. Cambios en esta política",
        b: "Esta política puede actualizarse a medida que la app evoluciona. Ante cambios importantes, se renueva la fecha de «Última actualización» de esta página y se muestra un aviso en la app. Te recomendamos revisar esta política periódicamente.",
      },
      {
        t: "13. Contacto",
        b: "Para preguntas, solicitudes o comentarios sobre privacidad: hakancelikdev@gmail.com\n\nResponsable del tratamiento: Hakan Çelik (Turquía)",
      },
    ],
  },

  terms: {
    meta: {
      title: "Vakit — Condiciones de uso",
      description: "Condiciones de uso de Vakit. De uso gratuito, con donaciones opcionales (compras dentro de la app); todas las funciones principales son gratuitas.",
    },
    title: "Condiciones de <em>uso</em>",
    desc: "Última actualización: 18 de octubre de 2026 — Versión 2.1.0\n\nAl descargar, instalar o usar nuestra app, aceptas quedar vinculado por estas Condiciones. Léelas con atención.",
    sections: [
      {
        t: "1. Aceptación de las Condiciones",
        b: "Al acceder a Vakit y usarla, aceptas quedar vinculado por los términos y condiciones de este acuerdo. Si no estás de acuerdo, no uses este servicio.",
      },
      {
        t: "2. Descripción del servicio",
        b: "Vakit es una app gratuita que ofrece herramientas de adoración como horarios de oración, dirección de la alquibla, Corán, hadices, un contador de dhikr, guías de oración y ablución, seguimiento del jatm y de las adoraciones, el sermón del viernes, mezquitas cercanas y un calendario de días religiosos. Funciona en iOS 16.4+ y macOS 13+, e incluye una app complementaria para Apple Watch con watchOS 9+.",
      },
      {
        t: "3. Uso gratuito y donaciones voluntarias",
        b: "Vakit es totalmente gratuita. Todas las funciones (horarios de oración, brújula de la alquibla, Corán, hadices, contador de dhikr, guías de oración y ablución, seguimiento del jatm, mezquitas cercanas, widgets y actividades en vivo) están disponibles para todos sin coste. No hay muro de pago ni nivel premium. La app no muestra publicidad.\n\nLa pantalla «Mantener vivo Vakit» ofrece únicamente formas voluntarias de apoyar al desarrollador; ninguna es obligatoria. Puedes hacer donaciones voluntarias de 0,99 US$ a 399,99 US$ (o su equivalente en moneda local) mediante compras integradas de Apple (StoreKit 2). Las donaciones pueden ser únicas o mensuales; la donación mensual es una suscripción de renovación automática que puedes cancelar cuando quieras en los ajustes de App Store (al menos 24 horas antes de que termine el periodo). Ninguna donación desbloquea funciones, porque en Vakit no hay nada bloqueado. Los reembolsos solo pueden solicitarse a través de Apple (reportaproblem.apple.com).\n\nEl apoyo mensual es una suscripción que se renueva automáticamente cada mes a través de tu cuenta de App Store, salvo que la canceles en los ajustes de App Store al menos 24 horas antes de que termine el periodo.",
      },
      {
        t: "4. Publicidad",
        b: "Vakit no muestra publicidad. La única fuente de ingresos de la app son las donaciones voluntarias de los usuarios.",
      },
      {
        t: "5. App complementaria para Apple Watch",
        b: "Vakit incluye una app complementaria para watchOS 9+ con horarios de oración, la brújula de la alquibla y complicaciones. El uso de la app del Watch está sujeto a estas Condiciones. Debido a las limitaciones del hardware del Apple Watch (precisión del GPS, desviación de la brújula, batería), los resultados en el reloj pueden diferir de los del iPhone.",
      },
      {
        t: "6. Responsabilidades del usuario",
        b: "Eres responsable de:\n• Seleccionar una ubicación y un método de cálculo correctos\n• Usar la app conforme a las leyes aplicables y las normas del App Store\n• No intentar aplicar ingeniería inversa a la app, crackearla ni hacer un uso indebido de ella\n• Mantener seguros tu dispositivo y tu cuenta de iCloud (tus datos se sincronizan entre tus dispositivos a través de Apple iCloud)",
      },
      {
        t: "7. Servicios de terceros",
        b: "Vakit usa los siguientes servicios de terceros y está sujeta a sus propios términos:\n• Apple iCloud / CloudKit (sincronización de datos de usuario)\n• Apple MapKit (mezquitas cercanas, mapas)\n• Firebase Crashlytics, Remote Config y Cloud Messaging (Google)\n• Apple StoreKit 2 (donaciones)\n• Cloudflare (almacenamiento y distribución del contenido descargable, conexión cifrada con el servidor de Vakit)\n• Diyanet (texto y audio del sermón del viernes)\n• Biblioteca Adhan (cálculo de los horarios de oración, código abierto)\n• SwiftAA (cálculos astronómicos, código abierto)\n• GRDB.swift (base de datos de contenido, código abierto)\n\nLos términos y políticas de privacidad de estos servicios pertenecen a sus respectivos proveedores.",
      },
      {
        t: "8. Propiedad intelectual",
        b: "El código y el diseño de la app pertenecen a Hakan Çelik; todos los derechos reservados. El código fuente de este sitio web es abierto bajo la licencia GPL-3.0 (github.com/hakancelikdev/vakit).\n\nEl contenido de terceros en Vakit pertenece a sus propietarios y se usa con respeto:\n• Texto árabe del Corán: dominio público\n• Traducciones del Corán, tafsir y traducciones de hadices: el crédito de cada texto (traductor, autor o editorial) se muestra a su lado en la app; los derechos pertenecen a las editoriales correspondientes.\n• Obras de la Biblioteca: la referencia de cada obra se muestra al inicio de la obra en la app; los derechos pertenecen a sus titulares.\n• Lecciones de Aprende a leer el Corán (Elifba): Diyanet İşleri Başkanlığı. Sonidos de notificación: Mixkit y Pixabay, con sus propias licencias.\n• Colores del tajwid: basados en quran-tajweed (cpfair), adaptados al texto de Vakit (CC BY 4.0).\n• El audio de la traducción, la guía de la ablución y la narración en turco de Aprende a leer el Corán usan voces sintéticas; estas voces no pertenecen a una persona real.\n• Grabaciones de recitaciones y del adhán, fuentes, imágenes y bibliotecas de código (Adhan, SwiftAA, GRDB.swift, Firebase): cada uno está sujeto a la licencia de su propietario.\n\nPuedes solicitar la lista completa de fuentes en hakancelikdev@gmail.com.\n\nLa app usa el audio del adhán y de las recitaciones exclusivamente con fines de adoración religiosa.",
      },
      {
        t: "9. Limitación de responsabilidad",
        b: "La app se ofrece «tal cual». Los cálculos de horarios de oración y de la alquibla buscan ser exactos, pero:\n• Puede haber desviaciones debidas a la precisión de la ubicación, la señal GPS, la calibración de la brújula y el método de cálculo elegido.\n• Para decisiones religiosas importantes, se recomienda confirmar con las autoridades religiosas locales.\n• Los sensores del Apple Watch (brújula magnética, GPS) pueden añadir desviaciones adicionales.\n• Puede producirse una pérdida de datos por problemas de sincronización de iCloud, cortes de red o pérdida del dispositivo; haz copia de seguridad de los datos importantes.\n\nEl desarrollador no se hace responsable de los daños directos o indirectos derivados del uso de la app.",
      },
      {
        t: "10. Cuenta y eliminación de datos",
        b: "Vakit no requiere cuenta. Al eliminar la app se borran todos los datos locales. Para borrar los datos sincronizados con iCloud: Ajustes > Eliminar la cuenta, o en iOS Ajustes > ID de Apple > iCloud > Vakit > Eliminar datos (en el Mac, Ajustes del Sistema > Cuenta de Apple > iCloud). Eliminar la cuenta no borra los datos de nuestro servidor; si quieres que se borren los datos guardados en nuestro servidor (incluidas las estadísticas de uso), escribe a hakancelikdev@gmail.com; tu solicitud se atiende en un plazo máximo de 30 días.",
      },
      {
        t: "11. Cambios en las Condiciones",
        b: "Estas Condiciones pueden actualizarse a medida que la app evoluciona y para reflejar requisitos legales. Ante cambios importantes, se renueva la fecha de «Última actualización» y se muestra un aviso en la app. Seguir usando la app supone aceptar las Condiciones actualizadas.",
      },
      {
        t: "12. Legislación aplicable y jurisdicción",
        b: "Estas Condiciones se rigen por las leyes de la República de Turquía. Las disputas se resolverán ante los tribunales turcos; en materia de derechos del consumidor, son competentes los tribunales de consumo locales. Si resides en la Unión Europea, se mantienen tus derechos locales como consumidor.",
      },
      {
        t: "13. Contacto",
        b: "Para preguntas sobre estas Condiciones: hakancelikdev@gmail.com\n\nDesarrollador: Hakan Çelik (Turquía)",
      },
    ],
  },

};

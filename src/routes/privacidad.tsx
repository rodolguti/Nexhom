import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacidad")({ component: PrivacyPage });

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-8">
      <h1 className="page-heading text-2xl font-bold">Política de privacidad</h1>
      <p>
        NEXHOM guarda el correo, nombre y WhatsApp de la cuenta, además de los contactos, teléfonos,
        notas, inmuebles, gestiones y preferencias que el usuario registra.
      </p>
      <p>
        Los contactos se mantienen separados por cuenta. NEXHOM no permite trasladarlos a otra
        cuenta. Puedes descargar una copia desde Reportes mientras tu acceso esté vigente.
      </p>
      <p>
        Hotmart procesa los pagos. NEXHOM recibe avisos de pago para actualizar el acceso; no guarda
        los datos de la tarjeta. Los avisos del proveedor se conservan en un registro interno
        protegido para evitar duplicados y resolver el estado de la suscripción.
      </p>
      <p>
        Los datos se conservan hasta seis meses después del vencimiento del acceso; luego se
        eliminan de forma permanente y no se pueden recuperar.
      </p>
      <p>
        Para consultas sobre tus datos:{" "}
        <a className="text-primary underline" href="mailto:nexhom-soporte@hotmail.com">
          nexhom-soporte@hotmail.com
        </a>
        .
      </p>
      <Link to="/ajustes" className="font-semibold text-primary underline">
        Volver a Mi cuenta
      </Link>
    </main>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/terminos")({ component: TermsPage });

function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-8">
      <h1 className="page-heading text-2xl font-bold">Términos del servicio</h1>
      <p>
        NEXHAB guarda los datos de contactos, inmuebles, gestiones y preferencias que ingresas para
        administrar tu actividad inmobiliaria. Tus datos pertenecen a tu cuenta y no se migran a
        otras cuentas.
      </p>
      <p>
        La cuenta tiene una prueba gratuita de 30 días. Al terminar, puedes iniciar sesión y
        consultar los nombres de tus contactos, pero necesitas un plan activo para crear registros o
        abrir su información completa.
      </p>
      <p>
        La oferta mensual de Hotmart incluye 25 días de prueba. Al terminar, Hotmart cobrará $ 18.900
        COP por mes, salvo que canceles antes desde tu cuenta de Hotmart.
      </p>
      <p>
        Los pagos y la información de pago son procesados por Hotmart. Puedes cancelar tu
        suscripción desde tu cuenta de Hotmart, en{" "}
        <a
          className="text-primary underline"
          href="https://consumer.hotmart.com"
          target="_blank"
          rel="noreferrer"
        >
          Mis compras
        </a>
        .
      </p>
      <p>
        Los datos se conservan hasta seis meses después del vencimiento del acceso. Cumplido ese
        plazo, la cuenta y sus datos se eliminan y no se pueden recuperar.
      </p>
      <p>
        Soporte:{" "}
        <a className="text-primary underline" href="mailto:nexhab-soporte@hotmail.com">
          nexhab-soporte@hotmail.com
        </a>
        .
      </p>
      <Link to="/ajustes" className="font-semibold text-primary underline">
        Volver a Mi cuenta
      </Link>
    </main>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacidad")({ component: PrivacyPage });

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-8">
      <h1 className="page-heading text-2xl font-bold">Política de Privacidad – NEXHAB</h1>
      <p>
        En NEXHAB tratamos la información necesaria para ofrecer una agenda comercial inmobiliaria.
        Recopilamos tu nombre y correo electrónico, y, cuando inicias sesión con Google, Facebook o
        Apple, podemos recibir también tu foto de perfil y la información básica que el proveedor
        autorice compartir. Además, recopilamos los datos comerciales que ingresas en tu agenda,
        como contactos, teléfonos, notas, inmuebles, gestiones y preferencias.
      </p>
      <h2 className="text-lg font-semibold">Cómo usamos la información</h2>
      <p>
        Usamos estos datos para autenticarte y administrar tu cuenta, operar las funciones del CRM y
        la agenda inmobiliaria, y brindarte soporte técnico. Los datos de tu agenda se asocian a tu
        cuenta para que puedas gestionar tu actividad.
      </p>
      <h2 className="text-lg font-semibold">Servicios de terceros</h2>
      <p>
        NEXHAB utiliza Supabase para autenticación y almacenamiento de datos, y puede utilizar Google,
        Facebook y Apple como proveedores de inicio de sesión. Resend se utiliza para el envío de
        correos electrónicos del servicio. Cada proveedor procesa información de acuerdo con sus
        propias condiciones y políticas de privacidad.
      </p>
      <p>
        No vendemos tus datos ni los compartimos con terceros para que los utilicen con fines
        publicitarios.
      </p>
      <h2 className="text-lg font-semibold">Tus derechos y contacto</h2>
      <p>
        Puedes solicitar acceso, corrección o eliminación de tus datos personales y hacer consultas
        sobre su tratamiento escribiendo a{" "}
        <a className="text-primary underline" href="mailto:soporte@nexhab.app">
          soporte@nexhab.app
        </a>
        . Para solicitar la eliminación de tu cuenta, consulta nuestra página de{" "}
        <Link className="text-primary underline" to="/eliminacion-de-datos">
          eliminación de datos
        </Link>
        .
      </p>
      <p className="text-sm text-muted-foreground">Última actualización: diciembre de 2026.</p>
      <Link to="/auth" className="font-semibold text-primary underline">
        Volver al acceso
      </Link>
    </main>
  );
}

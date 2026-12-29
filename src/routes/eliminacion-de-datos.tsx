import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/eliminacion-de-datos")({ component: DataDeletionPage });

function DataDeletionPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-8">
      <h1 className="page-heading text-2xl font-bold">Eliminación de Datos de Usuario – NEXHAB</h1>
      <p>
        Puedes pedir que eliminemos tu cuenta NEXHAB y todos los datos personales asociados, incluidos
        los datos básicos recibidos al iniciar sesión con Facebook, Google o Apple y la información
        que hayas guardado en tu agenda inmobiliaria.
      </p>
      <h2 className="text-lg font-semibold">Cómo solicitar la eliminación</h2>
      <ol className="list-decimal space-y-2 pl-6">
        <li>Abre la aplicación de correo asociada a la dirección registrada en tu cuenta NEXHAB.</li>
        <li>Escribe a <a className="text-primary underline" href="mailto:soporte@nexhab.app">soporte@nexhab.app</a>.</li>
        <li>Usa el asunto exacto: <strong>Solicitud de eliminación de datos</strong>.</li>
        <li>Envía el mensaje desde ese mismo correo registrado e indica que solicitas borrar tu cuenta y sus datos.</li>
        <li>Si no puedes escribir desde el correo registrado, contáctanos desde otra dirección e incluye el correo de la cuenta para que podamos verificar la solicitud.</li>
      </ol>
      <h2 className="text-lg font-semibold">Plazo</h2>
      <p>
        Confirmaremos la recepción en un plazo estimado de hasta 5 días hábiles. Una vez verificada,
        procesaremos la eliminación definitiva de la cuenta y sus datos personales dentro de los
        siguientes 30 días calendario. Es posible que conservemos la información que debamos retener
        por obligaciones legales o para resolver disputas, durante el tiempo exigido.
      </p>
      <Link to="/auth" className="font-semibold text-primary underline">
        Volver al acceso
      </Link>
    </main>
  );
}

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NEXHAB · Agenda comercial inmobiliaria" },
      { name: "description", content: "Agenda, prospección y seguimiento de clientes para asesores inmobiliarios." },
      { property: "og:title", content: "NEXHAB" },
      { property: "og:description", content: "Agenda comercial para asesores inmobiliarios." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/hoy" });
  },
});

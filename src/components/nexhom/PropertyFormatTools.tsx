import { useState } from "react";
import { Download, Eye, Mail, Share2 } from "lucide-react";
import { toast } from "sonner";
import type { Contact, OwnedProperty } from "@/lib/nexhom/types";
import { OPERATION_LABELS } from "@/lib/nexhom/types";
import { displayPhone, formatCOP } from "@/lib/nexhom/rules";

const features: Array<[keyof OwnedProperty, string]> = [
  ["duplex", "Dúplex"],
  ["serviceRoom", "Cuarto de servicio"],
  ["study", "Estudio"],
  ["jacuzzi", "Jacuzzi"],
  ["sauna", "Sauna"],
  ["livingDining", "Sala-comedor"],
  ["auxiliaryDining", "Comedor auxiliar"],
  ["americanKitchen", "Cocina americana"],
  ["laundryArea", "Zona de lavandería"],
  ["fireplace", "Chimenea"],
  ["bar", "Bar"],
  ["balcony", "Balcón"],
  ["terrace", "Terraza"],
  ["gasStove", "Estufa a gas"],
  ["gasHeater", "Calentador a gas"],
  ["garden", "Jardín"],
  ["entranceHall", "Hall de entrada"],
  ["bedroomHall", "Hall de habitaciones"],
  ["intercom", "Citófono"],
  ["lighting", "Iluminación"],
  ["parkingServitude", "Parqueadero con servidumbre"],
  ["storage", "Bodega / depósito"],
];

function escapeHtml(value: string | undefined) {
  return (value ?? "").replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );
}

function rows(contact: Contact, property: OwnedProperty) {
  const price = [
    property.saleValue !== undefined && `Venta: ${formatCOP(property.saleValue)}`,
    property.rentValue !== undefined && `Arriendo: ${formatCOP(property.rentValue)}/mes`,
  ]
    .filter(Boolean)
    .join(" · ");
  const address = [property.address, property.city].filter(Boolean).join(", ");
  return [
    ["Tipo de Inmueble", ""],
    ["Gestión", OPERATION_LABELS[property.operation]],
    ["Dirección", address],
    ["Nombre Conjunto", property.complexName ?? ""],
    ["Barrio", property.neighborhood ?? ""],
    ["Teléfono del Cliente", displayPhone(contact.countryCode, contact.phone)],
    ["No. de Habitaciones", property.rooms?.toString() ?? ""],
    ["No. de Baños", property.baths?.toString() ?? ""],
    ["Área Construida", property.area !== undefined ? `${property.area} m²` : ""],
    ["Área Privada", ""],
    ["Frente", ""],
    ["Fondo", ""],
    ["Precio", price],
    ["Valor Administración", property.adminFee !== undefined ? formatCOP(property.adminFee) : ""],
    ["Estrato", ""],
    ["Años de Construcción", property.yearsBuilt?.toString() ?? ""],
    ["Código", ""],
  ];
}

function description(property: OwnedProperty) {
  const amenities = features.filter(([key]) => property[key] === true).map(([, label]) => label);
  const sector = [
    property.sectorAccessRoads && "Vías de acceso",
    property.sectorShoppingCenters && "Centros comerciales",
    property.sectorSupermarkets && "Supermercados",
    property.sectorPublicTransport && "Transporte público",
    property.sectorParks && "Parques",
    property.sectorSchools && "Colegios",
    property.sectorHospitals && "Hospitales",
  ].filter(Boolean);
  return [
    property.notes?.trim(),
    amenities.length ? `Características: ${amenities.join(", ")}.` : "",
    sector.length ? `Sector: ${sector.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function documentHtml(contact: Contact, property: OwnedProperty, logoData: string) {
  const info = rows(contact, property);
  const body = escapeHtml(description(property)).replace(/\n/g, "<br>");
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:letter;margin:1.25cm}body{font-family:Arial,sans-serif;color:#111;font-size:10pt}img{width:175px;height:55px;object-fit:cover;object-position:center;margin:4px 0 18px}table{width:100%;border-collapse:collapse;table-layout:fixed}td{border:1px solid #111;padding:3px 5px;vertical-align:middle}td:first-child{width:43%;font-weight:bold;font-style:italic}.title{text-align:center;font-weight:bold;font-style:italic}.description{text-align:center;font-weight:bold;font-style:italic}.details{height:190px;vertical-align:top;white-space:normal}</style></head><body><img src="${logoData}" alt="NEXHAB"><table><tr><td colspan="2" class="title">INFORMACIÓN DE INMUEBLES PARA PUBLICAR</td></tr>${info.map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value ?? "")}</td></tr>`).join("")}<tr><td colspan="2" class="description">Descripción detallada del inmueble:</td></tr><tr><td colspan="2" class="details">${body}</td></tr></table></body></html>`;
}

export function PropertyFormatTools({
  contact,
  property,
}: {
  contact: Contact;
  property: OwnedProperty;
}) {
  const [preview, setPreview] = useState(false);
  const getFile = async () => {
    const logoUrl = "/nexhom-logo-light.jpeg";
    let logoData = logoUrl;
    try {
      const response = await fetch(logoUrl);
      if (response.ok) {
        const blob = await response.blob();
        logoData = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      /* The Word document can still use the project logo URL. */
    }
    const safeName = (contact.name || "inmueble").replace(/[^\p{L}\p{N}-]+/gu, "-");
    const html = documentHtml(contact, property, logoData);
    return new File([html], `Formato-inmueble-${safeName}.doc`, { type: "application/msword" });
  };
  const download = async () => {
    const file = await getFile();
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return file;
  };
  const share = async () => {
    const file = await getFile();
    if (navigator.canShare?.({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({ files: [file], title: "Formato de inmueble NEXHAB" });
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError"))
          toast.error("No se pudo compartir el archivo.");
      }
      return;
    }
    await download();
    toast.info("El formato se descargó. Adjunta el archivo en la aplicación que prefieras.");
  };
  const info = rows(contact, property);
  const detail = description(property);
  return (
    <>
      <button
        type="button"
        onClick={() => setPreview(true)}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary text-sm font-bold text-primary"
      >
        <Eye className="size-4" />
        Previsualizar formato del inmueble
      </button>
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Previsualización del formato del inmueble"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-2 sm:items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPreview(false);
          }}
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-background p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Previsualización del formato</h2>
              <button
                type="button"
                onClick={() => setPreview(false)}
                className="rounded-lg border px-3 py-2 text-sm font-semibold"
              >
                Cerrar
              </button>
            </div>
            <div className="mx-auto max-w-[8.5in] bg-white p-4 text-black shadow-sm sm:p-8">
              <img
                src="/nexhom-logo-light.jpeg"
                alt="NEXHAB"
                className="mb-4 h-12 w-44 object-cover object-center"
              />
              <table className="w-full border-collapse text-[11px] leading-tight">
                <tbody>
                  <tr>
                    <th
                      colSpan={2}
                      className="border border-black p-2 text-center font-bold italic"
                    >
                      INFORMACIÓN DE INMUEBLES PARA PUBLICAR
                    </th>
                  </tr>
                  {info.map(([label, value]) => (
                    <tr key={label}>
                      <th className="w-[43%] border border-black p-1 text-left font-bold italic">
                        {label}
                      </th>
                      <td className="border border-black p-1">{value || " "}</td>
                    </tr>
                  ))}
                  <tr>
                    <th
                      colSpan={2}
                      className="border border-black p-2 text-center font-bold italic"
                    >
                      Descripción detallada del inmueble:
                    </th>
                  </tr>
                  <tr>
                    <td
                      colSpan={2}
                      className="h-40 whitespace-pre-wrap border border-black p-2 align-top"
                    >
                      {detail || " "}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => void download()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground"
              >
                <Download className="size-4" />
                Guardar Word
              </button>
              <button
                type="button"
                onClick={() => void share()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-bold"
              >
                <Share2 className="size-4" />
                Compartir archivo
              </button>
              <a
                href={`mailto:?subject=${encodeURIComponent("Formato de inmueble NEXHAB")}&body=${encodeURIComponent("Adjunta el archivo Word descargado con el formato del inmueble.")}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-bold"
              >
                <Mail className="size-4" />
                Correo
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent("Te comparto el formato del inmueble. Descarga el archivo Word y adjúntalo en este chat.")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-bold"
              >
                WhatsApp
              </a>
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              “Compartir archivo” permite elegir WhatsApp, correo u otra aplicación cuando el
              dispositivo ofrece el menú para compartir archivos.
            </p>
          </div>
        </div>
      )}
    </>
  );
}

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { buildVoucherPdf, buildVoucherQrPng, PDF_KART_LABELS, VOUCHER_LAYOUT, VOUCHER_PAGE } from "./pdf";
import type { KartType } from "./types";

type Sample = {
  code: string;
  kart_type: KartType;
  duration_minutes: number;
  recipient_name?: string | null;
  purchaser_name?: string | null;
  valid_until?: string | null;
};

const SCALE = 1774 / VOUCHER_PAGE.widthMm;

function mm(value: number) {
  return value * SCALE;
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export const PREVIEW_SAMPLES: Sample[] = [
  {
    code: "KIB-5K74Y39D",
    kart_type: "390cc",
    duration_minutes: 20,
    purchaser_name: "Ana",
    recipient_name: "Miguel",
    valid_until: "2027-06-15",
  },
  {
    code: "KIB-AB12CD34",
    kart_type: "270cc",
    duration_minutes: 10,
    purchaser_name: "Maria João Fernandes da Silva Costa",
    recipient_name: "Francisco Xavier de Albuquerque",
    valid_until: "2026-12-31",
  },
  {
    code: "KIB-ZX98WQ76",
    kart_type: "bilugar",
    duration_minutes: 30,
    recipient_name: "Rui",
  },
  {
    code: "KIB-CR7KART1",
    kart_type: "crianca",
    duration_minutes: 20,
  },
];

export async function writeVoucherPreviews(outputDir = path.join(process.cwd(), "tmp", "voucher-previews")) {
  mkdirSync(outputDir, { recursive: true });
  const background = sharp(path.join(process.cwd(), "public", "images", "voucher-background.jpg"));

  for (const sample of PREVIEW_SAMPLES) {
    const pdf = await buildVoucherPdf({ ...sample, price_eur: 99 });
    writeFileSync(path.join(outputDir, `${sample.code}.pdf`), pdf);

    const { png, payload } = await buildVoucherQrPng(sample.code);
    const qr = VOUCHER_LAYOUT.qr;
    const qrPx = Math.round(mm(qr.code));
    const qrLeft = Math.round(mm(qr.x + qr.pad));
    const qrTop = Math.round(mm(qr.y + qr.pad));
    const resizedQr = await sharp(png).resize(qrPx, qrPx).png().toBuffer();

    const fields: string[] = [];
    if (sample.purchaser_name) fields.push(`DE: ${sample.purchaser_name}`);
    if (sample.recipient_name) fields.push(`PARA: ${sample.recipient_name}`);
    if (sample.valid_until) fields.push(`VALIDO: ${sample.valid_until}`);

    const svg = `
      <svg width="1774" height="887" xmlns="http://www.w3.org/2000/svg">
        <rect x="${mm(45.4)}" y="${mm(52.0)}" width="${mm(51.0)}" height="${mm(14.6)}" fill="#000000"/>
        <text x="${mm(VOUCHER_LAYOUT.colX)}" y="${mm(VOUCHER_LAYOUT.durationBaseline)}"
          font-size="${mm(16)}" font-weight="700" fill="#fec000">${sample.duration_minutes}</text>
        <text x="${mm(VOUCHER_LAYOUT.colX + 20)}" y="${mm(VOUCHER_LAYOUT.minutesBaseline)}"
          font-size="${mm(5.5)}" font-weight="700" fill="#ffffff">MINUTOS</text>
        <text x="${mm(VOUCHER_LAYOUT.colX)}" y="${mm(VOUCHER_LAYOUT.kartBaseline)}"
          font-size="${mm(4.2)}" font-weight="700" fill="#fec000">${escapeXml(PDF_KART_LABELS[sample.kart_type])}</text>
        ${fields
          .map(
            (line, index) =>
              `<text x="${mm(VOUCHER_LAYOUT.colX)}" y="${mm(VOUCHER_LAYOUT.fieldsStart + index * VOUCHER_LAYOUT.fieldStep)}"
                font-size="${mm(3.6)}" fill="#ffffff">${escapeXml(line)}</text>`,
          )
          .join("")}
        <rect x="${mm(qr.x)}" y="${mm(qr.y)}" width="${mm(qr.code + qr.pad * 2)}" height="${mm(qr.code + qr.pad * 2)}"
          rx="${mm(1.1)}" fill="#ffffff"/>
        <text x="${mm(qr.x + (qr.code + qr.pad * 2) / 2)}" y="${mm(qr.y - 2.4)}" text-anchor="middle"
          font-size="${mm(3.2)}" font-weight="700" fill="#ffffff">${sample.code}</text>
      </svg>
    `;

    const preview = await background
      .clone()
      .composite([
        { input: Buffer.from(svg), top: 0, left: 0 },
        { input: resizedQr, top: qrTop, left: qrLeft },
      ])
      .png()
      .toBuffer();

    writeFileSync(path.join(outputDir, `${sample.code}.png`), preview);
    writeFileSync(path.join(outputDir, `${sample.code}.url.txt`), payload);
  }

  return outputDir;
}

import { readFileSync } from "node:fs";
import path from "node:path";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { voucherPublicUrl } from "./codes";
import type { KartType } from "./types";

type PdfVoucher = {
  code: string;
  kart_type: KartType;
  duration_minutes: number;
  price_eur?: number;
  recipient_name?: string | null;
  purchaser_name?: string | null;
  valid_until?: string | null;
};

export const VOUCHER_PAGE = { widthMm: 210, heightMm: 105 };

export const PDF_KART_LABELS: Record<KartType, string> = {
  "270cc": "KART 270CC",
  "390cc": "KART 390CC",
  bilugar: "KART BI-LUGAR",
  crianca: "KART CRIANÇA",
};

const YELLOW: [number, number, number] = [254, 192, 0];
const WHITE: [number, number, number] = [255, 255, 255];

export const VOUCHER_LAYOUT = {
  colX: 47.2,
  colWidth: 50,
  durationBaseline: 58.6,
  minutesBaseline: 57.8,
  kartBaseline: 64.6,
  fieldsStart: 82.6,
  fieldStep: 7.1,
  qr: { x: 130.4, y: 82.2, code: 15.8, pad: 1.7 },
};

const COL_X = VOUCHER_LAYOUT.colX;
const COL_WIDTH = VOUCHER_LAYOUT.colWidth;
const QR = VOUCHER_LAYOUT.qr;

let cachedFonts: { oswald: string; montserratBold: string; montserratMedium: string } | null = null;
let cachedBackground: string | null = null;

function publicAsset(...segments: string[]) {
  return path.join(process.cwd(), "public", ...segments);
}

function loadBackgroundJpeg(): string {
  if (cachedBackground) return cachedBackground;
  try {
    cachedBackground = readFileSync(publicAsset("images", "voucher-background.jpg")).toString("base64");
  } catch {
    cachedBackground = readFileSync(publicAsset("images", "voucher-background.png")).toString("base64");
  }
  return cachedBackground;
}

function loadFonts() {
  if (cachedFonts) return cachedFonts;
  cachedFonts = {
    oswald: readFileSync(publicAsset("fonts", "vouchers", "Oswald-Bold.ttf")).toString("base64"),
    montserratBold: readFileSync(publicAsset("fonts", "vouchers", "Montserrat-Bold.ttf")).toString("base64"),
    montserratMedium: readFileSync(publicAsset("fonts", "vouchers", "Montserrat-Medium.ttf")).toString("base64"),
  };
  return cachedFonts;
}

function registerFonts(doc: jsPDF) {
  const fonts = loadFonts();
  doc.addFileToVFS("Oswald-Bold.ttf", fonts.oswald);
  doc.addFont("Oswald-Bold.ttf", "Oswald", "bold");
  doc.addFileToVFS("Montserrat-Bold.ttf", fonts.montserratBold);
  doc.addFont("Montserrat-Bold.ttf", "Montserrat", "bold");
  doc.addFileToVFS("Montserrat-Medium.ttf", fonts.montserratMedium);
  doc.addFont("Montserrat-Medium.ttf", "Montserrat", "normal");
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function fitFontSize(doc: jsPDF, text: string, maxWidth: number, maxSize: number, minSize: number) {
  let size = maxSize;
  doc.setFontSize(size);
  while (size > minSize && doc.getTextWidth(text) > maxWidth) {
    size -= 0.35;
    doc.setFontSize(size);
  }
  return size;
}

export async function buildVoucherQrPng(code: string): Promise<{ payload: string; png: Buffer }> {
  const payload = voucherPublicUrl(code);
  const png = await QRCode.toBuffer(payload, {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 512,
    color: { dark: "#000000", light: "#ffffff" },
  });
  return { payload, png };
}

export async function buildVoucherPdf(voucher: PdfVoucher): Promise<Buffer> {
  const { png } = await buildVoucherQrPng(voucher.code);
  const qrDataUrl = `data:image/png;base64,${png.toString("base64")}`;
  const background = loadBackgroundJpeg();

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [VOUCHER_PAGE.widthMm, VOUCHER_PAGE.heightMm],
    compress: true,
  });
  registerFonts(doc);

  const bgFormat = background.startsWith("/9j/") ? "JPEG" : "PNG";
  doc.addImage(background, bgFormat, 0, 0, VOUCHER_PAGE.widthMm, VOUCHER_PAGE.heightMm, "bg", "FAST");

  doc.setFillColor(0, 0, 0);
  doc.rect(45.4, 52.0, 51.0, 14.6, "F");

  const duration = String(voucher.duration_minutes);
  doc.setFont("Oswald", "bold");
  doc.setTextColor(...YELLOW);
  const durationSize = fitFontSize(doc, duration, 28, 40, 26);
  doc.text(duration, COL_X, VOUCHER_LAYOUT.durationBaseline);

  const minutesX = COL_X + doc.getTextWidth(duration) + 2.2;
  doc.setFont("Montserrat", "bold");
  doc.setFontSize(Math.max(10.5, durationSize * 0.32));
  doc.setTextColor(...WHITE);
  doc.text("MINUTOS", minutesX, VOUCHER_LAYOUT.minutesBaseline);

  const kartLabel = PDF_KART_LABELS[voucher.kart_type];
  doc.setFont("Montserrat", "bold");
  doc.setTextColor(...YELLOW);
  fitFontSize(doc, kartLabel, COL_WIDTH, 8.8, 6.8);
  doc.text(kartLabel, COL_X, VOUCHER_LAYOUT.kartBaseline);

  const fields: { label: string; value: string }[] = [];
  const purchaser = voucher.purchaser_name?.trim();
  const recipient = voucher.recipient_name?.trim();
  const validUntil = formatDate(voucher.valid_until);
  if (purchaser) fields.push({ label: "DE", value: purchaser });
  if (recipient) fields.push({ label: "PARA", value: recipient });
  if (validUntil) fields.push({ label: "VÁLIDO ATÉ", value: validUntil });

  let fieldY = VOUCHER_LAYOUT.fieldsStart;
  for (const field of fields) {
    doc.setFont("Montserrat", "bold");
    doc.setFontSize(6.3);
    doc.setTextColor(...YELLOW);
    doc.text(field.label, COL_X, fieldY);

    doc.setFont("Montserrat", "normal");
    doc.setTextColor(...WHITE);
    fitFontSize(doc, field.value, COL_WIDTH, 10.2, 6.5);
    doc.text(field.value, COL_X, fieldY + 3.9);
    fieldY += VOUCHER_LAYOUT.fieldStep;
  }

  const qrOuter = QR.code + QR.pad * 2;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(QR.x, QR.y, qrOuter, qrOuter, 1.1, 1.1, "F");
  doc.addImage(qrDataUrl, "PNG", QR.x + QR.pad, QR.y + QR.pad, QR.code, QR.code, "qr", "FAST");

  doc.setFont("Montserrat", "bold");
  doc.setTextColor(...WHITE);
  fitFontSize(doc, voucher.code, qrOuter + 4, 7.4, 5.6);
  doc.text(voucher.code, QR.x + qrOuter / 2, QR.y - 2.4, { align: "center" });

  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}

export function pdfFilename(code: string) {
  return `voucher-${code.toLowerCase()}.pdf`;
}

export function pdfOmitsCustomerPrice(pdf: Buffer): boolean {
  const text = pdf.toString("latin1");
  return !/Pre[cç]o/i.test(text) && !/\u20ac/.test(text);
}

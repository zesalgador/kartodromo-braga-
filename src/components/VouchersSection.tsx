"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { Gift, ChevronDown, Mail, MapPin } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Button } from "@/components/ui/Button";
import { ButtonElement } from "@/components/ui/Button";
import { siteConfig } from "@/data/content";
import { useTranslations } from "@/i18n/LanguageProvider";

// Visible artwork bounds in the original 1024px-wide files, excluding baked-in margins.
const voucherImages = [
  { src: "/images/vouchers/voucher-10-minutos.png", height: 464, left: 21, top: 69, width: 982 },
  { src: "/images/vouchers/voucher-20-minutos.png", height: 471, left: 13, top: 62, width: 996 },
  { src: "/images/vouchers/voucher-30-minutos.jpg", height: 401, left: 0, top: 70, width: 1024 },
];

function VoucherArtwork({ index, alt }: { index: number; alt: string }) {
  const { src, height, left, top, width } = voucherImages[index];

  return (
    <div
      className="relative aspect-[3/1] w-full overflow-hidden"
      style={{
        // Continue the footer below the tightly framed 30-minute logo.
        background: index === 2 ? "linear-gradient(to right, #101010 74.45%, #ffb600 74.45%)" : undefined,
      }}
    >
      <Image
        src={src}
        alt={alt}
        width={1024}
        height={height}
        unoptimized
        className="absolute h-auto max-w-none"
        style={{
          width: `${(1024 / width) * 100}%`,
          left: `${(-left / width) * 100}%`,
          top: `${(-top / width) * 300}%`,
        }}
      />
    </div>
  );
}

export function VouchersSection() {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTranslations();

  const voucherEmailHref = useMemo(
    () =>
      `${siteConfig.gmailComposeHref}&su=${encodeURIComponent(t.vouchers.emailSubject)}&body=${encodeURIComponent(t.vouchers.emailBody)}`,
    [t.vouchers.emailSubject, t.vouchers.emailBody],
  );

  useEffect(() => {
    const openFromHash = () => {
      if (window.location.hash === "#vouchers") {
        setIsOpen(true);
      }
    };

    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  return (
    <section id="vouchers" className="relative bg-kib-black py-20 sm:py-28">
      <div className="absolute inset-0 speed-lines opacity-30" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionTitle title={t.vouchers.title} subtitle={t.vouchers.subtitle} />

        <div className="text-center">
          <ButtonElement
            type="button"
            variant="primary"
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            className="min-w-[220px]"
          >
            <Gift className="h-4 w-4" />
            {isOpen ? t.vouchers.hideButton : t.vouchers.showButton}
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </ButtonElement>
        </div>

        <div
          className={`transition-all duration-300 ${
            isOpen
              ? "pointer-events-auto mt-10 max-h-[5000px] opacity-100"
              : "pointer-events-none mt-0 max-h-0 overflow-hidden opacity-0"
          }`}
          aria-hidden={!isOpen}
        >
          <div className="grid gap-6 md:grid-cols-3">
            {t.vouchers.items.slice(0, voucherImages.length).map((item, index) => (
              <article
                key={item.title}
                className="kib-panel overflow-hidden rounded-2xl"
              >
                <VoucherArtwork index={index} alt={item.alt} />
                <div className="border-t border-white/10 px-5 py-4">
                  <h3 className="text-base font-bold text-white sm:text-lg">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-kib-muted">{item.description}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <Button
              href={voucherEmailHref}
              variant="primary"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto"
            >
              <Mail className="h-4 w-4" />
              {t.vouchers.requestByEmail}
            </Button>
            <p className="flex max-w-lg items-center justify-center gap-2.5 rounded-xl border border-kib-red/30 bg-kib-red/10 px-5 py-3.5 text-sm font-semibold text-white sm:text-base">
              <MapPin className="h-5 w-5 shrink-0 text-kib-red" />
              {t.vouchers.pickupNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

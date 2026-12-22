import { Header } from "@/components/Header";
import { Footer, FloatingContact } from "@/components/Footer";
import "./mobile.css";
import "./watermark.css";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Header />
      {children}
      <Footer />
      <FloatingContact />
    </>
  );
}

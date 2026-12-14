import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FacturaCliente from "@/components/site/FacturaCliente";

export const metadata = {
  title: "Tu factura",
  description: "Consulta y descarga tu factura de Mudanzas del Sur.",
  robots: { index: false, follow: false },
};

export default function FacturaPage() {
  return (
    <>
      <Header />
      <main id="main">
        <FacturaCliente />
      </main>
      <Footer />
    </>
  );
}

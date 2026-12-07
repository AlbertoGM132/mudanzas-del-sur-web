import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Aceptar from "@/components/site/Aceptar";

export const metadata = {
  title: "Tu presupuesto",
  description: "Revisa, acepta y firma tu presupuesto de Mudanzas del Sur.",
  robots: { index: false, follow: false },
};

export default function AceptarPage() {
  return (
    <>
      <Header />
      <main id="main">
        <Aceptar />
      </main>
      <Footer />
    </>
  );
}

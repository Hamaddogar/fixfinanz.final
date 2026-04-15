import Experts from "@/components/sections/Experts";
import Hero from "../components/sections/Hero";
import Services from "@/components/sections/Services";
import Header from "@/components/layout/Header/Header";
import Footer from "@/components/layout/Footer/Footer";
import HomeBootstrap from "./HomeBootstrap";

export default function Home() {
  return (
    <main>
      <HomeBootstrap />
      <Header />
      <Hero />
      <Experts />
      <Services />
      <Footer />
    </main>
  );
}

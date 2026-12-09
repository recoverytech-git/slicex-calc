import Header from "../components/Header";
import BackLink from "../components/BackLink";
import PageTransition from "../components/PageTransition";
import Alavancar from "../components/Alavancar";
import { DB_CSS } from "../components/dbEstilos";

export default function CalcAlavancar() {
  return (
    <PageTransition>
      <div className="page-bg">
        <style>{DB_CSS}</style>
        <Header subtitle="Calculadora Alavancar" />
        <main className="db-wrap">
          <BackLink />
          <Alavancar />
        </main>
      </div>
    </PageTransition>
  );
}

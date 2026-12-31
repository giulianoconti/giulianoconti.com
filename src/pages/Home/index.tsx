import Hero from "./Hero";
import IsoGrid from "./IsoGrid";
import "./styles.scss";

// The whole page is the terminal: recruiters get role, experience, projects,
// skills, contact and the CV from commands (or the buttons under it).
export default function Home() {
  return (
    <main id="page" className="home_page">
      <IsoGrid />
      <div className="home_spotlight" aria-hidden="true" />
      <Hero />
    </main>
  );
}

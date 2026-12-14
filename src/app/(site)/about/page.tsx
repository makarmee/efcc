import { CreateCardLink } from "../../../components/layout/site-brand";
import { SiteDocument } from "../../../components/layout/site-document";
import { developerProfile, unofficialProject } from "../../../components/layout/site-identity";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/about", "About", "Meet EFCC, a free, independent football card creator built by Mahdi for fans to design and export their own cards.");

export default function AboutPage() {
  return (
    <SiteDocument title="About EFCC" intro="EFCC — eFootball Card Creator is a free browser-based tool for designing custom football player cards.">
      <div className="site-prose">
        <section>
          <h2>Built for football fans</h2>
          <p>EFCC gives fans a way to design a card for a favorite player, a friend, or a fictional squad. Pick a card style, add player details and a portrait, and download the result as a PNG.</p>
          <p>{unofficialProject}</p>
        </section>
        <section>
          <h2>Your browser is your workspace</h2>
          <p>The editor processes portraits and builds the card in your browser. It automatically saves the current project there, so you can come back to it on the same browser profile and website address. EFCC is free and requires no account.</p>
        </section>
        <section>
          <h2>Developer</h2>
          <p>EFCC is developed by Mahdi. <a href={developerProfile}>Mahdi on GitHub</a></p>
        </section>
        <CreateCardLink />
      </div>
    </SiteDocument>
  );
}

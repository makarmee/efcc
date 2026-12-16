import Link from "next/link";
import { CreateCardLink } from "../../../components/layout/site-brand";
import { SiteDocument } from "../../../components/layout/site-document";
import { developerProfile, unofficialProject } from "../../../components/layout/site-identity";
import { describePage, siteVersion } from "../../page-metadata";

export const metadata = describePage("/about", "About", `About EFCC v${siteVersion}, a free, independent football card creator with local portrait editing and PNG export.`);

export default function AboutPage() {
  return (
    <SiteDocument title="About EFCC" intro={`EFCC v${siteVersion} is a free browser editor for custom football player cards.`}>
      <div className="site-prose">
        <section>
          <h2>Make a card for any player</h2>
          <p>Design a card for a favorite player, a friend, or a fictional player. Each card starts with a template and a compatible frame.</p>
          <p>{unofficialProject}</p>
        </section>
        <section>
          <h2>Portrait editing</h2>
          <p>Open <strong>Edit Player Image</strong> to work on a PNG, JPEG, or WebP portrait. Remove the background with AI, then refine the edges with Eraser or Restore Brush.</p>
          <p>Crop the portrait, shape or fade its lower edge, or flip it horizontally. The editor keeps your original file, so you can revisit your edits. <Link href="/help#remove-background">See the illustrated portrait guide</Link>.</p>
        </section>
        <section>
          <h2>Local editing and saving</h2>
          <p>Your browser edits portraits and creates the finished PNG. Auto Save keeps the current card available in the same browser profile and at the same website address.</p>
        </section>
        <section>
          <h2>Developer</h2>
          <p>Mahdi develops EFCC. <a href={developerProfile}>Mahdi on GitHub</a></p>
        </section>
        <CreateCardLink />
      </div>
    </SiteDocument>
  );
}

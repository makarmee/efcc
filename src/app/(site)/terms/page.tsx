import Link from "next/link";
import { SiteDocument } from "../../../components/layout/site-document";
import { unofficialProject } from "../../../components/layout/site-identity";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/terms", "Terms of Use", "Read the draft terms for using EFCC, editing images in your browser, and sharing your finished cards.");

export default function TermsPage() {
  return (
    <SiteDocument title="Terms of Use" intro="Terms for using the editor, adding images, and sharing finished cards.">
      <div className="site-prose">
        <p className="site-note"><strong>Pre-release draft.</strong> These terms require legal review before public deployment.</p>
        <section>
          <h2>Using EFCC</h2>
          <p>EFCC is a free browser-based card editor. Please use it lawfully and respect other people’s rights. Do not use it to harass, impersonate, or mislead others, or to interfere with the website.</p>
        </section>
        <section>
          <h2>Your images and cards</h2>
          <p>Use images you own or have permission to use. You are responsible for the images you add and for how you use or share your finished cards. Check the permissions you need for your intended use, including use of someone’s likeness.</p>
        </section>
        <section>
          <h2>Third-party rights and affiliation</h2>
          <p>Third-party artwork, fonts, names, and marks remain subject to their respective owners’ rights. Access to the editor does not grant you a license to others’ material. See <Link href="/credits">Credits &amp; Licenses</Link> for sources and rights information.</p>
          <p>{unofficialProject} Do not present EFCC or cards created with it as official or imply endorsement, sponsorship, or a partnership that you do not have.</p>
        </section>
        <section>
          <h2>Availability and limits</h2>
          <p>Features, supported browsers, and available assets can change. AI Background Removal results vary by image. Save a PNG copy of any finished card you want to keep.</p>
          <p>EFCC is provided as available and as is to the extent permitted by applicable law. To the same extent, EFCC gives no guarantee of uninterrupted access, project recovery, or fitness for a particular purpose. Any liability limits remain subject to applicable law and legal review.</p>
        </section>
      </div>
    </SiteDocument>
  );
}

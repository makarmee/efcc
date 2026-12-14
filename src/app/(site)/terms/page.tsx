import Link from "next/link";
import { SiteDocument } from "../../../components/layout/site-document";
import { unofficialProject } from "../../../components/layout/site-identity";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/terms", "Terms of Use", "Read the draft terms for using EFCC, uploading content, and distributing your generated cards.");

export default function TermsPage() {
  return (
    <SiteDocument title="Terms of Use" intro="Draft terms for creating and sharing football cards with EFCC.">
      <div className="site-prose">
        <p className="site-note"><strong>Pre-release draft.</strong> These terms require legal review before public deployment.</p>
        <section>
          <h2>Using EFCC</h2>
          <p>EFCC is a free browser-based card editor. Please use it lawfully and respect other people’s rights. Do not use it to harass, impersonate, or mislead others, or to interfere with the website.</p>
        </section>
        <section>
          <h2>Your images and cards</h2>
          <p>Upload images you own or have permission to use. You are responsible for the material you upload and for how you use or distribute your generated cards. Check any rights or permissions you need for the intended use, including use of someone’s likeness.</p>
        </section>
        <section>
          <h2>Third-party rights and affiliation</h2>
          <p>Third-party artwork, fonts, names, and marks remain subject to their respective owners’ rights. Access to the editor does not grant you a license to others’ material. See the sources and rights information. <Link href="/credits">Credits &amp; Licenses</Link></p>
          <p>{unofficialProject} Do not present EFCC or cards created with it as official or imply endorsement, sponsorship, or a partnership that you do not have.</p>
        </section>
        <section>
          <h2>Availability and limits</h2>
          <p>Features, supported browsers, and available assets may change. Save a copy of any finished card you want to keep. The draft terms provide EFCC as available and as is to the extent permitted by applicable law, without guarantees of uninterrupted access, project recovery, or fitness for a particular purpose. Any liability limits remain subject to applicable law and legal review.</p>
        </section>
        <section>
          <h2>Future changes</h2>
          <p>The site, its features, and these terms may change. EFCC may introduce advertising in the future, with any necessary updates to the terms and privacy policy before activation.</p>
        </section>
      </div>
    </SiteDocument>
  );
}

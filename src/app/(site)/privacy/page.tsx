import { SiteDocument } from "../../../components/layout/site-document";
import { describePage, siteVersion } from "../../page-metadata";

export const metadata = describePage("/privacy", "Privacy Policy", "Learn how EFCC processes portraits and runs AI Background Removal in your browser, stores projects locally, and handles PNG sharing.");

export default function PrivacyPage() {
  return (
    <SiteDocument title="Privacy Policy" intro="What stays in your browser and what your browser sends when you use EFCC.">
      <div className="site-prose">
        <p className="site-note"><strong>Pre-release draft.</strong> Hosting and provider log settings are pending review before public deployment.</p>
        <section>
          <h2>Image processing</h2>
          <p>EFCC requires no account. The editor processes PNG, JPEG, and WebP portraits in your browser. The editor does not send your portraits or project data to EFCC.</p>
          <p>When you use AI Background Removal, your browser requests the model and runtime files from EFCC. A browser worker processes the image on your device. These file requests contain no image data.</p>
        </section>
        <section>
          <h2>Local projects and preferences</h2>
          <p>Auto Save stores the current project in IndexedDB. It saves player details, card settings, original images, and image edits, including brush and AI masks. Reopen the project with the same browser profile and website address. EFCC uses local storage for your theme preference.</p>
          <p><strong>Reset card</strong> clears the current card. You can undo this reset during the editing session. To remove the stored project, images, and preferences, close the EFCC tabs first. Then clear this site’s data in your browser settings. Repeat this for each browser profile or device you used. Remove downloaded files separately.</p>
        </section>
        <section>
          <h2>Downloads and sharing</h2>
          <p>EFCC generates PNG files in your browser. <strong>Download PNG</strong> saves a copy. On supported devices, <strong>Share PNG</strong> opens the device’s share menu. The app or service you choose applies its own privacy policies.</p>
        </section>
        <section>
          <h2>Website requests and external links</h2>
          <p>Your browser requests pages and assets from the website. A hosting provider may log request information such as IP address, requested address, and timestamp. The provider, logging settings, and retention period will be reviewed before public release. External sites linked by EFCC apply their own privacy practices.</p>
        </section>
        <section>
          <h2>Analytics and advertising</h2>
          <p>EFCC v{siteVersion} includes no analytics, advertising, or related tracking integrations.</p>
        </section>
      </div>
    </SiteDocument>
  );
}

import { SiteDocument } from "../../../components/layout/site-document";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/privacy", "Privacy Policy", "Learn how EFCC processes portraits, saves projects and theme preferences in your browser, and handles downloads and sharing.");

export default function PrivacyPage() {
  return (
    <SiteDocument title="Privacy Policy" intro="How EFCC handles your card project, portraits, preferences, and use of the website.">
      <div className="site-prose">
        <p className="site-note"><strong>Pre-release draft.</strong> Hosting and provider log settings are pending review before public deployment.</p>
        <section>
          <h2>Creating a card</h2>
          <p>EFCC requires no account. The editor processes PNG, JPEG, and WebP portraits in your browser. Your portrait files and project stay on your device.</p>
          <p>AI Background Removal downloads the model and its runtime from EFCC. A worker in your browser processes the image locally.</p>
        </section>
        <section>
          <h2>Storage in your browser</h2>
          <p>The editor automatically saves the current project to IndexedDB. It saves player details, card settings, original image files, and any brush or AI masks. Reopen the project with the same browser profile and website address while the site data is available. EFCC uses Local Storage for your theme preference.</p>
          <p><strong>Reset All</strong> clears the current card and can be undone during the editing session. To remove the browser’s stored project, images, and preferences, close EFCC tabs and clear this site’s data in your browser settings. Clear it separately on each browser profile or device you used. Review and delete downloaded copies separately.</p>
        </section>
        <section>
          <h2>Downloads and sharing</h2>
          <p>EFCC generates PNG files in your browser. A download saves a copy through your browser. On supported devices, the Share option passes the file to your browser’s or operating system’s share menu. You choose the receiving app or service, whose handling of the file depends on its own policies.</p>
        </section>
        <section>
          <h2>Website requests and external links</h2>
          <p>Your browser requests pages and assets from the website. A hosting provider may log request information such as IP address, requested address, and timestamp. The provider, logging settings, and retention period will be reviewed before public release. External sites linked by EFCC apply their own privacy practices.</p>
        </section>
        <section>
          <h2>Analytics and advertising</h2>
          <p>This version contains no analytics, advertising, or related tracking integration. Before enabling any such service, EFCC will review the data involved, update this policy, and provide applicable privacy controls.</p>
        </section>
      </div>
    </SiteDocument>
  );
}

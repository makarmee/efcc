import { SiteDocument } from "../../../components/layout/site-document";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/credits", "Credits & Licenses", "Find the software notices, upstream flag and crest sources, and artwork availability notes for EFCC.");

const flagIcons = "https://github.com/lipis/flag-icons/tree/02abcfbeab8f666ff7ba9080adcfb799f56f66a8";
const countryFlags = "https://github.com/hampusborgos/country-flags/tree/c09927e63705529bbf59ca6684cd9b23225dddad";
const footballLogos = "https://github.com/JoseArroyave/football-logos/tree/5ab11fed47427b3003f4b276554491fe683387b1";

export default function CreditsPage() {
  return (
    <SiteDocument title="Credits & Licenses" intro="Sources and license notices for EFCC’s software, national flags, club crests, and demonstration artwork.">
      <div className="site-prose">
        <section>
          <h2>Open-source software</h2>
          <p>Next.js, React, React DOM, Konva, react-konva, Tailwind CSS, its Turbopack integration, Zod, Zustand, and next-themes are distributed under MIT licenses. idb uses the ISC license. Lucide uses ISC and includes MIT-licensed icons derived from Feather.</p>
          <p><a href="/site/software-notices.txt">Read the installed versions’ license notices</a></p>
        </section>
        <section>
          <h2>National flags</h2>
          <p>EFCC sources its rectangular flag SVGs primarily from lipis/flag-icons v7.8.0. The project distributes this collection under the MIT license. <a href={flagIcons}>Pinned flag-icons source</a> · <a href="/assets/flags/production/LICENSE.txt">Flag icons license notice</a></p>
          <p>Nepal’s native-shape SVG comes from hampusborgos/country-flags, which describes its flag images as public domain. Specific uses of national flags and protected emblems may be subject to applicable rules. <a href={countryFlags}>Pinned country-flags source</a></p>
        </section>
        <section>
          <h2>Club crests</h2>
          <p>The optional, local-evaluation crest pack comes from JoseArroyave/football-logos. The repository includes an MIT notice. Club artwork may carry separate copyright and trademark rights, and redistribution clearance for the crest pack is unresolved. The standard build omits this library from the selector. <a href={footballLogos}>Pinned football-logos source and notice</a></p>
        </section>
        <section>
          <h2>Card artwork and type</h2>
          <p>The interface uses Poppins under the SIL Open Font License 1.1. <a href="/site/poppins-license.txt">Poppins license notice</a></p>
          <p>The supplied backgrounds, frames, and fonts are approved for local evaluation. Their public redistribution rights are unresolved. Attribution does not grant permission to redistribute a work or use a trademark.</p>
          <p>The public website uses a temporary EFCC wordmark, an original AI-generated card showcase, and guide screenshots of the editor with fictional demonstration assets.</p>
        </section>
      </div>
    </SiteDocument>
  );
}

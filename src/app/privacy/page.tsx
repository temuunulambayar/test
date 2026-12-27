import type { Metadata } from "next";
import { DocPage, Sec } from "@/components/Prose";
import { ButtonLink } from "@/components/ui";
export const metadata: Metadata = { title: "Privacy" };
export default function Page() {
  return (
    <DocPage title="What happens to your photo" lead="A face photo is sensitive personal data. This page describes what the software actually does with it.">
      <Sec title="Image processing"><p><strong>Your photo is analysed on your device.</strong> The page downloads two machine-learning models from this site and runs them in your browser. The photo, the landmarks and the measurements aren&rsquo;t sent to a server.</p><p>This is also enforced technically. A content security policy tells your browser to refuse any connection from this site to another host. That also covers the MediaPipe library, which contains code for sending usage logs to Google.</p></Sec>
      <Sec title="Image storage"><p>If <strong>Save to history on this device</strong> is on, a cropped copy of each photo and the report are stored in this browser&rsquo;s own database (IndexedDB). They aren&rsquo;t encrypted, so anyone who can use this browser profile can open them.</p><p>If it&rsquo;s off, the photo and report exist only in memory. They disappear when you close or reload the page.</p><p>Your settings, and which report was open last, are kept in local storage. There are no cookies, analytics or accounts.</p></Sec>
      <Sec title="Image deletion"><p>You can delete single reports in History, or everything in Settings. Your original photo files aren&rsquo;t touched.</p><p><strong>Saved reports aren&rsquo;t deleted automatically by default.</strong> In Settings you can choose 7, 30 or 90 days. Expired reports are removed the next time the app opens in this browser, not at the exact moment they expire.</p><p>Clearing this site&rsquo;s data in your browser also removes everything. Some browsers clear it on their own after a period without visits.</p></Sec>
      <Sec title="Consent"><p>An analysis only starts after you confirm that the photo shows you, or that you have the person&rsquo;s permission, and that the person is at least 18.</p><p>If you analyse someone else&rsquo;s photo, you&rsquo;re responsible for having their agreement and for what you do with exported files.</p></Sec>
      <Sec title="Exports"><p>PDF and CSV files are created in your browser and saved where you choose. The PDF contains your annotated photo, so share it with the same care as the photo itself.</p></Sec>
      <Sec title="What the server sees"><p>Whoever hosts this site can see ordinary web requests, such as your IP address and which pages and model files were loaded. Those requests don&rsquo;t contain your photo or results.</p><div className="flex flex-wrap gap-3 pt-2"><ButtonLink href="/dashboard/settings">Manage stored data</ButtonLink><ButtonLink href="/analyze" look="primary">Analyze a photo</ButtonLink></div></Sec>
    </DocPage>
  );
}

import type { Metadata } from "next";
import { T } from "@/lib/i18n";
import { DocPage, Sec } from "@/components/Prose";
import { ButtonLink } from "@/components/ui";
export const metadata: Metadata = { title: "Privacy" };
export default function Page() {
  return (
    <DocPage title="What happens to your photo" lead="A face photo is sensitive personal data. This page describes what the software actually does with it.">
      <Sec title="Image processing"><p><T>{`**Your photo is analysed on your device.** The page downloads two machine-learning models from this site and runs them in your browser. The photo, the landmarks and the measurements aren’t sent to a server.`}</T></p><p><T>{`This is also enforced technically. A content security policy tells your browser to refuse any connection from this site to another host. That also covers the MediaPipe library, which contains code for sending usage logs to Google.`}</T></p></Sec>
      <Sec title="Image storage"><p><T>{`If **Save to history on this device** is on, a cropped copy of each photo and the report are stored in this browser’s own database (IndexedDB). They aren’t encrypted, so anyone who can use this browser profile can open them.`}</T></p><p><T>{`If it’s off, the photo and report exist only in memory. They disappear when you close or reload the page.`}</T></p><p><T>{`Your settings, including the language, and which report was open last, are kept in local storage. There are no cookies, analytics or accounts.`}</T></p></Sec>
      <Sec title="Image deletion"><p><T>{`You can delete single reports in History, or everything in Settings. Your original photo files aren’t touched.`}</T></p><p><T>{`**Saved reports aren’t deleted automatically by default.** In Settings you can choose 7, 30 or 90 days. Expired reports are removed the next time the app opens in this browser, not at the exact moment they expire.`}</T></p><p><T>{`Clearing this site’s data in your browser also removes everything. Some browsers clear it on their own after a period without visits.`}</T></p></Sec>
      <Sec title="Consent"><p><T>{`An analysis only starts after you confirm that the photo shows you, or that you have the person’s permission, and that the person is at least 18.`}</T></p><p><T>{`If you analyse someone else’s photo, you’re responsible for having their agreement and for what you do with exported files.`}</T></p></Sec>
      <Sec title="Exports"><p><T>{`PDF and CSV files are created in your browser and saved where you choose. The PDF contains your annotated photo, so share it with the same care as the photo itself.`}</T></p></Sec>
      <Sec title="What the server sees"><p><T>{`Whoever hosts this site can see ordinary web requests, such as your IP address and which pages and model files were loaded. Those requests don’t contain your photo or results.`}</T></p><div className="flex flex-wrap gap-3 pt-2"><ButtonLink href="/dashboard/settings"><T>Manage stored data</T></ButtonLink><ButtonLink href="/analyze" look="primary"><T>Analyze a photo</T></ButtonLink></div></Sec>
    </DocPage>
  );
}

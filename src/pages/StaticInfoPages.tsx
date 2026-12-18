import { useEffect, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { applySeoMeta } from '../lib/seo';

const ABOUT_IMAGE = '/src/assets/images/editorial_light_showcase_1797609583383.jpg';
const EMBLEM_IMAGE = '/src/assets/images/appsurfix_emblem_render_1797609582875.jpg';

function DocumentShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="border-b border-slate-200/80 pb-8 dark:border-slate-800/80">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {subtitle}
        </p>
      </header>
      <div className="mt-8 space-y-7 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        {children}
      </div>
    </div>
  );
}

export function AboutPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'About AppSurfix – Discover. Download. Enjoy.',
      description:
        'Learn how AppSurfix organizes Android APK releases with SHA-256 checksums, transparent metadata, and honest safety practices.',
      canonicalPath: '/about',
    });
  }, []);

  return (
    <DocumentShell
      title="About AppSurfix"
      subtitle="An independent Android APK distribution platform built for clarity, verifiable file integrity, and direct downloads."
    >
      <div className="grid gap-6 sm:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 sm:col-span-7">
          <img
            src={ABOUT_IMAGE}
            alt="Android smartphone on architectural concrete surface"
            referrerPolicy="no-referrer"
            className="h-56 w-full object-cover sm:h-64"
          />
        </div>
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 sm:col-span-5">
          <img
            src={EMBLEM_IMAGE}
            alt="Minimalist geometric titanium app emblem"
            referrerPolicy="no-referrer"
            className="h-56 w-full object-cover sm:h-64"
          />
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Our Approach
        </h2>
        <p>
          AppSurfix focuses on presenting Android package files without dark patterns, misleading
          download buttons, or hidden redirects. Each published listing documents the exact version
          number, minimum Android requirement, file size, developer name, and SHA-256 checksum of
          the stored APK file.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Integrity Over Claims
        </h2>
        <p>
          We do not label packages as virus-free unless they have been independently scanned. Instead,
          AppSurfix computes a cryptographic SHA-256 digest when an APK is uploaded so visitors can
          confirm that the file they download matches the published listing byte for byte.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Direct Administration
        </h2>
        <p>
          Public uploads and unverified account registrations are disabled. Only manually authorized
          administrators can upload, update, publish, or remove applications from the AppSurfix
          catalog through Row Level Security policies enforced at the database layer.
        </p>
      </section>

      <div className="pt-2">
        <Link
          to="/search"
          className="inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          Browse Applications
        </Link>
      </div>
    </DocumentShell>
  );
}

export function ContactPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Contact – AppSurfix',
      description: 'How to reach the AppSurfix site operator for inquiries or content notices.',
      canonicalPath: '/contact',
    });
  }, []);

  return (
    <DocumentShell
      title="Contact Us"
      subtitle="Reach the operator of this AppSurfix deployment regarding application listings, technical feedback, or rights inquiries."
    >
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800/90 dark:bg-[#0C1425]">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Operator Contact Information
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          This template does not include fabricated email addresses, phone numbers, or business
          registrations. Before publishing your deployment publicly, update this section inside{' '}
          <span className="font-mono text-xs">src/pages/StaticInfoPages.tsx</span> with your real
          support email, developer submission address, or copyright inquiry channel.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Reporting an Issue or Listing Notice
        </h2>
        <p>When contacting the site operator about a specific Android package, please include:</p>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>The exact listing URL (for example, <span className="font-mono text-xs">/app/example-app</span>).</li>
          <li>The listed version number and SHA-256 checksum shown on the app details page.</li>
          <li>A clear summary of the issue, update request, or intellectual property notice.</li>
        </ul>
      </section>
    </DocumentShell>
  );
}

export function PrivacyPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Privacy Policy – AppSurfix',
      description: 'Overview of how AppSurfix handles browser storage, download counters, and administrator authentication.',
      canonicalPath: '/privacy',
    });
  }, []);

  return (
    <DocumentShell
      title="Privacy Policy"
      subtitle="Clear, straightforward disclosure of the minimal data used to operate this AppSurfix platform."
    >
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Public Visitors
        </h2>
        <p>
          You can browse, search, and download published Android APKs without creating an account.
          To prevent accidental double-counting when you click Download, a temporary random
          identifier is stored in your browser session storage and cleared when you close the tab.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Theme Preferences
        </h2>
        <p>
          If you switch between light and dark mode, your visual preference is saved locally in your
          browser using <span className="font-mono text-xs">localStorage</span> so your chosen theme
          persists across visits. No advertising profile is created from this preference.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Hosting &amp; Infrastructure Logs
        </h2>
        <p>
          Standard server access logs (such as request timestamp, IP address, and requested file
          path) may be processed by the hosting provider and Supabase storage infrastructure strictly
          for reliability, abuse prevention, and delivery performance.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Administrator Accounts
        </h2>
        <p>
          Only authorized administrators authenticate via Supabase Auth on the protected{' '}
          <span className="font-mono text-xs">/admin</span> route. Session tokens are managed
          exclusively by the official Supabase client library.
        </p>
      </section>
    </DocumentShell>
  );
}

export function TermsPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Terms & Conditions – AppSurfix',
      description: 'Terms governing use of the AppSurfix Android APK download platform.',
      canonicalPath: '/terms',
    });
  }, []);

  return (
    <DocumentShell
      title="Terms & Conditions"
      subtitle="General terms governing access to and use of this AppSurfix platform."
    >
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Use of the Service
        </h2>
        <p>
          By accessing this website you agree to use it lawfully and not attempt to bypass access
          controls, overload storage endpoints, automate abusive downloads, or interfere with
          administrator routes.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Third-Party Software &amp; Trademarks
        </h2>
        <p>
          Application names, icons, screenshots, and binaries belong to their respective developers
          and copyright holders. AppSurfix is an independent platform and is not affiliated with
          Google LLC, Android, or the Google Play Store.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Availability &amp; Revisions
        </h2>
        <p>
          Listings may be updated, unpublished, or removed at any time by site administrators.
          Continued use of this platform after updates to these terms indicates acceptance of the
          revised text. Site operators should adapt these terms to reflect their local jurisdiction
          before commercial launch.
        </p>
      </section>
    </DocumentShell>
  );
}

export function DisclaimerPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Disclaimer – AppSurfix',
      description: 'Important safety and liability disclaimer for downloading and installing Android APK files.',
      canonicalPath: '/disclaimer',
    });
  }, []);

  return (
    <DocumentShell
      title="Disclaimer"
      subtitle="Important notice regarding Android APK sideloading, checksum verification, and warranty limitations."
    >
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Install Only From Trusted Developers
        </h2>
        <p>
          Installing Android APK files outside your device’s default app store carries inherent
          security responsibilities. Always verify that you trust the named developer and carefully
          review requested Android permissions before approving installation.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Checksums Do Not Equal Security Audits
        </h2>
        <p>
          A SHA-256 checksum confirms that the file you downloaded has not been altered relative to
          the file stored on AppSurfix. It does not guarantee that an application is free of bugs,
          security vulnerabilities, or unwanted behavior unless independently scanned and audited.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          No Warranty
        </h2>
        <p>
          All downloads and information on this site are provided “as is” without warranties of any
          kind. You are solely responsible for backing up your device and evaluating software
          compatibility with your Android hardware and operating system version.
        </p>
      </section>
    </DocumentShell>
  );
}

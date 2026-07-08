import Link from "next/link";
import { getLocale, getDictionary } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function GuidePage() {
  const dict = getDictionary(await getLocale());

  return (
    <main className="mx-auto max-w-4xl w-full px-6 py-12 space-y-12">
      <div className="space-y-3">
        <p className="font-data text-xs uppercase tracking-widest text-ink-soft">
          {dict.guide.eyebrow}
        </p>
        <h1 className="font-display text-4xl leading-tight">{dict.guide.heading}</h1>
        <p className="max-w-2xl text-ink-soft">{dict.guide.intro}</p>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl">{dict.guide.stepsHeading}</h2>
        <div className="border-t border-rule">
          {dict.guide.steps.map((step) => (
            <Link
              key={step.href}
              href={step.href}
              className="group flex items-baseline gap-6 border-b border-rule py-6 transition-colors hover:bg-paper-raised"
            >
              <span className="font-display text-3xl text-ink-soft w-10 shrink-0">
                {step.numeral}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl group-hover:text-accent">{step.title}</h3>
                <p className="mt-1 text-sm text-ink-soft">{step.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl">{dict.guide.tipsHeading}</h2>
        <ul className="space-y-2 text-sm text-ink-soft">
          {dict.guide.tips.map((tip, i) => (
            <li key={i} className="flex gap-3">
              <span className="font-data text-ink-soft">–</span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl">{dict.guide.faqHeading}</h2>
        <div className="divide-y divide-rule border-t border-b border-rule">
          {dict.guide.faq.map((item, i) => (
            <div key={i} className="py-5">
              <p className="font-medium">{item.q}</p>
              <p className="mt-1.5 text-sm text-ink-soft">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

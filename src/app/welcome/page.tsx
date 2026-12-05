import type { Metadata } from "next";
import "@fontsource/caveat/500.css";
import { ButtonLink, Ornament, Wordmark } from "@/components/ui";

export const metadata: Metadata = { title: "Kos — Food is how we remember" };

export default function WelcomePage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-6 pb-12">
      <header className="flex h-20 items-center justify-between">
        <Wordmark />
        <ButtonLink href="/login" variant="quiet" className="px-2">
          Log in
        </ButtonLink>
      </header>

      <main className="grid flex-1 items-center gap-14 py-6 md:grid-cols-[1.1fr_1fr] md:gap-16">
        <section>
          <p className="eyebrow">A private family cookbook</p>
          <h1 className="mt-4 text-[3.1rem] leading-[1.02] sm:text-[4rem]">
            Food is how we <span className="voice text-paprika">remember.</span>
          </h1>
          <p className="mt-6 max-w-md text-[1.1rem] text-ink-soft">
            Keep Gogo&rsquo;s handwritten cards, Mama&rsquo;s Sunday roast and every cousin&rsquo;s twist on
            them in one warm, private place — shared only with the people you call family.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/signup">Start your cookbook</ButtonLink>
            <ButtonLink href="/login" variant="secondary">
              I already have an account
            </ButtonLink>
          </div>
        </section>

        {/* A handwritten recipe card, as it might be found in a kitchen drawer. */}
        <figure className="relative mx-auto w-full max-w-sm" aria-label="Example: a handwritten recipe card">
          <div
            className="relative rotate-[-2.5deg] bg-[#fffdf6] px-7 pt-6 pb-9 shadow-[0_18px_40px_-18px_rgb(42_32_27/0.45)]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, rgb(120 150 180 / 0.28) 31px, rgb(120 150 180 / 0.28) 32px)",
              backgroundPosition: "0 58px",
              fontFamily: "Caveat, cursive",
              color: "#2c3a5a",
            }}
          >
            <span className="absolute inset-y-0 left-12 w-px bg-[#d98f86]/60" aria-hidden="true" />
            <p className="pl-8 text-[2rem] leading-[32px]">Sunday Roast Chicken</p>
            <p className="pl-8 text-[1.35rem] leading-[32px] opacity-80">— from Aunty Celine</p>
            <ul className="mt-1 pl-8 text-[1.35rem] leading-[32px]">
              <li>1 whole chicken (±1.6kg)</li>
              <li>1 lemon, 1 head garlic</li>
              <li>rosemary from the garden</li>
              <li>butter — be generous!</li>
            </ul>
            <p className="pl-8 text-[1.35rem] leading-[32px]">200°C for 1½ hrs. Rest 15 min.</p>
            <span
              className="absolute -top-3 left-1/2 h-7 w-24 -translate-x-1/2 rotate-[3deg] bg-saffron/35"
              aria-hidden="true"
            />
          </div>
          <figcaption className="voice mt-8 text-center text-ink-soft">
            &ldquo;Finally tried this! Added a little more garlic.&rdquo; — Emily
          </figcaption>
        </figure>
      </main>

      <footer className="mt-10">
        <Ornament className="mx-auto max-w-xs" />
        <p className="mt-6 text-center text-sm text-ink-soft">
          No ads. No strangers. No algorithms. Just your people and their food.
        </p>
      </footer>
    </div>
  );
}

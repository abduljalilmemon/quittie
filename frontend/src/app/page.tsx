import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

const features = [
  {
    step: "01",
    icon: "🧾",
    title: "Add expenses",
    text: "Log who paid for what, split equally or by exact amounts.",
  },
  {
    step: "02",
    icon: "⚖️",
    title: "See balances",
    text: "Always know who owes whom, simplified to the fewest payments.",
  },
  {
    step: "03",
    icon: "📱",
    title: "Settle up",
    text: "Pay back with a bank QR code (GiroCode) or PayPal.me.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6 sm:py-20">
        <p className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 font-display text-[10px] tracking-[0.3em] text-accent uppercase backdrop-blur sm:text-xs">
          <span className="h-1.5 w-1.5 animate-pulse-glow rounded-full bg-neon" />
          Next-gen bill splitting
        </p>
        <h1 className="mt-6 text-4xl leading-tight font-bold tracking-tight sm:text-6xl">
          Split the bill.
          <br />
          <span className="text-gradient drop-shadow-[0_0_25px_rgb(34_211_238/0.35)]">
            Stay quitt.
          </span>
        </h1>
        <p className="mt-5 max-w-xl text-base text-muted sm:text-lg">
          Add shared expenses with your group, see who owes whom, and settle up
          with a bank QR code or PayPal.me.
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <ButtonLink href="/signup">Get started</ButtonLink>
          <ButtonLink href="/login" variant="secondary">
            Log in
          </ButtonLink>
        </div>

        <ul className="mt-14 grid w-full gap-4 text-left sm:mt-20 sm:grid-cols-3">
          {features.map((f) => (
            <li
              key={f.title}
              className="glass glow-edge rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-1 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <span
                  aria-hidden
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-300/30 bg-cyan-300/10 text-xl shadow-[0_0_18px_rgb(34_211_238/0.25)]"
                >
                  {f.icon}
                </span>
                <span className="font-display text-xs tracking-[0.2em] text-accent/70">
                  {f.step}
                </span>
              </div>
              <h2 className="mt-4 font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

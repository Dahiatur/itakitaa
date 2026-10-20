import Link from "next/link";

export default function HomePage() {
  return (
    <div>
      <section className="container-page pb-10 pt-10 sm:pt-16">
        <div className="max-w-3xl">
          <span className="pill bg-brand-soft text-brand-dark">
            Starting with SUST EEE
          </span>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Some chapters just make no sense.
            <span className="block text-brand">
              Find a bhaiya or apu who gets it.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
            1-on-1 peer tutoring from verified university students who passed
            the same course, know the same exam pattern, and can explain it in
            Bangla without making you feel stupid.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/register" className="btn-primary">
              Create a student account
            </Link>
            <Link href="/register?role=tutor" className="btn-secondary">
              I want to tutor
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted">
            No fake numbers here. We&apos;re onboarding our first tutors now.
          </p>
          <p className="mt-2 text-sm">
            Already know the course?{" "}
            <Link
              href="/search"
              className="font-semibold text-brand hover:text-brand-dark"
            >
              Browse verified tutors →
            </Link>
          </p>
        </div>
      </section>

      <section className="container-page pb-12">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <h2 className="text-base font-bold">Real seniors, verified</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              University email, student photo, and a demo video. Every tutor is
              reviewed by a human before they appear.
            </p>
          </div>
          <div className="card p-5">
            <h2 className="text-base font-bold">Your money is held</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Pay through the platform. We hold the money until the session is
              confirmed, and refunds follow a written policy.
            </p>
          </div>
          <div className="card p-5">
            <h2 className="text-base font-bold">Talk before you book</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Chat about the chapter, the exam, and what you actually need help
              with. One tap to report anything uncomfortable.
            </p>
          </div>
        </div>
      </section>

      <section className="container-page pb-14">
        <div className="card overflow-hidden">
          <div className="grid gap-0 md:grid-cols-2">
            <div className="p-6 sm:p-8">
              <h2 className="text-2xl font-extrabold tracking-tight">
                How it will work
              </h2>
              <ol className="mt-5 space-y-4 text-sm leading-6 text-muted">
                <li>
                  <span className="mr-2 font-bold text-brand">1.</span>
                  Search by course and university, or filter for female tutors.
                </li>
                <li>
                  <span className="mr-2 font-bold text-brand">2.</span>
                  Pick a slot that fits your week and pay through bKash.
                </li>
                <li>
                  <span className="mr-2 font-bold text-brand">3.</span>
                  Meet on Google Meet, then confirm the session. The tutor gets
                  paid after that.
                </li>
              </ol>
            </div>
            <div className="bg-brand-soft p-6 sm:p-8">
              <h2 className="text-2xl font-extrabold tracking-tight">
                Know a chapter cold?
              </h2>
              <p className="mt-3 text-sm leading-6 text-brand-dark/80">
                Turn what you already know into income between classes. Set
                your own hours, set your own rate, and help someone walk into
                the exam a little calmer.
              </p>
              <Link
                href="/register?role=tutor"
                className="btn-primary mt-5 bg-brand-dark hover:bg-brand"
              >
                Apply as a tutor
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

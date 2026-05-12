'use client';

import { useState, type FormEvent } from 'react';

const DONATE_HREF =
  'mailto:contact@extrapify.com?subject=I%20want%20to%20donate%20to%20the%20developer';

type SupportSectionProps = {
  compact?: boolean;
};

type FormState = {
  name: string;
  email: string;
  linkedin: string;
  message: string;
};

const initialState: FormState = {
  name: '',
  email: '',
  linkedin: '',
  message: '',
};

function buildMailtoHref(values: FormState) {
  const subject = `Message from ${values.name || 'an Extrapify user'}`;
  const body = [
    `Name: ${values.name}`,
    `Email: ${values.email}`,
    `LinkedIn: ${values.linkedin || 'Not provided'}`,
    '',
    'Message:',
    values.message,
  ].join('\n');

  return `mailto:contact@extrapify.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function FieldLabel({
  children,
  optional,
}: {
  children: React.ReactNode;
  optional?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-foreground">{children}</span>
      {optional ? (
        <span className="text-xs text-muted-foreground">Optional</span>
      ) : null}
    </div>
  );
}

export function SupportSection({ compact = false }: SupportSectionProps) {
  const [values, setValues] = useState<FormState>(initialState);

  function updateField<Key extends keyof FormState>(key: Key, value: FormState[Key]) {
    setValues((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    window.location.href = buildMailtoHref(values);
  }

  return (
    <section className={compact ? '' : 'container py-10 md:py-14'}>
      <div className="overflow-hidden rounded-[28px] border border-border/70 bg-card shadow-card">
        <div className={compact ? 'p-6 md:p-7' : 'p-6 md:p-8'}>
          <div className="rounded-2xl border border-border/80 bg-secondary/35 p-6 md:p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
              Support the developer
            </p>
            <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <h2 className="w-full text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Send a thoughtful note or tip the developer directly.
              </h2>
              <a
                href={DONATE_HREF}
                className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-gradient-accent px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                Tip the developer
              </a>
            </div>
            <p className="mt-4 w-full text-base font-medium text-foreground/90">
              Appreciation, suggestions, bug reports, or a quick tip.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-5 rounded-2xl border border-border/90 bg-background p-6"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block">
                <FieldLabel>Name</FieldLabel>
                <input
                  type="text"
                  required
                  value={values.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  placeholder="Your name"
                  className="mt-2 h-11 w-full rounded-xl border border-border/90 bg-secondary/20 px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/50"
                />
              </label>

              <label className="block">
                <FieldLabel>Mail ID</FieldLabel>
                <input
                  type="email"
                  required
                  value={values.email}
                  onChange={(event) => updateField('email', event.target.value)}
                  placeholder="you@example.com"
                  className="mt-2 h-11 w-full rounded-xl border border-border/90 bg-secondary/20 px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/50"
                />
              </label>
            </div>

            <label className="mt-5 block">
              <FieldLabel optional>LinkedIn</FieldLabel>
              <input
                type="url"
                value={values.linkedin}
                onChange={(event) => updateField('linkedin', event.target.value)}
                placeholder="https://linkedin.com/in/your-profile"
                className="mt-2 h-11 w-full rounded-xl border border-border/90 bg-secondary/20 px-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/50"
              />
            </label>

            <label className="mt-5 block">
              <FieldLabel>Message</FieldLabel>
              <textarea
                required
                rows={7}
                value={values.message}
                onChange={(event) => updateField('message', event.target.value)}
                placeholder="A word of appreciation, suggestions, anything."
                className="mt-2 w-full rounded-2xl border border-border/90 bg-secondary/20 px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/50"
              />
            </label>

            <div className="mt-6 border-t border-border/60 pt-5">
              <p className="text-sm text-muted-foreground">
                Your message opens as a prefilled email so you can review it
                before sending.
              </p>

              <div className="mt-4 flex flex-row gap-3">
                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-border/90 bg-secondary px-5 text-sm font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary/80"
                >
                  Send a message
                </button>
                
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}

import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowRight, Atom, BookOpen, CalendarDays, Compass, HeartHandshake, Lightbulb, Rocket,
    Search, Sparkles, Target, Timer, X,
} from 'lucide-react';
import { GUIDES, GUIDE_CATEGORIES } from '../guideContent';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const GUIDE_ICONS = {
    rocket: Rocket,
    atom: Atom,
    target: Target,
    timer: Timer,
    calendar: CalendarDays,
    heart: HeartHandshake,
    book: BookOpen,
    sparkles: Sparkles,
};

const GuidesPage = () => {
    const [category, setCategory] = useState('All');
    const [query, setQuery] = useState('');

    const filteredGuides = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return GUIDES.filter((guide) => {
            const matchesCategory = category === 'All' || guide.category === category;
            if (!matchesCategory) return false;
            if (!needle) return true;
            const searchable = [
                guide.title,
                guide.summary,
                guide.tip,
                ...guide.steps.flatMap((step) => [step.title, step.detail]),
            ].join(' ').toLowerCase();
            return searchable.includes(needle);
        });
    }, [category, query]);

    const clearFilters = () => {
        setQuery('');
        setCategory('All');
    };

    return (
        <div className="mx-auto w-full max-w-[1200px] px-5 pb-24 pt-6 sm:px-8 sm:pt-8 lg:px-10">
            <header className="relative overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-[var(--shadow-soft)] sm:p-9">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgba(45,91,208,0.12),transparent_65%)]"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 right-40 size-64 rounded-full bg-[radial-gradient(circle,rgba(228,87,46,0.12),transparent_65%)]"
                />
                <div className="relative max-w-3xl">
                    <p className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 text-[0.82rem] font-medium text-ink-2">
                        <Compass className="size-3.5 text-ember-ink" aria-hidden="true" />
                        Help center
                    </p>
                    <h1 className="mt-4 font-display text-[clamp(2.1rem,4.4vw,3rem)] font-medium leading-[1.05] tracking-[-0.025em] text-ink">
                        StudyBud guides
                    </h1>
                    <p className="mt-4 text-[1.06rem] leading-relaxed text-ink-2">
                        Short, clear steps for every part of StudyBud. Pick a guide, follow the steps, and open the
                        section when you are ready.
                    </p>

                    <div className="mt-6 max-w-xl">
                        <label htmlFor="guides-search" className="sr-only">Search guides</label>
                        <div className="relative">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3"
                                aria-hidden="true"
                            />
                            <Input
                                id="guides-search"
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search guides, for example: focus timer, flashcard, Fission"
                                className="!h-12 !rounded-2xl !pl-10 !pr-10 !text-[0.95rem]"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => setQuery('')}
                                    aria-label="Clear search"
                                    className="absolute top-1/2 right-3 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink"
                                >
                                    <X className="size-4" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </header>

            <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filter guides by category">
                {GUIDE_CATEGORIES.map((item) => (
                    <button
                        key={item}
                        type="button"
                        onClick={() => setCategory(item)}
                        aria-pressed={category === item}
                        className={cn(
                            'rounded-full border px-3.5 py-1.5 text-[0.88rem] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-ink',
                            category === item
                                ? 'border-ink bg-ink text-paper'
                                : 'border-line bg-white text-ink-2 hover:border-line-2 hover:text-ink'
                        )}
                    >
                        {item}
                    </button>
                ))}
                <span className="ml-auto text-[0.85rem] text-ink-2">
                    Showing {filteredGuides.length} of {GUIDES.length} guides
                </span>
            </div>

            {filteredGuides.length === 0 ? (
                <Card className="mt-6 items-center gap-3 p-10 text-center">
                    <span className="flex size-12 items-center justify-center rounded-full border border-line bg-paper text-ink-2">
                        <Search className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                        <h2 className="font-display text-xl font-medium text-ink">No guides match your search</h2>
                        <p className="mt-1 text-[0.94rem] text-ink-2">Try a shorter word, or clear the filters to see every guide.</p>
                    </div>
                    <Button type="button" variant="outline" onClick={clearFilters}>
                        Clear search and filters
                    </Button>
                </Card>
            ) : (
                <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
                    {filteredGuides.map((guide) => {
                        const Icon = GUIDE_ICONS[guide.icon] || BookOpen;
                        return (
                            <Card key={guide.id} id={`guide-${guide.id}`} className="scroll-mt-6 overflow-hidden">
                                <div className="border-b border-line bg-paper/60 px-6 py-5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <Badge variant="ember">
                                            <Icon aria-hidden="true" />
                                            {guide.category}
                                        </Badge>
                                        <span className="text-[0.82rem] font-medium text-ink-2">
                                            {guide.steps.length} steps
                                        </span>
                                    </div>
                                    <h2 className="mt-3 font-display text-[1.4rem] font-medium leading-snug text-ink">
                                        {guide.title}
                                    </h2>
                                    <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-2">{guide.summary}</p>
                                </div>

                                <div className="px-6 py-5">
                                    <ol className="grid gap-4">
                                        {guide.steps.map((step, index) => (
                                            <li key={step.title} className="flex gap-3">
                                                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-white font-mono text-[0.76rem] font-medium text-ink-2">
                                                    {index + 1}
                                                </span>
                                                <div className="min-w-0">
                                                    <h3 className="text-[0.97rem] font-semibold leading-snug text-ink">{step.title}</h3>
                                                    <p className="mt-1 text-[0.93rem] leading-relaxed text-ink-2">{step.detail}</p>
                                                    {step.to && (
                                                        <Link
                                                            to={step.to}
                                                            className="mt-1.5 inline-flex items-center gap-1 text-[0.88rem] font-medium text-ember-ink underline-offset-4 hover:underline"
                                                        >
                                                            {step.linkLabel || 'Open'}
                                                            <ArrowRight className="size-3.5" aria-hidden="true" />
                                                        </Link>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ol>

                                    <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-ember-line bg-ember-wash px-4 py-3">
                                        <Lightbulb className="mt-0.5 size-4 shrink-0 text-ember-ink" aria-hidden="true" />
                                        <p className="text-[0.9rem] leading-relaxed text-[#5C2515]">
                                            <span className="font-semibold">Tip: </span>
                                            {guide.tip}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-auto flex items-center justify-between gap-3 border-t border-line px-6 py-4">
                                    <span className="text-[0.84rem] text-ink-2">Ready to try it?</span>
                                    <Button asChild size="sm">
                                        <Link to={guide.action.to}>
                                            {guide.action.label}
                                            <ArrowRight />
                                        </Link>
                                    </Button>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default GuidesPage;

import './style.scss';

interface Props {
    title: string;
    summary: string;
    source: string;
    heading: string;
    entries: [string, string][];
}

export function Reference({ title, summary, source, heading, entries }: Props) {
    return (
        <section className="reference">
            <header>
                <h1>{title}</h1>
                <code>{source}</code>
            </header>
            <p>{summary}</p>
            <h2>{heading}</h2>
            <dl>
                {entries.map(([term, description]) => (
                    <div key={term}>
                        <dt>
                            <code>{term}</code>
                        </dt>
                        <dd>{description}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

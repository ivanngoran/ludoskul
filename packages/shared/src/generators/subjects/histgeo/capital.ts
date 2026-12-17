import { lazy, type Item } from '../bank.js';
import { COUNTRIES, ofCountry, type Country } from './countries.js';

/** CAPITAL — capitales dans les deux sens, distracteurs pris sur le même continent. */

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Voisins de continent, en préférant les pays d’une tranche proche. */
function sameContinent(country: Country, index: number): Country[] {
    const pool = COUNTRIES.filter((o) => o !== country && o.continent === country.continent);
    const near = pool.filter((o) => Math.abs(o.band - country.band) <= 1);
    const list = near.length >= 3 ? near : pool;
    const start = (index * 7) % list.length;
    return [...list.slice(start), ...list.slice(0, start)];
}

function explanation(country: Country): string {
    const base = `${cap(country.capital)} est la capitale ${ofCountry(country.name)}.`;
    return country.note ? `${base} ${country.note}` : base;
}

export const capitalItems = lazy((): Item[] => {
    const out: Item[] = [];
    COUNTRIES.forEach((country, i) => {
        const others = sameContinent(country, i);
        const capitals = others.map((o) => o.capital);
        out.push({
            band: country.band,
            family: `capitale-${country.continent}`,
            prompt: `Quelle est la capitale ${ofCountry(country.name)} ?`,
            answer: country.capital,
            distractors: country.trap ? [country.trap, ...capitals] : capitals,
            explanation: explanation(country),
        });
        if (!country.noReverse) {
            out.push({
                band: country.band,
                family: `pays-${country.continent}`,
                prompt: `${cap(country.capital)} est la capitale de quel pays ?`,
                answer: country.name,
                distractors: others.map((o) => o.name),
                explanation: explanation(country),
            });
        }
    });
    return out;
});

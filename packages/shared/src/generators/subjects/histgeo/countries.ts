import type { Band } from '../bank.js';

/** Pays, capitales et continents (capitales officielles actuelles, noms français). */

export type Continent = 'Afrique' | 'Europe' | 'Asie' | 'Amérique' | 'Océanie';

export interface Country {
    /** Nom avec article : « le Sénégal », « l’Égypte », « Madagascar ». */
    name: string;
    capital: string;
    continent: Continent;
    band: Band;
    /** Grande ville souvent prise à tort pour la capitale (jamais capitale officielle aujourd’hui). */
    trap?: string;
    /** Précision ajoutée à l’explication. */
    note?: string;
    /** Pas de question inverse (la capitale ressemble trop au nom du pays). */
    noReverse?: boolean;
}

const c = (
    name: string,
    capital: string,
    continent: Continent,
    band: Band,
    extra: Partial<Pick<Country, 'trap' | 'note' | 'noReverse'>> = {},
): Country => ({ name, capital, continent, band, ...extra });

/**
 * Exclus volontairement : pays dont la capitale porte le même nom (Djibouti, Luxembourg, Panama…)
 * et pays où la capitale est discutée ou en transition (Bolivie, Afrique du Sud, Sri Lanka, Indonésie…).
 */
export const COUNTRIES: readonly Country[] = [
    // Afrique
    c('la Côte d’Ivoire', 'Yamoussoukro', 'Afrique', 1, { note: 'Abidjan est la capitale économique.' }),
    c('le Sénégal', 'Dakar', 'Afrique', 1),
    c('le Mali', 'Bamako', 'Afrique', 1),
    c('le Burkina Faso', 'Ouagadougou', 'Afrique', 1),
    c('le Cameroun', 'Yaoundé', 'Afrique', 1, { trap: 'Douala', note: 'Douala est la plus grande ville et le grand port.' }),
    c('le Maroc', 'Rabat', 'Afrique', 1, { trap: 'Casablanca', note: 'Casablanca est la plus grande ville.' }),
    c('l’Égypte', 'Le Caire', 'Afrique', 1),
    c('le Togo', 'Lomé', 'Afrique', 1),
    c('la Guinée', 'Conakry', 'Afrique', 1),
    c('le Niger', 'Niamey', 'Afrique', 1),
    c('le Gabon', 'Libreville', 'Afrique', 1),
    c('le Ghana', 'Accra', 'Afrique', 2),
    c('le Nigeria', 'Abuja', 'Afrique', 2, { trap: 'Lagos', note: 'Lagos, la plus grande ville, a été la capitale jusqu’en 1991.' }),
    c('la République démocratique du Congo', 'Kinshasa', 'Afrique', 2),
    c('le Kenya', 'Nairobi', 'Afrique', 2),
    c('l’Éthiopie', 'Addis-Abeba', 'Afrique', 2, { note: 'Addis-Abeba accueille aussi le siège de l’Union africaine.' }),
    c('l’Algérie', 'Alger', 'Afrique', 2, { noReverse: true }),
    c('la Tunisie', 'Tunis', 'Afrique', 2, { noReverse: true }),
    c('le Bénin', 'Porto-Novo', 'Afrique', 3, { note: 'Le gouvernement siège surtout à Cotonou.' }),
    c('la Mauritanie', 'Nouakchott', 'Afrique', 3),
    c('le Tchad', 'N’Djamena', 'Afrique', 3),
    c('la Centrafrique', 'Bangui', 'Afrique', 3),
    c('la République du Congo', 'Brazzaville', 'Afrique', 3, { note: 'On dit aussi Congo-Brazzaville ; la ville fait face à Kinshasa, de l’autre côté du fleuve.' }),
    c('le Rwanda', 'Kigali', 'Afrique', 3),
    c('l’Ouganda', 'Kampala', 'Afrique', 3),
    c('l’Angola', 'Luanda', 'Afrique', 3),
    c('le Mozambique', 'Maputo', 'Afrique', 3),
    c('Madagascar', 'Antananarivo', 'Afrique', 3),
    c('le Liberia', 'Monrovia', 'Afrique', 3),
    c('la Sierra Leone', 'Freetown', 'Afrique', 3),
    c('le Burundi', 'Gitega', 'Afrique', 4, { note: 'Gitega est la capitale politique depuis 2019 ; Bujumbura reste la capitale économique.' }),
    c('la Tanzanie', 'Dodoma', 'Afrique', 4, { note: 'Dar es Salaam reste la plus grande ville et le grand port.' }),
    c('la Gambie', 'Banjul', 'Afrique', 4),
    c('le Cap-Vert', 'Praia', 'Afrique', 4),
    c('la Libye', 'Tripoli', 'Afrique', 4),
    c('la Zambie', 'Lusaka', 'Afrique', 4),
    c('le Zimbabwe', 'Harare', 'Afrique', 4),
    c('la Namibie', 'Windhoek', 'Afrique', 4),
    c('le Botswana', 'Gaborone', 'Afrique', 4),
    c('le Malawi', 'Lilongwe', 'Afrique', 4),
    c('la Somalie', 'Mogadiscio', 'Afrique', 4),
    c('l’Érythrée', 'Asmara', 'Afrique', 4),
    c('le Lesotho', 'Maseru', 'Afrique', 4),
    c('les Comores', 'Moroni', 'Afrique', 4),
    c('l’île Maurice', 'Port-Louis', 'Afrique', 4),
    c('les Seychelles', 'Victoria', 'Afrique', 4),
    // Europe
    c('la France', 'Paris', 'Europe', 1),
    c('l’Espagne', 'Madrid', 'Europe', 1, { trap: 'Barcelone' }),
    c('l’Italie', 'Rome', 'Europe', 1, { trap: 'Milan' }),
    c('l’Allemagne', 'Berlin', 'Europe', 1, { trap: 'Munich' }),
    c('le Royaume-Uni', 'Londres', 'Europe', 1),
    c('la Belgique', 'Bruxelles', 'Europe', 1),
    c('le Portugal', 'Lisbonne', 'Europe', 2, { trap: 'Porto' }),
    c('la Suisse', 'Berne', 'Europe', 2, { trap: 'Zurich', note: 'Zurich et Genève sont plus grandes, mais le gouvernement siège à Berne.' }),
    c('la Grèce', 'Athènes', 'Europe', 2),
    c('l’Irlande', 'Dublin', 'Europe', 2),
    c('la Russie', 'Moscou', 'Europe', 2, { trap: 'Saint-Pétersbourg' }),
    c('la Pologne', 'Varsovie', 'Europe', 2, { trap: 'Cracovie' }),
    c('les Pays-Bas', 'Amsterdam', 'Europe', 3, { note: 'Le gouvernement siège à La Haye.' }),
    c('l’Autriche', 'Vienne', 'Europe', 3),
    c('la Suède', 'Stockholm', 'Europe', 3),
    c('la Norvège', 'Oslo', 'Europe', 3),
    c('le Danemark', 'Copenhague', 'Europe', 3),
    c('la Finlande', 'Helsinki', 'Europe', 3),
    c('la Hongrie', 'Budapest', 'Europe', 3),
    c('la Tchéquie', 'Prague', 'Europe', 3),
    c('la Roumanie', 'Bucarest', 'Europe', 3),
    c('l’Islande', 'Reykjavik', 'Europe', 4),
    c('la Croatie', 'Zagreb', 'Europe', 4),
    c('la Serbie', 'Belgrade', 'Europe', 4),
    c('la Bulgarie', 'Sofia', 'Europe', 4),
    c('la Slovaquie', 'Bratislava', 'Europe', 4),
    c('la Slovénie', 'Ljubljana', 'Europe', 4),
    c('l’Estonie', 'Tallinn', 'Europe', 4),
    c('la Lettonie', 'Riga', 'Europe', 4),
    c('la Lituanie', 'Vilnius', 'Europe', 4),
    c('l’Albanie', 'Tirana', 'Europe', 4),
    c('Malte', 'La Valette', 'Europe', 4),
    // Asie
    c('la Chine', 'Pékin', 'Asie', 1, { trap: 'Shanghai' }),
    c('le Japon', 'Tokyo', 'Asie', 1),
    c('l’Inde', 'New Delhi', 'Asie', 2, { trap: 'Bombay' }),
    c('la Corée du Sud', 'Séoul', 'Asie', 2),
    c('la Thaïlande', 'Bangkok', 'Asie', 2),
    c('le Viêt Nam', 'Hanoï', 'Asie', 2, { trap: 'Hô Chi Minh-Ville' }),
    c('la Turquie', 'Ankara', 'Asie', 3, { trap: 'Istanbul', note: 'Istanbul est la plus grande ville du pays.' }),
    c('l’Arabie saoudite', 'Riyad', 'Asie', 3),
    c('l’Iran', 'Téhéran', 'Asie', 3),
    c('l’Irak', 'Bagdad', 'Asie', 3),
    c('le Pakistan', 'Islamabad', 'Asie', 3, { trap: 'Karachi' }),
    c('le Bangladesh', 'Dacca', 'Asie', 3),
    c('les Philippines', 'Manille', 'Asie', 3),
    c('la Mongolie', 'Oulan-Bator', 'Asie', 4),
    c('le Népal', 'Katmandou', 'Asie', 4),
    c('l’Afghanistan', 'Kaboul', 'Asie', 4),
    c('le Kazakhstan', 'Astana', 'Asie', 4),
    c('les Émirats arabes unis', 'Abou Dabi', 'Asie', 4, { trap: 'Dubaï' }),
    c('le Qatar', 'Doha', 'Asie', 4),
    c('le Liban', 'Beyrouth', 'Asie', 4),
    c('la Jordanie', 'Amman', 'Asie', 4),
    c('la Syrie', 'Damas', 'Asie', 4),
    c('le Cambodge', 'Phnom Penh', 'Asie', 4),
    c('le Laos', 'Vientiane', 'Asie', 4),
    c('la Malaisie', 'Kuala Lumpur', 'Asie', 4),
    c('la Corée du Nord', 'Pyongyang', 'Asie', 4),
    c('l’Ouzbékistan', 'Tachkent', 'Asie', 4),
    // Amérique
    c('les États-Unis', 'Washington', 'Amérique', 1, { trap: 'New York', note: 'New York est la plus grande ville du pays.' }),
    c('le Canada', 'Ottawa', 'Amérique', 1, { trap: 'Toronto' }),
    c('le Brésil', 'Brasilia', 'Amérique', 2, { trap: 'Rio de Janeiro', note: 'Rio de Janeiro a été la capitale jusqu’en 1960.' }),
    c('l’Argentine', 'Buenos Aires', 'Amérique', 2),
    c('le Mexique', 'Mexico', 'Amérique', 2, { noReverse: true }),
    c('Cuba', 'La Havane', 'Amérique', 2),
    c('le Pérou', 'Lima', 'Amérique', 3),
    c('le Chili', 'Santiago', 'Amérique', 3),
    c('la Colombie', 'Bogota', 'Amérique', 3),
    c('le Venezuela', 'Caracas', 'Amérique', 3),
    c('Haïti', 'Port-au-Prince', 'Amérique', 3),
    c('l’Équateur', 'Quito', 'Amérique', 4),
    c('l’Uruguay', 'Montevideo', 'Amérique', 4),
    c('le Paraguay', 'Asunción', 'Amérique', 4),
    c('la Jamaïque', 'Kingston', 'Amérique', 4),
    c('le Costa Rica', 'San José', 'Amérique', 4),
    c('le Nicaragua', 'Managua', 'Amérique', 4),
    c('le Honduras', 'Tegucigalpa', 'Amérique', 4),
    c('la République dominicaine', 'Saint-Domingue', 'Amérique', 4),
    // Océanie
    c('l’Australie', 'Canberra', 'Océanie', 2, { trap: 'Sydney', note: 'Sydney est la plus grande ville du pays.' }),
    c('la Nouvelle-Zélande', 'Wellington', 'Océanie', 3, { trap: 'Auckland' }),
    c('les Fidji', 'Suva', 'Océanie', 4),
    c('la Papouasie-Nouvelle-Guinée', 'Port Moresby', 'Océanie', 4),
];

/** « le Sénégal » → « du Sénégal », « Haïti » → « d’Haïti ». */
export function ofCountry(name: string): string {
    if (name.startsWith('le ')) return `du ${name.slice(3)}`;
    if (name.startsWith('les ')) return `des ${name.slice(4)}`;
    if (name.startsWith('la ') || name.startsWith('l’')) return `de ${name}`;
    return /^[AEIOUYÉÈÊÂÎÔHaeiouyéèêâîôh]/.test(name) ? `d’${name}` : `de ${name}`;
}

/** « le Sénégal » → « au Sénégal », « la France » → « en France », « Cuba » → « à Cuba ». */
export function inCountry(name: string): string {
    if (name.startsWith('le ')) return `au ${name.slice(3)}`;
    if (name.startsWith('les ')) return `aux ${name.slice(4)}`;
    if (name.startsWith('la ')) return `en ${name.slice(3)}`;
    if (name.startsWith('l’île ')) return `à ${name}`;
    if (name.startsWith('l’')) return `en ${name.slice(2)}`;
    return `à ${name}`;
}

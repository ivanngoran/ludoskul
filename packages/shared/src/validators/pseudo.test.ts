import { describe, expect, it } from 'vitest';
import { moderatePseudo } from './pseudo.js';

/** Revue sécurité E5 : modération des pseudos (10-§2), partagée front/back. */
describe('moderatePseudo', () => {
    it.each([
        ['Merde_42', 'PROFANITY'],
        ['Fuuuck_3', 'PROFANITY'],
        ['S4l0pe', 'PROFANITY'],
        ['GrosCon', 'PROFANITY'],
        ['fils_de_pute', 'PROFANITY'],
        ['BigAss', 'PROFANITY'],
        ['ntm-toi', 'PROFANITY'],
        ['Lucas Martin', 'REAL_NAME'],
        ['Kid0612345678', 'DIGITS'],
        ['07_12_34_56', 'DIGITS'],
        ['jean@gmail.com', 'CONTACT'],
        ['www.site.fr', 'CONTACT'],
        ['snapchat_moi', 'CONTACT'],
        ['MonInstagram', 'CONTACT'],
    ] as const)('refuse %s (%s)', (pseudo, reason) => {
        expect(moderatePseudo(pseudo)).toBe(reason);
    });

    it.each(['Unique', 'Computer', 'Faucon', 'Speeder', 'Montmartre', 'Isis_2014', 'DcK_bdf', 'K_bdfgh', 'As_du_calcul', 'Violette', 'Pikachu_77', 'Escargot', 'Classe_CM2', 'Constance'])(
        'accepte %s',
        (pseudo) => {
            expect(moderatePseudo(pseudo)).toBeNull();
        },
    );
});

import { wczytajListe } from '#lib/server/lista.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => wczytajListe(url, 'ranking');

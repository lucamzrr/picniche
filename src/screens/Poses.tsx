import { useEffect, useRef, useState } from 'react';

/**
 * Idées de poses façon « Insta » : poses naturelles, prises sur le vif, en ville.
 * Le guide est rédigé par PicNiche ; l'inspiration visuelle vient du tableau Pinterest,
 * affiché par le widget officiel de Pinterest (photos servies et créditées par Pinterest).
 */
const PINTEREST_BOARD = 'https://www.pinterest.com/emmagiraudd/insta/';

interface Pose {
  id: string;
  title: string;
  mood: string;
  steps: string[];
  shooter: string;
  spots: string;
}

const POSES: Pose[] = [
  {
    id: 'marche',
    title: 'La marche sur le vif',
    mood: 'Naturel, en mouvement',
    steps: [
      'Marche lentement vers l’objectif, un pied juste devant l’autre.',
      'Regarde à côté, comme si quelqu’un t’appelait, ou baisse les yeux vers le sol.',
      'Une main dans la poche ou qui tient ton sac, l’autre bras relâché.',
    ],
    shooter: 'Mode rafale, accroupi à hauteur de hanches : la silhouette paraît plus longue.',
    spots: 'Rues, ruelles, passerelles',
  },
  {
    id: 'mur',
    title: 'Contre le mur ou la porte',
    mood: 'Détendu, assuré',
    steps: [
      'Appuie une épaule ou le dos contre le mur, poids du corps sur une jambe.',
      'Plie la jambe libre et pose la pointe du pied au sol ou contre le mur.',
      'Mains dans les cheveux, sur le col de la veste ou croisées bas.',
    ],
    shooter: 'Laisse de la place à la porte ou à la façade dans le cadre : c’est elle qui fait la photo.',
    spots: 'Portes, façades colorées',
  },
  {
    id: 'marches',
    title: 'Assis sur les marches',
    mood: 'Pause, posé',
    steps: [
      'Assieds-toi en biais sur une marche, genoux légèrement décalés.',
      'Coudes sur les genoux ou une main posée derrière toi pour t’appuyer.',
      'Regarde au loin, puis vers l’objectif sur la dernière photo de la série.',
    ],
    shooter: 'Place-toi quelques marches plus bas et cadre en vertical pour garder l’escalier.',
    spots: 'Escaliers, montées, quais',
  },
  {
    id: 'regard',
    title: 'Le regard ailleurs',
    mood: 'Candide, mystérieux',
    steps: [
      'Tourne la tête de trois quarts vers la lumière, menton légèrement baissé.',
      'Remets une mèche derrière l’oreille ou ajuste tes lunettes de soleil.',
      'Respire et souris à peine : l’effet « pas posé » vient de là.',
    ],
    shooter: 'Photographie de côté ou de dos, à travers un premier plan (feuillage, rambarde).',
    spots: 'Points de vue, bords de l’eau',
  },
  {
    id: 'cafe',
    title: 'Le café en terrasse',
    mood: 'Lifestyle, chaleureux',
    steps: [
      'Tiens la tasse à deux mains près du visage, ou pose-la et regarde dans la rue.',
      'Croise les jambes et laisse ton sac ou un livre sur la table.',
      'Fais une photo « détail » : seulement les mains, la tasse et la vitrine.',
    ],
    shooter: 'Cadre en plongée légère et garde la devanture ou l’enseigne dans un coin.',
    spots: 'Coffee shops, restaurants',
  },
  {
    id: 'details',
    title: 'Les détails',
    mood: 'Mode, éditorial',
    steps: [
      'Seulement les jambes et les chaussures sur un sol pavé ou un passage piéton.',
      'Ta main sur ton sac, ta bague ou ta montre, en gros plan.',
      'Ton reflet dans une vitrine, une flaque ou le rétroviseur d’une voiture.',
    ],
    shooter: 'Approche-toi au lieu de zoomer, et fais la mise au point sur le détail.',
    spots: 'Boutiques, quartiers, rues pavées',
  },
  {
    id: 'miroir',
    title: 'Miroir et voiture',
    mood: 'Intime, spontané',
    steps: [
      'Dans un miroir de boutique ou d’ascenseur : téléphone devant le visage, épaules de biais.',
      'En voiture : assis côté passager, fenêtre ouverte, le bras posé sur la portière.',
      'Joue avec la lumière qui entre par la fenêtre plutôt qu’avec le flash.',
    ],
    shooter: 'Évite le flash : la lumière du jour qui entre par la vitre suffit.',
    spots: 'Boutiques, parkings, rues calmes',
  },
  {
    id: 'accroupi',
    title: 'Accroupi en ville',
    mood: 'Street, décontracté',
    steps: [
      'Accroupis-toi, un genou plus haut que l’autre, avant-bras sur le genou.',
      'Pose ton sac ou ta veste au sol à côté de toi.',
      'Regarde l’objectif, puis fais une série en regardant le sol.',
    ],
    shooter: 'Descends à la même hauteur que la personne : ça évite l’effet tassé.',
    spots: 'Monuments, places, street art',
  },
];

export function Poses() {
  return (
    <div className="page poses">
      <header className="page-header">
        <h1 className="page-title">Idées de poses</h1>
        <p className="page-sub">Des poses naturelles, comme sur Insta, à refaire sur ton prochain spot. Montre-les à la personne qui te prend en photo.</p>
      </header>

      <ul className="pose-list">
        {POSES.map((p, i) => (
          <li key={p.id} className="pose-card">
            <span className="pose-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <h2>{p.title}</h2>
            <p className="pose-mood">{p.mood}</p>
            <ol>
              {p.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <p className="pose-shooter"><strong>Pour la personne qui photographie :</strong> {p.shooter}</p>
            <p className="pose-spots">Idéal : {p.spots}</p>
          </li>
        ))}
      </ul>

      <section className="pose-tips">
        <h2>3 réflexes pour ne pas avoir l’air figé</h2>
        <ul>
          <li><strong>Bouge entre chaque photo</strong> : un pas, un regard, une main. On choisit la meilleure ensuite.</li>
          <li><strong>Demande la rafale</strong> : sur 20 photos en mouvement, 2 ou 3 sont parfaites.</li>
          <li><strong>Vise l’heure dorée</strong> : la première et la dernière heure de soleil adoucissent tout.</li>
        </ul>
        <p>Personne pour te prendre en photo ? <a className="text-link" href="#sorties">Trouve quelqu’un dans les Sorties</a>.</p>
      </section>

      <section className="pose-board">
        <h2>Inspiration Pinterest</h2>
        <p className="page-sub">Le tableau « insta » d’emma, affiché depuis Pinterest.</p>
        <PinterestBoard url={PINTEREST_BOARD} />
      </section>
    </div>
  );
}

declare global {
  interface Window {
    PinUtils?: { build: () => void };
  }
}

/** Widget officiel « Tableau » de Pinterest (assets.pinterest.com). */
function PinterestBoard({ url }: { url: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);

  useEffect(() => {
    const w = ref.current?.clientWidth ?? 340;
    setWidth(Math.max(260, Math.min(1100, w)));
  }, []);

  useEffect(() => {
    const build = () => window.PinUtils?.build();
    const existing = document.querySelector<HTMLScriptElement>('script[data-pinit]');
    if (existing) {
      build();
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://assets.pinterest.com/js/pinit.js';
    s.async = true;
    s.defer = true;
    s.dataset.pinit = '1';
    s.setAttribute('data-pin-build', 'doBuild');
    (window as unknown as Record<string, unknown>).doBuild = build;
    s.onload = build;
    document.body.appendChild(s);
  }, [width]);

  return (
    <div ref={ref} className="pinterest-board">
      <a
        key={width}
        data-pin-do="embedBoard"
        data-pin-board-width={String(width)}
        data-pin-scale-height="520"
        data-pin-scale-width={width > 600 ? '160' : '110'}
        href={url}
      >
        Voir le tableau sur Pinterest
      </a>
      <p className="fine-print">
        Photos publiées sur Pinterest par leurs auteurs. <a className="text-link" href={url} target="_blank" rel="noopener noreferrer">Ouvrir le tableau sur Pinterest</a>
      </p>
    </div>
  );
}

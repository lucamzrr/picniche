import { IconBack } from '../components/Icons';

const goBack = () => {
  if (window.history.length > 1) window.history.back();
  else window.location.hash = '#explorer';
};

/** À propos, crédits et confidentialité (page légale de base, sur le modèle hypervibe). */
export function About() {
  return (
    <div className="sub-page">
      <header className="sub-header">
        <button type="button" className="round-btn" onClick={goBack} aria-label="Retour">
          <IconBack />
        </button>
        <h1>À propos</h1>
      </header>
      <div className="page prose">
        <p className="lead">
          PicNiche recense des spots photo à Lyon, Paris et Marseille : portes, ruelles, cafés, monuments et points de vue,
          avec un conseil de cadrage pour chacun.
        </p>

        <h2>Les photos</h2>
        <p>
          La plupart des photos ont été prises par l’équipe PicNiche. Les autres sont publiées avec l’accord de leur auteur ou
          sous licence libre (Wikimedia Commons) : le crédit apparaît sur chaque photo, avec un lien vers la licence quand il
          y en a une. Un spot sans photo affiche « Photo à venir ».
        </p>

        <h2>Positions et itinéraires</h2>
        <p>
          Le bouton « Itinéraire » n’apparaît que si la position ou l’adresse du lieu a été vérifiée. Sinon, la fiche propose une
          recherche sur Google Maps. Avant de photographier une cour, une traboule ou une entrée d’immeuble, respectez les
          habitants et les horaires d’ouverture.
        </p>

        <h2>Vos données</h2>
        <ul>
          <li>
            Sans compte, vos favoris et la dernière ville choisie restent sur votre appareil. Avec un compte, vos favoris sont
            aussi enregistrés sur votre compte pour les retrouver sur tous vos appareils.
          </li>
          <li>
            Un compte enregistre votre e-mail (privé), votre pseudo et votre photo de profil. Le pseudo et la photo sont
            affichés sur les spots que vous proposez. Les comptes sont hébergés par Supabase.
          </li>
          <li>
            Votre position n’est demandée que si vous touchez « Autour de moi ». Elle sert à trier les spots par distance et
            n’est ni enregistrée ni transmise.
          </li>
          <li>
            Quand vous proposez un spot, son contenu (et la photo, si vous en ajoutez une) est enregistré avec votre
            identifiant de compte pour que l’équipe le vérifie. Une proposition refusée n’est pas publiée.
          </li>
          <li>Les itinéraires et les liens externes (Google Maps, TikTok, sites des lieux) ouvrent des services tiers, avec leurs propres règles.</li>
        </ul>

        <h2>Signaler une erreur</h2>
        <p>
          Un lieu a fermé, une adresse est fausse, une photo vous appartient ? Utilisez{' '}
          <a href="#proposer" className="text-link">Proposer un spot</a> en le précisant dans la description : l’équipe corrige la fiche.
        </p>

        <p className="fine-print">Fond de carte : © OpenStreetMap.</p>
      </div>
    </div>
  );
}

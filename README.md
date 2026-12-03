# PicNiche

Les plus beaux spots photo de Lyon, Paris et Marseille, avec un conseil de cadrage pour chacun.
React 18 + TypeScript + Vite, carte Leaflet (fond CARTO / OpenStreetMap).

## Lancer
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 187 vérifications (données, recherche, itinéraires)
npm run build      # site statique dans dist/ (chemins relatifs, à déposer tel quel)
```

## Ajouter un spot
1. Déposez la photo dans `photos-src/` (ex. `rue-sala.jpg`), puis `npm run photos` :
   elle est déclinée en `public/photos/rue-sala-640.webp` et `-1280.webp`.
2. Ajoutez la fiche dans `src/data/spots.ts` avec `photos: [{ kind: 'photo', file: 'rue-sala', alt, credit }]`
   (ou `photos: []` pour l'encart « Photo à venir »).
3. `npm test` : le test refuse un identifiant en double, une photo absente, un lien non https
   ou un repère à plus de 30 km de sa ville.

## Règles de fiabilité
- Itinéraire seulement si `coordsVerified` (point exact) ou `addressVerified` (adresse) ;
  sinon la fiche propose une recherche Google Maps.
- Chaque photo est créditée (équipe PicNiche, auteur autorisé ou licence libre avec lien).

## Communauté
« Proposer un spot » (`#proposer`) enregistre les propositions dans la base de l'artefact Claude
quand l'app y est publiée (sinon sur l'appareil) ; l'équipe valide dans `#moderation`.

## Méthode
Revue appliquant les règles du plugin hypervibe : audit d'accessibilité (lien d'évitement,
titres de page, focus visible, mouvement réduit), tests automatiques avant publication,
page « À propos » (photos, données, confidentialité), photos servies à part et en deux tailles.

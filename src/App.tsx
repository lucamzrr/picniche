import { useCallback, useEffect, useMemo, useState } from 'react';
import { FilterHeader, type GeoState } from './components/FilterHeader';
import { TabBar } from './components/TabBar';
import { useFavorites } from './hooks/useFavorites';
import { navigate, useHashRoute } from './hooks/useHashRoute';
import { applyFilters, type Filters } from './lib/filters';
import { formatDistance, getCurrentPosition, MAX_DISTANCE_FROM_CITY_KM, nearestCity, platformHint, type GeoError } from './lib/geo';
import { fetchSpots } from './lib/spotService';
import { isCityId } from './data/cities';
import { readJSON, writeJSON } from './lib/storage';
import { Explorer } from './screens/Explorer';
import { Favorites } from './screens/Favorites';
import { MapScreen } from './screens/MapScreen';
import { SpotDetail } from './screens/SpotDetail';
import { ProposeSpot } from './screens/ProposeSpot';
import { Moderation } from './screens/Moderation';
import { About } from './screens/About';
import { useCommunity } from './hooks/useCommunity';
import { useAuth } from './hooks/useAuth';
import { Account } from './screens/Account';
import { NewOuting, OutingDetail, OutingsList } from './screens/Outings';
import { Poses } from './screens/Poses';
import type { CityId, LatLng, Spot } from './types';

const CITY_KEY = 'picniche:city:v1';

const SETTINGS_HELP = {
  mac: 'Sur Mac : Réglages Système > Confidentialité et sécurité > Service de localisation, active-le pour ton navigateur.',
  ios: 'Sur iPhone : Réglages > Confidentialité et sécurité > Service de localisation > Safari (ou Chrome) > « Lorsque l’app est active ».',
  android: 'Sur Android : active la Localisation dans les réglages rapides, puis autorise le site dans le navigateur.',
  other: 'Vérifie que la localisation est activée sur ton appareil et autorisée pour ce site.',
};

const geoMessage = (e: GeoError): string => {
  const help = SETTINGS_HELP[platformHint()];
  switch (e) {
    case 'denied':
      return `Localisation refusée. Autorise-la pour ce site (icône à gauche de l’adresse, ou réglages du navigateur), puis réessaie. ${help}`;
    case 'timeout':
    case 'unavailable':
      return `Position introuvable. ${help} En attendant, choisis une ville ci-dessus.`;
    default:
      return 'Ton navigateur ne permet pas la géolocalisation. Choisis une ville ci-dessus.';
  }
};

const defaultFilters = (cityId: CityId): Filters => ({
  cityId,
  mode: 'city',
  query: '',
  categories: [],
  viralOnly: false,
});

export default function App() {
  const route = useHashRoute();
  const [curated, setCurated] = useState<Spot[]>([]);
  const auth = useAuth();
  const { backend, communitySpots, mine } = useCommunity(auth.session, auth.isAdmin);
  // Spots de l'équipe + spots proposés par la communauté et validés.
  const spots = useMemo(() => [...curated, ...communitySpots], [curated, communitySpots]);
  const [filters, setFilters] = useState<Filters>(() => {
    // Une ville enregistrée qui n'est plus couverte retombe sur Lyon.
    const saved = readJSON<unknown>(CITY_KEY, 'lyon');
    return defaultFilters(isCityId(saved) ? saved : 'lyon');
  });
  const [userPos, setUserPos] = useState<LatLng | null>(null);
  const [geo, setGeo] = useState<GeoState>({ status: 'idle' });
  const { ids: favoriteIds, isFavorite, toggle } = useFavorites(auth.session);

  useEffect(() => {
    fetchSpots().then(setCurated);
  }, []);
  useEffect(() => writeJSON(CITY_KEY, filters.cityId), [filters.cityId]);

  const updateFilters = useCallback((patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch })), []);
  const resetFilters = useCallback(() => setFilters((f) => ({ ...defaultFilters(f.cityId), mode: f.mode })), []);

  const results = useMemo(() => applyFilters(spots, filters, userPos), [spots, filters, userPos]);
  // Favoris encore présents dans la liste (un spot retiré disparaît aussi des favoris affichés).
  const favorites = useMemo(
    () => favoriteIds.map((id) => spots.find((s) => s.id === id)).filter((s): s is Spot => !!s),
    [favoriteIds, spots],
  );

  const handleNearby = useCallback(async () => {
    if (filters.mode === 'nearby') {
      updateFilters({ mode: 'city' });
      return;
    }
    setGeo({ status: 'loading' });
    try {
      const pos = await getCurrentPosition();
      const { city, km } = nearestCity(pos);
      if (km > MAX_DISTANCE_FROM_CITY_KM) {
        setUserPos(null);
        setGeo({
          status: 'error',
          message: `Aucune ville couverte près de vous : la plus proche, ${city.name}, est à ${formatDistance(km)}. Choisissez une ville ci-dessus pour explorer ses spots.`,
        });
        return;
      }
      setUserPos(pos);
      setGeo({ status: 'idle' });
      updateFilters({ mode: 'nearby', cityId: city.id });
    } catch (e) {
      setGeo({ status: 'error', message: geoMessage((e as GeoError) ?? 'unavailable') });
    }
  }, [filters.mode, updateFilters]);

  const header = (
    <FilterHeader
      filters={filters}
      onChange={(patch) => {
        if (patch.cityId || patch.mode === 'city') setGeo({ status: 'idle' });
        updateFilters(patch);
      }}
      onReset={resetFilters}
      geo={geo}
      onNearby={handleNearby}
      onDismissGeo={() => setGeo({ status: 'idle' })}
      resultCount={results.length}
      compact={route.name === 'carte'}
      account={auth.enabled ? (auth.session ? { username: auth.profile?.username ?? '', avatarUrl: auth.profile?.avatarUrl ?? null } : null) : undefined}
    />
  );

  // Titre d'onglet par page (lecteurs d'écran, historique, partage).
  const spotName = route.name === 'spot' ? spots.find((s) => s.id === route.id)?.name : undefined;
  useEffect(() => {
    const titles: Record<string, string> = { carte: 'Carte', favoris: 'Favoris', proposer: 'Proposer un spot', moderation: 'Modération', infos: 'À propos', compte: 'Mon compte', 'compte-mdp': 'Mon compte', sorties: 'Sorties', poses: 'Idées de poses', sortie: 'Sortie', 'sortie-nouvelle': 'Proposer une sortie' };
    const page = route.name === 'spot' ? spotName : titles[route.name];
    document.title = page ? `${page} · PicNiche` : 'PicNiche, spots photo';
  }, [route.name, spotName]);

  const showTabs = route.name === 'explorer' || route.name === 'carte' || route.name === 'favoris' || route.name === 'sorties' || route.name === 'poses';

  return (
    <div className={`app route-${route.name}`}>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Aller au contenu
      </a>
      <main className="main" id="main" tabIndex={-1}>
        {route.name === 'explorer' && (
          <div className="page">
            {header}
            <Explorer
              results={results}
              allSpots={spots}
              filters={filters}
              userPos={userPos}
              onChange={updateFilters}
              onReset={resetFilters}
              isFavorite={isFavorite}
              toggleFavorite={toggle}
            />
          </div>
        )}
        {route.name === 'carte' && (
          <div className="map-page">
            {header}
            <MapScreen results={results} filters={filters} userPos={userPos} />
          </div>
        )}
        {route.name === 'favoris' && (
          <Favorites favorites={favorites} userPos={userPos} isFavorite={isFavorite} toggleFavorite={toggle} synced={!!auth.session} />
        )}
        {route.name === 'proposer' && <ProposeSpot backend={backend} mine={mine} defaultCity={filters.cityId} />}
        {route.name === 'moderation' && <Moderation backend={backend} />}
        {route.name === 'infos' && <About />}
        {route.name === 'poses' && <Poses />}
        {route.name === 'sorties' && (
          <OutingsList auth={auth} cityId={filters.cityId} onCity={(cityId) => updateFilters({ cityId, mode: 'city' })} />
        )}
        {route.name === 'sortie-nouvelle' && spots.length > 0 && (
          <NewOuting key={route.spotId ?? 'new'} auth={auth} spots={spots} spotId={route.spotId} defaultCity={filters.cityId} />
        )}
        {route.name === 'sortie' && <OutingDetail key={route.id} auth={auth} id={route.id} spots={spots} />}
        {(route.name === 'compte' || route.name === 'compte-mdp') && (
          <Account auth={auth} resetMode={route.name === 'compte-mdp'} favCount={favorites.length} mineCount={mine.length} />
        )}
        {route.name === 'spot' && spots.length > 0 && (
          <SpotDetail
            key={route.id}
            auth={auth}
            spot={spots.find((s) => s.id === route.id)}
            userPos={userPos}
            isFavorite={isFavorite(route.id)}
            onToggleFavorite={() => toggle(route.id)}
            onSearchMood={(mood) => {
              const spot = spots.find((s) => s.id === route.id);
              updateFilters({ query: mood, categories: [], viralOnly: false, ...(spot ? { cityId: spot.city, mode: 'city' } : {}) });
              navigate('explorer');
            }}
          />
        )}
      </main>
      {(route.name === 'explorer' || route.name === 'favoris') && (
        <footer className="footer">
          <a href="#infos">À propos, photos et confidentialité</a>
        </footer>
      )}
      {showTabs && <TabBar route={route} favCount={favorites.length} />}
    </div>
  );
}

import { useAppController } from './features/app/hooks/useAppController';
import { appStyles as styles } from './features/app/styles/appStyles';
import { TripCsvUploader } from './features/trips/components/TripCsvUploader';
import { TripTable } from './features/trips/components/TripTable';
import { RefuelBoxList } from './features/refuels/components/RefuelBoxList';
import { TripFilters } from './features/trips/components/TripFilters';
import { TripManualForm } from './features/trips/components/TripManualForm';
import { SyncStatusIndicator } from './features/sync/components/SyncStatusIndicator';
import { ReimbursementSummaryCard } from './features/reimbursements/components/ReimbursementSummaryCard';
import { TripPlacesMapCard } from './features/places/components/TripPlacesMapCard';
import Login from './features/auth/components/Login';
import { isSupabaseConfigured } from './database/supabaseClient';
import { ConfigErrorFallback } from './shared/components/ConfigErrorFallback';
import { InstallAppButton } from './features/pwa/components/InstallAppButton';

export default function App() {
  if (!isSupabaseConfigured) {
    return <ConfigErrorFallback />;
  }

  const {
    session,
    user,
    loadingSession,
    signOut,
    activeTab,
    setActiveTab,
    trips,
    refuelBoxes,
    taggedPlaces,
    categories,
    selectedCategory,
    setSelectedCategory,
    selectedBoxId,
    setSelectedBoxId,
    searchText,
    setSearchText,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    hasActiveFilters,
    isManualModalOpen,
    setIsManualModalOpen,
    enrichedTrips,
    isLoadingDb,
    uniqueCategories,
    filteredTrips,
    totalCost,
    totalKm,
    syncStatus,
    hasPendingChanges,
    triggerManualSync,
    reimbursementSummary,
    filteredReimbursementSummary,
    reimburseSingleTrip,
    reimburseSelectedTrips,
    reimburseByRefuelBox,
    reimburseFromDate,
    reimburseFilteredPeriod,
    savePlaceAndApply,
    handleImportParsed,
    handleAddManualTrip,
    handleAddRefuelBox,
    handleUpdateRefuelBox,
    handleDeleteMultiple,
  } = useAppController();

  if (loadingSession) {
    return (
      <div className="flex justify-center items-center h-screen bg-slate-100 text-xs font-medium text-slate-500">
        Verifica sessione in corso...
      </div>
    );
  }

  if (!session || !user) {
    return <Login onLoginSuccess={() => {}} />;
  }

  const userId = user.id;
  const tripsForMap = hasActiveFilters ? filteredTrips : enrichedTrips;

  return (
    <div className={styles.pageWrapper}>
      <header className={styles.header}>
        <div className={styles.headerContainer}>
          <div>
            <h1 className={styles.title}>Triply</h1>
          </div>

          <div className={styles.headerActions}>
            <InstallAppButton />
            <SyncStatusIndicator
              status={syncStatus}
              hasPending={hasPendingChanges}
              onManualSync={triggerManualSync}
            />
            <button
              type="button"
              onClick={() => setIsManualModalOpen(true)}
              className={styles.buttonPrimary}
            >
              + Inserisci Viaggio Manuale
            </button>
            <button
              type="button"
              onClick={() => void signOut(triggerManualSync)}
              className={styles.buttonSecondary}
              title="Esci dall'account"
            >
              Esci
            </button>
          </div>
        </div>
      </header>

      <nav
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 flex gap-2"
        aria-label="Sezioni applicazione"
      >
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'overview'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Riepilogo &amp; Viaggi
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('map')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'map'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Cartina &amp; Posti
        </button>
      </nav>

      <main className={styles.mainContainer}>
        {isLoadingDb && (
          <div className={styles.loadingSync}>
            Sincronizzazione dati con Supabase in corso...
          </div>
        )}

        {activeTab === 'map' ? (
          <TripPlacesMapCard
            trips={tripsForMap}
            places={taggedPlaces}
            categories={categories}
            onSavePlaceAndApply={savePlaceAndApply}
          />
        ) : (
          <>
            {/* Widget Rimborsi Lavoro ancora da ricevere */}
            {trips.length > 0 && (
              <ReimbursementSummaryCard
                trips={enrichedTrips}
                summary={reimbursementSummary}
                filteredSummary={filteredReimbursementSummary}
                refuelBoxes={refuelBoxes}
                hasActiveFilters={hasActiveFilters}
                onReimburseBox={reimburseByRefuelBox}
                onReimburseFromDate={reimburseFromDate}
                onReimburseFilteredPeriod={reimburseFilteredPeriod}
              />
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-800 mb-1">
                    Importa Viaggi
                  </h2>
                  <p className="text-xs text-slate-400 mb-4">
                    Carica file CSV senza perdere i dati esistenti.
                  </p>
                </div>
                <TripCsvUploader
                  currentUserId={userId}
                  onImportParsed={handleImportParsed}
                />
              </div>

              <div>
                <RefuelBoxList
                  refuelBoxes={refuelBoxes}
                  currentUserId={userId}
                  onAddRefuelBox={handleAddRefuelBox}
                  onUpdateRefuelBox={handleUpdateRefuelBox}
                />
              </div>
            </div>

            {trips.length > 0 && (
              <section>
                <TripFilters
                  selectedCategory={selectedCategory}
                  onCategoryChange={setSelectedCategory}
                  categories={uniqueCategories}
                  selectedBoxId={selectedBoxId}
                  onBoxChange={setSelectedBoxId}
                  refuelBoxes={refuelBoxes}
                  searchText={searchText}
                  onSearchTextChange={setSearchText}
                  startDate={startDate}
                  onStartDateChange={setStartDate}
                  endDate={endDate}
                  onEndDateChange={setEndDate}
                  totalCost={totalCost}
                  totalKm={totalKm}
                  totalTrips={filteredTrips.length}
                />
              </section>
            )}

            <section className="space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="text-base font-bold text-slate-800">
                  Elenco Viaggi ({filteredTrips.length})
                </h2>
              </div>
              <TripTable
                trips={filteredTrips}
                onDeleteMultiple={handleDeleteMultiple}
                onReimburseSingle={reimburseSingleTrip}
                onReimburseMultiple={reimburseSelectedTrips}
              />
            </section>
          </>
        )}
      </main>

      {isManualModalOpen && (
        <div className={styles.modalOverlay}>
          <TripManualForm
            refuelBoxes={refuelBoxes}
            categories={categories}
            onAddTrip={handleAddManualTrip}
            onClose={() => setIsManualModalOpen(false)}
            currentUserId={userId}
          />
        </div>
      )}
    </div>
  );
}
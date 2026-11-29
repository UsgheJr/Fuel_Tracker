import React, { useState, useMemo } from 'react';
import { reimbursementStyles as styles } from '../styles/reimbursementStyles';
import { formatCurrency } from '../../../shared/utils/formatters';
import type { EnrichedTrip } from '../../trips/services/tripMatchingService';
import type { RefuelBox } from '../../../shared/types';
import {
  calculatePendingFromDate,
  type ReimbursementSummary,
} from '../services/reimbursementCalculator';

export interface ReimbursementSummaryCardProps {
  trips: EnrichedTrip[];
  summary: ReimbursementSummary;
  filteredSummary: ReimbursementSummary;
  refuelBoxes?: RefuelBox[];
  hasActiveFilters: boolean;
  onReimburseFromDate: (fromDateStr: string) => void | Promise<void>;
  onReimburseUpToDate?: (cutoffDateStr: string) => void | Promise<void>;
  onReimburseBox?: (boxId: string) => void | Promise<void>;
  onReimburseFilteredPeriod: () => void | Promise<void>;
}

export const ReimbursementSummaryCard: React.FC<ReimbursementSummaryCardProps> = ({
  trips,
  summary,
  filteredSummary,
  hasActiveFilters,
  onReimburseFromDate,
  onReimburseFilteredPeriod,
}) => {
  const [fromDate, setFromDate] = useState<string>('');

  const fromDateStats = useMemo(
    () => calculatePendingFromDate(trips, fromDate),
    [trips, fromDate]
  );

  const canSettleFromDate = Boolean(fromDate) && fromDateStats.count > 0;
  const hasPendingFilteredTrips = hasActiveFilters && filteredSummary.pendingTripsCount > 0;

  const handleSettleFromDate = () => {
    if (!canSettleFromDate) return;
    void onReimburseFromDate(fromDate);
  };

  const pendingTripsLabel =
    summary.pendingTripsCount === 1
      ? 'viaggio lavoro in sospeso'
      : 'viaggi lavoro in sospeso';

  const fromDateTripsLabel =
    fromDateStats.count === 1 ? 'viaggio' : 'viaggi';

  return (
    <section className={styles.bannerWrapper}>
      <div className={styles.kpiSection}>
        <p className={styles.kpiLabel}>Rimborsi Lavoro Ancora da Ricevere</p>
        <div className={styles.kpiValueRow}>
          <span className={styles.kpiAmount}>{formatCurrency(summary.pendingAmount)}</span>
          <span className={styles.kpiSubtext}>
            ({summary.pendingTripsCount} {pendingTripsLabel})
          </span>
        </div>

        {fromDate && (
          <p className="text-xs font-semibold text-amber-900 pt-0.5">
            Dal {fromDate} in poi da ricevere:{' '}
            <span className="font-extrabold">{formatCurrency(fromDateStats.amount)}</span>{' '}
            ({fromDateStats.count} {fromDateTripsLabel})
          </p>
        )}
      </div>

      {summary.pendingTripsCount > 0 && (
        <div className={styles.controlsGrid}>
          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor="reimburse-from-date" className="text-xs font-semibold text-amber-900">
              Da data:
            </label>
            <input
              id="reimburse-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={styles.boxSelect}
            />
            <button
              type="button"
              disabled={!canSettleFromDate}
              onClick={handleSettleFromDate}
              className={styles.btnActionPrimary}
            >
              {fromDate
                ? `Salda dal ${fromDate} (${formatCurrency(fromDateStats.amount)})`
                : 'Salda da data'}
            </button>
          </div>

          {hasPendingFilteredTrips && (
            <button
              type="button"
              onClick={onReimburseFilteredPeriod}
              className={styles.btnActionSecondary}
            >
              Salda Periodo Filtrato ({formatCurrency(filteredSummary.pendingAmount)})
            </button>
          )}
        </div>
      )}
    </section>
  );
};
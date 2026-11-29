import React, { useState, useMemo } from 'react';
import { reimbursementStyles as styles } from '../styles/reimbursementStyles';
import { formatCurrency } from '../../../shared/utils/formatters';
import type { EnrichedTrip } from '../../trips/services/tripMatchingService';
import {
  calculatePendingFromDate,
  type ReimbursementSummary,
} from '../services/reimbursementCalculator';

interface ReimbursementSummaryCardProps {
  trips: EnrichedTrip[];
  summary: ReimbursementSummary;
  filteredSummary: ReimbursementSummary;
  hasActiveFilters: boolean;
  onReimburseFromDate: (fromDate: string) => void;
  onReimburseFilteredPeriod: () => void;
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

  const handleSettleFromDate = () => {
    if (!fromDate || fromDateStats.count === 0) return;
    onReimburseFromDate(fromDate);
  };

  return (
    <section className={styles.bannerWrapper}>
      <div className={styles.kpiSection}>
        <p className={styles.kpiLabel}>Rimborsi Lavoro Ancora da Ricevere</p>
        <div className={styles.kpiValueRow}>
          <span className={styles.kpiAmount}>{formatCurrency(summary.pendingAmount)}</span>
          <span className={styles.kpiSubtext}>
            ({summary.pendingTripsCount}{' '}
            {summary.pendingTripsCount === 1
              ? 'viaggio lavoro in sospeso'
              : 'viaggi lavoro in sospeso'}
            )
          </span>
        </div>

        {fromDate && (
          <p className="text-xs font-semibold text-amber-900 pt-0.5">
            Dal {fromDate} in poi da ricevere:{' '}
            <span className="font-extrabold">{formatCurrency(fromDateStats.amount)}</span>{' '}
            ({fromDateStats.count}{' '}
            {fromDateStats.count === 1 ? 'viaggio' : 'viaggi'})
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
              disabled={!fromDate || fromDateStats.count === 0}
              onClick={handleSettleFromDate}
              className={styles.btnActionPrimary}
            >
              {fromDate
                ? `Salda dal ${fromDate} (${formatCurrency(fromDateStats.amount)})`
                : 'Salda da data'}
            </button>
          </div>

          {hasActiveFilters && filteredSummary.pendingTripsCount > 0 && (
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
import React, { useState, useMemo } from 'react';
import { reimbursementStyles as styles } from '../styles/reimbursementStyles';
import { formatCurrency } from '../../../shared/utils/formatters';
import type { RefuelBox } from '../../../shared/types';
import type { EnrichedTrip } from '../../trips/services/tripMatchingService';
import {
  calculatePendingUpToDate,
  type ReimbursementSummary,
} from '../services/reimbursementCalculator';

interface ReimbursementSummaryCardProps {
  trips: EnrichedTrip[];
  summary: ReimbursementSummary;
  filteredSummary: ReimbursementSummary;
  refuelBoxes: RefuelBox[];
  hasActiveFilters: boolean;
  onReimburseBox: (boxId: string) => void;
  onReimburseUpToDate: (cutoffDate: string) => void;
  onReimburseFilteredPeriod: () => void;
}

export const ReimbursementSummaryCard: React.FC<ReimbursementSummaryCardProps> = ({
  trips,
  summary,
  filteredSummary,
  refuelBoxes,
  hasActiveFilters,
  onReimburseBox,
  onReimburseUpToDate,
  onReimburseFilteredPeriod,
}) => {
  const [selectedBoxToSettle, setSelectedBoxToSettle] = useState<string>('');
  const [cutoffDate, setCutoffDate] = useState<string>('');

  const boxesWithPending = refuelBoxes.filter((b) => summary.pendingByBoxId.has(b.id));

  const upToDatePreview = useMemo(
    () => calculatePendingUpToDate(trips, cutoffDate),
    [trips, cutoffDate]
  );

  const handleSettleBox = () => {
    if (!selectedBoxToSettle) return;
    onReimburseBox(selectedBoxToSettle);
    setSelectedBoxToSettle('');
  };

  const handleSettleUpToDate = () => {
    if (!cutoffDate || upToDatePreview.count === 0) return;
    onReimburseUpToDate(cutoffDate);
    setCutoffDate('');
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
        {summary.unallocatedAmount > 0 && (
          <p className="text-[11px] text-amber-800/80">
            Di cui {formatCurrency(summary.unallocatedAmount)} su viaggi non ancora coperti da un box rifornimento.
          </p>
        )}
      </div>

      {summary.pendingTripsCount > 0 && (
        <div className={styles.controlsGrid}>
          {/* 1. Salda un intero Box Rifornimento */}
          {boxesWithPending.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={selectedBoxToSettle}
                onChange={(e) => setSelectedBoxToSettle(e.target.value)}
                className={styles.boxSelect}
              >
                <option value="">Seleziona Box da saldare...</option>
                {boxesWithPending.map((box) => {
                  const info = summary.pendingByBoxId.get(box.id)!;
                  return (
                    <option key={box.id} value={box.id}>
                      {box.notes || 'Rifornimento'} — {formatCurrency(info.amount)} ({info.count} viaggi)
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                disabled={!selectedBoxToSettle}
                onClick={handleSettleBox}
                className={styles.btnActionPrimary}
              >
                Salda Box
              </button>
            </div>
          )}

          {/* 2. Salda tutti i viaggi Lavoro fino a una data specifica */}
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={cutoffDate}
              onChange={(e) => setCutoffDate(e.target.value)}
              aria-label="Salda viaggi fino al"
              className={styles.boxSelect}
            />
            <button
              type="button"
              disabled={!cutoffDate || upToDatePreview.count === 0}
              onClick={handleSettleUpToDate}
              className={styles.btnActionSecondary}
            >
              {cutoffDate
                ? `Salda fino al ${cutoffDate} (${formatCurrency(upToDatePreview.amount)} • ${upToDatePreview.count})`
                : 'Salda fino a data'}
            </button>
          </div>

          {/* 3. Salda l'intero Periodo / Vista Filtrata */}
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
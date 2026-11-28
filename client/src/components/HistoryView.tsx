import React from 'react';
import { History, RotateCcw, Trash2 } from 'lucide-react';
import { I18nMessages } from '../i18n/index.js';
import { HistoryItem } from '../types/navigation.js';
import { DataStatusBadge } from './ResultsCard.js';

interface HistoryViewProps {
  items: HistoryItem[];
  messages: I18nMessages;
  onReopen: (item: HistoryItem) => void;
  onClear: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  items,
  messages,
  onReopen,
  onClear,
}) => {
  return (
    <section aria-labelledby="history-page-heading" className="space-y-4">
      <div className="card p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="history-page-heading"
              className="text-xl font-bold text-forest flex items-center gap-2"
            >
              <History aria-hidden="true" className="h-5 w-5 text-brand-600" />
              <span>{messages.historyPage.title}</span>
            </h2>
            <p className="text-sm text-ink-soft mt-1">{messages.historyPage.subtitle}</p>
          </div>

          {items.length > 0 && (
            <button type="button" onClick={onClear} className="btn btn-danger btn-sm">
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              <span>{messages.historyPage.clearButton}</span>
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-brand-300 bg-brand-50/50 p-6 text-center text-sm text-ink-soft">
            {messages.historyPage.empty}
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-glass-edge bg-white p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-bold text-forest break-words">
                    {item.evaluation.calculation.crop} • {item.evaluation.calculation.inputQuantity}{' '}
                    {item.evaluation.calculation.inputUnit}
                  </div>
                  <div className="text-sm text-ink-soft">
                    Net:{' '}
                    <strong className="text-brand-700">
                      ₹{item.evaluation.calculation.netPaymentFormatted}
                    </strong>{' '}
                    (Gross ₹{item.evaluation.calculation.grossAmountFormatted})
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                    <DataStatusBadge status={item.evaluation.mandiPrices.status} />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onReopen(item)}
                  className="btn btn-secondary btn-sm"
                >
                  <RotateCcw aria-hidden="true" className="h-4 w-4" />
                  <span>{messages.historyPage.reopenButton}</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

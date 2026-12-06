import BankArt from "./BankArt";
import { useMemo } from "react";

const MONTHS = 6;

const formatCompact = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;

function SpendingOverview({ transactions = [] }) {
  const { buckets, totalIn, totalOut, peak } = useMemo(() => {
    const now = new Date();
    const list = [];

    for (let i = MONTHS - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleDateString("en-IN", { month: "short" }),
        income: 0,
        spending: 0,
      });
    }

    transactions.forEach((transaction) => {
      if (String(transaction.status || "").toUpperCase() !== "COMPLETED") {
        return;
      }
      if (!transaction.createdAt) return;

      const date = new Date(transaction.createdAt);
      const bucket = list.find(
        (item) => item.key === `${date.getFullYear()}-${date.getMonth()}`
      );
      if (!bucket) return;

      const amount = Number(transaction.amount || 0);
      const isIncome =
        transaction.direction === "RECEIVED" ||
        transaction.transactionType === "DEPOSIT";

      if (isIncome) bucket.income += amount;
      else bucket.spending += amount;
    });

    const income = list.reduce((sum, item) => sum + item.income, 0);
    const spending = list.reduce((sum, item) => sum + item.spending, 0);
    const max = Math.max(1, ...list.flatMap((i) => [i.income, i.spending]));

    return { buckets: list, totalIn: income, totalOut: spending, peak: max };
  }, [transactions]);

  const hasData = totalIn > 0 || totalOut > 0;

  return (
    <section className="spending-card" aria-label="Money in and out, last six months">
      <div className="section-header">
        <div>
          <h2>Money in and out</h2>
          <p>Completed transactions over the last {MONTHS} months.</p>
        </div>

        <div className="spending-legend">
          <span className="in">Money in</span>
          <span className="out">Money out</span>
        </div>
      </div>

      {hasData ? (
        <>
          <div className="spending-totals">
            <div>
              <span>Total in</span>
              <strong className="in">{formatCompact(totalIn)}</strong>
            </div>
            <div>
              <span>Total out</span>
              <strong className="out">{formatCompact(totalOut)}</strong>
            </div>
            <div>
              <span>Net</span>
              <strong>{formatCompact(totalIn - totalOut)}</strong>
            </div>
          </div>

          <div className="spending-chart" role="img" aria-label="Bar chart of monthly money in and out">
            {buckets.map((item) => (
              <div className="spending-month" key={item.key}>
                <div className="spending-bars">
                  <div
                    className="spending-bar in"
                    style={{ height: `${Math.max(4, (item.income / peak) * 100)}%` }}
                    title={`${item.label}: in ${formatCompact(item.income)}`}
                  />
                  <div
                    className="spending-bar out"
                    style={{ height: `${Math.max(4, (item.spending / peak) * 100)}%` }}
                    title={`${item.label}: out ${formatCompact(item.spending)}`}
                  />
                </div>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="visual-note"><BankArt kind="savings" className="compact-art"/><p className="spending-empty">
          No completed transactions yet. Make a deposit or transfer and your
          monthly totals will appear here.
        </p></div>
      )}
    </section>
  );
}

export default SpendingOverview;

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../../components/AlertBanner';
import EmptyState from '../../components/EmptyState';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAnalysisHistory } from '../../services/resumeService';
import { parseApiError } from '../../utils/errorParser';
import { formatDateTime } from '../../utils/formatters';

function AnalysisHistoryPage() {
  const [history, setHistory] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    per_page: 10,
    total_items: 0,
    total_pages: 1,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [alertState, setAlertState] = useState({ variant: '', message: '', errors: [] });

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAnalysisHistory({ page, perPage: 10 });
      setHistory(res?.data?.history || []);
      if (res?.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to load analysis history.');
      setAlertState({ variant: 'danger', message: parsed.message, errors: parsed.errors });
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Analysis History</h1>
          <p className="text-muted mb-0">
            Track automated resume analyses and manual review snapshots over time.
          </p>
        </div>
        <Link to="/resumes" className="btn btn-outline-secondary">
          Back to My Resumes
        </Link>
      </div>

      {alertState.message && (
        <AlertBanner
          variant={alertState.variant}
          message={alertState.message}
          errors={alertState.errors}
          onDismiss={() => setAlertState({ variant: '', message: '', errors: [] })}
        />
      )}

      <div className="ra-card p-3 p-md-4">
        {loading ? (
          <LoadingSpinner label="Loading analysis history..." />
        ) : history.length === 0 ? (
          <EmptyState
            icon="bi-clock-history"
            title="No analysis history yet"
            description="Upload a resume to create your first analysis snapshot."
            action={
              <Link to="/resumes/upload" className="btn btn-primary">
                Upload Resume
              </Link>
            }
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle ra-table">
                <thead>
                  <tr>
                    <th>Recorded At</th>
                    <th>Resume File</th>
                    <th>Score</th>
                    <th>Skills</th>
                    <th>Experience</th>
                    <th>Source</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.history_id}>
                      <td className="small text-muted">
                        {formatDateTime(item.recorded_at)}
                      </td>
                      <td className="fw-medium">
                        {item.resume_file_name || `Resume #${item.resume_id}`}
                      </td>
                      <td>
                        <span className="fw-semibold text-primary">
                          {Math.round(item.resume_score)} / 100
                        </span>
                      </td>
                      <td>{item.skills_count}</td>
                      <td>{item.experience_years} yrs</td>
                      <td>
                        {item.snapshot?.is_manually_edited ? (
                          <span className="badge text-bg-info">Manual Review</span>
                        ) : (
                          <span className="badge text-bg-light border text-dark">
                            Automated Extraction
                          </span>
                        )}
                      </td>
                      <td className="text-end">
                        <Link
                          to={`/resumes/${item.resume_id}/analysis`}
                          className="btn btn-sm btn-outline-primary"
                        >
                          View Analysis
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2">
              <div className="small text-muted">
                Page <strong>{pagination.page}</strong> of{' '}
                <strong>{Math.max(pagination.total_pages, 1)}</strong> (
                {pagination.total_items} record{pagination.total_items === 1 ? '' : 's'})
              </div>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  disabled={pagination.page >= pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default AnalysisHistoryPage;
